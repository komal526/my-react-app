// LaunchBuilder v135 — private invite page (crecapo.tech/partner/?i=CODE).
// Each link is made in Admin → "Give software to a client" and works for ONE person only:
// once their builder is created the link is used up, so it can't be passed on to friends.
// They fill the same things as the admin's "Add a client" form, watch a live preview, then get their 2 DNS records.
import { useEffect, useRef, useState } from "react";
import { defaultServerUrl, rootDomain } from "../lib.js";
import { BRAND } from "../brand.js";
import { THEMES, mixHex } from "../theme.js";

const call = async (action, body = {}) => {
  const r = await fetch(defaultServerUrl(), { method: "POST", body: JSON.stringify({ action, ...body }) });
  const j = await r.json().catch(() => ({})); if (!j.ok) throw new Error(j.error || "Server error (" + r.status + ")"); return j;
};
const clean = (v) => String(v || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^www\./, "");
/* v228: the same colour themes as the builder itself (base colour + highlight) — they can change them later */
const toP = (t) => [t.name, t.y, mixHex(t.y, "#ffffff", 0.38), t.n];
const PRESETS0 = THEMES.map(toP);
const HEX = /^#[0-9a-fA-F]{6}$/;
const codeFromUrl = () => { try { return new URLSearchParams(location.search).get("i") || (location.hash.match(/^#\/partner\/([a-f0-9]{24})/) || [])[1] || ""; } catch { return ""; } };

export default function Partner() {
  const code = useRef(codeFromUrl()).current, t0 = useRef(Date.now());
  const [info, setInfo] = useState(null), [err, setErr] = useState(""), [busy, setBusy] = useState(false), [done, setDone] = useState(null), [show, setShow] = useState(false), [drag, setDrag] = useState(false);
  const [v, setV] = useState({ brand: "", app_domain: "", email: "", password: "", logo: "", color: PRESETS0[0][1], color2: PRESETS0[0][2], color3: PRESETS0[0][3], website: "" });
  /* v232: your own colour themes are offered too, and the theme you use right now is picked first */
  const [PRESETS, setPresets] = useState(PRESETS0);
  useEffect(() => { fetch(defaultServerUrl() + "?action=theme_get", { cache: "no-store" }).then((r) => r.json()).then((j) => { const cfg = (j && j.theme) || {}, custom = (cfg.custom || []).filter((t) => /^#[0-9a-f]{6}$/i.test(t.n || "") && /^#[0-9a-f]{6}$/i.test(t.y || "")); const all = [...THEMES, ...custom]; setPresets(all.map(toP)); const cur = all.find((t) => t.id === cfg.active); if (cur) { const q = toP(cur); setV((x) => ({ ...x, color: q[1], color2: q[2], color3: q[3] })); } }).catch(() => {}); }, []);
  useEffect(() => {
    document.title = "Set up your own builder";
    call("partner_info", { code }).then((r) => { setInfo(r); if (r.email) setV((x) => ({ ...x, email: r.email })); }).catch((e) => setInfo({ state: "error", msg: e.message }));
  }, [code]);
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });
  const app = clean(v.app_domain), root = app ? rootDomain(app) : "";
  const c1 = HEX.test(v.color) ? v.color : "#f5b301", c2 = HEX.test(v.color2) ? v.color2 : "#ffd35c", c3 = HEX.test(v.color3) ? v.color3 : "#121852";
  /* any picture → a crisp 256 px PNG (small enough to save) */
  const logoFile = (f) => {
    if (!f) return; setErr("");
    if (!/^image\//.test(f.type)) return setErr("Please choose a picture file (PNG, JPG, SVG, WEBP…).");
    if (f.size > 15 * 1024 * 1024) return setErr("That picture is bigger than 15 MB — choose a smaller one.");
    const url = URL.createObjectURL(f), img = new Image();
    img.onload = () => { const w = img.naturalWidth || 256, h = img.naturalHeight || 256, k = Math.min(1, 256 / Math.max(w, h)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); setV((x) => ({ ...x, logo: c.toDataURL("image/png") })); };
    img.onerror = () => { URL.revokeObjectURL(url); setErr("This picture can't be opened — try PNG or JPG."); };
    img.src = url;
  };
  const go = async (e) => {
    e.preventDefault(); setErr("");
    if (!/^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(app)) return setErr("Your domain: type it like yourbrand.com");
    if (!HEX.test(v.color) || !HEX.test(v.color2) || !HEX.test(v.color3)) return setErr("Colours must look like #f5b301");
    setBusy(true);
    try { setDone(await call("partner_signup", { ...v, code, app_domain: app, sites_domain: root, t0: t0.current })); } catch (x) { setErr(x.message); }
    setBusy(false);
  };

  if (!info) return <div className="boot"><span className="pub-spin" /></div>;
  const shell = (body) => <div className="pi-page" style={{ "--c1": c1, "--c2": c2, "--c3": c3 }}><div className="pi-bg" /><div className="pi-top"><span className="pi-mark">✦</span>Private invite</div>{body}</div>;
  if (info.state !== "ok") {
    const M = { used: ["🔒", "This invite has already been used", "Each invite link works for one builder only. If you need another one, ask the person who sent it."], expired: ["⌛", "This invite has expired", "Ask the person who sent it for a new link."], setup: ["🛠", "Not ready yet", "Sign-ups aren't switched on on this server yet. Please try again later."], missing: ["🔗", "This link isn't valid", "Please open the exact link you were sent — every invite is personal."], error: ["⚠", "Couldn't open the invite", info.msg || "Please try again."] }[info.state] || ["🔗", "This link isn't valid", ""];
    return shell(<div className="pi-closed"><span>{M[0]}</span><h1>{M[1]}</h1><p>{M[2]}</p>{BRAND.email && <a href={"mailto:" + BRAND.email}>{BRAND.email}</a>}</div>);
  }
  const brand = v.brand || "Your brand", initial = (v.brand || "Y")[0].toUpperCase();
  return shell(
    <div className="pi-wrap">
      <div className="pi-head">
        <h1>{info.request ? <>Request <em>your own</em> website builder</> : <>{info.for ? <>Hi {info.for} — </> : null}set up <em>your own</em> website builder</>}</h1>
        <p>Your brand, your domain, your colours. Your customers will never see ours.</p>
        <ol className="pi-steps"><li className="on"><b>1</b>Your brand</li><li className={done ? "on" : ""}><b>2</b>Connect domain</li><li><b>3</b>Live</li></ol>
      </div>
      <div className="pi-grid">
        <div className="pi-card">
          {done ? <Done d={done} brand={brand} email={v.email} /> : <form onSubmit={go}>
            <input className="pi-hp" tabIndex={-1} autoComplete="off" value={v.website} onChange={set("website")} aria-hidden="true" />
            <div className="pi-sec"><span>A</span><b>About your builder</b></div>
            <div className="pi-g2">
              <label>Brand name<input required maxLength={60} value={v.brand} onChange={set("brand")} placeholder="ABC Sites" /></label>
              <label>Your domain<span className="pi-dom"><i>🌐</i><input required value={v.app_domain} onChange={set("app_domain")} placeholder="yourbrand.com" autoCapitalize="off" spellCheck={false} /></span>
                <small>{app ? <>Customers log in at <b>{app}</b> · their sites: <b>name.{root}</b>{app === root && <><br />If {root} already shows your website, use <b>app.{root}</b> instead.</>}</> : "The domain your customers will open — like yourbrand.com or app.yourbrand.com."}</small></label>
            </div>
            <div className="pi-sec"><span>B</span><b>Your login</b></div>
            <div className="pi-g2">
              <label>Login email<input required type="email" value={v.email} onChange={set("email")} readOnly={!!info.email} className={info.email ? "lock" : ""} placeholder="owner@yourbrand.com" autoComplete="email" />{info.email && <small>🔒 This invite is for this email.</small>}</label>
              <label>Password<span className="pi-pw"><input required minLength={8} type={show ? "text" : "password"} value={v.password} onChange={set("password")} placeholder="At least 8 characters" autoComplete="new-password" /><button type="button" onClick={() => setShow(!show)}>{show ? "Hide" : "Show"}</button></span></label>
            </div>
            <div className="pi-sec"><span>C</span><b>Logo &amp; colours</b><small>optional · you can change them later</small></div>
            <div className="pi-lc">
              <div className="pi-logo pi-logo-row">
                <label className={"pi-drop" + (drag ? " on" : "")} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); logoFile(e.dataTransfer.files[0]); }}>
                  {v.logo ? <img src={v.logo} alt="" /> : <i>⬆</i>}<span><b>{v.logo ? "Change logo" : "Upload logo"}</b><small>Click or drop any picture</small></span>
                  <input type="file" hidden accept="image/*" onChange={(e) => { logoFile(e.target.files[0]); e.target.value = ""; }} />
                </label>
                <div className="pi-lin"><input value={v.logo.startsWith("data:") ? "" : v.logo} onChange={set("logo")} placeholder="…or paste an https:// image link" />{v.logo && <button type="button" onClick={() => setV({ ...v, logo: "" })}>Remove</button>}</div>
              </div>
              <div className="pi-theme">
                <div className="pi-presets">{PRESETS.map(([n, a, b, d]) => <button key={n} type="button" title={n} className={c1 === a && c3 === d ? "on" : ""} onClick={() => setV({ ...v, color: a, color2: b, color3: d })}><i style={{ background: d }} /><i style={{ background: a }} /><span>{n}</span></button>)}</div>
                <small className="pi-tnote">You can change the colours any time later in Settings.</small>
              </div>
            </div>
            {err && <p className="pi-err">{err}</p>}
            <button className="pi-go" disabled={busy}>{busy ? "Sending…" : info.request ? "Send my request →" : "Create my builder →"}</button>
            <p className="pi-note">{info.request ? "📨 We check every request — you'll be able to log in as soon as it's approved." : "🔒 This private link works once. After your builder is created it can't be used again."}</p>
          </form>}
        </div>

        {/* live preview of THEIR builder — a small copy of the real dashboard in their colours */}
        <div className="pi-prevwrap"><div className="pi-prev" key={c1 + c3}>
          <div className="pi-bar"><i /><i /><i /><span>🔒 {app || "yourbrand.com"}</span></div>
          <div className="pd">
            <aside className="pd-side">
              <div className="pd-brand"><span className="pd-lg" style={v.logo ? { background: "#fff" } : null}>{v.logo ? <img src={v.logo} alt="" /> : initial}</span><b>{brand}</b></div>
              <div className="pd-dash"><i>▦</i>Dashboard</div>
              <div className="pd-tree"><em>Projects</em><em>Templates</em></div>
              <div className="pd-gh"><i>✦</i>AI Studio</div>
              <div className="pd-tree"><em>Landing Page</em><em>Website</em></div>
              <div className="pd-gh"><i>▤</i>Create &amp; Collect</div>
              <div className="pd-tree"><em>Leads CRM<u>12</u></em><em>Forms</em><em>WhatsApp</em></div>
              <div className="pd-gh"><i>⚙</i>Settings</div>
              <div className="pd-up">👑 Upgrade to Pro</div>
            </aside>
            <main className="pd-main">
              <div className="pd-top"><div><small>{new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</small><b>Good {new Date().getHours() < 12 ? "morning" : new Date().getHours() < 17 ? "afternoon" : "evening"} 👋</b></div><span className="pd-search">🔍 Search projects…</span></div>
              <div className="pd-launch"><i>✦</i><div><b>What are we launching today?</b><small>Landing pages &amp; websites with AI</small></div><span className="pd-btn">+ Create New Project</span></div>
              <div className="pd-stats">{[["Total projects", "54", "+18"], ["Total leads", "46", "↑ 100%"], ["Total views", "1,440", "↑ 100%"]].map(([l, n, d], i) => <div key={l} style={{ "--i": i }}><small>{l}</small><b>{n}<em>{d}</em></b></div>)}</div>
              <div className="pd-row">
                <div className="pd-an"><b>Smart Analytics <em>● LIVE</em></b>
                  <div className="pd-steps">{[["1,415", "Visitors", 0.9], ["97", "Clicks", 0.55], ["18", "Forms", 0.35], ["18", "Leads", 1]].map(([n, l, f], i) => <div key={l} className={i === 3 ? "last" : ""} style={{ "--i": i }}><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="16" className="t" /><circle cx="20" cy="20" r="16" className="a" style={{ "--f": f }} /></svg><b>{n}</b><small>{l}</small></div>)}</div></div>
                <div className="pd-conv"><b>Conversion</b><svg viewBox="0 0 80 46"><path d="M8 40a32 32 0 0 1 64 0" className="t" /><path d="M8 40a32 32 0 0 1 64 0" className="a" /></svg><strong>1.3%</strong></div>
              </div>
            </main>
          </div>
        </div><p className="pi-cap">Live preview — this is what your customers will see</p></div>
      </div>
    </div>
  );
}

function Done({ d, brand, email }) {
  const [c, setC] = useState(null), [cp, setCp] = useState("");
  const root = rootDomain(d.app_domain), sub = d.app_domain.slice(0, -(root.length + 1)) || "@", ip = d.ip || "our server IP";
  const copy = (k, val) => { try { navigator.clipboard.writeText(val); } catch { /* old browser */ } setCp(k); setTimeout(() => setCp(""), 1400); };
  const check = async () => { setC("busy"); try { setC(await call("partner_check", { app_domain: d.app_domain })); } catch (e) { setC({ error: e.message }); } };
  const Rec = ({ k, name, hint }) => <div className="pi-rec"><span className="pi-t">A</span><div><small>Name / Host</small><b>{name}</b><button type="button" onClick={() => copy(k + "n", name)}>{cp === k + "n" ? "✓" : "Copy"}</button></div><div><small>Value / Points to</small><b>{ip}</b><button type="button" onClick={() => copy(k + "v", ip)}>{cp === k + "v" ? "✓" : "Copy"}</button></div><em>{hint}</em></div>;
  return (
    <div className="pi-done">
      <span className="pi-ok">✓</span>
      <h2>{d.pending ? "Request sent for " + brand + "!" : brand + " is created!"}</h2>
      {d.pending && <p className="pi-wait">We'll switch it on after a quick check — you can add the records now.</p>}
      <p>Now connect your domain: open the DNS settings of <b>{root}</b> (where you bought it — GoDaddy, Hostinger, Namecheap…) and add these 2 records:</p>
      <Rec k="a" name={sub} hint={"opens your builder at " + d.app_domain} />
      <Rec k="w" name="*" hint={"gives your customers free addresses like name." + root} />
      <p className="pi-small">Delete any old A / AAAA records with the same names. It usually works in 10–30 minutes (sometimes a few hours).</p>
      <button type="button" className="pi-chk" onClick={check} disabled={c === "busy"}>{c === "busy" ? "Checking…" : "↻ Check my DNS"}</button>
      {c && c !== "busy" && (c.error ? <p className="pi-err">{c.error}</p> : <div className="pi-res">
        <div className={c.app_ok ? "ok" : "bad"}>{c.app_ok ? "✓" : "✕"} {d.app_domain} {c.app_ok ? "is connected" : c.app.length ? "→ " + c.app.join(", ") + " (should be " + c.ip + ")" : "— not added yet"}</div>
        <div className={c.wild_ok ? "ok" : "bad"}>{c.wild_ok ? "✓" : "✕"} * customer websites {c.wild_ok ? "work" : "— not added yet"}</div>
        {c.app_ok && <div className={c.app_https ? "ok" : "wait"}>{c.app_https ? "✓ https is on — you're live!" : "… the secure lock (https) turns on by itself a few minutes after the records work"}</div>}
      </div>)}
      <div className="pi-final">When it's connected, open <a href={"https://" + d.app_domain} target="_blank" rel="noopener">https://{d.app_domain} ↗</a> and log in with <b>{email}</b> and your password. You can change your logo and colours there any time.</div>
    </div>
  );
}
