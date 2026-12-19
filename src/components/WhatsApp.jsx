// v210 — WhatsApp Business inside Crecapo (official Meta Cloud API): Inbox, Templates, Campaigns, AI Agent, Connect.
// Only the Crecapo team sees these tabs; everyone else keeps WhatsApp Web (the desktop-app view).
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { wb } from "./waKit.js";
import { urlForView, waTabFromUrl } from "../route.js";

const WaDash = lazy(() => import("./WaDash.jsx"));
const WaInbox = lazy(() => import("./WaInbox.jsx"));
const WaFlows = lazy(() => import("./WaFlows.jsx"));
const WaTemplates = lazy(() => import("./WaTemplates.jsx"));
const WaCampaigns = lazy(() => import("./WaCampaigns.jsx"));
const WaAgent = lazy(() => import("./WaAgent.jsx"));
const WaFollowups = lazy(() => import("./WaFollowups.jsx"));   /* v243 */
const WaConnect = lazy(() => import("./WaConnect.jsx"));
const WaScores = lazy(() => import("./WaScores.jsx"));   /* v248: Lead scores as its own tab */
const WaReports = lazy(() => import("./WaReports.jsx"));   /* v269: AI daily report */

export const WaLogo = ({ s = 34 }) => (
  <svg width={s} height={s} viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" fill="#25d366" /><path fill="#fff" d="M24.1 11.2c-7 0-12.8 5.7-12.8 12.8 0 2.3.6 4.4 1.7 6.3L11.2 37l6.9-1.8c1.8 1 3.9 1.5 6 1.5 7 0 12.8-5.7 12.8-12.8S31.1 11.2 24.1 11.2zm7.5 18.2c-.3.9-1.8 1.7-2.5 1.8-.6.1-1.5.1-2.4-.2-.5-.2-1.3-.4-2.2-.8-3.8-1.7-6.3-5.5-6.5-5.7-.2-.3-1.5-2-1.5-3.9s1-2.8 1.3-3.2c.4-.4.8-.5 1-.5h.8c.2 0 .6-.1.9.7.3.8 1.1 2.7 1.2 2.9.1.2.2.4 0 .7-.1.3-.2.4-.4.7l-.6.7c-.2.2-.4.4-.2.8.2.4 1 1.7 2.2 2.7 1.5 1.3 2.7 1.7 3.1 1.9.4.2.6.2.8-.1.2-.3 1-1.1 1.2-1.5.3-.4.5-.3.9-.2.4.1 2.3 1.1 2.7 1.3.4.2.7.3.8.4.1.3.1 1.1-.3 2z" /></svg>
);

const TABS = [["dashboard", "Dashboard", "grid"], ["inbox", "Inbox", "chat"], ["flows", "Flows", "flow"], ["templates", "Templates", "doc"], ["campaigns", "Campaigns", "announce"], ["follow-ups", "Follow-ups", "bell"], ["scores", "Lead scores", "chart"], ["ai-agent", "AI Chat Buddy", "sparkle"]];   /* v215: "Connect" lives in the green button on the right, not in the menu */
const TabIc = ({ n }) => {
  const P = { chart: <path d="M5 20V12M12 20V5M19 20v-5" />, grid: <><rect x="4" y="4" width="7" height="7" rx="2" /><rect x="13" y="4" width="7" height="7" rx="2" /><rect x="4" y="13" width="7" height="7" rx="2" /><rect x="13" y="13" width="7" height="7" rx="2" /></>, bell: <path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0" />, chat: <path d="M4 5h16v11H9l-5 4z" />, doc: <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h4" /></>, announce: <path d="M4 10v4h3l6 4V6L7 10zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" />, sparkle: <path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" />, flow: <><rect x="3" y="4" width="7" height="5" rx="1.5" /><rect x="14" y="15" width="7" height="5" rx="1.5" /><path d="M6.5 9v3.5a2 2 0 0 0 2 2h6M12 12l2.5 2.5L12 17" /></>, link: <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />, desktop: <><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M9 20h6M12 16v4" /></> };
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[n]}</svg>;
};

export default function WhatsApp({ leads = [], onNav, addLead }) {
  const [me, setMe] = useState(null), [err, setErr] = useState("");
  const [tab, setTab] = useState(() => waTabFromUrl());   /* v213: the address decides the tab: /whatsapp = dashboard, /whatsapp/inbox … */
  const box = useRef(null);
  const [tpls, setTpls] = useState(null);
  const [draft, setDraft] = useState(null);
  /* v252: the "Connected" button opens a small menu — number, change number, sync with Meta, account */
  /* a contact handed from the Inbox to a new campaign */
  /* v257: one quiet retry — a single slow answer from the server should not show an error */
  const load = useCallback(() => wb("me").catch(() => new Promise((ok) => setTimeout(ok, 1500)).then(() => wb("me"))).then((r) => { setMe(r); setErr(""); return r; }).catch((e) => { setErr(e.message); setMe({ team: false, failed: true }); }), []);
  const loadTpls = useCallback((sync) => wb("tpls", sync ? { sync: 1 } : {}).then((r) => { setTpls(r.tpls); return r.tpls; }), []);
  useEffect(() => { load().then((r) => { if (r && r.team) loadTpls(false).then((t) => { if (r.connected && !t.length) loadTpls(true).catch(() => {}); }).catch(() => setTpls([])); }); }, [load, loadTpls]);
  const urlOf = (t) => urlForView("whatsapp").replace(/\/$/, "") + (t === "dashboard" ? "" : "/" + t);
  const go = (t) => { if (t === "agent") t = "ai-agent"; setTab(t); if (location.pathname !== urlOf(t)) history.pushState(null, "", urlOf(t) + location.search); };
  useEffect(() => { if (location.pathname !== urlOf(tab) && /\/whatsapp/.test(location.pathname + location.hash)) history.replaceState(null, "", urlOf(tab) + location.search); const f = () => setTab(waTabFromUrl()); window.addEventListener("popstate", f); return () => window.removeEventListener("popstate", f); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  /* v213: the WhatsApp area is exactly one screen high — no page scrolling */
  useLayoutEffect(() => {
    const el = box.current; if (!el) return undefined;
    const fit = () => { const host = el.parentElement, pb = host ? parseFloat(getComputedStyle(host).paddingBottom) || 0 : 0; const top = el.getBoundingClientRect().top + window.scrollY; const h = Math.max(560, window.innerHeight - top - Math.min(pb, 8) - 2); el.style.height = h + "px"; const over = document.documentElement.scrollHeight - window.innerHeight; if (over > 0 && h - over >= 560) el.style.height = h - over + "px"; };
    fit(); window.addEventListener("resize", fit); return () => window.removeEventListener("resize", fit);
  });

  /* v246: templates stay in sync with Meta by themselves — quietly every 45 s while you are on Templates / Campaigns / Follow-ups
     or while any template is waiting for approval, and whenever you come back to this tab */
  const pendingT = (tpls || []).some((t) => ["PENDING", "IN_APPEAL", "PENDING_DELETION"].includes(String(t.status).toUpperCase()));
  useEffect(() => {
    if (!me || !me.connected) return undefined;
    const want = pendingT || ["templates", "campaigns", "follow-ups"].includes(tab);
    const run = () => { if (!document.hidden) loadTpls(true).catch(() => {}); };
    if (["templates", "campaigns", "follow-ups"].includes(tab)) run();
    const t = want ? setInterval(run, 45000) : null;
    const vis = () => { if (!document.hidden && want) run(); };
    document.addEventListener("visibilitychange", vis);
    return () => { if (t) clearInterval(t); document.removeEventListener("visibilitychange", vis); };
  }, [me && me.connected, tab, pendingT, loadTpls]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!me) return <div className="wbz wbz-boot" ref={box}><WaLogo s={54} /><span>Opening WhatsApp…</span></div>;
  if (!me.team) {
    /* v211: say exactly why WhatsApp Business couldn't open (old server file on the VPS, or no PHP on localhost) */
    const why = !me.failed || /NO_ACCESS|only for the Crecapo team/i.test(err) ? null
      : /unknown action/i.test(err) ? <><b>The server on {location.host} is still running the OLD lb-server.php.</b> The new server files (<code>public/lb-server.php</code> and <code>public/lb-wa.php</code>) haven't reached it yet. Replace both files in your project, then <code>git add -A</code> → commit → <code>git push</code> → <code>lb-deploy</code>, and press Ctrl+Shift+R.</>
      : /didn't answer correctly|lb-server\.php was not found|Couldn't reach/i.test(err) ? <><b>{/^(localhost|127\.)/.test(location.hostname) ? "localhost has no PHP server" : "The PHP server didn't answer"}.</b> WhatsApp Business runs on your server (lb-server.php). {/^(localhost|127\.)/.test(location.hostname) ? "Test it on crecapo.tech/whatsapp after lb-deploy — on npm run dev the PHP files are not run." : "Run lb-deploy again; if it stays, send this message."}<small className="wbz-errd">{err}</small></>
      : <><b>WhatsApp Business couldn't open:</b> {err}</>;
    return <div className="wbz">{why ? <div className="wbz-err wbz-why"><span>{why}</span><button onClick={() => { setMe(null); load(); }}>Try again</button></div>
      : <div className="wbz-card wbz-only"><WaLogo s={48} /><h3>WhatsApp Business</h3><p className="wbz-sub">WhatsApp isn't switched on for your account. Ask your admin to tick <b>WhatsApp</b> in “What can they use?”.</p></div>}</div>;
  }

  const shared = { me, reloadMe: load, tpls: tpls || [], tplsLoaded: tpls !== null, loadTpls, go };
  const ini = String(me.me || "C").split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
  return (
    <div className="wbz" ref={box}>
      <header className="wbz-top">
        <div className="wbz-brand"><WaLogo s={40} /><div><b>WhatsApp Business</b><small>{me.connected ? `${me.vname || "Your number"} · ${me.display}` : "Official WhatsApp Cloud API"}</small></div></div>
        <div className="wbz-nav" role="tablist">
          {TABS.map(([t, l, ic]) => <button key={t} role="tab" aria-selected={tab === t} className={tab === t ? "on" : ""} onClick={() => go(t)}><TabIc n={ic} /><span>{l}</span></button>)}
        </div>
        <div className="wbz-right">
          {/* v253: one click → Account & connection (change number, sync, everything is there) */}
          <button className={"wbz-conn2 " + (me.connected ? (me.tok_bad ? "bad" : "ok") : "off")} onClick={() => go("connect")}>{me.connected ? (me.tok_bad ? <><i>!</i>Reconnect</> : <><i>✓</i><span className="wbz-cl">WhatsApp </span>Connected</>) : <><WaLogo s={20} />Connect WhatsApp</>}</button>
          <span className="wbz-av" title={me.me}>{ini || "C"}</span>
        </div>
      </header>
      {me.connected && me.tok_bad && <div className="wbz-tokbad"><b>Meta access changed</b> — the key Crecapo uses was changed or removed in Meta. Connect again to keep sending messages.<button onClick={() => go("connect")}>Connect again →</button></div>}
      <div className={"wbz-win t-" + tab}>
      <Suspense fallback={<div className="wbz-loading">Loading…</div>}>
        {tab === "dashboard" && <WaDash {...shared} leads={leads} onNav={onNav} />}
        {tab === "inbox" && <WaInbox {...shared} leads={leads} addLead={addLead} onCampaign={(c) => { setDraft(c); go("campaigns"); }} />}
        {tab === "flows" && <WaFlows {...shared} />}
        {tab === "templates" && <WaTemplates {...shared} />}
        {tab === "campaigns" && <WaCampaigns {...shared} leads={leads} draft={draft} clearDraft={() => setDraft(null)} />}
        {tab === "ai-agent" && <WaAgent {...shared} />}
        {tab === "follow-ups" && <WaFollowups {...shared} />}
        {tab === "connect" && <WaConnect {...shared} />}
        {tab === "scores" && <><WaReports /><WaScores go={go} /></>}
      </Suspense>
      </div>
    </div>
  );
}
