// v243 — WhatsApp Follow-up Studio (crecapo.tech/whatsapp/follow-ups). Separate from the Forms follow-ups.
// Plans (day-wise lead sequences or calendar dates), Templates (Meta status), Audience (who is in which plan), Reports (every message).
// Custom messages go out as normal text only inside the 24-hour window; outside it a Meta-approved backup template is used.
import { useCallback, useEffect, useMemo, useState } from "react";
import { wb, fmtPhone, initials, colorOf, listTime, windowLeft, fmtLeft, tplBody, tplPart, varCount, fillVars, langName, STATUS_PILL } from "./waKit.js";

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
const WHO = [["new", "New chats from now", "Everyone who messages you after you turn it on"], ["all", "All chats", "Everyone in your Inbox + new ones"], ["leads", "Leads", "Hot & warm chats and saved leads"], ["hot", "Hot only", ""], ["warm", "Warm only", ""], ["pick", "Pick chats", "Only the chats you choose"]];
const WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const ST = { draft: ["Draft", "mut"], active: ["Active", "ok"], paused: ["Paused", "warn"], stopped: ["Stopped", "bad"], ended: ["Ended", "mut"] };
const today = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const addDays = (ymd, n) => { const d = new Date(ymd + "T12:00:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const nice = (ymd) => (ymd ? new Date(ymd + "T12:00:00").toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" }) : "");
const when = (ms) => (ms ? new Date(ms).toLocaleString([], { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "—");
const sid = () => Math.random().toString(36).slice(2, 10).replace(/[^a-z0-9]/g, "x").padEnd(8, "x");
const tinfo = (t) => { const h = tplPart(t, "HEADER"), f = h ? String(h.format || "TEXT").toUpperCase() : ""; return { ok: String(t.status).toUpperCase() === "APPROVED", vars: varCount(tplBody(t)), media: ["IMAGE", "VIDEO", "DOCUMENT"].includes(f), hdr: f }; };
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
const blankStep = (d, title = "", text = "") => ({ id: sid(), d, title, type: "text", tpl: "", lang: "en", vars: [], text, fb: { tpl: "", lang: "en" } });
const blankPlan = () => ({ id: "", name: "", kind: "seq", rep: "monthly", who: "new", picks: [], start: today(), end: "", at: "10:00", tz: "Asia/Kolkata", stopReply: true, stopConv: true, cap: 0, steps: [], dur: 30 });
const planLine = (p) => p.kind === "seq"
  ? `Lead sequence · ${p.steps.length} message${p.steps.length === 1 ? "" : "s"} over ${Math.max(...p.steps.map((s) => +s.d || 1), 1)} days`
  : p.rep === "monthly" ? `Every month on ${p.steps.map((s) => s.d).join(", ")}` : p.rep === "weekly" ? `Every ${p.steps.map((s) => WEEK[s.d]).join(", ")}` : p.rep === "daily" ? `Every day · ${p.steps.length} rotating message${p.steps.length === 1 ? "" : "s"}` : `On ${p.steps.map((s) => nice(s.d)).join(", ")}`;
const whoLine = (p) => (p.who === "pick" ? `${(p.picks || []).length} picked chats` : (WHO.find((w) => w[0] === p.who) || WHO[0])[1]);

export default function WaFollowups({ me, tpls = [], tplsLoaded, loadTpls, go }) {
  const [view, setView] = useState("plans");
  const [data, setData] = useState(null), [err, setErr] = useState("");
  const [edit, setEdit] = useState(null);
  const [convs, setConvs] = useState(null);
  const [toast, setToast] = useState("");
  const flash = (t) => { setToast(t); clearTimeout(flash.t); flash.t = setTimeout(() => setToast(""), 3200); };
  const load = useCallback(() => wb("fu").then((r) => { setData(r); setErr(""); return r; }).catch((e) => setErr(e.message)), []);
  const loadConvs = useCallback(() => wb("poll", { since: 0 }).then((r) => setConvs(r.convs || [])).catch(() => setConvs([])), []);
  useEffect(() => { load(); loadConvs(); const t = setInterval(load, 30000); return () => clearInterval(t); }, [load, loadConvs]);
  const RANK = { active: 0, paused: 1, draft: 2, stopped: 3, ended: 4 };
  const plans = data ? [...data.plans].sort((a, b) => (RANK[a.st] ?? 5) - (RANK[b.st] ?? 5) || b.upd - a.upd) : [];
  const nAttn = data ? (() => { const ok = fixedSet(data.log); return data.log.filter((e) => needsFix(e, ok)).length; })() : 0;
  const nav = [["plans", "plan", "Automation plans", "Create & manage schedules", plans.length], ["templates", "doc", "Templates", "Meta templates & status", tpls.length], ["audience", "users", "Audience", "Leads, filters & history", convs ? convs.length : 0], ["reports", "chart", "Reports", "Every message & its result", nAttn]];

  return (
    <div className="fus">
      <div className="fus-side">
        <div className="fus-brand"><span className="fus-logo"><I n="bolt" s={20} /></span><div><b>Follow-up Studio</b><small>WhatsApp automations</small></div></div>
        <div className="fus-nav">{nav.map(([k, ic, l, sub, n]) => <button key={k} className={view === k && !edit ? "on" : ""} onClick={() => { setEdit(null); setView(k); }}><span className="fus-ni"><I n={ic} /></span><span className="fus-nl"><b>{l}</b><small>{sub}</small></span>{n > 0 && <em className={k === "reports" ? "warn" : ""}>{n}</em>}</button>)}</div>
        <div className="fus-rule"><b><I n="clock" s={15} /> The 24-hour rule</b><p>Inside 24 h of the customer's last message you can send any text. After that WhatsApp only allows <b>Meta-approved templates</b> — so give custom messages a backup template.</p></div>
      </div>
      <div className="fus-main">
        {err && <div className="fus-err"><I n="warn" s={16} />{err}<button onClick={load}>Try again</button></div>}
        {!data && !err && <div className="fus-load"><i className="wbn-spin" />Loading your plans…</div>}
        {data && edit && <Editor init={edit} tpls={tpls} convs={convs || []} me={me} go={go} onClose={() => setEdit(null)} onSaved={(pl, on) => { setEdit(null); load(); setView("plans"); flash(on ? `“${pl.name}” is on — messages go out at ${pl.at} on their day` : `“${pl.name}” saved as a draft`); }} />}
        {data && !edit && view === "plans" && <Plans data={{ ...data, plans }} me={me} onNew={(p) => setEdit(p || blankPlan())} onEdit={(p) => setEdit({ ...p, dur: 30 })} reload={load} flash={flash} />}
        {data && !edit && view === "templates" && <Templates tpls={tpls} loaded={tplsLoaded} loadTpls={loadTpls} go={go} flash={flash} plans={plans} />}
        {data && !edit && view === "audience" && <Audience convs={convs} data={data} reload={() => { load(); loadConvs(); }} flash={flash} />}
        {data && !edit && view === "reports" && <Reports data={data} reload={load} flash={flash} />}
      </div>
      {toast && <div className="fus-toast" role="status"><I n="check" s={16} />{toast}</div>}
    </div>
  );
}

/* ================= Plans ================= */
function Plans({ data, me, onNew, onEdit, reload, flash }) {
  const [busy, setBusy] = useState("");
  const act = async (p, fn, msg) => { setBusy(p.id); try { await fn(); await reload(); if (msg) flash(msg); } catch (e) { flash("⚠ " + e.message); } setBusy(""); };
  const okSet = fixedSet(data.log), attn = data.log.filter((e) => needsFix(e, okSet)).length;
  const tot = data.plans.reduce((a, p) => ({ on: a.on + (p.st === "active" ? 1 : 0), in: a.in + p.sum.live, sent: a.sent + p.sum.sent, bad: a.bad + p.sum.fail + p.sum.skip }), { on: 0, in: 0, sent: 0, bad: 0 });
  const presets = [
    ["30-day lead follow-up", "Day 1, 3, 7, 15, 25 & 30 — for every new lead", () => { const p = blankPlan(); p.name = "30 Days Customer Follow-up"; p.steps = SUGGEST[30].map(([d, t, x]) => blankStep(d, t, x)); return p; }],
    ["Weekly offer", "Every Monday at 10 AM to your leads", () => { const p = blankPlan(); p.name = "Weekly offer"; p.kind = "cal"; p.rep = "weekly"; p.who = "leads"; p.steps = [{ ...blankStep(1, "Weekly offer", "Hi {{name}}, this week's offer is here 🎁 Reply to know more."), type: "tpl" }]; return p; }],
    ["Monthly reminder", "1st & 15th of every month", () => { const p = blankPlan(); p.name = "Monthly reminder"; p.kind = "cal"; p.rep = "monthly"; p.who = "all"; p.steps = [{ ...blankStep(1, "Month start", ""), type: "tpl" }, { ...blankStep(15, "Mid-month", ""), type: "tpl" }]; return p; }],
  ];
  return (
    <div className="fus-page">
      <div className="fus-head"><div><h2>Automation plans</h2><p>Decide yourself which message goes on which day. Plans run on their own — even when Crecapo is closed.</p></div><button className="fus-btn go" onClick={() => onNew()}><I n="plus" s={17} />Create new plan</button></div>
      {!me.connected && <div className="fus-note warn"><I n="warn" s={16} /><span>WhatsApp isn't connected yet — you can build plans now and turn them on after connecting.</span></div>}
      <div className="fus-stats">
        {[["Active plans", tot.on, "bolt", "g"], ["People in plans", tot.in, "users", "b"], ["Messages sent", tot.sent, "send", "v"], ["Need attention", attn, "warn", attn ? "r" : "m"]].map(([l, v, ic, c]) => <div key={l} className={"fus-stat " + c}><span><I n={ic} s={17} /></span><div><b>{v}</b><small>{l}</small></div></div>)}
      </div>
      {!data.plans.length && <div className="fus-empty"><div className="fus-empty-art"><I n="plan" s={34} /></div><b>No plans yet</b><p>Start from a ready plan or build your own day-wise schedule.</p></div>}
      <div className="fus-presets">{presets.map(([t, s, mk]) => <button key={t} className="fus-preset" onClick={() => onNew(mk())}><span><I n="bolt" s={15} /></span><div><b>{t}</b><small>{s}</small></div><I n="plus" s={16} /></button>)}</div>
      <div className="fus-grid">
        {data.plans.map((p) => { const [sl, sc] = ST[p.st] || ST.draft, s = p.sum; return (
          <div key={p.id} className={"fus-card st-" + p.st}>
            <div className="fus-card-h"><div className="fus-card-t"><b title={p.name}>{p.name}</b><small>{planLine(p)}</small></div><span className={"fus-pill " + sc}>{p.st === "active" && <i />}{sl}</span></div>
            <div className="fus-days">{p.steps.slice(0, 8).map((x) => <span key={x.id} className={x.type} title={x.title || (x.type === "tpl" ? x.tpl : x.text)}>{p.kind === "seq" ? "Day " + x.d : p.rep === "weekly" ? WEEK[x.d] : p.rep === "monthly" ? x.d + (["", "st", "nd", "rd"][x.d % 10 > 3 || (x.d > 10 && x.d < 14) ? 0 : x.d % 10] || "th") : p.rep === "once" ? nice(x.d).replace(/ \d{4}$/, "") : "#" + (p.steps.indexOf(x) + 1)}</span>)}{p.steps.length > 8 && <span>+{p.steps.length - 8}</span>}</div>
            <div className="fus-meta"><span><I n="users" s={14} />{whoLine(p)}</span><span><I n="clock" s={14} />{p.at} · {(TZS.find((t) => t[0] === p.tz) || [0, p.tz])[1]}</span>{(p.stopReply || p.stopConv) && <span><I n="stop" s={13} />Stops on {[p.stopReply && "reply", p.stopConv && "conversion"].filter(Boolean).join(" / ")}</span>}</div>
            <div className="fus-nums"><div><b>{s.live}</b><small>In plan</small></div><div><b>{s.sent}</b><small>Sent</small></div><div><b>{s.stop + s.fin}</b><small>Stopped / done</small></div><div className={s.fail + s.skip ? "bad" : ""}><b>{s.fail + s.skip}</b><small>Failed / skipped</small></div></div>
            <div className="fus-next">{p.st === "active" ? (s.next ? <><I n="cal" s={14} />Next message <b>{when(s.next)}</b></> : <><I n="cal" s={14} />Waiting for people to join</>) : p.st === "draft" ? "Not running — turn it on when it's ready" : p.st === "paused" ? "Paused — nothing goes out until you resume" : p.st === "ended" ? "Finished — the end date has passed" : "Stopped"}</div>
            <div className="fus-acts">
              {p.st === "active" ? <button className="fus-btn sm" disabled={busy === p.id} onClick={() => act(p, () => wb("fu_state", { id: p.id, do: "pause" }), "Paused")}><I n="pause" s={14} />Pause</button>
                : <button className="fus-btn sm go" disabled={busy === p.id} onClick={() => act(p, () => wb("fu_state", { id: p.id, do: p.st === "draft" ? "activate" : "resume" }), p.st === "draft" ? "Plan is on ✓" : "Resumed ✓")}><I n="play" s={14} />{p.st === "draft" ? "Turn on" : "Resume"}</button>}
              <button className="fus-btn sm" onClick={() => onEdit(p)}><I n="edit" s={14} />Edit</button>
              <button className="fus-ib" title="Duplicate" disabled={busy === p.id} onClick={() => act(p, () => wb("fu_dup", { id: p.id }), "Copy made — it's a draft")}><I n="copy" s={15} /></button>
              {p.st === "active" || p.st === "paused" ? <button className="fus-ib" title="Stop for good" disabled={busy === p.id} onClick={() => { if (window.confirm(`Stop “${p.name}”? Nobody gets more messages from it. You can turn it on again later.`)) act(p, () => wb("fu_state", { id: p.id, do: "stop" }), "Stopped"); }}><I n="stop" s={14} /></button>
                : <button className="fus-ib del" title="Delete plan" disabled={busy === p.id} onClick={() => { if (window.confirm(`Delete “${p.name}”? Messages already sent stay in the chats and reports.`)) act(p, () => wb("fu_del", { id: p.id }), "Plan deleted"); }}><I n="trash" s={15} /></button>}
            </div>
          </div>); })}
      </div>
    </div>
  );
}

/* ================= Editor ================= */
function Editor({ init, tpls, convs, me, go, onClose, onSaved }) {
  const [p, setP] = useState(() => ({ ...blankPlan(), ...init, steps: (init.steps || []).map((s) => ({ ...blankStep(s.d), ...s, fb: { tpl: "", lang: "en", ...(s.fb || {}) } })) }));
  const [busy, setBusy] = useState(""), [err, setErr] = useState(""), [pickQ, setPickQ] = useState(""), [testP, setTestP] = useState(""), [testI, setTestI] = useState(null), [testMsg, setTestMsg] = useState(null);
  const up = (o) => setP((x) => ({ ...x, ...o }));
  const upS = (i, o) => setP((x) => ({ ...x, steps: x.steps.map((s, j) => (j === i ? { ...s, ...o } : s)) }));
  const appr = useMemo(() => tpls.filter((t) => tinfo(t).ok && !tinfo(t).media), [tpls]);
  const byKey = useMemo(() => Object.fromEntries(tpls.map((t) => [tplKey(t), t])), [tpls]);
  const seq = p.kind === "seq";
  const dayDefault = () => { const ds = p.steps.map((s) => +s.d || 0); if (seq) return ds.length ? Math.max(...ds) + 3 : 1; if (p.rep === "monthly") return ds.length ? Math.min(28, Math.max(...ds) + 7) : 1; if (p.rep === "weekly") return 1; if (p.rep === "once") return addDays(p.start || today(), ds.length ? p.steps.length * 7 : 0); return 0; };
  const addStep = () => setP((x) => ({ ...x, steps: [...x.steps, blankStep(dayDefault())] }));
  const setKind = (kind) => setP((x) => ({ ...x, kind, steps: x.steps.map((s, i) => ({ ...s, d: kind === "seq" ? (+s.d > 0 && +s.d < 367 ? +s.d : i * 3 + 1) : x.rep === "once" ? addDays(x.start || today(), i * 7) : x.rep === "weekly" ? 1 : Math.min(28, i * 7 + 1) })) }));
  const setRep = (rep) => setP((x) => ({ ...x, rep, steps: x.steps.map((s, i) => ({ ...s, d: rep === "once" ? addDays(x.start || today(), i * 7) : rep === "weekly" ? (i + 1) % 7 : rep === "monthly" ? Math.min(28, i * 7 + 1) : 0 })) }));
  const suggest = (n) => setP((x) => ({ ...x, dur: n, steps: SUGGEST[n].map(([d, t, tx]) => blankStep(d, t, tx)) }));
  const lastDay = seq ? Math.max(0, ...p.steps.map((s) => +s.d || 0)) : 0;
  const warnings = p.steps.map((s) => { if (s.type === "tpl") { const t = byKey[s.tpl + "|" + s.lang]; if (!s.tpl) return "Pick a template"; if (!t) return "Template not found — sync Templates"; if (!tinfo(t).ok) return "Waiting for Meta approval — it will be skipped until approved"; return ""; } if (!s.fb.tpl) return "No backup template — if their 24-hour window is closed this day is skipped"; return ""; });
  const save = async (on) => {
    setErr(""); setBusy(on ? "on" : "save");
    try {
      const body = { ...p }; delete body.sum; delete body.dur;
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
      <div className="fus-head"><div><button className="fus-back" onClick={onClose}><I n="back" s={16} />All plans</button><h2>{p.id ? "Edit plan" : "Create new plan"}</h2></div>
        <div className="fus-hacts">{p.id && <span className={"fus-pill " + (ST[p.st] || ST.draft)[1]}>{(ST[p.st] || ST.draft)[0]}</span>}<button className="fus-btn" disabled={!!busy} onClick={() => save(false)}>{busy === "save" ? "Saving…" : p.st === "active" ? "Save changes" : "Save draft"}</button>{p.st !== "active" && <button className="fus-btn go" disabled={!!busy} onClick={() => save(true)}><I n="play" s={14} />{busy === "on" ? "Turning on…" : "Save & turn on"}</button>}</div></div>
      {err && <div className="fus-err"><I n="warn" s={16} />{err}</div>}
      <div className="fus-ed-grid">
        <div className="fus-set">
          <div className="fus-box"><h4><i>1</i>Basics</h4>
            <label className="fus-f"><span>Plan name</span><input value={p.name} onChange={(e) => up({ name: e.target.value })} placeholder="e.g. 30 Days Customer Follow-up" maxLength={80} /></label>
            <div className="fus-f"><span>Plan type</span><div className="fus-seg two">
              <button className={seq ? "on" : ""} onClick={() => setKind("seq")}><b>Lead sequence</b><small>Day 1, 3, 7… from when each lead joins</small></button>
              <button className={!seq ? "on" : ""} onClick={() => setKind("cal")}><b>Calendar dates</b><small>Same dates for everyone</small></button></div></div>
          </div>
          <div className="fus-box"><h4><i>2</i>Who gets it</h4>
            <div className="fus-chips">{WHO.map(([k, l, s]) => <button key={k} className={p.who === k ? "on" : ""} title={s} onClick={() => up({ who: k })}>{l}</button>)}</div>
            <small className="fus-hint">{(WHO.find((w) => w[0] === p.who) || WHO[0])[2] || "Uses the Hot / Warm / Cold score from the Inbox"}. People who sent STOP are never messaged.</small>
            {p.who === "pick" && <div className="fus-pick"><div className="fus-search"><I n="search" s={15} /><input value={pickQ} onChange={(e) => setPickQ(e.target.value)} placeholder="Search chats…" /><small>{p.picks.length} picked</small></div>
              <div className="fus-pick-l">{pickList.map((c) => { const on = p.picks.includes(c.p); return <label key={c.p} className={on ? "on" : ""}><input type="checkbox" checked={on} onChange={() => up({ picks: on ? p.picks.filter((x) => x !== c.p) : [...p.picks, c.p] })} /><span className="fus-av" style={{ background: colorOf(c.p) }}>{initials(c.n, c.p)}</span><b>{c.n || fmtPhone(c.p)}</b><small>{fmtPhone(c.p)}</small>{c.opt === "out" && <em>Opted out</em>}</label>; })}{!pickList.length && <p className="fus-hint">No chats found.</p>}</div></div>}
          </div>
          <div className="fus-box"><h4><i>3</i>When</h4>
            {seq ? <div className="fus-f"><span>Duration</span><div className="fus-chips">{[7, 15, 30, 60].map((n) => <button key={n} className={lastDay === n ? "on" : ""} onClick={() => { if (!p.steps.length || window.confirm(`Replace the schedule with a suggested ${n}-day plan?`)) suggest(n); }}>{n} days</button>)}</div><small className="fus-hint">Fills a suggested schedule you can change. Your last message is on Day {lastDay || "—"}.</small></div>
              : <div className="fus-f"><span>Repeat</span><div className="fus-chips">{[["once", "One-time"], ["daily", "Daily"], ["weekly", "Weekly"], ["monthly", "Monthly"]].map(([k, l]) => <button key={k} className={p.rep === k ? "on" : ""} onClick={() => setRep(k)}>{l}</button>)}</div></div>}
            <div className="fus-row2">
              <label className="fus-f"><span>Start date</span><input type="date" value={p.start} onChange={(e) => up({ start: e.target.value })} /></label>
              <label className="fus-f"><span>End date <small>(optional)</small></span><input type="date" value={p.end} min={p.start} onChange={(e) => up({ end: e.target.value })} /></label>
            </div>
            <div className="fus-row2">
              <label className="fus-f"><span>Send time</span><input type="time" value={p.at} onChange={(e) => up({ at: e.target.value || "10:00" })} /></label>
              <label className="fus-f"><span>Time zone</span><select value={p.tz} onChange={(e) => up({ tz: e.target.value })}>{TZS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
            </div>
            <small className="fus-hint">{seq ? "New people join until the end date. Day 1 goes at the send time (or right away if that time has passed)." : "Nothing goes out after the end date."}</small>
          </div>
          <div className="fus-box"><h4><i>4</i>Stop rules</h4>
            <label className="fus-tog"><input type="checkbox" checked={p.stopReply} onChange={(e) => up({ stopReply: e.target.checked })} /><i /><span><b>Stop when they reply</b><small>After our first message, any reply ends the plan for that person</small></span></label>
            <label className="fus-tog"><input type="checkbox" checked={p.stopConv} onChange={(e) => up({ stopConv: e.target.checked })} /><i /><span><b>Stop when they convert</b><small>When you mark the chat “Done” in the Inbox</small></span></label>
            <label className="fus-f fus-cap"><span>Daily sending limit <small>(0 = no limit)</small></span><input type="number" min="0" value={p.cap} onChange={(e) => up({ cap: Math.max(0, +e.target.value || 0) })} /></label>
          </div>
        </div>

        <div className="fus-sched">
          <div className="fus-sched-h"><div><h4>Schedule</h4><small>{p.steps.length} message{p.steps.length === 1 ? "" : "s"}{seq && lastDay ? ` · ends Day ${lastDay}` : ""}</small></div>
            <div className="fus-test"><input value={testP} onChange={(e) => setTestP(e.target.value)} placeholder="Test number e.g. 9198…" /><small>for the <I n="send" s={12} /> buttons</small></div></div>
          {!p.steps.length && <div className="fus-empty sm"><b>No messages yet</b><p>{seq ? "Pick a duration above for a suggested schedule, or add your own days." : "Add the dates your message should go out."}</p></div>}
          <ol className="fus-tl">
            {p.steps.map((s, i) => { const t = s.type === "tpl" ? byKey[s.tpl + "|" + s.lang] : null, fbT = byKey[s.fb.tpl + "|" + s.fb.lang], nv = t ? tinfo(t).vars : 0; const prev = s.type === "tpl" ? (t ? fillVars(tplBody(t), Array.from({ length: nv }, (_, k) => (s.vars[k] || (k === 0 ? "{{name}}" : "")).replace(/\{\{name\}\}/g, "Ritu"))) : "") : s.text.replace(/\{\{name\}\}/g, "Ritu").replace(/\{\{full_name\}\}/g, "Ritu Sharma"); return (
              <li key={s.id} className="fus-step">
                <div className="fus-when">
                  {seq ? <label><small>Day</small><input type="number" min="1" max="366" value={s.d} onChange={(e) => upS(i, { d: Math.max(1, Math.min(366, +e.target.value || 1)) })} /></label>
                    : p.rep === "monthly" ? <label><small>Date</small><select value={s.d} onChange={(e) => upS(i, { d: +e.target.value })}>{Array.from({ length: 31 }, (_, k) => <option key={k} value={k + 1}>{ordinal(k + 1)}</option>)}</select></label>
                    : p.rep === "weekly" ? <label><small>Every</small><select value={s.d} onChange={(e) => upS(i, { d: +e.target.value })}>{WEEK.map((w, k) => <option key={k} value={k}>{w}</option>)}</select></label>
                    : p.rep === "once" ? <label><small>Date</small><input type="date" value={s.d} onChange={(e) => upS(i, { d: e.target.value })} /></label>
                    : <label><small>Turn</small><b>#{i + 1}</b></label>}
                </div>
                <div className="fus-step-c">
                  <div className="fus-step-h"><input className="fus-title" value={s.title} onChange={(e) => upS(i, { title: e.target.value })} placeholder={seq ? "e.g. Welcome" : "Message name"} maxLength={60} />
                    <div className="fus-seg mini"><button className={s.type === "tpl" ? "on" : ""} onClick={() => upS(i, { type: "tpl" })}>Meta template</button><button className={s.type === "text" ? "on" : ""} onClick={() => upS(i, { type: "text" })}>Custom message</button></div>
                    <button className="fus-ib" title="Send this message to the test number now" disabled={!testP || busy === "t" + i} onClick={() => test(i)}><I n="send" s={15} /></button>
                    <button className="fus-ib" title="Duplicate" onClick={() => setP((x) => ({ ...x, steps: [...x.steps.slice(0, i + 1), { ...s, id: sid(), d: seq ? +s.d + 1 : s.d }, ...x.steps.slice(i + 1)] }))}><I n="copy" s={15} /></button>
                    <button className="fus-ib del" title="Delete" onClick={() => setP((x) => ({ ...x, steps: x.steps.filter((_, j) => j !== i) }))}><I n="trash" s={15} /></button></div>
                  <div className="fus-step-b">
                    <div className="fus-step-in">
                      {s.type === "tpl" ? <>
                        <TplSelect tpls={tpls} value={s.tpl ? s.tpl + "|" + s.lang : ""} onChange={(k) => { const [n, l] = k.split("|"); upS(i, { tpl: n || "", lang: l || "en", vars: [] }); }} />
                        {nv > 0 && <div className="fus-vars">{Array.from({ length: nv }, (_, k) => <label key={k}><span>{`{{${k + 1}}}`}</span><input value={s.vars[k] ?? (k === 0 ? "{{name}}" : "")} onChange={(e) => { const v = [...s.vars]; v[k] = e.target.value; upS(i, { vars: v }); }} placeholder={k === 0 ? "{{name}}" : "value"} /></label>)}</div>}
                      </> : <>
                        <textarea value={s.text} onChange={(e) => upS(i, { text: e.target.value })} rows={3} placeholder="Hi {{name}}, …" maxLength={4000} />
                        <div className="fus-ins">{[["{{name}}", "First name"], ["{{full_name}}", "Full name"]].map(([v, l]) => <button key={v} onClick={() => upS(i, { text: (s.text || "") + (s.text && !/\s$/.test(s.text) ? " " : "") + v })}>+ {l}</button>)}</div>
                        <div className="fus-fb"><span><I n="clock" s={13} />If their 24-hour window is closed, send this approved template instead</span><TplSelect tpls={tpls} value={s.fb.tpl ? s.fb.tpl + "|" + s.fb.lang : ""} none="No backup — skip that day" onChange={(k) => { const [n, l] = k.split("|"); upS(i, { fb: { tpl: n || "", lang: l || "en" } }); }} /></div>
                      </>}
                      {warnings[i] && <div className={"fus-w " + (s.type === "tpl" && t && !tinfo(t).ok ? "warn" : s.type === "text" ? "info" : "bad")}><I n="warn" s={13} />{warnings[i]}</div>}
                      {testMsg && testMsg.i === i && <div className={"fus-w " + (testMsg.ok ? "ok" : "bad")}>{testMsg.t}</div>}
                    </div>
                    <div className="fus-bub"><div>{prev ? <p>{prev}</p> : <p className="mut">{s.type === "tpl" ? "Pick a template to see it here" : "Your message preview"}</p>}{s.type === "tpl" && t && tplPart(t, "FOOTER") && <small className="ft">{tplPart(t, "FOOTER").text}</small>}<time>{p.at}</time></div>{s.type === "text" && fbT && <small className="fus-bub-fb">Backup: {fbT.name}</small>}</div>
                  </div>
                </div>
              </li>); })}
          </ol>
          <button className="fus-add" onClick={addStep}><I n="plus" s={16} />Add message</button>
          {!appr.length && <div className="fus-note"><I n="doc" s={16} /><span>You have no approved text templates yet{tpls.some((t) => String(t.status).toUpperCase() === "PENDING") ? " (some are pending with Meta)" : ""}. Custom messages still go to people who wrote to you in the last 24 h. <button className="wba-link" onClick={() => go("templates")}>Create a template →</button></span></div>}
        </div>
      </div>
    </div>
  );
}
function TplSelect({ tpls, value, onChange, none = "Choose a template…" }) {
  const groups = [["Approved", tpls.filter((t) => tinfo(t).ok && !tinfo(t).media)], ["Needs a picture (not supported here)", tpls.filter((t) => tinfo(t).ok && tinfo(t).media)], ["Not approved yet", tpls.filter((t) => !tinfo(t).ok)]];
  return <select className="fus-tsel" value={value} onChange={(e) => onChange(e.target.value)}><option value="">{none}</option>
    {groups.map(([g, l]) => l.length > 0 && <optgroup key={g} label={g}>{l.map((t) => <option key={tplKey(t)} value={tplKey(t)} disabled={!tinfo(t).ok || tinfo(t).media}>{t.name} · {langName(t.lang)}{tinfo(t).ok ? "" : " — " + (STATUS_PILL[String(t.status).toUpperCase()] || [t.status])[0]}</option>)}</optgroup>)}</select>;
}

/* ================= Templates ================= */
function Templates({ tpls, loaded, loadTpls, go, flash, plans }) {
  const [f, setF] = useState("all"), [busy, setBusy] = useState(false);
  const used = useMemo(() => { const m = {}; plans.forEach((p) => p.steps.forEach((s) => { [s.type === "tpl" ? s.tpl + "|" + s.lang : "", s.fb && s.fb.tpl ? s.fb.tpl + "|" + s.fb.lang : ""].filter(Boolean).forEach((k) => { (m[k] = m[k] || new Set()).add(p.name); }); })); return m; }, [plans]);
  const cnt = (k) => tpls.filter((t) => k === "all" || (k === "ok" ? tinfo(t).ok : k === "wait" ? ["PENDING", "IN_APPEAL"].includes(String(t.status).toUpperCase()) : !tinfo(t).ok && !["PENDING", "IN_APPEAL"].includes(String(t.status).toUpperCase()))).length;
  const list = tpls.filter((t) => f === "all" || (f === "ok" ? tinfo(t).ok : f === "wait" ? ["PENDING", "IN_APPEAL"].includes(String(t.status).toUpperCase()) : !tinfo(t).ok && !["PENDING", "IN_APPEAL"].includes(String(t.status).toUpperCase())));
  const sync = async () => { setBusy(true); try { await loadTpls(true); flash("Synced with Meta ✓"); } catch (e) { flash("⚠ " + e.message); } setBusy(false); };
  return (
    <div className="fus-page">
      <div className="fus-head"><div><h2>Templates</h2><p>Only <b>Approved</b> templates can be sent outside the 24-hour window. Pending ones show here and become usable as soon as Meta approves them.</p></div><div className="fus-hacts"><button className="fus-btn" disabled={busy} onClick={sync}><I n="sync" s={15} />{busy ? "Syncing…" : "Sync from Meta"}</button><button className="fus-btn go" onClick={() => go("templates")}><I n="plus" s={15} />Create template</button></div></div>
      <div className="fus-chips">{[["all", "All"], ["ok", "Approved"], ["wait", "Pending"], ["bad", "Rejected / other"]].map(([k, l]) => <button key={k} className={f === k ? "on" : ""} onClick={() => setF(k)}>{l} <em>{cnt(k)}</em></button>)}</div>
      {!loaded ? <div className="fus-load"><i className="wbn-spin" />Loading templates…</div> : !list.length ? <div className="fus-empty"><div className="fus-empty-art"><I n="doc" s={30} /></div><b>No templates here</b><p>Create one in Templates — Meta usually reviews it in minutes to a few hours.</p></div> :
        <div className="fus-tgrid">{list.map((t) => { const ti = tinfo(t), [sl, sc] = STATUS_PILL[String(t.status).toUpperCase()] || [t.status, "mut"], u = used[tplKey(t)]; return (
          <div key={tplKey(t)} className="fus-tcard">
            <div className="fus-tcard-h"><b>{t.name}</b><span className={"fus-pill " + sc}>{sl}</span></div>
            <div className="fus-tags"><span>{langName(t.lang)}</span><span>{t.cat ? t.cat.charAt(0) + t.cat.slice(1).toLowerCase() : "—"}</span>{ti.hdr && <span>Header: {ti.hdr.toLowerCase()}</span>}{ti.vars > 0 && <span>{ti.vars} variable{ti.vars > 1 ? "s" : ""}</span>}</div>
            <p className="fus-tbody">{tplBody(t)}</p>
            <div className={"fus-tuse " + (ti.ok && !ti.media ? "ok" : "mut")}>{ti.ok && !ti.media ? <><I n="check" s={14} />Usable in follow-ups{u ? ` · in ${[...u].join(", ")}` : ""}</> : ti.ok ? "Has a picture/video header — not used in follow-ups" : <><I n="clock" s={14} />{t.reason ? "Rejected: " + t.reason : "Waiting for Meta — selectable once approved"}</>}</div>
          </div>); })}</div>}
    </div>
  );
}

/* ================= Audience ================= */
function Audience({ convs, data, reload, flash }) {
  const [q, setQ] = useState(""), [f, setF] = useState("all"), [sel, setSel] = useState(new Set()), [to, setTo] = useState(""), [open, setOpen] = useState(""), [busy, setBusy] = useState(false);
  const pname = Object.fromEntries(data.plans.map((p) => [p.id, p.name]));
  const temp = (c) => c.temp || (c.opt === "out" ? "cold" : c.lastIn && Date.now() - c.lastIn < 2 * 864e5 ? "warm" : "cold");
  if (!convs) return <div className="fus-load"><i className="wbn-spin" />Loading chats…</div>;
  const inPlan = (c) => (data.mem[c.p] || []).some((m) => !m[1] && pname[m[0]]);
  const FIL = [["all", "All"], ["hot", "🔥 Hot"], ["warm", "Warm"], ["cold", "Cold"], ["open", "24h window open"], ["in", "In a plan"], ["out", "Not in a plan"], ["stop", "Opted out"]];
  const pass = (c, k) => k === "all" || (k === "hot" || k === "warm" || k === "cold" ? temp(c) === k && c.opt !== "out" : k === "open" ? windowLeft(c.lastIn) > 0 : k === "in" ? inPlan(c) : k === "out" ? !inPlan(c) && c.opt !== "out" : c.opt === "out");
  const list = convs.filter((c) => pass(c, f) && (!q || (c.n + " " + c.p).toLowerCase().includes(q.toLowerCase())));
  const doPeople = async (d) => { if (!to) { flash("Choose a plan first"); return; } setBusy(true); try { const r = await wb("fu_people", { id: to, do: d, ps: [...sel] }); flash(d === "remove" ? `Removed ${r.n} from “${pname[to]}”` : `Added ${r.n} to “${pname[to]}”${r.skip ? ` · ${r.skip} skipped (opted out)` : ""}`); setSel(new Set()); reload(); } catch (e) { flash("⚠ " + e.message); } setBusy(false); };
  return (
    <div className="fus-page">
      <div className="fus-head"><div><h2>Audience</h2><p>Everyone who chatted with you. Pick people to add to a plan by hand, and open a person to see every follow-up they got.</p></div></div>
      <div className="fus-bar"><div className="fus-search"><I n="search" s={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or number…" /></div>
        <div className="fus-chips">{FIL.map(([k, l]) => <button key={k} className={f === k ? "on" : ""} onClick={() => setF(k)}>{l} <em>{convs.filter((c) => pass(c, k)).length}</em></button>)}</div></div>
      {sel.size > 0 && <div className="fus-selbar"><b>{sel.size} selected</b><select value={to} onChange={(e) => setTo(e.target.value)}><option value="">Choose a plan…</option>{data.plans.map((p) => <option key={p.id} value={p.id}>{p.name} ({(ST[p.st] || ST.draft)[0]})</option>)}</select><button className="fus-btn sm go" disabled={busy} onClick={() => doPeople("add")}><I n="plus" s={14} />Add to plan</button><button className="fus-btn sm" disabled={busy} onClick={() => doPeople("remove")}>Remove from plan</button><button className="fus-ib" title="Clear" onClick={() => setSel(new Set())}><I n="x" s={15} /></button></div>}
      <div className="fus-aud">
        <div className="fus-aud-h"><label className="fus-cb"><input type="checkbox" checked={list.length > 0 && list.every((c) => sel.has(c.p))} onChange={(e) => setSel(e.target.checked ? new Set(list.map((c) => c.p)) : new Set())} /></label><span>Contact</span><span>Score</span><span>24h window</span><span>Plans</span><span>Last message</span></div>
        {!list.length && <div className="fus-empty sm"><b>Nobody here</b><p>Try another filter.</p></div>}
        {list.slice(0, 400).map((c) => { const left = windowLeft(c.lastIn), mem = (data.mem[c.p] || []).filter((m) => pname[m[0]]), hist = open === c.p ? data.log.filter((e) => e.p === c.p) : []; return (
          <div key={c.p} className={"fus-arow" + (open === c.p ? " open" : "")}>
            <div className="fus-arow-m" onClick={() => setOpen(open === c.p ? "" : c.p)}>
              <label className="fus-cb" onClick={(e) => e.stopPropagation()}><input type="checkbox" checked={sel.has(c.p)} onChange={() => setSel((s) => { const n = new Set(s); n.has(c.p) ? n.delete(c.p) : n.add(c.p); return n; })} /></label>
              <span className="fus-who"><span className="fus-av" style={{ background: colorOf(c.p) }}>{initials(c.n, c.p)}</span><span><b>{c.n || fmtPhone(c.p)}</b><small>{fmtPhone(c.p)}</small></span></span>
              <span>{c.opt === "out" ? <span className="fus-pill bad">Opted out</span> : <span className={"fus-temp " + temp(c)}>{temp(c)}</span>}</span>
              <span className={left ? "fus-open" : "fus-closed"}>{left ? "Open · " + fmtLeft(left) : "Closed — templates only"}</span>
              <span className="fus-pp">{mem.length ? mem.map((m) => <em key={m[0]} className={m[1] ? "x" : ""} title={m[1] || "Active"}>{pname[m[0]]}{m[1] ? " · " + m[1] : ""}</em>) : <small>—</small>}</span>
              <span className="fus-lt">{listTime(c.t)}</span>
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
      <div className="fus-head"><div><h2>Reports</h2><p>Every follow-up message and what happened to it. Failed and skipped ones can be sent again.</p></div><button className="fus-btn" onClick={reload}><I n="sync" s={15} />Refresh</button></div>
      <div className="fus-stats five">{[["Sent", c("sent"), "send", "g"], ["Skipped", c("skipped"), "clock", "a"], ["Failed", c("failed"), "warn", "r"], ["Stopped (reply / done)", c("stopped") - optOut, "stop", "b"], ["Opted out", optOut, "x", "m"]].map(([l, v, ic, cl]) => <div key={l} className={"fus-stat " + cl}><span><I n={ic} s={17} /></span><div><b>{v}</b><small>{l}</small></div></div>)}</div>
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
