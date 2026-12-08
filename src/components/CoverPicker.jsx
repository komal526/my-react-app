// LaunchBuilder v206 — CoverPicker.jsx: choose the project's THUMBNAIL.
// The page runs inside a card-shaped frame. Scroll with the mouse wheel / finger / the slider / ▲▼ until the part you like is
// in the frame, then "Use this part". The card then shows exactly that part (drawn the same way). Or upload a picture.
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CW, CH, coverDoc, maxY, setY } from "./coverKit.js";

export default function CoverPicker({ p, onSave, onUpload, onReset, onClose }) {
  const fr = useRef(null), box = useRef(null), [k, setK] = useState(0.5), [y, setYS] = useState(p.coverY || 0), [max, setMax] = useState(0), [ready, setReady] = useState(false);
  const html = useMemo(() => coverDoc((p.pages[0] || {}).html), [p]);
  useEffect(() => { const f = () => box.current && setK(Math.min(1, (box.current.clientWidth - 70) / CW)); f(); window.addEventListener("resize", f); return () => window.removeEventListener("resize", f); }, []);
  useEffect(() => { const e = (ev) => ev.key === "Escape" && onClose(); window.addEventListener("keydown", e); return () => window.removeEventListener("keydown", e); }, [onClose]);
  const win = () => { try { return fr.current.contentWindow; } catch { return null; } };
  const go = (v) => { const w = win(); if (!w) return; const m = maxY(w); setMax(m); setYS(setY(w, Math.max(0, Math.min(m, v)))); };
  /* the page's own script needs a moment (loading screens, animations) — measure again a few times */
  const onLoad = () => { [300, 900, 1800, 3200].forEach((t) => setTimeout(() => { const w = win(); if (!w) return; setMax(maxY(w)); if (t === 900 || t === 3200) go(p.coverY || 0); if (t >= 900) setReady(true); }, t)); };
  /* scrolling happens on our own layer, so it works for every page (also pages whose own scroll is blocked) */
  const wheel = (e) => { e.preventDefault(); go(y + e.deltaY); };
  const drag = useRef(null);
  const down = (e) => { drag.current = { y0: e.clientY, v0: y }; e.currentTarget.setPointerCapture(e.pointerId); };
  const move = (e) => { if (!drag.current) return; go(drag.current.v0 - (e.clientY - drag.current.y0) / k); };
  const up = () => { drag.current = null; };
  const pct = max ? Math.round((y / max) * 100) : 0;
  return createPortal(
    <div className="cp-ov" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="cp-box" role="dialog" aria-label="Thumbnail">
        <div className="cp-h"><div><b>🖼 Thumbnail</b><small>Scroll inside the frame (mouse wheel, drag, or the slider) — the part in the frame is what the project card shows.</small></div><button onClick={onClose} aria-label="Close">✕</button></div>
        <div className="cp-stage" ref={box}>
          <div className="cp-frame" style={{ width: CW * k, height: CH * k }}>
            <iframe ref={fr} title="Choose the part" srcDoc={html} sandbox="allow-scripts allow-same-origin" onLoad={onLoad} style={{ width: CW, height: CH, transform: `scale(${k})` }} />
            <div className="cp-grab" onWheel={wheel} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} title="Scroll or drag to choose the part" />
            <span className="cp-corner tl" /><span className="cp-corner tr" /><span className="cp-corner bl" /><span className="cp-corner br" />
            {!ready && <span className="cp-load"><i className="pub-spin" />Opening the page…</span>}
          </div>
          <div className="cp-side">
            <button onClick={() => go(y - 240)} title="Up" disabled={y <= 0}>▲</button>
            <input type="range" min={0} max={Math.max(1, max)} value={y} onChange={(e) => go(+e.target.value)} aria-label="Position on the page" style={{ height: CH * k - 110 }} />
            <button onClick={() => go(y + 240)} title="Down" disabled={y >= max}>▼</button>
            <small>{pct}%</small>
          </div>
        </div>
        <div className="cp-f">
          <button onClick={onUpload}>⬆ Upload a picture</button>
          <button onClick={onReset} title="Show the top of the page (the normal thumbnail)">↺ Default (top of page)</button>
          <span className="grow" />
          <button onClick={onClose}>Cancel</button>
          <button className="pri" onClick={() => onSave(y)}>✓ Use this part</button>
        </div>
      </div>
    </div>, document.querySelector(".dash") || document.body);
}
