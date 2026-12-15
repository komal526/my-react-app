// v213 — WhatsApp dashboard (crecapo.tech/whatsapp): account + scan QR, 4 rings, shortcuts, AI chat buddy, lead follow-up funnel.
// Fits one screen — nothing scrolls.
import { useEffect, useMemo, useState } from "react";
import { wb, qrSvgPath, QUALITY, LIMITS, k as kfmt } from "./waKit.js";
import { BotFace } from "./waIcons.jsx";   /* v248: a clean green face instead of the red robot */

const LIMIT_TXT = { TIER_50: ["50", "24 hours"], TIER_250: ["250", "24 hours"], TIER_1K: ["1K", "24 hours"], TIER_10K: ["10K", "24 hours"], TIER_100K: ["100K", "24 hours"], TIER_UNLIMITED: ["Unlimited", ""] };
const I = ({ n, s = 20 }) => {
  const P = {
    edit: <path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4" />, chat: <path d="M4 5h16v11H9l-5 4z" />, send: <path d="M21 3 3 11l7 3 3 7z M10 14l11-11" />, users: <><circle cx="9" cy="8" r="3.2" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" /><circle cx="17" cy="9" r="2.5" /><path d="M16 14c2.8 0 5 2.2 5 5" /></>,
    bot: <><rect x="4" y="8" width="16" height="11" rx="3" /><path d="M12 4v4M8.5 13h.01M15.5 13h.01M9 16h6" /></>, mail: <><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m3 7 9 6 9-6" /></>,
    doc: <><path d="M6 3h8l4 4v14H6z" /><path d="M14 3v4h4M9 12h6M9 16h6" /></>, mega: <path d="M4 10v4h3l6 4V6L7 10zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" />, funnel: <path d="M4 5h16l-6 7.5V19l-4 1.5v-8z" />, flow: <><rect x="3" y="4" width="7" height="5" rx="1.5" /><rect x="14" y="15" width="7" height="5" rx="1.5" /><path d="M6.5 9v3.5a2 2 0 0 0 2 2h6M12 12l2.5 2.5L12 17" /></>, plus: <path d="M12 5v14M5 12h14" />,
    copy: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" /></>, dl: <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />, gear: <><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" /></>,
    arrow: <path d="M5 12h14M13 6l6 6-6 6" />, user: <><circle cx="12" cy="8" r="3.5" /><path d="M5 20c0-3.9 3.1-7 7-7s7 3.1 7 7" /></>, star: <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />,
    cal: <><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M8 3v4M16 3v4M4 10h16" /></>, check: <><circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" /></>, flame: <path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-7 1.5 1 2 2 3 4 .5-2 0-4 0-7z" />, sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5" /></>, snow: <path d="M12 2v20M4 7l16 10M20 7 4 17M9 3l3 2 3-2M9 21l3-2 3 2" />,
  };
  return <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[n]}</svg>;
};

/* a ring with a value inside and a small dot that travels around it */
function Ring({ label, value, pct, trend, icon, color, title }) {
  const R = 41, C = 2 * Math.PI * R, p = Math.max(0.04, Math.min(0.97, pct || 0)), ang = (p * 360 - 90) * Math.PI / 180;
  return (
    <div className="wbd-ring" title={title}>
      <small>{label}</small>
      <div className="wbd-rg">
        <svg viewBox="0 0 100 100"><defs><linearGradient id={"g" + icon} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={color[0]} /><stop offset="1" stopColor={color[1]} /></linearGradient></defs>
          <circle cx="50" cy="50" r={R} fill="none" stroke={color[0] + "1f"} strokeWidth="6" />
          <circle className="wbd-arc" cx="50" cy="50" r={R} fill="none" stroke={`url(#g${icon})`} strokeWidth="6" strokeLinecap="round" strokeDasharray={`${C * p} ${C}`} transform="rotate(-90 50 50)" />
          <circle cx={50 + R * Math.cos(ang)} cy={50 + R * Math.sin(ang)} r="2.3" fill="#fff" stroke={color[1]} strokeWidth="1.6" />
          <g className="wbd-orbit"><circle cx="50" cy="1.5" r="2.4" fill={color[1]} opacity=".85" /></g>
        </svg>
        <div className="wbd-rv"><i style={{ background: `linear-gradient(135deg, ${color[0]}, ${color[1]})` }}><I n={icon} s={14} /></i><b>{value.toLocaleString("en-IN")}</b></div>
      </div>
      <span className={"wbd-tr" + (trend < 0 ? " dn" : "")}>{trend < 0 ? "↘" : "↗"} {trend > 0 ? "+" : ""}{trend}%</span>
    </div>
  );
}

/* a friendly robot with a headset (AI Chat Buddy) */
const Robot = () => (
  <svg viewBox="0 0 120 120" aria-hidden="true">
    <defs>
      <radialGradient id="rbBg" cx="50%" cy="40%" r="60%"><stop offset="0" stopColor="#f3fdf7" /><stop offset="1" stopColor="#d9f4e4" /></radialGradient>
      <linearGradient id="rbBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3fd282" /><stop offset="1" stopColor="#14945a" /></linearGradient>
      <linearGradient id="rbHead" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#d3f3e0" /></linearGradient>
      <linearGradient id="rbVisor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#174d3a" /><stop offset="1" stopColor="#0a2f23" /></linearGradient>
    </defs>
    <circle cx="60" cy="60" r="58" fill="url(#rbBg)" />
    <path d="M24 120c3-22 17-33 36-33s33 11 36 33z" fill="url(#rbBody)" />
    <path d="M44 92c5 4 10 6 16 6s11-2 16-6" stroke="#0f7a48" strokeWidth="2" fill="none" opacity=".5" />
    <circle cx="60" cy="106" r="9" fill="#fff" /><path d="M55.5 104.5a5 5 0 1 1 2 5.2l-3 .8.8-2.8z" fill="#25d366" />
    <rect x="57.5" y="14" width="5" height="12" rx="2.5" fill="#0f7a48" /><circle cx="60" cy="13" r="5.5" fill="#3fd282" className="wbd-ant" /><circle cx="58.5" cy="11.5" r="1.6" fill="#fff" opacity=".8" />
    <rect x="28" y="25" width="64" height="56" rx="22" fill="url(#rbHead)" stroke="#bde9cf" strokeWidth="1.5" />
    <rect x="36" y="35" width="48" height="33" rx="15" fill="url(#rbVisor)" />
    <path d="M41 40q8-3 16-1" stroke="#fff" strokeWidth="2" opacity=".18" strokeLinecap="round" fill="none" />
    <ellipse className="wbd-eye" cx="50" cy="51" rx="5" ry="6" fill="#5ef0a0" /><ellipse className="wbd-eye" cx="70" cy="51" rx="5" ry="6" fill="#5ef0a0" />
    <circle cx="51.5" cy="49" r="1.6" fill="#fff" /><circle cx="71.5" cy="49" r="1.6" fill="#fff" />
    <path d="M54 60.5q6 4.5 12 0" stroke="#5ef0a0" strokeWidth="2.6" fill="none" strokeLinecap="round" />
    <circle cx="40" cy="70" r="3" fill="#ffb4b4" opacity=".55" /><circle cx="80" cy="70" r="3" fill="#ffb4b4" opacity=".55" />
    <path d="M25 52a35 35 0 0 1 70 0" stroke="#0f5c43" strokeWidth="4.5" fill="none" strokeLinecap="round" />
    <rect x="18" y="45" width="12" height="22" rx="6" fill="#0f5c43" /><rect x="90" y="45" width="12" height="22" rx="6" fill="#0f5c43" />
    <path d="M96 66q1 15-18 17" stroke="#0f5c43" strokeWidth="3" fill="none" strokeLinecap="round" /><circle cx="76" cy="83" r="4" fill="#0f5c43" /><circle cx="76" cy="83" r="1.6" fill="#5ef0a0" />
  </svg>
);


const STAGES = [["New Lead", "user"], ["Contacted", "chat"], ["Interested", "star"], ["Follow-up", "cal"], ["Converted", "check"]];
const rankOf = (l) => (l.status === "won" ? 4 : l.status === "qualified" ? (l.fu || (l.fuLog && l.fuLog.length) ? 3 : 2) : l.status === "contacted" || l.status === "lost" ? 1 : 0);

export default function WaDash({ me, go, leads = [], onNav }) {
  const [d, setD] = useState(null), [copied, setCopied] = useState(false)
  useEffect(() => { const ld = () => wb("dash").then((r) => setD(r.d)).catch(() => setD((x) => x || {})); ld(); const t = setInterval(() => { if (!document.hidden) ld(); }, 20000); return () => clearInterval(t); }, []);
  const x = d || {};
  /* v251: quality, daily limit and number come fresh from Meta (synced on open, at most every 10 min; ↻ forces it) */
  const [sy, setSy] = useState(null), [syBusy, setSyBusy] = useState(false), [phones, setPhones] = useState(null), [phErr, setPhErr] = useState("");
  const sync = (force) => { if (!me.connected) return; setSyBusy(true); wb("refresh", force ? { force: 1 } : {}).then((r) => setSy(r)).catch(() => {}).finally(() => setSyBusy(false)); };
  useEffect(() => { sync(false); }, [me.connected]); // eslint-disable-line react-hooks/exhaustive-deps
  const openPhones = () => { setPhErr(""); setPhones([]); wb("phones").then((r) => setPhones(r.phones || [])).catch((e) => { setPhErr(e.message); }); };
  const pickPhone = async (id) => { setPhErr(""); try { await wb("phone_pick", { id }); window.location.reload(); } catch (e) { setPhErr(e.message); } };
  me = { ...me, ...(sy && sy.quality !== undefined ? { quality: sy.quality, limit: sy.limit } : {}), ...(sy && sy.display ? { display: sy.display } : {}) };
  const digits = String(me.display || "").replace(/\D/g, "");
  const qr = useMemo(() => qrSvgPath(digits ? "https://wa.me/" + digits : "https://crecapo.tech"), [digits]);
  const [ql, qc] = QUALITY[me.quality] || QUALITY.UNKNOWN;
  const lim = LIMIT_TXT[me.limit] || [me.limit || "—", ""];
  const ago = (t) => { if (!t) return "Not yet"; const s = Date.now() / 1000 - t; return s < 90 ? "Just now" : s < 3600 ? Math.round(s / 60) + " min ago" : s < 86400 ? Math.round(s / 3600) + " h ago" : new Date(t * 1000).toLocaleDateString(); };
  const dlQr = () => { const n = qr.n, s = 12, cv = document.createElement("canvas"); cv.width = cv.height = n * s; const g = cv.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, n * s, n * s); g.fillStyle = "#111"; qr.d.split("M").filter(Boolean).forEach((p) => { const [a, b] = p.split(/[ h]/).map(Number); g.fillRect(a * s, b * s, s, s); }); const el = document.createElement("a"); el.href = cv.toDataURL("image/png"); el.download = "whatsapp-qr-" + digits + ".png"; el.click(); };

  /* lead follow-up funnel from Leads CRM */
  const fun = useMemo(() => {
    const n = STAGES.map((_, i) => leads.filter((l) => rankOf(l) >= i).length);
    const moved = n.map((v, i) => (i === 0 ? null : n[i - 1] ? Math.round((v / n[i - 1]) * 1000) / 10 : 0));
    let worst = 1; moved.forEach((m, i) => { if (i > 0 && m !== null && m < moved[worst]) worst = i; });
    return { n, moved, worst, conv: n[0] ? Math.round((n[4] / n[0]) * 1000) / 10 : 0 };
  }, [leads]);
  const hw = (x.hot || 0) + (x.warm || 0) + (x.cold || 0) || 1;
  const pc = (v) => Math.round(((v || 0) / hw) * 100);
  const total = x.total || 0;

  const cards = [["inbox", "mail", "Inbox", "Manage & reply to conversations", x.unread], ["templates", "doc", "Templates", "Create & manage templates", 0], ["campaigns", "mega", "Campaigns", "Broadcast to your audience", 0], ["ai-agent", "bot", "AI Chat Buddy", "Auto-replies, follow-ups & lead scores", 0], ["flows", "flow", "Chat Flows", "Buttons, questions & auto-replies", 0], ["follow-ups", "cal", "Follow-ups", "Day-wise WhatsApp follow-up plans", 0]];

  return (
    <div className="wbd">
      {phones && <div className="wbz-modal" onMouseDown={(e) => e.target === e.currentTarget && setPhones(null)}><div className="wbz-dlg wbd-phd">
        <h3>Your WhatsApp numbers</h3><p className="wbz-sub">Pick the number this inbox uses. To add a brand-new number, open <b>Manage</b> → Connect again and add it in Meta's pop-up.</p>
        {phErr && <div className="wbi-err">{phErr}</div>}
        {!phErr && !phones.length && <p className="wbz-sub">Loading from Meta…</p>}
        <div className="wbd-phl">{phones.map((p) => <button key={p.id} className={p.on ? "on" : ""} disabled={p.on} onClick={() => pickPhone(p.id)}><b>{p.num}</b><small>{p.name || "—"}{p.q ? " · quality " + ((QUALITY[p.q] || [p.q])[0]) : ""}</small><em>{p.on ? "In use" : "Use this"}</em></button>)}</div>
        <div className="wbz-row"><button className="wbz-btn ghost" onClick={() => setPhones(null)}>Close</button></div>
      </div></div>}
      {/* ---- row 1: account + rings ---- */}
      <div className="wbd-acc">
        <div className="wbd-qrside">
          <div className={"wbd-qp" + (me.connected ? "" : " off")}>
            <div className="wbd-qr">
              <i className="c1" /><i className="c2" /><i className="c3" /><i className="c4" />
              <svg viewBox={`0 0 ${qr.n} ${qr.n}`} shapeRendering="crispEdges"><rect width={qr.n} height={qr.n} fill="#fff" /><path d={qr.d} fill="#13251c" /></svg>
              <span className="wbd-qr-logo"><I n="chat" s={13} /></span>
              <span className="wbd-scan" />
            </div>
          </div>
          <div className="wbd-qrbtn">
            <button className="wbd-b dark" onClick={() => go("connect")}><I n="gear" s={15} />{me.connected ? "Manage" : "Connect"}</button>
            <button className="wbd-b soft" disabled={!me.connected} onClick={dlQr}><I n="dl" s={15} /><span className="wbd-long">Download </span>QR</button>
          </div>
        </div>
        <div className="wbd-accinfo">
          <div className="wbd-acch"><span className="wbd-wa"><I n="chat" s={22} />{me.connected && <em>✓</em>}</span><div><b>WhatsApp Account</b><small>{me.connected ? (me.vname || "Business") + " · Business API" : "Not connected yet"}</small></div>
            <span className={"wbd-pill " + (me.connected ? "ok" : "off")}>{me.connected ? "Connected" : "Not connected"}</span></div>
          <div className="wbd-tiles">
            <div><small>Phone number</small><b>{me.display || "—"}</b>{me.connected && <button className="wbd-cp wbd-chg" title="Use another number from your WhatsApp account" onClick={openPhones}><I n="edit" s={13} /></button>}{me.connected && <button className="wbd-cp" title="Copy" onClick={() => navigator.clipboard.writeText(me.display).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1200); })}>{copied ? "✓" : <I n="copy" s={14} />}</button>}</div>
            <div title="From Meta: High = customers rarely block or report you. Medium / Low = more blocks or reports — send fewer, more wanted messages."><small>Quality rating</small><b className={"q-" + qc}>{me.connected ? ql : "—"}{me.connected && <span className="wbd-bars"><i /><i /><i /></span>}</b></div>
            <div title="How many NEW people you can start chats with in 24 hours. Meta raises it step by step (250 → 1K → 10K → 100K → unlimited) when you message many people and quality stays High. Replies to people who wrote to you are never limited."><small>Messaging limit</small><b>{me.connected ? <>{lim[0]}{lim[1] && <em> / {lim[1]}</em>}</> : "—"}</b></div>
            <div><small>Last synced</small><b>{me.connected ? <>{ago((sy && sy.synced_at) || x.synced || me.last_hook)}<button className={"wbd-sync" + (syBusy ? " spin" : "")} title="Sync with Meta now" onClick={() => sync(true)}>↻</button></> : "—"}</b></div>
          </div>
        </div>
      </div>
      <Ring label="Conversations" icon="chat" value={total} pct={total ? (x.answered || 0) / total : 0} trend={x.convT || 0} color={["#5ee08a", "#16a34a"]} title="Ring: share of chats you have answered" />
      <Ring label="Messages" icon="send" value={x.msgs || 0} pct={x.out30 ? (x.read30 || 0) / x.out30 : 0} trend={x.msgsT || 0} color={["#34d1b6", "#0f766e"]} title="Last 30 days · ring: share of your messages that were read" />
      <Ring label="Active contacts" icon="users" value={x.active || 0} pct={total ? (x.active || 0) / total : 0} trend={x.activeT || 0} color={["#7cc8ff", "#2b8ae6"]} title="Wrote to you in the last 30 days" />
      <Ring label="AI chats" icon="bot" value={x.ai || 0} pct={total ? (x.ai || 0) / total : 0} trend={x.aiT || 0} color={["#34c77b", "#0b6b45"]} title="Chats the AI agent answered" />

      {/* ---- row 2: shortcuts ---- */}
      <div className="wbd-cards">
        {cards.map(([t, ic, h, p, badge], ci) => (
          <button key={t} className="wbd-card" style={{ "--i": ci, "--n": cards.length }} onClick={() => go(t)}>
            <span className="wbd-ci"><I n={ic} s={22} />{badge ? <em>{badge}</em> : null}</span>
            <b>{h}</b><small>{p}</small>
            <span className="wbd-go"><I n="arrow" s={17} /></span>
          </button>
        ))}
      </div>

      {/* ---- row 3: AI chat buddy + funnel ---- */}
      <div className="wbd-buddy">
        <div className="wbd-h"><span className="wbd-hi"><I n="bot" s={18} /></span><div><b>AI Chat Buddy</b><small>{total.toLocaleString("en-IN")} leads scored by AI on intent and engagement</small></div><span className="wbd-chip">{x.ai || 0} chats handled ✓</span><button className="wbd-lsbtn" onClick={() => go("scores")} title="Every chat ranked by lead score (1–10)">Lead scores →</button></div>
        <div className="wbd-bb">
          <div className="wbd-bot">
            <svg className="wbd-bot-ring" viewBox="0 0 140 140">
              <circle cx="70" cy="70" r="63" fill="none" stroke="#f1ede4" strokeWidth="9" />
              {(() => { const C = 2 * Math.PI * 63; let at = 0; return [["hot", "#e5532b"], ["warm", "#e8a317"], ["cold", "#3b82f6"]].map(([key, col]) => { const f = (x[key] || 0) / hw, len = Math.max(0, C * f - (f > 0 && f < 1 ? 8 : 0)); const el = f > 0 ? <circle key={key} cx="70" cy="70" r="63" fill="none" stroke={col} strokeWidth="9" strokeLinecap="round" strokeDasharray={`${len} ${C}`} strokeDashoffset={-C * at} transform="rotate(-90 70 70)" /> : null; at += f; return el; }); })()}
            </svg>
            <span className="wbd-rb"><BotFace s={92} /></span>
          </div>
          <div className="wbd-heat">
            {[["Hot · 8–10", "hot", "flame", "#e5532b", "Lead score 8–10: ready to buy (asked price, demo, booking)"], ["Warm · 4–7", "warm", "sun", "#e8a317", "Lead score 4–7: interested, still deciding"], ["Cold · 1–3", "cold", "snow", "#3b82f6", "Lead score 1–3: quiet or not interested"]].map(([l, key, ic, col, tip]) => (
              <div key={key} title={tip}><span className="wbd-hic" style={{ color: col, background: col + "18" }}><I n={ic} s={15} /></span><b>{l}</b><strong>{x[key] || 0}</strong><em style={{ color: col, background: col + "18" }}>{pc(x[key])}%</em><i><s style={{ width: pc(x[key]) + "%", background: col }} /></i></div>
            ))}
          </div>
        </div>
      </div>
      <div className="wbd-fun">
        <div className="wbd-h"><span className="wbd-hi"><I n="funnel" s={18} /></span><div><b>Lead Follow-up Funnel</b><small>{fun.n[0] ? <><em>Biggest drop:</em> {STAGES[fun.worst - 1][0]} → {STAGES[fun.worst][0]}, only {fun.moved[fun.worst]}% move on</> : "Leads from your forms appear here"}</small></div><span className="wbd-conv"><b>{fun.conv}%</b><small>Overall<br />conversion</small></span></div>
        <div className="wbd-stg">{STAGES.map(([l, ic]) => <span key={l}><i><I n={ic} s={14} /></i>{l}</span>)}</div>
        <div className="wbd-shape">
          <svg viewBox="0 0 500 100" preserveAspectRatio="none" aria-hidden="true">
            <defs>{["#cdf4dc", "#95e6b6", "#3fd681", "#16a57f", "#0b5e46"].map((c, i) => <linearGradient key={i} id={"fz" + i} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c} stopOpacity=".88" /><stop offset=".5" stopColor={c} /><stop offset="1" stopColor={c} stopOpacity=".9" /></linearGradient>)}</defs>
            {(() => { /* one smooth outline (gentle waves between stages), cut into 5 coloured parts */
              const K = [0, 4, 10, 18, 22, 23], top = (x) => { const i = Math.min(4, Math.floor(x / 100)), u = (x - i * 100) / 100; return K[i] + (K[i + 1] - K[i]) * (1 - Math.cos(Math.PI * u)) / 2; };
              return [0, 1, 2, 3, 4].map((i) => { const pts = []; for (let x = i * 100; x <= i * 100 + 100; x += 4) pts.push([x, top(x)]); const up = pts.map(([x, y]) => `${x},${y.toFixed(2)}`).join(" L"), dn = pts.slice().reverse().map(([x, y]) => `${x},${(100 - y).toFixed(2)}`).join(" L");
                return <path key={i} fill={`url(#fz${i})`} d={`M${up} L${dn} Z`} />; }); })()}
          </svg>
          {fun.n.map((v, i) => <div key={i} className={"s" + i}><b>{v.toLocaleString("en-IN")}</b><small>{fun.n[0] ? Math.round((v / fun.n[0]) * 1000) / 10 : 0}% of leads</small></div>)}
        </div>
        <div className="wbd-mv">{fun.moved.map((m, i) => <span key={i} className={i === fun.worst && i > 0 ? "bad" : ""}>{i === 0 ? "Start" : `${i === fun.worst ? "↓" : "→"} ${m}% moved on`}</span>)}</div>
      </div>
    </div>
  );
}
