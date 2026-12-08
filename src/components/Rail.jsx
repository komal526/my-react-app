// LaunchBuilder v87 — Rail.jsx: full-screen preview with a slim action bar on the right.
// Used by: project preview (click a project), template preview, the preview link in a new tab, and a template opened in a new tab.
import { useEffect, useRef, useState } from "react";
import { appPath, appUrl } from "../route.js";
import { Icon } from "./icons.jsx";
import { FILE_TEMPLATES, tplUrl, allFileTemplates, loadSiteTemplates, loadMyTpl } from "../lib.js";

const P = {
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18" /></>,
  draft: <><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></>,
  edit: <path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4" />,
  pub: <><path d="M12 15V3M7 8l5-5 5 5" /><path d="M5 15v4a2 2 0 002 2h10a2 2 0 002-2v-4" /></>,
  tab: <path d="M14 4h6v6M20 4l-9 9M19 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1h5" />,
  save: <><path d="M5 3h11l3 3v13a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2z" /><path d="M7 3v5h8V3M7 21v-7h10v7" /></>,
  del: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12M9 7V4h6v3" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  use: <><path d="M12 5v14M5 12h14" /></>,
  link: <><path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1" /></>,
  reload: <><path d="M20 11a8 8 0 10-2.3 5.7" /><path d="M20 4v7h-7" /></>,
  home: <><path d="M3 11l9-7 9 7" /><path d="M5 10v10h14V10" /></>,
  ai: <><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" /><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" /></>,
};
export const RI = P;
const Svg = ({ d }) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>;

/* actions: [{ ic: RI.edit | "iconName", l: "Edit", cls: "k-pri" | "k-ok" | "k-del", fn }] · pages: [{ v, l }] */
export function Rail({ dev, setDev, pages, page, setPage, actions = [], onClose, note }) {
  const [fold, setFold] = useState(false);   /* always opens; fold it away with ‹ / › */
  const B = ({ ic, l, on, cls = "", fn }) => <button className={"pk2-b " + cls + (on ? " on" : "")} onClick={fn} title={l}><span className="pk2-i">{typeof ic === "string" ? <Icon n={ic} s={17} /> : <Svg d={ic} />}</span><small>{l}</small></button>;
  return (
    <aside className={"pk2-rail" + (fold ? " fold" : "")}>
      <button className="pk2-fold" onClick={() => setFold(!fold)} title={fold ? "Show actions" : "Hide actions"}>{fold ? "‹" : "›"}</button>
      {!fold && <>
        <div className="pk2-g first">{[["desktop", "Desktop"], ["tablet", "Tablet"], ["mobile", "Mobile"]].map(([d, l]) => <B key={d} ic={d} l={l} on={dev === d} fn={() => setDev(d)} />)}</div>
        {pages && pages.length > 1 && <select className="pk2-pg" value={page} onChange={(e) => setPage(e.target.value)} title="Page">{pages.map((x) => <option key={x.v} value={x.v}>{x.l}</option>)}</select>}
        {actions.length > 0 && <div className="pk2-g">{actions.filter(Boolean).map((a) => <B key={a.l} {...a} />)}</div>}
        {note && <small className="pk2-note">{note}</small>}
      </>}
      {onClose && <button className="pk2-b pk2-dash" onClick={onClose} title="Back to dashboard (Esc)"><span className="pk2-i"><Svg d={P.home} /></span><small>Dashboard</small></button>}
    </aside>
  );
}

/* the whole screen: page on the left, rail on the right. children = the <iframe> */
/* v123: mobile view = a real phone (notch, status bar, address bar, bottom bar) — the same look everywhere */
/* v202: how wide a REAL phone lays the page out — read from the page's own viewport tag, exactly like Chrome / Safari do:
   width=device-width (or initial-scale only) → the phone's width · width=1200 → 1200 · no tag at all → 980 (then shrunk to fit) */
export function layoutWidth(html) {
  const m = String(html || "").slice(0, 60000).match(/<meta[^>]+name=["']?viewport["']?[^>]*>/i);
  if (!m) return 980;
  const c = (m[0].match(/content=["']([^"']*)["']/i) || [])[1] || "", w = (c.match(/width\s*=\s*([\w-]+)/i) || [])[1];
  if (!w) return /initial-scale/i.test(c) ? null : 980;
  if (/device-width/i.test(w)) return null;
  const n = parseInt(w, 10); return n > 0 ? Math.min(2400, Math.max(200, n)) : null;
}
export function PhoneFrame({ url, children, lw = null }) {
  const [t, setT] = useState(() => new Date().toTimeString().slice(0, 5)), scr = useRef(null), [k, setK] = useState(1);
  useEffect(() => { const i = setInterval(() => setT(new Date().toTimeString().slice(0, 5)), 30000); return () => clearInterval(i); }, []);
  useEffect(() => { const el = scr.current; if (!el || !lw) return; const f = () => setK(el.clientWidth / lw); f(); const ro = window.ResizeObserver ? new ResizeObserver(f) : null; if (ro) ro.observe(el); return () => ro && ro.disconnect(); }, [lw]);
  return <div className="pk2-phone"><div className="pk2-notch" /><div className="pk2-pbar"><div className="st"><span>{t}</span><span className="sig"><i /><i /><i /><i /><b /></span></div><div className="url">🔒 {String(url || "yourpage").replace(/^https?:\/\//, "").replace(/\/$/, "")}</div></div>
    <div ref={scr} className={"pk2-pscreen" + (lw ? " emu" : "")} style={lw ? { "--lw": lw, "--k": k } : undefined}>{children}</div>
    <div className="pk2-pfoot"><span>‹</span><span>›</span><span>⇪</span><span>▯</span><span>⧉</span></div></div>;
}
export function RailView({ dev, children, url, lw = null, ...rail }) {
  useEffect(() => { if (!rail.onClose) return; const k = (e) => e.key === "Escape" && rail.onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [rail.onClose]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="pk2" role="dialog">
      <div className={"pk2-stage " + dev}>{dev === "mobile" ? <PhoneFrame url={url} lw={lw}>{children}</PhoneFrame> : children}</div>
      <Rail dev={dev} {...rail} />
    </div>
  );
}

/* a template opened in its own tab: #/tpl/<key> */
export const tplTabUrl = (t) => appUrl() + "#/tpl/" + encodeURIComponent(t.key);
/* v201: every template opens here with the same side buttons — built-in, imported by the super admin, and "My templates" */
const myOwn = (k) => { if (!/^mine\./.test(k)) return null; try { const e = (JSON.parse(localStorage.getItem("lb_session") || "{}") || {}).email || ""; const m = loadMyTpl(e).find((x) => x.id === k.slice(5)); return m ? { key: k, name: m.name, mine: true, html: ((m.pages || [])[0] || {}).html || "" } : null; } catch { return null; } };
export function TplView({ k }) {
  const [tick, setTick] = useState(0), [dev, setDev] = useState("desktop"), [tried, setTried] = useState(false);
  const t = myOwn(k) || allFileTemplates().find((x) => x.key === k);
  /* a template imported by the super admin may not be in this browser's list yet → fetch the list, then show it */
  useEffect(() => { if (t || tried) return; setTried(true); loadSiteTemplates().then(() => setTick((x) => x + 1)); }, [t, tried, tick]);
  useEffect(() => { document.title = t ? t.name + " · template" : "Template"; }, [t]);
  if (!t) return tried && tick ? <div className="pv-dead"><div><h2>This template doesn't exist</h2><a href={appPath()}>Go to dashboard</a></div></div> : <div className="boot"><span className="pub-spin" />Opening the template…</div>;
  if (t.mine) return (
    <RailView dev={dev} setDev={setDev} url={t.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".crecapo.tech"} actions={[{ ic: RI.edit, l: "Use", cls: "k-pri", fn: () => { try { localStorage.setItem("lb_tpl_go", t.key); } catch { /* ignore */ } location.href = appPath(); } }, { ic: RI.home, l: "Dashboard", fn: () => { location.href = appPath(); } }]}>
      <iframe title={t.name} srcDoc={t.html} sandbox="allow-scripts allow-forms allow-popups" />
    </RailView>);
  const use = () => { try { localStorage.setItem("lb_tpl_go", t.key); } catch { /* ignore */ } location.href = appPath(); };
  return (
    <RailView dev={dev} setDev={setDev} url={t.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ".crecapo.tech"} actions={[{ ic: RI.edit, l: "Use", cls: "k-pri", fn: use }, { ic: RI.home, l: "Dashboard", fn: () => { location.href = appPath(); } }]}>
      <iframe title={t.name} src={tplUrl(t)} sandbox="allow-scripts allow-same-origin allow-forms allow-popups" />
    </RailView>
  );
}
