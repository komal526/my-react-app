// LaunchBuilder v189 — CanvasStudio.jsx
// A Canva-style canvas for MOBILE landing pages. Drag things anywhere on a phone-width page (390 px), resize, rotate,
// snap to guides, layers, undo / redo, text / shapes / pictures / buttons / icons / lead form / video / countdown.
// The page is saved as normal HTML (so Preview, Publish, Leads and the live site work as usual) that scales to every
// phone width. On tablets and computers it shows as a centred phone-width column — canvas pages are made for phones only.
// The canvas itself is kept inside the page (<script type="application/json" id="lb-canvas-doc">), so it re-opens exactly.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Icon, ICON_PATHS } from "./icons.jsx";
import { imgPut } from "../lib.js";
import { LayersTree, AiPanel, PropsPanel, Anatomy } from "./CanvasPanels.jsx";

const W = 390;
const id_ = () => "e" + Math.random().toString(36).slice(2, 9);
const clone = (x) => JSON.parse(JSON.stringify(x));
const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const FONTS = ["Inter", "Poppins", "Montserrat", "DM Sans", "Space Grotesk", "Nunito", "Roboto", "Open Sans", "Raleway", "Oswald", "Bebas Neue", "Playfair Display", "Lora", "Merriweather", "Dancing Script"];
const fontLink = (fams) => { const g = [...new Set(fams.filter(Boolean))].filter((f) => !/^(system-ui|sans-serif|serif|Arial|Helvetica|Georgia|Times)/i.test(f)); return g.length ? `https://fonts.googleapis.com/css2?${g.map((f) => "family=" + encodeURIComponent(f).replace(/%20/g, "+") + ":ital,wght@0,400;0,500;0,600;0,700;0,800;0,900;1,400;1,700").join("&")}&display=swap` : ""; };
const ICONS = ["star", "check", "heart", "bolt", "phone", "mail", "whatsapp", "instagram", "facebook", "youtube", "linkedin", "calendar", "clock", "pin", "users", "user", "chart", "cart", "lock", "gift", "send", "chat", "quote", "badge"].filter((k) => ICON_PATHS[k]);

/* ---------------- what each new thing looks like ---------------- */
const T = (o) => ({ type: "text", w: 330, h: 40, font: "Inter", size: 16, weight: 400, color: "#111827", align: "left", lh: 1.5, ls: 0, italic: false, underline: false, upper: false, ...o });
const PRESETS = {
  h1: () => T({ name: "Heading", html: "Your big headline goes here", font: "Poppins", size: 34, weight: 800, lh: 1.15 }),
  h2: () => T({ name: "Subheading", html: "A short subheading", font: "Poppins", size: 22, weight: 700, lh: 1.25 }),
  p: () => T({ name: "Text", html: "Write a few lines about your offer — who it is for and what they get.", size: 16, color: "#4b5563" }),
  small: () => T({ name: "Small text", html: "LIMITED SEATS · FREE", size: 12, weight: 800, ls: 2, color: "#6366f1" }),
  quote: () => T({ name: "Quote", html: "“This changed how I run my business.”<br>— Priya, Pune", font: "Playfair Display", size: 20, italic: true, lh: 1.4 }),
  button: () => ({ type: "button", name: "Button", w: 300, h: 56, text: "Reserve my free seat →", href: "#form", fill: "#f5b301", color: "#111827", radius: 999, font: "Poppins", size: 17, weight: 800 }),
  rect: () => ({ type: "shape", name: "Box", w: 330, h: 180, fill: "#eef2ff", radius: 18 }),
  square: () => ({ type: "shape", name: "Square", w: 140, h: 140, fill: "#6366f1", radius: 0 }),
  circle: () => ({ type: "shape", name: "Circle", w: 140, h: 140, fill: "#f5b301", radius: 999, ellipse: true }),
  pill: () => ({ type: "shape", name: "Pill", w: 200, h: 44, fill: "#111827", radius: 999 }),
  grad: () => ({ type: "shape", name: "Gradient box", w: 330, h: 200, fill: "linear-gradient(135deg,#6366f1,#ec4899)", radius: 22 }),
  line: () => ({ type: "line", name: "Line", w: 260, h: 3, color: "#111827", dash: "solid" }),
  dash: () => ({ type: "line", name: "Dashed line", w: 260, h: 3, color: "#9ca3af", dash: "dashed" }),
  image: (src) => ({ type: "image", name: "Picture", w: 330, h: 220, src: src || "https://picsum.photos/seed/lb" + Math.floor(Math.random() * 900) + "/800/540", fit: "cover", radius: 18, bright: 100, contrast: 100, sat: 100, blur: 0 }),
  form: () => ({ type: "form", name: "Lead form", w: 340, h: 300, title: "Register for free", fields: [{ label: "Full name", type: "text", name: "name" }, { label: "WhatsApp number", type: "tel", name: "phone" }, { label: "Email", type: "email", name: "email" }], btn: "Register now", fill: "#111827", color: "#ffffff", card: "#ffffff", radius: 16, font: "Inter", success: "Thank you! We'll message you on WhatsApp." }),
  video: () => ({ type: "video", name: "Video", w: 350, h: 197, url: "https://www.youtube.com/watch?v=ScMzIvxBSi4", radius: 14 }),
  countdown: () => ({ type: "countdown", name: "Countdown", w: 340, h: 84, date: new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 16), fill: "#111827", color: "#ffffff", radius: 14, font: "Poppins" }),
  icon: (k, svg) => ({ type: "icon", icon: k, name: "Icon · " + k, w: 56, h: 56, svg, color: "#6366f1", stroke: 1.8 }),
};
/* v199: a new canvas starts EMPTY (white phone page) — add sections, elements or pictures yourself */
const BLANK = () => ({ v: 1, h: 1500, bg: "#ffffff", bgImg: "", overlay: "", outer: "#e8eaf3", els: [] });
const SAMPLE = () => {
  const d = { v: 1, h: 1500, bg: "#ffffff", bgImg: "", overlay: "", outer: "#e8eaf3", els: [] };
  const add = (o, x, y) => d.els.push({ id: id_(), x, y, rot: 0, opacity: 1, ...o });
  add(PRESETS.grad(), 0, 0); d.els[0].w = 390; d.els[0].h = 560; d.els[0].radius = 0; d.els[0].name = "Top background"; d.els[0].fill = "linear-gradient(160deg,#1e1b4b,#4338ca)";
  add({ ...PRESETS.small(), color: "#fde68a", html: "FREE LIVE MASTERCLASS" }, 30, 60);
  add({ ...PRESETS.h1(), color: "#ffffff", html: "Grow your business with simple AI tools" }, 30, 92);
  add({ ...PRESETS.p(), color: "#c7d2fe", html: "90 minutes. Practical steps you can use the same day." }, 30, 238);
  add(PRESETS.countdown(), 25, 312);
  add({ ...PRESETS.button(), w: 330 }, 30, 430);
  add(PRESETS.h2(), 30, 610); d.els[d.els.length - 1].html = "What you will learn";
  add(PRESETS.image(), 30, 660);
  add(PRESETS.form(), 25, 920); d.els[d.els.length - 1].id = "form";
  return d;
};

/* ---------------- v189: ready-made sections (drag onto the page or click to add at the end) ---------------- */
const SV = { check: '<path d="M20 6L9 17l-5-5"/>', bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>', heart: '<path d="M12 20s-7-4.4-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.6-9 9-9 9z"/>', star: '<path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"/>' };
const SH = (o) => ({ type: "shape", radius: 0, ...o });
const SECTIONS = {
  nav: { name: "Navigation bar", h: 72, els: () => [SH({ name: "Nav background", x: 0, y: 0, w: 390, h: 72, fill: "#ffffff", bshadow: "0 4px 18px rgba(17,24,39,.06)" }),
    T({ name: "Logo", x: 24, y: 22, w: 180, html: "Your<b style=\"color:#4f46e5\">Brand</b>", font: "Poppins", size: 21, weight: 700 }),
    { ...PRESETS.button(), name: "Nav button", x: 246, y: 15, w: 120, h: 42, text: "Book now", size: 14, fill: "#111827", color: "#ffffff" }] },
  problem: { name: "Problem statement", h: 540, els: () => [SH({ name: "Problem background", x: 0, y: 0, w: 390, h: 540, fill: "#fff7ed" }),
    { ...PRESETS.small(), x: 30, y: 44, w: 330, align: "center", color: "#c2410c", html: "SOUND FAMILIAR?" }, { ...PRESETS.h2(), x: 30, y: 70, w: 330, align: "center", html: "Tired of trying things that don't work?" },
    ...[["You watch videos for hours", "…but still don't know where to start."], ["You've spent money before", "…and got nothing you could actually use."], ["You have no time to figure it out", "…between work, home and everything else."]].flatMap(([a1, b1], k) => [
      SH({ name: "Problem card", x: 24, y: 170 + k * 116, w: 342, h: 100, fill: "#ffffff", radius: 16, bshadow: "0 8px 22px rgba(194,65,12,.08)" }),
      T({ name: "Pain", x: 44, y: 186 + k * 116, w: 302, html: "✗ " + a1, font: "Poppins", size: 16, weight: 700 }),
      T({ name: "Pain detail", x: 44, y: 214 + k * 116, w: 302, html: b1, size: 14, color: "#6b7280" })])] },
  benefits: { name: "Benefits", h: 620, els: () => [{ ...PRESETS.h2(), x: 30, y: 44, w: 330, align: "center", html: "What changes for you" },
    { ...PRESETS.image(), x: 24, y: 104, w: 342, h: 200 },
    T({ name: "Benefits list", x: 34, y: 330, w: 322, html: "✓ Clear step-by-step plan<br>✓ Results you can see in weeks<br>✓ Templates you can copy<br>✓ Support whenever you are stuck", size: 17, lh: 2, color: "#1f2937" }),
    { ...PRESETS.button(), x: 45, y: 520, w: 300 }] },
  hero: { name: "Hero (top of page)", h: 660, els: () => [SH({ name: "Hero background", x: 0, y: 0, w: 390, h: 660, fill: "linear-gradient(160deg,#0f172a,#4338ca)" }),
    { ...PRESETS.small(), x: 30, y: 56, color: "#fde68a", html: "NEW · LIMITED SEATS" }, { ...PRESETS.h1(), x: 30, y: 86, color: "#ffffff", html: "Say what you offer in one big line" },
    { ...PRESETS.p(), x: 30, y: 232, color: "#c7d2fe", html: "One or two lines on who it is for and what they get." }, { ...PRESETS.button(), x: 30, y: 316, w: 330 },
    { ...PRESETS.image(), x: 30, y: 400, h: 220 }] },
  reviews: { name: "Reviews", h: 640, els: () => [SH({ name: "Reviews background", x: 0, y: 0, w: 390, h: 640, fill: "#f8fafc" }),
    { ...PRESETS.small(), x: 30, y: 44, w: 330, align: "center", html: "REVIEWS" }, { ...PRESETS.h2(), x: 30, y: 68, w: 330, align: "center", html: "What our customers say" },
    ...[["Priya S.", "Pune", "Simple, clear and practical. I used it the same day."], ["Rahul M.", "Delhi", "Best decision this year. Worth every rupee."], ["Ananya K.", "Shimla", "Friendly team and great results. Highly recommend!"]].flatMap(([n, c, q], k) => [
      SH({ name: "Review card", x: 24, y: 130 + k * 162, w: 342, h: 146, fill: "#ffffff", radius: 18, bshadow: "0 10px 28px rgba(17,24,39,.08)" }),
      T({ name: "Stars", x: 44, y: 146 + k * 162, w: 200, html: "★★★★★", color: "#f59e0b", size: 18, ls: 2 }),
      T({ name: "Review", x: 44, y: 174 + k * 162, w: 302, html: "“" + q + "”", size: 15, color: "#374151", lh: 1.45 }),
      T({ name: "Name", x: 44, y: 236 + k * 162, w: 302, html: "<b>" + n + "</b> · " + c, size: 13, color: "#6b7280" })])] },
  form: { name: "Lead form section", h: 600, els: () => [SH({ name: "Form background", x: 0, y: 0, w: 390, h: 600, fill: "linear-gradient(160deg,#1e1b4b,#4338ca)" }),
    { ...PRESETS.h2(), x: 30, y: 48, w: 330, align: "center", color: "#ffffff", html: "Book your free seat" },
    { ...PRESETS.p(), x: 30, y: 88, w: 330, align: "center", color: "#c7d2fe", html: "Fill in your details — we'll send everything on WhatsApp." },
    { ...PRESETS.form(), x: 25, y: 160, title: "" }] },
  features: { name: "Features / benefits", h: 520, els: () => [{ ...PRESETS.h2(), x: 30, y: 44, w: 330, align: "center", html: "Why people choose us" },
    ...[["check", "Easy to follow", "Step-by-step, made for beginners."], ["bolt", "Fast results", "Use it the same day — no waiting."], ["heart", "Real support", "Ask questions any time on WhatsApp."]].flatMap(([ic, t, d], k) => [
      SH({ name: "Icon circle", x: 30, y: 116 + k * 124, w: 56, h: 56, fill: "#eef2ff", radius: 999, ellipse: true }),
      { ...PRESETS.icon(ic, SV[ic]), x: 44, y: 130 + k * 124, w: 28, h: 28 },
      T({ name: "Feature title", x: 104, y: 114 + k * 124, w: 256, html: t, font: "Poppins", size: 18, weight: 700 }),
      T({ name: "Feature text", x: 104, y: 142 + k * 124, w: 256, html: d, size: 15, color: "#6b7280" })])] },
  stats: { name: "Numbers", h: 200, els: () => [SH({ name: "Numbers background", x: 0, y: 0, w: 390, h: 200, fill: "#111827" }),
    ...[["5,000+", "Happy customers"], ["4.9★", "Average rating"], ["10 yrs", "Experience"]].flatMap(([n, l], k) => [
      T({ name: "Number", x: 10 + k * 125, y: 62, w: 120, align: "center", html: n, font: "Poppins", size: 26, weight: 800, color: "#ffffff" }),
      T({ name: "Label", x: 10 + k * 125, y: 104, w: 120, align: "center", html: l, size: 12, color: "#9ca3af" })])] },
  pricing: { name: "Price card", h: 560, els: () => [SH({ name: "Price card", x: 24, y: 40, w: 342, h: 480, fill: "#ffffff", radius: 22, border: { w: 2, style: "solid", color: "#6366f1" }, bshadow: "0 18px 40px rgba(67,56,202,.15)" }),
    { ...PRESETS.small(), x: 48, y: 72, w: 294, align: "center", html: "SPECIAL OFFER" },
    T({ name: "Price", x: 48, y: 98, w: 294, align: "center", html: "₹499 <span style=\"font-size:18px;color:#9ca3af;text-decoration:line-through;font-weight:500\">₹1,999</span>", font: "Poppins", size: 44, weight: 800 }),
    T({ name: "What's included", x: 64, y: 186, w: 262, html: "✓ Full course access<br>✓ Live Q&amp;A sessions<br>✓ Certificate<br>✓ WhatsApp support", size: 17, lh: 2, color: "#374151" }),
    { ...PRESETS.button(), x: 48, y: 420, w: 294, text: "Get it now →" }] },
  faq: { name: "FAQ", h: 600, els: () => [{ ...PRESETS.h2(), x: 30, y: 40, w: 330, align: "center", html: "Questions people ask" },
    ...[["Who is this for?", "Anyone who wants to start — no experience needed."], ["Is it online?", "Yes, you can join from your phone."], ["Will I get a recording?", "Yes, it is sent on WhatsApp after the class."], ["How do I pay?", "UPI, cards and net banking are all accepted."]].flatMap(([q, a2], k) => [
      SH({ name: "FAQ box", x: 24, y: 104 + k * 120, w: 342, h: 106, fill: "#f3f4f6", radius: 14 }),
      T({ name: "Question", x: 42, y: 120 + k * 120, w: 306, html: q, font: "Poppins", size: 16, weight: 700 }),
      T({ name: "Answer", x: 42, y: 148 + k * 120, w: 306, html: a2, size: 14, color: "#6b7280" })])] },
  cta: { name: "Call to action", h: 300, els: () => [SH({ name: "CTA box", x: 20, y: 30, w: 350, h: 240, fill: "linear-gradient(135deg,#f59e0b,#ef4444)", radius: 24 }),
    { ...PRESETS.h2(), x: 44, y: 66, w: 302, align: "center", color: "#ffffff", html: "Ready to get started?" },
    { ...PRESETS.p(), x: 44, y: 110, w: 302, align: "center", color: "#fff7ed", html: "Only a few seats left this week." },
    { ...PRESETS.button(), x: 60, y: 180, w: 270, fill: "#ffffff" }] },
  footer: { name: "Footer", h: 200, els: () => [SH({ name: "Footer background", x: 0, y: 0, w: 390, h: 200, fill: "#0f172a" }),
    T({ name: "Brand", x: 30, y: 40, w: 330, align: "center", html: "Your Brand", font: "Poppins", size: 20, weight: 800, color: "#ffffff" }),
    T({ name: "Contact", x: 30, y: 80, w: 330, align: "center", html: "📞 +91 98765 43210 · ✉ hello@yourbrand.com", size: 13, color: "#cbd5e1" }),
    T({ name: "Copyright", x: 30, y: 140, w: 330, align: "center", html: "© 2026 Your Brand · All rights reserved", size: 12, color: "#64748b" })] },
};
const PHONES = [["Small Android", 360, 740], ["iPhone SE", 375, 667], ["iPhone 14", 390, 844], ["Pixel 7", 412, 915], ["iPhone 15 Pro Max", 430, 932], ["Tablet", 768, 1024]];

/* ---------------- one element → HTML (the same for the canvas and the live page) ---------------- */
const ytEmbed = (u) => { const m = String(u || "").match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/); return m ? "https://www.youtube.com/embed/" + m[1] : ""; };
const ffam = (e) => (e.ff && e.ff.split(",")[0].replace(/["']/g, "").trim() === e.font ? e.ff.replace(/"/g, "'") : `'${e.font}',system-ui,sans-serif`);
const txtCss = (e, u) => `font-family:${ffam(e)};font-size:${u(e.size)};font-weight:${e.weight};color:${e.color};text-align:${e.align};line-height:${e.lh};letter-spacing:${u(e.ls || 0)};${e.italic ? "font-style:italic;" : ""}${e.underline ? "text-decoration:underline;" : ""}${e.upper ? "text-transform:uppercase;" : ""}${e.shadow ? "text-shadow:" + e.shadow + ";" : ""}`;
const boxCss = (e, u) => `${e.border && e.border.w ? `border:${u(e.border.w)} ${e.border.style || "solid"} ${e.border.color || "#111"};` : ""}${e.bshadow ? "box-shadow:" + e.bshadow + ";" : ""}`;
/* v190: fill = colour · gradient · picture (with size / position) + an optional overlay colour on top */
const fillCss = (f, e = {}) => { const ov = e.ov ? `linear-gradient(${e.ov},${e.ov}),` : "";
  if (/gradient|url\(/.test(f || "")) return `background:${ov}${f};background-size:${e.bgSize || "cover"};background-position:${e.bgPos || "center"};background-repeat:no-repeat;`;
  return ov ? `background:${ov}${f || "transparent"};` : `background-color:${f || "transparent"};`; };
/* effects on any item: blur, frosted glass (blurs what is behind), blend mode, animation timing */
export const fxCss = (e, u = (v) => v + "px") => `${e.blend ? "mix-blend-mode:" + e.blend + ";" : ""}${e.blur && e.type !== "image" ? `filter:blur(${u(e.blur)});` : ""}${e.glass ? `backdrop-filter:blur(${u(e.glass)});-webkit-backdrop-filter:blur(${u(e.glass)});` : ""}`;
/* React-side converter: ICON_PATHS (JSX) → svg string */
const svgStr = (n) => (n == null || n === false || n === true ? "" : Array.isArray(n) ? n.map(svgStr).join("") : typeof n === "string" || typeof n === "number" ? String(n) : typeof n.type === "string" ? `<${n.type}${Object.entries(n.props || {}).filter(([k]) => k !== "children").map(([k, v]) => ` ${k.replace(/[A-Z]/g, (m) => "-" + m.toLowerCase())}="${esc(v)}"`).join("")}>${svgStr(n.props && n.props.children)}</${n.type}>` : svgStr(n.props && n.props.children));
export const iconSvgOf = (k) => svgStr(ICON_PATHS[k]);
export function elHtml(e, u, live) {
  const r = (v) => (v >= 999 ? "999px" : u(v || 0));
  switch (e.type) {
    case "text": return `<div class="lbc-t" style="${txtCss(e, u)}${e.bg ? "background:" + e.bg + ";border-radius:" + r(e.radius || 0) + ";" : ""}${e.pad ? "padding:" + u(e.pad) + ";box-sizing:border-box;" : ""}">${e.html || ""}</div>`;
    case "button": return `<a class="lbc-b" href="${esc(e.href || "#")}"${/^https?:/.test(e.href || "") ? ' target="_blank" rel="noopener"' : ""}${e.hov ? ` data-h="${e.hov}"` : ""} style="${e.hfill ? "--hb:" + e.hfill + ";" : ""}${e.hcolor ? "--hc:" + e.hcolor + ";" : ""}${fillCss(e.fill, e)}color:${e.color};border-radius:${r(e.radius)};font-family:${ffam(e)};font-size:${u(e.size)};font-weight:${e.weight};${e.upper ? "text-transform:uppercase;" : ""}${e.ls ? "letter-spacing:" + u(e.ls) + ";" : ""}${boxCss(e, u)}">${esc(e.text)}</a>`;
    case "shape": return `<div class="lbc-s" style="${fillCss(e.fill, e.video ? {} : e)}border-radius:${e.ellipse ? "50%" : r(e.radius)};${boxCss(e, u)}${e.video ? "position:relative;overflow:hidden;" : ""}">${e.video ? `<video src="${esc(e.video)}" autoplay muted loop playsinline style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover"></video>${e.ov ? `<i style="position:absolute;inset:0;background:${e.ov}"></i>` : ""}` : ""}</div>`;
    case "line": return `<div class="lbc-l" style="border-top:${u(e.h)} ${e.dash || "solid"} ${e.color}"></div>`;
    case "image": return `<img class="lbc-i" src="${esc(e.src)}" alt="${esc(e.alt || e.name || "")}"${live ? ' loading="lazy"' : ""} style="object-fit:${e.fit || "cover"};object-position:${e.pos || "center"};border-radius:${r(e.radius)};filter:brightness(${e.bright ?? 100}%) contrast(${e.contrast ?? 100}%) saturate(${e.sat ?? 100}%)${e.gray ? ` grayscale(${e.gray}%)` : ""}${e.hue ? ` hue-rotate(${e.hue}deg)` : ""}${e.blur ? ` blur(${e.blur}px)` : ""};${boxCss(e, u)}">`;
    case "icon": return `<svg class="lbc-ic" viewBox="0 0 24 24" fill="none" stroke="${e.color}" stroke-width="${e.stroke || 1.8}" stroke-linecap="round" stroke-linejoin="round" style="color:${e.color}">${e.svg || ""}</svg>`;
    case "svg": return `<div class="lbc-svg" style="color:${e.color || "inherit"}">${e.raw || ""}</div>`;
    case "video": { const src = ytEmbed(e.url); return src ? (live ? `<iframe class="lbc-v" src="${src}" title="Video" loading="lazy" allow="accelerometer;autoplay;encrypted-media;picture-in-picture" allowfullscreen style="border-radius:${r(e.radius)}"></iframe>` : `<div class="lbc-v lbc-vp" style="border-radius:${r(e.radius)};background-image:url(https://i.ytimg.com/vi/${src.slice(-11)}/hqdefault.jpg)"><span>▶</span></div>`) : `<div class="lbc-v lbc-vp" style="border-radius:${r(e.radius)}"><span>▶</span></div>`; }
    case "countdown": return `<div class="lbc-cd"${live ? ` data-lb-countdown="${esc(e.date)}"` : ""} style="font-family:'${e.font}',system-ui,sans-serif">${[["d", "Days"], ["h", "Hours"], ["m", "Mins"], ["s", "Secs"]].map(([k, l]) => `<div style="${fillCss(e.fill)}color:${e.color};border-radius:${r(e.radius)}"><b data-lb-cd="${k}" style="font-size:${u(28)}">${k === "d" ? "05" : "00"}</b><small style="font-size:${u(11)}">${l}</small></div>`).join("")}</div>`;
    case "form": return `<form class="lbc-f" data-lb-form="${esc(e.name || "Canvas form")}"${e.success ? ` data-lb-success="${esc(e.success)}"` : ""} onsubmit="return false" style="background:${e.card};border-radius:${r(e.radius)};padding:${u(18)};font-family:'${e.font}',system-ui,sans-serif;gap:${u(10)};${boxCss(e, u)}">${e.title ? `<b style="font-size:${u(19)};color:${e.tcol || e.fill}">${esc(e.title)}</b>` : ""}${(e.fields || []).map((f) => `<input name="${esc(f.name)}" type="${esc(f.type)}" placeholder="${esc(f.label)}"${f.opt ? "" : " required"} style="font-size:${u(15)};padding:${u(12)} ${u(14)};border-radius:${u(e.frad ?? 10)};${e.fbg ? "background:" + e.fbg + ";" : ""}${e.fbd ? "border-color:" + e.fbd + ";" : ""}${e.fcol ? "color:" + e.fcol + ";" : ""}">`).join("")}<button type="submit" style="background:${e.fill};color:${e.color};font-size:${u(16)};padding:${u(14)};border-radius:${r(e.radius >= 999 ? 999 : 10)}">${esc(e.btn)}</button></form>`;
    default: return "";
  }
}
const AUTO_H = (e) => e.type === "text" || e.type === "form";
const BASE_CSS = `.lbc-e{position:absolute;box-sizing:border-box}.lbc-r{width:100%;height:100%;position:relative}
.lbc-t{width:100%;overflow-wrap:break-word;white-space:normal}.lbc-t p{margin:0}
.lbc-b{display:flex;align-items:center;justify-content:center;width:100%;height:100%;text-decoration:none;box-sizing:border-box;text-align:center;line-height:1.15;padding:0 .6em}
.lbc-s,.lbc-v,.lbc-i,.lbc-svg{display:block;width:100%;height:100%;box-sizing:border-box}.lbc-ic{display:block;width:100%;height:100%}.lbc-svg>svg{width:100%;height:100%}
.lbc-l{width:100%;position:absolute;top:50%;transform:translateY(-50%)}.lbc-v{border:0;overflow:hidden}
.lbc-b{transition:background .2s,color .2s,transform .2s,box-shadow .2s}.lbc-b[style*="--hb"]:hover{background:var(--hb)!important}.lbc-b[style*="--hc"]:hover{color:var(--hc)!important}.lbc-b[data-h=lift]:hover{transform:translateY(-3px)}.lbc-b[data-h=grow]:hover{transform:scale(1.04)}.lbc-b[data-h=glow]:hover{box-shadow:0 0 0 4px rgba(255,255,255,.25),0 10px 30px rgba(0,0,0,.25)}
.lbc-vp{background:#111 center/cover;display:grid;place-items:center}.lbc-vp span{width:56px;height:56px;border-radius:50%;background:rgba(255,0,0,.9);color:#fff;display:grid;place-items:center;font-size:22px}
.lbc-cd{display:flex;gap:4%;width:100%;height:100%}.lbc-cd>div{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.05}.lbc-cd small{opacity:.75;margin-top:4px}
.lbc-f{display:flex;flex-direction:column;box-sizing:border-box;width:100%}.lbc-f input{border:1px solid #d1d5db;background:#fff;color:#111;font:inherit;box-sizing:border-box;width:100%;outline:0}.lbc-f button{border:0;font:inherit;font-weight:800;cursor:pointer}`;

/* ---------------- the canvas → a real page ---------------- */
export function canvasHtml(doc, name = "Landing page") {
  const u = (v) => +((v || 0) / 3.9).toFixed(3) + "cqw";
  const fams = doc.els.map((e) => e.font).filter(Boolean), fl = fontLink(fams);
  const body = doc.els.filter((e) => !e.hidden).map((e, i) => `<div class="lbc-e" data-lb-name="${esc(e.name || e.type)}"${e.id === "form" || e.anchor ? ` id="${esc(e.anchor || "form")}"` : ""}${e.anim ? ` data-lb-anim="${e.anim}"` : ""} style="left:${u(e.x)};top:${u(e.y)};width:${u(e.w)};${AUTO_H(e) ? "" : "height:" + u(e.h) + ";"}z-index:${i + 1};${e.anim && e.adur ? "transition-duration:" + e.adur + "s;" : ""}${e.anim && e.adel ? "transition-delay:" + e.adel + "s;" : ""}"><div class="lbc-r" style="${e.rot ? `transform:rotate(${e.rot}deg)${e.flipX ? " scaleX(-1)" : ""}${e.flipY ? " scaleY(-1)" : ""};` : e.flipX || e.flipY ? `transform:${e.flipX ? "scaleX(-1)" : ""} ${e.flipY ? "scaleY(-1)" : ""};` : ""}${e.opacity < 1 ? "opacity:" + e.opacity + ";" : ""}${fxCss(e, u)}">${e.link && (e.type === "text" || e.type === "image") ? `<a href="${esc(e.link)}" style="color:inherit;text-decoration:none;display:block;height:100%"${/^https?:/.test(e.link) ? ' target="_blank" rel="noopener"' : ""}>${elHtml(e, u, true)}</a>` : elHtml(e, u, true)}</div></div>`).join("\n");
  const json = JSON.stringify(doc).replace(/</g, "\\u003c");
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(name)}</title>
${fl ? `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="${fl}">` : ""}
<style>html,body{margin:0;padding:0}body{background:${doc.outer || "#e8eaf3"};-webkit-font-smoothing:antialiased}
.lbc{container-type:inline-size;width:100%;max-width:480px;margin:0 auto;box-shadow:0 0 60px rgba(0,0,0,.12)}
.lbc-in{position:relative;width:100%;height:${u(doc.h)};overflow:hidden;${fillCss(doc.bg, { bgSize: doc.bgSize, bgPos: doc.bgPos })}}${doc.bgImg ? `.lbc-in::before{content:"";position:absolute;inset:0;background:url("${doc.bgImg}") center/cover}` : ""}${doc.overlay ? `.lbc-in::after{content:"";position:absolute;inset:0;background:${doc.overlay};pointer-events:none}` : ""}
.lbc-in>.lbc-e{z-index:1}${BASE_CSS}</style></head>
<body><main class="lbc" data-lb-canvas="1"><div class="lbc-in">
${body}
</div></main>
<script type="application/json" id="lb-canvas-doc">${json}</script></body></html>`;
}
export const readCanvasDoc = (html) => { const m = String(html || "").match(/<script type="application\/json" id="lb-canvas-doc">([\s\S]*?)<\/script>/); if (!m) return null; try { return JSON.parse(m[1]); } catch { return null; } };

/* ---------------- any page → canvas (laid out at phone width, then every box / text / picture becomes a canvas item) ---------------- */
export function htmlToDoc(html) {
  return new Promise((resolve) => {
    const f = document.createElement("iframe");
    f.setAttribute("sandbox", "allow-same-origin allow-scripts");
    f.style.cssText = "position:fixed;left:-10000px;top:0;width:390px;height:900px;border:0;opacity:0;pointer-events:none";
    const fix = `<style>*,*::before,*::after{animation:none!important;transition:none!important}[data-lb-anim],.reveal,[class*=fade],[class*=animate]{opacity:1!important;transform:none!important}html{scroll-behavior:auto!important}</style>`;
    f.srcdoc = /<\/head>/i.test(html) ? html.replace(/<\/head>/i, fix + "</head>") : fix + html;
    let done = false;
    const finish = () => { if (done) return; done = true; let doc = null; try { doc = flatten(f.contentDocument); } catch { doc = null; } f.remove(); resolve(doc); };
    f.onload = () => { try { const h = Math.min(20000, f.contentDocument.documentElement.scrollHeight); f.style.height = h + "px"; } catch { /* */ } setTimeout(finish, 1400); };
    setTimeout(finish, 9000);
    document.body.appendChild(f);
  });
}
const rgbaA = (c) => { const m = String(c).match(/rgba?\(([^)]+)\)/); if (!m) return c === "transparent" ? 0 : 1; const p = m[1].split(/[ ,/]+/).filter(Boolean); return p.length > 3 ? parseFloat(p[3]) : 1; };
function flatten(d) {
  if (!d || !d.body) return null;
  const w = d.defaultView, els = [], fonts = new Set();
  const bcs = w.getComputedStyle(d.body), hcs = w.getComputedStyle(d.documentElement);
  const pageBg = rgbaA(bcs.backgroundColor) > 0 ? bcs.backgroundColor : rgbaA(hcs.backgroundColor) > 0 ? hcs.backgroundColor : "#ffffff";
  const fam = (cs) => { const f = (cs.fontFamily || "Inter").split(",")[0].replace(/["']/g, "").trim(); fonts.add(f); return f; };
  const FF = (cs) => ({ ff: cs.fontFamily });
  const push = (o, r) => { if (els.length > 700) return; els.push({ id: id_(), rot: 0, opacity: 1, x: Math.round(r.left), y: Math.round(r.top + w.scrollY), w: Math.max(4, Math.round(r.width)), h: Math.max(2, Math.round(r.height)), ...o }); };
  const INL = /^(B|STRONG|I|EM|U|SPAN|A|BR|SMALL|MARK|SUP|SUB|S|DEL|CODE|LABEL|FONT|ABBR|TIME|Q|CITE)$/;
  const isLeaf = (el) => { let txt = false; for (const n of el.childNodes) { if (n.nodeType === 3 && n.textContent.trim()) txt = true; else if (n.nodeType === 1) { const c = w.getComputedStyle(n); if (!INL.test(n.tagName) || /^(block|flex|grid|table|list-item)$/.test(c.display)) return false; if (n.textContent.trim()) txt = true; } } return txt; };
  const ser = (el, pcs) => [...el.childNodes].map((n) => { if (n.nodeType === 3) return esc(n.textContent.replace(/\s+/g, " ")); if (n.nodeType !== 1) return ""; if (n.tagName === "BR") return "<br>"; const c = w.getComputedStyle(n);
    if (c.display === "none") return ""; const st = (c.color !== pcs.color ? "color:" + c.color + ";" : "") + (c.fontWeight !== pcs.fontWeight ? "font-weight:" + c.fontWeight + ";" : "") + (c.fontStyle !== pcs.fontStyle ? "font-style:" + c.fontStyle + ";" : "") + (rgbaA(c.backgroundColor) > 0 ? "background:" + c.backgroundColor + ";" : "") + (c.textDecorationLine !== "none" && c.textDecorationLine !== pcs.textDecorationLine ? "text-decoration:" + c.textDecorationLine + ";" : "");
    const inner = ser(n, c); return st ? `<span style="${st}">${inner}</span>` : inner; }).join("").replace(/^\s+|\s+$/g, "");
  const box = (cs) => ({ ...(parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== "none" ? { border: { w: Math.round(parseFloat(cs.borderTopWidth)), style: cs.borderTopStyle, color: cs.borderTopColor } } : {}), ...(cs.boxShadow && cs.boxShadow !== "none" ? { bshadow: cs.boxShadow } : {}) });
  const rad = (cs, r) => { const v = parseFloat(cs.borderTopLeftRadius) || 0; return v >= Math.min(r.width, r.height) / 2 - 1 ? 999 : Math.round(v); };
  const walk = (el) => {
    if (!el || el.nodeType !== 1 || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|META|LINK|HEAD|TITLE|OPTION|DATALIST)$/.test(el.tagName)) return;
    const cs = w.getComputedStyle(el); if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity === 0) return;
    const r = el.getBoundingClientRect(), vis = r.width >= 2 && r.height >= 2 && r.right > 0 && r.left < 390;
    const tag = el.tagName;
    if (tag === "FORM" && vis) { const fs = [...el.querySelectorAll("input,textarea,select")].filter((i) => !/^(hidden|submit|button|checkbox|radio)$/.test(i.type)).slice(0, 8).map((i, k) => ({ label: i.placeholder || (i.labels && i.labels[0] && i.labels[0].textContent.trim()) || i.name || "Field " + (k + 1), type: i.tagName === "INPUT" ? i.type || "text" : "text", name: i.name || "field" + (k + 1) }));
      const b = el.querySelector("button,[type=submit]"), bcs2 = b ? w.getComputedStyle(b) : null, fcs = cs;
      push({ type: "form", name: el.getAttribute("data-lb-form") || "Lead form", title: "", fields: fs.length ? fs : PRESETS.form().fields, btn: b ? (b.value || b.textContent || "Submit").trim() : "Submit", fill: bcs2 ? (rgbaA(bcs2.backgroundColor) > 0 ? bcs2.backgroundColor : "#111827") : "#111827", color: bcs2 ? bcs2.color : "#fff", card: rgbaA(fcs.backgroundColor) > 0 ? fcs.backgroundColor : "transparent", radius: rad(fcs, r), font: fam(fcs), success: el.getAttribute("data-lb-success") || "" }, r); return; }
    if (tag === "IFRAME") { const s = el.src || ""; if (vis && ytEmbed(s)) push({ type: "video", name: "Video", url: s, radius: rad(cs, r) }, r); return; }
    if (tag === "IMG") { if (vis && (el.currentSrc || el.src)) push({ type: "image", name: el.alt || "Picture", src: el.currentSrc || el.src, alt: el.alt || "", fit: cs.objectFit === "fill" ? "fill" : cs.objectFit || "cover", pos: cs.objectPosition, radius: rad(cs, r), bright: 100, contrast: 100, sat: 100, blur: 0, ...box(cs) }, r); return; }
    if (tag === "svg" || tag === "SVG") { if (vis && r.width < 220) push({ type: "svg", name: "Icon", raw: el.outerHTML, color: cs.color }, r); return; }
    if (/^(INPUT|SELECT|TEXTAREA|VIDEO|CANVAS|AUDIO)$/.test(tag)) return;
    const hasBg = rgbaA(cs.backgroundColor) > 0 || cs.backgroundImage !== "none", hasBox = hasBg || (parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== "none") || cs.boxShadow !== "none";
    const txt = (el.textContent || "").trim();
    if (vis && (tag === "A" || tag === "BUTTON" || el.getAttribute("role") === "button") && hasBg && txt && txt.length < 60 && !el.querySelector("img")) {
      push({ type: "button", name: "Button", text: txt.replace(/\s+/g, " "), href: el.getAttribute("href") || "#", fill: cs.backgroundImage !== "none" ? cs.backgroundImage : cs.backgroundColor, color: cs.color, radius: rad(cs, r), ...FF(cs), font: fam(cs), size: Math.round(parseFloat(cs.fontSize)), weight: +cs.fontWeight || 700, upper: cs.textTransform === "uppercase", ls: parseFloat(cs.letterSpacing) || 0, ...box(cs) }, r); return; }
    if (vis && hasBox && tag !== "BODY" && tag !== "HTML") {
      const img = cs.backgroundImage !== "none" ? cs.backgroundImage : "";
      push({ type: "shape", name: tag === "SECTION" ? "Section background" : "Box", fill: img ? (rgbaA(cs.backgroundColor) > 0 && !/gradient/.test(img) ? `${img}, ${cs.backgroundColor}` : img) + "" : cs.backgroundColor, radius: rad(cs, r), ...box(cs) }, r);
      if (img && /url\(/.test(img)) { const last = els[els.length - 1]; last.fill = `${img.replace(/\)\s*,/g, ") ,")}`; last.fillSize = cs.backgroundSize; }
    }
    if (vis && txt && isLeaf(el)) {
      const pl = parseFloat(cs.paddingLeft) || 0, pt = parseFloat(cs.paddingTop) || 0, pr = parseFloat(cs.paddingRight) || 0;
      const size = Math.round(parseFloat(cs.fontSize) * 10) / 10, lh = cs.lineHeight === "normal" ? 1.25 : Math.round(parseFloat(cs.lineHeight) / size * 100) / 100;
      push({ type: "text", name: /^H[1-6]$/.test(tag) ? "Heading" : "Text", html: ser(el, cs), ...FF(cs), font: fam(cs), size, weight: +cs.fontWeight || 400, color: cs.color, align: /center|right|justify/.test(cs.textAlign) ? cs.textAlign : "left", lh, ls: parseFloat(cs.letterSpacing) || 0, italic: cs.fontStyle === "italic", underline: /underline/.test(cs.textDecorationLine), upper: cs.textTransform === "uppercase", shadow: cs.textShadow !== "none" ? cs.textShadow : "" },
        { left: r.left + pl, top: r.top + pt, width: r.width - pl - pr + 3, height: r.height - pt });
      if (tag === "A" && el.getAttribute("href")) { els[els.length - 1].link = el.getAttribute("href"); }
      return;
    }
    /* mixed content (text next to block children, e.g. <h1>Slow down <em style="display:block">…</em></h1>): each run of text / inline bits becomes its own text item */
    if (vis && txt) { let run = [];
      const flush = () => { const nodes = run; run = []; if (!nodes.some((n) => (n.textContent || "").trim())) return; const rg = d.createRange(); rg.setStartBefore(nodes[0]); rg.setEndAfter(nodes[nodes.length - 1]); const rr = rg.getBoundingClientRect(); if (rr.width < 2) return;
        const size = Math.round(parseFloat(cs.fontSize) * 10) / 10, lh = cs.lineHeight === "normal" ? 1.25 : Math.round(parseFloat(cs.lineHeight) / size * 100) / 100;
        const tmp = d.createElement("span"); nodes.forEach((n) => tmp.appendChild(n.cloneNode(true))); el.appendChild(tmp); const html = ser(tmp, cs); tmp.remove();
        push({ type: "text", name: "Text", html, ...FF(cs), font: fam(cs), size, weight: +cs.fontWeight || 400, color: cs.color, align: /center|right/.test(cs.textAlign) ? cs.textAlign : "left", lh, ls: parseFloat(cs.letterSpacing) || 0, italic: cs.fontStyle === "italic", upper: cs.textTransform === "uppercase", underline: false, shadow: "" }, { left: rr.left, top: rr.top, width: rr.width + 4, height: rr.height }); };
      const kids = [...el.childNodes];
      for (const n of kids) { const inl = n.nodeType === 3 || (n.nodeType === 1 && INL.test(n.tagName) && !/^(block|flex|grid|table|list-item)$/.test(w.getComputedStyle(n).display) && !n.querySelector("img,svg") && !(rgbaA(w.getComputedStyle(n).backgroundColor) > 0));
        if (inl) run.push(n); else { flush(); walk(n); } }
      flush(); return; }
    for (const c of el.children) walk(c);
  };
  walk(d.body);
  const h = Math.max(600, Math.ceil(d.documentElement.scrollHeight));
  return { v: 1, h, bg: pageBg, bgImg: "", overlay: "", outer: "#e8eaf3", els, fonts: [...fonts] };
}

/* ---------------- the studio ---------------- */
const Num = ({ l, v, on, step = 1, min, w = 64 }) => <label className="lbc-num" style={{ width: w }}><small>{l}</small><input type="number" value={Math.round(v * 100) / 100} step={step} min={min} onChange={(e) => e.target.value !== "" && on(+e.target.value)} /></label>;
const Col = ({ v, on, title = "Colour" }) => <label className="lbc-col" title={title}><i style={{ background: v }} /><input type="color" value={/^#[0-9a-f]{6}$/i.test(v || "") ? v : "#111827"} onChange={(e) => on(e.target.value)} /></label>;

const SIDE = [["layers", "Layers", "layers"], ["sections", "Sections", "section"], ["ai", "AI", "sparkle"], ["elements", "Elements", "grid"], ["text", "Text", "heading"], ["uploads", "Uploads", "image"], ["bg", "Background", "bg"]];
const ANIMS = [["", "None"], ["fade-up", "Rise"], ["fade-down", "Drop"], ["fade-left", "Slide in ←"], ["fade-right", "Slide in →"], ["zoom", "Pop"], ["flip", "Flip"]];
const GRADS = ["linear-gradient(135deg,#6366f1,#ec4899)", "linear-gradient(160deg,#1e1b4b,#4338ca)", "linear-gradient(135deg,#f59e0b,#ef4444)", "linear-gradient(135deg,#10b981,#06b6d4)", "linear-gradient(180deg,#fff7ed,#ffedd5)", "linear-gradient(135deg,#0f172a,#334155)", "radial-gradient(circle at 30% 20%,#fde68a,#f59e0b)", "linear-gradient(135deg,#a78bfa,#f0abfc)"];
const SWATCH = ["#111827", "#ffffff", "#6366f1", "#4338ca", "#ec4899", "#ef4444", "#f59e0b", "#f5b301", "#10b981", "#06b6d4", "#0ea5e9", "#64748b", "#fef3c7", "#eef2ff", "#fdf2f8", "transparent"];

export default function CanvasStudio({ integ, page, onSave, onBack, onPreview, unsaved = false, kept = false, onSaveProject, onSaveDraft, onDiscard }) {
  const [ask, setAsk] = useState(false);
  const first = (page.pages && page.pages[0]) || { html: "" };
  const [doc, setDoc0] = useState(() => readCanvasDoc(first.html));
  const [conv, setConv] = useState(!doc);
  const [sel, setSel] = useState([]), [edit, setEdit] = useState(null), [tab, setTab] = useState("layers"), [anat, setAnat] = useState(false), [aiPop, setAiPop] = useState(false), [leftOpen, setLeftOpen] = useState(true), [rightOpen, setRightOpen] = useState(true), [ctxOpen, setCtxOpen] = useState(true), [cpos, setCpos] = useState(null), [scrollT, setScrollT] = useState(0), [screenH, setScreenH] = useState(760), [z, setZ] = useState(1), [fitZ, setFitZ] = useState(1), [phones, setPhones] = useState(false), [guides, setGuides] = useState([]), [mq, setMq] = useState(null);
  const [saved, setSaved] = useState("saved"), [ups, setUps] = useState([]), [toast, setToast] = useState(""), [note, setNote] = useState(false);
  const screen = useRef(null), ctxRef = useRef(null), fillIn = useRef(null), fillCb = useRef(null), availRef = useRef(760), undo = useRef([]), redo = useRef([]), docRef = useRef(doc), board = useRef(null), stage = useRef(null), clip = useRef(null), fileIn = useRef(null), replIn = useRef(null);
  docRef.current = doc;
  /* first time: turn the page into a canvas (or start the starter page) */
  useEffect(() => { if (doc) return; let gone = false;
    const html = first.html || ""; const looksBlank = !html.replace(/<[^>]+>/g, "").trim();
    (looksBlank ? Promise.resolve(BLANK()) : htmlToDoc(html)).then((d) => { if (gone) return; setDoc0(d || BLANK()); setConv(false); if (!looksBlank) setToast(d ? "Your page is now on the canvas — every text, picture and box can be moved." : "Couldn't read that page — started a fresh canvas."); }); return () => { gone = true; }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  /* fit the phone to the screen height */
  /* v190: the phone has a fixed height (fits the window) and the page scrolls INSIDE it.
     100% = the phone fills the window height at a comfortable reading size; zoom changes the phone size, the page still scrolls inside. */
  const PH = 780;   // page pixels visible in the phone at 100%
  const fitOf = () => { const s = stage.current; if (!s) return 1; const avail = s.clientHeight - 56 - 24; availRef.current = avail; return Math.max(0.45, Math.min(1.35, avail / PH, (s.clientWidth - 60) / (W + 24))); };
  const fitRef = useRef(0);
  useEffect(() => { const fit = () => { const f = fitOf(), old = fitRef.current; fitRef.current = f; setFitZ(f); setZ((cur) => (old ? +(cur * f / old).toFixed(3) : f)); }; fit(); window.addEventListener("resize", fit); return () => window.removeEventListener("resize", fit); }, [conv, leftOpen, rightOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setScreenH(Math.max(240, Math.min(availRef.current, Math.round(PH * z)))); }, [z, fitZ]);
  /* fonts used on the canvas */
  useEffect(() => { if (!doc) return; const href = fontLink([...doc.els.map((e) => e.font), ...FONTS.slice(0, 15)]); let l = document.getElementById("lbc-fonts"); if (!l) { l = document.createElement("link"); l.id = "lbc-fonts"; l.rel = "stylesheet"; document.head.appendChild(l); } if (l.href !== href) l.href = href; }, [doc && doc.els.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const setDoc = useCallback((fn, hist = true) => { setDoc0((d) => { const n = typeof fn === "function" ? fn(d) : fn; if (n === d) return d; if (hist) { undo.current.push(d); if (undo.current.length > 80) undo.current.shift(); redo.current = []; } return n; }); setSaved("dirty"); }, []);
  const upd = (ids, o, hist = true) => setDoc((d) => ({ ...d, els: d.els.map((e) => (ids.includes(e.id) ? { ...e, ...(typeof o === "function" ? o(e) : o) } : e)) }), hist);
  const doUndo = () => { const p = undo.current.pop(); if (!p) return; redo.current.push(docRef.current); setDoc0(p); setSaved("dirty"); };
  const doRedo = () => { const n = redo.current.pop(); if (!n) return; undo.current.push(docRef.current); setDoc0(n); setSaved("dirty"); };
  /* autosave (1.2 s after the last change) */
  useEffect(() => { if (saved !== "dirty" || !doc) return undefined; const t = setTimeout(() => { setSaved("saving"); onSave(canvasHtml(doc, page.name)); setTimeout(() => setSaved("saved"), 300); }, 1200); return () => clearTimeout(t); }, [doc, saved]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const f = (e) => { if (saved === "dirty") { e.preventDefault(); e.returnValue = ""; } }; window.addEventListener("beforeunload", f); return () => window.removeEventListener("beforeunload", f); }, [saved]);
  useEffect(() => { if (!toast) return undefined; const t = setTimeout(() => setToast(""), 3800); return () => clearTimeout(t); }, [toast]);

  const els = doc ? doc.els : [], S = els.filter((e) => sel.includes(e.id)), one = S.length === 1 ? S[0] : null;
  const add = (o, at) => { const e = { id: id_(), rot: 0, opacity: 1, ...o }; const s = stage.current, b = board.current;
    if (at) { e.x = Math.round(at.x - e.w / 2); e.y = Math.round(at.y - (AUTO_H(e) ? 20 : e.h / 2)); }
    else { const sr = (screen.current || s).getBoundingClientRect(), br = b.getBoundingClientRect(); const cy = (sr.top + sr.height / 2 - br.top) / z; e.x = Math.round((W - e.w) / 2); e.y = Math.round(Math.max(10, Math.min(docRef.current.h - e.h - 10, cy - e.h / 2))); }
    setDoc((d) => ({ ...d, els: [...d.els, e] })); setSel([e.id]); return e; };
  /* v189: a ready-made section — dropped between two parts of the page (everything below moves down) or added at the end */
  const addSection = (key, atY) => { const sec = SECTIONS[key]; if (!sec) return; const d0 = docRef.current, vis = d0.els.filter((e) => !e.hidden);
    const bottom = vis.reduce((m, e) => Math.max(m, e.y + e.h), 0);
    let y0;
    if (atY == null) y0 = Math.round(bottom);
    else { const cands = [0, bottom, ...vis.map((e) => e.y + e.h), ...vis.map((e) => e.y)].filter((b) => b <= bottom && !vis.some((e) => e.y < b - 1 && e.y + e.h > b + 1)); y0 = Math.round(cands.reduce((best, b) => (Math.abs(b - atY) < Math.abs(best - atY) ? b : best), bottom)); }
    const gid = "s" + id_(), n = sec.els().map((o) => ({ id: id_(), rot: 0, opacity: 1, ...o, y: o.y + y0, grp: gid }));
    const push = y0 < bottom ? sec.h : 0;
    /* v197: written straight into docRef too, so several sections added in a row each go below the last one */
    const nd = { ...d0, groups: { ...(d0.groups || {}), [gid]: sec.name.replace(/\s*\(.*\)$/, "") }, h: Math.max(d0.h + push, y0 + sec.h), els: [...d0.els.map((e) => (push && e.y >= y0 - 1 ? { ...e, y: e.y + push } : e)), ...n] };
    docRef.current = nd; setDoc(nd);
    setSel(n.map((e) => e.id)); setToast("✓ " + sec.name + " added — click any part to change it");
    setTimeout(() => { const sc = screen.current; if (sc) sc.scrollTo({ top: Math.max(0, y0 * z - 40), behavior: "smooth" }); }, 60); };
  const del = () => { if (!sel.length) return; setDoc((d) => ({ ...d, els: d.els.filter((e) => !sel.includes(e.id) || e.lock) })); setSel([]); };
  const dup = (list = S) => { if (!list.length) return; const n = list.map((e) => ({ ...clone(e), id: id_(), x: e.x + 16, y: e.y + 16, lock: false })); setDoc((d) => ({ ...d, els: [...d.els, ...n] })); setSel(n.map((e) => e.id)); };
  const order = (how) => setDoc((d) => { const a = [...d.els], ids = new Set(sel); const pick = a.filter((e) => ids.has(e.id)), rest = a.filter((e) => !ids.has(e.id));
    if (how === "front") return { ...d, els: [...rest, ...pick] }; if (how === "back") return { ...d, els: [...pick, ...rest] };
    const b = [...a]; const st = how === "up" ? -1 : 1; for (let i = st < 0 ? b.length - 2 : 1; st < 0 ? i >= 0 : i < b.length; i += st < 0 ? -1 : 1) { if (ids.has(b[i].id) && !ids.has(b[i - st].id)) [b[i], b[i - st]] = [b[i - st], b[i]]; } return { ...d, els: b }; });
  const upload = async (files, replace) => { for (const f of [...files].filter((x) => /^image\//.test(x.type)).slice(0, 10)) {
    const data = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(String(fr.result)); fr.readAsDataURL(f); });
    let url = data; try { url = (await imgPut(data)) || data; } catch { /* stays inside the page */ }
    setUps((u) => [url, ...u.filter((x) => x !== url)].slice(0, 40));
    if (replace && one && one.type === "image") upd([one.id], { src: url }); else { const im = new Image(); im.onload = () => { const w0 = 330, h0 = Math.round(330 * im.naturalHeight / Math.max(1, im.naturalWidth)); add({ ...PRESETS.image(url), name: f.name.replace(/\.\w+$/, "").slice(0, 30) || "Picture", h: Math.min(700, h0) }); }; im.src = url; }
  } };

  /* ---------- pointer: move, resize, rotate, marquee, snap ---------- */
  const pt = (e) => { const r = board.current.getBoundingClientRect(); return { x: (e.clientX - r.left) / z, y: (e.clientY - r.top) / z }; };
  const snapTargets = (skip) => { const xs = [0, W / 2, W], ys = [0, docRef.current.h / 2]; docRef.current.els.forEach((e) => { if (skip.has(e.id) || e.hidden) return; xs.push(e.x, e.x + e.w / 2, e.x + e.w); ys.push(e.y, e.y + e.h / 2, e.y + e.h); }); return { xs, ys }; };
  const startDrag = (ev, e0) => {
    if (ev.button !== 0 || edit === e0.id) return; ev.stopPropagation();
    let ids = sel.includes(e0.id) ? sel : ev.shiftKey ? [...sel, e0.id] : [e0.id]; if (ev.shiftKey && sel.includes(e0.id)) { setSel(sel.filter((x) => x !== e0.id)); return; }
    setSel(ids); if (e0.lock) return;
    const p0 = pt(ev), start = docRef.current, orig = new Map(start.els.filter((e) => ids.includes(e.id) && !e.lock).map((e) => [e.id, { x: e.x, y: e.y }]));
    if (!orig.size) return;
    const bb = [...orig.keys()].map((k) => start.els.find((e) => e.id === k)); const bx = Math.min(...bb.map((e) => e.x)), by = Math.min(...bb.map((e) => e.y)), bw = Math.max(...bb.map((e) => e.x + e.w)) - bx, bh = Math.max(...bb.map((e) => e.y + e.h)) - by;
    const T0 = snapTargets(new Set(orig.keys())); let moved = false;
    const mv = (m) => { const p = pt(m); let dx = p.x - p0.x, dy = p.y - p0.y; if (!moved && Math.abs(dx) + Math.abs(dy) < 3) return; moved = true;
      const g = []; const th = 6 / z;
      if (!m.altKey) { let best = th, sx = 0; [bx, bx + bw / 2, bx + bw].forEach((v) => T0.xs.forEach((t) => { const df = t - (v + dx); if (Math.abs(df) < best) { best = Math.abs(df); sx = df; g[0] = { v: t, d: "x" }; } })); dx += sx;
        best = th; let sy = 0; [by, by + bh / 2, by + bh].forEach((v) => T0.ys.forEach((t) => { const df = t - (v + dy); if (Math.abs(df) < best) { best = Math.abs(df); sy = df; g[1] = { v: t, d: "y" }; } })); dy += sy; }
      setGuides(g.filter(Boolean));
      setDoc0((d) => ({ ...d, els: d.els.map((e) => (orig.has(e.id) ? { ...e, x: Math.round(orig.get(e.id).x + dx), y: Math.round(orig.get(e.id).y + dy) } : e)) })); };
    const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); setGuides([]); if (moved) { undo.current.push(start); redo.current = []; setSaved("dirty"); } };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
  };
  const startResize = (ev, dir) => {
    ev.stopPropagation(); ev.preventDefault(); const e0 = one; if (!e0 || e0.lock) return;
    const p0 = pt(ev), start = docRef.current, a = (e0.rot || 0) * Math.PI / 180, keep = (e0.type === "image" || e0.type === "icon" || e0.type === "video" || e0.type === "svg" || e0.ellipse) && dir.length === 2, textScale = e0.type === "text" && dir.length === 2;
    const mv = (m) => { const p = pt(m); const gx = p.x - p0.x, gy = p.y - p0.y; const dx = gx * Math.cos(a) + gy * Math.sin(a), dy = -gx * Math.sin(a) + gy * Math.cos(a);
      let { x, y, w, h } = e0; if (dir.includes("e")) w = e0.w + dx; if (dir.includes("w")) { w = e0.w - dx; x = e0.x + dx; } if (dir.includes("s")) h = e0.h + dy; if (dir.includes("n")) { h = e0.h - dy; y = e0.y + dy; }
      if ((keep || m.shiftKey) && dir.length === 2) { const k = Math.max(w / e0.w, h / e0.h); w = e0.w * k; h = e0.h * k; if (dir.includes("w")) x = e0.x + e0.w - w; if (dir.includes("n")) y = e0.y + e0.h - h; }
      w = Math.max(12, w); h = Math.max(e0.type === "line" ? 1 : 12, h);
      const o = { x: Math.round(x), y: Math.round(y), w: Math.round(w) };
      if (textScale) o.size = Math.max(6, Math.round(e0.size * (w / e0.w) * 10) / 10); else if (!AUTO_H(e0)) o.h = Math.round(h);
      setDoc0((d) => ({ ...d, els: d.els.map((e) => (e.id === e0.id ? { ...e, ...o } : e)) })); };
    const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); undo.current.push(start); redo.current = []; setSaved("dirty"); };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
  };
  const startRotate = (ev) => {
    /* v199: free rotation — the item turns exactly as far as you move the mouse (or finger) around it, starting from where you
       grabbed the handle (it used to jump 180° at once because the handle sits below the item). Shift = 15° steps; it clicks to 0/90/180/270. */
    ev.stopPropagation(); ev.preventDefault(); const e0 = one; if (!e0 || e0.lock) return; const start = docRef.current, cx = e0.x + e0.w / 2, cy = e0.y + e0.h / 2;
    try { ev.currentTarget.setPointerCapture(ev.pointerId); } catch { /* */ }
    const ang = (p) => Math.atan2(p.y - cy, p.x - cx) * 180 / Math.PI, a0 = ang(pt(ev)), r0 = e0.rot || 0; let moved = false;
    document.body.classList.add("lbc-rotating");
    const mv = (m) => { const p = pt(m); let deg = r0 + (ang(p) - a0); if (!moved && Math.abs(deg - r0) < 0.5) return; moved = true;
      if (m.shiftKey) deg = Math.round(deg / 15) * 15; else { const n = Math.round(deg / 90) * 90; if (Math.abs(n - deg) < 3) deg = n; }
      deg = ((Math.round(deg) % 360) + 360) % 360; setDoc0((d) => ({ ...d, els: d.els.map((e) => (e.id === e0.id ? { ...e, rot: deg > 180 ? deg - 360 : deg } : e)) })); };
    const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); document.body.classList.remove("lbc-rotating"); if (moved) { undo.current.push(start); redo.current = []; setSaved("dirty"); } };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
  };
  const startMarquee = (ev) => {
    if (ev.button !== 0) return; setEdit(null); const p0 = pt(ev); const add0 = ev.shiftKey ? sel : []; if (!ev.shiftKey) setSel([]); let r = null;
    const mv = (m) => { const p = pt(m); r = { x: Math.min(p0.x, p.x), y: Math.min(p0.y, p.y), w: Math.abs(p.x - p0.x), h: Math.abs(p.y - p0.y) }; setMq(r); };
    const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); setMq(null); if (r && r.w + r.h > 6) setSel([...new Set([...add0, ...docRef.current.els.filter((e) => !e.hidden && !e.lock && e.x < r.x + r.w && e.x + e.w > r.x && e.y < r.y + r.h && e.y + e.h > r.y).map((e) => e.id)])]); };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
  };
  const startPageH = (ev) => { ev.preventDefault(); const y0 = ev.clientY, h0 = docRef.current.h, start = docRef.current;
    const mv = (m) => setDoc0((d) => ({ ...d, h: Math.max(400, Math.round(h0 + (m.clientY - y0) / z)) }));
    const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); undo.current.push(start); setSaved("dirty"); };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up); };
  /* measure auto-height items (text, form) so selection boxes and guides fit them */
  const measure = (id, node) => { if (!node) return; const h = Math.round(node.offsetHeight); const e = docRef.current && docRef.current.els.find((x) => x.id === id); if (e && Math.abs(e.h - h) > 1) setDoc0((d) => ({ ...d, els: d.els.map((x) => (x.id === id ? { ...x, h } : x)) })); };

  /* ---------- keyboard ---------- */
  useEffect(() => {
    const k = (e) => { if (edit || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement && document.activeElement.tagName) || (document.activeElement && document.activeElement.isContentEditable)) return;
      const mod = e.ctrlKey || e.metaKey, key = e.key.toLowerCase();
      if (mod && key === "z") { e.preventDefault(); e.shiftKey ? doRedo() : doUndo(); } else if (mod && key === "y") { e.preventDefault(); doRedo(); }
      else if (mod && key === "c" && S.length) { clip.current = clone(S); } else if (mod && key === "x" && S.length) { clip.current = clone(S); del(); }
      else if (mod && key === "v" && clip.current) { e.preventDefault(); dup(clip.current); } else if (mod && key === "d") { e.preventDefault(); dup(); }
      else if (mod && key === "a") { e.preventDefault(); setSel(els.filter((x) => !x.lock && !x.hidden).map((x) => x.id)); }
      else if ((key === "delete" || key === "backspace") && sel.length) { e.preventDefault(); del(); }
      else if (key === "escape") { setSel([]); setEdit(null); }
      else if (/^arrow/.test(key) && sel.length) { e.preventDefault(); const n = e.shiftKey ? 10 : 1; const dx = key === "arrowleft" ? -n : key === "arrowright" ? n : 0, dy = key === "arrowup" ? -n : key === "arrowdown" ? n : 0; upd(sel.filter((i) => !(els.find((x) => x.id === i) || {}).lock), (x) => ({ x: x.x + dx, y: x.y + dy })); }
      else if (key === "enter" && one && one.type === "text") { e.preventDefault(); setEdit(one.id); } };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  });
  /* paste a picture from the clipboard */
  useEffect(() => { const p = (e) => { if (edit || /^(INPUT|TEXTAREA)$/.test(document.activeElement && document.activeElement.tagName)) return; const f = [...(e.clipboardData ? e.clipboardData.files : [])]; if (f.length) { e.preventDefault(); upload(f); } }; window.addEventListener("paste", p); return () => window.removeEventListener("paste", p); });

  const onDrop = (e) => { e.preventDefault(); const p = pt(e); const k = e.dataTransfer.getData("text/lb-canvas"); if (k) { const [key, extra] = k.split("|"); if (key === "sec") { addSection(extra, p.y); return; } const o = key === "icon" ? PRESETS.icon(extra, ICON_SVG[extra]) : key === "upl" ? PRESETS.image(extra) : PRESETS[key] && PRESETS[key](); if (o) add(o, p); return; } if (e.dataTransfer.files.length) upload(e.dataTransfer.files); };
  const drag = (key) => ({ draggable: true, onDragStart: (e) => e.dataTransfer.setData("text/lb-canvas", key) });
  const ICON_SVG = useMemo(() => Object.fromEntries(ICONS.map((k) => [k, iconSvgOf(k)])), []);
  const iconSvg = (btn) => { const s = btn && btn.querySelector("svg"); return s ? s.innerHTML : ""; };
  /* v190: the floating edit bar sits just above the selected item (or below it when there is no room) */
  useLayoutEffect(() => { const st = stage.current, b = board.current, bar = ctxRef.current; if (!st || !b || !sel.length || !docRef.current) { setCpos(null); return; } const L = docRef.current.els.filter((e) => sel.includes(e.id)); if (!L.length) { setCpos(null); return; }
    const bx = { x: Math.min(...L.map((e) => e.x)), y: Math.min(...L.map((e) => e.y)), r: Math.max(...L.map((e) => e.x + e.w)), b: Math.max(...L.map((e) => e.y + e.h)) };
    const sr = st.getBoundingClientRect(), br = b.getBoundingClientRect(), scr = screen.current ? screen.current.getBoundingClientRect() : sr, bh = bar ? bar.offsetHeight : 44, bw = bar ? bar.offsetWidth : 320;
    let top = br.top - sr.top + bx.y * z - bh - 14; const minTop = Math.max(6, scr.top - sr.top - bh - 6);
    if (top < minTop) top = Math.max(minTop, Math.min(br.top - sr.top + bx.b * z + 14, scr.bottom - sr.top - bh - 6)); top = Math.min(top, sr.height - bh - 6);
    let left = br.left - sr.left + ((bx.x + bx.r) / 2) * z - bw / 2; left = Math.max(6, Math.min(left, sr.width - bw - 6));
    setCpos((p) => (p && Math.abs(p.top - top) < 1 && Math.abs(p.left - left) < 1 ? p : { top: Math.round(top), left: Math.round(left) })); });

  if (conv || !doc) return <div className="lbc-boot"><span className="pub-spin" /><b>Opening the canvas…</b><small>Turning your page into movable pieces</small></div>;
  const u = (v) => (v || 0) + "px";
  const bbox = S.length ? { x: Math.min(...S.map((e) => e.x)), y: Math.min(...S.map((e) => e.y)), r: Math.max(...S.map((e) => e.x + e.w)), b: Math.max(...S.map((e) => e.y + e.h)) } : null;
  const SET = (o) => upd(sel, o);

  const uploadOne = async (f) => { const data = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(String(fr.result)); fr.readAsDataURL(f); }); let url = data; try { url = (await imgPut(data)) || data; } catch { /* stays inside the page */ } setUps((x) => [url, ...x.filter((y) => y !== url)].slice(0, 40)); return url; };
  const capi = { doc, setDoc, upd, sel, setSel, S, one, SET, order, dup, del, W, integ, setToast, id_, icons: ICONS, iconSvg: iconSvgOf, preset: (t) => ({ text: PRESETS.p, button: PRESETS.button, shape: PRESETS.rect, image: () => PRESETS.image(), form: PRESETS.form, countdown: PRESETS.countdown, line: PRESETS.line, video: PRESETS.video, icon: () => PRESETS.icon("star", iconSvgOf("star")) }[t] || (() => null))(),
    reveal: (e) => { const sc = screen.current; if (!sc) return; const t = e.y * z, b = (e.y + (e.h || 0)) * z; if (t < sc.scrollTop + 20 || b > sc.scrollTop + sc.clientHeight - 20) sc.scrollTo({ top: Math.max(0, t - 60), behavior: "smooth" }); },
    fonts: FONTS, grads: GRADS, swatch: SWATCH, anims: ANIMS, AUTO_H, upload: (cb) => { fillCb.current = cb; fillIn.current.click(); }, replace: () => replIn.current.click() };
  return (
    <div className="lbc-app" onDragOver={(e) => e.preventDefault()}>
      <header className="lbc-top">
        <button className="lbc-back" onClick={() => { if (saved === "dirty") onSave(canvasHtml(docRef.current, page.name)); if (unsaved && !kept) setAsk(true); else onBack(); }} title="Back to projects"><Icon n="back" s={16} /></button>
        <div className="lbc-name"><b>{page.name}</b><small>Canvas · mobile landing page</small></div>
        <div className="lbc-tsep" />
        <button className="lbc-tb" onClick={doUndo} disabled={!undo.current.length} title="Undo (Ctrl+Z)">↶</button>
        <button className="lbc-tb" onClick={doRedo} disabled={!redo.current.length} title="Redo (Ctrl+Y)">↷</button>
        <div className="lbc-zoom"><button onClick={() => setZ((x) => Math.max(fitZ * 0.3, +(x - fitZ * 0.1).toFixed(3)))} title="Zoom out">−</button><span title="100% = one whole phone screen">{Math.round(z / fitZ * 100)}%</span><button onClick={() => setZ((x) => Math.min(fitZ * 3, +(x + fitZ * 0.1).toFixed(3)))} title="Zoom in">+</button><button className="fit" onClick={() => { const f = fitOf(); fitRef.current = f; setFitZ(f); setZ(f); }} title="Fit one phone screen">Fit</button></div>
        <button className="lbc-struct" onClick={() => setAnat(true)} title="See how a great landing page is built — and add its sections"><span className="ls-ic">🧩</span><span className="ls-t">Page structure</span><i className="ls-shine" /></button>
        <div className="grow" />
        <span className={"lbc-saved " + saved}>{unsaved && !kept ? "Not saved to projects yet" : saved === "saved" ? (kept && unsaved ? "✓ Saved in Drafts" : "✓ Saved") : saved === "saving" ? "Saving…" : "● Saving soon…"}</span>
        <button className="lbc-btn ghost" onClick={() => { onSave(canvasHtml(docRef.current, page.name)); setSaved("saved"); onPreview && setTimeout(onPreview, 250); }}>👁 Preview</button>
        {unsaved ? <>
          {!kept && <button className="lbc-btn ghost" onClick={() => { onSave(canvasHtml(docRef.current, page.name)); setSaved("saved"); onSaveDraft(); }}>📝 Save draft</button>}
          <button className="lbc-btn" onClick={() => { onSave(canvasHtml(docRef.current, page.name)); setSaved("saved"); onSaveProject(); }}>💾 Save to projects</button></>
          : <button className="lbc-btn" onClick={() => { onSave(canvasHtml(docRef.current, page.name)); setSaved("saved"); setToast("✓ Saved"); }}>💾 Save</button>}
      </header>
      <div className="lbc-body">
        <nav className="lbc-rail">{SIDE.map(([k, l, ic]) => <button key={k} className={tab === k && leftOpen ? "on" : ""} title={tab === k && leftOpen ? "Click again to hide this panel" : l} onClick={() => { if (tab === k) setLeftOpen(!leftOpen); else { setTab(k); setLeftOpen(true); } }}><Icon n={ic} s={20} /><small>{l}</small></button>)}</nav>
        {leftOpen && <aside className={"lbc-panel" + (tab === "layers" ? " wide" : "")}>
          <button className="lbc-pclose" title="Hide panel" onClick={() => setLeftOpen(false)}>⟨</button>
          {tab === "sections" && <>
            <h4>Ready-made sections</h4>
            <p className="lbc-hint">Drag one onto the page (it goes between two parts and pushes the rest down), or click to add it at the end.</p>
            <div className="lbc-secs">{Object.entries(SECTIONS).map(([k, sc]) => { const k2 = 236 / W; return <button key={k} className="lbc-sec" {...drag("sec|" + k)} onClick={() => addSection(k)} title="Click to add at the end, or drag onto the page">
              <span className="lbc-sec-pv"><span className="lbc-board" style={{ width: W, height: sc.h, transform: `scale(${k2})` }} dangerouslySetInnerHTML={{ __html: sc.els().map((e, i) => `<div class="lbc-e" style="left:${e.x}px;top:${e.y}px;width:${e.w}px;${AUTO_H(e) ? "" : "height:" + e.h + "px;"}z-index:${i + 1}"><div class="lbc-r"${AUTO_H(e) ? "" : ' style="height:100%"'}>${elHtml(e, (v) => (v || 0) + "px", false)}</div></div>`).join("") }} /></span>
              <b>{sc.name}</b></button>; })}</div>
          </>}
          {tab === "elements" && <>
            <h4>Shapes</h4><div className="lbc-grid4">{[["rect", <i className="sh r" />], ["square", <i className="sh sq" />], ["circle", <i className="sh c" />], ["pill", <i className="sh p" />], ["grad", <i className="sh g" />], ["line", <i className="sh l" />], ["dash", <i className="sh d" />]].map(([k, v]) => <button key={k} {...drag(k)} onClick={() => add(PRESETS[k]())} title="Click or drag onto the page">{v}</button>)}</div>
            <h4>Building blocks</h4>
            <div className="lbc-list">{[["button", "🔘", "Button"], ["form", "📝", "Lead form (goes to Leads)"], ["countdown", "⏳", "Countdown timer"], ["image", "🖼️", "Picture"], ["video", "▶️", "YouTube video"]].map(([k, ic, l]) => <button key={k} {...drag(k)} onClick={() => add(PRESETS[k]())}><span>{ic}</span>{l}</button>)}</div>
            <h4>Icons</h4><div className="lbc-grid6">{ICONS.map((k) => <button key={k} title={k} draggable onDragStart={(e) => e.dataTransfer.setData("text/lb-canvas", "icon|" + k) || (ICON_SVG[k] = iconSvg(e.currentTarget))} onClick={(e) => add(PRESETS.icon(k, iconSvg(e.currentTarget)))}><Icon n={k} s={22} /></button>)}</div>
          </>}
          {tab === "text" && <>
            <h4>Click or drag to add</h4>
            <button className="lbc-tx h1" {...drag("h1")} onClick={() => add(PRESETS.h1())}>Add a heading</button>
            <button className="lbc-tx h2" {...drag("h2")} onClick={() => add(PRESETS.h2())}>Add a subheading</button>
            <button className="lbc-tx p" {...drag("p")} onClick={() => add(PRESETS.p())}>Add a little bit of body text</button>
            <button className="lbc-tx sm" {...drag("small")} onClick={() => add(PRESETS.small())}>SMALL LABEL</button>
            <button className="lbc-tx q" {...drag("quote")} onClick={() => add(PRESETS.quote())}>“Add a quote”</button>
            <h4>Font pairs</h4>
            {[["Poppins", "Inter"], ["Playfair Display", "Lora"], ["Bebas Neue", "Montserrat"], ["Space Grotesk", "DM Sans"]].map(([a, b]) => <button key={a} className="lbc-pair" onClick={() => { const h = add({ ...PRESETS.h1(), font: a, html: "Big bold headline" }); setTimeout(() => setSel([h.id]), 0); }}><b style={{ fontFamily: a }}>{a}</b><small style={{ fontFamily: b }}>with {b}</small></button>)}
          </>}
          {tab === "uploads" && <>
            <button className="lbc-up" onClick={() => fileIn.current.click()}>⬆ Upload pictures</button>
            <p className="lbc-hint">Or drop pictures onto the page, or paste one with Ctrl+V. Pictures are saved on your server.</p>
            <div className="lbc-ups">{[...new Set([...ups, ...els.filter((e) => e.type === "image").map((e) => e.src)])].slice(0, 40).map((s) => <button key={s} draggable onDragStart={(e) => e.dataTransfer.setData("text/lb-canvas", "upl|" + s)} onClick={() => (one && one.type === "image" ? upd([one.id], { src: s }) : add(PRESETS.image(s)))}><img src={s} alt="" loading="lazy" /></button>)}</div>
            <label className="lbc-field"><small>Add a picture from a link</small><input placeholder="https://…" onKeyDown={(e) => { if (e.key === "Enter" && /^https?:\/\//.test(e.target.value)) { add(PRESETS.image(e.target.value.trim())); e.target.value = ""; } }} /></label>
          </>}
          {tab === "bg" && <>
            <h4>Page colour</h4><div className="lbc-sw">{SWATCH.filter((c) => c !== "transparent").map((c) => <button key={c} style={{ background: c }} onClick={() => setDoc((d) => ({ ...d, bg: c }))} />)}<Col v={doc.bg} on={(c) => setDoc((d) => ({ ...d, bg: c }))} /></div>
            <h4>Gradient</h4><div className="lbc-sw g">{GRADS.map((c) => <button key={c} style={{ background: c }} onClick={() => setDoc((d) => ({ ...d, bg: c }))} />)}</div>
            <h4>Background picture</h4>
            <label className="lbc-field"><input placeholder="Picture link (https://…)" defaultValue={doc.bgImg} onBlur={(e) => setDoc((d) => ({ ...d, bgImg: e.target.value.trim() }))} /></label>
            {doc.bgImg && <button className="lbc-x" onClick={() => setDoc((d) => ({ ...d, bgImg: "" }))}>× Remove picture</button>}
            <h4>Overlay (darken / tint)</h4>
            <div className="lbc-sw">{["", "rgba(0,0,0,.35)", "rgba(0,0,0,.6)", "rgba(255,255,255,.4)", "linear-gradient(180deg,rgba(0,0,0,0),rgba(0,0,0,.7))", "rgba(67,56,202,.45)"].map((c) => <button key={c || "none"} title={c || "None"} style={{ background: c || "repeating-conic-gradient(#ddd 0 25%,#fff 0 50%) 0/10px 10px" }} onClick={() => setDoc((d) => ({ ...d, overlay: c }))} />)}</div>
            <h4>Page length</h4><div className="lbc-row"><Num l="Height (px)" w={110} v={doc.h} on={(v) => setDoc((d) => ({ ...d, h: Math.max(400, v) }))} /><button className="lbc-btn sm" onClick={() => setDoc((d) => ({ ...d, h: d.h + 300 }))}>+ Add space</button></div>
            <h4>Around the page on big screens</h4><div className="lbc-row"><Col v={doc.outer} on={(c) => setDoc((d) => ({ ...d, outer: c }))} /><small className="lbc-hint">Colour beside the phone-width page on tablets / computers</small></div>
          </>}
          {tab === "layers" && <><h4>Page structure</h4><LayersTree api={capi} /></>}
          {tab === "ai" && <AiPanel api={capi} />}
        </aside>}
        <input ref={fileIn} type="file" hidden multiple accept="image/*" onChange={(e) => { upload(e.target.files); e.target.value = ""; }} />
        <input ref={replIn} type="file" hidden accept="image/*" onChange={(e) => { upload(e.target.files, true); e.target.value = ""; }} />
        <input ref={fillIn} type="file" hidden accept="image/*" onChange={(e) => { const f = e.target.files[0]; e.target.value = ""; if (f && fillCb.current) uploadOne(f).then(fillCb.current); }} />

        <main className="lbc-stage" ref={stage} onPointerDown={(e) => { if (e.target === stage.current || e.target.classList.contains("lbc-wrap")) { setSel([]); setEdit(null); } }}>
          {/* context bar: changes with what is selected */}
          {!S.length && <div className="lbc-hintpill">Click anything on the phone to change it · drag from the left to add · scroll inside the phone</div>}
          {S.length > 0 && !edit && !ctxOpen && <button className="lbc-ctxpill" style={cpos ? { top: cpos.top + 6, left: cpos.left } : { visibility: "hidden" }} ref={ctxRef} onPointerDown={(e) => e.stopPropagation()} onClick={() => setCtxOpen(true)} title="Show the edit bar">✎ Edit</button>}
          {S.length > 0 && !edit && ctxOpen && <div className="lbc-ctx" ref={ctxRef} style={cpos ? { top: cpos.top, left: cpos.left } : { visibility: "hidden" }} onPointerDown={(e) => e.stopPropagation()}><>
            {one && (one.type === "text" || one.type === "button" || one.type === "form" || one.type === "countdown") && <select value={one.font} onChange={(e) => SET({ font: e.target.value })} style={{ fontFamily: one.font }}>{[...new Set([one.font, ...FONTS])].map((f) => <option key={f} style={{ fontFamily: f }}>{f}</option>)}</select>}
            {one && (one.type === "text" || one.type === "button") && <><div className="lbc-step"><button onClick={() => SET({ size: Math.max(6, one.size - 1) })}>−</button><input type="number" value={one.size} onChange={(e) => SET({ size: +e.target.value || one.size })} /><button onClick={() => SET({ size: one.size + 1 })}>+</button></div>
              <Col v={one.color} on={(c) => SET({ color: c })} title="Text colour" />
              <button className={"lbc-ic" + (one.weight >= 600 ? " on" : "")} onClick={() => SET({ weight: one.weight >= 600 ? 400 : 800 })}><b>B</b></button>
              {one.type === "text" && <><button className={"lbc-ic" + (one.italic ? " on" : "")} onClick={() => SET({ italic: !one.italic })}><i>I</i></button><button className={"lbc-ic" + (one.underline ? " on" : "")} onClick={() => SET({ underline: !one.underline })}><u>U</u></button><button className={"lbc-ic" + (one.upper ? " on" : "")} onClick={() => SET({ upper: !one.upper })}>aA</button>
                <button className="lbc-ic" title="Alignment" onClick={() => SET({ align: { left: "center", center: "right", right: "justify", justify: "left" }[one.align] || "left" })}>{{ left: "⯇≡", center: "≡", right: "≡⯈", justify: "☰" }[one.align] || "≡"}</button>
                <label className="lbc-mini" title="Letter spacing"><small>A↔A</small><input type="number" step="0.5" value={one.ls} onChange={(e) => SET({ ls: +e.target.value })} /></label><label className="lbc-mini" title="Line height"><small>↕</small><input type="number" step="0.05" value={one.lh} onChange={(e) => SET({ lh: +e.target.value || 1.4 })} /></label></>}</>}
            {one && (one.type === "shape" || one.type === "button" || one.type === "form" || one.type === "countdown") && <><Col v={one.fill} on={(c) => SET({ fill: c })} title="Fill colour" /><select className="lbc-gsel" value="" onChange={(e) => e.target.value && SET({ fill: e.target.value })}><option value="">Gradient…</option>{GRADS.map((g, k) => <option key={g} value={g}>Gradient {k + 1}</option>)}</select></>}
            {one && (one.type === "icon" || one.type === "line" || one.type === "svg") && <Col v={one.color} on={(c) => SET({ color: c })} />}
            {one && one.type === "image" && <><button className="lbc-btn sm" onClick={() => replIn.current.click()}>Replace</button><button className={"lbc-ic" + (one.flipX ? " on" : "")} title="Flip" onClick={() => SET({ flipX: !one.flipX })}>⇋</button><button className={"lbc-ic" + (one.flipY ? " on" : "")} title="Flip vertically" onClick={() => SET({ flipY: !one.flipY })}>⇵</button><select value={one.fit} onChange={(e) => SET({ fit: e.target.value })}><option value="cover">Fill (crop)</option><option value="contain">Fit (whole picture)</option><option value="fill">Stretch</option></select></>}
            {one && (one.type === "shape" || one.type === "image" || one.type === "button" || one.type === "video" || one.type === "form" || one.type === "countdown") && <label className="lbc-mini" title="Rounded corners"><small>◜</small><input type="number" value={one.radius >= 999 ? 999 : one.radius || 0} onChange={(e) => SET({ radius: +e.target.value })} /></label>}
            <span className="lbc-csep" />
            <button className="lbc-ic" title="Bring forward" onClick={() => order("up")}>⬆</button><button className="lbc-ic" title="Send backward" onClick={() => order("down")}>⬇</button>
            <button className="lbc-ic" title="Copy (Ctrl+D)" onClick={() => dup()}><Icon n="copy" s={15} /></button>
            <button className={"lbc-ic" + (S.every((e) => e.lock) ? " on" : "")} title="Lock" onClick={() => SET({ lock: !S.every((e) => e.lock) })}><Icon n="lock" s={14} /></button>
            <button className="lbc-ic danger" title="Delete (Del)" onClick={del}><Icon n="trash" s={15} /></button>
            <span className="lbc-csep" />
            <button className={"lbc-ic ai" + (aiPop ? " on" : "")} title="Change it with AI" onClick={() => setAiPop((x) => !x)}>✨</button>
            <button className="lbc-ic" title="More settings (right panel)" onClick={() => setRightOpen(true)}>⚙</button>
            <button className="lbc-ic" title="Hide this bar" onClick={() => setCtxOpen(false)}>✕</button>
          </></div>}
          {aiPop && S.length > 0 && !edit && <div className="lbc-aipop" style={cpos ? { top: cpos.top + (ctxRef.current ? ctxRef.current.offsetHeight + 8 : 52), left: Math.max(6, cpos.left + (ctxRef.current ? ctxRef.current.offsetWidth : 300) - 330) } : { top: 60, right: 20 }} onPointerDown={(e) => e.stopPropagation()}><AiPanel api={capi} mini onClose={() => setAiPop(false)} /></div>}

          <div className="lbc-wrap" onDragOver={(e) => e.preventDefault()} onDrop={onDrop} onWheel={(e) => { if (screen.current && !screen.current.contains(e.target)) screen.current.scrollTop += e.deltaY; }}>
            <div className="lbc-phone" style={{ width: W * z + 24, height: screenH + 24 }}>
              <div className="lbc-screen" ref={screen} style={{ width: W * z, height: screenH }} onScroll={() => setScrollT((t) => t + 1)}>
              {!els.length && !conv && <div className="lbc-empty" onPointerDown={(e) => e.stopPropagation()}><span className="le-ic">📱</span><b>Your page is empty</b><small>Drag sections or elements from the left — or start with:</small>
                <button className="le-a" onClick={() => setAnat(true)}>🧩 Page structure</button><button className="le-b" onClick={() => setDoc(SAMPLE())}>✨ A sample page</button></div>}
              <div className="lbc-sizer" style={{ width: W * z, height: doc.h * z + 46 }}>
              <div ref={board} className="lbc-board" onClickCapture={(e) => { if (e.target.closest("a,button,form")) e.preventDefault(); }} style={{ width: W, height: doc.h, transform: `scale(${z})`, ...styleObj(fillCss(doc.bg, { bgSize: doc.bgSize, bgPos: doc.bgPos })) }} onPointerDown={(e) => { if (e.target === board.current || e.target.classList.contains("lbc-bgl")) startMarquee(e); }}>
                {doc.bgImg && <div className="lbc-bgl" style={{ backgroundImage: `url("${doc.bgImg}")` }} />}{doc.overlay && <div className="lbc-bgl" style={{ background: doc.overlay }} />}
                {els.map((e, i) => e.hidden ? null : (
                  <div key={e.id} className={"lbc-e" + (sel.includes(e.id) ? " sel" : "") + (e.lock ? " locked" : "")} style={{ left: e.x, top: e.y, width: e.w, height: AUTO_H(e) ? "auto" : e.h, zIndex: i + 1 }}
                    onPointerDown={(ev) => startDrag(ev, e)} onDoubleClick={() => { if (e.type === "text" && !e.lock) setEdit(e.id); }}>
                    <div className="lbc-r" ref={AUTO_H(e) ? (n) => measure(e.id, n) : undefined} style={{ transform: `rotate(${e.rot || 0}deg) ${e.flipX ? "scaleX(-1)" : ""} ${e.flipY ? "scaleY(-1)" : ""}`, opacity: e.opacity ?? 1, height: AUTO_H(e) ? "auto" : "100%", ...styleObj(fxCss(e)) }}>
                      {edit === e.id ? <div className="lbc-t lbc-edit" ref={(n) => { if (n && !n.__f) { n.__f = 1; n.innerHTML = e.html; n.focus(); const r = document.createRange(); r.selectNodeContents(n); const s = window.getSelection(); s.removeAllRanges(); s.addRange(r); } }} contentEditable suppressContentEditableWarning
                        onBlur={(ev) => { const h = ev.currentTarget.innerHTML; setEdit(null); if (h !== e.html) upd([e.id], { html: h }); }} onKeyDown={(ev) => { if (ev.key === "Escape") ev.currentTarget.blur(); }} {...{ style: styleObj(txtCss(e, u)) }} />
                        : <div className="lbc-c" dangerouslySetInnerHTML={{ __html: elHtml(e, u, false) }} />}
                    </div>
                  </div>))}
                {guides.map((g, k) => <i key={k} className={"lbc-guide " + g.d} style={g.d === "x" ? { left: g.v } : { top: g.v }} />)}
                {mq && <i className="lbc-mq" style={{ left: mq.x, top: mq.y, width: mq.w, height: mq.h }} />}
                {bbox && !edit && <div className="lbc-selbox" style={{ left: bbox.x, top: bbox.y, width: bbox.r - bbox.x, height: bbox.b - bbox.y, transform: one && one.rot ? `rotate(${one.rot}deg)` : "", "--z": z }}>
                  {one && !one.lock && <>{["nw", "n", "ne", "e", "se", "s", "sw", "w"].filter((d) => !(AUTO_H(one) && /^[ns]$/.test(d)) && !(one.type === "line" && /^[ns]/.test(d) && d.length === 1 ? false : false)).map((d) => <span key={d} className={"lbc-h " + d} onPointerDown={(ev) => startResize(ev, d)} />)}
                    <span className="lbc-rot" onPointerDown={startRotate} title="Rotate (Shift = 15° steps)">⟳</span>
                    <em className="lbc-dim">{Math.round(one.w)} × {Math.round(one.h)}{one.rot ? ` · ${one.rot}°` : ""}</em></>}
                </div>}
              </div>
              <div className="lbc-hgrip" style={{ top: doc.h * z + 8 }} onPointerDown={startPageH} title="Drag to make the page longer or shorter">⋯ drag to change page length ⋯</div>
              </div></div>
              {screen.current && screen.current.scrollHeight > screenH + 4 && <i className="lbc-sbar" style={{ height: Math.max(30, screenH * screenH / screen.current.scrollHeight), top: 12 + (screenH - Math.max(30, screenH * screenH / screen.current.scrollHeight)) * (screen.current.scrollTop / Math.max(1, screen.current.scrollHeight - screenH)) }} />}
            </div>
          </div>
        </main>

        {/* right: every setting for what is selected */}
        {rightOpen ? <aside className="lbc-props"><PropsPanel key={one ? one.id : S.length > 1 ? "multi" : "page"} api={{ ...capi, onClose: () => setRightOpen(false) }} /></aside>
          : <button className="lbc-propsopen" onClick={() => setRightOpen(true)} title="Show settings">⚙<small>Settings</small></button>}
      </div>
      {phones && <PhoneTest html={canvasHtml(doc, page.name)} onClose={() => setPhones(false)} />}
      {anat && <Anatomy onClose={() => setAnat(false)} onAdd={(k) => addSection(k)} onAll={(ks) => { ks.forEach((k) => addSection(k)); setAnat(false); }} />}
      {toast && <div className="lbc-toast">{toast}</div>}
      {ask && <div className="uv-ov"><div className="uv-box"><span className="uv-ic">💾</span><h3>Save “{page.name}”?</h3>
        <p>This canvas page isn't saved yet. Save it to your projects, keep it in Drafts, or leave without saving.</p>
        <div className="uv-row"><button className="uv-save" onClick={() => { onSave(canvasHtml(docRef.current, page.name)); onSaveProject(); setAsk(false); onBack(); }}>💾 Save to projects</button>
          <button className="uv-keep" onClick={() => { onSave(canvasHtml(docRef.current, page.name)); onSaveDraft(); setAsk(false); onBack(); }}>📝 Save draft</button>
          <button className="uv-no" onClick={() => { setAsk(false); onDiscard(); }}>Don't save</button>
          <button className="uv-keep" onClick={() => setAsk(false)}>Keep editing</button></div></div></div>}
    </div>
  );
}
/* "a:b;c:d" → React style object */
function styleObj(css) { const o = {}; css.split(";").forEach((d) => { const i = d.indexOf(":"); if (i < 1) return; const k = d.slice(0, i).trim().replace(/-([a-z])/g, (m, c) => c.toUpperCase()); o[k] = d.slice(i + 1).trim(); }); return o; }

/* v189: see the page on different phones side by side (real widths, scaled to fit the window) */
function PhoneTest({ html, onClose }) {
  const [only, setOnly] = useState("");
  useEffect(() => { const k = (e) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  const list = PHONES.filter(([n]) => !only || n === only), maxH = Math.max(320, window.innerHeight - 230), k = Math.min(1, maxH / Math.max(...list.map((x) => x[2])));
  return <div className="lbc-pt" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
    <div className="lbc-pt-box">
      <header><b>📱 Test on phones</b><small>The same page at real phone sizes, shown at the same scale. Scroll inside each phone.</small><div className="grow" />
        <select value={only} onChange={(e) => setOnly(e.target.value)}><option value="">All sizes</option>{PHONES.map(([n, w, h]) => <option key={n} value={n}>{n} · {w}×{h}</option>)}</select>
        <button className="lbc-btn ghost" onClick={onClose}>✕ Close</button></header>
      <div className="lbc-pt-row">{list.map(([n, w, h]) => { return <figure key={n} className="lbc-pt-ph">
        <div className="lbc-pt-fr" style={{ width: w * k + 16, height: h * k + 16 }}><iframe title={n} srcDoc={html} sandbox="allow-scripts allow-popups" style={{ width: w, height: h, transform: `scale(${k})` }} /></div>
        <figcaption><b>{n}</b> · {w}×{h}{w > 480 ? " (shows as a phone-width column)" : ""}</figcaption></figure>; })}</div>
    </div></div>;
}
