// LaunchBuilder v66 — lib.js
import { BRAND } from "./brand.js";
/* v137: "storage is full" is said quietly, at most once every 10 minutes — never a pop-up loop (the cloud copy is still saved) */
if (typeof window !== "undefined") window.lbFull = (m) => { const now = Date.now(); if (now - (window.__lbFullAt || 0) < 600000) return; window.__lbFullAt = now; window.dispatchEvent(new CustomEvent("lb-toast", { detail: "⚠ " + m + " (Your work is still saved to the cloud.)" })); };
import { appPath, appUrl } from "./route.js";
import { DESIGNS } from "./designs.js";
import { cloudToken } from "./cloud.js";
// Helpers, page templates, saving/loading projects, leads and preview links


/* ==================== helpers, templates, saving/loading projects ==================== */
/* ================= default page (TGAI workshop) ================= */
// Helpers, default page templates and saving/loading of projects
export const LIMIT = 10;
/* v118: how many projects this account may have — admin: unlimited; others: the limit set in Admin → Accounts (0 = unlimited), else 10 */
let _plim = LIMIT;
export const projLimit = () => _plim;
export const setProjLimit = (me) => { _plim = !me ? LIMIT : me.role === "admin" || me.siteLimit === 0 ? Infinity : +me.siteLimit > 0 ? +me.siteLimit : LIMIT; return _plim; };
export const limitText = (n = _plim) => (n === Infinity ? "∞" : String(n));
export const uid = () => Math.random().toString(36).slice(2, 9);
export const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "page";
export const slugify = slug;
export const uniqFile = (ps, name) => { let f = slug(name) + ".html", i = 2; while (ps.some((p) => p.file === f)) f = slug(name) + "-" + i++ + ".html"; return f; };
export const ago = (t) => { const m = Math.floor((Date.now() - t) / 60000); return m < 1 ? "just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} hours ago` : `${Math.floor(m / 1440)} days ago`; };
/* the address people use: connected custom domain → Netlify link → (not live yet) */
export const addr = (p) => (p.domain && p.domainStatus === "connected" ? p.domain : p.netlify && p.netlify.url ? p.netlify.url.replace(/^https?:\/\//, "") : p.domain || `${p.slug}.netlify.app`);
export const pg = (name, file, html) => ({ id: uid(), name, file, html });


/* ================= default page (TGAI workshop) ================= */
export const TEMPLATE = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Workshop</title>
<style>
body{margin:0;background:#f8f9fb;font-family:Inter,system-ui,sans-serif;color:#111827}
.wrap{max-width:1100px;margin:40px auto;display:flex;flex-wrap:wrap;background:#fff;border-radius:12px;box-shadow:0 2px 14px rgba(0,0,0,.08);overflow:hidden}
.l{flex:1.1 1 420px;padding:40px}.r{flex:1 1 380px;padding:40px;background:#f6f7f9}
h1{font-size:34px;line-height:1.2;margin:0 0 16px}
.card{display:flex;gap:16px;padding:20px;border-radius:12px;box-shadow:0 2px 12px rgba(0,0,0,.08);margin:20px 0;background:#fff}
.card img{width:80px;height:80px;border-radius:50%;object-fit:cover}
label{display:block;font-weight:500;font-size:14px;margin-bottom:14px}
input{display:block;width:100%;box-sizing:border-box;margin-top:6px;padding:14px;border:1px solid #d1d5db;border-radius:8px;font-size:15px}
.btn{display:block;width:100%;padding:16px;border:0;border-radius:8px;background:#1d4ed8;color:#fff;font-size:18px;font-weight:600}
.r h3{font-size:22px;font-weight:600;margin:24px 0 8px}.r ul{list-style:none;padding:0;margin:0}.r li{padding:7px 0}
@media(max-width:640px){.wrap{margin:0;border-radius:0}.l,.r{padding:24px}h1{font-size:26px}}
</style></head><body>
<div class="wrap"><div class="l">
<h1>Master AI Ad Creation &amp; Start Earning with AI — Even If You're Starting from Scratch</h1>
<p style="font-size:18px;color:#4b5563;margin:0">Register Now @ ₹21 🚀</p>
<div class="card"><img src="https://placehold.co/120x120/cbd5e1/475569?text=DK" alt=""><div><b style="font-size:18px">Deenu Khan</b><div style="color:#6b7280;line-height:1.6;margin-top:4px">AI Educator | Machine Learning Engineer | Founder - TGAI (The Gurukul of AI) | Helping Students, Freelancers &amp; Businesses Master AI Ad Creation and Build Income-Generating Skills</div></div></div>
<form><label>Name *<input required></label><label>Email *<input type="email" required></label><label>Whatsapp Number *<input type="tel" required></label>
<p style="color:#6b7280;font-size:14px">You will get updates on your WhatsApp</p><button class="btn" type="submit">Register Now at ₹21</button></form></div>
<div class="r"><img src="https://placehold.co/700x700/d8efe6/0b3d2e?text=Workshop+Poster" alt="" style="width:100%;border-radius:8px">
<h3>Workshop Timings:</h3><div>📅 27th September (Sunday)</div><div style="padding-top:10px">🕒 03 PM</div>
<h3>Workshop Highlights:</h3><ul><li>✅ AI UGC Ads</li><li>✅ Product Demo Videos</li><li>✅ AI Influencer Ads</li><li>✅ Viral Hooks &amp; Scripts</li><li>✅ AI Characters &amp; Visuals</li><li>✅ Faceless Brand Videos</li><li>✅ AI Ad Creation Workflow</li><li>✅ Freelancing &amp; Agency Roadmap</li></ul>
<h3>Contact Creator</h3><div>✉️ support@thegurukulofai.com</div><div style="padding-top:8px">📞 7827876564</div></div></div>
</body></html>`;

export const BLANK = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>New page</title><style>body{margin:0;font-family:Inter,system-ui,sans-serif;color:#111827}</style></head><body><section style="padding:90px 24px;text-align:center"><h1 style="font-size:44px;margin:0 0 12px">Your headline here</h1><p style="color:#6b7280;font-size:18px;margin:0">Drag elements from the left panel to build your page.</p></section></body></html>`;

/* ---- website template (Home / About / Contact with a shared header + footer) ---- */
const LINKS = [["Home", "index.html"], ["About", "about.html"], ["Contact", "contact.html"]];
const A = 'style="display:inline-block;background:#2f4bff;color:#fff;padding:14px 28px;border-radius:8px;text-decoration:none;font-weight:600"';
const shell = (n, title, body) => `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} – ${n}</title><style>body{margin:0;font-family:Inter,system-ui,sans-serif;color:#111827}</style></head><body><header style="display:flex;justify-content:space-between;align-items:center;padding:18px 32px;border-bottom:1px solid #e5e7eb;flex-wrap:wrap;gap:12px"><b style="font-size:20px">${n}</b><nav data-lb-autonav data-lb-name="Menu" style="display:flex;gap:22px;flex-wrap:wrap">${LINKS.map(([t, f]) => `<a href="${f}" style="color:#374151;text-decoration:none;font-weight:500">${t}</a>`).join("")}</nav></header>${body}<footer style="padding:28px;text-align:center;color:#6b7280;border-top:1px solid #e5e7eb">© ${n}. All rights reserved.</footer></body></html>`;
const site = (name) => {
  const n = name.replace(/[<>&]/g, "");
  return [
    pg("Home", "index.html", shell(n, "Home", `<section style="padding:90px 24px;text-align:center;background:#eef2ff"><h1 style="font-size:46px;margin:0 0 12px">Welcome to ${n}</h1><p style="color:#6b7280;font-size:18px;margin:0 0 24px">A short line about what you do.</p><a href="contact.html" ${A}>Get in touch</a></section>`)),
    pg("About", "about.html", shell(n, "About", `<section style="max-width:760px;margin:0 auto;padding:70px 24px"><h1 style="font-size:38px;margin:0 0 16px">About us</h1><p style="line-height:1.7;color:#4b5563">Tell your story here.</p></section>`)),
    pg("Contact", "contact.html", shell(n, "Contact", `<section style="max-width:560px;margin:0 auto;padding:70px 24px"><h1 style="font-size:38px;margin:0 0 16px">Contact us</h1><p style="color:#4b5563">Email: hello@example.com</p></section>`)),
  ];
};
export const TEMPLATES = [
  ...DESIGNS.map((d) => ({ ...d, make: () => d.pages().map((x) => pg(x.name, x.file, x.html)) })),
  { key: "workshop", type: "landing", cat: "Events & courses", hidden: true, name: "Workshop registration", note: "Two-column signup page with form", make: () => [pg("Home", "index.html", TEMPLATE)] },
  { key: "business", type: "website", cat: "Basics", hidden: true, name: "Business website", note: "Home, About and Contact pages with a shared menu", make: site },
  { key: "blank-l", type: "landing", cat: "Basics", hidden: true, name: "Blank landing page", note: "One empty page", make: () => [pg("Home", "index.html", BLANK)] },
  { key: "blank-w", type: "website", cat: "Basics", hidden: true, name: "Blank website", note: "One empty page — add more pages in the editor", make: () => [pg("Home", "index.html", BLANK)] },
];


const key = (email) => "lb_pages_" + email;
// Loads this user's projects (also upgrades older single-page data).
export const loadProjects = (email) => {
  /* v199: old "versions" (full copies kept at every publish, never used) are dropped — they made the list up to 6× bigger */
  try { return JSON.parse(localStorage.getItem(key(email)) || "[]").map(({ versions, ...p }) => (p.pages ? p : { ...p, type: "landing", pages: [pg("Home", "index.html", p.html)] })); }
  catch { return []; }
};
export const saveProjects = (email, list) => { try { localStorage.setItem(key(email), JSON.stringify(list)); return true; } catch { return false; } };
/* v118 — keep projects small: pictures inside pages (data:image/…) are saved as files on your server and replaced by their link */
const DATA_IMG = /data:image\/(?:png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]{2000,}/g;
export const hasBigImg = (text) => { DATA_IMG.lastIndex = 0; const r = DATA_IMG.test(String(text || "")); DATA_IMG.lastIndex = 0; return r; };
const _imgUp = new Map();
/* v153: big photos are made smaller (max 2000 px, good quality) before upload — fast pages, and never "too large" for the server */
export function shrinkDataUrl(u, max = 2000, limit = 700000) {
  if (u.length <= limit || /^data:image\/gif/.test(u) || typeof document === "undefined") return Promise.resolve(u);
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => { try {
      const c = document.createElement("canvas"); let out = "", side = max;
      for (let t = 0; t < 6; t++, side = Math.round(side * 0.75)) {
        const k = Math.min(1, side / Math.max(im.naturalWidth, im.naturalHeight));
        c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
        out = c.toDataURL("image/webp", 0.86); if (!/^data:image\/webp/.test(out)) out = c.toDataURL("image/jpeg", 0.86);
        for (let q = 0.74; out.length > 900000 && q > 0.5; q -= 0.12) out = c.toDataURL(/webp/.test(out) ? "image/webp" : "image/jpeg", q);
        if (out.length <= 900000) break;
      }
      res(out.length < u.length ? out : u);
    } catch { res(u); } };
    im.onerror = () => res(u); im.src = u;
  });
}
export async function imgPut(dataUrl) {
  if (_imgUp.has(dataUrl)) return _imgUp.get(dataUrl);
  const r = await phpCall(acctSrv(), { action: "img_put", data: await shrinkDataUrl(dataUrl) }); if (r.url) _imgUp.set(dataUrl, r.url); return r.url;
}
/* v122: read a reference website for the AI (server fetches it — browsers can't read other sites) */
export const refFetch = (url, clone = false, raw = false) => phpCall(acctSrv(), { action: "ref_fetch", url, ...(clone ? { clone: 1 } : {}), ...(raw ? { raw: 1 } : {}) });
/* v157: browser capture (a real Chromium on your server studies the site first) */
export const capStart = (url) => phpCall(acctSrv(), { action: "cap_start", url });
export const capResult = (job, full = false) => phpCall(acctSrv(), { action: "cap_result", job, ...(full ? { full: 1 } : {}) });
export const capCompareResult = (job) => phpCall(acctSrv(), { action: "cap_result", job, what: "compare" }).then((r) => r.compare);
export const capShot = (job, name) => phpCall(acctSrv(), { action: "cap_shot", job, name }).then((r) => r.data);
/* v169: more pages of a captured site + keep its fonts/pictures on your server */
export const capPages = (job, urls) => phpCall(acctSrv(), { action: "cap_pages", job, urls });
export const capPage = (job, n) => phpCall(acctSrv(), n == null ? { action: "cap_page", job } : { action: "cap_page", job, n });
export const capKeep = (job) => phpCall(acctSrv(), { action: "cap_keep", job }).then((r) => r.map || {});
/* swap the original site's font / picture addresses for the copies on your server (longest first, so no address breaks another) */
export const useKept = (html, map) => Object.keys(map || {}).sort((a, b) => b.length - a.length).reduce((h, u) => { const to = map[u]; let x = h.split(u).join(to); const e = u.replace(/&/g, "&amp;"); if (e !== u) x = x.split(e).join(to); return x; }, html);
export const capRef = (img) => phpCall(acctSrv(), { action: "cap_ref", img }).then((r) => r.job);
export const capCompare = (job, html) => phpCall(acctSrv(), { action: "cap_compare", job, html });
export async function capWait(job, onStage = () => {}, maxMs = 200000) {
  const t0 = Date.now();
  for (;;) {
    const st = await phpCall(acctSrv(), { action: "cap_status", job });
    onStage(st); if (st.done) { if (st.error) throw new Error(st.error); return st; }
    if (Date.now() - t0 > maxMs) throw new Error("The capture took too long — try again.");
    await new Promise((r) => setTimeout(r, 1200));
  }
}
/* fix a copy by looking at both screenshots (original vs copy) — one pass, whole page back */
export const aiRefineClone = (ai, html, files, report) => callAI(ai || {},
  `You are Crecapo's visual QA engineer. You get a web page (HTML) that should be an exact copy of a reference website, plus screenshots: first the ORIGINAL website, then the CURRENT COPY at the same width. Compare them carefully section by section — layout, sizes, spacing, fonts, colours, images, backgrounds, alignment, missing or extra sections — and fix the HTML/CSS so the copy matches the original as closely as possible. Keep everything that already matches, keep forms (data-lb-form, input names), image addresses and data-lb-* attributes. All CSS stays in one <style> in <head>, no <script>. Output ONLY the complete corrected HTML document (<!DOCTYPE html>…</html>).`,
  `MEASURED DIFFERENCES (lower = more different):\n${report}\n\nCURRENT COPY HTML:\n${html.slice(0, 120000)}`, 24000, files)
  .then((raw) => { const h = strip(raw), k = h.search(/<!doctype|<html/i); if (k < 0) throw new Error("The AI didn't return a full page."); return h.slice(k); });
/* v155: EXACT COPY — the website's own HTML + the CSS it uses, made safe and editable for the builder (no AI retyping, so nothing gets lost).
   Scripts are removed; scroll animations made by common libraries (AOS, WOW, Elementor…) become Crecapo's own (data-lb-anim), forms send leads to Crecapo. */
const ANIM_MAP = { "fade-up": "fade-up", "fade-down": "fade-down", "fade-left": "fade-left", "fade-right": "fade-right", "fade-in": "fade-up", fade: "fade-up", "zoom-in": "zoom", "zoom-out": "zoom", "zoom-in-up": "zoom", "flip-up": "flip", "flip-left": "flip", "slide-up": "fade-up", "slide-left": "fade-left", "slide-right": "fade-right" };
/* v240: the copy keeps the website's language (Hindi, Marathi …) */
const pageLang = (t) => { const s = String(t || "").slice(0, 20000), n = (re) => (s.match(re) || []).length, L = Math.max(1, n(/\p{L}/gu)), dv = n(/[\u0900-\u097F]/g);
  const o = [["bn", /[\u0980-\u09FF]/g], ["pa", /[\u0A00-\u0A7F]/g], ["gu", /[\u0A80-\u0AFF]/g], ["ta", /[\u0B80-\u0BFF]/g], ["te", /[\u0C00-\u0C7F]/g], ["kn", /[\u0C80-\u0CFF]/g], ["ml", /[\u0D00-\u0D7F]/g], ["ar", /[\u0600-\u06FF]/g]].map(([l, re]) => [l, n(re)]).sort((a, b) => b[1] - a[1])[0];
  if (dv >= o[1] && dv / L >= 0.25) return n(/\u0933/g) + n(/आहे|आणि|च्या|मध्ये|साठी|नाही/g) > 2 ? "mr" : "hi"; return o[1] / L >= 0.25 ? o[0] : "en"; };
/* v240: links between copied pages point to the copied pages (also with #section, ?query, www / no-www, /index.html);
   a link to the same page with #section stays on the page; links to pages that were not copied open the original website */
export function relinkPages(html, pages, self) {
  const key = (u) => { try { const x = new URL(u); return x.host.replace(/^www\./, "").toLowerCase() + (x.pathname.replace(/\/(index|default)\.(html?|php|aspx?)$/i, "/").replace(/\/+$/, "") || ""); } catch { return ""; } };
  const map = new Map(); pages.forEach(([u, file]) => { const k = key(u); if (k && !map.has(k)) map.set(k, file); });
  return String(html).replace(/(<a\b[^>]*?\shref=)(["'])(.*?)\2/gi, (m, pre, q, href) => {
    if (!/^https?:\/\//i.test(href)) return m;
    let x; try { x = new URL(href.replace(/&amp;/g, "&")); } catch { return m; }
    const file = map.get(key(href)); if (!file) return m;
    const to = file === self && x.hash ? x.hash : file + (x.hash || "");
    return pre + q + to + q;
  });
}
export function exactCopyHtml(r) {
  const d = new DOMParser().parseFromString(`<!DOCTYPE html><html><head></head>${/<body/i.test(r.html) ? r.html : "<body>" + r.html + "</body>"}</html>`, "text/html");
  d.querySelectorAll("script,noscript,iframe[src*='googletagmanager'],iframe[src*='facebook.com/tr'],link,meta,base").forEach((x) => x.remove());
  /* hidden-until-JavaScript content → visible, and its entrance animation is played by Crecapo instead */
  d.querySelectorAll("[data-aos],.wow,.elementor-invisible,[data-animate],[data-sal],.animate__animated,.reveal,.fade-in,.js-reveal").forEach((el) => {
    const a = (el.getAttribute("data-aos") || el.getAttribute("data-sal") || el.getAttribute("data-animate") || "").toLowerCase();
    if (!el.hasAttribute("data-lb-anim")) el.setAttribute("data-lb-anim", ANIM_MAP[a] || (/left/.test(a) ? "fade-left" : /right/.test(a) ? "fade-right" : /zoom|scale/.test(a) ? "zoom" : "fade-up"));
    const dl = +(el.getAttribute("data-aos-delay") || el.getAttribute("data-sal-delay") || 0); if (dl) el.setAttribute("data-lb-delay", String(Math.min(dl, 1200)));
    ["data-aos", "data-aos-delay", "data-aos-duration", "data-aos-easing", "data-sal", "data-sal-delay", "data-animate"].forEach((k) => el.removeAttribute(k));
    el.classList.remove("elementor-invisible", "wow", "animate__animated", "reveal", "js-reveal");
  });
  /* v240: every link works on the copy — relative links (about.html, /contact, ../x) point to the original website
     (links to pages that are copied too are turned into the copied pages afterwards); "#section" stays on the page */
  if (r.url) d.querySelectorAll("a[href]").forEach((a) => {
    const h = (a.getAttribute("href") || "").trim();
    if (!h || /^(#|mailto:|tel:|sms:|whatsapp:|javascript:|data:|https?:)/i.test(h)) { if (/^javascript:/i.test(h)) a.setAttribute("href", "#"); return; }
    try { a.setAttribute("href", new URL(h, r.url).href); } catch { /* leave it */ }
  });
  d.querySelectorAll("a[href^='http']").forEach((a) => { try { if (new URL(a.getAttribute("href")).host.replace(/^www\./, "") !== new URL(r.url).host.replace(/^www\./, "") && !a.getAttribute("target")) a.setAttribute("target", "_blank"); } catch { /* */ } });
  /* forms → leads arrive in Crecapo */
  d.querySelectorAll("form").forEach((f, i) => {
    if (!f.hasAttribute("data-lb-form")) { const h = f.closest("section,div")?.querySelector("h1,h2,h3,h4"); f.setAttribute("data-lb-form", (f.getAttribute("name") || f.id || (h && h.textContent.trim().slice(0, 40)) || "Contact form " + (i + 1)).replace(/\s+/g, " ")); }
    if (!f.hasAttribute("data-lb-success")) f.setAttribute("data-lb-success", "Thank you! We'll get back to you soon.");
    f.removeAttribute("action"); f.removeAttribute("method"); f.removeAttribute("onsubmit");
    f.querySelectorAll("input,select,textarea").forEach((x, k) => { if (!x.getAttribute("name") && !/submit|button|hidden/.test(x.type)) x.setAttribute("name", (x.getAttribute("placeholder") || x.type || "field").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 30) || "field_" + k); });
  });
  d.querySelectorAll("*").forEach((el) => { [...el.attributes].forEach((a) => { if (/^on/i.test(a.name)) el.removeAttribute(a.name); }); });
  d.querySelectorAll("img").forEach((im) => { if (!im.getAttribute("src") && im.getAttribute("srcset")) im.setAttribute("src", im.getAttribute("srcset").split(",")[0].trim().split(" ")[0]); });
  const fixes = `/* Crecapo exact copy */
img{max-width:100%}html,body{overflow-x:hidden}`;
  const fonts = (r.fonts || []).map((f) => `<link rel="stylesheet" href="${f.replace(/"/g, "&quot;")}">`).join("\n");
  const bodyAttr = [...d.body.attributes].map((a) => ` ${a.name}="${a.value.replace(/"/g, "&quot;")}"`).join("");
  return `<!DOCTYPE html>\n<html lang="${r.lang || pageLang(d.body.textContent)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${(r.title || "Copy").replace(/</g, "&lt;")}</title>\n${fonts}\n<style>\n${r.css || ""}\n${fixes}\n</style></head><body${bodyAttr}>${d.body.innerHTML}</body></html>`;
}
export async function offloadImages(text) {
  DATA_IMG.lastIndex = 0; const found = [...new Set(String(text).match(DATA_IMG) || [])]; let out = String(text), n = 0;
  for (const u of found) { try { const url = await imgPut(u); if (url) { out = out.split(u).join(url); n++; } } catch { /* server not reachable — keep it inside */ } }
  return [out, n];
}
/* save projects; if the browser is full, drop old versions (undo history) before giving up */
export const saveProjectsSafe = (email, list) => saveProjects(email, list.map(({ versions, ...p }) => p));

/* ==================== leads (form submissions) + temporary preview links ==================== */
// Leads (form submissions) and temporary preview links. Stored in this browser until a backend is added.

const LK = (email) => "lb_leads_" + email;
export const loadLeads = (email) => { try { return JSON.parse(localStorage.getItem(LK(email)) || "[]"); } catch { return []; } };
export const saveLeads = (email, list) => {
  try { localStorage.setItem(LK(email), JSON.stringify(list)); } catch { window.lbFull("Browser storage is full. Export and delete old leads."); }
  window.dispatchEvent(new Event("lb-leads"));
};
export const addLead = (email, lead) => saveLeads(email, [{ id: uid(), status: "new", note: "", ts: Date.now(), ...lead }, ...loadLeads(email)]);
export const payLead = (email, lid, payment) => saveLeads(email, loadLeads(email).map((l) => (l.lid === lid ? { ...l, payment: { ...(l.payment || {}), ...payment } } : l)));
export const LEAD_STATUS = [["new", "New"], ["contacted", "Contacted"], ["qualified", "Qualified"], ["won", "Won"], ["lost", "Lost"]];

/* ---- temporary preview links: #/preview/<token>/<page.html> ---- */
const PK = "lb_previews", HOURS = 72;
const readAll = () => { try { return JSON.parse(localStorage.getItem(PK) || "{}"); } catch { return {}; } };
export const previewToken = (email, pid) => {
  const all = readAll(), now = Date.now();
  Object.keys(all).forEach((k) => all[k].exp < now && delete all[k]);
  let t = Object.keys(all).find((k) => all[k].pid === pid && all[k].email === email && all[k].exp - now > 3600e3);
  if (!t) { t = Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10); all[t] = { email, pid, exp: now + HOURS * 3600e3 }; }
  localStorage.setItem(PK, JSON.stringify(all));
  return t;
};
export const readToken = (t) => { const v = readAll()[t]; return v ? { ...v, expired: v.exp < Date.now() } : null; };
export const previewUrl = (token, file = "index.html", dev = "") => `${appUrl()}#/preview/${token}/${file}${dev ? "?dev=" + dev : ""}`;

/* ==================== forms (Dashboard → Forms) ==================== */
const FK = (email) => "lb_forms_" + email;
export const loadForms = (email) => { try { return JSON.parse(localStorage.getItem(FK(email)) || "[]"); } catch { return []; } };
export const saveForms = (email, list) => { try { localStorage.setItem(FK(email), JSON.stringify(list)); } catch { window.lbFull("Browser storage is full."); } };
export const FIELD_TYPES = [
  ["text", "Short text"], ["email", "Email"], ["tel", "Phone / WhatsApp"], ["number", "Number"], ["textarea", "Long text"],
  ["select", "Dropdown"], ["radio", "Single choice"], ["checkboxes", "Multiple choice"], ["date", "Date"], ["time", "Time"],
  ["url", "Website link"], ["consent", "Consent checkbox"], ["heading", "Heading / text"], ["utm", "Ad tracking (UTM)"],
];
export const FORM_DEF = { title: "", subtitle: "", submit: "Submit", success: "Thank you! We'll be in touch soon.", redirect: "", webhook: "", color: "#4f46e5", radius: 10, style: "card", width: 560 };
const f_ = (type, label, o = {}) => ({ id: uid(), type, label, name: o.name || slug(label).replace(/-/g, "_").slice(0, 30), placeholder: "", required: true, width: "full", options: [], help: "", ...o });
const OPT = (...a) => ({ options: a });
export const FORM_TEMPLATES = [
  { key: "lead", name: "Lead capture", note: "Name, email and WhatsApp — the classic", settings: { title: "Get started today", submit: "Get my free call", success: "Thanks! We'll contact you on WhatsApp shortly." }, fields: () => [f_("text", "Full name", { name: "name" }), f_("email", "Email", { name: "email" }), f_("tel", "WhatsApp number", { name: "phone" })] },
  { key: "contact", name: "Contact us", note: "General enquiries with a message", settings: { title: "Contact us", subtitle: "We reply within one working day.", submit: "Send message" }, fields: () => [f_("text", "Name", { name: "name", width: "half" }), f_("email", "Email", { name: "email", width: "half" }), f_("tel", "Phone", { name: "phone", required: false }), f_("textarea", "Message", { name: "message" })] },
  { key: "workshop", name: "Workshop registration", note: "Webinar / event signup with source", settings: { title: "Reserve your seat", submit: "Register now", success: "You're registered! Joining link is coming on WhatsApp." }, fields: () => [f_("text", "Full name", { name: "name" }), f_("email", "Email", { name: "email", width: "half" }), f_("tel", "WhatsApp number", { name: "phone", width: "half" }), f_("text", "City", { name: "city", required: false, width: "half" }), f_("select", "How did you hear about us?", { name: "source", width: "half", required: false, ...OPT("Instagram", "YouTube", "Facebook", "Friend", "Other") })] },
  { key: "newsletter", name: "Newsletter", note: "Just an email address", settings: { title: "Get weekly tips", subtitle: "One email a week. Unsubscribe anytime.", submit: "Subscribe", success: "You're subscribed!" }, fields: () => [f_("email", "Email", { name: "email", placeholder: "you@example.com" })] },
  { key: "appointment", name: "Book an appointment", note: "Date, time and service", settings: { title: "Book an appointment", submit: "Request booking", success: "Booking request received. We'll confirm on WhatsApp." }, fields: () => [f_("text", "Name", { name: "name", width: "half" }), f_("tel", "Phone", { name: "phone", width: "half" }), f_("select", "Service", { name: "service", ...OPT("Consultation", "Follow-up", "Demo") }), f_("date", "Preferred date", { name: "date", width: "half" }), f_("time", "Preferred time", { name: "time", width: "half" })] },
  { key: "quote", name: "Request a quote", note: "Project details and budget", settings: { title: "Get a free quote", submit: "Get my quote" }, fields: () => [f_("text", "Name", { name: "name", width: "half" }), f_("email", "Email", { name: "email", width: "half" }), f_("text", "Company", { name: "company", required: false }), f_("checkboxes", "Services needed", { name: "services", required: false, ...OPT("Website", "Ads", "SEO", "Branding") }), f_("select", "Budget", { name: "budget", ...OPT("Under ₹25,000", "₹25,000 – ₹1,00,000", "Above ₹1,00,000") }), f_("textarea", "Project details", { name: "details" })] },
  { key: "callback", name: "Callback request", note: "Phone and best time to call", settings: { title: "Request a callback", submit: "Call me back" }, fields: () => [f_("text", "Name", { name: "name" }), f_("tel", "Phone", { name: "phone" }), f_("radio", "Best time to call", { name: "best_time", ...OPT("Morning", "Afternoon", "Evening") })] },
  { key: "feedback", name: "Feedback", note: "Rating and comments", settings: { title: "How did we do?", submit: "Send feedback", success: "Thanks for your feedback!" }, fields: () => [f_("radio", "Your rating", { name: "rating", ...OPT("⭐ 1", "⭐ 2", "⭐ 3", "⭐ 4", "⭐ 5") }), f_("textarea", "What can we improve?", { name: "comments", required: false })] },
  { key: "rsvp", name: "Event RSVP", note: "Attending yes/no and guests", settings: { title: "Will you join us?", submit: "Send RSVP" }, fields: () => [f_("text", "Name", { name: "name" }), f_("email", "Email", { name: "email" }), f_("radio", "Attending?", { name: "attending", ...OPT("Yes", "No", "Maybe") }), f_("number", "Number of guests", { name: "guests", required: false })] },
  { key: "job", name: "Job application", note: "Role, experience and LinkedIn", settings: { title: "Apply now", submit: "Submit application" }, fields: () => [f_("text", "Full name", { name: "name" }), f_("email", "Email", { name: "email", width: "half" }), f_("tel", "Phone", { name: "phone", width: "half" }), f_("select", "Position", { name: "position", ...OPT("Designer", "Developer", "Marketing", "Sales") }), f_("number", "Years of experience", { name: "experience", width: "half" }), f_("url", "LinkedIn / portfolio", { name: "link", width: "half", required: false }), f_("textarea", "Why you?", { name: "cover" })] },
  { key: "paid", name: "Paid registration (₹21)", note: "Workshop signup that collects payment first", settings: { title: "Book your seat — ₹21", subtitle: "Pay securely, get the joining link on WhatsApp.", submit: "Register now", success: "Payment received — you're registered! 🎉", pay: { enabled: true, amount: 21, mode: "razorpay" } }, fields: () => [f_("text", "Full name", { name: "name" }), f_("email", "Email", { name: "email", width: "half" }), f_("tel", "WhatsApp number", { name: "phone", width: "half" })] },
  { key: "course", name: "Course enquiry", note: "Student, class and preferred batch", settings: { title: "Get course details", submit: "Send me details" }, fields: () => [f_("text", "Student name", { name: "name", width: "half" }), f_("tel", "Parent's phone", { name: "phone", width: "half" }), f_("select", "Course", { name: "course", ...OPT("JEE", "NEET", "Class 9–10", "Spoken English") }), f_("radio", "Preferred batch", { name: "batch", ...OPT("Morning", "Evening", "Weekend") })] },
  { key: "property", name: "Property enquiry", note: "Budget, type and site-visit request", settings: { title: "Enquire about this property", submit: "Request a call back" }, fields: () => [f_("text", "Name", { name: "name", width: "half" }), f_("tel", "Phone", { name: "phone", width: "half" }), f_("select", "Looking for", { name: "type", width: "half", ...OPT("2 BHK", "3 BHK", "4 BHK", "Villa") }), f_("select", "Budget", { name: "budget", width: "half", ...OPT("Under ₹75 L", "₹75 L – 1.5 Cr", "Above ₹1.5 Cr") }), f_("consent", "I'd like a site visit", { name: "site_visit", required: false })] },
  { key: "survey", name: "Customer survey", note: "Satisfaction, recommendation and comments", settings: { title: "Help us improve", subtitle: "Takes 30 seconds.", submit: "Submit survey", success: "Thank you for your feedback! 💛" }, fields: () => [f_("radio", "How satisfied are you?", { name: "satisfaction", ...OPT("😍 Very", "🙂 Somewhat", "😐 Neutral", "🙁 Not really") }), f_("radio", "Would you recommend us?", { name: "recommend", ...OPT("Yes", "Maybe", "No") }), f_("checkboxes", "What did you like?", { name: "liked", required: false, ...OPT("Quality", "Price", "Support", "Speed") }), f_("textarea", "Anything else?", { name: "comments", required: false })] },
  { key: "blank", name: "Blank form", note: "Start from scratch", settings: { title: "" }, fields: () => [f_("text", "Name", { name: "name" })] },
];
export const newForm = (tpl) => ({ id: "f" + uid(), name: tpl.key === "blank" ? "Untitled form" : tpl.name, template: tpl.key, fields: tpl.fields(), settings: { ...FORM_DEF, ...tpl.settings }, created: Date.now(), updated: Date.now() });
export const newField = (type) => f_(type, (FIELD_TYPES.find((t) => t[0] === type) || [, "Field"])[1], { required: !/^(heading|checkboxes|utm)$/.test(type), options: /select|radio|checkboxes/.test(type) ? ["Option 1", "Option 2"] : [] });
export const findForm = (id) => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith("lb_forms_")) { try { const f = JSON.parse(localStorage.getItem(k)).find((x) => x.id === id); if (f) return { form: f, email: k.slice(9) }; } catch { /* skip */ } } } return null; };
export const formUrl = (id) => `${appUrl()}#/form/${id}`;

/* ==================== analytics events (recorded in Preview + form links) ==================== */
const EK = (email) => "lb_events_" + email;
export const loadEvents = (email) => { try { return JSON.parse(localStorage.getItem(EK(email)) || "[]"); } catch { return []; } };
export const addEvent = (email, e) => {
  let sid = ""; try { sid = sessionStorage.getItem("lb_sid") || Math.random().toString(36).slice(2, 10); sessionStorage.setItem("lb_sid", sid); } catch { /* ignore */ }
  const list = [...loadEvents(email), { ts: Date.now(), sid, ...e }].slice(-5000);
  try { localStorage.setItem(EK(email), JSON.stringify(list)); } catch { /* full */ }
};

/* ==================== domains ==================== */
export const HOSTS = [
  { id: "vercel", name: "Vercel", a: "76.76.21.21", cname: "cname.vercel-dns.com", note: "Free SSL issued automatically after DNS connects." },
  { id: "netlify", name: "Netlify", a: "75.2.60.5", cname: "", ask: "your-site.netlify.app", note: "Use your Netlify site address as the CNAME. SSL is automatic." },
  { id: "github", name: "GitHub Pages", a: "185.199.108.153", cname: "", ask: "username.github.io", note: "Enable HTTPS in the repo's Pages settings after DNS connects." },
  { id: "hostinger", name: "Hostinger / cPanel", a: "", cname: "", askA: true, note: "Find your server IP in hPanel → Hosting → Details. Enable free SSL there." },
  { id: "custom", name: "Other host", a: "", cname: "", askA: true, note: "Ask your host for the A record IP and CNAME target." },
];
export const cleanDomain = (v) => (v || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/[/?#].*$/, "").replace(/^\.+|\.+$/g, "");
export const validDomain = (d) => /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/.test(d);
export const rootDomain = (d) => { const p = d.split("."); return p.length >= 3 && /^(co|com|net|org|gov|edu|ac|in)$/.test(p[p.length - 2]) && p[p.length - 1].length === 2 ? p.slice(-3).join(".") : p.slice(-2).join("."); };
export const isApex = (d) => rootDomain(d) === d;
/* the DNS records the user must add at their domain registrar (GoDaddy, Hostinger, Namecheap…) */
export const dnsRecords = (domain, host) => {
  if (!domain) return [];
  if (!isApex(domain)) return [{ type: "CNAME", host: domain.slice(0, -(rootDomain(domain).length + 1)), name: domain, value: host.cname || "" }];
  const r = [{ type: "A", host: "@", name: domain, value: host.a || "" }];
  if (host.cname) r.push({ type: "CNAME", host: "www", name: "www." + domain, value: host.cname });
  return r;
};
export const dnsLookup = (name, type) => dns(name, type);
const dns = async (name, type) => {
  const r = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`);
  const j = await r.json();
  return (j.Answer || []).filter((a) => a.type === (type === "A" ? 1 : 5)).map((a) => String(a.data).replace(/\.$/, "").toLowerCase());
};
/* checks the live public DNS (Google DNS) — works from the browser, no backend needed */
export const verifyDomain = async (domain, host) => {
  const recs = dnsRecords(domain, host), checks = [];
  for (const r of recs) {
    try {
      const found = await dns(r.name, r.type), want = (r.value || "").toLowerCase().replace(/\.$/, "");
      checks.push({ ...r, found, ok: !!want && found.includes(want) });
    } catch { checks.push({ ...r, found: [], ok: false, error: "Couldn't reach DNS — check your internet" }); }
  }
  return { ok: checks.length > 0 && checks.every((c) => c.ok), checks, ts: Date.now() };
};

/* ==================== integrations (WhatsApp, payments, AI) — saved in this browser only ==================== */
const IK = (email) => "lb_integrations_" + email;
export const INTEG_DEF = {
  wa: { enabled: false, provider: "webhook", webhook: "", country: "91", template: "Hi {{name}}, thanks for registering! We'll share the details on WhatsApp soon." },
  pay: { razorpayKey: "", upiId: "", payee: "", currency: "INR" },
  ai: { provider: "claude", keys: {}, models: {} },
  publish: { url: "", key: "" },
  server: { url: "", key: "", ok: false, ip: "", base: "" },
  email: { provider: "smtp", serviceId: "", templateId: "", publicKey: "", webhook: "", ownerEmail: "", fromName: "" },
};
export const loadInteg = (email) => { try { const v = JSON.parse(localStorage.getItem(IK(email)) || "{}"); return { wa: { ...INTEG_DEF.wa, ...v.wa }, pay: { ...INTEG_DEF.pay, ...v.pay }, ai: { ...INTEG_DEF.ai, ...v.ai }, email: { ...INTEG_DEF.email, ...v.email }, publish: { ...INTEG_DEF.publish, ...v.publish }, server: { ...INTEG_DEF.server, ...v.server } }; } catch { return JSON.parse(JSON.stringify(INTEG_DEF)); } };
export const saveInteg = (email, v) => localStorage.setItem(IK(email), JSON.stringify(v));
export const WA_PROVIDERS = [
  ["webhook", "Any webhook (Pabbly, Make, Zapier, n8n)"], ["aisensy", "AiSensy"], ["wati", "WATI"], ["interakt", "Interakt"], ["gupshup", "Gupshup"], ["myappz", "My CRM / own automation"],
];

/* ---- AI providers: called straight from the browser with the user's own key ---- */
export const AI_PROVIDERS = [
  { id: "claude", name: "Claude (Anthropic)", model: "claude-sonnet-5-5", keyUrl: "https://console.anthropic.com/settings/keys", hint: "sk-ant-…" },
  { id: "openai", name: "OpenAI (ChatGPT)", model: "gpt-4o", keyUrl: "https://platform.openai.com/api-keys", hint: "sk-…" },
  { id: "gemini", name: "Google Gemini", model: "gemini-flash-latest", keyUrl: "https://aistudio.google.com/app/apikey", hint: "AIza…" },
  { id: "deepseek", name: "DeepSeek", model: "deepseek-chat", keyUrl: "https://platform.deepseek.com/api_keys", hint: "sk-…" },
];
/* ---- connect with ONLY a key: find out which AI company it belongs to, check it works, and pick the best model ---- */
const pickBest = (ids, prefs, re) => { for (const p of prefs) { const f = ids.find((x) => x === p); if (f) return f; } const m = ids.filter((x) => re.test(x)); return m[0] || ids[0] || ""; };
export async function listModels(provider, key) {
  let r, j;
  if (provider === "gemini") {
    r = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", { headers: { "x-goog-api-key": key } }); j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error((j.error && j.error.message) || "Key not accepted"), { status: r.status });
    const ids = (j.models || []).filter((m) => (m.supportedGenerationMethods || []).includes("generateContent")).map((m) => String(m.name).replace(/^models\//, ""));
    /* newest stable "flash" model: fast, cheap and on the free tier */
    const flash = ids.filter((x) => /^gemini-\d+(\.\d+)?-flash$/.test(x)).sort((a, b) => parseFloat(b.split("-")[1]) - parseFloat(a.split("-")[1]));
    return flash[0] || (ids.includes("gemini-flash-latest") ? "gemini-flash-latest" : pickBest(ids, [], /^gemini-.*flash(?!.*(lite|tts|image|audio|live))/));
  }
  if (provider === "claude") {
    r = await fetch("https://api.anthropic.com/v1/models?limit=100", { headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" } }); j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error((j.error && j.error.message) || "Key not accepted"), { status: r.status });
    const ids = (j.data || []).map((m) => m.id); return ids.find((x) => /sonnet/.test(x)) || ids[0] || "claude-sonnet-5-5";
  }
  const base = provider === "deepseek" ? "https://api.deepseek.com" : "https://api.openai.com/v1";
  r = await fetch(base + "/models", { headers: { authorization: "Bearer " + key } }); j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error((j.error && j.error.message) || "Key not accepted"), { status: r.status });
  const ids = (j.data || []).map((m) => m.id);
  if (provider === "deepseek") return ids.includes("deepseek-chat") ? "deepseek-chat" : ids[0] || "deepseek-chat";
  return pickBest(ids, ["gpt-5.1", "gpt-5", "gpt-4.1", "gpt-4o"], /^gpt-(?!.*(audio|realtime|transcribe|tts|image|search))/);
}
export async function detectAI(raw) {
  const key = String(raw || "").trim().replace(/\s+/g, "");
  if (key.length < 20) throw new Error("That doesn't look like a full API key — copy it again with the Copy button.");
  const guess = /^sk-ant-/.test(key) ? ["claude"] : /^(AIza|AQ\.)/.test(key) ? ["gemini"] : /^sk-/.test(key) ? ["openai", "deepseek"] : ["gemini", "openai", "claude", "deepseek"];
  let last = null;
  for (const provider of guess) {
    try { const model = await listModels(provider, key); return { provider, key, model }; }
    catch (e) { last = e; }
  }
  throw new Error("This key didn't work" + (last && last.message ? ": " + last.message.slice(0, 140) : "") + ". Check you copied the whole key, and that it isn't deleted.");
}
const strip = (t) => { let v = String(t || "").trim(); const m = v.match(/```(?:html)?[^\n]*\n([\s\S]*?)```/i); if (m) v = m[1]; return v.trim(); };
const BUSY = /high demand|overloaded|unavailable|try again later|resource.?exhausted|rate.?limit|503|529|429|failed to fetch/i;
/* the model was switched off by the AI company ("no longer available to new users", "not found", "deprecated") */
const RETIRED = /no longer available|deprecated|not found|does not exist|not supported|unknown model|invalid model|no such model|update your code/i;
/* a model the AI company itself recommends in its error, e.g. "...use models/gemini-3.8-flash..." */
const suggested = (msg, cur) => { const all = [...String(msg).matchAll(/models\/([a-z0-9][\w.-]*[a-z0-9])/gi)].map((m) => m[1]).filter((m) => m !== cur); return all[all.length - 1] || ""; };
const FIXK = (p) => "lb_ai_model_fix_" + p;   /* remembers a working model on this device after a fix */
/* backup models, newest first, read from the AI company's own model list (cached for this visit) */
const altCache = {};
async function altModels(provider, key) {
  if (altCache[provider]) return altCache[provider];
  let out = [];
  try {
    if (provider === "gemini") {
      const r = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", { headers: { "x-goog-api-key": key } }), j = await r.json();
      const ids = (j.models || []).filter((m) => (m.supportedGenerationMethods || []).includes("generateContent")).map((m) => String(m.name).replace(/^models\//, ""));
      const ver = (x) => parseFloat((x.match(/gemini-(\d+(?:\.\d+)?)/) || [])[1] || 0);
      out = [...ids.filter((x) => /^gemini-\d+(\.\d+)?-flash$/.test(x)).sort((a, b) => ver(b) - ver(a)), ...ids.filter((x) => /^gemini-(flash|flash-lite)-latest$/.test(x)), ...ids.filter((x) => /^gemini-\d+(\.\d+)?-flash-lite$/.test(x)).sort((a, b) => ver(b) - ver(a))];
    } else if (provider === "openai") out = ["gpt-4o-mini"];
  } catch { out = provider === "gemini" ? ["gemini-flash-latest", "gemini-flash-lite-latest"] : []; }
  altCache[provider] = out; return out;
}
/* callAI(ai, system, prompt, maxTokens, files)
   files = [{ kind: "image" | "pdf", mime, b64, name }] — pictures / PDFs the user attached (text from documents goes into the prompt) */
export async function callAI(ai, system, prompt, maxTokens = 12000, files = []) {
  const pr = AI_PROVIDERS.find((p) => p.id === ai.provider) || AI_PROVIDERS[0], key = (ai.keys || {})[pr.id];
  let fixed = ""; try { fixed = localStorage.getItem(FIXK(pr.id)) || ""; } catch { /* private mode */ }
  const mine = (ai.models || {})[pr.id];
  const first = mine || fixed || (ai.autoModels || {})[pr.id] || pr.model;
  if (!key) return callAI1(ai, system, prompt, maxTokens, files);   /* no key in this browser → your server does all of this itself */
  const tried = new Set(), queue = [first];
  let last = null, busyWait = true;
  while (queue.length) {
    const m = queue.shift(); if (!m || tried.has(m)) continue; tried.add(m);
    for (let t = 0; t < 2; t++) {
      try {
        const out = await callAI1({ ...ai, models: { ...(ai.models || {}), [pr.id]: m } }, system, prompt, maxTokens, files);
        if (m !== first) { callAI.usedBackup = m; if (!mine) try { localStorage.setItem(FIXK(pr.id), m); } catch { /* ignore */ } }
        return out;
      } catch (e) {
        last = e;
        if (RETIRED.test(e.message)) {   /* switched off → the model they suggest, then the newest ones they list */
          const sug = suggested(e.message, m); if (sug) queue.unshift(sug);
          (await altModels(pr.id, key)).forEach((x) => queue.push(x)); break;
        }
        if (!BUSY.test(e.message)) throw e;                      /* a real error (bad key…) → show it straight away */
        if (t === 0 && busyWait) { await new Promise((r) => setTimeout(r, 1500)); continue; }
        (await altModels(pr.id, key)).forEach((x) => queue.push(x)); busyWait = false; break;
      }
    }
  }
  if (last && BUSY.test(last.message)) throw new Error("The AI is very busy right now — I retried and tried backup models. Please wait a minute and send again.");
  throw last || new Error("The AI didn't answer.");
}
async function callAI1(ai, system, prompt, maxTokens, files = []) {
  const pr = AI_PROVIDERS.find((p) => p.id === ai.provider) || AI_PROVIDERS[0], key = (ai.keys || {})[pr.id], model = (ai.models || {})[pr.id] || (ai.autoModels || {})[pr.id] || pr.model;  /* your model → the automatic best model → a safe default */
  const imgs = files.filter((f) => f.kind === "image"), pdfs = files.filter((f) => f.kind === "pdf");
  if (!key) {
    /* no key in this browser → ask through your server (your encrypted key, or the platform Gemini key) */
    try { return (await phpCall({ url: defaultServerUrl(), key: accountKey() }, { action: "ai", system, messages: [{ role: "user", content: prompt }], max: Math.min(maxTokens, 24000), files: files.map((f) => ({ kind: f.kind, mime: f.mime, b64: f.b64 })) })).text; }
    catch (e) { if (/NO_AI_KEY/.test(e.message)) throw new Error(`Add an AI key in Integrations → AI (or AI Consultant → Settings) first.`); throw e; }
  }
  let r, j, text = "";
  if (pr.id === "claude") {
    const content = [...imgs.map((f) => ({ type: "image", source: { type: "base64", media_type: f.mime, data: f.b64 } })), ...pdfs.map((f) => ({ type: "document", source: { type: "base64", media_type: "application/pdf", data: f.b64 } })), { type: "text", text: prompt }];
    r = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" }, body: JSON.stringify({ model, max_tokens: maxTokens, system, messages: [{ role: "user", content: files.length ? content : prompt }] }) });
    j = await r.json(); if (!r.ok) throw new Error((j.error && j.error.message) || r.statusText);
    text = (j.content || []).filter((c) => c.type === "text").map((c) => c.text).join("");
  } else if (pr.id === "gemini") {
    const parts = [...files.map((f) => ({ inline_data: { mime_type: f.mime, data: f.b64 } })), { text: prompt }];
    r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, { method: "POST", headers: { "content-type": "application/json", "x-goog-api-key": key }, body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts }], generationConfig: { maxOutputTokens: maxTokens } }) });
    j = await r.json(); if (!r.ok) throw new Error((j.error && j.error.message) || r.statusText);
    text = ((((j.candidates || [])[0] || {}).content || {}).parts || []).map((p) => p.text || "").join("");
  } else {
    if (pr.id === "deepseek" && files.length) throw new Error("DeepSeek can't read pictures or PDFs. Remove them, or use Gemini, ChatGPT or Claude for this.");
    const url = pr.id === "deepseek" ? "https://api.deepseek.com/chat/completions" : "https://api.openai.com/v1/chat/completions";
    const content = files.length ? [{ type: "text", text: prompt }, ...imgs.map((f) => ({ type: "image_url", image_url: { url: `data:${f.mime};base64,${f.b64}` } })), ...pdfs.map((f) => ({ type: "file", file: { filename: f.name || "document.pdf", file_data: `data:application/pdf;base64,${f.b64}` } }))] : prompt;
    r = await fetch(url, { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + key }, body: JSON.stringify({ model, messages: [{ role: "system", content: system }, { role: "user", content }], max_tokens: Math.min(maxTokens, 8000) }) });
    j = await r.json(); if (!r.ok) throw new Error((j.error && j.error.message) || r.statusText);
    text = (((j.choices || [])[0] || {}).message || {}).content || "";
  }
  if (!text.trim()) throw new Error("The AI returned an empty answer. Try again or change the model.");
  return text;
}
/* v155: the "professional creation" rules — the AI acts like a whole design + engineering team, not a template generator */
const AI_RULES = `HOW TO THINK FIRST (silently, don't write it out): understand the business — category, audience, city, the offer, the ONE main action visitors should take (book, call, buy, register, WhatsApp). Then decide a design system that fits THIS business (a clinic feels calm and trustworthy, a gym bold and energetic, a luxury brand refined, a kids' brand playful) and use it consistently on every section and page. Don't wait for the user to specify colours, fonts, sections or images — make expert decisions yourself.

TECHNICAL RULES (the Crecapo builder needs these): plain HTML + CSS only, all CSS inside one <style> in <head>, no <script>, no external CSS frameworks. Google Fonts via <link> are welcome. Each part is its own <section> (or <header>/<footer>) with a meaningful id (hero, features, pricing, faq, contact…) so it can be edited, moved, duplicated or deleted. Every form is <form data-lb-form="Form name" data-lb-success="Thank-you text"> with a visible <label> and a name attribute on every input (name, email, phone…). Buttons that go to a section use href="#id"; phone buttons tel:, WhatsApp buttons https://wa.me/NUMBER. Navigation is a <header> with a <nav> of <a> links — on phones the builder turns it into a ☰ menu automatically, so don't build your own menu toggle. FAQ uses <details><summary>. Write the COMPLETE page — never "…", placeholders or TODO.

DESIGN SYSTEM — define it in :root as CSS variables and use it everywhere:
1. COLOUR: one rich brand colour, one accent for buttons/highlights, a dark tone and light neutrals — chosen for this business. Alternate section backgrounds (dark / light / brand-tinted / subtle gradient) so the page has rhythm; never an all-white page and never every section the same. CONTRAST IS MANDATORY: body text at least 4.5:1 against its background, large headings and buttons at least 3:1 (WCAG AA) — light text on dark or saturated backgrounds, dark text on light ones; any text over a photo gets a dark gradient overlay. Never grey-on-grey, yellow-on-white or low-opacity body text.
2. TYPOGRAPHY: a Google Font pairing — an expressive display font for headings + a clean text font (Inter, DM Sans, Poppins, Manrope…). Clear hierarchy: hero h1 font-size:clamp(2.3rem,6vw,4.4rem), h2 clamp(1.8rem,4vw,2.8rem), body 16-18px with line-height 1.6, short paragraphs, max ~70 characters per line.
3. LAYOUT: container max-width 1200px centred, sections padding clamp(56px,8vw,104px) 20px, CSS grid / flex. Use DIFFERENT layouts across sections (split image + text, 3-4 column cards, alternating zig-zag rows, numbered timeline, big stat band, bento grid, testimonial cards, pricing table) — never the same layout twice in a row.
4. COMPONENTS: buttons min 48px tall with a clear primary / secondary hierarchy; cards with 14-24px radius, a subtle border and a soft shadow; pill badges, icon circles (inline SVG icons — consistent stroke style — or emoji); a sticky header with logo, links and a CTA button; a rich footer (brand, links, contact, socials, ©).

SECTIONS — choose what fits (not every one is needed): hero (headline with a clear promise, sub-headline, primary + secondary button, trust row: rating, numbers, badges or logos) → problem / benefits → services or features as cards → how it works (numbered steps) → about / founder / who it's for → gallery or portfolio → testimonials with photos, names and ★★★★★ → offer / pricing with the main plan highlighted → FAQ → final call-to-action band with the form → footer. Landing pages focus on ONE goal and repeat the main button 3+ times; add urgency where it is true (date, seats, offer ends). Websites: every page fully built to the same standard with the same header and footer.

IMAGES — a page must never look empty: use real, relevant photos in the hero, about, cards, gallery and testimonials: https://loremflickr.com/WIDTH/HEIGHT/KEYWORD1,KEYWORD2?lock=N — 1-2 precise English keywords for that exact spot (e.g. dentist,clinic · yoga,meditation · biryani,food · laptop,office · portrait,woman for people) and a different lock number (1-999) for every image. Set width/height that match the layout, object-fit:cover, loading="lazy" (not on the hero image), rounded corners where it fits the style, meaningful alt text. Never grey boxes, broken links or the same photo twice. Every src must be a full https:// address — never invent file names or local paths (host.jpg, /images/speaker.png). For the host / speaker / founder when the user did not attach a photo: a loremflickr portrait (keywords portrait,businesswoman or portrait,businessman when the name makes it clear, else portrait,professional) in a well-styled frame — the user can swap in their own photo later.

ANIMATION & INTERACTION — polished, never distracting:
- Hero: @keyframes entrance (fade-up / fade-in / zoom) on headline, text, buttons and image with a staggered animation-delay (0.1-0.15s steps, 0.6-0.9s, ease-out).
- Sections and cards: add data-lb-anim="fade-up" (or fade-left / fade-right / zoom) and data-lb-delay="0|100|200…" to section headings, cards and images — the builder reveals them on scroll. Numbers can count up with data-lb-count="500".
- Hover / focus on every button, card, link and image: transform:translateY(-3px) or scale(1.03), deeper shadow, colour shift, transition .25s ease; visible :focus-visible outlines.
- One or two signature effects that fit the brand: a slowly moving gradient or glow in the hero, a floating badge, a logo / testimonial marquee, an image zoom on hover. Don't animate everything.
- Smooth scrolling (html{scroll-behavior:smooth}) and @media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}.

RESPONSIVE — MANDATORY on every page and EVERY section, not only the hero: design for desktop (1200px+), laptop (~1024px), tablet (768-1024px) and phones (360-767px). Include at least two breakpoints: @media (max-width:1024px) (fewer columns, smaller spacing) and @media (max-width:767px) (single column, stacked split layouts with the image first or second as it reads best, smaller headings via clamp(), full-width buttons, compact header). No horizontal scrolling at 360px, no text overflow, images scale, tap targets at least 44px, forms comfortable on a phone.

CONTENT: use EVERY detail the user gave (names, brand, prices, dates, times, phone, WhatsApp, address, city, offers, features, bonuses, links) exactly as written — never drop or change them. Write specific, persuasive, benefit-led copy for this exact business and audience in the user's language; invent only realistic supporting details; no lorem ipsum and no "[placeholder]". The result must feel designed by an experienced agency — not a generic AI template.

PREMIUM QUALITY BAR — the result must look like a ₹1-lakh agency website, not a template:
- A SHORT BRIEF ("a yoga website", "dentist landing page") is NOT a reason for a short page. Expand it like an expert: invent a believable brand name (unless given), a clear offer, real-sounding details (class timings, 3 pricing plans with what's included, team/instructors with names and roles, 3+ testimonials with names and places, 6+ FAQs, contact details, opening hours). A website page has 6-9 sections (landing pages follow the LANDING PAGE STUDIO rules when they are given).
- Every section has: a small eyebrow label (uppercase, letter-spaced, brand-coloured), a strong headline, supporting text and real content — cards, numbers, photos or lists. No empty or 2-line sections.
- Visual richness: soft gradient or blob shapes behind the hero, an SVG wave / curve / angle divider between some sections, subtle background patterns (dots, grid) on 1-2 sections, overlapping image compositions (a main photo + a smaller floating card with a stat or rating), icon circles on feature cards, a dark high-contrast band for the offer / CTA.
- Photos everywhere they belong (hero, about, each service card, team, gallery, testimonials avatars) — each with the exact right keywords for that spot.
- Motion on every page: hero entrance keyframes + data-lb-anim on every section heading, card and image (staggered data-lb-delay) + hover states + 1-2 looping signature effects (floating badge, slow gradient, marquee of logos/testimonials).
- Navigation: a sticky header; if there are many links, group them in a dropdown built with CSS (li:hover > .dropdown, li:focus-within > .dropdown) so every link inside it is clickable.

REFERENCE STYLE BOOK — the owner's favourite pages; reach THIS level of polish. Pick the look that fits the brief (or blend two), never copy their texts:
A. "Editorial lime" webinar: Bricolage Grotesque (headings, 800) + DM Sans; deep green #052E2B / #065F46, lime #BEF264, off-white page #F7F9F4. Each section is a big rounded panel (radius 28px) floating on the page background with 16-20px gap between panels; a white pill top tag "• From Click to Customer · AI WORKSHOP"; a black "LIVE FREE WEBINAR" chip; a 3-line headline where one phrase sits in a lime box with a thick dark border; an event-facts strip (DATE · TIME · PLATFORM · LANGUAGE as tiny caps labels over bold values) inside one rounded bordered row; the host as a cut-out photo standing in a lime circle/arch with 2 floating white chips ("No coding needed", "Built with AI") and a dark name card at the bottom; "What you'll learn" = 2-column numbered cards with big outlined numbers (01, 02… via -webkit-text-stroke) and a small icon square; trainer + form split section; a floating rounded bottom bar (host avatar · "Free webinar with …" · date line · "Register free" button).
B. "Night glow" masterclass: near-black #07060f / #0f0c1d, violet #8b5cf6 → pink #ff4fa3 gradient text and buttons, blurred glow orbs behind the hero, glass cards (rgba white .06 + 1px light border), gradient-border countdown boxes.
C. "Bento paper": warm paper #efece4, ink #14131a, lime #c8f169; Instrument Serif italic for highlighted words + Manrope; a bento grid of tiles of different sizes (2×1, 1×2) with 1.5px ink borders, 18px radius and hard offset shadows (4px 4px 0 #14131a); tag pills; ticker/marquee band.
D. "Navy & gold trust" (insurance, finance, B2B): navy #071B33 / #0B2545, gold #C9A44C / #e0c070, light #F5F7FA; Manrope; thin gold rule lines under eyebrows, stat band with big numbers, coverage/service cards with gold icon squares, a comparison table, credential chips, calm fade-up reveals.
E. "Green & gold property": Fraunces (serif headings) + Manrope; deep green #0E3B35, gold #C9A24B, soft gold #F3E7C6; an inline-SVG city skyline in the hero, a 4-column facts strip (12 Acre · 70% Green…), size/plan tabs drawn as pill buttons, a static EMI example card, a "minutes away" location list, gold buttons with soft gold shadow, sticky mobile bottom bar with 2 buttons.
F. "Mobile-first launch": a narrow 460px centred column on every screen size, dark violet #120E2B, sun-yellow #FFD84D + coral #FF6B5B; a pill with a pulsing dot; the headline revealed line by line (staggered keyframes); a shine sweep across the main button; 4 countdown boxes; a browser mock-up card; a keyword marquee; a vertical timeline with dots; 2×2 stat tiles; FAQ <details> with a rotating "+".
ALWAYS (all looks): an eyebrow pill with a pulsing dot; one highlighted phrase in the h1 (gradient text, coloured box or serif italic); a marquee band of keywords between hero and content; numbered or icon cards that lift on hover; data-lb-anim on every heading/card with staggered data-lb-delay; a sticky bottom call-to-action bar on phones; generous whitespace and 20-28px radii.`;
/* v175: the three studios each have their own instructions — Landing Page Studio (one short campaign page),
   Website Studio single-page (one long page with anchor menu) and multi-page (AI plans the sitemap) */
const LANDING_RULES = (today) => `

LANDING PAGE STUDIO RULES (v266) — these WIN over anything above (section count, layout, looks). Built from 12 high-converting Crecapo landing pages.

STEP 0 — BRIEF (silently, before writing code; never ask the user questions): from the user's words decide NICHE, AUDIENCE (who exactly, where, age), OFFER (what they get, price or FREE, date/time if any), TONE, PALETTE (rule 4), LAYOUT (rule 3: A, B or C), SECTIONS (2-4), MAIN CTA text, IMAGE KEYWORDS. Fill every missing detail with a sensible, realistic assumption for India unless told otherwise. Write the brief as ONE HTML comment right after <head>: <!--BRIEF niche=… | audience=… | offer=… | tone=… | palette=#…,#…,#… | layout=A/B/C | sections=… | cta=… | images=…--> then build exactly that.

1. ONE focused page for ads traffic — never a website. No multi-link menu: the header is the logo/brand + ONE button to the form. Every button goes to the form (href="#register") or WhatsApp / checkout.
2. COMPACT: 2 to 4 main sections (plus a slim top bar, header and tiny footer). Choose by the offer — never pad with 8-10 sections:
   • HERO (id="hero") — always.
   • VALUE (id="details") — what they get / learn / why us: 3-6 cards OR a numbered list; the expert/brand proof sits inside this section.
   • REGISTER (id="register") — the form card (unless the form is already in the hero in layout C).
   • FAQ (id="faq", optional) — 3-5 "Quick answers" as <details> or 3 small cards.
3. LAYOUT — if the brief gives a DESIGN STYLE, follow THAT style instead of A/B/C and use only the signature elements it names (no marquee unless it says so). Otherwise pick ONE per page:
   A) SPLIT HERO + SPLIT REGISTER CARD (default for webinars, courses, coaching): hero = left text column (55-60%) + right visual (expert/product photo inside a rounded frame, slightly tilted or with a stacked shadow card behind, a round rotated "FREE / LIVE" sticker badge on its corner, and a name-tag card overlapping its bottom edge). Register = ONE big rounded card (radius 24-32px, soft shadow or tinted background) split in two: left = small trainer chip + a headline like "Build your first … — live, with {name}" + 1-2 lines; right = a white form card.
   B) CENTRED CARD: a big central rounded card (max-width 1080px) with text on one side and image on the other, everything else centred with a 680-760px text column — calm, premium niches (real estate, beauty, wellness, finance, hotels).
   C) BENTO: hero text + image on top, then a bento grid of 3 tiles (live countdown tile · date tile · "₹0 · 0 coding · 0 tech" stats tile) and the form card in the hero's right column — energetic offers, challenges, launches.
4. COLOURS — one bold palette that fits the niche (examples from the references): dark plum #120a1c + yellow #facc15 + cream #f3ead8 · forest #0b1f17 + lime #bef264 · royal purple #2e1065 + orange #f97316 · warm cream #f3f1ea + ink #14131a + pastel tiles (lilac #c4b5fd, peach #fdba8c, mint) · brutalist yellow #facc15 + black · navy #070913 + neon cyan #00f0ff + red #ef1c24. Niche hints: astrology → midnight indigo + gold, zodiac line art; yoga/wellness → sage + cream + terracotta; finance/insurance → navy + gold; gym → black + orange/lime; education → deep blue + warm yellow; beauty → blush + rose gold + charcoal; food → warm cream + tomato red; real estate → charcoal + champagne. Strong contrast (text vs background ≥ 4.5:1). Different niches must never look the same.
5. TYPOGRAPHY — a premium pair from Google Fonts (one <link>): a display serif or bold grotesk for headings + a clean sans for text: Fraunces + Manrope · Playfair Display + Plus Jakarta Sans · Instrument Serif + Manrope · Bricolage Grotesque + Inter · Anton (all-caps, brutalist) + Inter. Hero headline clamp(38px,6vw,72px), 2-3 lines, tight line-height 1.02-1.1, letter-spacing -0.02em. Highlight ONE phrase in the headline: a marker box behind it, italic serif in the accent colour, a gradient text fill or a hand-drawn underline swash (SVG). Eyebrow labels: 11-12px, uppercase, letter-spacing .14em, with a small dot or line ("● LIVE FREE WEBINAR").
6. HERO DETAILS that convert: under the sub-headline a 4-cell info strip in one bordered row (DATE · TIME · PLATFORM · LANGUAGE, tiny uppercase labels over bold values) when there's an event; the main CTA as a pill button with an arrow (→) and next to it a micro-line ("Live · Q&A · Practical demo"); optional trust line (★ 4.9 · 2,000+ students).
6b. CREATIVE, NOT PLAIN: even with 2-3 sections the page must feel designed — layered shapes, soft gradient blobs or a subtle grid/dot pattern behind the hero, overlapping cards, tilted photo frames, stickers/badges, icon tiles, numbers in big display type. A plain white page with centred text blocks is a FAIL.
7. SIGNATURE ELEMENTS (use 2-3, never all): a slim top announcement bar with live countdown chips (02d 09h 34m 12s); a slanted marquee ribbon (LEARN ✦ CREATE ✦ LAUNCH ✦ …) between hero and the next section; a floating pill bar that repeats "Free webinar with {name} · date · Register free →"; module cards with an icon tile + "MODULE 01" label + title + one line; an editorial numbered list (big italic serif numbers 01-06 with thin dividers); a "Without vs With" comparison table (red ✕ vs green ✓ rows); stat counters.
8. CENTRED, AIRY LAYOUT: every section's content sits in a centred container (max-width 1120-1240px; margin:0 auto; padding-inline clamp(20px,5vw,48px)) with clear space left and right on laptops; backgrounds run full width. Section padding clamp(56px,8vw,96px) — balanced, never huge empty gaps. Laptop (1366-1536px) and desktop (1920px) look the same — only the side space grows. Phones: one column, 16-20px padding, the photo after the headline, no sideways scroll.
9. FORM (the heart of the page — make it the most beautiful element): an animated card — a slowly moving gradient border or glow (@keyframes on background-position), inputs that light up on focus (border colour + soft ring, transition .2s), a shimmer sweep across the submit button every few seconds, and a small badge on top of the card ("🔥 Only 50 seats" / "Free").  <form data-lb-form="Registration" data-lb-success="You're in! Check your WhatsApp for the details."> in a white card (radius 18-22px): small title ("Reserve your free seat"), labels ABOVE inputs (Full name, Email address, WhatsApp number with a "+91" prefix box), inputs 48px tall with soft borders, one full-width submit button that repeats the promise ("Register now — it's free →"), and a micro-line of ticks under it (✓ Live session ✓ Q&A ✓ Zoom link on WhatsApp). Every input has a name attribute.
10. MOTION (no <script>): hero entrance @keyframes (fade-up / slight zoom) on eyebrow, headline, text, CTA and photo with staggered animation-delay; data-lb-anim="fade-up|fade-left|fade-right|zoom" + data-lb-delay on every heading, card and image below the hero; hover lift + shadow on cards and buttons (transition .25s); the sticker badge slowly rotates; the marquee scrolls; a soft pulsing glow on the main button; @media (prefers-reduced-motion:reduce) turns animation off. Light, never busy.
11. IMAGES — REAL PICTURES ONLY: every place that shows a picture is a real <img src="https://…"> (or a CSS background-image with a real URL). NEVER draw a placeholder instead — no coloured box with a letter, initials ("M", "MG"), an emoji, a mountain/picture icon, an SVG drawing or "Image here" text where a photo belongs. If you are unsure, use a loremflickr photo with niche keywords. Images: a relevant hero photo (the user's attached photos first — the expert's photo goes in the hero frame), plus 2-4 more in the value section, all from the loremflickr rule above with precise niche keywords (e.g. astrology,stars · gym,workout · interior,living-room · skincare,serum · indian,food). Rounded corners, object-fit:cover, explicit width/height or aspect-ratio, loading="lazy" except the hero. No broken, random or repeated pictures.
12. COPY — specific, not generic: speak to THIS audience's real desire and fear, concrete outcomes and numbers, short sentences, no filler, no lorem ipsum. Use every detail the user gave (names, dates, prices, links) exactly. Testimonials/stats must be realistic and editable — no fake guarantees, awards or fake scarcity.
13. COUNTDOWN only when there is a date or a limited offer — the builder's live timer, no script: <div data-lb-countdown="YYYY-MM-DDTHH:MM"> with <b data-lb-cd="d">00</b> <b data-lb-cd="h">00</b> <b data-lb-cd="m">00</b> <b data-lb-cd="s">00</b> + labels. No date given → 7 days after TODAY (${today}) at 19:00.
14. On phones a sticky bottom button bar (position:fixed;bottom:0 inside @media (max-width:767px)) that scrolls to #register.
15. BEFORE YOU FINISH, check your own page: one <h1>; the form exists with name/email/WhatsApp; every button has a real href; every <img> has a real src + alt; no text wider than the screen at 360px; no section without content; contrast is readable. Fix anything that fails.
16. COLOUR THEME EVERYWHERE (v270): define the palette ONCE in :root (--brand, --brand2, --ink, --bg, --card) and use ONLY variables you defined. The page must look branded, not like a document: the hero has a coloured/dark or gradient background (never plain white), at least one more full-width coloured band (stats strip, marquee or the register section), and cards with tinted backgrounds or coloured borders. EVERY button has a SOLID filled background (brand colour or gradient) with high-contrast text, bold, padding 14px 26px+, radius 999px or 14px, an arrow → and a hover lift — never a white/transparent button with white text, never an outline-only main CTA.
17. FACES: testimonials, mentor/speaker, team and author spots use real portrait photos: <img src="https://randomuser.me/api/portraits/women/44.jpg"> (or men/NN, NN 1-90) in a round frame — NEVER letters/initials in a circle.
18. TIGHT SPACING (v270): section padding clamp(48px,6vw,80px) top/bottom, gaps between cards 16-24px, headings margin-bottom 12-16px. No tall empty areas, no hero taller than 100vh on laptops, no section with less than 2 meaningful blocks.`;
const SITE1_RULES = `

WEBSITE STUDIO — SINGLE-PAGE WEBSITE: build ONE long page that works as a complete business website: a sticky header whose menu links scroll to the sections on this page (href="#about", "#services" …), then hero, about, services, why us, gallery or work, testimonials, pricing (if it fits), FAQ, contact (form + map/address + WhatsApp) and a rich footer — 8 to 11 sections, each with id matching the menu.`;
const MULTI_RULES = `

WEBSITE STUDIO — MULTI-PAGE WEBSITE: first decide the SITEMAP for THIS business (silently): 4 to 7 pages that a real business like this needs — e.g. an agency: Home, About, Services, Portfolio, Contact; a school: Home, About, Academics, Admissions, Gallery, Contact; a clinic: Home, About, Treatments, Doctors, Contact; a course creator: Home, Courses, About, Testimonials, Contact. Don't use the same pages for every business. Home is a rich overview (8-10 sections) that links to the other pages; every other page has 4-7 sections of real depth. Same header, footer and design system on every page.`;
/* v266: automatic quality check of a generated landing page — fixes what can be fixed safely, lists the rest */
export function lpQuality(html) {
  let h = String(html || ""); const fixed = [], left = [];
  if (!/<meta[^>]+name=["']viewport/i.test(h)) { h = h.replace(/<head([^>]*)>/i, '<head$1><meta name="viewport" content="width=device-width, initial-scale=1">'); fixed.push("Added the mobile viewport"); }
  const nImg0 = (h.match(/<img\b/gi) || []).length;
  h = h.replace(/<img\b(?![^>]*\bsrc=["']\s*(?:https?:|data:|\/))[^>]*>/gi, ""); const gone = nImg0 - (h.match(/<img\b/gi) || []).length; if (gone) fixed.push(`Removed ${gone} picture${gone > 1 ? "s" : ""} without a real link`);
  h = h.replace(/<img\b(?![^>]*\balt=)/gi, '<img alt=""');
  let lazy = 0; h = h.replace(/<img\b(?![^>]*\bloading=)([^>]*)>/gi, (m, a, off) => (off > h.search(/id=["']hero/i) + 4000 ? (lazy++, `<img loading="lazy"${a}>`) : m)); if (lazy) fixed.push(`${lazy} pictures load lazily`);
  h = h.replace(/<a\b([^>]*?)href=["']\s*["']/gi, '<a$1href="#register"').replace(/<a\b([^>]*?)href=["']#["']/gi, '<a$1href="#register"');
  if (!/<form\b/i.test(h)) left.push("No form on the page");
  else if (!/data-lb-form=/i.test(h)) { h = h.replace(/<form\b/i, '<form data-lb-form="Registration"'); fixed.push("Connected the form to Leads"); }
  h = h.replace(/<script\b(?![^>]*application\/ld\+json)[\s\S]*?<\/script>/gi, () => { fixed.push("Removed a script"); return ""; });
  /* v270: colours the AI used but never defined (var(--primary) with no --primary:) made buttons blank white → define them */
  { const used = new Set([...h.matchAll(/var\(\s*(--[\w-]+)\s*\)/g)].map((m) => m[1])), def = new Set([...h.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1])), miss = [...used].filter((v) => !def.has(v));
    if (miss.length) { const hexes = (h.match(/#[0-9a-f]{6}\b/gi) || []).map((x) => x.toLowerCase()).filter((x) => { const n = parseInt(x.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx - mn > 60 && mx > 70; });
      const cnt = {}; hexes.forEach((x) => { cnt[x] = (cnt[x] || 0) + 1; }); const top = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]); const P1 = top[0] || "#4f46e5", P2 = top[1] || "#f59e0b";
      const pick = (v) => /bg|background|surface|paper|card|light|white|base/i.test(v) ? (/dark/i.test(v) ? "#0f172a" : /card|surface|paper/i.test(v) ? "#ffffff" : "#f8fafc") : /text|ink|fg|foreground|body|heading|dark|black/i.test(v) ? (/muted|soft|sub|light|gray|grey/i.test(v) ? "#64748b" : "#0f172a") : /muted|gray|grey|sub/i.test(v) ? "#64748b" : /border|line|stroke/i.test(v) ? "#e2e8f0" : /radius|r$/i.test(v) ? "16px" : /shadow/i.test(v) ? "0 20px 40px -20px rgba(15,23,42,.35)" : /font|family/i.test(v) ? "inherit" : /accent|second|highlight|gold|yellow|warm|cta2/i.test(v) ? P2 : /grad/i.test(v) ? `linear-gradient(135deg,${P1},${P2})` : P1;
      const css = `<style>:root{${miss.map((v) => `${v}:${pick(v)}`).join(";")}}</style>`; h = /<\/head>/i.test(h) ? h.replace(/<\/head>/i, css + "</head>") : css + h; fixed.push(`Gave ${miss.length} missing colour${miss.length > 1 ? "s" : ""} a value (buttons were blank)`); } }
  /* v270: letters in circles ("SO", "HN") instead of faces → real photos; a picture that fails to load gets a backup */
  if (typeof DOMParser !== "undefined") { try {
    const d = new DOMParser().parseFromString(h, "text/html"); let faces = 0, k = 0;
    d.body.querySelectorAll("div,span,i,b,figure").forEach((el) => {
      if (el.children.length || !/^[A-Z\u0900-\u097F]{1,3}$/u.test((el.textContent || "").trim())) return;
      const tx = el.textContent.trim(); if (/^(NEW|HOT|AI|PDF|FAQ|VIP|OFF|YES|NO|OR|VS|TOP|LIVE|FREE|UPI|GST|CTA|USD|INR|SEO|API|UI|UX|PRO|ON|GO|OK|\d+)$/.test(tx)) return;
      const cl = el.getAttribute("class") || "", sty = el.getAttribute("style") || "", ctx = (el.closest("section,article") || d.body).outerHTML.slice(0, 600);
      const round = /border-radius:\s*(50%|9{2,}px|100px)/i.test(sty) || /rounded-full|circle|round/i.test(cl);
      if (!/avatar|initial|face|author|person|user|profile|photo|pic/i.test(cl) && !(round && /(testimon|review|speaker|mentor|team|author|coach|trainer|student|founder|host|instructor|मेंटर)/i.test(ctx))) return;
      const img = d.createElement("img"); const g = (k++ % 2) ? "women" : "men"; img.src = `https://randomuser.me/api/portraits/${g}/${(k * 7 + 11) % 90}.jpg`; img.alt = el.textContent.trim();
      img.setAttribute("style", `${el.getAttribute("style") || ""};object-fit:cover;border-radius:50%;width:${/width:\s*\d/.test(el.getAttribute("style") || "") ? "" : "56px"};height:${/height:\s*\d/.test(el.getAttribute("style") || "") ? "" : "56px"};display:block`.replace(/(width|height):;/g, ""));
      if (el.className) img.className = el.className; el.replaceWith(img); faces++;
    });
    let back = 0; d.querySelectorAll("img[src^='http']").forEach((im, i) => { if (!im.hasAttribute("onerror")) { im.setAttribute("onerror", `this.onerror=null;this.src='https://picsum.photos/seed/lb${i + 1}/1000/700'`); back++; } });
    if (faces || back) { h = "<!DOCTYPE html>\n" + d.documentElement.outerHTML; if (faces) fixed.push(`Put real photos in place of ${faces} letter circle${faces > 1 ? "s" : ""}`); }
  } catch { /* keep the page as it is */ } }
  /* v274: "half the page is empty" — the AI hid blocks with opacity:0 and waited for a script that adds a class (scripts aren't allowed),
     or the answer was cut off. Hidden blocks now fade in by themselves; a cut-off page is closed properly and reported. */
  { const css = [...h.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join("\n").replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "");
    const hid = new Set(); css.replace(/([^{}@]+)\{([^{}]*)\}/g, (m0, sel, body) => { if (!/opacity\s*:\s*0(?:\.0+)?\s*(;|!|$)/i.test(body) || /animation\s*:/i.test(body)) return m0;
      sel.split(",").map((x) => x.trim()).filter((x) => x && !/:(hover|focus|active|checked|not|before|after|placeholder)|::|\.lb-run|^(html|body|\*)$|\[data-lb-anim\]/i.test(x) && x.length < 120).forEach((x) => hid.add(x)); return m0; });
    if (hid.size) { const list = [...hid].slice(0, 60).join(",\n"); h = h.replace(/<\/head>/i, `<style data-lb-failsafe>@keyframes lbShowIn{from{opacity:0;transform:translateY(22px)}to{opacity:1;transform:none}}\n${list}{animation:lbShowIn .8s cubic-bezier(.2,.7,.2,1) .15s both}\n@media (prefers-reduced-motion:reduce){${list}{animation:none;opacity:1}}</style></head>`); fixed.push(`${hid.size} hidden block${hid.size > 1 ? "s" : ""} now appear${hid.size > 1 ? "" : "s"} (they waited for a script)`); } }
  if (!/<\/html>\s*$/i.test(h.trim()) || !/<\/body>/i.test(h)) { h = h.replace(/\s*$/, "") + (/<\/body>/i.test(h) ? "" : "\n</body>") + (/<\/html>/i.test(h) ? "" : "\n</html>"); left.push("The AI stopped before the end of the page — press Generate again (or ask it to finish the missing sections)"); }
  { const nSec = (h.match(/<section\b/gi) || []).length; if (nSec < 2) left.push("Only " + nSec + " section came back — the page looks cut short. Generate again."); }
  if ((h.match(/<h1\b/gi) || []).length !== 1) left.push("The page should have exactly one main headline");
  if (!/id=["']register["']/i.test(h) && /<form\b(?![^>]*\bid=)/i.test(h)) { h = h.replace(/<form\b(?![^>]*\bid=)/i, '<form id="register"'); fixed.push("Buttons now scroll to the form"); }
  return { html: h, fixed, left };
}
export async function aiWebsite(ai, brief, multi, files = [], kind = "") {
  const today = new Date().toISOString().slice(0, 10);
  const extra = kind === "landing" || (!kind && !multi) ? LANDING_RULES(today) : kind === "site1" ? SITE1_RULES : multi ? MULTI_RULES : "";
  const sys = multi
    ? `You are a world-class web designer and copywriter. Create a stunning, fully responsive and animated multi-page website with one consistent premium design across all pages. Output ONLY the pages, each one a complete HTML document (<!DOCTYPE html>…</html>) preceded by a line exactly like: ===PAGE Home|index.html=== . First page must be index.html. 4 to 7 pages. Every page has the same header with a <nav data-lb-autonav> containing links to every page file, and the same footer. ${AI_RULES}${extra}`
    : kind === "site1"
      ? `You are a world-class web designer and copywriter. Create ONE complete, stunning, fully responsive and animated single-page business website. Output ONLY one complete HTML document (<!DOCTYPE html>…</html>), nothing else — no markdown, no explanation. ${AI_RULES}${extra}`
      : `You are a world-class performance-marketing designer and conversion copywriter (the kind who builds webinar, masterclass and launch funnels for paid Meta and Google ads). Create ONE stunning, high-converting, fully responsive and animated landing page. Output ONLY one complete HTML document (<!DOCTYPE html>…</html>), nothing else — no markdown, no explanation. ${AI_RULES}${extra}`;
  const out = await callAI(ai, sys, brief, 30000, files);
  if (!multi) { const h = strip(out), k = h.search(/<!doctype|<html/i), html = k > 0 ? h.slice(k) : h; return [{ name: "Home", file: "index.html", html: kind === "landing" || !kind ? lpQuality(html).html : html }]; }
  const parts = out.split(/^===PAGE\s+(.+?)\|(.+?)===\s*$/m), pages = [];
  for (let i = 1; i < parts.length; i += 3) pages.push({ name: parts[i].trim(), file: parts[i + 1].trim().replace(/[^\w.-]/g, "-"), html: strip(parts[i + 2]) });
  if (!pages.length) return [{ name: "Home", file: "index.html", html: strip(out) }];
  return pages;
}
/* v154: CLONE a website — a faithful copy of the reference (its real HTML + CSS are in the brief), not "inspired by" */
const CLONE_RULES = `You are Crecapo's Website Replication Engine — a senior front-end engineer, UI reconstruction specialist and animation engineer working as one. You receive the REAL HTML and CSS of a reference website (sometimes also screenshots of it). Your job is to REPRODUCE that website as faithfully as technically possible as clean, editable HTML + CSS. You are NOT making a new design inspired by it, and you never "improve" or redesign it unless the user asks.

HOW TO WORK — fidelity comes from REUSING the reference, not retyping it from memory:
0. Start from the reference HTML structure and its CSS rules and keep them nearly verbatim — the same class names, the same values (px, rem, %, colours, gradients, shadows, transitions, @keyframes, @media). Clean out tracking and broken parts, add what the builder needs (below), and apply the user's wishes. When screenshots are attached, they show how the page really looks — match them where the code is incomplete.
1. Study the complete reference from top to bottom before writing: top bar, header and navigation, hero, every content section, cards, buttons, forms, footer. Never stop after the first screen. Never skip, merge, shorten or reorder sections.
2. LAYOUT: same section order, container max-widths, columns and grids, alignment, element sizes and proportions, section heights, padding, margins and gaps. Sticky or fixed headers stay sticky/fixed.
3. STYLE — use the exact values from the reference CSS: hex/rgb colours, gradients, background colours and images (with the same background-size/position), font families (load the same fonts with the given font <link>s; if a font isn't available use the closest Google Font), font sizes, weights, line-heights, letter-spacing, text-transform, border radius, borders, box and text shadows, blur / glassmorphism, overlays, opacity. You may keep the reference's class names.
4. CONTENT: keep the reference's text exactly — headings, paragraphs, navigation labels, button text, prices, lists, testimonials, FAQ, footer — and keep its hierarchy (h1/h2/h3). Don't invent new sections or text. Only if the user gives their own business details, put those in and keep everything else as it is.
5. IMAGES & ICONS: use the reference's own image URLs (absolute https, exactly as given) with the same aspect ratio, size, crop (object-fit / object-position) and position. Keep the inline SVG icons; for icon fonts use a matching inline SVG or emoji. Only when an image address is missing use https://placehold.co/WIDTHxHEIGHT in the right size — never unrelated stock photos.
6. ANIMATION — part of the job, never optional: recreate every @keyframes, transition, hover/focus state, infinite loop, marquee/logo ticker, floating or pulsing element, animated gradient and sticky behaviour in the reference, with the same duration, easing, delay and direction. Scroll-triggered entrance animations: put data-lb-anim="fade-up" (or fade-down, fade-left, fade-right, zoom) and optionally data-lb-delay="150" on the element — the builder plays them on scroll. Number counters: data-lb-count="500". Never replace an animation with a static element.
7. INTERACTION without JavaScript: dropdown menus with :hover and :focus-within; accordions and FAQ with <details><summary>; tabs with radio inputs + labels; the mobile menu: keep the header as <header> with a <nav> of links — the builder turns it into a ☰ menu on phones automatically (if the reference has its own menu toggle, keep it as a checkbox + label); carousels/sliders as a CSS scroll-snap row or a keyframe slider; links to sections with href="#id"; external links keep their address. Every button and link must do something sensible.
8. RESPONSIVE: reproduce the reference's own @media breakpoints and its mobile behaviour — stacking order, hidden or rearranged elements, the mobile menu, smaller type and spacing. Don't just shrink the desktop layout; there must be no horizontal scrolling at 360px.

OUTPUT RULES (the Crecapo builder needs these)
- All CSS in one <style> in <head>. No <script>, no external CSS frameworks. Google Font / font <link>s are fine.
- Each major part is its own <section> (or <header> / <nav> / <footer>) with a meaningful id, so it can be edited, moved, duplicated or deleted in the builder.
- Forms: <form data-lb-form="Form name" data-lb-success="Thank-you text"> with a name attribute on every input — keep the reference's fields, labels and button text.
- Content that the reference reveals with JavaScript (e.g. elements hidden until scrolled into view) must be visible in your copy — give those elements data-lb-anim instead of opacity:0.
- Write the COMPLETE code for every section — never "…", "rest of the content", "repeat for other items" or TODO comments.
- No markdown, no explanations before or after the code.

MENUS, DROPDOWNS & MEGA MENUS: rebuild every navigation submenu / mega-menu panel that exists in the reference as real HTML inside its menu item (all its columns, headings, icons, descriptions and links), hidden by default and opened with CSS — li:hover > .panel and li:focus-within > .panel (plus .lb-hov > .panel, a class the builder adds on click/tap) — never only a picture of it. Every link inside must be clickable. Mobile: the hamburger opens the same links.
MOTION: copy every @keyframes, transition and animation-* value of the reference exactly (names, durations, delays, easing, iteration). Rules marked "Crecapo: movement recorded from the original page" are real movements measured in the browser — keep them as they are. Arrows, lines, underlines, badges and icons that move in the original must move the same way in the copy.`;
/* v165: CLONE A SCREENSHOT — the user pasted / attached a picture of a design and wants that exact page as real HTML/CSS */
const SHOT_RULES = `You are Crecapo's Screenshot-to-Code engine — a senior front-end engineer who rebuilds a design from screenshots with pixel-level accuracy. The FIRST attached image(s) are screenshots of ONE page, from top to bottom (each about 1440 px wide). Your job is to reproduce exactly what they show as one clean, editable, responsive HTML page. You never redesign, "improve" or modernise it.

WORK IN THIS ORDER (silently — output only the code):
1. MEASURE: the screenshot is 1440 px wide, so 1 screenshot pixel = 1 CSS px at desktop width. Estimate every size from it: container width and side margins, section heights and paddings, gaps, card sizes, border radius, font sizes, line heights, icon sizes, button heights. Use those px values — not "typical" ones.
2. COLOURS: read the exact hex colours from the pixels (backgrounds, gradients with their direction and stops, text, borders, buttons, badges, shadows). Put them in :root CSS variables and use them everywhere.
3. TYPE: pick the closest Google Font for headings and body (compare letter shapes: geometric / grotesk / serif / script) and match weight, size, letter-spacing, line height and case.
4. STRUCTURE: every block in the same order and the same columns/rows — header/nav, hero, every section, cards, lists, forms, footer. Nothing skipped, nothing added.
5. TEXT: copy all visible text word for word (headings, buttons, labels, numbers, prices, small print). If the user's brief gives different business details, keep the design and change only those words.
6. IMAGES: photos/illustrations → an <img> with a fitting stock photo (https://images.unsplash.com/photo-…?w=1200&q=80) with the SAME aspect ratio, object-fit:cover and the same corner rounding; logos → the brand name as styled text; icons → inline SVG icons of the same style, size and colour. Never put the screenshot itself into the page.
7. EFFECTS: same shadows, borders, glows, overlays, blurs, background shapes/waves/blobs (CSS or inline SVG), dividers and decorations.
8. RESPONSIVE: desktop must match the screenshot; below 1024 px and 640 px stack columns sensibly, scale type with clamp(), no horizontal scroll, menu becomes a simple wrap or hamburger (CSS only).
9. CHECK before you answer: compare your page with the screenshot block by block — position, size, colour, text — and fix anything that differs.

BUILDER RULES: one complete HTML document, all CSS in one <style> in <head>, no JavaScript, no external CSS frameworks (Google Fonts link is fine). Each top-level section gets data-lb-name="<short name>". Any form keeps the visible fields and gets data-lb-form and input names. Use semantic tags and alt text.
MENUS: if the screenshot shows a dropdown / mega-menu, build it as real HTML in its menu item, opened with li:hover / li:focus-within (and .lb-hov) — every link clickable.`;
export const aiClone = (ai, brief, multi, files = []) => cloneWith(CLONE_RULES, ai, brief, multi, files);
export const aiShotClone = (ai, brief, files = []) => cloneWith(SHOT_RULES, ai, brief, false, files);
async function cloneWith(rules, ai, brief, multi, files = []) {
  const sys = multi
    ? `${rules}\n\nOUTPUT FORMAT: copy the website as several pages. Output ONLY the pages, each a complete HTML document (<!DOCTYPE html>…</html>) preceded by a line exactly like: ===PAGE Home|index.html=== . The first page is the home page (index.html), copied from the reference HTML. Then one page for each page listed under "THE SITE'S OTHER PAGES" (up to 4), named like the menu item, with the same header, navigation and footer on every page and the menu linking between the files you create. For those pages you only know the menu name: build them in the same design system with content that fits the name.`
    : `${rules}\n\nOUTPUT FORMAT: ONE complete HTML document (<!DOCTYPE html>…</html>) and nothing else.`;
  const out = await callAI(ai, sys, brief, 32000, files);
  if (!multi) { const h = strip(out), k = h.search(/<!doctype|<html/i); return [{ name: "Home", file: "index.html", html: k > 0 ? h.slice(k) : h }]; }
  const parts = out.split(/^===PAGE\s+(.+?)\|(.+?)===\s*$/m), pages = [];
  for (let i = 1; i < parts.length; i += 3) pages.push({ name: parts[i].trim(), file: parts[i + 1].trim().replace(/[^\w.-]/g, "-"), html: strip(parts[i + 2]) });
  if (!pages.length) return [{ name: "Home", file: "index.html", html: strip(out) }];
  return pages;
}
/* change ONE part of a page (a section, header, a card…) — keeps its classes so the page's CSS still applies */
export const aiEditPart = (ai, html, instruction, css = "") => callAI(ai || {},
  `You are a senior web designer editing ONE part of an existing web page. You get its current HTML and an instruction. Output ONLY the new HTML for that same part — the same outer element type, no <html>/<head>/<body>, no markdown, no explanations. Keep existing class names and ids (the page's CSS uses them) unless the instruction asks for a new design; for new styling use inline style="" attributes. Keep links, form names (data-lb-form) and input name attributes working. Responsive (flex-wrap, max-width). Real, specific copy — no lorem ipsum.`,
  `INSTRUCTION: ${instruction}\n\nCURRENT HTML:\n${html.slice(0, 60000)}${css ? `\n\nPAGE CSS (for reference only, don't output it):\n${css.slice(0, 12000)}` : ""}`, 10000)
  .then((raw) => { const t = strip(raw).trim(), i = t.search(/<[a-z]/i); if (i < 0) throw new Error("The AI didn't return HTML — try saying it differently."); return t.slice(i); });
/* change the WHOLE page — returns a complete HTML document */
export const aiEditPage = (ai, html, instruction, files = []) => callAI(ai || {},
  `You are a senior web designer improving an existing landing page. You get the full current HTML and an instruction. Apply the instruction and output ONLY the complete updated HTML document (<!DOCTYPE html>…</html>) — nothing else. Keep everything the instruction doesn't mention (texts, images, forms with data-lb-form and input names, links, ids). All CSS stays in <style> in <head>. No JavaScript.${files.length ? " The user attached screenshot(s): they show the design they want for the part the instruction talks about (or the whole page if it says so) — match them exactly: layout, sizes, colours, fonts, spacing, text." : ""}`,
  `INSTRUCTION: ${instruction}\n\nCURRENT PAGE:\n${html.slice(0, 120000)}`, 16000, files)
  .then((raw) => { const h = strip(raw), k = h.search(/<!doctype|<html/i); if (k < 0) throw new Error("The AI didn't return a full page — try again."); return h.slice(k); });
export const aiSection = (ai, brief, files = []) => callAI(ai, `You are a senior web designer. Output ONLY one HTML fragment: a single <section> element with ALL styling as inline style="" attributes (no <style>, no classes, no JavaScript). Responsive: use flex-wrap and max-width containers. Images: https://placehold.co/WIDTHxHEIGHT/e9e7ff/4f46e5?text=Label. Forms: <form data-lb-form="Form name"> with name attributes. Real, specific copy.`, brief, 6000, files).then((raw) => { const t = strip(raw), i = t.search(/<section/i), k = t.toLowerCase().lastIndexOf("</section>"); return i >= 0 && k > i ? t.slice(i, k + 10) : t; });

/* ---- AI: change one selected section/element ---- */
export async function aiEdit(ai, html, instruction) {
  const imgs = [];   // uploaded images are huge data: URLs — swap them out, put them back after
  const slim = html.replace(/data:[a-z]+\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+/g, (m) => { imgs.push(m); return `LBIMG${imgs.length - 1}`; });
  const sys = `You edit ONE element of a web page. You get its current HTML and an instruction. Return ONLY the full updated HTML of that element (same root tag), no markdown, no explanation. Keep styling as inline style="" attributes. Keep every data-lb-* attribute, id, form/input name attributes, links and LBIMG placeholders unless the instruction asks to change them. Make it responsive (flex-wrap, max-width). Images you add: https://placehold.co/WIDTHxHEIGHT/e9e7ff/4f46e5?text=Label.`;
  const raw = await callAI(ai, sys, `Instruction: ${instruction}\n\nCurrent HTML:\n${slim}`, 8000);
  let out = strip(raw); const k = out.search(/<[a-z]/i); if (k > 0) out = out.slice(k);
  return out.replace(/LBIMG(\d+)/g, (m, i) => imgs[+i] || m);
}

/* ==================== publishing (Google Apps Script → Netlify) ==================== */
/* Netlify blocks direct browser uploads, so your free Apps Script (same one that sends Gmail) does it server-side. */
export const serverUrl = (integ) => (integ.publish && integ.publish.url) || (integ.email && integ.email.provider === "gmail" ? integ.email.webhook : "");
export const publishReady = (integ) => !!(serverUrl(integ) && integ.publish && integ.publish.key);
export async function serverCall(integ, body) {
  const url = serverUrl(integ);
  if (!url) throw new Error("Set up publishing first: Integrations → Publishing.");
  let r;
  try { r = await fetch(url, { method: "POST", body: JSON.stringify({ ...body, key: (integ.publish || {}).key || "" }) }); }
  catch { throw new Error("Couldn't reach your Apps Script. Check the Web app URL and your internet."); }
  let j; try { j = await r.json(); } catch { throw new Error("Your Apps Script didn't answer correctly. Paste the latest script, then Deploy → Manage deployments → Edit → New version."); }
  if (!j.ok) throw new Error(j.error || "Publishing failed.");
  return j;
}
export const blobToBase64 = (blob) => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(",")[1]); fr.onerror = rej; fr.readAsDataURL(blob); });
export const NETLIFY_A = "75.2.60.5";
/* checks that the domain's nameservers are the ones Netlify gave */
export const verifyNS = async (domain, servers) => {
  try {
    const r = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(rootDomain(domain))}&type=NS`), j = await r.json();
    const found = (j.Answer || []).filter((a) => a.type === 2).map((a) => String(a.data).replace(/\.$/, "").toLowerCase());
    return { ok: servers.length > 0 && servers.every((x) => found.includes(x.toLowerCase())), found, ts: Date.now() };
  } catch { return { ok: false, found: [], ts: Date.now(), error: "Couldn't reach DNS — check your internet" }; }
};

/* ==================== your own server (lb-server.php on Hostinger / any PHP hosting) ==================== */
/* Publishes to https://your-site/sites/<name>/ and collects leads from live sites — no third-party service. */
export const defaultServerUrl = () => `${location.origin}${appPath().replace(/[^/]*$/, "")}lb-server.php`;
export const serverOn = (integ) => !!(integ && integ.server && integ.server.ok && integ.server.key);
export const accountKey = () => { const e = localStorage.getItem("lb_hostkey_active"); return (e && localStorage.getItem("lb_hostkey_" + e)) || ""; };
export async function phpCall(srv, body) {
  const url = (srv && srv.url) || defaultServerUrl();
  let r;
  /* tok = your login: the server uses it to know which account is calling (each account sees only its own sites, leads and domains) */
  let tok = null; try { tok = await cloudToken(); } catch { tok = null; }
  /* v259: a busy moment (server restarting during lb-deploy, 502/503/504) → wait a little and try again, up to 2 times */
  const payload = JSON.stringify({ ...body, key: (srv && srv.key) || "", ...(tok ? { tok } : {}) });
  for (let i = 0; i < 3; i++) {
    /* v260: never wait forever — a request that hangs 40 s is stopped and tried again, then a clear message instead of an endless spinner */
    const ac = typeof AbortController !== "undefined" ? new AbortController() : null, tm = ac && !body.long && !/ai|gen|clone|score|publish|upload|import|crawl|scrape|deploy|ssl|zip|backup/i.test(String(body.action || "")) ? setTimeout(() => ac.abort(), 40000) : null;
    try { r = await fetch(url, { method: "POST", body: payload, ...(ac ? { signal: ac.signal } : {}) }); if (tm) clearTimeout(tm); if (![502, 503, 504].includes(r.status) || i === 2) break; }
    catch (e) { if (tm) clearTimeout(tm); if (i === 2 || (e && e.name === "AbortError" && i >= 1)) throw new Error(e && e.name === "AbortError" ? "The server is very slow right now (no answer in 40 s). Try again in a minute." : "Couldn't reach lb-server.php — the server may be restarting. Wait a few seconds and try again."); }
    await new Promise((ok) => setTimeout(ok, 1200 * (i + 1)));
  }
  if (r.status === 404) throw new Error("lb-server.php was not found at " + url + ". Upload it to the same folder as the builder.");
  /* show what the server really sent, so the cause is visible (e.g. a PHP error or an nginx 502) */
  let j, raw = ""; try { raw = await r.text(); j = JSON.parse(raw); } catch { const t = raw.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 220); throw new Error(`The server didn't answer correctly (HTTP ${r.status}${t ? ": " + t : ", empty answer"}). On the VPS run lb-deploy again; if it stays, send this message.`); }
  /* key from an older browser session? try the key that comes from your login */
  if (!j.ok && /wrong key/i.test(j.error || "") && srv && !body._acct) { const ak = accountKey(); if (ak && ak !== srv.key) { srv.key = ak; return phpCall(srv, { ...body, _acct: true }); } }
  if (!j.ok && /not set up yet/i.test(j.error || "") && body.action !== "setup" && srv && srv.key && !body._healed) {
    /* the server's lb-data folder was reset (e.g. files re-uploaded) — reconnect with the same key and retry once */
    await phpCall(srv, { action: "setup" });
    return phpCall(srv, { ...body, _healed: true });
  }
  if (!j.ok) { const m = String(j.error || "Server error"), c = (m.match(/^([A-Z_]{4,}): /) || [])[1] || ""; const e = new Error(c ? m.slice(c.length + 2) : m); e.code = c; if (c === "ACCOUNT_PAUSED" || c === "WRONG_WORKSPACE" || c === "ACCOUNT_DELETED" || c === "PLAN_EXPIRED") window.dispatchEvent(new CustomEvent("lb-blocked", { detail: { code: c, msg: e.message } })); throw e; }
  return j;
}

/* ==================== accounts (v66): my account, free subdomains, admin panel ==================== */
export const acctSrv = () => ({ url: defaultServerUrl(), key: accountKey() });
/* v114: keep a form's share page on the server, so its link works in every browser and its leads go to Sheets / WhatsApp / email */
export const formPublish = (form, html) => phpCall(acctSrv(), { action: "form_pub", fid: form.id, name: form.name, html, def: JSON.stringify(form), labels: Object.fromEntries((form.fields || []).filter((f) => !/heading|utm/.test(f.type)).map((f) => [f.name || f.id, f.label || f.name || ""])) });
/* v151: bring lost forms back — safety copies kept on your server + forms that have a live link */
export const kvHist = (key, t) => phpCall(acctSrv(), { action: "kv_hist", hkey: key, ...(t ? { t } : {}) });
export const formsOnServer = () => phpCall(acctSrv(), { action: "form_mine" });
export async function formFetch(id) {
  const r = await fetch(defaultServerUrl(), { method: "POST", body: JSON.stringify({ action: "form_get", fid: id }) });
  const j = await r.json().catch(() => ({})); if (!j.ok) throw new Error(j.error || "not found"); return j;
}
let _me = null;
export const planRequest = (msg = "") => phpCall(acctSrv(), { action: "plan_request", msg });
export const myAccount = (fresh = false) => { if (fresh || !_me) _me = phpCall(acctSrv(), { action: "me" }).catch((e) => { _me = null; throw e; }); return _me; };
/* free subdomains are remembered on this device too, so project cards show them instantly */
const SUBK = "lb_subs_cache";
export const subsCache = () => { try { return JSON.parse(localStorage.getItem(SUBK) || "[]"); } catch { return []; } };
const keepSubs = (r) => { try { localStorage.setItem(SUBK, JSON.stringify(r.subs || [])); } catch { /* private mode */ } window.dispatchEvent(new Event("lb-subs")); return r; };
export const subList = () => phpCall(acctSrv(), { action: "subs" }).then(keepSubs);
export const subClaim = (name, slug, page = "") => phpCall(acctSrv(), { action: "subclaim", name, slug, page }).then((r) => { _me = null; return keepSubs(r); });
export const subDelete = (host) => phpCall(acctSrv(), { action: "subdel", host }).then((r) => { _me = null; return keepSubs(r); });
/* the address a project is really live at: its connected domain → its free subdomain → the publish link */
const subOf = (p, subs) => { const sl = p.host && p.host.slug; return sl ? subs.find((s) => s.target === sl) || subs.find((s) => String(s.target).split("/")[0] === sl) : null; };
export const liveAddr = (p, subs = subsCache()) => {
  if (p.domain && p.domainStatus === "connected") return "https://" + p.domain;
  const s = subOf(p, subs); if (s) return "https://" + s.host;
  return (p.host && p.host.url) || (p.netlify && p.netlify.url) || "";
};
/* draft = not published · connected = has its own domain or a free subdomain · needs = live but only on the temporary link */
export const domainState = (p, subs = subsCache()) => {
  if (!p.host && !p.netlify) return "draft";
  if ((p.domain && p.domainStatus === "connected") || (p.pages || []).some((x) => x.domain && x.domainStatus === "connected") || subOf(p, subs)) return "connected";
  return "needs";
};
export const admin = (action, o = {}) => phpCall(acctSrv(), { action: "adm_" + action, ...o });
/* v199: the admin's accounts list is kept for this browser session, so the Admin page and "Share with users" open instantly */
export const cachedAdminUsers = () => { try { return JSON.parse(sessionStorage.getItem("lb_adm_users") || "null"); } catch { return null; } };
export const putAdminUsers = (r) => { try { sessionStorage.setItem("lb_adm_users", JSON.stringify(r)); } catch { /* full */ } };
/* v158: designs the admin shared with me */
export const shareList = () => phpCall(acctSrv(), { action: "share_list" }).then((r) => r.shares || []);
export const shareUse = (id) => phpCall(acctSrv(), { action: "share_use", id });
export const shareDone = (id) => phpCall(acctSrv(), { action: "share_done", id });
/* Google Sheets + email alerts: the server sends each new lead to your Apps Script web app */
export const hooksSave = (o) => { let forms = []; try { const E = JSON.parse(localStorage.getItem("lb_session") || "{}").email; forms = [...loadForms(E).map((f) => f.id), ...loadCal(E).map((e) => e.id)]; } catch { /* ignore */ } return phpCall(acctSrv(), { action: "hooks", ...o, forms }); };
export const hooksGet = () => phpCall(acctSrv(), { action: "hooks", get: 1 });
export const hooksTest = (o = {}) => phpCall(acctSrv(), { action: "hooktest", ...o });
/* v103 — "Save to Google Sheet": many rows into the connected sheet (tab is created if missing) */
export const gsRows = (tab, rows) => phpCall(acctSrv(), { action: "gs_rows", tab, rows });
/* v103 — sign up without the confirmation email (server creates a ready account). {fallback:true} = use Supabase's normal sign-up */
export async function serverSignup(email, password, name) {
  try { const r = await fetch(defaultServerUrl(), { method: "POST", body: JSON.stringify({ action: "signup", email, password, name }) }); const j = await r.json(); return j; }
  catch { return { fallback: true }; }
}
/* v102 — Google Sheets by link (server "robot") + email by email & password (SMTP) */
export const gsStatus = () => phpCall(acctSrv(), { action: "gs_status" });
export const gsSetup = (o) => phpCall(acctSrv(), { action: "gs_setup", ...o });
export const gsCheck = (link, tab, gid) => phpCall(acctSrv(), { action: "gs_check", link, tab, gid });
export const mailGet = () => phpCall(acctSrv(), { action: "mail_get" });
export const mailSave = (o) => phpCall(acctSrv(), { action: "mail_save", ...o });
export const mailOff = () => phpCall(acctSrv(), { action: "mail_off" });
/* is email automation ready to send? (used by forms, calendar and the Integrations page) */
export const mailReady = (ge = {}) => ge.provider === "smtp" ? !!ge.smtpOk : ge.provider === "emailjs" ? !!(ge.serviceId && ge.templateId && ge.publicKey) : !!ge.webhook;
const bytes64 = (u8) => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
export const filesForServer = (files) => files.map((f) => ({ name: f.name, b64: bytes64(typeof f.data === "string" ? new TextEncoder().encode(f.data) : f.data) }));
/* pull leads collected by live sites into the CRM (merged by lead id) */
const SK = (email) => "lb_leads_sync_" + email;
/* v265: "Lead #007" */
export const leadNo = (l) => (l && l.no ? "#" + String(l.no).padStart(3, "0") : "");
export async function syncServerLeads(email, integ, projects = []) {
  if (!serverOn(integ)) return 0;
  const since = +(localStorage.getItem(SK(email)) || 0);
  /* the ids of your own forms and calendars, so leads from their share links come to you (and nobody else) */
  const forms = [...loadForms(email).map((f) => f.id), ...loadCal(email).map((e) => e.id), ...(() => { try { return JSON.parse(localStorage.getItem("lb_lms_" + email) || "[]").map((c) => "crs-" + c.id); } catch { return []; } })()].filter(Boolean);
  const r = await phpCall(integ.server, { action: "leads", since, forms });
  const list = loadLeads(email), byLid = new Map(list.filter((l) => l.lid).map((l) => [l.lid, l]));
  let added = 0;
  (r.leads || []).forEach((l) => {
    const proj = projects.find((p) => p.host && p.host.slug === l.site), old = byLid.get(l.lid);
    if (old) { if (l.payment) old.payment = { ...(old.payment || {}), ...l.payment }; if (l.geo && !old.geo) old.geo = l.geo; if (l.no && !old.no) old.no = l.no; return; }
    const n = { id: uid(), status: "new", note: "", ...l, projectId: proj ? proj.id : "", projectName: proj ? proj.name : l.site || "Live site" };
    list.unshift(n); byLid.set(l.lid, n); added++;
  });
  /* v265: older leads get their Lead # too (oldest first, same person = same number) */
  const miss = list.filter((l) => !l.no && l.id).slice(0, 3000);
  if (miss.length) { try { const r2 = await phpCall(integ.server, { action: "lead_nos", leads: miss.map((l) => ({ id: l.id, ts: l.ts || 0, data: l.data || {} })) }); const m = (r2 && r2.nos) || {}; miss.forEach((l) => { if (m[l.id]) l.no = m[l.id]; }); } catch { /* numbers come next time */ } }
  saveLeads(email, list.sort((a, b) => b.ts - a.ts));
  localStorage.setItem(SK(email), String(r.now || Date.now()));
  return added;
}
/* Smart Insights: views, CTA clicks and form starts from live sites → the same events list Analytics uses */
const EVS = (email) => "lb_evsync_" + email;
export const srvFor = (integ) => (serverOn(integ) ? integ.server : { url: defaultServerUrl(), key: accountKey() });
export async function syncServerEvents(email, integ, projects = []) {
  const since = +(localStorage.getItem(EVS(email)) || 0);
  const r = await phpCall(srvFor(integ), { action: "events", since });
  const list = loadEvents(email), seen = new Set(list.filter((e) => e.live).map((e) => e.ts + "|" + e.sid + "|" + e.t));
  let added = 0;
  (r.events || []).forEach((e) => {
    const k = e.ts + "|" + e.sid + "|" + e.t; if (seen.has(k)) return;
    /* kept even if no project matches yet — it is linked by site name when you view it */
    const proj = projects.find((p) => p.host && p.host.slug === e.site);
    list.push({ ts: e.ts, sid: e.sid, t: e.t, pid: proj ? proj.id : "", site: e.site, page: e.page, dev: e.dev, label: e.label || "", live: 1 }); seen.add(k); added++;
  });
  if (added) { try { localStorage.setItem(EK(email), JSON.stringify(list.sort((a, b) => a.ts - b.ts).slice(-8000))); } catch { /* full */ } }
  localStorage.setItem(EVS(email), String(r.now || Date.now()));
  return added;
}

/* AI Consultant — asks the AI through YOUR server. Your API key stays encrypted on the server and never reaches the browser. */
/* the AI key saved in Integrations → AI (this browser) */
export const browserAi = (integ) => {
  let ai = integ && integ.ai;
  if (!ai) { try { const E = JSON.parse(localStorage.getItem("lb_session") || "{}").email; ai = (JSON.parse(localStorage.getItem("lb_integrations_" + E) || "{}") || {}).ai; } catch { /* ignore */ } }
  if (!ai || !ai.keys) return null;
  const pr = AI_PROVIDERS.find((p) => p.id === ai.provider && ai.keys[p.id]) || AI_PROVIDERS.find((p) => ai.keys[p.id]);
  return pr ? { ...ai, provider: pr.id } : null;
};
/* order: your server (your encrypted key, or the platform Gemini key) → the key saved in Integrations → AI */
export async function askAI(integ, system, messages, max = 1500) {
  let srvErr = null;
  try { const j = await phpCall(srvFor(integ), { action: "ai", system, messages, max }); askAI.via = j.source === "own" ? "your server key" : BRAND.product + " AI"; return j.text; }
  catch (e) { srvErr = e; }
  const ai = browserAi(integ);
  if (ai) {
    const talk = messages.length === 1 ? messages[0].content : messages.map((m) => (m.role === "assistant" ? "ASSISTANT: " : "USER: ") + m.content).join("\n\n") + "\n\nASSISTANT:";
    const t = await callAI(ai, system, talk, max); askAI.via = (AI_PROVIDERS.find((p) => p.id === ai.provider) || {}).name + " · Integrations key"; return t;
  }
  if (/NO_AI_KEY/.test(srvErr.message)) throw new Error("NO_AI_KEY");
  throw srvErr;
}
askAI.via = "";

/* ---- natural AI voice (Gemini speech): returns a playable audio URL, or null → use the browser's voice ---- */
export const TTS_VOICES = [["Kore", "Kore · calm woman"], ["Aoede", "Aoede · warm woman"], ["Leda", "Leda · young woman"], ["Puck", "Puck · friendly man"], ["Charon", "Charon · deep man"], ["Orus", "Orus · steady man"]];
const pcmWav = (b64, rate = 24000) => {
  const raw = atob(b64), n = raw.length, buf = new ArrayBuffer(44 + n), v = new DataView(buf), w = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  w(0, "RIFF"); v.setUint32(4, 36 + n, true); w(8, "WAVE"); w(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n, true);
  const u = new Uint8Array(buf, 44); for (let i = 0; i < n; i++) u[i] = raw.charCodeAt(i);
  return new Blob([buf], { type: "audio/wav" });
};
let ttsOff = 0;   /* after a failure, use the browser voice for a while (free keys have a small voice limit) */
export async function aiTts(integ, text, voice = "Kore", style = "") {
  if (Date.now() < ttsOff) return null;
  const toUrl = (b64, mime = "") => { const r = +((mime.match(/rate=(\d+)/) || [])[1] || 24000); return URL.createObjectURL(/wav|mpeg|mp3|ogg/.test(mime) ? new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: mime.split(";")[0] }) : pcmWav(b64, r)); };
  const ai = browserAi(integ), key = ai && (ai.keys || {}).gemini;
  try {
    if (key) {
      for (const m of ["gemini-2.5-flash-preview-tts", "gemini-2.5-pro-preview-tts"]) {
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({ contents: [{ parts: [{ text: (style ? style + ": " : "") + text }] }], generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } } }) });
        const j = await r.json().catch(() => ({})); const part = (((((j.candidates || [])[0] || {}).content || {}).parts) || []).find((x) => x.inlineData || x.inline_data);
        if (part) { const d = part.inlineData || part.inline_data; return toUrl(d.data, d.mimeType || d.mime_type || ""); }
        if (r.status === 429) break;
      }
    }
    const j = await phpCall(srvFor(integ), { action: "tts", text, voice, style });
    return toUrl(j.b64, j.mime);
  } catch { /* fall through */ }
  ttsOff = Date.now() + 5 * 60e3; return null;
}
export const aiAvailable = async () => !!browserAi() || (await serverAiReady());
export const aiStatus = (integ) => phpCall(srvFor(integ), { action: "aistatus" });
/* is AI available without a browser key? (cached for the session) */
let _srvAi = null;
export const serverAiReady = () => (_srvAi ||= phpCall({ url: defaultServerUrl(), key: accountKey() }, { action: "aistatus" }).then((j) => !!(j.own || j.platform)).catch(() => false));
/* voice notes on leads: saved on your server (all devices) or, without it, in this browser */
export const voiceSave = async (blob) => {
  const b64 = await new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1]); r.readAsDataURL(blob); });
  try { const j = await phpCall({ url: defaultServerUrl(), key: accountKey() }, { action: "voice", data: b64, type: blob.type }); return { id: j.id, where: "srv" }; }
  catch { const { putAsset } = await import("./components/tools.js"); return { id: await putAsset(new File([blob], "voice.webm", { type: blob.type })), where: "local" }; }
};
export const voiceUrl = async (v) => {
  if (v.where === "srv") { const j = await phpCall({ url: defaultServerUrl(), key: accountKey() }, { action: "voiceget", id: v.id }); return "data:" + (j.type || "audio/webm") + ";base64," + j.data; }
  const { getAsset } = await import("./components/tools.js"); const a = await getAsset(v.id); if (!a) throw new Error("This recording is saved on another device."); return URL.createObjectURL(a.blob);
};
export const voiceDelete = (v) => (v.where === "srv" ? phpCall({ url: defaultServerUrl(), key: accountKey() }, { action: "voicedel", id: v.id }).catch(() => {}) : Promise.resolve());
export const aiSaveKey = (integ, provider, apikey, model, test = true) => phpCall(srvFor(integ), { action: "aikey", provider, apikey, model, test });
export const aiRemoveKey = (integ) => phpCall(srvFor(integ), { action: "aikey", remove: 1 });
/* turn an AI answer into pages (same format as "Create with AI") */
export const AI_PAGE_SYS = (multi) => (multi
  ? `You are a world-class web designer and copywriter. Create a stunning, fully responsive and animated multi-page website with one consistent premium design across all pages. Output ONLY the pages, each one a complete HTML document (<!DOCTYPE html>…</html>) preceded by a line exactly like: ===PAGE Home|index.html=== . First page must be index.html. 3 to 5 pages. Every page has the same header with a <nav data-lb-autonav> containing links to every page file, and the same footer. ${AI_RULES}`
  : `You are a world-class web designer and conversion copywriter. Create ONE stunning, high-converting, fully responsive and animated landing page. Output ONLY one complete HTML document (<!DOCTYPE html>…</html>), nothing else — no markdown, no explanation. ${AI_RULES}${LANDING_RULES(new Date().toISOString().slice(0, 10))}`);
export function parseAiPages(out, multi) {
  if (!multi) { const h = strip(out), k = h.search(/<!doctype|<html/i); return [{ name: "Home", file: "index.html", html: k > 0 ? h.slice(k) : h }]; }
  const parts = out.split(/^===PAGE\s+(.+?)\|(.+?)===\s*$/m), pages = [];
  for (let i = 1; i < parts.length; i += 3) pages.push({ name: parts[i].trim(), file: parts[i + 1].trim().replace(/[^\w.-]/g, "-"), html: strip(parts[i + 2]) });
  return pages.length ? pages : [{ name: "Home", file: "index.html", html: strip(out) }];
}
export const FEATURED_TPL = ["f-scaleflow-ai-masterclass", "f-ai-agent-summit", "f-whatsapp-se-vyapar", "f-business-growth-masterclass"];
export const longThumb = (t) => (import.meta.env.BASE_URL || "/") + t.thumb.replace("/thumbs/", "/long/");

export const HOSTINGER_NS = ["ns1.dns-parking.com", "ns2.dns-parking.com"];

/* ==================== Lovable / Bolt.new hand-off ==================== */
const HANDOFF = "\n\nImportant: build it as a single static index.html file with all CSS inline (no React build step), so it can be imported into the page builder.";
export const lovableUrl = (prompt) => "https://lovable.dev/#prompt=" + encodeURIComponent(prompt + HANDOFF);
export const boltText = (prompt) => prompt + HANDOFF;

/* ==================== Calendar: bookable event types ==================== */
const CK = (email) => "lb_cal_" + email;
export const loadCal = (email) => { try { return JSON.parse(localStorage.getItem(CK(email)) || "[]"); } catch { return []; } };
export const saveCal = (email, list) => { try { localStorage.setItem(CK(email), JSON.stringify(list)); } catch { window.lbFull("Browser storage is full."); } };
export const LOCATIONS = [["meet", "Google Meet"], ["zoom", "Zoom"], ["phone", "Phone call"], ["whatsapp", "WhatsApp call"], ["inperson", "In person"]];
export const newEvent = (o = {}) => ({
  id: "ev" + uid(), name: "30-minute call", slug: "", org: "", desc: "A quick call to understand your goals and answer your questions.", duration: 30, kind: "One-on-One",
  location: "meet", locationNote: "", color: "#3d6bff", days: [1, 2, 3, 4, 5], start: "10:00", end: "17:00", step: 30, ahead: 30, notice: 2, tz: "Asia/Kolkata",
  fields: { phone: true, company: false, notes: true, custom: "" }, success: "✅ You're booked! A confirmation is on its way.", redirect: "",
  pay: { enabled: false, amount: 0, mode: "razorpay" }, email: { enabled: false }, wa: { enabled: false }, questions: [], blocked: [], maxPerDay: 0, button: "Confirm booking", created: Date.now(), updated: Date.now(), ...o,
});
export const EVENT_TEMPLATES = [
  { key: "discovery", ic: "☎", label: "Discovery call", note: "Free 30-min intro call with new leads", o: { name: "Free discovery call", duration: 30, color: "#3d6bff", desc: "A 30-minute call to understand your goals and see if we're a good fit." } },
  { key: "demo", ic: "🖥", label: "Product demo", note: "Walk prospects through your product", o: { name: "Product demo", duration: 45, color: "#0ea5e9", desc: "A live walkthrough of the product, tailored to your use case. Bring your questions!", fields: { phone: true, company: true, notes: true, custom: "" }, questions: [{ label: "Company size", type: "select", options: "1–10, 11–50, 51–200, 200+", required: true }] } },
  { key: "consult", ic: "💼", label: "Paid consultation", note: "Charge before the meeting is confirmed", o: { name: "1:1 consultation", duration: 60, color: "#7c3aed", desc: "A focused 60-minute session with a personalised action plan.", pay: { enabled: true, amount: 499, mode: "razorpay" } } },
  { key: "class", ic: "🎓", label: "Workshop seat", note: "Weekend group class, ₹21 entry", o: { name: "Live workshop seat", duration: 60, kind: "Group", color: "#f97316", desc: "Reserve your seat for the next live session.", days: [0, 6], start: "11:00", end: "13:00", step: 60, pay: { enabled: true, amount: 21, mode: "razorpay" } } },
  { key: "sales", ic: "📈", label: "Sales call", note: "Qualify leads with budget questions", o: { name: "Sales call", duration: 30, color: "#16a34a", desc: "Let's discuss your requirements and find the right plan for you.", questions: [{ label: "Monthly budget", type: "select", options: "Under ₹10k, ₹10k–50k, ₹50k+", required: true }, { label: "What are you looking for?", type: "textarea", required: false }] } },
  { key: "interview", ic: "🧑‍💼", label: "Job interview", note: "Candidates pick a slot with your team", o: { name: "Interview — first round", duration: 45, color: "#0f766e", desc: "A conversation about your experience and the role.", fields: { phone: true, company: false, notes: false, custom: "" }, questions: [{ label: "Position applying for", type: "text", required: true }, { label: "LinkedIn / portfolio link", type: "text", required: false }], maxPerDay: 6 } },
  { key: "coaching", ic: "🌱", label: "Coaching session", note: "Weekly 1:1 sessions for clients", o: { name: "Coaching session", duration: 50, color: "#db2777", desc: "Your 1:1 coaching session. Come with one challenge you want to solve.", step: 60, pay: { enabled: true, amount: 1499, mode: "razorpay" } } },
  { key: "clinic", ic: "🩺", label: "Clinic appointment", note: "15-min slots, 6 days a week", o: { name: "Doctor appointment", duration: 15, color: "#0f766e", location: "inperson", locationNote: "Main Bazaar, Hamirpur", desc: "Book a consultation slot at the clinic.", days: [1, 2, 3, 4, 5, 6], start: "09:00", end: "20:00", step: 15, notice: 1, questions: [{ label: "Reason for visit", type: "select", options: "General check-up, Follow-up, Dental, Child care, Other", required: true }] } },
  { key: "salon", ic: "💇", label: "Salon / spa booking", note: "Pick a service and a time", o: { name: "Salon appointment", duration: 45, color: "#e11d48", location: "inperson", locationNote: "Mall Road, Shimla", desc: "Choose your service and a time that suits you.", days: [0, 1, 2, 3, 4, 5, 6], start: "10:00", end: "20:00", step: 30, questions: [{ label: "Service", type: "select", options: "Haircut, Hair colour, Facial, Manicure, Massage", required: true }] } },
  { key: "property", ic: "🏡", label: "Property site visit", note: "Weekend visits with directions", o: { name: "Site visit", duration: 60, color: "#c9a45c", location: "inperson", locationNote: "Aurelia show apartment", desc: "Visit the show apartment with our relationship manager.", days: [0, 5, 6], start: "10:00", end: "18:00", step: 60, questions: [{ label: "Looking for", type: "select", options: "3 BHK, 4 BHK, Villa", required: true }] } },
  { key: "tutor", ic: "📚", label: "Tutoring / demo class", note: "Free demo class for students", o: { name: "Free demo class", duration: 40, color: "#2563eb", desc: "Meet the teacher and try a class — free.", start: "16:00", end: "20:00", step: 60, fields: { phone: true, company: false, notes: false, custom: "" }, questions: [{ label: "Class / grade", type: "select", options: "Class 8, Class 9, Class 10, Class 11, Class 12", required: true }, { label: "Subject", type: "text", required: true }] } },
];
export const eventSlug = (e) => (e.slug || slug(e.name) || "event").slice(0, 40);
export const eventUrl = (e, integ) => (e.host && e.host.url) || `${appUrl()}#/book/${e.id}`;
export const gcalLink = (title, date, time, mins, details = "") => {
  if (!date || !time) return "";
  const [y, m, d] = date.split("-").map(Number), [hh, mm] = time.split(":").map(Number), a = new Date(y, m - 1, d, hh, mm), b = new Date(a.getTime() + (mins || 30) * 60000);
  const f = (x) => x.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${f(a)}/${f(b)}&details=${encodeURIComponent(details)}`;
};
export const findEvent = (id) => { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith("lb_cal_")) { try { const e = JSON.parse(localStorage.getItem(k)).find((x) => x.id === id); if (e) return { ev: e, email: k.slice(7) }; } catch { /* skip */ } } } return null; };
/* first publish on your own hosting connects automatically (no setup screen) */
export async function autoServer(integ, onInteg, urlOverride) {
  if (serverOn(integ) && !urlOverride) return { ok: true, integ };
  const url = urlOverride || (integ.server && integ.server.url) || defaultServerUrl();
  const chk = await checkServer(url);
  if (!chk.ok) return { ok: false, reason: urlOverride ? "diag" : "none", diag: chk.reason, url };
  const info = chk.info;
  const ak = accountKey();
  if (info.configured) {
    /* already connected — if it was connected with this same login, reconnect silently */
    /* accounts (v66+): the server knows you by your login — no key needed. Show the server's real reason if it says no. */
    try { const r = await phpCall({ url, key: ak, _noheal: 1 }, { action: "ping" }); const next = { ...integ, server: { url, key: ak, ok: true, ip: r.ip || "", base: r.base || "", sitesDomain: info.sitesDomain || "" } }; onInteg(next); return { ok: true, integ: next }; }
    catch (e) {
      const accountsWorld = info.accounts || info.vps || (typeof window !== "undefined" && window.LB_TENANT);
      if (e.code || !/wrong key/i.test(e.message) || accountsWorld) return { ok: false, reason: "error", error: /wrong key/i.test(e.message) ? "This server can't check your login yet. Admin: on the VPS run  bash /opt/launchbuilder/vps/lb-saas-setup.sh  then reload this page." : e.message };
    }
    return { ok: false, reason: "key", url };
  }
  const key = ak || "lbk_" + Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  try { const r = await phpCall({ url, key }, { action: "setup" }); const next = { ...integ, server: { url, key, ok: true, ip: r.ip || "", ip6: r.ip6 || "", base: r.base || "", sitesDomain: info.sitesDomain || "" } }; onInteg(next); return { ok: true, integ: next }; }
  catch (e) { return { ok: false, reason: "error", error: e.message }; }
}

/* "darkgreen-crocodile-802080.hostingersite.com" or a full URL → the lb-server.php address */
export const serverUrlFrom = (v) => { let u = String(v || "").trim(); if (!u) return ""; if (!/^https?:\/\//.test(u)) u = "https://" + u; u = u.replace(/\/+$/, ""); return /lb-server\.php$/.test(u) ? u : u + "/lb-server.php"; };

/* find out exactly why a server address doesn't work, in plain words */
export async function checkServer(url) {
  let r;
  try { r = await fetch(url, { method: "POST", body: JSON.stringify({ action: "info" }) }); }
  catch {
    let reachable = false;
    try { await fetch(url, { mode: "no-cors" }); reachable = true; } catch { reachable = false; }
    return reachable ? { ok: false, reason: "blocked" } : { ok: false, reason: "unreachable" };
  }
  if (r.status === 404) return { ok: false, reason: "missing" };
  const txt = await r.text();
  if (/^\s*<\?php/.test(txt)) return { ok: false, reason: "nophp" };
  let j; try { j = JSON.parse(txt); } catch { return { ok: false, reason: "notjson" }; }
  if (!j || j.app !== "launchbuilder") return { ok: false, reason: "other" };
  return { ok: true, info: j };
}
export const SERVER_HELP = {
  unreachable: "Can't reach this address at all. Open it in a new tab — if the website itself doesn't load, the domain isn't pointing to your hosting yet (or the address has a typo).",
  blocked: "The website loads, but lb-server.php didn't answer. Most likely the file isn't uploaded there (the site shows its 404 page). Upload the latest dist folder contents to that website's folder.",
  missing: "lb-server.php is not on this website (404). Upload the latest dist folder contents — it includes lb-server.php — into this website's folder (public_html, or the subdomain's folder).",
  nophp: "The file is there but PHP isn't running — the server shows the code instead of running it. This needs Hostinger web hosting (not the Website Builder plan).",
  notjson: "Something answered, but it isn't the builder's server file. Make sure the file at this address is the latest lb-server.php.",
  other: "Something answered, but it isn't the builder's server file. Upload the latest lb-server.php.",
};

/* automatic subdomain for a published site: <slug>.<sites domain> */
export const subUrl = (integ, slug) => (integ && integ.server && integ.server.sitesDomain && slug ? `https://${slug}.${integ.server.sitesDomain}/` : "");

/* ==================== Tracking pixels (Meta, Google) — account-wide defaults ==================== */
export const PIXEL_OK = (v) => /^[A-Za-z0-9_-]{3,40}$/.test(v || "");
export const pixelsFor = (integ, project) => {
  const px = integ && integ.pixels; if (!px || px.off) return null;
  if (px.scope === "some" && !(px.ids || []).includes(project && project.id)) return null;
  const o = {}; ["meta", "ga4", "gtm", "ads", "adsLabel"].forEach((k) => { if (px[k] && (k === "adsLabel" || PIXEL_OK(px[k]))) o[k] = px[k].trim(); });
  return Object.keys(o).length ? o : null;
};

/* ==================== My templates (saved from your own websites / landing pages) ==================== */
const MT = (email) => "lb_mytpl_" + email;
export const loadMyTpl = (email) => { try { return JSON.parse(localStorage.getItem(MT(email)) || "[]"); } catch { return []; } };
export const saveMyTpl = (email, list) => { try { localStorage.setItem(MT(email), JSON.stringify(list)); } catch { window.lbFull("Browser storage is full — delete an old template first."); } };
/* turn a saved template into the same shape as the built-in ones */
export const asTemplate = (m) => ({ key: "my_" + m.id, mine: true, id: m.id, type: m.type, cat: "My templates", name: m.name, note: m.note || (m.type === "website" ? `${m.pages.length} pages · saved by you` : "Saved by you"), accent: "#f5b301",
  make: () => m.pages.map((x) => pg(x.name, x.file, x.html)) });

/* ==================== Lead pipelines (several boards, each fed by chosen forms) ==================== */
export const PIPE_COLORS = ["#3b82f6", "#f97316", "#06b6d4", "#a855f7", "#ec4899", "#22c55e", "#eab308", "#94a3b8"];
export const defaultPipe = () => ({ id: "default", name: "Sales Pipeline", def: true, forms: [], stages: [
  { id: "new", name: "New", c: "#3b82f6" }, { id: "contacted", name: "Contacted", c: "#f97316" }, { id: "qualified", name: "Qualified", c: "#06b6d4" },
  { id: "followup", name: "Follow-up", c: "#eab308" }, { id: "won", name: "Won", c: "#22c55e" }, { id: "lost", name: "Lost", c: "#94a3b8" }], fuAdded: true });
const PIPEK = (email) => "lb_pipes_" + email;
/* every pipeline gets a "Follow-up" stage once (before Won) — if you delete it, it stays deleted */
const addFollowStage = (p) => {
  if (p.fuAdded) return p;
  if (p.stages.some((x) => /follow/i.test(x.name))) return { ...p, fuAdded: true };
  const st = [...p.stages], w = st.findIndex((x) => /won|closed|converted/i.test(x.name)), at = w >= 0 ? w : Math.max(0, st.length - 1);
  st.splice(at, 0, { id: p.def && !st.some((x) => x.id === "followup") ? "followup" : "s" + uid(), name: "Follow-up", c: "#eab308" });
  return { ...p, stages: st, fuAdded: true };
};
export const loadPipes = (email) => {
  try {
    const l = JSON.parse(localStorage.getItem(PIPEK(email)) || "[]"); if (!l.length) return [defaultPipe()];
    const m = l.map(addFollowStage); if (m.some((p, i) => p !== l[i])) localStorage.setItem(PIPEK(email), JSON.stringify(m));
    return m;
  } catch { return [defaultPipe()]; }
};

/* follow-ups on leads: l.fu = { at, note }, finished ones go to l.fuLog */
const DAYMS = 864e5;
export const fuState = (l, now = Date.now()) => {
  if (!l.fu || !l.fu.at) return null;
  const end = new Date(now); end.setHours(23, 59, 59, 999);
  return l.fu.at < now ? "overdue" : l.fu.at <= end.getTime() ? "today" : "upcoming";
};
export const fuDue = (leads, now = Date.now()) => leads.filter((l) => { const s = fuState(l, now); return s === "overdue" || s === "today"; }).length;
export const fuLabel = (at, now = Date.now()) => {
  const d = new Date(at), t = d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  const day0 = new Date(now); day0.setHours(0, 0, 0, 0); const diff = Math.floor((new Date(at).setHours(0, 0, 0, 0) - day0) / DAYMS);
  return diff === 0 ? "Today " + t : diff === 1 ? "Tomorrow " + t : diff === -1 ? "Yesterday " + t : d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }) + " " + t;
};
export const FU_QUICK = [["In 1 hour", () => Date.now() + 36e5], ["Today 6 PM", () => { const d = new Date(); d.setHours(18, 0, 0, 0); return d < Date.now() ? Date.now() + 36e5 : d.getTime(); }], ["Tomorrow 11 AM", () => { const d = new Date(Date.now() + DAYMS); d.setHours(11, 0, 0, 0); return d.getTime(); }], ["In 3 days", () => { const d = new Date(Date.now() + 3 * DAYMS); d.setHours(11, 0, 0, 0); return d.getTime(); }], ["Next week", () => { const d = new Date(Date.now() + 7 * DAYMS); d.setHours(11, 0, 0, 0); return d.getTime(); }]];
export const toLocalInput = (ts) => { const d = new Date(ts - new Date(ts).getTimezoneOffset() * 6e4); return d.toISOString().slice(0, 16); };
export const savePipes = (email, list) => localStorage.setItem(PIPEK(email), JSON.stringify(list));

/* ==================== Template library — real pages, loaded only when previewed or used ==================== */
export const FILE_TEMPLATES = [
  {"key": "f-celestia-astrology", "file": "templates/celestia-astrology.html", "thumb": "templates/thumbs/celestia-astrology.webp", "name": "Celestia Astrology", "type": "website", "cat": "Astrology & spiritual", "note": "Astrology website — horoscopes, kundli, tarot and expert astrologers", "accent": "#c9a227"},
  {"key": "f-vitacare-clinic", "file": "templates/vitacare-clinic.html", "thumb": "templates/thumbs/vitacare-clinic.webp", "name": "VitaCare Clinic", "type": "website", "cat": "Health & wellness", "note": "Multi-specialty clinic website with doctors, services and appointments", "accent": "#e11d48"},
  {"key": "f-prana-flow-yoga", "file": "templates/prana-flow-yoga.html", "thumb": "templates/thumbs/prana-flow-yoga.webp", "name": "Prana Flow Yoga", "type": "website", "cat": "Health & wellness", "note": "Yoga studio website — classes, retreats, schedule and teacher training", "accent": "#c2410c"},
  {"key": "f-aurum-estates", "file": "templates/aurum-estates.html", "thumb": "templates/thumbs/aurum-estates.webp", "name": "Aurum Estates", "type": "website", "cat": "Real estate", "note": "Luxury real estate website with property search and listings", "accent": "#c9a227"},
  {"key": "f-business-growth-masterclass", "file": "templates/business-growth-masterclass.html", "thumb": "templates/thumbs/business-growth-masterclass.webp", "name": "Business Growth Masterclass", "type": "landing", "cat": "Courses & webinars", "note": "3-day paid masterclass with agenda, bonuses, trainer and FAQ", "accent": "#ffd700"},
  {"key": "f-coaching-funnel", "file": "templates/coaching-funnel.html", "thumb": "templates/thumbs/coaching-funnel.webp", "name": "Done-For-You Coaching System", "type": "landing", "cat": "Courses & webinars", "note": "₹99 coaching workshop funnel with video, schedule and offer bar", "accent": "#f5b301"},
  {"key": "f-scaleflow-ai-masterclass", "file": "templates/scaleflow-ai-masterclass.html", "thumb": "templates/thumbs/scaleflow-ai-masterclass.webp", "name": "ScaleFlow AI Masterclass", "type": "landing", "cat": "Courses & webinars", "note": "₹199 3-day automation masterclass with stats and sticky offer", "accent": "#8b5cf6"},
  {"key": "f-ai-agent-summit", "file": "templates/ai-agent-summit.html", "thumb": "templates/thumbs/ai-agent-summit.webp", "name": "AI Agent Summit", "type": "landing", "cat": "Courses & webinars", "note": "Free 4-hour live summit with before/after and sticky CTA", "accent": "#0084ff"},
  {"key": "f-whatsapp-se-vyapar", "file": "templates/whatsapp-se-vyapar.html", "thumb": "templates/thumbs/whatsapp-se-vyapar.webp", "name": "WhatsApp Se Vyapar", "type": "landing", "cat": "Agencies & marketing", "note": "WhatsApp automation webinar with steps, features and sign-up form", "accent": "#00e676"},
  {"key": "f-ai-video-editor-masterclass", "file": "templates/ai-video-editor-masterclass.html", "thumb": "templates/thumbs/ai-video-editor-masterclass.webp", "name": "AI Video Editor Masterclass", "type": "landing", "cat": "Courses & webinars", "note": "Free live masterclass with registration form", "accent": "#d4a843"},
  {"key": "f-astrology-workshop", "file": "templates/astrology-workshop.html", "thumb": "templates/thumbs/astrology-workshop.webp", "name": "Astrology Workshop", "type": "landing", "cat": "Courses & webinars", "note": "Live workshop — understand your birth chart", "accent": "#e3b448"},
  {"key": "f-landingcraft-webinar", "file": "templates/landingcraft-webinar.html", "thumb": "templates/thumbs/landingcraft-webinar.webp", "name": "LandingCraft AI Webinar", "type": "landing", "cat": "Courses & webinars", "note": "Webinar registration with agenda and countdown", "accent": "#7c3aed"},
  {"key": "f-marketian-meta-ads", "file": "templates/marketian-meta-ads.html", "thumb": "templates/thumbs/marketian-meta-ads.webp", "name": "Marketian — Meta Ads Masterclass", "type": "landing", "cat": "Courses & webinars", "note": "Course bundle sales page with offer pricing", "accent": "#6e9bff"},
  {"key": "f-yoga-workshop", "file": "templates/yoga-workshop.html", "thumb": "templates/thumbs/yoga-workshop.webp", "name": "Yoga Workshop", "type": "landing", "cat": "Health & wellness", "note": "Calm workshop page with booking form", "accent": "#c07a5b"},
  {"key": "f-kashmir-journeys", "file": "templates/kashmir-journeys.html", "thumb": "templates/thumbs/kashmir-journeys.webp", "name": "Kashmir Journeys", "type": "website", "cat": "Travel & hotels", "note": "Travel agency — tours, packages and enquiries", "accent": "#c9a96e"},
  {"key": "f-grand-luxe-hotel", "file": "templates/grand-luxe-hotel.html", "thumb": "templates/thumbs/grand-luxe-hotel.webp", "name": "The Grand Luxe", "type": "website", "cat": "Travel & hotels", "note": "Luxury hotel — rooms, dining and bookings", "accent": "#c9a84c"},
  {"key": "f-securelife-insurance", "file": "templates/securelife-insurance.html", "thumb": "templates/thumbs/securelife-insurance.webp", "name": "SecureLife Insurance", "type": "website", "cat": "Finance & insurance", "note": "Insurance plans, quotes and trust sections", "accent": "#0ea5e9"},
  {"key": "f-vireo-digital", "file": "templates/vireo-digital.html", "thumb": "templates/thumbs/vireo-digital.webp", "name": "Vireo Digital", "type": "website", "cat": "Agencies & marketing", "note": "Digital marketing agency with services and results", "accent": "#22c55e"},
  {"key": "f-leadpipeline", "file": "templates/leadpipeline.html", "thumb": "templates/thumbs/leadpipeline.webp", "name": "LeadPipeline", "type": "website", "cat": "Agencies & marketing", "note": "WhatsApp marketing platform — features and pricing", "accent": "#ff6b6b"},
  {"key": "f-prosell-hub", "file": "templates/prosell-hub.html", "thumb": "templates/thumbs/prosell-hub.webp", "name": "ProSell Hub", "type": "website", "cat": "Agencies & marketing", "note": "Communication agency — services and portfolio", "accent": "#16a34a"},
  {"key": "f-zenflow-yoga", "file": "templates/zenflow-yoga.html", "thumb": "templates/thumbs/zenflow-yoga.webp", "name": "ZenFlow Yoga Center", "type": "website", "cat": "Health & wellness", "note": "Yoga studio — classes, teachers and schedule", "accent": "#2a9d8f"},
  {"key": "f-basera-real-estate", "file": "templates/basera-real-estate.html", "thumb": "templates/thumbs/basera-real-estate.webp", "name": "Basera Real Estate", "type": "website", "cat": "Real estate", "note": "Property portal — listings, search and enquiries", "accent": "#ffd394"},
  {"key": "f-brew-and-co", "file": "templates/brew-and-co.html", "thumb": "templates/thumbs/brew-and-co.webp", "name": "Brew & Co. Café", "type": "website", "cat": "Food & cafés", "note": "Premium café — menu, story and reservations", "accent": "#d4a574"},
  {"key": "f-prince-public-school", "file": "templates/prince-public-school.html", "thumb": "templates/thumbs/prince-public-school.webp", "name": "Prince Public School", "type": "website", "cat": "Education", "note": "School website — academics, admissions and campus", "accent": "#d4a843"},
  {"key": "f-velocita-cars", "file": "templates/velocita-cars.html", "thumb": "templates/thumbs/velocita-cars.webp", "name": "Velocita Cars", "type": "website", "cat": "Automotive", "note": "Car showroom — models, features and test drives", "accent": "#c9a84c"}
];
export const tplUrl = (t) => (import.meta.env.BASE_URL || "/") + t.file;
/* v193: SITE templates — added by the super admin (Templates → Import template), shown in every account.
   They work like the built-in ones: their page and picture are served by lb-server.php. */
let SITE_T = [], HID_T = [];
try { SITE_T = JSON.parse(localStorage.getItem("lb_gtpl_cache") || "[]") || []; HID_T = JSON.parse(localStorage.getItem("lb_gtpl_hid") || "[]") || []; } catch { SITE_T = []; HID_T = []; }
export const siteTemplates = () => SITE_T;
export const hiddenTemplates = () => HID_T;
export const shownFileTemplates = () => FILE_TEMPLATES.filter((t) => !HID_T.includes(t.key));
export const allFileTemplates = () => [...SITE_T, ...FILE_TEMPLATES];
const setSiteT = (l, hid) => { SITE_T = Array.isArray(l) ? l : []; if (Array.isArray(hid)) HID_T = hid; try { localStorage.setItem("lb_gtpl_cache", JSON.stringify(SITE_T)); localStorage.setItem("lb_gtpl_hid", JSON.stringify(HID_T)); } catch { /* full */ } window.dispatchEvent(new CustomEvent("lb-gtpl")); };
export const loadSiteTemplates = async () => { try { const r = await fetch(defaultServerUrl() + "?action=gtpl_list", { cache: "no-store" }); const j = await r.json(); if (j && j.ok) setSiteT(j.list, j.hidden || []); } catch { /* offline: keep the last list */ } return SITE_T; };
export const siteTplSave = async (o) => { const j = await phpCall(acctSrv(), { action: "gtpl_save", ...o }); setSiteT(j.list); return j.template; };
export const siteTplHide = async (key, show = false, all = false) => { const j = await phpCall(acctSrv(), { action: "gtpl_hide", tkey: key, show, all }); setSiteT(j.list, j.hidden); };
export const siteTplDel = async (key) => { const j = await phpCall(acctSrv(), { action: "gtpl_del", tkey: key }); setSiteT(j.list); };
export const loadTemplateHtml = async (t) => {
  const r = await fetch(tplUrl(t), { cache: "force-cache" });
  if (!r.ok) throw new Error("Couldn't load the template (" + r.status + "). Check that the templates folder was uploaded.");
  return r.text();
};

/* v160: WhatsApp Web in ONE small window docked at the right side of your screen (WhatsApp doesn't allow itself inside other websites,
   so a separate window is the closest). Every WhatsApp button in Crecapo opens the chat there; phones open the WhatsApp app as usual. */
export const waMode = () => { try { return localStorage.getItem("lb_wa_mode") || "popup"; } catch { return "popup"; } };
export const setWaMode = (m) => { try { localStorage.setItem("lb_wa_mode", m); } catch { /* */ } };
const isPhone = () => /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");
let waWin = null;
export function openWhatsApp(href = "") {
  let phone = "", text = "";
  try { const u = new URL(href || "https://wa.me/"); phone = u.pathname.replace(/\D/g, ""); text = u.searchParams.get("text") || ""; } catch { /* */ }
  /* v166: inside the Crecapo desktop app → WhatsApp opens in the app's own WhatsApp window (logged in once, stays logged in) */
  if (window.waBridge && window.waBridge.isDesktop) {
    let d = phone; if (d.length === 10) d = "91" + d; else if (d.length === 11 && d[0] === "0") d = "91" + d.slice(1);
    let me = ""; try { me = JSON.parse(localStorage.getItem("lb_session") || "{}").email || ""; } catch { /* */ }
    window.waBridge.openWhatsApp(me || "default", d, text).then((r) => { if (r && !r.ok) alert(r.error || "Could not open WhatsApp."); }).catch(() => {});
    return;
  }
  if (isPhone() || waMode() === "app") { window.open(href || "https://wa.me/", "_blank", "noopener"); return; }
  const url = phone ? `https://web.whatsapp.com/send?phone=${phone}${text ? "&text=" + encodeURIComponent(text) : ""}` : "https://web.whatsapp.com/";
  if (waMode() === "tab") { window.open(url, "lb_whatsapp_tab"); return; }
  /* v174: the WhatsApp window is placed exactly over Crecapo's page area — right of the menu, under Chrome's address bar —
     so it looks like WhatsApp is open inside the tool (the menu stays visible on the left) */
  const sb = document.querySelector(".sb3"), sbW = sb ? Math.round(sb.getBoundingClientRect().width) : 0;
  const bx = Math.max(0, Math.round(((window.outerWidth || 0) - (window.innerWidth || 0)) / 2)), bar = Math.max(0, (window.outerHeight || 0) - (window.innerHeight || 0) - bx);
  const over = sbW > 0 && window.innerWidth - sbW >= 640;
  const W = over ? window.innerWidth - sbW : Math.min(560, Math.max(420, Math.round(screen.availWidth * 0.32)));
  const H = over ? Math.max(480, window.innerHeight - 64) : Math.min(screen.availHeight - 40, 900);
  const left = over ? (window.screenX || 0) + bx + sbW : Math.max(0, (window.screenX || 0) + (window.outerWidth || screen.availWidth) - W - 12);
  const top = over ? (window.screenY || 0) + bar : Math.max(0, (window.screenY || 0) + 60);
  /* the same window is reused: a new chat replaces the open one (no pile of tabs) */
  if (!phone && waWin && !waWin.closed) { waWin.focus(); return; }
  waWin = window.open(url, "lb_whatsapp", `popup=yes,width=${W},height=${H},left=${left},top=${top}`);
  if (waWin) try { waWin.focus(); } catch { /* */ }
  else window.open(url, "_blank");   /* pop-ups blocked → a normal tab */
}

/* v162: courses for learners — public calls (no login) and owner calls */
export async function learnCall(action, o = {}) {
  const r = await fetch(defaultServerUrl(), { method: "POST", keepalive: action === "learn_prog", body: JSON.stringify({ action, ...o }) });
  const j = await r.json().catch(() => ({})); if (!j.ok) { const e = new Error(j.error || "Something went wrong"); e.code = j.error; throw e; } return j;
}
export const coursePub = (course) => phpCall(acctSrv(), { action: "course_pub", course });
export const courseUnpub = (cid) => phpCall(acctSrv(), { action: "course_unpub", cid });
export const geoPlaces = (places) => phpCall(acctSrv(), { action: "geo_places", places }).then((r) => ({ places: r.places || {}, more: !!r.more, err: !!r.err }));
export const courseLearners = (cids) => phpCall(acctSrv(), { action: "course_learners", cids }).then((r) => r.learners || {});
export const courseLink = (cid) => `${location.origin}${appPath().replace(/[^/]*$/, "")}#/learn/${cid}`;
export const certLink = (cid, cert) => `${location.origin}${appPath().replace(/[^/]*$/, "")}#/cert/${cid}/${cert}`;
/* the YouTube player API (loaded once, only where videos are tracked) */
let _yt = null;
export const ytApi = () => _yt || (_yt = new Promise((res, rej) => {
  if (window.YT && window.YT.Player) return res(window.YT);
  const prev = window.onYouTubeIframeAPIReady; window.onYouTubeIframeAPIReady = () => { if (prev) prev(); res(window.YT); };
  const s = document.createElement("script"); s.src = "https://www.youtube.com/iframe_api"; s.onerror = () => { _yt = null; rej(new Error("YouTube couldn't load")); }; document.head.appendChild(s);
}));
