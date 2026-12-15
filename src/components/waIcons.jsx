import { useEffect, useRef } from "react";
// v248 — small, clean icons for the WhatsApp area (always centred: they are drawn on a 24×24 box)
export const XI = ({ s = 14 }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>;
export const ChartI = ({ s = 17 }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M5 20V12M12 20V5M19 20v-5" /></svg>;

/* the AI Chat Buddy: just a friendly green face (no body) — eyes blink, it breathes gently */
export function BotFace({ s = 96, live = true }) {
  return (
    <svg className={"wbx-face" + (live ? " live" : "")} width={s} height={s} viewBox="0 0 120 120" role="img" aria-label="AI Chat Buddy">
      <defs>
        <linearGradient id="wbxHead" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#5eeaa0" /><stop offset=".55" stopColor="#25d366" /><stop offset="1" stopColor="#128c7e" /></linearGradient>
        <linearGradient id="wbxVisor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0b3d33" /><stop offset="1" stopColor="#06261f" /></linearGradient>
      </defs>
      <line x1="60" y1="20" x2="60" y2="9" stroke="#128c7e" strokeWidth="4" strokeLinecap="round" />
      <circle className="wbx-ant" cx="60" cy="8" r="6" fill="#5eeaa0" stroke="#128c7e" strokeWidth="3" />
      <rect x="9" y="50" width="10" height="24" rx="5" fill="#128c7e" />
      <rect x="101" y="50" width="10" height="24" rx="5" fill="#128c7e" />
      <rect className="wbx-head" x="16" y="20" width="88" height="84" rx="30" fill="url(#wbxHead)" />
      <rect x="16" y="20" width="88" height="84" rx="30" fill="none" stroke="#ffffff" strokeOpacity=".35" strokeWidth="2" />
      <rect x="27" y="38" width="66" height="42" rx="20" fill="url(#wbxVisor)" />
      <g className="wbx-eyes" fill="#7dffb4">
        <rect x="40" y="49" width="11" height="15" rx="5.5" />
        <rect x="69" y="49" width="11" height="15" rx="5.5" />
      </g>
      <path d="M50 70q10 7 20 0" fill="none" stroke="#7dffb4" strokeWidth="3.4" strokeLinecap="round" />
      <circle cx="32" cy="88" r="5" fill="#ffffff" fillOpacity=".28" />
      <circle cx="88" cy="88" r="5" fill="#ffffff" fillOpacity=".28" />
    </svg>
  );
}

/* v249: a short pop-up message (bottom-right) that goes away by itself — instead of red text inside the page */
export function WaToast({ text, kind = "ok", onDone, ms = 4500 }) {
  const done = useRef(onDone); done.current = onDone;
  useEffect(() => { if (!text) return undefined; const t = setTimeout(() => done.current && done.current(), ms); return () => clearTimeout(t); }, [text, ms]);
  if (!text) return null;
  return <div className={"wa-toast " + kind} role="status" onClick={() => onDone && onDone()}><i>{kind === "bad" ? "!" : kind === "warn" ? "!" : "✓"}</i><span>{text}</span></div>;
}
/* show the AI's last error once (per error) as a pop-up */
export const errSeen = (t) => { try { if (sessionStorage.getItem("lb_wa_err_seen") === String(t)) return true; sessionStorage.setItem("lb_wa_err_seen", String(t)); } catch { /* private */ } return false; };
