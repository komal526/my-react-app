// LaunchBuilder v109 — FollowUps.jsx (every lead you need to call back: overdue · today · upcoming · done)
import { useMemo, useState, useRef, useEffect } from "react";
import { Icon } from "./icons.jsx";
import { fuState, fuLabel, FU_QUICK, toLocalInput, ago, voiceSave, voiceUrl, voiceDelete, openWhatsApp, waMode, setWaMode } from "../lib.js";

const pickK = (d, re) => { const k = Object.keys(d || {}).find((x) => re.test(x)); return k ? d[k] : ""; };
export const nameOf = (l) => pickK(l.data, /name/i) || Object.values(l.data || {})[0] || "—";
export const phoneOf = (l) => pickK(l.data, /phone|tel|mobile|whats/i);
const waLink = (p, msg) => { let d = String(p || "").replace(/\D/g, ""); if (d.length === 11 && d[0] === "0") d = d.slice(1); if (d.length === 10) d = "91" + d; return d.length >= 11 ? "https://wa.me/" + d + (msg ? "?text=" + encodeURIComponent(msg) : "") : ""; };

/* set / change a follow-up — used here and on pipeline cards */
/* v160: "Open WhatsApp" — WhatsApp Web in a window docked beside Crecapo; the small arrow chooses how chats open */
export function WaButton() {
  const [open, setOpen] = useState(false), [m, setM] = useState(waMode());
  const pick = (x) => { setWaMode(x); setM(x); setOpen(false); };
  return (
    <div className="wa-btn">
      <button className="wa-main" onClick={() => openWhatsApp("")} title="Opens WhatsApp Web in a window next to Crecapo — scan the QR code once, then chat while you work"><Icon n="whatsapp" s={17} /> Open WhatsApp</button>
      <button className="wa-more" onClick={() => setOpen((o) => !o)} aria-label="How WhatsApp opens" title="How WhatsApp opens">▾</button>
      {open && <div className="wa-menu" onMouseLeave={() => setOpen(false)}>
        <small>WhatsApp buttons open in…</small>
        {[["popup", "Side window", "next to Crecapo — recommended"], ["tab", "A browser tab", "one tab, reused"], ["app", "WhatsApp app", "desktop / phone app"]].map(([k, l, d]) => <button key={k} className={m === k ? "on" : ""} onClick={() => pick(k)}><b>{m === k ? "✓ " : ""}{l}</b><span>{d}</span></button>)}
      </div>}
    </div>
  );
}
export function FuModal({ lead, onSave, onClose, onVoice }) {
  const [at, setAt] = useState(lead.fu && lead.fu.at ? lead.fu.at : FU_QUICK[2][1]()), [note, setNote] = useState((lead.fu && lead.fu.note) || "");
  /* v159: speak instead of typing (Chrome / Edge / Android) — English & Hindi both work */
  const [talk, setTalk] = useState(false), recog = useRef(null);
  useEffect(() => () => { try { recog.current && recog.current.stop(); } catch { /* */ } }, []);
  const dictate = () => {
    if (talk) { try { recog.current.stop(); } catch { /* */ } return; }
    const r = new SR(); r.lang = navigator.language && /^hi/.test(navigator.language) ? "hi-IN" : "en-IN"; r.interimResults = false; r.continuous = true;
    r.onresult = (e) => { const t = [...e.results].slice(e.resultIndex).map((x) => x[0].transcript).join(" ").trim(); if (t) setNote((n) => (n ? n.replace(/\s*$/, " ") : "") + t); };
    r.onend = () => setTalk(false); r.onerror = () => setTalk(false);
    recog.current = r; try { r.start(); setTalk(true); } catch { setTalk(false); }
  };
  return (
    <div className="pl-ov" onClick={onClose}><div className="pl-md fu-md" onClick={(e) => e.stopPropagation()}>
      <div className="pl-mh"><b>Follow-up · {nameOf(lead)}</b><button className="pl-x" onClick={onClose} aria-label="Close">✕</button></div>
      <div className="pl-mb">
        <span className="pl-l">When</span>
        <div className="fu-quick">{FU_QUICK.map(([l, fn]) => <button key={l} className={Math.abs(fn() - at) < 6e4 ? "on" : ""} onClick={() => setAt(fn())}>{l}</button>)}</div>
        <label className="pl-l">Date &amp; time<input type="datetime-local" value={toLocalInput(at)} onChange={(e) => e.target.value && setAt(new Date(e.target.value).getTime())} /></label>
        <label className="pl-l">What to talk about
          <div className={"fu-note" + (talk ? " rec" : "")}><textarea rows={3} value={note} placeholder={talk ? "Listening… speak now" : "e.g. Send fee details, confirm Sunday batch"} onChange={(e) => setNote(e.target.value)} />
            {SR && <button type="button" className={"fu-dict" + (talk ? " on" : "")} onClick={(e) => { e.preventDefault(); dictate(); }} title={talk ? "Stop" : "Speak — it types for you"} aria-label="Speak to type"><Icon n="mic" s={16} /></button>}</div>
          {talk && <small className="fu-listen">● Listening… tap the mic again to stop</small>}</label>
        {onVoice && <div className="fu-vn"><span className="pl-l">Voice notes <small className="mut">— saved right away</small></span><VoicePanel lead={lead} onSave={onVoice} compact /></div>}
        <p className="mut sm">Shows in <b>Follow-ups</b> and on the lead's card. Due follow-ups get a badge in the menu.</p>
      </div>
      <div className="pl-mf">{lead.fu && <button className="red" onClick={() => onSave(null)}>Remove</button>}<div className="grow" /><button onClick={onClose}>Cancel</button><button className="pri" onClick={() => onSave({ at, note: note.trim(), set: Date.now() })}>Save follow-up</button></div>
    </div></div>
  );
}

/* voice notes: record with the mic, play back, delete — saved on your server so every device hears them */
const MAX_SEC = 180;
const SR = typeof window !== "undefined" ? window.SpeechRecognition || window.webkitSpeechRecognition : null;
/* v158: the recorder + list on its own, so it also lives inside the Follow-up window */
export function VoicePanel({ lead, onSave, compact = false }) {
  const [rec, setRec] = useState(null), [sec, setSec] = useState(0), [busy, setBusy] = useState(""), [err, setErr] = useState(""), [urls, setUrls] = useState({});
  const [list, setList] = useState(lead.voice || []), chunks = useRef([]), timer = useRef(0), stream = useRef(null);
  const stop = () => { if (rec && rec.state !== "inactive") rec.stop(); };
  useEffect(() => () => { clearInterval(timer.current); if (stream.current) stream.current.getTracks().forEach((t) => t.stop()); }, []);
  useEffect(() => { if (sec >= MAX_SEC) stop(); }, [sec]); // eslint-disable-line react-hooks/exhaustive-deps
  const start = async () => {
    setErr("");
    if (!navigator.mediaDevices || !window.MediaRecorder) return setErr("This browser can't record audio. Try Chrome or Edge.");
    try {
      const st = await navigator.mediaDevices.getUserMedia({ audio: true }); stream.current = st;
      const type = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].find((t) => MediaRecorder.isTypeSupported(t)) || "";
      const r = new MediaRecorder(st, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 24000 }); chunks.current = [];
      r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      r.onstop = async () => {
        clearInterval(timer.current); st.getTracks().forEach((t) => t.stop()); setRec(null);
        const blob = new Blob(chunks.current, { type: r.mimeType || "audio/webm" }), dur = Math.max(1, Math.round((Date.now() - r._t0) / 1000));
        if (blob.size < 500) return setErr("Nothing was recorded — check your microphone.");
        setBusy("Saving…");
        try { const v = await voiceSave(blob); setList((l) => { const nl = [{ ...v, ts: Date.now(), dur }, ...l]; onSave(nl); return nl; }); } catch (e) { setErr(e.message); } finally { setBusy(""); }
      };
      r._t0 = Date.now(); r.start(1000); setRec(r); setSec(0);
      timer.current = setInterval(() => setSec((x) => x + 1), 1000);
    } catch { setErr("Microphone permission was blocked. Allow it from the 🔒 icon in the address bar, then try again."); }
  };
  const play = async (v) => { if (urls[v.id]) return; try { const u = await voiceUrl(v); setUrls((m) => ({ ...m, [v.id]: u })); } catch (e) { setErr(e.message); } };
  const del = (v) => { if (!window.confirm("Delete this recording?")) return; voiceDelete(v); const nl = list.filter((x) => x.id !== v.id); setList(nl); onSave(nl); };
  const mmss = (n) => Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
  return (
    <div className={"vn-panel" + (compact ? " compact" : "")}>
        <div className={"vn-rec" + (rec ? " on" : "")}>
          <button className="vn-big" onClick={rec ? stop : start} disabled={!!busy} aria-label={rec ? "Stop recording" : "Start recording"}>{rec ? <i className="vn-sq" /> : <Icon n="mic" s={26} />}</button>
          <div><b>{rec ? "Recording… " + mmss(sec) : busy || "Tap to record a note"}</b><small>{rec ? "Tap again to stop and save · max 3 min" : "After a call, say what was discussed and what's next."}</small></div>
          {rec && <span className="vn-wave">{[...Array(5)].map((_, i) => <i key={i} style={{ animationDelay: i * 0.12 + "s" }} />)}</span>}
        </div>
        {err && <p className="red sm">{err}</p>}
        <div className="vn-list">{list.length ? list.map((v) => (
          <div key={v.id} className="vn-item"><Icon n="mic" s={15} /><div className="grow"><b>{new Date(v.ts).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</b><small>{mmss(v.dur || 0)}{v.where === "local" ? " · only on this device" : ""}</small></div>
            {urls[v.id] ? <audio src={urls[v.id]} controls autoPlay /> : <button onClick={() => play(v)}>▶ Play</button>}
            <button className="red" title="Delete" onClick={() => del(v)}><Icon n="trash" s={14} /></button></div>))
          : <p className="mut sm">No recordings yet.</p>}</div>
    </div>
  );
}
export function VoiceModal({ lead, onSave, onClose }) {
  return (
    <div className="pl-ov" onClick={onClose}><div className="pl-md vn-md" onClick={(e) => e.stopPropagation()}>
      <div className="pl-mh"><b>Voice notes · {nameOf(lead)}</b><button className="pl-x" onClick={onClose} aria-label="Close">✕</button></div>
      <div className="pl-mb"><VoicePanel lead={lead} onSave={onSave} /></div>
    </div></div>
  );
}

export default function FollowUps({ leads, setLeads, onPipeline }) {
  const [tab, setTab] = useState("all"), [vn, setVn] = useState(null), [q, setQ] = useState(""), [md, setMd] = useState(null), [, tick] = useState(0);
  const now = Date.now();
  const update = (id, fn) => setLeads(leads.map((l) => (l.id === id ? { ...fn(l), updated: Date.now() } : l)));
  const done = (l) => update(l.id, (x) => ({ ...x, fu: null, fuLog: [{ ...x.fu, done: Date.now() }, ...(x.fuLog || [])].slice(0, 30) }));
  const snooze = (l, ms) => update(l.id, (x) => ({ ...x, fu: { ...x.fu, at: Math.max(Date.now(), x.fu.at) + ms } }));
  /* remove one finished follow-up from the Done list */
  const unDone = (l, f) => update(l.id, (x) => ({ ...x, fuLog: (x.fuLog || []).filter((y) => !(y.done === f.done && y.at === f.at)) }));
  const save = (fu) => { update(md.id, (x) => ({ ...x, fu })); setMd(null); };

  const t = q.trim().toLowerCase(), match = (l) => !t || JSON.stringify(l.data || {}).toLowerCase().includes(t) || (l.form || "").toLowerCase().includes(t);
  const groups = useMemo(() => {
    const g = { overdue: [], today: [], upcoming: [], done: [] };
    leads.forEach((l) => { const s = fuState(l, now); if (s) g[s].push(l); (l.fuLog || []).forEach((f) => { if (now - f.done < 30 * 864e5) g.done.push({ l, f }); }); });
    g.overdue.sort((a, b) => a.fu.at - b.fu.at); g.today.sort((a, b) => a.fu.at - b.fu.at); g.upcoming.sort((a, b) => a.fu.at - b.fu.at); g.done.sort((a, b) => b.f.done - a.f.done);
    return g;
  }, [leads, now]); // eslint-disable-line react-hooks/exhaustive-deps
  const doneWeek = groups.done.filter((x) => now - x.f.done < 7 * 864e5).length;
  const noDate = leads.filter((l) => !l.fu && l.status !== "won" && l.status !== "lost" && Object.values(l.pst || {}).includes("followup")).length;

  /* v154: leads in the Follow-up stage that have no date yet — shown in "All" so nothing is missed */
  const noDateRow = (l) => { const ph = phoneOf(l); return (
    <div key={"n" + l.id} className="fu-row nodate"><span className="fu-when nodate"><Icon n="clock" s={14} />No date</span>
      <div className="fu-who"><b>{nameOf(l)}</b><small>{l.form || "Lead"}{ph ? " · " + ph : ""} · added {ago(l.ts)}</small></div>
      <div className="fu-acts">
        {waLink(ph) && <a className="fu-wa" href={waLink(ph, `Hi ${String(nameOf(l)).split(" ")[0]}, `)} target="_blank" rel="noopener" title="WhatsApp"><Icon n="whatsapp" s={16} /></a>}
        {ph && <a className="fu-ib" href={"tel:" + String(ph).replace(/\s/g, "")} title="Call"><Icon n="phone" s={15} /></a>}
        <button className={"fu-ib fu-mic" + ((l.voice || []).length ? " on" : "")} title="Voice notes" onClick={() => setVn(l)}><Icon n="mic" s={15} />{(l.voice || []).length ? <em>{l.voice.length}</em> : null}</button>
        <button className="fu-done" onClick={() => setMd(l)}><Icon n="clock" s={15} /> Set date</button>
      </div></div>); };
  const row = (l, state) => {
    const ph = phoneOf(l), msg = `Hi ${String(nameOf(l)).split(" ")[0]}, `;
    return (
      <div key={l.id} className={"fu-row " + state}>
        <span className={"fu-when " + state}><Icon n="clock" s={14} />{fuLabel(l.fu.at, now)}</span>
        <div className="fu-who"><b>{nameOf(l)}</b><small>{l.form || "Lead"}{ph ? " · " + ph : ""} · added {ago(l.ts)}</small>{l.fu.note && <p>{l.fu.note}</p>}</div>
        <div className="fu-acts">
          {waLink(ph) && <a className="fu-wa" href={waLink(ph, msg)} target="_blank" rel="noopener" title="WhatsApp"><Icon n="whatsapp" s={16} /></a>}
          {ph && <a className="fu-ib" href={"tel:" + String(ph).replace(/\s/g, "")} title="Call"><Icon n="phone" s={15} /></a>}
          <div className="fu-snz"><button className="fu-ib" title="Later">+1 day</button>
            <div className="fu-snm">{[["+1 hour", 36e5], ["+1 day", 864e5], ["+3 days", 3 * 864e5], ["+1 week", 7 * 864e5]].map(([l2, ms]) => <button key={l2} onClick={() => snooze(l, ms)}>{l2}</button>)}</div></div>
          <button className={"fu-ib fu-mic" + ((l.voice || []).length ? " on" : "")} title="Voice notes" onClick={() => setVn(l)}><Icon n="mic" s={15} />{(l.voice || []).length ? <em>{l.voice.length}</em> : null}</button>
          <button className="fu-ib" title="Change" onClick={() => setMd(l)}><Icon n="pen" s={14} /></button>
          <button className="fu-done" onClick={() => done(l)}><Icon n="check" s={15} /> Done</button>
        </div>
      </div>);
  };
  const noDateL = leads.filter((l) => !l.fu && l.status !== "won" && l.status !== "lost" && Object.values(l.pst || {}).includes("followup"));
  const allN = groups.overdue.length + groups.today.length + groups.upcoming.length + noDateL.length;
  const list = tab === "all" ? [...groups.overdue.filter(match).map((l) => row(l, "overdue")), ...groups.today.filter(match).map((l) => row(l, "today")), ...groups.upcoming.filter(match).map((l) => row(l, "upcoming")), ...noDateL.filter(match).map(noDateRow)]
    : tab === "due" ? [...groups.overdue.filter(match).map((l) => row(l, "overdue")), ...groups.today.filter(match).map((l) => row(l, "today"))]
    : tab === "upcoming" ? groups.upcoming.filter(match).map((l) => row(l, "upcoming"))
      : groups.done.filter((x) => match(x.l)).map(({ l, f }, i) => <div key={l.id + i} className="fu-row done"><span className="fu-when done"><Icon n="check" s={14} />{fuLabel(f.done, now)}</span><div className="fu-who"><b>{nameOf(l)}</b><small>{l.form || "Lead"} · was due {fuLabel(f.at, now)}</small>{f.note && <p>{f.note}</p>}</div><div className="fu-acts"><button className="fu-ib" onClick={() => setMd(l)}>Follow up again</button><button className="fu-ib fu-rm" title="Remove from Done" aria-label="Remove" onClick={() => { if (window.confirm("Remove this from Done?")) unDone(l, f); }}><Icon n="trash" s={14} /></button></div></div>);

  return (
    <div onMouseEnter={() => tick((n) => n + 1)}>
      <div className="top"><div><h1>Follow-ups</h1><p className="mut">Everyone you promised to call back — so no lead goes cold.</p></div>
        <div className="row"><WaButton />{onPipeline && <button className="pri big" onClick={onPipeline}><Icon n="users" s={16} /> Open pipeline</button>}</div></div>
      <div className="db-stats fx fu-stats">
        {[["Overdue", groups.overdue.length, "clock", "pink"], ["Due today", groups.today.length, "calendar", "orange"], ["Upcoming", groups.upcoming.length, "chev", "blue"], ["Done this week", doneWeek, "check", "green"]].map(([l, v, ic, c]) => (
          <div key={l} className={"fx-stat fx-" + c}><span className="fx-orb"><Icon n={ic} s={22} /></span><div className="fx-txt"><span className="fx-lbl">{l}</span><b className="fx-num">{v}</b></div></div>))}
      </div>
      <div className="fu-bar">
        <div className="fu-tabs">{[["all", `All · ${allN}`], ["upcoming", `Upcoming · ${groups.upcoming.length}`], ["due", `Due now · ${groups.overdue.length + groups.today.length}`], ["done", `Done · ${groups.done.length}`]].map(([k, l]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}</div>
        <label className="pl-search"><Icon n="search" s={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, phone, form…" /></label>
      </div>
      {noDate > 0 && tab !== "all" && <div className="pl-hint">{noDate} lead{noDate > 1 ? "s are" : " is"} in the <b>Follow-up</b> stage without a date. Open the pipeline and click the clock on the card to set one.</div>}
      <div className="fu-list">{list.length ? list : <div className="empty"><b>{tab === "all" ? "No follow-ups yet" : tab === "due" ? "Nothing due right now 🎉" : tab === "upcoming" ? "No upcoming follow-ups" : "No finished follow-ups yet"}</b><p className="mut">Set a follow-up from any lead card in the pipeline (clock button), or move a lead into the Follow-up stage.</p></div>}</div>
      {md && <FuModal lead={leads.find((x) => x.id === md.id) || md} onClose={() => setMd(null)} onSave={save} onVoice={(voice) => update(md.id, (x) => ({ ...x, voice }))} />}
      {vn && <VoiceModal lead={leads.find((x) => x.id === vn.id) || vn} onClose={() => setVn(null)} onSave={(voice) => update(vn.id, (x) => ({ ...x, voice }))} />}
    </div>
  );
}
