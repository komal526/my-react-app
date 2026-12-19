// v227 — WhatsApp → Flows: build automatic chats by joining steps on a canvas, then test them before going live.
import { Dictate } from "./waVoice.jsx";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { wb, tplBody, varCount } from "./waKit.js";
import { EmojiPicker } from "./waPick.jsx";
import { CATS, NT, PALETTE, OPS, TRIG, outs, uid, newNode, label, starter, trigText, simNew, simStartFlow, simAnswer, check, hard } from "./flowKit.js";

/* ---------- icons ---------- */
const P = {
  bolt: <path d="M13 3 5 14h6l-1 7 8-11h-6z" />, chat: <path d="M4 5h16v11H9l-5 4z" />, image: <><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 9" /></>,
  reply: <><rect x="3" y="4" width="18" height="6" rx="2" /><rect x="3" y="14" width="18" height="6" rx="2" /></>, list: <path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" />,
  link: <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />, doc: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h4" /></>,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01" /></>, branch: <><circle cx="6" cy="6" r="2.2" /><circle cx="6" cy="18" r="2.2" /><circle cx="18" cy="9" r="2.2" /><path d="M6 8.2v7.6M18 11.2c0 3-3 4-7.5 5.5" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>, globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18" /></>,
  flow: <><rect x="3" y="4" width="7" height="5" rx="1.5" /><rect x="14" y="15" width="7" height="5" rx="1.5" /><path d="M6.5 9v3.5a2 2 0 0 0 2 2h6M12 12l2.5 2.5L12 17" /></>,
  tag: <><path d="M3 12V4h8l10 10-8 8z" /><circle cx="7.5" cy="8.5" r="1.3" /></>, field: <><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M7 10v4M10 12h7" /></>, user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  bell: <path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0" />, person: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M17 11l2 2 3.5-3.5" /></>,
  sparkle: <path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" />, stop: <rect x="6" y="6" width="12" height="12" rx="2.5" />,
  back: <path d="M15 5l-7 7 7 7" />, search: <><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4-4" /></>, play: <path d="M7 4.5v15l12.5-7.5z" />, plus: <path d="M12 5v14M5 12h14" />, minus: <path d="M5 12h14" />,
  fit: <path d="M4 9V5h4M20 9V5h-4M4 15v4h4M20 15v4h-4" />, copy: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" /></>,
  trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />, x: <path d="M6 6l12 12M18 6 6 18" />, check: <path d="m5 12 5 5 9-10" />, warn: <path d="M12 3 2 20h20zM12 10v4M12 17h.01" />,
  send: <path d="M4 12 20 4l-6 16-3-7z" />, edit: <path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4" />, dots: <path d="M5 12h.01M12 12h.01M19 12h.01" />, save: <path d="M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6" />,
};
export const Ic = ({ n, s = 16, w = 1.9 }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[n]}</svg>;
const colorOfType = (t) => CATS[NT[t].cat].c;
const ago = (s) => { if (!s) return "never"; const m = Math.round((Date.now() / 1000 - s) / 60); return m < 1 ? "just now" : m < 60 ? m + " min ago" : m < 1440 ? Math.round(m / 60) + " h ago" : Math.round(m / 1440) + " d ago"; };
const clone = (x) => JSON.parse(JSON.stringify(x));

export default function WaFlows(props) {
  const [aiOpen, setAiOpen] = useState(false);
  const [flows, setFlows] = useState(null), [err, setErr] = useState(""), [edit, setEdit] = useState(null), [busy, setBusy] = useState("");
  const load = useCallback(() => wb("flows").then((r) => { setFlows(r.flows || []); setErr(""); }).catch((e) => { setErr(e.message); setFlows((f) => f || []); }), []);
  useEffect(() => { load(); }, [load]);
  const [hideT, setHideT] = useState(() => { try { return +localStorage.getItem("lb_wfl_errhide") || 0; } catch { return 0; } });
  const fe0 = props.me && props.me.flow_err, fe = fe0 && fe0.t !== hideT && Date.now() / 1000 - fe0.t < 172800 ? fe0 : null;
  const open = (f) => setEdit(clone(f));
  const create = (kind) => { const s = starter(kind); open({ id: uid("f"), on: false, ...s, isNew: true }); };
  const dup = async (f) => { setBusy(f.id); try { const c = clone(f); c.id = uid("f"); c.name = (f.name + " (copy)").slice(0, 80); c.on = false; await wb("flow_save", { flow: c }); await load(); } catch (e) { setErr(e.message); } setBusy(""); };
  const del = async (f) => { setBusy(f.id); try { await wb("flow_del", { id: f.id }); await load(); } catch (e) { setErr(e.message); } setBusy(""); };
  const toggle = async (f) => {
    const probs = hard(f); if (!f.on && probs.length) { setErr(`“${f.name}” can't go live yet — ${probs[0]} Open it to fix.`); return; }
    setFlows((a) => a.map((x) => (x.id === f.id ? { ...x, on: !f.on } : x))); try { await wb("flow_on", { id: f.id, on: !f.on }); } catch (e) { setErr(e.message); load(); }
  };
  if (edit) return <Builder {...props} flow={edit} all={flows || []} onClose={(changed) => { setEdit(null); if (changed) load(); }} />;
  return (
    <div className="wfl">
      <div className="wfl-head">
        <div><h2>Chat flows</h2><p>Automatic WhatsApp chats — greet, show buttons, ask questions, save the lead and tell your team. A flow answers first; when no flow matches, the AI Chat Buddy replies.</p></div>
        <div className="wfl-hb"><button className="wfl-btn ai" onClick={() => setAiOpen(true)}>✨ Make flow with AI</button><button className="wfl-btn go" onClick={() => create("blank")}><Ic n="plus" />New flow</button></div>
      </div>
      {err && <div className="wfl-err"><Ic n="warn" s={15} /><span>{err}</span><button onClick={() => setErr("")} aria-label="Close"><Ic n="x" s={14} /></button></div>}
      {fe && <div className="wfl-err soft"><Ic n="warn" s={15} /><span><b>Last problem with a flow ({ago(fe.t)}):</b> {fe.m}</span><button onClick={() => { try { localStorage.setItem("lb_wfl_errhide", String(fe.t)); } catch { /* */ } setHideT(fe.t); }} aria-label="Hide"><Ic n="x" s={14} /></button></div>}
      {aiOpen && <AiFlow onClose={() => setAiOpen(false)} onMade={(f) => { setAiOpen(false); open({ ...f, id: uid("f"), on: false, isNew: true }); }} />}
      <div className="wfl-starts">
        <span className="wfl-lbl">Start from a ready flow</span>
        {[["welcome", "Welcome menu", "Greets new chats with 3 buttons: pricing, demo, talk to us", "reply", "#059669"], ["lead", "Lead capture", "Keyword “price” → asks name & need → saves the lead → alerts you", "user", "#7c3aed"], ["blank", "Blank flow", "Start with only the Start step", "plus", "#64748b"]].map(([k, t, d, ic, c]) => (
          <button key={k} className="wfl-start" style={{ "--c": c }} onClick={() => create(k)}><i><Ic n={ic} s={18} /></i><span><b>{t}</b><small>{d}</small></span></button>
        ))}
      </div>
      {flows === null ? <div className="wfl-empty">Loading flows…</div> : !flows.length ? (
        <div className="wfl-empty"><i><Ic n="flow" s={30} w={1.6} /></i><b>No flows yet</b><span>Pick a ready flow above, or start a new one.</span></div>
      ) : (
        <div className="wfl-grid">
          {flows.map((f) => { const st = (f.nodes || []).find((n) => n.type === "start"); const s = f.stats || {}; const clash = f.on && st && st.data.trig === "keyword" ? clashOf(f, st, flows) : null; return (
            <div key={f.id} className={"wfl-card" + (f.on ? " on" : "")}>
              <div className="wfl-card-t">
                <i className="wfl-card-ic"><Ic n="flow" s={18} /></i>
                <div className="wfl-card-n"><b title={f.name}>{f.name}</b><small><Ic n="bolt" s={12} />{st ? trigText(st.data) : "No start"}</small></div>
                <button type="button" role="switch" aria-checked={!!f.on} className={"wbz-sw" + (f.on ? " on" : "")} onClick={() => toggle(f)} title={f.on ? "Live — click to pause" : "Draft — click to go live"}><i /></button>
              </div>
              <div className="wfl-card-s">
                <span><b>{s.runs || 0}</b>started</span><span><b>{s.done || 0}</b>finished</span><span><b>{f.live || 0}</b>in flow now</span><span><b>{(f.nodes || []).length}</b>steps</span>
              </div>
              {clash && <div className="wfl-clash"><Ic n="warn" s={13} />“{clash[1]}” also starts “{clash[0]}” — only one flow runs. Use different words.</div>}
              <div className="wfl-card-f">
                <em className={f.on ? "live" : ""}>{f.on ? "● Live" : "Draft"}</em><small>Last run {ago(s.last)}</small>
                <span className="wfl-card-a">
                  <button onClick={() => dup(f)} disabled={busy === f.id} title="Duplicate"><Ic n="copy" s={15} /></button>
                  <DelBtn onYes={() => del(f)} />
                  <button className="wfl-btn sm" onClick={() => open(f)}><Ic n="edit" s={14} />Edit</button>
                </span>
              </div>
            </div>); })}
        </div>
      )}
    </div>
  );
}
/* v237: two Live flows with the same start word → only the first runs, so warn */
function clashOf(f, st, flows) {
  const w = (x) => String(x || "").toLowerCase().split(",").map((y) => y.trim()).filter(Boolean), mine = w(st.data.kw);
  for (const o of flows) { if (o.id === f.id || !o.on) continue; const os = (o.nodes || []).find((n) => n.type === "start"); if (!os || os.data.trig !== "keyword") continue; const hit = w(os.data.kw).find((x) => mine.includes(x)); if (hit) return [o.name, hit]; }
  return null;
}
function DelBtn({ onYes }) {
  const [ask, setAsk] = useState(false);
  return ask ? <span className="wfl-sure">Delete?<button onClick={onYes}>Yes</button><button onClick={() => setAsk(false)}>No</button></span> : <button onClick={() => setAsk(true)} title="Delete"><Ic n="trash" s={15} /></button>;
}

/* =================================================================== builder */
const NODE_W = 248;
function Builder({ flow: f0, all, tpls, onClose, go }) {
  const [f, setF] = useState(f0), [saved, setSaved] = useState(() => JSON.stringify(f0)), [sel, setSel] = useState(null), [selE, setSelE] = useState(null);
  const [view, setView] = useState({ x: 40, y: 30, z: 1 }), [panel, setPanel] = useState("add"), [msg, setMsg] = useState(null), [saving, setSaving] = useState(false), [test, setTest] = useState(false), [leave, setLeave] = useState(false);
  const [q, setQ] = useState(""), [probOpen, setProbOpen] = useState(false), [shutG, setShutG] = useState({});
  const cv = useRef(null), layer = useRef(null), drag = useRef(null), [wire, setWire] = useState(null), [hp, setHp] = useState({});
  const dirty = JSON.stringify(f) !== saved || f0.isNew;
  const probs = useMemo(() => check(f), [f]), block = useMemo(() => hard(f), [f]);
  const [upBusy, setUpBusy] = useState("");
  /* v236: upload a picture / video / PDF from the computer → a public link WhatsApp can fetch */
  const upload = async (id, file) => {
    if (!file) return; const isImg = /^image\//.test(file.type), max = isImg ? 5 : 16;
    if (file.size > max * 1048576) { setMsg({ t: `WhatsApp allows up to ${max} MB for this file.`, bad: 1 }); return; }
    setUpBusy(id);
    try { const data = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(file); }); const r = await wb("file_put", { data }); const mt = isImg ? "image" : /^video\//.test(file.type) ? "video" : /^audio\//.test(file.type) ? "audio" : "document"; setData(id, (x) => { x.url = r.url; x.mt = mt; x.fname = file.name; }); setMsg({ t: "Uploaded ✓" }); }
    catch (e) { setMsg({ t: e.message, bad: 1 }); }
    setUpBusy("");
  };
  const upd = (fn) => setF((o) => { const n = clone(o); fn(n); return n; });
  const node = f.nodes.find((n) => n.id === sel) || null;

  /* where each joint sits inside its step (measured, so lines follow the content) */
  useLayoutEffect(() => {
    const L = layer.current; if (!L) return; const m = {};
    L.querySelectorAll("[data-h]").forEach((el) => { const nd = el.closest("[data-node]"); if (!nd) return; const a = nd.getBoundingClientRect(), r = el.getBoundingClientRect(); m[nd.dataset.node + "|" + el.dataset.h] = [(r.left + r.width / 2 - a.left) / view.z, (r.top + r.height / 2 - a.top) / view.z]; });
    L.querySelectorAll("[data-node]").forEach((nd) => { m[nd.dataset.node + "|size"] = [nd.offsetWidth, nd.offsetHeight]; });
    const s = JSON.stringify(m); if (s !== JSON.stringify(hp)) setHp(m);
  });
  const pt = (id, h) => { const n = f.nodes.find((x) => x.id === id), o = hp[id + "|" + h]; return n && o ? [n.x + o[0], n.y + o[1]] : null; };
  const toLayer = (cx, cy) => { const r = cv.current.getBoundingClientRect(); return [(cx - r.left - view.x) / view.z, (cy - r.top - view.y) / view.z]; };

  /* zoom with the wheel (around the pointer) */
  useEffect(() => {
    const el = cv.current; if (!el) return undefined;
    const wh = (e) => { e.preventDefault(); const r = el.getBoundingClientRect(); setView((v) => { if (!e.ctrlKey && !e.metaKey && Math.abs(e.deltaX) + Math.abs(e.deltaY) < 40 && !e.deltaMode && e.deltaY % 1 !== 0) return { ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }; const z = Math.min(1.6, Math.max(0.3, v.z * (e.deltaY > 0 ? 0.9 : 1.1))); const px = e.clientX - r.left, py = e.clientY - r.top; return { z, x: px - ((px - v.x) * z) / v.z, y: py - ((py - v.y) * z) / v.z }; }); };
    el.addEventListener("wheel", wh, { passive: false }); return () => el.removeEventListener("wheel", wh);
  }, []);
  const zoomBy = (k) => setView((v) => { const r = cv.current.getBoundingClientRect(), z = Math.min(1.6, Math.max(0.3, +(v.z * k).toFixed(2))), px = r.width / 2, py = r.height / 2; return { z, x: px - ((px - v.x) * z) / v.z, y: py - ((py - v.y) * z) / v.z }; });
  const fit = useCallback((first) => {
    const el = cv.current; if (!el || !f.nodes.length) return; const r = el.getBoundingClientRect();
    let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9; f.nodes.forEach((n) => { const s = hp[n.id + "|size"] || [NODE_W, 140]; x1 = Math.min(x1, n.x); y1 = Math.min(y1, n.y); x2 = Math.max(x2, n.x + s[0]); y2 = Math.max(y2, n.y + s[1]); });
    const z = Math.min(1.1, Math.max(0.3, Math.min((r.width - 80) / (x2 - x1), (r.height - 80) / (y2 - y1))));
    if (first && z < 0.62) { const st = f.nodes.find((n) => n.type === "start") || f.nodes[0], z2 = 0.72; setView({ z: z2, x: 36 - st.x * z2, y: r.height / 2 - (st.y + 60) * z2 - 40 }); return; }   /* a big flow opens readable, from its start */
    setView({ z, x: (r.width - (x2 - x1) * z) / 2 - x1 * z, y: (r.height - (y2 - y1) * z) / 2 - y1 * z });
  }, [f.nodes, hp]);
  const fitted = useRef(false);
  useEffect(() => { if (!fitted.current && Object.keys(hp).length) { fitted.current = true; if (f.nodes.length > 1) fit(true); } }, [hp, fit, f.nodes.length]);
  const centerOn = (id) => { const n = f.nodes.find((x) => x.id === id), r = cv.current.getBoundingClientRect(); if (!n) return; setView((v) => ({ ...v, x: r.width / 2 - (n.x + NODE_W / 2) * v.z, y: r.height / 2 - (n.y + 60) * v.z })); setSel(id); setSelE(null); setPanel("set"); setQ(""); };

  /* pointer: move steps, pan the canvas, draw a line from a joint */
  const down = (e, kind, id, h) => {
    if (e.button !== 0) return; e.stopPropagation();
    if (kind !== "wire") setAddAt(null);
    if (kind === "pan") { setSel(null); setSelE(null); setPanel("add"); }
    if (kind === "node") { setSel(id); setSelE(null); setPanel("set"); }
    drag.current = { kind, id, h, sx: e.clientX, sy: e.clientY, view: { ...view }, pos: kind === "node" ? (() => { const n = f.nodes.find((x) => x.id === id); return [n.x, n.y]; })() : null, moved: false };
    if (kind === "wire") { const [x, y] = toLayer(e.clientX, e.clientY); setWire({ f: id, h, x, y }); }
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up, { once: true });
  };
  const move = (e) => {
    const d = drag.current; if (!d) return; const dx = e.clientX - d.sx, dy = e.clientY - d.sy; if (Math.abs(dx) + Math.abs(dy) > 10) d.moved = true;
    if (d.kind === "pan") setView({ ...d.view, x: d.view.x + dx, y: d.view.y + dy });
    if (d.kind === "node") setF((o) => ({ ...o, nodes: o.nodes.map((n) => (n.id === d.id ? { ...n, x: Math.round(d.pos[0] + dx / d.view.z), y: Math.round(d.pos[1] + dy / d.view.z) } : n)) }));
    if (d.kind === "wire") { const r = cv.current.getBoundingClientRect(); setWire((w) => w && { ...w, x: (e.clientX - r.left - d.view.x) / d.view.z, y: (e.clientY - r.top - d.view.y) / d.view.z }); }
  };
  const up = (e) => {
    window.removeEventListener("pointermove", move); const d = drag.current; drag.current = null; if (!d) return;
    if (d.kind === "wire") {
      setWire(null); const el = document.elementFromPoint(e.clientX, e.clientY); let nd = el && el.closest("[data-node]");
      /* v235: let go near a step (not exactly on it) → still join it */
      if (!nd) { let best = null, bd = 60; document.querySelectorAll("[data-node]").forEach((x) => { const r = x.getBoundingClientRect(), ddx = Math.max(r.left - e.clientX, 0, e.clientX - r.right), ddy = Math.max(r.top - e.clientY, 0, e.clientY - r.bottom), dd = Math.hypot(ddx, ddy); if (dd < bd) { bd = dd; best = x; } }); nd = best; }
      if (nd && nd.dataset.node === d.id) return;   /* let go on the same step → nothing */
      const to = nd && nd.dataset.node;
      if (to && to !== d.id && nd.dataset.type !== "start") join(d.id, d.h, to);
      else if (!to && d.moved) { const [x, y] = toLayerAt(e, d.view); setAddAt({ x, y, from: d.id, h: d.h, cx: e.clientX, cy: e.clientY }); }
    }
  };
  const toLayerAt = (e, v) => { const r = cv.current.getBoundingClientRect(); return [(e.clientX - r.left - v.x) / v.z, (e.clientY - r.top - v.y) / v.z]; };
  const join = (from, h, to) => upd((n) => { n.edges = n.edges.filter((x) => !(x.f === from && x.h === h)); n.edges.push({ f: from, h, t: to }); });
  const [addAt, setAddAt] = useState(null);   /* dropped a line on empty canvas → pick the next step there */

  const addNode = (type, at) => {
    let x, y, link = null;
    if (at) { x = at.x; y = at.y; if (at.from) link = [at.from, at.h]; }
    else {
      const s = node; const r = cv.current.getBoundingClientRect();
      if (s) { const free = outs(s).find(([h]) => !f.edges.some((e) => e.f === s.id && e.h === h)); x = s.x + NODE_W + 90; y = s.y + (free ? outs(s).findIndex((o) => o[0] === free[0]) * 40 : 140); if (free) link = [s.id, free[0]]; }
      else { x = (r.width / 2 - view.x) / view.z - NODE_W / 2 + (Math.random() * 40 - 20); y = (r.height / 2 - view.y) / view.z - 60 + (Math.random() * 40 - 20); }
    }
    if (!at) for (let k = 0; k < 12 && f.nodes.some((o) => Math.abs(o.x - x) < NODE_W - 20 && Math.abs(o.y - y) < 130); k++) y += 150;   /* don't drop it on top of another step */
    if (f.nodes.length >= 120) { setMsg({ t: "A flow can have up to 120 steps.", bad: 1 }); return; }
    const n = newNode(type, x, y);
    upd((o) => { o.nodes.push(n); if (link) { o.edges = o.edges.filter((e) => !(e.f === link[0] && e.h === link[1])); o.edges.push({ f: link[0], h: link[1], t: n.id }); } });
    setSel(n.id); setSelE(null); setPanel("set"); setAddAt(null);
    if (!at) { const r = cv.current.getBoundingClientRect(); setView((v) => { const nx = x * v.z + v.x, ny = y * v.z + v.y, w = NODE_W * v.z; return { ...v, x: nx + w > r.width - 30 ? r.width - 30 - w - x * v.z : nx < 20 ? 20 - x * v.z : v.x, y: ny + 160 * v.z > r.height - 30 ? r.height - 30 - 160 * v.z - y * v.z : ny < 20 ? 20 - y * v.z : v.y }; }); }   /* keep the new step in sight */
  };
  const delNode = (id) => { if (f.nodes.find((n) => n.id === id)?.type === "start") return; upd((o) => { o.nodes = o.nodes.filter((n) => n.id !== id); o.edges = o.edges.filter((e) => e.f !== id && e.t !== id); }); setSel(null); setPanel("add"); };
  const dupNode = (id) => { const s = f.nodes.find((n) => n.id === id); if (!s || s.type === "start") return; const n = { ...clone(s), id: uid(), x: s.x + 30, y: s.y + 30 }; upd((o) => o.nodes.push(n)); setSel(n.id); };
  const setData = (id, fn) => upd((o) => { const n = o.nodes.find((x) => x.id === id); fn(n.data, n); if (n.type === "buttons" || n.type === "list") { const ok = new Set(outs(n).map((x) => x[0])); o.edges = o.edges.filter((e) => e.f !== id || ok.has(e.h)); } });

  /* keyboard: Delete removes the selected step or line */
  useEffect(() => {
    const k = (e) => { if (e.key === "Escape") setAddAt(null); if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || test) return;
      if (e.key === "Delete" || e.key === "Backspace") { if (selE) { upd((o) => { o.edges = o.edges.filter((x) => !(x.f === selE.f && x.h === selE.h)); }); setSelE(null); } else if (sel) delNode(sel); }
      if ((e.ctrlKey || e.metaKey) && e.key === "s") { e.preventDefault(); save(); } };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  });

  const save = async (opts = {}) => {
    const on = opts.on !== undefined ? opts.on : f.on;
    if (on && block.length) { setMsg({ t: "Before going live: " + block[0], bad: 1 }); return false; }
    setSaving(true);
    try { const body = { ...f, on }; delete body.isNew; delete body.stats; delete body.live; const r = await wb("flow_save", { flow: body }); const nf = { ...f, ...r.flow, on }; delete nf.isNew; setF(nf); setSaved(JSON.stringify(nf)); f0.isNew = false; setMsg({ t: on ? (opts.on !== undefined ? "Live ✓ — customers who send the Start words now get this flow" : "Saved — the flow is live ✓") : opts.on !== undefined ? "Draft — customers don't get this flow" : "Saved as draft ✓" }); setSaving(false); return true; }
    catch (e) { setMsg({ t: e.message, bad: 1 }); setSaving(false); return false; }
  };
  useEffect(() => { if (!msg) return undefined; const t = setTimeout(() => setMsg(null), msg.bad ? 6000 : 2600); return () => clearTimeout(t); }, [msg]);
  const back = () => (dirty ? setLeave(true) : onClose(!f0.isNew));

  /* ----- lines ----- */
  const path = (a, b) => { const dx = Math.max(50, Math.abs(b[0] - a[0]) / 2); return `M${a[0]},${a[1]} C${a[0] + dx},${a[1]} ${b[0] - dx},${b[1]} ${b[0]},${b[1]}`; };
  const vars = useMemo(() => { const s = new Set(["name", "first_name", "phone", "message"]); f.nodes.forEach((n) => { const v = n.data.var || (n.type === "field" && n.data.key); if (v) s.add(String(v).toLowerCase().replace(/[^a-z0-9_]/g, "")); }); return [...s].filter(Boolean); }, [f.nodes]);
  const hits = q.trim() ? f.nodes.filter((n) => (label(n) + " " + (n.data.text || "") + " " + (n.data.kw || "")).toLowerCase().includes(q.trim().toLowerCase())).slice(0, 8) : [];

  return (
    <div className="wfb">
      <div className="wfb-top">
        <button className="wfb-back" onClick={back}><Ic n="back" s={16} />Flows</button>
        <input className="wfb-name" value={f.name} maxLength={80} onChange={(e) => setF({ ...f, name: e.target.value })} aria-label="Flow name" />
        <div className="wfb-find">
          <Ic n="search" s={15} /><input placeholder="Jump to a step…" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && hits[0]) centerOn(hits[0].id); if (e.key === "Escape") setQ(""); }} />
          {hits.length > 0 && <div className="wfb-hits">{hits.map((n) => <button key={n.id} onClick={() => centerOn(n.id)}><i style={{ "--c": colorOfType(n.type) }}><Ic n={NT[n.type].ic} s={13} /></i><span>{label(n)}<small>{String(n.data.text || n.data.kw || "").slice(0, 46)}</small></span></button>)}</div>}
        </div>
        <span className="wfb-sp" />
        {probs.length > 0 && <div className="wfb-probs"><button className={"wfb-pb" + (block.length ? " bad" : "")} onClick={() => setProbOpen(!probOpen)}><Ic n="warn" s={14} />{probs.length} to check</button>
          {probOpen && <div className="wfb-plist"><p>{block.length ? "Fix the red one to go live. The others are tips — a step with a problem is skipped and the flow carries on." : "Tips — the flow can go live. A step with a problem is skipped and the flow carries on."}</p>{probs.map((p, i) => <div key={i} className={block.includes(p) ? "bad" : ""}>{p}</div>)}</div>}</div>}
        <div className="wfb-state" role="group" aria-label="Status" title="Live = customers get this flow. Draft = nobody gets it.">
          <button className={!f.on ? "on" : ""} onClick={() => { if (f.on) save({ on: false }); }}>Draft</button>
          <button className={f.on ? "on live" : ""} onClick={() => { if (!f.on) save({ on: true }); }}>{f.on && <i className="wfb-dot" />}Live</button>
        </div>
        <button className="wfl-btn" onClick={() => setTest(true)}><Ic n="play" s={13} />Test flow</button>
        <button className="wfl-btn go" onClick={() => save()} disabled={saving}><Ic n="save" s={14} />{saving ? "Saving…" : dirty ? "Save" : "Saved"}</button>
      </div>
      {msg && <div className={"wfb-toast" + (msg.bad ? " bad" : "")}>{msg.bad ? <Ic n="warn" s={15} /> : <Ic n="check" s={15} />}{msg.t}</div>}

      <div className="wfb-body">
        <div className="wfb-cv" ref={cv} onScroll={(e) => { e.currentTarget.scrollLeft = 0; e.currentTarget.scrollTop = 0; }} onPointerDown={(e) => down(e, "pan")} onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; }}
          onDrop={(e) => { e.preventDefault(); const t = e.dataTransfer.getData("lb/step") || String(e.dataTransfer.getData("text/plain") || "").replace(/^lb-step:/, ""); if (NT[t]) { const [x, y] = toLayer(e.clientX, e.clientY); addNode(t, { x: x - NODE_W / 2, y: y - 24 }); } }}
          style={{ backgroundPosition: `${view.x}px ${view.y}px`, backgroundSize: `${22 * view.z}px ${22 * view.z}px` }}>
          <div className="wfb-layer" ref={layer} style={{ transform: `translate(${view.x}px,${view.y}px) scale(${view.z})` }}>
            <svg className="wfb-lines" width="1" height="1">
              {f.edges.map((e) => { const a = pt(e.f, e.h), b = pt(e.t, "in"); if (!a || !b) return null; const on = selE && selE.f === e.f && selE.h === e.h; const src = f.nodes.find((n) => n.id === e.f); return (
                <g key={e.f + e.h} className={"wfb-e" + (on ? " on" : "")} style={{ "--c": src ? colorOfType(src.type) : "#94a3b8" }} onPointerDown={(ev) => { ev.stopPropagation(); setSelE(e); setSel(null); }}>
                  <path className="hit" d={path(a, b)} /><path className="ln" d={path(a, b)} /><circle cx={b[0]} cy={b[1]} r="4" />
                </g>); })}
              {wire && (() => { const a = pt(wire.f, wire.h); return a ? <path className="wfb-wire" d={path(a, [wire.x, wire.y])} /> : null; })()}
            </svg>
            {selE && (() => { const a = pt(selE.f, selE.h), b = pt(selE.t, "in"); if (!a || !b) return null; return <button className="wfb-ex" style={{ left: (a[0] + b[0]) / 2, top: (a[1] + b[1]) / 2 }} onPointerDown={(ev) => ev.stopPropagation()} onClick={() => { upd((o) => { o.edges = o.edges.filter((x) => !(x.f === selE.f && x.h === selE.h)); }); setSelE(null); }} title="Remove this line"><Ic n="x" s={12} w={2.4} /></button>; })()}
            {f.nodes.map((n) => <Node key={n.id} n={n} sel={sel === n.id} edges={f.edges} tpls={tpls} down={down} onDup={() => dupNode(n.id)} onDel={() => delNode(n.id)} set={(fn) => setData(n.id, fn)} upload={(file) => upload(n.id, file)} upBusy={upBusy === n.id} onMore={() => setPanel("set")} />)}
          </div>
          {addAt && <div className="wfb-qa" style={(() => { const r = cv.current.getBoundingClientRect(); return { left: Math.max(8, Math.min(addAt.cx - r.left, r.width - 252)), top: Math.max(12, Math.min(addAt.cy - r.top, r.height - 330)) }; })()} onPointerDown={(e) => e.stopPropagation()}>
            <div className="wfb-qa-h">Add the next step<button onClick={() => setAddAt(null)}><Ic n="x" s={13} /></button></div>
            {["text", "buttons", "list", "ask", "condition", "lead", "human"].map((t) => <button key={t} onClick={() => addNode(t, { x: addAt.x, y: addAt.y - 24, from: addAt.from, h: addAt.h })}><i style={{ "--c": colorOfType(t) }}><Ic n={NT[t].ic} s={15} /></i>{NT[t].l}</button>)}
          </div>}
          <div className="wfb-nav" onPointerDown={(e) => e.stopPropagation()}>
            <button onClick={() => zoomBy(1 / 1.15)} title="Zoom out"><Ic n="minus" s={15} /></button><span>{Math.round(view.z * 100)}%</span><button onClick={() => zoomBy(1.15)} title="Zoom in"><Ic n="plus" s={15} /></button><i /><button onClick={() => fit(false)} title="Fit the whole flow"><Ic n="fit" s={15} /></button>
          </div>
          {!f.on && !sel && <div className="wfb-draft" onPointerDown={(e) => e.stopPropagation()}><b>Draft</b><span>Customers don't get this flow yet.</span><ol><li className={f.nodes.find((n) => n.type === "start" && (n.data.trig !== "keyword" || String(n.data.kw || "").trim())) ? "ok" : ""}>Start words set</li><li className={block.every((x) => !/^Join Start/.test(x)) ? "ok" : ""}>Start joined to a step</li><li>Press <b>Live</b></li></ol><button className="wfl-btn go sm" onClick={() => save({ on: true })}>Go live</button></div>}
          <div className="wfb-tip">Drag from a <b>●</b> dot to the next step · scroll to zoom · drag the background to move</div>
        </div>

        <aside className="wfb-side">
          <div className="wfb-tabs"><button className={panel === "add" ? "on" : ""} onClick={() => setPanel("add")}>Components</button><button className={panel === "set" ? "on" : ""} onClick={() => setPanel("set")} disabled={!node}>Step settings</button></div>
          {panel === "add" || !node ? (
            <div className="wfb-pal">
              <p className="wfb-pal-hint">{node ? <>Click to add after <b>{label(node)}</b> — or drag &amp; drop to the canvas.</> : "Drag & drop to the canvas, or click to add."}</p>
              {PALETTE.map(([cat, ts]) => (
                <div key={cat} className={"wfb-grp" + (shutG[cat] ? " shut" : "")}><h5 style={{ "--c": CATS[cat].c }} onClick={() => setShutG((x) => ({ ...x, [cat]: !x[cat] }))}>{CATS[cat].l}<Ic n="back" s={14} /></h5>
                  {!shutG[cat] && <div className="wfb-items">{ts.map((t, ki) => <button key={t} draggable onDragStart={(e) => { e.dataTransfer.setData("lb/step", t); e.dataTransfer.setData("text/plain", "lb-step:" + t); e.dataTransfer.effectAllowed = "copy"; }} onClick={() => addNode(t)} title={NT[t].h} style={{ "--c": CATS[cat].c, "--k": ki }}><i><Ic n={NT[t].ic} s={20} /></i><span>{NT[t].l}</span></button>)}</div>}
                </div>))}
            </div>
          ) : <Settings key={node.id} n={node} f={f} all={all} tpls={tpls} vars={vars} go={go} set={(fn) => setData(node.id, fn)} onDup={() => dupNode(node.id)} onDel={() => delNode(node.id)} upload={(file) => upload(node.id, file)} upBusy={upBusy === node.id} />}
        </aside>
      </div>

      {test && <Tester f={f} tpls={tpls} onClose={() => setTest(false)} />}
      {leave && <div className="wfb-modal" onPointerDown={() => setLeave(false)}><div className="wfb-dlg" onPointerDown={(e) => e.stopPropagation()}>
        <h4>Save your changes?</h4><p>You changed this flow and haven't saved it yet.</p>
        <div><button className="wfl-btn" onClick={() => onClose(false)}>Leave without saving</button><button className="wfl-btn go" onClick={async () => { if (await save({ on: block.length ? false : f.on })) onClose(true); }}>Save & leave</button></div>
      </div></div>}
    </div>
  );
}

/* ---------- one step on the canvas ---------- */
function Node({ n, sel, edges, tpls, down, onDup, onDel, set, upload, upBusy, onMore }) {
  const t = NT[n.type], c = CATS[t.cat].c, d = n.data, o = outs(n), multi = o.length > 1 || (o[0] && o[0][1]);
  const joined = (h) => edges.some((e) => e.f === n.id && e.h === h);
  const Out = ({ h }) => <span className={"wfb-h out" + (joined(h) ? " j" : "")} data-h={h} onPointerDown={(e) => down(e, "wire", n.id, h)} title="Drag to the next step" />;
  const short = (s, k = 140) => { s = String(s || ""); return s.length > k ? s.slice(0, k) + "…" : s; };
  let body = null;
  switch (n.type) {
    case "start": body = <><div className="wfb-chip"><Ic n="bolt" s={12} />{d.trig === "keyword" ? (d.match === "exact" ? "Message is exactly" : "Message has") : TRIG.find((x) => x[0] === d.trig)?.[1]}</div>{d.trig === "keyword" && <div className="wfb-kws">{String(d.kw || "").split(",").map((w) => w.trim()).filter(Boolean).slice(0, 8).map((w) => <em key={w}>{w}</em>)}{!String(d.kw || "").trim() && <span className="wfb-mut">Add keywords →</span>}</div>}</>; break;
    case "text": case "ask": body = <div className={"wfb-bub" + (d.text ? "" : " empty")}>{short(d.text) || "Write the message…"}</div>; break;
    case "media": body = <MediaPrev d={d} />; break;
    case "buttons": case "list": body = <><div className={"wfb-bub" + (d.text ? "" : " empty")}>{short(d.text, 110) || "Write the message…"}</div>{n.type === "list" && <div className="wfb-lbtn"><Ic n="list" s={12} />{d.btn || "Choose"}</div>}</>; break;
    case "cta": body = <><div className="wfb-bub">{short(d.text, 110)}</div><div className="wfb-lbtn"><Ic n="link" s={12} />{d.label || "Open"}</div></>; break;
    case "template": { const tp = tpls.find((x) => x.name === d.name); body = d.name ? <div className="wfb-bub">{short(tp ? tplBody(tp) : d.name, 120)}<small className="wfb-tpn">📋 {d.name}</small></div> : <div className="wfb-bub empty">Choose an approved template</div>; break; }
    case "condition": body = <div className="wfb-cond">If <b>{`{{${d.var || "message"}}}`}</b> {OPS.find((x) => x[0] === d.op)?.[1]} {!["empty", "filled"].includes(d.op) && <b>“{d.val || "…"}”</b>}</div>; break;
    case "delay": body = <div className="wfb-line"><Ic n="clock" s={13} />Wait <b>{d.mins >= 60 ? `${+(d.mins / 60).toFixed(1)} h` : `${d.mins || 5} min`}</b></div>; break;
    case "api": body = <div className="wfb-line"><Ic n="globe" s={13} /><span className="wfb-ell">{d.url && d.url !== "https://" ? d.url.replace(/^https?:\/\//, "") : "Add your webhook link"}</span></div>; break;
    case "goto": body = <div className="wfb-line"><Ic n="flow" s={13} />{d.flow ? "Continues in another flow" : "Choose a flow"}</div>; break;
    case "tag": body = <div className="wfb-kws">{String(d.add || "").split(",").map((w) => w.trim()).filter(Boolean).map((w) => <em key={w}>+ {w}</em>)}{String(d.rm || "").split(",").map((w) => w.trim()).filter(Boolean).map((w) => <em key={w} className="rm">− {w}</em>)}{!d.add && !d.rm && <span className="wfb-mut">Choose tags</span>}</div>; break;
    case "field": body = <div className="wfb-line">{d.key ? <><b>{`{{${d.key}}}`}</b> = {short(d.val, 40) || "…"}</> : <span className="wfb-mut">Choose a name</span>}</div>; break;
    case "lead": body = <div className="wfb-line"><Ic n="user" s={13} /><span className="wfb-ell">{[d.name, d.email, d.need].filter(Boolean).join(" · ") || "Name, email, need"}</span></div>; break;
    case "notify": case "human": body = d.text ? <div className="wfb-bub">{short(d.text, 100)}</div> : <div className="wfb-line wfb-mut">{n.type === "human" ? "Your team takes the chat" : "Alert your phone"}</div>; break;
    case "ai": body = <div className="wfb-line"><Ic n="sparkle" s={13} />The AI Chat Buddy replies from here</div>; break;
    case "end": body = <div className="wfb-line wfb-mut">The flow stops here</div>; break;
    default: break;
  }
  return (
    <div className={"wfb-node" + (sel ? " sel" : "") + (n.type === "start" ? " start" : "")} data-node={n.id} data-type={n.type} style={{ left: n.x, top: n.y, width: NODE_W, "--c": c }} onPointerDown={(e) => down(e, "node", n.id)}>
      {n.type !== "start" && <span className="wfb-h in" data-h="in" />}
      <div className="wfb-nh"><i><Ic n={t.ic} s={14} /></i><b>{label(n)}</b><small>{n.type === "start" ? "Trigger" : CATS[t.cat].l}</small>
        {n.type !== "start" && sel && <span className="wfb-nact" onPointerDown={(e) => e.stopPropagation()}><button onClick={onDup} title="Duplicate"><Ic n="copy" s={13} /></button><button onClick={onDel} title="Delete"><Ic n="trash" s={13} /></button></span>}
      </div>
      <div className="wfb-nb">{sel && QUICK_EDIT.includes(n.type) ? <QuickEdit n={n} set={set} upload={upload} upBusy={upBusy} onMore={onMore} /> : body}</div>
      {multi ? <div className="wfb-outs">{o.map(([h, l]) => <div key={h} className={"wfb-o" + (h === "other" || h === "fail" || h === "no" ? " alt" : "")}><span>{l}</span>{Out({ h })}</div>)}</div>
        : o.length === 1 && <div className="wfb-next"><span>Next</span>{Out({ h: "out" })}</div>}
    </div>
  );
}

/* v238: add emojis to a step's message */
function EmoBtn({ onPick, up }) {
  const [o, setO] = useState(false);
  return <span className={"wfb-emw" + (up ? " up" : "")} onPointerDown={(e) => e.stopPropagation()} onWheel={(e) => e.stopPropagation()}>
    <button type="button" className={"wbi-emobtn wfb-emo" + (o ? " on" : "")} title="Add emoji" onClick={() => setO(!o)}>😊</button>
    {o && <EmojiPicker onPick={onPick} onClose={() => setO(false)} />}
  </span>;
}
/* v236: the picture / video / file and its caption, shown inside the step */
function MediaPrev({ d, noCap }) {
  const ok = /^https?:\/\/.+/.test(d.url || "") && d.url !== "https://", mt = d.mt || "image";
  return <div className="wfb-mp">
    {!ok ? <div className="wfb-mp-empty"><Ic n="image" s={22} /><span>No file yet<small>Select the step to upload</small></span></div>
      : mt === "image" ? <img src={d.url} alt="" draggable={false} onError={(e) => { e.currentTarget.style.display = "none"; }} />
        : mt === "video" ? <video src={d.url} muted preload="metadata" />
          : <div className="wfb-mp-file"><Ic n={mt === "document" ? "doc" : "chat"} s={20} /><span>{d.fname || decodeURIComponent(String(d.url).split("/").pop()).slice(0, 40)}<small>{mt === "document" ? "Document" : "Audio"}</small></span></div>}
    {!noCap && d.cap && mt !== "audio" && <p className="wfb-mp-cap">{String(d.cap).slice(0, 160)}</p>}
  </div>;
}
function MediaFields({ d, set, upload, upBusy }) {
  const inp = useRef(null);
  return <div className="wfb-mf">
    <div className="wfb-mt">{[["image", "Image"], ["video", "Video"], ["document", "PDF / file"], ["audio", "Audio"]].map(([v, l]) => <button type="button" key={v} className={(d.mt || "image") === v ? "on" : ""} onClick={() => set((x) => { x.mt = v; })}>{l}</button>)}</div>
    <div className="wfb-up"><button type="button" className="wfb-upb" disabled={upBusy} onClick={() => inp.current && inp.current.click()}><Ic n="plus" s={14} />{upBusy ? "Uploading…" : d.url && d.url !== "https://" ? "Replace file" : "Upload from computer"}</button>
      <input ref={inp} type="file" hidden accept={{ image: "image/jpeg,image/png,image/webp", video: "video/mp4,video/3gpp", document: "application/pdf", audio: "audio/mpeg,audio/ogg,audio/mp4,audio/aac" }[d.mt || "image"]} onChange={(e) => { upload(e.target.files[0]); e.target.value = ""; }} /></div>
    <label className="wfb-or"><span>or paste a link</span><input value={d.url || ""} placeholder="https://…" onChange={(e) => set((x) => { x.url = e.target.value; x.fname = ""; })} /></label>
    {(d.mt || "image") !== "audio" && <span className="wfb-tw"><textarea rows={2} value={d.cap || ""} maxLength={1024} placeholder="Caption (optional)" onChange={(e) => set((x) => { x.cap = e.target.value; })} /><EmoBtn onPick={(em) => set((x) => { x.cap = String(x.cap || "") + em; })} /></span>}
  </div>;
}
const QUICK_EDIT = ["start", "text", "ask", "media", "buttons", "list", "cta", "notify", "human"];
/* v236: edit the main thing right inside the selected step (all settings stay in the right panel too) */
function QuickEdit({ n, set, upload, upBusy, onMore }) {
  const d = n.data, stop = (e) => e.stopPropagation();
  return <div className="wfb-qe" onPointerDown={stop} onKeyDown={stop}>
    {n.type === "start" ? <label><span>Start when the message has</span><input value={d.kw || ""} placeholder="hi, hello, price" onChange={(e) => set((x) => { x.kw = e.target.value; x.trig = "keyword"; })} /><small>Comma between words · not case-sensitive</small></label>
      : n.type === "media" ? <><MediaPrev d={d} noCap /><MediaFields d={d} set={set} upload={upload} upBusy={upBusy} /></>
        : <span className="wfb-tw"><textarea rows={n.type === "text" ? 4 : 3} value={d.text || ""} placeholder={n.type === "ask" ? "Your question…" : "Type the message…"} onChange={(e) => set((x) => { x.text = e.target.value; })} /><EmoBtn onPick={(em) => set((x) => { x.text = String(x.text || "") + em; })} /></span>}
    {n.type === "buttons" && <div className="wfb-qb">{(d.btns || []).map((b, i) => <input key={i} value={b.t || ""} maxLength={20} placeholder={"Button " + (i + 1)} onChange={(e) => set((x) => { x.btns[i].t = e.target.value; })} />)}{(d.btns || []).length < 3 && <button type="button" onClick={() => set((x) => { x.btns = [...(x.btns || []), { t: "" }]; })}><Ic n="plus" s={12} />Button</button>}</div>}
    {n.type === "cta" && <input value={d.url || ""} placeholder="Button link https://…" onChange={(e) => set((x) => { x.url = e.target.value; })} />}
    <button type="button" className="wfb-more" onClick={onMore}>All settings →</button>
  </div>;
}

/* ---------- settings of the selected step ---------- */
function Settings({ n, f, all, tpls, vars, go, set, onDup, onDel, upload, upBusy }) {
  const t = NT[n.type], d = n.data, c = CATS[t.cat].c;
  const F = ({ k, l, ph, area, max, hint, type = "text", insert = area }) => {
    const v = d[k] ?? "";
    return <label className="wfs-f"><span>{l}{max && <em className={String(v).length > max ? "bad" : ""}>{String(v).length}/{max}</em>}</span>
      {area ? <span className="wfb-tw"><textarea rows={area === true ? 4 : area} value={v} placeholder={ph} onChange={(e) => set((x) => { x[k] = e.target.value; })} /><EmoBtn onPick={(em) => set((x) => { x[k] = String(x[k] || "") + em; })} /></span>
        : <input type={type} value={v} placeholder={ph} onChange={(e) => set((x) => { x[k] = type === "number" ? (e.target.value === "" ? "" : +e.target.value) : e.target.value; })} />}
      {insert && <span className="wfs-vars">{vars.slice(0, 9).map((x) => <button type="button" key={x} onClick={() => set((y) => { y[k] = String(y[k] || "") + `{{${x}}}`; })}>{`{{${x}}}`}</button>)}</span>}
      {hint && <small>{hint}</small>}</label>;
  };
  const Sel = ({ k, l, opts, hint }) => <label className="wfs-f"><span>{l}</span><select value={d[k] ?? ""} onChange={(e) => set((x) => { x[k] = e.target.value; })}>{opts.map(([v, tx]) => <option key={v} value={v}>{tx}</option>)}</select>{hint && <small>{hint}</small>}</label>;
  const Items = ({ k, max, tmax, desc }) => (
    <div className="wfs-f"><span>{k === "btns" ? `Buttons (up to ${max})` : `Options (up to ${max})`}</span>
      <div className="wfs-items">{(d[k] || []).map((b, i) => (
        <div key={i} className="wfs-it"><b>{i + 1}</b><div><input value={b.t || ""} maxLength={tmax} placeholder={k === "btns" ? "Button text" : "Option title"} onChange={(e) => set((x) => { x[k][i].t = e.target.value; })} />{desc && <input className="d" value={b.d || ""} maxLength={72} placeholder="Small line under it (optional)" onChange={(e) => set((x) => { x[k][i].d = e.target.value; })} />}</div>
          <em>{String(b.t || "").length}/{tmax}</em><button type="button" onClick={() => set((x) => { x[k].splice(i, 1); })} disabled={(d[k] || []).length < 2} title="Remove"><Ic n="x" s={13} /></button></div>))}
        {(d[k] || []).length < max && <button type="button" className="wfs-add" onClick={() => set((x) => { x[k] = [...(x[k] || []), { t: "", d: "" }]; })}><Ic n="plus" s={13} />Add {k === "btns" ? "a button" : "an option"}</button>}
      </div><small>Each {k === "btns" ? "button" : "option"} has its own dot on the step — join it to where that choice should go.</small></div>
  );
  const approved = tpls.filter((x) => x.status === "APPROVED");
  const tp = tpls.find((x) => x.name === d.name);
  let form = null;
  switch (n.type) {
    case "start": form = <>{Sel({ k: "trig", l: "Start this flow when", opts: TRIG })}
      {d.trig === "keyword" && <>{F({ k: "kw", l: "Keywords (comma between them)", ph: "hi, hello, price", hint: "Not case-sensitive. “price” also matches “what's the price?”" })}{Sel({ k: "match", l: "Match", opts: [["contains", "Message contains a keyword"], ["exact", "Message is exactly a keyword"]] })}</>}
      <div className="wfs-note">If two flows match, a keyword flow wins over “first message”, which wins over “any message”. A chat already in a flow, or handed to a person, is not restarted.</div></>; break;
    case "text": form = F({ k: "text", l: "Message", area: 5, max: 4096, ph: "Type the message…", hint: "*bold*  _italic_  ~strike~ work like in WhatsApp." }); break;
    case "media": form = <><MediaPrev d={d} noCap /><MediaFields d={d} set={set} upload={upload} upBusy={upBusy} /><small className="wfs-hint">Pictures up to 5 MB, videos / PDFs up to 16 MB. A link must start with https:// and open without a login.</small></>; break;
    case "buttons": form = <>{F({ k: "text", l: "Message", area: 4, max: 1024 })}{Items({ k: "btns", max: 3, tmax: 20 })}{F({ k: "foot", l: "Small grey footer (optional)", max: 60 })}{F({ k: "var", l: "Save the chosen button as (optional)", ph: "choice", hint: "Then use it like {{choice}} in later steps." })}</>; break;
    case "list": form = <>{F({ k: "text", l: "Message", area: 4, max: 1024 })}{F({ k: "btn", l: "Menu button text", max: 20 })}{Items({ k: "rows", max: 10, tmax: 24, desc: true })}{F({ k: "foot", l: "Small grey footer (optional)", max: 60 })}{F({ k: "var", l: "Save the chosen option as (optional)", ph: "need" })}</>; break;
    case "cta": form = <>{F({ k: "text", l: "Message", area: 4, max: 1024 })}{F({ k: "label", l: "Button text", max: 20 })}{F({ k: "url", l: "Button link", ph: "https://" })}</>; break;
    case "template": form = <><label className="wfs-f"><span>Approved template</span><select value={d.name || ""} onChange={(e) => { const x2 = tpls.find((y) => y.name === e.target.value); set((x) => { x.name = e.target.value; x.lang = x2 ? x2.language || x2.lang || "en" : "en"; x.vars = Array(x2 ? varCount(tplBody(x2)) : 0).fill(""); }); }}>
      <option value="">Choose…</option>{approved.map((x) => <option key={x.name + (x.language || "")} value={x.name}>{x.name}</option>)}</select>
      <small>{approved.length ? "Templates can be sent even after 24 hours without a reply." : <>No approved templates yet — <button type="button" className="wfs-lnk" onClick={() => go("templates")}>make one in Templates</button>.</>}</small></label>
      {tp && <div className="wfs-tpl">{tplBody(tp)}</div>}
      {(d.vars || []).map((v, i) => <label key={i} className="wfs-f"><span>{`{{${i + 1}}}`}</span><input value={typeof v === "object" ? v.v || "" : v} placeholder="e.g. {{first_name}}" onChange={(e) => set((x) => { x.vars[i] = e.target.value; })} /></label>)}</>; break;
    case "ask": form = <>{F({ k: "text", l: "Question", area: 3, max: 4096 })}{F({ k: "var", l: "Save the answer as", ph: "your_name", hint: `Use it later like {{${d.var || "your_name"}}}` })}
      {Sel({ k: "kind", l: "Expected answer", opts: [["text", "Any text"], ["email", "Email"], ["phone", "Phone number"], ["number", "Number"]] })}
      {d.kind && d.kind !== "text" && F({ k: "err", l: "If the answer is wrong, say", ph: "Please send a valid email 🙏", hint: "Asked up to 3 times, then the flow carries on." })}</>; break;
    case "condition": form = <><label className="wfs-f"><span>Check</span><select value={d.var || "message"} onChange={(e) => set((x) => { x.var = e.target.value; })}>{[...new Set([...vars, "tags"])].map((v) => <option key={v} value={v}>{v === "message" ? "The customer's last message" : v === "tags" ? "Chat tags" : `{{${v}}}`}</option>)}</select></label>
      {Sel({ k: "op", l: "Rule", opts: OPS })}{!["empty", "filled"].includes(d.op) && F({ k: "val", l: "Value", ph: "yes" })}<div className="wfs-note">Join the <b>Yes</b> dot and the <b>No</b> dot to different steps.</div></>; break;
    case "delay": form = <>{F({ k: "mins", l: "Wait (minutes)", type: "number", hint: "60 = 1 hour · 1440 = 1 day. Max 7 days." })}<div className="wfs-quick">{[5, 30, 60, 1440].map((m) => <button type="button" key={m} onClick={() => set((x) => { x.mins = m; })}>{m < 60 ? m + " min" : m === 60 ? "1 hour" : "1 day"}</button>)}</div></>; break;
    case "api": form = <>{F({ k: "url", l: "Your webhook link (https)", ph: "https://hooks.zapier.com/…", hint: "We POST {phone, name, vars, flow} as JSON." })}{F({ k: "save", l: "Save the reply as (optional)", ph: "api_reply" })}<div className="wfs-note">If the link fails, the flow follows the <b>Failed</b> dot.</div></>; break;
    case "goto": form = Sel({ k: "flow", l: "Continue in", opts: [["", "Choose a flow…"], ...all.filter((x) => x.id !== f.id).map((x) => [x.id, x.name])], hint: "Save the other flow first so it shows here." }); break;
    case "tag": form = <>{F({ k: "add", l: "Add tags (comma between)", ph: "hot, demo" })}{F({ k: "rm", l: "Remove tags", ph: "cold" })}</>; break;
    case "field": form = <>{F({ k: "key", l: "Name", ph: "city" })}{F({ k: "val", l: "Value", ph: "Shimla or {{message}}", insert: true })}</>; break;
    case "lead": form = <>{F({ k: "name", l: "Name", insert: true })}{F({ k: "email", l: "Email", insert: true })}{F({ k: "need", l: "What they need", insert: true })}<div className="wfs-note">The lead shows in the Inbox chat (with “Add to Leads CRM”), and you get a phone alert if alerts are on.</div></>; break;
    case "notify": form = F({ k: "text", l: "Alert message", area: 3, hint: "Sent to the alert number set in AI Chat Buddy → Alerts." }); break;
    case "human": form = <>{F({ k: "text", l: "Message to the customer (optional)", area: 3 })}<div className="wfs-note">The flow and the AI stop for this chat, and your team is alerted.</div></>; break;
    case "ai": form = <div className="wfs-note">The AI Chat Buddy answers from now on, using what you taught it. The flow ends here.</div>; break;
    case "end": form = <div className="wfs-note">The flow stops. The next message from the customer can start a flow again.</div>; break;
    default: break;
  }
  return (
    <div className="wfs" style={{ "--c": c }}>
      <div className="wfs-h"><i><Ic n={t.ic} s={17} /></i><div><b>{t.l}</b><small>{t.h}</small></div></div>
      <div className="wfs-body">
        {n.type !== "start" && <label className="wfs-f"><span>Step name</span><input value={d.label || ""} placeholder={t.l} maxLength={40} onChange={(e) => set((x) => { x.label = e.target.value; })} /></label>}
        {form}
      </div>
      {n.type !== "start" && <div className="wfs-foot"><button className="wfl-btn sm" onClick={onDup}><Ic n="copy" s={14} />Duplicate</button><button className="wfl-btn sm bad" onClick={onDel}><Ic n="trash" s={14} />Delete</button></div>}
    </div>
  );
}

/* ---------- test the flow: a pretend chat, nothing is sent ---------- */
function Tester({ f, tpls, onClose }) {
  const st0 = f.nodes.find((n) => n.type === "start"), first = st0 && st0.data.trig === "keyword" ? String(st0.data.kw || "hi").split(",")[0].trim() || "hi" : "Hi";
  const [cust, setCust] = useState({ name: "Priya Sharma", phone: "+91 98765 43210" });
  const [st, setSt] = useState(() => simNew(cust)), [txt, setTxt] = useState(first), [tab, setTab] = useState("steps"), [sheet, setSheet] = useState(null);
  const box = useRef(null);
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight; }, [st]);
  const run = (m = txt) => { const s = simStartFlow(f, simNew(cust), m || first, tpls); setSt(s); setTxt(""); };
  const say = (m, bid) => { if (!m.trim()) return; setSheet(null); if (!st.chat.length || (st.done && !st.wait)) { run(m); return; } const s = simAnswer(f, structuredClone(st), m, bid, tpls); setSt(s); setTxt(""); };
  const last = st.chat.length ? st.chat[st.chat.length - 1] : null;
  const nameOf = (id) => { const n = f.nodes.find((x) => x.id === id); return n ? label(n) : ""; };
  return (
    <div className="wfb-modal" onPointerDown={onClose}>
      <div className="wft" onPointerDown={(e) => e.stopPropagation()}>
        <div className="wft-h"><i><Ic n="play" s={15} /></i><div><b>Test “{f.name}”</b><small>A pretend chat — nothing is sent on WhatsApp</small></div>
          <span className="wft-as">Test as <input value={cust.name} onChange={(e) => setCust({ ...cust, name: e.target.value })} aria-label="Customer name" /></span>
          <button className="wfl-btn sm" onClick={() => { setSt(simNew(cust)); setTxt(first); }}>Clear</button>
          <button className="wfl-btn sm go" onClick={() => run(first)}><Ic n="play" s={12} />Run test</button>
          <button className="wft-x" onClick={onClose} aria-label="Close"><Ic n="x" s={16} /></button></div>
        <div className="wft-b">
          <div className="wft-stage"><div className="wft-phone"><i className="wft-notch" />
            <div className="wft-ph"><span className="wft-av">{cust.name.slice(0, 1)}</span><div><b>Your business</b><small>{st.wait ? "waiting for a reply…" : st.done ? "flow finished" : "online"}</small></div></div>
            <div className="wft-chat" ref={box}>
              {!st.chat.length && <div className="wft-hint">Press <b>Run test</b>, or type what a customer would send{st0 && st0.data.trig === "keyword" ? <> (e.g. “{first}”)</> : null}.</div>}
              {st.chat.map((m, i) => m.sys ? <div key={i} className="wft-sys">{m.sys}</div> : (
                <div key={i} className={"wft-m " + (m.d === "out" ? "me" : "bot")}>
                  {m.media && <div className="wft-media"><Ic n={m.media.mt === "document" ? "doc" : "image"} s={20} />{m.media.mt}</div>}
                  {m.tx && <div className="wft-tx">{m.tx}</div>}
                  {m.foot && <small className="wft-foot">{m.foot}</small>}
                  {m.cta && <a className="wft-btn" href={m.cta.url} target="_blank" rel="noreferrer"><Ic n="link" s={13} />{m.cta.l}</a>}
                  {m.opts && !m.list && m.opts.map((o) => <button key={o.id} className="wft-btn" disabled={m !== last || !st.wait} onClick={() => say(o.t, o.id)}><Ic n="reply" s={12} />{o.t}</button>)}
                  {m.opts && m.list && <button className="wft-btn" disabled={m !== last || !st.wait} onClick={() => setSheet(m)}><Ic n="list" s={13} />{m.lbtn}</button>}
                </div>))}
            </div>
            {sheet && <div className="wft-sheet"><div className="wft-sh"><b>{sheet.lbtn}</b><button onClick={() => setSheet(null)}><Ic n="x" s={14} /></button></div>{sheet.opts.map((o) => <button key={o.id} onClick={() => say(o.t, o.id)}><b>{o.t}</b>{o.d && <small>{o.d}</small>}</button>)}</div>}
            <form className="wft-in" onSubmit={(e) => { e.preventDefault(); say(txt); }}>
              <input value={txt} onChange={(e) => setTxt(e.target.value)} placeholder={st.wait ? "Type the customer's reply…" : "Type a message…"} />
              <button type="submit" aria-label="Send" disabled={!txt.trim()}><Ic n="send" s={17} /></button>
            </form>
          </div></div>
          <div className="wft-side">
            <div className="wfb-tabs"><button className={tab === "steps" ? "on" : ""} onClick={() => setTab("steps")}>Step timeline</button><button className={tab === "vars" ? "on" : ""} onClick={() => setTab("vars")}>Saved answers</button></div>
            {tab === "steps" ? (
              <div className="wft-tl">{!st.log.length ? <div className="wft-hint">The steps will show here as the test runs.</div> : st.log.map((l, i) => (
                <div key={i} className={"wft-st " + l.kind}><i>{l.kind === "warn" ? <Ic n="warn" s={12} /> : l.kind === "wait" ? <Ic n="clock" s={12} /> : <Ic n="check" s={12} w={2.4} />}</i><div>{l.id && <b>{nameOf(l.id)}</b>}<span>{l.t}</span></div></div>))}
              </div>
            ) : (
              <div className="wft-vars">
                <table><tbody>
                  <tr><th>{"{{name}}"}</th><td>{cust.name}</td></tr><tr><th>{"{{phone}}"}</th><td>{cust.phone}</td></tr>
                  {Object.entries(st.vars).map(([k, v]) => <tr key={k}><th>{`{{${k}}}`}</th><td>{v}</td></tr>)}
                  <tr><th>Tags</th><td>{st.tags.join(", ") || "—"}</td></tr>
                  <tr><th>Lead</th><td>{st.lead ? [st.lead.name, st.lead.email, st.lead.need].filter(Boolean).join(" · ") : "—"}</td></tr>
                </tbody></table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* v271: describe the flow (type or speak) → the AI draws it; you check it in the builder, then save */
const FLOW_IDEAS = ["When someone says hi, greet them and show 3 buttons: Pricing, Book a demo, Talk to a person. Pricing → send our plans. Demo → ask name and email, save the lead, send the booking link. Person → hand to the team.",
  "Keyword 'course': ask their name, then a list of our 3 courses, save their choice and the lead, alert me on WhatsApp, and say we will call within 1 hour.",
  "First message of a new chat: welcome in Hinglish, ask what they need (Landing page / Website / WhatsApp automation), ask their budget, save the lead and let the AI Chat Buddy continue."];
function AiFlow({ onMade, onClose }) {
  const [t, setT] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [tpl, setTpl] = useState(true);
  const make = async () => { setBusy(true); setErr(""); try { const r = await wb("flow_ai", { prompt: t, tpl }); onMade(r.flow); } catch (e) { setErr(e.message); } setBusy(false); };
  return <div className="wbz-modal" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}><div className="wbz-dlg wfl-ai">
    <div className="wfl-ai-h"><div><b>✨ Make a flow with AI</b><small>Type or speak what should happen. The AI draws the whole flow — you check it, then press Save.</small></div><button className="wbz-x" onClick={onClose} disabled={busy} aria-label="Close">✕</button></div>
    <textarea rows={5} value={t} onChange={(e) => setT(e.target.value)} placeholder="e.g. When someone says hi, show 3 buttons: Pricing, Book a demo, Talk to us. Demo → ask name and email, save the lead and send the booking link." maxLength={2000} autoFocus />
    <div className="wfl-ai-row"><Dictate onText={(x) => setT((v) => (v && !/\s$/.test(v) ? v + " " : v) + x)} />
      <label className="wfl-ai-tg"><input type="checkbox" checked={tpl} onChange={(e) => setTpl(e.target.checked)} /> Use my approved templates where they fit</label></div>
    <div className="wfl-ai-ex"><small>Ideas:</small>{FLOW_IDEAS.map((x, i) => <button key={i} onClick={() => setT(x)}>{x.slice(0, 64)}…</button>)}</div>
    {err && <div className="wfl-err"><span>{err}</span></div>}
    <div className="wfl-ai-f"><button className="wfl-btn" onClick={onClose} disabled={busy}>Cancel</button><button className="wfl-btn go" disabled={busy || t.trim().length < 8} onClick={make}>{busy ? "The AI is drawing your flow…" : "Make flow →"}</button></div>
  </div></div>;
}
