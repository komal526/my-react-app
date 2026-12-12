// LaunchBuilder v223 — app colour themes + light / dark.
// • The super admin picks the workspace theme in Settings (saved on the server, every account starts with it).
// • Anyone can pick their own theme with the colour dots in the top bar (saved in this browser only).
// • Light / dark is each person's own choice (the moon button in the top bar).
// A theme = main colour n (buttons, dark parts) + accent y (highlights) + optional sidebar colour s.
// A white-label workspace keeps its own colours (they win over the theme).
import { defaultServerUrl } from "./lib.js";

export const THEMES = [
  { id: "emerald", name: "Emerald", n: "#075f45", y: "#a6e535" },
  { id: "midnight", name: "Midnight + Orange", n: "#1e293b", y: "#f97316", s: "#0f172a" },
  { id: "greengold", name: "Green + Gold", n: "#065f46", y: "#f5b82e", s: "#1b3a31" },
  { id: "mint", name: "Midnight + Mint", n: "#1e293b", y: "#2dd4a0", s: "#0f172a" },
  { id: "slate", name: "Slate + Cyan", n: "#334155", y: "#22d3ee", s: "#2b3647" },
  { id: "classic", name: "Navy & gold", n: "#121852", y: "#f5b301" },
];
/* the four dots in the top bar */
export const QUICK = ["midnight", "greengold", "emerald", "slate"];
export const DEFAULT_THEME = "emerald";

const HEX = /^#[0-9a-f]{6}$/i;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c) => "#" + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
const mix = (a, b, t) => hex(rgb(a).map((v, i) => v * (1 - t) + rgb(b)[i] * t));
const lum = (h) => { const [r, g, b] = rgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

/* everything the CSS needs, worked out from the colours (dark = the dark look: the main colour is lifted so buttons still stand out) */
export function themeVars(t, dark = false) {
  let n = HEX.test(t.n) ? t.n : "#075f45"; const y = HEX.test(t.y) ? t.y : "#a6e535";
  const s = HEX.test(t.s || "") ? t.s : mix(n, "#000000", 0.3);
  if (dark) n = mix(n, "#ffffff", lum(n) < 0.1 ? 0.4 : 0.2);   /* dark look: lift the main colour so buttons and links still read on dark cards */
  const n2 = mix(n, "#000000", 0.22), y2 = mix(y, "#ffffff", 0.38);
  /* text on the accent colour: dark (a very dark shade of the accent) unless the accent itself is dark */
  const onY = lum(y) > 0.32 ? mix(y, "#000000", 0.82) : "#ffffff";
  return { "--lb-n": n, "--lb-n2": n2, "--lb-nr": rgb(n).join(","), "--lb-n2r": rgb(n2).join(","), "--lb-y": y, "--lb-y2": y2, "--lb-yr": rgb(y).join(","), "--lb-on-y": onY,
    "--lb-sb": s, "--lb-sb2": mix(s, "#000000", 0.35) };
}

const tenantColours = () => !!(window.LB_TENANT && window.LB_TENANT.color);
/* v228: a white-label workspace that picked one of our themes also has a base colour (color3) → the whole theme is theirs */
const tenantTheme = () => { const T = window.LB_TENANT; return T && HEX.test(T.color3 || "") && HEX.test(T.color || "") ? { id: "brand", name: "Brand", n: T.color3, y: T.color } : null; };
export const mixHex = (a, b, t) => mix(a, b, t);
let CUR = null, CFG = null;
export const currentTheme = () => CUR;

export function findTheme(cfg) {
  const all = [...THEMES, ...((cfg && cfg.custom) || [])];
  return all.find((t) => t.id === (cfg && cfg.active)) || THEMES.find((t) => t.id === DEFAULT_THEME);
}

/* my own pick (top-bar dots) — wins over the workspace theme on this browser */
const PK = "lb_theme_me";
export const myTheme = () => { try { return localStorage.getItem(PK) || ""; } catch { return ""; } };
export function setMyTheme(id, quiet) { try { if (id) localStorage.setItem(PK, id); else localStorage.removeItem(PK); } catch { /* private window */ } applyCurrent(); if (!quiet && window.__lbSavePref) window.__lbSavePref({ pick: id || "" }); }
/* v232: colour themes this account made for itself (Settings → Your themes) */
const MK2 = "lb_theme_my_custom";
export const myCustom = () => { try { const v = JSON.parse(localStorage.getItem(MK2) || "[]"); return Array.isArray(v) ? v.filter((t) => t && HEX.test(t.n || "") && HEX.test(t.y || "")) : []; } catch { return []; } };
export function setMyCustom(list) { try { localStorage.setItem(MK2, JSON.stringify(list || [])); } catch { /* full */ } }
const pickNow = () => { const mine = myTheme(), all = [...THEMES, ...myCustom(), ...(window.LB_TENANT ? window.LB_TENANT.themes || [] : (CFG && CFG.custom) || [])]; return all.find((t) => t.id === mine) || findTheme(CFG); };
/* v228: the theme a white-label workspace uses (its saved colours), or null when it only has an old highlight colour */
export const workspaceTheme = () => tenantTheme();

/* put the theme on <html> (or take it off for a white-label workspace) */
export function applyTheme(t) {   // eslint-disable-line no-param-reassign
  const st = document.documentElement.style, tt = tenantTheme(), mineT = [...THEMES, ...myCustom(), ...((window.LB_TENANT && window.LB_TENANT.themes) || [])].find((x) => x.id === myTheme());
  /* white-label workspace: my own top-bar pick wins, else the workspace's theme, else (old workspaces) only their highlight colour */
  let use = t, strip = false;
  if (tenantColours()) { if (mineT) use = mineT; else if (tt) use = tt; else strip = true; }
  CUR = use;
  const v = themeVars(use, getMode() === "dark");
  if (use === tt && HEX.test(window.LB_TENANT.color2 || "")) v["--lb-y2"] = window.LB_TENANT.color2;
  Object.keys(v).forEach((k) => (strip && !/--lb-sb/.test(k) ? st.removeProperty(k) : st.setProperty(k, v[k])));
  document.documentElement.dataset.theme = strip ? "brand" : use.id;
  t = use;
  window.dispatchEvent(new CustomEvent("lb-theme", { detail: t }));
}
const applyCurrent = () => applyTheme(pickNow());

const CK = "lb_theme_v1";
export function loadThemeCache() { try { return JSON.parse(localStorage.getItem(CK)) || null; } catch { return null; } }

/* start: show the last theme at once (no flash), then ask the server for the current one */
export function initTheme() {
  CFG = loadThemeCache(); applyCurrent();
  fetch(defaultServerUrl() + "?action=theme_get", { cache: "no-store" }).then((r) => r.json()).then((j) => {
    if (!j || !j.ok) return; CFG = j.theme || {};
    try { localStorage.setItem(CK, JSON.stringify(CFG)); } catch { /* full */ }
    applyCurrent();
  }).catch(() => {});
}
export const reapplyTheme = () => applyCurrent();
export function rememberTheme(cfg) { CFG = cfg; try { localStorage.setItem(CK, JSON.stringify(cfg)); } catch { /* full */ } applyCurrent(); }

/* light / dark look — each person's own choice (saved in this browser) */
const MK = "lb_mode_v1";
export function getMode() { try { return localStorage.getItem(MK) === "dark" ? "dark" : "light"; } catch { return "light"; } }
export function setMode(m, quiet) { try { localStorage.setItem(MK, m); } catch { /* private window */ } if (!quiet && window.__lbSavePref) window.__lbSavePref({ mode: m }); document.documentElement.dataset.mode = m; if (CUR) applyCurrent(); window.dispatchEvent(new CustomEvent("lb-mode", { detail: m })); }
document.documentElement.dataset.mode = getMode();
