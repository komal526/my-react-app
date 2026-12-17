// v210 — shared bits for the WhatsApp Business pages: server calls, a tiny QR code maker, formatting helpers
import { phpCall, acctSrv } from "../lib.js";

export const wb = (action, o = {}) => phpCall(acctSrv(), { action: "wb_" + action, ...o });

/* ---------- phone / time ---------- */
export const fmtPhone = (p) => { const s = String(p || ""); if (s.startsWith("91") && s.length === 12) return "+91 " + s.slice(2, 7) + " " + s.slice(7); return s ? "+" + s : ""; };
export const initials = (n, p) => { const w = String(n || "").trim().split(/\s+/).filter(Boolean); return w.length ? (w[0][0] + (w[1] ? w[1][0] : "")).toUpperCase() : String(p || "").slice(-2); };
const COLORS = ["#25d366", "#128c7e", "#34b7f1", "#7f66ff", "#ff7a59", "#f5a623", "#e0457b", "#00a884", "#5b8def", "#c056e0"];
export const colorOf = (p) => { let h = 0; for (const ch of String(p)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return COLORS[h % COLORS.length]; };
export const hhmm = (ts) => new Date(ts).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
export const listTime = (ts) => {
  if (!ts) return ""; const d = new Date(ts), now = new Date(), y = new Date(now); y.setDate(now.getDate() - 1);
  if (d.toDateString() === now.toDateString()) return hhmm(ts);
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  if (now - d < 6 * 864e5) return d.toLocaleDateString([], { weekday: "short" });
  return d.toLocaleDateString([], { day: "numeric", month: "short" });
};
export const dayLabel = (ts) => { const d = new Date(ts), now = new Date(), y = new Date(now); y.setDate(now.getDate() - 1); if (d.toDateString() === now.toDateString()) return "Today"; if (d.toDateString() === y.toDateString()) return "Yesterday"; return d.toLocaleDateString([], { day: "numeric", month: "long", year: d.getFullYear() === now.getFullYear() ? undefined : "numeric" }); };
export const windowLeft = (lastIn) => { const left = 24 * 3600e3 - (Date.now() - (lastIn || 0)); return lastIn && left > 0 ? left : 0; };
export const fmtLeft = (ms) => { const h = Math.floor(ms / 3600e3), m = Math.floor((ms % 3600e3) / 60e3); return h ? `${h}h ${m}m` : `${m}m`; };
export const k = (n) => (n >= 1e5 ? (n / 1e3).toFixed(0) + "K" : n >= 1e4 ? (n / 1e3).toFixed(1) + "K" : String(n || 0));
export const QUALITY = { GREEN: ["High", "ok"], YELLOW: ["Medium", "warn"], RED: ["Low", "bad"], UNKNOWN: ["Not rated yet", "mut"] };
export const LIMITS = { TIER_50: "50 / 24h", TIER_250: "250 / 24h", TIER_1K: "1K / 24h", TIER_2K: "2K / 24h", TIER_10K: "10K / 24h", TIER_100K: "100K / 24h", TIER_UNLIMITED: "Unlimited" };

/* ---------- templates ---------- */
export const tplBody = (t) => { const b = (t.components || []).find((c) => String(c.type).toUpperCase() === "BODY"); return b ? b.text || (t.cat === "AUTHENTICATION" ? "{{1}} is your verification code. For your security, do not share this code." : "") : ""; };
export const tplPart = (t, type) => (t.components || []).find((c) => String(c.type).toUpperCase() === type) || null;
export const varCount = (s) => { const m = String(s || "").match(/\{\{(\d+)\}\}/g); return m ? Math.max(...m.map((x) => +x.replace(/\D/g, ""))) : 0; };
export const fillVars = (s, vals) => String(s || "").replace(/\{\{(\d+)\}\}/g, (m, i) => (vals[+i - 1] !== undefined && vals[+i - 1] !== "" ? vals[+i - 1] : m));
export const REASONS = {
  INVALID_FORMAT: "The template format is wrong — check variables ({{1}} in order, not at the very start or end) and the sample values.",
  INCORRECT_CATEGORY: "Meta thinks the category is wrong — e.g. an offer must be Marketing, not Utility.",
  ABUSIVE_CONTENT: "Meta found words it doesn't allow.",
  SCAM: "Meta thought it looks like a scam — avoid shortened links and big promises.",
  TAG_CONTENT_MISMATCH: "The text doesn't match the chosen category or language.",
  PROMOTIONAL: "It is promotional — use the Marketing category.",
};
export const STATUS_PILL = { APPROVED: ["Approved", "ok"], PENDING: ["Pending", "warn"], IN_APPEAL: ["In appeal", "warn"], REJECTED: ["Rejected", "bad"], PAUSED: ["Paused", "warn"], DISABLED: ["Disabled", "bad"], DRAFT: ["Draft", "mut"], DELETED: ["Deleted", "mut"] };
export const LANGS = [["en", "English"], ["en_US", "English (US)"], ["en_GB", "English (UK)"], ["hi", "Hindi"], ["pa", "Punjabi"], ["bn", "Bengali"], ["gu", "Gujarati"], ["mr", "Marathi"], ["ta", "Tamil"], ["te", "Telugu"], ["kn", "Kannada"], ["ml", "Malayalam"], ["ur", "Urdu"], ["ar", "Arabic"], ["es", "Spanish"], ["fr", "French"], ["de", "German"]];
export const langName = (c) => (LANGS.find((l) => l[0] === c) || [c, c])[1];

/* read a picked file as base64 (without the data: prefix) */
export const fileB64 = (f) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).replace(/^data:[^,]*,/, "")); r.onerror = rej; r.readAsDataURL(f); });

/* media of a message → a blob URL (cached), loaded from the server which fetches it from Meta */
const mediaCache = new Map();
export function mediaUrl(md) {
  const key = md.local || md.id; if (mediaCache.has(key)) return mediaCache.get(key);
  const pr = wb("media", md.local ? { local: md.local } : { id: md.id }).then((r) => { const bin = atob(r.b64), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return URL.createObjectURL(new Blob([a], { type: r.mime || "application/octet-stream" })); });
  pr.catch(() => mediaCache.delete(key)); mediaCache.set(key, pr); return pr;
}

/* ---------- QR code (byte mode, error correction M) — for "Scan to chat" ---------- */
const ECC = [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26];
const BLK = [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16];
const rawMods = (v) => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; } return r; };
const dataCw = (v) => Math.floor(rawMods(v) / 8) - ECC[v] * BLK[v];
const gmul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((y >>> i) & 1) * x; } return z & 0xff; };
const rsDiv = (deg) => { const r = new Array(deg).fill(0); r[deg - 1] = 1; let root = 1; for (let i = 0; i < deg; i++) { for (let j = 0; j < deg; j++) { r[j] = gmul(r[j], root); if (j + 1 < deg) r[j] ^= r[j + 1]; } root = gmul(root, 2); } return r; };
const rsRem = (data, div) => { const r = div.map(() => 0); for (const b of data) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= gmul(c, f); }); } return r; };
export function qrMatrix(text) {
  const bytes = Array.from(new TextEncoder().encode(text));
  let ver = 1; for (; ver <= 20; ver++) if (4 + (ver < 10 ? 8 : 16) + bytes.length * 8 <= dataCw(ver) * 8) break;
  if (ver > 20) throw new Error("Text too long for a QR code");
  const bits = []; const put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1); };
  put(4, 4); put(bytes.length, ver < 10 ? 8 : 16); bytes.forEach((b) => put(b, 8));
  const cap = dataCw(ver) * 8; put(0, Math.min(4, cap - bits.length)); put(0, (8 - (bits.length % 8)) % 8);
  for (let p = 0xec; bits.length < cap; p ^= 0xec ^ 0x11) put(p, 8);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(""), 2));
  /* error correction blocks, interleaved */
  const nb = BLK[ver], el = ECC[ver], raw = Math.floor(rawMods(ver) / 8), nShort = nb - (raw % nb), sLen = Math.floor(raw / nb), div = rsDiv(el), blocks = [];
  for (let i = 0, kk = 0; i < nb; i++) { const dat = data.slice(kk, kk + sLen - el + (i < nShort ? 0 : 1)); kk += dat.length; const ec = rsRem(dat, div); if (i < nShort) dat.push(0); blocks.push(dat.concat(ec)); }
  const cw = []; for (let i = 0; i < blocks[0].length; i++) blocks.forEach((b, j) => { if (i !== sLen - el || j >= nShort) cw.push(b[i]); });
  const size = ver * 4 + 17, M = Array.from({ length: size }, () => new Array(size).fill(false)), F = Array.from({ length: size }, () => new Array(size).fill(false));
  const set = (x, y, d) => { M[y][x] = d; F[y][x] = true; };
  for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  const finder = (x, y) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)), xx = x + dx, yy = y + dy; if (xx >= 0 && xx < size && yy >= 0 && yy < size) set(xx, yy, d !== 2 && d !== 4); } };
  finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
  if (ver > 1) { const na = Math.floor(ver / 7) + 2, step = Math.ceil((ver * 4 + 4) / (na * 2 - 2)) * 2, pos = [6]; for (let p = size - 7; pos.length < na; p -= step) pos.splice(1, 0, p);
    pos.forEach((a, i) => pos.forEach((b, j) => { if ((i === 0 && j === 0) || (i === 0 && j === na - 1) || (i === na - 1 && j === 0)) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(a + dx, b + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); })); }
  const fmt = (mask) => { const dd = (0 << 3) | mask; let r = dd; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); const b = ((dd << 10) | r) ^ 0x5412, g = (i) => ((b >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) set(8, i, g(i)); set(8, 7, g(6)); set(8, 8, g(7)); set(7, 8, g(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, g(i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, g(i)); for (let i = 8; i < 15; i++) set(8, size - 15 + i, g(i)); set(8, size - 8, true); };
  fmt(0);
  if (ver >= 7) { let r = ver; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25); const b = (ver << 12) | r; for (let i = 0; i < 18; i++) { const bit = ((b >>> i) & 1) === 1, a = size - 11 + (i % 3), c = Math.floor(i / 3); set(a, c, bit); set(c, a, bit); } }
  let i = 0; for (let right = size - 1; right >= 1; right -= 2) { if (right === 6) right = 5; for (let v = 0; v < size; v++) for (let j = 0; j < 2; j++) { const x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - v : v; if (!F[y][x] && i < cw.length * 8) { M[y][x] = ((cw[i >>> 3] >>> (7 - (i & 7))) & 1) === 1; i++; } } }
  const inv = (m, x, y) => [(x + y) % 2 === 0, y % 2 === 0, x % 3 === 0, (x + y) % 3 === 0, (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, ((x * y) % 2) + ((x * y) % 3) === 0, (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (((x + y) % 2) + ((x * y) % 3)) % 2 === 0][m];
  const apply = (m) => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!F[y][x] && inv(m, x, y)) M[y][x] = !M[y][x]; };
  const score = () => { let s = 0, dark = 0; for (let y = 0; y < size; y++) { let run = 1, runC = 1; for (let x = 0; x < size; x++) { if (M[y][x]) dark++; if (x) { if (M[y][x] === M[y][x - 1]) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else run = 1; if (M[x][y] === M[x - 1][y]) { runC++; if (runC === 5) s += 3; else if (runC > 5) s++; } else runC = 1; } if (x && y && M[y][x] === M[y][x - 1] && M[y][x] === M[y - 1][x] && M[y][x] === M[y - 1][x - 1]) s += 3; } } return s + Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10; };
  let best = 0, bs = Infinity; for (let m = 0; m < 8; m++) { apply(m); fmt(m); const sc = score(); if (sc < bs) { bs = sc; best = m; } apply(m); }
  apply(best); fmt(best);
  return M;
}
export function qrSvgPath(text) { const M = qrMatrix(text); let d = ""; M.forEach((row, y) => row.forEach((on, x) => { if (on) d += `M${x + 4} ${y + 4}h1v1h-1z`; })); return { d, n: M.length + 8 }; }

/* ===== v244: lead score 1–10 (1-3 cold · 4-7 warm · 8-10 hot) — the same rule runs on the server ===== */
/* v248: what a CUSTOMER message means for buying (the server uses the same words) */
const NO_RE = /not interested|no thanks|no thank you|don'?t (message|text|call|send)|stop sending|too (costly|expensive)|very expensive|already (bought|purchased|have one|done)|nahi chahiye|nahin chahiye|nhi chahiye|mat bhejo|interest nahi|mehnga|नहीं चाहिए|मत भेजो|महंगा|रुचि नहीं/i;
const BUY_RE = /\b(price|pricing|prices|cost|costs|rate|rates|fee|fees|charges?|demo|buy|purchase|book|booking|order|register|registration|enrol+|enroll|join|payment|pay|upi|invoice|quotation|quote|discount|offer|package|how much|interested|details|brochure|call me|send link|seats?)\b|kitna|kitne|kitni|kab se|chahiye|lena hai|lena h|le lunga|le lungi|batao|bataiye|bhejo|कितना|कितने|कितनी|कीमत|दाम|फीस|चाहिए|बुक|खरीद|लेना है|जानकारी|डिटेल/i;
export const intentOf = (t) => { const x = String(t || "").toLowerCase(); if (!x.trim()) return ""; return NO_RE.test(x) ? "no" : BUY_RE.test(x) ? "buy" : ""; };
export const n2t = (n) => (n >= 8 ? "hot" : n >= 4 ? "warm" : n >= 1 ? "cold" : "");
/* lead score 1–10 (1-3 cold · 4-7 warm · 8-10 hot). An AI / team score from the last 14 days wins; otherwise this rule:
   1 to start · +3 wrote today / +2 this week / +1 in the last 2 weeks · +1 wrote 2+ times, +1 wrote 5+ times ·
   +3 asked about price / demo / booking (last 7 days) · +1 shared name or need, +1 email · +1 asked for a person ·
   −3 said "not interested / too costly" (newer than any buying question) */
export const scoreOf = (c, now = Date.now()) => {
  if (!c) return { n: 0, t: "", why: "", by: "" };
  if (c.opt === "out") return { n: 1, t: "cold", why: "Opted out (sent STOP)", by: "rule" };
  if (c.tempT && c.tempT * 1000 > now - 14 * 864e5 && (c.sc || c.temp)) { const n = c.sc || { hot: 9, warm: 5, cold: 2 }[c.temp] || 0; return { n, t: n2t(n), why: c.tempWhy || "", by: c.tempBy || "ai" }; }
  if (c.done) return { n: 10, t: "hot", why: "Converted — marked Done", by: "rule" };
  if (!c.lastIn) return c.cnt ? { n: 1, t: "cold", why: "Never wrote to you", by: "rule" } : { n: 0, t: "", why: "No messages yet", by: "rule" };
  const D = 864e5; let n = 1; const why = []; const age = now - c.lastIn;
  if (age < D) { n += 3; why.push("wrote today"); } else if (age < 3 * D) { n += 2; why.push("wrote this week"); } else if (age < 14 * D) n += 1; else why.push("quiet for " + Math.floor(age / D) + " days");
  const inN = c.inN != null ? +c.inN : Math.ceil((+c.cnt || 0) / 2);
  if (inN >= 2) n++; if (inN >= 5) { n++; why.push("many messages"); }
  let intT = +c.intT || 0, negT = +c.negT || 0;
  if (!intT && c.dir === "in" && intentOf(c.last) === "buy") intT = +c.lastIn;
  if (!negT && c.dir === "in" && intentOf(c.last) === "no") negT = +c.lastIn;
  if (negT && negT >= intT && now - negT < 14 * D) { n -= 3; why.push("said not interested"); }
  else if (intT && now - intT < 7 * D) { n += 3; why.push("asked about price / buying"); }
  if (c.lead && (c.lead.name || c.lead.need)) { n++; why.push("shared details"); }
  if (c.lead && c.lead.email) n++;
  if (c.hand) { n++; why.push("asked for a person"); }
  n = Math.max(1, Math.min(10, n));
  return { n, t: n2t(n), why: why.length ? why.join(", ").replace(/^./, (x) => x.toUpperCase()) : "From activity", by: "rule" };
};
export const TEMP_L = { hot: "Hot", warm: "Warm", cold: "Cold" };

/* ===== v244: groups for campaigns / plans ===== */
export const myEmail = () => { try { return JSON.parse(localStorage.getItem("lb_session") || "{}").email || ""; } catch { return ""; } };
/* Lead Finder groups (saved in Lead Finder → Groups) */
export const lfGroups = () => { try { const v = JSON.parse(localStorage.getItem("lb_lf_" + myEmail()) || "{}"); return Array.isArray(v.groups) ? v.groups : []; } catch { return []; } };
export const lfMobile = (ph) => { let d = String(ph || "").replace(/\D/g, ""); if (d.length === 12 && d.startsWith("91")) d = d.slice(2); if (d.length === 11 && d[0] === "0") d = d.slice(1); return /^[6-9]\d{9}$/.test(d) ? d : ""; };
/* which leads are in a pipeline, and in which stage — the same rules as Leads → Pipeline */
export const pipeLeads = (pipes, pipe, leads) => {
  const otherPipes = new Set(pipes.filter((p) => !p.def).map((p) => p.id)), claimed = new Set(pipes.filter((p) => !p.def).flatMap((p) => p.forms || []));
  const inPipe = (l) => { if (l.pipe) return l.pipe === pipe.id || (pipe.def && !otherPipes.has(l.pipe) && !pipes.some((p) => p.id === l.pipe)); if (pipe.forms && pipe.forms.length) return pipe.forms.includes(l.form); return !!pipe.def && !claimed.has(l.form); };
  const stageOf = (l) => { const s = (l.pst || {})[pipe.id] || (pipe.def ? l.status : ""); return pipe.stages.some((x) => x.id === s) ? s : pipe.stages[0].id; };
  return leads.filter(inPipe).map((l) => ({ l, stage: stageOf(l) }));
};

/* v245: open WhatsApp → Follow-ups → Lead scores (the ranked table) */
export const openLeadScores = (go) => { try { sessionStorage.setItem("lb_fu_tab", "scores"); } catch { /* */ } go("follow-ups"); };

/* v246: Meta's error codes in plain words (+ what to do). The original text stays in the tooltip. */
/* v264: a failed message → short reason + what to do about it (campaign report) */
export const errWhyFix = (er) => {
  const e = String(er || ""); if (!e) return null;
  const link = (e.match(/https:\/\/business\.facebook\.com\/[^\s)]+/) || [])[0] || "";
  const R = [
    [/131042|currency is not configured|payment (method|issue)|billing/i, "Meta has no payment method for your account", "Add a card and currency in Meta Business → Billing, then press Retry failed.", link || "https://business.facebook.com/billing_hub/accounts"],
    [/131053|mime type|media upload error|unsupported image/i, "WhatsApp could not open the header picture / video / PDF", "Upload the file again as JPG or PNG (picture), MP4 (video) or PDF, then press Retry failed."],
    [/131047|re-engagement|more than 24 hours/i, "More than 24 hours since this person last wrote", "Send an approved template instead of a normal message."],
    [/131026|undeliverable|unable to deliver/i, "The number is not on WhatsApp or uses a very old app", "Check the number (with country code). If it is right, contact them another way."],
    [/131049|healthy ecosystem|not delivered to maintain/i, "Meta held it — this person got many marketing messages lately", "Wait 1–2 days and press Retry failed. Utility templates are not held like this."],
    [/131050|stopped marketing/i, "This person turned off marketing messages", "Nothing to fix — don't send them marketing again."],
    [/132001|template name does not exist|does not exist in the translation/i, "This template (in this language) is not on Meta", "Open Templates → Sync, then make a new campaign with an approved template."],
    [/132000|132012|parameter (format|count)|number of parameters/i, "The {{variables}} do not match the template", "Fill every {{n}} in step Personalise (and the header if the template has one)."],
    [/132015|template is paused/i, "Meta paused this template (low quality)", "Use another template, or wait until Meta un-pauses it."],
    [/132016|template is disabled/i, "Meta disabled this template", "Create a new template with different wording."],
    [/131056|pair rate/i, "Too many messages to this person in a short time", "Wait a few minutes, then press Retry failed."],
    [/131048|spam rate/i, "Meta slowed sending — people blocked or reported messages", "Send to fewer, interested people for a few days."],
    [/130429|rate limit hit|throughput/i, "Sending too fast for your limit", "Press Retry failed a little later — it sends slower."],
    [/131031|account (has been )?locked|business account (is )?restricted/i, "Your WhatsApp Business account is restricted", "Open Meta Business Support and check the account status."],
    [/\b368\b|temporarily blocked/i, "Meta blocked your account for a while (policy)", "Check Meta Business Support; wait for the block to end."],
    [/\b190\b|access token|session has expired|OAuthException/i, "The WhatsApp connection expired", "Open WhatsApp → Connect and reconnect, then press Retry failed."],
    [/131021|recipient (cannot|can't) be sender/i, "This is your own business number", "Remove it from the list."],
    [/opted|STOP/i, "This person sent STOP", "Nothing to fix — they don't get messages any more."],
    [/131000|something went wrong|unknown error/i, "Meta had a temporary problem", "Press Retry failed in a few minutes."],
  ];
  for (const [re, why, fix, l] of R) if (re.test(e)) return { why, fix, link: l || "", raw: e };
  return { why: e.replace(/^Meta:\s*/, "").slice(0, 160), fix: "Press Retry failed. If it fails again, check the number and the template.", link: "", raw: e };
};
export const errHuman = (er) => {
  const e = String(er || ""); if (!e) return null;
  const link = (e.match(/https:\/\/business\.facebook\.com\/[^\s)]+/) || [])[0] || "";
  const R = [
    [/131042|currency is not configured|payment (method|issue)|billing/i, "Meta can't charge for this message yet — add a payment method and currency for your WhatsApp account in Meta Business → Billing. Then press “Retry failed”.", link || "https://business.facebook.com/billing_hub/"],
    [/131053|mime type|media upload error|unsupported image/i, "The header link opened a web page, not the picture / video / PDF itself — so WhatsApp refused it. Press “Upload the right file & retry”."],
    [/131047|re-engagement|more than 24 hours/i, "More than 24 hours since the customer last wrote — only an approved template can be sent now."],
    [/131026|undeliverable|unable to deliver/i, "Couldn't deliver — the number may not be on WhatsApp, or the person uses an old WhatsApp app."],
    [/131049|healthy ecosystem|not delivered to maintain/i, "Meta held this marketing message to protect the customer (they got many marketing messages lately). Try again in a day or two."],
    [/131050|stopped marketing/i, "This person turned off marketing messages from businesses."],
    [/132001|template name does not exist|does not exist in the translation/i, "This template (in this language) isn't on Meta — sync Templates and pick it again."],
    [/132000|132012|parameter (format|count)|number of parameters/i, "The template's {{variables}} don't match — check step “Personalise”."],
    [/132015|template is paused/i, "Meta paused this template because of low quality — use another template."],
    [/132016|template is disabled/i, "Meta disabled this template — create a new one."],
    [/131056|pair rate/i, "Too many messages to this person in a short time — wait a few minutes and retry."],
    [/131048|spam rate/i, "Meta slowed your sending because people blocked or reported messages — send to fewer, interested people."],
    [/130429|rate limit hit|throughput/i, "Sending too fast for your WhatsApp limit — it will continue slower. Press Retry later."],
    [/131031|account (has been )?locked|business account (is )?restricted/i, "Your WhatsApp Business account is restricted by Meta — check Meta Business Support."],
    [/368|temporarily blocked/i, "Your account is temporarily blocked by Meta for policy reasons — check Meta Business Support."],
    [/\b190\b|access token|session has expired|OAuthException/i, "The WhatsApp connection expired — reconnect WhatsApp (WhatsApp → Connect)."],
    [/131021|recipient (cannot|can't) be sender/i, "You can't send a message to your own business number."],
    [/opted|STOP/i, "This person sent STOP — they don't get messages any more."],
  ];
  for (const [re, t, l] of R) if (re.test(e)) return { t, link: l || "", raw: e };
  return { t: e.replace(/^Meta:\s*/, ""), link: "", raw: e };
};
