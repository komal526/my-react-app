// LaunchBuilder v48 — FormBuilder.jsx
// Drag & drop form builder: element panel · live canvas (the real form) · Styles & Options (Customize · Themes · Advanced)
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { FormSheet } from "./EasyConnect.jsx";
import JourneyTest from "./JourneyTest.jsx";
import { FIELD_TYPES, newField, uid, formUrl, ago, mailReady as mailIsReady, formPublish, askAI, phpCall, acctSrv } from "../lib.js";
import { pageBgCss, TY_JS, tyCfg, mailTpl } from "./tools.js";
import { imgPut } from "../lib.js";
import { formHtml, formPageHtml, FORM_STYLE_DEF, FORM_FONTS, COUNTRIES, FORM_HOVERS } from "./tools.js";
import { Icon } from "./icons.jsx";
import { wb } from "./waKit.js";

const copy = async (t, done) => { try { await navigator.clipboard.writeText(t); done && done(); } catch { window.prompt("Copy this:", t); } };
const STATES = ["Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal", "Andaman & Nicobar", "Chandigarh", "Dadra & Nagar Haveli and Daman & Diu", "Delhi", "Jammu & Kashmir", "Ladakh", "Lakshadweep", "Puducherry"];

/* the element panel — grouped like a pro builder; each one becomes a ready-to-use field */
const ELEMENTS = [
  ["Text", [["text", "Single line", "text"], ["textarea", "Multi line", "menu"], ["number", "Number", "tag"], ["url", "Website", "link"]]],
  ["Personal info", [["fullname", "Full name", "user"], ["firstname", "First name", "user"], ["lastname", "Last name", "user"], ["dob", "Date of birth", "calendar"], ["phone", "Phone", "phone"], ["email", "Email", "mail"]]],
  ["Choice", [["select", "Dropdown", "dropdown"], ["radio", "Single choice", "badge"], ["checkboxes", "Multi choice", "check"], ["consent", "Consent", "shield"]]],
  ["Date & time", [["date", "Date", "calendar"], ["time", "Time", "clock"]]],
  ["Address", [["address", "Address", "pin"], ["city", "City", "globe"], ["state", "State", "layers"], ["pincode", "PIN code", "tag"]]],
  ["Layout", [["heading", "Heading / text", "heading"]]],
  ["Ad tracking", [["utm", "UTM & click IDs", "chart"]]],
];
const PRESET = {
  fullname: ["text", { label: "Full name", name: "name", placeholder: "Your full name" }],
  firstname: ["text", { label: "First name", name: "first_name", width: "half" }],
  lastname: ["text", { label: "Last name", name: "last_name", width: "half" }],
  dob: ["date", { label: "Date of birth", name: "dob" }],
  phone: ["tel", { label: "WhatsApp number", name: "phone", placeholder: "10-digit mobile number" }],
  email: ["email", { label: "Email", name: "email", placeholder: "you@example.com" }],
  address: ["textarea", { label: "Address", name: "address", required: false }],
  city: ["text", { label: "City", name: "city", width: "half" }],
  state: ["select", { label: "State", name: "state", width: "half", options: STATES, placeholder: "Choose state" }],
  pincode: ["text", { label: "PIN code", name: "pincode", width: "half", placeholder: "6 digits" }],
  utm: ["utm", { label: "Ad tracking", name: "utm", required: false }],
};
const make = (key, taken) => {
  const [type, o] = PRESET[key] || [key, {}], f = { ...newField(type), ...o };
  let n = f.name, i = 2; while (taken.includes(n)) n = f.name + "_" + i++; return { ...f, name: n, id: uid() };
};
const elName = (key) => ELEMENTS.flatMap(([, l]) => l).find((x) => x[0] === key)?.[1] || "Field";

/* themes = a set of style values */
const THEMES = [
  ["classic", "Classic", { ...FORM_STYLE_DEF, color: "#4f46e5", style: "card", btn: { bg: "", fg: "#ffffff", grad: "" } }],
  ["navy", "Navy & Gold", { ...FORM_STYLE_DEF, pageBg: "#eef0fb", cardBg: "#0f1238", text: "#ffffff", muted: "#c9cbf0", inputBg: "#ffffff", inputText: "#16142b", inputBorder: "#ffffff", color: "#f5b301", style: "card", btn: { bg: "#f5b301", fg: "#1b1300", grad: "" } }],
  ["whatsapp", "WhatsApp", { ...FORM_STYLE_DEF, pageBg: "#f5f3fa", cardBg: "#ffffff", inputBg: "#111111", inputText: "#ffffff", inputBorder: "#111111", color: "#22c55e", style: "card", btn: { bg: "#22c55e", fg: "#ffffff", grad: "#0d9488" } }],
  ["midnight", "Midnight", { ...FORM_STYLE_DEF, pageBg: "#0b0d24", cardBg: "#14173a", text: "#ffffff", muted: "#a9add6", inputBg: "#0b0d24", inputText: "#ffffff", inputBorder: "#2b2f63", color: "#8b7bff", style: "card", btn: { bg: "#8b7bff", fg: "#ffffff", grad: "#ec4899" } }],
  ["sunrise", "Sunrise", { ...FORM_STYLE_DEF, pageBg: "#fff7ed", cardBg: "#ffffff", text: "#3b1d06", muted: "#8a5a35", inputBg: "#fffaf3", inputText: "#3b1d06", inputBorder: "#f3d6b5", color: "#f97316", style: "card", btn: { bg: "#f97316", fg: "#ffffff", grad: "#ec4899" } }],
  ["mint", "Mint", { ...FORM_STYLE_DEF, pageBg: "#ecfdf5", cardBg: "#ffffff", text: "#064e3b", muted: "#3f7b66", inputBg: "#f6fffb", inputText: "#064e3b", inputBorder: "#bfe9d6", color: "#10b981", style: "card", btn: { bg: "#10b981", fg: "#ffffff", grad: "" } }],
  ["royal", "Royal", { ...FORM_STYLE_DEF, pageBg: "#f5f3ff", cardBg: "#ffffff", text: "#2e1065", muted: "#6b5b95", inputBg: "#f3efff", inputText: "#2e1065", inputBorder: "#f3efff", inputStyle: "filled", color: "#7c3aed", style: "card", btn: { bg: "#7c3aed", fg: "#ffffff", grad: "#db2777" } }],
  ["minimal", "Minimal", { ...FORM_STYLE_DEF, pageBg: "#ffffff", cardBg: "#ffffff", inputStyle: "line", color: "#111827", style: "plain", shadow: false, btn: { bg: "#111827", fg: "#ffffff", grad: "" } }],
];

function Color({ label, value, onChange, def }) {
  const v = value || def || "#ffffff";
  return <div className="fb2-color"><span>{label}</span><div><label className="fb2-sw" style={{ background: v }}><input type="color" value={/^#[0-9a-f]{6}$/i.test(v) ? v : "#ffffff"} onChange={(e) => onChange(e.target.value)} /></label>
    <input value={v} onChange={(e) => onChange(e.target.value)} spellCheck={false} />{def && value && value !== def && <button title="Reset" onClick={() => onChange(def)}>✕</button>}</div></div>;
}
function Sec({ title, open: o0 = true, children }) {
  const [o, setO] = useState(o0);
  return <div className={"fb2-sec" + (o ? " on" : "")}><button className="fb2-sh" onClick={() => setO(!o)}>{title}<Icon n="chevd" s={14} /></button>{o && <div className="fb2-sb">{children}</div>}</div>;
}
/* v195: an optional colour (can be cleared) · a picture (link or upload) */
function ColorOpt({ label, value, onChange, ph = "none" }) {
  return <div className="fb2-color"><span>{label}</span><div><label className="fb2-sw" style={{ background: value || "repeating-conic-gradient(#ddd 0 25%,#fff 0 50%) 0/8px 8px" }}><input type="color" value={/^#[0-9a-f]{6}$/i.test(value || "") ? value : "#6366f1"} onChange={(e) => onChange(e.target.value)} /></label>
    <input value={value || ""} placeholder={ph} onChange={(e) => onChange(e.target.value)} spellCheck={false} />{value && <button title="Remove" onClick={() => onChange("")}>✕</button>}</div></div>;
}
function PicField({ label, value, onChange }) {
  const [busy, setBusy] = useState(false);
  const pick = (f) => { if (!f) return; setBusy(true); const r = new FileReader(); r.onload = async () => { let u = String(r.result); try { u = (await imgPut(u)) || u; } catch { /* keeps it inside the form */ } onChange(u); setBusy(false); }; r.readAsDataURL(f); };
  return <div className="fb2-pic"><span className="fb2-lab">{label}</span>
    <div className="fb2-picrow">{value ? <i style={{ backgroundImage: `url("${value}")` }} /> : <i className="none">No picture</i>}
      <div><label className="fb2-btn sm">{busy ? "Uploading…" : "⬆ Upload"}<input hidden type="file" accept="image/*" onChange={(e) => { pick(e.target.files[0]); e.target.value = ""; }} /></label>{value && <button className="fb2-btn sm" onClick={() => onChange("")}>Remove</button>}</div></div>
    <input className="fb2-picurl" value={/^data:/.test(value || "") ? "" : value || ""} placeholder="…or paste a picture link (https://…)" onChange={(e) => onChange(e.target.value.trim())} /></div>;
}
const GTYPES = [["solid", "Solid"], ["linear", "Gradient"], ["radial", "Radial"]];
/* v264: email builder — banner picture, heading, button, PDF downloads, colour — with a live preview */
function MailDesign({ em, setE, color }) {
  const d = em.design || {}, up = (o) => setE({ design: { ...d, ...o } }), files = d.files || [];
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [open, setOpen] = useState(!!(d.img || d.title || d.btnT || files.length));
  const addPdf = (f) => { if (!f) return; if (f.type !== "application/pdf") { setErr("Choose a PDF file."); return; } setBusy(true); setErr(""); const r = new FileReader(); r.onload = async () => { try { const x = await phpCall(acctSrv(), { action: "pdf_put", data: String(r.result) }); up({ files: [...files, { n: f.name.replace(/\.pdf$/i, ""), u: x.url }] }); } catch (e) { setErr(e.message); } setBusy(false); }; r.readAsDataURL(f); };
  const body = String(em.body || "Hi {{name}},\n\nThank you! We received your details.").replace(/&/g, "&amp;").replace(/</g, "&lt;").split("\n").join("<br>");
  const tpl = mailTpl(d, color), prev = (tpl || `<div style="font-family:Arial;padding:20px;font-size:15px;line-height:1.6">%%BODY%%</div>`).split("%%BODY%%").join(body);
  if (!open) return <button className="fb2-mdo" onClick={() => setOpen(true)}>🎨 Design this email <small>picture · heading · button · PDF</small></button>;
  return <div className="fb2-md">
    <div className="fb2-md-h"><b>🎨 Email design</b><button onClick={() => setOpen(false)}>Hide</button></div>
    <div className="fb2-mdpv"><iframe title="Email preview" sandbox="allow-scripts" srcDoc={`<!DOCTYPE html><html><head><style>html,body{margin:0}body{width:640px;transform:scale(var(--k));transform-origin:0 0}</style></head><body><script>document.documentElement.style.setProperty("--k",Math.min(1,innerWidth/640))<\/script>${prev}</body></html>`} /></div>
    <PicField label="Banner picture (optional)" value={d.img} onChange={(v) => up({ img: /^data:/.test(v) ? "" : v })} />
    <label>Heading <small>(optional)</small><input value={d.title || ""} placeholder="Welcome, {{name}}! 🎉" onChange={(e) => up({ title: e.target.value })} /></label>
    <div className="fb2-row2"><label>Button text<input value={d.btnT || ""} placeholder="Join the WhatsApp group" onChange={(e) => up({ btnT: e.target.value })} /></label><label>Button link<input value={d.btnL || ""} placeholder="https://…" onChange={(e) => up({ btnL: e.target.value.trim() })} /></label></div>
    <span className="fb2-lab">PDF files <small>(brochure, price list… — sent as download buttons)</small></span>
    <div className="fb2-mdf">{files.map((f, i) => <div key={i}><span>📎</span><input value={f.n} onChange={(e) => up({ files: files.map((x, j) => (j === i ? { ...x, n: e.target.value } : x)) })} /><a href={f.u} target="_blank" rel="noopener">Open</a><button onClick={() => up({ files: files.filter((_, j) => j !== i) })}>✕</button></div>)}
      {files.length < 5 && <label className="fb2-btn sm">{busy ? "Uploading…" : "⬆ Add a PDF"}<input hidden type="file" accept="application/pdf" onChange={(e) => { addPdf(e.target.files[0]); e.target.value = ""; }} /></label>}
      {err && <p className="fb2-warn">{err}</p>}</div>
    <div className="fb2-row2"><Color label="Colour" value={d.color || color} def={color} onChange={(v) => up({ color: v })} /><label>Footer <small>(optional)</small><input value={d.foot || ""} placeholder="Your brand · city · phone" onChange={(e) => up({ foot: e.target.value })} /></label></div>
    <p className="fb2-help">Pictures and PDFs are sent as links, so the email stays small and lands in the inbox (not spam).</p>
  </div>;
}

/* v197: design the thank-you pop-up / page — with a live preview */
function TyDesign({ s, setS, mode }) {
  const ty = s.ty || {}, up = (o) => setS({ ty: { ...ty, ...o } });
  const bts = Array.isArray(ty.btns) ? ty.btns : ty.btn ? [{ t: ty.btn, l: ty.link || "", k: "" }] : [];
  const setBs = (list) => up({ btns: list, btn: "", link: "" }), setB = (i, o) => setBs(bts.map((b, j) => (j === i ? { ...b, ...o } : b)));
  const html = `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;min-height:100vh;background:#eef0f7;font-family:system-ui,sans-serif"><div style="padding:28px 22px;opacity:.35"><div style="height:24px;width:60%;background:#c9cde0;border-radius:6px;margin-bottom:14px"></div><div style="height:12px;background:#d6d9e8;border-radius:6px;margin-bottom:8px"></div><div style="height:12px;width:80%;background:#d6d9e8;border-radius:6px;margin-bottom:22px"></div><div style="height:160px;background:#d6d9e8;border-radius:14px"></div></div><script>(function(){var d=document,W=window;${TY_JS};W.lbTy(${JSON.stringify(tyCfg(s)).replace(/</g, "\\u003c")},${JSON.stringify(mode)},{name:"Priya",email:"priya@example.com"})})()<\/script></body></html>`;
  return <div className="fb2-ty">
    <div className="fb2-typv"><iframe title="Thank-you preview" srcDoc={html} sandbox="allow-scripts" /></div>
    <div className="fb2-row2"><label>Emoji<input value={ty.emoji ?? "🎉"} onChange={(e) => up({ emoji: e.target.value })} style={{ fontSize: 18, textAlign: "center" }} /></label><div className="fb2-emo">{["🎉", "✅", "🙏", "💌", "✨", "🌟", "📅", "🎁"].map((x) => <button key={x} onClick={() => up({ emoji: x })}>{x}</button>)}</div></div>
    <PicField label="Picture instead of emoji (optional)" value={ty.img} onChange={(v) => up({ img: v })} />
    <label>Title<input value={ty.title ?? ""} placeholder="Thank you, {{name}}!" onChange={(e) => up({ title: e.target.value })} /></label>
    <label>Message<textarea rows={3} value={ty.text ?? ""} placeholder={s.success || "We will be in touch soon."} onChange={(e) => up({ text: e.target.value })} /></label>
    <p className="fb2-help">Use <b>{"{{name}}"}</b> or any field name to show what the visitor typed.</p>
    <span className="fb2-lab">Buttons <small>(up to 4)</small></span>
    <div className="fb2-tybs">{bts.map((b, i) => <div key={i} className="fb2-tyb">
      <input value={b.t} placeholder="Button text" onChange={(e) => setB(i, { t: e.target.value })} />
      <input value={b.l} placeholder="https://… · tel:… · empty = close" onChange={(e) => setB(i, { l: e.target.value.trim() })} />
      <div className="fb2-seg fb2-tyk">{[["", "Filled"], ["outline", "Outline"]].map(([k, l]) => <button key={k} className={(b.k || "") === k ? "on" : ""} onClick={() => setB(i, { k })}>{l}</button>)}</div>
      <button className="fb2-tyx" title="Remove" onClick={() => setBs(bts.filter((_, j) => j !== i))}>✕</button></div>)}
      {bts.length < 4 && <div className="fb2-tyadd"><span>Add:</span>{[["💬 Join WhatsApp group", "https://chat.whatsapp.com/"], ["📞 Call us", "tel:+91"], ["🌐 Visit website", "https://"], ["📄 Download PDF", "https://"], ["＋ Button", ""]].map(([t, l]) => <button key={t} onClick={() => setBs([...bts, { t: t.startsWith("＋") ? "Click here" : t, l, k: bts.length ? "outline" : "" }])}>{t}</button>)}</div>}</div>
    <label>Small note under the buttons <small>(optional)</small><input value={ty.note || ""} placeholder="Check your WhatsApp — we sent you the details." onChange={(e) => up({ note: e.target.value })} /></label>
    <span className="fb2-lab">Background</span>
    <Color label={ty.bg2 ? "From" : "Colour"} value={ty.bg || "#ffffff"} def="#ffffff" onChange={(v) => up({ bg: v })} />
    <ColorOpt label="Gradient to (optional)" value={ty.bg2} onChange={(v) => up({ bg2: v })} />
    <div className="fb2-sw2">{[["#ffffff", ""], ["#0f172a", "#312e81"], ["#4f46e5", "#ec4899"], ["#065f46", "#10b981"], ["#fff7ed", "#fde68a"], ["#1e1b4b", "#7c3aed"]].map(([a, b]) => <button key={a + b} style={{ background: b ? `linear-gradient(135deg,${a},${b})` : a }} onClick={() => up({ bg: a, bg2: b, color: /^#(ff|fe|fd)/i.test(a) ? "#16142b" : "#ffffff" })} />)}</div>
    <Color label="Text colour" value={ty.color || "#16142b"} def="#16142b" onChange={(v) => up({ color: v })} />
    <div className="fb2-row2"><Color label="Button" value={ty.accent || s.color} def={s.color} onChange={(v) => up({ accent: v })} /><Color label="Button text" value={ty.btnColor || "#ffffff"} def="#ffffff" onChange={(v) => up({ btnColor: v })} /></div>
    {mode === "popup" && <Range label="Corners" value={ty.radius ?? 22} min={0} max={40} onChange={(v) => up({ radius: v })} />}
  </div>;
}
const Seg = ({ value, opts, onChange }) => <div className="fb2-seg">{opts.map(([v, l]) => <button key={String(v)} className={value === v ? "on" : ""} onClick={() => onChange(v)}>{l}</button>)}</div>;
const Range = ({ label, value, min, max, step = 1, unit = "px", onChange }) => <label className="fb2-range"><span>{label}<b>{value}{unit}</b></span><input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} /></label>;

/* v263: the form's WhatsApp message through YOUR WhatsApp Business (Meta) — an approved template, its {{1}} {{2}} filled from the form */
function WaBizPick({ wa, form, set }) {
  const [tpls, setTpls] = useState(null), [err, setErr] = useState("");
  useEffect(() => { wb("tpls").then((r) => setTpls((r.tpls || []).filter((t) => !t.local))).catch((e) => { setErr(e.message); setTpls([]); }); }, []);
  const ok = (tpls || []).filter((t) => t.status === "APPROVED"), cur = ok.find((t) => t.name === wa.tpl && t.lang === wa.lang);
  const body = cur ? ((cur.components || []).find((c) => String(c.type).toUpperCase() === "BODY") || {}).text || "" : "";
  const nv = Math.max(0, ...[...body.matchAll(/\{\{(\d+)\}\}/g)].map((m) => +m[1]));
  const vars = Array.from({ length: nv }, (_, i) => (wa.vars || [])[i] ?? (i === 0 ? "{{name}}" : ""));
  const fields = form.fields.filter((x) => !/heading|utm|consent/.test(x.type));
  return <div className="fb2-wab">
    {tpls === null ? <p className="fb2-help">Loading your WhatsApp templates…</p>
      : err ? <p className="fb2-warn">{/connect/i.test(err) ? "Connect WhatsApp first: open WhatsApp → Connect." : err}</p>
      : !ok.length ? <p className="fb2-warn">No approved template yet. Make one in <b>WhatsApp → Templates</b> (Meta approves it in minutes to a few hours), then pick it here.</p>
      : <>
        <label>Template<select value={cur ? cur.name + "|" + cur.lang : ""} onChange={(e) => { const [n, l] = e.target.value.split("|"); set({ tpl: n || "", lang: l || "", vars: [] }); }}>
          <option value="">— choose an approved template —</option>{ok.map((t) => <option key={t.name + t.lang} value={t.name + "|" + t.lang}>{t.name} · {t.lang}{t.cat ? " · " + String(t.cat).toLowerCase() : ""}</option>)}</select></label>
        {cur && <div className="fb2-wabp"><small>Message</small><p>{body.replace(/\{\{(\d+)\}\}/g, (m, n) => { const v = vars[n - 1]; return v === "{{name}}" ? "[first name]" : v === "{{form}}" ? "[form name]" : v ? "[" + v + "]" : m; })}</p></div>}
        {vars.map((v, i) => <label key={i} className="fb2-wabv"><span>{`{{${i + 1}}}`} =</span><select value={v} onChange={(e) => { const nx = [...vars]; nx[i] = e.target.value; set({ vars: nx }); }}>
          <option value="{{name}}">First name</option><option value="{{form}}">Form name</option>{fields.map((x) => <option key={x.id} value={x.name}>{x.label || x.name}</option>)}</select></label>)}
      </>}
    <p className="fb2-help">Sent at once from your own WhatsApp number to the phone typed in the form. The person is also added to <b>WhatsApp → Inbox</b> as a lead, so a <b>Follow-up plan</b> for "Leads" or "New chats" continues with them on day 1, 3, 7…</p>
  </div>;
}
export default function Builder({ form, onChange, onBack, projects, onAddToPage, usedOn, leads = [], integ, onIntegrations, onLeads, onLive, onUsePage }) {
  const [jt, setJt] = useState(false);
  const [sel, setSel] = useState(null), [side, setSide] = useState("customize"), [main, setMain] = useState("build"), [dev, setDev] = useState("desktop");
  const [note, setNote] = useState(""), [prev, setPrev] = useState(false), [q, setQ] = useState("");
  const [drop, setDrop] = useState(null), [tb, setTb] = useState(null), [target, setTarget] = useState({ pid: "", page: "" });
  const drag = useRef(null), cv = useRef(null), fb = useRef(null), hist = useRef({ past: [], future: [], t: 0 });
  const s = { ...FORM_STYLE_DEF, ...form.settings }, f = form.fields.find((x) => x.id === sel);
  const bt = { full: true, align: "center", size: "md", bg: "", fg: "#ffffff", note: true, extra: false, extraText: "Chat on WhatsApp", extraUrl: "", grad: "", ...(s.btn || {}) };
  const em = s.email || {}, gem = (integ && integ.email) || {}, pay = s.pay || {}, wa = s.wa || {}, wmode = (s.wa && s.wa.mode) || (s.wa && (s.wa.hook || (integ && integ.wa && integ.wa.webhook)) ? "hook" : "biz"), gpay = (integ && integ.pay) || {}, gwa = (integ && integ.wa) || {};
  const mailReady = mailIsReady(gem);
  const VARS = ["name", ...form.fields.filter((x) => !/heading|utm/.test(x.type) && x.name !== "name").map((x) => x.name), "form", "all_fields", ...(pay.enabled ? ["amount", "payment_id"] : [])];
  const flash = (t) => { setNote(t); setTimeout(() => setNote(""), 2200); };
  /* 💾 Save & update live: the form link + every published page using this form get these changes now */
  /* form.live = the version that is on the live link (kept in the form, so every device sees the same state) */
  const [going, setGoing] = useState(false), dirty = !form.live || (form.updated || 0) > form.live;
  const goLive = async () => {
    if (!onLive || going) return; setGoing(true);
    try { const r = await onLive(form); onChange({ ...form, live: form.updated || Date.now() }); setNote(r.err ? "⚠ Form link updated, but a page couldn't update: " + r.err : `✓ Saved & live — form link${r.pages ? ` + ${r.pages} live page${r.pages > 1 ? "s" : ""}` : ""} updated`); setTimeout(() => setNote(""), 4500); }
    catch (e) { window.alert("Couldn't update the live form: " + e.message); }
    setGoing(false);
  };

  /* every change goes through here → undo / redo (typing is grouped) */
  /* typing in one box (or dragging one slider) is one undo step; every click, drop or theme is its own step */
  const up = (o) => {
    const h = hist.current, now = Date.now(), el = document.activeElement, typing = el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && !/^(checkbox|radio)$/.test(el.type || "");
    if (!(typing && h.el === el && now - h.t < 1200)) { h.past.push(form); if (h.past.length > 60) h.past.shift(); }
    h.t = now; h.el = typing ? el : null; h.future = []; onChange({ ...form, ...o, updated: now });
  };
  const undo = () => { const h = hist.current; if (!h.past.length) return; h.future.push(form); h.t = 0; h.el = null; onChange({ ...h.past.pop(), updated: Date.now() }); };
  const redo = () => { const h = hist.current; if (!h.future.length) return; h.past.push(form); h.t = 0; h.el = null; onChange({ ...h.future.pop(), updated: Date.now() }); };
  useEffect(() => { const k = (e) => { if (!(e.ctrlKey || e.metaKey) || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return; if (e.key.toLowerCase() === "z") { e.preventDefault(); e.shiftKey ? redo() : undo(); } if (e.key.toLowerCase() === "y") { e.preventDefault(); redo(); } }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); });
  const setS = (o) => up({ settings: { ...form.settings, ...o } });
  const setB = (o) => setS({ btn: { ...bt, ...o } }), setE = (o) => setS({ email: { ...em, ...o } });
  const setF = (id, o) => up({ fields: form.fields.map((x) => (x.id === id ? { ...x, ...o } : x)) });
  const fx = s.fx || {}, setX = (o) => setS({ fx: { ...(s.fx || {}), ...o } });
  const setFS = (id, o) => { const x = form.fields.find((y) => y.id === id) || {}; setF(id, { st: { ...(x.st || {}), ...o } }); };
  const names = form.fields.map((x) => x.name);
  const insert = (key, at) => { const n = make(key, names), list = [...form.fields]; list.splice(at ?? list.length, 0, n); up({ fields: list }); setSel(n.id); flash(`${elName(key)} added`); };
  const moveTo = (id, at) => { const list = [...form.fields], i = list.findIndex((x) => x.id === id); if (i < 0) return; const [it] = list.splice(i, 1); list.splice(at > i ? at - 1 : at, 0, it); up({ fields: list }); };
  const del = (id) => { up({ fields: form.fields.filter((y) => y.id !== id) }); setSel(null); };
  const dup = (id) => { const i = form.fields.findIndex((x) => x.id === id), x = form.fields[i], c = { ...x, id: uid(), name: x.name + "_2" }, l = [...form.fields]; l.splice(i + 1, 0, c); up({ fields: l }); setSel(c.id); };
  const step = (id, d) => { const i = form.fields.findIndex((x) => x.id === id); if (i + d < 0 || i + d >= form.fields.length) return; moveTo(id, d > 0 ? i + 2 : i - 1); };

  const html = useMemo(() => formHtml(form, integ), [form, integ]);
  const pageHtml = useMemo(() => (prev ? formPageHtml(form, integ) : ""), [prev, form, integ]);
  const embed = formHtml(form, integ), proj = projects.find((p) => p.id === target.pid);
  /* a form that was never put live gets its share link once (so Copy link works); after that only "Save & update live" changes it */
  useEffect(() => { if (!form.live && !onLive) formPublish(form, formPageHtml(form, integ)).catch(() => {}); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  /* v263: the WhatsApp choice (template + its variables) is read by the server when a lead arrives — keep the server copy up to date */
  const waKey = JSON.stringify((form.settings && form.settings.wa) || {}), waFirst = useRef(true);
  useEffect(() => { if (waFirst.current) { waFirst.current = false; return undefined; } const t = setTimeout(() => phpCall(acctSrv(), { action: "form_wa", fid: form.id, wa: (form.settings && form.settings.wa) || {} }).catch(() => {}), 1200); return () => clearTimeout(t); }, [waKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const formLeads = leads.filter((l) => l.formId === form.id);

  /* canvas: highlight the selected field, make fields draggable, place the toolbar */
  const boxes = () => (fb.current ? [...fb.current.querySelectorAll("form > [data-lb-fid]")].filter((b) => !b.getAttribute("data-lb-fid").startsWith("__")) : []);
  const place = () => {
    if (!fb.current || !cv.current) return setTb(null);
    fb.current.querySelectorAll(".fb2-on").forEach((n) => n.classList.remove("fb2-on"));
    boxes().forEach((b) => b.setAttribute("draggable", "true"));
    const el = sel && fb.current.querySelector(`[data-lb-fid="${CSS.escape(sel)}"]`);
    if (!el) return setTb(null);
    el.classList.add("fb2-on");
    const r = el.getBoundingClientRect(), c = cv.current.getBoundingClientRect();
    setTb({ top: r.top - c.top + cv.current.scrollTop, left: r.left - c.left + cv.current.scrollLeft, w: r.width, h: r.height, field: !sel.startsWith("__") });
  };
  useLayoutEffect(place, [html, sel, dev, main]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const r = () => place(); window.addEventListener("resize", r); return () => window.removeEventListener("resize", r); }); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (e) => {
    e.preventDefault();
    const t = e.target.closest && e.target.closest("[data-lb-fid]");
    if (!t) { setSel(null); return; }
    const id = t.getAttribute("data-lb-fid"); setSel(id);
  };
  const where = (e) => {
    const list = boxes(), c = cv.current.getBoundingClientRect(), st = cv.current.scrollTop, sl = cv.current.scrollLeft;
    if (!list.length) { const fr = fb.current.querySelector("form"); const r = (fr || fb.current).getBoundingClientRect(); return { i: 0, top: r.top - c.top + st, left: r.left - c.left + sl, w: r.width }; }
    for (let i = 0; i < list.length; i++) {
      const r = list[i].getBoundingClientRect();
      if (e.clientY < r.top + r.height / 2 && (e.clientY < r.top || e.clientX < r.right)) return { i, top: r.top - c.top + st - 8, left: r.left - c.left + sl, w: r.width };
    }
    const r = list[list.length - 1].getBoundingClientRect();
    return { i: list.length, top: r.bottom - c.top + st + 6, left: r.left - c.left + sl, w: r.width };
  };
  const onDragOver = (e) => { if (!drag.current) return; e.preventDefault(); const w = where(e); setDrop((d) => (d && d.i === w.i && d.top === w.top ? d : w)); };
  const onDrop = (e) => { e.preventDefault(); const d = drag.current, w = drop || where(e); drag.current = null; setDrop(null); if (!d) return; if (d.key) insert(d.key, w.i); else if (d.id) moveTo(d.id, w.i); };
  const onCanvasDragStart = (e) => { const t = e.target.closest && e.target.closest("[data-lb-fid]"); if (!t) return; const id = t.getAttribute("data-lb-fid"); if (id.startsWith("__")) return e.preventDefault(); drag.current = { id }; setSel(id); try { e.dataTransfer.setData("text/plain", id); e.dataTransfer.effectAllowed = "move"; } catch { /* old browsers */ } };
  const endDrag = () => { drag.current = null; setDrop(null); };

  const filtered = ELEMENTS.map(([g, list]) => [g, list.filter((x) => !q || x[1].toLowerCase().includes(q.toLowerCase()))]).filter(([, l]) => l.length);
  const theme = (o) => setS({ ...o, btn: { ...bt, ...o.btn } });

  /* ---------------- right panel ---------------- */
  const fieldPanel = f && <div className="fb2-pane">
    <div className="fb2-ph"><button className="fb2-back" onClick={() => setSel(null)}>←</button><b>{(FIELD_TYPES.find((t) => t[0] === f.type) || [, "Field"])[1]}</b><div className="grow" /><button title="Duplicate" onClick={() => dup(f.id)}><Icon n="copy" s={15} /></button><button title="Delete" className="red" onClick={() => del(f.id)}><Icon n="trash" s={15} /></button></div>
    {f.type === "utm" ? <p className="fb2-help">This hidden block saves <b>utm_source, utm_medium, utm_campaign, utm_term, utm_content, gclid</b> and <b>fbclid</b> from the page link with every lead — so in Leads you can see which ad, post or campaign each person came from. Visitors don't see it.</p> : <>
      <label>Label<input value={f.label} onChange={(e) => setF(f.id, { label: e.target.value })} autoFocus /></label>
      {f.type !== "heading" && <>
        {!/radio|checkboxes|consent/.test(f.type) && <label>Placeholder<input value={f.placeholder} onChange={(e) => setF(f.id, { placeholder: e.target.value })} /></label>}
        {/select|radio|checkboxes/.test(f.type) && <label>Options <small>(one per line)</small><textarea rows={5} value={f.options.join("\n")} onChange={(e) => setF(f.id, { options: e.target.value.split("\n") })} onBlur={(e) => setF(f.id, { options: e.target.value.split("\n").map((o) => o.trim()).filter(Boolean) })} /></label>}
        {f.type === "tel" && <div className="fb2-cc">
          <label>Country code<select value={f.cc || ""} onChange={(e) => setF(f.id, { cc: e.target.value })}><option value="">Default (+{gwa.country || "91"})</option>{COUNTRIES.map((c) => <option key={c[0]} value={c[0]}>{c[1]} +{c[0]} {c[2]}</option>)}</select></label>
          <label className="fb2-tog"><input type="checkbox" checked={!f.ccLock} onChange={(e) => setF(f.id, { ccLock: !e.target.checked })} /><i />Visitors can choose another country</label>
          <p className="fb2-help">The number is checked for the right length (India = 10 digits) and saved as <b>+91 98765 43210</b> — so WhatsApp, Sheets and your CRM always get the full number.</p>
        </div>}
        <label>Help text<input value={f.help} placeholder="Shown under the field" onChange={(e) => setF(f.id, { help: e.target.value })} /></label>
        <div className="fb2-two">{f.type !== "checkboxes" && <label className="fb2-tog"><input type="checkbox" checked={f.required} onChange={(e) => setF(f.id, { required: e.target.checked })} /><i />Required</label>}</div>
        <span className="fb2-lab">Width</span><Seg value={f.width} opts={[["full", "Full"], ["half", "Half"]]} onChange={(v) => setF(f.id, { width: v })} />
        <details className="fb2-more fb2-fst"><summary>🎨 Style this field</summary>
          <Color label="Label colour" value={(f.st || {}).labelColor} def="" onChange={(v) => setFS(f.id, { labelColor: v })} />
          {!/radio|checkboxes|consent/.test(f.type) && <>
            <Color label="Box background" value={(f.st || {}).inputBg} def="" onChange={(v) => setFS(f.id, { inputBg: v })} />
            <Color label="Box border" value={(f.st || {}).inputBorder} def="" onChange={(v) => setFS(f.id, { inputBorder: v })} />
            <Color label="Typed text" value={(f.st || {}).inputText} def="" onChange={(v) => setFS(f.id, { inputText: v })} />
            <Range label="Text size" value={(f.st || {}).size || s.inputSize || 15} min={12} max={22} onChange={(v) => setFS(f.id, { size: v })} />
            <Range label="Corner radius" value={(f.st || {}).radius ?? s.radius ?? 10} min={0} max={28} onChange={(v) => setFS(f.id, { radius: v })} />
          </>}
          {f.st && Object.keys(f.st).length > 0 && <button className="fb2-reset" onClick={() => setF(f.id, { st: undefined })}>↺ Reset this field's style</button>}
        </details>
        <details className="fb2-more"><summary>More</summary>
          <label>Field key <small>(column name in Leads)</small><input value={f.name} onChange={(e) => setF(f.id, { name: e.target.value.replace(/[^\w]/g, "_") })} /></label>
          <label>Type<select value={f.type} onChange={(e) => setF(f.id, { type: e.target.value, options: /select|radio|checkboxes/.test(e.target.value) && !f.options.length ? ["Option 1", "Option 2"] : f.options })}>{FIELD_TYPES.filter((t) => !/heading|utm/.test(t[0])).map(([t, l]) => <option key={t} value={t}>{l}</option>)}</select></label>
        </details>
      </>}</>}
  </div>;
  const titlePanel = sel === "__title" && <div className="fb2-pane">
    <div className="fb2-ph"><button className="fb2-back" onClick={() => setSel(null)}>←</button><b>Title</b></div>
    <label>Form title<input value={s.title} onChange={(e) => setS({ title: e.target.value })} autoFocus /></label>
    <label>Subtitle<textarea rows={2} value={s.subtitle} onChange={(e) => setS({ subtitle: e.target.value })} /></label>
    <span className="fb2-lab">Align</span><Seg value={s.align} opts={[["left", "Left"], ["center", "Center"]]} onChange={(v) => setS({ align: v })} />
    <Range label="Title size" value={s.titleSize} min={18} max={44} onChange={(v) => setS({ titleSize: v })} />
  </div>;
  /* v122 — ✨ AI: describe a change, the AI edits this form (look, texts, fields) */
  const [aiQ, setAiQ] = useState(""), [aiBusy, setAiBusy] = useState(false), [aiMsg, setAiMsg] = useState("");
  const AI_FORM_SYS = `You edit a web form for a landing-page builder. You get the form as JSON {name, settings, fields} and an instruction.
Return ONLY a JSON object (no markdown, no explanation): {"settings": {only the keys you change}, "fields": [the COMPLETE new list of fields — include it only if fields change], "note": "one short sentence saying what you changed"}.
settings keys: title, subtitle, submit (button text), success (thank-you text), color (accent hex), radius (0-24), style ("card"|"plain"), width (320-900), pageBg, cardBg, text, muted, inputBg, inputText, inputBorder (hex colours), inputStyle ("box"|"filled"|"line"), labelSize (12-18), inputSize (13-20), gap (8-32), pad (12-56), titleSize (18-44), align ("left"|"center"), shadow (true/false), font (one of ${JSON.stringify(FORM_FONTS.filter(Boolean))} or ""),
btn: {bg, fg, grad (second gradient colour or ""), size ("sm"|"md"|"lg"), full (true/false), align ("left"|"center"|"right")},
fx: {btnHover ("lift"|"glow"|"grow"|"darken"|"shine"|"none"), btnHoverBg, btnHoverFg, btnRadius (0-40), btnShadow, btnUpper (true/false), labelColor, titleColor, hoverBorder, focus, anim ("none"|"fade"|"zoom"), pageBg2 (page gradient colour or ""), pageImg (https photo URL or ""), pageDim (0-80), css (extra CSS, "&" = this form)}.
field: {id, type (${FIELD_TYPES.map((t) => t[0]).join("|")}), label, name (lowercase_key), placeholder, required, width ("full"|"half"), options (array, for select/radio/checkboxes), help, st: {labelColor, inputBg, inputBorder, inputText, size, radius}}.
Rules: keep the id and name of every existing field you keep (they are data columns); give new fields id "new1", "new2"…; colours as hex (#rrggbb); keep good contrast; make it look professional and modern. When you change colours, keep btn / fx consistent with them.`;
  const aiApply = async (q0) => {
    const q = (q0 || aiQ).trim(); if (!q || aiBusy) return; setAiBusy(true); setAiMsg("");
    try {
      const cur = { name: form.name, settings: Object.fromEntries(Object.entries(form.settings || {}).filter(([k]) => !/^(wa|email|pay|webhook|redirect|sheet)$/.test(k))), fields: form.fields };
      const out = await askAI(integ, AI_FORM_SYS, [{ role: "user", content: "FORM:\n" + JSON.stringify(cur) + "\n\nINSTRUCTION: " + q }], 6000);
      const t = String(out || "").replace(/^[\s\S]*?(\{)/, "$1").replace(/\}[^}]*$/, "}"); let j; try { j = JSON.parse(t); } catch { throw new Error("The AI answer couldn't be read — try again or say it differently."); }
      const st = { ...(j.settings || {}) }; ["wa", "email", "pay", "webhook", "redirect", "sheet"].forEach((k) => delete st[k]);
      const next = { settings: { ...form.settings, ...st, btn: { ...bt, ...(st.btn || {}) }, fx: { ...(s.fx || {}), ...(st.fx || {}) } } };
      if (Array.isArray(j.fields) && j.fields.length) {
        const byId = new Map(form.fields.map((x) => [x.id, x]));
        next.fields = j.fields.filter((x) => x && FIELD_TYPES.some((t) => t[0] === x.type)).map((x) => byId.has(x.id) ? { ...byId.get(x.id), ...x, name: byId.get(x.id).name } : { ...newField(x.type), ...x, id: uid() });
      }
      up(next); setAiMsg("✓ " + (j.note || "Done") + " — Ctrl+Z to undo"); setAiQ("");
    } catch (e) { setAiMsg("⚠ " + (/no ai|connect|key/i.test(e.message) ? "Connect an AI first (Integrations → AI)." : e.message)); }
    setAiBusy(false);
  };
  const aiPane = <div className="fb2-pane fb2-ai">
    <p className="fb2-help">Tell the AI what to change — colours, hover effects, button, texts, fields. You see it instantly; <b>Ctrl+Z</b> undoes it.</p>
    <textarea rows={4} value={aiQ} placeholder="e.g. Make it dark and premium with a purple gradient button that glows on hover, and add a City field" onChange={(e) => setAiQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) aiApply(); }} disabled={aiBusy} />
    <button className="fb2-aigo" onClick={() => aiApply()} disabled={aiBusy || !aiQ.trim()}>{aiBusy ? "✨ Working…" : "✨ Apply with AI"}</button>
    {aiMsg && <p className={"fb2-aimsg" + (aiMsg[0] === "⚠" ? " bad" : "")}>{aiMsg}</p>}
    <span className="fb2-lab">Try</span>
    <div className="fb2-aichips">{["Dark premium look with a glowing gradient button", "Match my brand: orange #f97316 and navy", "Make it minimal and clean, centred title", "Rounded pill inputs and button with lift on hover", "Add City and 'How did you hear about us?' fields", "Shorter, more persuasive texts"].map((x) => <button key={x} onClick={() => aiApply(x)} disabled={aiBusy}>{x}</button>)}</div>
  </div>;
  const btnFx = <>
    <span className="fb2-lab">Hover effect</span><Seg value={fx.btnHover || "lift"} opts={FORM_HOVERS} onChange={(v) => setX({ btnHover: v })} />
    <Color label="Colour on hover" value={fx.btnHoverBg} def="" onChange={(v) => setX({ btnHoverBg: v })} />
    <Color label="Text on hover" value={fx.btnHoverFg} def="" onChange={(v) => setX({ btnHoverFg: v })} />
    <Range label="Button corners" value={fx.btnRadius ?? s.radius ?? 10} min={0} max={40} onChange={(v) => setX({ btnRadius: v })} />
    <div className="fb2-two"><label className="fb2-tog"><input type="checkbox" checked={!!fx.btnShadow} onChange={(e) => setX({ btnShadow: e.target.checked })} /><i />Shadow</label>
      <label className="fb2-tog"><input type="checkbox" checked={!!fx.btnUpper} onChange={(e) => setX({ btnUpper: e.target.checked })} /><i />CAPITALS</label></div>
  </>;
  const btnPanel = sel === "__submit" && <div className="fb2-pane">
    <div className="fb2-ph"><button className="fb2-back" onClick={() => setSel(null)}>←</button><b>Submit button</b></div>
    <label>Button text<input value={s.submit} onChange={(e) => setS({ submit: e.target.value })} autoFocus /></label>
    <Color label="Button colour" value={bt.bg} def={s.color} onChange={(v) => setB({ bg: v })} />
    <Color label="Gradient to (optional)" value={bt.grad} def="" onChange={(v) => setB({ grad: v })} />
    <Color label="Button text" value={bt.fg} def="#ffffff" onChange={(v) => setB({ fg: v })} />
    <span className="fb2-lab">Size</span><Seg value={bt.size} opts={[["sm", "S"], ["md", "M"], ["lg", "L"]]} onChange={(v) => setB({ size: v })} />
    <span className="fb2-lab">Width</span><Seg value={bt.full} opts={[[true, "Full width"], [false, "Fit text"]]} onChange={(v) => setB({ full: v })} />
    {btnFx}
    {!bt.full && <><span className="fb2-lab">Position</span><Seg value={bt.align} opts={[["left", "Left"], ["center", "Center"], ["right", "Right"]]} onChange={(v) => setB({ align: v })} /></>}
    {pay.enabled && <label className="fb2-tog"><input type="checkbox" checked={bt.note} onChange={(e) => setB({ note: e.target.checked })} /><i />Show “🔒 Secure payment”</label>}
    <label className="fb2-tog"><input type="checkbox" checked={bt.extra} onChange={(e) => setB({ extra: e.target.checked })} /><i />Add a second button</label>
    {bt.extra && <><label>Second button text<input value={bt.extraText} onChange={(e) => setB({ extraText: e.target.value })} /></label>
      <label>Link<input value={bt.extraUrl} placeholder="https://wa.me/919876543210" onChange={(e) => setB({ extraUrl: e.target.value.trim() })} /></label></>}
  </div>;

  const pType = fx.pageType || (fx.pageBg2 ? "linear" : "solid"), cType = fx.cardType || "solid", gT = bt.gtype || "linear";
  const customize = <div className="fb2-pane fb2-styles">
    <Sec title="🎨 Quick colours">
      <Color label="Accent & button" value={s.color} def="#4f46e5" onChange={(v) => setS({ color: v, btn: { ...bt, bg: "" } })} />
      <Color label="Text colour" value={s.text} def={FORM_STYLE_DEF.text} onChange={(v) => setS({ text: v })} />
      <Range label="Corner radius — all" value={s.radius} min={0} max={30} onChange={(v) => setS({ radius: v })} />
      <p className="fb2-help">Want a ready look? Open <b>Themes</b>. Every detail is below.</p>
    </Sec>
    <Sec title="🖼 Page background" open={false}>
      <Seg value={pType} opts={GTYPES} onChange={(v) => setX({ pageType: v, ...(v !== "solid" && !fx.pageBg2 ? { pageBg2: s.color } : {}) })} />
      <Color label={pType === "solid" ? "Colour" : "From"} value={s.pageBg} def={FORM_STYLE_DEF.pageBg} onChange={(v) => setS({ pageBg: v })} />
      {pType !== "solid" && <><Color label="To" value={fx.pageBg2} def={s.color} onChange={(v) => setX({ pageBg2: v })} /><ColorOpt label="Middle (optional)" value={fx.pageBg3} onChange={(v) => setX({ pageBg3: v })} />
        {pType === "linear" && <Range label="Direction" value={fx.pageAng ?? 135} min={0} max={360} unit="°" onChange={(v) => setX({ pageAng: v })} />}
        <label className="fb2-tog"><input type="checkbox" checked={!!fx.pageAnim} onChange={(e) => setX({ pageAnim: e.target.checked })} /><i />Slowly moving gradient</label></>}
      <PicField label="Background picture" value={fx.pageImg} onChange={(v) => setX({ pageImg: v })} />
      <ColorOpt label="Overlay (tint on top)" value={fx.pageOv} onChange={(v) => setX({ pageOv: v })} />
      {fx.pageOv && <Range label="Overlay strength" value={fx.pageOvA ?? 45} min={0} max={95} unit="%" onChange={(v) => setX({ pageOvA: v })} />}
      <p className="fb2-help">Shows behind the form on its share link and in the test.</p>
    </Sec>
    <Sec title="🪟 Form card" open={false}>
      <Seg value={s.style} opts={[["card", "Card"], ["plain", "No card"]]} onChange={(v) => setS({ style: v })} />
      {s.style === "card" && <>
        <Seg value={cType} opts={[["solid", "Colour"], ["grad", "Gradient"], ["glass", "Glass"], ["image", "Picture"]]} onChange={(v) => setX({ cardType: v })} />
        <Color label={cType === "grad" ? "From" : cType === "glass" ? "Glass colour" : "Card colour"} value={s.cardBg} def={FORM_STYLE_DEF.cardBg} onChange={(v) => setS({ cardBg: v })} />
        {cType === "grad" && <><Seg value={fx.cardGradType || "linear"} opts={[["linear", "Linear"], ["radial", "Radial"]]} onChange={(v) => setX({ cardGradType: v })} /><Color label="To" value={fx.cardBg2} def={s.color} onChange={(v) => setX({ cardBg2: v })} /><ColorOpt label="Middle (optional)" value={fx.cardBg3} onChange={(v) => setX({ cardBg3: v })} />{(fx.cardGradType || "linear") === "linear" && <Range label="Direction" value={fx.cardAng ?? 135} min={0} max={360} unit="°" onChange={(v) => setX({ cardAng: v })} />}</>}
        {cType === "glass" && <><Range label="Colour strength" value={fx.cardAlpha ?? 18} min={0} max={90} unit="%" onChange={(v) => setX({ cardAlpha: v })} /><Range label="Blur behind" value={fx.cardBlur ?? 14} min={0} max={40} onChange={(v) => setX({ cardBlur: v })} /><p className="fb2-help">Glass looks best on a picture or gradient page background.</p></>}
        {cType === "image" && <><PicField label="Card picture" value={fx.cardImg} onChange={(v) => setX({ cardImg: v })} /><ColorOpt label="Overlay" value={fx.cardOv} onChange={(v) => setX({ cardOv: v })} />{fx.cardOv && <Range label="Overlay strength" value={fx.cardOvA ?? 50} min={0} max={95} unit="%" onChange={(v) => setX({ cardOvA: v })} />}</>}
        <Range label="Card corners" value={fx.cardRadius ?? (+s.radius || 0) + 8} min={0} max={48} onChange={(v) => setX({ cardRadius: v })} />
        <Range label="Border" value={fx.cardBorderW ?? 1} min={0} max={8} onChange={(v) => setX({ cardBorderW: v })} />
        <ColorOpt label="Border colour" value={fx.cardBorderC} onChange={(v) => setX({ cardBorderC: v })} />
        <span className="fb2-lab">Shadow</span><Seg value={fx.cardShadow || (s.shadow ? "soft" : "none")} opts={[["none", "None"], ["soft", "Soft"], ["strong", "Strong"], ["glow", "Glow"]]} onChange={(v) => setX({ cardShadow: v })} />
        <label className="fb2-tog"><input type="checkbox" checked={!!fx.cardHover} onChange={(e) => setX({ cardHover: e.target.checked })} /><i />Lift a little on hover</label></>}
      <Range label="Form width" value={s.width} min={320} max={900} step={10} onChange={(v) => setS({ width: v })} />
      <Range label="Card padding" value={s.pad} min={12} max={64} onChange={(v) => setS({ pad: v })} />
      <Range label="Space between fields" value={s.gap} min={6} max={36} onChange={(v) => setS({ gap: v })} />
    </Sec>
    <Sec title="🔤 Title & text" open={false}>
      <label>Font<select value={s.font} onChange={(e) => setS({ font: e.target.value })}>{FORM_FONTS.map((x) => <option key={x} value={x}>{x || "Same as the page"}</option>)}</select></label>
      <ColorOpt label="Title colour" value={fx.titleColor} ph="same as text" onChange={(v) => setX({ titleColor: v })} />
      <ColorOpt label="Title gradient to" value={fx.titleGrad} onChange={(v) => setX({ titleGrad: v })} />
      <span className="fb2-lab">Title weight</span><Seg value={fx.titleWeight || 700} opts={[[500, "Medium"], [700, "Bold"], [800, "Extra"], [900, "Black"]]} onChange={(v) => setX({ titleWeight: v })} />
      <Range label="Title size" value={s.titleSize} min={16} max={52} onChange={(v) => setS({ titleSize: v })} />
      <span className="fb2-lab">Title align</span><Seg value={s.align} opts={[["left", "Left"], ["center", "Center"]]} onChange={(v) => setS({ align: v })} />
      <ColorOpt label="Subtitle colour" value={fx.subColor} ph="muted" onChange={(v) => setX({ subColor: v })} />
      <Color label="Help & small text" value={s.muted} def={FORM_STYLE_DEF.muted} onChange={(v) => setS({ muted: v })} />
      <ColorOpt label="Label colour" value={fx.labelColor} ph="same as text" onChange={(v) => setX({ labelColor: v })} />
      <span className="fb2-lab">Label weight</span><Seg value={fx.labelWeight || 600} opts={[[400, "Regular"], [600, "Semi"], [700, "Bold"]]} onChange={(v) => setX({ labelWeight: v })} />
      <label className="fb2-tog"><input type="checkbox" checked={!!fx.labelUpper} onChange={(e) => setX({ labelUpper: e.target.checked })} /><i />LABELS IN CAPITALS</label>
      <Range label="Label size" value={s.labelSize} min={11} max={20} onChange={(v) => setS({ labelSize: v })} />
    </Sec>
    <Sec title="⌨️ Inputs" open={false}>
      <span className="fb2-lab">Style</span><Seg value={s.inputStyle} opts={[["box", "Box"], ["filled", "Filled"], ["line", "Underline"]]} onChange={(v) => setS({ inputStyle: v })} />
      <Color label="Background" value={s.inputBg} def={FORM_STYLE_DEF.inputBg} onChange={(v) => setS({ inputBg: v })} />
      <Color label="Text" value={s.inputText} def={FORM_STYLE_DEF.inputText} onChange={(v) => setS({ inputText: v })} />
      <Color label="Border" value={s.inputBorder} def={FORM_STYLE_DEF.inputBorder} onChange={(v) => setS({ inputBorder: v })} />
      <ColorOpt label="Placeholder text" value={fx.placeholder} ph="grey" onChange={(v) => setX({ placeholder: v })} />
      <Range label="Corners" value={fx.inputRadius ?? s.radius} min={0} max={30} onChange={(v) => setX({ inputRadius: v })} />
      <Range label="Border width" value={fx.inputBorderW ?? 1} min={0} max={4} onChange={(v) => setX({ inputBorderW: v })} />
      <Range label="Text size" value={s.inputSize} min={12} max={22} onChange={(v) => setS({ inputSize: v })} />
      <label className="fb2-tog"><input type="checkbox" checked={!!fx.inputShadow} onChange={(e) => setX({ inputShadow: e.target.checked })} /><i />Soft shadow</label>
      <ColorOpt label="Border on hover" value={fx.hoverBorder} onChange={(v) => setX({ hoverBorder: v })} />
      <Color label="Glow when typing" value={fx.focus} def={s.color} onChange={(v) => setX({ focus: v })} />
      <ColorOpt label="Tick boxes & choices" value={fx.accent} ph="accent" onChange={(v) => setX({ accent: v })} />
    </Sec>
    <Sec title="🔘 Button" open={false}>
      <Seg value={bt.grad ? gT : "solid"} opts={GTYPES} onChange={(v) => setB(v === "solid" ? { grad: "" } : { gtype: v, grad: bt.grad || "#ec4899" })} />
      <Color label={bt.grad ? "From" : "Colour"} value={bt.bg} def={s.color} onChange={(v) => setB({ bg: v })} />
      {bt.grad && <><Color label="To" value={bt.grad} def="#ec4899" onChange={(v) => setB({ grad: v })} /><ColorOpt label="Middle (optional)" value={bt.gmid} onChange={(v) => setB({ gmid: v })} />{gT === "linear" && <Range label="Direction" value={bt.ang ?? 135} min={0} max={360} unit="°" onChange={(v) => setB({ ang: v })} />}</>}
      <Color label="Text" value={bt.fg} def="#ffffff" onChange={(v) => setB({ fg: v })} />
      <ColorOpt label="Border" value={fx.btnBorder} onChange={(v) => setX({ btnBorder: v })} />
      <span className="fb2-lab">Icon after the text</span><Seg value={bt.icon || ""} opts={[["", "None"], ["arrow", "→"], ["send", "➤"], ["check", "✓"], ["spark", "✨"], ["lock", "🔒"]]} onChange={(v) => setB({ icon: v })} />
      <span className="fb2-lab">Size</span><Seg value={bt.size} opts={[["sm", "S"], ["md", "M"], ["lg", "L"]]} onChange={(v) => setB({ size: v })} />
      <span className="fb2-lab">Width</span><Seg value={bt.full} opts={[[true, "Full width"], [false, "Fit text"]]} onChange={(v) => setB({ full: v })} />
      {btnFx}
    </Sec>
    <Sec title="✨ Animation" open={false}>
      <span className="fb2-lab">When the form appears</span><Seg value={fx.anim || "none"} opts={[["none", "None"], ["fade", "Fade up"], ["zoom", "Zoom in"]]} onChange={(v) => setX({ anim: v })} />
    </Sec>
    <Sec title="{ } Custom CSS (advanced)" open={false}>
      <textarea className="fb2-css" rows={6} spellCheck={false} value={fx.css || ""} placeholder={"& button[type=submit] { letter-spacing: 1px; }\n& label { text-transform: uppercase; }"} onChange={(e) => setX({ css: e.target.value })} />
      <p className="fb2-help"><b>&amp;</b> means this form. Only affects this form.</p>
    </Sec>
  </div>;

  const themes = <div className="fb2-pane"><p className="fb2-help">One click changes every colour. Fine-tune afterwards in Customize.</p>
    <div className="fb2-themes">{THEMES.map(([k, l, t]) => <button key={k} className="fb2-th" onClick={() => { theme(t); flash(`${l} theme applied`); }} style={{ background: t.pageBg }}>
      <span className="fb2-thc" style={{ background: t.style === "plain" ? "transparent" : t.cardBg }}><i style={{ background: t.inputBg, borderColor: t.inputBorder, borderRadius: t.inputStyle === "line" ? 0 : 4, borderWidth: t.inputStyle === "line" ? "0 0 1.5px" : 1 }} /><i style={{ background: t.inputBg, borderColor: t.inputBorder, borderRadius: t.inputStyle === "line" ? 0 : 4, borderWidth: t.inputStyle === "line" ? "0 0 1.5px" : 1 }} /><em style={{ background: t.btn.grad ? `linear-gradient(135deg,${t.btn.bg || t.color},${t.btn.grad})` : t.btn.bg || t.color }} /></span>
      <b>{l}</b></button>)}</div></div>;

  const advanced = <div className="fb2-pane fb2-styles">
    <Sec title="After submit">
      <span className="fb2-lab">What the visitor sees</span>
      <div className="fb2-after v264">{[["message", "💬", "Message", "Text under the form"], ["popup", "🪟", "Pop-up", "Designed box with buttons"], ["page", "🎉", "Thank-you page", "Full screen, your design"], ["link", "↗", "Go to a link", "Open a page or URL"]].map(([k, ic, l, d]) => <button key={k} className={(s.after || (s.redirect ? "link" : "popup")) === k ? "on" : ""} onClick={() => setS({ after: k })}><i>{ic}</i><b>{l}</b><small>{d}</small></button>)}</div>
      {(s.after || (s.redirect ? "link" : "popup")) === "message" && <label>Thank-you message<textarea rows={2} value={s.success} onChange={(e) => setS({ success: e.target.value })} /></label>}
      {(s.after || (s.redirect ? "link" : "popup")) === "link" && <><label>Go to <small>(a page of your site like thank-you.html, or any link https://…)</small><input value={s.redirect} placeholder="https://… or thank-you.html" onChange={(e) => setS({ redirect: e.target.value.trim() })} /></label><p className="fb2-help">Tip: make a thank-you page in your project and put its file name here.</p></>}
      {(s.after === "popup" || s.after === "page" || (!s.after && !s.redirect)) && <TyDesign s={s} setS={setS} mode={s.after || "popup"} />}
      <label>Send to webhook / CRM <small>(optional)</small><input value={s.webhook} placeholder="https://hooks.zapier.com/…" onChange={(e) => setS({ webhook: e.target.value.trim() })} /></label>
      <p className="fb2-help">Every submission is always saved in <b>Leads</b>. The webhook also sends it to Google Sheets, Zapier, Make, Pabbly or another CRM.</p>
    </Sec>
    <Sec title="📍 Visitor location" open={!!s.geo}>
      <label className="fb2-tog"><input type="checkbox" checked={!!s.geo} onChange={(e) => setS({ geo: e.target.checked })} /><i />Exact location from the visitor's phone (GPS)</label>
      <p className="fb2-help">{s.geo ? "When someone starts filling the form, their phone asks “Allow location?”. If they allow it, Leads shows their exact city and state. If not, the form still works and the state is guessed from their internet." : "Off: the state is guessed from the visitor's internet connection — that is often wrong for mobile data (a Jalandhar phone can show Rajasthan). Turn this on, or add a State / PIN code field, for the right place."}</p>
    </Sec>
    <Sec title="📊 Google Sheet" open={false}>
      <FormSheet form={form} onIntegrations={onIntegrations} />
    </Sec>
    <Sec title="💬 WhatsApp message" open={!!wa.enabled}>
      <label className="fb2-tog"><input type="checkbox" checked={!!wa.enabled} onChange={(e) => setS({ wa: { ...wa, enabled: e.target.checked } })} /><i />Send an automatic WhatsApp</label>
      {wa.enabled && <div className="fb2-seg2"><button className={wmode === "biz" ? "on" : ""} onClick={() => setS({ wa: { ...wa, mode: "biz" } })}>My WhatsApp Business</button><button className={wmode === "hook" ? "on" : ""} onClick={() => setS({ wa: { ...wa, mode: "hook" } })}>Other provider (webhook)</button></div>}
      {wa.enabled && wmode === "biz" && <WaBizPick wa={wa} form={form} set={(o) => setS({ wa: { ...wa, mode: "biz", ...o } })} />}
      {wa.enabled && wmode === "hook" && <>
        {!wa.hook && !gwa.webhook && <p className="fb2-warn">Add your WhatsApp webhook in <a href="#" onClick={(e) => { e.preventDefault(); onIntegrations(); }}>Integrations</a> first.</p>}
        <label>Message<textarea rows={3} value={wa.msg ?? ""} placeholder={gwa.template} onChange={(e) => setS({ wa: { ...wa, msg: e.target.value } })} /></label>
        <div className="fb2-vars">{form.fields.filter((x) => !/heading|utm/.test(x.type)).map((x) => <button key={x.id} onClick={() => setS({ wa: { ...wa, msg: (wa.msg ?? gwa.template ?? "") + ` {{${x.name}}}` } })}>{`{{${x.name}}}`}</button>)}</div>
        <label>Webhook for this form <small>(optional)</small><input value={wa.hook || ""} placeholder={gwa.webhook || "https://…"} onChange={(e) => setS({ wa: { ...wa, hook: e.target.value.trim() } })} /></label>
      </>}
    </Sec>
    <Sec title="✉️ Email automation" open={!!em.enabled}>
      <label className="fb2-tog"><input type="checkbox" checked={!!em.enabled} onChange={(e) => setE({ enabled: e.target.checked })} /><i />Email automation</label>
      {em.enabled && <>
        {!mailReady && <p className="fb2-warn">Connect an email service in <a href="#" onClick={(e) => { e.preventDefault(); onIntegrations(); }}>Integrations → Email</a> first.</p>}
        <label className="fb2-tog"><input type="checkbox" checked={em.auto !== false} onChange={(e) => setE({ auto: e.target.checked })} /><i />Email the person who submitted</label>
        {em.auto !== false && <>
          {!form.fields.some((x) => x.type === "email") && <div className="fb2-fix"><span>No <b>Email</b> field — nowhere to send.</span><button onClick={() => insert("email", 1)}>＋ Add Email</button></div>}
          <label>Subject<input value={em.subject ?? ""} placeholder="Thanks for registering, {{name}}!" onChange={(e) => setE({ subject: e.target.value })} /></label>
          <label>Message<textarea rows={6} value={em.body ?? ""} placeholder={"Hi {{name}},\n\nThank you! We received your details."} onChange={(e) => setE({ body: e.target.value })} /></label>
          <div className="fb2-vars">{VARS.map((v) => <button key={v} onClick={() => setE({ body: (em.body || "") + `{{${v}}}` })}>{`{{${v}}}`}</button>)}</div>
          <MailDesign em={em} setE={setE} color={s.color} />
        </>}
        <label className="fb2-tog"><input type="checkbox" checked={!!em.notify} onChange={(e) => setE({ notify: e.target.checked })} /><i />Email me every new submission</label>
        {em.notify && <label>Send to<input value={em.ownerEmail ?? ""} placeholder={gem.ownerEmail || "you@yourbrand.com"} onChange={(e) => setE({ ownerEmail: e.target.value.trim() })} /></label>}
      </>}
    </Sec>
    <Sec title="💳 Payment" open={!!pay.enabled}>
      <label className="fb2-tog"><input type="checkbox" checked={!!pay.enabled} onChange={(e) => setS({ pay: { amount: 21, mode: gpay.razorpayKey ? "razorpay" : "upi", ...pay, enabled: e.target.checked } })} /><i />Collect a payment</label>
      {pay.enabled && <>
        <label>Amount (₹)<input type="number" min="1" value={pay.amount || ""} onChange={(e) => setS({ pay: { ...pay, amount: +e.target.value } })} /></label>
        <label>How people pay<select value={pay.mode || "razorpay"} onChange={(e) => setS({ pay: { ...pay, mode: e.target.value } })}><option value="razorpay">Razorpay checkout</option><option value="upi">Direct UPI (QR + button)</option><option value="link">Payment link</option></select></label>
        {(pay.mode || "razorpay") === "razorpay" && <label>Razorpay Key ID <small>(optional — uses Integrations)</small><input value={pay.key || ""} placeholder={gpay.razorpayKey || "rzp_live_…"} onChange={(e) => setS({ pay: { ...pay, key: e.target.value.trim() } })} /></label>}
        {pay.mode === "upi" && <><label>UPI ID<input value={pay.upi || ""} placeholder={gpay.upiId || "yourname@okhdfcbank"} onChange={(e) => setS({ pay: { ...pay, upi: e.target.value.trim() } })} /></label>
          <label>Payee name<input value={pay.payee || ""} placeholder={gpay.payee || form.name} onChange={(e) => setS({ pay: { ...pay, payee: e.target.value } })} /></label></>}
        {pay.mode === "link" && <label>Payment link<input value={pay.link || ""} placeholder="https://rzp.io/l/your-link" onChange={(e) => setS({ pay: { ...pay, link: e.target.value.trim() } })} /></label>}
        <label>Description at checkout<input value={pay.desc || ""} placeholder={form.name} onChange={(e) => setS({ pay: { ...pay, desc: e.target.value } })} /></label>
        <p className="fb2-help">The price is added to the button, e.g. “Register now · ₹{(pay.amount || 0).toLocaleString("en-IN")}”. Test payments with <b>Preview</b> → open the share link.</p>
      </>}
    </Sec>
  </div>;

  return (
    <div className="fb2">
      {jt && <JourneyTest html={formPageHtml(form, integ)} form={form} title={form.name} onClose={() => setJt(false)} />}
      {/* ---------- top bar ---------- */}
      <header className="fb2-top">
        <button className="fb2-ib" onClick={onBack} title="Back to Forms"><Icon n="back" s={18} /></button>
        <input className="fb2-name" value={form.name} onChange={(e) => up({ name: e.target.value })} aria-label="Form name" />
        <span className={"fb2-saved" + (onLive && dirty ? " draft" : "")} title={onLive && dirty ? "Your changes are saved in the builder. Click “Save & update live” to put them on the live form." : "Saved"}><i />{onLive && dirty ? "Draft" : "Saved"}</span>
        {onLive && <button className={"fb2-live" + (dirty ? " on" : "")} onClick={goLive} disabled={going} title="Put your changes on the form link and on every live page that uses this form">{going ? "Updating…" : dirty ? "💾 Save & update live" : "✓ Live"}</button>}
        <div className="fb2-mtabs" role="tablist">{[["build", "Edit"], ["subs", `Submissions${formLeads.length ? " · " + formLeads.length : ""}`], ["share", "Share & embed"]].map(([k, l]) => <button key={k} className={main === k ? "on" : ""} onClick={() => setMain(k)}>{l}</button>)}</div>
        <div className="grow" />
        {main === "build" && <div className="fb2-dev">{[["desktop", "desktop"], ["mobile", "mobile"]].map(([k, ic]) => <button key={k} className={dev === k ? "on" : ""} title={k} onClick={() => setDev(k)}><Icon n={ic} s={16} /></button>)}</div>}
        <button className="fb2-ib" title="Undo (Ctrl+Z)" disabled={!hist.current.past.length} onClick={undo}><Icon n="undo" s={16} /></button>
        <button className="fb2-ib" title="Redo (Ctrl+Y)" disabled={!hist.current.future.length} onClick={redo}><Icon n="redo" s={16} /></button>
        <button className="fb2-btn jt-open" onClick={() => setJt(true)} title="Test this form like a visitor">🧪<span className="fb2-hide2"> Test</span></button>
        <button className="fb2-btn" onClick={() => setPrev(true)} title="Preview"><Icon n="eye" s={15} /><span className="fb2-hide2">Preview</span></button>
        <button className="fb2-btn" onClick={() => copy(embed, () => flash("Embed code copied"))}><Icon n="code" s={15} /><span className="fb2-hide">Embed</span></button>
        <button className="fb2-btn y" onClick={() => { if (!form.live) goLive(); copy(formUrl(form.id), () => flash("Share link copied")); }}><Icon n="link" s={15} /><span className="fb2-hide2">Copy link</span></button>
      </header>
      {form.fromPage && <div className="fb2-frompage"><b>📄 This form came from your page.</b><span>Edit it here like any form — fields, colours, button, automations. On {usedOn ? `the page${usedOn > 1 ? "s" : ""} it is on` : "its page"} it still shows the page's own design{usedOn ? "" : " (the page doesn't use it right now)"}.</span>
        {usedOn > 0 && onUsePage && <button className="fb2-btn y" onClick={() => { if (window.confirm("Show this builder version of the form on the page" + (usedOn > 1 ? "s" : "") + "? The page's own form design is replaced (you can go back with the page's version history). After this, every change you make here updates the page too.")) { onUsePage(form); flash("The page now uses this form — changes here update it"); } }}>Use this design on the page</button>}</div>}

      {main === "build" && <div className="fb2-grid">
        {/* ---------- left: elements ---------- */}
        <aside className="fb2-left">
          <div className="fb2-lh"><b>Form elements</b><small>Drag onto the form, or click to add</small></div>
          <label className="fb2-search"><Icon n="search" s={14} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search elements" /></label>
          {filtered.map(([g, list]) => <div key={g} className="fb2-grp"><span>{g}</span><div className="fb2-els">{list.map(([key, l, ic]) => (
            <button key={key} className="fb2-el" draggable onDragStart={(e) => { drag.current = { key }; try { e.dataTransfer.setData("text/plain", key); e.dataTransfer.effectAllowed = "copy"; } catch { /* old browsers */ } }} onDragEnd={endDrag} onClick={() => insert(key, f ? form.fields.indexOf(f) + 1 : undefined)} title={`Add ${l}`}>
              <Icon n={ic} s={18} /><span>{l}</span></button>))}</div></div>)}
          <div className="fb2-grp"><span>Submit</span><div className="fb2-els"><button className="fb2-el" onClick={() => setSel("__submit")}><Icon n="button" s={18} /><span>Button</span></button><button className="fb2-el" onClick={() => setSel("__title")}><Icon n="heading" s={18} /><span>Title</span></button></div></div>
        </aside>

        {/* ---------- centre: the real form on a dotted canvas ---------- */}
        <div className="fb2-cv" ref={cv} onClick={(e) => { if (e.target === e.currentTarget) setSel(null); }} onScroll={place} onDragOver={onDragOver} onDrop={onDrop} onDragLeave={(e) => { if (!cv.current.contains(e.relatedTarget)) setDrop(null); }}>
          <div className={"fb2-page " + dev} style={{ background: pageBgCss(s), backgroundSize: "cover", backgroundPosition: "center" }}>
            <div className="fb2-form" ref={fb} onClick={pick} onDragStart={onCanvasDragStart} onDragEnd={endDrag} dangerouslySetInnerHTML={{ __html: html }} />
            {!form.fields.length && <div className="fb2-empty"><Icon n="plus" s={20} /><b>Drag elements here</b><small>or click any element on the left</small></div>}
          </div>
          {drop && <div className="fb2-dz" style={{ top: drop.top, left: drop.left, width: drop.w }}><span>{drag.current && drag.current.key ? "Add " + elName(drag.current.key) : "Move here"}</span></div>}
          {tb && !drop && <div className="fb2-sel" style={{ top: tb.top - 4, left: tb.left - 6, width: tb.w + 12, height: tb.h + 8 }}>
            {tb.field && <div className="fb2-tools" onClick={(e) => e.stopPropagation()}>
              <span className="fb2-grip" title="Drag to move"><Icon n="grip" s={13} /></span>
              <button title="Move up" onClick={() => step(sel, -1)}><Icon n="up" s={13} /></button><button title="Move down" onClick={() => step(sel, 1)}><Icon n="down" s={13} /></button>
              <button title="Duplicate" onClick={() => dup(sel)}><Icon n="copy" s={13} /></button><button title="Delete" onClick={() => del(sel)}><Icon n="trash" s={13} /></button></div>}
          </div>}
          {note && <span className="fb2-note">{note}</span>}
          <p className="fb2-tip">Click any part of the form to edit it · drag fields to reorder · Ctrl+Z to undo</p>
        </div>

        {/* ---------- right: Styles & Options ---------- */}
        <aside className="fb2-right">
          {fieldPanel || titlePanel || btnPanel || <>
            <div className="fb2-rh"><b>Styles &amp; Options</b></div>
            <div className="fb2-rtabs">{[["customize", "Customize"], ["themes", "Themes"], ["ai", "✨ AI"], ["advanced", "Advanced"]].map(([k, l]) => <button key={k} className={side === k ? "on" : ""} onClick={() => setSide(k)}>{l}</button>)}</div>
            {side === "customize" ? customize : side === "themes" ? themes : side === "ai" ? aiPane : advanced}
          </>}
        </aside>
      </div>}

      {main === "subs" && <div className="fb2-wide">
        <div className="fb2-wh"><div><h2>Submissions</h2><p className="mut">{formLeads.length} entr{formLeads.length === 1 ? "y" : "ies"} for this form · all of them are also in Leads.</p></div>{onLeads && <button className="fb2-btn" onClick={onLeads}>Open Leads →</button>}</div>
        {!formLeads.length ? <div className="empty"><b>No submissions yet</b><p className="mut">Share the link or add the form to a page — entries show up here.</p></div>
          : <div className="fb2-table"><table><thead><tr><th>Received</th>{form.fields.filter((x) => !/heading|utm/.test(x.type)).slice(0, 5).map((x) => <th key={x.id}>{x.label}</th>)}<th>Source</th></tr></thead>
            <tbody>{formLeads.slice(0, 200).map((l) => <tr key={l.id}><td>{ago(l.ts)}</td>{form.fields.filter((x) => !/heading|utm/.test(x.type)).slice(0, 5).map((x) => <td key={x.id}>{String((l.data || {})[x.name] ?? "")}</td>)}<td>{(l.data && l.data.utm_source) || l.projectName || l.source || "—"}</td></tr>)}</tbody></table></div>}
      </div>}

      {main === "share" && <div className="fb2-wide fb2-share">
        <section><h3>Add to one of your pages</h3>
          <div className="fb2-two"><select value={target.pid} onChange={(e) => setTarget({ pid: e.target.value, page: "" })}><option value="">Choose a project…</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
            {proj && <select value={target.page} onChange={(e) => setTarget({ ...target, page: e.target.value })}><option value="">Choose a page…</option>{proj.pages.map((p) => <option key={p.id} value={p.id}>{p.name} — {p.file}</option>)}</select>}</div>
          <button className="fb2-btn y" disabled={!target.page} onClick={() => { onAddToPage(form, target.pid, target.page); flash("Form added to the page"); }}>Add form to page</button>
          <p className="fb2-help">Forms stay linked: change them here and every page updates. {usedOn ? `Used on ${usedOn} page${usedOn > 1 ? "s" : ""}.` : ""}</p></section>
        <section><h3>Share link</h3><code className="fb2-code">{formUrl(form.id)}</code><div className="fb2-two"><button className="fb2-btn" onClick={() => copy(formUrl(form.id), () => flash("Link copied"))}>Copy link</button><button className="fb2-btn" onClick={() => window.open(formUrl(form.id), "_blank")}>Open form ↗</button></div></section>
        <section><h3>Embed on another website</h3><textarea className="fb2-code" rows={5} readOnly value={embed} onFocus={(e) => e.target.select()} /><button className="fb2-btn" onClick={() => copy(embed, () => flash("Embed code copied"))}>Copy embed code</button>
          <p className="fb2-help">On other sites the form shows and validates; to collect those entries, add a webhook in Advanced.</p></section>
      </div>}

      {prev && <div className="ov" onClick={() => setPrev(false)}><div className="md fb2-prev" onClick={(e) => e.stopPropagation()}>
        <div className="fb2-pbar"><b>Preview · {form.name}</b><div className="grow" /><div className="fb2-dev">{[["desktop", "desktop"], ["mobile", "mobile"]].map(([k, ic]) => <button key={k} className={dev === k ? "on" : ""} onClick={() => setDev(k)}><Icon n={ic} s={16} /></button>)}</div><button className="fb2-btn" onClick={() => window.open(formUrl(form.id), "_blank")}>Open live ↗</button><button className="fb2-ib" onClick={() => setPrev(false)}>✕</button></div>
        <div className="fb2-pstage"><iframe title="Preview" srcDoc={pageHtml} sandbox="allow-scripts allow-forms" style={{ width: dev === "mobile" ? 390 : "100%" }} /></div>
      </div></div>}
    </div>
  );
}
