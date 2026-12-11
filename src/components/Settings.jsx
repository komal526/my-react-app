import { useEffect, useState } from "react";
import { projLimit, limitText, phpCall, acctSrv } from "../lib.js";
import { THEMES, themeVars, findTheme, loadThemeCache, rememberTheme, currentTheme, myTheme, setMyTheme, workspaceTheme, mixHex, reapplyTheme, myCustom, setMyCustom } from "../theme.js";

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
function ThemePicker({ admin: superAdmin, owner }) {
  const T = window.LB_TENANT && window.LB_TENANT.color ? window.LB_TENANT : null;   /* v228: a white-label workspace keeps its theme in its own brand colours */
  const admin = T ? !!(superAdmin || owner) : superAdmin;
  const [cfg, setCfg] = useState(() => loadThemeCache() || { active: "emerald", custom: [] });
  const [cur, setCur] = useState(() => (currentTheme() || {}).id), [mine, setMine] = useState(myTheme);
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState(""), [nw, setNw] = useState({ name: "", n: "#0f766e", y: "#facc15" });
  /* v232: themes this account made for itself — saved on the server, so they follow the account to every browser */
  const [own, setOwn] = useState(myCustom);
  useEffect(() => { phpCall(acctSrv(), { action: "theme_my" }).then((j) => { setOwn(j.custom || []); setMyCustom(j.custom || []); }).catch(() => {}); }, []);
  const saveOwn = async (list, note) => { setBusy(true); setMsg(""); try { const j = await phpCall(acctSrv(), { action: "theme_my_save", custom: list }); setOwn(j.custom); setMyCustom(j.custom); reapplyTheme(); setMsg(note); } catch (e) { setMsg("⚠ " + e.message); } finally { setBusy(false); } };
  const wsT = T ? workspaceTheme() : null;
  const match = (t) => !!(wsT && t.n.toLowerCase() === wsT.n.toLowerCase() && t.y.toLowerCase() === wsT.y.toLowerCase());
  /* workspace: save the theme as the workspace's brand colours (owner / admin) */
  const saveWs = async (t, note, themes) => {
    setBusy(true); setMsg("");
    try {
      const col = t ? { color: t.y.toLowerCase(), color2: mixHex(t.y, "#ffffff", 0.38), color3: t.n.toLowerCase() } : {};
      if (themes) col.themes = themes;
      await phpCall(acctSrv(), { action: "adm_tenant_save", tenant: { id: T.id, ...col } });
      Object.assign(window.LB_TENANT, col); setMyTheme(""); reapplyTheme(); setMsg(note || "✓ Saved — everyone in this workspace now sees this theme.");
    } catch (e) { setMsg("⚠ " + e.message); } finally { setBusy(false); }
  };
  useEffect(() => { const f = (e) => { setCur(e.detail.id); setMine(myTheme()); setCfg(loadThemeCache() || cfg); }; window.addEventListener("lb-theme", f); return () => window.removeEventListener("lb-theme", f); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async (next, note) => {
    if (!admin) return; setBusy(true); setMsg("");
    try { const j = await phpCall(acctSrv(), { action: "theme_save", active: next.active, custom: next.custom || [] }); setMyTheme(""); setCfg(j.theme); rememberTheme(j.theme); setMsg(note || "✓ Saved — every account now uses this theme."); }
    catch (e) { setMsg("⚠ " + e.message); } finally { setBusy(false); }
  };
  const pick = (t) => { if (T) { if (admin) saveWs(t); else { setMyTheme(t.id); setMsg("✓ Changed on your screen."); } return; } if (admin) { if (cfg.active !== t.id || mine) save({ ...cfg, active: t.id }); } else { setMyTheme(t.id); setMsg("✓ Changed on your screen."); } };
  const add = () => {
    if (!/^#[0-9a-f]{6}$/i.test(nw.n) || !/^#[0-9a-f]{6}$/i.test(nw.y)) return setMsg("⚠ Colours must look like #075f45");
    const t = { id: "c-" + Math.random().toString(36).slice(2, 8), name: nw.name.trim() || "My theme", n: nw.n.toLowerCase(), y: nw.y.toLowerCase() };
    /* v232: Add only adds it to "Your themes" — click the card (or its Use button) to switch it on */
    setNw({ name: "", n: "#0f766e", y: "#facc15" });
    if (!admin) { saveOwn([...own, t], "✓ Added to your themes — click it to use it."); return; }
    if (T) { saveWs(null, "✓ Added to your themes — click it to use it.", [...(T.themes || []), t]); return; }
    save({ ...cfg, custom: [...(cfg.custom || []), t] }, "✓ Added to your themes — click it to use it.");
  };
  const del = (id) => { if (!window.confirm("Remove this colour theme?")) return;
    if (own.some((x) => x.id === id)) { if (myTheme() === id) setMyTheme(""); saveOwn(own.filter((x) => x.id !== id), "✓ Removed."); return; }
    if (T) { saveWs(null, "✓ Removed.", (T.themes || []).filter((x) => x.id !== id)); return; } const custom = (cfg.custom || []).filter((t) => t.id !== id); save({ active: cfg.active === id ? "emerald" : cfg.active, custom }, "✓ Removed."); };
  const ws = T ? ([...THEMES, ...(T.themes || [])].find(match) || { id: "brand", name: wsT ? "Your own colours" : "Brand colours", ...(wsT || { n: "#121852", y: T.color }) }) : findTheme(cfg);
  const custom = [...(T ? [...(T.themes || []), ...(ws.id === "brand" && wsT ? [ws] : [])] : cfg.custom || []), ...own];
  const canDel = (t) => t.id.startsWith("c-") && (admin || own.some((x) => x.id === t.id));
  const curId = cur === "brand" ? ws.id : cur;
  const card = (t) => (
    <div key={t.id} className={"th-card" + (curId === t.id ? " on" : "")} role="button" tabIndex={0} onClick={() => pick(t)} onKeyDown={(e) => e.key === "Enter" && pick(t)}>
      <Swatch t={t} />
      <div className="th-nm"><b>{t.name}</b><span><i style={{ background: t.s || t.n }} /><i style={{ background: t.y }} /></span></div>
      {curId === t.id && <em className="th-on">✓ In use</em>}
      {admin && ws.id === t.id && curId !== t.id && <em className="th-on ws">Workspace</em>}
      {curId !== t.id && <span className="th-use">Use</span>}
      {canDel(t) && <button className="th-x" title="Remove" onClick={(e) => { e.stopPropagation(); del(t.id); }}>✕</button>}
    </div>);
  return (
    <div className="panel th">
      <div className="th-h"><div><b>Colour theme</b><p className="mut">{admin ? "Click a theme to use it for the whole workspace — every account sees it. The same four are the colour dots in the top bar." : "Click a theme to use it on your screen. The same four are the colour dots in the top bar."}</p></div>
        {busy && <span className="pub-spin" />}</div>
      {T && !admin && <p className="th-note">Workspace colours: <b>{ws.name}</b>. A theme you pick here changes only your screen.</p>}
      {T && admin && <p className="th-note mine">You manage this workspace — the theme you pick is used by everyone in it.</p>}
      {mine && mine !== ws.id && <p className="th-note mine">Your screen uses <b>{(THEMES.concat(custom).find((t) => t.id === mine) || {}).name || mine}</b> (picked with the top-bar dots). Workspace colours: <b>{ws.name}</b>. <button onClick={() => setMyTheme("")}>Use workspace colours</button></p>}
      <h5 className="th-sec">Themes</h5>
      <div className="th-grid">{THEMES.map(card)}</div>
      <h5 className="th-sec">Your themes</h5>
      {custom.length ? <div className="th-grid">{custom.map(card)}</div> : <p className="mut sm th-none">No own themes yet — add one below.</p>}
      {<div className="th-add">
        <b>Add your own colours</b>
        <label>Name<input value={nw.name} maxLength={40} placeholder="e.g. Teal & sun" onChange={(e) => setNw({ ...nw, name: e.target.value })} /></label>
        <label>Main colour<small>menu, buttons</small><div className="th-col"><input type="color" value={nw.n} onChange={(e) => setNw({ ...nw, n: e.target.value })} /><input value={nw.n} onChange={(e) => setNw({ ...nw, n: e.target.value.trim() })} /></div></label>
        <label>Accent colour<small>highlights, badges</small><div className="th-col"><input type="color" value={nw.y} onChange={(e) => setNw({ ...nw, y: e.target.value })} /><input value={nw.y} onChange={(e) => setNw({ ...nw, y: e.target.value.trim() })} /></div></label>
        <div className="th-prev"><Swatch t={nw} /></div>
        <button className="pri" disabled={busy} onClick={add}>＋ Add</button>
      </div>}
      {msg && <p className={"th-msg" + (msg[0] === "⚠" ? " err" : "")}>{msg}</p>}
    </div>
  );
}

export default function Settings({ user, count, onDeleteAll, admin, owner }) {
  return (
    <>
      <div className="top"><div><h1>Settings</h1></div></div>
      <ThemePicker admin={admin} owner={owner} />
      <div className="panel"><b>Account</b><p className="mut">{user.name} · {user.email}</p></div>
      <div className="panel"><b>Plan</b><p className="mut">Your plan: {count} of {limitText(projLimit())} projects used.</p></div>
      <div className="panel"><b>Your data</b><p className="mut">Projects are stored in this browser only until the backend is added.</p>
        <button className="red" onClick={() => window.confirm("Delete ALL projects from this browser?") && onDeleteAll()}>Delete all projects</button></div>
    </>
  );
}
