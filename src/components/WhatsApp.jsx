// v210 — WhatsApp Business inside Crecapo (official Meta Cloud API): Inbox, Templates, Campaigns, AI Agent, Connect.
// Only the Crecapo team sees these tabs; everyone else keeps WhatsApp Web (the desktop-app view).
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { wb } from "./waKit.js";

const WaInbox = lazy(() => import("./WaInbox.jsx"));
const WaTemplates = lazy(() => import("./WaTemplates.jsx"));
const WaCampaigns = lazy(() => import("./WaCampaigns.jsx"));
const WaAgent = lazy(() => import("./WaAgent.jsx"));
const WaConnect = lazy(() => import("./WaConnect.jsx"));

export const WaLogo = ({ s = 34 }) => (
  <svg width={s} height={s} viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" fill="#25d366" /><path fill="#fff" d="M24.1 11.2c-7 0-12.8 5.7-12.8 12.8 0 2.3.6 4.4 1.7 6.3L11.2 37l6.9-1.8c1.8 1 3.9 1.5 6 1.5 7 0 12.8-5.7 12.8-12.8S31.1 11.2 24.1 11.2zm7.5 18.2c-.3.9-1.8 1.7-2.5 1.8-.6.1-1.5.1-2.4-.2-.5-.2-1.3-.4-2.2-.8-3.8-1.7-6.3-5.5-6.5-5.7-.2-.3-1.5-2-1.5-3.9s1-2.8 1.3-3.2c.4-.4.8-.5 1-.5h.8c.2 0 .6-.1.9.7.3.8 1.1 2.7 1.2 2.9.1.2.2.4 0 .7-.1.3-.2.4-.4.7l-.6.7c-.2.2-.4.4-.2.8.2.4 1 1.7 2.2 2.7 1.5 1.3 2.7 1.7 3.1 1.9.4.2.6.2.8-.1.2-.3 1-1.1 1.2-1.5.3-.4.5-.3.9-.2.4.1 2.3 1.1 2.7 1.3.4.2.7.3.8.4.1.3.1 1.1-.3 2z" /></svg>
);

const TABS = [["inbox", "Inbox", "chat"], ["templates", "Templates", "doc"], ["campaigns", "Campaigns", "announce"], ["agent", "AI Agent", "sparkle"], ["connect", "Connect", "link"]];
const TabIc = ({ n }) => {
  const P = { chat: <path d="M4 5h16v11H9l-5 4z" />, doc: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h4" /></>, announce: <path d="M4 10v4h3l6 4V6L7 10zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" />, sparkle: <path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" />, link: <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />, desktop: <><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M9 20h6M12 16v4" /></> };
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[n]}</svg>;
};

export default function WhatsApp({ leads = [] }) {
  const [me, setMe] = useState(null), [err, setErr] = useState("");
  const [tab, setTab] = useState(() => { try { const t = sessionStorage.getItem("lb_wa_tab"); return t && t !== "web" ? t : "inbox"; } catch { return "inbox"; } });
  const [tpls, setTpls] = useState(null);
  const [draft, setDraft] = useState(null);   /* a contact handed from the Inbox to a new campaign */
  const load = useCallback(() => wb("me").then((r) => { setMe(r); setErr(""); return r; }).catch((e) => { setErr(e.message); setMe({ team: false, failed: true }); }), []);
  const loadTpls = useCallback((sync) => wb("tpls", sync ? { sync: 1 } : {}).then((r) => { setTpls(r.tpls); return r.tpls; }), []);
  useEffect(() => { load().then((r) => { if (r && r.team) loadTpls(false).then((t) => { if (r.connected && !t.length) loadTpls(true).catch(() => {}); }).catch(() => setTpls([])); }); }, [load, loadTpls]);
  const go = (t) => { setTab(t); try { sessionStorage.setItem("lb_wa_tab", t); } catch { /* private mode */ } };

  if (!me) return <div className="wbz wbz-boot"><WaLogo s={54} /><span>Opening WhatsApp…</span></div>;
  if (!me.team) {
    /* v211: say exactly why WhatsApp Business couldn't open (old server file on the VPS, or no PHP on localhost) */
    const why = !me.failed || /NO_ACCESS|only for the Crecapo team/i.test(err) ? null
      : /unknown action/i.test(err) ? <><b>The server on {location.host} is still running the OLD lb-server.php.</b> The new server files (<code>public/lb-server.php</code> and <code>public/lb-wa.php</code>) haven't reached it yet. Replace both files in your project, then <code>git add -A</code> → commit → <code>git push</code> → <code>lb-deploy</code>, and press Ctrl+Shift+R.</>
      : /didn't answer correctly|lb-server\.php was not found|Couldn't reach/i.test(err) ? <><b>{/^(localhost|127\.)/.test(location.hostname) ? "localhost has no PHP server" : "The PHP server didn't answer"}.</b> WhatsApp Business runs on your server (lb-server.php). {/^(localhost|127\.)/.test(location.hostname) ? "Test it on crecapo.tech/whatsapp after lb-deploy — on npm run dev the PHP files are not run." : "Run lb-deploy again; if it stays, send this message."}</>
      : <><b>WhatsApp Business couldn't open:</b> {err}</>;
    return <div className="wbz">{why ? <div className="wbz-err wbz-why"><span>{why}</span><button onClick={() => { setMe(null); load(); }}>Try again</button></div>
      : <div className="wbz-card wbz-only"><WaLogo s={48} /><h3>WhatsApp Business</h3><p className="wbz-sub">The WhatsApp inbox, templates, campaigns and AI agent are used by the Crecapo team. Ask your admin if you need access.</p></div>}</div>;
  }

  const shared = { me, reloadMe: load, tpls: tpls || [], tplsLoaded: tpls !== null, loadTpls, go };
  return (
    <div className="wbz">
      <header className="wbz-head">
        <div className="wbz-title"><WaLogo /><div><h1>WhatsApp Business</h1><small>{me.connected ? `${me.vname || "Your number"} · ${me.display}` : "Official WhatsApp Cloud API"}</small></div></div>
        <div className="wbz-tabs" role="tablist">
          {TABS.map(([k, l, ic]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => go(k)}><TabIc n={ic} />{l}</button>)}
        </div>
        <button className={"wbz-conn " + (me.connected ? "ok" : "off")} onClick={() => go("connect")}>{me.connected ? <><i>✓</i>WhatsApp Connected</> : <><i>!</i>Connect WhatsApp</>}</button>
      </header>
      <Suspense fallback={<div className="wbz-loading">Loading…</div>}>
        {tab === "inbox" && <WaInbox {...shared} onCampaign={(c) => { setDraft(c); go("campaigns"); }} />}
        {tab === "templates" && <WaTemplates {...shared} />}
        {tab === "campaigns" && <WaCampaigns {...shared} leads={leads} draft={draft} clearDraft={() => setDraft(null)} />}
        {tab === "agent" && <WaAgent {...shared} />}
        {tab === "connect" && <WaConnect {...shared} />}
      </Suspense>
    </div>
  );
}
