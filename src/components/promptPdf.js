// LaunchBuilder v197 — promptPdf.js
// "Prompt" on a template card: reads the template page and writes the AI prompt that would build a page like it
// (type, purpose, fonts, colours, every section in order, forms), then downloads it as a small PDF.
// The super admin can also type the exact prompt when importing a template (it is used as it is).
import { tplUrl } from "../lib.js";

const clean = (t, n = 90) => { const x = String(t || "").replace(/\s+/g, " ").trim(); return x.length > n ? x.slice(0, n - 1).trim() + "…" : x; };
const KIND = [
  [/faq|question/i, "FAQ"], [/testimon|review|what .* say|stories|feedback/i, "Testimonials"], [/pric|plan|offer|₹|\$\d/i, "Pricing / offer"],
  [/feature|service|what we do|offer|solution/i, "Products & features"], [/benefit|why (choose|us)|advantage/i, "Benefits"], [/problem|struggl|pain|tired of/i, "Problem statement"],
  [/about|story|who (we|i) am|meet/i, "About"], [/team|doctor|expert|trainer|coach|astrologer|speaker/i, "Team / experts"], [/gallery|portfolio|work|project/i, "Gallery / portfolio"],
  [/contact|book|appointment|get in touch|register|enrol|enroll/i, "Contact / lead form"], [/stat|number|\d+\+|happy|clients/i, "Numbers / trust"], [/schedule|agenda|curriculum|module|day \d/i, "Agenda / schedule"],
  [/partner|brand|featured|as seen/i, "Logos / featured in"],
];
export function analyse(html, t = {}) {
  const d = new DOMParser().parseFromString(html || "", "text/html");
  const css = [...d.querySelectorAll("style")].map((x) => x.textContent).join("\n") + [...d.querySelectorAll("[style]")].map((x) => x.getAttribute("style")).join(";");
  const fonts = [...new Set([...d.querySelectorAll('link[href*="fonts.googleapis"]')].flatMap((l) => [...(l.getAttribute("href") || "").matchAll(/family=([^:&]+)/g)].map((m) => decodeURIComponent(m[1]).replace(/\+/g, " "))))];
  if (!fonts.length) (css.match(/font-family\s*:\s*['"]?([A-Za-z][A-Za-z0-9 ]+)/g) || []).forEach((m) => { const f = m.replace(/font-family\s*:\s*['"]?/, "").trim(); if (!/^(inherit|sans-serif|serif|system-ui|var)$/i.test(f) && !fonts.includes(f)) fonts.push(f); });
  const cnt = {}; (css.match(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g) || []).forEach((c) => { c = c.toLowerCase(); if (c.length === 4) c = "#" + c.slice(1).split("").map((x) => x + x).join(""); cnt[c] = (cnt[c] || 0) + 1; });
  const colours = Object.entries(cnt).sort((a, b) => b[1] - a[1]).map((x) => x[0]).slice(0, 6);
  const lum = (h) => { const n = parseInt(h.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
  const bgc = {}; (css.match(/background(?:-color)?\s*:\s*[^;}]+/g) || []).forEach((v) => (v.match(/#[0-9a-fA-F]{6}\b/g) || []).forEach((c) => { c = c.toLowerCase(); bgc[c] = (bgc[c] || 0) + 1; }));
  const bgTop = Object.entries(bgc).sort((a, b) => b[1] - a[1]).slice(0, 4).map((x) => x[0]);
  const dark = bgTop.length ? bgTop.filter((c) => lum(c) < 0.35).length >= Math.ceil(bgTop.length / 2) : colours.slice(0, 3).filter((c) => lum(c) < 0.3).length >= 2;
  const blocks = [...d.body.querySelectorAll("header,nav,section,footer,main>div,body>div")].filter((el) => !el.parentElement.closest("section,header,footer,nav") && el.textContent.trim().length > 20);
  const parts = blocks.map((el, i) => {
    const tag = el.tagName.toLowerCase(), h = el.querySelector("h1,h2,h3"), p = el.querySelector("p"), sig = (el.id + " " + el.className + " " + (h ? h.textContent : "")).toLowerCase();
    let kind = tag === "footer" ? "Footer" : tag === "nav" || (tag === "header" && !el.querySelector("h1")) ? "Navigation bar" : i <= 1 && el.querySelector("h1") ? "Hero" : el.querySelector("form") ? "Lead form" : "";
    if (!kind) { const k = KIND.find(([re]) => re.test(sig)); kind = k ? k[1] : "Content section"; }
    const btns = [...new Set([...el.querySelectorAll("a.btn,button,a[class*=btn],a[class*=cta]")].map((b) => clean(b.textContent, 30)).filter(Boolean))].slice(0, 3);
    const logo = clean((el.querySelector("img[alt]") || {}).alt || (el.querySelector("a,b,strong,span") || {}).textContent || t.name, 30);
    const links = kind === "Navigation bar" ? [...el.querySelectorAll("a")].map((a) => clean(a.textContent, 20)).filter((x) => x && !btns.includes(x) && x !== logo).slice(0, 7) : [];
    const cards = el.querySelectorAll("h3,h4").length;
    let line = kind;
    if (kind === "Navigation bar") line += ` — logo "${logo}"${links.length ? ", links: " + links.join(", ") : ""}${btns.length ? `, button "${btns[0]}"` : ""}`;
    else { if (h) line += ` — headline "${clean(h.textContent, 80)}"`; if (p) line += `; text "${clean(p.textContent, 110)}"`; if (cards > 1) line += `; ${cards} cards/items`; if (btns.length) line += `; buttons: ${btns.map((b) => `"${b}"`).join(", ")}`; }
    return line;
  });
  const fields = [...new Set([...d.querySelectorAll("form input,form textarea,form select")].filter((i) => !/hidden|submit|button/.test(i.type)).map((i) => clean(((i.labels && i.labels[0] && i.labels[0].textContent) || i.placeholder || i.name || "").replace(/\*/g, ""), 30)).filter(Boolean))].slice(0, 10);
  return { fonts, colours, dark, parts, fields };
}
export function makePrompt(html, t = {}) {
  if (t.prompt) return String(t.prompt);
  const a = analyse(html, t), web = t.type === "website";
  const L = [];
  L.push(`Create a ${web ? "modern, multi-section business website" : "high-converting landing page"} for "${t.name}"${t.note ? " — " + t.note : ""}.`);
  L.push("");
  L.push(`DESIGN: a ${a.dark ? "dark, premium" : "light, clean"} look.${a.fonts.length ? ` Fonts: ${a.fonts[0]} for headings${a.fonts[1] ? ` and ${a.fonts[1]} for body text` : ""}.` : ""}${a.colours.length ? ` Colours: ${a.colours.join(", ")}.` : ""}`);
  L.push("");
  L.push("SECTIONS, from top to bottom:");
  a.parts.forEach((p, i) => L.push(`${i + 1}. ${p}`));
  if (a.fields.length) { L.push(""); L.push(`FORM: a lead form with these fields: ${a.fields.join(", ")} — and a clear submit button. Every entry should be saved.`); }
  L.push("");
  L.push("FINISH: fully responsive on phones, sticky header, clear call-to-action buttons repeated down the page, smooth scroll-reveal animations, real-looking photos, fast loading, and good contrast for easy reading.");
  return L.join("\n");
}

/* ---------- a tiny PDF writer (text only, A4, Helvetica) — no library needed ---------- */
const WIN = { "€": 128, "‚": 130, "„": 132, "…": 133, "‘": 145, "’": 146, "“": 147, "”": 148, "•": 149, "–": 150, "—": 151, "™": 153 };
const enc = (s) => String(s).replace(/₹/g, "Rs.").replace(/[✓✔]/g, "-").replace(/→/g, "->").split("").map((ch) => { const c = ch.charCodeAt(0); if (WIN[ch]) return String.fromCharCode(WIN[ch]); if (c < 32) return " "; if (c > 255) return "?"; return ch; }).join("").replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
const wrap = (text, size, width) => { const per = Math.floor(width / (size * 0.5)); const out = []; String(text).split("\n").forEach((para) => { if (!para.trim()) { out.push(""); return; } let line = ""; para.split(" ").forEach((w) => { if ((line + " " + w).trim().length > per) { out.push(line); line = w; } else line = (line + " " + w).trim(); }); out.push(line); }); return out; };
export function pdfBlob(title, sub, body) {
  const W = 595, H = 842, M = 54, lh = 15, pages = []; let ops = [], y = H - M;
  const newPage = () => { if (ops.length) pages.push(ops.join("\n")); ops = []; y = H - M; };
  const put = (txt, size, font, color = "0.11 0.12 0.2") => { if (y < M + lh) newPage(); ops.push(`BT /${font} ${size} Tf ${color} rg ${M} ${y} Td (${enc(txt)}) Tj ET`); y -= size >= 16 ? size + 8 : lh; };
  ops.push(`0.31 0.27 0.9 rg ${M} ${H - M + 14} 60 4 re f`);
  wrap(title, 20, W - 2 * M).forEach((l) => put(l, 20, "F2"));
  wrap(sub, 10, W - 2 * M).forEach((l) => put(l, 10, "F1", "0.42 0.44 0.56")); y -= 8;
  body.split("\n").forEach((para) => { const head = /^[A-Z][A-Z ,]+:/.test(para); wrap(para, 11, W - 2 * M).forEach((l, i) => put(l, 11, head && i === 0 ? "F2" : "F1")); if (!para.trim()) y -= 2; });
  newPage();
  const objs = []; const add = (s) => { objs.push(s); return objs.length; };
  const f1 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"), f2 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const pagesId = objs.length + 1; objs.push(null);
  const kids = pages.map((c) => { const cs = add(`<< /Length ${c.length} >>\nstream\n${c}\nendstream`); return add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${cs} 0 R >>`); });
  objs[pagesId - 1] = `<< /Type /Pages /Kids [${kids.map((k) => k + " 0 R").join(" ")}] /Count ${kids.length} >>`;
  const cat = add(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);
  let out = "%PDF-1.4\n", offs = [];
  objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length; out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map((o) => String(o).padStart(10, "0") + " 00000 n \n").join("") + `trailer\n<< /Size ${objs.length + 1} /Root ${cat} 0 R >>\nstartxref\n${xref}\n%%EOF`;
  const bytes = new Uint8Array(out.length); for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
  return new Blob([bytes], { type: "application/pdf" });
}
export async function promptPdf(t) {
  try {
    let html = "";
    if (!t.prompt && t.file) { const r = await fetch(tplUrl(t), { cache: "force-cache" }); html = await r.text(); }
    const body = makePrompt(html, t);
    const blob = pdfBlob(`AI prompt — ${t.name}`, `${t.type === "website" ? "Website" : "Landing page"} template · ${t.cat || ""} · Paste this into LaunchBuilder → AI Studio (or any AI builder) to make a page like this one.`, body);
    const u = URL.createObjectURL(blob), a = document.createElement("a"); a.href = u; a.download = (t.name || "template").replace(/[^\w-]+/g, "-").toLowerCase() + "-prompt.pdf"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 20000);
  } catch (e) { window.alert("The prompt couldn't be made: " + e.message); }
}
