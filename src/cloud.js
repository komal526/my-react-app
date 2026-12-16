// LaunchBuilder v66 — cloud.js (login · sync · live updates across devices)
// Supabase login + automatic cloud sync of each user's data (pages, forms, leads, calendars, analytics, integrations).
// Works with Supabase's standard REST API — no extra npm package needed.
// Settings come from the .env file:  VITE_SUPABASE_URL  and  VITE_SUPABASE_ANON_KEY
import { appUrl, appPath } from "./route.js";
import { asOn } from "./as.js";

const URL0 = import.meta.env.VITE_SUPABASE_URL || "";
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || "";
const BASE = URL0.replace(/\/+$/, "");
export const cloudOn = () => !!(BASE && KEY);
const tfetch = (url, opts = {}, ms = 12000) => {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  return fetch(url, { ...opts, signal: c.signal }).catch((e) => { throw new Error(e.name === "AbortError" ? "Supabase didn't answer in time (timeout)" : e.message); }).finally(() => clearTimeout(t));
};

/* which saved data belongs to a user (stored in the browser as  prefix + email) */
const SYNC = ["lb_dels_", "lb_pages_", "lb_drafts_", "lb_forms_", "lb_leads_sync_", "lb_leads_", "lb_cal_", "lb_events_", "lb_evsync_", "lb_integrations_", "lb_mytpl_", "lb_pipes_", "lb_lms_", "lb_lmsx_", "lb_lf_"];
/* v200: BIG lists (projects, drafts, analytics, Lead Finder results, my templates, courses) are kept on YOUR server only.
   Sending them to Supabase on every save used up Supabase's free download limit ("Egress exceeded").
   Nothing is deleted: the older copies in Supabase stay where they are, untouched — they are only read if your server has no copy. */
const SRV_ONLY = ["lb_pages_", "lb_drafts_", "lb_events_", "lb_evsync_", "lb_lf_", "lb_mytpl_", "lb_lms_", "lb_lmsx_"];
const SUPA_SKIP = "&key=not.in.(" + SRV_ONLY.join(",") + ")";
const stamps = {}; /* key → last updated_at we know about (to spot changes made on other devices) */
/* v118: a second copy on your own server (lb-server.php) — devices take the newest copy from Supabase or the server */
const sstamps = {};
const SRV_URL = () => location.origin + appPath().replace(/[^/]*$/, "") + "lb-server.php";
async function srv(body, t, ms = 20000) {
  const r = await tfetch(SRV_URL(), { method: "POST", body: JSON.stringify({ ...body, tok: t }) }, ms);
  const j = await r.json().catch(() => ({})); if (!j.ok) throw new Error(j.error || "server " + r.status); return j;
}
const SK = "lb_supa_session";

/* ---------------- session ---------------- */
const getSession = () => { try { return JSON.parse(localStorage.getItem(SK) || sessionStorage.getItem(SK)); } catch { return null; } };
/* v120: login must never fail because this browser's storage is full — free space and retry; last resort: keep it for this tab only */
const setSession = (s) => {
  if (!s) { _rem.call(localStorage, SK); try { sessionStorage.removeItem(SK); } catch { /* ignore */ } return; }
  const v = JSON.stringify(s);
  for (const level of [0, 1, 2]) { try { if (level) freeSpace(level === 2); _set.call(localStorage, SK, v); try { sessionStorage.removeItem(SK); } catch { /* ignore */ } return; } catch { /* full — free more */ } }
  try { sessionStorage.setItem(SK, v); } catch { /* ignore */ }
};
/* new Supabase keys (sb_publishable_…) go only in the "apikey" header; the user's login token goes in Authorization */
const H = (token) => ({ apikey: KEY, ...(token ? { Authorization: "Bearer " + token } : {}), "Content-Type": "application/json" });
const errMsg = (j, fallback) => (j && (j.msg || j.error_description || j.message || j.error)) || fallback;
const toSession = (j) => ({ access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() + (j.expires_in || 3600) * 1000, user: j.user });

async function authFetch(path, body, query = "") {
  let r;
  try { r = await tfetch(BASE + "/auth/v1/" + path + query, { method: "POST", headers: H(), body: JSON.stringify(body) }); }
  catch (e) { throw new Error(/timeout/.test(e.message) ? "The login server didn't answer. If your Supabase project is paused, open supabase.com → your project → Restore." : "Can't reach the login server. Check your internet connection."); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(errMsg(j, "Login failed"));
  return j;
}
/* a valid access token (refreshes automatically when it is about to expire) */
/* v108: one refresh at a time; if Supabase says the login is no longer valid (signed out elsewhere, password changed,
   session revoked), forget it once and ask the person to log in again — instead of retrying hundreds of times */
let refreshing = null;
async function token() {
  const s = getSession(); if (!s) return null;
  if (s.expires_at - Date.now() > 60000) return s.access_token;
  if (refreshing) return refreshing;
  refreshing = (async () => {
    try {
      const r = await tfetch(BASE + "/auth/v1/token?grant_type=refresh_token", { method: "POST", headers: H(), body: JSON.stringify({ refresh_token: s.refresh_token }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.access_token) { const n = toSession(j); setSession(n); return n.access_token; }
      if (r.status >= 400 && r.status < 500) { setSession(null); window.dispatchEvent(new CustomEvent("lb-session-expired")); }
      return null;
    } catch { return null; }   /* offline: keep the login, try again later */
    finally { setTimeout(() => { refreshing = null; }, 0); }
  })();
  return refreshing;
}

/* the current login token — the LaunchBuilder server checks it to know which account is calling */
export const cloudToken = () => (cloudOn() ? token() : Promise.resolve(null));

/* ---------------- login / signup / logout ---------------- */
export async function cloudSignup(email, password, name) {
  /* the confirmation email brings people back to the address they signed up on (crecapo.tech or a white-label app) */
  const j = await authFetch("signup", { email, password, data: { name } }, "?redirect_to=" + encodeURIComponent(appUrl()));
  if (j.access_token) { const s = toSession(j); setSession(s); return { user: s.user, session: true }; }
  return { user: j.user || j, session: false };          // email confirmation is switched on
}
export async function cloudLogin(email, password) {
  let j;
  try { j = await authFetch("token?grant_type=password", { email, password }); }
  catch (e) { throw new Error(/confirm/i.test(e.message) ? "Please confirm your email first — open the link we sent you, then log in." : /invalid/i.test(e.message) ? "Wrong email or password." : e.message); }
  const s = toSession(j); setSession(s); return s.user;
}
export async function cloudLogout() {
  await flush();
  const t = getSession() && getSession().access_token;
  /* "Login as" tab: never sign the client out of their own devices */
  if (t && !asOn()) { try { await tfetch(BASE + "/auth/v1/logout", { method: "POST", headers: H(t) }, 5000); } catch { /* offline */ } }
  setSession(null); uid = null; email = null; clearInterval(liveT); liveT = 0;
}
export const cloudUser = () => { const s = getSession(); return s && s.user ? s.user : null; };

/* ---------------- v103: forgot password · Google sign-in · links that come back with a login ---------------- */
const back = () => appUrl();
/* which sign-in methods are switched on in Supabase (Authentication → Providers) */
export async function cloudSettings() {
  try { const r = await tfetch(BASE + "/auth/v1/settings", { headers: H() }, 6000); return r.ok ? await r.json() : {}; } catch { return {}; }
}
export const cloudGoogleUrl = () => BASE + "/auth/v1/authorize?provider=google&redirect_to=" + encodeURIComponent(back());
/* sends the "reset your password" email (Supabase) */
export async function cloudRecover(email) { await authFetch("recover", { email }, "?redirect_to=" + encodeURIComponent(back())); }
/* after Google sign-in, an email link or a reset link, Supabase puts the login in the address bar (#access_token=…).
   Read it once, then clean the address bar. */
export function cloudFromHash() {
  const h = location.hash || ""; if (!/access_token=|error_description=/.test(h)) return null;
  const p = new URLSearchParams(h.replace(/^#\/?/, ""));
  try { history.replaceState(null, "", location.pathname + location.search); } catch { /* ignore */ }
  if (p.get("error_description") || p.get("error")) return { error: (p.get("error_description") || p.get("error") || "").replace(/\+/g, " ") };
  return { access_token: p.get("access_token"), refresh_token: p.get("refresh_token") || "", expires_in: +p.get("expires_in") || 3600, type: p.get("type") || "" };
}
/* turn those tokens into a normal login */
export async function cloudAdopt(t) {
  const r = await tfetch(BASE + "/auth/v1/user", { headers: H(t.access_token) });
  const u = await r.json().catch(() => ({}));
  if (!r.ok || !u.id) throw new Error(errMsg(u, "This link has expired — please try again."));
  setSession({ access_token: t.access_token, refresh_token: t.refresh_token, expires_at: Date.now() + t.expires_in * 1000, user: u });
  return u;
}
/* v134: "Login as" — turn the one-time link from the admin into tokens (then Auth adopts them like an email link) */
export async function cloudVerifyHash(token_hash) {
  let last = {};
  for (const type of ["magiclink", "email"]) {
    const r = await tfetch(BASE + "/auth/v1/verify", { method: "POST", headers: H(), body: JSON.stringify({ type, token_hash }) });
    const j = await r.json().catch(() => ({})); last = j;
    if (r.ok && j.access_token) return { access_token: j.access_token, refresh_token: j.refresh_token || "", expires_in: j.expires_in || 3600, type: "magiclink" };
  }
  throw new Error(errMsg(last, "This login link has expired — click Login again in the admin panel."));
}
/* set a new password for the logged-in account (used by the reset link) */
export async function cloudSetPassword(password) {
  const t = await token(); if (!t) throw new Error("This reset link has expired — ask for a new one.");
  const r = await tfetch(BASE + "/auth/v1/user", { method: "PUT", headers: H(t), body: JSON.stringify({ password }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(errMsg(j, "Could not save the new password"));
  const s = getSession(); if (s && j.id) setSession({ ...s, user: j });
  return j;
}

/* v238: change your own name, email or password (Settings → Account) */
export async function cloudUpdateUser(o) {
  const t = await token(); if (!t) throw new Error("Please log in again, then try once more.");
  const r = await tfetch(BASE + "/auth/v1/user" + (o.email ? "?redirect_to=" + encodeURIComponent(appUrl()) : ""), { method: "PUT", headers: H(t), body: JSON.stringify(o) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(/same|different from the old/i.test(errMsg(j, "")) ? "The new password must be different from the old one." : /reauth|nonce/i.test(errMsg(j, "")) ? "For safety, log out and log in again, then change it." : errMsg(j, "Could not save the change"));
  const s = getSession(); if (s && j.id) setSession({ ...s, user: j });
  return j;
}
/* ---------------- sync ---------------- */
/* v199: the browser's storage functions are looked up when they are used (not when this file loads) — so project lists go to
   the big store (bigstore.js) even though this file can load before it */
const N_SET = Storage.prototype.setItem, N_REM = Storage.prototype.removeItem, N_GET = Storage.prototype.getItem;
const B = () => (typeof window !== "undefined" && window.__lbStore) || null;
const _set = function (k, v) { const b = B(); return (b ? b.set : N_SET).call(this, k, v); };
const _rem = function (k) { const b = B(); return (b ? b.rem : N_REM).call(this, k); };
const _get = function (k) { const b = B(); return (b ? b.get : N_GET).call(this, k); };
let uid = null, email = null, patched = false;
const pending = new Map(); let timer = 0;
export let lastStatus = { s: "saved", why: "" };
const status = (s, why = "") => { lastStatus = { s, why }; window.dispatchEvent(new CustomEvent("lb-cloud", { detail: s, why })); };
/* turn technical errors into one clear sentence */
const reason = (m = "") => /does not exist|could not find the table|schema cache|PGRST205|42P01/i.test(m) ? "The cloud table isn't created yet. In Supabase → SQL Editor, run launchbuilder-supabase.sql, then reload."
  : /jwt|401|expired|invalid token/i.test(m) ? "Your login expired. Log out and log in again."
  : /row-level security|permission|42501|403/i.test(m) ? "Supabase security rules are blocking saves. Run launchbuilder-supabase.sql again."
  : /timeout|didn't answer/i.test(m) ? "Supabase isn't answering. If your project is paused: supabase.com → your project → Restore. Working from this browser's copy."
  : /fetch|network|failed to fetch|internet/i.test(m) ? "No internet connection — will retry."
  : m ? "Cloud error: " + m : "Couldn't reach the cloud — will retry.";
/* remember what was last synced, so an old/empty browser can never overwrite newer work */
const hash = (v) => { let h = 5381; const t = String(v); for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return t.length + ":" + h; };
/* v120: free browser storage safely — only removes things that are rebuilt anyway or already saved in the cloud / on your server */
export function freeSpace(more = false) {
  const ls = localStorage, keys = []; for (let i = 0; i < ls.length; i++) keys.push(ls.key(i));
  const me = String(email || (() => { try { return JSON.parse(ls.getItem(SK)).user.email; } catch { return ""; } })() || "").toLowerCase();
  const saved = (k) => { const v = ls.getItem(k), m = ls.getItem("lb_synced_" + k); return v != null && m != null && m === hash(v); };
  const rm = (k) => { _rem.call(ls, k); _rem.call(ls, "lb_synced_" + k); };
  /* 1) short-lived helpers */
  keys.filter((k) => /^lb_(studio_go|tpl_go|tpl_ai|ai_go|edit_go|subs_cache|aireview_)/.test(k)).forEach((k) => _rem.call(ls, k));
  /* 2) other accounts' data in this browser that is already in the cloud — it comes back when that account logs in */
  keys.filter((k) => SYNC.some((p) => k.startsWith(p)) && (!me || !k.endsWith(me)) && saved(k)).forEach(rm);
  /* 3) old versions (undo history) inside projects and drafts */
  keys.filter((k) => /^lb_(pages|drafts)_/.test(k)).forEach((k) => { try { const l = JSON.parse(ls.getItem(k) || "[]"); if (Array.isArray(l) && l.some((p) => p && p.versions && p.versions.length)) _set.call(ls, k, JSON.stringify(l.map((p) => ({ ...p, versions: [] })))); } catch { /* ignore */ } });
  /* 4) still full: big lists of this account that are safely in the cloud (Lead Finder results, activity log) — they reload from the cloud */
  if (more) keys.filter((k) => /^lb_(lf_|events_|evsync_)/.test(k) && saved(k)).forEach(rm);
}
const SYNCED = (k) => "lb_synced_" + k + email;
const parse = (v) => { try { return JSON.parse(v); } catch { return undefined; } };
const isEmpty = (x) => x == null || (Array.isArray(x) && !x.length) || (typeof x === "object" && !Array.isArray(x) && !Object.keys(x).length);
const stamp = (x) => +((x && (x.updated || x.edited || x.ts || x.created)) || 0);
/* v151: lists of things with an id (projects, drafts, forms, calendars, templates, courses) — never lose one by accident.
   What THIS device deleted on purpose is remembered ("tombstones"), so a deleted item doesn't come back either. */
const UNION = ["lb_pages_", "lb_drafts_", "lb_forms_", "lb_cal_", "lb_mytpl_", "lb_lms_"];
const TK = (p) => "lb_tomb_" + p + email;
const noBase = new Set();   /* lists written on this device while it had no copy yet — joined with the saved copy before upload */
const tombs = (p) => { try { return JSON.parse(localStorage.getItem(TK(p)) || "{}") || {}; } catch { return {}; } };
const idOf = (it) => it && (it.id || it.lid);
function noteTombs(p, oldV, newV) {
  if (!UNION.includes(p)) return;
  const o = parse(oldV), n = parse(newV); if (!Array.isArray(o) || !Array.isArray(n)) return;
  const now = new Set(n.map(idOf).filter(Boolean)), gone = o.map(idOf).filter((id) => id && !now.has(id)), t = tombs(p); let ch = false;
  gone.forEach((id) => { t[id] = Date.now(); ch = true; }); now.forEach((id) => { if (t[id]) { delete t[id]; ch = true; } });
  if (!ch) return; const keep = Object.entries(t).sort((a, b) => b[1] - a[1]).slice(0, 1000);
  try { _set.call(localStorage, TK(p), JSON.stringify(Object.fromEntries(keep))); } catch { /* full */ }
}
/* my copy wins, but anything only the other copy has (and I didn't delete) is kept too */
function unionVals(p, cv, lv) {
  if (!UNION.includes(p)) return lv;
  const c = parse(cv), l = parse(lv); if (!Array.isArray(c) || !Array.isArray(l) || c.some((x) => !idOf(x)) || l.some((x) => !idOf(x))) return lv;
  const have = new Set(l.map(idOf)), t = tombs(p), add = c.filter((x) => !have.has(idOf(x)) && !(t[idOf(x)] && t[idOf(x)] >= stamp(x)));
  return add.length ? JSON.stringify([...l, ...add]) : lv;
}
/* combine cloud + this browser: keep every project/form/lead/etc. (newest version of each) */
function mergeVals(cv, lv) {
  const c = parse(cv), l = parse(lv);
  if (lv == null || l === undefined || isEmpty(l)) return cv;
  if (cv == null || c === undefined || isEmpty(c)) return lv;
  if (Array.isArray(c) && Array.isArray(l)) {
    const out = new Map(), extra = [];
    [...c, ...l].forEach((it) => { const id = it && (it.id || it.lid); if (!id) { extra.push(it); return; } const o = out.get(id); if (!o || stamp(it) > stamp(o)) out.set(id, it); });
    return JSON.stringify([...out.values(), ...extra.filter((x, i) => extra.findIndex((y) => JSON.stringify(y) === JSON.stringify(x)) === i)]);
  }
  if (typeof c === "object" && typeof l === "object" && !Array.isArray(c) && !Array.isArray(l)) return JSON.stringify({ ...l, ...c });
  return cv;
}
const cloudKey = (k) => { if (!email || !k.endsWith(email)) return null; const p = k.slice(0, -email.length); return SYNC.includes(p) ? p : null; };

/* v154: every id THIS tab has seen in a list. When two tabs are open, the older tab doesn't know what the other tab just added —
   so when it saves, anything it has never seen is KEPT (not treated as deleted). Only things you removed here are removed. */
const seen = new Map(), seenV = new Map();
function see(ck, v) {
  if (!UNION.includes(ck) || v == null || seenV.get(ck) === v) return; seenV.set(ck, v);
  const a = parse(v); if (!Array.isArray(a)) return; let st = seen.get(ck); if (!st) seen.set(ck, (st = new Set()));
  a.forEach((x) => { const id = idOf(x); if (id) st.add(id); });
}
/* v186: forms and calendars are removed ONLY when you press Delete. A list saved without one of them (an old screen, a slow
   sync, another tab) can never make it disappear — it stays in your list, today, tomorrow and on every device. */
/* v201: projects too — a saved project leaves the list ONLY when you press Delete (or move it to Drafts). A list without it
   (an old tab, an empty browser, a slow sync) can never make it disappear. */
const STRICT = ["lb_forms_", "lb_cal_", "lb_pages_"];
const asked = new Set();
/* v191: forms / calendars you DELETED are listed in "lb_dels_" (saved in the cloud too, so every device knows).
   Anything else is never dropped: every copy that comes from the cloud is JOINED with this browser's list. */
const DELK = "lb_dels_";
const dels = () => { try { return (email && JSON.parse(_get.call(localStorage, DELK + email) || "{}")) || {}; } catch { return {}; } };
/* v211: a deletion is stored as +time, a "brought back" (saved again from Drafts) as -time. The newest one wins on every device,
   so a project saved back from Drafts can't be removed again by an older "deleted" mark from the cloud. */
const isDel = (d, id) => (Number(d[id]) || 0) > 0;
export const isDeleted = (id) => !!(id && (isDel(dels(), id) || (tombs("lb_forms_")[id]) || (tombs("lb_cal_")[id])));
const putDels = (d) => { if (!email) return; const keep = Object.entries(d).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 2000); try { localStorage.setItem(DELK + email, JSON.stringify(Object.fromEntries(keep))); } catch { /* full */ } };
if (typeof window !== "undefined") { window.lbDeleted = (id) => { if (!id) return; asked.add(id); putDels({ ...dels(), [id]: Date.now() }); }; window.lbRestored = (id) => { if (!id) return; asked.delete(id); putDels({ ...dels(), [id]: -Date.now() }); }; }
function strictJoin(p, cv, lv) {
  if (p === DELK) { const c = parse(cv), l = parse(lv); if (!(c && l && typeof c === "object" && typeof l === "object")) return null; const o = { ...c }; Object.entries(l).forEach(([k2, v2]) => { if (!(k2 in o) || Math.abs(Number(v2) || 0) >= Math.abs(Number(o[k2]) || 0)) o[k2] = v2; }); return JSON.stringify(o); }
  if (!STRICT.includes(p)) return null;
  const c = parse(cv), l = parse(lv); if (!Array.isArray(c) || !Array.isArray(l)) return null;
  const d = dels(), out = new Map();
  c.forEach((x) => { const id = idOf(x); if (id && !isDel(d, id)) out.set(id, x); });
  l.forEach((x) => { const id = idOf(x); if (!id || isDel(d, id)) return; const o = out.get(id); if (!o || stamp(x) > stamp(o)) out.set(id, x); });
  return JSON.stringify([...out.values()]);
}
/* a form brought back (Recover forms, undo) is no longer "deleted" */
function undel(ck, ov, v) { if (!STRICT.includes(ck)) return; const d = dels(), o = new Set((parse(ov) || []).map(idOf)), back = (parse(v) || []).map(idOf).filter((id) => id && isDel(d, id) && !o.has(id)); if (!back.length) return; back.forEach((id) => { d[id] = -Date.now(); asked.delete(id); }); setTimeout(() => putDels({ ...dels(), ...Object.fromEntries(back.map((id) => [id, d[id]])) }), 0); }
function keepUnseen(ck, ov, v) {
  if (!UNION.includes(ck) || ov == null || ov === v) return v;
  const o = parse(ov), n = parse(v), st = seen.get(ck) || new Set(); if (!Array.isArray(o) || !Array.isArray(n)) return v;
  const strict = STRICT.includes(ck);
  const have = new Set(n.map(idOf)), extra = o.filter((x) => { const id = idOf(x); return id && !have.has(id) && (strict ? !asked.has(id) : !st.has(id)); });
  if (strict) o.forEach((x) => { const id = idOf(x); if (id && !have.has(id)) asked.delete(id); });
  return extra.length ? JSON.stringify([...n, ...extra]) : v;
}
function patch() {
  if (patched) return; patched = true;
  Storage.prototype.getItem = function (k) {
    const v = _get.call(this, k);
    if (this === window.localStorage) { const ck = cloudKey(k); if (ck) see(ck, v); }
    return v;
  };
  Storage.prototype.setItem = function (k, v) {
    if (this !== window.localStorage) return _set.call(this, k, v);
    /* full → free space, try again; still full → it is at least sent to the cloud, so nothing is lost */
    { const ck0 = cloudKey(k); if (ck0) { const ov = _get.call(this, k); if (ov == null && UNION.includes(ck0)) noBase.add(ck0); const v0 = String(v); v = keepUnseen(ck0, ov, v0); undel(ck0, ov, v); if (v !== v0) setTimeout(() => window.dispatchEvent(new CustomEvent("lb-cloud-pull", { detail: [ck0] })), 0); noteTombs(ck0, ov, v); see(ck0, v); } }
    try { _set.call(this, k, v); } catch (e) { freeSpace(false); try { _set.call(this, k, v); } catch { freeSpace(true); try { _set.call(this, k, v); } catch (e3) { queue(k, String(v)); throw e3; } } }
    queue(k, String(v));
  };
  Storage.prototype.removeItem = function (k) { _rem.call(this, k); if (this === window.localStorage) queue(k, null); };
}
/* v122: when THIS device last changed each item — an older copy from Supabase / the server must never replace a newer change made here */
const LWK = (k) => "lb_lw_" + k + email;
const getLW = (k) => +(localStorage.getItem(LWK(k)) || 0);
const setLW = (k) => { try { _set.call(localStorage, LWK(k), String(Date.now())); } catch { /* full */ } };
function queue(k, v) {
  const ck = cloudKey(k); if (!ck || !uid) return;
  if (v !== null && localStorage.getItem(SYNCED(ck)) === hash(v)) return; // identical to the cloud copy
  pending.set(ck, v); setLW(ck); status("saving");
  clearTimeout(timer); timer = setTimeout(flush, 1200);
}
/* v260: what the server already has of each big list, item by item: { v: server version, h: { id: fingerprint } } */
const PATCHABLE = ["lb_pages_", "lb_drafts_", "lb_mytpl_", "lb_lms_"];
const IMK = (k) => "lb_im_" + k + email;
function splitList(v) { const a = parse(v); if (!Array.isArray(a) || !a.length) return null; const ids = [], strs = []; for (const x of a) { const id = idOf(x); if (!id || typeof id !== "string" && typeof id !== "number") return null; ids.push(String(id)); strs.push(JSON.stringify(x)); } if (new Set(ids).size !== ids.length) return null; return { ids, strs }; }
function rememberParts(k, v, ver) {
  if (!PATCHABLE.includes(k)) return;
  const sp = v != null && "[" + (splitList(v)?.strs || []).join(",") + "]" === v ? splitList(v) : null;
  try { if (!sp) { _rem.call(localStorage, IMK(k)); return; } const h = {}; sp.ids.forEach((id, i) => { h[id] = hash(sp.strs[i]); }); _set.call(localStorage, IMK(k), JSON.stringify({ v: String(ver), h })); } catch { /* full — next save sends the whole list */ }
}
async function patchSend(items, t) {
  const rest = [], done = [];
  for (const it of items) {
    const [k, v] = it; let m = null; try { m = JSON.parse(_get.call(localStorage, IMK(k)) || "null"); } catch { m = null; }
    const sp = PATCHABLE.includes(k) && v != null && m && m.v ? splitList(v) : null;
    if (!sp || "[" + sp.strs.join(",") + "]" !== v) { rest.push(it); continue; }
    const up = {}; sp.ids.forEach((id, i) => { if (m.h[id] !== hash(sp.strs[i])) up[id] = sp.strs[i]; });
    let j; try { j = await srv({ action: "kv_patch", key: k, base: m.v, ids: sp.ids, up }, t, Math.min(180000, 30000 + Math.round(Object.values(up).reduce((n, x) => n + x.length, 0) / 40))); } catch { rest.push(it); continue; }
    if (!j.t) { rest.push(it); continue; }   /* the server asks for the full list once (another device saved) */
    sstamps[k] = j.t; rememberParts(k, v, j.t); done.push(k);
  }
  return { rest, done };
}
export async function flush() {
  clearTimeout(timer); if (!pending.size || !uid) return;
  const items = [...pending.entries()]; pending.clear();
  const t = await token();
  /* v151: a list made on a device that didn't have the saved copy yet must not replace it — keep both */
  if (t) for (const it of items) { if (!noBase.has(it[0]) || it[1] == null) continue; noBase.delete(it[0]);
    try { const r = ((await srv({ action: "kv_get", keys: [it[0]] }, t, 30000)).rows || [])[0]; if (r && r.value) { const j = strictJoin(it[0], r.value, it[1]), nx = j != null ? j : unionVals(it[0], r.value, it[1]); if (nx !== it[1]) { it[1] = nx; try { _set.call(localStorage, it[0] + email, nx); } catch { /* full */ } window.dispatchEvent(new CustomEvent("lb-cloud-pull", { detail: [it[0]] })); } } } catch { /* server not reachable */ } }
  if (!t) { status("offline", reason("jwt expired")); items.forEach(([k, v]) => pending.set(k, v)); return; }
  const up = items.filter(([k, v]) => v !== null && !SRV_ONLY.includes(k)).map(([key, value]) => ({ user_id: uid, key, value, updated_at: new Date().toISOString() }));
  const del = items.filter(([k, v]) => v === null && !SRV_ONLY.includes(k)).map(([k]) => k);
  let okS = false, okV = false, err = "";
  try {
    if (up.length) {
      /* v199: a big project list needs longer than 12 seconds on a slow connection — the wait grows with the size (never gives up too early) */
      const body = JSON.stringify(up), ms = Math.min(180000, 15000 + Math.round(body.length / 40));
      const r = await tfetch(BASE + "/rest/v1/lb_user_data?on_conflict=user_id,key", { method: "POST", headers: { ...H(t), Prefer: "resolution=merge-duplicates,return=minimal" }, body }, ms);
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).message || "save failed");
    }
    for (const k of del) await tfetch(BASE + `/rest/v1/lb_user_data?user_id=eq.${uid}&key=eq.${encodeURIComponent(k)}`, { method: "DELETE", headers: H(t) });
    okS = true; up.forEach((x) => { stamps[x.key] = x.updated_at; });
  } catch (e) { err = e.message; }
  /* v260: projects / drafts / templates / courses → send ONLY the items that changed (was: the whole list on every save) */
  let rest = items, patched = [];
  try { const r = await patchSend(items, t); rest = r.rest; patched = r.done; } catch { rest = items; patched = []; }
  try {
    if (rest.length) { const j = await srv({ action: "kv_put", items: rest.map(([key, value]) => ({ key, value })) }, t, Math.min(180000, 60000 + Math.round(rest.reduce((n, [, v]) => n + (v ? v.length : 0), 0) / 40))); Object.entries(j.saved || {}).forEach(([k, v]) => { sstamps[k] = v; rememberParts(k, rest.find((x) => x[0] === k)?.[1], v); }); }
    okV = true; } catch { okV = patched.length === items.length; /* server copy failed — Supabase still has it */ }
  /* v200: server-only lists count as saved only when YOUR server confirmed them — otherwise they are sent again */
  const srvLeft = okV ? [] : items.filter(([k]) => SRV_ONLY.includes(k));
  if ((okS || okV) && !srvLeft.length) { up.forEach((x) => _set.call(localStorage, SYNCED(x.key), hash(x.value))); if (okV) items.forEach(([k, v]) => { if (v != null && SRV_ONLY.includes(k)) _set.call(localStorage, SYNCED(k), hash(v)); }); status("saved"); return; }
  if (okS) { up.forEach((x) => _set.call(localStorage, SYNCED(x.key), hash(x.value))); srvLeft.forEach(([k, v]) => { if (!pending.has(k)) pending.set(k, v); }); err = err || "Your server didn't answer — projects will be sent again"; }
  else items.forEach(([k, v]) => { if (!pending.has(k)) pending.set(k, v); });
  status("offline", reason(err)); clearTimeout(timer); timer = setTimeout(flush, 10000);   // try again later
}
/* call after login (or when the app opens): downloads everything, then keeps saving changes */
export async function startCloud(user) {
  uid = user.id; email = (user.email || "").toLowerCase(); patch(); status("loading");
  const t = await token(); if (!t) { status("offline", reason("jwt expired")); return false; }
  let rows = [], supaErr = "", srows = null;
  /* v199: both copies are downloaded at the same time (was one after the other) — opening is about twice as fast */
  await Promise.all([
    (async () => { try {
      const r = await tfetch(BASE + "/rest/v1/lb_user_data?select=key,value,updated_at" + SUPA_SKIP, { headers: H(t) }, 30000);
      if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.message || j.code || "HTTP " + r.status); }
      rows = await r.json();
    } catch (e) { supaErr = e.message; console.warn("cloud load:", e.message); } })(),
    (async () => { try { srows = (await srv({ action: "kv_get" }, t, 30000)).rows || []; } catch (e) { console.warn("server copy:", e.message); } })(),
  ]);
  /* v200: a big list your server doesn't have yet (or the server can't be reached) → read the older Supabase copy once, so nothing is ever missing */
  { const have = new Set((srows || []).map((x) => x.key)), miss = SRV_ONLY.filter((k) => !have.has(k));
    if (miss.length && !supaErr) try { const r = await tfetch(BASE + `/rest/v1/lb_user_data?select=key,value,updated_at&key=in.(${miss.join(",")})`, { headers: H(t) }, 60000); if (r.ok) rows = rows.concat(await r.json()); } catch { /* not reachable */ } }
  if (supaErr && !srows) { status("offline", reason(supaErr)); return false; }
  rows.forEach((x) => { stamps[x.key] = x.updated_at; }); (srows || []).forEach((x) => { sstamps[x.key] = x.t; });
  /* newest copy of each item, from Supabase or from your server */
  const supaVal = new Map(rows.map((x) => [x.key, x.value])), srvVal = new Map((srows || []).map((x) => [x.key, x.value]));
  const cloud = new Map(supaVal), ctime = new Map(rows.map((x) => [x.key, Date.parse(x.updated_at) || 0]));
  (srows || []).forEach((x) => { if (!cloud.has(x.key) || x.t > (ctime.get(x.key) || 0)) { cloud.set(x.key, x.value); ctime.set(x.key, x.t); } });
  let changed = false;
  SYNC.forEach((p) => {
    const lv = localStorage.getItem(p + email), cv = cloud.has(p) ? cloud.get(p) : null, last = localStorage.getItem(SYNCED(p));
    let next;
    if (cv == null) next = lv;                                   // only this browser has it → upload
    else if (lv != null && getLW(p) && getLW(p) + 2000 >= (ctime.get(p) || 0)) next = unionVals(p, cv, lv);   // changed here after the newest cloud copy → keep mine (+ anything only the cloud has)
    else if (lv == null || (last && last === hash(lv))) next = cv; // this browser has no unsaved changes → take the cloud copy
    else next = mergeVals(cv, lv);                               // both changed → keep everything
    if (cv != null && lv != null) { const j = strictJoin(p, cv, lv); if (j != null) next = j; }   // v191: forms / calendars: never dropped
    if (next == null) return;
    if (next !== lv) { changed = true; try { _set.call(localStorage, p + email, next); } catch (e) { console.warn("browser storage full", e); } }
    if (next !== cv || (!supaErr && !SRV_ONLY.includes(p) && supaVal.get(p) !== next) || (srows && srvVal.get(p) !== next)) pending.set(p, next); else _set.call(localStorage, SYNCED(p), hash(next));
  });
  if (pending.size) await flush(); else status("saved");
  startLive();
  return { ok: true, changed };
}
/* ---------- live updates: see changes from your other devices within ~15 seconds ---------- */
let liveT = 0, pulling = false;
export async function pullCloud() {
  if (!uid || pulling || pending.size) return [];
  pulling = true;
  try {
    const t = await token(); if (!t) return [];
    const got = new Map();   /* key → { value, time } — the newest copy from either place */
    const older = new Map();   /* copies older than my last change: not used as-is, but nothing they have is lost (v151) */
    const take = (key, value, time) => { if (time && time <= getLW(key) + 2000) { if (value != null && UNION.includes(key)) older.set(key, value); return; } const o = got.get(key); if (value != null && (!o || time > o.time)) got.set(key, { value, time }); };   // older than my own last change → ignore
    try {
      const r = await tfetch(BASE + "/rest/v1/lb_user_data?select=key,updated_at" + SUPA_SKIP, { headers: H(t) }, 8000);
      if (r.ok) {
        const keys = (await r.json()).filter((x) => SYNC.includes(x.key) && !SRV_ONLY.includes(x.key) && Date.parse(x.updated_at) !== Date.parse(stamps[x.key] || 0)).map((x) => x.key);
        if (keys.length) {
          const r2 = await tfetch(BASE + `/rest/v1/lb_user_data?select=key,value,updated_at&key=in.(${keys.map(encodeURIComponent).join(",")})`, { headers: H(t) }, 15000);
          if (r2.ok) for (const x of await r2.json()) { stamps[x.key] = x.updated_at; take(x.key, x.value, Date.parse(x.updated_at) || 0); }
        }
      }
    } catch { /* Supabase not reachable — the server copy still works */ }
    try {
      const keys = ((await srv({ action: "kv_get", list: 1 }, t, 8000)).rows || []).filter((x) => SYNC.includes(x.key) && x.t !== sstamps[x.key]).map((x) => x.key);
      if (keys.length) for (const x of (await srv({ action: "kv_get", keys }, t, 30000)).rows || []) { sstamps[x.key] = x.t; take(x.key, x.value, x.t); }
    } catch { /* server not reachable */ }
    const changed = [];
    for (const [key, v] of older) {
      if (got.has(key) || pending.has(key)) continue;
      const lv = localStorage.getItem(key + email); if (lv == null) continue;
      const j = strictJoin(key, v, lv), next = j != null ? j : unionVals(key, v, lv); if (next === lv) continue;
      try { _set.call(localStorage, key + email, next); } catch { continue; }
      pending.set(key, next); setLW(key); changed.push(key);
    }
    for (const [key, x] of [...got].sort((a, b) => (a[0] === DELK ? -1 : b[0] === DELK ? 1 : 0))) {
      if (pending.has(key)) continue;               // you're editing it right now — keep yours
      const lv = localStorage.getItem(key + email), last = localStorage.getItem(SYNCED(key));
      let next = lv == null || (last && last === hash(lv)) ? x.value : mergeVals(x.value, lv);
      if (lv != null) { const j = strictJoin(key, x.value, lv); if (j != null) next = j; }
      if (next === lv) continue;
      try { _set.call(localStorage, key + email, next); } catch { continue; }
      _set.call(localStorage, SYNCED(key), hash(next)); changed.push(key);
      if (next !== x.value) pending.set(key, next);
    }
    if (changed.includes(DELK)) { const d = dels(); STRICT.forEach((k) => { const lv = localStorage.getItem(k + email), l = parse(lv); if (!Array.isArray(l)) return; const n = l.filter((x) => !isDel(d, idOf(x))); if (n.length === l.length) return; const nv = JSON.stringify(n); try { _set.call(localStorage, k + email, nv); } catch { return; } pending.set(k, nv); setLW(k); changed.push(k); }); }
    if (pending.size) flush();
    if (changed.length) window.dispatchEvent(new CustomEvent("lb-cloud-pull", { detail: changed }));
    return changed;
  } catch { return []; } finally { pulling = false; }
}
export function startLive() {
  if (liveT) return;
  liveT = setInterval(() => { if (document.visibilityState === "visible") pullCloud(); }, 15000);
  window.addEventListener("focus", () => pullCloud());
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") pullCloud(); });
}
window.addEventListener("beforeunload", () => { if (pending.size) flush(); });
/* v199: send waiting changes the moment the tab is hidden or closed (switching tabs, closing the AI Studio tab) — not 1 second later */
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden" && pending.size) flush(); });
window.addEventListener("pagehide", () => { if (pending.size) flush(); });
/* v201: "Bring back projects" — every copy that exists anywhere: your server (now + its automatic backups) and Supabase.
   Only READS; nothing is changed or deleted here. */
export async function cloudCopies(keys) {
  const t = await token(), out = []; if (!t) return { copies: out, err: "Please log in again." };
  let err = "";
  try { ((await srv({ action: "kv_get", keys }, t, 90000)).rows || []).forEach((r) => out.push({ src: "your server", key: r.key, value: r.value, t: r.t })); } catch (e) { err = e.message; }
  try { const r = await tfetch(BASE + `/rest/v1/lb_user_data?select=key,value,updated_at&key=in.(${keys.join(",")})`, { headers: H(t) }, 90000); if (r.ok) (await r.json()).forEach((x) => out.push({ src: "Supabase", key: x.key, value: x.value, t: Date.parse(x.updated_at) || 0 })); } catch { /* not reachable */ }
  for (const k of keys) {
    try { const h = await srv({ action: "kv_hist", hkey: k }, t, 30000);
      for (const c of (h.copies || []).slice(0, 20)) { try { const v = (await srv({ action: "kv_hist", hkey: k, t: c.t }, t, 90000)).value; out.push({ src: "server backup", key: k, value: v, t: c.t * 1000 }); } catch { /* gone */ } } } catch { /* server not reachable */ }
  }
  return { copies: out, err };
}
/* v199: is anything still waiting to be saved to the cloud? (the app shows "Saving…" until it is) */
export const cloudPending = () => pending.size > 0;

/* SHA-256 that also works on plain http:// (browsers block crypto.subtle there) */
export async function sha256(s) {
  if (window.crypto && crypto.subtle) return [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  const b = new TextEncoder().encode(s), l = b.length, n = (((l + 9) >> 6) + 1) << 6, m = new Uint8Array(n); m.set(b); m[l] = 0x80;
  const dv = new DataView(m.buffer); dv.setUint32(n - 4, l * 8); dv.setUint32(n - 8, Math.floor(l / 0x20000000));
  let h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]; const w = new Array(64), r = (x, y) => (x >>> y) | (x << (32 - y));
  for (let i = 0; i < n; i += 64) {
    for (let t = 0; t < 16; t++) w[t] = dv.getUint32(i + t * 4);
    for (let t = 16; t < 64; t++) { const s0 = r(w[t - 15], 7) ^ r(w[t - 15], 18) ^ (w[t - 15] >>> 3), s1 = r(w[t - 2], 17) ^ r(w[t - 2], 19) ^ (w[t - 2] >>> 10); w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0; }
    let [a, b2, c, d, e, f, g, hh] = h;
    for (let t = 0; t < 64; t++) { const S1 = r(e, 6) ^ r(e, 11) ^ r(e, 25), ch = (e & f) ^ (~e & g), t1 = (hh + S1 + ch + K[t] + w[t]) | 0, S0 = r(a, 2) ^ r(a, 13) ^ r(a, 22), mj = (a & b2) ^ (a & c) ^ (b2 & c), t2 = (S0 + mj) | 0; hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b2; b2 = a; a = (t1 + t2) | 0; }
    h = [h[0] + a, h[1] + b2, h[2] + c, h[3] + d, h[4] + e, h[5] + f, h[6] + g, h[7] + hh].map((x) => x | 0);
  }
  return h.map((x) => (x >>> 0).toString(16).padStart(8, "0")).join("");
}
