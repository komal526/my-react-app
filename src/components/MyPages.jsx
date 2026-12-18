// LaunchBuilder v48 — MyPages.jsx (Dashboard · Websites · Landing pages)
import { useEffect, useMemo, useRef, useState, lazy, Suspense } from "react";
import { Thumb } from "./parts.jsx";
import { tplTabUrl, PhoneFrame, layoutWidth } from "./Rail.jsx";
import { createPortal } from "react-dom";
import JourneyTest from "./JourneyTest.jsx";
import { finalize } from "./tools.js";
import Robot from "./Robot.jsx";
import { Icon } from "./icons.jsx";
import { liveAddr, domainState, subsCache, subList, LIMIT, projLimit, limitText, FILE_TEMPLATES, FEATURED_TPL, shownFileTemplates, siteTemplates, longThumb, fuDue, aiAvailable, askAI, tplUrl } from "../lib.js";
import { metrics, consult, areaName } from "./insights.js";
import { BRAND } from "../brand.js";
const Legal = lazy(() => import("./Legal.jsx"));
const BASE = import.meta.env.BASE_URL || "/";
const tplImg = (p) => { const t = FILE_TEMPLATES.find((x) => x.key === p.tpl || x.name === p.name); return t && t.thumb ? BASE + t.thumb : ""; };

const DAY = 864e5;
/* numbers that count up when the dashboard opens */
function CountUp({ to = 0, ms = 900 }) {
  const [v, setV] = useState(0), raf = useRef(0);
  useEffect(() => {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setV(to); return; }
    const t0 = performance.now(); cancelAnimationFrame(raf.current);
    const step = (t) => { const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3); setV(Math.round(to * e)); if (k < 1) raf.current = requestAnimationFrame(step); };
    raf.current = requestAnimationFrame(step); return () => cancelAnimationFrame(raf.current);
  }, [to, ms]);
  return <>{v.toLocaleString("en-IN")}</>;
}
const pct = (now, prev) => (prev ? Math.round(((now - prev) / prev) * 100) : now ? 100 : 0);
const Trend = ({ v }) => (v ? <em className={"db-trend" + (v < 0 ? " down" : "")}>{v > 0 ? "↑" : "↓"} {Math.abs(v)}%</em> : <em className="db-trend flat">—</em>);

/* small dependency-free line chart (views + leads, last 7 days) */
function LineChart({ days }) {
  /* the chart fills its card: it is drawn at the card's real size, so there is no empty space under it */
  const box = useRef(null), [sz, setSz] = useState({ w: 560, h: 200 });
  useEffect(() => { const el = box.current; if (!el || !window.ResizeObserver) return; const ro = new ResizeObserver(() => setSz({ w: Math.max(260, Math.round(el.clientWidth)), h: Math.max(170, Math.round(el.clientHeight)) })); ro.observe(el); return () => ro.disconnect(); }, []);
  const W = sz.w, H = sz.h, P = { l: 34, r: 14, t: 16, b: 26 };
  const max = Math.max(4, ...days.map((d) => Math.max(d.views, d.leads)));
  const nice = Math.ceil(max / 4) * 4, x = (i) => P.l + (i * (W - P.l - P.r)) / (days.length - 1), y = (v) => H - P.b - (v / nice) * (H - P.t - P.b);
  const path = (k) => days.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d[k]).toFixed(1)}`).join(" ");
  const area = `${path("views")} L${x(days.length - 1)},${H - P.b} L${x(0)},${H - P.b} Z`, last = days[days.length - 1];
  return (
    <div ref={box} className="db-chartw"><svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="db-chart" role="img" aria-label="Views and leads, last 7 days">
      <defs><linearGradient id="dbv" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7c4dff" stopOpacity=".28" /><stop offset="1" stopColor="#7c4dff" stopOpacity="0" /></linearGradient></defs>
      {[0, 1, 2, 3, 4].map((i) => { const v = (nice / 4) * i; return <g key={i}><line x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} className="db-grid" /><text x={P.l - 8} y={y(v) + 4} textAnchor="end" className="db-ax">{v >= 1000 ? (v / 1000).toFixed(v % 1000 ? 1 : 0) + "K" : v}</text></g>; })}
      {days.map((d, i) => <text key={i} x={x(i)} y={H - 6} textAnchor="middle" className="db-ax">{d.label}</text>)}
      <path d={area} fill="url(#dbv)" className="db-area" /><path d={path("views")} className="db-lv" /><path d={path("leads")} className="db-ll" />
      <circle cx={x(days.length - 1)} cy={y(last.views)} r="5" className="db-ping" /><circle cx={x(days.length - 1)} cy={y(last.leads)} r="5" className="db-ping l" />
      {days.map((d, i) => <g key={i}><circle cx={x(i)} cy={y(d.views)} r="3.6" className="db-pv" /><circle cx={x(i)} cy={y(d.leads)} r="3.2" className="db-pl" /></g>)}
      <g transform={`translate(${x(days.length - 1) - 44},${Math.max(4, y(last.views) - 30)})`}><rect width="52" height="22" rx="7" className="db-tagv" /><text x="26" y="15" textAnchor="middle" className="db-tagt">{last.views}</text></g>
      {(last.views !== last.leads || last.views > 0) && <g transform={`translate(${x(days.length - 1) - 40},${Math.min(H - P.b - 26, y(last.leads) - 30)})`}><rect width="44" height="22" rx="7" className="db-tagl" /><text x="22" y="15" textAnchor="middle" className="db-tagt">{last.leads}</text></g>}
    </svg></div>
  );
}

function Donut({ parts }) {
  const total = parts.reduce((n, p) => n + p.v, 0) || 1, R = 54, C = 2 * Math.PI * R; let off = 0;
  const done = Math.round((parts[0].v / total) * 100);
  return (
    <div className="db-donut"><svg viewBox="0 0 140 140"><circle cx="70" cy="70" r={R} className="db-dbg" />
      {parts.map((p, i) => { const len = (p.v / total) * C, el = <circle key={i} cx="70" cy="70" r={R} stroke={p.c} strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-off} className="db-dseg" />; off += len; return el; })}</svg>
      <div className="db-dc"><b>{done}%</b><span>Published</span></div></div>
  );
}

/* ---------- Smart Insights: visitors · CTA clicks · form submits · conversion ---------- */
const Pill = ({ v, pts }) => (v ? <em className={"si-pill" + (v < 0 ? " down" : "")}>{v > 0 ? "↑" : "↓"} {v > 0 ? "+" : ""}{v}{pts ? " pts" : "%"}</em> : <em className="si-pill flat">no change</em>);
function SmartInsights({ events, leads, onAsk, onAnalytics, onGo }) {
  const [days, setDays] = useState(7), [now, setNow] = useState(Date.now());
  /* real time: re-count every 30 s (new visits, leads and follow-ups arrive in the background) */
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);
  const m = useMemo(() => metrics(events, leads, { days, now }), [events, leads, days, now]);
  const due = useMemo(() => fuDue(leads, now), [leads, now]);
  const conv = m.conv >= 10 ? Math.round(m.conv) + "%" : m.conv.toFixed(1) + "%";
  const tiles = [["Visitors", m.visitors, "eye", "pink", m.trend.visitors, false, onAnalytics], ["CTA Clicks", m.clicks, "cursor", "orange", m.trend.clicks, false, onAnalytics], ["Form Submits", m.subs, "form", "violet", m.trend.subs, false, onAnalytics],
    ["Conversion", conv, "funnel", "funnel", m.trend.conv, true, onAnalytics], ["Leads", m.leads, "users", "green", m.trend.leads, false, () => onGo && onGo("leads")], ["Follow-ups done", m.fuDone, "clock", "amber", m.trend.fuDone, false, () => onGo && onGo("followups")]];
  return (
    <div className="db-card si">
      <div className="si-h"><span className="si-spark" aria-hidden="true">✦<i>✦</i><i>✦</i></span><h3>Smart Analytics <span>Insights</span></h3>
        <span className="si-live" title="Updates by itself"><svg viewBox="0 0 24 16" width="20" height="14" aria-hidden="true"><path className="w2" d="M5 2.5a8 8 0 0 0 0 11M19 2.5a8 8 0 0 1 0 11" /><path className="w1" d="M8 5a4.5 4.5 0 0 0 0 6M16 5a4.5 4.5 0 0 1 0 6" /><circle cx="12" cy="8" r="2.2" /></svg>LIVE</span>
        <label className="si-range"><span>{days === 1 ? "Last 24 hours" : `Last ${days} days`}</span><Icon n="chevd" s={14} /><select value={days} onChange={(e) => setDays(+e.target.value)} aria-label="Period">{[[1, "Last 24 hours"], [7, "Last 7 days"], [30, "Last 30 days"], [90, "Last 90 days"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <button className="si-go" onClick={onAnalytics} title="Open Analytics" aria-label="Open Analytics"><Icon n="external" s={15} /></button></div>
      <div className="si-grid">
        {tiles.map(([l, v, ic, c, t, pts, go], i) => <button key={l} className="si-t" style={{ "--d": i * 0.05 + "s" }} onClick={go}><span className={"si-ic " + c}><Icon n={ic} s={18} /></span><b>{typeof v === "number" ? <CountUp to={v} /> : v}</b><span className="si-l">{l}</span>
          {l === "Follow-ups done" && due ? <em className="si-pill down">{due} due now</em> : <Pill v={t} pts={pts} />}</button>)}
      </div>
      <button className="si-ask" onClick={onAsk}><Icon n="sparkle" s={15} /><span>{m.visitors || m.leads ? "Ask AI how to improve these numbers" : "Publish a page — numbers appear here as visitors arrive"}</span><b>→</b></button>
    </div>
  );
}

/* ---------- v219 dashboard top: launch bar · numbers · visitor journey ---------- */
function LaunchBar({ onNew, onConsult, leads7 }) {
  const chips = [["▲", "Landing Pages"], ["●", "Websites"], ["◉", (leads7 > 0 ? "+" + leads7 : "0") + " Leads", "g"], ["", "Analytics"], ["", "Publish"], ["", "Conversions"], ["↑", "Growth", "y"]];
  const row = chips.map(([i, t, c], k) => <span key={k} className={"lq-chip" + (c ? " " + c : "")}>{i && <i>{i}</i>}{t}</span>);
  return (
    <div className="lq">
      <span className="lq-ic" aria-hidden="true"><Icon n="sparkle" s={20} /></span>
      <div className="lq-t"><b>What are we launching today?</b><small>Landing pages and websites with AI, in minutes</small></div>
      <div className="lq-mq" aria-hidden="true"><div className="lq-track">{row}{row}</div></div>
      <button className="lq-plan" onClick={() => onConsult && onConsult({ tab: "plan" })}><span>✦</span>Plan with AI</button>
      <button className="lq-new" onClick={() => onNew("landing")}><b>＋</b>Create New Project</button>
      <i className="lq-line" aria-hidden="true" />
    </div>
  );
}

function StatBoard({ st, onViewAll, onLeads, onAnalytics }) {
  const share = (v) => (st.total ? Math.round((v / st.total) * 100) : 0);
  const cells = [
    ["Total projects", st.total, st.tTotal ? "+" + st.tTotal : "0", st.tTotal > 0 ? "up" : "", "this week", "projects"],
    ["Landing pages", st.landing, share(st.landing) + "%", "", "of all projects", "landings"],
    ["Websites", st.website, share(st.website) + "%", "", "of all projects", "websites"],
    ["Total leads", st.leads, (st.tLeads > 0 ? "↑ " : st.tLeads < 0 ? "↓ " : "") + Math.abs(st.tLeads) + "%", st.tLeads > 0 ? "up" : st.tLeads < 0 ? "down" : "", "vs last week", "leads"],
    ["Total views", st.views, (st.tViews > 0 ? "↑ " : st.tViews < 0 ? "↓ " : "") + Math.abs(st.tViews) + "%", st.tViews > 0 ? "up" : st.tViews < 0 ? "down" : "", "vs last week", "analytics"]];
  const go = (k) => (k === "leads" ? onLeads && onLeads() : k === "analytics" ? onAnalytics && onAnalytics() : onViewAll && onViewAll(k));
  const T = Math.max(1, st.total), w = (v) => (v / T) * 100;
  return (
    <div className="kp">
      <div className="kp-row">
        {cells.map(([l, v, b, c, sub, k], i) => (
          <button key={l} className="kp-c" style={{ "--d": i * 0.06 + "s" }} onClick={() => go(k)}>
            <span className="kp-l">{l}</span>
            <span className="kp-v"><b><CountUp to={v} /></b><em className={c}>{b}</em></span>
            <small>{sub}</small>
          </button>))}
      </div>
      <div className="kp-st">
        <b>Project status</b>
        <div className="kp-bar">
          <i className="p" style={{ width: st.total ? w(st.pub) + "%" : "0%" }} />
          <i className="d" style={{ width: st.total ? w(st.draft) + "%" : "0%" }} />
          <i className="c" style={{ width: st.total ? Math.max(st.dom ? 2 : 0, w(st.dom)) + "%" : "100%" }} />
        </div>
        <span className="kp-lg"><i className="p" />Published <b>{st.pub}</b></span>
        <span className="kp-lg"><i className="d" />Draft <b>{st.draft}</b></span>
        <span className="kp-lg"><i className="c" />Custom domain <b>{st.dom}</b></span>
        <button className="kp-dom" onClick={() => onViewAll && onViewAll("domains")}>Connect a domain →</button>
      </div>
    </div>
  );
}

/* one circle of the visitor journey: a ring that fills to "part" (0–1) around an icon */
function JRing({ ic, part = 1, kind }) {
  const R = 27, C = 2 * Math.PI * R, p = Math.max(0, Math.min(1, part));
  return (
    <span className={"jr " + kind}>
      {kind === "lead" && <i className="jr-halo" />}
      <svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r={R} className="jr-bg" />
        <circle cx="32" cy="32" r={R} className="jr-arc" strokeDasharray={`${(p * C).toFixed(1)} ${C.toFixed(1)}`} transform="rotate(-90 32 32)" /></svg>
      <span className="jr-ic"><Icon n={ic} s={18} /></span>
    </span>
  );
}
const fmtP = (v) => (v >= 10 || v === 0 ? Math.round(v) : v.toFixed(1)) + "%";
/* v226: the step icons from the reference design */
const SI = (d) => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>;
const STEP_IC = {
  vis: SI(<><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>),
  cta: SI(<><path d="M9 9l10 4-4 2-2 4z" /><path d="M5 3v3M3 5h3" /></>),
  sub: SI(<><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h3" /></>),
  lead: SI(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.5 3.4-5 6.5-5s5.7 1.5 6.5 5M16 11l2 2 4-4" /></>),
};
function Journey({ events, leads, onAsk, onAnalytics, onGo }) {
  const [days, setDays] = useState(7), [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);
  const m = useMemo(() => metrics(events, leads, { days, now }), [events, leads, days, now]);
  const due = useMemo(() => fuDue(leads, now), [leads, now]);
  const r1 = m.visitors ? (m.clicks / m.visitors) * 100 : 0, r2 = m.clicks ? Math.min(100, (m.subs / m.clicks) * 100) : 0, r3 = m.subs ? Math.min(100, (m.leads / m.subs) * 100) : m.leads ? 100 : 0;
  /* v222: four step cards (like the reference) — each ring fills to its share, the dashed outer ring keeps turning */
  const steps = [["Visitors", m.visitors, "eye", 1, "vis", m.trend.visitors], ["CTA clicks", m.clicks, "cursor", Math.max(0.06, r1 / 100), "cta", m.trend.clicks], ["Form submits", m.subs, "form", Math.max(0.06, r2 / 100), "sub", m.trend.subs], ["Leads", m.leads, "users", 1, "lead", m.trend.leads]];
  const links = [[fmtP(r1), "clicked", "red"], [fmtP(r2), "submitted", "amber"], [fmtP(r3), "became leads", "green"]];
  const conv = Math.min(100, m.conv), top = Math.min(100, Math.max(5, Math.ceil((conv * 1.6) / 5) * 5)), a = Math.min(1, conv / top);
  /* gauge: centre (110,104), radius 80; ticks just outside the track */
  const CX = 110, CY = 104, RR = 80, GL = Math.PI * RR, ang = Math.PI * (1 - a), nx = CX + 62 * Math.cos(ang), ny = CY - 62 * Math.sin(ang);
  const ticks = Array.from({ length: 11 }, (_, i) => { const t = Math.PI * (1 - i / 10), c = Math.cos(t), s = Math.sin(t); return <line key={i} x1={CX + 95 * c} y1={CY - 95 * s} x2={CX + (i % 5 ? 100 : 103) * c} y2={CY - (i % 5 ? 100 : 103) * s} />; });
  const tr = (v) => <em className={"jy-tr" + (v < 0 ? " down" : v ? "" : " flat")}>{v ? (v > 0 ? "↑ " : "↓ ") + Math.abs(v) + "%" : "no change"}</em>;
  const per = days === 1 ? "Today" : days === 7 ? "This week" : `${days} days`;
  return (
    <div className="jy">
      <div className="jy-main">
        <div className="jy-h"><h3>Smart Analytics</h3><span className="jy-live"><i />LIVE</span><span className="jy-sub">Visitor journey</span>
          <label className="jy-range"><span>{days === 1 ? "Last 24 hours" : `Last ${days} days`}</span><Icon n="chevd" s={13} /><select value={days} onChange={(e) => setDays(+e.target.value)} aria-label="Period">{[[1, "Last 24 hours"], [7, "Last 7 days"], [30, "Last 30 days"], [90, "Last 90 days"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label></div>
        <div className="jy-flow">
          {steps.map(([l, v, ic, part, k, t], i) => {
            return (
              <div key={l} className="jy-sw">
                <button className={"jy-step " + k} onClick={k === "lead" ? () => onGo && onGo("leads") : onAnalytics} style={{ "--d": i * 0.12 + "s", "--q": i * 1.5 + "s" }}>
                  <small>STEP {i + 1}</small>
                  <span className="jy-ring">
                    {k === "lead" && <i className="jy-pong" />}
                    <i className="jy-orb"><i /></i>
                    <svg viewBox="0 0 96 96" aria-hidden="true">
                      <circle cx="48" cy="48" r="40" className="jy-trk" />
                      <circle cx="48" cy="48" r="40" className="jy-arc" strokeDasharray={`${(part * 251).toFixed(1)} 252`} transform="rotate(-90 48 48)" style={{ "--l": (part * 251).toFixed(1) }} />
                    </svg>
                    <i className="jy-ic">{STEP_IC[k]}</i>
                  </span>
                  <b><CountUp to={v} /></b><span className="jy-l">{l}</span>{tr(t)}
                </button>
                {i < 3 && <div className={"jy-link " + links[i][2]} style={{ "--d": i * 1.5 + 0.6 + "s" }}><i className="jy-dots" /><i className="jy-run" /><i className="jy-run r2" /><em><b>{links[i][0]}</b>{links[i][1]}</em></div>}
              </div>);
          })}
        </div>
      </div>
      <div className="jy-conv">
        <div className="jy-ch"><b>Conversion rate</b><span>{per}</span></div>
        <svg className="jy-gauge" viewBox="0 0 220 120" aria-hidden="true">
          <g className="jy-ticks">{ticks}</g>
          <path d={`M${CX - RR} ${CY} A${RR} ${RR} 0 0 1 ${CX + RR} ${CY}`} className="jg2-bg" />
          <path d={`M${CX - RR} ${CY} A${RR} ${RR} 0 0 1 ${CX + RR} ${CY}`} className="jg2-on" strokeDasharray={`${(a * GL).toFixed(1)} ${GL.toFixed(1)}`} />
          <line x1={CX} y1={CY} x2={nx.toFixed(1)} y2={ny.toFixed(1)} className="jg2-nd" /><circle cx={CX} cy={CY} r="6" className="jg2-hub" />
          <text x={CX - RR} y={CY + 14} textAnchor="middle">0%</text><text x={CX + RR} y={CY + 14} textAnchor="middle">{top}%</text>
        </svg>
        <div className="jy-val"><strong>{fmtP(conv)}</strong><em className={m.trend.conv < 0 ? "down" : ""}>{m.trend.conv ? (m.trend.conv > 0 ? "↑ " : "↓ ") + Math.min(100, Math.abs(m.trend.conv)) + " pts" : "—"}</em></div>
        <small className="jy-from">{m.leads.toLocaleString("en-IN")} leads from {m.visitors.toLocaleString("en-IN")} visitors</small>
        <div className="jy-foot">
          <button className="jy-fu" onClick={() => onGo && onGo("followups")}><i />{due ? `${due} follow-up${due === 1 ? "" : "s"} due now` : `${m.fuDone} follow-ups done`}<span>Open →</span></button>
          <button className="jy-ask" onClick={onAsk}><Icon n="sparkle" s={14} />Ask AI to improve this</button>
        </div>
      </div>
    </div>
  );
}

/* ---------- AI Consultant: a robot that keeps checking your pages and live numbers, and tells you what to fix ---------- */
/* AI Consultant robot — your reference image, split into layers so each part moves on its own (pictures live in styles.css) */
const tipKey = (t) => t.p.id + "|" + t.title.replace(/\d+/g, "#");
function AiCard({ projects, events, leads, onConsult, onOpen, onNew, user = {} }) {
  /* the robot's trip (Web Animations API, one 24 s loop):
     home → hops up to the free space above the AI CORE (big, clearly visible) → says hi → hops home
     → hops to the space beside the score → says hi → hops home. Restarts from the beginning each time the card scrolls into view. */
  const walk = useRef(null), card = useRef(null);
  useEffect(() => {
    const w = walk.current, c = card.current; if (!w || !c || !w.animate || !window.ResizeObserver) return;
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let anims = [];
    const D = 24000;
    const build = () => {
      anims.forEach((x) => x.cancel()); anims = [];
      w.style.transform = "none";
      const sc = c.querySelector(".ai-score"), h = c.querySelector(".ai-h .grow");
      const r = w.getBoundingClientRect(), cx0 = r.left + r.width / 2, cy0 = r.top + r.height / 2;
      /* every frame has the same parts (perspective · move · 3D turn · size · tilt) so the browser blends them smoothly */
      /* 2D only (move · size · tilt): 3D turns made the browser draw the robot as a blurry bitmap */
      const T = (x, y, s, rot, ry = 0) => ({ transform: `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${(s * (1 - Math.abs(ry) / 400)).toFixed(3)}, ${s.toFixed(3)}) rotate(${rot}deg)` });
      const f = [];
      const at = (o, p, rot = 0, ry = 0) => f.push({ offset: o, ...T(p[0], p[1], p[2], rot, ry) });
      const hops = (from, to, o0, o1, back, n = 6, lift = 26) => { for (let i = 1; i <= n; i++) { const t = i / n, e = t * t * (3 - 2 * t), x = from[0] + (to[0] - from[0]) * e, y = from[1] + (to[1] - from[1]) * e, s = from[2] + (to[2] - from[2]) * e; f.push({ offset: o0 + (o1 - o0) * t, ...T(x, y - (i % 2 ? lift * Math.max(s, 0.5) : 0), s, i === n ? 0 : (i % 2 ? (back ? -7 : 7) : (back ? 4 : -4)), i === n ? 0 : (back ? 18 : -18) * Math.sin(Math.PI * t)) }); } };
      const HOME = [0, 0, 1];
      /* stop 1: the empty space above the AI CORE, as big as fits (up to the same size) */
      const core = c.parentElement && c.parentElement.querySelector(".al-core3"), col = core && core.parentElement;
      let CORE = null;
      if (core && core.getBoundingClientRect().width > 0) {
        /* room = from the top of this row (plus the small gap above it) down to the top of the core ring */
        const row = c.parentElement.getBoundingClientRect(), k = core.getBoundingClientRect();
        const top = row.top - 10, bottom = k.top + 8, room = bottom - top, colW = col ? col.getBoundingClientRect().width : 240;
        const S = Math.max(0.5, Math.min(1, (room - 6) / r.height, (colW + 70) / r.width));   /* as big as fits above the core */
        CORE = [k.left + k.width / 2 - cx0, bottom - (r.height * S) / 2 - cy0, S];
      }
      /* stop 2: the space between the title and the score (small) */
      let SCORE = null;
      if (sc && h) { const a = sc.getBoundingClientRect(), txt = Math.max(...[...h.children].map((k) => { const rg = document.createRange(); rg.selectNodeContents(k); return rg.getBoundingClientRect().right; })); SCORE = [(txt + a.left) / 2 - cx0, a.top + a.height / 2 - cy0 - 6, 0.42]; }
      if (!CORE && !SCORE) return;
      at(0, HOME); at(0.12, HOME);
      if (CORE) {
        hops(HOME, CORE, 0.12, 0.26, false, 7, 34);
        /* lands on the core, then turns left and right in 3D while saying hi */
        at(0.29, [CORE[0], CORE[1] - 14, CORE[2]]); at(0.31, CORE); at(0.34, CORE, 0, -22); at(0.37, CORE, 0, 22); at(0.4, CORE, 0, -10); at(0.42, CORE);
        hops(CORE, HOME, 0.42, 0.54, true, 7, 34);
      } else at(0.54, HOME);
      at(0.6, HOME);
      if (SCORE) {
        hops(HOME, SCORE, 0.6, 0.7, false);
        at(0.72, [SCORE[0], SCORE[1] - 12, SCORE[2]]); at(0.74, SCORE); at(0.84, SCORE);
        hops(SCORE, HOME, 0.84, 0.95, true);
      }
      at(1, HOME);
      anims.push(w.animate(f, { duration: D, iterations: Infinity }));
      /* the "Hi!" bubble: at home, above the core, and beside the score (bigger there because the robot is small) */
      const hi = w.querySelector(".rb4-hi");
      if (hi) {
        const k = [{ offset: 0, opacity: 0, transform: "scale(.4)" }, { offset: 0.03, opacity: 1, transform: "scale(1.08)" }, { offset: 0.05, opacity: 1, transform: "scale(1)" }, { offset: 0.1, opacity: 1, transform: "scale(1)" }, { offset: 0.12, opacity: 0, transform: "scale(.4)" }];
        if (CORE) { const b = Math.min(1.2, 1 / CORE[2]); k.push({ offset: 0.31, opacity: 0, transform: "scale(.4)" }, { offset: 0.33, opacity: 1, transform: `scale(${(b * 1.08).toFixed(2)})` }, { offset: 0.35, opacity: 1, transform: `scale(${b.toFixed(2)})` }, { offset: 0.41, opacity: 1, transform: `scale(${b.toFixed(2)})` }, { offset: 0.43, opacity: 0, transform: "scale(.4)" }); }
        if (SCORE) k.push({ offset: 0.74, opacity: 0, transform: "scale(.4)" }, { offset: 0.76, opacity: 1, transform: "scale(1.9)" }, { offset: 0.83, opacity: 1, transform: "scale(1.8)" }, { offset: 0.85, opacity: 0, transform: "scale(.4)" });
        k.push({ offset: 1, opacity: 0, transform: "scale(.4)" });
        anims.push(hi.animate(k, { duration: D, iterations: Infinity }));
      }
    };
    const vis = () => anims.forEach((x) => (document.hidden ? x.pause() : x.play()));
    const ro = new ResizeObserver(() => build()); ro.observe(c); build();
    /* when the card scrolls into view, start the trip from the beginning so it's seen clearly */
    let seen = true;
    const io = window.IntersectionObserver ? new IntersectionObserver(([e]) => { if (e.isIntersecting && e.intersectionRatio > 0.55 && !seen) anims.forEach((x) => { x.currentTime = 0; x.play(); }); seen = e.isIntersecting && e.intersectionRatio > 0.55; }, { threshold: [0, 0.55, 1] }) : null;
    if (io) io.observe(c);
    document.addEventListener("visibilitychange", vis);
    return () => { ro.disconnect(); if (io) io.disconnect(); document.removeEventListener("visibilitychange", vis); anims.forEach((x) => x.cancel()); };
  }, []);
  const [now, setNow] = useState(Date.now()), [daily, setDaily] = useState(""), [scan, setScan] = useState(false);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 60000); return () => clearInterval(t); }, []);
  const { res, tips } = useMemo(() => consult(projects, events, leads, { days: 30 }), [projects, events, leads, now]); // eslint-disable-line react-hooks/exhaustive-deps
  /* every time the data changes, the robot "re-scans" for a moment */
  useEffect(() => { setScan(true); const t = setTimeout(() => setScan(false), 1400); return () => clearTimeout(t); }, [projects, events, leads]);
  const avg = res.length ? Math.round(res.reduce((n, r) => n + r.score, 0) / res.length) : 0;
  const top = tips.slice(0, 3), urgent = tips.filter((t) => t.sev >= 3).length, due = fuDue(leads, now);
  /* new problems since your last visit */
  const SK = "lb_aiseen_" + (user.email || "");
  const [seen] = useState(() => { try { return new Set(JSON.parse(localStorage.getItem(SK) || "[]")); } catch { return new Set(); } });
  useEffect(() => { try { localStorage.setItem(SK, JSON.stringify(tips.slice(0, 30).map(tipKey))); } catch { /* ignore */ } }, [tips, SK]);
  const fresh = seen.size ? top.filter((t) => !seen.has(tipKey(t))).length : 0;
  /* proactive: once a day the AI writes one short recommendation by itself (needs an AI key on your server) */
  useEffect(() => {
    if (!res.length || !tips.length) return;
    const RK = "lb_aireview_" + (user.email || ""), day = new Date().toDateString();
    try { const c = JSON.parse(localStorage.getItem(RK) || "{}")._dash; if (c && c.day === day) { setDaily(c.text); return; } } catch { /* ignore */ }
    let off = false;
    aiAvailable().then((ok) => {
      if (!ok || off) return;
      const ctx = res.slice(0, 4).map((r) => `${r.p.name}: score ${r.score}, ${r.m.visitors} visitors, ${r.m.clicks} clicks, ${r.m.subs} sign-ups. Issues: ${r.issues.slice(0, 4).map((i) => i.title).join("; ")}`).join("\n");
      askAI({}, "You are a landing page performance consultant. Give the single most valuable action for today in max 30 words, starting with a verb. Use the real numbers. No preamble.", [{ role: "user", content: ctx + (due ? `\nAlso ${due} lead follow-ups are due.` : "") }], 200)
        .then((t) => { if (off || !t) return; const text = t.trim().replace(/^["']|["']$/g, ""); setDaily(text); try { const all = JSON.parse(localStorage.getItem(RK) || "{}"); all._dash = { day, text }; localStorage.setItem(RK, JSON.stringify(all)); } catch { /* ignore */ } }).catch(() => {});
    });
    return () => { off = true; };
  }, [res.length > 0]); // eslint-disable-line react-hooks/exhaustive-deps
  const say = !res.length ? "Hi! Create your first page and I'll start checking it for you."
    : daily ? daily
      : !top.length ? `All ${res.length} page${res.length > 1 ? "s" : ""} look good. I'll keep watching your numbers.`
        : `I checked ${res.length} page${res.length > 1 ? "s" : ""} and your live numbers — ${tips.length} thing${tips.length > 1 ? "s" : ""} to improve${urgent ? `, ${urgent} urgent` : ""}.`;
  return (
    <div ref={card} className={"db-card ai-card" + (scan ? " scanning" : "")}>
      <div className="ai-h"><span className="ai-av"><Icon n="sparkle" s={18} /></span><div className="grow"><h3>AI Consultant</h3><small><span className="ai-dot" />Watching your pages live{fresh ? <b className="ai-new">{fresh} new</b> : null}</small></div>
        {res.length > 0 && <div className="ai-score" title="Average page score"><b>{avg}</b><small>/100</small></div>}</div>
      <div className="ai-body">
        <div className="ai-bot">
          <div className="rb-walk" ref={walk}><Robot mood={urgent ? "alert" : top.length ? "ok" : "happy"} /></div>
          <div className="ai-say">{daily ? <><b>Today's tip</b><span>{daily}</span></> : <><b>{!res.length ? "Hi, I'm your AI Consultant!" : "Your AI Consultant is here!"}</b>
            <span>{!res.length ? "Create your first page and I'll start checking it." : top.length ? <>I checked <em>{res.length} page{res.length > 1 ? "s" : ""}</em> and know what to improve{urgent ? <> — <em className="hot">{urgent} urgent</em></> : null}!</> : <>I checked <em>{res.length} page{res.length > 1 ? "s" : ""}</em> — everything looks good!</>}</span>
            <small>Get AI-powered suggestions to boost your conversions.</small></>}</div>
          {due > 0 && <button className="ai-due" onClick={() => onConsult({ go: "followups" })}><Icon n="clock" s={13} />{due} follow-up{due > 1 ? "s" : ""} due</button>}
        </div>
        <div className="ai-tips">
          {/* v155: no pages yet → the same card layout as with pages: three rows of what I'll check, same height */}
          {!res.length ? [["Headline & first screen", "A clear promise and one main button people see without scrolling.", "Call to action"], ["Form & buttons", "Every button leads somewhere and the form asks only what you need.", "Form"], ["Mobile & speed", "Looks right on phones and loads fast — most visitors are on mobile.", "Mobile experience"]].map(([t, f, ar], i) => (
              <div key={t} className="ai-tip s1 ai-pre" style={{ "--d": i * 0.08 + "s" }}>
                <div className="grow"><div className="ai-tt"><span className="ai-sev">Will check</span><b>{t}</b></div><p>{f}</p><small><span className="ai-area">{ar}</span></small></div>
                <div className="ai-acts">{i === 0 ? <button onClick={() => (onNew ? onNew("landing") : onConsult({ tab: "plan" }))} title="Create your first page"><Icon n="plus" s={13} /> Create</button> : <button onClick={() => onConsult({ tab: "ask", ask: `How do I get ${t.toLowerCase()} right on a landing page?` })} title="Ask AI"><Icon n="chat" s={13} /> Ask</button>}</div>
              </div>))
            : !top.length ? <div className="ai-good"><b>Your pages look great 🎉</b><p className="mut">Ask me how to get more visitors or test a new headline.</p></div>
            : top.map((t, i) => (
              <div key={i} className={"ai-tip s" + t.sev} style={{ "--d": i * 0.08 + "s" }}>
                <div className="grow"><div className="ai-tt"><span className="ai-sev">{t.sev >= 3 ? "High" : t.sev === 2 ? "Medium" : "Low"}</span>{!seen.has(tipKey(t)) && seen.size > 0 && <span className="ai-newt">New</span>}<b>{t.title}</b></div>
                  <p>{t.fix}</p><small><span className="ai-area">{areaName(t.area)}</span>{t.live && <span className="ai-live">● Live data</span>}<span>{t.p.name}</span></small></div>
                <div className="ai-acts"><button onClick={() => onOpen(t.p.id)} title="Open in the editor"><Icon n="pen" s={13} /> Fix</button><button onClick={() => onConsult({ tab: "ask", pid: t.p.id, ask: `How exactly should I fix this: ${t.title}?` })} title="Ask AI"><Icon n="chat" s={13} /> Ask</button></div>
              </div>))}
        </div>
      </div>
      <div className="ai-foot">
        <button className="ai-btn" onClick={() => onConsult({ tab: "ask", ask: "Give me today's top 3 fixes" })}><Icon n="sparkle" s={16} /><span>Today's AI review</span><Icon n="chev" s={16} /></button>
        <button className="ai-btn y" onClick={() => onConsult({ tab: "plan" })}><Icon n="wand" s={16} /><span>Plan a page with AI</span><Icon n="chev" s={16} /></button>
      </div>
    </div>
  );
}

/* ---------- the animated "AI core": 3 clean lines from each card, glowing balls flow into the core ---------- */
function AiLink() {
  const ref = useRef(null), [sz, setSz] = useState({ w: 170, h: 400 });
  useEffect(() => {
    const el = ref.current; if (!el || !window.ResizeObserver) return;
    const ro = new ResizeObserver(() => setSz({ w: Math.max(80, el.clientWidth), h: Math.max(200, el.clientHeight) })); ro.observe(el); return () => ro.disconnect();
  }, []);
  const { w, h } = sz, cx = w / 2, cy = h / 2, R = 36, e = cx - R;
  const ys = [0.2, 0.5, 0.8].map((f) => h * f);
  const left = ys.map((y) => `M0 ${y} C ${e * 0.55} ${y}, ${e * 0.45} ${cy}, ${e} ${cy}`);
  const right = ys.map((y) => `M${w} ${y} C ${w - e * 0.55} ${y}, ${w - e * 0.45} ${cy}, ${w - e} ${cy}`);
  const col = ["var(--lb-y)", "var(--lb-n)", "var(--lb-y)"];   /* v222: theme colours */
  return (
    <div className="ai-link" ref={ref} aria-hidden="true">
      <svg className="al-lines3" width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
        <defs><filter id="alGlow" x="-200%" y="-200%" width="500%" height="500%"><feGaussianBlur stdDeviation="3" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter></defs>
        {[...left, ...right].map((d, i) => <path key={i} d={d} className="al-l" style={{ stroke: col[i % 3] }} />)}
        {[...left, ...right].map((d, i) => (
          <circle key={"b" + i} r={i % 3 === 1 ? 4 : 5} style={{ fill: col[i % 3] }} filter="url(#alGlow)">
            <animateMotion dur={2.6 + (i % 3) * 0.4 + "s"} begin={(i * 0.45) % 2.6 + "s"} repeatCount="indefinite" path={d} keyPoints="0;1" keyTimes="0;1" calcMode="linear" />
            <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.15;.8;1" dur={2.6 + (i % 3) * 0.4 + "s"} begin={(i * 0.45) % 2.6 + "s"} repeatCount="indefinite" />
          </circle>))}
        {[...left, ...right].map((d, i) => { const m = d.match(/^M([\d.]+) ([\d.]+)/); return <circle key={"e" + i} cx={m[1]} cy={m[2]} r="4" style={{ fill: col[i % 3] }} className="al-end3" />; })}
      </svg>
      <div className="al-core3">
        <i className="al-wave" /><i className="al-wave w2" /><i className="al-wave w3" />
        <i className="al-rng" /><span className="al-orb3"><Icon n="bolt" s={22} /></span>
      </div>
      <b className="al-lab3">AI CORE</b>
    </div>
  );
}

/* ---------- 5 featured landing-page templates: light images, page scrolls on hover ---------- */
function FeaturedTpl({ onUse, onAll }) {
  /* v199: templates the super admin imported come first here too — in every account */
  const [, setTick] = useState(0); useEffect(() => { const f = () => setTick((x) => x + 1); window.addEventListener("lb-gtpl", f); return () => window.removeEventListener("lb-gtpl", f); }, []);
  const list = [...siteTemplates().filter((t) => t.thumb && t.type !== "website"), ...FEATURED_TPL.map((k) => shownFileTemplates().find((t) => t.key === k)).filter(Boolean)].slice(0, 4);
  const [busy, setBusy] = useState(""), row = useRef(null);
  return (
    <div className="db-card ft">
      <div className="db-ch"><h3 className="ft-h"><span className="ft-hi"><Icon n="grid" s={20} /></span>Start with a proven landing page</h3><button className="link" onClick={onAll}>All templates →</button></div>
      <div className="ft-row" ref={row}>{list.map((t, i) => (
        <div key={t.key} className="ft-c" style={{ "--d": i * 0.06 + "s", "--i": i }}>
          <div className="ft-shot">
            <div className="ft-reel"><img src={longThumb(t)} alt="" loading="lazy" decoding="async" /><img src={longThumb(t)} alt="" loading="lazy" decoding="async" /></div>
            <div className="ft-acts">
              <button className="ft-use" onClick={() => { setBusy(t.key); Promise.resolve(onUse(t)).finally(() => setBusy("")); }} aria-label={"Use " + t.name}>{busy === t.key ? "Opening…" : "Use"}</button>
              <a className="ft-pv" href={tplTabUrl(t)} target="_blank" rel="noopener" aria-label={"Preview " + t.name + " in a new tab"}>Preview</a>
            </div>
          </div>
          <div className="ft-meta"><b>{t.name}</b><small>{t.cat}</small></div>
        </div>))}</div>
    </div>
  );
}

/* ---------- dashboard footer: your links, contact and legal pages ---------- */
const SOC = [["instagram", "Instagram"], ["facebook", "Facebook"], ["youtube", "YouTube"], ["linkedin", "LinkedIn"], ["x", "X"]];
function DashFooter({ onNew, onGo, onTemplates, onLeads, onAnalytics, onConsult }) {
  const [legal, setLegal] = useState(null), B = BRAND, wa = B.whatsapp ? `https://wa.me/${B.whatsapp}?text=${encodeURIComponent("Hi, I need help with " + B.product)}` : "";
  const contact = [wa && ["whatsapp", "WhatsApp us", wa, true], B.phone && ["phone", B.phone, "tel:" + B.phone.replace(/\s/g, "")], B.email && ["mail", B.email, "mailto:" + B.email], B.address && ["pin", B.address]].filter(Boolean);
  const socials = SOC.filter(([k]) => B.social && B.social[k]);
  return (
    <footer className="df">
      <div className="df-top">
        <div className="df-brand"><div className="df-logo"><span>⬡</span><b>{B.product}</b></div><p>{B.tagline}</p>
          {wa && <a className="df-wa" href={wa} target="_blank" rel="noreferrer"><Icon n="whatsapp" s={18} /> Chat with us on WhatsApp</a>}
          {socials.length > 0 && <div className="df-soc">{socials.map(([k, l]) => <a key={k} href={B.social[k]} target="_blank" rel="noreferrer" aria-label={l} title={l}><Icon n={k === "x" ? "xlogo" : k} s={17} /></a>)}</div>}
        </div>
        <div className="df-col"><h4>Build</h4><button onClick={() => onNew("landing")}>Create a landing page</button><button onClick={() => onNew("website")}>Create a website</button><button onClick={onTemplates}>Templates</button><button onClick={() => onGo("forms")}>Forms &amp; calendar</button></div>
        <div className="df-col"><h4>Grow</h4><button onClick={onLeads}>Leads &amp; CRM</button><button onClick={onAnalytics}>Analytics</button><button onClick={() => onConsult({ tab: "ask" })}>AI Consultant</button><button onClick={() => onGo("domains")}>Connect a domain</button></div>
        <div className="df-col"><h4>Support</h4>
          {contact.map(([ic, l, href, ext]) => href ? <a key={l} href={href} target={ext ? "_blank" : undefined} rel="noreferrer"><Icon n={ic} s={15} />{l}</a> : <span key={l}><Icon n={ic} s={15} />{l}</span>)}
          {B.hours && contact.length > 0 && <span className="df-hrs"><Icon n="clock" s={15} />{B.hours}</span>}
          <button onClick={() => onGo("integrations")}>Integrations</button><button onClick={() => onGo("settings")}>Account settings</button>
        </div>
      </div>
      <div className="df-bot"><span>© {new Date().getFullYear()} {B.company}. All rights reserved.</span><span className="df-made">Made in India 🇮🇳</span>
        <span className="df-legal">{[["privacy", "Privacy Policy"], ["terms", "Terms of Service"], ["refund", "Refund & Cancellation"], ["cookies", "Cookies"]].map(([k, l]) => <button key={k} onClick={() => setLegal(k)}>{l}</button>)}</span></div>
      {legal && <Suspense fallback={null}><Legal k={legal} onClose={() => setLegal(null)} onGo={setLegal} /></Suspense>}
    </footer>
  );
}

/* hovering a project card starts loading the editor, so Edit opens at once */
let warmed = false; const warm = () => { if (!warmed) { warmed = true; import("./Editor.jsx"); } };
/* v126 — mobile view pop-up: the page inside a phone, scroll and tap it like on a real phone; ✕ or Esc closes */
/* v130: the main colour of a page (most used bright colour in its CSS) — used for the card's glow */
const ACC = new Map();
function accentOf(html) {
  const h = String(html || ""), k = h.length + h.slice(0, 40); if (ACC.has(k)) return ACC.get(k);
  const cnt = {}; (h.slice(0, 60000).match(/#[0-9a-f]{6}\b/gi) || []).forEach((c) => { c = c.toLowerCase(); cnt[c] = (cnt[c] || 0) + 1; });
  let best = "#7c4dff", score = 0;
  for (const [c, n] of Object.entries(cnt)) { const r = parseInt(c.slice(1, 3), 16), g = parseInt(c.slice(3, 5), 16), b = parseInt(c.slice(5, 7), 16), mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx ? (mx - mn) / mx : 0; const sc = sat > 0.45 && mx > 120 ? n * sat : 0; if (sc > score) { score = sc; best = c; } }
  ACC.set(k, best); return best;
}
function MobilePop({ p, subs, onClose, onTab, onFixMobile }) {
  const [pi, setPi] = useState(0), [html, setHtml] = useState("");
  const pg = p.pages[pi] || p.pages[0];
  useEffect(() => { let gone = false; setHtml(""); finalize(pg.html, { mode: "blob", preview: true, page: pg.file, phone: true }).then((r) => !gone && setHtml(r.html)).catch(() => !gone && setHtml(pg.html)); return () => { gone = true; }; }, [pg]);
  useEffect(() => { const k = (e) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", k); document.body.style.overflow = "hidden"; return () => { window.removeEventListener("keydown", k); document.body.style.overflow = ""; }; }, [onClose]);
  const live = p.status === "published" ? liveAddr(p, subs) : "";
  const [jt, setJt] = useState(null);
  const hasForm = /<form[\s>]/i.test(pg.html || "") || p.pages.some((x) => /<form[\s>]/i.test(x.html || ""));
  const testPg = /<form[\s>]/i.test(pg.html || "") ? pg : p.pages.find((x) => /<form[\s>]/i.test(x.html || ""));
  /* v197: no bar on top — the phone is taller, and a small set of round buttons sits on its right */
  return createPortal(<div className="mpop" onClick={onClose}>
    <div className="mpop-in mpop2" onClick={(e) => e.stopPropagation()}>
      <PhoneFrame lw={layoutWidth(pg.html)} url={live || (p.slug || "yourpage") + ".crecapo.tech"}>{html ? <iframe title="Mobile view" srcDoc={html} sandbox="allow-scripts allow-same-origin allow-forms allow-popups" /> : <div className="mpop-load"><span className="pub-spin" /></div>}</PhoneFrame>
      <div className="mpop-side">
        <button className="mpop-x" onClick={onClose} aria-label="Close" title="Close (Esc)">✕</button>
        {onTab && <button className="mpop-tab" onClick={() => onTab(p)} title="Open in a new tab">↗</button>}
        {hasForm && <button className="mpop-tab mpop-test" onClick={() => setJt(testPg)} title="Test the form on this page">🧪</button>}
        {p.pages.length > 1 && <select value={pi} onChange={(e) => setPi(+e.target.value)} title="Page">{p.pages.map((x, i) => <option key={x.id} value={i}>{x.name}</option>)}</select>}
      </div>
    </div>
    {jt && <div onClick={(e) => e.stopPropagation()}><JourneyTest html={jt.html} title={p.name} onClose={() => setJt(null)} /></div>}
  </div>, document.body);
}

export default function MyPages({ onViewAll, projects, onOpen, onCanvas, onNew, onImport, onRename, onDuplicate, onPublish, onUnpublish, onDelete, onPreview, onMobile, onSaveTpl, onSaveForms, leads = [], events = [], user = {}, mode = "dash", query = "", onLeads, onAnalytics, onTemplates, onConsult, onUseTpl, onDomain, onView, onSaveDraft, onDiscardDraft, drafts = [], kind0, onAiEdit, onToDraft, onShare, onRestore, onFixMobile, onCover, sharedBlock = null, draftDays, onDeleteMany, onDiscardMany }) {
  /* free subdomains (slug → name.crecapo.tech) so each card shows its real live address */
  const [subs, setSubs] = useState(subsCache);
  useEffect(() => {
    const f = () => setSubs(subsCache()); window.addEventListener("lb-subs", f);
    if (projects.some((p) => p.host)) subList().catch(() => {});
    return () => window.removeEventListener("lb-subs", f);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [filter, setFilter] = useState("All"), [menu, setMenu] = useState(null), [kind, setKind] = useState(() => (kind0 && kind0.k) || "all");
  useEffect(() => { if (kind0 && kind0.k) setKind(kind0.k); }, [kind0]);
  /* v244: the Drafts tab always stays (with 0 and an empty note) */
  const act = (fn, p) => () => { setMenu(null); fn(p); };
  const nWeb = projects.filter((p) => p.type === "website").length, nLand = projects.length - nWeb;
  const nDom = projects.filter((p) => domainState(p, subs) === "connected").length;
  const typed = mode === "all" && kind === "drafts" ? drafts : mode === "all" && kind === "domain" ? projects.filter((p) => domainState(p, subs) === "connected") : mode === "website" || (mode === "all" && kind === "website") ? projects.filter((p) => p.type === "website") : mode === "landing" || (mode === "all" && kind === "landing") ? projects.filter((p) => p.type !== "website") : projects;
  const [mob, setMob] = useState(null);   /* v126: the mobile-view pop-up */
  const phones = mode === "landing" || (mode === "all" && kind === "landing");   /* v125: Landing pages tab → each page shown in a phone */
  const matching = typed.filter((p) => (filter === "All" || (filter === "Published" ? p.status === "published" : p.status !== "published")) && (!query || p.name.toLowerCase().includes(query.toLowerCase())));
  /* v155: newest first everywhere (projects, websites, landing pages, drafts) — the dashboard shows the 3 most recently edited */
  const born = (p) => p.created || p.updated || 0;
  const isDraftList = mode === "all" && kind === "drafts";
  /* v240: Drafts → the one deleted most recently first (30 days left on top, fewer days further down) */
  const shown = mode === "dash" && !query ? [...matching].sort((a, b) => (b.updated || 0) - (a.updated || 0)).slice(0, 3) : isDraftList ? [...matching].sort((a, b) => (b.drafted || b.updated || 0) - (a.drafted || a.updated || 0)) : [...matching].sort((a, b) => born(b) - born(a));
  /* v240: select many (or all) and delete them together */
  const [selOn, setSelOn] = useState(false), [sel, setSel] = useState(() => new Set());
  useEffect(() => { setSel(new Set()); setSelOn(false); }, [mode, kind, filter]);
  useEffect(() => { setSel((o) => { const ids = new Set(shown.map((p) => p.id)), n = new Set([...o].filter((id) => ids.has(id))); return n.size === o.size ? o : n; }); }, [shown.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const canSel = mode !== "dash" && (isDraftList ? !!onDiscardMany : !!onDeleteMany);
  const tog = (id) => setSel((o) => { const n = new Set(o); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const allSel = shown.length > 0 && shown.every((p) => sel.has(p.id));
  const delSel = () => { const list = shown.filter((p) => sel.has(p.id)); if (!list.length) return; const ok = isDraftList ? onDiscardMany(list) : onDeleteMany(list); if (ok) { setSel(new Set()); setSelOn(false); } };
  /* draw 12 cards first, the rest as you scroll (keeps the page instant with many projects) */
  const [limit, setLimit] = useState(12), more = useRef(null);
  const [menuAt, setMenuAt] = useState(null), menuRef = useRef(null);
  /* place the menu under the ⋯ button, or above it when there's no room below; close it on scroll / outside click */
  const menuPos = (a) => { if (!a) return {}; const H = 300, below = a.y + 6 + H < window.innerHeight; return { left: Math.max(8, Math.min(a.x - 296, window.innerWidth - 306)), ...(below ? { top: a.y + 6 } : { bottom: Math.max(8, window.innerHeight - a.top + 6) }) }; };
  useEffect(() => { if (!menu) return; const close = (e) => { if ((menuRef.current && menuRef.current.contains(e.target)) || (e.target.closest && e.target.closest('.dots'))) return; setMenu(null); }; window.addEventListener("mousedown", close); window.addEventListener("scroll", close, true); window.addEventListener("resize", close); return () => { window.removeEventListener("mousedown", close); window.removeEventListener("scroll", close, true); window.removeEventListener("resize", close); }; }, [menu]);
  useEffect(() => { setLimit(12); }, [mode, filter, query, kind]);
  useEffect(() => {
    const el = more.current; if (!el || limit >= shown.length) return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) setLimit((n) => n + 12); }, { rootMargin: "600px" });
    io.observe(el); return () => io.disconnect();
  }, [limit, shown.length]);

  /* ---------- numbers for the dashboard ---------- */
  const st = useMemo(() => {
    const now = Date.now(), wk = (arr, f) => arr.filter((x) => now - f(x) < 7 * DAY).length, pwk = (arr, f) => arr.filter((x) => now - f(x) >= 7 * DAY && now - f(x) < 14 * DAY).length;
    const views = events.filter((e) => e.t === "view");
    const created = (p) => p.created || p.updated || 0;
    const days = [...Array(7)].map((_, i) => { const d = new Date(now - (6 - i) * DAY); d.setHours(0, 0, 0, 0); const a = d.getTime(), b = a + DAY;
      return { label: d.toLocaleDateString("en-IN", { weekday: "short" }), views: views.filter((e) => e.ts >= a && e.ts < b).length, leads: leads.filter((l) => l.ts >= a && l.ts < b).length }; });
    return {
      total: projects.length, tTotal: wk(projects, created), landing: projects.filter((p) => p.type !== "website").length, website: projects.filter((p) => p.type === "website").length,
      leads: leads.length, tLeads: pct(wk(leads, (l) => l.ts), pwk(leads, (l) => l.ts)), views: views.length, tViews: pct(wk(views, (e) => e.ts), pwk(views, (e) => e.ts)),
      wLeads: wk(leads, (l) => l.ts), wViews: wk(views, (e) => e.ts),
      pub: projects.filter((p) => p.status === "published").length, draft: projects.filter((p) => p.status !== "published").length, dom: projects.filter((p) => p.domain).length,
      days,
    };
  }, [projects, leads, events]); // eslint-disable-line react-hooks/exhaustive-deps

  const list = (
    <>
      {(mode === "dash" || mode === "all") && sharedBlock}
      <div className={"db-lh" + (mode === "all" ? " pj-oneline" : "")}>{mode === "all" ? <div className="pj-kinds pj-k1">{[["all", "All", projects.length, "layers"], ["website", "Websites", nWeb, "globe"], ["landing", "Landing", nLand, "pages"], ["domain", "Domain", nDom, "link"], ["drafts", "Drafts", drafts.length, "pen"]].map(([k, l, n, ic]) => (
        <button key={k} className={kind === k ? "on" : ""} onClick={() => setKind(k)}><Icon n={ic} s={15} /><b>{l}</b><em>{n}</em></button>))}</div>
        : <h2>{mode === "website" ? "Your websites" : mode === "landing" ? "Your landing pages" : "Recent projects"} <span>({mode === "dash" && !query ? shown.length + " of " + typed.length : typed.length})</span></h2>}
        {mode === "dash" && typed.length > 3 && <button className="link db-all" onClick={() => onViewAll && onViewAll()}>View all {typed.length} →</button>}
        <div className="grow" />
        {onRestore && mode !== "dash" && <button className="pj-restore" onClick={onRestore} title="Bring back projects — look in every saved copy (this browser, your server and its backups, Supabase) for projects missing from this list">{mode === "all" ? "↺" : "↺ Bring back projects"}</button>}
        {onShare && mode !== "dash" && <button className="sh-open" onClick={onShare} title="Share with users — give your designs to customer accounts, they get their own editable copy">{mode === "all" ? "🎁 Share" : "🎁 Share with users"}</button>}
        {canSel && shown.length > 0 && <button className={"pj-selbtn" + (selOn ? " on" : "")} onClick={() => { setSelOn(!selOn); setSel(new Set()); }}>{selOn ? <><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>Cancel</> : <><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><path d="m8 12.5 2.8 2.8L16.5 9" /></svg>Select</>}</button>}
        <div className="chips" style={{ margin: 0 }}>{["All", "Published", "Not live"].map((f) => <button key={f} className={filter === f ? "on" : ""} onClick={() => setFilter(f)}>{f}</button>)}</div>
        {mode === "all" && <button className="pri pj-new" onClick={() => onNew("landing")} title="New project">＋ New</button>}</div>
      {selOn && <div className="pj-selbar"><label className="pj-selall"><input type="checkbox" checked={allSel} onChange={() => setSel(allSel ? new Set() : new Set(shown.map((p) => p.id)))} /><i className={"pj-cb" + (allSel ? " on" : sel.size ? " some" : "")}>{allSel ? <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg> : sel.size ? <b /> : null}</i><span>{allSel ? "All selected" : "Select all"} <em>({shown.length})</em></span></label>
        <b>{sel.size} selected</b><div className="grow" />
        <button className="pj-seldel" disabled={!sel.size} onClick={delSel}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" /></svg>{isDraftList ? "Delete for good" : "Delete (to Drafts)"}{sel.size ? ` · ${sel.size}` : ""}</button></div>}
      {!shown.length && isDraftList && !query ? (
        <div className="empty pj-dempty"><span className="pj-dempty-i">📝</span><b>Nothing in Drafts</b><p className="mut">Deleted projects come here first and stay for 30 days — you can save them back any time.</p></div>
      ) : !shown.length ? (
        <div className="empty"><b>{typed.length ? "Nothing matches" : mode === "website" ? "No websites yet" : mode === "landing" ? "No landing pages yet" : "Nothing here yet"}</b><p className="mut">Create one from a template, with AI, or import an existing HTML file.</p>
          <button className="pri" onClick={() => onNew(mode === "website" ? "website" : "landing")}>＋ Create new</button> <button onClick={onImport}>Import HTML</button>{onRestore && !typed.length && <> <button className="pj-restore big" onClick={onRestore}>↺ My projects are missing — bring them back</button></>}</div>
      ) : (
        <div className={(mode === "dash" && !query ? "grid pc-grid" : "grid") + " pj-grid" + (phones ? " pj-phones" : "")}>{mob && <MobilePop p={mob} subs={subs} onClose={() => setMob(null)} onTab={onMobile} onFixMobile={onFixMobile && ((x) => { onFixMobile(x); setMob(null); })} />}{shown.slice(0, limit).map((p) => (
          <div key={p.id} className={"card" + (selOn ? " pj-selc" : "") + (sel.has(p.id) ? " pj-sel" : "")} onPointerEnter={warm} onClick={() => (selOn ? tog(p.id) : onView ? onView(p) : onOpen(p.id))} onContextMenu={(e) => { e.preventDefault(); setMenu(p.id); }} title="Click to preview · right-click for more">
            {p.cover ? <div className={phones ? "pj-scr" : ""} style={phones ? { "--g": accentOf(p.pages[0].html) } : undefined}><div className="thumb pj-cover"><img src={p.cover} alt="" decoding="async" /></div></div>
              : phones ? <div className="pj-scr" style={{ "--g": accentOf(p.pages[0].html) }}><Thumb html={p.pages[0].html} mobile /></div> : <Thumb html={p.pages[0].html} img={p.coverY ? "" : tplImg(p)} y={p.coverY} />}
            {selOn && <span className={"pj-check" + (sel.has(p.id) ? " on" : "")} aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg></span>}
            <div className="cb">
              <div className="ct"><b>{p.name}</b></div>
              {(() => { const live = p.status === "published" ? liveAddr(p, subs) : "", ds = domainState(p, subs);
                return <div className={"pc-st " + (live ? "on" : "")}><i />{live ? "Live" : p.unsaved ? <b className="pc-unsaved">Draft · not saved{(p.kept || p.recovered) && draftDays ? <em className={"pc-ttl" + (/hour|min/.test(draftDays(p)) ? " soon" : "")} title="Drafts untouched for 30 days are deleted for good"> · deletes in {draftDays(p)}</em> : null}</b> : "Not live"}
                  {live ? <a className="pc-live" href={live} target="_blank" rel="noopener" onClick={(e) => e.stopPropagation()} title="Open the live website">{live.replace(/^https?:\/\//, "").replace(/\/$/, "")} ↗</a> : <span className="mut">· not live yet</span>}
                  {live && ds === "needs" && onDomain && <span className="pc-need" title="Only on the temporary link — give it a domain">no domain</span>}</div>; })()}
              {p.unsaved ? <div className="db-cardbtns" onClick={(e) => e.stopPropagation()}>
                <button onClick={() => onOpen(p.id)}><Icon n="pen" s={14} /> Edit</button>
                {onSaveDraft && <button className="pri" onClick={() => onSaveDraft(p)}>💾 Save to projects</button>}
                {onDiscardDraft && <button className="del" onClick={() => onDiscardDraft(p)} title="Delete this draft" aria-label="Delete this draft"><Icon n="trash" s={16} /></button>}
              </div> : <div className="db-cardbtns" onClick={(e) => e.stopPropagation()}>
                <button onClick={() => onOpen(p.id)}><Icon n="pen" s={14} /> Edit</button>
                {onPreview && <button onClick={act(onPreview, p)}><Icon n="eye" s={14} /> Preview</button>}
                {onDomain && p.status === "published" && <button className="dom" onClick={act(onDomain, p)} title="Connect a domain or free subdomain">🌐 Domain</button>}
                <button className="pri" onClick={act(onPublish, p)}>🚀 {p.status === "published" ? "Update" : "Publish"}</button>
                <button className="pj-mob2" title="See it on a phone" aria-label="Mobile view" onClick={(e) => { e.stopPropagation(); setMob(p); }}><svg width="20" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><rect x="6" y="2" width="12" height="20" rx="3" /><path d="M11 18h2" /></svg></button>
              </div>}
            </div>
            {!p.unsaved && <button className="dots" onClick={(e) => { e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); setMenuAt({ x: r.right, y: r.bottom, top: r.top }); setMenu(menu === p.id ? null : p.id); }}>⋯</button>}
            {menu === p.id && createPortal(
              /* v159: the menu floats above everything (it used to be cut off inside the card) */
              <div className="pj-menu pj-menu2" ref={menuRef} style={menuPos(menuAt)} onClick={(e) => e.stopPropagation()} onMouseDown={(e) => e.stopPropagation()}>
                {/* v204: a compact 2-column menu (it was long and took a lot of space) */}
                <div className="pm-i" onClick={() => onOpen(p.id)}><i>✏️</i>Edit</div>
                {onPreview && <div className="pm-i" onClick={act(onPreview, p)}><i>↗</i>New tab</div>}
                {onCanvas && p.type !== "website" && <div className="pm-i" onClick={() => { setMenu(null); onCanvas(p); }}><i>🎨</i>Canvas</div>}
                <div className="pm-i" onClick={act(onPublish, p)}><i>🚀</i>{p.status === "published" ? "Republish" : "Publish"}</div>
                <div className="pm-i" onClick={act(onRename, p)}><i>✍️</i>Rename</div>
                <div className="pm-i" onClick={act(onDuplicate, p)}><i>⧉</i>Duplicate</div>
                {onSaveTpl && <div className="pm-i" onClick={act(onSaveTpl, p)}><i>★</i>Save as template</div>}
                {onSaveForms && <div className="pm-i" onClick={act(onSaveForms, p)} title="Save its forms in Forms"><i>📋</i>Save forms</div>}
                {onCover && <div className="pm-i" onClick={act(onCover, p)} title="Choose what this project's card shows"><i>🖼</i>Thumbnail</div>}
                
                {onDomain && p.status === "published" && <div className="pm-i" onClick={act(onDomain, p)}><i>🌐</i>Domain</div>}
                {p.status === "published" && <div className="pm-i" onClick={act(onUnpublish, p)}><i>⏸</i>Unpublish</div>}
                {onShare && <div className="pm-i pm-wide pj-mshare" onClick={act(onShare, p)}><i>🎁</i>Share with users</div>}
                <div className="pm-i pm-wide red" onClick={act(onDelete, p)} title="Goes to Drafts first — delete it for good from there"><i>🗑</i>Delete <small>(goes to Drafts)</small></div>
              </div>, document.body)}
          </div>))}
          {mode === "dash" && !query && <div className="pc-help">
            <div className="pc-hh"><span>🎧</span><b>Need help?</b></div><p>Quick guides to get your site live.</p>
            <button onClick={onTemplates}>Start from a template →</button><button onClick={() => onViewAll && onViewAll("domains")}>Connect a domain →</button><button onClick={() => onViewAll && onViewAll("pixels")}>Add tracking pixels →</button>
          </div>}</div>
      )}
    </>
  );

  if (mode !== "dash") return (
    <div onClick={() => setMenu(null)}>
      {mode !== "all" && <div className="top"><div><h1>{mode === "website" ? "Websites" : mode === "landing" ? "Landing Pages" : "All projects"}</h1><p className="mut">{mode === "website" ? "Multi-page sites with a shared menu." : mode === "landing" ? "Single pages built to convert — offers, events, sign-ups." : "Every website and landing page you've built."}</p></div>
        <button className="pri big" onClick={() => onNew(mode === "website" ? "website" : "landing")}>＋ New {mode === "website" ? "website" : mode === "landing" ? "landing page" : "project"}</button></div>}
      {shown.length > limit && <div ref={more} className="pc-more">Loading more projects…</div>}
      {list}
    </div>
  );

  return (
    <div className="dh-home" onClick={() => setMenu(null)}>
      {/* v219: new top — launch bar, numbers with project status, visitor journey + conversion gauge */}
      <LaunchBar onNew={onNew} onConsult={onConsult} leads7={st.wLeads} />
      <StatBoard st={st} onViewAll={onViewAll} onLeads={onLeads} onAnalytics={onAnalytics} />
      <Journey events={events} leads={leads} onAsk={() => onConsult && onConsult({ tab: "ask", ask: "Why isn't my page performing well?" })} onAnalytics={onAnalytics} onGo={(v) => onViewAll && onViewAll(v)} />

      {/* AI Consultant suggestions · featured templates */}
      <div className="db-row2">
        <AiCard projects={projects} events={events} leads={leads} onNew={onNew} onConsult={(o) => (o && o.go ? onViewAll && onViewAll(o.go) : onConsult(o))} onOpen={onOpen} user={user} />
        <AiLink />
        <FeaturedTpl onUse={onUseTpl} onAll={onTemplates} />
      </div>

      <DashFooter onNew={onNew} onGo={(v) => onViewAll && onViewAll(v)} onTemplates={onTemplates} onLeads={onLeads} onAnalytics={onAnalytics} onConsult={onConsult} />
    </div>
  );
}
