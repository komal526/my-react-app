// LaunchBuilder v137 — background & icon tools shared by the Customize panel and the quick toolbar
// · one background model: the LAST thing you pick wins (solid colour · gradient · image)
// · your own gradient (two colours, angle, linear / radial) like WordPress
// · overlay (dark / colour / fade) over any background picture — buttons, sections, slides
// · background position that really moves the picture (9-point grid + fine X / Y)
// · icon library: change the icon, its colour and size; icon boxes: icon on top / left / right
import { useState } from "react";

const hexOf = (c) => { const m = (c || "").match(/\d+(\.\d+)?/g); if (/^#[0-9a-f]{6}$/i.test(c || "")) return c; return !m ? "" : "#" + m.slice(0, 3).map((x) => (+x).toString(16).padStart(2, "0")).join(""); };
const rgba = (hex, a) => { const h = (hexOf(hex) || "#000000").slice(1); return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${a})`; };

/* ---------------- brand colour (Site → Global fonts & colors) ---------------- */
/* always with a fallback, so it is never black when the brand colour isn't set yet */
export const BRANDV = "var(--lb-primary,#4f46e5)";
export const isBrand = (v) => /var\(--lb-primary/.test(v || "");
export const brandSet = (doc) => { try { return !!doc.defaultView.getComputedStyle(doc.documentElement).getPropertyValue("--lb-primary").trim(); } catch { return false; } };
export const brandHex = (doc) => { try { const v = doc.defaultView.getComputedStyle(doc.documentElement).getPropertyValue("--lb-primary").trim(); if (!v) return "#4f46e5"; if (/^#[0-9a-f]{3}$/i.test(v)) return "#" + v.slice(1).split("").map((x) => x + x).join(""); return hexOf(v) || "#4f46e5"; } catch { return "#4f46e5"; } };
export const brandTip = (doc) => `Brand colour (${brandHex(doc)})${brandSet(doc) ? "" : " — default, set yours in Site → Global fonts & colors"}. Everything that uses it changes when you change the brand colour.`;

/* ---------------- background model ---------------- */
export const GRADS = [
  "linear-gradient(120deg,#3b2fd6,#7c6cff)", "linear-gradient(120deg,#0f766e,#22c1a1)", "linear-gradient(120deg,#b4235a,#f0628f)", "linear-gradient(120deg,#f59e0b,#ef4444)",
  "linear-gradient(120deg,#f5b301,#ffd35c)", "linear-gradient(120deg,#2563eb,#06b6d4)", "linear-gradient(120deg,#7c3aed,#db2777)", "linear-gradient(120deg,#16a34a,#84cc16)",
  "linear-gradient(120deg,#ea580c,#f43f5e)", "linear-gradient(180deg,#fbfaff,#ebe8ff)", "linear-gradient(120deg,#16142b,#3a3370)", "linear-gradient(120deg,#0f172a,#334155)",
];
export const isGrad = (v) => /gradient\(/.test(v || "");
export const urlOf = (bi) => ((bi || "").match(/url\((["']?)(.*?)\1\)/) || [])[2] || "";
/* a solid colour replaces any gradient or picture (also ones that come from the template's CSS) */
export const solidBg = (c) => (c ? { backgroundColor: c, backgroundImage: "none" } : { backgroundColor: "", backgroundImage: "" });
export const gradBg = (g) => (g ? { backgroundImage: g } : { backgroundImage: "" });
export const imgBg = (u, size = "cover") => (u ? { backgroundImage: `url("${u}")`, backgroundSize: size || "cover", backgroundPosition: "center", backgroundRepeat: "no-repeat" } : { backgroundImage: "" });

/* read "linear-gradient(120deg,#aaa,#bbb)" / "radial-gradient(circle,#aaa,#bbb)" */
export const parseGrad = (g) => {
  const m = (g || "").match(/(linear|radial)-gradient\((.*)\)\s*$/); if (!m) return { type: "linear", angle: 120, c1: "#6c4cf1", c2: "#f0628f" };
  const parts = m[2].split(/,(?![^(]*\))/).map((x) => x.trim()), ang = (parts[0].match(/(-?\d+)deg/) || [])[1];
  const cols = parts.filter((x) => /^(#|rgb|hsl|[a-z]+(\s|$))/i.test(x) && !/deg|circle|ellipse|^to /.test(x)).map((x) => x.replace(/\s+-?[\d.]+(%|px)?$/, "").trim());
  const ok = (c) => (/^#[0-9a-f]{6}$/i.test(c || "") ? c : "");
  return { type: m[1], angle: ang !== undefined ? +ang : /^to bottom/.test(parts[0]) ? 180 : 120, c1: ok(hexOf(cols[0])) || "#6c4cf1", c2: ok(hexOf(cols[cols.length - 1])) || "#f0628f" };
};
export const makeGrad = ({ type, angle, c1, c2 }) => (type === "radial" ? `radial-gradient(circle,${c1},${c2})` : `linear-gradient(${angle}deg,${c1},${c2})`);

/* your own gradient: two colours + direction; it is applied while you change it */
export function GradMaker({ value, onApply, compact = false, keep }) {
  const [g, setG] = useState(() => parseGrad(isGrad(value) ? value : ""));
  const up = (o) => { const n = { ...g, ...o }; setG(n); onApply(makeGrad(n)); };
  return (
    <div className={"gm" + (compact ? " gm-c" : "")}>
      <div className="gm-prev" style={{ background: makeGrad(g) }} />
      <div className="gm-row">
        <label title="First colour"><input type="color" value={g.c1} onChange={(e) => up({ c1: e.target.value })} /></label>
        <button type="button" className="gm-swap" title="Swap colours" onMouseDown={keep} onClick={() => up({ c1: g.c2, c2: g.c1 })}>⇄</button>
        <label title="Second colour"><input type="color" value={g.c2} onChange={(e) => up({ c2: e.target.value })} /></label>
        <div className="gm-type">{[["linear", "Linear"], ["radial", "Radial"]].map(([k, l]) => <button key={k} type="button" className={g.type === k ? "on" : ""} onMouseDown={keep} onClick={() => up({ type: k })}>{l}</button>)}</div>
      </div>
      {g.type === "linear" && <div className="gm-ang"><span>Angle</span><input type="range" min="0" max="360" value={g.angle} onChange={(e) => up({ angle: +e.target.value })} /><b>{g.angle}°</b>
        <div className="gm-dirs">{[[90, "→"], [180, "↓"], [135, "↘"], [45, "↗"]].map(([d, l]) => <button key={d} type="button" className={g.angle === d ? "on" : ""} onMouseDown={keep} onClick={() => up({ angle: d })}>{l}</button>)}</div></div>}
    </div>
  );
}

/* ---------------- overlay over a background picture ---------------- */
/* stored as data-lb-ov="type|colour|strength" + the CSS variable --lb-ov (drawn by WIDGET_CSS, under the text, over the picture) */
export const ovRead = (el) => {
  const v = el.getAttribute("data-lb-ov");
  if (v) { const [t, c, o] = v.split("|"); return { t: t || "solid", c: c || "#000000", o: +o || 0.45 }; }
  /* old templates: a dark layer baked into the picture ("linear-gradient(x,x), url(…)") */
  const bi = el.style.backgroundImage || "", m = bi.match(/^linear-gradient\((rgba?\([^)]*\)),\s*(rgba?\([^)]*\))\)\s*,\s*url/);
  if (m && m[1].replace(/\s/g, "") === m[2].replace(/\s/g, "")) { const n = (m[1].match(/[\d.]+/g) || []).map(Number); return { t: "solid", c: hexOf(m[1]) || "#000000", o: n[3] !== undefined ? n[3] : 0.5, baked: true }; }
  return null;
};
export const ovCss = ({ t, c, o }) => (t === "fade-b" ? `linear-gradient(180deg,${rgba(c, 0)} 25%,${rgba(c, o)})` : t === "fade-t" ? `linear-gradient(0deg,${rgba(c, 0)} 25%,${rgba(c, o)})` : t === "fade-l" ? `linear-gradient(90deg,${rgba(c, o)},${rgba(c, 0)} 80%)` : rgba(c, o));
export const ovWrite = (el, ov) => {
  /* move a baked-in dark layer out of the picture, so it isn't drawn twice */
  const bi = el.style.backgroundImage || "", u = urlOf(bi);
  if (u && /^linear-gradient\(/.test(bi)) el.style.backgroundImage = `url("${u}")`;
  if (!ov) { el.removeAttribute("data-lb-ov"); el.style.removeProperty("--lb-ov"); return; }
  el.setAttribute("data-lb-ov", [ov.t, ov.c, ov.o].join("|")); el.style.setProperty("--lb-ov", ovCss(ov));
};
/* el = element, list of elements, or { read, write } for a picture (the overlay box is made the first time it is needed) */
/* v141: like WordPress / Elementor — 1) pick the overlay COLOUR, 2) pick how STRONG it is, 3) even or fading.
   The strength buttons always use the colour you picked (no jumping back to black). */
const CHECK = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='8'%3E%3Crect width='4' height='4' fill='%23c8c8c8'/%3E%3Crect x='4' y='4' width='4' height='4' fill='%23c8c8c8'/%3E%3C/svg%3E\")";
const layer = (o) => (o.t === "solid" ? `linear-gradient(${ovCss(o)},${ovCss(o)})` : ovCss(o));
export function Overlay({ el, onChange, keep, compact = false }) {
  const first = Array.isArray(el) ? el[0] : el && el.read ? el.read() : el;
  const [ov, setOv] = useState(() => (first ? ovRead(first) : null));
  const [last, setLast] = useState(() => (ov ? ov.c : "#000000"));   /* remembers your colour even while the overlay is off */
  const put = (o) => { setOv(o); if (o) setLast(o.c); (Array.isArray(el) ? el : el && el.write ? [el.write()] : [el]).forEach((x) => x && ovWrite(x, o)); onChange(); };
  const cur = ov || { t: "solid", c: last, o: 0.5 };
  const QUICK = ["#000000", "#ffffff", "#16142b", "#1e3a8a", "#7f1d1d", "#14532d", "#4c1d95", "#9a3412"];
  const STR = [["None", 0], ["20%", 0.2], ["40%", 0.4], ["60%", 0.6], ["80%", 0.8]];
  const TYPES = [["solid", "Even"], ["fade-b", "Fade ↓"], ["fade-t", "Fade ↑"], ["fade-l", "Fade →"]];
  return (
    <div className={"ovk" + (compact ? " ovk-c" : "")}>
      <div className="ovk-lbl">1 · Colour</div>
      <div className="ovk-cols">
        <label className="ovk-pick" title="Pick any colour"><input type="color" value={hexOf(cur.c) || "#000000"} onChange={(e) => put({ ...cur, c: e.target.value, o: ov ? cur.o : 0.5 })} /><i style={{ background: hexOf(cur.c) || "#000" }} /></label>
        {QUICK.map((c) => <button key={c} type="button" title={c} className={hexOf(cur.c) === c ? "on" : ""} style={{ background: c }} onMouseDown={keep} onClick={() => put({ ...cur, c, o: ov ? cur.o : 0.5 })} />)}
      </div>
      <div className="ovk-lbl">2 · Strength</div>
      <div className="ovk-str">{STR.map(([l, o]) => {
        const on = o === 0 ? !ov : ov && Math.abs(ov.o - o) < 0.026;
        return <button key={l} type="button" className={on ? "on" : ""} title={o ? `${l} of the colour over the picture` : "No overlay"} onMouseDown={keep} onClick={() => put(o ? { ...cur, o } : null)}><i style={{ background: o ? layer({ ...cur, o }) + "," + CHECK : "#fff" }} />{l}</button>;
      })}</div>
      {ov && <>
        <div className="ovk-row"><input type="range" min="0.05" max="0.95" step="0.01" value={cur.o} onChange={(e) => put({ ...cur, o: +e.target.value })} /><b>{Math.round(cur.o * 100)}%</b></div>
        <div className="ovk-lbl">3 · Style</div>
        <div className="ovk-typ">{TYPES.map(([t, l]) => <button key={t} type="button" className={cur.t === t ? "on" : ""} onMouseDown={keep} onClick={() => put({ ...cur, t })}><i style={{ background: layer({ ...cur, t, o: Math.max(cur.o, 0.6) }) + "," + CHECK }} />{l}</button>)}</div>
      </>}
    </div>
  );
}

/* ---------------- background position: 9-point grid + fine tuning ---------------- */
const NAMED = { left: "0%", center: "50%", right: "100%", top: "0%", bottom: "100%" };
export const posRead = (v) => {
  const p = String(v || "center").trim().split(/\s+/);
  let x = "50%", y = "50%";
  if (p.length === 1) { if (/^(top|bottom)$/.test(p[0])) y = NAMED[p[0]]; else x = NAMED[p[0]] || p[0]; }
  else { x = NAMED[p[0]] || p[0]; y = NAMED[p[1]] || p[1]; if (/^(top|bottom)$/.test(p[0])) { y = NAMED[p[0]]; x = NAMED[p[1]] || p[1]; } }
  return { x: parseFloat(x) || 0, y: parseFloat(y) || 0 };
};
export function BgPos({ value, onChange, size, onSize }) {
  const p = posRead(value);
  const G9 = [[0, 0, "Top left"], [50, 0, "Top"], [100, 0, "Top right"], [0, 50, "Left"], [50, 50, "Center"], [100, 50, "Right"], [0, 100, "Bottom left"], [50, 100, "Bottom"], [100, 100, "Bottom right"]];
  const set = (x, y) => onChange(`${x}% ${y}%`);
  const zoom = /^\d+%$/.test(size || "") ? parseInt(size) : 0;
  return (
    <div className="bgp">
      <div className="bgp-g">{G9.map(([x, y, t]) => <button key={t} type="button" title={t} className={Math.round(p.x) === x && Math.round(p.y) === y ? "on" : ""} onClick={() => set(x, y)}><i /></button>)}</div>
      <div className="bgp-f">
        <label>Left ↔ right<input type="range" min="0" max="100" value={p.x} onChange={(e) => set(+e.target.value, p.y)} /></label>
        <label>Up ↕ down<input type="range" min="0" max="100" value={p.y} onChange={(e) => set(p.x, +e.target.value)} /></label>
        <label>Zoom<input type="range" min="100" max="250" step="5" value={zoom || 100} onChange={(e) => onSize(+e.target.value === 100 ? "cover" : e.target.value + "%")} /></label>
      </div>
      <p className="hint">With “cover” the picture only moves in the direction where it is bigger than the box — zoom in a little to move it both ways.</p>
    </div>
  );
}

/* ---------------- icons ---------------- */
export const ICON_SET = {
  check: "M20 6L9 17l-5-5", "check-circle": "M22 11.1V12a10 10 0 1 1-5.9-9.1M22 4L12 14l-3-3", x: "M18 6L6 18M6 6l12 12", plus: "M12 5v14M5 12h14",
  arrow: "M5 12h14M13 6l6 6-6 6", star: "M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z", heart: "M12 20s-8-5-8-11a4.5 4.5 0 0 1 8-2.6A4.5 4.5 0 0 1 20 9c0 6-8 11-8 11z", bolt: "M13 2L4 14h7l-1 8 9-12h-7z",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z", chart: "M5 20V10M12 20V4M19 20v-7", trending: "M23 6l-9.5 9.5-5-5L1 18M17 6h6v6", target: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  globe: "M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18", phone: "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z",
  mail: "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM22 6l-10 7L2 6", chat: "M21 11.5a8.4 8.4 0 0 1-12.4 7.4L3 21l2.1-5.4A8.4 8.4 0 1 1 21 11.5z", message: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",
  pin: "M12 22s-7-6.2-7-12a7 7 0 1 1 14 0c0 5.8-7 12-7 12zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z", clock: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2", calendar: "M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM16 2v4M8 2v4M3 10h18",
  user: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", users: "M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8", home: "M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  cart: "M3 3h2l2.4 12.4a2 2 0 0 0 2 1.6h8.7a2 2 0 0 0 2-1.6L22 7H6M10 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM19 21a1 1 0 1 0 0-2 1 1 0 0 0 0 2z", tag: "M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8zM7.5 7.5h.01",
  gift: "M20 12v10H4V12M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z", rupee: "M6 3h12M6 8h12M6 13l8.5 8M6 13h3a5 5 0 0 0 0-10", dollar: "M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6",
  rocket: "M4.5 16.5c-1.5 1.3-2 5-2 5s3.7-.5 5-2c.7-.8.7-2.1-.1-2.9a2.2 2.2 0 0 0-2.9-.1zM12 15l-3-3a22 22 0 0 1 2-4A12.9 12.9 0 0 1 22 2c0 2.7-.8 7.5-6 11a22.4 22.4 0 0 1-4 2zM9 12H4s.6-3 2-4c1.6-1.1 5 0 5 0M12 15v5s3-.6 4-2c1.1-1.6 0-5 0-5", lock: "M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM7 11V7a5 5 0 0 1 10 0v4",
  award: "M12 15a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM8.2 13.9L7 23l5-3 5 3-1.2-9.1", thumb: "M7 10v12M15 5.9L14 10h5.8a2 2 0 0 1 2 2.3l-1.4 8A2 2 0 0 1 18.4 22H7V10l4-8a3.1 3.1 0 0 1 4 3.9z", smile: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01",
  sparkles: "M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM19 3v4M21 5h-4M5 17v4M7 19H3", sun: "M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4", leaf: "M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.5 19 2c1 2 2 4.2 2 8 0 5.5-4.8 10-10 10zM2 21c0-3 1.9-5.4 5.1-6",
  scissors: "M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12", camera: "M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", play: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM10 8l6 4-6 4z",
  music: "M9 18V5l12-2v13M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 19a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", coffee: "M17 8h1a4 4 0 1 1 0 8h-1M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4zM6 2v2M10 2v2M14 2v2", book: "M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5v15zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5",
  briefcase: "M4 7h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2zM16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16", truck: "M1 3h15v13H1zM16 8h4l3 3v5h-7zM5.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM18.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3", eye: "M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z", download: "M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3",
  layers: "M12 2l10 5-10 5L2 7zM2 17l10 5 10-5M2 12l10 5 10-5", code: "M16 18l6-6-6-6M8 6l-6 6 6 6", wifi: "M5 12.6a10 10 0 0 1 14 0M8.5 16.1a5 5 0 0 1 7 0M2 8.8a15 15 0 0 1 20 0M12 20h.01", settings: "M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6",
  info: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 16v-4M12 8h.01", help: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01",
};
const NAMES = Object.keys(ICON_SET);
/* put a new icon inside the same <svg> (keeps its size and colour) */
export const swapIcon = (svg, name) => {
  const d = ICON_SET[name]; if (!d) return;
  const mode = iconMode(svg), col = svg.style.color;   /* keep Outline / Filled / Two-tone and the colour */
  const doc = svg.ownerDocument, ns = "http://www.w3.org/2000/svg";
  [...svg.childNodes].forEach((n) => n.remove());
  svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("fill", "none");
  if (!svg.getAttribute("stroke") || svg.getAttribute("stroke") === "none") svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", svg.getAttribute("stroke-width") || "1.8"); svg.setAttribute("stroke-linecap", "round"); svg.setAttribute("stroke-linejoin", "round");
  const p = doc.createElementNS(ns, "path"); p.setAttribute("d", d); svg.appendChild(p); svg.setAttribute("data-lb-icon", name);
  if (svg.getAttribute("data-lb-ifill") || mode !== "line") { if (svg.getAttribute("data-lb-ifill") === "bold") svg.setAttribute("stroke-width", "1.8"); setIconMode(svg, mode); }
  if (col) svg.style.color = col;
};
/* colour = CSS colour of the svg; every stroke / fill that was a colour becomes currentColor */
export const colorIcon = (svg, c) => {
  const knock = svg.getAttribute("data-lb-ifill") === "knock";
  [svg, ...svg.querySelectorAll("*")].forEach((n) => { if (knock && n === svg) return; ["stroke", "fill"].forEach((k) => { const v = n.getAttribute(k); if (v && v !== "none" && v !== "currentColor" && !/^url\(/.test(v)) n.setAttribute(k, "currentColor"); }); });
  if (!svg.getAttribute("stroke") && !svg.getAttribute("fill")) svg.setAttribute("fill", "currentColor");
  svg.style.color = c;
};
export const iconColor = (svg) => {
  const w = svg.ownerDocument.defaultView, v = svg.getAttribute("stroke"), f = svg.getAttribute("fill");
  if (svg.style.color) return hexOf(w.getComputedStyle(svg).color) || hexOf(svg.style.color);
  if (svg.getAttribute("data-lb-ifill") !== "knock" && v && v !== "none" && v !== "currentColor") return hexOf(v);
  if (f && f !== "none" && f !== "currentColor") return hexOf(f);
  return hexOf(w.getComputedStyle(svg).color) || "#4f46e5";
};
export function IconPicker({ onPick, current, keep }) {
  const [q, setQ] = useState("");
  const list = NAMES.filter((n) => !q || n.includes(q.toLowerCase()));
  return (
    <div className="icp">
      <input className="icp-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search icons…" />
      <div className="icp-g">{list.map((n) => <button key={n} type="button" title={n} className={current === n ? "on" : ""} onMouseDown={keep} onClick={() => onPick(n)}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={ICON_SET[n]} /></svg></button>)}</div>
      {!list.length && <small className="mut">No icon with that name.</small>}
    </div>
  );
}
/* an "icon box" = a card whose first child holds a small icon */
export const iconBoxOf = (el) => {
  const svg = el && (el.tagName && el.tagName.toLowerCase() === "svg" ? el : null);
  const start = svg || el; if (!start || !start.closest) return null;
  let card = start.closest("div,li,article");
  for (let i = 0; card && i < 4; i++, card = card.parentElement && card.parentElement.closest("div,li,article")) {
    const first = card.firstElementChild; if (!first || card === first) continue;
    const isIco = (first.tagName.toLowerCase() === "svg" || (first.querySelector && first.querySelector("svg") && first.children.length === 1)) && first.getBoundingClientRect().width <= 140;
    if (isIco && card.children.length >= 2 && !card.closest("header,nav,footer") && card.getBoundingClientRect().width < 760) return { card, bubble: first };
  }
  return null;
};
export const iconBoxDir = (box) => (box.card.style.display === "grid" && box.bubble.style.gridRow ? (box.bubble.style.gridColumn === "2" ? "right" : "left") : "top");
export const setIconBoxDir = (box, dir) => {
  const c = box.card.style, b = box.bubble.style;
  if (dir === "top") { ["display", "gridTemplateColumns", "columnGap", "alignItems"].forEach((k) => { c[k] = ""; }); b.gridRow = ""; b.gridColumn = ""; b.marginBottom = ""; return; }
  c.display = "grid"; c.columnGap = "18px"; c.alignItems = "start"; c.gridTemplateColumns = dir === "left" ? "auto minmax(0,1fr)" : "minmax(0,1fr) auto";
  b.gridRow = "1 / span 12"; b.gridColumn = dir === "left" ? "1" : "2"; b.marginBottom = "0";
};

/* ---------------- v138: overlay on a normal picture (<img>) ---------------- */
/* a picture can't hold an overlay itself, so it gets a thin box around it the first time you add one */
export const imgWrap = (img, create = false) => {
  const p = img.parentElement; if (p && p.hasAttribute("data-lb-ovwrap")) return p; if (!create) return null;
  const d = img.ownerDocument.createElement("div"), w = img.ownerDocument.defaultView, cs = w.getComputedStyle(img), st = img.style;
  d.setAttribute("data-lb-ovwrap", ""); d.setAttribute("data-lb-name", "Picture + overlay");
  d.style.position = "relative"; d.style.display = cs.display === "block" ? "block" : "inline-block"; d.style.lineHeight = "0"; d.style.overflow = "hidden"; d.style.maxWidth = "100%"; d.style.borderRadius = cs.borderRadius;
  ["marginTop", "marginRight", "marginBottom", "marginLeft"].forEach((k) => { if (st[k]) { d.style[k] = st[k]; st[k] = "0"; } });
  if (/%$/.test(st.width || "")) { d.style.width = st.width; st.width = "100%"; } else if (cs.display === "block") d.style.width = "fit-content";
  img.before(d); d.appendChild(img); return d;
};

/* ---------------- v138: icon style — outline · filled · two-tone, line thickness ---------------- */
const SHAPES = "path,circle,rect,ellipse,polygon,polyline,line";
/* Filled: closed shapes get a solid fill and a thin "cut-out" edge in the colour behind them (clean, like solid icon sets);
   icons made of open lines (✓ ✕ + → …) have no filled form, so they become bold instead */
const OPEN = new Set(["check", "x", "plus", "arrow", "chart", "trending", "code", "download", "wifi", "settings", "rupee", "dollar", "search", "scissors", "music", "coffee"]);
export const iconFillable = (svg) => !OPEN.has(svg.getAttribute("data-lb-icon") || "");
const behind = (svg) => {
  const w = svg.ownerDocument.defaultView;
  for (let p = svg.parentElement; p && p.nodeType === 1; p = p.parentElement) {
    const cs = w.getComputedStyle(p);
    if (cs.backgroundImage && cs.backgroundImage !== "none") return "#ffffff";
    const c = cs.backgroundColor; if (c && c !== "transparent" && !/,\s*0\)$/.test(c)) return hexOf(c) || "#ffffff";
  }
  return "#ffffff";
};
export const iconMode = (svg) => {
  const f = svg.getAttribute("fill"), fo = svg.getAttribute("fill-opacity"), m = svg.getAttribute("data-lb-ifill");
  if (m === "bold") return "fill";
  return f && f !== "none" ? (fo && +fo < 1 ? "duo" : "fill") : "line";
};
export const setIconMode = (svg, mode) => {
  const col = iconColor(svg);
  [...svg.querySelectorAll(SHAPES)].forEach((n) => { n.removeAttribute("fill"); n.removeAttribute("stroke"); n.removeAttribute("fill-opacity"); });
  svg.setAttribute("stroke-linecap", "round"); svg.setAttribute("stroke-linejoin", "round");
  const was = svg.getAttribute("data-lb-ifill"); svg.removeAttribute("data-lb-ifill"); svg.removeAttribute("fill-opacity");
  if (was === "bold" && mode !== "fill") svg.setAttribute("stroke-width", "1.8");
  if (!svg.getAttribute("stroke-width")) svg.setAttribute("stroke-width", "1.8");
  if (mode === "line") { svg.setAttribute("fill", "none"); svg.setAttribute("stroke", "currentColor"); }
  else if (mode === "duo") { svg.setAttribute("fill", "currentColor"); svg.setAttribute("fill-opacity", "0.22"); svg.setAttribute("stroke", "currentColor"); }
  else if (!iconFillable(svg)) { svg.setAttribute("fill", "none"); svg.setAttribute("stroke", "currentColor"); svg.setAttribute("stroke-width", "2.8"); svg.setAttribute("data-lb-ifill", "bold"); }
  else { svg.setAttribute("fill", "currentColor"); svg.setAttribute("stroke", behind(svg)); svg.setAttribute("stroke-width", "1.4"); svg.setAttribute("data-lb-ifill", "knock"); }
  svg.style.color = svg.style.color || col;
};
export const iconStroke = (svg) => parseFloat(svg.getAttribute("stroke-width")) || 1.8;
export const setIconStroke = (svg, v) => { svg.setAttribute("stroke-width", String(v)); [...svg.querySelectorAll(SHAPES)].forEach((n) => n.removeAttribute("stroke-width")); };
/* the round / square shape behind an icon (if there is one) */
export const bubbleOf = (svg) => {
  const b = svg.parentElement; if (!b || b.tagName === "BODY") return null;
  const r = b.getBoundingClientRect();
  return b.children.length === 1 && r.width <= 180 && r.height <= 180 ? b : null;
};
/* icon background: solid colour or gradient, shape and size */
export function IconBg({ box, onChange, keep }) {
  const [, re] = useState(0);
  const w = box.ownerDocument.defaultView, cs = w.getComputedStyle(box);
  const up = (fn) => { fn(box.style); onChange(); re((x) => x + 1); };
  const SOL = ["transparent", "#ffffff", "#efedff", "#e6f7ef", "#fff1e6", "#fde8ee", "#e8f1ff", "#16142b", "#4f46e5", "#e11d48", "#f97316", "#16a34a", "#0284c7", "#9333ea"];
  const size = Math.round(box.getBoundingClientRect().width) || 52, rad = parseFloat(cs.borderRadius) || 0;
  return (
    <div className="ibg">
      <div className="ibg-sw">{SOL.map((c) => <button key={c} type="button" title={c === "transparent" ? "No background" : c} className={c === "transparent" ? "none" : ""} style={{ background: c }} onMouseDown={keep} onClick={() => up((s) => { s.background = c; })} />)}
        <label className="ibg-pick" title="Any colour"><input type="color" value={hexOf(cs.backgroundColor) || "#efedff"} onChange={(e) => up((s) => { s.background = e.target.value; })} />+</label></div>
      <div className="ibg-sw">{GRADS.map((g) => <button key={g} type="button" style={{ background: g }} onMouseDown={keep} onClick={() => up((s) => { s.background = g; })} />)}</div>
      <details className="gm-more"><summary>🎨 Your own gradient</summary><GradMaker compact keep={keep} value={box.style.backgroundImage || box.style.background} onApply={(g) => up((s) => { s.background = g; })} /></details>
      <div className="ibg-row"><span>Shape</span>{[["Square", "0px"], ["Soft", "14px"], ["Circle", "50%"]].map(([l, v]) => <button key={l} type="button" className={(v === "50%" ? rad >= size / 2 - 1 : Math.abs(rad - parseFloat(v)) < 1) ? "on" : ""} onMouseDown={keep} onClick={() => up((s) => { s.borderRadius = v; })}>{l}</button>)}</div>
      <div className="ibg-row"><span>Size</span><input type="range" min="28" max="160" value={size} onChange={(e) => up((s) => { s.width = e.target.value + "px"; s.height = e.target.value + "px"; s.display = s.display || "grid"; s.placeItems = s.placeItems || "center"; })} /><b>{size}px</b></div>
    </div>
  );
}
