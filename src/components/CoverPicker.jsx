// LaunchBuilder v205 — CoverPicker.jsx: choose what a project card shows.
// The page is shown inside a frame that has the card's shape — scroll it until the part you like is in the frame, then Save.
// (Or upload your own picture.) Nothing in the page itself changes.
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

const W = 1280, H = 680;   /* the page width and the visible height a card shows (same shape as the card) */
const clean = (h) => String(h || "").replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<\/head>/i, "<style>html{scrollbar-width:thin}*,*::before,*::after{animation-duration:.001s!important;animation-delay:0s!important;transition:none!important}[data-lb-anim],[class*=reveal],[class*=fade],[class*=animate]{opacity:1!important;transform:none!important}</style></head>");

export default function CoverPicker({ p, onSave, onUpload, onReset, onClose }) {
  const fr = useRef(null), box = useRef(null), [k, setK] = useState(0.5), [y, setY] = useState(p.coverY || 0);
  const html = useMemo(() => clean((p.pages[0] || {}).html), [p]);
  useEffect(() => { const f = () => box.current && setK(Math.min(1, box.current.clientWidth / W)); f(); window.addEventListener("resize", f); return () => window.removeEventListener("resize", f); }, []);
  useEffect(() => { const e = (ev) => ev.key === "Escape" && onClose(); window.addEventListener("keydown", e); return () => window.removeEventListener("keydown", e); }, [onClose]);
  const onLoad = () => { try { const w = fr.current.contentWindow; w.scrollTo(0, p.coverY || 0); w.addEventListener("scroll", () => setY(Math.round(w.scrollY))); } catch { /* */ } };
  const nudge = (d) => { try { fr.current.contentWindow.scrollBy({ top: d, behavior: "smooth" }); } catch { /* */ } };
  return createPortal(
    <div className="cp-ov" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="cp-box" role="dialog" aria-label="Card picture">
        <div className="cp-h"><div><b>🖼 Card picture</b><small>Scroll the page inside the frame — the part you see is what the card shows.</small></div><button onClick={onClose} aria-label="Close">✕</button></div>
        <div className="cp-stage" ref={box}>
          <div className="cp-frame" style={{ width: W * k, height: H * k }}>
            <iframe ref={fr} title="Choose the part" srcDoc={html} sandbox="allow-same-origin" onLoad={onLoad} style={{ width: W, height: H, transform: `scale(${k})` }} />
            <span className="cp-corner tl" /><span className="cp-corner tr" /><span className="cp-corner bl" /><span className="cp-corner br" />
          </div>
          <div className="cp-nudge"><button onClick={() => nudge(-200)} title="Up">▲</button><button onClick={() => nudge(200)} title="Down">▼</button></div>
        </div>
        <div className="cp-f">
          <button onClick={onUpload}>⬆ Upload a picture instead</button>
          {(p.cover || p.coverY) ? <button onClick={onReset}>↺ Top of the page</button> : null}
          <span className="grow" />
          <button onClick={onClose}>Cancel</button>
          <button className="pri" onClick={() => onSave(y)}>✓ Use this part</button>
        </div>
      </div>
    </div>, document.querySelector(".dash") || document.body);
}
