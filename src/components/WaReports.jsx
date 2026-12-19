// v269 — AI daily report of the WhatsApp business: every active chat summed up (what they want, what was said, next step),
// numbers for the day, tips. v272: pick the day on a calendar + "24 hours / 7 days"; each lead has buttons to act on the next step.
import { useEffect, useState } from "react";
import { wb } from "./waKit.js";
import { downloadReportPdf } from "./pdfKit.js";

const SPANS = [["24h", "24 hours", "That day"], ["7d", "7 days"], ["30d", "30 days"], ["1y", "1 year"]];
const HRS = { "24h": 24, "7d": 168, "30d": 720, "1y": 8760 };
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const hm12 = (t) => { const [h, m] = String(t).split(":").map(Number); return ((h % 12) || 12) + (m ? ":" + String(m).padStart(2, "0") : "") + (h < 12 ? " AM" : " PM"); };
const openChat = (go, p) => { try { sessionStorage.setItem("lb_wa_open", p); } catch { /* private window */ } if (go) go("inbox"); };

export default function WaReports({ go, me }) {
  const today = ymd(new Date());
  const [list, setList] = useState(null), [cfg, setCfg] = useState(null), [busy, setBusy] = useState(""), [view, setView] = useState(null), [msg, setMsg] = useState(""), [open, setOpen] = useState(false);
  const [day, setDay] = useState(today), [span, setSpan] = useState("24h"), [sent, setSent] = useState({});
  const demo = me && me.ai && me.ai.demo;
  const openR = async (id) => { setBusy("o"); try { const r = await wb("report_get", { id }); setView({ id, r: r.report }); } catch (e) { setMsg(e.message); } setBusy(""); };
  const pick = (L, d, sp) => { const hit = (L || []).find((x) => x.day === d && x.span === sp); if (hit) openR(hit.id); else setView(null); };
  const load = (first) => wb("reports").then((r) => { setList(r.list || []); setCfg((c) => c || r.cfg); if (first) pick(r.list, day, span); }).catch((e) => setMsg(e.message));
  useEffect(() => { load(true); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (list) pick(list, day, span); }, [day, span]);   // eslint-disable-line react-hooks/exhaustive-deps
  const make = async () => { setBusy("make"); setMsg(""); try { const r = await wb("report_make", { hours: HRS[span] || 24, day }); setView({ id: r.id, r: r.report }); wb("reports").then((x) => setList(x.list || [])).catch(() => {}); } catch (e) { setMsg(e.message); } setBusy(""); };
  const pdf = async () => { setBusy("pdf"); try { await downloadReportPdf(view.r, "WhatsApp report " + (view.r.label || view.id)); } catch (e) { setMsg("Could not make the PDF: " + e.message); } setBusy(""); };
  const sendLink = async (x) => { setSent((s) => ({ ...s, [x.p]: "…" })); try { await wb("send", { p: x.p, text: `Hi ${(x.n || "").split(" ")[0] || "there"} 👋 Here is the link to book a time that suits you: ${demo}` }); setSent((s) => ({ ...s, [x.p]: "✓ Sent" })); } catch (e) { setSent((s) => ({ ...s, [x.p]: "" })); setMsg(e.message); } };
  const isToday = day === today, has = (list || []).filter((x) => x.day === day).length;
  return (
    <div className="wrp wrp2">
      <div className="wrp-bar">
        <div className="wrp-seg">{SPANS.map(([k, l, l2]) => [k, isToday || k !== "24h" ? l : l2]).map(([k, l]) => <button key={k} className={span === k ? "on" : ""} onClick={() => setSpan(k)}>{l}</button>)}</div>
        <label className="wrp-day" title="Pick a day"><span>📅</span><input type="date" value={day} max={today} onChange={(e) => setDay(e.target.value || today)} /></label>
        <button className="wrp-go" disabled={!!busy} onClick={make}>{busy === "make" ? <><i className="wrp-spin" />AI is reading your chats…</> : view ? "↻ Update report" : "✨ Make report"}</button>
        {view && <button className="wrp-pdf" disabled={busy === "pdf"} onClick={pdf}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14" /></svg>{busy === "pdf" ? "Making PDF…" : "Download PDF"}</button>}
        <span className="wrp-sp" />
        <div className="wrp-autow"><button className={"wrp-daily" + (cfg && cfg.on ? " on" : "")} onClick={() => setOpen(!open)}><span className="ic">⏰</span><span><b>Daily report</b><small>{cfg && cfg.on ? "On · every day " + hm12(cfg.at || "20:00") : "Off — tap to set up"}</small></span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="m6 9 6 6 6-6" /></svg></button>
          {open && cfg && <DailyPop cfg={cfg} onSaved={(c) => { setCfg(c); setOpen(false); setMsg("Saved ✓"); setTimeout(() => setMsg(""), 1800); }} onClose={() => setOpen(false)} />}</div>
      </div>
      {msg && <div className={"wrp-msg" + (/✓/.test(msg) ? " ok" : "")}>{msg}</div>}
      {!view && list && <div className="wrp-none"><b>No report for {isToday ? "today" : new Date(day + "T12:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}{span === "7d" ? " (7 days)" : ""} yet</b><span>Press <b>Make report</b> — the AI reads the chats of that time and writes it.{has ? " (There is a report for this day with the other time span.)" : ""}</span></div>}
      {view && <div className="wrp-view">
        <div className="wrp-vh"><b>{view.r.label}</b></div>
        {view.r.aiErr && <div className="wrp-msg">{view.r.aiErr}</div>}
        <div className="wrp-stats">{[["Chats", view.r.stats.chats], ["New", view.r.stats.new], ["Leads", view.r.stats.leads], ["🔥 Hot", view.r.stats.hot], ["Warm", view.r.stats.warm], ["📅 Meetings", view.r.stats.meets || 0], ["Need a person", view.r.stats.hand], ["AI replies", view.r.stats.ai], ["Follow-ups", view.r.stats.fu]].map(([l, n]) => <div key={l}><b>{n}</b><small>{l}</small></div>)}</div>
        {view.r.ai.summary && <p className="wrp-sum">{view.r.ai.summary}</p>}
        {view.r.meets && view.r.meets.length > 0 && <div className="wrp-meets"><b>📅 Meetings</b>{view.r.meets.map((m, i) => <div key={i} className="wrp-mt"><em>{m.when || "—"}</em><span>{m.n}{m.ph ? " · +" + m.ph : ""}</span><small>{m.ev}{m.dur ? " · " + m.dur : ""}</small></div>)}</div>}
        <div className="wrp-rows">{view.r.rows.map((x) => <div key={x.p} className={"wrp-row " + x.temp}>
          <div className="wrp-who"><b>{x.n}</b><small>{x.no} +{x.p}</small><em className={x.temp}>{x.temp} {x.score}/10</em></div>
          <div className="wrp-st">{x.status || "—"}</div>
          <div className="wrp-need"><b>{x.need || "—"}</b>{x.talk && <small>{x.talk}</small>}</div>
          <div className="wrp-next">{x.meet && <em className="wrp-mtag">📅 {x.meet}</em>}{x.next && <span>→ {x.next}</span>}
            <div className="wrp-do"><button onClick={() => openChat(go, x.p)}>💬 Open chat</button><button className="ai" onClick={() => { try { sessionStorage.setItem("lb_wa_draft", x.p); } catch { /* */ } openChat(go, x.p); }} title="Opens the chat with a reply already written by the AI — you check it and send">✍️ Reply with AI</button>
              {demo && /demo|call|book|meet|appoint|schedul/i.test((x.next || "") + " " + (x.status || "")) && <button className="g" disabled={!!sent[x.p]} onClick={() => sendLink(x)}>{sent[x.p] || "📅 Send booking link"}</button>}</div></div></div>)}
          {!view.r.rows.length && <p className="wrp-empty">No chats in this period.</p>}</div>
        {view.r.ai.tips && view.r.ai.tips.length > 0 && <div className="wrp-tips"><b>💡 Tips</b><ul>{view.r.ai.tips.map((t, i) => <li key={i}>{t}</li>)}</ul></div>}
      </div>}
    </div>
  );
}

/* v275: daily report + appointment reminders → up to 3 WhatsApp numbers. Clean pop-up: time · numbers · reminder · test · save */
function DailyPop({ cfg, onSaved, onClose }) {
  const [v, setV] = useState({ at: "20:00", wa: true, nums: "", rem: 60, ...cfg, on: !!(cfg && cfg.on) || !(cfg && cfg.nums), email: "" }), [busy, setBusy] = useState(""), [err, setErr] = useState(""), [ok, setOk] = useState("");
  const nums = String(v.nums || "").split(",").map((x) => x.trim()).filter(Boolean); while (nums.length < 3) nums.push("");
  const setNum = (i, x) => { const n = [...nums]; n[i] = x; setV({ ...v, nums: n.filter((y) => y.trim()).join(", ") }); };
  const save = async () => { setBusy("save"); setErr(""); try { const r = await wb("report_cfg", { rep: { ...v, wa: !!v.nums.trim() } }); onSaved({ ...cfg, ...r.cfg }); } catch (e) { setErr(e.message); } setBusy(""); };
  const test = async () => { setBusy("test"); setErr(""); setOk(""); try { const r = await wb("report_test", { nums: v.nums }); setOk(`✓ Test sent to ${r.sent} number${r.sent > 1 ? "s" : ""} — check WhatsApp`); if (r.warn) setErr(r.warn); } catch (e) { setErr(e.message); } setBusy(""); };
  return <div className="wrp-pop dp">
    <div className="dp-h"><b>Daily report</b><label className="dp-sw"><input type="checkbox" checked={!!v.on} onChange={(e) => setV({ ...v, on: e.target.checked })} /><i /></label><button className="dp-x" onClick={onClose} aria-label="Close">✕</button></div>
    <div className={"dp-b" + (v.on ? "" : " off")}>
      <div className="dp-row"><span>Every day at</span><label className="dp-time"><input type="time" value={v.at} onChange={(e) => setV({ ...v, at: e.target.value || "20:00" })} /></label></div>
      <div className="dp-q">{["09:00", "13:00", "18:00", "20:00", "22:00"].map((t) => <button key={t} className={v.at === t ? "on" : ""} onClick={() => setV({ ...v, at: t })}>{hm12(t)}</button>)}</div>
      <div className="dp-f"><span>Send to WhatsApp</span><div className="dp-nums">{nums.slice(0, 3).map((x, i) => <input key={i} value={x} inputMode="tel" onChange={(e) => setNum(i, e.target.value)} placeholder={i === 0 ? "98765 43210" : "+ another (optional)"} />)}</div></div>
      <div className="dp-row"><span>Appointment reminder</span><select value={v.rem} onChange={(e) => setV({ ...v, rem: +e.target.value })}><option value={0}>Off</option><option value={15}>15 min before</option><option value={30}>30 min before</option><option value={60}>1 hour before</option><option value={120}>2 hours before</option><option value={1440}>1 day before</option></select></div>
    </div>
    <p className="dp-n">Tip: send “Hi” from each number to your business number once — then messages always arrive. (Or approve the alert template.)</p>
    {cfg.werr && !ok && <p className="dp-e">Last time: {cfg.werr}</p>}
    {ok && <p className="dp-ok">{ok}</p>}{err && <p className="dp-e">{err}</p>}
    <div className="dp-f2"><button className="dp-t" disabled={!!busy || !v.nums.trim()} onClick={test}>{busy === "test" ? "Sending…" : "Send a test now"}</button><span /><button className="wrp-b" onClick={onClose}>Cancel</button><button className="wrp-go" disabled={!!busy} onClick={save}>{busy === "save" ? "Saving…" : "Save"}</button></div>
  </div>;
}
