// LaunchBuilder v219 — app colour themes.
// The super admin picks one theme in Settings → it is saved on the server and every account sees it.
// A theme = main colour (menu, buttons, dark parts) + accent colour (highlights, badges, second bar).
// A white-label workspace keeps its own colours (they win over the theme).
import { defaultServerUrl } from "./lib.js";

export const THEMES = [
  { id: "emerald", name: "Emerald", n: "#075f45", y: "#a6e535" },
  { id: "forest", name: "Forest & sun", n: "#0f766e", y: "#facc15" },
  { id: "mint", name: "Mint night", n: "#1e293b", y: "#34d399" },
  { id: "cyan", name: "Cyan night", n: "#1e293b", y: "#22d3ee" },
  { id: "sunset", name: "Sunset", n: "#1f2937", y: "#f97316" },
  { id: "indigo", name: "Indigo & coral", n: "#2f2b6e", y: "#ff7a59" },
  { id: "classic", name: "Navy & gold", n: "#121852", y: "#f5b301" },
];
export const DEFAULT_THEME = "emerald";

const HEX = /^#[0-9a-f]{6}$/i;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c) => "#" + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
const mix = (a, b, t) => hex(rgb(a).map((v, i) => v * (1 - t) + rgb(b)[i] * t));
const lum = (h) => { const [r, g, b] = rgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

/* everything the CSS needs, worked out from the two colours */
export function themeVars(t) {
  const n = HEX.test(t.n) ? t.n : "#075f45", y = HEX.test(t.y) ? t.y : "#a6e535";
  const n2 = mix(n, "#000000", 0.22), y2 = mix(y, "#ffffff", 0.38);
  /* text on the accent colour: dark (a very dark shade of the accent) unless the accent itself is dark */
  const onY = lum(y) > 0.32 ? mix(y, "#000000", 0.82) : "#ffffff";
  return { "--lb-n": n, "--lb-n2": n2, "--lb-nr": rgb(n).join(","), "--lb-n2r": rgb(n2).join(","), "--lb-y": y, "--lb-y2": y2, "--lb-yr": rgb(y).join(","), "--lb-on-y": onY };
}

const tenantColours = () => !!(window.LB_TENANT && window.LB_TENANT.color);
let CUR = null;
export const currentTheme = () => CUR;

export function findTheme(cfg) {
  const all = [...THEMES, ...((cfg && cfg.custom) || [])];
  return all.find((t) => t.id === (cfg && cfg.active)) || THEMES.find((t) => t.id === DEFAULT_THEME);
}

/* put the theme on <html> (or take it off for a white-label workspace) */
export function applyTheme(t) {
  CUR = t; const st = document.documentElement.style;
  const v = themeVars(t);
  Object.keys(v).forEach((k) => (tenantColours() ? st.removeProperty(k) : st.setProperty(k, v[k])));
  document.documentElement.dataset.theme = tenantColours() ? "brand" : t.id;
  window.dispatchEvent(new CustomEvent("lb-theme", { detail: t }));
}

const CK = "lb_theme_v1";
export function loadThemeCache() { try { return JSON.parse(localStorage.getItem(CK)) || null; } catch { return null; } }

/* start: show the last theme at once (no flash), then ask the server for the current one */
export function initTheme() {
  const c = loadThemeCache(); applyTheme(findTheme(c));
  fetch(defaultServerUrl() + "?action=theme_get", { cache: "no-store" }).then((r) => r.json()).then((j) => {
    if (!j || !j.ok) return; const cfg = j.theme || {};
    try { localStorage.setItem(CK, JSON.stringify(cfg)); } catch { /* full */ }
    applyTheme(findTheme(cfg));
  }).catch(() => {});
}
export function rememberTheme(cfg) { try { localStorage.setItem(CK, JSON.stringify(cfg)); } catch { /* full */ } applyTheme(findTheme(cfg)); }

/* v222: light / dark look — each person's own choice (saved in this browser) */
const MK = "lb_mode_v1";
export const getMode = () => { try { return localStorage.getItem(MK) === "dark" ? "dark" : "light"; } catch { return "light"; } };
export function setMode(m) { try { localStorage.setItem(MK, m); } catch { /* private window */ } document.documentElement.dataset.mode = m; window.dispatchEvent(new CustomEvent("lb-mode", { detail: m })); }
setMode(getMode());
