import { useEffect, useRef, useState } from "react";
import { projLimit, limitText, phpCall, acctSrv, imgPut } from "../lib.js";
import { cloudOn, cloudUpdateUser } from "../cloud.js";
import { baseBrand } from "../brand.js";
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

/* v238: Settings — your profile, app name & icon, email, password, theme. (No "delete all projects" here.) */
const Ic = ({ d, s = 18 }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>;
const IC = {
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>, app: <><rect x="3" y="3" width="18" height="18" rx="5" /><path d="M8 12h8M12 8v8" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m4 7 8 6 8-6" /></>, lock: <><rect x="4" y="10" width="16" height="11" rx="2.5" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>,
  plan: <><path d="M4 19V9M10 19V5M16 19v-7M22 19H2" /></>, ok: <path d="m5 12 5 5 9-10" />, eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
};
/* v239: one compact row per setting, all inside one "Account" box */
function Card({ icon, title, sub, children, i = 0 }) {
  return <div className="st-ri" style={{ "--i": i }}><div className="st-h"><i><Ic d={IC[icon]} /></i><div><b>{title}</b>{sub && <small>{sub}</small>}</div></div><div className="st-b">{children}</div></div>;
}
function Note({ m }) { return m ? <p className={"st-msg" + (m.bad ? " bad" : "")}>{!m.bad && <Ic d={IC.ok} s={14} />}{m.t}</p> : null; }

function Profile({ user, i }) {
  const [name, setName] = useState(user.name || ""), [busy, setBusy] = useState(false), [m, setM] = useState(null);
  const save = async () => { setBusy(true); setM(null); try { await cloudUpdateUser({ data: { name: name.trim() } }); try { const s = JSON.parse(localStorage.getItem("lb_session") || "{}"); localStorage.setItem("lb_session", JSON.stringify({ ...s, name: name.trim() })); } catch { /* */ } setM({ t: "Name saved ✓ — it shows everywhere after a refresh." }); } catch (e) { setM({ t: e.message, bad: 1 }); } setBusy(false); };
  return <Card icon="user" title="Your name" sub="Shown to your team and clients" i={i}>
    <div className="st-prof"><span className="st-av">{(name || user.email || "?").trim().slice(0, 1).toUpperCase()}</span>
      <label className="st-f"><span className="st-sr">Your name</span><input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="Your name" /></label>
      <button className="st-btn" disabled={busy || !name.trim() || name.trim() === (user.name || "")} onClick={save}>{busy ? "Saving…" : "Save"}</button></div>
    <Note m={m} />
  </Card>;
}

function AppBrand({ me, onBrand, owner, i }) {
  const cur = (me && me.brand_me) || null, base = baseBrand();
  const [name, setName] = useState(cur ? cur.name : ""), [logo, setLogo] = useState(cur ? cur.logo : ""), [busy, setBusy] = useState(""), [m, setM] = useState(null), inp = useRef(null);
  useEffect(() => { if (me && me.brand_me) { setName(me.brand_me.name || ""); setLogo(me.brand_me.logo || ""); } }, [me && me.brand_me]); // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (f) => { if (!f) return; if (!/^image\//.test(f.type)) { setM({ t: "Choose a picture (PNG, JPG, SVG or WEBP).", bad: 1 }); return; } if (f.size > 4e6) { setM({ t: "The picture must be under 4 MB.", bad: 1 }); return; }
    const r = new FileReader(); r.onload = async () => { setBusy("up"); setM(null); try { setLogo(await imgPut(String(r.result))); } catch (e) { setM({ t: e.message, bad: 1 }); } setBusy(""); }; r.readAsDataURL(f); };
  const save = async (clear) => { setBusy("save"); setM(null); try { const n = clear ? "" : name.trim(), l = clear ? "" : logo; const x = await phpCall(acctSrv(), { action: "brand_me_save", name: n, logo: l }); if (clear) { setName(""); setLogo(""); } onBrand(x.brand); setM({ t: clear ? "Back to the normal name and icon ✓" : "Saved ✓ — your menu now shows it." }); } catch (e) { setM({ t: e.message, bad: 1 }); } setBusy(""); };
  const showName = name.trim() || base.product, showLogo = logo || base.logo;
  return <Card icon="app" title="App name & icon" sub="Only your account sees it" i={i}>
    <div className="st-brand">
      <button type="button" className="st-prev" title="Upload an icon" disabled={!!busy} onClick={() => inp.current && inp.current.click()}><span className={"st-plogo" + (showLogo ? " img" : "")}>{showLogo ? <img src={showLogo} alt="" /> : "⬡"}<em>{busy === "up" ? "…" : "✎"}</em></span><span><b>{showName}</b><small>{busy === "up" ? "Uploading…" : "Click to change icon"}</small></span></button>
      <input ref={inp} type="file" hidden accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={(e) => { pick(e.target.files[0]); e.target.value = ""; }} />
      <label className="st-f"><span className="st-sr">App name</span><input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder={base.product} /></label>
      <button className="st-btn" disabled={!!busy} onClick={() => save(false)}>{busy === "save" ? "Saving…" : "Save"}</button>
    </div>
    {(cur || logo) && <div className="st-row">{logo && <button className="st-link" onClick={() => setLogo("")}>Remove icon</button>}{cur && <button className="st-link" disabled={!!busy} onClick={() => save(true)}>Use the normal name & icon</button>}</div>}
    <Note m={m} />
  </Card>;
}

/* v242: a workspace owner names and brands the WHOLE workspace here (it was "My brand" in the admin panel) */
function WorkspaceBrand({ i }) {
  const [t, setT] = useState(null), [busy, setBusy] = useState(""), [m, setM] = useState(null), inp = useRef(null);
  useEffect(() => { phpCall(acctSrv(), { action: "adm_tenants" }).then((r) => { const x = (r.tenants || [])[0]; if (x) setT({ id: x.id, product: x.product || x.name || "", logo: x.logo || "", support_email: x.support_email || "", whatsapp: x.whatsapp || "" }); }).catch((e) => setM({ t: e.message, bad: 1 })); }, []);
  if (!t) return m ? <Card icon="app" title="Workspace brand" sub="For everyone in your workspace" i={i}><Note m={m} /></Card> : null;
  const pick = (f) => { if (!f || !/^image\//.test(f.type)) return; const r = new FileReader(); r.onload = async () => { setBusy("up"); try { const u = await imgPut(String(r.result)); setT((x) => ({ ...x, logo: u })); } catch (e) { setM({ t: e.message, bad: 1 }); } setBusy(""); }; r.readAsDataURL(f); };
  const save = async () => { setBusy("save"); setM(null); try { await phpCall(acctSrv(), { action: "adm_tenant_save", tenant: t }); setM({ t: "Saved ✓ — everyone in your workspace sees it after a refresh." }); } catch (e) { setM({ t: e.message, bad: 1 }); } setBusy(""); };
  return <Card icon="app" title="Workspace brand" sub="Name, logo and support — for everyone in your workspace" i={i}>
    <div className="st-brand">
      <button type="button" className="st-prev" title="Upload your logo" disabled={!!busy} onClick={() => inp.current && inp.current.click()}><span className={"st-plogo" + (t.logo ? " img" : "")}>{t.logo ? <img src={t.logo} alt="" /> : "⬡"}<em>{busy === "up" ? "…" : "✎"}</em></span><span><b>{t.product || "Your brand"}</b><small>{busy === "up" ? "Uploading…" : "Click to change logo"}</small></span></button>
      <input ref={inp} type="file" hidden accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={(e) => { pick(e.target.files[0]); e.target.value = ""; }} />
      <label className="st-f"><span className="st-sr">Brand name</span><input value={t.product} maxLength={60} onChange={(e) => setT({ ...t, product: e.target.value })} placeholder="Brand name" /></label>
      <button className="st-btn" disabled={!!busy || !t.product.trim()} onClick={save}>{busy === "save" ? "Saving…" : "Save"}</button>
    </div>
    <div className="st-line"><label className="st-f"><span className="st-sr">Support email</span><input type="email" value={t.support_email} onChange={(e) => setT({ ...t, support_email: e.target.value })} placeholder="Support email (optional)" /></label>
      <label className="st-f"><span className="st-sr">Support WhatsApp</span><input value={t.whatsapp} onChange={(e) => setT({ ...t, whatsapp: e.target.value })} placeholder="Support WhatsApp number (optional)" /></label></div>
    <Note m={m} />
  </Card>;
}

function Email({ user, i }) {
  const [em, setEm] = useState(""), [busy, setBusy] = useState(false), [m, setM] = useState(null);
  const ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em.trim()) && em.trim().toLowerCase() !== String(user.email).toLowerCase();
  const save = async () => { setBusy(true); setM(null); try { await cloudUpdateUser({ email: em.trim().toLowerCase() }); setM({ t: `Almost done — we sent a confirmation link to ${em.trim()}${" "}(and maybe to your current email). Open it to finish. Until then you log in with ${user.email}.` }); setEm(""); } catch (e) { setM({ t: e.message, bad: 1 }); } setBusy(false); };
  return <Card icon="mail" title="Email address" sub={"Now: " + user.email} i={i}>
    <div className="st-line"><label className="st-f"><span className="st-sr">New email</span><input type="email" value={em} onChange={(e) => setEm(e.target.value)} placeholder="you@company.com" autoComplete="email" /></label>
      <button className="st-btn" disabled={busy || !ok} onClick={save}>{busy ? "Sending…" : "Change email"}</button></div>
    <Note m={m} />
  </Card>;
}

function Password({ i }) {
  const [p1, setP1] = useState(""), [p2, setP2] = useState(""), [show, setShow] = useState(false), [busy, setBusy] = useState(false), [m, setM] = useState(null);
  const lvl = !p1 ? 0 : p1.length < 6 ? 1 : (/[A-Z]/.test(p1) + /[0-9]/.test(p1) + /[^A-Za-z0-9]/.test(p1) + (p1.length >= 10)) >= 2 ? 3 : 2;
  const okP = p1.length >= 6 && p1 === p2;
  const save = async () => { setBusy(true); setM(null); try { await cloudUpdateUser({ password: p1 }); setP1(""); setP2(""); setM({ t: "Password changed ✓ — use it the next time you log in." }); } catch (e) { setM({ t: e.message, bad: 1 }); } setBusy(false); };
  return <Card icon="lock" title="Password" sub="At least 6 characters" i={i}>
    <div className="st-pwg">
      <label className="st-f"><span className="st-sr">New password</span><span className="st-pw"><input type={show ? "text" : "password"} value={p1} onChange={(e) => setP1(e.target.value)} autoComplete="new-password" placeholder="New password" /><button type="button" title={show ? "Hide" : "Show"} onClick={() => setShow(!show)}><Ic d={IC.eye} s={16} /></button></span>
        <span className={"st-meter l" + lvl}><i /><i /><i /></span></label>
      <label className="st-f"><span className="st-sr">Type it again</span><input type={show ? "text" : "password"} value={p2} onChange={(e) => setP2(e.target.value)} autoComplete="new-password" placeholder="Same password" />{p2 && p1 !== p2 && <small className="st-bad">Doesn't match yet</small>}{p2 && p1 === p2 && p1.length >= 6 && <small className="st-good">✓ Matches</small>}</label>
      <button className="st-btn" disabled={busy || !okP} onClick={save}>{busy ? "Saving…" : "Change"}</button></div>
    <Note m={m} />
  </Card>;
}

export default function Settings({ user, count, admin, owner, me, onBrand = () => {} }) {
  const cloud = cloudOn();
  return (
    <div className="st-page">
      <div className="top"><div><h1>Settings</h1><p className="mut">Your profile, app name & icon, login and colours.</p></div></div>
      <ThemePicker admin={admin} owner={owner} />
      <div className="st-box">
        <div className="st-boxh"><b>Account</b><small>{user.email}</small></div>
        {cloud && <Profile user={user} i={0} />}
        {owner && <WorkspaceBrand i={1} />}
        <AppBrand me={me} onBrand={onBrand} owner={owner} i={1} />
        {cloud && <Email user={user} i={2} />}
        {cloud && <Password i={3} />}
      </div>
      <div className="st-plan" style={{ "--i": 4 }}><i><Ic d={IC.plan} /></i><div><b>Plan</b><small>{count} of {limitText(projLimit())} projects used</small></div></div>
    </div>
  );
}
