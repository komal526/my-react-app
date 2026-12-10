import { useEffect, useState } from "react";
import { projLimit, limitText, phpCall, acctSrv } from "../lib.js";
import { THEMES, QUICK, themeVars, findTheme, loadThemeCache, rememberTheme, currentTheme, myTheme, setMyTheme } from "../theme.js";

/* a small picture of the app in a theme (sidebar, card, buttons) */
function Swatch({ t }) {
  const v = themeVars(t);
  return (
    <span className="th-sw" style={v}>
      <i className="th-side"><em /><em /><em /></i>
      <i className="th-main"><b /><span><u /><u className="y" /></span><em /></i>
    </span>
  );
}

/* v224: picking a theme here changes the screen at once.
   Admin → the workspace colours (everyone) and clears the admin's own top-bar pick; anyone else → only their own screen. */
function ThemePicker({ admin }) {
  const [cfg, setCfg] = useState(() => loadThemeCache() || { active: "emerald", custom: [] });
  const [cur, setCur] = useState(() => (currentTheme() || {}).id), [mine, setMine] = useState(myTheme);
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState(""), [nw, setNw] = useState({ name: "", n: "#0f766e", y: "#facc15" });
  const brand = !!(window.LB_TENANT && window.LB_TENANT.color);
  useEffect(() => { const f = (e) => { setCur(e.detail.id); setMine(myTheme()); setCfg(loadThemeCache() || cfg); }; window.addEventListener("lb-theme", f); return () => window.removeEventListener("lb-theme", f); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async (next, note) => {
    if (!admin) return; setBusy(true); setMsg("");
    try { const j = await phpCall(acctSrv(), { action: "theme_save", active: next.active, custom: next.custom || [] }); setMyTheme(""); setCfg(j.theme); rememberTheme(j.theme); setMsg(note || "✓ Saved — every account now uses this theme."); }
    catch (e) { setMsg("⚠ " + e.message); } finally { setBusy(false); }
  };
  const pick = (t) => { if (admin) { if (cfg.active !== t.id || mine) save({ ...cfg, active: t.id }); } else { setMyTheme(t.id); setMsg("✓ Changed on your screen."); } };
  const add = () => {
    if (!/^#[0-9a-f]{6}$/i.test(nw.n) || !/^#[0-9a-f]{6}$/i.test(nw.y)) return setMsg("⚠ Colours must look like #075f45");
    const t = { id: "c-" + Math.random().toString(36).slice(2, 8), name: nw.name.trim() || "My theme", n: nw.n.toLowerCase(), y: nw.y.toLowerCase() };
    save({ active: t.id, custom: [...(cfg.custom || []), t] }, "✓ Added and switched on for everyone.");
    setNw({ name: "", n: "#0f766e", y: "#facc15" });
  };
  const del = (id) => { if (!window.confirm("Remove this colour theme?")) return; const custom = (cfg.custom || []).filter((t) => t.id !== id); save({ active: cfg.active === id ? "emerald" : cfg.active, custom }, "✓ Removed."); };
  const ws = findTheme(cfg);
  const quick = THEMES.filter((t) => QUICK.includes(t.id)), more = THEMES.filter((t) => !QUICK.includes(t.id)), custom = cfg.custom || [];
  const card = (t) => (
    <div key={t.id} className={"th-card" + (cur === t.id ? " on" : "")} role="button" tabIndex={0} onClick={() => pick(t)} onKeyDown={(e) => e.key === "Enter" && pick(t)}>
      <Swatch t={t} />
      <div className="th-nm"><b>{t.name}</b><span><i style={{ background: t.s || t.n }} /><i style={{ background: t.y }} /></span></div>
      {cur === t.id && <em className="th-on">✓ In use</em>}
      {admin && ws.id === t.id && cur !== t.id && <em className="th-on ws">Workspace</em>}
      {admin && t.id.startsWith("c-") && <button className="th-x" title="Remove" onClick={(e) => { e.stopPropagation(); del(t.id); }}>✕</button>}
    </div>);
  return (
    <div className="panel th">
      <div className="th-h"><div><b>Colour theme</b><p className="mut">{admin ? "Click a theme to use it for the whole workspace — every account sees it. The same four are the colour dots in the top bar." : "Click a theme to use it on your screen. The same four are the colour dots in the top bar."}</p></div>
        {busy && <span className="pub-spin" />}</div>
      {brand && <p className="th-note">This workspace has its own brand colours (white-label), so they are used here instead of the theme.</p>}
      {mine && mine !== ws.id && <p className="th-note mine">Your screen uses <b>{(THEMES.concat(custom).find((t) => t.id === mine) || {}).name || mine}</b> (picked with the top-bar dots). Workspace colours: <b>{ws.name}</b>. <button onClick={() => setMyTheme("")}>Use workspace colours</button></p>}
      <h5 className="th-sec">Popular</h5>
      <div className="th-grid">{quick.map(card)}</div>
      <h5 className="th-sec">More</h5>
      <div className="th-grid">{more.map(card)}{custom.map(card)}</div>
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

export default function Settings({ user, count, onDeleteAll, admin }) {
  return (
    <>
      <div className="top"><div><h1>Settings</h1></div></div>
      <ThemePicker admin={admin} />
      <div className="panel"><b>Account</b><p className="mut">{user.name} · {user.email}</p></div>
      <div className="panel"><b>Plan</b><p className="mut">Your plan: {count} of {limitText(projLimit())} projects used.</p></div>
      <div className="panel"><b>Your data</b><p className="mut">Projects are stored in this browser only until the backend is added.</p>
        <button className="red" onClick={() => window.confirm("Delete ALL projects from this browser?") && onDeleteAll()}>Delete all projects</button></div>
    </>
  );
}
