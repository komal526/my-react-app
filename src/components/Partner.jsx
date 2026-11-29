// LaunchBuilder v134 — public "Start your own builder" page (crecapo.tech/partner).
// Anyone with the link fills in their brand + domain + login → their own white-label workspace is created.
// No login needed. The admin can switch the link off (Admin → Give software to a client).
import { useEffect, useRef, useState } from "react";
import { defaultServerUrl, rootDomain } from "../lib.js";
import { BRAND } from "../brand.js";

const call = async (action, body = {}) => {
  const r = await fetch(defaultServerUrl(), { method: "POST", body: JSON.stringify({ action, ...body }) });
  const j = await r.json().catch(() => ({})); if (!j.ok) throw new Error(j.error || "Server error (" + r.status + ")"); return j;
};
const clean = (v) => String(v || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^www\./, "");
const COLORS = ["#f5b301", "#6c4cf1", "#0ea5e9", "#10b981", "#ef4444", "#ec4899", "#0f172a"];

export default function Partner() {
  const [info, setInfo] = useState(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false), [done, setDone] = useState(null), [show, setShow] = useState(false);
  const [v, setV] = useState({ brand: "", name: "", email: "", password: "", app_domain: "", whatsapp: "", color: "#6c4cf1", website: "" });
  const t0 = useRef(Date.now());
  useEffect(() => { document.title = "Start your own website builder"; call("partner_info").then(setInfo).catch((e) => setInfo({ on: false, error: e.message })); }, []);
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });
  const app = clean(v.app_domain), root = app ? rootDomain(app) : "";
  const go = async (e) => {
    e.preventDefault(); setErr("");
    if (!/^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(app)) return setErr("Builder address: type a domain like app.yourbrand.com");
    if (app === root) return setErr(`Use a sub-address like app.${root} — ${root} itself usually already has your website.`);
    setBusy(true);
    try { setDone(await call("partner_signup", { ...v, app_domain: app, sites_domain: root, t0: t0.current })); } catch (x) { setErr(x.message); }
    setBusy(false);
  };
  if (!info) return <div className="boot"><span className="pub-spin" /></div>;
  return (
    <div className="pt-page" style={{ "--pc": v.color }}>
      <div className="pt-glow" />
      <div className="pt-wrap">
        <div className="pt-left">
          <span className="pt-badge">✦ Partner program</span>
          <h1>Your own website builder — <em>with your brand</em></h1>
          <p>Give your customers a full landing-page &amp; website builder on <b>your</b> domain, with your name, logo and colours. No code, nothing to install.</p>
          <ul className="pt-points">
            <li><span>1</span><div><b>Fill this form</b><small>Your brand, your address (like app.yourbrand.com) and a password.</small></div></li>
            <li><span>2</span><div><b>Add 2 DNS records</b><small>We show you exactly what to add where you bought your domain.</small></div></li>
            <li><span>3</span><div><b>You're live</b><small>Log in at your address and invite your customers.</small></div></li>
          </ul>
          <div className="pt-prev"><span className="pt-dot" style={{ background: v.color }}>{(v.brand || "Y")[0].toUpperCase()}</span><div><b>{v.brand || "Your brand"}</b><small>{app || "app.yourbrand.com"}</small></div></div>
        </div>

        <div className="pt-card">
          {!info.on ? <div className="pt-off"><span>⏸</span><h2>Sign-ups are closed right now</h2><p>{info.error || "Please contact us to get your own builder."}</p>{BRAND.email && <a href={"mailto:" + BRAND.email}>{BRAND.email}</a>}</div>
          : done ? <Done d={done} brand={v.brand} email={v.email} />
          : <form onSubmit={go} autoComplete="on">
            <h2>Start your own builder</h2>
            <p className="pt-sub">Takes 1 minute. Free to start.</p>
            <input className="pt-hp" tabIndex={-1} autoComplete="off" value={v.website} onChange={set("website")} aria-hidden="true" />
            <div className="pt-g2">
              <label>Brand name<input required value={v.brand} onChange={set("brand")} placeholder="e.g. GrowFast" maxLength={60} /></label>
              <label>Your name<input required value={v.name} onChange={set("name")} placeholder="Full name" maxLength={80} autoComplete="name" /></label>
            </div>
            <label>Your email <small>(your login)</small><input required type="email" value={v.email} onChange={set("email")} placeholder="you@yourbrand.com" autoComplete="email" /></label>
            <label>Password<span className="pt-pw"><input required type={show ? "text" : "password"} minLength={8} value={v.password} onChange={set("password")} placeholder="At least 8 characters" autoComplete="new-password" /><button type="button" onClick={() => setShow(!show)}>{show ? "Hide" : "Show"}</button></span></label>
            <label>Your builder address<input required value={v.app_domain} onChange={set("app_domain")} placeholder="app.yourbrand.com" />
              <small className="pt-hint">{app && app !== root ? <>Your customers log in at <b>https://{app}</b> · their websites get free addresses like <b>name.{root}</b></> : "A sub-address of a domain you own (you'll point it to us in step 2)."}</small></label>
            <div className="pt-g2">
              <label>WhatsApp <small>(optional)</small><input value={v.whatsapp} onChange={set("whatsapp")} placeholder="+91 98765 43210" inputMode="tel" /></label>
              <div className="pt-col">Brand colour<div>{COLORS.map((c) => <button type="button" key={c} className={v.color === c ? "on" : ""} style={{ background: c }} onClick={() => setV({ ...v, color: c })} aria-label={c} />)}<input type="color" value={v.color} onChange={set("color")} title="Any colour" /></div></div>
            </div>
            {err && <p className="pt-err">{err}</p>}
            <button className="pt-go" disabled={busy}>{busy ? "Creating…" : "Create my builder →"}</button>
            <p className="pt-small">You can add your logo and more details after you log in.</p>
          </form>}
        </div>
      </div>
    </div>
  );
}

function Done({ d, brand, email }) {
  const [c, setC] = useState(null), [cp, setCp] = useState("");
  const root = rootDomain(d.app_domain), sub = d.app_domain.slice(0, -(root.length + 1)) || "@";
  const copy = (k, val) => { try { navigator.clipboard.writeText(val); } catch { /* old browser */ } setCp(k); setTimeout(() => setCp(""), 1400); };
  const check = async () => { setC("busy"); try { setC(await call("partner_check", { app_domain: d.app_domain })); } catch (e) { setC({ error: e.message }); } };
  const Row = ({ k, name, val }) => <tr><td><b>A</b></td><td><code>{name}</code> <button type="button" onClick={() => copy(k + "n", name)}>{cp === k + "n" ? "✓" : "Copy"}</button></td><td><code>{val}</code> <button type="button" onClick={() => copy(k + "v", val)}>{cp === k + "v" ? "✓" : "Copy"}</button></td></tr>;
  return (
    <div className="pt-done">
      <span className="pt-ok">✓</span>
      <h2>{brand || "Your builder"} is created!</h2>
      {d.pending && <p className="pt-wait">We'll switch it on after a quick check — usually within a day. You can add the DNS records now.</p>}
      <p>Step 2 — add these records in the DNS of <b>{root}</b> (where you bought the domain, e.g. GoDaddy, Hostinger):</p>
      <table className="pt-dns"><thead><tr><th>Type</th><th>Name</th><th>Value</th></tr></thead><tbody>
        <Row k="a" name={sub} val={d.ip || "our server IP"} /><Row k="w" name="*" val={d.ip || "our server IP"} />
      </tbody></table>
      <p className="pt-small">Delete any old A / AAAA records with the same names. It can take 10 minutes to a few hours to work.</p>
      <button type="button" className="pt-chk" onClick={check} disabled={c === "busy"}>{c === "busy" ? "Checking…" : "Check my DNS"}</button>
      {c && c !== "busy" && (c.error ? <p className="pt-err">{c.error}</p> : <div className="pt-res">
        <div className={c.app_ok ? "ok" : "bad"}>{c.app_ok ? "✓" : "✕"} {d.app_domain} {c.app_ok ? "points to us" : c.app.length ? "→ " + c.app.join(", ") + " (should be " + c.ip + ")" : "not added yet"}</div>
        <div className={c.wild_ok ? "ok" : "bad"}>{c.wild_ok ? "✓" : "✕"} * (customer websites) {c.wild_ok ? "works" : "not added yet"}</div>
        {c.app_ok && <div className={c.app_https ? "ok" : "wait"}>{c.app_https ? "✓ https is on — you're live!" : "… https turns on by itself a few minutes after the records work"}</div>}
      </div>)}
      <div className="pt-final">Step 3 — open <a href={"https://" + d.app_domain} target="_blank" rel="noopener">https://{d.app_domain} ↗</a> and log in with <b>{email}</b> and your password.</div>
    </div>
  );
}
