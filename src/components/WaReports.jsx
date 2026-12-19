// v269 — AI daily report of the WhatsApp business: every active chat summed up (what they want, what was said, next step),
// numbers for the day, tips. v272: pick the day on a calendar + "24 hours / 7 days"; each lead has buttons to act on the next step.
import { useEffect, useState } from "react";
import { wb } from "./waKit.js";
import { downloadReportPdf } from "./pdfKit.js";

const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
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
  const make = async () => { setBusy("make"); setMsg(""); try { const r = await wb("report_make", { hours: span === "7d" ? 168 : 24, day }); setView({ id: r.id, r: r.report }); wb("reports").then((x) => setList(x.list || [])).catch(() => {}); } catch (e) { setMsg(e.message); } setBusy(""); };
  const saveCfg = async (o) => { const n = { ...cfg, ...o }; setCfg(n); try { const r = await wb("report_cfg", { rep: n }); setCfg((c) => ({ ...c, ...r.cfg })); setMsg("Saved ✓"); setTimeout(() => setMsg(""), 1800); } catch (e) { setMsg(e.message); } };
  const pdf = async () => { setBusy("pdf"); try { await downloadReportPdf(view.r, "WhatsApp report " + (view.r.label || view.id)); } catch (e) { setMsg("Could not make the PDF: " + e.message); } setBusy(""); };
  const sendLink = async (x) => { setSent((s) => ({ ...s, [x.p]: "…" })); try { await wb("send", { p: x.p, text: `Hi ${(x.n || "").split(" ")[0] || "there"} 👋 Here is the link to book a time that suits you: ${demo}` }); setSent((s) => ({ ...s, [x.p]: "✓ Sent" })); } catch (e) { setSent((s) => ({ ...s, [x.p]: "" })); setMsg(e.message); } };
  const isToday = day === today, has = (list || []).filter((x) => x.day === day).length;
  return (
    <div className="wrp wrp2">
      <div className="wrp-bar">
        <div className="wrp-seg">{[["24h", isToday ? "Last 24 hours" : "That day"], ["7d", "7 days"]].map(([k, l]) => <button key={k} className={span === k ? "on" : ""} onClick={() => setSpan(k)}>{l}</button>)}</div>
        <label className="wrp-day" title="Pick a day"><span>📅</span><input type="date" value={day} max={today} onChange={(e) => setDay(e.target.value || today)} /></label>
        <button className="wrp-go" disabled={!!busy} onClick={make}>{busy === "make" ? "AI is reading your chats…" : view ? "↻ Update report" : "✨ Make report"}</button>
        {view && <button className="wrp-b" disabled={busy === "pdf"} onClick={pdf}>{busy === "pdf" ? "Making PDF…" : "⬇ PDF"}</button>}
        <span className="wrp-sp" />
        <div className="wrp-autow"><button className={"wrp-b" + (cfg && cfg.on ? " on" : "")} onClick={() => setOpen(!open)}>⏰ Daily report {cfg && cfg.on ? "· On " + (cfg.at || "20:00") : "· Off"}</button>
          {open && cfg && <div className="wrp-pop" onMouseLeave={() => setOpen(false)}>
            <label className="wrp-tg"><input type="checkbox" checked={!!cfg.on} onChange={(e) => saveCfg({ on: e.target.checked })} /><span>Make it every day at</span><input type="time" value={cfg.at || "20:00"} onChange={(e) => saveCfg({ at: e.target.value || "20:00" })} /></label>
            <label className="wrp-f"><span>Email the PDF to</span><input value={cfg.email || ""} onChange={(e) => setCfg({ ...cfg, email: e.target.value })} onBlur={() => saveCfg({})} placeholder="you@email.com" /></label>
            <label className="wrp-tg"><input type="checkbox" checked={!!cfg.wa} onChange={(e) => saveCfg({ wa: e.target.checked })} /><span>Short summary on my WhatsApp</span></label>
            <small>Email goes from the email connected in Integrations; WhatsApp to your alert number (AI Chat Buddy).{cfg.err ? " Last email error: " + cfg.err : ""}</small>
          </div>}</div>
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
            <div className="wrp-do"><button onClick={() => openChat(go, x.p)}>💬 Open chat</button>
              {demo && /demo|call|book|meet|appoint|schedul/i.test((x.next || "") + " " + (x.status || "")) && <button className="g" disabled={!!sent[x.p]} onClick={() => sendLink(x)}>{sent[x.p] || "📅 Send booking link"}</button>}</div></div></div>)}
          {!view.r.rows.length && <p className="wrp-empty">No chats in this period.</p>}</div>
        {view.r.ai.tips && view.r.ai.tips.length > 0 && <div className="wrp-tips"><b>💡 Tips</b><ul>{view.r.ai.tips.map((t, i) => <li key={i}>{t}</li>)}</ul></div>}
      </div>}
    </div>
  );
}
