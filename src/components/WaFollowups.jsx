// v243/v244 — WhatsApp Follow-up Studio (crecapo.tech/whatsapp/follow-ups). Separate from the Forms follow-ups.
// Plans (day-wise lead sequences or calendar dates), Templates (Meta status), Audience (who is in which plan), Reports (every message).
// Custom messages go out as normal text only inside the 24-hour window; outside it a Meta-approved backup template is used.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { WaPhone } from "./WaPhone.jsx";
import { wb, fmtPhone, initials, colorOf, listTime, windowLeft, fmtLeft, tplBody, tplPart, varCount, fillVars, langName, STATUS_PILL, scoreOf, TEMP_L } from "./waKit.js";

const I = ({ n, s = 18 }) => {
  const P = {
    plan: <><path d="M4 6h16M4 12h10M4 18h7" /><circle cx="18" cy="16" r="3" /><path d="M18 14.6V16l.9.9" /></>,
    doc: <><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></>,
    users: <><circle cx="9" cy="8" r="3.2" /><path d="M3.5 19a5.5 5.5 0 0 1 11 0" /><circle cx="17" cy="9" r="2.4" /><path d="M15.5 14.2A4.5 4.5 0 0 1 21 18.5" /></>,
    chart: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
    plus: <path d="M12 5v14M5 12h14" />, back: <path d="m15 18-6-6 6-6" />, play: <path d="M7 5v14l11-7z" />, pause: <><path d="M8 5v14M16 5v14" /></>,
    edit: <><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="m13.5 6.5 4 4" /></>, copy: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></>,
    trash: <><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></>, send: <path d="m4 12 16-8-6 16-3-7z" />, sync: <><path d="M20 11a8 8 0 0 0-14.5-4.5L4 8M4 13a8 8 0 0 0 14.5 4.5L20 16" /><path d="M4 4v4h4M20 20v-4h-4" /></>,
    clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>, stop: <rect x="6" y="6" width="12" height="12" rx="2" />, x: <path d="M6 6l12 12M18 6 6 18" />,
    check: <path d="m5 12.5 4.5 4.5L19 7.5" />, warn: <><path d="M12 4 2.5 20h19z" /><path d="M12 10v4M12 17.5v.01" /></>, cal: <><rect x="3.5" y="5" width="17" height="15" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
    bolt: <path d="M13 3 5 14h6l-1 7 8-11h-6z" />, retry: <><path d="M4 12a8 8 0 1 0 2.5-5.8" /><path d="M4 4v5h5" /></>, search: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></>,
  };
  return <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[n]}</svg>;
};

const TZS = [["Asia/Kolkata", "India (IST)"], ["Asia/Dubai", "Dubai"], ["Asia/Singapore", "Singapore"], ["Europe/London", "London"], ["America/New_York", "New York"], ["America/Los_Angeles", "Los Angeles"], ["Australia/Sydney", "Sydney"]];
const WHO = [["new", "New chats from now", "Everyone who messages you after you turn it on"], ["form", "Form sign-ups", "Everyone who fills one of your forms (forms with WhatsApp → My WhatsApp Business)"], ["all", "All chats", "Everyone in your Inbox + new ones"], ["leads", "Leads", "Hot & warm chats and saved leads"], ["hot", "Hot only", ""], ["warm", "Warm only", ""], ["pick", "Pick chats", "Only the chats you choose"]];
const WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const ST = { draft: ["Draft", "mut"], active: ["Active", "ok"], paused: ["Paused", "warn"], stopped: ["Stopped", "bad"], ended: ["Ended", "mut"] };
const today = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const addDays = (ymd, n) => { const d = new Date(ymd + "T12:00:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const nice = (ymd) => (ymd ? new Date(ymd + "T12:00:00").toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" }) : "");
const when = (ms) => (ms ? new Date(ms).toLocaleString([], { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "—");
const sid = () => Math.random().toString(36).slice(2, 10).replace(/[^a-z0-9]/g, "x").padEnd(8, "x");
const tinfo = (t) => { const h = tplPart(t, "HEADER"), f = h ? String(h.format || "TEXT").toUpperCase() : ""; return { ok: String(t.status).toUpperCase() === "APPROVED", vars: varCount(tplBody(t)), media: ["IMAGE", "VIDEO", "DOCUMENT"].includes(f) && !t.hurl, hdr: f }; };   /* v264: a picture template works when its picture is saved with it */
const tplKey = (t) => t.name + "|" + t.lang;
/* a failed / skipped message that was later sent (retry) no longer needs attention */
const fixedSet = (log) => { const ok = new Set(); log.forEach((e) => { if (e.st === "sent" && e.k) ok.add(e.plan + "|" + e.p + "|" + e.k); }); return ok; };
const needsFix = (e, ok) => (e.st === "failed" || e.st === "skipped") && !ok.has(e.plan + "|" + e.p + "|" + e.k);

/* the example from the brief: Day 1 welcome … Day 30 last follow-up */
const SUGGEST = {
  7: [[1, "Welcome", "Hi {{name}} 👋 Thanks for reaching out! I'm here if you have any questions."], [3, "Introduction", "Hi {{name}}, a quick look at what we do — reply and I'll share details that fit you."], [5, "Reminder", "Hi {{name}}, still interested? Tell me what you're looking for."], [7, "Last follow-up", "Hi {{name}}, last message from me — reply anytime and we'll pick it up."]],
  15: [[1, "Welcome", "Hi {{name}} 👋 Thanks for reaching out!"], [3, "Introduction", "Hi {{name}}, here's how we can help you."], [7, "Reminder", "Hi {{name}}, are you still interested?"], [11, "Offer", "Hi {{name}}, we have a special offer for you this week."], [15, "Last follow-up", "Hi {{name}}, shall we go ahead? Just reply YES."]],
  30: [[1, "Welcome", "Hi {{name}} 👋 Welcome! Thanks for contacting us."], [3, "Introduction", "Hi {{name}}, here's a short intro to our business and how we help."], [7, "Reminder", "Hi {{name}}, just checking — are you still interested?"], [15, "Offer", "Hi {{name}}, we have an offer for you this month 🎁"], [25, "Final reminder", "Hi {{name}}, would you like to go ahead? Reply and we'll set it up."], [30, "Last follow-up", "Hi {{name}}, this is our last message. We're here whenever you're ready."]],
  60: [[1, "Welcome", "Hi {{name}} 👋 Thanks for reaching out!"], [5, "Introduction", "Hi {{name}}, here's how we can help."], [10, "Reminder", "Hi {{name}}, still interested?"], [20, "Offer", "Hi {{name}}, a special offer for you."], [35, "Check-in", "Hi {{name}}, how are things? Can we help?"], [50, "Final reminder", "Hi {{name}}, shall we go ahead?"], [60, "Last follow-up", "Hi {{name}}, last message from us — reply anytime."]],
};
const blankStep = (d, title = "", text = "") => ({ id: sid(), d, title, type: "text", tpl: "", lang: "en", vars: [], text, fb: { tpl: "", lang: "en" }, mt: "image", url: "", fname: "", btns: [] });
/* v265: "Inside 24h" — free messages timed from the customer's last message (d = minutes) */
const WIN_SUGGEST = [[10, "Thanks", "Hi {{name}} 👋 Thanks for your message! Here's a quick overview of how we can help you."], [60, "Details", "Hi {{name}}, sharing the details here. Any question? Just reply 🙂"], [180, "Check-in", "Hi {{name}}, did you get a chance to look? Shall I book it for you?"], [1200, "Last reminder", "Hi {{name}}, a quick reminder before this chat closes — reply YES and we'll take it forward."]];
const WIN_AT = ["11:00", "14:00", "18:00", "20:30"];
const addHm = (hm, h) => { const [a, b] = String(hm || "10:00").split(":").map(Number); const t = ((a * 60 + b + h * 60) % 1440 + 1440) % 1440; return String(Math.floor(t / 60)).padStart(2, "0") + ":" + String(t % 60).padStart(2, "0"); };
const hm12 = (hm) => { const [a, b] = String(hm || "").split(":").map(Number); if (isNaN(a)) return ""; return (a % 12 || 12) + ":" + String(b).padStart(2, "0") + (a < 12 ? " AM" : " PM"); };
const minLbl = (m) => (m >= 60 ? (Math.round((m / 60) * 10) / 10) + " h" : m + " min");
const blankPlan = () => ({ id: "", name: "", kind: "seq", rep: "monthly", who: "new", picks: [], start: today(), end: "", at: "10:00", tz: "Asia/Kolkata", stopReply: true, stopConv: true, cap: 0, steps: [], dur: 30 });
const planLine = (p) => p.kind === "win" ? `Free messages · 24 h · ${p.steps.length} message${p.steps.length === 1 ? "" : "s"} at ${p.steps.map((s) => (s.at ? hm12(s.at) : "+" + minLbl(+s.d))).join(", ")}` : p.kind === "seq"
  ? `Lead sequence · ${p.steps.length} message${p.steps.length === 1 ? "" : "s"} over ${Math.max(...p.steps.map((s) => +s.d || 1), 1)} days`
  : p.rep === "monthly" ? `Every month on ${p.steps.map((s) => s.d).join(", ")}` : p.rep === "weekly" ? `Every ${p.steps.map((s) => WEEK[s.d]).join(", ")}` : p.rep === "daily" ? `Every day · ${p.steps.length} rotating message${p.steps.length === 1 ? "" : "s"}` : `On ${p.steps.map((s) => nice(s.d)).join(", ")}`;
const whoLine = (p) => (p.who === "pick" ? `${(p.picks || []).length} picked chats` : (WHO.find((w) => w[0] === p.who) || WHO[0])[1]);

/* v245: one simple page inside WhatsApp — tabs on top (no separate dashboard / side menu) */
/* v246: the side journey (from the "Follow-up Funnel" design) — numbers only, the open step glows, a flowing line leads to the next */
const TABS = [["plans", "Plans", "Decide what goes when"], ["templates", "Templates", "Get messages approved"], ["scores", "Audience", "Who gets them · lead scores"], ["test", "Test lab", "Check before going live"], ["activity", "Reports", "See what worked"]];
/* v247: the reminder is no longer its own step — a slim row under Plans opens it */
const HEADS = { plans: ["Automation plans", "Choose which message goes on which day. Plans run on the server — even when Crecapo is closed."], templates: ["Templates", "The same templates as WhatsApp → Templates. Only approved ones can reach people after 24 hours."], scores: ["Audience · lead scores", "Everyone who chatted with you, ranked 1–10. Add people to a plan in one click."], test: ["Test lab", "See exactly what customers will get — a preview here (nothing is sent), or real messages to your own phone."], activity: ["Reports", "Every follow-up message and what happened to it."], reminder: ["WhatsApp reminder", "A gentle nudge when a customer stops replying — set once, runs by itself."] };
/* numbers that count up when they appear */
const Count = ({ n }) => { const [v, setV] = useState(0); useEffect(() => { if (!n) { setV(0); return undefined; } let c = 0; const step = Math.max(1, Math.ceil(n / 16)); const t = setInterval(() => { c = Math.min(n, c + step); setV(c); if (c >= n) clearInterval(t); }, 40); return () => clearInterval(t); }, [n]); return <>{v}</>; };

export default function WaFollowups({ me, tpls = [], loadTpls, go }) {
  const [view, setView] = useState(() => { try { const t = sessionStorage.getItem("lb_fu_tab"); sessionStorage.removeItem("lb_fu_tab"); return TABS.some((x) => x[0] === t) || t === "reminder" ? t : "plans"; } catch { return "plans"; } });
  const [data, setData] = useState(null), [err, setErr] = useState("");
  const [edit, setEdit] = useState(null), [testPlan, setTestPlan] = useState(null);
  const [convs, setConvs] = useState(null);
  const [toast, setToast] = useState("");
  const flash = (t) => { setToast(t); clearTimeout(flash.t); flash.t = setTimeout(() => setToast(""), 3200); };
  const load = useCallback(() => wb("fu").then((r) => { setData(r); setErr(""); return r; }).catch((e) => setErr(e.message)), []);
  const loadConvs = useCallback(() => wb("poll", { since: 0 }).then((r) => setConvs(r.convs || [])).catch(() => setConvs([])), []);
  useEffect(() => { load(); loadConvs(); const t = setInterval(load, 30000); return () => clearInterval(t); }, [load, loadConvs]);
  const RANK = { active: 0, paused: 1, draft: 2, stopped: 3, ended: 4 };
  const plans = data ? [...data.plans].sort((a, b) => (RANK[a.st] ?? 5) - (RANK[b.st] ?? 5) || b.upd - a.upd) : [];
  const nAttn = data ? (() => { const ok = fixedSet(data.log); return data.log.filter((e) => needsFix(e, ok)).length; })() : 0;
  const badge = { plans: plans.length, templates: (tpls || []).filter((t) => String(t.status).toUpperCase() === "APPROVED").length, scores: convs ? convs.filter((c) => c.cnt > 0).length : 0, activity: nAttn };
  const openTest = (p) => { setTestPlan(p); setEdit(null); setView("test"); };

  const at = edit ? 0 : Math.max(0, TABS.findIndex((t) => t[0] === view));
  const [hT, hS] = edit ? [edit.id ? "Edit plan" : "Create new plan", "Pick the days, write the messages, then test it before you turn it on."] : HEADS[view];
  return (
    <div className="fu3 fu4">
      <div className="fu4-side">
        <div className="fu4-brand"><span className="fu4-logo"><svg width="22" height="22" viewBox="0 0 24 24" fill="#fff" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z" /></svg></span><div><b>Follow-up Studio</b><small><i />WhatsApp automations</small></div></div>
        <div className="fu4-nav" role="list" aria-label="Follow-up steps">{TABS.map(([k, l, sub], i) => { const on = i === at; return (
          <div key={k} className="fu4-st">
            {i < TABS.length - 1 && <><span className={"fu4-line " + (i <= at ? "flowOn" : "flowOff")} aria-hidden="true" /><svg className="fu4-bob" width="16" height="11" viewBox="0 0 12 9" aria-hidden="true"><path d="M1.5 1.5 6 6.5l4.5-5" fill="none" stroke={i <= at ? "#128C7E" : "#7ccfb0"} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" /></svg></>}
            <button className={"fu4-step" + (on ? " on" : "")} style={{ animationDelay: 0.15 + i * 0.08 + "s" }} onClick={() => { setEdit(null); setView(k); }} aria-current={on ? "step" : undefined}>
              <span className={"fu4-dot" + (on ? " pulse" : "")}>{i + 1}</span>
              <span className="fu4-tx"><b>{l}</b><small>{sub}</small></span>
              {badge[k] > 0 && <em className={k === "activity" ? "warn" : ""}>{badge[k]}</em>}
            </button>
          </div>); })}</div>
        <div className="fu4-rule">
          <div className="fu4-rule-h"><span className="fu4-ring"><svg width="44" height="44" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="26" r="22" fill="none" stroke="rgba(255,255,255,.14)" strokeWidth="5" /><circle className="ring" cx="26" cy="26" r="22" fill="none" stroke="#25D366" strokeWidth="5" strokeLinecap="round" strokeDasharray="138.2" /></svg><b>24h</b></span><div><b>The 24-hour rule</b><small>WhatsApp policy</small></div></div>
          <p>Within 24 h of a customer's last message you can send any text. After that WhatsApp only allows <span className="mark">Meta-approved templates</span> — so give custom messages a backup template.</p>
        </div>
      </div>
      <div className="fu4-main">
      {!edit && <div className="fu4-top"><div><h2 key={hT}>{hT}</h2><p>{hS}</p></div>{!edit && (view === "plans" || view === "templates") && <button className="fu3-new" onClick={() => (view === "templates" ? go("templates") : setEdit(blankPlan()))}><I n="plus" s={16} />{view === "templates" ? "New template" : "New plan"}</button>}</div>}
      {err && <div className="fus-err"><I n="warn" s={16} />{err}<button onClick={load}>Try again</button></div>}
      <div className="fu3-body" key={edit ? "edit" : view}>
        {!data && !err && <div className="fus-load"><i className="wbn-spin" />Loading your plans…</div>}
        {data && edit && <Editor init={edit} tpls={tpls} convs={convs || []} me={me} go={go} onTest={openTest} onClose={() => setEdit(null)} onSaved={(pl, on) => { setEdit(null); load(); setView("plans"); flash(on ? `“${pl.name}” is on — messages go out at ${pl.at} on their day` : `“${pl.name}” saved as a draft`); }} />}
        {data && !edit && view === "plans" && <Plans onReminder={() => setView("reminder")} convs={convs || []} data={{ ...data, plans }} me={me} onNew={(p) => setEdit(p || blankPlan())} onEdit={(p) => setEdit({ ...p, dur: 30 })} onTest={openTest} reload={load} flash={flash} />}
        {data && !edit && view === "test" && <TestLab plans={plans} init={testPlan} me={me} onEdit={(p) => setEdit({ ...p, dur: 30 })} onNew={() => setEdit(blankPlan())} flash={flash} />}
        {data && !edit && view === "scores" && <Audience convs={convs} data={data} setConvs={setConvs} reload={() => { load(); loadConvs(); }} flash={flash} />}
        {data && !edit && view === "activity" && <Reports data={data} reload={load} flash={flash} />}
        {data && !edit && view === "templates" && <TplView tpls={tpls} loadTpls={loadTpls} go={go} plans={plans} flash={flash} />}
        {data && !edit && view === "reminder" && <Reminder me={me} go={go} tpls={tpls} flash={flash} />}
      </div>
      </div>
      {toast && <div className="fus-toast" role="status"><I n="check" s={16} />{toast}</div>}
    </div>
  );
}

/* ================= Plans ================= */
function PlanMenu({ p, busy, act }) {
  const [o, setO] = useState(false);
  useEffect(() => { if (!o) return undefined; const f = () => setO(false); setTimeout(() => document.addEventListener("click", f), 0); return () => document.removeEventListener("click", f); }, [o]);
  return <span className="fu3-more"><button className="fus-ib" title="More" onClick={() => setO(!o)}><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="19" cy="12" r="2" /></svg></button>{o && <span className="fu3-menu">
    <button disabled={busy} onClick={() => act(p, () => wb("fu_dup", { id: p.id }), "Copy made — it's a draft")}><I n="copy" s={14} />Duplicate</button>
    {p.st === "active" || p.st === "paused" ? <button disabled={busy} onClick={() => { if (window.confirm(`Stop “${p.name}”? Nobody gets more messages from it. You can turn it on again later.`)) act(p, () => wb("fu_state", { id: p.id, do: "stop" }), "Stopped"); }}><I n="stop" s={13} />Stop for good</button>
      : <button className="del" disabled={busy} onClick={() => { if (window.confirm(`Delete “${p.name}”? Messages already sent stay in the chats and Activity.`)) act(p, () => wb("fu_del", { id: p.id }), "Plan deleted"); }}><I n="trash" s={14} />Delete</button>}
  </span>}</span>;
}
function Plans({ onReminder, data, me, onNew, onEdit, onTest, reload, flash, convs = [] }) {
  const [busy, setBusy] = useState(""), [add, setAdd] = useState(null);
  const act = async (p, fn, msg) => { setBusy(p.id); try { await fn(); await reload(); if (msg) flash(msg); } catch (e) { flash("⚠ " + e.message); } setBusy(""); };
  const okSet = fixedSet(data.log), attn = data.log.filter((e) => needsFix(e, okSet)).length;
  const tot = data.plans.reduce((a, p) => ({ on: a.on + (p.st === "active" ? 1 : 0), in: a.in + p.sum.live, sent: a.sent + p.sum.sent }), { on: 0, in: 0, sent: 0 });
  const presets = [
    ["🌱", "30-day lead follow-up", "Day 1, 3, 7, 15, 25 & 30", () => { const p = blankPlan(); p.name = "30 Days Customer Follow-up"; p.steps = SUGGEST[30].map(([d, t, x]) => blankStep(d, t, x)); return p; }],
    ["⚡", "Inside 24h (free)", "10 min, 1 h, 3 h, 20 h after they write", () => { const p = blankPlan(); p.name = "24h free follow-up"; p.kind = "win"; p.stopReply = false; p.steps = WIN_SUGGEST.map(([d, t, x]) => blankStep(d, t, x)); return p; }],
    ["🏷️", "Weekly offer", "Every Monday, 10 AM", () => { const p = blankPlan(); p.name = "Weekly offer"; p.kind = "cal"; p.rep = "weekly"; p.who = "leads"; p.steps = [{ ...blankStep(1, "Weekly offer", "Hi {{name}}, this week's offer is here 🎁 Reply to know more."), type: "tpl" }]; return p; }],
  ];
  const dayLbl = (p, x, i) => (p.kind === "win" ? (x.at ? hm12(x.at) : "+" + minLbl(+x.d)) : p.kind === "seq" ? "Day " + x.d : p.rep === "weekly" ? WEEK[x.d] : p.rep === "monthly" ? "Date " + x.d : p.rep === "once" ? nice(x.d).replace(/ \d{4}$/, "") : "#" + (i + 1));
  return (
    <div className="fu3-page">
      {!me.connected && <div className="fus-note warn"><I n="warn" s={16} /><span>WhatsApp isn't connected yet — build and test plans now, turn them on after connecting.</span></div>}
      <div className={"fu3-quick" + (me.drip && me.drip.on ? "" : " nrem")}>{me.drip && me.drip.on && <ReminderRow me={me} onOpen={onReminder} />}{presets.map(([ic, t, s, mk]) => <button key={t} className="fu3-recipe" onClick={() => onNew(mk())}><span>{ic}</span><b>{t}</b><small>{s}</small><i><I n="plus" s={14} /></i></button>)}</div>
      <div className="fu3-strip">
      </div>
      {!data.plans.length ? <div className="fu3-empty"><div className="fus-bars" aria-hidden="true">{[30, 55, 40, 80, 60, 95, 70].map((h, i) => <i key={i} style={{ "--h": h + "%", animationDelay: i * 0.08 + "s" }} />)}</div><b>No plans yet</b><p>Use a quick start above, or press <b>New plan</b> and choose your own days.</p></div>
        : <div className="fu3-grid">
          {data.plans.map((p, idx) => { const [sl, sc] = ST[p.st] || ST.draft, s = p.sum; return (
            <div key={p.id} className={"fu3-card st-" + p.st} style={{ animationDelay: idx * 0.05 + "s" }}>
              <div className="fu3-ch"><b title={p.name}>{p.name}</b><span className={"fus-tag " + sc}>{sl}</span></div>
              <small className="fu3-line">{planLine(p)}</small>
              <div className="fu3-days">{p.steps.slice(0, 5).map((x, i) => <span key={x.id} className={x.type}>{dayLbl(p, x, i)}</span>)}{p.steps.length > 5 && <span>+{p.steps.length - 5}</span>}</div>
              <div className="fu3-meta">{p.kind !== "win" && <span><I n="clock" s={13} />{p.at}</span>}<span><I n="users" s={13} />{whoLine(p)}</span>{p.stopReply && <span><I n="stop" s={11} />Stops on reply</span>}</div>
              <div className="fu3-nums"><span><b>{s.live}</b>in plan</span><span><b>{s.sent}</b>sent</span><span><b>{s.stop + s.fin}</b>done</span><span className={s.fail + s.skip ? "bad" : ""}><b>{s.fail + s.skip}</b>issues</span></div>
              <div className={"fu3-next" + (p.st === "active" && s.next ? " on" : "")}>{p.st === "active" ? (s.next ? <>Next: <b>{when(s.next)}</b></> : <span className="fu3-wait">{p.who === "pick" ? "Nobody picked yet" : p.who === "form" ? "Starts when someone fills a form" : p.kind === "win" || p.who === "new" ? "Starts when someone messages you" : "Nobody matches yet"} — or <button className="wba-link" onClick={() => setAdd(p)}>add people now</button></span>) : p.st === "draft" ? "Draft — test it, then turn it on" : p.st === "paused" ? "Paused — nothing goes out" : p.st === "ended" ? "Finished — end date passed" : "Stopped"}</div>
              <div className="fu3-acts">
                {p.st === "active" ? <button className="fus-b2" disabled={busy === p.id} onClick={() => act(p, () => wb("fu_state", { id: p.id, do: "pause" }), "Plan paused — no messages go out")}><I n="pause" s={13} />Pause</button>
                  : <button className="fus-b2 main" disabled={busy === p.id} onClick={() => act(p, () => wb("fu_state", { id: p.id, do: p.st === "draft" ? "activate" : "resume" }), p.st === "draft" ? "Plan is on ✓" : "Resumed ✓")}><I n="play" s={13} />{p.st === "draft" ? "Turn on" : "Resume"}</button>}
                <button className="fus-b2 add" onClick={() => setAdd(p)} title="Pick chats or type numbers — they start right away"><I n="users" s={13} />Add</button>
                <button className="fus-b2" onClick={() => onEdit(p)}><I n="edit" s={13} />Edit</button>
                <button className="fus-b2 ic" title="Test this plan" onClick={() => onTest(p)}><I n="send" s={13} /></button>
                <PlanMenu p={p} busy={busy === p.id} act={act} />
              </div>
            </div>); })}
        </div>}
      {add && <AddPeople plan={add} convs={convs} onClose={() => setAdd(null)} onDone={(r) => { setAdd(null); reload(); flash(r.added ? `${r.added} ${r.added === 1 ? "person" : "people"} added to “${add.name}”${add.st === "active" ? " — first message goes out " + (add.kind === "win" ? "after " + minLbl(+(add.steps[0] || {}).d || 0) : "on Day 1 at " + add.at) : " — turn the plan on to start"}` : "They are already in this plan"); }} />}
    </div>
  );
}

/* ================= Test (inside a phone) ================= */
function TestLab({ plans, init, me, onEdit, onNew, flash }) {
  const [pid, setPid] = useState(() => (init && init.id) || (plans[0] && plans[0].id) || "");
  const plan = init && (!init.id || init.id === pid) ? init : plans.find((p) => p.id === pid);
  const [mode, setMode] = useState("dry");
  const [sim, setSim] = useState(null), [busy, setBusy] = useState(""), [err, setErr] = useState(""), [replay, setReplay] = useState(0);
  const [num, setNum] = useState(() => { try { return localStorage.getItem("lb_fu_testnum") || ""; } catch { return ""; } }), [every, setEvery] = useState(5);
  const [tests, setTests] = useState(null);
  const loadTests = useCallback((stop) => wb("fu_tests", stop ? { stop } : {}).then((r) => setTests(r.tests)).catch(() => setTests([])), []);
  const runRef = useRef(false); runRef.current = !!(tests || []).some((x) => x.st === "run");
  useEffect(() => { loadTests(); const t = setInterval(() => { if (document.hidden) return; if (runRef.current) wb("tick").catch(() => {}).finally(() => loadTests()); else loadTests(); }, 10000); return () => clearInterval(t); }, [loadTests]);
  const body = (p) => { const b = { ...p }; delete b.sum; delete b.dur; return b; };
  const dry = async () => { if (!plan) return; setBusy("dry"); setErr(""); try { setSim(await wb("fu_sim", { plan: body(plan) })); setReplay((x) => x + 1); } catch (e) { setErr(e.message); setSim(null); } setBusy(""); };
  useEffect(() => { if (plan) dry(); }, [pid, init]); // eslint-disable-line react-hooks/exhaustive-deps
  const real = async () => { if (!plan) return; setBusy("real"); setErr(""); try { localStorage.setItem("lb_fu_testnum", num); } catch { /* */ } try { const r = await wb("fu_trun", { plan: body(plan), p: num, every }); setTests(r.tests); flash(`Test started — message 1 sent, then one every ${every < 60 ? every + " min" : every / 60 + " h"}`); } catch (e) { setErr(e.message); } setBusy(""); };
  const MODE = { text: ["Sends as your text", "ok"], tpl: ["Sends the approved template", "ok"], backup: ["Window closed → backup template", "warn"], skip: ["Skipped", "bad"] };
  const t0 = (tests || [])[0];
  const pp = sim && sim.people[0];
  if (!plan) return <div className="fu3-page"><div className="fu3-empty"><b>No plan to test yet</b><p>Create a plan first, then test it here.</p><button className="fus-b2 main" onClick={onNew}><I n="plus" s={14} />New plan</button></div></div>;
  return (
    <div className="fu3-page fu3-test">
      <div className="fu3-tl">
        <label className="fus-f"><span>Plan</span><select value={init && !init.id ? "__new" : pid} onChange={(e) => setPid(e.target.value)}>{init && !init.id && <option value="__new">{init.name || "New plan (not saved)"}</option>}{plans.map((p) => <option key={p.id} value={p.id}>{p.name} · {(ST[p.st] || ST.draft)[0]}</option>)}</select></label>
        <div className="fu3-seg">{[["dry", "Preview", "Nothing is sent"], ["real", "Send to my phone", "Real messages, fast"]].map(([k, l, s]) => <button key={k} className={mode === k ? "on" : ""} onClick={() => setMode(k)}><b>{l}</b><small>{s}</small></button>)}</div>
        {mode === "dry" ? <>
          <p className="fu3-help">A pretend run: the phone shows, day by day, the exact messages one customer would get from this plan — and any that WhatsApp would block. <b>Nothing is sent to anyone.</b></p>
          {sim && <div className="fu3-sum"><div><b><Count n={sim.aud.n} /></b><small>in this plan now</small></div><div><b>{pp ? pp.rows.filter((r) => r.mode !== "skip").length : 0}/{pp ? pp.rows.length : 0}</b><small>messages they get</small></div><div><b>{sim.aud.out}</b><small>opted out</small></div></div>}
          {sim && <div className="fu3-checks">{sim.good.map((g, i) => <div key={"g" + i} className="ok"><I n="check" s={13} />{g}</div>)}{sim.warn.map((g, i) => <div key={"w" + i} className="warn"><I n="warn" s={13} />{g}</div>)}</div>}
          <div className="fu3-row"><button className="fus-b2" disabled={busy === "dry"} onClick={dry}><I n="retry" s={13} />{busy === "dry" ? "Checking…" : "Run preview again"}</button><button className="fus-b2" onClick={() => onEdit(plan)}><I n="edit" s={13} />Edit plan</button></div>
        </> : <>
          <p className="fu3-help">Every day of the plan goes to <b>your own number</b>, one after another — so you see the real messages in minutes. It runs on the server; you can close this page.</p>
          <div className="fus-row2"><label className="fus-f"><span>Your WhatsApp number</span><input value={num} onChange={(e) => setNum(e.target.value)} placeholder="e.g. 91 98765 43210" /></label>
            <label className="fus-f"><span>One message every</span><select value={every} onChange={(e) => setEvery(+e.target.value)}>{[[2, "2 minutes"], [5, "5 minutes"], [15, "15 minutes"], [30, "30 minutes"], [60, "1 hour"], [180, "3 hours"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label></div>
          <div className="fu3-tip"><span>1</span><p>From that phone, send <b>“Hi”</b> to your business number first — it opens the 24-hour window, so custom messages go as normal text.</p></div>
          <div className="fu3-tip"><span>2</span><p>Press Start. Message 1 goes now, the rest follow on the time you picked.</p></div>
          <div className="fu3-row"><button className="fus-b2 main" disabled={!num.trim() || busy === "real" || !me.connected} onClick={real}><I n="send" s={14} />{busy === "real" ? "Starting…" : `Start real test (${plan.steps.length})`}</button>{t0 && t0.st === "run" && <button className="fus-b2" onClick={() => loadTests(t0.id)}><I n="stop" s={12} />Stop test</button>}<button className="fus-b2" onClick={() => onEdit(plan)}><I n="edit" s={13} />Edit the messages</button></div>
          <p className="fu3-help sm">The messages come from this plan — press <b>Edit the messages</b> to change their text, then start the test again.</p>
          {!me.connected && <small className="fus-hint">Connect WhatsApp to run a real test.</small>}
        </>}
        {err && <div className="fus-w bad"><I n="warn" s={13} />{err}</div>}
      </div>
      <div className="fu3-phone-w">
        <WaPhone name={me.vname || "Your business"} sub={mode === "dry" ? (pp ? (pp.sample ? "What a new lead would see" : "What " + pp.n + " would see") : "Preview") : t0 ? (t0.st === "run" ? `Test running · ${t0.log.length}/${t0.steps.length} sent` : t0.st === "done" ? "Test finished" : "Test stopped") : "No test yet"}>
          {mode === "dry" ? (!pp ? <div className="fu3-pe">{busy === "dry" ? "Simulating…" : "Pick a plan"}</div> : <div className="fu3-chat" key={replay}>
            {pp.rows.map((r, i) => <div key={i} className="fu3-msg" style={{ animationDelay: 0.15 + i * 0.35 + "s" }}>
              <span className="fu3-day">{/^\d{4}-/.test(r.day) ? nice(r.day).replace(/ \d{4}$/, "") : r.day} · {new Date(r.at).toLocaleString([], { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span>
              <div className={"fu3-bub " + r.mode}>{(r.mode === "tpl" || r.mode === "backup") && <small className="fu3-btag">Template · {r.tpl}</small>}<p>{r.tx || (r.kind === "tpl" ? "Template: " + r.tpl : "…")}</p><time>{p2(r.at)}{r.mode !== "skip" && " ✓✓"}</time></div>
              <span className={"fu3-res " + MODE[r.mode][1]}>{r.mode === "skip" ? "⚠ " + r.why : "✓ " + MODE[r.mode][0]}</span>
            </div>)}</div>)
            : (!t0 ? <div className="fu3-pe">Start a real test — the messages appear here as they are sent.</div> : <div className="fu3-chat">
              {t0.log.map((r) => <div key={r.i} className="fu3-msg"><span className="fu3-day">{typeof r.d === "number" ? "Day " + r.d : r.title || "#" + (r.i + 1)} · sent {new Date(r.t * 1000).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span>
                <div className={"fu3-bub " + (r.st === "sent" ? (r.as === "text" ? "text" : "tpl") : "skip")}><p>{r.tx || r.title || "Message"}</p><time>{new Date(r.t * 1000).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}{r.st === "sent" && " ✓"}</time></div>
                {r.st !== "sent" && <span className="fu3-res bad">⚠ {r.why}</span>}</div>)}
              {t0.st === "run" && t0.i < t0.steps.length && <div className="fu3-msg"><div className="fu3-bub wait"><p>⏳ Message {t0.i + 1} at {new Date(t0.a + t0.i * t0.every * 60000).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</p></div></div>}
              {t0.st === "run" && !t0.open && <span className="fu3-res warn">Window closed on this number — send “Hi” from it so text messages can go.</span>}
            </div>)}
        </WaPhone>
        {mode === "dry" && pp && <button className="fus-replay" onClick={() => setReplay((x) => x + 1)}><I n="retry" s={13} />Replay</button>}
      </div>
    </div>
  );
}
const p2 = (ms) => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

/* ================= Editor ================= */
function Editor({ init, tpls, convs, me, go, onClose, onSaved, onTest }) {
  const [p, setP] = useState(() => ({ ...blankPlan(), ...init, steps: (init.steps || []).map((s, i) => ({ ...blankStep(s.d), ...s, at: s.at || (init.kind === "win" ? WIN_AT[i % 4] : ""), fb: { tpl: "", lang: "en", ...(s.fb || {}) } })) }));
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(""), [err, setErr] = useState(""), [pickQ, setPickQ] = useState(""), [testP, setTestP] = useState(""), [testI, setTestI] = useState(null), [testMsg, setTestMsg] = useState(null);
  const up = (o) => setP((x) => ({ ...x, ...o }));
  const upS = (i, o) => setP((x) => ({ ...x, steps: x.steps.map((s, j) => (j === i ? { ...s, ...o } : s)) }));
  const appr = useMemo(() => tpls.filter((t) => tinfo(t).ok && !tinfo(t).media), [tpls]);
  const byKey = useMemo(() => Object.fromEntries(tpls.map((t) => [tplKey(t), t])), [tpls]);
  const seq = p.kind === "seq", win = p.kind === "win", dates = p.kind === "cal" && p.rep === "once";
  const by = (init.sum && init.sum.by) || {};
  const setDates = () => setP((x) => ({ ...x, kind: "cal", rep: "once", stopReply: true, start: today(), end: "", steps: (x.steps.length ? x.steps : [blankStep(0)]).map((s, i) => ({ ...s, type: s.type === "ai" || s.type === "tpl" ? s.type : "text", d: addDays(today(), i * 2 + 1), at: s.at || x.at || "10:00" })) }));
  const dayDefault = () => { const ds = p.steps.map((s) => +s.d || 0); if (win) return ds.length ? Math.min(1430, Math.max(...ds) * 2) : 10; if (seq) return ds.length ? Math.max(...ds) + 3 : 1; if (p.rep === "monthly") return ds.length ? Math.min(28, Math.max(...ds) + 7) : 1; if (p.rep === "weekly") return 1; if (p.rep === "once") return addDays(p.start || today(), ds.length ? p.steps.length * 7 : 0); return 0; };
  const addStep = () => setP((x) => { const last = x.steps[x.steps.length - 1]; const st = blankStep(win ? x.steps.length + 1 : dayDefault()); st.at = win ? addHm(last ? last.at : "08:00", 3) : last ? last.at || x.at : x.at; return { ...x, steps: [...x.steps, st] }; });
  const setKind = (kind) => setP((x) => kind === "win" ? { ...x, kind, stopReply: false, steps: x.kind === "win" && x.steps.length ? x.steps : WIN_SUGGEST.map(([d, t, tx], i) => ({ ...blankStep(i + 1, t, tx), at: WIN_AT[i] })) } : ({ ...x, kind, stopReply: x.kind === "win" ? true : x.stopReply, steps: x.kind === "win" ? [] : x.steps.map((s, i) => ({ ...s, d: kind === "seq" ? (+s.d > 0 && +s.d < 367 ? +s.d : i * 3 + 1) : x.rep === "once" ? addDays(x.start || today(), i * 7) : x.rep === "weekly" ? 1 : Math.min(28, i * 7 + 1) })) }));
  const setRep = (rep) => setP((x) => ({ ...x, rep, steps: x.steps.map((s, i) => ({ ...s, d: rep === "once" ? addDays(x.start || today(), i * 7) : rep === "weekly" ? (i + 1) % 7 : rep === "monthly" ? Math.min(28, i * 7 + 1) : 0 })) }));
  const suggest = (n) => setP((x) => ({ ...x, dur: n, steps: (SUGGEST[n] || SUGGEST[30]).map(([d, t, tx]) => ({ ...blankStep(d, t, tx), at: x.at })) }));
  const lastDay = seq ? Math.max(0, ...p.steps.map((s) => +s.d || 0)) : 0;
  const warnings = p.steps.map((s) => { if (win) { if (s.type === "media" && !s.url) return "Upload the " + (s.mt === "document" ? "PDF" : "picture") + " (or paste its link)"; if (s.type === "btns" && !(s.btns || []).some((b) => b && b.trim())) return "Add at least one button"; return ""; } if (s.type === "tpl") { const t = byKey[s.tpl + "|" + s.lang]; if (!s.tpl) return "Pick a template"; if (!t) return "Template not found — sync Templates"; if (!tinfo(t).ok) return "Waiting for Meta approval — it will be skipped until approved"; return ""; } if (s.type === "ai" && !(s.text || "").trim()) return "Tell the AI what this message should do"; if (!s.fb.tpl) return "No backup template — if their 24-hour window is closed this day is skipped"; return ""; });
  const save = async (on) => {
    setErr(""); setBusy(on ? "on" : "save");
    try {
      const body = { ...p, steps: p.steps.map((st, i) => (win ? { ...st, d: i + 1 } : st)) }; delete body.sum; delete body.dur;
      if (seq && !body.end && p.dur && !p.id) body.end = "";
      const r = await wb("fu_save", { plan: body });
      if (on && r.plan.st !== "active") await wb("fu_state", { id: r.plan.id, do: r.plan.st === "draft" ? "activate" : "resume" });
      onSaved(r.plan, on);
    } catch (e) { setErr(e.message); }
    setBusy("");
  };
  const test = async (i) => { setTestMsg(null); setBusy("t" + i); try { await wb("fu_test", { plan: { ...p, name: p.name || "Test" }, i, p: testP }); setTestMsg({ i, ok: true, t: "✓ Sent to " + testP }); } catch (e) { setTestMsg({ i, ok: false, t: e.message }); } setBusy(""); };
  const pickList = convs.filter((c) => !pickQ || (c.n + " " + c.p).toLowerCase().includes(pickQ.toLowerCase())).slice(0, 200);
  const ordinal = (n) => n + (["th", "st", "nd", "rd"][(n % 100 > 10 && n % 100 < 14) || n % 10 > 3 ? 0 : n % 10]);

  return (
    <div className="fus-page fus-ed">
      <div className="fus-head fx-head"><div className="fx-crumb"><button className="fus-back" onClick={onClose}><I n="back" s={16} />All plans</button><span>›</span><b>{p.id ? "Edit plan" : "New plan"}</b></div>
        <div className="fus-hacts">{p.id && <span className={"fus-pill " + (ST[p.st] || ST.draft)[1]}>{(ST[p.st] || ST.draft)[0]}</span>}<button className="fus-btn test" disabled={!p.steps.length} title="Dry run (nothing is sent) or a fast real test to your own number" onClick={() => onTest({ ...p, name: p.name || "New plan" })}>Test plan</button><button className="fus-btn" disabled={!!busy} onClick={() => save(false)}>{busy === "save" ? "Saving…" : p.st === "active" ? "Save changes" : "Save draft"}</button>{p.st !== "active" && <button className="fus-btn go" disabled={!!busy} onClick={() => save(true)}><I n="play" s={14} />{busy === "on" ? "Turning on…" : "Save & turn on"}</button>}</div></div>
      {err && <div className="fus-err"><I n="warn" s={16} />{err}</div>}
      <div className="fx-top">
        <input className="fx-name" value={p.name} onChange={(e) => up({ name: e.target.value })} placeholder="Plan name — e.g. Welcome follow-up" maxLength={80} />
        <div className="fx-types">
          <button className={win ? "on" : ""} onClick={() => setKind("win")}><span>💬</span><b>Free messages · 24 h</b><small>Text, photo, PDF or buttons — only to people who wrote in the last 24 hours</small></button>
          <button className={seq || dates ? "on" : ""} onClick={() => { if (!seq && !dates) setKind("seq"); }}><span>📋</span><b>Templates · any day</b><small>Reaches everyone — by day number or on dates you pick</small></button>
          {!seq && !win && !dates && <button className="on"><span>📅</span><b>Same dates for everyone</b><small>Repeats on fixed dates</small></button>}
        </div>
      </div>

      <div className="fx-msgs">
        <div className="fx-msgs-h"><h4>Messages <em>{p.steps.length}</em></h4>
          {(seq || dates) && <div className="fx-dur fx-mode"><button className={seq ? "on" : ""} onClick={() => { if (!seq) setKind("seq"); }}>Day 1, 3, 7…</button><button className={dates ? "on" : ""} onClick={() => { if (!dates) setDates(); }}>📅 Pick dates</button></div>}
          {seq && <div className="fx-dur">{[7, 15, 30].map((n) => <button key={n} className={lastDay === n ? "on" : ""} onClick={() => { if (!p.steps.length || window.confirm(`Replace the messages with a ready ${n}-day plan?`)) suggest(n); }}>{n}-day plan</button>)}</div>}
          {!seq && !win && !dates && <div className="fx-dur">{[["once", "One-time"], ["daily", "Daily"], ["weekly", "Weekly"], ["monthly", "Monthly"]].map(([k, l]) => <button key={k} className={p.rep === k ? "on" : ""} onClick={() => setRep(k)}>{l}</button>)}</div>}
          <input className="fx-testp" value={testP} onChange={(e) => setTestP(e.target.value)} placeholder="Your number to test, e.g. 9198…" /></div>
        {win && <p className="fx-note">⏰ Each message goes at its time, after the customer's last message. If they write again, it starts over. A message that falls after their 24 hours goes as the backup template — or is skipped.</p>}
        {!p.steps.length && <div className="fus-empty sm"><b>No messages yet</b><p>Add your first message below.</p></div>}
        <ol className="fx-list">
          {p.steps.map((s, i) => { const t = s.type === "tpl" ? byKey[s.tpl + "|" + s.lang] : null, fbT = byKey[s.fb.tpl + "|" + s.fb.lang], nv = t ? tinfo(t).vars : 0; const prev = s.type === "ai" ? "✨ The AI writes this for each person from their chat — e.g. “Hi Ritu, you asked about the landing page plan yesterday… want me to book a 10-min call?”" : s.type === "tpl" ? (t ? fillVars(tplBody(t), Array.from({ length: nv }, (_, k) => (s.vars[k] || (k === 0 ? "{{name}}" : "")).replace(/\{\{name\}\}/g, "Ritu"))) : "") : s.text.replace(/\{\{name\}\}/g, "Ritu").replace(/\{\{full_name\}\}/g, "Ritu Sharma"); return (
            <li key={s.id} className="fx-card">
              <div className="fx-when"><i>{i + 1}</i>{by[s.id] && <span className="fx-st" title={`${by[s.id][0]} sent · ${by[s.id][1]} skipped · ${by[s.id][2]} failed`}>{ordinal(i + 1)} · ✓ {by[s.id][0]} sent{by[s.id][2] ? ` · ${by[s.id][2]} ✕` : ""}</span>}
                {win ? <label><small>Send at</small><input type="time" value={s.at || "10:00"} onChange={(e) => upS(i, { at: e.target.value || "10:00" })} /></label>
                  : seq ? <><label><small>Day</small><input type="number" min="1" max="366" value={s.d} onChange={(e) => upS(i, { d: Math.max(1, Math.min(366, +e.target.value || 1)) })} /></label><label><small>at</small><input type="time" value={s.at || p.at} onChange={(e) => upS(i, { at: e.target.value || p.at })} /></label></>
                  : p.rep === "monthly" ? <label><small>Date</small><select value={s.d} onChange={(e) => upS(i, { d: +e.target.value })}>{Array.from({ length: 31 }, (_, k) => <option key={k} value={k + 1}>{ordinal(k + 1)}</option>)}</select></label>
                  : p.rep === "weekly" ? <label><small>Every</small><select value={s.d} onChange={(e) => upS(i, { d: +e.target.value })}>{WEEK.map((w, k) => <option key={k} value={k}>{w}</option>)}</select></label>
                  : p.rep === "once" ? <><label><small>Date</small><input type="date" min={today()} value={s.d} onChange={(e) => upS(i, { d: e.target.value })} /></label><label><small>at</small><input type="time" value={s.at || p.at} onChange={(e) => upS(i, { at: e.target.value || p.at })} /></label></>
                  : <label><small>Turn</small><b>#{i + 1}</b></label>}
              </div>
              <div className="fx-body">
                <div className="fus-step-h"><input className="fus-title" value={s.title} onChange={(e) => upS(i, { title: e.target.value })} placeholder="Message name (only you see it)" maxLength={60} />
                  <button className="fus-ib" title={testP ? "Send this message to your test number now" : "Type your number above to test"} disabled={!testP || busy === "t" + i} onClick={() => test(i)}><I n="send" s={15} /></button>
                  <button className="fus-ib" title="Duplicate" onClick={() => setP((x) => ({ ...x, steps: [...x.steps.slice(0, i + 1), { ...s, id: sid(), d: seq ? +s.d + 1 : s.d, at: win ? addHm(s.at, 2) : s.at }, ...x.steps.slice(i + 1)] }))}><I n="copy" s={15} /></button>
                  <button className="fus-ib del" title="Delete" onClick={() => setP((x) => ({ ...x, steps: x.steps.filter((_, j) => j !== i) }))}><I n="trash" s={15} /></button></div>
                {win ? <WinStep s={s} set={(o) => upS(i, o)} tpls={tpls} me={me} />
                : s.type === "tpl" ? <>
                  <TplSelect tpls={tpls} value={s.tpl ? s.tpl + "|" + s.lang : ""} onChange={(k) => { const [n, l] = k.split("|"); upS(i, { tpl: n || "", lang: l || "en", vars: [] }); }} />
                  {nv > 0 && <div className="fus-vars">{Array.from({ length: nv }, (_, k) => <label key={k}><span>{`{{${k + 1}}}`}</span><input value={s.vars[k] ?? (k === 0 ? "{{name}}" : "")} onChange={(e) => { const v = [...s.vars]; v[k] = e.target.value; upS(i, { vars: v }); }} placeholder={k === 0 ? "{{name}}" : "value"} /></label>)}</div>}
                  <div className="fx-swaps"><button className="fus-swap" onClick={() => upS(i, { type: "text" })}>✏️ Write my own text</button><button className="fus-swap" onClick={() => upS(i, { type: "ai", text: AI_GOAL })}>✨ Let AI write it</button></div>
                </> : s.type === "ai" ? <>
                  <AiStep s={s} set={(o) => upS(i, o)} tpls={tpls} />
                  <div className="fx-swaps"><button className="fus-swap" onClick={() => upS(i, { type: "tpl", text: "" })}>📋 Use a template</button><button className="fus-swap" onClick={() => upS(i, { type: "text", text: "" })}>✏️ Write my own text</button></div>
                </> : <>
                  <textarea value={s.text} onChange={(e) => upS(i, { text: e.target.value })} rows={3} placeholder="Hi {{name}}, …" maxLength={4000} />
                  <InsBar me={me} add={(v) => upS(i, { text: (s.text || "") + (s.text && !/\s$/.test(s.text) ? " " : "") + v })} />
                  <div className="fx-swaps"><button className="fus-swap" onClick={() => upS(i, { type: "tpl" })}>📋 Use a template</button><button className="fus-swap" onClick={() => upS(i, { type: "ai", text: AI_GOAL })}>✨ Let AI write it</button></div>
                  <div className="fus-fb"><span>After 24 h send:</span><TplSelect tpls={tpls} value={s.fb.tpl ? s.fb.tpl + "|" + s.fb.lang : ""} none="Nothing — skip them" onChange={(k) => { const [n, l] = k.split("|"); upS(i, { fb: { tpl: n || "", lang: l || "en" } }); }} /></div>
                </>}
                {warnings[i] && <div className={"fus-w " + (s.type === "tpl" && t && !tinfo(t).ok ? "warn" : s.type === "text" ? "info" : "bad")}><I n="warn" s={13} />{warnings[i]}</div>}
                {testMsg && testMsg.i === i && <div className={"fus-w " + (testMsg.ok ? "ok" : "bad")}>{testMsg.t}</div>}
              </div>
              <div className="fus-bub fx-bub"><div>{win && s.url && s.type !== "text" && (s.mt === "document" && s.type === "media" ? <span className="fus-bdoc">📄 {s.fname || "Document"}.pdf</span> : <img className="fus-bimg" src={s.url} alt="" onError={(e) => { e.currentTarget.style.display = "none"; }} />)}{prev ? <p>{prev}</p> : <p className="mut">{s.type === "tpl" ? "Pick a template to see it here" : "Your message preview"}</p>}{s.type === "tpl" && t && tplPart(t, "FOOTER") && <small className="ft">{tplPart(t, "FOOTER").text}</small>}<time>{win ? hm12(s.at) : seq ? "Day " + s.d + " · " + hm12(s.at || p.at) : p.at}</time></div>{win && s.type === "btns" && (s.btns || []).filter((b) => b && b.trim()).length > 0 && <div className="fus-bbtn">{s.btns.filter((b) => b && b.trim()).map((b, k) => <span key={k}>↩ {b}</span>)}</div>}{s.type !== "tpl" && fbT && <small className="fus-bub-fb">Backup: {fbT.name}</small>}</div>
            </li>); })}
        </ol>
        <button className="fus-add" onClick={addStep}><I n="plus" s={16} />Add message</button>
        {!appr.length && <div className="fus-note"><I n="doc" s={16} /><span>No approved templates yet{tpls.some((t) => String(t.status).toUpperCase() === "PENDING") ? " (some are waiting for Meta)" : ""}. <button className="wba-link" onClick={() => go("templates")}>Create a template →</button></span></div>}
      </div>

      <div className={"fx-more" + (more ? " open" : "")}>
        <button className="fx-more-h" onClick={() => setMore(!more)}><span>⚙ More options</span><small>Who gets it · stop rules · daily limit · time zone</small><i>{more ? "−" : "+"}</i></button>
        {more && <div className="fx-more-b">
          <div className="fus-f"><span>Who gets it</span><div className="fus-chips">{WHO.map(([k, l, sub]) => <button key={k} className={p.who === k ? "on" : ""} title={sub} onClick={() => up({ who: k })}>{l}</button>)}</div>
            <small className="fus-hint">{(WHO.find((w) => w[0] === p.who) || WHO[0])[2]}. You can also add people by hand from the plan card (👥 Add).</small>
            {p.who === "pick" && <div className="fus-pick"><div className="fus-search"><I n="search" s={15} /><input value={pickQ} onChange={(e) => setPickQ(e.target.value)} placeholder="Search chats…" /><small>{p.picks.length} picked</small></div>
              <div className="fus-pick-l">{pickList.map((c) => { const on = p.picks.includes(c.p); return <label key={c.p} className={on ? "on" : ""}><input type="checkbox" checked={on} onChange={() => up({ picks: on ? p.picks.filter((x) => x !== c.p) : [...p.picks, c.p] })} /><span className="fus-av" style={{ background: colorOf(c.p) }}>{initials(c.n, c.p)}</span><b>{c.n || fmtPhone(c.p)}</b><small>{fmtPhone(c.p)}</small>{c.opt === "out" && <em>Opted out</em>}</label>; })}{!pickList.length && <p className="fus-hint">No chats found.</p>}</div></div>}</div>
          <div className="fx-more-g">
            {!win && <label className="fus-tog"><input type="checkbox" checked={p.stopReply} onChange={(e) => up({ stopReply: e.target.checked })} /><i /><span><b>Stop when they reply</b><small>Any reply ends the plan for that person</small></span></label>}
            <label className="fus-tog"><input type="checkbox" checked={p.stopConv} onChange={(e) => up({ stopConv: e.target.checked })} /><i /><span><b>Stop when they convert</b><small>When you mark the chat “Done”</small></span></label>
            <label className="fus-f" title="The most messages this plan sends in one day. Keeps your WhatsApp number safe when the list is big. 0 = no limit."><span>Daily limit <small>(0 = no limit)</small></span><input type="number" min="0" value={p.cap} onChange={(e) => up({ cap: Math.max(0, +e.target.value || 0) })} /></label>
            <label className="fus-f"><span>Time zone</span><select value={p.tz} onChange={(e) => up({ tz: e.target.value })}>{TZS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
            {!seq && !win && <><label className="fus-f"><span>Start date</span><input type="date" value={p.start} onChange={(e) => up({ start: e.target.value })} /></label><label className="fus-f"><span>End date</span><input type="date" value={p.end} min={p.start} onChange={(e) => up({ end: e.target.value })} /></label><label className="fus-f"><span>Send time</span><input type="time" value={p.at} onChange={(e) => up({ at: e.target.value || "10:00" })} /></label></>}
          </div>
          <small className="fus-hint">⏸ Waits while your team chats with them or a chat flow waits for their answer · 🛑 People who send STOP are never messaged.</small>
        </div>}
      </div>
    </div>
  );
}
/* v267: add people to a plan by hand — chats (filter: open 24h / form sign-ups / leads) or typed numbers */
function AddPeople({ plan, convs, onClose, onDone }) {
  const [q, setQ] = useState(""), [f, setF] = useState(plan.kind === "win" ? "open" : "all"), [pick, setPick] = useState(() => new Set()), [typed, setTyped] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const now = Date.now(), open = (c) => c.lastIn && now - c.lastIn < 864e5 - 300000;
  const F = [["open", "🟢 24h open", open], ["form", "📝 Form sign-ups", (c) => !!c.fT || c.src === "form"], ["leads", "⭐ Leads", (c) => !!c.lead], ["all", "All chats", () => true]];
  const fn = (F.find((x) => x[0] === f) || F[3])[2];
  const list = convs.filter((c) => c.opt !== "out" && fn(c) && (!q || (c.n + " " + c.p + " " + (c.no || "")).toLowerCase().includes(q.toLowerCase()))).slice(0, 300);
  const nums = typed.split(/[\s,;]+/).map((x) => x.replace(/\D/g, "")).filter((x) => x.length >= 10);
  const total = new Set([...pick, ...nums]).size;
  const tog = (p) => setPick((x) => { const n = new Set(x); n.has(p) ? n.delete(p) : n.add(p); return n; });
  const go = async () => { setBusy(true); setErr(""); try { const r = await wb("fu_add", { id: plan.id, ps: [...pick, ...nums] }); onDone(r); } catch (e) { setErr(e.message); } setBusy(false); };
  return <div className="wbz-modal" onClick={onClose}><div className="wbz-dlg fu5-add" onClick={(e) => e.stopPropagation()}>
    <div className="fu5-add-h"><div><b>Add people to “{plan.name}”</b><small>{plan.kind === "win" ? "Free messages reach people whose 24 hours are open (🟢). Others get the backup template, or are skipped." : "They start right away — Day 1 goes at " + plan.at + "."}</small></div><button className="wbz-x" onClick={onClose} aria-label="Close">✕</button></div>
    <div className="fu5-add-f">{F.map(([k, l, t]) => <button key={k} className={f === k ? "on" : ""} onClick={() => setF(k)}>{l}<em>{convs.filter((c) => c.opt !== "out" && t(c)).length}</em></button>)}</div>
    <div className="fus-search"><I n="search" s={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, number or lead #…" /><button className="wba-link" onClick={() => setPick(new Set(list.map((c) => c.p)))}>Select all {list.length}</button></div>
    <div className="fu5-add-l">{list.map((c) => { const on = pick.has(c.p); return <label key={c.p} className={on ? "on" : ""}><input type="checkbox" checked={on} onChange={() => tog(c.p)} /><span className="fus-av" style={{ background: colorOf(c.p) }}>{initials(c.n, c.p)}</span><span className="fu5-add-n"><b>{c.n || fmtPhone(c.p)}{c.no ? <em className="lno">#{String(c.no).padStart(3, "0")}</em> : null}</b><small>{fmtPhone(c.p)}{c.form ? " · " + c.form : ""}</small></span>{open(c) ? <i className="fu5-open">🟢 {fmtLeft(864e5 - (now - c.lastIn))}</i> : <i className="fu5-shut">Template only</i>}</label>; })}{!list.length && <p className="fus-hint">Nobody here.</p>}</div>
    <label className="fus-f"><span>…or type numbers <small>(with country code, one per line)</small></span><textarea rows={2} value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="919876543210" /></label>
    {err && <div className="fus-err">{err}</div>}
    <div className="fu5-add-a"><small>{plan.st !== "active" ? "This plan is off — they start when you turn it on." : ""}</small><button className="fus-btn" onClick={onClose}>Cancel</button><button className="fus-btn go" disabled={!total || busy} onClick={go}>{busy ? "Adding…" : `Add ${total || ""} ${total === 1 ? "person" : "people"}`}</button></div>
  </div></div>;
}
/* v270: the AI writes the message for each person from their own chat */
const AI_GOAL = "Follow up on what they asked about, answer anything left open, and invite them to the next step (book a call / fill the form).";
function AiStep({ s, set, tpls }) {
  return <div className="fx-ai">
    <label className="fus-f"><span>✨ What should this message do? <small>The AI reads their chat and writes it in their language</small></span><textarea rows={2} value={s.text} onChange={(e) => set({ text: e.target.value })} placeholder={AI_GOAL} maxLength={600} /></label>
    <div className="fx-ai-ex">{["Remind them about the offer and ask if they have questions", "Share the booking link and ask for a good time to call", "Ask how their plan is going and offer help", "Last reminder — the offer ends today"].map((x) => <button key={x} onClick={() => set({ text: x })}>{x}</button>)}</div>
    <div className="fus-fb"><span>After 24 h send:</span><TplSelect tpls={tpls} value={s.fb.tpl ? s.fb.tpl + "|" + s.fb.lang : ""} none="No backup — skip it" onChange={(k) => { const [n, l] = k.split("|"); set({ fb: { tpl: n || "", lang: l || "en" } }); }} /></div>
  </div>;
}
/* v270: name, emoji and your links (booking, form, payment…) one tap away */
function InsBar({ me, add }) {
  const ai = (me && me.ai) || {}; let L = []; try { L = JSON.parse(ai.links || "[]") || []; } catch { L = []; }
  const links = [...(ai.demo ? [{ i: "📅", l: "Booking link", u: ai.demo }] : []), ...L.filter((x) => x && x.u)];
  return <div className="fus-ins">{[["{{name}}", "Name"]].map(([v, l]) => <button key={v} onClick={() => add(v)}>+ {l}</button>)}
    {["😊", "🙏", "👉", "✅", "🎉", "🔥"].map((e) => <button key={e} className="emo" onClick={() => add(e)}>{e}</button>)}
    {links.map((x, k) => <button key={k} className="lnk" title={x.u} onClick={() => add(x.u)}>{x.i || "🔗"} {x.l}</button>)}
    {!links.length && <small className="fus-hint">Add booking / form links in AI Chat Buddy → Links</small>}</div>;
}
/* v265: one "Inside 24h" message — text, picture, PDF or reply buttons + the backup template for when their 24 hours ran out */
function WinStep({ s, set, tpls, me }) {
  const T = [["text", "✏️ Text"], ["ai", "✨ AI writes it"], ["image", "🖼 Picture"], ["document", "📄 PDF"], ["btns", "🔘 Buttons"]];
  const cur = s.type === "media" ? s.mt || "image" : s.type === "btns" ? "btns" : s.type === "ai" ? "ai" : "text";
  if (s.type === "ai") return <><div className="fus-wt">{T.map(([k, l]) => <button key={k} className={cur === k ? "on" : ""} onClick={() => set(k === "ai" ? {} : k === "text" ? { type: "text", text: "" } : k === "btns" ? { type: "btns", text: "", btns: ["Yes, interested", "Call me"] } : { type: "media", text: "", mt: k })}>{l}</button>)}</div><AiStep s={s} set={set} tpls={tpls} /></>;
  const pick = (k) => set(k === "ai" ? { type: "ai", text: AI_GOAL } : k === "text" ? { type: "text" } : k === "btns" ? { type: "btns", btns: (s.btns || []).length ? s.btns : ["Yes, interested", "Call me"] } : { type: "media", mt: k });
  const btns = s.btns || [];
  return <>
    <div className="fus-wt">{T.map(([k, l]) => <button key={k} className={cur === k ? "on" : ""} onClick={() => pick(k)}>{l}</button>)}</div>
    {s.type === "media" && <div className="fus-wf"><FileUp type={s.mt === "document" ? "document" : "image"} onUrl={(u, n) => set({ url: u, fname: s.mt === "document" ? (n || "").replace(/\.pdf$/i, "") : s.fname })} /><input value={s.url || ""} onChange={(e) => set({ url: e.target.value.trim() })} placeholder="…or paste a https:// link" />{s.mt === "document" && <input value={s.fname || ""} onChange={(e) => set({ fname: e.target.value })} placeholder="File name shown, e.g. Price list" maxLength={60} />}</div>}
    <textarea value={s.text} onChange={(e) => set({ text: e.target.value })} rows={3} placeholder={s.type === "media" ? "Caption (optional) — Hi {{name}}, here is…" : "Hi {{name}}, …"} maxLength={s.type === "text" ? 4000 : 1024} />
    <InsBar me={me} add={(v) => set({ text: (s.text || "") + (s.text && !/\s$/.test(s.text) ? " " : "") + v })} />
    {s.type === "btns" && <div className="fus-wb">{[0, 1, 2].map((k) => <input key={k} value={btns[k] || ""} maxLength={20} placeholder={["Button 1", "Button 2 (optional)", "Button 3 (optional)"][k]} onChange={(e) => { const b = [...btns]; b[k] = e.target.value; set({ btns: b }); }} />)}<small className="fus-hint">Max 20 letters each. Their tap comes into the Inbox — your chat flow or AI Chat Buddy answers it.</small></div>}
    <div className="fus-fb"><span>After 24 h send:</span><TplSelect tpls={tpls} value={s.fb.tpl ? s.fb.tpl + "|" + s.fb.lang : ""} none="No backup — skip it" onChange={(k) => { const [n, l] = k.split("|"); set({ fb: { tpl: n || "", lang: l || "en" } }); }} /></div>
  </>;
}
function FileUp({ type, onUrl }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const pickF = async (file) => { if (!file) return; setBusy(true); setErr(""); try { const data = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(file); }); const r = await wb("file_put", { data }); onUrl(r.url, file.name); } catch (e) { setErr(e.message); } setBusy(false); };
  return <span className="fus-up"><label>{busy ? "Uploading…" : type === "document" ? "⬆ Upload PDF" : "⬆ Upload picture"}<input type="file" hidden accept={type === "document" ? "application/pdf" : "image/jpeg,image/png,image/webp"} onChange={(e) => { pickF(e.target.files[0]); e.target.value = ""; }} /></label>{err && <em>{err}</em>}</span>;
}
function TplSelect({ tpls, value, onChange, none = "Choose a template…" }) {
  const groups = [["Approved", tpls.filter((t) => tinfo(t).ok && !tinfo(t).media)], ["Picture not saved — open Templates → Edit and upload it", tpls.filter((t) => tinfo(t).ok && tinfo(t).media)], ["Not approved yet", tpls.filter((t) => !tinfo(t).ok)]];
  return <select className="fus-tsel" value={value} onChange={(e) => onChange(e.target.value)}><option value="">{none}</option>
    {groups.map(([g, l]) => l.length > 0 && <optgroup key={g} label={g}>{l.map((t) => <option key={tplKey(t)} value={tplKey(t)} disabled={!tinfo(t).ok || tinfo(t).media}>{t.name} · {langName(t.lang)}{tinfo(t).ok ? "" : " — " + (STATUS_PILL[String(t.status).toUpperCase()] || [t.status])[0]}</option>)}</optgroup>)}</select>;
}

/* ================= Lead scores (ranked 1–10) ================= */
function Audience({ convs, data, setConvs, reload, flash }) {
  const [q, setQ] = useState(""), [f, setF] = useState("all"), [sel, setSel] = useState(new Set()), [to, setTo] = useState(""), [open, setOpen] = useState(""), [busy, setBusy] = useState(false), [sort, setSort] = useState("score");
  const pname = Object.fromEntries(data.plans.map((p) => [p.id, p.name]));
  const list0 = useMemo(() => (convs || []).filter((c) => c.cnt > 0 || c.opt === "out").map((c) => ({ c, s: scoreOf(c) })), [convs]);
  if (!convs) return <div className="fus-load"><i className="wbn-spin" />Loading chats…</div>;
  const inPlan = (c) => (data.mem[c.p] || []).some((m) => !m[1] && pname[m[0]]);
  const FIL = [["all", "All"], ["hot", "Hot · 8–10"], ["warm", "Warm · 4–7"], ["cold", "Cold · 1–3"], ["open", "24h open"], ["in", "In a plan"], ["stop", "Opted out"]];
  const pass = (x, k) => { const c = x.c; return k === "all" || (k === "hot" || k === "warm" || k === "cold" ? x.s.t === k && c.opt !== "out" : k === "open" ? windowLeft(c.lastIn) > 0 : k === "in" ? inPlan(c) : k === "out" ? !inPlan(c) && c.opt !== "out" : c.opt === "out"); };
  const cnt = (k) => list0.filter((x) => pass(x, k)).length;
  const list = list0.filter((x) => pass(x, f) && (!q || (x.c.n + " " + x.c.p).toLowerCase().includes(q.toLowerCase()))).sort((a, b) => (sort === "score" ? b.s.n - a.s.n || b.c.t - a.c.t : b.c.t - a.c.t));
  const tot = Math.max(1, list0.filter((x) => x.c.opt !== "out").length);
  const avg = list0.length ? (list0.filter((x) => x.c.opt !== "out").reduce((a, x) => a + x.s.n, 0) / tot).toFixed(1) : "–";
  const doPeople = async (d) => { if (!to) { flash("Choose a plan first"); return; } setBusy(true); try { const r = await wb("fu_people", { id: to, do: d, ps: [...sel] }); flash(d === "remove" ? `Removed ${r.n} from “${pname[to]}”` : `Added ${r.n} to “${pname[to]}”${r.skip ? ` · ${r.skip} skipped (opted out)` : ""}`); setSel(new Set()); reload(); } catch (e) { flash("⚠ " + e.message); } setBusy(false); };
  /* v252: score chat by chat (3 at a time), rows update as they finish */
  const [prog, setProg] = useState(""), [fo, setFo] = useState(false);
  const aiAll = async () => { const todo = list0.filter((x) => x.c.lastIn && x.c.opt !== "out").sort((a, b) => b.c.lastIn - a.c.lastIn).slice(0, 30).map((x) => x.c.p); if (!todo.length) { flash("No customer messages to read yet"); return; }
    setBusy(true); let done = 0, ok = 0, er = ""; setProg(`0/${todo.length}`);
    const one = async (p) => { try { const r = await wb("score", { p }); ok++; if (r.conv) setConvs((L) => (L || []).map((c) => (c.p === p ? r.conv : c))); } catch (e) { if (!er) er = String(e.message || "").replace(/\s*(Stack trace|#0 ).*$/s, ""); } done++; setProg(`${done}/${todo.length}`); };
    const qq = [...todo]; await Promise.all([0, 1, 2].map(async () => { while (qq.length) await one(qq.shift()); }));
    setBusy(false); setProg(""); flash(ok ? `✓ AI re-read ${ok} chat${ok === 1 ? "" : "s"}` : "⚠ " + (er || "The AI could not score these chats")); };
  return (
    <div className="fu3-page">
      <div className="fu5-bar">
        <div className="fus-search"><I n="search" s={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or number…" /></div>
        <div className="fu5-pop"><button className={"fu5-fb" + (f !== "all" ? " on" : "")} onClick={() => setFo(!fo)}><I n="filter" s={14} />{f === "all" ? "Filter" : FIL.find((x) => x[0] === f)[1]}<em>{list.length}</em></button>
          {fo && <div className="fu5-menu" onMouseLeave={() => setFo(false)}>
            <small>Show</small><div className="fu5-chips">{FIL.map(([k, l]) => <button key={k} className={(f === k ? "on " : "") + k} onClick={() => { setF(k); setFo(false); }}>{l} <em>{cnt(k)}</em></button>)}</div>
            <small>Order</small><div className="fu5-chips">{[["score", "Rank by score"], ["recent", "Most recent"]].map(([k, l]) => <button key={k} className={sort === k ? "on" : ""} onClick={() => { setSort(k); setFo(false); }}>{l}</button>)}</div>
          </div>}</div>
        <span className="fu5-avg" title="Average score of active chats">Avg <b>{avg}</b></span>
        <button className="fus-b2 fu3-ai" disabled={busy} onClick={aiAll} title="The AI reads each recent chat and gives a score 1–10 with a reason">✨ {busy ? `Scoring ${prog}…` : "Score with AI"}</button>
      </div>
      {sel.size > 0 && <div className="fus-selbar"><b>{sel.size} selected</b><select value={to} onChange={(e) => setTo(e.target.value)}><option value="">Choose a plan…</option>{data.plans.map((p) => <option key={p.id} value={p.id}>{p.name} ({(ST[p.st] || ST.draft)[0]})</option>)}</select><button className="fus-btn sm go" disabled={busy} onClick={() => doPeople("add")}><I n="plus" s={14} />Add to plan</button><button className="fus-btn sm" disabled={busy} onClick={() => doPeople("remove")}>Remove</button><button className="fus-ib" title="Clear" onClick={() => setSel(new Set())}><I n="x" s={15} /></button></div>}
      <div className="fu3-tbl fu5-tbl">
        <div className="fu3-tr h"><span>Rank</span><span>Contact</span><span>Score</span><span>Why</span><span>24h window</span><span>Plans</span><label className="fus-cb"><input type="checkbox" checked={list.length > 0 && list.every((x) => sel.has(x.c.p))} onChange={(e) => setSel(e.target.checked ? new Set(list.map((x) => x.c.p)) : new Set())} /></label></div>
        {!list.length && <div className="fu3-empty sm"><b>Nobody here</b><p>Try another filter.</p></div>}
        {list.slice(0, 400).map(({ c, s }, i) => { const left = windowLeft(c.lastIn), mem = (data.mem[c.p] || []).filter((m) => pname[m[0]]), hist = open === c.p ? data.log.filter((e) => e.p === c.p) : []; return (
          <div key={c.p} className={"fu3-row2" + (open === c.p ? " open" : "")} style={{ animationDelay: Math.min(i, 12) * 0.03 + "s" }}>
            <div className="fu3-tr" onClick={() => setOpen(open === c.p ? "" : c.p)}>
              <span className={"fu3-rank" + (sort === "score" && i < 3 && c.opt !== "out" ? " top" : "")}>{sort === "score" ? "#" + (i + 1) : "–"}</span>
              <span className="fus-who"><span className="fus-av" style={{ background: colorOf(c.p) }}>{initials(c.n, c.p)}</span><span><b>{c.n || fmtPhone(c.p)}</b><small>{fmtPhone(c.p)} · {listTime(c.t)}</small></span></span>
              <span className="fu3-score">{c.opt === "out" ? <em className="fu3-out">Opted out</em> : <><b className={s.t}>{s.n}</b><span className={"fu3-sbar " + s.t}><i style={{ width: s.n * 10 + "%" }} /></span><small>{TEMP_L[s.t]}</small></>}</span>
              <span className="fu3-why" title={s.why}>{s.why || "—"}<em>{s.by === "ai" ? "AI" : s.by === "team" ? "Team" : "Activity"}</em></span>
              <span className={left ? "fus-open" : "fus-closed"}>{left ? "Open · " + fmtLeft(left) : "Closed"}</span>
              <span className="fus-pp">{mem.length ? mem.map((m) => <em key={m[0]} className={m[1] ? "x" : ""} title={m[1] || "Active"}>{pname[m[0]]}</em>) : <small>—</small>}</span>
              <label className="fus-cb" onClick={(e) => e.stopPropagation()}><input type="checkbox" checked={sel.has(c.p)} onChange={() => setSel((x) => { const n = new Set(x); n.has(c.p) ? n.delete(c.p) : n.add(c.p); return n; })} /></label>
            </div>
            {open === c.p && <div className="fus-hist">{hist.length ? hist.slice(0, 30).map((e) => <div key={e.id}><span className={"fus-dot " + e.st} /><b>{e.pn}</b><span>{e.day ? (typeof e.day === "number" ? "Day " + e.day : e.day) : ""}</span><span className={"fus-res " + e.st}>{e.st}{e.as === "text" ? " · text" : e.as === "tpl" ? " · template" : ""}</span><small>{e.why}</small><time>{when(e.t * 1000)}</time></div>) : <p className="fus-hint">No follow-ups sent to this person yet.</p>}</div>}
          </div>); })}
      </div>
    </div>
  );
}

/* ================= Reports ================= */
function Reports({ data, reload, flash }) {
  const [f, setF] = useState("all"), [busy, setBusy] = useState("");
  const L = data.log, okSet = fixedSet(L), c = (k) => L.filter((e) => e.st === k && (k === "sent" || k === "stopped" || needsFix(e, okSet))).length;
  const optOut = L.filter((e) => e.st === "stopped" && /Opted out/.test(e.why || "")).length;
  const list = L.filter((e) => f === "all" || e.st === f || (f === "attn" && needsFix(e, okSet)));
  const retry = async (e) => { setBusy(e.id); try { await wb("fu_retry", { log: e.id }); flash("Sent ✓"); reload(); } catch (x) { flash("⚠ " + x.message); } setBusy(""); };
  return (
    <div className="fus-page">
      {/* v252: one ring + colourful numbers in a single row, refresh as a small icon */}
      {(() => { const parts = [["Sent", c("sent"), "send", "g", "#22c55e"], ["Skipped", c("skipped"), "clock", "a", "#f59e0b"], ["Failed", c("failed"), "warn", "r", "#ef4444"], ["Stopped", c("stopped") - optOut, "stop", "b", "#3b82f6"], ["Opted out", optOut, "x", "m", "#94a3b8"]];
        const tot = parts.reduce((a2, x) => a2 + Math.max(0, x[1]), 0), Rr = 26, Lr = 2 * Math.PI * Rr; let off = 0;
        return <div className="fu5-rep">
          <div className="fu5-ring"><svg viewBox="0 0 64 64" width="92" height="92"><circle cx="32" cy="32" r={Rr} fill="none" stroke="#e8eef0" strokeWidth="8" />{tot > 0 && parts.map(([l, v, , , col]) => { if (v <= 0) return null; const len = (v / tot) * Lr, el = <circle key={l} cx="32" cy="32" r={Rr} fill="none" stroke={col} strokeWidth="8" strokeDasharray={`${Math.max(0, len - 1.5)} ${Lr}`} strokeDashoffset={-off} transform="rotate(-90 32 32)" />; off += len; return el; })}</svg><span><b>{tot ? Math.round((c("sent") / tot) * 100) : 0}%</b><small>sent</small></span></div>
          <div className="fu5-tiles">{parts.map(([l, v, ic, cl]) => <div key={l} className={"fu5-tile " + cl}><span><I n={ic} s={15} /></span><b>{Math.max(0, v)}</b><small>{l}</small></div>)}</div>
          <button className="fu5-ref" title="Refresh" onClick={reload}><I n="sync" s={16} /></button>
        </div>; })()}
      {data.plans.length > 0 && <div className="fus-table"><div className="fus-tr h"><span>Plan</span><span>Status</span><span>In plan</span><span>Sent</span><span>Skipped</span><span>Failed</span><span>Stopped</span><span>Finished</span></div>
        {data.plans.map((p) => <div key={p.id} className="fus-tr"><span><b>{p.name}</b><small>{planLine(p)}</small></span><span><span className={"fus-pill " + (ST[p.st] || ST.draft)[1]}>{(ST[p.st] || ST.draft)[0]}</span></span><span>{p.sum.live}</span><span>{p.sum.sent}</span><span>{p.sum.skip}</span><span className={p.sum.fail ? "bad" : ""}>{p.sum.fail}</span><span title={Object.entries(p.sum.why).map(([k, v]) => k + ": " + v).join(", ")}>{p.sum.stop}</span><span>{p.sum.fin}</span></div>)}</div>}
      <div className="fus-logh"><h4>Message history</h4><div className="fus-chips">{[["all", "All"], ["sent", "Sent"], ["attn", "Failed & skipped"], ["stopped", "Stopped"]].map(([k, l]) => <button key={k} className={f === k ? "on" : ""} onClick={() => setF(k)}>{l}</button>)}</div></div>
      <div className="fus-log">{!list.length ? <div className="fus-empty sm"><b>Nothing yet</b><p>Messages appear here as plans send them.</p></div> : list.slice(0, 300).map((e) => (
        <div key={e.id} className="fus-lrow"><span className={"fus-dot " + e.st} /><span className="fus-lwho"><b>{e.n || fmtPhone(e.p)}</b><small>{fmtPhone(e.p)}</small></span><span className="fus-lplan">{e.pn}<small>{e.day ? (typeof e.day === "number" ? "Day " + e.day : e.day) : ""}</small></span>
          <span className={"fus-res " + (needsFix(e, okSet) || e.st === "sent" || e.st === "stopped" || e.st === "retry" ? e.st : "fixed")}>{e.st === "retry" ? "will retry" : !needsFix(e, okSet) && (e.st === "failed" || e.st === "skipped") ? e.st + " → sent later" : e.st}{e.as === "text" ? " · text" : e.as === "tpl" ? " · template" : ""}</span><small className="fus-why">{e.why}</small><time>{when(e.t * 1000)}</time>
          {needsFix(e, okSet) && e.k ? <button className="fus-btn sm" disabled={busy === e.id} onClick={() => retry(e)}><I n="retry" s={13} />{busy === e.id ? "…" : "Retry"}</button> : <span />}</div>))}</div>
    </div>
  );
}

/* ================= Templates (the same list as WhatsApp → Templates) ================= */
function TplView({ tpls, loadTpls, go, plans, flash }) {
  const [busy, setBusy] = useState(false);
  const used = useMemo(() => { const m = {}; plans.forEach((p) => p.steps.forEach((s) => { [s.type === "tpl" ? s.tpl : "", s.fb && s.fb.tpl].filter(Boolean).forEach((k) => { (m[k] = m[k] || new Set()).add(p.name); }); })); return m; }, [plans]);
  useEffect(() => { loadTpls && Promise.resolve(loadTpls(true)).catch(() => {}); const t = setInterval(() => { if (!document.hidden && loadTpls) Promise.resolve(loadTpls(true)).catch(() => {}); }, 60000); return () => clearInterval(t); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const sync = async () => { setBusy(true); try { await loadTpls(true); flash("Synced with Meta ✓"); } catch (e) { flash("⚠ " + e.message); } setBusy(false); };
  const st = (t) => String(t.status).toUpperCase();
  return <div className="fu3-page">
    <div className="fu4-tbar"><span className="fu4-auto"><i />Updates from Meta by itself</span><button className="fus-b2" disabled={busy} onClick={sync}><I n="sync" s={13} />{busy ? "Syncing…" : "Sync now"}</button><button className="fus-b2" onClick={() => go("templates")}>Open Templates →</button></div>
    {!tpls.length ? <div className="fu3-empty"><b>No templates yet</b><p>Create one in WhatsApp → Templates. Meta usually approves it within minutes.</p><button className="fus-b2 main" onClick={() => go("templates")}><I n="plus" s={14} />New template</button></div>
      : <div className="fu4-tgrid">{tpls.map((t, i) => { const [l, c] = STATUS_PILL[st(t)] || [t.status, "mut"]; const u = used[t.name]; return <div key={t.name + t.lang} className="fu4-tc" style={{ animationDelay: Math.min(i, 12) * 0.04 + "s" }}>
        <div className="fu4-tch"><b title={t.name}>{t.name}</b><span className={"fus-pill " + (st(t) === "APPROVED" ? "ok" : st(t) === "REJECTED" ? "bad" : "warn")}>{l}</span></div>
        <small>{(t.cat || "").charAt(0) + (t.cat || "").slice(1).toLowerCase()} · {langName(t.lang)}</small>
        <p>{tplBody(t) || "—"}</p>
        <span className={"fu4-use" + (st(t) === "APPROVED" ? " ok" : "")}>{st(t) === "APPROVED" ? (u ? "Used in " + [...u].join(", ") : "Ready for follow-ups") : st(t) === "REJECTED" ? "Rejected — fix it in Templates" : "Waiting for Meta"}</span>
      </div>; })}</div>}
  </div>;
}

function ReminderRow({ me, onOpen }) {
  const d = me.drip || {}, n = (d.steps || []).length;
  return <button type="button" className={"fu4-remrow" + (d.on ? " on" : "")} onClick={onOpen}><span className="fu4-remrow-i">⏰</span><span className="fu4-remrow-t"><b>WhatsApp reminder</b><small>{d.on ? `On · ${n} reminder${n === 1 ? "" : "s"} when a customer goes quiet` : "Off · nudge customers who stop replying"}</small></span><em>{d.on ? "On" : "Off"}</em><i>›</i></button>;
}

/* ================= WhatsApp reminder (AI Chat Buddy → Follow-up messages) ================= */
function Reminder({ me, go, tpls, flash }) {
  const [d, setD] = useState(() => ({ on: false, who: "all", steps: [], ...(me.drip || {}) })), [busy, setBusy] = useState(false);
  const toggle = async () => { setBusy(true); try { const r = await wb("auto_save", { drip: { ...d, on: !d.on } }); setD({ ...d, ...r.drip }); flash(!d.on ? "Reminders are on ✓" : "Reminders are off"); } catch (e) { flash("⚠ " + e.message); } setBusy(false); };
  const ok = (n) => tpls.some((t) => t.name === n && String(t.status).toUpperCase() === "APPROVED");
  return <div className="fu3-page">
    <div className="fu4-rem">
      <div className="fu4-rem-h"><span className="fu4-rem-i">⏰</span><div><b>Reminder when a customer goes quiet</b><small>Days count from their last message. If they reply, the reminders start again from that reply.</small></div>
        <button className={"fu4-sw" + (d.on ? " on" : "")} disabled={busy || (!d.on && !(d.steps || []).length)} onClick={toggle} aria-pressed={!!d.on}><i /></button></div>
      {(d.steps || []).length ? <ol className="fu4-rem-l">{d.steps.map((x, i) => <li key={i}><span>Day {x.d}</span><b>{x.tpl || "—"}</b>{x.tpl && <em className={ok(x.tpl) ? "ok" : "warn"}>{ok(x.tpl) ? "Approved" : "Not approved yet"}</em>}</li>)}</ol>
        : <p className="fus-hint">No reminders set yet.</p>}
      <div className="fu3-row"><button className="fus-b2 main" onClick={() => go("ai-agent")}><I n="edit" s={13} />{(d.steps || []).length ? "Change reminders" : "Set up reminders"}</button><small className="fus-hint">They live in AI Chat Buddy → step 5 “Follow-up messages”.</small></div>
    </div>
    <div className="fu4-diff"><b>Reminder or plan — which one?</b><div><span><i>⏰</i><b>Reminder</b>One rule for everyone: “no reply for X days → send this”.</span><span><i>🗓</i><b>Plan</b>A full schedule (Day 1, 3, 7…) for chosen people, with tests and reports.</span></div></div>
  </div>;
}
