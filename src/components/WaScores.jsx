// v248 — Lead scores: every chat ranked 1–10 (who is most likely to buy).
// Opens on the last 24 hours; switch to 7 days / 30 days / all time. Used as its own tab and as a pop-up in the Inbox.
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { wb, scoreOf, TEMP_L, fmtPhone, colorOf, initials, listTime, openLeadScores } from "./waKit.js";
import { XI, WaToast } from "./waIcons.jsx";

const WaReports = lazy(() => import("./WaReports.jsx"));   /* v270: the AI report opens from the Lead scores heading */
const H = 3600e3;
const SPANS = [["24h", "Last 24 hours", 24 * H], ["7d", "7 days", 7 * 24 * H], ["30d", "30 days", 30 * 24 * H], ["all", "All time", Infinity]];
const TEMPS = [["all", "All"], ["hot", "Hot · 8–10"], ["warm", "Warm · 4–7"], ["cold", "Cold · 1–3"]];
const SRC = { ai: "AI read the chat", team: "Set by your team", rule: "From activity" };

/* open one chat in the Inbox */
export const openChat = (go, p) => { try { sessionStorage.setItem("lb_wa_open", p); } catch { /* private window */ } go("inbox"); };

export default function LeadScores({ convs: given, modal = false, onClose, onOpen, go, me }) {
  const [own, setOwn] = useState(null), [span, setSpan] = useState("24h"), [temp, setTemp] = useState("all"), [q, setQ] = useState(""), [busy, setBusy] = useState(false), [note, setNote] = useState("");
  useEffect(() => { if (given) return; wb("poll", { since: 0 }).then((r) => setOwn(r.convs || [])).catch(() => setOwn([])); }, [given]);
  useEffect(() => { if (!modal) return undefined; const k = (e) => e.key === "Escape" && onClose && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [modal, onClose]);
  const list = useMemo(() => { const v = given || own || []; return Array.isArray(v) ? v : Object.values(v); }, [given, own]);
  const now = Date.now();
  const scored = useMemo(() => list.filter((c) => c.cnt > 0 && c.opt !== "out").map((c) => ({ c, s: scoreOf(c, now), at: c.lastIn || c.t || 0 })).sort((a, b) => (b.c.lastIn ? 1 : 0) - (a.c.lastIn ? 1 : 0) || b.s.n - a.s.n || b.at - a.at)   /* people who wrote to you first */, [list]); // eslint-disable-line react-hooks/exhaustive-deps
  const lim = SPANS.find((x) => x[0] === span)[2];
  const inSpan = scored.filter((x) => now - x.at <= lim);
  const cnt = (t) => inSpan.filter((x) => t === "all" || x.s.t === t).length;
  const qq = q.trim().toLowerCase();
  const shown = inSpan.filter((x) => (temp === "all" || x.s.t === temp) && (!qq || (x.c.n || "").toLowerCase().includes(qq) || String(x.c.p).includes(qq.replace(/\D/g, "") || "~")));
  const open = (p) => (onOpen ? onOpen(p) : go && openChat(go, p));
  /* v250: never a raw server error — a short pop-up with the reason in plain words */
  const [tk, setTk] = useState("ok");
  const plain = (m) => { m = String(m || "").replace(/\s*(Stack trace|#0 ).*$/s, ""); return /undefined function|Uncaught|\.php|Server error/i.test(m) ? "The server needs the latest Crecapo update — deploy it, then press “Score again with AI”." : m; };
  /* v251: score chat by chat (3 at a time) — each row updates as soon as its score is back, so you see progress in seconds */
  const [prog, setProg] = useState(""), [tab, setTab] = useState("scores");
  const aiAll = async () => {
    /* only chats with something new since the AI last read them — much faster */
    const fresh = (c) => c.tempBy === "ai" && c.tempT && c.tempT * 1000 >= (c.lastIn || 0);
    const todo = inSpan.filter((x) => x.c.lastIn && !fresh(x.c)).slice(0, 25).map((x) => x.c.p);
    if (!todo.length && inSpan.some((x) => x.c.lastIn)) { setTk("ok"); setNote("All scores are up to date — nothing new since the AI last read these chats."); return; }
    if (!todo.length) { setTk("ok"); setNote(`No customer messages in the ${spanSpan} to read — try “All time”.`); return; }
    setBusy(true); let done = 0, ok = 0, firstErr = ""; setProg(`0 / ${todo.length}`);
    const one = async (p) => { try { const r = await wb("score", { p }); ok++; if (r.conv) setOwn((L) => (L || []).map((c) => (c.p === p ? r.conv : c))); } catch (e) { if (!firstErr) firstErr = plain(e.message); } done++; setProg(`${done} / ${todo.length}`); };
    const q = [...todo]; await Promise.all([0, 1, 2].map(async () => { while (q.length) await one(q.shift()); }));
    setBusy(false); setProg("");
    if (ok) { setTk("ok"); setNote(`AI re-read ${ok} chat${ok === 1 ? "" : "s"} — each row shows why it got its score.${firstErr ? " Some failed: " + firstErr : ""}`); }
    else { setTk("bad"); setNote(firstErr || "The AI could not score these chats."); }
  };
  const spanSpan = SPANS.find((x) => x[0] === span)[1].toLowerCase();

  const body = (
    <div className={"wls" + (modal ? " modal" : "")}>
      {modal ? <div className="wls-h">
        <div><h3>Lead scores</h3><small>Who is most likely to buy, 1–10 — highest first. Click a person to open the chat.</small></div>
        <button className="wls-x" onClick={onClose} aria-label="Close"><XI s={16} /></button>
      </div> : <div className="wls-tabs" role="tablist">
        {[["scores", "📈 Lead scores"], ["report", "📊 AI business report"], ["how", "💡 How it's scored"]].map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}
        <span className="wls-tsp" />
        {tab === "scores" && <button className="wls-ai" disabled={busy} onClick={aiAll} title="AI reads each recent chat again and gives a fresh score">{busy ? `Scoring ${prog}…` : "✨ Score again with AI"}</button>}
      </div>}
      {tab === "report" && !modal && <Suspense fallback={<div className="wrp-empty">Loading the report…</div>}><WaReports go={go} me={me} /></Suspense>}
      {tab === "how" && !modal && <HowScored />}
      {tab === "scores" && <>
      <div className="wls-bar">
        <div className="wls-seg" role="tablist">{SPANS.map(([k, l]) => <button key={k} role="tab" aria-selected={span === k} className={span === k ? "on" : ""} onClick={() => setSpan(k)}>{l}</button>)}</div>
        <span className="wls-sep" />
        <div className="wls-f">{TEMPS.map(([k, l]) => <button key={k} className={(temp === k ? "on " : "") + k} onClick={() => setTemp(k)}>{k !== "all" && <i />}{l}<em>{cnt(k)}</em></button>)}</div>
        <label className="wls-q"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or number" /></label>
      </div>
      <WaToast text={note} kind={tk} ms={6000} onDone={() => setNote("")} />
      <div className="wls-l">
        {!given && own === null && <p className="wls-empty">Loading…</p>}
        {(given || own) && !shown.length && <div className="wls-empty"><b>{qq ? "Nobody matches that search" : `No chats in the ${spanSpan}`}</b>{!qq && span !== "all" && <button onClick={() => setSpan(span === "24h" ? "7d" : span === "7d" ? "30d" : "all")}>Show {span === "24h" ? "7 days" : span === "7d" ? "30 days" : "all time"} →</button>}</div>}
        {shown.slice(0, 400).map(({ c, s, at }, i) => (
          <button key={c.p} className={"wls-row" + (c.lastIn ? "" : " nw")} onClick={() => open(c.p)} style={{ animationDelay: Math.min(i, 14) * 0.025 + "s" }}>
            <span className="wls-rank">{i + 1}</span>
            <span className="wls-av" style={{ background: colorOf(c.p) }}>{initials(c.n, c.p)}</span>
            <span className="wls-who"><b>{c.n || fmtPhone(c.p)}</b><small title={c.last || ""}>{c.last || "—"}</small></span>
            <span className="wls-why"><b>{s.why || "—"}</b><small>{SRC[s.by] || SRC.rule} · {at ? listTime(at) : ""}</small></span>
            <span className={"wls-sc " + s.t}><b>{s.n}</b><span className="wls-meter"><i style={{ width: s.n * 10 + "%" }} /></span><small>{TEMP_L[s.t] || ""}</small></span>
          </button>
        ))}
      </div>
      </>}
      {modal && <div className="wls-foot"><span /><button className="wbz-btn" onClick={onClose}>Close</button></div>}
    </div>
  );
  return modal ? <div className="wbz-modal" onMouseDown={(e) => e.target === e.currentTarget && onClose()}><div className="wbz-dlg wls-dlg">{body}</div></div> : <div className="wls-page">{body}</div>;
}

/* v271: "How it's scored" is its own tab */
function HowScored() {
  return <div className="wls-howp"><div className="wls-howt"><b>How the 1–10 score is worked out</b><small>Every chat gets one number. Higher = more likely to buy soon.</small></div>
        <div className="wls-scale">{[["9–10", "Ready to buy", "asked to pay, book or join", "hot"], ["7–8", "Strong interest", "asked price / demo with a clear need", "hot2"], ["5–6", "Interested", "still asking questions", "warm"], ["3–4", "Low", "only “hi” or one vague question", "cold"], ["1–2", "Not a lead", "said no, too costly, wrong number", "no"]].map(([n, t, d, c]) => <div key={n} className={"wls-sc2 " + c}><b>{n}</b><span>{t}</span><small>{d}</small></div>)}</div>
        <div className="wls-how3">
          <div className="a"><i>🤖</i><h5>With AI</h5><p>Reads the last 40 messages — mostly the <b>customer's own words</b> — plus how often they wrote, how long ago, and how many of your messages are unanswered. −1 if 2+ unanswered, −1 if quiet 7+ days.</p></div>
          <div className="b"><i>📈</i><h5>Without AI</h5><p>Starts at 1. <b>+3</b> wrote today · <b>+1/+1</b> wrote 2+ / 5+ times · <b>+3</b> asked price, demo or booking (English, Hinglish, Hindi) · <b>+1</b> name, need, email, asked for a person · <b>−3</b> “not interested / mehnga”.</p></div>
          <div className="c"><i>🔄</i><h5>When it updates</h5><p>After every AI reply, when you press <b>Score again with AI</b>, or when you pick Hot / Warm / Cold in the Inbox (your pick stays at least 24 h).</p></div>
        </div>
  </div>;
}
