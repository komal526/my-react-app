// LaunchBuilder v67 — Admin.jsx (shown at the bottom of the Domains page, only to the admin / a workspace owner)
// Admin: every account (who signed up, who logged in, last active, websites, domains, free subdomains), pause/limit accounts,
// and white-label clients — your software on THEIR domain (app.abc.com) with their name, logo and colours. No code leaves your server.
// A white-label owner sees the same page as "My clients", limited to their own workspace.
import { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import Robot from "./Robot.jsx";
import { admin, ago, rootDomain, cachedAdminUsers, putAdminUsers } from "../lib.js";
import { appUrl } from "../route.js";
import { ACCESS_GROUPS } from "./parts.jsx";

const day = (t) => (t ? new Date(t * 1000).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—");
const since = (t) => (t ? ago(t * 1000) : "never");
const copy = (v) => { try { navigator.clipboard.writeText(v); } catch { /* old browser */ } };
const Copy = ({ v }) => <button className="xs" onClick={() => copy(v)}>Copy</button>;
const C = ({ v }) => <><code>{v}</code> <Copy v={v} /></>;
const EMPTY = { name: "", product: "", logo: "", color: "#f5b301", color2: "#ffd35c", color3: "", app_domain: "", sites_domain: "", owner_email: "", max_users: "", sub_limit: 5, support_email: "", whatsapp: "", active: true };

const TI = {
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.6-3.6 3.2-5.6 6.5-5.6s5.9 2 6.5 5.6" /><circle cx="17" cy="9" r="2.6" /><path d="M16 14.6c2.8.2 4.8 2 5.3 5" /></>,
  doms: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.6 2.8 3.9 5.8 3.9 9s-1.3 6.2-3.9 9c-2.6-2.8-3.9-5.8-3.9-9S9.4 5.8 12 3z" /></>,
  wl: <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />,
  box: <><path d="M12 2.8l8.5 4.6v9.2L12 21.2l-8.5-4.6V7.4z" /><path d="M3.5 7.4L12 12l8.5-4.6M12 12v9.2" /></>,
  dns: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 01-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 010-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 014 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 010 4h-.1a1.7 1.7 0 00-1.5 1z" /></>,
};
/* v144: colourful filled icons for the number cards */
const SV = (c) => <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true">{c}</svg>;
const SI = {
  users: SV(<><circle cx="9" cy="8" r="4" fill="#6d4cf0" /><path d="M1.5 20.5c.5-4.3 3.6-7 7.5-7s7 2.7 7.5 7z" fill="#6d4cf0" /><circle cx="17.2" cy="8.6" r="3.2" fill="#a78bfa" /><path d="M15.6 13.7c3.6.1 6.3 2.6 6.9 6.8h-4.6c-.3-2.7-1.1-5-2.3-6.8z" fill="#a78bfa" /></>),
  clock: SV(<><circle cx="12" cy="12" r="10" fill="#2f6bf0" /><circle cx="12" cy="12" r="7.6" fill="#eaf1ff" /><path d="M12 7.2V12l3.4 2" stroke="#2f6bf0" strokeWidth="2" strokeLinecap="round" fill="none" /></>),
  globe: SV(<><circle cx="12" cy="12" r="10" fill="#16a34a" /><path d="M2 12h20M12 2c2.8 2.9 4.1 6.2 4.1 10S14.8 19.1 12 22c-2.8-2.9-4.1-6.2-4.1-10S9.2 4.9 12 2z" stroke="#dcfce7" strokeWidth="1.6" fill="none" /></>),
  cubes: SV(<><path d="M12 2.5l4.3 2.4v4.8L12 12 7.7 9.7V4.9z" fill="#22c55e" /><path d="M7.3 10.6l4.3 2.4v4.8l-4.3 2.4L3 17.8V13z" fill="#16a34a" /><path d="M16.7 10.6L21 13v4.8l-4.3 2.4-4.3-2.4V13z" fill="#15803d" /></>),
  bolt: SV(<path d="M13.5 1.8L4.5 13.6h6.2l-1.2 8.6 9.9-12.6h-6.4z" fill="#f97316" />),
  tag: SV(<><path d="M3 4.5A1.5 1.5 0 014.5 3h7.1c.4 0 .8.2 1.1.4l8.2 8.3a1.5 1.5 0 010 2.1l-6.9 6.9a1.5 1.5 0 01-2.1 0L3.4 12.6A1.5 1.5 0 013 11.6z" fill="#8b5cf6" /><circle cx="8" cy="8" r="1.8" fill="#ede9fe" /></>),
};
/* v135: small action icons for the accounts table */
const AI = {
  pause: <><rect x="6.5" y="5" width="3.6" height="14" rx="1.2" /><rect x="13.9" y="5" width="3.6" height="14" rx="1.2" /></>,
  play: <path d="M8 5.5v13a1 1 0 001.5.86l10.4-6.5a1 1 0 000-1.72L9.5 4.64A1 1 0 008 5.5z" />,
  eye: <><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  key: <><circle cx="8" cy="15" r="4" /><path d="M10.8 12.2L20 3M16 7l3 3M14 9l2 2" /></>,
  lock: <><rect x="5" y="10.5" width="14" height="10" rx="2.2" /><path d="M8 10.5V7.5a4 4 0 018 0v3" /><circle cx="12" cy="15.5" r="1.3" /></>,
  trash: <><path d="M4 7h16" /><path d="M9.5 7V5.2c0-.66.54-1.2 1.2-1.2h2.6c.66 0 1.2.54 1.2 1.2V7" /><path d="M6.3 7l.9 11.6A2 2 0 009.2 20.5h5.6a2 2 0 002-1.9L17.7 7" /><path d="M10.2 11v5.6M13.8 11v5.6" /></>,
};
const Ti = ({ d, s = 18 }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>;

/* page = the full-page panel at /admin */
export default function Admin({ me, ip = "", page = false }) {
  const owner = me.role === "owner";
  const [tab, setTab] = useState("users");
  return (
    <div className={"adm" + (page ? " adm-page" : " adm-embed")}>
      <div className="adm-hero">
        <i className="adm-w1" /><i className="adm-w2" />
        <div className="adm-head"><span className="adm-badge">🔒 {owner ? "Workspace owner" : "Admin"}</span>
          <div><h2>{owner ? "My clients" : "Admin panel"}</h2>
            <p>{owner ? "Everyone using your workspace — sign-ups, logins and what they've published. Only you see this." : "Only you see this. Users have every feature — here you control the users, and give your software to other businesses on their own domain."}</p></div></div>
        <div className="adm-tabs">
          <button className={tab === "users" ? "on" : ""} onClick={() => setTab("users")}><Ti d={TI.users} />Accounts</button>
          <button className={tab === "doms" ? "on" : ""} onClick={() => setTab("doms")}><Ti d={TI.doms} />All domains</button>
          {!owner && <button className={tab === "wl" ? "on" : ""} onClick={() => setTab("wl")}><Ti d={TI.wl} />Give software to a client</button>}
          {!owner && <button className={tab === "dns" ? "on" : ""} onClick={() => setTab("dns")}><Ti d={TI.dns} />Free-subdomain DNS</button>}
        </div>
        <div className="adm-bot"><Robot mood="happy" /></div>
      </div>
      {tab === "users" ? <Users me={me} /> : tab === "doms" ? <AllDomains me={me} /> : tab === "wl" ? <WhiteLabel me={me} /> : <div className="panel adm-dns">
        <b>One DNS record makes every free subdomain work</b>
        <p className="mut">In the DNS of <b>{me.subBase || "your domain"}</b> (Hostinger → Domains → {me.subBase || "your domain"} → DNS records) add:</p>
        <div className="ltable"><table><thead><tr><th>Type</th><th>Name</th><th>Value</th></tr></thead><tbody><tr><td><b>A</b></td><td><C v="*" /></td><td><C v={ip || me.ip || "your VPS IP"} /></td></tr></tbody></table></div>
        <p className="mut sm">Already done? Then nothing else is needed — users click “Live” and their subdomain opens within ~2 minutes.</p></div>}
    </div>
  );
}

/* ---------------- every domain + free subdomain on the server — disconnect any of them ---------------- */
function AllDomains({ me }) {
  const [d, setD] = useState(null), [err, setErr] = useState(""), [q, setQ] = useState(""), [busy, setBusy] = useState(""), [msg, setMsg] = useState("");
  const load = () => admin("domains").then((r) => { setD(r.domains || []); setErr(""); }).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []);
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(""), 4000); return () => clearTimeout(t); }, [msg]);
  const del = async (x) => {
    if (!window.confirm(`Disconnect ${x.host}? It will stop showing the website right away.`)) return;
    setBusy(x.host); try { await admin("domain_del", { host: x.host }); setMsg("✓ " + x.host + " disconnected"); await load(); } catch (e) { window.alert(e.message); } setBusy("");
  };
  if (err) return <div className="panel adm-err"><b>Couldn't load domains</b><p className="mut">{/Unknown action/i.test(err) ? "The server file is old — push the new files and run lb-deploy on the VPS." : err}</p></div>;
  if (!d) return <div className="lazy-load"><span className="pub-spin" /></div>;
  const s = q.trim().toLowerCase(), list = d.filter((x) => !s || (x.host + " " + x.email + " " + x.target).toLowerCase().includes(s));
  return (
    <>
      <div className="adm-bar"><input className="adm-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search domain, email or website…" />
        <div className="grow" /><button onClick={load}>↻ Refresh</button></div>
      {msg && <div className="adm-ok">{msg}</div>}
      <p className="mut sm adm-hint">Every address that opens a website on {me.role === "owner" ? "your workspace" : "this server"}. Disconnect works at once — the address then shows “not connected”.</p>
      <div className="adm-table"><table>
        <thead><tr><th>Address</th><th>Type</th><th>Website</th><th>Account</th><th>https</th><th></th></tr></thead>
        <tbody>{list.map((x) => (
          <tr key={x.host}>
            <td><a className="dm-link" href={"http://" + x.host} target="_blank" rel="noopener">{x.host} ↗</a></td>
            <td>{x.kind === "sub" ? <em className="adm-kind sub">Free subdomain</em> : <em className="adm-kind">Own domain</em>}</td>
            <td><code>{x.target}</code></td><td>{x.email}</td><td>{x.https ? "✓" : <span className="mut">—</span>}</td>
            <td><button className="dm-disc" disabled={busy === x.host} onClick={() => del(x)}>{busy === x.host ? "…" : "✕ Disconnect"}</button></td>
          </tr>))}
          {!list.length && <tr><td colSpan="6" className="mut" style={{ textAlign: "center", padding: 20 }}>{d.length ? "Nothing matches." : "No domains connected yet."}</td></tr>}
        </tbody></table></div>
    </>
  );
}

/* v150: choose which parts of the builder one account can use */
const CAPS = [["publish", "Make pages live", "Publish websites, landing pages and forms on a free subdomain"], ["customdomain", "Connect own domain", "Put pages on their own domain (like mybrand.com)"]];
function AccessModal({ u, onClose, onDone }) {
  const G = ACCESS_GROUPS(), ALL = [...G.flatMap(([, , , it]) => it.map(([k]) => k)), ...CAPS.map(([k]) => k)];
  const [all, setAll] = useState(!Array.isArray(u.access)), [on, setOn] = useState(() => new Set(Array.isArray(u.access) ? u.access : ALL)), [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  const flip = (k) => { const n = new Set(on); n.has(k) ? n.delete(k) : n.add(k); setOn(n); setAll(false); };
  const flipG = (items) => { const ks = items.map(([k]) => k), every = ks.every((k) => on.has(k)), n = new Set(on); ks.forEach((k) => (every ? n.delete(k) : n.add(k))); setOn(n); setAll(false); };
  const save = async () => { setBusy(true); setMsg(""); try { await admin("user", { uid: u.uid, access: all ? null : [...on] }); onDone(); } catch (e) { setMsg(e.message); } setBusy(false); };
  const name = u.name || u.email.split("@")[0];
  return (
    <div className="adm-modal" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}><div className="adm-mbox ac-box">
      <button className="adm-mx" onClick={onClose} title="Close">✕</button>
      <h3>What can {name} use?</h3>
      <p className="mut sm">{u.email} · they only see the parts you switch on — everything else is hidden from their menu.</p>
      <label className={"ac-all" + (all ? " on" : "")}><input type="checkbox" checked={all} onChange={(e) => { setAll(e.target.checked); if (e.target.checked) setOn(new Set(ALL)); }} /><span><b>Everything</b><small>Full access to the whole builder (default)</small></span></label>
      <div className={"ac-grid" + (all ? " dim" : "")}>
        {G.map(([g, , label, items]) => { const every = items.every(([k]) => on.has(k)), some = items.some(([k]) => on.has(k)); return (
          <div key={g} className={"ac-g" + (some ? " some" : "")}>
            <label className="ac-gh"><input type="checkbox" checked={every} ref={(r) => { if (r) r.indeterminate = some && !every; }} onChange={() => flipG(items)} /><b>{label}</b></label>
            {items.map(([k, , nm]) => <label key={k} className="ac-i"><input type="checkbox" checked={on.has(k)} onChange={() => flip(k)} />{nm}</label>)}
          </div>); })}
        <div className={"ac-g caps" + (CAPS.some(([k]) => on.has(k)) ? " some" : "")}>
          <div className="ac-gh"><b>Going live</b></div>
          {CAPS.map(([k, nm, tip]) => <label key={k} className="ac-i" title={tip}><input type="checkbox" checked={on.has(k)} onChange={() => flip(k)} />{nm}<small>{tip}</small></label>)}
        </div>
      </div>
      {!all && on.size === 0 && <p className="ad-warn">Nothing is switched on — this account will only see a “no access yet” message.</p>}
      {msg && <p className="ad-warn">{msg}</p>}
      <div className="ad-acts"><button onClick={onClose} disabled={busy}>Cancel</button><button className="ad-btn" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save access"}</button></div>
    </div></div>
  );
}

/* v199: set a new password for an account (super admin: any account · workspace owner: its own users).
   Passwords are stored scrambled (hashed) by Supabase, so nobody — not even the super admin — can read an existing one.
   The admin can give a NEW password instead; the person can change it later with "Forgot password?". */
function SetPassword({ u, onClose }) {
  const gen = () => { const a = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789"; let t = ""; const r = new Uint32Array(12); crypto.getRandomValues(r); r.forEach((x) => { t += a[x % a.length]; }); return t.slice(0, 4) + "-" + t.slice(4, 8) + "-" + t.slice(8); };
  const [v, setV] = useState(gen), [busy, setBusy] = useState(false), [msg, setMsg] = useState(""), [done, setDone] = useState(false), [cp, setCp] = useState(false), [show, setShow] = useState(true);
  useEffect(() => { const k = (e) => e.key === "Escape" && !busy && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [busy, onClose]);
  const go = async () => { if (v.length < 8 || busy) return; setBusy(true); setMsg(""); try { await admin("set_pw", u.uid ? { uid: u.uid, pw: v } : { email: u.email, pw: v }); setDone(true); } catch (e) { setMsg(/Unknown action/i.test(e.message) ? "The server file is old — run lb-deploy on the VPS, then try again." : e.message); } setBusy(false); };
  const copy = () => { navigator.clipboard && navigator.clipboard.writeText(`Login: ${location.origin}\nEmail: ${u.email}\nPassword: ${v}`).then(() => { setCp(true); setTimeout(() => setCp(false), 1800); }); };
  const name = u.name || u.email.split("@")[0];
  return (
    <div className="adm-modal" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}><div className="adm-mbox adm-delbox adm-pwbox">
      <button className="adm-mx" onClick={onClose} disabled={busy} title="Close">✕</button>
      <span className="ad-ic pw"><Ti d={AI.lock} s={26} /></span>
      <h3>{done ? "New password saved" : "Set a new password"}</h3>
      <p className="ad-who"><span className="av">{name[0].toUpperCase()}</span><span><b>{name}</b><small>{u.email}</small></span></p>
      {!done && <p className="mut pw-note">For safety, passwords are stored scrambled — nobody can see the old one, not even you. Give this account a new password instead; it works right away.</p>}
      <label className="ad-type pw-in"><span>{done ? "Send these details to them" : "New password (at least 8 characters)"}</span>
        <div className="pw-row"><input type={show ? "text" : "password"} value={v} readOnly={done} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => e.key === "Enter" && go()} autoFocus spellCheck={false} />
          <button type="button" onClick={() => setShow((x) => !x)} title={show ? "Hide" : "Show"}><Ti d={AI.eye} s={16} /></button>
          {!done && <button type="button" onClick={() => setV(gen())} title="Make a new strong password">↻</button>}</div></label>
      {msg && <p className="ad-warn">{msg}</p>}
      {done ? <div className="ad-acts"><button onClick={copy}>{cp ? "✓ Copied" : "Copy login details"}</button><button className="ad-btn" onClick={onClose}>Done</button></div>
        : <div className="ad-acts"><button onClick={onClose} disabled={busy}>Cancel</button><button className="ad-btn" disabled={v.length < 8 || busy} onClick={go}>{busy ? "Saving…" : "Save new password"}</button></div>}
    </div></div>
  );
}

/* v133: delete an account — a pop-up to confirm, with a choice for its websites */
function DelAccount({ u, hasKey, onClose, onDone }) {
  const [wipe, setWipe] = useState(false), [typed, setTyped] = useState(""), [busy, setBusy] = useState(false), [msg, setMsg] = useState(""), [done, setDone] = useState(null);
  useEffect(() => { const k = (e) => e.key === "Escape" && !busy && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [busy, onClose]);
  const ok = typed.trim().toLowerCase() === "delete";
  const go = async () => { if (!ok || busy) return; setBusy(true); setMsg(""); try { setDone(await admin("user_del", { uid: u.uid, sites: wipe })); } catch (e) { setMsg(e.message); } setBusy(false); };
  const name = u.name || u.email.split("@")[0], n = (u.sites || 0), dm = (u.domains || 0) + (u.subs || 0);
  return (
    <div className="adm-modal" onMouseDown={(e) => e.target === e.currentTarget && !busy && (done ? onDone() : onClose())}><div className="adm-mbox adm-delbox">
      <button className="adm-mx" onClick={done ? onDone : onClose} disabled={busy} title="Close">✕</button>
      {done ? <div className="ad-done"><span className="ad-ic ok">✓</span><h3>Account deleted</h3>
        <p><b>{u.email}</b> can't log in any more.</p>
        <p className="mut">{done.wiped ? `${done.sites} website(s) and ${done.domains} domain(s) were deleted.` : `${done.sites} website(s) and ${done.domains} domain(s) were moved to your account.`}</p>
        {done.login === "failed" && <p className="ad-warn">The login is blocked here, but Supabase didn't confirm the delete — remove it in Supabase → Authentication → Users too.</p>}
        <button className="ad-btn" onClick={onDone}>Done</button></div>
      : <>
        <span className="ad-ic"><Ti d={AI.trash} s={26} /></span>
        <h3>Delete {name}'s account?</h3>
        <p className="ad-who"><span className="av">{name[0].toUpperCase()}</span><span><b>{name}</b><small>{u.email}</small></span></p>
        <ul className="ad-list"><li>They can't log in any more.</li><li>Their saved projects, drafts and forms are removed.</li><li>This can't be undone.</li></ul>
        {(n > 0 || dm > 0) && <div className="ad-opts"><p>They have <b>{n} live website{n === 1 ? "" : "s"}</b>{dm > 0 && <> and <b>{dm} domain{dm === 1 ? "" : "s"}</b></>}. What should happen to them?</p>
          <label className={!wipe ? "on" : ""}><input type="radio" checked={!wipe} onChange={() => setWipe(false)} /><span><b>Keep them live</b><small>They move to your account.</small></span></label>
          <label className={wipe ? "on" : ""}><input type="radio" checked={wipe} onChange={() => setWipe(true)} /><span><b>Delete them too</b><small>The websites go offline and the domains are disconnected.</small></span></label></div>}
        {!hasKey && <p className="ad-warn">The Supabase secret key isn't set on the server, so the login is only blocked here (not removed from Supabase).</p>}
        <label className="ad-type"><span>Type <b>DELETE</b> to confirm</span><input value={typed} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => e.key === "Enter" && go()} placeholder="DELETE" autoFocus /></label>
        {msg && <p className="ad-warn">{msg}</p>}
        <div className="ad-acts"><button onClick={onClose} disabled={busy}>Cancel</button><button className="ad-btn red" disabled={!ok || busy} onClick={go}>{busy ? "Deleting…" : <><Ti d={AI.trash} s={16} /> Delete account</>}</button></div>
      </>}
    </div></div>
  );
}

/* ---------------- accounts ---------------- */
function Users({ me }) {
  const [d, setD] = useState(null), [del, setDel] = useState(null), [acc, setAcc] = useState(null), [err, setErr] = useState(""), [q, setQ] = useState(""), [f, setF] = useState("all"), [ws, setWs] = useState(""), [busy, setBusy] = useState(""), [nw, setNew] = useState(false);
  /* v199: opens instantly from the last copy (this browser session), then refreshes */
  const load = () => admin("users").then((r) => { setD(r); setErr(""); putAdminUsers(r); }).catch((e) => setErr(e.message));
  useEffect(() => { const c = cachedAdminUsers(); if (c && c.users) setD(c); load(); const t = setInterval(load, 60000); return () => clearInterval(t); }, []);
  const [pw, setPw] = useState(null);
  const [ok, setOk] = useState("");
  /* v134: open the account in a new tab (that tab only — your own login stays) */
  const loginAs = async (u) => {
    const w = window.open("about:blank", "_blank"); setBusy(u.uid);
    try { const r = await admin("login_as", { uid: u.uid }); const url = (r.host ? "https://" + r.host + "/" : appUrl()) + "#/lb-as/" + r.token; if (w) { w.opener = null; w.location.href = url; } else location.assign(url); }
    catch (e) { if (w) w.close(); window.alert(e.message); }
    setBusy("");
  };
  const set = async (u, o) => { setBusy(u.uid); try { await admin("user", { uid: u.uid, ...o }); await load(); const k = Object.keys(o)[0]; setOk(u.uid + k); setTimeout(() => setOk(""), 2500); } catch (e) { window.alert(e.message); } setBusy(""); };
  const [seg, setSeg] = useState("all"), [showOff, setShowOff] = useState(false);   /* v135: all · your main accounts · accounts inside client workspaces */
  const list = useMemo(() => {
    if (!d) return [];
    const now = Date.now() / 1000, s = q.trim().toLowerCase();
    return d.users.filter((u) => (!s || (u.email + " " + u.name).toLowerCase().includes(s))
      && (f === "all" || f === "upgrade" || f === "expired" || (f === "active" && u.last_seen > now - 7 * 86400) || (f === "paused" && u.disabled) || (f === "never" && (u.never || !u.sites)))
      && (!ws || (ws === "_main" ? !u.tenant : u.tenant === ws))
      && (seg === "all" || (seg === "main" ? !u.tenant : !!u.tenant))
      && (f === "upgrade" ? !!(u.plan && u.plan.req) : f === "expired" ? !!(u.plan && u.plan.expired) : true)
      && (me.role !== "admin" || showOff || !u.tenant || u.wsOwner || !(u.plan && u.plan.expired)))   /* v274: the main admin sees only the client users who are still active */
      /* main accounts first, then each client workspace together */
      .sort((a, b) => (a.tenant ? 1 : 0) - (b.tenant ? 1 : 0) || String(a.tenantName || a.tenant).localeCompare(String(b.tenantName || b.tenant)) || (b.wsOwner ? 1 : 0) - (a.wsOwner ? 1 : 0));
  }, [d, q, f, ws, seg]);
  if (err) return <div className="panel adm-err"><b>Couldn't load accounts</b><p className="mut">{/Unknown action/i.test(err) ? "The server file is old — push the new files and run lb-deploy on the VPS." : err}</p></div>;
  if (!d) return <div className="lazy-load"><span className="pub-spin" /></div>;
  const mainName = (() => { const m = String(d.main || location.hostname).split(".")[0] || "Main"; return m[0].toUpperCase() + m.slice(1); })(), nMain = d.users.filter((u) => !u.tenant).length;
  const wsAll = d.workspaces || [], wsList = [...new Map([...wsAll.map((w) => [w.id, w.name]), ...d.users.filter((u) => u.tenant).map((u) => [u.tenant, u.tenantName || u.tenant])]).entries()];
  const t = d.totals;
  /* v143: client workspaces nobody has signed up to yet (still shown, so none go missing) */
  const emptyWs = wsAll.filter((w) => !d.users.some((u) => u.tenant === w.id) && seg !== "main" && (!ws || ws === w.id) && !q.trim() && (!f || f === "all"));
  const csv = () => {
    const rows = [["Email", "Name", "Workspace", "Signed up", "Last login", "Last active", "Websites", "Domains", "Subdomains", "Status"], ...list.map((u) => [u.email, u.name, u.tenantName || "Main", day(u.created), day(u.last_login), day(u.last_seen), u.sites, u.domains, u.subs, u.disabled ? "Paused" : "Active"])];
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([rows.map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(",")).join("\n")], { type: "text/csv" })); a.download = "accounts.csv"; a.click();
  };
  return (
    <>
      {!me.accounts && <div className="ver-warn"><b>⚠ Accounts aren't switched on on the server yet.</b><span>On the VPS run <code>bash /opt/launchbuilder/vps/lb-saas-setup.sh</code> once — until then only your own sites are separated.</span></div>}
      {d.warn && <div className="ver-warn"><b>⚠ {d.warn}</b></div>}
      <div className="adm-stats">
        {[["Accounts", t.users, SI.users, "all"], ["Active · 7 days", t.active7, SI.clock, "active"], ["Websites", t.sites, SI.globe, "all"], ["Custom domains", t.domains, SI.cubes, ""], ["Free subdomains", t.subs, SI.bolt, ""], ...(me.role === "admin" ? [["White-label clients", t.tenants, SI.tag, ""]] : [])].map(([l, v, ic, flt], i) => (
          <button key={l} className={"adm-stat c" + i} onClick={() => flt && setF(flt)} title={flt ? "Show these accounts" : l}><span className="adm-si">{ic}</span><span className="adm-st"><span>{l}</span><b>{v}</b></span><em /></button>))}
      </div>
      <div className="adm-bar">
        <input className="adm-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search email or name…" />
        <select value={f} onChange={(e) => setF(e.target.value)}><option value="all">All accounts</option><option value="active">Active in 7 days</option><option value="never">Nothing published</option><option value="paused">Paused</option><option value="upgrade">⬆ Asked to upgrade</option><option value="expired">⏳ Trial / plan over</option></select>
        {me.role === "admin" && <label className="adm-off" title="Client workspace users whose trial or plan is over are hidden"><input type="checkbox" checked={showOff} onChange={(e) => setShowOff(e.target.checked)} /> Show inactive client users</label>}
        {me.role === "admin" && wsList.length > 0 && <select value={ws} onChange={(e) => setWs(e.target.value)}><option value="">Every workspace</option><option value="_main">🏠 Your own accounts</option>{wsList.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select>}
        <div className="grow" /><button onClick={load}>↻ Refresh</button><button onClick={csv}>⬇ Export CSV</button><button className="adm-go" onClick={() => setNew(true)}>＋ Create account</button>
      </div>
      {nw && createPortal(<div className="adm-modal" onMouseDown={(e) => e.target === e.currentTarget && setNew(false)}><div className="adm-mbox"><button className="adm-mx" onClick={() => setNew(false)} title="Close">✕</button>
        <NewAccount me={me} tenants={wsList} onDone={() => { setNew(false); load(); }} /></div></div>, document.querySelector(".dash") || document.body)}
      {acc && createPortal(<AccessModal u={acc} onClose={() => setAcc(null)} onDone={() => { setAcc(null); load(); }} />, document.querySelector(".dash") || document.body)}
      {pw && createPortal(<SetPassword u={pw} onClose={() => setPw(null)} />, document.querySelector(".dash") || document.body)}
      {del && createPortal(<DelAccount u={del} hasKey={d.serviceKey} onClose={() => setDel(null)} onDone={() => { setDel(null); load(); }} />, document.querySelector(".dash") || document.body)}
      {me.role === "admin" && <TrialCfg />}
      {d.users.some((u) => u.plan && u.plan.req) && <div className="adm-upq" onClick={() => setF("upgrade")}>⬆ {d.users.filter((u) => u.plan && u.plan.req).length} account(s) asked to upgrade — <b>show them</b></div>}
      <p className="mut sm adm-hint">Limits: type a number in a box and press Enter — it stays until you change it (empty = default, 0 = unlimited). Works for accounts that haven't opened the builder yet too. Websites = live websites · Own domains = connected domains · Subdomains = free name.{me.subBase || "domain"}.</p>
      {!d.serviceKey && me.role === "admin" && <p className="mut sm adm-hint">Shows accounts that opened the builder. To also list accounts that only signed up, add the Supabase secret key when running <code>lb-saas-setup.sh</code>.</p>}
      <div className="adm-table"><div className="adm-th"><b><Ti d={TI.box} s={22} />Accounts</b>
      {me.role === "admin" && <div className="adm-seg in-card" title={"🏠 people using your own " + mainName + " · 🏷 people using software you gave to a client (their brand & domain)"}>
        {[["all", "All accounts", d.users.length, ""], ["main", "Your " + mainName + " accounts", nMain, "🏠"], ["clients", "Client workspaces", Math.max(wsList.length, 0), "🏷"]].map(([k, l, n, ic]) => (
          <button key={k} className={(seg === k ? "on " : "") + "s-" + k} onClick={() => setSeg(k)}>{ic && <span>{ic}</span>}{l}<b>{n}</b></button>))}
      </div>}
      <span>Total: {list.length} account{list.length === 1 ? "" : "s"}</span></div>
<table>
        <thead><tr><th>Account</th><th>Joined · active</th><th title="used / allowed — Live websites">Sites</th><th title="used / allowed — Own domains">Domains</th><th title="used / allowed — Free subdomains">Subdomains</th><th title="Free trial → upgrade">Plan</th><th>Status</th><th className="adm-act-h">Actions</th></tr></thead>
        <tbody>{list.map((u, i) => {
          const g = u.tenant || "_main", head = me.role === "admin" && (i === 0 || (list[i - 1].tenant || "_main") !== g), cnt = head ? list.filter((x) => (x.tenant || "_main") === g).length : 0;
          return [head && <tr key={"g" + g} className={"adm-grp " + (u.tenant ? "cl" : "mn")}><td colSpan="8"><span className="adm-gi">{u.tenant ? "🏷" : "🏠"}</span>{u.tenant ? <><b>{u.tenantName || u.tenant}</b> <em>client workspace · their own brand &amp; domain</em></> : <><b>{mainName}</b> <em>your own accounts</em></>}<i>{cnt} account{cnt === 1 ? "" : "s"}</i></td></tr>,
          <tr key={u.uid} className={(u.disabled ? "off " : "") + (u.tenant ? "is-cl" : "is-mn")}>
            <td><div className="adm-who"><span className="av">{(u.name || u.email || "?")[0].toUpperCase()}</span><div><b>{u.name || u.email.split("@")[0]}</b><small>{u.email}</small>
              <div className="adm-tags">{u.admin && <em className="t-adm">Admin</em>}{u.wsOwner && <em className="t-own">Client owner</em>}{Array.isArray(u.access) && <em className="t-lim" title={u.access.join(", ")}>🔑 Limited access</em>}{u.tenant && !u.wsOwner && me.role === "admin" && <em className="t-cl">🏷 {u.tenantName || u.tenant}</em>}{u.never && !u.last_login && <em>Never opened</em>}{u.confirmed === false && <em>Email not confirmed</em>}</div></div></div></td>
            <td className="adm-dt" title={"Last login " + since(u.last_login) + (u.ip ? " · " + u.ip : "") + (u.dev ? " · " + u.dev : "")}><b>{day(u.created)}</b><small>active {since(u.last_seen)}</small></td>
            {[["sites", "site_limit", "∞", "Live websites"], ["domains", "dom_limit", "∞", "Own domains"], ["subs", "sub_limit", "5", "Free subdomains"]].map(([n, lk, ph, t]) => (
              <td key={lk}><b>{u[n]}</b> / {(me.role === "admin" ? true : !u.admin && !u.wsOwner && u.email !== me.email) ? <><input key={u.uid + lk + (u[lk] ?? "")} className={"adm-lim" + (ok === u.uid + lk ? " saved" : "")} type="number" min="0" {...(u.caps && u.caps[lk] > 0 ? { max: u.caps[lk] } : {})} defaultValue={u[lk] ?? ""} placeholder={u.admin ? "∞" : u.caps ? String(u.caps[lk] || "∞") : ph} disabled={busy === u.uid} title={u.caps ? t + ": starts at the workspace owner's limit (" + (u.caps[lk] || "unlimited") + ") and can't go above it. Press Enter to save." : t + " allowed for this account (empty = default, 0 = unlimited). Press Enter to save."} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} onBlur={(e) => { const v = e.target.value; if (String(v) !== String(u[lk] ?? "")) set(u, { [lk]: v === "" ? null : +v }); }} />{ok === u.uid + lk && <small className="adm-saved">✓ Saved</small>}</> : <span className="adm-limro" title={u.wsOwner || u.email === me.email ? "Set by the main admin" : ""}>{u[lk] == null || u[lk] === "" ? (u.admin ? "∞" : ph) : u[lk] === 0 ? "∞" : u[lk]}</span>}</td>))}
            <td><PlanCell u={u} me={me} busy={busy === u.uid} onSet={(o) => set(u, o)} /></td>
            <td>{u.disabled ? <span className="adm-pill off">● Paused</span> : <span className="adm-pill">● Active</span>}</td>
            <td className="adm-acts">{!(u.admin || u.email === me.email) ? <div>
              <button className={"adm-ib " + (u.disabled ? "go" : "pz")} disabled={busy === u.uid} title={u.disabled ? "Switch this account back on" : "Pause this account"} onClick={() => { if (u.disabled || window.confirm(`Pause ${u.email}? They can't publish or change anything until you switch them back on. Their live websites keep working.`)) set(u, { disabled: !u.disabled }); }}><Ti d={u.disabled ? AI.play : AI.pause} s={15} /></button>
              <button className={"adm-ib ky" + (Array.isArray(u.access) ? " lim" : "")} disabled={busy === u.uid} title={Array.isArray(u.access) ? "Limited access — " + u.access.length + " parts switched on. Click to change." : "Choose which parts of the builder this account can use"} onClick={() => setAcc(u)}><Ti d={AI.key} s={15} /></button>
              {!u.admin && <button className="adm-ib pw" disabled={busy === u.uid} title={"Set a new password for " + u.email} onClick={() => setPw(u)}><Ti d={AI.lock} s={15} /></button>}
              <button className="adm-ib as" disabled={busy === u.uid} title={"Login as " + u.email + " (opens a new tab)"} onClick={() => loginAs(u)}><Ti d={AI.eye} s={16} /><span>Login</span></button>
              <button className="adm-ib del" disabled={busy === u.uid} title="Delete this account" onClick={() => setDel(u)}><Ti d={AI.trash} s={16} /></button>
            </div> : <span className="mut sm">—</span>}</td>
          </tr>];
        })}
          {emptyWs.map((w) => [<tr key={"eg" + w.id} className="adm-grp cl"><td colSpan="8"><span className="adm-gi">🏷</span><b>{w.name}</b> <em>client workspace · {w.app_domain}</em><i>0 accounts</i></td></tr>,
            <tr key={"ew" + w.id} className="is-cl adm-empty"><td colSpan="8"><div className="adm-ew"><span className="av">∅</span><div><b>No accounts yet</b><small>{w.pending ? "Waiting for your approval (Give software to a client). " : w.active ? "" : "This workspace is paused. "}{w.owner_email ? <>The owner <b>{w.owner_email}</b> hasn't signed up yet — they sign up at </> : "People sign up at "}<a href={"https://" + w.app_domain} target="_blank" rel="noopener">{w.app_domain} ↗</a> (once its DNS is connected).</small></div></div></td></tr>])}
          {!list.length && !emptyWs.length && <tr><td colSpan="8" className="mut adm-none">No accounts match.</td></tr>}
        </tbody></table></div>

    </>
  );
}

/* v274: plan cell — trial / active till / over, and one menu to upgrade or extend */
const DAY = 86400;
function PlanCell({ u, me, busy, onSet }) {
  const p = u.plan || {};
  if (p.none) return <span className="adm-plan none">No limit</span>;
  if (u.admin || u.email === me.email || (me.role !== "admin" && u.wsOwner)) return <span className={"adm-plan " + (p.expired ? "x" : p.trial ? "t" : "a")}>{p.expired ? "Over" : (p.trial ? "Trial · " : "") + p.left + "d left"}</span>;
  const base = Math.max(Date.now() / 1000, p.until || 0);
  const pick = (v) => { if (!v) return; if (v === "end") return onSet({ plan_until: Math.floor(Date.now() / 1000) - 60, plan_name: p.name || "" }); if (v === "trial") return onSet({ plan_until: 0 });
    if (v === "date") { const x = window.prompt("Active until (YYYY-MM-DD):", new Date((base + 30 * DAY) * 1000).toISOString().slice(0, 10)); if (!x || !/^\d{4}-\d{2}-\d{2}$/.test(x)) return; return onSet({ plan_until: Math.floor(new Date(x + "T23:59:00").getTime() / 1000), plan_name: "Custom" }); }
    const [n, nm] = v.split("|"); onSet({ plan_until: Math.floor(base + +n * DAY), plan_name: nm }); };
  return <div className="adm-planw">
    <span className={"adm-plan " + (p.expired ? "x" : p.trial ? "t" : "a")} title={p.until ? "Until " + new Date(p.until * 1000).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) + (p.cap ? " (max: the workspace owner's plan)" : "") : ""}>{p.expired ? (p.trial ? "Trial over" : "Plan over") : p.trial ? `Trial · ${p.left}d` : `${p.name || "Active"} · ${p.left}d`}</span>
    {p.req > 0 && <em className="adm-plan-req" title={u.plan_msg || "Asked to upgrade"}>⬆ asked</em>}
    <select disabled={busy} value="" onChange={(e) => pick(e.target.value)} title="Upgrade or extend">
      <option value="">{p.expired ? "Upgrade…" : "Extend…"}</option>
      <option value="7|Trial+">+ 7 days</option><option value="30|Monthly">+ 1 month</option><option value="90|3 months">+ 3 months</option><option value="182|6 months">+ 6 months</option><option value="365|Yearly">+ 1 year</option>
      <option value="date">Pick an end date…</option>{!p.expired && <option value="end">End now</option>}{!p.trial && <option value="trial">Back to free trial</option>}
    </select></div>;
}
function TrialCfg() {
  const [c, setC] = useState(null), [msg, setMsg] = useState("");
  useEffect(() => { admin("plans").then((r) => setC(r.cfg)).catch(() => {}); }, []);
  if (!c) return null;
  const save = async (o) => { const n = { ...c, ...o }; setC(n); try { const r = await admin("plans", { set: n }); setC(r.cfg); setMsg("Saved ✓"); setTimeout(() => setMsg(""), 1500); } catch (e) { setMsg(e.message); } };
  return <div className="adm-trial"><label><input type="checkbox" checked={c.on} onChange={(e) => save({ on: e.target.checked })} /> <b>Free trial, then upgrade</b></label>
    <span>New accounts get</span><input type="number" min="1" max="90" value={c.trial} onChange={(e) => setC({ ...c, trial: e.target.value })} onBlur={() => save({})} /><span>days free. After that they see “Ask to upgrade” until you extend them (Plan column).</span>{msg && <em>{msg}</em>}</div>;
}

/* create a login for a client: email + password you give them, with limits (e.g. 1 website, 1 subdomain, 1 domain) */
function NewAccount({ me, tenants = [], onDone }) {
  const gen = () => { const c = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"; let p = ""; const a = new Uint32Array(10); crypto.getRandomValues(a); a.forEach((x) => { p += c[x % c.length]; }); return p + "@" + (a[0] % 90 + 10); };
  const [v, setV] = useState({ name: "", email: "", password: gen(), tenant: "", site_limit: "1", sub_limit: "1", dom_limit: "1" });
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [done, setDone] = useState(null), [cp, setCp] = useState(false);
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });
  const go = async () => { setErr(""); setBusy(true); try { const r = await admin("create_user", v); setDone({ ...v, login: r.login }); } catch (e) { setErr(e.message); } setBusy(false); };
  if (done) { const msg = `Your ${done.login.replace(/^https:\/\//, "")} login is ready 🎉\n\nOpen: ${done.login}\nEmail: ${done.email}\nPassword: ${done.password}\n\nYou can create ${done.site_limit === "0" || !done.site_limit ? "unlimited" : done.site_limit} website(s), ${done.sub_limit === "0" ? "unlimited" : done.sub_limit || "5"} free subdomain(s) and connect ${done.dom_limit === "0" || !done.dom_limit ? "unlimited" : done.dom_limit} own domain(s). Please change your password after the first login.`;
    return <div className="panel na"><b>✓ Account created</b><pre>{msg}</pre><div className="row"><button className="adm-go" onClick={() => { navigator.clipboard.writeText(msg); setCp(true); }}>{cp ? "✓ Copied" : "Copy login details"}</button><a className="btn" href={"https://wa.me/?text=" + encodeURIComponent(msg)} target="_blank" rel="noopener">Send on WhatsApp</a><button onClick={onDone}>Done</button></div></div>; }
  return (
    <div className="panel na">
      <b className="na-t">Create a login for a client</b><span className="mut sm">They log in with this email and password and build their own pages — only inside the limits you set.</span>
      <div className="na-g">
        <label><span>👤 Name</span><input value={v.name} onChange={set("name")} placeholder="Client name" /></label>
        <label><span>✉️ Email</span><input value={v.email} onChange={set("email")} placeholder="client@gmail.com" /></label>
        <label><span>🔒 Password</span><div className="na-pw"><input value={v.password} onChange={set("password")} /><button type="button" onClick={() => setV({ ...v, password: gen() })} title="New password">↻</button></div></label>
        {me.role === "admin" && tenants.length > 0 && <label>Workspace<select value={v.tenant} onChange={set("tenant")}><option value="">Main ({me.subBase || "your domain"})</option>{tenants.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></label>}
        <label><span>🌐 Websites</span><input type="number" min="0" value={v.site_limit} onChange={set("site_limit")} /><small>{me.role === "admin" ? "0 = unlimited" : "Within your own limit"}</small></label>
        <label><span>⭐ Free subdomains</span><input type="number" min="0" value={v.sub_limit} onChange={set("sub_limit")} /><small>{me.role === "admin" ? "0 = unlimited" : "Within your own limit"}</small></label>
        <label><span>🔗 Own domains</span><input type="number" min="0" value={v.dom_limit} onChange={set("dom_limit")} /><small>{me.role === "admin" ? "0 = unlimited" : "Within your own limit"}</small></label>
      </div>
      {err && <div className="cw-st bad">{err}</div>}
      <div className="row"><button className="adm-go" disabled={busy} onClick={go}>{busy ? "Creating…" : "Create account →"}</button></div>
    </div>
  );
}

/* ---------------- white-label: your software on a client's own domain ---------------- */
const msgFor = (t, ip) => {
  const root = rootDomain(t.app_domain), sub = t.app_domain !== root ? t.app_domain.slice(0, -(root.length + 1)) : "@";
  return `Hi! Your ${t.product || t.name} builder is ready.\n\nPlease add these 2 records in the DNS of ${root} (where you bought the domain):\n\n1) Type: A   Name: ${sub}   Value: ${ip}\n2) Type: A   Name: *   Value: ${ip}\n\nDelete any old A/AAAA records with the same names. In 10–30 minutes open https://${t.app_domain} and ${t.by === "public link" ? "log in with " + t.owner_email + " and the password you chose" : "create your account with " + (t.owner_email || "your email")}.`;
};
/* v135: private invite links — each one works for ONE person (it's used up once their builder is made) */
function PartnerLink() {
  const [d, setD] = useState(null), [p, setP] = useState(null), [err, setErr] = useState(""), [f, setF] = useState({ note: "", email: "", days: 7 }), [busy, setBusy] = useState(false), [cp, setCp] = useState(""), [fresh, setFresh] = useState(""), [all, setAll] = useState(false);
  const link = (c) => location.origin + "/admin/?i=" + c;   /* v232 */
  const load = () => admin("invites").then(setD).catch((e) => setErr(e.message));
  useEffect(() => { load(); admin("partner").then(setP).catch(() => {}); }, []);
  const make = async () => { setBusy(true); try { const r = await admin("invite_new", f); setD(r); setFresh(r.made); setF({ note: "", email: "", days: 7 }); } catch (e) { window.alert(e.message); } setBusy(false); };
  const del = async (c) => { if (!window.confirm("Cancel this invite? The link stops working.")) return; try { setD(await admin("invite_del", { code: c })); } catch (e) { window.alert(e.message); } };
  const copyL = (c) => { try { navigator.clipboard.writeText(link(c)); } catch { /* old browser */ } setCp(c); setTimeout(() => setCp(""), 1400); };
  const saveP = async (o) => { try { setP(await admin("partner", { save: 1, set: o })); } catch (e) { window.alert(e.message); } };
  if (err) return /Unknown action/i.test(err) ? null : <div className="panel adm-err"><b>Invite links</b><p className="mut">{err}</p></div>;
  if (!d) return null;
  const ST = { ok: ["Waiting", "w"], used: ["Used", "u"], expired: ["Expired", "x"] };
  const shown = all ? d.invites : d.invites.slice(0, 5);
  const wa = (x) => "https://wa.me/?text=" + encodeURIComponent(`Hi${x.note ? " " + x.note : ""}! Here is your private link to set up your own website builder with your brand and domain:\n${link(x.code)}\n\n(It works once — only for you.)`);
  return (
    <div className="panel pl-card">
      <div className="pl-h"><span className="pl-ic">🎟</span><div><b>Private invite links</b><small>Make a link for one person. They fill in their brand, domain, logo and colours themselves — and the link <b>stops working once they've used it</b>, so it can't be passed on.</small></div></div>
      <div className="pl-new">
        <label>For who?<input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="e.g. Ravi – GrowFast" maxLength={80} /></label>
        <label>Their email <small>(optional — locks the link to it)</small><input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="name@theirbrand.com" /></label>
        <label>Valid for<select value={f.days} onChange={(e) => setF({ ...f, days: +e.target.value })}>{[1, 3, 7, 14, 30].map((n) => <option key={n} value={n}>{n} day{n > 1 ? "s" : ""}</option>)}</select></label>
        <button className="adm-go" disabled={busy} onClick={make}>{busy ? "Making…" : "＋ Make invite link"}</button>
      </div>
      {!d.serviceKey && <p className="ad-warn">Invite links need the Supabase secret key on the server — run <code>bash /opt/launchbuilder/vps/lb-saas-setup.sh</code> once and paste it when asked.</p>}
      {d.invites.length > 0 && <div className="pl-list">{shown.map((x) => {
        const [lbl, k] = ST[x.state] || ST.ok;
        return (
          <div key={x.code} className={"pl-row s-" + k + (fresh === x.code ? " new" : "")}>
            <div className="pl-who"><b>{x.note || "Invite"}</b><small>{x.email ? "🔒 " + x.email + " · " : ""}{x.state === "used" ? "made " + (x.brand || "a builder") + " · " + ago(x.used * 1000) : x.state === "expired" ? "expired " + ago(x.expires * 1000) : "made " + ago(x.created * 1000) + " · works until " + new Date(x.expires * 1000).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</small></div>
            <span className={"pl-st " + k}>{lbl}</span>
            {x.state === "ok" ? <>
              <code title={link(x.code)}>{link(x.code).replace(/^https?:\/\//, "")}</code>
              <button onClick={() => copyL(x.code)}>{cp === x.code ? "✓ Copied" : "Copy"}</button>
              <a className="btn" href={wa(x)} target="_blank" rel="noopener">WhatsApp</a>
              <button className="pl-x" onClick={() => del(x.code)} title="Cancel this invite"><Ti d={AI.trash} s={15} /></button>
            </> : <button className="pl-x" onClick={() => del(x.code)} title="Remove from the list"><Ti d={AI.trash} s={15} /></button>}
          </div>);
      })}{d.invites.length > 5 && <button className="pl-more" onClick={() => setAll(!all)}>{all ? "Show less" : `Show all ${d.invites.length}`}</button>}</div>}
      {/* v247: one tick — turns on the request link and shows it. Every builder made with a link waits for your approval. */}
      {p && <div className={"pl-req" + (p.partner.public ? " on" : "")}>
        <label className="pl-chk"><input type="checkbox" checked={!!p.partner.public} onChange={(e) => saveP({ public: e.target.checked, approve: e.target.checked })} /> <span><b>Open request link</b> — anyone can ask for a builder. <u>Nothing goes live until you approve it.</u></span></label>
        {p.partner.public && <div className="pl-url"><code>{location.origin + "/admin/"}</code><button onClick={() => { try { navigator.clipboard.writeText(location.origin + "/admin/"); } catch { /* old browser */ } setCp("req"); setTimeout(() => setCp(""), 1400); }}>{cp === "req" ? "✓ Copied" : "Copy link"}</button></div>}
        {p.partner.public && <small className="mut">Share it on your website or ads. Requests show below as “Waiting for your approval” — click ✓ Approve or Delete.</small>}
      </div>}
    </div>
  );
}

function WhiteLabel({ me }) {
  const owner = me.role === "owner";
  const [d, setD] = useState(null), [err, setErr] = useState(""), [edit, setEdit] = useState(null), [chk, setChk] = useState({}), [busy, setBusy] = useState(""), [copied, setCopied] = useState("");
  const load = () => admin("tenants").then((r) => { setD(r); setErr(""); if (owner && r.tenants[0]) setEdit((e) => e || { ...EMPTY, ...r.tenants[0] }); }).catch((e) => setErr(e.message));
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const check = async (t) => { setChk((c) => ({ ...c, [t.id]: "busy" })); try { const r = await admin("tenant_check", { id: t.id }); setChk((c) => ({ ...c, [t.id]: r })); } catch (e) { setChk((c) => ({ ...c, [t.id]: { error: e.message } })); } };
  const toggle = async (t) => { setBusy(t.id); try { await admin("tenant_save", { tenant: { id: t.id, active: !t.active } }); await load(); } catch (e) { window.alert(e.message); } setBusy(""); };
  /* v230: open the client's builder as its owner, in a new tab (straight to their dashboard) */
  const open = async (t) => {
    const w = window.open("about:blank", "_blank"); setBusy("lg" + t.id);
    try { const r = await admin("login_as", { tenant: t.id }); const url = (r.host ? "https://" + r.host + "/" : appUrl()) + "#/lb-as/" + r.token; if (w) { w.opener = null; w.location.href = url; } else location.assign(url); }
    catch (e) { if (w) w.close(); window.alert(e.message); }
    setBusy("");
  };
  const del = async (t) => { if (!window.confirm(`Delete "${t.name}"?`)) return; try { await admin("tenant_del", { id: t.id }); await load(); } catch (e) { window.alert(e.message); } };
  if (err) return <div className="panel adm-err"><b>Couldn't load</b><p className="mut">{err}</p></div>;
  if (!d) return <div className="lazy-load"><span className="pub-spin" /></div>;
  if (owner) return edit ? <TenantForm t={edit} owner onDone={() => load()} /> : <p className="mut">No workspace found.</p>;
  return (
    <>
      {!edit && <PartnerLink />}
      {!edit && <div className="panel wl-how">
        <b>Give your software to a client — 3 simple steps</b>
        <div className="wl-steps">
          <div><span>1</span><b>Add the client</b><small>Their name, logo and the address they want — a domain or a subdomain.</small></div>
          <div><span>2</span><b>Send them 1 message</b><small>It has the 2 DNS records they add. No code, nothing to install.</small></div>
          <div><span>3</span><b>They're live</b><small>Their customers sign up on their address. You can pause them any time.</small></div>
        </div>
        <button className="adm-go" onClick={() => setEdit({ ...EMPTY })}>＋ Add a client</button>
      </div>}
      {edit && !edit.id && <TenantForm t={edit} onDone={() => { setEdit(null); load(); }} onCancel={() => setEdit(null)} />}
      {d.tenants.map((t) => {
        const open1 = edit && edit.id === t.id;   /* v246: Edit opens right under its own row — one at a time, like FAQs */
        const c = chk[t.id];
        return (
          <div key={t.id} className={"panel wl-card" + (t.active === false ? " off" : "") + (open1 ? " open" : "")}>
            <div className="wl-h">
              <span className="wl-logo" style={{ background: t.color || "#f5b301" }}>{t.logo ? <img src={t.logo} alt="" /> : (t.product || t.name || "?")[0].toUpperCase()}</span>
              <div><b>{t.name}</b><small><a href={"https://" + t.app_domain} target="_blank" rel="noopener">{t.app_domain} ↗</a> · {t.users}{t.max_users ? " / " + t.max_users : ""} accounts</small></div>
              <div className="grow" />
              {(t.by === "public link" || t.by === "request link") && <span className="wl-src" title={(t.by === "request link" ? "Asked through your open request link" : "Made with a private invite link") + (t.owner_name ? " · " + t.owner_name : "")}>{t.by === "request link" ? "📨 Request" : "🔗 Invite"}</span>}<span className={"fs-st " + (t.active === false ? "wait" : t.https ? "on" : "wait")}>{t.pending ? "Waiting for your approval" : t.active === false ? "Paused" : t.https ? "● Live" : "Waiting for their DNS"}</span>
              <button className="wl-login" disabled={busy === "lg" + t.id || !t.users} title={t.users ? "Open their builder as the owner (new tab)" : "Nobody has logged in to this workspace yet"} onClick={() => open(t)}>👁 Login</button>
              <button className={open1 ? "on" : ""} aria-expanded={!!open1} onClick={() => setEdit(open1 ? null : { ...EMPTY, ...t })}>{open1 ? "Close ▴" : "Edit ▾"}</button>
              <button disabled={busy === t.id} onClick={() => toggle(t)}>{t.pending ? "✓ Approve" : t.active === false ? "▶ Switch on" : "⏸ Pause"}</button>
              {!t.users && <button className="red" onClick={() => del(t)}>Delete</button>}
            </div>
            {open1 && <div className="wl-inline"><TenantForm key={t.id} t={edit} inline onDone={() => { setEdit(null); load(); }} onCancel={() => setEdit(null)} /></div>}
            {!open1 && !t.https && t.active !== false && <div className="wl-send">
              <b>Send this to {t.name}:</b>
              <pre>{msgFor(t, d.ip || "your VPS IP")}</pre>
              <div className="row">
                <button className="adm-go" onClick={() => { copy(msgFor(t, d.ip)); setCopied(t.id); setTimeout(() => setCopied(""), 1600); }}>{copied === t.id ? "✓ Copied" : "Copy message"}</button>
                <a className="btn" href={"https://wa.me/?text=" + encodeURIComponent(msgFor(t, d.ip))} target="_blank" rel="noopener">Send on WhatsApp</a>
                <button onClick={() => check(t)} disabled={c === "busy"}>{c === "busy" ? "Checking…" : "Check their DNS"}</button>
              </div>
              <p className="mut sm">You, once: Supabase → Authentication → URL Configuration → Redirect URLs → add <C v={"https://" + t.app_domain + "/**"} /></p>
              {c && c !== "busy" && (c.error ? <div className="cw-st bad">{c.error}</div> : <div className="wl-chk">
                <div className={c.app_ok ? "ok" : "bad"}>{c.app_ok ? "✓" : "✕"} {t.app_domain} → {c.app.length ? c.app.join(", ") : "not added yet"}</div>
                {t.sites_domain && <div className={c.wild_ok ? "ok" : "bad"}>{c.wild_ok ? "✓" : "✕"} * (subdomains) → {c.wild.length ? c.wild.join(", ") : "not added yet"}</div>}
                <div className={c.app_https ? "ok" : "wait"}>{c.app_https ? "✓ https is on — they're live" : "… https turns on by itself ~2 minutes after the records work"}</div>
              </div>)}
            </div>}
          </div>
        );
      })}
    </>
  );
}

function TenantForm({ t, owner = false, inline = false, onDone, onCancel }) {
  const [pwOpen, setPwOpen] = useState(false);
  const [v, setV] = useState(t), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [ok, setOk] = useState("");
  useEffect(() => { if (!ok && !err) return; const x = setTimeout(() => { setOk(""); setErr(""); }, ok ? 5000 : 9000); return () => clearTimeout(x); }, [ok, err]);
  const set = (k) => (e) => setV({ ...v, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  /* any picture (PNG, JPG, WEBP, GIF, SVG, AVIF, BMP, ICO, any size) → shrunk to a crisp 256 px PNG */
  const [drag, setDrag] = useState(false);
  const logoFile = (f) => {
    if (!f) return; setErr("");
    if (!/^image\//.test(f.type) && !/\.(png|jpe?g|webp|gif|svg|avif|bmp|ico)$/i.test(f.name)) return setErr("Please choose a picture file (PNG, JPG, SVG, WEBP…).");
    if (f.size > 15 * 1024 * 1024) return setErr("That picture is bigger than 15 MB — choose a smaller one.");
    const url = URL.createObjectURL(f), img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || 256, h = img.naturalHeight || 256, k = Math.min(1, 256 / Math.max(w, h));
      const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      setV((x) => ({ ...x, logo: c.toDataURL("image/png") }));
    };
    img.onerror = () => { URL.revokeObjectURL(url); setErr("This picture can't be opened in the browser — try PNG or JPG."); };
    img.src = url;
  };
  const [opw, setOpw] = useState(""), [acc, setAcc] = useState(null);   /* v268: the client's login is created on Save */
  const save = async () => {
    setErr(""); setOk(""); setBusy(true);
    const app = String(v.app_domain || "").toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^www\./, "");
    /* simple defaults: software name = client name, their customers' subdomains under their own domain */
    const send = owner ? v : { ...v, app_domain: app, product: v.product || v.name, sites_domain: v.sites_domain || (app ? rootDomain(app) : "") };
    try { const r = await admin("tenant_save", { tenant: send, owner_pw: opw }); setV({ ...send, id: r.id }); setOpw("");
      if (owner) setOk("Saved — reload your builder address to see it.");
      else if (r.account === "created" || r.account === "linked" || r.account_err) { setAcc({ kind: r.account, pw: r.pw || "", err: r.account_err || "", email: send.owner_email, host: send.app_domain }); }
      else onDone(); }
    catch (e) { setErr(e.message); }
    setBusy(false);
  };
  const F = ({ k, l, ph, hint, type = "text" }) => <label className="wl-f">{l}<input type={type} value={v[k] ?? ""} onChange={set(k)} placeholder={ph} />{hint && <small className="mut">{hint}</small>}</label>;
  const logo = <div className="wl-f">Logo
    <label className={"wl-drop" + (drag ? " on" : "")} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); logoFile(e.dataTransfer.files[0]); }}>
      {v.logo ? <img src={v.logo} alt="" /> : <span className="wl-drop-ic">⬆</span>}
      <span><b>{v.logo ? "Change logo" : "Upload logo"}</b><small>Click or drop any picture</small></span>
      <input type="file" hidden accept="image/*,.svg,.ico" onChange={(e) => { logoFile(e.target.files[0]); e.target.value = ""; }} />
    </label>
    <div className="wl-logo-in"><input value={v.logo && v.logo.startsWith("data:") ? "" : v.logo || ""} onChange={set("logo")} placeholder="…or paste an https:// image link" />{v.logo && <button type="button" onClick={() => setV({ ...v, logo: "" })}>Remove</button>}</div></div>;
  return (
    <div className={"panel wl-form" + (inline ? " in" : "")}>
      <div className="wl-fh"><b>{owner ? "Your brand" : v.id ? "Edit " + v.name : "Add a client"}</b>
        <div className="wl-prev"><span className="wl-logo" style={{ background: v.color || "#f5b301" }}>{v.logo ? <img src={v.logo} alt="" /> : (v.product || v.name || "A")[0].toUpperCase()}</span><b>{v.product || v.name || "Their brand"}</b><i style={{ background: v.color || "#f5b301" }} /></div></div>
      <div className="wl-fg">
        {owner ? F({ k: "product", l: "Software name", ph: "ABC Sites" }) : F({ k: "name", l: "Client / brand name", ph: "ABC Sites" })}
        {!owner && F({ k: "app_domain", l: "Their address for the builder", ph: "theirbrand.com or builder.theirbrand.com", hint: "A main domain or a subdomain — both work. Point it to this server and the builder opens there." })}
        {!owner && F({ k: "owner_email", l: "Client's login email", ph: "owner@theirbrand.com", hint: v.owner_uid ? "Their login is ready — they log in with it on their address." : "The client's own email (not yours). Save creates their login right away — no sign-up needed." })}
        {!owner && !v.owner_uid && v.owner_email && <label className="wl-f">Password for their login<input type="text" value={opw} onChange={(e) => setOpw(e.target.value)} placeholder="Leave empty — we make a strong one" autoComplete="new-password" /><small className="mut">8+ characters. Shown once after Save, to send to the client.</small></label>}
        {logo}
      </div>
      {!owner && <details className="wl-more"><summary>More options</summary>
        <div className="wl-fg">
          {!owner && F({ k: "product", l: "Software name (if different)", ph: v.name || "Same as client name" })}
          {!owner && F({ k: "sites_domain", l: "Domain for their customers' subdomains", ph: v.app_domain ? rootDomain(String(v.app_domain).replace(/^https?:\/\//, "")) : "theirbrand.com" })}
          {!owner && F({ k: "max_users", l: "Max accounts", ph: "Unlimited", type: "number" })}
          {!owner && F({ k: "sub_limit", l: "Free subdomains per account", ph: "5", type: "number" })}
          {!owner && F({ k: "site_limit", l: "Websites per account", ph: "Unlimited", type: "number" })}
          {!owner && F({ k: "dom_limit", l: "Own domains per account", ph: "Unlimited", type: "number" })}
          {F({ k: "support_email", l: "Support email", ph: "support@theirbrand.com" })}
          {F({ k: "whatsapp", l: "Support WhatsApp", ph: "919876543210" })}
          {!owner && <label className="wl-f wl-chk2"><input type="checkbox" checked={v.active !== false} onChange={set("active")} /> Active</label>}
        </div></details>}
      {!owner && v.id && <div className="wl-pw"><span className="wl-pw-i">🔑</span><div><b>Client's login password</b><small>{v.owner_email ? `Set a new password for ${v.owner_email}. Passwords are kept scrambled, so nobody (not even you) can read the old one.` : "Add the client's login email first, then Save."}</small></div>{v.owner_email && <button type="button" onClick={() => setPwOpen(true)}>Set new password</button>}</div>}
      {pwOpen && createPortal(<SetPassword u={{ uid: v.owner_uid, email: v.owner_email, name: v.name }} onClose={() => setPwOpen(false)} />, document.querySelector(".dash") || document.body)}
      {err && <div className="cw-st bad">{err}</div>}{ok && <div className="cw-st ok">{ok}</div>}
      {acc && <div className={"wl-acc " + (acc.err ? "bad" : "ok")}>{acc.err ? <><b>⚠ {acc.err}</b></> : <>
        <b>✓ {acc.kind === "created" ? "Login created" : "Login connected"} for {acc.email}</b>
        <span>They open <b>https://{acc.host}</b> and log in{acc.pw ? <> with password <code>{acc.pw}</code> <button type="button" onClick={() => navigator.clipboard && navigator.clipboard.writeText(`Login: https://${acc.host}\nEmail: ${acc.email}\nPassword: ${acc.pw}`)}>Copy login details</button></> : acc.kind === "created" ? " with the password you typed." : " with their own password."} They now show in Accounts as this workspace's owner.</span>
        {acc.pw && <small>This password is shown only now — copy it before closing.</small>}</>}
        <button type="button" className="adm-go" onClick={() => { setAcc(null); onDone && onDone(); }}>Done</button></div>}
      <div className="row"><button className="adm-go" disabled={busy} onClick={save}>{busy ? "Saving…" : owner ? "Save" : v.id ? "Save" : "Save & get the message for the client"}</button>{onCancel && <button onClick={onCancel}>Cancel</button>}</div>
    </div>
  );
}
