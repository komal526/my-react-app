// v210 — Connect the official WhatsApp Business number (Meta Cloud API), webhook details, scan-to-chat QR, campaign timer, team access.
import { useMemo, useState } from "react";
import { wb, qrSvgPath, QUALITY, LIMITS } from "./waKit.js";

const Copy = ({ v, label }) => { const [ok, setOk] = useState(false); return <button className="wbn-copy" onClick={() => { navigator.clipboard.writeText(v).then(() => { setOk(true); setTimeout(() => setOk(false), 1500); }); }}>{ok ? "Copied ✓" : label || "Copy"}</button>; };

export default function WaConnect({ me, reloadMe, loadTpls }) {
  const [f, setF] = useState({ phone_id: me.phone_id, waba_id: me.waba_id, app_id: me.app_id, token: "", app_secret: "", cc: me.cc || "91" });
  const [busy, setBusy] = useState(""), [msg, setMsg] = useState(null), [team, setTeam] = useState((me.team_list || []).join("\n")), [guide, setGuide] = useState(!me.connected), [qrText, setQrText] = useState("");
  const digits = String(me.display || "").replace(/\D/g, "");
  const link = digits ? `https://wa.me/${digits}${qrText.trim() ? "?text=" + encodeURIComponent(qrText.trim()) : ""}` : "";
  const qr = useMemo(() => (link ? qrSvgPath(link) : null), [link]);
  const up = (o) => setF((x) => ({ ...x, ...o }));
  const connect = async () => {
    setBusy("c"); setMsg(null);
    try { const r = await wb("connect", f); await reloadMe(); setF((x) => ({ ...x, token: "", app_secret: "" })); setMsg({ ok: true, t: `Connected: ${r.vname} · ${r.display}.` + (r.sub_ok ? " Incoming messages are switched on." : " ⚠ Meta did not allow subscribing the app to your WhatsApp account: " + r.sub_err) }); loadTpls(true).catch(() => {}); }
    catch (e) { setMsg({ ok: false, t: e.message }); }
    setBusy("");
  };
  const qrPng = () => {
    const n = qr.n, s = 12, cv = document.createElement("canvas"); cv.width = cv.height = n * s; const g = cv.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, n * s, n * s); g.fillStyle = "#111";
    qr.d.split("M").filter(Boolean).forEach((p) => { const [x, y] = p.split(/[ h]/).map(Number); g.fillRect(x * s, y * s, s, s); });
    const a = document.createElement("a"); a.href = cv.toDataURL("image/png"); a.download = "whatsapp-qr-" + digits + ".png"; a.click();
  };
  const [ql, qc] = QUALITY[me.quality] || QUALITY.UNKNOWN;
  return (
    <div className="wbn">
      <div className="wbn-left">
        <div className="wbz-card wbn-acc">
          <div className="wba-h"><h4>📱 WhatsApp account</h4>{me.connected && <button className="wba-link" disabled={busy === "r"} onClick={async () => { setBusy("r"); try { await wb("refresh"); await reloadMe(); } catch (e) { setMsg({ ok: false, t: e.message }); } setBusy(""); }}>⟳ Refresh</button>}</div>
          <div className="wbn-acc-b">
            <div className="wbn-qr">{qr ? <svg viewBox={`0 0 ${qr.n} ${qr.n}`} shapeRendering="crispEdges"><rect width={qr.n} height={qr.n} fill="#fff" /><path d={qr.d} fill="#111" /></svg> : <span>QR appears after connecting</span>}<small>Scan to chat</small></div>
            <dl>
              <dt>Status</dt><dd>{me.connected ? <span className="wbz-pill ok">● Connected</span> : <span className="wbz-pill bad">Not connected</span>}</dd>
              <dt>Number</dt><dd>{me.display || "—"}</dd>
              <dt>Name</dt><dd>{me.vname || "—"}</dd>
              <dt>Quality</dt><dd><span className={"wbz-pill " + qc}>{ql}</span></dd>
              <dt>Limit</dt><dd>{LIMITS[me.limit] || me.limit || "—"}</dd>
            </dl>
          </div>
          {qr && <><label className="wbz-f"><span>Message the customer starts with <em>(optional)</em></span><input value={qrText} onChange={(e) => setQrText(e.target.value)} placeholder="Hi! I want to know more about Crecapo" /></label>
            <div className="wbz-row left"><button className="wbz-btn wa sm" onClick={qrPng}>⬇ Download QR</button><Copy v={link} label="Copy chat link" /><a className="wbz-btn ghost sm" href={link} target="_blank" rel="noopener">Open link ↗</a></div>
            <p className="wbz-sub">Put this QR on posters, visiting cards or your website. Customers scan it → WhatsApp opens a chat with you → the chat lands in the Inbox (and the AI agent can reply).</p></>}
        </div>
        <div className="wbz-card"><h4>🔗 Webhook (Meta → Crecapo)</h4>
          <p className="wbz-sub">Paste these two in Meta → your App → WhatsApp → Configuration → Webhook → Edit. Then subscribe to <b>messages</b> and <b>message_template_status_update</b>.</p>
          <label className="wbz-f"><span>Callback URL</span><div className="wbn-cp"><code>{me.hook}</code><Copy v={me.hook} /></div></label>
          <label className="wbz-f"><span>Verify token</span><div className="wbn-cp"><code>{me.verify}</code><Copy v={me.verify} /></div></label>
          <div className="wbn-hs"><span className={"wbz-pill " + (me.verified_at ? "ok" : "mut")}>{me.verified_at ? "✓ Meta verified the webhook " + new Date(me.verified_at * 1000).toLocaleDateString() : "Not verified by Meta yet"}</span><span className={"wbz-pill " + (me.last_hook ? "ok" : "mut")}>{me.last_hook ? "Last event " + new Date(me.last_hook * 1000).toLocaleString() : "No events received yet"}</span></div>
        </div>
        {me.admin && me.cron && <div className="wbz-card"><h4>⏱ Campaign timer</h4>
          <p className="wbz-sub">So scheduled campaigns go out even when nobody has Crecapo open, add this line once on the VPS (run <code>crontab -e</code>, paste it at the bottom, save):</p>
          <div className="wbn-cp"><code>{`* * * * * curl -s "${me.cron}" >/dev/null 2>&1`}</code><Copy v={`* * * * * curl -s "${me.cron}" >/dev/null 2>&1`} /></div>
        </div>}
      </div>
      <div className="wbn-right">
        {me.admin ? <div className="wbz-card"><h4>{me.connected ? "Change connection" : "Connect your WhatsApp Business number"}</h4>
          <p className="wbz-sub">This is the <b>official WhatsApp Cloud API</b> — it connects with your Meta details, not by scanning a QR. Everything below is saved <b>encrypted on your server</b>; it's never shown again or put in any page.</p>
          <div className="wbz-cols2">
            <label className="wbz-f"><span>Phone number ID</span><input value={f.phone_id} onChange={(e) => up({ phone_id: e.target.value })} placeholder="1234567890123" /></label>
            <label className="wbz-f"><span>WhatsApp Business Account ID</span><input value={f.waba_id} onChange={(e) => up({ waba_id: e.target.value })} placeholder="1029384756" /></label>
          </div>
          <label className="wbz-f"><span>Permanent access token <em>(System User)</em></span><input type="password" autoComplete="off" value={f.token} onChange={(e) => up({ token: e.target.value })} placeholder={me.tok_tail ? `Saved ••••${me.tok_tail} — paste only to replace` : "EAAG…"} /></label>
          <div className="wbz-cols2">
            <label className="wbz-f"><span>App Secret</span><input type="password" autoComplete="off" value={f.app_secret} onChange={(e) => up({ app_secret: e.target.value })} placeholder={me.has_secret ? "Saved — paste only to replace" : "32 letters from App settings → Basic"} /></label>
            <label className="wbz-f"><span>App ID <em>(for picture headers)</em></span><input value={f.app_id} onChange={(e) => up({ app_id: e.target.value })} placeholder="optional" /></label>
          </div>
          <label className="wbz-f sm"><span>Default country code</span><input value={f.cc} onChange={(e) => up({ cc: e.target.value.replace(/\D/g, "") })} placeholder="91" /><small>Added to 10-digit numbers (91 = India).</small></label>
          {msg && <div className={msg.ok ? "wbz-ok" : "wbi-err"}>{msg.t}</div>}
          <div className="wbz-row left"><button className="wbz-btn wa" disabled={!!busy} onClick={connect}>{busy === "c" ? "Checking with Meta…" : me.connected ? "Save & test again" : "Connect & test"}</button>
            {me.connected && <button className="wbz-btn ghost" disabled={!!busy} onClick={async () => { if (!window.confirm("Disconnect WhatsApp? Chats, templates and campaigns stay saved.")) return; await wb("connect", { remove: 1 }); reloadMe(); }}>Disconnect</button>}</div>
          <button className="wba-link" onClick={() => setGuide(!guide)}>{guide ? "▾" : "▸"} Where do I find these in Meta?</button>
          {guide && <ol className="wbn-guide">
            <li>Open <b>developers.facebook.com</b> → My Apps → <b>Create app</b> → type <b>Business</b> → add the <b>WhatsApp</b> product.</li>
            <li>WhatsApp → <b>API Setup</b>: add your business phone number (it must not be on the WhatsApp app — or migrate it), verify it with the SMS code. Copy the <b>Phone number ID</b> and <b>WhatsApp Business Account ID</b>.</li>
            <li><b>business.facebook.com</b> → Settings → Users → <b>System users</b> → Add (Admin) → <b>Assign assets</b>: your app + your WhatsApp account (full control) → <b>Generate token</b> with <code>whatsapp_business_messaging</code> and <code>whatsapp_business_management</code>, expiry <b>Never</b>. That's the permanent token.</li>
            <li>App → Settings → <b>Basic</b> → App Secret (Show). The App ID is at the top of the same page.</li>
            <li>Click <b>Connect &amp; test</b> here. Then copy the Callback URL + Verify token into WhatsApp → <b>Configuration</b> → Webhook, click Verify, and subscribe to <b>messages</b> and <b>message_template_status_update</b>.</li>
            <li>Add a payment method in WhatsApp Manager (Meta charges per template conversation), and switch the app to <b>Live</b> mode.</li>
          </ol>}
        </div> : <div className="wbz-card"><h4>Connection</h4><p className="wbz-sub">Only the super admin can connect or change the WhatsApp number.</p></div>}
        {me.admin && <div className="wbz-card"><h4>👥 Team access</h4>
          <p className="wbz-sub">Who else on the Crecapo team can use the WhatsApp Inbox, Templates, Campaigns and AI agent (one email per line). Customers never see this.</p>
          <textarea rows={4} value={team} onChange={(e) => setTeam(e.target.value)} placeholder={"sales@crecapo.tech\nsupport@crecapo.tech"} />
          <div className="wbz-row left"><button className="wbz-btn sm" disabled={busy === "t"} onClick={async () => { setBusy("t"); try { const r = await wb("team", { emails: team.split(/[\s,;]+/).filter(Boolean) }); setTeam(r.team_list.join("\n")); setMsg({ ok: true, t: "Team saved." }); } catch (e) { setMsg({ ok: false, t: e.message }); } setBusy(""); }}>Save team</button></div>
        </div>}
      </div>
    </div>
  );
}
