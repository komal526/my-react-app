// v272 — "Speak to type": you talk, the words appear in the box (browser speech recognition, Hindi or English).
// Used next to "AI reply" in the Inbox and in "Make a flow with AI".
import { useRef, useState } from "react";

const LANGS = [["hi-IN", "हिंदी"], ["en-IN", "English"]];

export function Dictate({ onText, className = "" }) {
  const SR = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
  const [on, setOn] = useState(false), [err, setErr] = useState("");
  const [lang, setLang] = useState(() => { try { return localStorage.getItem("lb_dict_lang") || "hi-IN"; } catch { return "hi-IN"; } });
  const rec = useRef(null);
  if (!SR) return null;
  const start = () => {
    setErr(""); const r = new SR(); r.lang = lang; r.interimResults = false; r.continuous = true;
    r.onresult = (e) => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) onText(e.results[i][0].transcript.trim()); };
    r.onend = () => setOn(false);
    r.onerror = (e) => { setOn(false); if (e && e.error === "not-allowed") setErr("Allow the microphone"); };
    rec.current = r; try { r.start(); setOn(true); } catch { setOn(false); }
  };
  const stop = () => { try { rec.current && rec.current.stop(); } catch { /* ended */ } setOn(false); };
  const pick = (v) => { setLang(v); try { localStorage.setItem("lb_dict_lang", v); } catch { /* ok */ } if (on) { stop(); } };
  return (
    <span className={"vtt" + (on ? " on" : "") + (className ? " " + className : "")}>
      <button type="button" className="vtt-b" onClick={on ? stop : start} title={on ? "Stop — your words are in the box" : "Speak, and it types your words in the box"}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
        {on ? "Listening… tap to stop" : err || "Speak to type"}
      </button>
      <select className="vtt-l" value={lang} onChange={(e) => pick(e.target.value)} title="The language you speak">{LANGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
    </span>
  );
}
