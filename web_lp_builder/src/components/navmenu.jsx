// LaunchBuilder v182 — navmenu.jsx
// Navbar → per device (Desktop / Tablet / Phone): show the normal links OR a ☰ menu button.
// Pick the open icon and the close icon, where the button sits, how the menu opens, and style everything.
// Works for every navbar (headers from the left panel, AI pages, clones): the settings live on the header itself
// (data-lb-menu + a small <style> inside it), so the editor canvas, Preview and the live site all look the same.
import { useState } from "react";

const ICO = {
  bars: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  bars2: '<path d="M4 7h16M4 12h11M4 17h16"/>',
  bars3: '<path d="M4 7h16M8 12h12M12 17h8"/>',
  dots: '<circle cx="12" cy="5.5" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="18.5" r="1.6" fill="currentColor"/>',
  grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  circle: '<circle cx="12" cy="12" r="9.5"/><path d="M8 9.5h8M8 12h8M8 14.5h8"/>',
};
const XICO = {
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  xc: '<circle cx="12" cy="12" r="9.5"/><path d="M9 9l6 6M15 9l-6 6"/>',
  arrow: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  up: '<path d="M6 15l6-6 6 6"/>',
};
const svg = (p, sw = 2) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
export const MENU_DEF = { d: "links", t: "links", m: "burger", icon: "bars", close: "x", label: "", pos: "right", panel: "drop", anim: "slide", size: 26, stroke: 2, color: "", hover: "", btnBg: "", radius: 10, pad: 8, pBg: "", pFg: "", pHover: "", pFs: 17, lines: true };
const MQ = { d: "(min-width:1025px)", t: "(min-width:768px) and (max-width:1024px)", m: "(max-width:767px)" };

/* which navbar does this element belong to? → the header (host) and its links (nav) */
export function findMenu(el) {
  if (!el || el.tagName === "BODY") return null;
  const host0 = el.closest("[data-lb-menu]");
  if (host0) return { host: host0, nav: host0.querySelector("[data-lb-mnav]") };
  const links = (n) => n.querySelectorAll("a").length;
  const top = (n) => { let c = n; while (c.parentElement && /^(NAV|UL)$/.test(c.parentElement.tagName)) c = c.parentElement; return c; };
  let host = el.closest("header,[data-lb-name=Header],.lbw-header");
  let nav = null;
  if (host) nav = [...host.querySelectorAll("nav,ul")].map(top).filter((n, i, a) => a.indexOf(n) === i && links(n) >= 2 && !n.closest("footer")).sort((a, b) => links(b) - links(a))[0] || null;
  else { const n = el.closest("nav"); if (n && links(n) >= 2 && !n.closest("footer")) { nav = top(n); host = nav.parentElement; } }
  if (!host || !nav || host.tagName === "BODY") return null;
  return { host, nav };
}
export const readMenu = (host) => { try { return { ...MENU_DEF, ...JSON.parse(host.getAttribute("data-lb-menu-cfg") || "{}") }; } catch { return { ...MENU_DEF }; } };

function css(u, c) {
  const H = `[data-lb-menu="${u}"]`, N = `${H} [data-lb-mnav]`, B = `${H} [data-lb-mbtn]`;
  const fg = c.pFg || "#1f1d36", bg = c.pBg || "#ffffff";
  const panel = c.panel === "left" || c.panel === "right" ? `position:fixed!important;top:0!important;bottom:0!important;${c.panel}:0!important;${c.panel === "left" ? "right" : "left"}:auto!important;width:min(84vw,340px)!important;box-sizing:border-box!important;max-height:none!important;padding:76px 26px 26px!important;box-shadow:0 0 0 100vmax rgba(10,10,25,.38)!important`
    : c.panel === "full" ? `position:fixed!important;inset:0!important;width:auto!important;justify-content:center!important;text-align:center!important;padding:80px 28px!important`
    : `position:absolute!important;top:100%!important;left:0!important;right:0!important;max-height:80vh!important;padding:10px 22px 18px!important;box-shadow:0 18px 40px rgba(0,0,0,.16)!important`;
  const kf = c.anim === "none" ? "" : c.anim === "fade" ? "lbMfade" : c.panel === "left" ? "lbMleft" : c.panel === "right" ? "lbMright" : "lbMdown";
  const burger = `${B}{display:inline-flex!important}${N}{display:none!important}${H} .lbw-burger,${H} .lb-ab-btn{display:none!important}
${H}.lb-mopen ${"[data-lb-mnav]"}{display:flex!important;flex-direction:column!important;align-items:stretch!important;flex-wrap:nowrap!important;gap:0!important;margin:0!important;overflow:auto!important;background:${bg}!important;color:${fg}!important;z-index:999!important;${panel}${kf ? `;animation:${kf} .28s ease both` : ""}}
${H}.lb-mopen [data-lb-mnav] a{display:block!important;padding:12px 4px!important;color:${fg}!important;font-size:${c.pFs}px!important;text-decoration:none!important;${c.lines ? "border-bottom:1px solid rgba(127,127,127,.18)!important;" : ""}background:none!important}
${H}.lb-mopen [data-lb-mnav] a:hover{color:${c.pHover || fg}!important;opacity:${c.pHover ? 1 : 0.75}}
${H}.lb-mopen [data-lb-mnav] ul,${H}.lb-mopen [data-lb-mnav] ol{display:flex!important;flex-direction:column!important;padding:0!important;margin:0!important;gap:0!important}${H}.lb-mopen [data-lb-mnav] li{display:block!important;list-style:none;margin:0!important}
${H}.lb-mopen [data-lb-mnav] .lbw-ddm,${H}.lb-mopen [data-lb-mnav] .lbw-mega{position:static!important;display:block!important;box-shadow:none!important;transform:none!important;min-width:0!important;padding:0 0 0 14px!important;background:none!important}
${H}.lb-mopen [data-lb-mbtn]{position:relative;z-index:1000}${c.panel !== "drop" ? `
${H}.lb-mopen{backdrop-filter:none!important;-webkit-backdrop-filter:none!important;transform:none!important;filter:none!important;contain:none!important}
${H}.lb-mopen [data-lb-mbtn]{position:fixed!important;top:16px!important;${c.panel === "left" ? "left:min(84vw,340px)!important;transform:translateX(-100%) translateX(-12px)" : "right:16px!important"};margin:0!important;color:${fg}!important;background:transparent!important}` : ""}`;
  const links = `${B}{display:none!important}${N}{display:flex}${H} .lbw-burger,${H} .lb-ab-btn{display:none!important}`;
  const at = c.pos === "left" ? "order:-1;margin-right:auto;margin-left:0" : c.pos === "center" ? "margin-left:auto;margin-right:auto" : "margin-left:auto";
  return `${B}{display:none;align-items:center;justify-content:center;gap:8px;${at};background:${c.btnBg || "transparent"};color:${c.color || "inherit"};border:0;border-radius:${c.radius}px;padding:${c.pad}px;cursor:pointer;line-height:1;flex:none;font:inherit;font-weight:600;transition:color .2s,background .2s,transform .2s}
${B}:hover{color:${c.hover || c.color || "inherit"}}${B} svg{width:${c.size}px;height:${c.size}px;display:block}${B} .lb-mi-x{display:none}
${H}.lb-mopen [data-lb-mbtn] .lb-mi-o{display:none}${H}.lb-mopen [data-lb-mbtn] .lb-mi-x{display:block}
@keyframes lbMdown{from{opacity:0;transform:translateY(-10px)}}@keyframes lbMfade{from{opacity:0}}@keyframes lbMleft{from{transform:translateX(-100%)}}@keyframes lbMright{from{transform:translateX(100%)}}
${["d", "t", "m"].map((k) => `@media ${MQ[k]}{${c[k] === "burger" ? burger : links}}`).join("\n")}`;
}

/* write the settings onto the page (button + style + markers) */
export function applyMenu(host, nav, cfg) {
  const doc = host.ownerDocument, w = doc.defaultView;
  let u = host.getAttribute("data-lb-menu"); if (!u) { u = "m" + Math.random().toString(36).slice(2, 8); host.setAttribute("data-lb-menu", u); }
  host.setAttribute("data-lb-menu-cfg", JSON.stringify(cfg));
  nav.setAttribute("data-lb-mnav", "");
  if (w.getComputedStyle(host).position === "static") host.style.position = "relative";
  let b = host.querySelector("[data-lb-mbtn]");
  if (!b) { b = doc.createElement("button"); b.type = "button"; b.setAttribute("data-lb-mbtn", ""); b.setAttribute("data-lb-burger", ""); b.setAttribute("aria-label", "Menu"); b.setAttribute("data-lb-name", "Menu button"); nav.after(b); }
  b.innerHTML = `<span class="lb-mi-o">${svg(ICO[cfg.icon] || ICO.bars, cfg.stroke)}</span><span class="lb-mi-x">${svg(XICO[cfg.close] || XICO.x, cfg.stroke)}</span>${cfg.label ? `<span class="lb-mi-l">${cfg.label.replace(/[<>&]/g, "")}</span>` : ""}`;
  let st = host.querySelector("style[data-lb-menu-css]"); if (!st) { st = doc.createElement("style"); st.setAttribute("data-lb-menu-css", ""); host.appendChild(st); }
  st.textContent = css(u, cfg);
}
export function removeMenu(host) {
  host.querySelectorAll("[data-lb-mbtn],style[data-lb-menu-css]").forEach((n) => n.remove());
  host.querySelectorAll("[data-lb-mnav]").forEach((n) => n.removeAttribute("data-lb-mnav"));
  ["data-lb-menu", "data-lb-menu-cfg"].forEach((a) => host.removeAttribute(a)); host.classList.remove("lb-mopen");
}

/* ---------------- the panel in the Customize → Content tab ---------------- */
const Chip = ({ on, onClick, children, title }) => <button type="button" title={title} className={"nmc" + (on ? " on" : "")} onClick={onClick}>{children}</button>;
const Sv = ({ p }) => <span className="nmc-i" dangerouslySetInnerHTML={{ __html: svg(p) }} />;
export function MenuPanel({ el, changed, commit }) {
  const f = findMenu(el); const [, force] = useState(0);
  if (!f) return null;
  const { host, nav } = f, on = host.hasAttribute("data-lb-menu"), c = readMenu(host), open = host.classList.contains("lb-mopen");
  const up = (o) => { applyMenu(host, nav, { ...c, ...o }); changed(); commit && commit(); force((x) => x + 1); };
  const Col = ({ l, k }) => <label className="nm-col"><span>{l}</span><input type="color" value={/^#/.test(c[k]) ? c[k] : "#1f1d36"} onChange={(e) => up({ [k]: e.target.value })} />{c[k] && <button type="button" title="Back to automatic" onClick={() => up({ [k]: "" })}>×</button>}</label>;
  const Rg = ({ l, k, min, max, step = 1, u = "px" }) => <label className="nm-rg"><span>{l}</span><input type="range" min={min} max={max} step={step} value={c[k]} onChange={(e) => up({ [k]: +e.target.value })} /><b>{c[k]}{u}</b></label>;
  return (
    <div className="nmp">
      <p className="hint">Choose, for each screen size, if visitors see the normal links (Home, About…) or a ☰ menu button. Switch the canvas to Tablet / Phone at the top to see it.</p>
      <div className="nm-dev">{[["d", "🖥 Desktop"], ["t", "▭ Tablet"], ["m", "📱 Phone"]].map(([k, l]) => (
        <div key={k}><small>{l}</small><div className="nm-sg"><Chip on={c[k] === "links"} onClick={() => up({ [k]: "links" })}>Links</Chip><Chip on={c[k] === "burger"} onClick={() => up({ [k]: "burger" })}>☰ Menu</Chip></div></div>))}</div>
      <small className="nm-l">Menu icon</small>
      <div className="nm-ic">{Object.keys(ICO).map((k) => <Chip key={k} on={c.icon === k} title={k} onClick={() => up({ icon: k })}><Sv p={ICO[k]} /></Chip>)}</div>
      <small className="nm-l">Close icon (shown when the menu is open)</small>
      <div className="nm-ic">{Object.keys(XICO).map((k) => <Chip key={k} on={c.close === k} title={k} onClick={() => up({ close: k })}><Sv p={XICO[k]} /></Chip>)}</div>
      <label className="nm-tx"><span>Text next to the icon</span><input value={c.label} placeholder="e.g. Menu (optional)" onChange={(e) => up({ label: e.target.value.slice(0, 20) })} /></label>
      <small className="nm-l">Button position</small>
      <div className="nm-sg">{[["left", "⬅ Left"], ["center", "Center"], ["right", "Right ➡"]].map(([k, l]) => <Chip key={k} on={c.pos === k} onClick={() => up({ pos: k })}>{l}</Chip>)}</div>
      <small className="nm-l">Menu opens as</small>
      <div className="nm-sg">{[["drop", "Dropdown"], ["left", "Slide from left"], ["right", "Slide from right"], ["full", "Full screen"]].map(([k, l]) => <Chip key={k} on={c.panel === k} onClick={() => up({ panel: k })}>{l}</Chip>)}</div>
      <small className="nm-l">Animation</small>
      <div className="nm-sg">{[["slide", "Slide"], ["fade", "Fade"], ["none", "None"]].map(([k, l]) => <Chip key={k} on={c.anim === k} onClick={() => up({ anim: k })}>{l}</Chip>)}</div>
      <details className="nm-st"><summary>🎨 Style the button</summary>
        {Rg({ l: "Icon size", k: "size", min: 16, max: 48 })}{Rg({ l: "Line thickness", k: "stroke", min: 1, max: 3.5, step: 0.25, u: "" })}{Rg({ l: "Padding", k: "pad", min: 0, max: 24 })}{Rg({ l: "Rounded corners", k: "radius", min: 0, max: 40 })}
        {Col({ l: "Icon colour", k: "color" })}{Col({ l: "Hover colour", k: "hover" })}{Col({ l: "Button background", k: "btnBg" })}
      </details>
      <details className="nm-st"><summary>🎨 Style the open menu</summary>
        {Col({ l: "Background", k: "pBg" })}{Col({ l: "Link colour", k: "pFg" })}{Col({ l: "Link hover colour", k: "pHover" })}
        {Rg({ l: "Link size", k: "pFs", min: 12, max: 34 })}
        <label className="tg"><input type="checkbox" checked={!!c.lines} onChange={(e) => up({ lines: e.target.checked })} /><i />Lines between links</label>
      </details>
      <div className="nm-row">
        <button type="button" className="btn sm" onClick={() => { if (!on) up({}); host.classList.toggle("lb-mopen"); force((x) => x + 1); }}>{open ? "Close the menu" : "👁 Show the open menu"}</button>
        {on && <button type="button" className="btn sm ghost" title="Remove these settings — the menu goes back to automatic" onClick={() => { removeMenu(host); changed(); commit && commit(); force((x) => x + 1); }}>Reset</button>}
      </div>
    </div>);
}
