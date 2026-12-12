// LaunchBuilder v199 — bigstore.js
// Projects and drafts can be many megabytes. The browser's normal storage (localStorage) holds only ~5 MB, so with many
// projects a save could fail without anyone noticing. From v199 they live in the browser's big database (IndexedDB, hundreds
// of MB) — the rest of the app still reads and writes them with localStorage.getItem / setItem, nothing else changes.
// Other open Crecapo tabs are told about every change (BroadcastChannel), like localStorage's own "storage" event.
const BIG = /^lb_(pages|drafts)_/;
const _get = Storage.prototype.getItem, _set = Storage.prototype.setItem, _rem = Storage.prototype.removeItem;
const mem = new Map();
let mode = "boot";   /* boot → idb (normal) · ls (no IndexedDB here: old behaviour) */
let db = null, fromBC = false;
const isLS = (s) => { try { return s === window.localStorage; } catch { return false; } };
const bc = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("lb-big") : null;

const req = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
function openDb() {
  return new Promise((res, rej) => {
    if (typeof indexedDB === "undefined") return rej(new Error("no idb"));
    const r = indexedDB.open("lb-big", 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains("kv")) r.result.createObjectStore("kv"); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error("blocked"));
  });
}
const tx = (m) => db.transaction("kv", m).objectStore("kv");
const done = (t) => new Promise((res, rej) => { t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });

/* writes are queued: only the newest value of each key is written, one batch at a time */
const pend = new Map(); let writing = false;
async function drain() {
  if (writing || mode !== "idb") return; writing = true;
  while (pend.size) {
    const batch = [...pend]; pend.clear();
    try { const t = db.transaction("kv", "readwrite"), s = t.objectStore("kv"); batch.forEach(([k, v]) => (v == null ? s.delete(k) : s.put(v, k))); await done(t); }
    catch { batch.forEach(([k, v]) => { try { v == null ? _rem.call(localStorage, k) : _set.call(localStorage, k, v); } catch { /* full */ } }); }
  }
  writing = false;
}
const persist = (k, v) => { pend.set(k, v); drain(); };

/* localStorage calls for project / draft keys go to the big store */
Storage.prototype.getItem = function (k) {
  if (mode !== "ls" && isLS(this) && BIG.test(k)) return mem.has(k) ? mem.get(k) : _get.call(this, k);
  return _get.call(this, k);
};
Storage.prototype.setItem = function (k, v) {
  if (mode === "ls" || !isLS(this) || !BIG.test(k)) return _set.call(this, k, v);
  v = String(v); const o = mem.has(k) ? mem.get(k) : null; mem.set(k, v); persist(k, v);
  if (bc && !fromBC && o !== v) try { bc.postMessage({ k, v, o }); } catch { /* too big to share: other tabs read it on reload */ }
};
Storage.prototype.removeItem = function (k) {
  if (mode === "ls" || !isLS(this) || !BIG.test(k)) return _rem.call(this, k);
  const o = mem.has(k) ? mem.get(k) : null; mem.delete(k); persist(k, null); _rem.call(this, k);
  if (bc && !fromBC) try { bc.postMessage({ k, v: null, o }); } catch { /* ignore */ }
};
/* cloud.js uses these (it can load before this file) */
window.__lbStore = { get: Storage.prototype.getItem, set: Storage.prototype.setItem, rem: Storage.prototype.removeItem };
/* another tab changed a project list → same value here (and the app hears it like a normal "storage" event) */
if (bc) bc.onmessage = (e) => {
  const { k, v, o } = e.data || {}; if (!k || !BIG.test(k)) return;
  fromBC = true; try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* ignore */ } finally { fromBC = false; }
  try { window.dispatchEvent(new StorageEvent("storage", { key: k, oldValue: o, newValue: v, url: location.href })); } catch { /* old browser */ }
};

/* two copies of a project list → every project from both (the newer version when both have it) */
const pj = (v) => { try { const a = JSON.parse(v); return Array.isArray(a) ? a : null; } catch { return null; } };
const tsOf = (x) => +((x && (x.updated || x.created)) || 0);
export function joinLists(a, b) {
  const A = a == null ? null : pj(a), B = b == null ? null : pj(b);
  if (!A) return B ? b : a; if (!B) return a;
  const m = new Map(); [...A, ...B].forEach((x) => { const id = x && x.id; if (!id) return; const o = m.get(id); if (!o || tsOf(x) > tsOf(o)) m.set(id, x); });
  const out = [...m.values()].sort((x, y) => tsOf(y) - tsOf(x)); const sA = JSON.stringify(A);
  return out.length === A.length && out.every((x) => A.includes(x)) ? a : (JSON.stringify(out) === sA ? a : JSON.stringify(out));
}
/* opens the big store, reads everything, and moves project lists still in localStorage into it (then frees that space) */
export const bigReady = (async () => {
  const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error("slow")), 5000));
  try {
    db = await Promise.race([openDb(), timeout]);
    const t = tx("readonly"), kq = t.getAllKeys(), vq = t.getAll(), [keys, vals] = await Promise.all([req(kq), req(vq)]);
    keys.forEach((k, i) => { if (!mem.has(k)) mem.set(k, vals[i]); });   /* a write made while opening is newer */
    const ls = window.localStorage, move = [];
    for (let i = 0; i < ls.length; i++) { const k = ls.key(i); if (k && BIG.test(k)) move.push(k); }
    /* v201: a copy still in localStorage (written by an OLD Crecapo tab that was open during the update) is JOINED with the
       big store, project by project (newest version of each) — it can never replace the list, so nothing is ever dropped.
       The localStorage copy is left in place, so old tabs keep working with what they know. */
    /* v240: an OLD copy left in localStorage made deleted projects and drafts come back after every reload (it was joined in
       again each time). Now it is joined only when it is newer than the big store (or the big store has none), and then removed. */
    const newest = (v) => { const a = pj(v); return a ? Math.max(0, ...a.map(tsOf)) : 0; };
    for (const k of move) {
      const v = _get.call(ls, k); if (v == null) continue;
      if (!mem.has(k) || newest(v) > newest(mem.get(k))) {
        const nv = mem.has(k) ? joinLists(mem.get(k), v) : v;
        if (nv !== mem.get(k)) { mem.set(k, nv); const w = db.transaction("kv", "readwrite"); w.objectStore("kv").put(nv, k); await done(w); }
      }
      try { _rem.call(ls, k); } catch { /* ignore */ }
    }
    mode = "idb"; drain();
  } catch (e) {
    console.warn("big store:", e && e.message);
    /* no big store in this browser: keep using localStorage exactly like before */
    mode = "ls";
    for (const [k, v] of mem) { try { _set.call(window.localStorage, k, v); } catch { /* full */ } }
  }
})();
/* for the status line in Settings */
export const bigMode = () => mode;
