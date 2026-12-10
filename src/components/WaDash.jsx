// v213 — WhatsApp dashboard (crecapo.tech/whatsapp): account + scan QR, 4 rings, shortcuts, AI chat buddy, lead follow-up funnel.
// Fits one screen — nothing scrolls.
import { useEffect, useMemo, useState } from "react";
import { wb, qrSvgPath, QUALITY, LIMITS, k as kfmt } from "./waKit.js";

const LIMIT_TXT = { TIER_50: ["50", "24 hours"], TIER_250: ["250", "24 hours"], TIER_1K: ["1K", "24 hours"], TIER_10K: ["10K", "24 hours"], TIER_100K: ["100K", "24 hours"], TIER_UNLIMITED: ["Unlimited", ""] };
const I = ({ n, s = 20 }) => {
  const P = {
    chat: <path d="M4 5h16v11H9l-5 4z" />, send: <path d="M21 3 3 11l7 3 3 7z M10 14l11-11" />, users: <><circle cx="9" cy="8" r="3.2" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" /><circle cx="17" cy="9" r="2.5" /><path d="M16 14c2.8 0 5 2.2 5 5" /></>,
    bot: <><rect x="4" y="8" width="16" height="11" rx="3" /><path d="M12 4v4M8.5 13h.01M15.5 13h.01M9 16h6" /></>, mail: <><rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m3 7 9 6 9-6" /></>,
    doc: <><path d="M6 3h8l4 4v14H6z" /><path d="M14 3v4h4M9 12h6M9 16h6" /></>, mega: <path d="M4 10v4h3l6 4V6L7 10zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" />, funnel: <path d="M4 5h16l-6 7.5V19l-4 1.5v-8z" />,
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
          <circle cx="50" cy="50" r={R} fill="none" stroke={color[0] + "26"} strokeWidth="8" />
          <circle className="wbd-arc" cx="50" cy="50" r={R} fill="none" stroke={`url(#g${icon})`} strokeWidth="8" strokeLinecap="round" strokeDasharray={`${C * p} ${C}`} transform="rotate(-90 50 50)" />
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
    <circle cx="60" cy="60" r="56" fill="#e9f8ef" />
    <path d="M30 112c2-20 14-30 30-30s28 10 30 30" fill="#2fbf71" /><path d="M48 90h24v8a12 12 0 0 1-24 0z" fill="#e9f8ef" opacity=".55" />
    <rect x="58" y="20" width="4" height="10" rx="2" fill="#0b5e46" /><circle cx="60" cy="18" r="4.5" fill="#2fbf71" />
    <rect x="32" y="30" width="56" height="46" rx="18" fill="#2fbf71" /><rect x="39" y="38" width="42" height="30" rx="12" fill="#0f3d2e" />
    <ellipse cx="51" cy="52" rx="4.5" ry="5.5" fill="#5ef0a0" className="wbd-eye" /><ellipse cx="69" cy="52" rx="4.5" ry="5.5" fill="#5ef0a0" className="wbd-eye" />
    <path d="M53 61q7 5 14 0" stroke="#5ef0a0" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    <path d="M28 54a32 32 0 0 1 64 0" stroke="#0b5e46" strokeWidth="4" fill="none" /><rect x="22" y="48" width="10" height="18" rx="5" fill="#0b5e46" /><rect x="88" y="48" width="10" height="18" rx="5" fill="#0b5e46" />
    <path d="M93 66q0 14-16 16" stroke="#0b5e46" strokeWidth="3" fill="none" /><circle cx="76" cy="82" r="3.5" fill="#0b5e46" />
    <circle cx="60" cy="97" r="7" fill="#fff" /><path d="M57 97.5l2 2 4-4.5" stroke="#2fbf71" strokeWidth="2" fill="none" strokeLinecap="round" />
  </svg>
);

const STAGES = [["New Lead", "user"], ["Contacted", "chat"], ["Interested", "star"], ["Follow-up", "cal"], ["Converted", "check"]];
const rankOf = (l) => (l.status === "won" ? 4 : l.status === "qualified" ? (l.fu || (l.fuLog && l.fuLog.length) ? 3 : 2) : l.status === "contacted" || l.status === "lost" ? 1 : 0);

export default function WaDash({ me, go, leads = [], onNav }) {
  const [d, setD] = useState(null), [copied, setCopied] = useState(false);
  useEffect(() => { const ld = () => wb("dash").then((r) => setD(r.d)).catch(() => setD((x) => x || {})); ld(); const t = setInterval(() => { if (!document.hidden) ld(); }, 20000); return () => clearInterval(t); }, []);
  const x = d || {};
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

  const cards = [["inbox", "mail", "Inbox", "Reply to customer chats", x.unread], ["templates", "doc", "Templates", "Create & manage templates", 0], ["campaigns", "mega", "Campaigns", "Broadcast to your audience", 0], ["ai-agent", "bot", "AI Agent", "Automatic replies with AI", 0], ["funnel", "funnel", "Follow-up Funnel", "Nurture leads to conversion", 0]];

  return (
    <div className="wbd">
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
            {!me.connected && <button className="wbd-qr-cta" onClick={() => go("connect")}>Connect to get your QR</button>}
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
            <div><small>Phone number</small><b>{me.display || "—"}</b>{me.connected && <button className="wbd-cp" title="Copy" onClick={() => navigator.clipboard.writeText(me.display).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1200); })}>{copied ? "✓" : <I n="copy" s={14} />}</button>}</div>
            <div><small>Quality rating</small><b className={"q-" + qc}>{me.connected ? ql : "—"}{me.connected && <span className="wbd-bars"><i /><i /><i /></span>}</b></div>
            <div><small>Messaging limit</small><b>{me.connected ? <>{lim[0]}{lim[1] && <em> / {lim[1]}</em>}</> : "—"}</b></div>
            <div><small>Last synced</small><b>{me.connected ? <>{ago(x.synced || me.last_hook)}{x.synced ? <em className="tick"> ✓</em> : null}</> : "—"}</b></div>
          </div>
        </div>
      </div>
      <Ring label="Conversations" icon="chat" value={total} pct={total ? (x.answered || 0) / total : 0} trend={x.convT || 0} color={["#5ee08a", "#16a34a"]} title="Ring: share of chats you have answered" />
      <Ring label="Messages" icon="send" value={x.msgs || 0} pct={x.out30 ? (x.read30 || 0) / x.out30 : 0} trend={x.msgsT || 0} color={["#34d1b6", "#0f766e"]} title="Last 30 days · ring: share of your messages that were read" />
      <Ring label="Active contacts" icon="users" value={x.active || 0} pct={total ? (x.active || 0) / total : 0} trend={x.activeT || 0} color={["#7cc8ff", "#2b8ae6"]} title="Wrote to you in the last 30 days" />
      <Ring label="AI conversations" icon="bot" value={x.ai || 0} pct={total ? (x.ai || 0) / total : 0} trend={x.aiT || 0} color={["#34c77b", "#0b6b45"]} title="Chats the AI agent answered" />

      {/* ---- row 2: shortcuts ---- */}
      <div className="wbd-cards">
        {cards.map(([t, ic, h, p, badge]) => (
          <button key={t} className="wbd-card" onClick={() => (t === "funnel" ? onNav && onNav("followups") : go(t))}>
            <span className="wbd-ci"><I n={ic} s={22} />{badge ? <em>{badge}</em> : null}</span>
            <b>{h}</b><small>{p}</small>
            <span className="wbd-go"><I n="arrow" s={17} /></span>
          </button>
        ))}
      </div>

      {/* ---- row 3: AI chat buddy + funnel ---- */}
      <div className="wbd-buddy">
        <div className="wbd-h"><span className="wbd-hi"><I n="bot" s={18} /></span><div><b>AI Chat Buddy</b><small>{total.toLocaleString("en-IN")} chats scored by AI on intent and engagement</small></div><span className="wbd-chip">{x.ai || 0} chats handled ✓</span></div>
        <div className="wbd-bb">
          <div className="wbd-bot">
            <svg className="wbd-bot-ring" viewBox="0 0 140 140">
              <circle cx="70" cy="70" r="63" fill="none" stroke="#f1ede4" strokeWidth="9" />
              {(() => { const C = 2 * Math.PI * 63; let at = 0; return [["hot", "#e5532b"], ["warm", "#e8a317"], ["cold", "#3b82f6"]].map(([key, col]) => { const f = (x[key] || 0) / hw, len = Math.max(0, C * f - (f > 0 && f < 1 ? 8 : 0)); const el = f > 0 ? <circle key={key} cx="70" cy="70" r="63" fill="none" stroke={col} strokeWidth="9" strokeLinecap="round" strokeDasharray={`${len} ${C}`} strokeDashoffset={-C * at} transform="rotate(-90 70 70)" /> : null; at += f; return el; }); })()}
            </svg>
            <span><Robot /></span>
          </div>
          <div className="wbd-heat">
            {[["Hot leads", "hot", "flame", "#e5532b", "Wrote in the last 2 days and asked about price / demo"], ["Warm leads", "warm", "sun", "#e8a317", "Wrote in the last 7 days"], ["Cold leads", "cold", "snow", "#3b82f6", "Quiet for over a week"]].map(([l, key, ic, col, tip]) => (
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
            {(() => { const T = [0, 5, 11, 19, 23, 25]; const col = ["#c6f1d6", "#8be2ae", "#35d07a", "#139d79", "#0b5e46"]; return col.map((c, i) => { const x0 = i * 100, x1 = x0 + 100, t0 = T[i], t1 = T[i + 1];
              return <path key={i} fill={c} d={`M${x0} ${t0} C${x0 + 50} ${t0} ${x1 - 50} ${t1} ${x1} ${t1} L${x1} ${100 - t1} C${x1 - 50} ${100 - t1} ${x0 + 50} ${100 - t0} ${x0} ${100 - t0} Z`} />; }); })()}
          </svg>
          {fun.n.map((v, i) => <div key={i} className={"s" + i}><b>{v.toLocaleString("en-IN")}</b><small>{fun.n[0] ? Math.round((v / fun.n[0]) * 1000) / 10 : 0}% of leads</small></div>)}
        </div>
        <div className="wbd-mv">{fun.moved.map((m, i) => <span key={i} className={i === fun.worst && i > 0 ? "bad" : ""}>{i === 0 ? "Start" : `${i === fun.worst ? "↓" : "→"} ${m}% moved on`}</span>)}</div>
      </div>
    </div>
  );
}
