// v227 — WhatsApp chat flows: the step types, starter flows and the test engine (runs in the browser, sends nothing).
// The real engine is public/lb-wa-flow.php — the two follow the same rules.

export const CATS = {
  start: { l: "Start", c: "#db2777" },
  msg: { l: "Send a message", c: "#059669" },
  ask: { l: "Ask & collect", c: "#0284c7" },
  logic: { l: "Logic", c: "#d97706" },
  act: { l: "Actions", c: "#7c3aed" },
};
/* every step: category, name, icon, starting settings, short help */
export const NT = {
  start: { cat: "start", l: "Start", ic: "bolt", d: { trig: "keyword", kw: "hi, hello", match: "contains" }, h: "When the flow begins" },
  text: { cat: "msg", l: "Text", ic: "chat", d: { text: "Hi {{first_name}} 👋" }, h: "A normal message" },
  media: { cat: "msg", l: "Media", ic: "image", d: { mt: "image", url: "", cap: "" }, h: "Image, video, PDF or audio — upload or link" },
  buttons: { cat: "msg", l: "Quick reply", ic: "reply", d: { text: "How can we help you?", btns: [{ t: "See pricing" }, { t: "Talk to us" }], foot: "", var: "" }, h: "Up to 3 buttons — each can go a different way" },
  list: { cat: "msg", l: "List", ic: "list", d: { text: "Please pick one:", btn: "View options", rows: [{ t: "Option 1", d: "" }, { t: "Option 2", d: "" }], foot: "", var: "" }, h: "Up to 10 choices in a menu" },
  cta: { cat: "msg", l: "Link button", ic: "link", d: { text: "Book your free demo here 👇", label: "Book now", url: "https://" }, h: "A message with one link button" },
  template: { cat: "msg", l: "Template", ic: "doc", d: { name: "", lang: "en", vars: [] }, h: "An approved template (works after 24 h too)" },
  ask: { cat: "ask", l: "Ask question", ic: "help", d: { text: "What's your name?", var: "your_name", kind: "text", err: "" }, h: "Waits for the answer and saves it" },
  condition: { cat: "logic", l: "Condition", ic: "branch", d: { var: "message", op: "contains", val: "" }, h: "Yes / No path" },
  delay: { cat: "logic", l: "Delay", ic: "clock", d: { mins: 5 }, h: "Wait before the next step" },
  api: { cat: "logic", l: "Call API", ic: "globe", d: { url: "https://", save: "" }, h: "Send the answers to your own link (webhook)" },
  goto: { cat: "logic", l: "Go to flow", ic: "flow", d: { flow: "" }, h: "Continue in another flow" },
  tag: { cat: "act", l: "Add tag", ic: "tag", d: { add: "", rm: "" }, h: "Tag the chat (e.g. hot, demo)" },
  field: { cat: "act", l: "Save field", ic: "field", d: { key: "", val: "" }, h: "Remember a value for later steps" },
  lead: { cat: "act", l: "Save lead", ic: "user", d: { name: "{{your_name}}", email: "", need: "" }, h: "Shows in the Inbox → Add to Leads CRM" },
  notify: { cat: "act", l: "Notify team", ic: "bell", d: { text: "{{name}} ({{phone}}) finished the flow" }, h: "WhatsApp alert to your phone" },
  human: { cat: "act", l: "Hand to a person", ic: "person", d: { text: "Connecting you with our team 🙏" }, h: "Stops the flow and the AI; your team replies" },
  ai: { cat: "act", l: "AI Chat Buddy", ic: "sparkle", d: {}, h: "The AI takes over the chat" },
  end: { cat: "act", l: "End", ic: "stop", d: {}, h: "Stops the flow" },
};
export const PALETTE = [   /* v235 order: message → actions → logic → ask */
  ["msg", ["text", "media", "buttons", "list", "cta", "template"]],
  ["act", ["tag", "field", "lead", "notify", "human", "ai", "end"]],
  ["logic", ["condition", "delay", "api", "goto"]],
  ["ask", ["ask"]],
];
export const OPS = [["contains", "contains"], ["equals", "is exactly"], ["filled", "is filled"], ["empty", "is empty"], ["gt", "is more than"], ["lt", "is less than"]];
export const TRIG = [["keyword", "Message has a keyword"], ["first", "First message of a new chat"], ["any", "Any message (no other flow matched)"]];

/* the exits of a step (each can be joined to a next step) */
export function outs(n) {
  const d = n.data || {};
  if (n.type === "buttons") return [...(d.btns || []).map((b, i) => ["b" + i, b.t || `Button ${i + 1}`]), ["other", "Typed something else"]];
  if (n.type === "list") return [...(d.rows || []).map((r, i) => ["r" + i, r.t || `Option ${i + 1}`]), ["other", "Typed something else"]];
  if (n.type === "condition") return [["yes", "Yes"], ["no", "No"]];
  if (n.type === "api") return [["out", "Success"], ["fail", "Failed"]];
  if (["human", "ai", "end", "goto"].includes(n.type)) return [];
  return [["out", ""]];
}
export const uid = (p = "n") => p + Math.random().toString(36).slice(2, 9);
export const newNode = (type, x, y) => ({ id: uid(), type, x: Math.round(x), y: Math.round(y), data: JSON.parse(JSON.stringify(NT[type].d)) });
export const label = (n) => (n.data && n.data.label) || NT[n.type].l;

/* ready-made flows */
export function starter(kind) {
  const S = (id, type, x, y, data) => ({ id, type, x, y, data: { ...JSON.parse(JSON.stringify(NT[type].d)), ...data } });
  if (kind === "welcome") return {
    name: "Welcome menu",
    nodes: [S("s", "start", 40, 160, { trig: "first" }),
      S("m", "buttons", 360, 120, { text: "Hi {{first_name}} 👋 Welcome! What would you like to do?", btns: [{ t: "See pricing" }, { t: "Book a demo" }, { t: "Talk to a person" }] }),
      S("p", "text", 720, 20, { text: "Our plans start at ₹999/month. Want a free demo? Just reply DEMO 🙂" }),
      S("q", "ask", 720, 220, { text: "Great! What's your name?", var: "your_name" }),
      S("e", "ask", 1060, 220, { text: "Thanks {{your_name}}! Your email, please?", var: "email", kind: "email", err: "Please send a valid email, like name@gmail.com" }),
      S("l", "lead", 1400, 220, { name: "{{your_name}}", email: "{{email}}", need: "Demo" }),
      S("t", "cta", 1720, 220, { text: "You're all set, {{your_name}}! Pick a time that suits you 👇", label: "Pick a time", url: "https://crecapo.tech" }),
      S("h", "human", 720, 430, {})],
    edges: [{ f: "s", h: "out", t: "m" }, { f: "m", h: "b0", t: "p" }, { f: "m", h: "b1", t: "q" }, { f: "q", h: "out", t: "e" }, { f: "e", h: "out", t: "l" }, { f: "l", h: "out", t: "t" }, { f: "m", h: "b2", t: "h" }],
  };
  if (kind === "lead") return {
    name: "Lead capture",
    nodes: [S("s", "start", 40, 140, { trig: "keyword", kw: "price, pricing, demo, details" }),
      S("a", "ask", 360, 120, { text: "Happy to help! May I know your name?", var: "your_name" }),
      S("b", "list", 700, 90, { text: "Thanks {{your_name}} 🙏 What are you looking for?", btn: "Choose", rows: [{ t: "Landing page", d: "One page that sells" }, { t: "Website", d: "Full business website" }, { t: "WhatsApp automation", d: "Flows, AI replies" }], var: "need" }),
      S("c", "lead", 1060, 120, { name: "{{your_name}}", need: "{{need}}" }),
      S("d", "notify", 1380, 120, { text: "New lead {{your_name}} wants {{need}} ({{phone}})" }),
      S("e", "text", 1700, 120, { text: "Got it! Our team will call you within 1 hour ☎️" })],
    edges: [{ f: "s", h: "out", t: "a" }, { f: "a", h: "out", t: "b" }, { f: "b", h: "r0", t: "c" }, { f: "b", h: "r1", t: "c" }, { f: "b", h: "r2", t: "c" }, { f: "b", h: "other", t: "c" }, { f: "c", h: "out", t: "d" }, { f: "d", h: "out", t: "e" }],
  };
  return { name: "Untitled flow", nodes: [S("s", "start", 80, 160, {})], edges: [] };
}

/* ---------- test engine (same rules as the server) ---------- */
const fill = (t, vars, cust) => String(t || "").replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi, (_, k) => {
  k = k.toLowerCase(); const first = (cust.name || "").trim().split(/\s+/)[0];
  const all = { name: cust.name || "there", first_name: first || "there", phone: cust.phone, ...vars };
  return all[k] != null ? String(all[k]) : "";
});
const nodeOf = (f, id) => f.nodes.find((n) => n.id === id);
const nextOf = (f, id, h = "out") => (f.edges.find((e) => e.f === id && e.h === h) || {}).t;

export function trigText(d) { return d.trig === "first" ? "First message of a new chat" : d.trig === "any" ? "Any message" : `Keyword: ${d.kw || "—"}`; }
export function wouldStart(f, text) {
  const st = f.nodes.find((n) => n.type === "start"); if (!st) return false; const d = st.data, t = String(text || "").trim().toLowerCase();
  if (d.trig === "keyword") return String(d.kw || "").toLowerCase().split(/\s*,\s*/).filter(Boolean).some((w) => (d.match === "exact" ? t === w : t === w || new RegExp("(^|\\W)" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(\\W|$)", "u").test(t)));
  return true;
}
/* st = { vars, wait, chat:[], log:[], tags:[], lead:null, done } */
export function simNew(cust) { return { vars: {}, wait: null, chat: [], log: [], tags: [], lead: null, done: false, cust }; }
function out(st, m) { st.chat.push({ d: "in", ...m }); }
function log(st, n, t, kind = "") { st.log.push({ id: n ? n.id : "", t, kind, at: Date.now() }); }
export function simRun(f, st, id, tpls = []) {
  for (let step = 0; id && step < 40; step++) {
    const n = nodeOf(f, id); if (!n) break; const d = n.data || {}, T = (k, def = "") => fill(d[k] != null && d[k] !== "" ? d[k] : def, st.vars, st.cust);
    let h = "out";
    switch (n.type) {
      case "text": out(st, { tx: T("text") }); log(st, n, `Sent text`); break;
      case "media": out(st, { tx: (T("cap") || "") , media: { mt: d.mt, url: d.url } }); log(st, n, `Sent ${d.mt || "image"}${d.url ? "" : " — ⚠ no link yet"}`, d.url ? "" : "warn"); break;
      case "buttons": case "list": {
        const isB = n.type === "buttons", opts = (isB ? d.btns : d.rows) || [];
        out(st, { tx: T("text"), foot: T("foot"), opts: opts.map((o, i) => ({ t: o.t, d: o.d, id: n.id + "_" + i })), list: !isB, lbtn: T("btn", "Choose") });
        log(st, n, `Sent ${isB ? "buttons" : "a list"} — waiting for a choice`, "wait");
        st.wait = { n: n.id, w: isB ? "btn" : "list", tr: 0 }; return st;
      }
      case "cta": out(st, { tx: T("text"), cta: { l: T("label", "Open"), url: d.url } }); log(st, n, "Sent a link button"); break;
      case "template": { const tp = tpls.find((x) => x.name === d.name); let tx = d.name ? `📋 Template “${d.name}”` : "⚠ No template chosen";
        if (tp) { const body = ((tp.components || []).find((c) => c.type === "BODY") || {}).text || ""; tx = body.replace(/\{\{(\d+)\}\}/g, (_, i) => fill((d.vars || [])[i - 1] ? (d.vars[i - 1].v ?? d.vars[i - 1]) : "", st.vars, st.cust)); }
        out(st, { tx }); log(st, n, d.name ? `Sent template ${d.name}` : "Template step has no template", d.name ? "" : "warn"); break; }
      case "ask": out(st, { tx: T("text", "Please reply:") }); log(st, n, `Asked — saves the answer as {{${d.var || "answer"}}}`, "wait"); st.wait = { n: n.id, w: "ask", tr: 0 }; return st;
      case "condition": {
        const all = { name: st.cust.name, phone: st.cust.phone, tags: st.tags.join(","), ...st.vars }, v = String(all[(d.var || "message").toLowerCase()] ?? "").trim().toLowerCase(), c = T("val").trim().toLowerCase();
        const yes = d.op === "equals" ? v === c : d.op === "empty" ? v === "" : d.op === "filled" ? v !== "" : d.op === "gt" ? parseFloat(v) > parseFloat(c) : d.op === "lt" ? parseFloat(v) < parseFloat(c) : c !== "" && v.includes(c);
        h = yes ? "yes" : "no"; log(st, n, `Checked {{${d.var || "message"}}} = “${v}” → ${yes ? "Yes" : "No"}`); break; }
      case "delay": log(st, n, `Waits ${d.mins || 5} min (skipped in the test)`, "wait"); break;
      case "api": log(st, n, `Would send the answers to ${d.url || "—"} (not called in the test)`); break;
      case "goto": log(st, n, "Continues in another flow (not followed in the test)"); st.done = true; return st;
      case "tag": { const add = T("add").split(",").map((x) => x.trim()).filter(Boolean), rm = T("rm").split(",").map((x) => x.trim()).filter(Boolean); st.tags = [...new Set([...st.tags.filter((x) => !rm.includes(x)), ...add])]; log(st, n, `Tags: ${st.tags.join(", ") || "—"}`); break; }
      case "field": if (d.key) { st.vars[String(d.key).toLowerCase().replace(/[^a-z0-9_]/g, "")] = T("val"); } log(st, n, `Saved {{${d.key || "?"}}} = “${T("val")}”`); break;
      case "lead": st.lead = { name: T("name", "{{name}}"), email: T("email"), need: T("need") }; log(st, n, `Lead saved: ${[st.lead.name, st.lead.email, st.lead.need].filter(Boolean).join(" · ")}`, "ok"); break;
      case "notify": log(st, n, `Team alert: “${T("text")}”`, "ok"); break;
      case "human": if (T("text")) out(st, { tx: T("text") }); out(st, { sys: "🙋 The chat goes to your team — the flow and the AI stop." }); log(st, n, "Handed to a person", "ok"); st.done = true; return st;
      case "ai": out(st, { sys: "✨ The AI Chat Buddy takes over from here." }); log(st, n, "AI Chat Buddy takes over", "ok"); st.done = true; return st;
      case "end": log(st, n, "Flow ended", "ok"); st.done = true; return st;
      default: break;
    }
    const nx = nextOf(f, n.id, h);
    if (!nx && h !== "out" && outs(n).length) log(st, n, `Nothing is joined to “${h}” — the flow stops here`, "warn");
    id = nx;
  }
  if (!st.done) { log(st, null, "Flow finished", "ok"); st.done = true; }
  return st;
}
export function simStartFlow(f, st, text, tpls) {
  st.chat.push({ d: "out", tx: text });
  const ok = wouldStart(f, text); const s = f.nodes.find((n) => n.type === "start");
  log(st, s, ok ? `Customer: “${text}” — the trigger matches ✓` : `Customer: “${text}” — ⚠ in real chats this message wouldn't start the flow (${trigText(s.data)})`, ok ? "ok" : "warn");
  st.vars.message = text;
  const nx = nextOf(f, s.id); if (!nx) { log(st, s, "Start isn't joined to any step yet", "warn"); st.chat.push({ d: "in", sys: "🧩 This flow has only the Start step. Add a step (e.g. Text or Quick reply), drag a line from Start's ● dot to it, then press Run test again." }); st.done = true; return st; }
  return simRun(f, st, nx, tpls);
}
export function simAnswer(f, st, text, bid, tpls) {
  st.chat.push({ d: "out", tx: text });
  const w = st.wait; if (!w) return st; const n = nodeOf(f, w.n), d = n.data || {}; let h = "out";
  if (w.w === "ask") {
    const v = text.trim(), kind = d.kind || "text";
    const ok = kind === "email" ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) : kind === "phone" ? v.replace(/\D/g, "").length >= 7 : kind === "number" ? !isNaN(parseFloat(v.replace(/,/g, ""))) : true;
    if (!ok && w.tr < 2) { w.tr++; out(st, { tx: fill(d.err || "Hmm, that doesn't look right — please try again.", st.vars, st.cust) }); log(st, n, `Answer not valid (${kind}) — asked again`, "warn"); return st; }
    const key = String(d.var || "answer").toLowerCase().replace(/[^a-z0-9_]/g, "") || "answer"; st.vars[key] = v; log(st, n, `Saved {{${key}}} = “${v}”`, "ok");
  } else {
    const opts = (w.w === "btn" ? d.btns : d.rows) || []; let hit = opts.findIndex((o, i) => bid === n.id + "_" + i || String(o.t || "").trim().toLowerCase() === text.trim().toLowerCase());
    if (hit < 0) {
      if (w.tr < 1 && !nextOf(f, n.id, "other")) { log(st, n, "Typed something else — the choices are sent again", "warn"); st.wait = null; const s2 = simRun(f, st, n.id, tpls); s2.wait.tr = 1; return s2; }
      h = "other"; log(st, n, "Typed something else → “Typed something else” path");
    } else { h = (w.w === "btn" ? "b" : "r") + hit; log(st, n, `Chose “${opts[hit].t}”`, "ok"); if (d.var) st.vars[String(d.var).toLowerCase().replace(/[^a-z0-9_]/g, "")] = opts[hit].t; }
  }
  st.wait = null;
  const nx = nextOf(f, n.id, h); if (!nx) { log(st, n, `Nothing is joined after this — the flow stops`, h === "out" ? "" : "warn"); st.done = true; return st; }
  return simRun(f, st, nx, tpls);
}

/* problems to fix before publishing */
export function check(f) {
  const msg = []; const has = (id) => f.edges.some((e) => e.t === id);
  const st = f.nodes.find((n) => n.type === "start");
  if (!st) msg.push("Add a Start step."); else if (!f.edges.some((e) => e.f === st.id)) msg.push("Join Start to the first step.");
  if (st && st.data.trig === "keyword" && !String(st.data.kw || "").trim()) msg.push("Start: add at least one keyword.");
  f.nodes.forEach((n) => {
    if (n.type !== "start" && !has(n.id)) msg.push(`“${label(n)}” isn't joined to anything before it.`);
    const d = n.data || {};
    if (["text", "ask"].includes(n.type) && !String(d.text || "").trim()) msg.push(`“${label(n)}”: the message is empty.`);
    if (n.type === "media" && !/^https:\/\//.test(d.url || "")) msg.push(`“${label(n)}”: upload a file or paste its https:// link (until then only the caption is sent).`);
    if (n.type === "cta" && !/^https?:\/\/.+\..+/.test(d.url || "")) msg.push(`“${label(n)}”: add the button link.`);
    if (n.type === "template" && !d.name) msg.push(`“${label(n)}”: choose a template.`);
    if (n.type === "buttons" && !(d.btns || []).some((b) => b.t)) msg.push(`“${label(n)}”: add at least one button.`);
    if (n.type === "list" && !(d.rows || []).some((b) => b.t)) msg.push(`“${label(n)}”: add at least one option.`);
  });
  return msg;
}

/* v236: only these stop a flow from going live — other problems are warnings (the broken step is skipped, the flow carries on) */
export function hard(f) {
  const msg = []; const st = f.nodes.find((n) => n.type === "start");
  if (!st) msg.push("Add a Start step.");
  else {
    if (st.data.trig === "keyword" && !String(st.data.kw || "").trim()) msg.push("Start: type the words that start this flow, e.g. hi, hello.");
    if (!f.edges.some((e) => e.f === st.id)) msg.push("Join Start to the first step — drag from the dot on Start to the next step.");
  }
  return msg;
}
