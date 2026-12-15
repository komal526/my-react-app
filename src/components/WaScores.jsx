// v248 — Lead scores: every chat ranked 1–10 (who is most likely to buy).
// Opens on the last 24 hours; switch to 7 days / 30 days / all time. Used as its own tab and as a pop-up in the Inbox.
import { useEffect, useMemo, useState } from "react";
import { wb, scoreOf, TEMP_L, fmtPhone, colorOf, initials, listTime, openLeadScores } from "./waKit.js";
import { XI, WaToast } from "./waIcons.jsx";

const H = 3600e3;
const SPANS = [["24h", "Last 24 hours", 24 * H], ["7d", "7 days", 7 * 24 * H], ["30d", "30 days", 30 * 24 * H], ["all", "All time", Infinity]];
const TEMPS = [["all", "All"], ["hot", "Hot · 8–10"], ["warm", "Warm · 4–7"], ["cold", "Cold · 1–3"]];
const SRC = { ai: "AI read the chat", team: "Set by your team", rule: "From activity" };

/* open one chat in the Inbox */
export const openChat = (go, p) => { try { sessionStorage.setItem("lb_wa_open", p); } catch { /* private window */ } go("inbox"); };

export default function LeadScores({ convs: given, modal = false, onClose, onOpen, go }) {
  const [own, setOwn] = useState(null), [span, setSpan] = useState("24h"), [temp, setTemp] = useState("all"), [q, setQ] = useState(""), [busy, setBusy] = useState(false), [note, setNote] = useState("");
  useEffect(() => { if (given) return; wb("poll", { since: 0 }).then((r) => setOwn(r.convs || [])).catch(() => setOwn([])); }, [given]);
  useEffect(() => { if (!modal) return undefined; const k = (e) => e.key === "Escape" && onClose && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [modal, onClose]);
  const list = useMemo(() => { const v = given || own || []; return Array.isArray(v) ? v : Object.values(v); }, [given, own]);
  const now = Date.now();
  const scored = useMemo(() => list.filter((c) => c.cnt > 0 && c.opt !== "out").map((c) => ({ c, s: scoreOf(c, now), at: c.lastIn || c.t || 0 })).sort((a, b) => b.s.n - a.s.n || b.at - a.at), [list]); // eslint-disable-line react-hooks/exhaustive-deps
  const lim = SPANS.find((x) => x[0] === span)[2];
  const inSpan = scored.filter((x) => now - x.at <= lim);
  const cnt = (t) => inSpan.filter((x) => t === "all" || x.s.t === t).length;
  const qq = q.trim().toLowerCase();
  const shown = inSpan.filter((x) => (temp === "all" || x.s.t === temp) && (!qq || (x.c.n || "").toLowerCase().includes(qq) || String(x.c.p).includes(qq.replace(/\D/g, "") || "~")));
  const open = (p) => (onOpen ? onOpen(p) : go && openChat(go, p));
  /* v250: never a raw server error — a short pop-up with the reason in plain words */
  const [tk, setTk] = useState("ok");
  const plain = (m) => { m = String(m || "").replace(/\s*(Stack trace|#0 ).*$/s, ""); return /undefined function|Uncaught|\.php|Server error/i.test(m) ? "The server needs the latest Crecapo update — deploy it, then press “Score again with AI”." : m; };
  const aiAll = async () => { setBusy(true); try { const r = await wb("score_all"); if (r.convs) setOwn(r.convs);
      if (r.n) { setTk("ok"); setNote(`AI scored ${r.n} chat${r.n === 1 ? "" : "s"}${r.left ? ` · ${r.left} more next time` : ""}`); }
      else if (r.why) { setTk("bad"); setNote(plain(r.why)); }
      else { setTk("ok"); setNote("All scores are already fresh (AI scored them in the last 12 hours)."); } }
    catch (e) { setTk("bad"); setNote(plain(e.message)); } setBusy(false); };
  const spanSpan = SPANS.find((x) => x[0] === span)[1].toLowerCase();

  const body = (
    <div className={"wls" + (modal ? " modal" : "")}>
      <div className="wls-h">
        <div><h3>Lead scores</h3><small>Who is most likely to buy, 1–10 — highest first. Click a person to open the chat.</small></div>
        {!modal && <button className="wls-ai" disabled={busy} onClick={aiAll} title="AI reads each recent chat again and gives a fresh score">{busy ? "Scoring…" : "✨ Score again with AI"}</button>}
        {modal && <button className="wls-x" onClick={onClose} aria-label="Close"><XI s={16} /></button>}
      </div>
      <div className="wls-bar">
        <div className="wls-seg" role="tablist">{SPANS.map(([k, l]) => <button key={k} role="tab" aria-selected={span === k} className={span === k ? "on" : ""} onClick={() => setSpan(k)}>{l}</button>)}</div>
        <span className="wls-sep" />
        <div className="wls-f">{TEMPS.map(([k, l]) => <button key={k} className={(temp === k ? "on " : "") + k} onClick={() => setTemp(k)}>{k !== "all" && <i />}{l}<em>{cnt(k)}</em></button>)}</div>
        <label className="wls-q"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or number" /></label>
      </div>
      <WaToast text={note} kind={tk} ms={6000} onDone={() => setNote("")} />
      {!modal && <details className="wls-how"><summary>💡 How the 1–10 score is worked out</summary><div>
        <div><h5>1 · AI reads the whole chat</h5><ul><li>Up to the last 40 messages, mostly the <b>customer's own words</b>.</li><li>Plus facts: how often they wrote, how long ago, and how many of your messages they left unanswered.</li><li>Runs after every AI reply, and when you press <b>Score again with AI</b>.</li></ul></div>
        <div><h5>2 · One fixed scale</h5><ul><li><b>9–10</b> ready to buy — asked to pay, book or join</li><li><b>7–8</b> asked price / demo / details with a clear need</li><li><b>5–6</b> interested, still asking</li><li><b>3–4</b> only “hi” or one vague question</li><li><b>1–2</b> said no / too costly / wrong number</li><li>−1 if 2+ of your messages unanswered, −1 more if quiet 7+ days</li></ul></div>
        <div><h5>3 · Without AI (or until it scores)</h5><ul><li>Starts at 1 · <b>+3</b> wrote today, +2 this week, +1 in 2 weeks</li><li><b>+1</b> wrote 2+ times, +1 more at 5+</li><li><b>+3</b> asked price / demo / booking (English, Hinglish, Hindi)</li><li><b>+1</b> shared name or need, +1 email, +1 asked for a person</li><li><b>−3</b> said “not interested / mehnga”</li><li>If you pick Hot / Warm / Cold yourself in the Inbox, your pick stays for at least 24 hours.</li></ul></div>
      </div></details>}
      <div className="wls-l">
        {!given && own === null && <p className="wls-empty">Loading…</p>}
        {(given || own) && !shown.length && <div className="wls-empty"><b>{qq ? "Nobody matches that search" : `No chats in the ${spanSpan}`}</b>{!qq && span !== "all" && <button onClick={() => setSpan(span === "24h" ? "7d" : span === "7d" ? "30d" : "all")}>Show {span === "24h" ? "7 days" : span === "7d" ? "30 days" : "all time"} →</button>}</div>}
        {shown.slice(0, 400).map(({ c, s, at }, i) => (
          <button key={c.p} className="wls-row" onClick={() => open(c.p)} style={{ animationDelay: Math.min(i, 14) * 0.025 + "s" }}>
            <span className="wls-rank">{i + 1}</span>
            <span className="wls-av" style={{ background: colorOf(c.p) }}>{initials(c.n, c.p)}</span>
            <span className="wls-who"><b>{c.n || fmtPhone(c.p)}</b><small title={c.last || ""}>{c.last || "—"}</small></span>
            <span className="wls-why"><b>{s.why || "—"}</b><small>{SRC[s.by] || SRC.rule} · {at ? listTime(at) : ""}</small></span>
            <span className={"wls-sc " + s.t}><b>{s.n}</b><span className="wls-meter"><i style={{ width: s.n * 10 + "%" }} /></span><small>{TEMP_L[s.t] || ""}</small></span>
          </button>
        ))}
      </div>
      <div className="wls-foot">
        <small>{shown.length} of {scored.length} chats · scores update by themselves after every message</small>
        {go && <button className="wbz-btn ghost" onClick={() => { if (onClose) onClose(); openLeadScores(go); }}>Add them to a follow-up plan →</button>}
        {modal && <button className="wbz-btn" onClick={onClose}>Close</button>}
      </div>
    </div>
  );
  return modal ? <div className="wbz-modal" onMouseDown={(e) => e.target === e.currentTarget && onClose()}><div className="wbz-dlg wls-dlg">{body}</div></div> : <div className="wls-page">{body}</div>;
}
