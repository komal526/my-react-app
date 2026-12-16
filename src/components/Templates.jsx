// LaunchBuilder v42 — Templates.jsx (fast: image previews, live page only on hover)
import { useEffect, useMemo, useRef, useState } from "react";
import { promptPdf } from "./promptPdf.js";
import { FILE_TEMPLATES, asTemplate, tplUrl, siteTemplates, loadSiteTemplates, siteTplSave, siteTplDel, siteTplHide, shownFileTemplates, hiddenTemplates } from "../lib.js";
import { RailView, RI, tplTabUrl } from "./Rail.jsx";
import { thumbHtml } from "./parts.jsx";
import { Icon } from "./icons.jsx";

/* ================= Templates gallery: filters, search, hover-scroll previews, full-screen preview ================= */
const W = { desktop: "100%", tablet: "820px", mobile: "390px" };

function PreviewModal({ t, onClose, onUse, onAi }) {
  const pages = useMemo(() => (t.file ? [{ id: "f", name: "Home" }] : t.make(t.name)), [t]);
  const [i, setI] = useState("0"), [dev, setDev] = useState("desktop");
  return (
    <RailView dev={dev} setDev={setDev} onClose={onClose} pages={pages.map((p, k) => ({ v: String(k), l: p.name }))} page={i} setPage={setI}
      actions={[{ ic: RI.edit, l: "Use", cls: "k-pri", fn: () => onUse(t) }, t.file && { ic: RI.tab, l: "New tab", cls: "k-tab", fn: () => window.open(tplTabUrl(t), "_blank") }]}>
      {t.file ? <iframe title={t.name} src={tplUrl(t)} sandbox="allow-scripts allow-same-origin allow-forms" /> : <iframe title={t.name} srcDoc={pages[+i].html} sandbox="allow-same-origin" />}
    </RailView>
  );
}

/* hover a card: the page inside slowly scrolls down; leave: it glides back to the top */
const scrollers = new WeakMap();
function glide(card, down) {
  const f = card && card.querySelector(".tg-frame iframe"); if (!f || f.dataset.auto) return;
  if (down && !f.dataset.ready) return; // starts from onLoad below
  let w; try { w = f.contentWindow; if (!w || !w.document || !w.document.documentElement) return; } catch { return; }
  cancelAnimationFrame(scrollers.get(f));
  const d = w.document.documentElement, max = Math.max(0, d.scrollHeight - w.innerHeight), from = w.scrollY, to = down ? max : 0;
  const ms = down ? Math.min(9000, Math.max(2500, (max - from) * 1.6)) : 500, t0 = performance.now();
  const step = (t) => { const k = Math.min(1, (t - t0) / ms), e = down ? k : 1 - Math.pow(1 - k, 3); w.scrollTo({ top: from + (to - from) * e, behavior: "instant" }); if (k < 1) scrollers.set(f, requestAnimationFrame(step)); };
  scrollers.set(f, requestAnimationFrame(step));
}

/* v162: colourful category capsules — an icon and a colour per kind of business (tones match the Crecapo theme) */
const sv = (d) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{d}</svg>;
const CAT_IC = {
  all: sv(<><rect x="3" y="3" width="7" height="7" rx="2" /><rect x="14" y="3" width="7" height="7" rx="2" /><rect x="3" y="14" width="7" height="7" rx="2" /><rect x="14" y="14" width="7" height="7" rx="2" /></>),
  star: sv(<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />), heart: sv(<><path d="M20.8 8.6a5 5 0 00-8.8-3.2 5 5 0 00-8.8 3.2c0 5.4 8.8 10.4 8.8 10.4s8.8-5 8.8-10.4z" /><path d="M7 11h2.5l1.5-2.5 2 5 1.5-2.5H17" /></>),
  home: sv(<><path d="M3 11l9-7 9 7" /><path d="M5 10v10h14V10" /><path d="M10 20v-6h4v6" /></>), cap: sv(<><path d="M2 9l10-5 10 5-10 5z" /><path d="M6 11v5c3 2.5 9 2.5 12 0v-5" /></>),
  mega: sv(<><path d="M3 10v4h4l6 4V6L7 10z" /><path d="M17 9a4 4 0 010 6M20 6a8 8 0 010 12" /></>), bag: sv(<><rect x="3" y="7" width="18" height="13" rx="2.5" /><path d="M8 7V5a2 2 0 012-2h4a2 2 0 012 2v2" /></>),
  coin: sv(<><circle cx="12" cy="12" r="8.5" /><path d="M15 9.5c-.6-1-1.7-1.5-3-1.5-1.7 0-3 .9-3 2.2 0 3.3 6 1.6 6 4.6 0 1.3-1.3 2.2-3 2.2-1.4 0-2.6-.6-3.1-1.6M12 6.5v11" /></>),
  cup: sv(<><path d="M4 9h13v5a5 5 0 01-5 5H9a5 5 0 01-5-5z" /><path d="M17 11h1.5a2.5 2.5 0 010 5H17M8 3v3M12 3v3" /></>), book: sv(<><path d="M5 4h11a3 3 0 013 3v13H8a3 3 0 01-3-3z" /><path d="M5 17a3 3 0 013-3h11" /></>),
  car: sv(<><path d="M5 16V11l2-5h10l2 5v5" /><path d="M3 16h18v3H3z" /><circle cx="7.5" cy="16" r=".5" /><circle cx="16.5" cy="16" r=".5" /></>), tag: sv(<><path d="M3 12V4h8l10 10-8 8z" /><circle cx="7.5" cy="8.5" r="1.5" /></>),
};
const TONES = ["t-violet", "t-green", "t-orange", "t-blue", "t-lime", "t-pink", "t-teal", "t-amber", "t-indigo", "t-rose"];
const catLook = (c, i) => {
  const x = c.toLowerCase();
  const m = [[/astro|spirit|yoga|medit/, "star", "t-violet"], [/health|well|clinic|fit|gym|doctor|dental/, "heart", "t-green"], [/real|estate|propert|home/, "home", "t-orange"], [/course|webinar|coach/, "cap", "t-blue"],
    [/agenc|market|ads|seo/, "mega", "t-lime"], [/travel|hotel|tour|resort/, "bag", "t-pink"], [/financ|insur|bank|loan|tax/, "coin", "t-teal"], [/food|caf|restaur|bak/, "cup", "t-amber"], [/educat|school|college|tuition/, "book", "t-indigo"], [/auto|car|bike|motor/, "car", "t-rose"]].find(([r]) => r.test(x));
  return m ? [m[1], m[2]] : ["tag", TONES[i % TONES.length]];
};
/* v193: templates with no preview picture: the live page inside the card scrolls slowly by itself (like the picture reels) */
/* v260: live previews of imported templates load ONE BY ONE from the top (max 2 at a time) instead of all at once,
   so the first row shows quickly and the page stays smooth */
const FQ = { busy: 0, wait: [] };
const fqNext = () => { while (FQ.busy < 2 && FQ.wait.length) { const go = FQ.wait.shift(); FQ.busy++; go(); } };
const fqDone = () => { FQ.busy = Math.max(0, FQ.busy - 1); fqNext(); };
function QFrame({ src, title, onLoad }) {
  const box = useRef(null), [on, setOn] = useState(false), done = useRef(false);
  useEffect(() => {
    const el = box.current; if (!el) return undefined; let queued = false, gone = false;
    const start = () => { if (gone) { fqDone(); return; } setOn(true); setTimeout(() => { if (!done.current) { done.current = true; fqDone(); } }, 12000); };
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting) && !queued) { queued = true; io.disconnect(); FQ.wait.push(start); fqNext(); } }, { rootMargin: "200px" });
    io.observe(el);
    return () => { gone = true; io.disconnect(); const i = FQ.wait.indexOf(start); if (i >= 0) FQ.wait.splice(i, 1); if (on && !done.current) { done.current = true; fqDone(); } };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <>{!on && <span ref={box} className="tg-qload" aria-hidden="true" />}{on && <iframe title={title} src={src} sandbox="allow-scripts allow-same-origin" tabIndex={-1} scrolling="no" data-auto="1" onLoad={(e) => { if (!done.current) { done.current = true; fqDone(); } onLoad(e); }} />}</>;
}
function autoReel(f) {
  let w; try { w = f.contentWindow; if (!w || !w.document) return; } catch { return; }
  let y = 0, wait = 90; cancelAnimationFrame(f.__raf);
  const tick = () => { if (!f.isConnected) return; const d = w.document && w.document.documentElement; if (d) { const max = Math.max(0, d.scrollHeight - w.innerHeight);
    if (wait > 0) wait--; else { y += Math.max(1.5, max / 2400); if (y >= max) { y = 0; wait = 120; } w.scrollTo(0, y); } }
    f.__raf = requestAnimationFrame(tick); };
  f.__raf = requestAnimationFrame(tick);
}
/* a small picture from an uploaded screenshot (long pages stay long — the card scrolls through them) */
const shrink = (file) => new Promise((res, rej) => { const fr = new FileReader(); fr.onerror = rej; fr.onload = () => { const im = new Image(); im.onerror = rej; im.onload = () => {
  const w = Math.min(720, im.naturalWidth), h = Math.min(14000, Math.round(im.naturalHeight * w / im.naturalWidth)), c = document.createElement("canvas"); c.width = w; c.height = h;
  const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, Math.round(im.naturalHeight * w / im.naturalWidth)); res(c.toDataURL("image/jpeg", 0.8)); }; im.src = String(fr.result); }; fr.readAsDataURL(file); });

/* v193: super admin only — add a template that every account sees in Templates */
function SiteTplModal({ t, cats, projects = [], onClose }) {
  const [f, setF] = useState(() => ({ name: t ? t.name : "", type: t ? t.type : "landing", cat: t ? t.cat : cats[0] || "", note: t ? t.note : "", accent: t ? t.accent : "#6366f1", prompt: t ? t.prompt || "" : "" }));
  const [src, setSrc] = useState(t ? "keep" : "file"), [html, setHtml] = useState(""), [fname, setFname] = useState(""), [pid, setPid] = useState(""), [pgId, setPgId] = useState("");
  const [img, setImg] = useState(""), [clear, setClear] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [newCat, setNewCat] = useState(false);
  const up = (o) => setF((x) => ({ ...x, ...o }));
  const proj = projects.find((p) => p.id === pid);
  const pickFile = async (file) => { if (!file) return; const h = await file.text(); setHtml(h); setFname(file.name); if (!f.name) up({ name: file.name.replace(/\.html?$/i, "").replace(/[-_]+/g, " ").replace(/\b\w/g, (m) => m.toUpperCase()) }); };
  const save = async () => {
    setErr(""); let h = "";
    if (src === "file" || src === "paste") h = html.trim();
    if (src === "proj") { const pg = proj && (proj.pages.find((x) => x.id === pgId) || proj.pages[0]); h = pg ? pg.html : ""; }
    if (!f.name.trim()) return setErr("Give the template a name.");
    if (src !== "keep" && !/<[a-z!]/i.test(h)) return setErr(src === "proj" ? "Choose a project." : "Add the page — upload an .html file or paste its code.");
    if (/data-lb-asset=/.test(h)) setErr("Note: some pictures of this page are kept only in your browser — they may not show for other accounts. Use picture links instead.");
    setBusy(true);
    try { await siteTplSave({ tkey: t ? t.key : "", ...f, cat: f.cat.trim() || "More templates", html: src === "keep" ? "" : h, img, imgClear: clear && !img }); onClose(true); }
    catch (e) { setErr(e.message); setBusy(false); }
  };
  return <div className="ov stp-ov" onClick={() => !busy && onClose()}><div className="md stp" onClick={(e) => e.stopPropagation()}>
    <div className="stp-h"><div><h3>{t ? "Edit template" : "⬆ Import a template"}</h3><p className="mut">{t ? "Changes show for every account." : "It is added to Templates for every account. Only you (super admin) can add, edit or remove these."}</p></div><button className="stp-x" onClick={() => onClose()}>✕</button></div>
    <div className="stp-b">
      <label className="stp-f"><span>Template name</span><input value={f.name} onChange={(e) => up({ name: e.target.value })} placeholder="e.g. Astro Kundli Website" autoFocus /></label>
      <div className="stp-2"><label className="stp-f"><span>Type</span><div className="stp-seg">{[["landing", "Landing page"], ["website", "Website"]].map(([k, l]) => <button key={k} className={f.type === k ? "on" : ""} onClick={() => up({ type: k })}>{l}</button>)}</div></label>
        <label className="stp-f"><span>Category</span>{newCat || !cats.length ? <input value={f.cat} onChange={(e) => up({ cat: e.target.value })} placeholder="e.g. Astrology & spiritual" /> : <select value={f.cat} onChange={(e) => (e.target.value === "__new" ? (setNewCat(true), up({ cat: "" })) : up({ cat: e.target.value }))}>{cats.map((c) => <option key={c}>{c}</option>)}<option value="__new">+ New category…</option></select>}</label></div>
      <label className="stp-f"><span>Short description</span><input value={f.note} onChange={(e) => up({ note: e.target.value })} placeholder="What it is for, in one line" /></label>
      <label className="stp-f stp-acc"><span>Accent colour (the dot on the card)</span><input type="color" value={f.accent} onChange={(e) => up({ accent: e.target.value })} /></label>
      <div className="stp-f"><span>The page</span>
        <div className="stp-seg">{[...(t ? [["keep", "Keep the current page"]] : []), ["file", "Upload .html"], ["paste", "Paste code"], ["proj", "From my projects"]].map(([k, l]) => <button key={k} className={src === k ? "on" : ""} onClick={() => setSrc(k)}>{l}</button>)}</div>
        {src === "file" && <div className="drop stp-drop" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pickFile(e.dataTransfer.files[0]); }}><b>{fname ? "✓ " + fname : "Drop the .html file here"}</b><label className="btn sm">Choose file<input hidden type="file" accept=".html,.htm" onChange={(e) => { pickFile(e.target.files[0]); e.target.value = ""; }} /></label></div>}
        {src === "paste" && <textarea rows={6} value={html} onChange={(e) => setHtml(e.target.value)} placeholder="<!DOCTYPE html>…" />}
        {src === "proj" && <div className="stp-2"><select value={pid} onChange={(e) => { setPid(e.target.value); setPgId(""); const p = projects.find((x) => x.id === e.target.value); if (p && !f.name) up({ name: p.name, type: p.type === "website" ? "website" : "landing" }); }}><option value="">Choose a project…</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          {proj && proj.pages.length > 1 && <select value={pgId} onChange={(e) => setPgId(e.target.value)}>{proj.pages.map((p) => <option key={p.id} value={p.id}>{p.name} — {p.file}</option>)}</select>}</div>}
      </div>
      <label className="stp-f"><span>AI prompt <em>(optional — leave empty and it is written from the page)</em></span><textarea rows={4} value={f.prompt} onChange={(e) => up({ prompt: e.target.value })} placeholder="Create a landing page for… Sections: 1. Hero… 2. …" style={{ fontFamily: "Inter, sans-serif" }} /></label>
      <div className="stp-f"><span>Preview picture <em>(optional)</em></span>
        <div className="stp-img">{img ? <img src={img} alt="" /> : t && t.thumb && !clear ? <img src={tplUrl({ file: t.thumb })} alt="" /> : <i>No picture — the card shows the live page, scrolling by itself.</i>}
          <div><label className="btn sm">Upload a full-page screenshot<input hidden type="file" accept="image/*" onChange={async (e) => { const fl = e.target.files[0]; e.target.value = ""; if (fl) try { setImg(await shrink(fl)); setClear(false); } catch { setErr("That picture couldn't be read."); } }} /></label>
            {(img || (t && t.thumb && !clear)) && <button className="link" onClick={() => { setImg(""); setClear(true); }}>Remove picture</button>}
            <small className="mut">A long screenshot of the whole page makes the card scroll smoothly, like the other templates.</small></div></div></div>
      {err && <p className={/^Note:/.test(err) ? "stp-note" : "red"}>{err}</p>}
    </div>
    <div className="stp-foot"><button className="btn ghost" onClick={() => onClose()} disabled={busy}>Cancel</button><button className="btn primary" onClick={save} disabled={busy}>{busy ? "Saving…" : t ? "Save changes" : "Add to Templates"}</button></div>
  </div></div>;
}
export default function Templates({ onUse, onAi, onSave = onUse, mine = [], onDeleteMine = () => {}, admin = false, projects = [] }) {
  const [site, setSite] = useState(siteTemplates), [imp, setImp] = useState(null);
  /* every template opens in a NEW tab — saved ("mine") ones too */
  /* v201: every template — also "My templates" — opens in a new tab with the same side buttons (Desktop / Tablet / Mobile, Use) */
  const openTab = (t) => { window.open(t.file ? tplTabUrl(t) : tplTabUrl({ key: "mine." + (t.id || String(t.key || "").replace(/^mine-?/, "")) }), "_blank"); };
  useEffect(() => { const f = () => setSite(siteTemplates()); window.addEventListener("lb-gtpl", f); loadSiteTemplates(); return () => window.removeEventListener("lb-gtpl", f); }, []);
  const [live, setLive] = useState(""); /* only the card under the mouse loads its live page */
  const [type, setType] = useState("all"), [cat, setCat] = useState(""), [q, setQ] = useState(""), [open, setOpen] = useState(null);
  const MINE = mine.map(asTemplate);
  const ALL = [...MINE, ...site, ...shownFileTemplates()], hidN = admin ? hiddenTemplates().length : 0;
  const thumbs = useMemo(() => Object.fromEntries(MINE.map((t) => [t.key, t.make(t.name)])), [mine]); // eslint-disable-line react-hooks/exhaustive-deps
  const cats = type === "mine" ? [] : [...new Set(ALL.filter((t) => (type === "all" || t.type === type) && !t.mine).map((t) => t.cat).filter(Boolean))];
  const count = (k) => (k === "mine" ? MINE.length : k === "all" ? ALL.filter((t) => !t.mine).length : ALL.filter((t) => t.type === k && !t.mine).length);
  const list = ALL.filter((t) => (type === "mine" ? t.mine : type === "all" || q ? true : t.type === type) && (!cat || type === "mine" || t.cat === cat) && (!q || (t.name + " " + t.note + " " + t.cat).toLowerCase().includes(q.toLowerCase())));
  return (
    <>
      <div className="tg-filters">
        
        <div className="tg-row1"><div className="tg-type-tabs">{[["all", "All templates", "Every ready-made design", "grid"], ["landing", "Landing pages", "One focused page — offers, signups, events", "hero"], ["website", "Websites", "Full business websites", "pages"], ["mine", "My templates", "Saved from your own projects", "star"]].map(([k, l, d, ic]) => <button key={k} className={"tt-" + k + (type === k ? " on" : "")} onClick={() => { setType(k); setCat(""); }}><i className="tt-ic"><Icon n={ic} s={20} /></i><span><b>{l} <em>{count(k)}</em></b><small>{d}</small></span></button>)}</div><label className="tg-search2 tg-s3"><Icon n="search" s={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search templates…" />{q && <button onClick={() => setQ("")} aria-label="Clear">✕</button>}</label>{admin && <button className="tg-imp" onClick={() => setImp("new")} title="Super admin: add a template that every account sees"><span className="tg-imp-t">Import template</span><i className="tg-imp-ar"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 16V4" /><path d="M6 10l6-6 6 6" /><path d="M4 20h16" /></svg></i></button>}
          {admin && hidN > 0 && <button className="tg-restore" onClick={async () => { if (window.confirm(`Bring back ${hidN} removed template${hidN === 1 ? "" : "s"} for every account?`)) { try { await siteTplHide("", false, true); } catch (e) { window.alert(e.message); } } }} title={`Bring back ${hidN} removed template${hidN === 1 ? "" : "s"}`}>↺ {hidN}</button>}</div>
        <div className="tg-cats"><button className={"cc-all" + (!cat ? " on" : "")} onClick={() => setCat("")}><i className="cc-ic">{CAT_IC.all}</i>All {type === "website" ? "websites" : type === "landing" ? "landing pages" : "categories"}</button>{cats.map((c, i) => { const [ic, tone] = catLook(c, i); return <button key={c} className={"cc " + tone + (cat === c ? " on" : "")} onClick={() => setCat(cat === c ? "" : c)}><i className="cc-ic">{CAT_IC[ic]}</i>{c}</button>; })}</div>
      </div>
      {!list.length && (type === "mine" ? <div className="empty"><b>No saved templates yet</b><p className="mut">Open <b>Projects</b>, click <b>⋯</b> on any project and choose <b>Save as template</b>. It appears here for you to reuse.</p></div>
        : <div className="empty"><b>No templates match</b><p className="mut">Try another word or clear the filters.</p></div>)}
      <div className="tg-grid">{list.map((t, i) => { const pages = thumbs[t.key] || [{ html: "" }]; return (
        <div key={t.key || t.name} className="tg-card" onMouseEnter={(e) => { setLive(t.key); const c = e.currentTarget; requestAnimationFrame(() => glide(c, true)); }} onMouseLeave={(e) => glide(e.currentTarget, false)}>
          <a className="tg-shot" href={t.file ? tplTabUrl(t) : undefined} target="_blank" rel="noopener" onClick={(e) => { e.preventDefault(); openTab(t, pages); }}>
            <div className="tg-chrome"><i /><i /><i /><span>{t.file ? (t.type === "website" ? "Website" : "Landing page") : pages.length > 1 ? `${pages.length} pages` : "1 page"}</span></div>
            <div className="tg-frame">{t.file && !t.thumb && t.site ? <QFrame title={t.name} src={tplUrl(t)} onLoad={(e) => { const fr = e.currentTarget; fr.classList.add("on"); autoReel(fr); }} /> : t.file ? <>{t.thumb && <div className="tg-reel" style={{ "--i": i }}><img src={tplUrl({ file: t.thumb.replace("/thumbs/", "/long/") })} alt="" loading="lazy" decoding="async" onError={(e) => { e.currentTarget.parentNode.classList.add("short"); e.currentTarget.src = tplUrl({ file: t.thumb }); }} /><img src={tplUrl({ file: t.thumb.replace("/thumbs/", "/long/") })} alt="" loading="lazy" decoding="async" /></div>}{live === t.key && <iframe title={t.name} src={tplUrl(t)} sandbox="allow-scripts allow-same-origin" tabIndex={-1} scrolling="no" onLoad={(e) => { const f = e.currentTarget, c = f.closest(".tg-card"); f.classList.add("on"); f.dataset.ready = "1"; if (c && c.matches(":hover")) glide(c, true); }} />}</> : <iframe title={t.name} srcDoc={thumbHtml(pages[0].html)} sandbox="allow-same-origin" tabIndex={-1} scrolling="no" onLoad={(e) => { const f = e.currentTarget, c = f.closest(".tg-card"); f.classList.add("on"); f.dataset.ready = "1"; if (c && c.matches(":hover")) glide(c, true); }} />}</div>
            <div className="tg-hover"><button className="tg-tab" onClick={(e) => { e.preventDefault(); e.stopPropagation(); openTab(t, pages); }} title="Opens in a new tab">👁 Preview</button><button className="pri" onClick={(e) => { e.preventDefault(); e.stopPropagation(); onUse(t); }} title="Open it in the editor">✏️ Use</button></div>
          </a>
          <div className="tg-info">
            <div className="tg-row"><b>{t.name}</b>{t.mine && <span className="tg-mine">★ Mine</span>}{t.site && <span className="tg-new">New</span>}<span className={"tg-type " + t.type}>{t.type === "website" ? "Website" : "Landing"}</span></div>
            <p>{t.note}</p>
            <div className="tg-meta"><i style={{ background: t.accent || "#9aa3b8" }} /><span className="tg-cat">{t.cat}</span>
              <span className="tg-acts">{!t.mine && <button className="tg-pdf" onClick={() => promptPdf(t)} title="Download the AI prompt for this template (PDF)"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" /><path d="M14 3v5h5" /><path d="M12 12v6M9.5 15.5L12 18l2.5-2.5" /></svg>Prompt</button>}
                {((admin && !t.mine) || t.mine) && <button className="tg-bin" title={t.mine ? "Delete this saved template" : "Super admin: delete this template for every account"} onClick={async () => { if (t.mine) { if (window.confirm(`Delete the template "${t.name}"? Your original project stays.`)) onDeleteMine(t.id); return; } if (window.confirm(`Delete the template "${t.name}" for every account? Projects already made from it stay.${t.site ? "" : " (You can bring built-in templates back later.)"}`)) { try { if (t.site) await siteTplDel(t.key); else await siteTplHide(t.key); } catch (e) { window.alert(e.message); } } }}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12M9 7V4h6v3" /></svg></button>}</span></div>
          </div>
        </div>); })}</div>
      {imp && <SiteTplModal t={imp === "new" ? null : imp} projects={projects} cats={[...new Set([...site, ...FILE_TEMPLATES].map((x) => x.cat).filter(Boolean))]} onClose={() => setImp(null)} />}
      {open && <PreviewModal t={open} onAi={onAi && ((t) => { setOpen(null); onAi(t); })} onClose={() => setOpen(null)} onUse={(t) => { setOpen(null); onUse(t); }} onSave={(t) => { setOpen(null); onSave(t); }} />}
    </>
  );
}
