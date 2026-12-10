import { useEffect, useState } from "react";
import { projLimit, limitText, phpCall, acctSrv } from "../lib.js";
import { THEMES, themeVars, findTheme, loadThemeCache, rememberTheme, currentTheme, getMode, setMode } from "../theme.js";

/* v219: a small picture of the app in a theme (sidebar, card, buttons) */
function Swatch({ t }) {
  const v = themeVars(t);
  return (
    <span className="th-sw" style={v}>
      <i className="th-side"><em /><em /><em /></i>
      <i className="th-main"><b /><span><u /><u className="y" /></span><em /></i>
    </span>
  );
}

function ThemePicker({ admin }) {
  const [cfg, setCfg] = useState(() => loadThemeCache() || { active: (currentTheme() || {}).id || "emerald", custom: [] });
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState(""), [nw, setNw] = useState({ name: "", n: "#0f766e", y: "#facc15" });
  const all = [...THEMES, ...(cfg.custom || [])];
  const brand = !!(window.LB_TENANT && window.LB_TENANT.color);
  useEffect(() => { const f = () => setCfg(loadThemeCache() || cfg); window.addEventListener("lb-theme", f); return () => window.removeEventListener("lb-theme", f); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async (next, note) => {
    if (!admin) return; setBusy(true); setMsg("");
    try { const j = await phpCall(acctSrv(), { action: "theme_save", active: next.active, custom: next.custom || [] }); setCfg(j.theme); rememberTheme(j.theme); setMsg(note || "✓ Saved — every account now sees this theme."); }
    catch (e) { setMsg("⚠ " + e.message); } finally { setBusy(false); }
  };
  const add = () => {
    if (!/^#[0-9a-f]{6}$/i.test(nw.n) || !/^#[0-9a-f]{6}$/i.test(nw.y)) return setMsg("⚠ Colours must look like #075f45");
    const t = { id: "c-" + Math.random().toString(36).slice(2, 8), name: nw.name.trim() || "My theme", n: nw.n.toLowerCase(), y: nw.y.toLowerCase() };
    save({ active: t.id, custom: [...(cfg.custom || []), t] }, "✓ Added and switched on for everyone.");
    setNw({ name: "", n: "#0f766e", y: "#facc15" });
  };
  const del = (id) => { if (!window.confirm("Remove this colour theme?")) return; const custom = (cfg.custom || []).filter((t) => t.id !== id); save({ active: cfg.active === id ? "emerald" : cfg.active, custom }, "✓ Removed."); };
  const on = findTheme(cfg).id;
  return (
    <div className="panel th">
      <div className="th-h"><div><b>Colour theme</b><p className="mut">{admin ? "Pick the colours for the whole app — menu, buttons, charts and cards. It changes for every account at once." : "Your workspace's colours are chosen by the admin."}</p></div>
        {busy && <span className="pub-spin" />}</div>
      {brand && <p className="th-note">This workspace has its own brand colours (white-label), so they are used here instead of the theme.</p>}
      <div className="th-grid">
        {all.map((t) => (
          <div key={t.id} className={"th-card" + (on === t.id ? " on" : "") + (admin ? "" : " ro")} role="button" tabIndex={admin ? 0 : -1}
            onClick={() => admin && on !== t.id && save({ ...cfg, active: t.id })} onKeyDown={(e) => e.key === "Enter" && admin && save({ ...cfg, active: t.id })}>
            <Swatch t={t} />
            <div className="th-nm"><b>{t.name}</b><span><i style={{ background: t.n }} /><i style={{ background: t.y }} /></span></div>
            {on === t.id && <em className="th-on">✓ In use</em>}
            {admin && t.id.startsWith("c-") && <button className="th-x" title="Remove" onClick={(e) => { e.stopPropagation(); del(t.id); }}>✕</button>}
          </div>))}
      </div>
      {admin && <div className="th-add">
        <b>Add your own colours</b>
        <label>Name<input value={nw.name} maxLength={40} placeholder="e.g. Teal & sun" onChange={(e) => setNw({ ...nw, name: e.target.value })} /></label>
        <label>Main colour<small>menu, buttons</small><div className="th-col"><input type="color" value={nw.n} onChange={(e) => setNw({ ...nw, n: e.target.value })} /><input value={nw.n} onChange={(e) => setNw({ ...nw, n: e.target.value.trim() })} /></div></label>
        <label>Accent colour<small>highlights, badges</small><div className="th-col"><input type="color" value={nw.y} onChange={(e) => setNw({ ...nw, y: e.target.value })} /><input value={nw.y} onChange={(e) => setNw({ ...nw, y: e.target.value.trim() })} /></div></label>
        <div className="th-prev"><Swatch t={nw} /></div>
        <button className="pri" disabled={busy} onClick={add}>＋ Add &amp; use</button>
      </div>}
      {msg && <p className={"th-msg" + (msg[0] === "⚠" ? " err" : "")}>{msg}</p>}
    </div>
  );
}

/* v222: Light / Dark look — every person picks their own (it doesn't change anyone else's screen) */
function ModePick() {
  const [m, setM] = useState(getMode);
  const pick = (v) => { setMode(v); setM(v); };
  return (
    <div className="panel th th-mode">
      <div className="th-h"><div><b>Appearance</b><p className="mut">Light or dark screens — only for you, on this browser.</p></div></div>
      <div className="th-modes">{[["light", "☀️", "Light", "Bright pages, dark text"], ["dark", "🌙", "Dark", "Easier on the eyes at night"]].map(([k, ic, t, d]) => (
        <button key={k} type="button" className={"th-mo " + k + (m === k ? " on" : "")} onClick={() => pick(k)}>
          <span className="th-mo-pv"><i /><i /><i /></span><span className="th-mo-t"><b>{ic} {t}</b><small>{d}</small></span>{m === k && <em>✓</em>}</button>))}</div>
    </div>
  );
}

export default function Settings({ user, count, onDeleteAll, admin }) {
  return (
    <>
      <div className="top"><div><h1>Settings</h1></div></div>
      <ModePick />
      <ThemePicker admin={admin} />
      <div className="panel"><b>Account</b><p className="mut">{user.name} · {user.email}</p></div>
      <div className="panel"><b>Plan</b><p className="mut">Your plan: {count} of {limitText(projLimit())} projects used.</p></div>
      <div className="panel"><b>Your data</b><p className="mut">Projects are stored in this browser only until the backend is added.</p>
        <button className="red" onClick={() => window.confirm("Delete ALL projects from this browser?") && onDeleteAll()}>Delete all projects</button></div>
    </>
  );
}
