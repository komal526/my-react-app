// Crecapo capture worker (v157, v169: saves fonts + pictures, copies more pages) — opens a website in a real browser (Playwright / Chromium), captures screenshots,
// extracts its real design system (colours, fonts, spacing, components, motion…), writes design.md + design-tokens.json,
// returns the page as rendered after its JavaScript ran, and compares a copy with the original (visual QA).
// Runs as a background service (see install.sh). PHP puts jobs in lb-data/cap/queue — no PHP request ever waits for a browser.
"use strict";
const fs = require("fs"), path = require("path"), dns = require("dns").promises, net = require("net");
let chromium; try { ({ chromium } = require("playwright")); } catch { ({ chromium } = require(path.join(__dirname, "node_modules", "playwright"))); }

const DATA = process.env.LB_DATA || "/var/www/crecapo.tech/lb-data";
const CAP = path.join(DATA, "cap"), QUEUE = path.join(CAP, "queue");
const ALLOW_LOCAL = process.env.LB_CAP_ALLOW_LOCAL === "1";   // only for local testing — never on the server
const JOB_MS = 120000, NAV_MS = 35000, MAX_SHOT_H = 7000, MAX_CSS = 3_000_000;
fs.mkdirSync(QUEUE, { recursive: true });

/* ---------- safety: only public websites (no localhost, private networks, cloud metadata, odd schemes) ---------- */
function privateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224 || (a === 198 && (b === 18 || b === 19));
  }
  const x = ip.toLowerCase();
  return x === "::1" || x === "::" || x.startsWith("fc") || x.startsWith("fd") || x.startsWith("fe80") || x.startsWith("::ffff:") && privateIp(x.slice(7));
}
const okCache = new Map();
async function safeUrl(u) {
  let p; try { p = new URL(u); } catch { return false; }
  if (!/^https?:$/.test(p.protocol)) return /^(data|blob|about):$/.test(p.protocol);
  if (ALLOW_LOCAL) return true;
  const h = p.hostname.replace(/^\[|\]$/g, "");
  if (/^(localhost|metadata\.google\.internal)$/i.test(h) || h.endsWith(".local") || h.endsWith(".internal")) return false;
  if (okCache.has(h)) return okCache.get(h);
  let ok = false;
  try { const all = net.isIP(h) ? [{ address: h }] : await dns.lookup(h, { all: true }); ok = all.length > 0 && all.every((r) => !privateIp(r.address)); } catch { ok = false; }
  okCache.set(h, ok); if (okCache.size > 500) okCache.delete(okCache.keys().next().value);
  return ok;
}

/* ---------- small helpers ---------- */
const writeJ = (f, o) => { const t = f + ".tmp"; fs.writeFileSync(t, JSON.stringify(o)); fs.renameSync(t, f); };
const STAGES = ["Connecting to website", "Capturing full page", "Inspecting design system", "Extracting assets", "Generating design.md", "Reconstructing website", "Comparing screenshots", "Finalizing website"];
const status = (dir, stage, extra = {}) => { try { writeJ(path.join(dir, "status.json"), { stage, label: STAGES[stage] || "", t: Date.now(), ...extra }); } catch { /* the job folder was removed */ } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let browser = null;
async function getBrowser() {
  if (browser && browser.isConnected()) return browser;
  browser = await chromium.launch({ args: ["--disable-dev-shm-usage", "--disable-gpu", "--no-first-run", "--mute-audio", "--disable-extensions", "--force-webrtc-ip-handling-policy=disable_non_proxied_udp", "--webrtc-ip-handling-policy=disable_non_proxied_udp", "--disable-background-networking"] });
  return browser;
}
async function newContext(w, h, extra = {}) {
  const b = await getBrowser();
  const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: "block", acceptDownloads: false, ignoreHTTPSErrors: false, javaScriptEnabled: true, locale: "en-US",
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36 CrecapoCapture/1.0", ...extra });
  /* every request (page, images, scripts, redirects) is checked — a public page can't make the browser reach the server's private network */
  await ctx.route("**/*", async (route) => { const u = route.request().url(); if (await safeUrl(u)) return route.continue(); return route.abort("blockedbyclient"); });
  /* WebSockets don't pass through route() — check them too */
  if (ctx.routeWebSocket) await ctx.routeWebSocket(/.*/, async (ws) => { if (await safeUrl(ws.url().replace(/^ws/i, "http"))) ws.connectToServer(); else ws.close(); });
  return ctx;
}
async function autoScroll(page) {
  await page.evaluate(async () => {
    const H = () => Math.min(document.documentElement.scrollHeight, 30000);
    for (let y = 0; y < H(); y += 500) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 110)); }
    window.scrollTo(0, H()); await new Promise((r) => setTimeout(r, 400)); window.scrollTo(0, 0);
  }).catch(() => {});
  await sleep(700);
}
async function shot(page, file, full) {
  const h = await page.evaluate(() => document.documentElement.scrollHeight).catch(() => 900);
  const vp = page.viewportSize();
  if (full && h > vp.height) await page.screenshot({ path: file, type: "jpeg", quality: 62, fullPage: true, clip: { x: 0, y: 0, width: vp.width, height: Math.min(h, MAX_SHOT_H) } });
  else await page.screenshot({ path: file, type: "jpeg", quality: 70 });
  return Math.min(h, MAX_SHOT_H);
}

/* ---------- what is measured inside the page (runs in the browser) ---------- */
function extractInPage() {
  const W = innerWidth, out = { notes: [] };
  const hex = (c) => { const m = String(c).match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/); if (!m) return null; if (m[4] !== undefined && +m[4] < 0.06) return null; const h = "#" + [m[1], m[2], m[3]].map((x) => (+x | 0).toString(16).padStart(2, "0")).join(""); return m[4] !== undefined && +m[4] < 0.95 ? h + Math.round(+m[4] * 255).toString(16).padStart(2, "0") : h; };
  const top = (m, n) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => ({ value: k, weight: Math.round(v) }));
  const inc = (m, k, w = 1) => { if (k) m.set(k, (m.get(k) || 0) + w); };
  const vis = (el, r) => r.width > 1 && r.height > 1 && r.bottom > 0 && r.top < 40000;
  const all = [...document.body.querySelectorAll("*")].slice(0, 6000);
  const bg = new Map(), fg = new Map(), border = new Map(), grads = new Map(), fonts = new Map(), sizes = new Map(), weights = new Map(), radii = new Map(), shadows = new Map(), space = new Map(), maxw = new Map(), trans = new Map(), anims = new Map();
  for (const el of all) {
    const r = el.getBoundingClientRect(); if (!vis(el, r)) continue;
    const cs = getComputedStyle(el); if (cs.display === "none" || cs.visibility === "hidden") continue;
    const area = Math.min(r.width * r.height, W * 1200) / 1000;
    inc(bg, hex(cs.backgroundColor), area);
    if (/gradient/.test(cs.backgroundImage)) inc(grads, cs.backgroundImage.slice(0, 300), area);
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1);
    if (own) { const len = el.textContent.trim().length; inc(fg, hex(cs.color), len); inc(fonts, cs.fontFamily.split(",")[0].replace(/["']/g, "").trim(), len); inc(sizes, cs.fontSize, len); inc(weights, cs.fontWeight, len); }
    if (parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== "none") inc(border, hex(cs.borderTopColor), 1);
    if (cs.borderRadius && cs.borderRadius !== "0px") inc(radii, cs.borderRadius, 1);
    if (cs.boxShadow && cs.boxShadow !== "none") inc(shadows, cs.boxShadow.slice(0, 200), 1);
    ["paddingTop", "paddingBottom", "paddingLeft", "marginBottom", "rowGap", "columnGap"].forEach((k) => { const v = parseFloat(cs[k]); if (v >= 4 && v <= 240) inc(space, Math.round(v) + "px", 1); });
    if (cs.maxWidth !== "none" && /px$/.test(cs.maxWidth) && parseFloat(cs.maxWidth) >= 480) inc(maxw, cs.maxWidth, 1);
    if (cs.transitionDuration && cs.transitionDuration !== "0s") inc(trans, `${cs.transitionProperty.split(",")[0]} ${cs.transitionDuration.split(",")[0]} ${cs.transitionTimingFunction.split(",")[0]}`.slice(0, 90), 1);
    if (cs.animationName && cs.animationName !== "none") inc(anims, `${cs.animationName} ${cs.animationDuration} ${cs.animationTimingFunction} ${cs.animationIterationCount}`.slice(0, 120), 1);
  }
  out.colors = { backgrounds: top(bg, 12), text: top(fg, 10), borders: top(border, 6), gradients: top(grads, 8) };
  out.typography = { families: top(fonts, 6), sizes: top(sizes, 12), weights: top(weights, 6), loaded: [...new Set([...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replace(/["']/g, "")))].slice(0, 12) };
  const styleOf = (el) => { const cs = getComputedStyle(el); return { font: cs.fontFamily.split(",")[0].replace(/["']/g, ""), size: cs.fontSize, weight: cs.fontWeight, lineHeight: cs.lineHeight, letterSpacing: cs.letterSpacing, transform: cs.textTransform, color: hex(cs.color) }; };
  out.typography.roles = {};
  ["h1", "h2", "h3", "h4", "p", "nav a", "button", "li", "small", "label", "footer"].forEach((s) => { const el = [...document.querySelectorAll(s)].find((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && e.textContent.trim(); }); if (el) out.typography.roles[s] = { ...styleOf(el), sample: el.textContent.trim().replace(/\s+/g, " ").slice(0, 70) }; });
  out.radius = top(radii, 8); out.shadows = top(shadows, 6); out.spacing = top(space, 12); out.containers = top(maxw, 6);
  /* CSS variables on :root */
  const vars = {}; const rs = getComputedStyle(document.documentElement);
  for (const sh of document.styleSheets) { let rules; try { rules = sh.cssRules; } catch { continue; } for (const r of rules) if (r.selectorText && /(^|,)\s*(:root|html)\s*($|,)/.test(r.selectorText)) for (const p of r.style) if (p.startsWith("--") && Object.keys(vars).length < 120) vars[p] = rs.getPropertyValue(p).trim().slice(0, 120); }
  out.cssVariables = vars;
  /* components */
  const uniq = (list, key) => { const seen = new Set(); return list.filter((x) => { const k = key(x); if (seen.has(k)) return false; seen.add(k); return true; }); };
  const comp = (el, i) => { const cs = getComputedStyle(el), r = el.getBoundingClientRect(); el.setAttribute("data-lbcap", i); return { tag: el.tagName.toLowerCase(), text: el.textContent.trim().replace(/\s+/g, " ").slice(0, 40), width: Math.round(r.width), height: Math.round(r.height), background: hex(cs.backgroundColor) || (/gradient/.test(cs.backgroundImage) ? cs.backgroundImage.slice(0, 160) : "transparent"), color: hex(cs.color), padding: cs.padding, radius: cs.borderRadius, border: parseFloat(cs.borderTopWidth) ? `${cs.borderTopWidth} ${cs.borderTopStyle} ${hex(cs.borderTopColor)}` : "none", shadow: cs.boxShadow === "none" ? "none" : cs.boxShadow.slice(0, 160), font: `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily.split(",")[0].replace(/["']/g, "")}`, transition: cs.transitionDuration !== "0s" ? `${cs.transitionProperty.split(",")[0]} ${cs.transitionDuration.split(",")[0]}` : "none" }; };
  let ci = 0;
  const btnEls = [...document.querySelectorAll("button, a[class*=btn], a[class*=button], [role=button], input[type=submit], a[class*=cta]")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 30 && r.height > 20 && r.height < 120; });
  out.buttons = uniq(btnEls.map((e) => comp(e, "b" + ci++)), (x) => x.background + x.radius + x.color + x.padding).slice(0, 6);
  const cardEls = all.filter((e) => { const r = e.getBoundingClientRect(); if (r.width < 150 || r.width > W * 0.6 || r.height < 100) return false; const cs = getComputedStyle(e); return (parseFloat(cs.borderTopLeftRadius) >= 6 || cs.boxShadow !== "none" || parseFloat(cs.borderTopWidth) > 0) && (hex(cs.backgroundColor) || /gradient|url/.test(cs.backgroundImage)) && e.textContent.trim().length > 10; });
  out.cards = uniq(cardEls.map((e) => comp(e, "c" + ci++)), (x) => x.background + x.radius + x.shadow).slice(0, 6);
  const inputs = [...document.querySelectorAll("input:not([type=hidden]):not([type=submit]), textarea, select")].filter((e) => e.getBoundingClientRect().width > 40);
  out.inputs = uniq(inputs.map((e) => comp(e, "i" + ci++)), (x) => x.background + x.radius + x.border).slice(0, 4);
  const hd = document.querySelector("header") || document.querySelector("nav");
  if (hd) { const cs = getComputedStyle(hd), r = hd.getBoundingClientRect(); out.navigation = { height: Math.round(r.height), position: cs.position, background: hex(cs.backgroundColor) || cs.backgroundImage.slice(0, 120), backdrop: cs.backdropFilter || "none", links: [...hd.querySelectorAll("a")].map((a) => a.textContent.trim()).filter(Boolean).slice(0, 12), linkStyle: (() => { const a = hd.querySelector("nav a, a"); return a ? styleOf(a) : null; })() }; }
  else out.notes.push("No <header> or <nav> found — the navigation may be built differently.");
  /* page structure: the big blocks from top to bottom */
  let root = document.body; while (root.children.length === 1 && root.firstElementChild.children.length) root = root.firstElementChild;
  const mainEl = root.querySelector(":scope > main"); const blocks = [...(mainEl ? [...root.children].flatMap((k) => (k === mainEl ? [...mainEl.children] : [k])) : root.children)];
  out.structure = blocks.map((el) => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el); if (r.height < 30 || cs.display === "none") return null; const h = el.querySelector("h1,h2,h3"); const inner = /grid|flex/.test(cs.display) ? el : el.querySelector(":scope > div") || el; const ics = getComputedStyle(inner);
    return { tag: el.tagName.toLowerCase(), id: el.id || "", cls: (typeof el.className === "string" ? el.className : "").split(/\s+/).slice(0, 3).join(" "), top: Math.round(r.top + scrollY), height: Math.round(r.height), background: hex(cs.backgroundColor) || (cs.backgroundImage !== "none" ? cs.backgroundImage.slice(0, 120) : "transparent"), padding: `${cs.paddingTop} ${cs.paddingBottom}`, layout: ics.display + (ics.display.includes("grid") ? " " + ics.gridTemplateColumns.split(" ").length + " cols" : ics.display.includes("flex") ? " " + ics.flexDirection : ""), heading: h ? h.textContent.trim().replace(/\s+/g, " ").slice(0, 80) : "", images: el.querySelectorAll("img").length, buttons: el.querySelectorAll("button,a[class*=btn]").length, forms: el.querySelectorAll("form").length }; }).filter(Boolean).slice(0, 40);
  /* assets */
  out.assets = { images: [...document.images].filter((im) => im.currentSrc || im.src).slice(0, 80).map((im) => { const r = im.getBoundingClientRect(), cs = getComputedStyle(im); return { src: im.currentSrc || im.src, alt: im.alt || "", natural: `${im.naturalWidth}x${im.naturalHeight}`, shown: `${Math.round(r.width)}x${Math.round(r.height)}`, ratio: r.height ? +(r.width / r.height).toFixed(2) : null, fit: cs.objectFit, position: cs.objectPosition }; }),
    backgrounds: [...new Set(all.map((e) => (getComputedStyle(e).backgroundImage.match(/url\(["']?([^"')]+)/) || [])[1]).filter(Boolean))].slice(0, 40),
    svgs: document.querySelectorAll("svg").length, videos: [...document.querySelectorAll("video source, video[src]")].map((v) => v.src).slice(0, 6), iframes: [...document.querySelectorAll("iframe")].map((f) => f.src).filter(Boolean).slice(0, 6),
    favicon: (document.querySelector("link[rel~=icon]") || {}).href || "", ogImage: (document.querySelector("meta[property='og:image']") || {}).content || "" };
  /* breakpoints, keyframes, motion */
  const bps = new Map(), kfs = new Set();
  const walk = (rules) => { for (const r of rules) { if (r.media) { (r.media.mediaText.match(/(min|max)-width:\s*([\d.]+)(px|em|rem)/g) || []).forEach((m) => inc(bps, m.replace(/\s+/g, ""), 1)); try { walk(r.cssRules); } catch { /* */ } } else if (r.type === 7 || r.constructor.name === "CSSKeyframesRule") kfs.add(r.name); else if (r.cssRules) { try { walk(r.cssRules); } catch { /* */ } } } };
  for (const sh of [...document.styleSheets, ...(document.adoptedStyleSheets || [])]) { try { walk(sh.cssRules); } catch { /* cross-origin sheet — read by the worker instead */ } }
  out.breakpoints = top(bps, 10);
  const libs = []; [["gsap", "GSAP"], ["ScrollTrigger", "GSAP ScrollTrigger"], ["AOS", "AOS (animate on scroll)"], ["WOW", "WOW.js"], ["Swiper", "Swiper slider"], ["lenis", "Lenis smooth scroll"], ["Lenis", "Lenis smooth scroll"], ["lottie", "Lottie"], ["anime", "anime.js"], ["Splide", "Splide slider"], ["jQuery", "jQuery"], ["__NEXT_DATA__", "Next.js"], ["__NUXT__", "Nuxt"], ["elementorFrontend", "Elementor"]].forEach(([g, n]) => { try { if (window[g]) libs.push(n); } catch { /* */ } });
  if (document.querySelector("[data-aos]")) libs.push("data-aos attributes"); if (document.querySelector("[data-framer-name],[data-framer-component-type]")) libs.push("Framer"); if (document.querySelector(".w-nav,[data-wf-page]")) libs.push("Webflow");
  out.motion = { keyframes: [...kfs].slice(0, 30), animated: top(anims, 10), transitions: top(trans, 10), running: (document.getAnimations ? document.getAnimations().length : 0), libraries: [...new Set(libs)], smoothScroll: getComputedStyle(document.documentElement).scrollBehavior, sticky: all.filter((e) => /sticky|fixed/.test(getComputedStyle(e).position) && e.getBoundingClientRect().height < 200 && e.getBoundingClientRect().width > W * 0.5).length };
  out.meta = { bodyBg: hex(getComputedStyle(document.body).backgroundColor) || hex(getComputedStyle(document.documentElement).backgroundColor) || "#ffffff", title: document.title, description: (document.querySelector("meta[name=description]") || {}).content || "", lang: document.documentElement.lang || "", height: document.documentElement.scrollHeight, width: W, textLength: document.body.innerText.length };
  /* links to the site's other pages */
  const host = location.host, seen = new Set([location.href.split("#")[0].replace(/\/$/, "")]);
  out.pages = [...document.querySelectorAll("a[href]")].map((a) => ({ url: a.href.split("#")[0].replace(/\/$/, ""), text: a.textContent.trim().replace(/\s+/g, " ") })).filter((x) => { try { const u = new URL(x.url); if (u.host !== host || !x.text || x.text.length > 40 || seen.has(x.url) || /\.(pdf|jpe?g|png|zip)$|\/(wp-admin|login|cart|checkout|account)/i.test(u.pathname)) return false; seen.add(x.url); return true; } catch { return false; } }).slice(0, 12);
  if (out.meta.textLength < 200) out.notes.push("Very little text was found on the page — it may block automated browsers or need a login.");
  return out;
}

/* the CSS the rendered page really uses: every stylesheet (also cross-origin and CSS-in-JS), rules matched against the live DOM */
function cssInPage(external) {
  const absol = (txt, base) => txt.replace(/url\(\s*(["']?)([^"')]+)\1\s*\)/g, (m, q, u) => { if (/^(data:|https?:|#)/i.test(u)) return m; try { return `url("${new URL(u, base).href}")`; } catch { return m; } });
  const sel = (s) => { const x = s.replace(/(?<!\\)::?(before|after|placeholder|selection|marker|first-line|first-letter|-webkit-[\w-]+|-moz-[\w-]+)(\([^)]*\))?/g, "").replace(/(?<!\\):(hover|focus|focus-visible|focus-within|active|visited|target|checked|disabled|enabled|link|placeholder-shown|autofill)(?![\w\\-])/g, "")
    /* v171: rules for states the site's JavaScript switches on (menu open, tab active, accordion shown…) are kept too */
    .replace(/\.(open|opened|show|shown|active|is-[\w-]+|has-[\w-]+|w--[\w-]+|expanded|visible|toggled|menu-open|nav-open|collapsed|in|current|selected|hover|focus|aos-animate|animated|sticky|scrolled|fixed)(?![\w\\-])/g, "")
    .replace(/\[aria-(expanded|selected|hidden|current|pressed)[^\]]*\]|\[data-state[^\]]*\]|\[open\]/g, "").trim(); if (!x) return true; try { return !!document.querySelector(x); } catch { return true; } };
  const keep = (rules, base, depth = 0) => {
    let o = "";
    for (const r of rules) {
      try {
        /* v179: nested CSS (Tailwind v4 writes md:/hover: variants as rules INSIDE a rule) — keep the whole body, not just its own declarations */
        if (r.selectorText !== undefined && r.style) { const ks = r.selectorText.split(",").filter((s) => sel(s.trim())); if (ks.length) { const ct = r.cssRules && r.cssRules.length ? r.cssText : ""; o += ks.join(",") + "{" + (ct ? ct.slice(ct.indexOf("{") + 1, ct.lastIndexOf("}")) : r.style.cssText) + "}"; } }
        else if (r.type === 7 || r.type === 5 || /Keyframes|FontFace|Property|LayerStatement|FontFeatureValues|CounterStyle/.test(r.constructor.name)) o += r.cssText;
        else if (r.styleSheet) { try { o += keep(r.styleSheet.cssRules, r.styleSheet.href || base, depth + 1); } catch { /* cross-origin @import */ } }
        else if (r.cssRules && depth < 5) { const inner = keep(r.cssRules, base, depth + 1); if (inner) o += r.cssText.slice(0, r.cssText.indexOf("{")).trim() + "{" + inner + "}"; }
      } catch { /* skip a strange rule */ }
    }
    return absol(o, base);
  };
  let css = "", readable = 0, blocked = 0;
  for (const sh of [...document.styleSheets, ...(document.adoptedStyleSheets || [])]) {
    let rules = null; try { rules = sh.cssRules; } catch { rules = null; }
    if (rules) { readable++; css += "\n" + keep(rules, sh.href || location.href); continue; }
    const txt = sh.href && external[sh.href];
    if (txt) { try { const c = new CSSStyleSheet(); c.replaceSync(txt.replace(/@import[^;]+;/g, "")); css += "\n" + keep(c.cssRules, sh.href); readable++; } catch { blocked++; } } else blocked++;
  }
  return { css, readable, blocked };
}

/* the page as rendered after its JavaScript ran — scripts removed, every address made absolute (so nothing breaks on another domain) */
function renderedHtml() {
  const abs = (u) => { try { return new URL(u, location.href).href; } catch { return u; } };
  const d = document.documentElement.cloneNode(true);
  d.querySelectorAll("script,noscript,[data-lbcap]").forEach((e) => (e.tagName === "SCRIPT" || e.tagName === "NOSCRIPT" ? e.remove() : e.removeAttribute("data-lbcap")));
  d.querySelectorAll("img").forEach((im, i) => { const live = document.images[i]; if (live && live.currentSrc) { im.setAttribute("src", live.currentSrc); im.removeAttribute("srcset"); im.removeAttribute("sizes"); } else if (im.getAttribute("src")) im.setAttribute("src", abs(im.getAttribute("src"))); im.removeAttribute("loading"); });
  d.querySelectorAll("source[srcset],img[srcset]").forEach((x) => x.setAttribute("srcset", x.getAttribute("srcset").split(",").map((p) => { const [u, ...r] = p.trim().split(/\s+/); return [abs(u), ...r].join(" "); }).join(", ")));
  d.querySelectorAll("a[href]").forEach((a) => { const h = a.getAttribute("href"); if (!/^(#|mailto:|tel:|javascript:)/i.test(h)) a.setAttribute("href", abs(h)); });
  d.querySelectorAll("video[src],video[poster],source[src],audio[src],link[href]").forEach((x) => ["src", "poster", "href"].forEach((k) => { if (x.getAttribute(k)) x.setAttribute(k, abs(x.getAttribute(k))); }));
  d.querySelectorAll("[style*='url(']").forEach((x) => x.setAttribute("style", x.getAttribute("style").replace(/url\(\s*(["']?)([^"')]+)\1\s*\)/g, (m, q, u) => (/^(data:|https?:)/i.test(u) ? m : `url("${abs(u)}")`))));
  return "<!DOCTYPE html>" + d.outerHTML;
}

async function motionSample() {
  const H = innerHeight, Wd = innerWidth, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  window.scrollTo(0, 0); await wait(500);
  const els = [...document.querySelectorAll("body *")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && r.bottom > 0 && r.top < H * 1.6 && r.width < Wd * 0.98; }).slice(0, 3000);
  const snap = () => els.map((e) => { const s = getComputedStyle(e); return s.transform + "|" + s.opacity; });
  const a = snap(); await wait(450); const b = snap();
  const css = (e) => (e.getAnimations ? e.getAnimations().some((x) => (typeof CSSAnimation !== "undefined" && x instanceof CSSAnimation) || (typeof CSSTransition !== "undefined" && x instanceof CSSTransition)) : false);
  const moving = els.filter((e, i) => a[i] !== b[i] && !css(e));
  const pick = moving.filter((e) => !moving.some((o) => o !== e && o.contains(e))).slice(0, 40);
  if (!pick.length) return { css: "", n: 0 };
  const N = 13, fr = pick.map(() => []);
  for (let f = 0; f < N; f++) { pick.forEach((e, i) => { const s = getComputedStyle(e); fr[i].push([s.transform, s.opacity]); }); await wait(200); }
  let out = "";
  pick.forEach((e, i) => {
    const k = fr[i]; if (new Set(k.map((x) => x.join())).size < 3) return;
    e.setAttribute("data-lb-mo", String(i));
    out += `@keyframes lbmo${i}{${k.map((x, j) => `${((j / (N - 1)) * 100).toFixed(1)}%{transform:${x[0]};opacity:${x[1]}}`).join("")}}[data-lb-mo="${i}"]{animation:lbmo${i} ${((N - 1) * 0.2).toFixed(1)}s linear infinite alternate!important}\n`;
  });
  return { css: out, n: (out.match(/@keyframes/g) || []).length };
}

/* v169: the site's fonts and pictures are saved too (so the copy keeps the real fonts and images, even when the site blocks hot-linking) */
const MAX_ASSETS = 40e6, MAX_ASSET = 8e6, MAX_FONT = 3e6;
const EXT = { "font/woff2": "woff2", "font/woff": "woff", "application/font-woff": "woff", "application/font-woff2": "woff2", "font/ttf": "ttf", "font/otf": "otf", "application/x-font-ttf": "ttf", "application/x-font-woff": "woff", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/svg+xml": "svg", "image/avif": "avif", "image/x-icon": "ico", "image/vnd.microsoft.icon": "ico" };
function assetRecorder(dir) {
  const ad = path.join(dir, "assets"); fs.mkdirSync(ad, { recursive: true });
  const mf = path.join(dir, "assets.json"); let map = {}; try { map = JSON.parse(fs.readFileSync(mf, "utf8")); } catch { /* new */ }
  let total = Object.values(map).reduce((n, a) => n + (a.bytes || 0), 0); const pending = [];
  const onResponse = (r) => { pending.push((async () => {
    try {
      const t = r.request().resourceType(); if (t !== "font" && t !== "image") return;
      const u = r.url(); if (!/^https?:/i.test(u) || map[u] || r.status() !== 200) return;
      const ct = String(r.headers()["content-type"] || "").split(";")[0].trim().toLowerCase();
      let ext = EXT[ct]; if (!ext) { const m = u.split(/[?#]/)[0].match(/\.(woff2?|ttf|otf|jpe?g|png|webp|gif|svg|avif|ico)$/i); ext = m ? m[1].toLowerCase().replace("jpeg", "jpg") : ""; }
      if (!ext) return; const font = /^(woff2?|ttf|otf)$/.test(ext);
      const b = await r.body(); if (!b || b.length < 16 || b.length > (font ? MAX_FONT : MAX_ASSET) || total + b.length > MAX_ASSETS) return;
      const name = require("crypto").createHash("sha1").update(b).digest("hex").slice(0, 24) + "." + ext;
      if (!fs.existsSync(path.join(ad, name))) fs.writeFileSync(path.join(ad, name), b);
      total += b.length; map[u] = { file: name, type: font ? "font" : "image", bytes: b.length };
    } catch { /* the response went away */ }
  })()); };
  const save = async () => { await Promise.all(pending); writeJ(mf, map); return Object.keys(map).length; };
  return { onResponse, save };
}

/* ---------- design.md + design-tokens.json from the measured evidence (no guessing) ---------- */
function satur(h) { const m = /^#([0-9a-f]{6})/i.exec(h || ""); if (!m) return 0; const n = parseInt(m[1], 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx === 0 ? 0 : (mx - mn) / mx; }
function lum(h) { const m = /^#([0-9a-f]{6})/i.exec(h || ""); if (!m) return 1; const n = parseInt(m[1], 16); return (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255; }
function tokens(x) {
  const bgs = x.colors.backgrounds.map((c) => c.value), txt = x.colors.text.map((c) => c.value);
  const btnBgs = (x.buttons || []).map((b) => b.background).filter((c) => /^#/.test(c));
  const brand = [...btnBgs, ...bgs, ...txt].find((c) => satur(c) > 0.35 && lum(c) > 0.08 && lum(c) < 0.92) || txt[0] || "#000000";
  const accent = [...btnBgs, ...bgs, ...txt].find((c) => c !== brand && satur(c) > 0.35 && lum(c) > 0.08) || brand;
  return {
    $source: x.url, $captured: new Date().toISOString(),
    color: { primary: brand, accent, background: x.meta.bodyBg || bgs[0] || "#ffffff", surface: bgs.find((c) => c !== x.meta.bodyBg && /^#[0-9a-f]{6}$/i.test(c)) || bgs[0] || "#ffffff", text: txt[0] || "#000000", mutedText: txt.find((c, i) => i > 0 && (lum(c) < 0.5) === (lum(txt[0]) < 0.5)) || txt[0] || "#555555", border: (x.colors.borders[0] || {}).value || null, palette: [...new Set([...bgs, ...txt])].slice(0, 16), gradients: x.colors.gradients.map((g) => g.value) },
    font: { heading: (x.typography.roles.h1 || x.typography.roles.h2 || {}).font || (x.typography.families[0] || {}).value, body: (x.typography.roles.p || {}).font || (x.typography.families[0] || {}).value, loaded: x.typography.loaded },
    type: Object.fromEntries(Object.entries(x.typography.roles).map(([k, v]) => [k, { size: v.size, weight: v.weight, lineHeight: v.lineHeight, letterSpacing: v.letterSpacing, transform: v.transform, color: v.color }])),
    radius: x.radius.map((r) => r.value), shadow: x.shadows.map((s) => s.value), spacing: x.spacing.map((s) => s.value), container: x.containers.map((c) => c.value),
    breakpoints: x.breakpoints.map((b) => b.value), cssVariables: x.cssVariables,
    components: { button: x.buttons, card: x.cards, input: x.inputs, navigation: x.navigation || null },
    motion: { keyframes: x.motion.keyframes, animations: x.motion.animated.map((a) => a.value), transitions: x.motion.transitions.map((t) => t.value), libraries: x.motion.libraries, hover: x.hover || [] },
  };
}
function designMd(x, t) {
  const L = [], li = (a) => a.map((s) => "- " + s).join("\n");
  const row = (o) => Object.entries(o).filter(([, v]) => v && v !== "none").map(([k, v]) => `${k}: \`${v}\``).join(" · ");
  L.push(`# DESIGN.md — ${x.meta.title || x.url}`, "", `Source: ${x.url}  `, `Captured: ${new Date().toUTCString()} in a real Chromium browser (desktop 1440px, tablet 820px, mobile 390px).`, "");
  L.push("## 1. Overview", `Page height at desktop: ${x.meta.height}px · ${x.structure.length} main blocks · ${x.assets.images.length} images · ${x.assets.svgs} SVGs · language: ${x.meta.lang || "not set"}.`, x.meta.description ? `Description: ${x.meta.description}` : "", "");
  L.push("## 2. Colour tokens", `- **Primary:** \`${t.color.primary}\`  - **Accent:** \`${t.color.accent}\``, `- **Background:** \`${t.color.background}\`  - **Surface:** \`${t.color.surface}\``, `- **Text:** \`${t.color.text}\`  - **Muted text:** \`${t.color.mutedText}\`${t.color.border ? `  - **Border:** \`${t.color.border}\`` : ""}`, "", "Backgrounds by area: " + x.colors.backgrounds.map((c) => `\`${c.value}\``).join(" "), "Text colours by amount of text: " + x.colors.text.map((c) => `\`${c.value}\``).join(" "), x.colors.gradients.length ? "Gradients:\n" + li(x.colors.gradients.map((g) => "`" + g.value + "`")) : "No gradients found.", "");
  L.push("## 3. Typography", `Heading font: **${t.font.heading || "?"}** · Body font: **${t.font.body || "?"}** · Loaded web fonts: ${t.font.loaded.join(", ") || "none detected"}`, "", "| Role | Size | Weight | Line height | Letter spacing | Colour | Sample |", "|---|---|---|---|---|---|---|", ...Object.entries(x.typography.roles).map(([k, v]) => `| ${k} | ${v.size} | ${v.weight} | ${v.lineHeight} | ${v.letterSpacing} | ${v.color} | ${v.sample.replace(/\|/g, "/")} |`), "", "Most used sizes: " + x.typography.sizes.map((s) => s.value).join(", "), "");
  L.push("## 4. Spacing & layout", "Spacing scale (most used): " + t.spacing.join(", "), "Container widths: " + (t.container.join(", ") || "none set (full width)"), "Corner radius: " + (t.radius.join(", ") || "square corners"), "Shadows:\n" + (t.shadow.length ? li(t.shadow.map((s) => "`" + s + "`")) : "- none"), "");
  L.push("## 5. Components");
  if (x.navigation) L.push(`**Navigation** — height ${x.navigation.height}px, position ${x.navigation.position}, background ${x.navigation.background}${x.navigation.backdrop !== "none" ? ", backdrop " + x.navigation.backdrop : ""}. Links: ${x.navigation.links.join(" · ")}`);
  L.push("", "**Buttons**", ...(x.buttons.length ? x.buttons.map((b) => `- "${b.text}" — ${row({ background: b.background, color: b.color, padding: b.padding, radius: b.radius, border: b.border, shadow: b.shadow, font: b.font, transition: b.transition })}`) : ["- none found"]));
  if (x.hover && x.hover.length) L.push("", "**Hover states (measured)**", ...x.hover.map((h) => `- ${h.what}: ${h.changes.join("; ")}`));
  L.push("", "**Cards**", ...(x.cards.length ? x.cards.map((c) => `- ${c.width}×${c.height} — ${row({ background: c.background, radius: c.radius, border: c.border, shadow: c.shadow, padding: c.padding })}`) : ["- none found"]));
  if (x.inputs.length) L.push("", "**Form fields**", ...x.inputs.map((c) => `- ${c.tag} — ${row({ background: c.background, border: c.border, radius: c.radius, padding: c.padding, font: c.font })}`));
  L.push("", "## 6. Page structure (top to bottom)", "| # | Block | Top | Height | Background | Layout | Heading |", "|---|---|---|---|---|---|---|", ...x.structure.map((s, i) => `| ${i + 1} | ${s.tag}${s.id ? "#" + s.id : ""}${s.cls ? " ." + s.cls.split(" ")[0] : ""} | ${s.top} | ${s.height} | ${String(s.background).slice(0, 40)} | ${s.layout} | ${s.heading.replace(/\|/g, "/")} |`), "");
  L.push("## 7. Images & assets", `${x.assets.images.length} images (first ones):`, li(x.assets.images.slice(0, 15).map((im) => `${im.src} — shown ${im.shown} (natural ${im.natural}), fit ${im.fit}`)), x.assets.backgrounds.length ? "Background images:\n" + li(x.assets.backgrounds.slice(0, 10)) : "", x.assets.videos.length ? "Videos: " + x.assets.videos.join(", ") : "", "");
  L.push("## 8. Motion", "Libraries detected: " + (x.motion.libraries.join(", ") || "none"), "Keyframes: " + (x.motion.keyframes.join(", ") || "none"), "Running animations: " + x.motion.running, "Animated elements:\n" + (x.motion.animated.length ? li(x.motion.animated.map((a) => `\`${a.value}\` ×${a.weight}`)) : "- none"), "Transitions:\n" + (x.motion.transitions.length ? li(x.motion.transitions.map((a) => `\`${a.value}\` ×${a.weight}`)) : "- none"), `Sticky/fixed bars: ${x.motion.sticky} · smooth scroll: ${x.motion.smoothScroll}`, "");
  L.push("## 9. Responsive rules", "Breakpoints in the CSS: " + (t.breakpoints.join(", ") || "none found"), "See the tablet (820px) and mobile (390px) screenshots for the real stacking order.", "");
  L.push("## 10. Content hierarchy", li(x.structure.filter((s) => s.heading).map((s) => s.heading)), "");
  L.push("## 11. Do's and don'ts", li([`Use ${t.color.primary} for primary actions; keep backgrounds ${t.color.background} / ${t.color.surface}.`, `Headings in ${t.font.heading || "the heading font"}, body text in ${t.font.body || "the body font"} — keep the measured sizes.`, `Keep corners at ${t.radius[0] || "0px"} and the measured shadows — don't add new effects.`, "Keep the section order and the layouts listed in section 6.", "Don't replace images with stock photos; use the listed addresses."]), "");
  L.push("## 12. Reconstruction instructions", li(["Rebuild every block of section 6 in the same order with the same height, background and layout.", "Use the colour, type, spacing, radius and shadow tokens exactly (see design-tokens.json).", "Recreate the motion of section 8 with CSS (@keyframes, transitions) and data-lb-anim for scroll reveals.", "Match the tablet and mobile screenshots at 820px and 390px."]), "");
  L.push("## 13. Confidence & missing information", li([`Stylesheets read: ${x.cssStats.readable}, not readable: ${x.cssStats.blocked}.`, ...x.notes, x.motion.libraries.some((l) => /GSAP|anime|Lottie|Swiper|Splide/.test(l)) ? "Some motion is made by JavaScript libraries — it can only be approximated with CSS." : "Motion is CSS-based and can be copied directly.", "Hover states were measured on up to 4 buttons/cards only."]));
  return L.filter((s) => s !== undefined).join("\n");
}

/* ---------- jobs ---------- */
async function capture(job, dir) {
  const ext = {}; let extLen = 0;
  status(dir, 0);
  if (!(await safeUrl(job.url))) throw new Error("This address can't be opened (only public websites are allowed).");
  const ctx = await newContext(1440, 900);
  try {
    const page = await ctx.newPage();
    page.on("response", async (r) => { try { if (r.request().resourceType() === "stylesheet" && r.ok() && extLen < MAX_CSS) { const t = await r.text(); extLen += t.length; ext[r.url()] = t; } } catch { /* */ } });
    const rec = assetRecorder(dir); page.on("response", rec.onResponse);
    page.on("dialog", (d) => d.dismiss().catch(() => {}));
    let resp; try { resp = await page.goto(job.url, { waitUntil: "domcontentloaded", timeout: NAV_MS }); } catch (e) { throw new Error("The website didn't open in time or refused the browser (" + String(e.message).split("\n")[0].slice(0, 80) + ")."); }
    if (resp && resp.status() >= 400) throw new Error(`The website answered with error ${resp.status()} — it may block automated browsers or need a login.`);
    if (!(await safeUrl(page.url()))) throw new Error("The website redirected to an address that isn't allowed.");
    await page.waitForLoadState("networkidle", { timeout: 12000 }).catch(() => {});
    status(dir, 1);
    await autoScroll(page);
    await page.waitForLoadState("networkidle", { timeout: 6000 }).catch(() => {});
    const shots = {};
    shots.desktop = { file: "desktop.jpg", h: await shot(page, path.join(dir, "desktop.jpg"), true) }; await shot(page, path.join(dir, "desktop-top.jpg"), false);
    status(dir, 2);
    const x = await page.evaluate(extractInPage); x.url = page.url();
    /* hover states: measure how up to 4 buttons / 2 cards change */
    x.hover = [];
    for (const sel of [...x.buttons.slice(0, 4).map((_, i) => i), ...x.cards.slice(0, 2).map((_, i) => "c" + i)]) {
      const id = typeof sel === "number" ? "b" + sel : sel, el = page.locator(`[data-lbcap^="${id[0]}"]`).nth(typeof sel === "number" ? sel : +id.slice(1));
      try {
        const before = await el.evaluate((e) => { const c = getComputedStyle(e); return { bg: c.backgroundColor, color: c.color, transform: c.transform, shadow: c.boxShadow, border: c.borderColor, opacity: c.opacity }; });
        await el.hover({ timeout: 1500 }); await sleep(450);
        const after = await el.evaluate((e) => { const c = getComputedStyle(e); return { bg: c.backgroundColor, color: c.color, transform: c.transform, shadow: c.boxShadow, border: c.borderColor, opacity: c.opacity }; });
        const ch = Object.keys(before).filter((k) => before[k] !== after[k]).map((k) => `${k} ${before[k]} → ${after[k]}`.slice(0, 160));
        if (ch.length) x.hover.push({ what: (typeof sel === "number" ? "button " : "card ") + (await el.evaluate((e) => e.textContent.trim().slice(0, 30))), changes: ch });
      } catch { /* not hoverable */ }
    }
    await page.mouse.move(0, 0); await page.evaluate(() => window.scrollTo(0, 0)).catch(() => {});
    status(dir, 3);
    const c = await page.evaluate(cssInPage, ext); x.cssStats = { readable: c.readable, blocked: c.blocked };
    /* v171: movement made by the site's JavaScript (floating arrows, moving badges, sliders…) is recorded frame by frame and becomes CSS animation */
    const mo = await page.evaluate(motionSample).catch(() => ({ css: "", n: 0 })); if (mo.css) c.css += "\n/* Crecapo: movement recorded from the original page */\n" + mo.css; x.motionRecorded = mo.n;
    const html = await page.evaluate(renderedHtml);
    const fonts = await page.evaluate(() => [...document.querySelectorAll("link[rel=stylesheet][href*='fonts.googleapis'], link[rel=stylesheet][href*='use.typekit'], link[rel=stylesheet][href*='fonts.bunny']")].map((l) => l.href));
    fs.writeFileSync(path.join(dir, "rendered.html"), html); fs.writeFileSync(path.join(dir, "styles.css"), c.css);
    /* tablet + mobile */
    for (const [k, w, h] of [["tablet", 820, 1180], ["mobile", 390, 844]]) {
      await page.setViewportSize({ width: w, height: h }); await sleep(700); await autoScroll(page);
      shots[k] = { file: k + ".jpg", h: await shot(page, path.join(dir, k + ".jpg"), true) };
      x["structure_" + k] = await page.evaluate(() => { let root = document.body; while (root.children.length === 1 && root.firstElementChild.children.length) root = root.firstElementChild; return [...root.children].map((el) => { const r = el.getBoundingClientRect(); return r.height > 30 ? { tag: el.tagName.toLowerCase(), top: Math.round(r.top + scrollY), height: Math.round(r.height) } : null; }).filter(Boolean).slice(0, 40); }).catch(() => []);
    }
    status(dir, 4);
    x.assetsSaved = await rec.save();
    const t = tokens(x);
    fs.writeFileSync(path.join(dir, "design.md"), designMd(x, t));
    writeJ(path.join(dir, "design-tokens.json"), t);
    writeJ(path.join(dir, "result.json"), { ok: true, url: x.url, title: x.meta.title, fonts, shots, extraction: x, tokens: t, cssBytes: c.css.length, htmlBytes: html.length, thin: x.meta.textLength < 200 });
    status(dir, 5, { done: true });
  } finally { await ctx.close().catch(() => {}); }
}

/* v169: more pages of the same site — each opened in the real browser (after its JavaScript ran), with its CSS and assets */
async function pages(job, dir) {
  const list = (job.urls || []).slice(0, 10), out = [], pd = path.join(dir, "pages"); fs.mkdirSync(pd, { recursive: true });
  const rec = assetRecorder(dir);
  for (let i = 0; i < list.length; i++) {
    status(dir, 1, { pages: true, label: `Copying page ${i + 1} of ${list.length}`, n: i, of: list.length });
    const u = list[i], row = { url: u, file: "p" + i };
    if (!(await safeUrl(u))) { out.push({ ...row, error: "not allowed" }); continue; }
    const ctx = await newContext(1440, 900); const ext = {}; let extLen = 0;
    try {
      const page = await ctx.newPage(); page.on("dialog", (d) => d.dismiss().catch(() => {}));
      page.on("response", async (r) => { try { if (r.request().resourceType() === "stylesheet" && r.ok() && extLen < MAX_CSS) { const t = await r.text(); extLen += t.length; ext[r.url()] = t; } } catch { /* */ } });
      page.on("response", rec.onResponse);
      const resp = await page.goto(u, { waitUntil: "domcontentloaded", timeout: NAV_MS });
      if (resp && resp.status() >= 400) throw new Error("error " + resp.status());
      await page.waitForLoadState("networkidle", { timeout: 10000 }).catch(() => {});
      await autoScroll(page); await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {});
      const c = await page.evaluate(cssInPage, ext), html = await page.evaluate(renderedHtml);
      fs.writeFileSync(path.join(pd, row.file + ".html"), html); fs.writeFileSync(path.join(pd, row.file + ".css"), c.css);
      out.push({ ...row, final: page.url(), title: await page.title(), text: await page.evaluate(() => (document.body.innerText || "").length) });
    } catch (e) { out.push({ ...row, error: String(e.message || e).split("\n")[0].slice(0, 120) }); }
    finally { await ctx.close().catch(() => {}); }
  }
  await rec.save();
  writeJ(path.join(dir, "pages.json"), out);
  status(dir, 5, { done: true, pages: true });
}

/* visual QA: draw the copy at the same sizes and compare it with the original screenshots, block by block */
async function compare(job, dir) {
  status(dir, 6, { cmp: true });
  /* the copy is only drawn, never run: its scripts and network calls are blocked by a strict content-security rule */
  const CSP = `<meta http-equiv="Content-Security-Policy" content="script-src 'none'; connect-src 'none'; frame-src 'none'; object-src 'none'; worker-src 'none'">`;
  const raw = fs.readFileSync(path.join(dir, job.file || "copy.html"), "utf8").replace(/<script\b[\s\S]*?<\/script>/gi, "");
  const html = /<head[^>]*>/i.test(raw) ? raw.replace(/<head[^>]*>/i, (m) => m + CSP) : CSP + raw;
  const out = { ok: true, viewports: {} };
  for (const [k, w, h] of [["desktop", 1440, 900], ["mobile", 390, 844]]) {
    const orig = path.join(dir, k + ".jpg"); if (!fs.existsSync(orig)) continue;
    const ctx = await newContext(w, h);
    try {
      const page = await ctx.newPage();
      await page.setContent(html, { waitUntil: "load", timeout: NAV_MS }).catch(() => {});
      await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
      await autoScroll(page);
      const ch = await shot(page, path.join(dir, "copy-" + k + ".jpg"), true);
      if (k === "desktop") out.fontErrors = await page.evaluate(() => [...new Set([...document.fonts].filter((f) => f.status === "error").map((f) => f.family.replace(/["']/g, "")))].slice(0, 8)).catch(() => []);
      const a = "data:image/jpeg;base64," + fs.readFileSync(orig).toString("base64"), b = "data:image/jpeg;base64," + fs.readFileSync(path.join(dir, "copy-" + k + ".jpg")).toString("base64");
      const cctx = await newContext(200, 200); const cmpPage = await cctx.newPage();   // a blank page that only measures the two pictures
      const r = await cmpPage.evaluate(async ([a, b, w]) => {
        const load = (s) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.src = s; });
        const [A, B] = await Promise.all([load(a), load(b)]); const S = 120 / w, cw = 120, H = Math.ceil(Math.max(A.height, B.height) * S);
        const px = (im) => { const c = document.createElement("canvas"); c.width = cw; c.height = H; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, cw, H); x.drawImage(im, 0, 0, cw, im.height * S); return x.getImageData(0, 0, cw, H).data; };
        const pa = px(A), pb = px(B), band = Math.round(300 * S), rows = []; let tot = 0, n = 0;
        for (let y0 = 0; y0 < H; y0 += band) { let d = 0, c = 0; for (let y = y0; y < Math.min(H, y0 + band); y++) for (let x = 0; x < cw; x++) { const i = (y * cw + x) * 4; d += (Math.abs(pa[i] - pb[i]) + Math.abs(pa[i + 1] - pb[i + 1]) + Math.abs(pa[i + 2] - pb[i + 2])) / 765; c++; } const s = 100 - (d / c) * 100 * 2.2; rows.push({ from: Math.round(y0 / S), to: Math.round(Math.min(H, y0 + band) / S), score: Math.max(0, Math.round(s)) }); tot += s * c; n += c; }
        return { score: Math.max(0, Math.round(tot / n)), heights: [A.height, B.height], rows };
      }, [a, b, w]);
      await cctx.close().catch(() => {});
      r.heightOriginal = Math.round(r.heights[0]); r.heightCopy = Math.round(r.heights[1]); delete r.heights; r.copyShot = "copy-" + k + ".jpg"; r.copyFullHeight = ch;
      out.viewports[k] = r;
    } finally { await ctx.close().catch(() => {}); }
  }
  const vs = Object.values(out.viewports); out.score = vs.length ? Math.round(vs.reduce((s, v) => s + v.score, 0) / vs.length) : null;
  out.worst = vs.length ? Object.entries(out.viewports).flatMap(([k, v]) => v.rows.map((r) => ({ viewport: k, ...r }))).sort((a, b) => a.score - b.score).slice(0, 5) : [];
  writeJ(path.join(dir, job.out || "compare.json"), out);
  status(dir, 7, { done: true, cmp: true });
}

async function run(file) {
  let job; try { job = JSON.parse(fs.readFileSync(file, "utf8")); } catch { return; }
  const dir = path.resolve(job.dir || ""); if (!dir.startsWith(path.resolve(CAP) + path.sep) || !fs.existsSync(dir)) return;
  let tm = 0; const timer = new Promise((_, rej) => { tm = setTimeout(() => rej(new Error("The capture took too long — try again, or add screenshots instead.")), job.type === "pages" ? JOB_MS * 3 : JOB_MS); });
  try { await Promise.race([job.type === "compare" ? compare(job, dir) : job.type === "pages" ? pages(job, dir) : capture(job, dir), timer]); clearTimeout(tm); }
  catch (e) { clearTimeout(tm); status(dir, -1, { error: String(e.message || e).slice(0, 300), done: true, cmp: job.type === "compare", pages: job.type === "pages" }); if (/Target closed|browser has been closed|crash/i.test(String(e))) { try { await browser.close(); } catch { /* */ } browser = null; } }
}

/* clean old jobs (24 h) so every user's captures don't pile up */
function cleanup() {
  const now = Date.now();
  for (const u of fs.existsSync(CAP) ? fs.readdirSync(CAP) : []) {
    const ud = path.join(CAP, u); if (u === "queue" || !fs.statSync(ud).isDirectory()) continue;
    for (const j of fs.readdirSync(ud)) { const jd = path.join(ud, j); try { if (now - fs.statSync(jd).mtimeMs > 864e5) fs.rmSync(jd, { recursive: true, force: true }); } catch { /* */ } }
  }
}

const MT0 = (() => { try { return fs.statSync(__filename).mtimeMs; } catch { return 0; } })();
const changed = () => { try { return fs.statSync(__filename).mtimeMs !== MT0; } catch { return false; } };
async function loop() {
  const beat = () => { try { fs.writeFileSync(path.join(CAP, "worker.alive"), String(Date.now())); } catch { /* */ } };
  beat(); setInterval(beat, 5000); setInterval(cleanup, 3600e3); cleanup();
  for (;;) {
    let files = []; try { files = fs.readdirSync(QUEUE).filter((f) => f.endsWith(".json")).sort(); } catch { /* */ }
    if (!files.length) { if (changed()) { console.log("capture.cjs was updated (lb-deploy) — restarting"); process.exit(0); } await sleep(700); continue; }
    const f = path.join(QUEUE, files[0]), claim = f + ".run";
    try { fs.renameSync(f, claim); } catch { continue; }   // another worker took it
    try { await run(claim); } catch (e) { console.error("job failed:", e && e.message); } finally { try { fs.unlinkSync(claim); } catch { /* */ } }
  }
}
process.on("unhandledRejection", (e) => console.error("unhandled:", e && e.message));
if (require.main === module) {
  if (process.argv[2] === "--once") run(process.argv[3]).then(() => process.exit(0));
  else loop().catch((e) => { console.error(e); process.exit(1); });
}
module.exports = { safeUrl, privateIp };
