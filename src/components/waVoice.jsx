// v271 — speak and it types (browser speech recognition, Hindi / English). Used in the Inbox and the AI flow maker.
import { useRef, useState } from "react";

/* v270: speak → it types (browser speech recognition; हिंदी / English) */
export function Dictate({ onText, big = false }) {
  const SR = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
  const [on, setOn] = useState(false), [lang, setLang] = useState(() => { try { return localStorage.getItem("lb_dict_lang") || "hi-IN"; } catch { return "hi-IN"; } });
  const rec = useRef(null);
  if (!SR) return null;
  const start = () => { const r = new SR(); r.lang = lang; r.interimResults = false; r.continuous = true;
    r.onresult = (e) => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) onText(e.results[i][0].transcript.trim()); };
    r.onend = () => setOn(false); r.onerror = () => setOn(false); rec.current = r; r.start(); setOn(true); };
  const stop = () => { try { rec.current && rec.current.stop(); } catch { /* ended */ } setOn(false); };
  const flip = () => { const n = lang === "hi-IN" ? "en-IN" : "hi-IN"; setLang(n); try { localStorage.setItem("lb_dict_lang", n); } catch { /* ok */ } };
  return <div className={"wbi-dict" + (big ? " big" : "") + (on ? " on" : "")}><button className="wbi-cbtn" title={on ? "Stop — the words are in the box" : "Speak and it types for you"} aria-label="Speak to type" onClick={on ? stop : start}><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">{big ? <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></> : <path d="M4 7V5h16v2M9 19h6M12 5v14" />}</svg></button><button className="wbi-dl" title="Language you speak" onClick={flip}>{lang === "hi-IN" ? "हि" : "EN"}</button></div>;
}
