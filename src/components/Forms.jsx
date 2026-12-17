// LaunchBuilder v103 — Forms.jsx
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import ScratchCard from "./Scratch.jsx";
import Builder from "./FormBuilder.jsx";
import { FORM_TEMPLATES as FT0, FORM_DEF, newForm, uid, ago, formUrl, kvHist, formsOnServer } from "../lib.js";
import { formPageHtml } from "./tools.js";
import { isDeleted } from "../cloud.js";
import JourneyTest from "./JourneyTest.jsx";

/* ================= Forms: templates, drag & drop builder, share link, embed, add to page ================= */
const copy = async (t, done) => { try { await navigator.clipboard.writeText(t); done && done(); } catch { window.prompt("Copy this:", t); } };

/* templates shown right on the Forms page */
/* "Start from scratch" always comes first */
const FORM_TEMPLATES = [...FT0.filter((t) => t.key === "blank"), ...FT0.filter((t) => t.key !== "blank")];

/* ================= v151: bring lost forms back ================= */
/* rebuild an editable form from its page markup (a live form link or a page that uses the form) */
function formFromHtml(id, name, html) {
  const doc = new DOMParser().parseFromString(html, "text/html"), box = doc.querySelector(`[data-lb-formbox="${id}"]`) || doc.querySelector("[data-lb-formbox]");
  if (!box) return null;
  const fm = box.querySelector("form"), tt = box.querySelector('[data-lb-fid="__title"]'), sb = box.querySelector('[data-lb-fid="__submit"] button, button[type=submit]');
  const txt = (n) => (n ? n.textContent.replace(/\s+/g, " ").replace(/\s*\*\s*$/, "").trim() : "");
  const fields = [];
  box.querySelectorAll("[data-lb-fid]").forEach((b) => {
    const fid = b.getAttribute("data-lb-fid"); if (/^__/.test(fid)) return;
    const half = /calc\(50%/.test(b.getAttribute("style") || ""), base = { id: fid || uid(), placeholder: "", required: false, width: half ? "half" : "full", options: [], help: "" };
    if (b.hasAttribute("data-lb-utmbox")) { fields.push({ ...base, type: "utm", label: "Ad tracking (UTM)", name: "utm" }); return; }
    const inp = b.querySelector("textarea, select:not([data-lb-cc]), input:not([type=hidden])"), lab = b.querySelector("label, span");
    let label = txt(lab && lab.childNodes[0] && lab.childNodes[0].nodeType === 3 ? { textContent: lab.childNodes[0].textContent } : lab) || "Field";
    if (!inp) { fields.push({ ...base, type: "heading", label: txt(b) || "Text", name: "" }); return; }
    const nm = inp.getAttribute("name") || "", req = inp.hasAttribute("required"), ph = inp.getAttribute("placeholder") || "";
    const tag = inp.tagName.toLowerCase(), ty = (inp.getAttribute("type") || "").toLowerCase();
    let type = tag === "textarea" ? "textarea" : tag === "select" ? "select" : ty === "tel" ? "tel" : ty === "radio" ? "radio" : ty === "checkbox" ? (b.querySelectorAll("input[type=checkbox]").length > 1 ? "checkboxes" : "consent") : ty || "text";
    let options = [];
    if (type === "select") options = [...inp.querySelectorAll("option")].map((o) => o.textContent.trim()).filter((o) => o && !/^choose/i.test(o));
    if (type === "radio" || type === "checkboxes") options = [...b.querySelectorAll(`input[type=${type === "radio" ? "radio" : "checkbox"}]`)].map((x) => x.value);
    if (type === "consent") label = txt(inp.parentElement);
    fields.push({ ...base, type, label, name: nm, placeholder: ph, required: req || (type === "consent" && inp.hasAttribute("required")), options });
  });
  const btn = sb ? sb.textContent.trim() : "Submit", bg = sb ? (sb.getAttribute("style") || "").match(/background:([^;]+)/) : null;
  return { id, name: name || (fm && fm.getAttribute("data-lb-form")) || "Recovered form", template: "recovered", fields,
    settings: { ...FORM_DEF, title: txt(tt && tt.querySelector("h3")), subtitle: txt(tt && tt.querySelector("p")), submit: btn, success: (fm && fm.getAttribute("data-lb-success")) || FORM_DEF.success, redirect: (fm && fm.getAttribute("data-lb-redirect")) || "", ...(bg && /^#[0-9a-f]{6}$/i.test(bg[1].trim()) ? { color: bg[1].trim() } : {}) },
    created: Date.now(), updated: Date.now(), recovered: true };
}
function Recover({ forms, projects, onAdd, onClose }) {
  const [copies, setCopies] = useState(null), [live, setLive] = useState(null), [err, setErr] = useState(""), [busy, setBusy] = useState("");
  const have = new Set(forms.map((f) => f.id));
  useEffect(() => {
    kvHist("lb_forms_").then((r) => setCopies(r.copies || [])).catch((e) => { setCopies([]); setErr(e.message); });
    formsOnServer().then((r) => setLive(r.forms || [])).catch(() => setLive([]));
  }, []);
  /* forms still inside your pages */
  const inPages = useMemo(() => { const m = new Map(); projects.forEach((p) => p.pages.forEach((pg) => { const re = /data-lb-formbox="([\w-]+)"/g; let x; while ((x = re.exec(pg.html))) if (!have.has(x[1]) && !m.has(x[1])) m.set(x[1], { id: x[1], html: pg.html, where: p.name, name: (pg.html.match(new RegExp(`data-lb-formbox="${x[1]}" data-lb-name="Form: ([^"]*)"`)) || [])[1] }); })); return [...m.values()]; }, [projects]); // eslint-disable-line react-hooks/exhaustive-deps
  const liveNew = (live || []).filter((f) => !have.has(f.id));
  const fromLive = (f) => (f.def && f.def.fields ? { ...f.def, id: f.id } : formFromHtml(f.id, f.name, f.html));
  const restoreCopy = async (c) => { setBusy("c" + c.t); try { const r = await kvHist("lb_forms_", c.t); const list = JSON.parse(r.value || "[]").filter((f) => f && f.id && !have.has(f.id)); if (!list.length) window.alert("Every form in that copy is already in your list."); else onAdd(list); } catch (e) { window.alert(e.message); } setBusy(""); };
  const all = () => { const list = [...liveNew.map(fromLive), ...inPages.filter((x) => !liveNew.some((l) => l.id === x.id)).map((x) => formFromHtml(x.id, x.name, x.html))].filter(Boolean); if (list.length) onAdd(list); };
  const when = (t) => new Date(t * 1000).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  return createPortal(
    <div className="ov fm-ov" onClick={onClose}><div className="md fm-rec" onClick={(e) => e.stopPropagation()}>
      <div className="fm-gh"><div><h3>Recover forms</h3><p className="mut">Bring back forms that went missing. Nothing is removed — recovered forms are added to your list.</p></div><button onClick={onClose}>✕</button></div>
      {err && <p className="ad-warn">{err}</p>}
      <h4>From your live form links &amp; pages</h4>
      {live === null ? <p className="mut">Looking…</p> : !liveNew.length && !inPages.length ? <p className="mut sm">Nothing missing here.</p> : <div className="rec-list">
        {liveNew.map((f) => <div key={f.id} className="rec-row"><div><b>{f.name}</b><small>live form link · {f.t ? when(f.t) : ""}{f.def ? " · full copy" : " · rebuilt from the form"}</small></div><button onClick={() => { const x = fromLive(f); x ? onAdd([x]) : window.alert("This form could not be read."); }}>Bring back</button></div>)}
        {inPages.filter((x) => !liveNew.some((l) => l.id === x.id)).map((x) => <div key={x.id} className="rec-row"><div><b>{x.name || "Form"}</b><small>used on “{x.where}” · rebuilt from the page</small></div><button onClick={() => { const f = formFromHtml(x.id, x.name, x.html); f ? onAdd([f]) : window.alert("This form could not be read."); }}>Bring back</button></div>)}
        {liveNew.length + inPages.length > 1 && <button className="pri rec-all" onClick={all}>Bring back all</button>}
      </div>}
      <h4>Safety copies on your server</h4>
      {copies === null ? <p className="mut">Looking…</p> : !copies.length ? <p className="mut sm">No safety copies yet — from now on one is kept every time forms are removed (and every few hours).</p> : <div className="rec-list">
        {copies.map((c) => <div key={c.t} className="rec-row"><div><b>{when(c.t)} · {c.n} form{c.n === 1 ? "" : "s"}</b><small>{c.names.filter(Boolean).join(", ") || "—"}</small></div><button disabled={busy === "c" + c.t || !c.n} onClick={() => restoreCopy(c)}>{busy === "c" + c.t ? "…" : "Restore"}</button></div>)}
      </div>}
    </div></div>, document.body);
}

function InlineTemplates({ integ, onPick, onPreview, title }) {
  const forms = useMemo(() => Object.fromEntries(FORM_TEMPLATES.map((t) => [t.key, formPageHtml(newForm(t), integ)])), [integ]);
  return (
    <div className="inl-tpl">
      <div className="inl-h"><div><h2>{title}</h2><p className="mut">Pick one, then change every field, colour and automation.</p></div></div>
      <div className="fm-tpls">{FORM_TEMPLATES.map((t) => t.key === "blank" ? (
        <ScratchCard key={t.key} icon="form" text="Build your own form — drag fields in, edit everything." onClick={() => onPick(t)} />) : (
        <div key={t.key} className="fm-t">
          <div className="fm-shot" onClick={() => onPreview(t.key)}><iframe title={t.name} srcDoc={forms[t.key]} sandbox="" tabIndex={-1} loading="lazy" />
            <div className="fm-hov"><button onClick={(e) => { e.stopPropagation(); onPreview(t.key); }}>Preview</button><button className="pri" onClick={(e) => { e.stopPropagation(); onPick(t); }}>Use</button></div></div>
          <b>{t.name}</b><span>{t.note}</span>
        </div>))}</div>
    </div>
  );
}

function Gallery({ onPick, onClose, integ, initial = null }) {
  const forms = useMemo(() => Object.fromEntries(FORM_TEMPLATES.map((t) => [t.key, formPageHtml(newForm(t), integ)])), [integ]);
  const [view, setView] = useState(initial), [dev, setDev] = useState("desktop");
  const cur = view && FORM_TEMPLATES.find((t) => t.key === view);
  useEffect(() => { const k = (e) => { if (e.key === "Escape") { if (view) setView(null); else onClose(); } }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [view, onClose]);
  /* portal: a moved/animated parent would otherwise push the window down and leave a gap at the top */
  return createPortal(
    <div className="ov fm-ov" onClick={onClose}><div className={"md fm-gal" + (cur ? " pv" : "")} onClick={(e) => e.stopPropagation()}>
      {!cur ? <>
        <div className="fm-gh"><div><h3>Start a new form</h3><p className="mut">{FORM_TEMPLATES.length} templates · hover to preview, change every field afterwards.</p></div><button onClick={onClose}>✕</button></div>
        <div className="fm-tpls">{FORM_TEMPLATES.map((t) => (
          <div key={t.key} className="fm-t">
            <div className="fm-shot" onClick={() => setView(t.key)}><iframe title={t.name} srcDoc={forms[t.key]} sandbox="" tabIndex={-1} />
              <div className="fm-hov"><button onClick={(e) => { e.stopPropagation(); setView(t.key); }}>👁 Preview</button><button className="pri" onClick={(e) => { e.stopPropagation(); onPick(t); }}>Use</button></div></div>
            <b>{t.name}</b><span>{t.note}</span>
          </div>))}</div>
      </> : <div className="fm-prev">
        <div className="fm-pbar"><button onClick={() => setView(null)}>← All templates</button><b>{cur.name}</b><div className="grow" />
          <div className="seg2" style={{ width: 210 }}>{[["desktop", "Desktop"], ["mobile", "Mobile"]].map(([k, l]) => <button key={k} className={dev === k ? "on" : ""} onClick={() => setDev(k)}>{l}</button>)}</div>
          <button className="pri" onClick={() => onPick(cur)}>Use this template</button>
          <button className="fm-x" onClick={onClose} title="Close (Esc)" aria-label="Close">✕</button></div>
        <div className="fm-pstage"><iframe title={cur.name} srcDoc={forms[cur.key]} sandbox="" style={{ width: dev === "mobile" ? 390 : "100%" }} /></div>
        <p className="mut sm">{cur.note}. After choosing it you can add/remove fields, change colours, button text, payment, WhatsApp and email automation.</p>
      </div>}
    </div></div>, document.querySelector(".dash") || document.body
  );
}

export default function Forms({ forms, onSave, projects, draftProjects = [], leads, onAddToPage, onLeads, integ, onIntegrations, onLive, onUsePage }) {
  /* v200: two tabs — My forms (everything you saved, shown first) · Scratch & templates (start a new one) */
  const [tab, setTab] = useState(() => { try { return localStorage.getItem("lb_fm_tab") || "mine"; } catch { return "mine"; } });
  const setTabS = (t) => { setTab(t); try { localStorage.setItem("lb_fm_tab", t); } catch { /* */ } };
  const [open, setOpen] = useState(null), [gal, setGal] = useState(false), [menu, setMenu] = useState(null), [rec, setRec] = useState(false), [healed, setHealed] = useState(0), [jt, setJt] = useState(null);
  useEffect(() => { if (!menu) return undefined; const c = () => setMenu(null); window.addEventListener("scroll", c, true); window.addEventListener("resize", c); document.addEventListener("click", c); return () => { window.removeEventListener("scroll", c, true); window.removeEventListener("resize", c); document.removeEventListener("click", c); }; }, [menu]);
  /* v191: every form you made stays in this list until YOU delete it. If one is missing here but your server still has it
     (it is saved there whenever a form is created or published), it is put back automatically — no need for Recover forms. */
  const formsRef = useRef(forms); formsRef.current = forms;
  useEffect(() => { let dead = false;
    formsOnServer().then((r) => { if (dead) return; const have = new Set(formsRef.current.map((f) => f.id));
      const back = (r.forms || []).filter((f) => f && f.id && !have.has(f.id) && !isDeleted(f.id) && f.def && Array.isArray(f.def.fields) && f.def.fields.length).map((f) => ({ ...f.def, id: f.id, name: f.def.name || f.name || "Form" }));
      if (back.length) { onSave([...back, ...formsRef.current.filter((f) => !back.some((x) => x.id === f.id))]); setHealed(back.length); } }).catch(() => {});
    return () => { dead = true; }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const cur = forms.find((x) => x.id === open);
  const countLeads = (f) => leads.filter((l) => l.formId === f.id).length;
  /* v263: every form shows here — with the project(s) it is on. Forms of projects in Drafts are no longer hidden, they carry a "Draft" tag */
  const where = useMemo(() => { const m = new Map(); const add = (list, draft) => list.forEach((p) => p.pages.forEach((pg) => { const re = /data-lb-form-id="([\w-]+)"/g; let x; while ((x = re.exec(pg.html || ""))) { const a = m.get(x[1]) || []; if (!a.some((y) => y.id === p.id)) a.push({ id: p.id, name: p.name || "Untitled project", draft }); m.set(x[1], a); } })); add(projects, false); add(draftProjects, true); return m; }, [draftProjects, projects]);
  const kindOf = (f) => { const w = where.get(f.id) || []; return !w.length ? "free" : w.some((y) => !y.draft) ? "live" : "draft"; };
  const [show, setShow] = useState("all");
  const counts = { all: forms.length, live: forms.filter((f) => kindOf(f) === "live").length, draft: forms.filter((f) => kindOf(f) === "draft").length, free: forms.filter((f) => kindOf(f) === "free").length };
  const mine = forms.filter((f) => show === "all" || kindOf(f) === show);
  const usedOn = (f) => projects.reduce((n, p) => n + p.pages.filter((pg) => pg.html.includes(`data-lb-form-id="${f.id}"`)).length, 0);
  const put = (f) => onSave(forms.some((x) => x.id === f.id) ? forms.map((x) => (x.id === f.id ? f : x)) : [f, ...forms]);
  if (cur) return <Builder form={cur} onUsePage={onUsePage} onChange={put} onBack={() => setOpen(null)} projects={projects} onAddToPage={onAddToPage} usedOn={usedOn(cur)} leads={leads} integ={integ} onIntegrations={onIntegrations} onLeads={onLeads} onLive={onLive} />;
  return (
    <div onClick={() => setMenu(null)}>
      <div className="top"><div><h1>Forms</h1><p className="mut">Build forms once, use them on any page, and collect every entry in Leads.</p></div><div className="fm-topb"><div className="fm-tabs" role="tablist"><button role="tab" className={tab === "mine" ? "on" : ""} onClick={() => setTabS("mine")}>📋 My forms <em>{forms.length}</em></button><button role="tab" className={tab === "new" ? "on" : ""} onClick={() => setTabS("new")}>✨ Scratch &amp; templates</button></div><button className="pri big" onClick={() => setGal(true)}>＋ New form</button></div></div>
      {jt && <JourneyTest html={formPageHtml(jt, integ)} form={jt} title={jt.name} onClose={() => setJt(null)} />}
      {healed > 0 && <p className="fm-healed">✓ {healed} form{healed === 1 ? " was" : "s were"} missing from this list and {healed === 1 ? "has" : "have"} been put back automatically.<button onClick={() => setHealed(0)}>✕</button></p>}
      {rec && <Recover forms={forms} projects={projects} onClose={() => setRec(false)} onAdd={(list) => { onSave([...list, ...forms.filter((f) => !list.some((x) => x.id === f.id))]); setRec(false); window.alert(list.length + " form" + (list.length === 1 ? "" : "s") + " brought back."); }} />}
      {tab === "new" ? (
        <InlineTemplates integ={integ} title="Start from scratch or a template" onPreview={(k) => setGal(k)} onPick={(t) => { const f = newForm(t); onSave([f, ...forms]); setOpen(f.id); }} />
      ) : !forms.length ? (
        <div className="fm-empty"><span>📋</span><b>No saved forms yet</b><p className="mut">Make one from scratch or a template — it will show here.</p><button className="pri" onClick={() => setTabS("new")}>✨ Start a form</button></div>
      ) : (
        <><div className="fm-show">{[["all", "All"], ["live", "On projects"], ["draft", "In Drafts"], ["free", "Not on a page"]].map(([k, l]) => <button key={k} className={show === k ? "on" : ""} onClick={() => setShow(k)}>{l} <em>{counts[k]}</em></button>)}</div>
        <div className="grid">{[...mine].sort((a, b) => (b.created || b.updated || 0) - (a.created || a.updated || 0)).map((f) => (
          <div key={f.id} className="card fm-card" onClick={() => setOpen(f.id)}>
            <div className="fm-thumb"><iframe title={f.name} srcDoc={formPageHtml(f, integ)} sandbox="" tabIndex={-1} /></div>
            <div className="cb">
              <div className="ct"><b>{f.name}</b><span className="tag">{f.settings.pay && f.settings.pay.enabled ? `₹${f.settings.pay.amount} · ` : ""}{f.fields.length} fields</span></div>
              <div className="fm-on">{(where.get(f.id) || []).slice(0, 2).map((y) => <span key={y.id} className={y.draft ? "d" : ""} title={y.draft ? "This project is in Drafts" : "Project"}>{y.draft ? "📝 " : "📄 "}{y.name}{y.draft ? " · Draft" : ""}</span>)}{(where.get(f.id) || []).length > 2 && <span>+{(where.get(f.id) || []).length - 2} more</span>}{!(where.get(f.id) || []).length && <span className="n">Not on a page yet</span>}</div>
              <div className="mut sm"><span onClick={(e) => { e.stopPropagation(); onLeads(); }} className="fm-leads">{countLeads(f)} leads</span> · edited {ago(f.updated)}</div>
            </div>
            <button className="dots" onClick={(e) => { e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); setMenu(menu && menu.id === f.id ? null : { id: f.id, top: r.bottom + 6, right: Math.max(8, window.innerWidth - r.right), up: window.innerHeight - r.bottom < 360 ? window.innerHeight - r.top + 6 : 0 }); }}>⋯</button>
            {menu && menu.id === f.id && createPortal(<div className="fm-pop" style={menu.up ? { bottom: menu.up, right: menu.right } : { top: menu.top, right: menu.right }} onClick={(e) => e.stopPropagation()}>
              <div onClick={() => { setOpen(f.id); setMenu(null); }}>✏️ Edit</div>
              <div onClick={() => { copy(formUrl(f.id)); setMenu(null); }}>🔗 Copy share link</div>
              <div onClick={() => { window.open(formUrl(f.id), "_blank"); setMenu(null); }}>↗ Open form</div>
              <div onClick={() => { setJt(f); setMenu(null); }}>🧪 Test this form</div><div onClick={() => { window.open(formUrl(f.id) + "?test=1", "_blank"); setMenu(null); }}>🧾 Open the test link</div>
              <div onClick={() => { put({ ...f, id: "f" + uid(), name: f.name + " copy", created: Date.now(), updated: Date.now() }); setMenu(null); }}>⧉ Duplicate</div>
              <div className="red" onClick={() => { if (window.confirm(`Delete "${f.name}"? Pages that use it keep a copy of the form.`)) { window.lbDeleted && window.lbDeleted(f.id); onSave(forms.filter((x) => x.id !== f.id)); } setMenu(null); }}>🗑 Delete</div>
            </div>, document.body)}
          </div>))}</div>
        <p className="fm-recl">Missing a form? <button onClick={() => setRec(true)}>Find & bring it back</button></p></>
      )}
      {gal && <Gallery integ={integ} initial={typeof gal === "string" ? gal : null} onClose={() => setGal(false)} onPick={(t) => { const f = newForm(t); f.name = f.name === "Untitled form" ? "Untitled form" : f.name; onSave([f, ...forms]); setGal(false); setOpen(f.id); }} />}
    </div>
  );
}
