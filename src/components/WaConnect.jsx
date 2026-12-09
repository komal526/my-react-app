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

export default function WaConnect({ me, reloadMe, loadTpls, go }) {
  const [f, setF] = useState({ phone_id: me.phone_id, waba_id: me.waba_id, token: "", app_secret: "", cc: me.cc || "91" });
  const [app, setApp] = useState({ app_id: me.app_id, config_id: me.config_id, app_secret: "" });
  const [busy, setBusy] = useState(""), [msg, setMsg] = useState(null), [team, setTeam] = useState((me.team_list || []).join("\n"));
  const [way, setWay] = useState("scan"), [flow, setFlow] = useState(null), [fbOk, setFbOk] = useState(!!window.FB), [manual, setManual] = useState(false), [appOpen, setAppOpen] = useState(!(me.app_id && me.config_id && me.has_secret));
  const [qrText, setQrText] = useState(""), [testP, setTestP] = useState(""), [testMsg, setTestMsg] = useState(null);
  const session = useRef(null);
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
  useEffect(() => { if (appReady && me.admin) loadFB(me.app_id).then(() => setFbOk(true)).catch((e) => setFlow({ st: "x", t: e.message })); }, [appReady, me.admin, me.app_id]);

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
  const connectFb = () => {
    if (!window.FB) { setFlow({ st: "x", t: "Facebook's login is still loading — click again in a second." }); loadFB(me.app_id).then(() => setFbOk(true)).catch(() => {}); return; }
    session.current = null; setFlow({ st: "work", t: way === "scan" ? "Facebook window open → log in → choose your business → scan the QR with WhatsApp Business on your phone." : "Facebook window open → log in → choose your business → add the new number and type the SMS code." });
    window.FB.login((res) => { const code = res && res.authResponse && res.authResponse.code; if (code) finish(code); else setFlow((x) => (x && x.st === "x" ? x : { st: "x", t: "The Facebook window was closed before finishing. Click Connect to try again." })); },
      { config_id: me.config_id, response_type: "code", override_default_response_type: true, extras: way === "scan" ? { setup: {}, featureType: "whatsapp_business_app_onboarding", sessionInfoVersion: "3" } : { setup: {}, sessionInfoVersion: "3" } });
  };
  const saveApp = async () => { setBusy("app"); setMsg(null); try { const r = await wb("app", app); await reloadMe(); setApp((x) => ({ ...x, app_secret: "" })); setAppOpen(false); setFlow({ st: "ok", t: `✓ Meta app "${r.app_name}" is ready. Now choose how to connect and click Connect with Facebook.` }); } catch (e) { setMsg({ ok: false, t: e.message }); } setBusy(""); };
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

  const steps = [
    [appReady, "Meta app", "one time"],
    [me.connected, "Number connected", me.connected ? me.display : "scan or manual"],
    [!!me.last_hook, "Messages arriving", me.last_hook ? "last " + new Date(me.last_hook * 1000).toLocaleString() : "send a WhatsApp to your number"],
    [me.tpl_count > 0, "Templates", me.tpl_count ? me.tpl_count + " synced" : "sync or create"],
    [me.ai && me.ai.on, "AI agent", me.ai && me.ai.on ? "on" : "optional"],
  ];
  const done = steps.filter((x) => x[0]).length;

  return (
    <div className="wbn2">
      <div className="wbn-check"><b>Setup {done}/5</b>{steps.map(([ok, l, sub], i) => <div key={l} className={ok ? "ok" : ""}><i>{ok ? "✓" : i + 1}</i><span>{l}<small>{sub}</small></span></div>)}</div>
      <div className="wbn">
        <div className="wbn-left">
          <div className="wbz-card wbn-acc">
            <div className="wba-h"><h4>📱 WhatsApp account</h4>{me.connected && <button className="wba-link" disabled={busy === "r"} onClick={async () => { setBusy("r"); try { await wb("refresh"); await reloadMe(); } catch (e) { setMsg({ ok: false, t: e.message }); } setBusy(""); }}>⟳ Refresh</button>}</div>
            <div className="wbn-acc-b">
              <div className="wbn-qr">{qr ? <svg viewBox={`0 0 ${qr.n} ${qr.n}`} shapeRendering="crispEdges"><rect width={qr.n} height={qr.n} fill="#fff" /><path d={qr.d} fill="#111" /></svg> : <span>Your chat QR appears here after connecting</span>}<small>Scan to chat</small></div>
              <dl>
                <dt>Status</dt><dd>{me.connected ? <span className="wbz-pill ok">● Connected</span> : <span className="wbz-pill bad">Not connected</span>}</dd>
                <dt>Number</dt><dd>{me.display || "—"}</dd>
                <dt>Name</dt><dd>{me.vname || "—"}</dd>
                <dt>Works with</dt><dd>{me.mode === "coex" ? "📱 WhatsApp Business app + Crecapo" : me.connected ? "Crecapo (Cloud API)" : "—"}</dd>
                <dt>Quality</dt><dd><span className={"wbz-pill " + qc}>{ql}</span></dd>
                <dt>Limit</dt><dd>{LIMITS[me.limit] || me.limit || "—"}</dd>
              </dl>
            </div>
            {qr && <><label className="wbz-f"><span>First message the customer sends <em>(optional)</em></span><input value={qrText} onChange={(e) => setQrText(e.target.value)} placeholder="Hi! I want to know more about Crecapo" /></label>
              <div className="wbz-row left"><button className="wbz-btn wa sm" onClick={qrPng}>⬇ Download QR</button><Copy v={link} label="Copy chat link" /><a className="wbz-btn ghost sm" href={link} target="_blank" rel="noopener">Open link ↗</a></div>
              <p className="wbz-sub">Print it on posters and visiting cards, or put it on your website. A customer scans → WhatsApp opens a chat with you → it lands in the Inbox (and the AI agent can answer).</p></>}
          </div>
          {me.connected && <div className="wbz-card"><h4>✅ Send a test message</h4>
            <p className="wbz-sub">Sends Meta's ready-made "Hello World" template to your own phone — the quickest way to see everything works.</p>
            <div className="wbn-cp"><input value={testP} onChange={(e) => setTestP(e.target.value)} placeholder="Your WhatsApp number, e.g. 98765 43210" /><button className="wbz-btn wa sm" disabled={busy === "t" || testP.replace(/\D/g, "").length < 10} onClick={sendTest}>{busy === "t" ? "Sending…" : "Send test"}</button></div>
            {testMsg && <div className={testMsg.ok ? "wbz-ok" : "wbi-err"} style={{ marginTop: 10 }}>{testMsg.t}</div>}
            <p className="wbz-sub">Then reply to it from your phone — your reply should appear in the <button className="wba-link" onClick={() => go("inbox")}>Inbox</button> within seconds.</p>
          </div>}
          <div className="wbz-card"><h4>🔗 Webhook (Meta → Crecapo)</h4>
            <p className="wbz-sub">{me.mode ? "Set automatically when you connected with Facebook. " : ""}In your Meta app → WhatsApp → Configuration, paste these once and subscribe to <b>messages</b>, <b>message_template_status_update</b>, <b>smb_message_echoes</b>, <b>history</b> and <b>smb_app_state_sync</b>.</p>
            <label className="wbz-f"><span>Callback URL</span><div className="wbn-cp"><code>{me.hook}</code><Copy v={me.hook} /></div></label>
            <label className="wbz-f"><span>Verify token</span><div className="wbn-cp"><code>{me.verify}</code><Copy v={me.verify} /></div></label>
            <div className="wbn-hs"><span className={"wbz-pill " + (me.verified_at ? "ok" : "mut")}>{me.verified_at ? "✓ Meta verified the webhook" : "Not verified by Meta yet"}</span><span className={"wbz-pill " + (me.last_hook ? "ok" : "mut")}>{me.last_hook ? "Last event " + new Date(me.last_hook * 1000).toLocaleString() : "No events received yet"}</span></div>
          </div>
          {me.admin && me.cron && <div className="wbz-card"><h4>⏱ Campaign timer</h4>
            <p className="wbz-sub">So scheduled campaigns go out even when nobody has Crecapo open, add this line once on the VPS (<code>crontab -e</code>, paste at the bottom, save):</p>
            <div className="wbn-cp"><code>{`* * * * * curl -s "${me.cron}" >/dev/null 2>&1`}</code><Copy v={`* * * * * curl -s "${me.cron}" >/dev/null 2>&1`} /></div>
          </div>}
        </div>

        <div className="wbn-right">
          {!me.admin ? <div className="wbz-card"><h4>Connection</h4><p className="wbz-sub">Only the super admin can connect or change the WhatsApp number.</p></div> : <>
            <div className="wbz-card wbn-scan">
              <h4>{me.connected ? "Connect again / change number" : "Connect your WhatsApp"}</h4>
              <div className="wbn-ways">
                <button className={way === "scan" ? "on" : ""} onClick={() => setWay("scan")}><b>📱 Scan with WhatsApp Business app</b><small>Recommended. Keep using the app on your phone — chats show in Crecapo too, with up to 6 months of old chats.</small></button>
                <button className={way === "new" ? "on" : ""} onClick={() => setWay("new")}><b>🆕 A new number (Crecapo only)</b><small>A number that isn't on any WhatsApp app. You verify it with an SMS code.</small></button>
              </div>
              <div className="wbn-scanbox">
                <div className="wbn-phone" aria-hidden="true"><div className="wbn-ph-scr">{way === "scan" ? <><div className="wbn-ph-qr"><i /><i /><i /><span /></div><em>Scan in WhatsApp Business</em></> : <><b>123 456</b><em>SMS code</em></>}</div></div>
                <ol>{way === "scan" ? <>
                  <li>Click <b>Connect with Facebook</b> — a Facebook window opens.</li>
                  <li>Log in, choose your <b>business</b> and your WhatsApp Business number.</li>
                  <li>Type your WhatsApp Business number. Meta shows a <b>QR code</b> — your phone's <b>WhatsApp Business</b> app shows a message to connect: open it and <b>scan</b> the QR, then share your chats when asked.</li>
                  <li>Done ✓ — new chats and old chats come into the Inbox. Keep the phone app updated and open it at least once every 14 days.</li>
                </> : <>
                  <li>Click <b>Connect with Facebook</b> and log in.</li>
                  <li>Choose your business → <b>Add a new number</b> → type the 6-digit <b>SMS / call code</b>.</li>
                  <li>Done ✓ — Crecapo registers the number and switches on incoming messages.</li>
                </>}</ol>
              </div>
              <button className="wbn-fb" disabled={!appReady || (flow && flow.st === "work")} onClick={connectFb}><svg width="20" height="20" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M24 12a12 12 0 1 0-13.9 11.9v-8.4h-3V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z" /></svg>{flow && flow.st === "work" ? "Waiting for Facebook…" : "Connect with Facebook"}</button>
              {!appReady && <p className="wbz-sub warn">⚠ First set up the Meta app below (one time, 5 minutes).</p>}
              {appReady && !fbOk && <p className="wbz-sub">Loading Facebook login…</p>}
              {flow && <div className={flow.st === "ok" ? "wbz-ok" : flow.st === "x" ? "wbi-err" : "wbz-note"} style={{ marginTop: 10 }}>{flow.t}</div>}
            </div>

            <div className="wbz-card">
              <button className="wbn-acc-h" onClick={() => setAppOpen(!appOpen)}><h4>⚙️ Meta app {appReady ? <span className="wbz-pill ok">✓ Ready</span> : <span className="wbz-pill warn">Needed once</span>}</h4><span>{appOpen ? "▾" : "▸"}</span></button>
              {appOpen && <>
                <div className="wbz-cols2">
                  <label className="wbz-f"><span>App ID</span><input value={app.app_id} onChange={(e) => setApp({ ...app, app_id: e.target.value })} placeholder="1234567890123456" /></label>
                  <label className="wbz-f"><span>Configuration ID</span><input value={app.config_id} onChange={(e) => setApp({ ...app, config_id: e.target.value })} placeholder="from Facebook Login for Business" /></label>
                </div>
                <label className="wbz-f"><span>App Secret</span><input type="password" autoComplete="off" value={app.app_secret} onChange={(e) => setApp({ ...app, app_secret: e.target.value })} placeholder={me.has_secret ? "Saved — paste only to replace" : "32 letters from App settings → Basic"} /><small>Saved encrypted on your server only.</small></label>
                {msg && <div className={msg.ok ? "wbz-ok" : "wbi-err"}>{msg.t}</div>}
                <div className="wbz-row left"><button className="wbz-btn" disabled={busy === "app"} onClick={saveApp}>{busy === "app" ? "Checking with Meta…" : "Save & check"}</button></div>
                <ol className="wbn-guide">
                  <li><b>developers.facebook.com</b> → My Apps → <b>Create app</b> → use case <b>"Connect with customers through WhatsApp"</b> (type Business) → pick your business portfolio.</li>
                  <li>App settings → <b>Basic</b>: copy the <b>App ID</b> and <b>App Secret</b>. Add <code>{location.hostname}</code> in <b>App domains</b>, and a Privacy Policy URL.</li>
                  <li><b>Facebook Login for Business</b> → Settings: add <code>https://{location.hostname}/</code> to <b>Allowed domains for the JavaScript SDK</b> and switch on <b>Login with the JavaScript SDK</b>.</li>
                  <li>Facebook Login for Business → <b>Configurations</b> → Create → choose <b>WhatsApp Embedded Signup</b> → permissions <code>whatsapp_business_management</code>, <code>whatsapp_business_messaging</code> → copy the <b>Configuration ID</b>.</li>
                  <li>WhatsApp → <b>Configuration</b>: paste the Callback URL + Verify token from the Webhook box on the left, click Verify, subscribe the 5 fields listed there.</li>
                  <li>Switch the app to <b>Live</b> and add a payment method in WhatsApp Manager. Then click <b>Save &amp; check</b> here.</li>
                </ol>
              </>}
            </div>

            <div className="wbz-card">
              <button className="wbn-acc-h" onClick={() => setManual(!manual)}><h4>🛠 Manual connection <em className="wbz-sub" style={{ margin: 0 }}>(advanced — paste IDs and a token)</em></h4><span>{manual ? "▾" : "▸"}</span></button>
              {manual && <>
                <div className="wbz-cols2">
                  <label className="wbz-f"><span>Phone number ID</span><input value={f.phone_id} onChange={(e) => setF({ ...f, phone_id: e.target.value })} placeholder="1234567890123" /></label>
                  <label className="wbz-f"><span>WhatsApp Business Account ID</span><input value={f.waba_id} onChange={(e) => setF({ ...f, waba_id: e.target.value })} placeholder="1029384756" /></label>
                </div>
                <label className="wbz-f"><span>Permanent access token <em>(System User)</em></span><input type="password" autoComplete="off" value={f.token} onChange={(e) => setF({ ...f, token: e.target.value })} placeholder={me.tok_tail ? `Saved ••••${me.tok_tail} — paste only to replace` : "EAAG…"} /></label>
                {!me.has_secret && <label className="wbz-f"><span>App Secret</span><input type="password" autoComplete="off" value={f.app_secret} onChange={(e) => setF({ ...f, app_secret: e.target.value })} placeholder="32 letters from App settings → Basic" /></label>}
                <div className="wbz-row left"><button className="wbz-btn ghost" disabled={busy === "c"} onClick={manualConnect}>{busy === "c" ? "Checking with Meta…" : "Connect & test"}</button>
                  {me.connected && <button className="wbz-btn ghost" onClick={async () => { if (!window.confirm("Disconnect WhatsApp? Chats, templates and campaigns stay saved.")) return; await wb("connect", { remove: 1 }); reloadMe(); }}>Disconnect</button>}</div>
                <p className="wbz-sub">Use this only if the Facebook connect can't be used: business.facebook.com → System users → Generate token (never expires) with <code>whatsapp_business_messaging</code> + <code>whatsapp_business_management</code>.</p>
              </>}
              <label className="wbz-f sm" style={{ marginTop: 10 }}><span>Default country code</span><input value={f.cc} onChange={(e) => setF({ ...f, cc: e.target.value.replace(/\D/g, "") })} onBlur={() => f.cc && f.cc !== me.cc && wb("cc", { cc: f.cc }).then(reloadMe).catch(() => {})} placeholder="91" /><small>Added to 10-digit numbers (91 = India).</small></label>
            </div>

            <div className="wbz-card"><h4>👥 Team access</h4>
              <p className="wbz-sub">Who else on the Crecapo team can use the WhatsApp Inbox, Templates, Campaigns and AI agent (one email per line). Customers never see this.</p>
              <textarea rows={3} value={team} onChange={(e) => setTeam(e.target.value)} placeholder={"sales@crecapo.tech\nsupport@crecapo.tech"} />
              <div className="wbz-row left"><button className="wbz-btn sm" disabled={busy === "team"} onClick={async () => { setBusy("team"); try { const r = await wb("team", { emails: team.split(/[\s,;]+/).filter(Boolean) }); setTeam(r.team_list.join("\n")); setMsg({ ok: true, t: "Team saved." }); } catch (e) { setMsg({ ok: false, t: e.message }); } setBusy(""); }}>Save team</button></div>
            </div>
          </>}
        </div>
      </div>
    </div>
  );
}
