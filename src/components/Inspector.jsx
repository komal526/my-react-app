// LaunchBuilder v42 — Inspector.jsx
// Customize panel, Canva-style quick toolbar and icons
import { useState, useLayoutEffect, useRef, useEffect } from "react";
import { aiEdit, newField, uid, FORM_DEF } from "../lib.js";
import { readCfg, INL, SH, GFONTS, SYSFONTS, ensureFont, fontStack, fontName, nameOf, readImage, putAsset, hydrate, field as fieldHtml } from "./tools.js";

import { Icon, ICON_PATHS } from "./icons.jsx";
import { MenuPanel, findMenu } from "./navmenu.jsx";
import JourneyTest from "./JourneyTest.jsx";
import { GRADS, isGrad, solidBg, gradBg, imgBg, GradMaker, Overlay, BgPos, IconPicker, swapIcon, colorIcon, iconColor, iconBoxOf, iconBoxDir, setIconBoxDir, ovWrite, imgWrap, iconMode, setIconMode, iconStroke, setIconStroke, bubbleOf, IconBg, BRANDV, isBrand, brandHex, brandTip, iconFillable } from "./bgkit.jsx";
export { Icon };

/* ==================== Customize panel (Content / Style / Advanced) ==================== */
/* ================= small UI pieces ================= */
const F = ({ l, children, hint, row }) => <div className={"f" + (row ? " frow" : "")}>{l && <label>{l}</label>}{children}{hint && <p className="hint">{hint}</p>}</div>;
const G = ({ t, children, open = false }) => <details className="grp" open={open}><summary>{t}<Icon n="chevd" s={13} /></summary><div className="grp-b">{children}</div></details>;
const Seg = ({ value, opts, onChange }) => (
  <div className="sg">{opts.map(([v, l, tip]) => <button key={v} title={tip || v} className={value === v ? "on" : ""} onClick={() => onChange(value === v ? "" : v)}>{l}</button>)}</div>
);
const Toggle = ({ on, onChange, label }) => <label className="tg"><input type="checkbox" checked={!!on} onChange={(e) => onChange(e.target.checked)} /><i />{label}</label>;
const hex = (c) => { const m = (c || "").match(/\d+(\.\d+)?/g); return !m || (m[3] !== undefined && +m[3] === 0) ? "" : "#" + m.slice(0, 3).map((x) => (+x).toString(16).padStart(2, "0")).join(""); };
const unit = (v) => (/^-?\d*\.?\d+$/.test(String(v).trim()) ? v + "px" : v);
/* ===== v182: number + unit dropdown (px % vw vh rem em auto) — like Elementor/WordPress. Changing the unit converts the value
   (e.g. 450px → 90% of the box it sits in), it never just keeps the same number. Typing never turns into "9px0". ===== */
const UNITS = ["px", "%", "vw", "vh", "rem", "em", "auto"];
const KEYW = /^(auto|none|normal|initial|inherit|unset|fit-content|max-content|min-content)$/;
const splitU = (v) => {
  v = String(v == null ? "" : v).trim(); if (!v) return ["", ""];
  if (KEYW.test(v)) return ["", v];
  const m = v.match(/^(-?\d*\.?\d+)\s*([a-z%]*)$/i); return m ? [m[1], (m[2] || "").toLowerCase()] : [v, "custom"];
};
const r2 = (x) => String(Math.round(x * 100) / 100);
export function UnitBox({ value, ph, onChange, conv, units = UNITS, title, unitless = false }) {
  const [n0, u0] = splitU(value), [pn0, pu] = splitU(ph), pn = pn0 !== "" && !isNaN(parseFloat(pn0)) ? r2(parseFloat(pn0)) : pn0;
  const [n, setN] = useState(n0), [u, setU] = useState(u0 || (unitless ? "" : pu && pu !== "custom" && !KEYW.test(pu) ? pu : "px"));
  const focus = useRef(false);
  useEffect(() => { if (focus.current) return; const [a, b] = splitU(value); setN(a); if (b) setU(b); }, [value]);
  const kw = KEYW.test(u), custom = u === "custom";
  const list = [...units]; if (unitless && !list.includes("")) list.unshift(""); if (u && !list.includes(u)) list.push(u);
  return (
    <div className={"ubox" + (kw ? " kw" : "")} title={title}>
      <input inputMode="decimal" value={kw ? "" : n} disabled={kw} placeholder={kw ? u : custom ? "" : pn && !KEYW.test(pu) ? pn : pu || "–"}
        onFocus={() => { focus.current = true; }} onBlur={() => { focus.current = false; }}
        onKeyDown={(e) => { if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return; e.preventDefault(); const b = parseFloat(n !== "" ? n : pn) || 0, st = e.shiftKey ? 10 : u === "rem" || u === "em" ? 0.1 : 1, x = r2(b + (e.key === "ArrowUp" ? st : -st)); setN(x); onChange(x + (u || "")); }}
        onChange={(e) => { const t = e.target.value.replace(",", "."); setN(t);
          if (t.trim() === "") return onChange("");
          const m = t.trim().match(/^(-?\d*\.?\d+)\s*([a-z%]+)$/i);   /* typed "50%" or "2rem" directly */
          if (m) { setN(m[1]); setU(m[2].toLowerCase()); return onChange(m[1] + m[2].toLowerCase()); }
          if (KEYW.test(t.trim())) { setU(t.trim()); return onChange(t.trim()); }
          if (/^-?\d*\.?\d+$/.test(t.trim())) onChange(t.trim() + (custom ? "px" : u)); }} />
      <select value={u} onChange={(e) => { const to = e.target.value; setU(to);
        if (KEYW.test(to)) return onChange(to);
        const cur = n !== "" ? n : KEYW.test(u) ? "" : pn; if (cur === "" || cur == null) { setN(""); return; }
        const nx = conv && !KEYW.test(u) && u !== to ? conv(parseFloat(cur), u || (unitless ? "" : "px"), to) : cur; const v = nx == null || isNaN(nx) ? cur : r2(nx); setN(v); onChange(v + to); }}>
        {list.map((x) => <option key={x} value={x}>{x === "" ? "×" : x === "custom" ? "…" : x}</option>)}</select>
    </div>);
}
/* four sides (or corners) — 🔗 linked: one value for all · unlinked: each side on its own, each with its own unit */
export function SideBox({ keys, labels, get, ph, set, conv, units }) {
  const vals = keys.map((k) => get(k)), same = vals.every((v) => v === vals[0]);
  const [link, setLink] = useState(same);
  return (
    <div className={"sbox" + (link ? " linked" : "")}>
      {link ? <UnitBox value={vals[0]} ph={ph(keys[0])} conv={(x, f, t) => conv(keys[0], x, f, t)} units={units} onChange={(v) => set(Object.fromEntries(keys.map((k) => [k, v])))} />
        : <div className="sbox4">{keys.map((k, i) => <label key={k}><UnitBox value={vals[i]} ph={ph(k)} conv={(x, f, t) => conv(k, x, f, t)} units={units} onChange={(v) => set({ [k]: v })} /><span>{labels[i]}</span></label>)}</div>}
      <button type="button" className={"sbox-l" + (link ? " on" : "")} title={link ? "Linked — one value for all sides. Click to set each side on its own" : "Each side on its own. Click to link (all the same)"} onClick={() => { if (!link) { const v = vals.find((x) => x) || ""; set(Object.fromEntries(keys.map((k) => [k, v]))); } setLink(!link); }}><Icon n="link" s={13} /></button>
    </div>);
}
/* custom shadow: x, y, blur, spread, colour, opacity, inside */
const parseSh = (v) => { const m = String(v || "").match(/(inset\s+)?(-?[\d.]+)px\s+(-?[\d.]+)px\s+(-?[\d.]+)px(?:\s+(-?[\d.]+)px)?\s+(rgba?\([^)]*\)|#[0-9a-f]{3,8})/i);
  if (!m) return { x: 0, y: 10, b: 30, s: 0, c: "#000000", o: 0.18, i: false };
  const c = m[6], rg = c.match(/[\d.]+/g); return { i: !!m[1], x: +m[2], y: +m[3], b: +m[4], s: +(m[5] || 0), c: c[0] === "#" ? c.slice(0, 7) : "#" + rg.slice(0, 3).map((q) => (+q).toString(16).padStart(2, "0")).join(""), o: c[0] === "#" ? 1 : rg[3] !== undefined ? +rg[3] : 1 }; };
const shCss = ({ x, y, b, s, c, o, i }) => { const h = c.replace("#", ""), n = parseInt(h.length === 3 ? h.split("").map((q) => q + q).join("") : h, 16); return `${i ? "inset " : ""}${x}px ${y}px ${b}px ${s}px rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${o})`; };
function ShadowEd({ value, onChange }) {
  const [open, setOpen] = useState(false), v = parseSh(value), up = (o) => onChange(shCss({ ...v, ...o }));
  const Sl = ({ l, k, min, max, step = 1 }) => <label className="shd-r"><span>{l}</span><input type="range" min={min} max={max} step={step} value={v[k]} onChange={(e) => up({ [k]: +e.target.value })} /><b>{v[k]}{k === "o" ? "" : "px"}</b></label>;
  return <div className="shd">
    <button type="button" className="btn sm" onClick={() => setOpen(!open)}>{open ? "▾" : "▸"} Edit shadow values</button>
    {open && <div className="shd-b">
      {Sl({ l: "Right / left", k: "x", min: -60, max: 60 })}{Sl({ l: "Down / up", k: "y", min: -60, max: 60 })}{Sl({ l: "Blur", k: "b", min: 0, max: 120 })}{Sl({ l: "Spread", k: "s", min: -40, max: 60 })}{Sl({ l: "Strength", k: "o", min: 0, max: 1, step: 0.02 })}
      <div className="shd-f"><input type="color" value={v.c} onChange={(e) => up({ c: e.target.value })} /><label className="tg"><input type="checkbox" checked={v.i} onChange={(e) => up({ i: e.target.checked })} /><i />Inside (inset)</label><button type="button" className="ib danger" title="Remove the shadow" onClick={() => onChange("none")}><Icon n="x" s={12} /></button></div>
    </div>}
  </div>;
}
/* v182: icon inside a button — before / after / above / below the text, with size, colours (normal + hover) and spacing */
function BtnIcon({ el, changed, commit }) {
  const [, force] = useState(0), [pick, setPick] = useState(false);
  const doc = el.ownerDocument, sp = el.querySelector(":scope > [data-lb-bicon]"), sv = sp && sp.querySelector("svg");
  const cur = sv ? sv.getAttribute("data-lb-icon") || "" : "", pos = el.getAttribute("data-lb-bipos") || "before";
  const done = () => { changed(); commit(); force((x) => x + 1); };
  const ensure = (name) => {
    let s0 = el.querySelector(":scope > [data-lb-bicon]");
    if (!s0) { s0 = doc.createElement("span"); s0.setAttribute("data-lb-bicon", ""); s0.setAttribute("style", "display:inline-flex;align-items:center;justify-content:center;flex:none;line-height:0"); s0.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></svg>'; el.prepend(s0);
      if (!/flex/.test(el.style.display)) el.style.display = "inline-flex"; el.style.alignItems = "center"; el.style.justifyContent = el.style.justifyContent || "center"; if (!el.style.gap) el.style.gap = "10px"; }
    swapIcon(s0.querySelector("svg"), name); place(pos);
  };
  const place = (p) => { el.setAttribute("data-lb-bipos", p); el.style.flexDirection = p === "after" ? "row-reverse" : p === "top" ? "column" : p === "bottom" ? "column-reverse" : "row"; };
  const setV = (k, v) => { if (!sp) return; v ? sp.style.setProperty(k, v) : sp.style.removeProperty(k); };
  const size = sv ? parseFloat(sv.getAttribute("width")) || 18 : 18;
  return <div className="bic">
    <div className="bic-top">{cur ? <span className="bic-cur" dangerouslySetInnerHTML={{ __html: sv.outerHTML }} /> : <span className="bic-cur none">—</span>}
      <button type="button" className="btn sm" onClick={() => setPick(!pick)}>{cur ? "Change icon" : "+ Add an icon"}</button>
      {cur && <button type="button" className="ib danger" title="Remove the icon" onClick={() => { sp.remove(); el.removeAttribute("data-lb-bipos"); el.style.flexDirection = ""; done(); }}><Icon n="x" s={12} /></button>}</div>
    {pick && <IconPicker current={cur} onPick={(n) => { ensure(n); setPick(false); done(); }} />}
    {cur && <>
      <small className="nm-l">Where</small>
      <div className="nm-sg">{[["before", "⬅ Before text"], ["after", "After text ➡"], ["top", "⬆ Above"], ["bottom", "⬇ Below"]].map(([k, l]) => <button key={k} type="button" className={"nmc" + (pos === k ? " on" : "")} onClick={() => { place(k); done(); }}>{l}</button>)}</div>
      <label className="nm-rg"><span>Icon size</span><input type="range" min="10" max="48" value={size} onChange={(e) => { sv.setAttribute("width", e.target.value); sv.setAttribute("height", e.target.value); done(); }} /><b>{size}px</b></label>
      <label className="nm-rg"><span>Space to text</span><input type="range" min="0" max="32" value={parseFloat(el.style.gap) || 10} onChange={(e) => { el.style.gap = e.target.value + "px"; done(); }} /><b>{parseFloat(el.style.gap) || 10}px</b></label>
      <label className="nm-rg"><span>Line thickness</span><input type="range" min="1" max="3.5" step="0.25" value={iconStroke(sv)} onChange={(e) => { setIconStroke(sv, e.target.value); done(); }} /><b>{iconStroke(sv)}</b></label>
      <small className="nm-l">Style</small>
      <div className="nm-sg">{[["line", "Outline"], ["fill", "Filled"]].map(([m, l]) => <button key={m} type="button" className={"nmc" + (iconMode(sv) === m ? " on" : "")} onClick={() => { setIconMode(sv, m); done(); }}>{l}</button>)}</div>
      <label className="nm-col"><span>Icon colour</span><input type="color" value={/^#/.test(sp.style.getPropertyValue("--lb-bic")) ? sp.style.getPropertyValue("--lb-bic") : "#ffffff"} onChange={(e) => { setV("--lb-bic", e.target.value); done(); }} />{sp.style.getPropertyValue("--lb-bic") && <button type="button" title="Same as the text" onClick={() => { setV("--lb-bic", ""); done(); }}>×</button>}</label>
      <label className="nm-col"><span>Hover colour</span><input type="color" value={/^#/.test(sp.style.getPropertyValue("--lb-bich")) ? sp.style.getPropertyValue("--lb-bich") : "#ffffff"} onChange={(e) => { setV("--lb-bich", e.target.value); done(); }} />{sp.style.getPropertyValue("--lb-bich") && <button type="button" title="No hover colour" onClick={() => { setV("--lb-bich", ""); done(); }}>×</button>}</label>
      <label className="tg"><input type="checkbox" checked={el.getAttribute("data-lb-bimove") === "1"} onChange={(e) => { e.target.checked ? el.setAttribute("data-lb-bimove", "1") : el.removeAttribute("data-lb-bimove"); done(); }} /><i />Icon moves a little on hover</label>
    </>}
  </div>;
}
const ytId = (u) => (u.match(/(?:youtu\.be\/|v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/) || [])[1];
const vimeoId = (u) => (u.match(/vimeo\.com\/(?:video\/)?(\d+)/) || [])[1];

function HtmlBox({ el, A }) {
  const [v, setV] = useState(() => A.current.outer(el));
  return <><textarea className="code" rows={12} value={v} onChange={(e) => setV(e.target.value)} spellCheck={false} /><button className="btn pri sm" onClick={() => A.current.applyOuter(el, v)}>Apply code</button></>;
}
function CodeArea({ value, onApply, rows = 8, placeholder }) {
  const [v, setV] = useState(value);
  return <><textarea className="code" rows={rows} value={v} placeholder={placeholder} onChange={(e) => setV(e.target.value)} spellCheck={false} /><button className="btn pri sm" onClick={() => onApply(v)}>Apply</button></>;
}

/* ================= Easy code: Content · HTML · CSS · JavaScript for the selected element ================= */
const slugId = (t) => (t || "").toLowerCase().replace(/<[^>]+>/g, " ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 28);
const jsBlock = (js, id) => { const m = (js || "").match(new RegExp(`/\\* lb-el:${id} \\*/[\\s\\S]*?\\n([\\s\\S]*?)\\n\\}\\);\\n/\\* /lb-el:${id} \\*/`)); return m ? m[1] : ""; };
function EasyCode({ el, A, dev, changed }) {
  const a = A.current, doc = el.ownerDocument, isBody = el.tagName === "BODY";
  const [t, setT] = useState(() => { try { return localStorage.getItem("lb_code_tab") || "content"; } catch { return "content"; } });
  const pick = (k) => { setT(k); try { localStorage.setItem("lb_code_tab", k); } catch { /* ignore */ } };
  const [, force] = useState(0);
  const leaf = [...el.childNodes].every((c) => c.nodeType === 3 || c.nodeType === 8 || (c.nodeType === 1 && INL.has(c.tagName)));
  const userCls = [...el.classList].filter((c) => !/^lb-/.test(c));
  const sel = isBody ? "body" : el.id ? "#" + el.id : userCls[0] ? "." + userCls[0] : "";
  const makeId = () => { const d = doc; let b = slugId(el.textContent) || el.tagName.toLowerCase(), id = b, i = 2; while (d.getElementById(id)) id = b + "-" + i++; el.id = id; changed(); a.commit(); force((x) => x + 1); return id; };
  const copy = (v) => { try { navigator.clipboard.writeText(v); } catch { /* ignore */ } };
  const cfg = readCfg(doc), id = el.id;
  const saveJs = (code) => {
    const eid = id || makeId(); const c = readCfg(doc); let js = (c.js || "").replace(new RegExp(`\\n?/\\* lb-el:${eid} \\*/[\\s\\S]*?/\\* /lb-el:${eid} \\*/\\n?`), "\n").trim();
    if (code.trim()) js = (js ? js + "\n\n" : "") + `/* lb-el:${eid} */ document.querySelectorAll("#${eid}").forEach(function (el) {\n${code.trim()}\n});\n/* /lb-el:${eid} */`;
    let s = doc.getElementById("lb-settings"); if (!s) { s = doc.createElement("script"); s.id = "lb-settings"; s.type = "application/json"; doc.head.appendChild(s); }
    s.textContent = JSON.stringify({ ...c, js }).replace(/</g, "\\u003c"); changed(); a.commit(); force((x) => x + 1);
  };
  const tabs = [["content", "Content"], ...(isBody ? [] : [["html", "HTML"]]), ["css", "CSS"], ...(isBody ? [] : [["js", "JavaScript"]])];
  return (
    <div className="ec">
      <div className="ec-sel">{sel ? <><span>Selector</span><code onClick={() => copy(sel)} title="Click to copy">{sel}</code>{userCls.slice(sel.startsWith(".") ? 1 : 0).map((c) => <code key={c} onClick={() => copy("." + c)} title="Click to copy">.{c}</code>)}</>
        : <><span>No ID yet</span><button className="btn sm" onClick={makeId}>＋ Give it an ID</button></>}</div>
      <div className="ec-tabs">{tabs.map(([k, l]) => <button key={k} className={t === k ? "on" : ""} onClick={() => pick(k)}>{l}</button>)}</div>
      {t === "content" && (leaf && !isBody
        ? <><CodeArea key={"c" + el.getAttribute("data-lb-id")} rows={5} value={el.innerHTML.trim()} placeholder="Type the text here…" onApply={(v) => { el.innerHTML = v; changed(); a.commit(); }} /><p className="hint">This is the text on the page. You can also double-click it on the page and type.</p></>
        : <div className="ec-txt"><p className="hint">{isBody ? "The whole page" : `This box holds ${el.children.length} item${el.children.length === 1 ? "" : "s"}`} — its text:</p><div className="ec-pre">{(el.innerText || "").trim().slice(0, 900) || "(no text)"}</div><p className="hint">Click a text on the page to change just that text.</p></div>)}
      {t === "html" && <><HtmlBox key={"h" + el.getAttribute("data-lb-id")} el={el} A={A} /><p className="hint">The full code of this element. Change anything, then press Apply code.</p></>}
      {t === "css" && <><CodeArea key={"s" + dev + el.getAttribute("data-lb-id")} rows={8} value={a.css.get(el)} placeholder={`selector {\n  color: #1e40af;\n  border-radius: 16px;\n}\nselector:hover {\n  transform: translateY(-4px);\n}`} onApply={(v) => { a.css.set(el, v); changed(); a.commit(); }} />
        <p className="hint">Write <b>selector</b> for this element{sel && sel !== "body" ? <> (it means <b>{sel}</b>)</> : ""}. Works with :hover and @media too.{dev !== "desktop" ? " You're in " + dev + " view — this CSS is for every device; use @media for one device." : ""}</p></>}
      {t === "js" && <><CodeArea key={"j" + (id || "") + (cfg.js || "").length} rows={8} value={id ? jsBlock(cfg.js, id) : ""} placeholder={'// "el" is this element\nel.addEventListener("click", function () {\n  alert("Hello!");\n});'} onApply={saveJs} />
        <p className="hint">Use <b>el</b> for this element{id ? <> (<b>#{id}</b>)</> : " (an ID is added for you)"}. Runs in Preview and on the live site, not inside the editor.</p></>}
    </div>
  );
}

/* ================= Inspector ================= */
export default function Inspector({ el, A, pages = [], dev, itab, setItab, openLink }) {
  const doc = el.ownerDocument, w = doc.defaultView, cs = w.getComputedStyle(el), s = el.style, tag = el.tagName, isBody = tag === "BODY";
  const a = A.current, R = dev !== "desktop";
  const changed = () => a.changed();
  /* style get/set: desktop → inline style, tablet/mobile → responsive CSS rule */
  const get = (k) => (R ? a.resp.get(el, dev, k) : s[k]) || "";
  const set = (o) => { if (R) a.resp.set(el, dev, o); else Object.entries(o).forEach(([k, v]) => { s[k] = v; }); changed(); };
  const attrSet = (k, v, node = el) => { v === "" || v === null || v === false ? node.removeAttribute(k) : node.setAttribute(k, v === true ? "" : v); changed(); };

  /* v182: unit conversion — what the value is in px right now, then into the new unit (% = share of the box it sits in) */
  const parent = el.parentElement, pcs = parent ? w.getComputedStyle(parent) : null;
  const pBox = (k) => { if (!parent) return w.innerWidth; const ver = /height|^top|^bottom|Top$|Bottom$/i.test(k) && !/^(padding|margin)/.test(k);
    return ver ? parent.clientHeight - parseFloat(pcs.paddingTop) - parseFloat(pcs.paddingBottom) : parent.clientWidth - parseFloat(pcs.paddingLeft) - parseFloat(pcs.paddingRight); };
  const rootFs = parseFloat(w.getComputedStyle(doc.documentElement).fontSize) || 16, myFs = parseFloat(cs.fontSize) || 16, parFs = pcs ? parseFloat(pcs.fontSize) || 16 : 16;
  const toPx = (k, x, u) => u === "px" || u === "" ? x : u === "%" ? (k === "fontSize" ? x / 100 * parFs : k === "lineHeight" ? x / 100 * myFs : x / 100 * pBox(k)) : u === "vw" ? x * w.innerWidth / 100 : u === "vh" ? x * w.innerHeight / 100 : u === "rem" ? x * rootFs : u === "em" ? x * (k === "fontSize" ? parFs : myFs) : x;
  const conv = (k, x, f, t) => { if (k === "lineHeight" && f === "") x = x * myFs, f = "px"; const px = toPx(k, x, f || "px"); if (t === "px") return px; if (k === "lineHeight" && t === "") return px / myFs;
    return t === "%" ? (k === "fontSize" ? px / parFs * 100 : k === "lineHeight" ? px / myFs * 100 : px / (pBox(k) || 1) * 100) : t === "vw" ? px / w.innerWidth * 100 : t === "vh" ? px / w.innerHeight * 100 : t === "rem" ? px / rootFs : t === "em" ? px / (k === "fontSize" ? parFs : myFs) : px; };
  const U = (k, extra) => <UnitBox key={k + dev + (el.getAttribute("data-lb-id") || "")} value={get(k)} ph={cs[k]} conv={(x, f, t) => conv(k, x, f, t)} onChange={(v) => set(v ? { [k]: v, ...(extra ? extra(v) : {}) } : { [k]: "" })} {...(k === "lineHeight" ? { unitless: true, units: ["px", "em", "rem", "%"] } : k === "fontSize" ? { units: ["px", "rem", "em", "%", "vw"] } : {})} />;
  const Num = ({ l, k }) => <F l={l}>{U(k)}</F>;
  const Txt = ({ l, k }) => <F l={l}><input value={get(k)} placeholder={cs[k] || ""} onChange={(e) => set({ [k]: e.target.value })} /></F>;
  /* v137: sizes — "90" means 90px, % / rem / auto work too; padding + border stay INSIDE the size (no spilling out of the parent) */
  const Dim = ({ l, k }) => <F l={l}>{U(k, (v) => ({ boxSizing: "border-box", ...(/width/i.test(k) && cs.display === "inline" ? { display: "inline-block" } : {}), ...(k === "width" && /%$/.test(v) ? { maxWidth: get("maxWidth") || "100%" } : {}) }))}</F>;
  const Sel = ({ l, k, o }) => <F l={l}><select value={get(k)} onChange={(e) => set({ [k]: e.target.value })}><option value="">Default</option>{o.map((x) => <option key={x}>{x}</option>)}</select></F>;
  /* v139: every colour box works the same — the swatch shows the REAL colour, "Brand" = your brand colour, ✕ = back to the template's own colour */
  const ColRow = ({ v, real, onSet, onClear, onDefault, def, clearTip = "Remove this colour — back to the template's own" }) => (
    <div className="col">
      <input type="color" title="Pick any colour — drag inside the box and on the rainbow bar" value={hex(real) || (isBrand(v) ? brandHex(doc) : "#ffffff")} onChange={(e) => onSet(e.target.value)} />
      {isBrand(v) ? <button className="col-brand" title={brandTip(doc) + " Click to turn it into a normal colour you can change."} onClick={() => onSet(brandHex(doc))}><i style={{ background: brandHex(doc) }} />Brand colour</button>
        : <input value={/^(initial|inherit|unset|transparent|none)$/.test(v || "") ? "" : v || ""} placeholder={hex(real) || "none"} onChange={(e) => onSet(e.target.value)} />}
      <button className="col-def" title={def && def.tip ? def.tip : "Default — the colour this element has when you first add it"} onClick={() => (onDefault ? onDefault() : def && def.v !== undefined ? onSet(def.v) : onClear())}>Default</button>
    </div>
  );
  /* "Default" = what a freshly added element of this kind looks like (a new button: brand colour with white text) */
  const defOf = (k) => isBtnEl ? ({ color: { v: "#ffffff", tip: "Default — white text, like a new button" }, backgroundColor: { v: BRANDV, tip: "Default — your brand colour, like a new button (" + brandHex(doc) + ")" }, borderColor: { v: BRANDV, tip: "Default — your brand colour" } })[k] : null;
  const Col = ({ l, k }) => <F l={l}>{ColRow({ v: get(k), real: cs[k], def: defOf(k), onSet: (v) => set(k === "backgroundColor" ? solidBg(v) : { [k]: v }), onClear: () => set({ [k]: "" }) })}</F>;
  const Sides = ({ l, p }) => <F l={l}><SideBox key={p + dev + (el.getAttribute("data-lb-id") || "")} keys={["Top", "Right", "Bottom", "Left"].map((x) => p + x)} labels={["Top", "Right", "Bottom", "Left"]} get={get} ph={(k) => cs[k]} set={set} conv={conv} /></F>;
  const Corners = ({ l }) => <F l={l}><SideBox key={"rad" + dev + (el.getAttribute("data-lb-id") || "")} keys={["borderTopLeftRadius", "borderTopRightRadius", "borderBottomRightRadius", "borderBottomLeftRadius"]} labels={["↖", "↗", "↘", "↙"]} get={get} ph={(k) => cs[k]} set={(o) => set({ ...o, borderRadius: "" })} conv={conv} units={["px", "%", "rem", "em"]} /></F>;

  /* ---------- context: what kind of widget is this element part of? ---------- */
  const ctx = (attr) => el.closest(`[${attr}]`);
  const video = ctx("data-lb-video"), map = ctx("data-lb-map"), embed = ctx("data-lb-embed"), html = ctx("data-lb-html"), form = el.closest("form");
  const calSlot = el.closest("[data-lb-calendar]"), formSlot = el.closest("[data-lb-formslot]"), booking = calSlot && calSlot.getAttribute("data-lb-calendar") ? null : ctx("data-lb-booking"), countdown = ctx("data-lb-countdown"), counter = el.hasAttribute("data-lb-count") ? el : null, slider = ctx("data-lb-slider"), tabs = ctx("data-lb-tabs");
  const popup = ctx("data-lb-popup"), gallery = ctx("data-lb-gallery"), wa = ctx("data-lb-wa"), prog = el.querySelector && (el.hasAttribute("data-lb-progress") ? el : null);
  const isSvgEl = tag.toLowerCase() === "svg", ibox = iconBoxOf(el);
  const isBtnEl = tag === "BUTTON" || (tag === "A" && /background|padding/.test(el.getAttribute("style") || ""));
  /* v143: remember how this element looks BEFORE you change it — "Default style" brings that back (saved only in the editor, removed when published) */
  if (!el.hasAttribute("data-lb-orig") && tag !== "BODY") { const st0 = el.getAttribute("style") || ""; if (st0.length < 20000) el.setAttribute("data-lb-orig", st0 || " "); }
  const resetStyle = () => {
    const id = el.getAttribute("data-lb-id");
    if (isBtnEl && tag === "A" && !/padding/.test(el.getAttribute("data-lb-orig") || "")) el.setAttribute("style", "display:inline-block;padding:14px 26px;border-radius:10px;font-weight:600;text-decoration:none;background:" + BRANDV + ";color:#fff");
    else { const o0 = (el.getAttribute("data-lb-orig") || "").trim(); o0 ? el.setAttribute("style", o0) : el.removeAttribute("style"); }
    if (!/--lb-ov/.test(el.getAttribute("style") || "")) el.removeAttribute("data-lb-ov");
    if (id && a.resp) { const j = a.resp.data(); ["tablet", "mobile"].forEach((dv) => { const o1 = (j[dv] || {})[id]; if (o1) a.resp.set(el, dv, Object.fromEntries(Object.keys(o1).map((k) => [k, ""]))); }); }
    changed(); a.commit();
  };
  const leaf = !/^(IMG|IFRAME|INPUT|TEXTAREA|SELECT|HR|BODY|SVG|VIDEO|AUDIO|CANVAS)$/.test(tag) && [...el.childNodes].every((c) => c.nodeType === 3 || c.nodeType === 8 || (c.nodeType === 1 && INL.has(c.tagName)));

  /* ---------- LINK ---------- */
  const isA = tag === "A";
  const url = (isA ? el.getAttribute("href") : el.getAttribute("data-href")) || "", tgt = (isA ? el.getAttribute("target") : el.getAttribute("data-target")) || "";
  const pop = el.getAttribute("data-lb-open") || "";
  const setLink = (u, t = tgt) => {
    el.removeAttribute("data-lb-open");
    if (isA) { u ? el.setAttribute("href", u) : el.removeAttribute("href"); t ? el.setAttribute("target", t) : el.removeAttribute("target"); t ? el.setAttribute("rel", "noopener") : el.removeAttribute("rel"); }
    else if (u) { el.setAttribute("data-href", u); t ? el.setAttribute("data-target", t) : el.removeAttribute("data-target"); el.setAttribute("onclick", "var d=this.dataset;d.target==='_blank'?window.open(d.href,'_blank'):location.href=d.href"); el.style.cursor = "pointer"; }
    else { ["data-href", "data-target", "onclick"].forEach((x) => el.removeAttribute(x)); el.style.cursor = ""; }
    changed();
  };
  const setPopupLink = (id) => { setLink(isA ? "#" : "", ""); id ? el.setAttribute("data-lb-open", id) : el.removeAttribute("data-lb-open"); changed(); };
  const fileOf = (u) => u.split("#")[0];
  const kind = pop ? "popup" : !url ? "" : url.startsWith("#") ? "section" : url.startsWith("mailto:") ? "email" : url.startsWith("tel:") ? "phone" : /wa\.me|whatsapp/.test(url) ? "whatsapp" : pages.some((p) => p.file === fileOf(url)) ? "page" : "url";
  const [lkind, setLkind] = useState(kind);
  const pcs0 = el.parentElement ? w.getComputedStyle(el.parentElement) : null;
  const inRow = !!pcs0 && /flex/.test(pcs0.display) && pcs0.flexDirection.startsWith("row") && tag !== "BODY";
  const hasKids = [...el.children].filter((c) => !/^(BR|SCRIPT|STYLE)$/.test(c.tagName)).length > 1 && !/^(P|H[1-6]|A|BUTTON|SPAN|LI|SVG|IMG)$/i.test(tag);
  const [bSide, setBSide] = useState("all");
  const sections = a.sections();
  const popups = [...doc.querySelectorAll("[data-lb-popup][id]")].map((p) => p.id);
  const otherIds = kind === "page" ? a.idsOf(fileOf(url)) : [];

  /* ---------- VIDEO ---------- */
  const vcfg = video ? JSON.parse(video.getAttribute("data-lb-vcfg") || "{}") : {};
  const buildVideo = (c) => {
    const o = { ratio: "56.25", ...vcfg, ...c };
    video.setAttribute("data-lb-vcfg", JSON.stringify(o)); video.style.paddingTop = o.ratio + "%";
    let inner = "";
    if (o.type === "youtube" && ytId(o.src || "")) {
      const id = ytId(o.src), q = new URLSearchParams({ rel: "0", modestbranding: "1" });
      if (o.autoplay) { q.set("autoplay", "1"); q.set("mute", "1"); } else if (o.muted) q.set("mute", "1");
      if (o.loop) { q.set("loop", "1"); q.set("playlist", id); } if (o.controls === false) q.set("controls", "0"); if (o.start) q.set("start", String(parseInt(o.start) || 0));
      inner = `<iframe src="https://www.youtube.com/embed/${id}?${q}" title="Video" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe>`;
    } else if (o.type === "vimeo" && vimeoId(o.src || "")) {
      const q = new URLSearchParams({ dnt: "1" }); if (o.autoplay) { q.set("autoplay", "1"); q.set("muted", "1"); } if (o.loop) q.set("loop", "1"); if (o.controls === false) q.set("controls", "0");
      inner = `<iframe src="https://player.vimeo.com/video/${vimeoId(o.src)}?${q}" title="Video" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe>`;
    } else if ((o.type === "file" && o.src) || (o.type === "upload" && o.asset)) {
      const at = [o.controls !== false && "controls", o.autoplay && "autoplay", (o.muted || o.autoplay) && "muted", o.loop && "loop", "playsinline"].filter(Boolean).join(" ");
      inner = `<video ${o.type === "upload" ? `data-lb-asset="${o.asset}"` : `src="${o.src.replace(/"/g, "&quot;")}"`} ${at}${o.poster ? ` poster="${o.poster}"` : ""} preload="metadata" style="position:absolute;inset:0;width:100%;height:100%;object-fit:${o.fit || "cover"};background:#000"></video>`;
    } else inner = `<div data-lb-vph style="position:absolute;inset:0;display:grid;place-items:center;color:#cfcaff;font:600 15px system-ui,sans-serif;text-align:center;padding:20px">▶<br>Add a YouTube / Vimeo link or upload a video</div>`;
    video.innerHTML = inner; hydrate(doc); a.select(video); changed();
  };
  const [vBusy, setVBusy] = useState(false);
  const uploadVideo = async (f) => {
    if (!f) return; if (!/^video\//.test(f.type)) return alert("Please choose a video file (mp4, webm, mov).");
    setVBusy(true); try { const id = await putAsset(f); buildVideo({ type: "upload", asset: id, fileName: f.name, src: "" }); } catch { alert("Couldn't store this video in the browser. Try a smaller file or use a YouTube link."); } setVBusy(false);
  };

  /* ---------- FORM ---------- */
  const fields = form ? [...form.querySelectorAll("input,textarea,select")].filter((x) => !/^(submit|button|hidden|reset)$/.test(x.type)) : [];
  const labelText = (x) => { const l = x.closest("label"); if (!l) return x.placeholder || x.name || ""; return [...l.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").replace(/\*/g, "").trim(); };
  const setLabel = (x, v) => { const l = x.closest("label"); if (!l) { x.placeholder = v; return changed(); } const tn = [...l.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim()); const txt = v + (x.required && x.type !== "checkbox" ? " *" : ""); tn ? (tn.textContent = txt) : l.insertBefore(doc.createTextNode(txt), l.firstChild); changed(); };
  const setReq = (x, on) => { x.required = on; on ? x.setAttribute("required", "") : x.removeAttribute("required"); setLabel(x, labelText(x)); };
  const subBtn = form && form.querySelector("[type=submit],button:not([type])");
  const addField = (t) => {
    const n = ({ text: "Text", email: "Email", tel: "Phone", number: "Number", date: "Date", textarea: "Message", select: "Choose one", checkbox: "I agree" })[t];
    const tpl = doc.createElement("template"); tpl.innerHTML = fieldHtml(n, n.toLowerCase().replace(/\W+/g, "_"), t, t !== "checkbox");
    const node = tpl.content.firstElementChild, anchor = subBtn && [...form.children].find((c) => c === subBtn || c.contains(subBtn));
    anchor ? anchor.before(node) : form.appendChild(node); changed();
  };
  const fieldBox = (x) => x.closest("label") && form.contains(x.closest("label")) ? x.closest("label") : x;
  const moveField = (x, d) => { const b = fieldBox(x), sib = d < 0 ? b.previousElementSibling : b.nextElementSibling; if (sib && !sib.contains(subBtn)) { d < 0 ? sib.before(b) : sib.after(b); changed(); } };

  /* ---------- custom attributes ---------- */
  const SKIPA = /^(style|class|id|draggable|contenteditable|data-lb-.*|onclick|href|src|data-href|data-target|target|rel)$/;
  const attrs = [...el.attributes].filter((x) => !SKIPA.test(x.name)).map((x) => `${x.name}=${x.value}`).join("\n");
  const applyAttrs = (txt) => {
    [...el.attributes].filter((x) => !SKIPA.test(x.name)).forEach((x) => el.removeAttribute(x.name));
    txt.split("\n").map((l) => l.trim()).filter(Boolean).forEach((l) => { const i = l.indexOf("="), k = (i < 0 ? l : l.slice(0, i)).trim(), v = i < 0 ? "" : l.slice(i + 1).trim(); if (/^[a-zA-Z_:][\w:.-]*$/.test(k) && !/^on/i.test(k)) el.setAttribute(k, v); });
    changed();
  };
  const userCls = [...el.classList].filter((c) => !/^lb-(sel|hover|hide-|h-)/.test(c)).join(" ");
  const keepCls = () => [...el.classList].filter((c) => /^lb-(sel|hover|hide-|h-)/.test(c));
  const hoverFx = ([...el.classList].find((c) => /^lb-h-/.test(c)) || "").replace("lb-h-", "");
  const setHover = (v) => { [...el.classList].filter((c) => /^lb-h-/.test(c)).forEach((c) => el.classList.remove(c)); v && el.classList.add("lb-h-" + v); changed(); };

  const bgImg = (get("backgroundImage") || "").match(/url\(["']?([^"')]+)["']?\)/);
  const tabsBar = [["content", "Content", "pen"], ["style", "Style", "sparkle"], ["adv", "Advanced", "gear"]];

  return (
    <div className="insp">
      <div className="ih">
        <div className="ih-t"><b>{isBody ? "Whole page" : nameOf(el)}</b><code>{"<" + tag.toLowerCase() + ">"}{el.id ? " #" + el.id : ""}</code></div>
        <div className="ih-a">
          {!isBody && <><button className="ib" title="Move up" onClick={() => a.move(-1)}><Icon n="up" s={14} /></button><button className="ib" title="Move down" onClick={() => a.move(1)}><Icon n="down" s={14} /></button><button className="ib" title="Duplicate (Ctrl+D)" onClick={a.dup}><Icon n="copy" s={14} /></button></>}
          <button className="ib" title="Select parent (Esc)" onClick={a.parent}><Icon n="parent" s={14} /></button>
          <button className="ib" title="Copy style" onClick={() => a.copyStyle(el)}><Icon n="wand" s={14} /></button>
          <button className="ib" title="Paste style" disabled={!a.hasStyle()} onClick={() => a.pasteStyle(el)}><Icon n="sparkle" s={14} /></button>
          {!isBody && <button className="ib danger" title="Delete (Del)" onClick={a.del}><Icon n="trash" s={14} /></button>}
        </div>
      </div>
      <div className="itabs">{tabsBar.map(([k, l, ic]) => <button key={k} className={itab === k ? "on" : ""} onClick={() => setItab(k)}><Icon n={ic} s={13} />{l}</button>)}</div>
      {R && itab !== "content" && <div className="devnote"><Icon n={dev} s={13} />Styles you change now apply to <b>{dev}</b> and smaller only.</div>}

      {/* ===================== CONTENT ===================== */}
      {itab === "content" && <>
        {isBtnEl && <G t="Icon in the button" open={!!el.querySelector(":scope > [data-lb-bicon]")}><BtnIcon key={"bi" + (el.getAttribute("data-lb-id") || "")} el={el} changed={changed} commit={() => a.commit()} /></G>}
        {findMenu(el) && <G t="☰ Menu — links or menu button per device" open><MenuPanel key={"mn" + (el.getAttribute("data-lb-id") || "")} el={el} changed={changed} commit={() => a.commit()} /></G>}
        {/* v137: icons — change the icon, its colour and size · icon boxes: icon on top / left / right */}
        {isSvgEl && <G t="Icon" open>
          <IconPicker current={el.getAttribute("data-lb-icon")} onPick={(n) => { swapIcon(el, n); changed(); a.commit(); }} />
          <div className="g2">
            <F l="Colour">{ColRow({ v: isBrand(el.style.color) ? el.style.color : iconColor(el), real: iconColor(el), def: { v: BRANDV, tip: "Default — your brand colour (" + brandHex(doc) + ")" }, onSet: (v) => { colorIcon(el, v); changed(); }, onClear: () => { colorIcon(el, ""); changed(); }, clearTip: "Remove colour — the icon takes the text colour around it" })}</F>
            <F l="Size (px)"><input type="number" min="10" max="200" value={Math.round(parseFloat(el.getAttribute("width")) || el.getBoundingClientRect().width || 24)} onChange={(e) => { const n = Math.max(10, Math.min(200, +e.target.value || 24)); el.setAttribute("width", n); el.setAttribute("height", n); el.style.width = n + "px"; el.style.height = n + "px"; changed(); }} /></F>
          </div>
        <F l="Style"><Seg value={iconMode(el)} onChange={(v) => { setIconMode(el, v || "line"); changed(); a.commit(); }} opts={[["line", "Outline"], ["fill", "Filled"], ["duo", "Two-tone"]]} /></F>{!iconFillable(el) && iconMode(el) === "fill" && <p className="hint">This icon is made of lines only, so “Filled” makes it bold.</p>}
          <F l={"Line thickness " + iconStroke(el)}><input type="range" min="0.5" max="3.5" step="0.1" value={iconStroke(el)} onChange={(e) => { setIconStroke(el, e.target.value); changed(); }} /></F>
          {bubbleOf(el) && <F l="Icon background"><IconBg box={bubbleOf(el)} onChange={changed} /></F>}
        </G>}
        {ibox && <G t="Icon box layout" open>
          <F l="Where is the icon?"><Seg value={iconBoxDir(ibox)} onChange={(v) => { setIconBoxDir(ibox, v || "top"); changed(); a.commit(); }} opts={[["top", "⬆ On top"], ["left", "⬅ Left"], ["right", "➡ Right"]]} /></F>
          {ibox.bubble.tagName.toLowerCase() !== "svg" && <F l="Icon background"><div className="col"><input type="color" value={hex(ibox.bubble.style.backgroundColor || w.getComputedStyle(ibox.bubble).backgroundColor) || "#efedff"} onChange={(e) => { ibox.bubble.style.background = e.target.value; changed(); }} /><button className="ib" title="No background" onClick={() => { ibox.bubble.style.background = "transparent"; changed(); }}><Icon n="x" s={12} /></button></div></F>}
          <p className="hint">Click the icon itself to change it or its colour.</p>
        </G>}
        {video && <G t="Video" open>
          <F l="Source"><Seg value={vcfg.type || ""} onChange={(v) => buildVideo({ type: v || "youtube" })} opts={[["youtube", "YouTube"], ["vimeo", "Vimeo"], ["file", "MP4 link"], ["upload", "Upload"]]} /></F>
          {(vcfg.type || "youtube") !== "upload" ? <F l={vcfg.type === "file" ? "Video file URL (.mp4 / .webm)" : vcfg.type === "vimeo" ? "Vimeo link" : "YouTube link (watch, shorts or youtu.be)"} hint={vcfg.src && !vcfg.type ? "" : undefined}>
            <input defaultValue={vcfg.src || ""} placeholder="https://www.youtube.com/watch?v=…" onBlur={(e) => { const v = e.target.value.trim(); buildVideo({ src: v, type: vcfg.type && vcfg.type !== "upload" ? vcfg.type : vimeoId(v) ? "vimeo" : ytId(v) ? "youtube" : v ? "file" : "youtube" }); }} onKeyDown={(e) => e.key === "Enter" && e.target.blur()} />
          </F> : <F l="Video from your computer" hint="Stored in this browser and included in Export (assets folder).">
            <label className="btn up">{vBusy ? "Saving…" : vcfg.fileName ? "Replace video" : "Choose video file"}<input hidden type="file" accept="video/*" onChange={(e) => { uploadVideo(e.target.files[0]); e.target.value = ""; }} /></label>
            {vcfg.fileName && <p className="hint">Current: {vcfg.fileName}</p>}
          </F>}
          <div className="tgs">
            <Toggle on={vcfg.autoplay} label="Autoplay (muted)" onChange={(v) => buildVideo({ autoplay: v })} />
            <Toggle on={vcfg.loop} label="Loop" onChange={(v) => buildVideo({ loop: v })} />
            <Toggle on={vcfg.muted} label="Muted" onChange={(v) => buildVideo({ muted: v })} />
            <Toggle on={vcfg.controls !== false} label="Show controls" onChange={(v) => buildVideo({ controls: v })} />
          </div>
          <div className="g2">
            <F l="Shape"><select value={vcfg.ratio || "56.25"} onChange={(e) => buildVideo({ ratio: e.target.value })}><option value="56.25">16:9 wide</option><option value="177.78">9:16 reel / shorts</option><option value="75">4:3</option><option value="100">1:1 square</option><option value="42.86">21:9 cinema</option></select></F>
            {vcfg.type === "youtube" ? <F l="Start at (sec)"><input defaultValue={vcfg.start || ""} onBlur={(e) => buildVideo({ start: e.target.value })} /></F>
              : <F l="Fit"><select value={vcfg.fit || "cover"} onChange={(e) => buildVideo({ fit: e.target.value })}><option value="cover">Fill</option><option value="contain">Fit inside</option></select></F>}
          </div>
          {(vcfg.type === "file" || vcfg.type === "upload") && <F l="Poster image URL (shown before play)"><input defaultValue={vcfg.poster || ""} onBlur={(e) => buildVideo({ poster: e.target.value.trim() })} /></F>}
        </G>}

        {map && <G t="Map" open>
          <F l="Address or place"><input defaultValue={map.getAttribute("data-lb-map")} onBlur={(e) => { const v = e.target.value.trim(); if (!v) return; map.setAttribute("data-lb-map", v); const f = map.querySelector("iframe"), z = map.getAttribute("data-lb-zoom") || 14; f && f.setAttribute("src", `https://maps.google.com/maps?q=${encodeURIComponent(v)}&z=${z}&output=embed`); changed(); }} /></F>
          <div className="g2"><F l="Zoom"><input type="number" min="3" max="20" defaultValue={map.getAttribute("data-lb-zoom") || 14} onChange={(e) => { map.setAttribute("data-lb-zoom", e.target.value); const f = map.querySelector("iframe"); f && f.setAttribute("src", `https://maps.google.com/maps?q=${encodeURIComponent(map.getAttribute("data-lb-map"))}&z=${e.target.value}&output=embed`); changed(); }} /></F>
            <F l="Height"><input defaultValue={map.style.height} onChange={(e) => { map.style.height = unit(e.target.value); changed(); }} /></F></div>
        </G>}

        {embed && <G t="Embed (CRM form, calendar, any page)" open>
          <F l="Link to embed" hint="Paste the public link of your CRM form, Calendly, Typeform, Google Form…"><input defaultValue={(embed.querySelector("iframe") || {}).src || ""} placeholder="https://…" onBlur={(e) => { const v = e.target.value.trim(); if (!v) return; embed.innerHTML = `<iframe src="${v.replace(/"/g, "&quot;")}" loading="lazy" style="width:100%;height:${embed.getAttribute("data-lb-h") || 640}px;border:0;display:block" allow="clipboard-write"></iframe>`; changed(); }} /></F>
          <F l="Height (px)"><input defaultValue={embed.getAttribute("data-lb-h") || 640} onChange={(e) => { embed.setAttribute("data-lb-h", e.target.value); const f = embed.querySelector("iframe"); f && (f.style.height = unit(e.target.value)); changed(); }} /></F>
          <F l="…or paste full embed code" hint="Scripts in embed code run in Preview and on the exported site, not inside the editor."><CodeArea value={embed.querySelector("[data-lb-eph]") ? "" : embed.innerHTML} rows={5} placeholder="<iframe …></iframe> or <script …>" onApply={(v) => { embed.innerHTML = v; changed(); a.commit(); }} /></F>
        </G>}

        {html && <G t="HTML code" open><CodeArea value={html.innerHTML} rows={10} onApply={(v) => { html.innerHTML = v; a.commit(); changed(); }} /></G>}

        {form && <G t="Form & leads" open>
          {form.hasAttribute("data-lb-form-id") ? (form.closest("[data-lb-formbox]") ? <p className="hint" style={{ marginBottom: 8 }}>🔗 This form is linked to <b>Dashboard → Forms</b>. Edit it there to update it on every page (changes made here are replaced on the next update).</p>
            : <p className="hint ok" style={{ marginBottom: 8 }}>🔗 Saved in <b>Dashboard → Forms</b> as “{((a.forms || []).find((x) => x.id === form.getAttribute("data-lb-form-id")) || {}).name || form.getAttribute("data-lb-form")}”. Entries go to Leads under that form, and its automations (email, WhatsApp, Google Sheet) run. The design here stays as you made it.</p>)
            : <LinkForm form={form} a={a} changed={changed} />}
          <JourneyBtn form={form} a={a} />
          <Toggle on={form.hasAttribute("data-lb-form")} label="Save submissions to Leads" onChange={(v) => attrSet("data-lb-form", v ? form.getAttribute("data-lb-form") || "Form" : "", form)} />
          {form.hasAttribute("data-lb-form") && <>
            <F l="Form name (shown in Leads)"><input value={form.getAttribute("data-lb-form")} onChange={(e) => attrSet("data-lb-form", e.target.value || "Form", form)} /></F>
            <F l="After submit"><select value={form.getAttribute("data-lb-redirect") ? "redirect" : "message"} onChange={(e) => attrSet("data-lb-redirect", e.target.value === "redirect" ? (pages[1] || pages[0] || {}).file || "thank-you.html" : "", form)}><option value="message">Show a thank-you message</option><option value="redirect">Go to a page / URL</option></select></F>
            {form.getAttribute("data-lb-redirect") ? <F l="Redirect to">
              <select value={pages.some((p) => p.file === form.getAttribute("data-lb-redirect")) ? form.getAttribute("data-lb-redirect") : ""} onChange={(e) => e.target.value && attrSet("data-lb-redirect", e.target.value, form)}><option value="">Custom URL…</option>{pages.map((p) => <option key={p.id} value={p.file}>{p.name}</option>)}</select>
              <input value={form.getAttribute("data-lb-redirect")} onChange={(e) => attrSet("data-lb-redirect", e.target.value, form)} style={{ marginTop: 6 }} />
            </F> : <F l="Thank-you message"><input value={form.getAttribute("data-lb-success") || ""} placeholder="Thank you! We will be in touch soon." onChange={(e) => attrSet("data-lb-success", e.target.value, form)} /></F>}
            <F l="Also send to webhook / CRM URL" hint="Optional. Each submission is POSTed as JSON (Google Sheets script, Zapier, Make, Pabbly, your CRM)."><input value={form.getAttribute("data-lb-webhook") || ""} placeholder="https://hooks.your-crm.com/…" onChange={(e) => attrSet("data-lb-webhook", e.target.value.trim(), form)} /></F>
          </>}
          <div className="fl-h">Fields</div>
          {fields.map((x, i) => (
            <div key={i} className={"fl" + (x === el ? " on" : "")}>
              <div className="fl-r"><input className="fl-l" value={labelText(x)} onChange={(e) => setLabel(x, e.target.value)} />
                <button className="ib" title="Up" onClick={() => moveField(x, -1)}><Icon n="up" s={12} /></button><button className="ib" title="Down" onClick={() => moveField(x, 1)}><Icon n="down" s={12} /></button>
                <button className="ib danger" title="Remove" onClick={() => { fieldBox(x).remove(); changed(); a.commit(); }}><Icon n="x" s={12} /></button></div>
              <div className="fl-r sm">
                <select value={x.tagName === "TEXTAREA" ? "textarea" : x.tagName === "SELECT" ? "select" : x.type} onChange={(e) => { const t = e.target.value; if (x.tagName === "INPUT" && !/textarea|select/.test(t)) { x.type = t; x.setAttribute("type", t); changed(); } }} disabled={x.tagName !== "INPUT"}>
                  {["text", "email", "tel", "number", "date", "checkbox", "textarea", "select"].map((t) => <option key={t} value={t}>{t}</option>)}</select>
                <input value={x.name} placeholder="name" title="Field key saved in Leads" onChange={(e) => attrSet("name", e.target.value.replace(/\s+/g, "_"), x)} />
                <Toggle on={x.required} label="Req." onChange={(v) => setReq(x, v)} />
              </div>
              {x.tagName === "SELECT" && <input className="sm" defaultValue={[...x.options].filter((o) => o.value).map((o) => o.text).join(", ")} placeholder="Options, comma separated" onBlur={(e) => { x.innerHTML = '<option value="">Choose…</option>' + e.target.value.split(",").map((o) => o.trim()).filter(Boolean).map((o) => `<option>${o.replace(/</g, "&lt;")}</option>`).join(""); changed(); }} />}
            </div>))}
          <F l="Add field"><select value="" onChange={(e) => e.target.value && addField(e.target.value)}><option value="">＋ Choose field type…</option>{["text", "email", "tel", "number", "date", "textarea", "select", "checkbox"].map((t) => <option key={t} value={t}>{t}</option>)}</select></F>
          {subBtn && <F l="Button text"><input value={subBtn.textContent} onChange={(e) => { subBtn.textContent = e.target.value; changed(); }} /></F>}
        </G>}

        {calSlot && <G t="Calendar" open>
          {!(a.events || []).length ? <p className="hint" style={{ marginTop: 0 }}>You haven't created a calendar yet. Go to <b>Dashboard → Calendar → Create event</b>, then come back and pick it here.</p> : <>
            <F l="Which calendar?"><select value={calSlot.getAttribute("data-lb-calendar") || ""} onChange={(e) => { const ev = a.events.find((x) => x.id === e.target.value); if (!ev) return; calSlot.setAttribute("data-lb-calendar", ev.id); calSlot.removeAttribute("style"); calSlot.setAttribute("data-lb-name", "Calendar: " + ev.name); calSlot.innerHTML = a.bookingWidget(ev, a.integ); a.select(calSlot); a.commit(); }}>
              <option value="">Choose a calendar…</option>{a.events.map((x) => <option key={x.id} value={x.id}>{x.name} · {x.duration} min{x.pay && x.pay.enabled ? ` · ₹${x.pay.amount}` : ""}</option>)}</select></F>
            <p className="hint">Change availability, questions or payment in <b>Dashboard → Calendar</b> — every page using it updates automatically. Bookings appear in <b>Calendar → Meetings</b>.</p></>}
        </G>}
        {formSlot && <G t="Form" open>
          {!(a.forms || []).length ? <p className="hint" style={{ marginTop: 0 }}>No saved forms yet. Create one in <b>Dashboard → Forms</b> (with templates), then pick it here.</p> : <>
            <F l="Which form?"><select value={formSlot.getAttribute("data-lb-formslot") || ""} onChange={(e) => { const f = a.forms.find((x) => x.id === e.target.value); if (!f) return; formSlot.setAttribute("data-lb-formslot", f.id); formSlot.removeAttribute("style"); formSlot.setAttribute("data-lb-name", "Form: " + f.name); formSlot.innerHTML = a.formHtml(f, a.integ); a.select(formSlot); a.commit(); }}>
              <option value="">Choose a form…</option>{a.forms.map((x) => <option key={x.id} value={x.id}>{x.name} · {x.fields.length} fields</option>)}</select></F>
            <p className="hint">Edit fields, design, payment and automations in <b>Dashboard → Forms</b> — pages update automatically.</p></>}
        </G>}
        {booking && (() => {
          let c = {}; try { c = JSON.parse(booking.getAttribute("data-lb-booking") || "{}"); } catch { c = {}; }
          const up = (o) => { const n = { ...c, ...o }; booking.setAttribute("data-lb-booking", JSON.stringify(n)); changed(); };
          const days = c.days || [1, 2, 3, 4, 5];
          return <G t="Booking calendar" open>
            <p className="hint" style={{ marginTop: 0 }}>Visitors pick a date and time, then fill the form. Every booking lands in <b>Leads</b> with the date &amp; time.</p>
            <div className="g2"><F l="Meeting length (min)"><input type="number" min="5" step="5" value={c.duration || 30} onChange={(e) => up({ duration: +e.target.value || 30 })} /></F>
              <F l="Gap between slots (min)"><input type="number" min="5" step="5" value={c.step || 30} onChange={(e) => up({ step: +e.target.value || 30 })} /></F></div>
            <F l="Working days"><div className="bk-days">{["S", "M", "T", "W", "T", "F", "S"].map((d, i) => <button key={i} className={days.includes(i) ? "on" : ""} onClick={() => up({ days: days.includes(i) ? days.filter((x) => x !== i) : [...days, i].sort() })}>{d}</button>)}</div></F>
            <div className="g2"><F l="Day starts"><input type="time" value={c.start || "10:00"} onChange={(e) => up({ start: e.target.value })} /></F><F l="Day ends"><input type="time" value={c.end || "17:00"} onChange={(e) => up({ end: e.target.value })} /></F></div>
            <div className="g2"><F l="Bookable days ahead"><input type="number" min="1" max="365" value={c.ahead || 30} onChange={(e) => up({ ahead: +e.target.value || 30 })} /></F><F l="Time zone label"><input value={c.tz || ""} placeholder="Asia/Kolkata" onChange={(e) => up({ tz: e.target.value })} /></F></div>
            <p className="hint">Edit the title, description and form fields by clicking them on the page. The calendar becomes interactive in Preview and on the live site.</p>
          </G>;
        })()}
        {countdown && <G t="Countdown" open><F l="Ends at"><input type="datetime-local" value={countdown.getAttribute("data-lb-countdown")} onChange={(e) => attrSet("data-lb-countdown", e.target.value, countdown)} /></F></G>}
        {counter && <G t="Counter" open><div className="g2">
          <F l="Number"><input value={counter.getAttribute("data-lb-count")} onChange={(e) => { attrSet("data-lb-count", e.target.value, counter); counter.textContent = (counter.getAttribute("data-lb-prefix") || "") + Number(e.target.value || 0).toLocaleString("en-IN") + (counter.getAttribute("data-lb-suffix") || ""); }} /></F>
          <F l="Suffix"><input value={counter.getAttribute("data-lb-suffix") || ""} onChange={(e) => { attrSet("data-lb-suffix", e.target.value, counter); counter.textContent = (counter.getAttribute("data-lb-prefix") || "") + Number(counter.getAttribute("data-lb-count") || 0).toLocaleString("en-IN") + e.target.value; }} /></F>
          <F l="Prefix"><input value={counter.getAttribute("data-lb-prefix") || ""} onChange={(e) => { attrSet("data-lb-prefix", e.target.value, counter); counter.textContent = e.target.value + Number(counter.getAttribute("data-lb-count") || 0).toLocaleString("en-IN") + (counter.getAttribute("data-lb-suffix") || ""); }} /></F></div></G>}
        {prog && <G t="Progress" open><F l={`Value ${prog.getAttribute("data-lb-progress")}%`}><input type="range" min="0" max="100" value={prog.getAttribute("data-lb-progress")} onChange={(e) => { prog.setAttribute("data-lb-progress", e.target.value); prog.style.width = e.target.value + "%"; changed(); }} /></F></G>}
        {slider && <G t="Slider" open>
          <F l="Autoplay every (seconds, 0 = off)"><input type="number" min="0" value={(+slider.getAttribute("data-lb-slider") || 0) / 1000} onChange={(e) => attrSet("data-lb-slider", String((+e.target.value || 0) * 1000), slider)} /></F>
          <div className="row"><button className="btn sm" onClick={() => { const t = slider.querySelector("[data-lb-track]"), last = t && t.lastElementChild; if (last) { const c = last.cloneNode(true); a.clean(c); t.appendChild(c); a.select(c); a.commit(); } }}>＋ Add slide</button>
            <button className="btn sm" onClick={() => { const t = slider.querySelector("[data-lb-track]"); const sl = t && [...t.children].find((c) => c.contains(el)); if (sl && t.children.length > 1) { sl.remove(); a.select(slider); a.commit(); } }}>Remove this slide</button></div>
          <F l="Overlay on all slides — makes the text easy to read"><Overlay key={"sov" + slider.getAttribute("data-lb-id")} el={[...((slider.querySelector("[data-lb-track]") || {}).children || [])]} onChange={changed} /></F>
          <p className="hint">In the editor slides are shown one under another so you can edit each. In Preview they slide.</p>
        </G>}
        {tabs && <G t="Tabs" open><button className="btn sm" onClick={() => { const b = [...tabs.querySelectorAll("[data-lb-tab]")].pop(), p = [...tabs.querySelectorAll("[data-lb-pane]")].pop(); if (b && p) { const nb = b.cloneNode(true), np = p.cloneNode(true); a.clean(nb); a.clean(np); nb.textContent = "New tab"; b.after(nb); p.after(np); a.commit(); } }}>＋ Add tab</button><p className="hint">Each tab button matches the panel in the same position.</p></G>}
        {popup && <G t="Popup" open>
          <F l="Popup ID (buttons open it with Link → Open popup)"><input value={popup.id} onChange={(e) => attrSet("id", e.target.value.replace(/[^\w-]/g, "-"), popup)} /></F>
          <F l="Open automatically after (seconds)" hint="Leave empty to open only from a button."><input value={popup.getAttribute("data-lb-delay") || ""} onChange={(e) => attrSet("data-lb-delay", e.target.value, popup)} /></F>
          <div className="tgs"><Toggle on={popup.hasAttribute("data-lb-exit")} label="Open on exit intent" onChange={(v) => attrSet("data-lb-exit", v, popup)} /><Toggle on={popup.hasAttribute("data-lb-once")} label="Only once per visit" onChange={(v) => attrSet("data-lb-once", v, popup)} /></div>
        </G>}
        {gallery && <G t="Gallery" open>
          <F l="Columns"><input type="number" min="1" max="6" value={(gallery.style.gridTemplateColumns.match(/repeat\((\d+)/) || [])[1] || 3} onChange={(e) => { gallery.style.gridTemplateColumns = `repeat(${e.target.value},minmax(0,1fr))`; changed(); }} /></F>
          <label className="btn up sm">＋ Add images from computer<input hidden multiple type="file" accept="image/*" onChange={(e) => { const tplImg = gallery.querySelector("img"); [...e.target.files].forEach((f) => readImage(f, (d) => { const n = tplImg ? tplImg.cloneNode() : doc.createElement("img"); a.clean(n); n.src = d; gallery.appendChild(n); a.commit(); })); e.target.value = ""; }} /></label>
        </G>}
        {wa && <G t="WhatsApp" open>
          {(() => { const u = new URL(wa.getAttribute("href") || "https://wa.me/"), num = u.pathname.replace(/\D/g, ""), msg = u.searchParams.get("text") || ""; const upd = (n, m) => { wa.setAttribute("href", `https://wa.me/${n.replace(/\D/g, "")}${m ? "?text=" + encodeURIComponent(m) : ""}`); changed(); };
            return <><F l="Number with country code"><input value={num} placeholder="919876543210" onChange={(e) => upd(e.target.value, msg)} /></F><F l="Pre-filled message"><input value={msg} onChange={(e) => upd(num, e.target.value)} /></F></>; })()}
        </G>}

        {!isBody && !video && !map && !embed && !html && <G t="Content" open>
          {leaf && <F l="Text (HTML allowed)" hint="Tip: double-click text on the page to type directly."><textarea rows={4} value={el.innerHTML} onChange={(e) => { el.innerHTML = e.target.value; changed(); }} /></F>}
          {tag === "IMG" && <>
            <div className="imgp"><img src={el.getAttribute("src")} alt="" /></div>
            <F l="Image URL"><input value={el.getAttribute("src") && el.getAttribute("src").startsWith("data:") ? "(uploaded image)" : el.getAttribute("src") || ""} onChange={(e) => attrSet("src", e.target.value)} /></F>
            <label className="btn up sm"><Icon n="upload" s={13} /> Upload from computer<input hidden type="file" accept="image/*" onChange={(e) => { readImage(e.target.files[0], (d) => attrSet("src", d)); e.target.value = ""; }} /></label>
            <F l="Alt text (for SEO & screen readers)"><input value={el.getAttribute("alt") || ""} onChange={(e) => attrSet("alt", e.target.value)} /></F>
            <div className="g2">{Sel({ l: "Fit", k: "objectFit", o: ["cover", "contain", "fill", "none"] })}<F l="Loading"><select value={el.getAttribute("loading") || ""} onChange={(e) => attrSet("loading", e.target.value)}><option value="">Normal</option><option value="lazy">Lazy (faster page)</option></select></F></div>
          </>}
          {/^(INPUT|TEXTAREA)$/.test(tag) && <><F l="Placeholder"><input value={el.getAttribute("placeholder") || ""} onChange={(e) => attrSet("placeholder", e.target.value)} /></F></>}
          {!leaf && !/^(IMG|IFRAME|INPUT|TEXTAREA|SELECT|HR)$/.test(tag) && <p className="hint">This is a container. Drag elements into it, or open the Style tab to change its look.</p>}
        </G>}

        {!isBody && <G t="Link / navigation" open={!!url || !!pop || isA || openLink}>
          <F l="When clicked"><select value={lkind} onChange={(e) => { setLkind(e.target.value); if (!e.target.value) { setLink(""); el.removeAttribute("data-lb-open"); changed(); } }}>
            <option value="">Nothing (not a link)</option>{pages.length > 1 && <option value="page">Go to a page of this site</option>}<option value="section">Scroll to a section on this page</option>
            <option value="url">Open a web address</option><option value="email">Send an email</option><option value="phone">Call a phone number</option><option value="whatsapp">Open WhatsApp chat</option>{popups.length > 0 && <option value="popup">Open a popup</option>}</select></F>
          {lkind === "page" && <>
            <F l="Page"><select value={pages.some((p) => p.file === fileOf(url)) ? fileOf(url) : ""} onChange={(e) => setLink(e.target.value)}><option value="">Choose a page…</option>{pages.map((p) => <option key={p.id} value={p.file}>{p.name} — {p.file}</option>)}</select></F>
            {kind === "page" && <F l="…and jump to a section (optional)"><select value={url.split("#")[1] || ""} onChange={(e) => setLink(fileOf(url) + (e.target.value ? "#" + e.target.value : ""))}><option value="">Top of page</option>{otherIds.map((x) => <option key={x.id} value={x.id}>{x.label} (#{x.id})</option>)}</select></F>}
          </>}
          {lkind === "section" && <F l="Section" hint={sections.length ? "Sections without an ID get one automatically." : "No sections found. Add a Section first."}>
            <select value={url.startsWith("#") ? url.slice(1) : ""} onChange={(e) => { const v = e.target.value; if (!v) return; const sx = v.startsWith("idx:") ? sections[+v.slice(4)] : sections.find((x) => x.el.id === v); if (sx) setLink("#" + a.ensureAnchor(sx.el)); }}>
              <option value="">Choose a section…</option>{sections.map((x, i) => <option key={i} value={x.el.id || "idx:" + i}>{x.label}{x.el.id ? "  (#" + x.el.id + ")" : ""}</option>)}</select>
            {url.startsWith("#") && <p className="hint">Links to <b>{url}</b></p>}</F>}
          {lkind === "url" && <F l="Web address"><input value={url} placeholder="https://…" onChange={(e) => setLink(e.target.value)} /></F>}
          {lkind === "email" && <F l="Email address"><input value={url.replace("mailto:", "")} placeholder="you@example.com" onChange={(e) => setLink(e.target.value ? "mailto:" + e.target.value : "")} /></F>}
          {lkind === "phone" && <F l="Phone number"><input value={url.replace("tel:", "")} placeholder="+91 98765 43210" onChange={(e) => setLink(e.target.value ? "tel:" + e.target.value.replace(/[^\d+]/g, "") : "")} /></F>}
          {lkind === "whatsapp" && <F l="WhatsApp number (with country code)"><input value={(url.match(/wa\.me\/(\d+)/) || [])[1] || ""} placeholder="919876543210" onChange={(e) => setLink(e.target.value ? "https://wa.me/" + e.target.value.replace(/\D/g, "") : "", "_blank")} /></F>}
          {lkind === "popup" && <F l="Popup"><select value={pop} onChange={(e) => setPopupLink(e.target.value)}><option value="">Choose…</option>{popups.map((p) => <option key={p}>{p}</option>)}</select></F>}
          {lkind && lkind !== "popup" && lkind !== "section" && <Toggle on={tgt === "_blank"} label="Open in a new tab" onChange={(v) => setLink(url, v ? "_blank" : "")} />}
        </G>}
        {isBody && <p className="hint pad">Whole page selected. Use the Style tab for the page background, or the <b>Site</b> tab for SEO, fonts, colors and code.</p>}
      </>}

      {/* ===================== STYLE ===================== */}
      {itab === "style" && <>
        {tag !== "BODY" && <div className="btn-reset"><button className="col-def big" title={isBtnEl ? "Back to the look this button had before your changes (a new button looks like your brand-colour button). Keeps the text and link." : "Back to how this element looked before your changes — on every screen size. Keeps the text, pictures and links."} onClick={resetStyle}>↺ Default style</button><small>Undo all your style changes on this {isBtnEl ? "button" : "element"} — the content stays.</small></div>}
        <G t="Typography" open>
          <F l="Font"><select value={fontName(get("fontFamily"))} onChange={(e) => { const v = e.target.value; v && ensureFont(doc, v); set({ fontFamily: v ? fontStack(v) : "" }); }}>
            <option value="">Default (from Site)</option><optgroup label="Google fonts">{GFONTS.map((f) => <option key={f}>{f}</option>)}</optgroup><optgroup label="System">{SYSFONTS.map((f) => <option key={f} value={fontName(f)}>{fontName(f)}</option>)}</optgroup></select></F>
          <div className="g2">{Num({ l: "Size", k: "fontSize" })}{Sel({ l: "Weight", k: "fontWeight", o: ["300", "400", "500", "600", "700", "800", "900"] })}</div>
          {Col({ l: "Text color", k: "color" })}
          <F l="Align"><Seg value={get("textAlign")} onChange={(v) => set({ textAlign: v })} opts={[["left", "Left"], ["center", "Center"], ["right", "Right"], ["justify", "Justify"]]} /></F>
          <div className="g2">{Num({ l: "Line height", k: "lineHeight" })}{Num({ l: "Letter spacing", k: "letterSpacing" })}</div>
          <div className="g2">{Sel({ l: "Case", k: "textTransform", o: ["none", "uppercase", "lowercase", "capitalize"] })}{Sel({ l: "Decoration", k: "textDecoration", o: ["none", "underline", "line-through"] })}</div>
          {Sel({ l: "Style", k: "fontStyle", o: ["normal", "italic"] })}
        </G>
        <G t="Spacing" open>{Sides({ l: "Padding (inside)", p: "padding" })}{Sides({ l: "Margin (outside)", p: "margin" })}<p className="hint">Type a number and pick its unit (px, %, vw, vh, rem, em, auto). 🔗 = all sides the same · click it to set each side on its own.</p></G>
        <G t="Size"><div className="g2">{Dim({ l: "Width", k: "width" })}{Dim({ l: "Max width", k: "maxWidth" })}{Dim({ l: "Height", k: "height" })}{Dim({ l: "Min height", k: "minHeight" })}</div>
          <p className="hint">Pick the unit from the list — changing it converts the size (e.g. 450px → 90%). % is a share of the box it sits in; padding and border stay inside, so it never spills out.</p></G>
        <G t="Background" open={!!bgImg || isGrad(get("backgroundImage"))}>
          <p className="hint">Pick a colour, a gradient or a picture — the last one you pick is used.</p>
          <F l="Colour">{ColRow({ v: get("backgroundColor"), real: get("backgroundImage") && get("backgroundImage") !== "none" ? "" : cs.backgroundColor, def: { v: undefined, tip: isBtnEl ? "Default — the background of a new button (your brand colour, no picture, no overlay)" : "Default — the template's own background (no colour, gradient, picture or overlay you added)" }, onSet: (v) => { if (v) ovWrite(el, null); set(v ? solidBg(v) : { backgroundColor: "" }); }, onDefault: () => { ovWrite(el, null); set({ ...(isBtnEl ? solidBg(BRANDV) : { backgroundColor: "", backgroundImage: "" }), backgroundSize: "", backgroundPosition: "", backgroundRepeat: "", backgroundAttachment: "" }); }, onClear: () => set(get("backgroundImage") === "none" ? { backgroundColor: "", backgroundImage: "" } : { backgroundColor: "" }) })}</F>
          <F l="Gradient"><div className="grads">{GRADS.map((g) => <button key={g} className={get("backgroundImage") === g ? "on" : ""} style={{ background: g }} onClick={() => { ovWrite(el, null); set(gradBg(g)); }} />)}<button className="none" title="Remove gradient" onClick={() => set({ backgroundImage: "" })}><Icon n="x" s={12} /></button></div>
            <details className="gm-more" open={isGrad(get("backgroundImage")) && !GRADS.includes(get("backgroundImage"))}><summary>🎨 Make your own gradient</summary><GradMaker key={el.getAttribute("data-lb-id") + dev} value={get("backgroundImage")} onApply={(g) => { ovWrite(el, null); set(gradBg(g)); }} /></details></F>
          <F l="Picture"><div className="bgi-row"><input value={bgImg ? (bgImg[1].startsWith("data:") ? "(uploaded image)" : bgImg[1]) : ""} placeholder="https://… image link" onChange={(e) => set(e.target.value ? imgBg(e.target.value, get("backgroundSize")) : { backgroundImage: "" })} />
            {bgImg && <button className="ib danger" title="Remove the picture" onClick={() => { set({ backgroundImage: "" }); ovWrite(el, null); changed(); }}><Icon n="x" s={12} /></button>}</div></F>
          <label className="btn up sm"><Icon n="upload" s={13} /> {bgImg ? "Replace picture" : "Upload picture"}<input hidden type="file" accept="image/*" onChange={(e) => { readImage(e.target.files[0], (d) => set(imgBg(d, get("backgroundSize")))); e.target.value = ""; }} /></label>
          {bgImg && <>
            <F l="Overlay — makes the text easy to read"><Overlay key={"ov" + el.getAttribute("data-lb-id")} el={el} onChange={changed} /></F>
            {Sel({ l: "Picture size", k: "backgroundSize", o: ["cover", "contain", "auto", "120%", "150%"] })}
            <F l="Picture position"><BgPos value={get("backgroundPosition") || cs.backgroundPosition} size={get("backgroundSize")} onChange={(v) => set({ backgroundPosition: v })} onSize={(v) => set({ backgroundSize: v })} /></F>
            {Sel({ l: "Scroll effect", k: "backgroundAttachment", o: ["scroll", "fixed"] })}
          </>}
        </G>
        {tag === "IMG" && <G t="Overlay on the picture" open={!!imgWrap(el)}>
          <Overlay key={"iov" + el.getAttribute("data-lb-id")} el={{ read: () => imgWrap(el), write: () => imgWrap(el, true) }} onChange={() => { changed(); a.commit(); }} />
          <p className="hint">Puts a colour over the picture — choose the colour and how strong it is.</p>
        </G>}
        <G t="Border & shadow">
          <F l="Border on"><Seg value={bSide} onChange={(v) => setBSide(v || "all")} opts={[["all", "All sides"], ["Top", "Top"], ["Right", "Right"], ["Bottom", "Bottom"], ["Left", "Left"]]} /></F>
          {(() => { const B = bSide === "all" ? "border" : "border" + bSide, side = (k) => B + k;
            const setB = (o) => set(bSide === "all" ? Object.fromEntries(Object.entries(o).flatMap(([k, v]) => [[k, v], ...["Top", "Right", "Bottom", "Left"].map((x) => ["border" + x + k.slice(6), ""])])) : o);
            return <>
              <div className="g2"><F l="Width"><UnitBox key={B + "w" + dev + (el.getAttribute("data-lb-id") || "")} value={get(side("Width"))} ph={cs[bSide === "all" ? "borderTopWidth" : side("Width")]} units={["px", "rem", "em"]} conv={(x, f, t) => conv("borderWidth", x, f, t)} onChange={(v) => setB({ [side("Width")]: v, ...(v && !(get(side("Style")) || "").trim() && (cs[bSide === "all" ? "borderTopStyle" : side("Style")] === "none") ? { [side("Style")]: "solid" } : {}) })} /></F>
                <F l="Style"><select value={get(side("Style"))} onChange={(e) => setB({ [side("Style")]: e.target.value })}><option value="">Default</option>{["solid", "dashed", "dotted", "double", "groove", "none"].map((x) => <option key={x}>{x}</option>)}</select></F></div>
              <F l="Color">{ColRow({ v: get(side("Color")), real: cs[bSide === "all" ? "borderTopColor" : side("Color")], def: defOf("borderColor"), onSet: (v) => setB({ [side("Color")]: v }), onClear: () => setB({ [side("Color")]: "" }) })}</F>
            </>; })()}
          {Corners({ l: "Corner radius" })}
          <F l="Shadow"><select value={Object.keys(SH).find((k) => SH[k] === get("boxShadow")) || (get("boxShadow") ? "Custom" : "None")} onChange={(e) => e.target.value !== "Custom" && set({ boxShadow: SH[e.target.value] })}>{Object.keys(SH).map((k) => <option key={k}>{k}</option>)}<option value="Custom">Custom</option></select></F>
          <ShadowEd key={"sh" + dev + (el.getAttribute("data-lb-id") || "")} value={get("boxShadow")} onChange={(v) => set({ boxShadow: v })} />
          <F l={`Opacity ${Math.round((parseFloat(get("opacity") || cs.opacity) || 1) * 100)}%`}><input type="range" min="0" max="1" step="0.05" value={get("opacity") || cs.opacity} onChange={(e) => set({ opacity: e.target.value })} /></F>
        </G>
        {inRow && <G t="Column width" open>
          <F l="Width of this column"><div className="g2c">{U("flexBasis", (v) => ({ flexGrow: "0", flexShrink: "1", width: "", maxWidth: "" }))}</div></F>
          <div className="qcw">{[["Auto", ""], ["25%", "25%"], ["33%", "33.33%"], ["50%", "50%"], ["66%", "66.66%"], ["75%", "75%"], ["100%", "100%"]].map(([l, v]) => <button key={l} className={(get("flexBasis") || "") === v && (v || !get("flexGrow") || get("flexGrow") === "1") ? "on" : ""} onClick={() => set(v ? { flex: "", flexGrow: "0", flexShrink: "1", flexBasis: v, width: "", maxWidth: "" } : { flex: "1 1 0", flexGrow: "", flexShrink: "", flexBasis: "", minWidth: "0" })}>{l}</button>)}</div>
          <p className="hint">Auto = columns share the space equally. Columns always stay on one line and shrink to fit (they stack on phones). Set it per device with the Desktop / Tablet / Phone buttons at the top.</p>
        </G>}
        <G t="Layout" open={hasKids}>
          {hasKids && !/grid/.test(get("display") || cs.display) && <F l="Direction — how the things inside are placed"><Seg value={/flex/.test(get("display") || cs.display) ? (get("flexDirection") || cs.flexDirection) : "column-block"} onChange={(v) => v && set({ display: /flex/.test(get("display") || cs.display) ? get("display") || "" : "flex", flexDirection: v, ...(/flex/.test(cs.display) ? {} : { flexWrap: "nowrap", gap: get("gap") || "16px" }) })} opts={[["row", "→ Side by side"], ["column", "↓ Top to bottom"], ["row-reverse", "← Reverse"], ["column-reverse", "↑ Reverse"]]} /></F>}
          <F l="Display"><Seg value={get("display")} onChange={(v) => set({ display: v })} opts={[["block", "Block"], ["flex", "Flex"], ["grid", "Grid"], ["inline-block", "Inline"], ["none", "Hide"]]} /></F>
          {/flex/.test(get("display") || cs.display) && <>
            <F l="Direction"><Seg value={get("flexDirection")} onChange={(v) => set({ flexDirection: v })} opts={[["row", "Row →"], ["column", "Column ↓"], ["row-reverse", "← Row"], ["column-reverse", "↑ Col"]]} /></F>
            <div className="g2">{Sel({ l: "Justify", k: "justifyContent", o: ["flex-start", "center", "flex-end", "space-between", "space-around", "space-evenly"] })}{Sel({ l: "Align", k: "alignItems", o: ["stretch", "flex-start", "center", "flex-end", "baseline"] })}</div>
            <div className="g2">{Sel({ l: "Wrap", k: "flexWrap", o: ["nowrap", "wrap"] })}{Num({ l: "Gap", k: "gap" })}</div>
          </>}
          {/grid/.test(get("display") || cs.display) && <div className="g2">{Txt({ l: "Columns", k: "gridTemplateColumns" })}{Num({ l: "Gap", k: "gap" })}</div>}
          {el.parentElement && /flex/.test(w.getComputedStyle(el.parentElement).display) && <div className="g2">{Txt({ l: "Flex (grow shrink basis)", k: "flex" })}{Sel({ l: "Align self", k: "alignSelf", o: ["auto", "flex-start", "center", "flex-end", "stretch"] })}</div>}
          <div className="g2">{Sel({ l: "Position", k: "position", o: ["static", "relative", "absolute", "fixed", "sticky"] })}{Txt({ l: "Z-index", k: "zIndex" })}</div>
          {/absolute|fixed|sticky|relative/.test(get("position")) && <div className="g2">{Num({ l: "Top", k: "top" })}{Num({ l: "Right", k: "right" })}{Num({ l: "Bottom", k: "bottom" })}{Num({ l: "Left", k: "left" })}</div>}
          {Sel({ l: "Overflow", k: "overflow", o: ["visible", "hidden", "auto"] })}
        </G>
      </>}

      {/* ===================== ADVANCED ===================== */}
      {itab === "adv" && <>
        <G t="Easy code — content, HTML, CSS, JavaScript" open><EasyCode el={el} A={A} dev={dev} changed={changed} /></G>
        <G t="Identity">
          {!isBody && <F l="Layer name (shown in Layers)"><input value={el.getAttribute("data-lb-name") || ""} placeholder={nameOf(el)} onChange={(e) => attrSet("data-lb-name", e.target.value)} /></F>}
          <F l="Element ID" hint={el.id ? <>Link to it with <b>#{el.id}</b> (same page) or <b>page.html#{el.id}</b>.</> : "Give a unique ID so menus/buttons can scroll here."}>
            <input value={el.getAttribute("id") || ""} placeholder="e.g. pricing" onChange={(e) => attrSet("id", e.target.value.replace(/\s+/g, "-").replace(/[^\w-]/g, ""))} /></F>
          <F l="CSS classes" hint="Space separated. Style them in Site → Custom CSS."><input value={userCls} placeholder="my-class another" onChange={(e) => { const k = keepCls(); el.className = (e.target.value + " " + k.join(" ")).trim(); changed(); }} /></F>
          <F l="Custom attributes" hint="One per line: name=value (e.g. aria-label=Menu, data-id=7)"><CodeArea value={attrs} rows={3} onApply={applyAttrs} /></F>
        </G>
        {!isBody && <G t="Motion effects">
          <div className="g2"><F l="Entrance animation"><select value={el.getAttribute("data-lb-anim") || ""} onChange={(e) => attrSet("data-lb-anim", e.target.value)}><option value="">None</option><option value="fade-up">Fade up</option><option value="fade-down">Fade down</option><option value="fade-left">Slide from left</option><option value="fade-right">Slide from right</option><option value="zoom">Zoom in</option><option value="flip">Flip</option></select></F>
            <F l="Delay (ms)"><input value={el.getAttribute("data-lb-delay") || ""} placeholder="0" onChange={(e) => attrSet("data-lb-delay", e.target.value.replace(/\D/g, ""))} /></F></div>
          <F l="Hover effect"><select value={hoverFx} onChange={(e) => setHover(e.target.value)}><option value="">None</option><option value="lift">Lift</option><option value="grow">Grow</option><option value="glow">Glow</option><option value="dim">Dim</option><option value="tilt">Tilt</option></select></F>
          <p className="hint">Animations play in Preview and on the live site.</p>
        </G>}
        {!isBody && <G t="Responsive visibility" open>
          <div className="tgs">{[["d", "desktop", "Hide on desktop"], ["t", "tablet", "Hide on tablet"], ["m", "mobile", "Hide on mobile"]].map(([k, ic, l]) => <Toggle key={k} on={el.classList.contains("lb-hide-" + k)} label={<><Icon n={ic} s={12} /> {l}</>} onChange={(v) => { el.classList.toggle("lb-hide-" + k, v); changed(); }} />)}</div>
          <p className="hint">Hidden elements look faded in the editor.</p>
        </G>}
      </>}
    </div>
  );
}

/* ==================== Canva-style floating toolbar ==================== */
/* ================= Canva-style floating toolbar =================
   A contextual bar above the selected element (changes for text / image / button / video / box)
   and a small action bar below it (lock, duplicate, delete, more). */

const PRESETS = ["#000000", "#ffffff", "#16142b", "#5f5b7d", "#e11d48", "#f97316", "#f59e0b", "#16a34a", "#0d9488", "#0284c7", "#4f46e5", "#9333ea", "#db2777", "#f3f4f6"];
const ANIMS = [["", "None"], ["fade-up", "Rise"], ["fade-down", "Drop"], ["fade-left", "Slide right"], ["fade-right", "Slide left"], ["zoom", "Pop"], ["flip", "Flip"]];
const FROM = { "fade-up": "translateY(34px)", "fade-down": "translateY(-34px)", "fade-left": "translateX(-44px)", "fade-right": "translateX(44px)", zoom: "scale(.9)", flip: "perspective(800px) rotateX(18deg)" };
const TEXTY = /^(H1|H2|H3|H4|H5|H6|P|SPAN|LI|A|B|STRONG|EM|I|LABEL|BLOCKQUOTE|SUMMARY|BUTTON|SMALL|FIGCAPTION|TD|TH|DT|DD)$/;

/* colors already used on the page = "Document colors" */
const docColors = (doc) => {
  const seen = new Map(), w = doc.defaultView;
  [...doc.body.querySelectorAll("*")].slice(0, 400).forEach((n) => {
    const s = w.getComputedStyle(n);
    [s.color, s.backgroundColor].forEach((c) => { const h = hex(c); if (h) seen.set(h, (seen.get(h) || 0) + 1); });
  });
  return [...seen.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map((x) => x[0]);
};

export function QuickBar({ el, A, ifr, wrapEl, sc, posRef, editing, onOpen }) {
  const top = useRef(), bot = useRef(), rz = useRef(), rzs = useRef(), [pop, setPop] = useState(""), [more, setMore] = useState(false);
  /* the tool strip can be folded away to a small button (remembered) */
  const [fold, setFold0] = useState(() => { try { return localStorage.getItem("lb_qb_fold") === "1"; } catch { return false; } });
  const setFold = (v) => { setFold0(v); setPop(""); try { localStorage.setItem("lb_qb_fold", v ? "1" : "0"); } catch { /* ignore */ } requestAnimationFrame(() => requestAnimationFrame(place)); };
  const [aiQ, setAiQ] = useState(""), [aiBusy, setAiBusy] = useState(false), [aiErr, setAiErr] = useState("");
  const a = A.current, doc = el.ownerDocument, w = doc.defaultView, cs = w.getComputedStyle(el), tag = el.tagName;
  const st = (k) => a.getStyle(el, k) || "";
  const set = (o) => a.setStyle(el, o);
  const locked = el.hasAttribute("data-lb-lock");

  /* what is it? */
  const video = el.closest("[data-lb-video]");
  const isImg = tag === "IMG", isBtn = (tag === "A" && /background/.test(el.getAttribute("style") || "")) || tag === "BUTTON";
  const leaf = [...el.childNodes].every((c) => c.nodeType === 3 || c.nodeType === 8 || (c.nodeType === 1 && INL.has(c.tagName)));
  const isText = !isImg && !video && leaf && (TEXTY.test(tag) || (tag === "DIV" && el.textContent.trim()));
  const isIcon = tag.toLowerCase() === "svg", ibox = iconBoxOf(el), hasPic = /url\(/.test(st("backgroundImage") || cs.backgroundImage || "");
  const kind = video ? "video" : isIcon ? "icon" : isImg ? "image" : isBtn ? "button" : isText ? "text" : "box";

  /* keep the bars glued to the element (also called when the page scrolls) */
  const place = () => {
    const t = top.current; if (!t || !ifr || !wrapEl || !el.isConnected) return;
    const fr = ifr.getBoundingClientRect(), wr = wrapEl.getBoundingClientRect(), r = el.getBoundingClientRect();
    const x = fr.left - wr.left + r.left * sc, y = fr.top - wr.top + r.top * sc, wd = r.width * sc, h = r.height * sc, W = wrapEl.clientWidth, H = wrapEl.clientHeight;
    const off = y + h < 0 || y > H;
    t.style.display = off ? "none" : "";
    if (off) return;
    const cx = x + wd / 2, tw = t.offsetWidth;
    if (rz.current) { rz.current.style.left = Math.min(W - 12, x + wd - 8) + "px"; rz.current.style.top = Math.min(H - 12, y + h - 8) + "px"; }
    if (rzs.current) { rzs.current.style.left = Math.min(W - 8, x + wd - 4) + "px"; rzs.current.style.top = (y + h / 2 - 11) + "px"; }
    /* v182: ONE bar — above the element with a clear gap; no room above → below it; never on top of the element's text */
    t.style.left = Math.max(8, Math.min(W - tw - 8, cx - tw / 2)) + "px";
    const th = t.offsetHeight, above = y - th - 18, below = y + h + 18;
    t.style.top = (above >= 6 ? above : below + th < H - 6 ? below : Math.max(6, Math.min(H - th - 6, y + 10))) + "px";
    /* pop-ups: open upward when there's no room below, and never leave the canvas */
    const pw = t.querySelector(".qb-popwrap");
    if (pw) {
      pw.classList.remove("up"); pw.style.left = "0px";
      const pr = pw.getBoundingClientRect(), roomUp = t.getBoundingClientRect().top - wr.top - 12;
      if (pr.bottom > wr.bottom - 8 && roomUp > wr.bottom - t.getBoundingClientRect().bottom) pw.classList.add("up");
      const p2 = pw.getBoundingClientRect();
      pw.style.maxHeight = Math.max(160, pw.classList.contains("up") ? roomUp : wr.bottom - p2.top - 10) + "px";
      if (p2.right > wr.right - 8) pw.style.left = Math.round(wr.right - 8 - p2.right) + "px";
    }
    /* the ••• menu: opens where there is room (down or up), stays inside the canvas, always on top of the bar */
    const mm = t.querySelector(".qb-more");
    if (mm) { mm.classList.remove("up"); mm.style.maxHeight = ""; const tr = t.getBoundingClientRect(), mr = mm.getBoundingClientRect(), roomDn = wr.bottom - tr.bottom - 10, roomUp = tr.top - wr.top - 10;
      if (mr.height > roomDn && roomUp > roomDn) { mm.classList.add("up"); mm.style.maxHeight = roomUp + "px"; } else mm.style.maxHeight = Math.max(140, roomDn) + "px"; }
  };
  useLayoutEffect(() => { posRef.current = place; place(); return () => { posRef.current = null; }; });

  const keep = (e) => e.preventDefault(); // don't steal focus from text being edited
  /* Canva-style resize: drag the round handle at the corner */
  const sect = a.sectionish(el), RZ = useRef(null);
  const rzDown = (e, side = false) => {
    e.preventDefault(); e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId);
    const r = el.getBoundingClientRect(); RZ.current = { x: e.clientX, y: e.clientY, w: r.width, h: r.height, o: null, side, fs: parseFloat(cs.fontSize) || 16, t: e.currentTarget };
  };
  const rzMove = (e) => {
    const R0 = RZ.current; if (!R0) return;
    const nw = Math.max(24, Math.round(R0.w + (e.clientX - R0.x) / sc)), nh = Math.max(16, Math.round(R0.h + (e.clientY - R0.y) / sc));
    /* text: corner = bigger / smaller text (like Canva), side bar = only the width. Sizes stay responsive (smaller on phones). */
    const fsz = Math.max(8, Math.round(R0.fs * nw / R0.w)), rf = (n) => `clamp(${Math.max(8, Math.round(n * 0.62))}px, ${(n / 12.8 * 1.3).toFixed(2)}vw, ${n}px)`;
    const o = sect ? { minHeight: nh + "px" } : R0.side ? { width: nw + "px", maxWidth: "100%" } : isImg ? { width: nw + "px", height: "auto", maxWidth: "100%" } : isText ? { fontSize: a.dev() === "desktop" ? rf(fsz) : fsz + "px", width: Math.round(nw) + "px", maxWidth: "100%" } : { width: nw + "px", maxWidth: "100%", minHeight: nh + "px" };
    Object.entries(o).forEach(([k, v]) => el.style.setProperty(k.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase()), v, "important"));
    R0.o = o; R0.label = sect ? `height ${nh}` : R0.side || isImg ? `width ${nw}` : isText ? `text ${fsz}px` : `${nw} × ${nh}`; R0.t.setAttribute("data-size", R0.label); place();
  };
  const rzUp = () => {
    const R0 = RZ.current; RZ.current = null; if (!R0 || !R0.o) return; R0.t.removeAttribute("data-size");
    Object.keys(R0.o).forEach((k) => el.style.removeProperty(k.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase())));
    a.setStyle(el, R0.o); a.commit(); requestAnimationFrame(place);
  };
  const B = ({ ic, label, on, onClick, title, cls = "" }) => (
    <button className={"qb-b" + (on ? " on" : "") + " " + cls} title={title || label} onMouseDown={keep} onClick={onClick}>{ic && <Icon n={ic} s={15} />}{label && <span>{label}</span>}</button>
  );
  const P = (name, ic, label, title) => <B ic={ic} label={label} title={title || label} on={pop === name} onClick={() => setPop(pop === name ? "" : name)} />;
  const Dot = ({ k, title }) => { const c = (k === "backgroundColor" && /gradient|url/.test(cs.backgroundImage || "") ? "" : hex(cs[k])) || (k === "backgroundColor" ? "" : "#000000"); return <button className={"qb-dot" + (pop === k ? " on" : "")} title={title} onMouseDown={keep} onClick={() => setPop(pop === k ? "" : k)}><i style={{ background: c || "repeating-conic-gradient(#ddd 0 25%,#fff 0 50%) 0 0/8px 8px" }} /></button>; };
  const sep = <span className="qb-sep" />;

  /* text actions */
  const exec = (cmd, style) => { if (editing) { doc.execCommand(cmd); a.changed(); } else set(style()); };
  const fsize = parseFloat(st("fontSize") || cs.fontSize) || 16;
  const align = st("textAlign") || cs.textAlign, nextAlign = { left: "center", start: "center", center: "right", right: "justify", justify: "left" }[align] || "center";
  const flipped = /scaleX\(-1\)/.test(st("transform"));
  const play = (v) => { if (!v || !el.animate) return; el.animate([{ opacity: 0, transform: FROM[v] }, { opacity: 1, transform: "none" }], { duration: 700, easing: "cubic-bezier(.2,.7,.2,1)" }); };

  const color = (k) => {
    const cur = hex(cs[k]) || hex(st(k)), dc = docColors(doc);
    /* v137: a fill colour replaces any gradient / picture — the last thing you pick wins */
    const apply = (v) => { if (k === "backgroundColor") ovWrite(el, null); set(k === "backgroundColor" ? (v === "transparent" ? { backgroundColor: "transparent", backgroundImage: "none" } : solidBg(v)) : { [k]: v }); };
    return <div className="qb-pop">
      <b>{k === "color" ? "Text color" : k === "borderColor" ? "Border color" : "Fill color"}</b>
      <div className="qb-sw"><label className="qb-pick" title="Pick any colour"><input type="color" value={cur || "#ffffff"} onChange={(e) => apply(e.target.value)} />+</label>
        <button title={brandTip(doc)} className={"qb-c qb-brand" + (isBrand(st(k)) ? " on" : "")} style={{ background: brandHex(doc) }} onMouseDown={keep} onClick={() => apply(BRANDV)}><em>B</em></button>
        {kind === "button" && k !== "borderColor" && <button className="qb-def" title={k === "color" ? "Default — white text, like a new button" : "Default — like a new button: brand colour, no picture, no overlay"} onMouseDown={keep} onClick={() => (k === "color" ? apply("#ffffff") : (ovWrite(el, null), set({ ...solidBg(BRANDV), backgroundSize: "", backgroundPosition: "", backgroundRepeat: "" })))}>Default</button>}
        {k !== "color" && <button title="No colour (see-through)" className="qb-c none" onMouseDown={keep} onClick={() => apply(k === "backgroundColor" ? "transparent" : "")} />}<button title="Reset — back to the template's own colour" className="qb-c qb-reset" onMouseDown={keep} onClick={() => set(k === "backgroundColor" ? { backgroundColor: "", backgroundImage: "" } : { [k]: "" })}>↺</button></div>
      <p className="qb-leg"><b>+</b> any colour · <b>B</b> brand colour{kind === "button" && k !== "borderColor" ? " · Default = like a new button" : ""}{k !== "color" ? " · ⃠ none" : ""} · <b>↺</b> template's own</p>
      {dc.length > 0 && <><small>Document colors</small><div className="qb-sw">{dc.map((c) => <button key={c} title={c} className={"qb-c" + (c === cur ? " on" : "")} style={{ background: c }} onMouseDown={keep} onClick={() => apply(c)} />)}</div></>}
      <small>Default colors</small><div className="qb-sw">{PRESETS.map((c) => <button key={c} title={c} className={"qb-c" + (c === cur ? " on" : "")} style={{ background: c }} onMouseDown={keep} onClick={() => apply(c)} />)}</div>
      {k === "backgroundColor" && <><small>Gradients</small><div className="qb-sw">{GRADS.map((g) => <button key={g} className={"qb-c" + (st("backgroundImage") === g ? " on" : "")} style={{ background: g }} onMouseDown={keep} onClick={() => { ovWrite(el, null); set(gradBg(g)); }} />)}<button title="Remove gradient" className="qb-c none" onMouseDown={keep} onClick={() => set({ backgroundImage: "" })} /></div>
        <small>Your own gradient</small><GradMaker compact keep={keep} key={el.getAttribute("data-lb-id")} value={st("backgroundImage")} onApply={(g) => { ovWrite(el, null); set(gradBg(g)); }} />
        {hasPic && <><small>Picture</small><div className="qb-chips"><button onMouseDown={keep} onClick={() => setPop("overlay")}>🌓 Overlay</button><button onMouseDown={keep} onClick={() => { set({ backgroundImage: "" }); ovWrite(el, null); a.changed(); }}>✕ Remove picture</button></div></>}</>}
    </div>;
  };
  const slider = (title, k, min, max, unit, chips) => {
    const v = parseFloat(st(k) || cs[k]) || 0;
    return <div className="qb-pop"><b>{title}</b>
      <div className="qb-sl"><input type="range" min={min} max={max} step={unit ? 1 : 0.05} value={v} onChange={(e) => set({ [k]: e.target.value + unit })} /><input value={unit ? Math.round(v) : Math.round(v * 100)} onChange={(e) => set({ [k]: unit ? e.target.value + unit : String(+e.target.value / 100) })} /></div>
      {chips && <div className="qb-chips">{chips.map(([l, val]) => <button key={l} onMouseDown={keep} onClick={() => set({ [k]: val })}>{l}</button>)}</div>}
    </div>;
  };

  const pops = {
    overlay: () => <div className="qb-pop"><b>Overlay on the picture</b><Overlay compact keep={keep} key={el.getAttribute("data-lb-id")} el={isImg ? { read: () => imgWrap(el), write: () => imgWrap(el, true) } : el} onChange={() => { a.changed(); a.commit(); }} /><small>Pick a colour and how strong it is — the text on top stays easy to read.</small></div>,
    icon: () => <div className="qb-pop qb-icp"><b>Change icon</b><IconPicker keep={keep} current={el.getAttribute("data-lb-icon")} onPick={(n) => { swapIcon(el, n); a.changed(); a.commit(); }} /></div>,
    iconColor: () => { const cur = iconColor(el); return <div className="qb-pop"><b>Icon colour</b>
      <div className="qb-sw"><label className="qb-pick" title="Pick any colour"><input type="color" value={cur || "#4f46e5"} onChange={(e) => { colorIcon(el, e.target.value); a.changed(); }} />+</label>
        <button title={brandTip(doc)} className={"qb-c qb-brand" + (isBrand(el.style.color) ? " on" : "")} style={{ background: brandHex(doc) }} onMouseDown={keep} onClick={() => { colorIcon(el, BRANDV); a.changed(); }}><em>B</em></button>
        {PRESETS.map((c) => <button key={c} className={"qb-c" + (c === cur ? " on" : "")} style={{ background: c }} onMouseDown={keep} onClick={() => { colorIcon(el, c); a.changed(); }} />)}</div>
      <small>Style</small><div className="qb-chips">{[["line", "Outline"], ["fill", "Filled"], ["duo", "Two-tone"]].map(([m, l]) => <button key={m} className={iconMode(el) === m ? "on" : ""} onMouseDown={keep} onClick={() => { setIconMode(el, m); a.changed(); a.commit(); }}>{l}</button>)}</div>
      <small>Line thickness</small><div className="qb-sl"><input type="range" min="0.5" max="3.5" step="0.1" value={iconStroke(el)} onChange={(e) => { setIconStroke(el, e.target.value); a.changed(); }} /><input value={iconStroke(el)} onChange={(e) => { setIconStroke(el, e.target.value || 1.8); a.changed(); }} /></div>
      {bubbleOf(el) && <><small>Icon background</small><IconBg keep={keep} box={bubbleOf(el)} onChange={() => a.changed()} /></>}
    </div>; },
    color: () => color("color"), backgroundColor: () => color("backgroundColor"), borderColor: () => color("borderColor"),
    font: () => <div className="qb-pop qb-list"><b>Font</b>{[...GFONTS, ...SYSFONTS.map(fontName)].map((f) => <button key={f} className={fontName(st("fontFamily")) === f ? "on" : ""} style={{ fontFamily: `"${f}", system-ui` }} onMouseDown={keep} onClick={() => { ensureFont(doc, f); set({ fontFamily: fontStack(f) }); }}>{f}</button>)}</div>,
    radius: () => slider("Corner rounding", "borderRadius", 0, 80, "px", [["Square", "0px"], ["Soft", "8px"], ["Round", "18px"], ["Pill / circle", "999px"]]),
    opacity: () => slider("Transparency", "opacity", 0, 1, "", [["100%", "1"], ["75%", "0.75"], ["50%", "0.5"], ["25%", "0.25"]]),
    border: () => <div className="qb-pop"><b>Border</b>
      <div className="qb-chips">{[["None", "none"], ["Solid", "solid"], ["Dashed", "dashed"], ["Dotted", "dotted"]].map(([l, v]) => <button key={v} className={(st("borderStyle") || cs.borderStyle) === v ? "on" : ""} onMouseDown={keep} onClick={() => set(v === "none" ? { borderStyle: "none", borderWidth: "" } : { borderStyle: v, borderWidth: st("borderWidth") || (parseFloat(cs.borderWidth) ? cs.borderWidth : "2px"), borderColor: st("borderColor") || "#16142b" })}>{l}</button>)}</div>
      <small>Weight</small><div className="qb-sl"><input type="range" min="0" max="12" value={parseFloat(st("borderWidth") || cs.borderWidth) || 0} onChange={(e) => set({ borderWidth: e.target.value + "px", borderStyle: st("borderStyle") && st("borderStyle") !== "none" ? st("borderStyle") : "solid" })} /><input value={parseFloat(st("borderWidth") || cs.borderWidth) || 0} onChange={(e) => set({ borderWidth: e.target.value + "px" })} /></div>
      <small>Color</small><div className="qb-sw"><label className="qb-pick"><input type="color" value={hex(st("borderColor") || cs.borderColor) || "#000000"} onChange={(e) => set({ borderColor: e.target.value })} />+</label>{PRESETS.slice(0, 11).map((c) => <button key={c} className="qb-c" style={{ background: c }} onMouseDown={keep} onClick={() => set({ borderColor: c })} />)}</div>
    </div>,
    shadow: () => <div className="qb-pop qb-list"><b>Shadow</b>{Object.keys(SH).map((k) => <button key={k} className={(st("boxShadow") || "") === SH[k] ? "on" : ""} onMouseDown={keep} onClick={() => set({ boxShadow: SH[k] })}><i className="qb-shp" style={{ boxShadow: SH[k] }} />{k}</button>)}</div>,
    ai: () => {
      const ai = a.integ && a.integ.ai, ready = ai && ai.keys && ai.keys[ai.provider];
      const IDEAS = ["Make it look more premium and modern", "Rewrite the text to be more persuasive", "Make it dark with white text", "Add 3 customer testimonials", "Translate the text to Hindi", "Make it better on mobile"];
      const run = async () => {
        if (aiQ.trim().length < 4) return setAiErr("Tell the AI what to change.");
        setAiErr(""); setAiBusy(true);
        try { const h = await aiEdit(ai, a.outer(el), aiQ.trim()); a.replaceEl(el, h); }
        catch (e) { setAiErr(e.message); setAiBusy(false); }
      };
      return <div className="qb-pop qb-ai"><b>✨ Change this {nameOf(el).toLowerCase()} with AI</b>
        {!ready ? <small>Connect Claude, ChatGPT, Gemini or DeepSeek in Dashboard → Integrations first.</small> : <>
          <textarea rows={3} value={aiQ} disabled={aiBusy} placeholder="e.g. Make the background dark blue, bigger heading, add a WhatsApp button" onChange={(e) => setAiQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) run(); }} />
          <div className="qb-chips">{IDEAS.map((x) => <button key={x} disabled={aiBusy} onMouseDown={keep} onClick={() => setAiQ(x)}>{x}</button>)}</div>
          {aiErr && <small className="qb-err">{aiErr}</small>}
          <button className="qb-go" disabled={aiBusy} onMouseDown={keep} onClick={run}>{aiBusy ? "✨ Working… (10–40 s)" : "✨ Apply change"}</button>
          <small>Only this element changes. Don't like it? Press Undo (Ctrl+Z).</small></>}
      </div>;
    },
    anim: () => <div className="qb-pop"><b>Animate on scroll</b><div className="qb-anims">{ANIMS.map(([v, l]) => <button key={v} className={(el.getAttribute("data-lb-anim") || "") === v ? "on" : ""} onMouseDown={keep} onMouseEnter={() => play(v)} onClick={() => { v ? el.setAttribute("data-lb-anim", v) : el.removeAttribute("data-lb-anim"); play(v); a.changed(); }}><i className={"qb-ap " + (v || "none")} />{l}</button>)}</div><small>Hover to preview. Plays when visitors scroll to it.</small></div>,
    pos: () => <div className="qb-pop qb-grid"><b>Position</b>
      <button onMouseDown={keep} onClick={() => a.move(-1)}><Icon n="up" s={14} />Move up</button><button onMouseDown={keep} onClick={() => a.move(1)}><Icon n="down" s={14} />Move down</button>
      <button onMouseDown={keep} onClick={() => set({ display: isImg ? "block" : st("display"), marginLeft: "0px", marginRight: "auto" })}>⇤ Align left</button>
      <button onMouseDown={keep} onClick={() => set({ display: isImg ? "block" : st("display"), marginLeft: "auto", marginRight: "auto" })}>↔ Center</button>
      <button onMouseDown={keep} onClick={() => set({ display: isImg ? "block" : st("display"), marginLeft: "auto", marginRight: "0px" })}>⇥ Align right</button>
      <button onMouseDown={keep} onClick={() => set({ width: "100%", maxWidth: "100%" })}>⟷ Full width</button>
      <button onMouseDown={keep} onClick={() => set({ position: st("position") || "relative", zIndex: String((parseInt(cs.zIndex) || 0) + 1) })}>▲ Bring forward</button>
      <button onMouseDown={keep} onClick={() => set({ position: st("position") || "relative", zIndex: String((parseInt(cs.zIndex) || 1) - 1) })}>▼ Send backward</button>
    </div>,
  };

  /* the contextual buttons */
  const bars = {
    text: <>
      <B label={editing ? "Done" : "Edit"} ic="pen" on={editing} onClick={() => (editing ? doc.activeElement && doc.activeElement.blur() : a.editText(el))} />{sep}
      <button className={"qb-font" + (pop === "font" ? " on" : "")} onMouseDown={keep} onClick={() => setPop(pop === "font" ? "" : "font")} style={{ fontFamily: cs.fontFamily }}>{fontName(st("fontFamily") || cs.fontFamily).slice(0, 14)}<Icon n="chevd" s={12} /></button>
      <div className="qb-size"><button onMouseDown={keep} onClick={() => set({ fontSize: Math.max(8, fsize - 2) + "px" })}>−</button><input value={Math.round(fsize)} onChange={(e) => set({ fontSize: e.target.value + "px" })} /><button onMouseDown={keep} onClick={() => set({ fontSize: fsize + 2 + "px" })}>+</button></div>
      <Dot k="color" title="Text color" />
      <B label="B" cls="bold" title="Bold" on={+(st("fontWeight") || cs.fontWeight) >= 600} onClick={() => exec("bold", () => ({ fontWeight: +(st("fontWeight") || cs.fontWeight) >= 600 ? "400" : "700" }))} />
      <B label="I" cls="ital" title="Italic" on={(st("fontStyle") || cs.fontStyle) === "italic"} onClick={() => exec("italic", () => ({ fontStyle: (st("fontStyle") || cs.fontStyle) === "italic" ? "normal" : "italic" }))} />
      <B label="U" cls="und" title="Underline" on={/underline/.test(st("textDecoration") || cs.textDecorationLine)} onClick={() => exec("underline", () => ({ textDecoration: /underline/.test(st("textDecoration") || cs.textDecorationLine) ? "none" : "underline" }))} />
      <B label={{ left: "⇤", start: "⇤", center: "↔", right: "⇥", justify: "≡" }[align] || "⇤"} title={`Align (${align}) — click for ${nextAlign}`} onClick={() => set({ textAlign: nextAlign })} />
      <B label="aA" title="Uppercase" on={(st("textTransform") || cs.textTransform) === "uppercase"} onClick={() => set({ textTransform: (st("textTransform") || cs.textTransform) === "uppercase" ? "none" : "uppercase" })} />
      {sep}{P("anim", "sparkle", "Animate")}<B ic="link" title="Link" onClick={() => onOpen("content", "link")} />{P("pos", null, "Position")}
    </>,
    button: <>
      <B label={editing ? "Done" : "Edit"} ic="pen" on={editing} onClick={() => (editing ? doc.activeElement && doc.activeElement.blur() : a.editText(el))} />{sep}
      <Dot k="backgroundColor" title="Button color" /><Dot k="color" title="Text color" />{hasPic && P("overlay", null, "Overlay")}
      {P("radius", null, "Corners")}{P("border", null, "Border")}{P("shadow", null, "Shadow")}
      {sep}<B ic="link" label="Link" onClick={() => onOpen("content", "link")} />{P("anim", "sparkle", "Animate")}{P("pos", null, "Position")}
    </>,
    image: <>
      <label className="qb-b" title="Replace image" onMouseDown={keep}><Icon n="upload" s={15} /><span>Replace</span><input hidden type="file" accept="image/*" onChange={(e) => { readImage(e.target.files[0], (d) => { el.setAttribute("src", d); a.changed(); a.commit(); }); e.target.value = ""; }} /></label>{sep}
      <B label={(st("objectFit") || cs.objectFit) === "contain" ? "Fit" : "Fill"} title="Crop: fill the box or fit inside" onClick={() => set({ objectFit: (st("objectFit") || cs.objectFit) === "contain" ? "cover" : "contain" })} />
      <B label="Flip" title="Flip horizontally" on={flipped} onClick={() => set({ transform: flipped ? "" : "scaleX(-1)" })} />
{P("overlay", null, "Overlay")}      {P("radius", null, "Corners")}{P("border", null, "Border")}{P("opacity", null, "Transparency")}{P("shadow", null, "Shadow")}
      {sep}<B ic="link" title="Link" onClick={() => onOpen("content", "link")} />{P("anim", "sparkle", "Animate")}{P("pos", null, "Position")}
    </>,
    icon: <>
      <B ic="sparkle" label="Change icon" on={pop === "icon"} onClick={() => setPop(pop === "icon" ? "" : "icon")} />
      <button className={"qb-dot" + (pop === "iconColor" ? " on" : "")} title="Icon colour" onMouseDown={keep} onClick={() => setPop(pop === "iconColor" ? "" : "iconColor")}><i style={{ background: iconColor(el) }} /></button>
      <div className="qb-size" title="Icon size">{(() => { const z = Math.round(el.getBoundingClientRect().width) || 24, put = (n) => { n = Math.max(10, Math.min(160, n)); el.setAttribute("width", n); el.setAttribute("height", n); el.style.width = n + "px"; el.style.height = n + "px"; a.changed(); }; return <><button onMouseDown={keep} onClick={() => put(z - 4)}>−</button><input value={z} onChange={(e) => put(+e.target.value || z)} /><button onMouseDown={keep} onClick={() => put(z + 4)}>+</button></>; })()}</div>
      {ibox && <>{sep}<span className="qb-lbl">Icon</span>{[["top", "⬆", "Icon on top"], ["left", "⬅", "Icon on the left, text on the right"], ["right", "➡", "Icon on the right"]].map(([d, l, t]) => <B key={d} label={l} title={t} on={iconBoxDir(ibox) === d} onClick={() => { setIconBoxDir(ibox, d); a.changed(); a.commit(); }} />)}</>}
      {sep}{P("anim", "sparkle", "Animate")}{P("pos", null, "Position")}
    </>,
    video: <>
      <B ic="video" label="Replace video" onClick={() => onOpen("content")} />{sep}
      {P("radius", null, "Corners")}{P("shadow", null, "Shadow")}{sep}{P("anim", "sparkle", "Animate")}{P("pos", null, "Position")}
    </>,
    box: <>
      <Dot k="backgroundColor" title="Background color" />
      <label className="qb-b" title="Background image" onMouseDown={keep}><Icon n="image" s={15} /><span>Background</span><input hidden type="file" accept="image/*" onChange={(e) => { readImage(e.target.files[0], (d) => set({ backgroundImage: `url("${d}")`, backgroundSize: "cover", backgroundPosition: "center" })); e.target.value = ""; }} /></label>
      {hasPic && P("overlay", null, "Overlay")}{ibox && ibox.card === el && <>{[["top", "⬆", "Icon on top"], ["left", "⬅", "Icon left, text right"], ["right", "➡", "Icon right"]].map(([d, l, t]) => <B key={d} label={l} title={t} on={iconBoxDir(ibox) === d} onClick={() => { setIconBoxDir(ibox, d); a.changed(); a.commit(); }} />)}{sep}</>}
      {P("radius", null, "Corners")}{P("border", null, "Border")}{P("shadow", null, "Shadow")}{P("opacity", null, "Transparency")}
      {sep}{P("anim", "sparkle", "Animate")}{P("pos", null, "Position")}
    </>,
  };

  return <>
    <div ref={top} className={"qb qb1" + (locked ? " locked" : "") + (fold ? " folded" : "")} onMouseDown={(e) => e.stopPropagation()}>
      <span className="qb-core">
      <span className="qb-name" title="Drag the element to another spot — a blue line shows where it will go">{!locked && <em className="qb-grip">⠿</em>}{nameOf(el)}</span>
      {a.isMoved(el) && <B label="⟲" title="Put it back where it was" onClick={() => a.resetPos(el)} />}
      <B ic="lock" title={locked ? "Unlock" : "Lock (prevents moving and deleting)"} on={locked} onClick={() => a.toggleLock(el)} />
      <B ic="copy" title="Duplicate (Ctrl+D)" onClick={a.dup} />
      <B ic="trash" title="Delete (Del)" cls="del" onClick={a.del} />
      <B label="•••" title="More" on={more} onClick={() => setMore(!more)} />
      {more && <div className="qb-more" onMouseLeave={() => setMore(false)}>
        <button onMouseDown={keep} onClick={() => { setMore(false); a.parent(); }}><Icon n="parent" s={14} />Select parent</button>
        <button onMouseDown={keep} onClick={() => { setMore(false); a.copyStyle(el); }}><Icon n="wand" s={14} />Copy style</button>
        <button onMouseDown={keep} disabled={!a.hasStyle()} onClick={() => { setMore(false); a.pasteStyle(el); }}><Icon n="sparkle" s={14} />Paste style</button>
        <button onMouseDown={keep} onClick={() => { setMore(false); el.classList.toggle("lb-hide-all"); a.changed(); }}><Icon n="eyeoff" s={14} />{el.classList.contains("lb-hide-all") ? "Show on site" : "Hide on site"}</button>
        <button onMouseDown={keep} onClick={() => { setMore(false); onOpen("adv"); }}><Icon n="code" s={14} />ID, CSS &amp; code</button>
        <button onMouseDown={keep} onClick={() => { setMore(false); onOpen("layers"); }}><Icon n="layers" s={14} />Show in Layers</button>
        {el.closest && el.closest("form") && a.addForm && (el.closest("form").hasAttribute("data-lb-form-id")
          ? <div className="qb-fsaved">📋 Saved in <b>Forms</b> as “{((a.forms || []).find((x) => x.id === el.closest("form").getAttribute("data-lb-form-id")) || {}).name || el.closest("form").getAttribute("data-lb-form")}”</div>
          : <div className="qb-fsave" onMouseDown={(e) => e.stopPropagation()}><LinkForm form={el.closest("form")} a={a} changed={() => a.changed()} /></div>)}
      </div>}
      </span>
      <span className="qb-sep" />
      {fold ? <button className="qb-b qb-unfold" onClick={() => setFold(false)} title="Show the editing tools for this element"><Icon n="pen" s={14} /><span>Edit</span><b>›</b></button> : <>
      <button className="qb-b qb-fold" onClick={() => setFold(true)} title="Close the editing tools (keeps move, copy, delete)">‹</button>
      {locked ? <><Icon n="lock" s={14} /><span className="qb-lk">Locked — unlock to edit</span><B ic="lock" label="Unlock" onClick={() => a.toggleLock(el)} /></> : bars[kind]}
      <span className="qb-sep" /><B label="✨ AI" title="Change this with AI" on={pop === "ai"} cls="qb-aib" onClick={() => setPop(pop === "ai" ? "" : "ai")} />
      <B ic="sparkle" label="Style" title="All style options" onClick={() => onOpen("style")} />
      {pop && !locked && pops[pop] && <div className="qb-popwrap">{pops[pop]()}</div>}</>}
    </div>
    {!locked && el.tagName !== "BODY" && <span ref={rz} className={"qb-rz" + (sect ? " v" : "")} title={sect ? "Drag to change the height" : "Drag to resize"} onPointerDown={(e) => rzDown(e)} onPointerMove={rzMove} onPointerUp={rzUp} onPointerCancel={rzUp} />}
    {!locked && !sect && (isText || isBtn) && el.tagName !== "BODY" && <span ref={rzs} className="qb-rz side" title="Drag to change the width (the text wraps)" onPointerDown={(e) => rzDown(e, true)} onPointerMove={rzMove} onPointerUp={rzUp} onPointerCancel={rzUp} />}
  </>;
}

/* v189: a form that came with the page (AI / imported / cloned) → save it under a name in Dashboard → Forms,
   so it shows up there and the form's automations (email, WhatsApp, webhook, Google Sheet) run for its entries.
   Only the link is added (data-lb-form-id) — the form keeps its own design on the page. */
const FTYPES = ["email", "tel", "number", "date", "time", "url", "textarea"];
export function formDefFrom(form, name) {
  const fields = [], seen = new Set(); let k = 0;
  const lbTxt = (lb) => { if (!lb) return ""; const c = lb.cloneNode(true); c.querySelectorAll("input,select,textarea,option,button").forEach((x) => x.remove()); return c.textContent; };
  const labelOf = (i) => { const l = (i.labels && i.labels[0] && lbTxt(i.labels[0])) || i.getAttribute("aria-label") || i.placeholder || (i.tagName === "SELECT" && i.options[0] && i.options[0].value === "" ? i.options[0].textContent : "") || i.name || ""; return l.replace(/\s+/g, " ").replace(/\*$/, "").trim(); };
  [...form.querySelectorAll("input,textarea,select")].forEach((i) => {
    const t = (i.getAttribute("type") || (i.tagName === "TEXTAREA" ? "textarea" : i.tagName === "SELECT" ? "select" : "text")).toLowerCase();
    if (/^(hidden|submit|button|reset|image|file|password)$/.test(t)) return;
    if (!i.name) i.setAttribute("name", "field" + (++k));
    if (seen.has(i.name)) return; seen.add(i.name);
    const group = t === "radio" || t === "checkbox" ? [...form.querySelectorAll(`input[name="${(window.CSS && CSS.escape ? CSS.escape(i.name) : i.name)}"]`)] : null;
    const type = t === "radio" ? "radio" : t === "checkbox" ? (group.length > 1 ? "checkboxes" : "consent") : i.tagName === "SELECT" ? "select" : FTYPES.includes(t) ? t : "text";
    const grpLabel = group && group.length > 1 ? ((i.closest("fieldset") && i.closest("fieldset").querySelector("legend")) || {}).textContent : "";
    const f = newField(type);
    f.label = (grpLabel || (group && group.length > 1 ? "" : labelOf(i)) || i.name).replace(/\s+/g, " ").trim().slice(0, 80) || "Field";
    f.name = i.name; f.required = !!i.required; f.placeholder = i.placeholder || "";
    f.options = type === "select" ? [...i.options].filter((o) => o.value !== "").map((o) => o.textContent.trim()) : group && group.length > 1 ? group.map((g) => labelOf(g) || g.value) : [];
    fields.push(f);
  });
  const btn = form.querySelector("button:not([type=button]),input[type=submit]");
  /* keep the page form's colours in the builder copy */
  const w = form.ownerDocument.defaultView, hx = (c) => { const m = String(c || "").match(/rgba?\(([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.]+))?/); return m && (m[4] === undefined || +m[4] > 0.5) ? "#" + [m[1], m[2], m[3]].map((v) => Math.round(+v).toString(16).padStart(2, "0")).join("") : ""; };
  const look = {}; try { const fs = w.getComputedStyle(form), bs = btn ? w.getComputedStyle(btn) : null, inp = form.querySelector("input,textarea,select"), is = inp ? w.getComputedStyle(inp) : null;
    if (bs && hx(bs.backgroundColor)) look.color = hx(bs.backgroundColor); if (hx(fs.backgroundColor)) look.cardBg = hx(fs.backgroundColor); if (hx(fs.color)) look.text = hx(fs.color);
    if (is) { if (hx(is.backgroundColor)) look.inputBg = hx(is.backgroundColor); if (hx(is.color)) look.inputText = hx(is.color); if (hx(is.borderTopColor)) look.inputBorder = hx(is.borderTopColor); }
    if (bs && hx(bs.color)) look.btn = { fg: hx(bs.color) };
    /* v195: a dark page form usually gets its colour from the box / section around it — use that for the card, and the page behind for the page */
    let n = form, card = "", page = ""; while (n && n.nodeType === 1) { const b = hx(w.getComputedStyle(n).backgroundColor); if (b) { if (!card) card = b; else if (!page && n !== form) page = b; } n = n.parentElement; }
    const bodyBg = hx(w.getComputedStyle(form.ownerDocument.body).backgroundColor) || hx(w.getComputedStyle(form.ownerDocument.documentElement).backgroundColor);
    if (card) look.cardBg = card; if (page || bodyBg) look.pageBg = page || bodyBg;
    const lb = form.querySelector("label"), ls = lb ? w.getComputedStyle(lb) : null, fx = {};
    if (ls && hx(ls.color)) { fx.labelColor = hx(ls.color); if (!look.text) look.text = hx(ls.color); if (ls.textTransform === "uppercase") fx.labelUpper = true; }
    const ph = form.querySelector("[placeholder]"); if (ph) { try { const pc = hx(w.getComputedStyle(ph, "::placeholder").color); if (pc) fx.placeholder = pc; } catch { /* */ } }
    if (is) { const r = parseFloat(is.borderTopLeftRadius); if (r >= 0) fx.inputRadius = Math.round(r); }
    if (bs) { const r = parseFloat(bs.borderTopLeftRadius); if (r >= 0) fx.btnRadius = Math.round(Math.min(40, r)); if (/gradient/.test(bs.backgroundImage)) { const cs2 = bs.backgroundImage.match(/rgba?\([^)]*\)|#[0-9a-f]{3,6}/gi) || []; if (cs2.length > 1) look.btn = { ...(look.btn || {}), bg: hx(cs2[0]) || cs2[0], grad: hx(cs2[cs2.length - 1]) || cs2[cs2.length - 1] }; } }
    const fst = w.getComputedStyle(form); const fam = (fst.fontFamily || "").split(",")[0].replace(/["']/g, "").trim(); if (fam) look.font = ["Inter", "Poppins", "DM Sans", "Montserrat", "Lora", "Playfair Display"].includes(fam) ? fam : "";
    look.fx = fx; look.style = "card"; look.shadow = false; } catch { /* keep the defaults */ }
  return { id: "f" + uid(), name, template: "page", fields, settings: { ...FORM_DEF, ...look, title: name, submit: btn ? (btn.value || btn.textContent || "Submit").trim().slice(0, 40) : "Submit", success: form.getAttribute("data-lb-success") || FORM_DEF.success }, fromPage: true, created: Date.now(), updated: Date.now() };
}
function LinkForm({ form, a, changed }) {
  const [name, setName] = useState(form.getAttribute("data-lb-form") || "Website form"), [done, setDone] = useState("");
  if (!a.addForm) return null;
  const save = () => { const n = name.trim() || "Website form"; const f = formDefFrom(form, n);
    if (!f.fields.length) { setDone("This form has no fields to save."); return; }
    form.setAttribute("data-lb-form", n); form.setAttribute("data-lb-form-id", f.id); form.removeAttribute("data-lb-noleads");
    a.addForm(f); changed(); a.commit(); setDone("✓ Saved in Forms"); };
  return <div className="lf-box">
    <b>📋 Save this form in my Forms</b>
    <p className="hint">Gives it a name in <b>Dashboard → Forms</b>, so you can turn on email / WhatsApp automations for it. Your design here stays the same.</p>
    <div className="lf-row"><input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Website enquiry form" onKeyDown={(e) => e.key === "Enter" && save()} /><button className="btn primary sm" onClick={save}>Save</button></div>
    {done && <p className="hint" style={{ marginTop: 6 }}>{done}</p>}
  </div>;
}

/* v192: test this page form on 3 phones — sees it · fills it · thank-you (one real test entry) */
function JourneyBtn({ form, a }) {
  const [open, setOpen] = useState(null);
  const d = form.ownerDocument, idx = [...d.querySelectorAll("form")].indexOf(form), fid = form.getAttribute("data-lb-form-id"), saved = fid && (a.forms || []).find((x) => x.id === fid);
  return <>
    <button className="btn sm jt-open" style={{ width: "100%", margin: "4px 0 10px" }} onClick={() => setOpen("<!DOCTYPE html>\n" + d.documentElement.outerHTML)}>🧪 Test this form</button>
    {open && <JourneyTest html={open} formIndex={Math.max(0, idx)} form={saved} title={form.getAttribute("data-lb-form") || "Form"} onClose={() => setOpen(null)} />}
  </>;
}
