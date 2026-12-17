// v210 — WhatsApp templates: create, edit, duplicate, delete, submit to Meta, see Approved / Pending / Rejected (+ why)
import { useMemo, useRef, useState } from "react";
import { XI } from "./waIcons.jsx";
import { WaPhone } from "./WaPhone.jsx";
import { wb, tplBody, tplPart, varCount, fillVars, REASONS, STATUS_PILL, LANGS, langName, fileB64, fmtPhone, myEmail } from "./waKit.js";
import { loadForms, saveForms, phpCall, acctSrv } from "../lib.js";

const CATS = [["MARKETING", "Marketing", "Offers, launches, webinars, reminders to buy"], ["UTILITY", "Utility", "Order / booking updates, receipts, account alerts"], ["AUTHENTICATION", "Authentication", "One-time passwords (OTP) only"]];
const blank = () => ({ name: "", lang: "en", cat: "MARKETING", header: { type: "none", text: "", ex: "" }, body: "", ex: [], footer: "", buttons: [], expiry: 10 });

/* turns a saved template back into the editor's shape */
function toForm0(t) {
  if (t.src) return { ...blank(), ...t.src, id: t.id };
  const h = tplPart(t, "HEADER"), f = tplPart(t, "FOOTER"), b = tplPart(t, "BODY"), bs = tplPart(t, "BUTTONS");
  return { ...blank(), id: t.id, name: t.name, lang: t.lang, cat: t.cat || "MARKETING",
    header: h ? (h.format === "TEXT" ? { type: "text", text: h.text || "", ex: (h.example && h.example.header_text && h.example.header_text[0]) || "" } : { type: String(h.format || "image").toLowerCase(), handle: (h.example && h.example.header_handle && h.example.header_handle[0]) || "" }) : { type: "none", text: "" },
    body: (b && b.text) || "", ex: (b && b.example && b.example.body_text && b.example.body_text[0]) || [], footer: (f && f.text) || "",
    buttons: bs ? bs.buttons.map((x) => ({ type: x.type, text: x.text || "", url: x.url || "", phone: x.phone_number || "", ex: "" })) : [] };
}

/* v247: every editor field always exists (old drafts / Meta templates miss some) — fixes the header-switch crash */
function normForm(f, t = {}) {
  const h = { type: "none", text: "", ex: "", ...(f.header || {}) };
  ["text", "ex"].forEach((k) => { if (typeof h[k] !== "string") h[k] = h[k] == null ? "" : String(h[k]); });
  if (!h.prev && t.hurl) h.prev = t.hurl;
  if (!h.prev && /^https:\/\//.test(h.handle || "") && h.type === "image") h.prev = h.handle;
  return { ...f, header: h, body: typeof f.body === "string" ? f.body : "", footer: typeof f.footer === "string" ? f.footer : "",
    ex: Array.isArray(f.ex) ? f.ex : [], buttons: Array.isArray(f.buttons) ? f.buttons.map((b) => ({ type: "QUICK_REPLY", text: "", url: "", phone: "", ex: "", ...b })) : [] };
}
function toForm(t) { return normForm(toForm0(t), t); }

/* v247: a clean bin icon (instead of the emoji) */
export const TrashI = ({ s = 14 }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M19 6l-1 14H6L5 6" /><path d="M10 11v6M14 11v6" /></svg>;

/* the WhatsApp-style message bubble used in previews */
export function WaBubble({ t, vals = [], hdrVal = "", hdrUrl = "", compact, onPick, active }) {
  if (!t) return null;
  const isAuth = t.cat === "AUTHENTICATION";
  /* v247: in the editor, every part of the message can be clicked to jump to its field */
  const P = (k) => onPick ? { "data-pk": k, role: "button", tabIndex: 0, title: "Click to edit", onClick: (e) => { e.stopPropagation(); onPick(k); }, onKeyDown: (e) => { if (e.key === "Enter") onPick(k); } } : {};
  const pc = (k, c = "") => c + (onPick ? " wbt-pk" + (active === k ? " on" : "") : "");
  const h = t.header || {}, body = isAuth ? "123456 is your verification code. For your security, do not share this code." : fillVars(t.body, vals.length ? vals : t.ex || []);
  return (
    <div className={"wbt-bub" + (compact ? " sm" : "")}>
      {h.type === "text" && (h.text || onPick) && <b className={pc("header", "wbt-h")} {...P("header")}>{h.text ? fillVars(h.text, [hdrVal || h.ex || "{{1}}"]) : <i className="mut">Header text…</i>}</b>}
      {["image", "video", "document"].includes(h.type) && <div className={pc("header", "wbt-media " + h.type + ((hdrUrl || h.prev) && h.type === "image" ? " has" : ""))} {...P("header")}>{(hdrUrl || h.prev) && h.type === "image" ? <img src={hdrUrl || h.prev} alt="" onError={(e) => { e.currentTarget.style.display = "none"; e.currentTarget.parentNode.classList.remove("has"); }} /> : null}<span>{h.type === "image" ? "🖼 Picture" : h.type === "video" ? "🎬 Video" : "📄 PDF"}</span></div>}
      <p className={pc("body")} {...P("body")}>{body || <i className="mut">Your message text…</i>}</p>
      {!isAuth && (t.footer || onPick) && <small className={pc("footer", "wbt-f")} {...P("footer")}>{t.footer || (onPick ? <i className="mut">Footer (optional)</i> : null)}</small>}
      {isAuth && <small className="wbt-f">This code expires in {t.expiry || 10} minutes.</small>}
      <span className="wbt-time">11:45 AM</span>
      {(isAuth ? [{ type: "OTP", text: "Copy code" }] : t.buttons || []).filter((b) => b.text).map((b, i) => <div key={i} className={pc("btn" + i, "wbt-btn")} {...(isAuth ? {} : P("btn" + i))}>{b.type === "URL" ? "↗ " : b.type === "PHONE_NUMBER" ? "📞 " : b.type === "OTP" ? "⧉ " : "↩ "}{b.text}</div>)}
    </div>
  );
}
const fromSaved = (t) => toForm(t);

export default function WaTemplates({ me, tpls, tplsLoaded, loadTpls, go }) {
  const [edit, setEdit] = useState(null), [busy, setBusy] = useState(""), [msg, setMsg] = useState(""), [f, setF] = useState("all"), [q, setQ] = useState("");
  const sync = async () => { setBusy("sync"); setMsg(""); try { const l = await loadTpls(true); setMsg(`Synced ${l.filter((t) => !t.local).length} templates from Meta.`); } catch (e) { setMsg(e.message); } setBusy(""); };
  const del = async (t) => { if (!window.confirm(`Delete template "${t.name}"${t.local ? "" : " from Meta too"}? This can't be undone.`)) return; setBusy(t.id); try { await wb("tpl_del", { id: t.id }); await loadTpls(false); } catch (e) { setMsg(e.message); } setBusy(""); };
  const shown = useMemo(() => tpls.filter((t) => (f === "all" || (f === "DRAFT" ? t.local : t.status === f)) && (!q || t.name.includes(q.toLowerCase().replace(/\s+/g, "_")))), [tpls, f, q]);
  const count = (s) => tpls.filter((t) => (s === "DRAFT" ? t.local : t.status === s)).length;
  const [prev, setPrev] = useState(null);
  if (edit) return <Builder me={me} init={edit} onClose={() => setEdit(null)} onSaved={async () => { await loadTpls(false); setEdit(null); }} />;
  return (
    <div className="wbt">
      <div className="wbt-bar">
        <div className="wbt-fl">{[["all", "All", tpls.length], ["APPROVED", "Approved", count("APPROVED")], ["PENDING", "Pending", count("PENDING")], ["REJECTED", "Rejected", count("REJECTED")], ["DRAFT", "Drafts", count("DRAFT")]].map(([k, l, n]) => <button key={k} className={f === k ? "on" : ""} onClick={() => setF(k)}>{l}<b>{n}</b></button>)}</div>
        <input className="wbt-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search templates" />
        <button className="wbz-btn ghost" disabled={busy === "sync" || !me.connected} onClick={sync}>{busy === "sync" ? "Syncing…" : "⟳ Sync from Meta"}</button>
        <button className="wbz-btn" onClick={() => setEdit(blank())}>＋ New template</button>
      </div>
      {msg && <div className="wbz-note">{msg}<button onClick={() => setMsg("")}><XI /></button></div>}
      {!me.connected && <div className="wbi-warn"><b>Connect WhatsApp</b> to submit templates to Meta. You can still write drafts now. <button onClick={() => go("connect")}>Connect →</button></div>}
      <div className="wbt-grid">
        {shown.map((t, ix) => { const [lab, cls] = STATUS_PILL[t.local ? "DRAFT" : t.status] || [t.status, "mut"]; const fm = fromSaved(t); return (
          <div key={t.id} className={"wbt-card st-" + cls} style={{ "--k": Math.min(ix, 10) }}>
            <div className="wbt-card-h"><div><b>{t.name}</b><small>{(CATS.find((c) => c[0] === t.cat) || [0, t.cat])[1]} · {langName(t.lang)}</small></div><span className={"wbz-pill " + cls}>{lab}</span></div>
            <div className="wbt-chatbg"><WaBubble t={fm} compact /></div>
            {t.status === "REJECTED" && <div className="wbt-why"><b>Why rejected:</b> {REASONS[t.reason] || t.reason || "Meta didn't give a reason — check the text and sample values, then submit again."}</div>}
            {t.status === "PENDING" && <div className="wbt-why warn">⏳ Waiting for Meta's review — most templates are checked within a few minutes, some take up to 24 hours. This updates by itself.</div>}
            <div className="wbt-acts">
              <button onClick={() => setPrev(t)}>👁 Preview</button>
              <button onClick={() => setEdit(fm)}>✏️ Edit</button>
              <button title="Duplicate" onClick={() => setEdit({ ...fm, id: undefined, name: t.name + "_copy" })}>⧉ Copy</button>
              <button className="bad wbt-delb" title="Delete" aria-label="Delete" disabled={busy === t.id} onClick={() => del(t)}><TrashI /></button>
            </div>
          </div>); })}
        {prev && <TplPreview me={me} t={prev} onClose={() => setPrev(null)} onEdit={() => { setEdit(fromSaved(prev)); setPrev(null); }} />}
        {!shown.length && <div className="wbt-empty">{!tplsLoaded ? "Loading templates…" : tpls.length ? "No templates match." : <><b>No templates yet.</b><span>Templates are pre-approved messages. WhatsApp needs them to start a chat or send campaigns.</span><button className="wbz-btn" onClick={() => setEdit(blank())}>＋ Create your first template</button></>}</div>}
      </div>
    </div>
  );
}

/* v264: full preview of a template (picture in its own shape, buttons) + which forms send it automatically */
function TplPreview({ me, t, onClose, onEdit }) {
  const fm = fromSaved(t), ok = t.status === "APPROVED" && !t.local, E = myEmail();
  const [forms, setForms] = useState(() => loadForms(E).filter((f) => f && f.id && !f.deleted)), [busy, setBusy] = useState(""), [msg, setMsg] = useState("");
  const nv = varCount(fm.body || "");
  const on = (f) => { const w = (f.settings && f.settings.wa) || {}; return !!w.enabled && w.mode !== "hook" && w.tpl === t.name && w.lang === t.lang; };
  const other = (f) => { const w = (f.settings && f.settings.wa) || {}; return w.enabled && w.mode !== "hook" && w.tpl && !(w.tpl === t.name && w.lang === t.lang) ? w.tpl : ""; };
  const toggle = async (f) => {
    const yes = !on(f), old = (f.settings && f.settings.wa) || {};
    const wa = yes ? { ...old, enabled: true, mode: "biz", tpl: t.name, lang: t.lang, vars: old.tpl === t.name && Array.isArray(old.vars) ? old.vars : Array.from({ length: nv }, (_, i) => (i === 0 ? "{{name}}" : "")) } : { ...old, enabled: false };
    setBusy(f.id); setMsg("");
    try {
      await phpCall(acctSrv(), { action: "form_wa", fid: f.id, wa });
      const all = loadForms(E).map((x) => (x.id === f.id ? { ...x, settings: { ...(x.settings || {}), wa } } : x));
      saveForms(E, all); window.dispatchEvent(new CustomEvent("lb-cloud-pull", { detail: ["lb_forms_"] }));
      setForms(all.filter((x) => x && x.id && !x.deleted));
      setMsg(yes ? `“${f.name || "Form"}” now sends this template to every new sign-up.` + (nv > 1 ? " Fill the other {{variables}} in the form's WhatsApp settings." : "") : `“${f.name || "Form"}” stopped sending it.`);
    } catch (e) { setMsg(e.message); }
    setBusy("");
  };
  return <div className="wbz-modal" onClick={onClose}><div className="wbz-dlg wide wbt-pv" onClick={(e) => e.stopPropagation()}>
    <div className="wbt-pv-h"><div><b>{t.name}</b><small>{(CATS.find((c) => c[0] === t.cat) || [0, t.cat])[1]} · {langName(t.lang)}</small></div><button className="wbz-x" onClick={onClose} aria-label="Close"><XI /></button></div>
    <div className="wbt-pv-g">
      <div className="wbt-pv-ph"><WaPhone name={me.vname || "Crecapo"}><WaBubble t={fm} /></WaPhone></div>
      <div className="wbt-pv-side">
        <h4>Send automatically when a form is filled</h4>
        {!ok ? <p className="wbz-sub">Meta must approve this template first — then you can pick forms here.</p>
          : !forms.length ? <p className="wbz-sub">No forms yet. Make one in <b>Forms</b>, then come back.</p>
          : <div className="wbt-pv-fl">{forms.map((f) => <label key={f.id} className={on(f) ? "on" : ""}><input type="checkbox" checked={on(f)} disabled={busy === f.id} onChange={() => toggle(f)} /><span><b>{f.name || "Untitled form"} <em className="wbt-pv-fm">{(f.fields || []).length} fields{f.updated ? " · edited " + new Date(f.updated).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : ""}</em></b>{other(f) && !on(f) && <small>Now sends “{other(f)}” — ticking switches it to this one</small>}{on(f) && <small>✓ Sends this template to every new sign-up</small>}</span></label>)}</div>}
        {msg && <p className="wbt-pv-msg">{msg}</p>}
        <p className="wbz-sub">The person's name goes into {"{{1}}"}. The sign-up also appears in Inbox as a lead.</p>
        <div className="wbt-pv-a"><button className="wbz-btn ghost" onClick={onEdit}>✏️ Edit template</button><button className="wbz-btn" onClick={onClose}>Done</button></div>
      </div>
    </div>
  </div></div>;
}

function Builder({ me, init, onClose, onSaved }) {
  const [t, setT] = useState(() => normForm(init, init)), [busy, setBusy] = useState(""), [err, setErr] = useState(""), [act, setAct] = useState("");
  const bodyRef = useRef(null), fileRef = useRef(null), formRef = useRef(null);
  /* v247: click a part of the phone preview → its field is shown, highlighted and focused */
  const pick = (k) => {
    setAct(k); const box = formRef.current; if (!box) return;
    let el = box.querySelector(`[data-fk="${k}"]`);
    if (!el && k.startsWith("btn")) el = box.querySelector('[data-fk="buttons"]');
    if (!el && k === "footer") el = box.querySelector('[data-fk="footer"]');
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.remove("wbt-glow"); void el.offsetWidth; el.classList.add("wbt-glow");
    setTimeout(() => { const i = el.querySelector("input:not([type=file]),textarea,button"); if (i) i.focus({ preventScroll: true }); }, 250);
  };
  const fk = (k) => ({ "data-fk": k, onFocus: () => setAct(k) });
  const up = (o) => setT((x) => ({ ...x, ...o })), upH = (o) => setT((x) => ({ ...x, header: { ...x.header, ...o } }));
  const nv = varCount(t.body), isAuth = t.cat === "AUTHENTICATION", isMeta = t.id && /^\d+$/.test(String(t.id));
  const addVar = () => { const el = bodyRef.current, n = nv + 1, ins = `{{${n}}}`, s = el ? el.selectionStart : t.body.length; up({ body: t.body.slice(0, s) + ins + t.body.slice(s) }); setTimeout(() => { if (el) { el.focus(); el.selectionStart = el.selectionEnd = s + ins.length; } }, 0); };
  const pickFile = async (file) => { if (!file) return; if (file.size > 15e6) { setErr("The sample file must be under 15 MB."); return; } upH({ b64: await fileB64(file), mime: file.type, fname: file.name, prev: file.type.startsWith("image/") ? URL.createObjectURL(file) : "", handle: "" }); };
  const save = async (submit) => {
    setBusy(submit ? "submit" : "draft"); setErr("");
    try { const { prev, ...header } = t.header || {}; void prev; await wb("tpl_save", { tpl: { ...t, header }, submit: submit ? 1 : 0 }); onSaved(); }
    catch (e) { setErr(e.message); }
    setBusy("");
  };
  const btnAdd = (type) => t.buttons.length < 10 && up({ buttons: [...t.buttons, { type, text: type === "QUICK_REPLY" ? "Interested" : type === "URL" ? "Visit website" : "Call us", url: "https://", phone: "", ex: "" }] });
  return (
    <div className="wbt-b">
      <div className="wbt-b-form" ref={formRef}>
        <div className="wbt-b-top"><button className="wbz-btn ghost" onClick={onClose}>← Back</button><h2>{t.id ? "Edit template" : "New template"}</h2></div>
        <div className="wbz-cols2">
          <label className="wbz-f"><span>Template name</span><input value={t.name} disabled={!!isMeta} onChange={(e) => up({ name: e.target.value.toLowerCase().replace(/[^a-z0-9_ ]/g, "").replace(/ /g, "_") })} placeholder="webinar_reminder" /><small>Small letters, numbers and _ only.{isMeta ? " The name can't change after submitting." : ""}</small></label>
          <label className="wbz-f"><span>Language</span><select value={t.lang} disabled={!!isMeta} onChange={(e) => up({ lang: e.target.value })}>{LANGS.map(([c, l]) => <option key={c} value={c}>{l}</option>)}</select></label>
        </div>
        <div className="wbz-f"><span>Category</span><div className="wbt-cats">{CATS.map(([c, l, d]) => <button key={c} type="button" className={t.cat === c ? "on" : ""} onClick={() => up({ cat: c })}><b>{l}</b><small>{d}</small></button>)}</div></div>
        {isAuth ? <label className="wbz-f"><span>Code expires after (minutes)</span><input type="number" min="1" max="90" value={t.expiry} onChange={(e) => up({ expiry: e.target.value })} /><small>Meta writes the OTP message itself: "123456 is your verification code" with a Copy code button.</small></label> : <>
          <div className="wbz-f" {...fk("header")}><span>Header <em>(optional)</em></span>
            <div className="wbt-seg">{[["none", "None"], ["text", "Text"], ["image", "Picture"], ["video", "Video"], ["document", "PDF"]].map(([k, l]) => <button key={k} type="button" className={t.header.type === k ? "on" : ""} onClick={() => upH({ type: k })}>{l}</button>)}</div>
            {t.header.type === "text" && <><input value={t.header.text || ""} maxLength={60} onChange={(e) => upH({ text: e.target.value })} placeholder="Free AI Masterclass for {{1}}" />{(t.header.text || "").includes("{{1}}") && <input className="wbt-ex" value={t.header.ex || ""} onChange={(e) => upH({ ex: e.target.value })} placeholder="Sample for {{1}}, e.g. Komal" />}</>}
            {["image", "video", "document"].includes(t.header.type) && <div className="wbt-up"><button type="button" className="wbz-btn ghost" onClick={() => fileRef.current.click()}>⬆ {t.header.fname || t.header.handle ? "Change sample" : "Upload a sample " + (t.header.type === "document" ? "PDF" : t.header.type)}</button><span>{t.header.fname || (t.header.handle ? "Sample saved with Meta" : "Meta needs one sample. In campaigns you can use any link.")}</span><input ref={fileRef} type="file" hidden accept={t.header.type === "image" ? "image/jpeg,image/png" : t.header.type === "video" ? "video/mp4" : "application/pdf"} onChange={(e) => pickFile(e.target.files[0])} />{!me.app_id && <small className="bad">Add your Meta App ID in Connect to upload header samples.</small>}</div>}
          </div>
          <label className="wbz-f" {...fk("body")}><span>Message text</span><textarea ref={bodyRef} rows={6} maxLength={1024} value={t.body} onChange={(e) => up({ body: e.target.value })} placeholder={"Hi {{1}} 👋\nOur free live class on landing pages starts {{2}}. Seats are limited — tap Register to book yours."} />
            <span className="wbt-tools"><button type="button" onClick={addVar}>＋ Add variable {`{{${nv + 1}}}`}</button><small>{t.body.length}/1024 · *bold* _italic_</small></span></label>
          {nv > 0 && <div className="wbz-f"><span>Sample values <em>(Meta checks these)</em></span><div className="wbt-exs">{Array.from({ length: nv }, (_, i) => <label key={i}><b>{`{{${i + 1}}}`}</b><input value={t.ex[i] || ""} onChange={(e) => { const ex = [...t.ex]; ex[i] = e.target.value; up({ ex }); }} placeholder={i === 0 ? "Komal" : i === 1 ? "Sunday 7 PM" : "sample"} /></label>)}</div></div>}
          <label className="wbz-f" {...fk("footer")}><span>Footer <em>(optional)</em></span><input value={t.footer} maxLength={60} onChange={(e) => up({ footer: e.target.value })} placeholder={t.cat === "MARKETING" ? "Reply STOP to unsubscribe" : "Crecapo"} /></label>
          <div className="wbz-f" {...fk("buttons")}><span>Buttons <em>(optional)</em></span>
            {t.buttons.map((b, i) => <div key={i} className="wbt-brow" {...fk("btn" + i)}>
              <select value={b.type} onChange={(e) => { const bs = [...t.buttons]; bs[i] = { ...b, type: e.target.value }; up({ buttons: bs }); }}><option value="QUICK_REPLY">Quick reply</option><option value="URL">Website link</option><option value="PHONE_NUMBER">Call phone</option></select>
              <input value={b.text} maxLength={25} onChange={(e) => { const bs = [...t.buttons]; bs[i] = { ...b, text: e.target.value }; up({ buttons: bs }); }} placeholder="Button text" />
              {b.type === "URL" && <input value={b.url} onChange={(e) => { const bs = [...t.buttons]; bs[i] = { ...b, url: e.target.value }; up({ buttons: bs }); }} placeholder="https://crecapo.tech/register  (add {{1}} at the end for a personal link)" />}
              {b.type === "PHONE_NUMBER" && <input value={b.phone} onChange={(e) => { const bs = [...t.buttons]; bs[i] = { ...b, phone: e.target.value }; up({ buttons: bs }); }} placeholder="+91 98765 43210" />}
              <button type="button" className="wbt-x" onClick={() => up({ buttons: t.buttons.filter((_, j) => j !== i) })}><XI /></button>
            </div>)}
            <div className="wbt-badd"><button type="button" onClick={() => btnAdd("QUICK_REPLY")}>＋ Quick reply</button><button type="button" onClick={() => btnAdd("URL")}>＋ Website link</button><button type="button" onClick={() => btnAdd("PHONE_NUMBER")}>＋ Call button</button></div>
          </div>
        </>}
        {err && <div className="wbi-err">{err}</div>}
        <div className="wbt-b-save"><button className="wbz-btn ghost" disabled={!!busy || !!isMeta} onClick={() => save(false)}>{busy === "draft" ? "Saving…" : "Save draft"}</button><button className="wbz-btn wa" disabled={!!busy || !me.connected} onClick={() => save(true)}>{busy === "submit" ? "Submitting…" : isMeta ? "Submit changes to Meta" : "Submit to Meta for approval"}</button></div>
        <p className="wbz-sub">Tips for quick approval: write a clear purpose, don't start or end with a variable, use real-looking samples, and choose Marketing for anything promotional.</p>
      </div>
      <div className="wbt-b-prev"><b className="wbt-prev-h">Preview</b><WaPhone name={me.vname || "Crecapo"}><WaBubble t={t} onPick={isAuth ? undefined : pick} active={act} /></WaPhone><small className="wbz-sub">This is how customers see it. Click any part of the message to edit it.</small></div>
    </div>
  );
}

/* send one approved template to one contact (used in the Inbox) */
export function TplSend({ tpls, loadTpls, contact, onClose, onSent, go }) {
  const ok = tpls.filter((t) => t.status === "APPROVED");
  const [sel, setSel] = useState(ok[0] ? ok[0].id : ""), [vals, setVals] = useState({}), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [syncing, setSyncing] = useState(false);
  const t = ok.find((x) => x.id === sel), fm = t ? toForm(t) : null, nv = fm ? varCount(fm.body) : 0, first = String(contact.n || "").split(/\s+/)[0];
  const v = (i) => (vals[i] !== undefined ? vals[i] : i === 0 && first ? first : "");
  const hdrNeeds = fm && (fm.header.type === "text" ? (fm.header.text || "").includes("{{1}}") : ["image", "video", "document"].includes(fm.header.type));
  const urlBtn = fm && fm.buttons.find((b) => b.type === "URL" && b.url.includes("{{1}}"));
  const send = async () => {
    setBusy(true); setErr("");
    try {
      const body = Array.from({ length: nv }, (_, i) => v(i));
      if (body.some((x) => !String(x).trim())) throw new Error("Fill every variable.");
      const r = await wb("send", { p: contact.p, tpl: { name: t.name, lang: t.lang, body, hdr: hdrNeeds ? { type: fm.header.type, v: vals.h || "" } : null, btn: urlBtn ? vals.b || "" : null } });
      onSent(r.msg);
    } catch (e) { setErr(e.message); }
    setBusy(false);
  };
  return <div className="wbz-modal" onClick={onClose}><div className="wbz-dlg wide" onClick={(e) => e.stopPropagation()}>
    <h3>Send a template to {contact.n || fmtPhone(contact.p)}</h3>
    {!ok.length ? <div className="wbt-empty"><b>No approved templates yet.</b><span>Create one in Templates and wait for Meta to approve it (usually minutes).</span><div className="wbz-row"><button className="wbz-btn ghost" disabled={syncing} onClick={async () => { setSyncing(true); try { await loadTpls(true); } catch (e) { setErr(e.message); } setSyncing(false); }}>{syncing ? "Syncing…" : "⟳ Sync from Meta"}</button><button className="wbz-btn" onClick={() => { onClose(); go("templates"); }}>Open Templates</button></div>{err && <div className="wbi-err">{err}</div>}</div> :
      <div className="wbt-send">
        <div>
          <label className="wbz-f"><span>Approved template</span><select value={sel} onChange={(e) => { setSel(e.target.value); setVals({}); }}>{ok.map((x) => <option key={x.id} value={x.id}>{x.name} · {langName(x.lang)}</option>)}</select></label>
          {Array.from({ length: nv }, (_, i) => <label key={i} className="wbz-f"><span>{`{{${i + 1}}}`}</span><input value={v(i)} onChange={(e) => setVals({ ...vals, [i]: e.target.value })} placeholder={(fm.ex && fm.ex[i]) || "value"} /></label>)}
          {hdrNeeds && <label className="wbz-f"><span>{fm.header.type === "text" ? "Header {{1}}" : "Header " + fm.header.type + " link (https://…)"}</span><input value={vals.h || ""} onChange={(e) => setVals({ ...vals, h: e.target.value })} placeholder={fm.header.type === "text" ? "value" : "https://crecapo.tech/banner.jpg"} /></label>}
          {urlBtn && <label className="wbz-f"><span>Link ending for "{urlBtn.text}"</span><input value={vals.b || ""} onChange={(e) => setVals({ ...vals, b: e.target.value })} placeholder="e.g. priya" /><small>{urlBtn.url.replace("{{1}}", vals.b || "…")}</small></label>}
          {err && <div className="wbi-err">{err}</div>}
          <div className="wbz-row"><button className="wbz-btn ghost" onClick={onClose}>Cancel</button><button className="wbz-btn wa" disabled={busy} onClick={send}>{busy ? "Sending…" : "Send template"}</button></div>
        </div>
        <div className="wbt-chatbg"><WaBubble t={fm} vals={Array.from({ length: nv }, (_, i) => v(i))} hdrVal={vals.h} /></div>
      </div>}
  </div></div>;
}
export { toForm };
