// v269 — AI daily report of the WhatsApp business: every active chat summed up (what they want, what was said, next step),
// numbers for the day, tips. Make one now, or get it every day at a time you pick (email / WhatsApp). Download as PDF.
import { useEffect, useState } from "react";
import { wb } from "./waKit.js";
import { downloadReportPdf } from "./pdfKit.js";

export default function WaReports({ onClose }) {
  const [list, setList] = useState(null), [cfg, setCfg] = useState(null), [busy, setBusy] = useState(""), [view, setView] = useState(null), [msg, setMsg] = useState(""), [open, setOpen] = useState(false);
  const load = (first) => wb("reports").then((r) => { setList(r.list || []); setCfg((c) => c || r.cfg); if (first && r.list && r.list[0]) openR(r.list[0].id); }).catch((e) => setMsg(e.message));
  useEffect(() => { load(true); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const make = async (hours) => { setBusy("make" + hours); setMsg(""); try { const r = await wb("report_make", { hours }); setView({ id: r.id, r: r.report, html: r.html }); load(); } catch (e) { setMsg(e.message); } setBusy(""); };
  const openR = async (id) => { setBusy("o" + id); try { const r = await wb("report_get", { id }); setView({ id, r: r.report, html: r.html }); } catch (e) { setMsg(e.message); } setBusy(""); };
  const saveCfg = async (o) => { const n = { ...cfg, ...o }; setCfg(n); try { const r = await wb("report_cfg", { rep: n }); setCfg((c) => ({ ...c, ...r.cfg })); setMsg("Saved ✓"); setTimeout(() => setMsg(""), 1800); } catch (e) { setMsg(e.message); } };
  const last = list && list[0];
  const pdf = async () => { setBusy("pdf"); try { await downloadReportPdf(view.r, "WhatsApp report " + (view.r.label || view.id)); } catch (e) { setMsg("Could not make the PDF: " + e.message); } setBusy(""); };
  return (
    <div className="wrp">
      <div className="wrp-hero">
        <div className="wrp-ic">📊</div>
        <div className="wrp-t"><b>AI business report</b><small>AI reads your chats and tells you who each lead is, what was said and what to do next.</small></div>
        <div className="wrp-acts">
          <button className="wrp-go" disabled={!!busy} onClick={() => make(24)}>{busy === "make24" ? "AI is reading your chats…" : "✨ Make today's report"}</button>
          <button className="wrp-b" disabled={!!busy} onClick={() => make(168)}>{busy === "make168" ? "Working…" : "Last 7 days"}</button>
          <button className="wrp-b" onClick={() => setOpen(!open)}>⏰ Every day {cfg && cfg.on ? "· On" : ""}</button>
          {onClose && <button className="wrp-b x" onClick={onClose} aria-label="Close report">✕</button>}
        </div>
      </div>
      {open && cfg && <div className="wrp-auto">
        <label className="wrp-tg"><input type="checkbox" checked={!!cfg.on} onChange={(e) => saveCfg({ on: e.target.checked })} /><span>Make it every day at</span></label>
        <input type="time" value={cfg.at || "20:00"} onChange={(e) => saveCfg({ at: e.target.value || "20:00" })} />
        <label className="wrp-f"><span>Email it to</span><input value={cfg.email || ""} onChange={(e) => setCfg({ ...cfg, email: e.target.value })} onBlur={() => saveCfg({})} placeholder="you@email.com" /></label>
        <label className="wrp-tg"><input type="checkbox" checked={!!cfg.wa} onChange={(e) => saveCfg({ wa: e.target.checked })} /><span>Short summary on my WhatsApp</span></label>
        <small>Email goes from the email you connected in Integrations. WhatsApp goes to the alert number in AI Chat Buddy.{cfg.err ? " Last email error: " + cfg.err : ""}</small>
      </div>}
      {msg && <div className={"wrp-msg" + (/✓/.test(msg) ? " ok" : "")}>{msg}</div>}
      {list && list.length > 0 && <div className="wrp-list">{list.slice(0, 8).map((x) => <button key={x.id} className={view && view.id === x.id ? "on" : ""} onClick={() => openR(x.id)}><b>{x.label.split(" · ")[1] || x.label}</b><small>{x.label.split(" · ")[0]} · {x.chats} chats · 🔥 {x.hot}</small></button>)}</div>}
      {list && !list.length && !view && <p className="wrp-empty">No reports yet — press <b>Make today's report</b>.</p>}
      
      {view && <div className="wrp-view">
        <div className="wrp-vh"><b>{view.r.label}</b><span><button className="wrp-go sm" disabled={busy === "pdf"} onClick={pdf}>{busy === "pdf" ? "Making PDF…" : "⬇ Download PDF"}</button><button className="wrp-b" disabled={!!busy} onClick={() => make(view.r.to - view.r.from > 2 * 864e5 ? 168 : 24)}>↻ Update now</button></span></div>
        {view.r.aiErr && <div className="wrp-msg">{view.r.aiErr}</div>}
        <div className="wrp-stats">{[["Chats", view.r.stats.chats], ["New", view.r.stats.new], ["Leads", view.r.stats.leads], ["🔥 Hot", view.r.stats.hot], ["Warm", view.r.stats.warm], ["📅 Meetings", view.r.stats.meets || 0], ["Need a person", view.r.stats.hand], ["AI replies", view.r.stats.ai], ["Follow-ups", view.r.stats.fu]].map(([l, n]) => <div key={l}><b>{n}</b><small>{l}</small></div>)}</div>
        {view.r.ai.summary && <p className="wrp-sum">{view.r.ai.summary}</p>}
        {view.r.meets && view.r.meets.length > 0 && <div className="wrp-meets"><b>📅 Meetings</b>{view.r.meets.map((m, i) => <div key={i} className="wrp-mt"><em>{m.when || "—"}</em><span>{m.n}{m.ph ? " · +" + m.ph : ""}</span><small>{m.ev}{m.dur ? " · " + m.dur : ""}</small></div>)}</div>}
        <div className="wrp-rows">{view.r.rows.map((x) => <div key={x.p} className={"wrp-row " + x.temp}>
          <div className="wrp-who"><b>{x.n}</b><small>{x.no} +{x.p}</small><em className={x.temp}>{x.temp} {x.score}/10</em></div>
          <div className="wrp-st">{x.status || "—"}</div>
          <div className="wrp-need"><b>{x.need || "—"}</b>{x.talk && <small>{x.talk}</small>}</div>
          <div className="wrp-next">{x.meet && <em className="wrp-mtag">📅 {x.meet}</em>}{x.next ? "→ " + x.next : ""}</div></div>)}
          {!view.r.rows.length && <p className="wrp-empty">No chats in this period.</p>}</div>
        {view.r.ai.tips && view.r.ai.tips.length > 0 && <div className="wrp-tips"><b>💡 Tips</b><ul>{view.r.ai.tips.map((t, i) => <li key={i}>{t}</li>)}</ul></div>}
      </div>}
    </div>
  );
}
