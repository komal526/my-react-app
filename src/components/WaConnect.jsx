// v212 — Connect WhatsApp the easy way: "Connect with Facebook" → Meta's window shows a QR → scan it with the WhatsApp Business app.
// (Meta's official Embedded Signup + "coexistence": the phone app keeps working, chats also come into Crecapo.)
// One-time Meta app setup for the super admin, manual connection kept as "advanced", scan-to-chat QR, test message, checklist.
import { useEffect, useMemo, useRef, useState } from "react";
import { wb, qrSvgPath, QUALITY, LIMITS } from "./waKit.js";

const Copy = ({ v, label }) => { const [ok, setOk] = useState(false); return <button className="wbn-copy" onClick={() => { navigator.clipboard.writeText(v).then(() => { setOk(true); setTimeout(() => setOk(false), 1500); }); }}>{ok ? "Copied ✓" : label || "Copy"}</button>; };
const FB_VER = "v21.0";

/* loads Meta's login script once (needed for the Facebook / QR window) */
let fbP = null;
function loadFB(appId) {
  if (window.FB && window.__lbFbApp === appId) return Promise.resolve(window.FB);
  if (window.FB) { window.FB.init({ appId, cookie: true, xfbml: false, version: FB_VER }); window.__lbFbApp = appId; return Promise.resolve(window.FB); }
  if (fbP) return fbP;
  fbP = new Promise((res, rej) => {
    window.fbAsyncInit = () => { window.FB.init({ appId, cookie: true, xfbml: false, version: FB_VER }); window.__lbFbApp = appId; res(window.FB); };
    const s = document.createElement("script"); s.src = "https://connect.facebook.net/en_US/sdk.js"; s.async = true; s.defer = true; s.crossOrigin = "anonymous";
    s.onerror = () => { fbP = null; rej(new Error("Facebook's login script couldn't load — turn off ad/tracking blockers for crecapo.tech and try again.")); };
    document.body.appendChild(s);
  });
  return fbP;
}

function Sec({ open, set, id, icon, title, badge, children }) {
  return (
    <div className={"wbn-sec" + (open === id ? " on" : "")}>
      <button className="wbn-sec-h" onClick={() => set(open === id ? "" : id)}><span>{icon}</span><b>{title}</b>{badge}<i>{open === id ? "–" : "+"}</i></button>
      {open === id && <div className="wbn-sec-b">{children}</div>}
    </div>
  );
}

export default function WaConnect({ me, reloadMe, loadTpls, go }) {
  const [f, setF] = useState({ phone_id: me.phone_id, waba_id: me.waba_id, token: "", app_secret: "", cc: me.cc || "91" });
  const [app, setApp] = useState({ app_id: me.app_id, config_id: me.config_id, app_secret: "" });
  const [busy, setBusy] = useState(""), [msg, setMsg] = useState(null), [team, setTeam] = useState((me.team_list || []).join("\n"));
  const [way, setWay] = useState("scan"), [flow, setFlow] = useState(null), [fbOk, setFbOk] = useState(!!window.FB);
  const [qrText, setQrText] = useState(""), [testP, setTestP] = useState(""), [testMsg, setTestMsg] = useState(null);
  const session = useRef(null);
  /* v253: change number + sync with Meta live here (the green "Connected" button opens this page) */
  const [phones, setPhones] = useState(null), [phErr, setPhErr] = useState(""), [sync, setSync] = useState("");
  const openPhones = () => { setPhErr(""); setPhones([]); wb("phones").then((r) => setPhones(r.phones || [])).catch((e) => setPhErr(e.message)); };
  const [reconn, setReconn] = useState(false);   /* v271: the connect steps stay folded while connected */
  const syncNow = async () => { setSync("…"); try { await wb("refresh", { force: 1 }); await reloadMe(); setSync("✓ Synced with Meta just now"); } catch (e) { setSync(e.message); } };
  const appReady = !!(me.app_id && me.config_id && me.has_secret);
  const digits = String(me.display || "").replace(/\D/g, "");
  const link = digits ? `https://wa.me/${digits}${qrText.trim() ? "?text=" + encodeURIComponent(qrText.trim()) : ""}` : "";
  const qr = useMemo(() => (link ? qrSvgPath(link) : null), [link]);
  const [ql, qc] = QUALITY[me.quality] || QUALITY.UNKNOWN;

  /* Meta's window tells us which business account + number was chosen (or where it was closed) */
  useEffect(() => {
    const on = (e) => {
      if (!/(^|\.)facebook\.com$/.test(String(e.origin).replace(/^https?:\/\//, ""))) return;
      let d = e.data; try { if (typeof d === "string") d = JSON.parse(d); } catch { return; }
      if (!d || d.type !== "WA_EMBEDDED_SIGNUP") return;
      if (/^FINISH/.test(d.event || "")) session.current = d.data || {};
      else if (d.event === "CANCEL") setFlow({ st: "x", t: `The Facebook window was closed${d.data && d.data.current_step ? ` at "${String(d.data.current_step).toLowerCase().replace(/_/g, " ")}"` : ""}. Click Connect to try again.` });
      else if (d.event === "ERROR") setFlow({ st: "x", t: "Meta: " + ((d.data && d.data.error_message) || "something went wrong") });
    };
    window.addEventListener("message", on); return () => window.removeEventListener("message", on);
  }, []);
  /* load Facebook's script early, so the click opens the window at once (browsers block late pop-ups) */
  useEffect(() => { if (appReady && me.admin && (!me.fb_host || new URL(me.fb_host).host === location.host)) loadFB(me.app_id).then(() => setFbOk(true)).catch(() => {}); }, [appReady, me.admin, me.app_id]);   /* v232: only needed for the optional pop-up way */

  const finish = async (code) => {
    setFlow({ st: "work", t: "Connecting your number to Crecapo…" });
    for (let i = 0; i < 20 && !session.current; i++) await new Promise((r) => setTimeout(r, 250));   /* the account details arrive a moment after the login */
    const s0 = session.current || {};
    try {
      const r = await wb("embed", { code, waba_id: s0.waba_id || (s0.waba_ids && s0.waba_ids[0]) || "", phone_id: s0.phone_number_id || "" });
      await reloadMe(); loadTpls(true).catch(() => {});
      setFlow({ st: "ok", t: `✓ Connected: ${r.vname || "your number"} · ${r.display}.` + (r.coex ? " Your WhatsApp Business app keeps working — old chats (up to 6 months) are coming into the Inbox now." : " Messages now come into the Inbox.") + (r.notes && r.notes.length ? " Note: " + r.notes.join(" · ") : "") });
    } catch (e) { setFlow({ st: "x", t: e.message }); }
  };
  /* v232: the normal way — Facebook opens in a NEW TAB (a pop-up window can hide behind this one and look stuck) */
  const tabT = useRef(null), [tabHelp, setTabHelp] = useState(false);
  useEffect(() => () => clearInterval(tabT.current), []);
  const connectTab = async () => {
    const w = window.open("about:blank", "_blank"); session.current = null;
    setFlow({ st: "work", t: "Facebook opened in a new tab → log in → choose your business → " + (way === "scan" ? "scan the QR with WhatsApp Business on your phone." : "add the number and type the SMS code.") + " Come back here when the tab says it's connected." });
    try {
      const r = await wb("fb_link", { scan: way === "scan" ? 1 : 0 });
      if (w) w.location.href = r.url; else window.location.href = r.url;
      const t0 = Date.now(), was = me.connected ? me.display : "";
      const check = async () => { const m = await reloadMe().catch(() => null); if (m && m.connected && (!was || m.display !== was || Date.now() - t0 > 60000 && m.connected)) { clearInterval(tabT.current); loadTpls(true).catch(() => {}); setFlow({ st: "ok", t: `✓ Connected: ${m.vname || "your number"} · ${m.display}. Messages now come into the Inbox.` }); } };
      clearInterval(tabT.current); tabT.current = setInterval(() => { if (Date.now() - t0 > 15 * 60e3) { clearInterval(tabT.current); return; } check(); }, 4000);
      const onDone = (e) => { if (e.key === "lb_wa_fb_done") { check(); window.removeEventListener("storage", onDone); } }; window.addEventListener("storage", onDone);
    } catch (e) { if (w) w.close(); setFlow({ st: "x", t: e.message }); }
  };
  /* v241: on a workspace / custom domain Facebook's login script is blocked ("JSSDK Unknown Host domain") — so the login opens
     in a small window on the main domain (the one listed in the Meta app) and saves the number into THIS account */
  const onMain = !me.fb_host || (() => { try { return new URL(me.fb_host).host === location.host; } catch { return true; } })();
  const connectHosted = async () => {
    const w = window.open("about:blank", "lbfb", "width=560,height=760"); session.current = null;
    setFlow({ st: "work", t: (me.fb_direct ? "Facebook opened in a small window → log in" : "A small window opened → click Continue with Facebook → log in") + " → choose your business → " + (way === "scan" ? "scan the QR with WhatsApp Business on your phone." : "add the number and type the SMS code.") });
    try {
      const r = await wb("fb_link", { scan: way === "scan" ? 1 : 0, js: me.fb_direct ? 0 : 1 });   /* v242: one step (straight to Facebook) when the redirect link is added in Meta */
      if (w) w.location.href = r.url; else window.location.href = r.url;
      const t0 = Date.now(), was = me.connected ? me.display : "";
      const ok = (m) => { clearInterval(tabT.current); window.removeEventListener("message", onMsg); loadTpls(true).catch(() => {}); setFlow({ st: "ok", t: `✓ Connected: ${m.vname || "your number"} · ${m.display}. Messages now come into the Inbox.` }); };
      const check = async () => { const m = await reloadMe().catch(() => null); if (m && m.connected && (!was || m.display !== was || Date.now() - t0 > 60000)) ok(m); };
      const onMsg = (e) => { const d = e.data || {}; if (d.lbWa !== "fb") return; if (d.ok) check(); else setFlow({ st: "x", t: d.t || "Facebook did not finish — try again." }); };
      window.addEventListener("message", onMsg);
      clearInterval(tabT.current); tabT.current = setInterval(() => { if (Date.now() - t0 > 15 * 60e3) { clearInterval(tabT.current); return; } check(); }, 4000);
    } catch (e) { if (w) w.close(); setFlow({ st: "x", t: e.message }); }
  };
  const connectFb = () => {
    if (!onMain) return connectHosted();
    if (!window.FB) { setFlow({ st: "x", t: "Facebook's login is still loading — click again in a second." }); loadFB(me.app_id).then(() => setFbOk(true)).catch((e) => setFlow({ st: "x", t: e.message })); return; }
    session.current = null; setFlow({ st: "work", t: way === "scan" ? "Facebook window open → log in → choose your business → scan the QR with WhatsApp Business on your phone." : "Facebook window open → log in → choose your business → add the new number and type the SMS code." });
    window.FB.login((res) => { const code = res && res.authResponse && res.authResponse.code; if (code) finish(code); else setFlow((x) => (x && x.st === "x" ? x : { st: "x", t: "The Facebook window was closed before finishing. Click Connect to try again." })); },
      { config_id: me.config_id, response_type: "code", override_default_response_type: true, extras: way === "scan" ? { setup: {}, featureType: "whatsapp_business_app_onboarding", sessionInfoVersion: "3" } : { setup: {}, sessionInfoVersion: "3" } });
  };
  const saveApp = async () => { setBusy("app"); setMsg(null); try { const r = await wb("app", app); await reloadMe(); setApp((x) => ({ ...x, app_secret: "" })); setOpen(""); setFlow({ st: "ok", t: `✓ Meta app "${r.app_name}" is ready. Now choose how to connect and click Connect with Facebook.` }); } catch (e) { setMsg({ ok: false, t: e.message }); } setBusy(""); };
  const manualConnect = async () => {
    setBusy("c"); setMsg(null);
    try { const r = await wb("connect", { ...f, app_id: me.app_id }); await reloadMe(); setF((x) => ({ ...x, token: "", app_secret: "" })); setMsg({ ok: true, t: `Connected: ${r.vname} · ${r.display}.` + (r.sub_ok ? "" : " ⚠ Meta did not allow subscribing for messages: " + r.sub_err) }); loadTpls(true).catch(() => {}); }
    catch (e) { setMsg({ ok: false, t: e.message }); }
    setBusy("");
  };
  const qrPng = () => {
    const n = qr.n, s = 12, cv = document.createElement("canvas"); cv.width = cv.height = n * s; const g = cv.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, n * s, n * s); g.fillStyle = "#111";
    qr.d.split("M").filter(Boolean).forEach((p) => { const [x, y] = p.split(/[ h]/).map(Number); g.fillRect(x * s, y * s, s, s); });
    const a = document.createElement("a"); a.href = cv.toDataURL("image/png"); a.download = "whatsapp-qr-" + digits + ".png"; a.click();
  };
  const sendTest = async () => { setBusy("t"); setTestMsg(null); try { await wb("test", { p: testP }); setTestMsg({ ok: true, t: "✓ Sent! Check WhatsApp on that phone (it's Meta's \"Hello World\" message)." }); } catch (e) { setTestMsg({ ok: false, t: e.message }); } setBusy(""); };

  const [open, setOpen] = useState(() => (!appReady && me.admin && !me.tenant ? "app" : ""));
  return (
    <div className="wbn3">
      {/* ---- the scanner ---- */}
      <div className="wbn-hero">
        <div className="wbn-scanner">
          {/* v218: the scanner inside a phone — like scanning with WhatsApp Business */}
          <div className={"wbn-ph" + (me.connected ? " on" : "")}>
            <span className="wbn-ph-notch" /><span className="wbn-ph-btn" />
            <div className="wbn-ph-scr">
              <div className="wbn-ph-top"><span>‹</span><b>{me.connected ? "Chat with us" : "Scan QR code"}</b><i>⋮</i></div>
              <div className="wbn-ph-cam">
                <div className={"wbd-qr big" + (me.connected ? "" : " off")}>
                  <i className="c1" /><i className="c2" /><i className="c3" /><i className="c4" />
                  {qr ? <svg viewBox={`0 0 ${qr.n} ${qr.n}`} shapeRendering="crispEdges"><rect width={qr.n} height={qr.n} fill="#fff" /><path d={qr.d} fill="#13251c" /></svg> : <svg viewBox="0 0 41 41" shapeRendering="crispEdges"><rect width="41" height="41" fill="#fff" /><path d={qrSvgPath("https://crecapo.tech/whatsapp").d} fill="#13251c" /></svg>}
                  <span className="wbd-scan" />
                </div>
              </div>
              <p className="wbn-ph-tip">{me.connected ? "Point your camera at the code" : "Open WhatsApp Business → scan the code"}</p>
              <div className="wbn-ph-bar"><span /></div>
            </div>
          </div>
          <b>{me.connected ? "Scan to chat with you" : "Scan to connect"}</b>
          <small>{me.connected ? "Customers scan this to open a WhatsApp chat with your number." : "The real QR opens in the Facebook window — scan it with WhatsApp Business on your phone."}</small>
          {qr && <div className="wbz-row" style={{ justifyContent: "center", marginTop: 8 }}><button className="wbz-btn wa sm" onClick={qrPng}>⬇ Download</button><Copy v={link} label="Copy link" /></div>}
        </div>
        <div className="wbn-how">
          <div className="wbn-status">{me.connected ? <><span className="wbz-pill ok">● Connected</span><b>{me.vname}</b><span>{me.display}</span><span className={"wbz-pill " + qc}>Quality: {ql}</span><span className="wbz-pill mut">{LIMITS[me.limit] || "—"}</span>{me.mode === "coex" && <span className="wbz-pill run">📱 + Crecapo</span>}</> : <><span className="wbz-pill bad">Not connected</span><span>Connect your number in 3 steps</span></>}</div>
          {me.connected && <MetaHealth me={me} onSync={syncNow} busy={sync === "…"} msg={sync && sync !== "…" ? sync : ""} onPhones={me.admin ? openPhones : null} onReconnect={me.admin ? () => setReconn(!reconn) : null} reconn={reconn} />}
          {phones && <div className="wbz-modal" onMouseDown={(e) => e.target === e.currentTarget && setPhones(null)}><div className="wbz-dlg wbd-phd">
            <h3>Your WhatsApp numbers</h3><p className="wbz-sub">Pick the number this inbox uses. To add a brand-new number, use <b>Connect again / change number</b> below — Meta's pop-up adds it.</p>
            {phErr && <div className="wbi-err">{phErr}</div>}
            {!phErr && !phones.length && <p className="wbz-sub">Loading from Meta…</p>}
            <div className="wbd-phl">{phones.map((p) => <button key={p.id} className={p.on ? "on" : ""} disabled={p.on} onClick={async () => { setPhErr(""); try { await wb("phone_pick", { id: p.id }); window.location.reload(); } catch (e) { setPhErr(e.message); } }}><b>{p.num}</b><small>{p.name || "—"}</small><em>{p.on ? "In use" : "Use this"}</em></button>)}</div>
            <div className="wbz-row"><button className="wbz-btn ghost" onClick={() => setPhones(null)}>Close</button></div>
          </div></div>}
          {me.connected && !reconn && !flow ? null : !me.admin ? <p className="wbz-sub">Only the {me.tenant ? "workspace owner" : "super admin"} can connect or change the WhatsApp number.</p> : <>
            <div className="wbt-seg wbn-way"><button className={way === "scan" ? "on" : ""} onClick={() => setWay("scan")}>📱 I use the WhatsApp Business app</button><button className={way === "new" ? "on" : ""} onClick={() => setWay("new")}>🆕 New number</button></div>
            <ol className="wbn-steps">{way === "scan" ? <>
              <li><i>1</i><span>Click <b>Connect with Facebook</b> and log in.</span></li>
              <li><i>2</i><span>Pick your business, type your WhatsApp Business number.</span></li>
              <li><i>3</i><span>A <b>QR code</b> appears — on your phone open the message from WhatsApp Business and <b>scan</b> it. Done ✓</span></li>
            </> : <>
              <li><i>1</i><span>Click <b>Connect with Facebook</b> and log in.</span></li>
              <li><i>2</i><span>Pick your business → <b>add a new number</b>.</span></li>
              <li><i>3</i><span>Type the <b>SMS code</b> Meta sends. Done ✓</span></li>
            </>}</ol>
            <button className="wbn-fb" disabled={flow && flow.st === "work"} onClick={() => { if (!appReady && me.tenant) { setFlow({ st: "x", t: "WhatsApp connecting isn't switched on on this server yet — please ask support." }); return; } if (!appReady) { setOpen("app"); setFlow({ st: "x", t: "First the one-time Meta app setup: paste your App ID, Configuration ID and App Secret below and click Save & check. Then this button opens Facebook and the QR." }); setTimeout(() => { const el = document.querySelector(".wbn-sec.on"); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); }, 50); return; } connectFb(); }}><svg width="20" height="20" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M24 12a12 12 0 1 0-13.9 11.9v-8.4h-3V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z" /></svg>{flow && flow.st === "work" ? "Waiting for Facebook…" : me.connected ? "Connect again / change number" : "Connect with Facebook"}</button>
            {!appReady && <p className="wbz-sub warn">{me.own || me.tenant ? "⚠ WhatsApp connecting isn't switched on on this server yet — please ask the admin." : <>⚠ One-time step first: open <b>Meta app setup</b> below.</>}</p>}
            {appReady && onMain && !fbOk && <p className="wbz-sub">Loading Facebook login…</p>}
            {appReady && <p className="wbz-sub wbn-alt">Facebook opens in a small window. {me.fb_redirect && <button className="wba-link" onClick={() => setTabHelp(!tabHelp)}>{me.fb_direct ? "One-step Facebook is on ✓" : "Open it in a new tab / one step for every account"}</button>}</p>}
            {tabHelp && me.fb_redirect && <div className="wbn-tabhelp">
              <b>New-tab way — one-time setting in Meta first</b>
              <ol><li>Open <a href={"https://developers.facebook.com/apps/" + me.app_id + "/fb-login-for-business/settings/"} target="_blank" rel="noopener">your Meta app → Facebook Login for Business → Settings ↗</a></li>
                <li>Turn on <b>Client OAuth login</b> and <b>Web OAuth login</b>.</li>
                <li>In <b>Valid OAuth Redirect URIs</b> add <code>{me.fb_redirect}</code> <button className="wba-link" onClick={() => { try { navigator.clipboard.writeText(me.fb_redirect); } catch { /* */ } }}>Copy</button> → Save changes.</li></ol>
              <label className="wbn-direct"><input type="checkbox" checked={!!me.fb_direct} onChange={async (e) => { try { await wb("fb_direct", { on: e.target.checked }); await reloadMe(); } catch (x) { setFlow({ st: "x", t: x.message }); } }} /><span><b>I added it — Facebook opens in one step for every account</b><small>Client workspaces and custom domains go straight to Facebook (no “Continue with Facebook” page in between).</small></span></label>
              <button className="wbz-btn" onClick={connectTab}>I've added it — open Facebook in a new tab</button>
              <small>Without step 3 Facebook shows “URL Blocked”. The small-window way above needs none of this.</small>
            </div>}
            {/* v242: one clear status card — working / done / stopped, with the next step as buttons */}
            {flow && <div className={"wbn-flow " + (flow.st === "ok" ? "ok" : flow.st === "x" ? "bad" : "work")} role="status">
              <span className="wbn-fi">{flow.st === "ok" ? "✓" : flow.st === "x" ? "!" : <i className="wbn-spin" />}</span>
              <div className="wbn-ft"><b>{flow.st === "ok" ? "Connected" : flow.st === "x" ? "Not connected yet" : "Waiting for Facebook…"}</b><p>{flow.t}</p>
                {flow.st === "work" && <div className="wbn-fa"><button className="wbn-fb2" onClick={connectFb} title="The Facebook window may be behind this one">Can't see the Facebook window?</button><button className="wbn-fb2 ghost" onClick={() => setFlow({ st: "x", t: "Stopped. If no Facebook window opened, allow pop-ups for this site (the icon at the right of the address bar) and click Connect again." })}>Cancel</button></div>}
                {flow.st === "x" && <div className="wbn-fa"><button className="wbn-fb2" onClick={connectFb}>Try again</button><button className="wbn-fb2 ghost" onClick={() => setFlow(null)}>Close</button></div>}</div></div>}
          </>}
        </div>
      </div>

      {/* ---- everything else, folded ---- */}
      <div className="wbn-secs">
        {me.admin && !me.tenant && !me.own && <Sec open={open} set={setOpen} id="app" icon="⚙️" title="Meta app setup (one time)" badge={appReady ? <span className="wbz-pill ok">✓ Ready</span> : <span className="wbz-pill warn">Needed once</span>}>
          <div className="wbn-two">
            <div>
              <div className="wbz-cols2">
                <label className="wbz-f"><span>App ID</span><input value={app.app_id} onChange={(e) => setApp({ ...app, app_id: e.target.value })} placeholder="1234567890123456" /></label>
                <label className="wbz-f"><span>Configuration ID</span><input value={app.config_id} onChange={(e) => setApp({ ...app, config_id: e.target.value })} placeholder="from Facebook Login for Business" /></label>
              </div>
              <label className="wbz-f"><span>App Secret</span><input type="password" autoComplete="off" value={app.app_secret} onChange={(e) => setApp({ ...app, app_secret: e.target.value })} placeholder={me.has_secret ? "Saved — paste only to replace" : "32 letters from App settings → Basic"} /></label>
              {msg && <div className={msg.ok ? "wbz-ok" : "wbi-err"}>{msg.t}</div>}
              <button className="wbz-btn" disabled={busy === "app"} onClick={saveApp}>{busy === "app" ? "Checking with Meta…" : "Save & check"}</button>
            </div>
            <ol className="wbn-guide">
              <li><b>developers.facebook.com</b> → Create app → "Connect with customers through WhatsApp".</li>
              <li>App settings → Basic: copy <b>App ID</b> + <b>App Secret</b>; add <code>{location.hostname}</code> to App domains.</li>
              <li>Facebook Login for Business → Settings: add <code>https://{location.hostname}/</code> to "Allowed domains for the JavaScript SDK".</li>
              <li>Facebook Login for Business → Configurations → Create → <b>WhatsApp Embedded Signup</b> → copy the <b>Configuration ID</b>.</li>
              <li>WhatsApp → Configuration → Webhook: paste the URL + token from "Webhook" below, subscribe <b>messages, message_template_status_update, smb_message_echoes, history, smb_app_state_sync</b>.</li>
              <li>Switch the app to <b>Live</b>, add a payment method in WhatsApp Manager.</li>
            </ol>
          </div>
        </Sec>}
        {me.connected && <Sec open={open} set={setOpen} id="test" icon="✅" title="Send a test message">
          <div className="wbn-cp"><input value={testP} onChange={(e) => setTestP(e.target.value)} placeholder="Your WhatsApp number, e.g. 98765 43210" /><button className="wbz-btn wa sm" disabled={busy === "t" || testP.replace(/\D/g, "").length < 10} onClick={sendTest}>{busy === "t" ? "Sending…" : "Send test"}</button></div>
          {testMsg && <div className={testMsg.ok ? "wbz-ok" : "wbi-err"} style={{ marginTop: 10 }}>{testMsg.t}</div>}
          <p className="wbz-sub">Reply to it from your phone — it should appear in the <button className="wba-link" onClick={() => go("inbox")}>Inbox</button> within seconds.</p>
        </Sec>}
        {me.admin && !me.tenant && !me.own && <Sec open={open} set={setOpen} id="hook" icon="🔗" title="Webhook" badge={<span className={"wbz-pill " + (me.last_hook ? "ok" : "mut")}>{me.last_hook ? "Receiving ✓" : "No events yet"}</span>}>
          <label className="wbz-f"><span>Callback URL</span><div className="wbn-cp"><code>{me.hook}</code><Copy v={me.hook} /></div></label>
          <label className="wbz-f"><span>Verify token</span><div className="wbn-cp"><code>{me.verify}</code><Copy v={me.verify} /></div></label>
          {me.admin && me.cron && <label className="wbz-f"><span>Campaign timer — add once on the VPS with <code>crontab -e</code></span><div className="wbn-cp"><code>{`* * * * * curl -s "${me.cron}" >/dev/null 2>&1`}</code><Copy v={`* * * * * curl -s "${me.cron}" >/dev/null 2>&1`} /></div></label>}
        </Sec>}
        {me.admin && !me.tenant && <Sec open={open} set={setOpen} id="manual" icon="🛠" title="Manual connection (advanced)">
          <div className="wbz-cols2">
            <label className="wbz-f"><span>Phone number ID</span><input value={f.phone_id} onChange={(e) => setF({ ...f, phone_id: e.target.value })} placeholder="1234567890123" /></label>
            <label className="wbz-f"><span>WhatsApp Business Account ID</span><input value={f.waba_id} onChange={(e) => setF({ ...f, waba_id: e.target.value })} placeholder="1029384756" /></label>
          </div>
          <label className="wbz-f"><span>Permanent access token (System User)</span><input type="password" autoComplete="off" value={f.token} onChange={(e) => setF({ ...f, token: e.target.value })} placeholder={me.tok_tail ? `Saved ••••${me.tok_tail} — paste only to replace` : "EAAG…"} /></label>
          {!me.has_secret && <label className="wbz-f"><span>App Secret</span><input type="password" autoComplete="off" value={f.app_secret} onChange={(e) => setF({ ...f, app_secret: e.target.value })} placeholder="32 letters from App settings → Basic" /></label>}
          <div className="wbz-row left"><button className="wbz-btn ghost" disabled={busy === "c"} onClick={manualConnect}>{busy === "c" ? "Checking with Meta…" : "Connect & test"}</button>
            {me.connected && <button className="wbz-btn ghost" onClick={async () => { if (!window.confirm("Disconnect WhatsApp? Chats, templates and campaigns stay saved.")) return; await wb("connect", { remove: 1 }); reloadMe(); }}>Disconnect</button>}</div>
          <label className="wbz-f sm" style={{ marginTop: 12 }}><span>Default country code</span><input value={f.cc} onChange={(e) => setF({ ...f, cc: e.target.value.replace(/\D/g, "") })} onBlur={() => f.cc && f.cc !== me.cc && wb("cc", { cc: f.cc }).then(reloadMe).catch(() => {})} placeholder="91" /></label>
        </Sec>}
        {me.admin && !me.own && <Sec open={open} set={setOpen} id="team" icon="👥" title="Team access">
          <p className="wbz-sub">Accounts whose emails are here share <b>this</b> WhatsApp number and inbox (one per line). Every other account has its own WhatsApp and connects its own number.</p>
          <textarea rows={3} value={team} onChange={(e) => setTeam(e.target.value)} placeholder={"sales@crecapo.tech\nsupport@crecapo.tech"} />
          <div className="wbz-row left"><button className="wbz-btn sm" disabled={busy === "team"} onClick={async () => { setBusy("team"); try { const r = await wb("team", { emails: team.split(/[\s,;]+/).filter(Boolean) }); setTeam(r.team_list.join("\n")); setMsg({ ok: true, t: "Team saved." }); } catch (e) { setMsg({ ok: false, t: e.message }); } setBusy(""); }}>Save team</button></div>
        </Sec>}
      </div>
    </div>
  );
}

/* v270: the account's health on Meta in one card — can it send, payment method, business verification, display name, limits — with links */
function MetaHealth({ me, onSync, busy, msg, onPhones, onReconnect, reconn }) {
  useEffect(() => { if (!me.health && !busy) onSync(); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const h = me.health || null, W = me.waba_id ? "&waba_id=" + me.waba_id : "", B = h && h.biz_id ? "?business_id=" + h.biz_id : "";
  const can = h && (h.health || h.ph_health) ? (h.health && h.health.can) || (h.ph_health && h.ph_health.can) : "";
  const errs = h ? [...((h.health && h.health.errs) || []), ...((h.ph_health && h.ph_health.errs) || [])] : [];
  const nice = (v) => String(v || "").replace(/_/g, " ").toLowerCase().replace(/^\w/, (x) => x.toUpperCase());
  const rows = [
    ["💬", "Can send messages", can === "AVAILABLE" ? ["ok", "Yes — all good"] : can === "LIMITED" ? ["warn", "Limited"] : can === "BLOCKED" ? ["bad", "Blocked — see below"] : h && h.t ? (me.display ? ["ok", "Yes — number is active"] : ["mut", "—"]) : ["mut", "Checking…"], ""],
    ["💳", "Payment method", h && h.pay === "added" ? ["ok", "Added" + (h.currency ? " · " + h.currency : "")] : h && h.pay === "missing" ? ["bad", "Missing — templates & campaigns won't send"] : ["mut", "—"], "https://business.facebook.com/billing_hub/accounts" + B],
    ["🏢", "Business verification", h && h.verify ? [/verified/i.test(h.verify) && !/not|un/i.test(h.verify) ? "ok" : "warn", nice(h.verify)] : ["mut", "—"], "https://business.facebook.com/settings/security" + B],
    ["🪪", "Display name", h && h.ph_name_status ? [/approved|available/i.test(h.ph_name_status) ? "ok" : /pending/i.test(h.ph_name_status) ? "warn" : "bad", nice(h.ph_name_status)] : ["mut", me.vname || "—"], "https://business.facebook.com/wa/manage/phone-numbers/" + (B || "?") + W],
    ["📋", "Account review", h && h.review ? [/approved/i.test(h.review) ? "ok" : /pending/i.test(h.review) ? "warn" : "bad", nice(h.review)] : ["mut", "—"], "https://business.facebook.com/wa/manage/home/" + (B || "?") + W],
    ["📈", "Daily limit · quality", [me.quality === "RED" ? "bad" : me.quality === "YELLOW" ? "warn" : "ok", (LIMITS2[me.limit] || "—") + " · " + (me.quality ? nice(me.quality) : "—")], "https://business.facebook.com/wa/manage/insights/" + (B || "?") + W],
  ];
  return <div className="wmh">
    <div className="wmh-h"><b>Meta account status</b><small>{h && h.t ? "Checked " + new Date(h.t * 1000).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "Not checked yet"}</small><button disabled={busy} onClick={onSync}>{busy ? "Checking…" : "↻ Check now"}</button>{onPhones && <button onClick={onPhones}>✎ Change number</button>}{onReconnect && <button className={reconn ? "on" : ""} onClick={onReconnect}>🔁 Connect again</button>}</div>
    {msg && <small className="wmh-msg">{msg}</small>}
    <div className="wmh-g">{rows.map(([ic, l, [k, v], u]) => <div key={l} className={"wmh-r " + k}><i>{ic}</i><span><small>{l}</small><b>{v}</b></span>{u && <a href={u} target="_blank" rel="noopener noreferrer">Open ↗</a>}</div>)}</div>
    {errs.length > 0 && <div className="wmh-e">{errs.map((e, i) => <p key={i} className={e.k}><b>{e.k === "err" ? "⚠" : "ℹ"} {nice(e.w)}</b> {e.t}</p>)}</div>}
    <div className="wmh-l"><a href={"https://business.facebook.com/billing_hub/accounts" + B} target="_blank" rel="noopener noreferrer">💳 Meta billing & invoices</a><a href={"https://business.facebook.com/wa/manage/home/" + (B || "?") + W} target="_blank" rel="noopener noreferrer">⚙ WhatsApp Manager</a><a href="https://developers.facebook.com/docs/whatsapp/pricing" target="_blank" rel="noopener noreferrer">💰 Meta prices</a></div>
  </div>;
}
const LIMITS2 = { TIER_250: "250 people / day", TIER_1K: "1,000 people / day", TIER_10K: "10,000 people / day", TIER_100K: "100,000 people / day", TIER_UNLIMITED: "Unlimited" };
