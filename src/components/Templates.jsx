// LaunchBuilder v42 — Templates.jsx (fast: image previews, live page only on hover)
import { useMemo, useState } from "react";
import { FILE_TEMPLATES, asTemplate, tplUrl } from "../lib.js";
import { RailView, RI, tplTabUrl } from "./Rail.jsx";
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
  const f = card && card.querySelector(".tg-frame iframe"); if (!f) return;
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
export default function Templates({ onUse, onAi, onSave = onUse, mine = [], onDeleteMine = () => {} }) {
  const [live, setLive] = useState(""); /* only the card under the mouse loads its live page */
  const [type, setType] = useState("all"), [cat, setCat] = useState(""), [q, setQ] = useState(""), [open, setOpen] = useState(null);
  const MINE = mine.map(asTemplate);
  const ALL = [...MINE, ...FILE_TEMPLATES];
  const thumbs = useMemo(() => Object.fromEntries(MINE.map((t) => [t.key, t.make(t.name)])), [mine]); // eslint-disable-line react-hooks/exhaustive-deps
  const cats = type === "mine" ? [] : [...new Set(ALL.filter((t) => (type === "all" || t.type === type) && !t.mine).map((t) => t.cat).filter(Boolean))];
  const count = (k) => (k === "mine" ? MINE.length : k === "all" ? ALL.filter((t) => !t.mine).length : ALL.filter((t) => t.type === k && !t.mine).length);
  const list = ALL.filter((t) => (type === "mine" ? t.mine : type === "all" || q ? true : t.type === type) && (!cat || type === "mine" || t.cat === cat) && (!q || (t.name + " " + t.note + " " + t.cat).toLowerCase().includes(q.toLowerCase())));
  return (
    <>
      <div className="tg-filters">
        <div className="tg-top"><h1>Templates</h1><label className="tg-search2"><Icon n="search" s={16} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search templates — yoga, hotel, school…" />{q && <button onClick={() => setQ("")} aria-label="Clear">✕</button>}</label></div>
        <div className="tg-type-tabs">{[["all", "All templates", "Every ready-made design", "grid"], ["landing", "Landing pages", "One focused page — offers, signups, events", "hero"], ["website", "Websites", "Full business websites", "pages"], ["mine", "My templates", "Saved from your own projects", "star"]].map(([k, l, d, ic]) => <button key={k} className={"tt-" + k + (type === k ? " on" : "")} onClick={() => { setType(k); setCat(""); }}><i className="tt-ic"><Icon n={ic} s={20} /></i><span><b>{l} <em>{count(k)}</em></b><small>{d}</small></span></button>)}</div>
        <div className="tg-cats"><button className={"cc-all" + (!cat ? " on" : "")} onClick={() => setCat("")}><i className="cc-ic">{CAT_IC.all}</i>All {type === "website" ? "websites" : type === "landing" ? "landing pages" : "categories"}</button>{cats.map((c, i) => { const [ic, tone] = catLook(c, i); return <button key={c} className={"cc " + tone + (cat === c ? " on" : "")} onClick={() => setCat(cat === c ? "" : c)}><i className="cc-ic">{CAT_IC[ic]}</i>{c}</button>; })}</div>
      </div>
      {!list.length && (type === "mine" ? <div className="empty"><b>No saved templates yet</b><p className="mut">Open <b>Projects</b>, click <b>⋯</b> on any project and choose <b>Save as template</b>. It appears here for you to reuse.</p></div>
        : <div className="empty"><b>No templates match</b><p className="mut">Try another word or clear the filters.</p></div>)}
      <div className="tg-grid">{list.map((t, i) => { const pages = thumbs[t.key] || [{ html: "" }]; return (
        <div key={t.key || t.name} className="tg-card" onMouseEnter={(e) => { setLive(t.key); const c = e.currentTarget; requestAnimationFrame(() => glide(c, true)); }} onMouseLeave={(e) => glide(e.currentTarget, false)}>
          <a className="tg-shot" href={t.file ? tplTabUrl(t) : undefined} target="_blank" rel="noopener" onClick={(e) => { e.preventDefault(); if (t.file) window.open(tplTabUrl(t), "_blank"); else setOpen(t); }}>
            <div className="tg-chrome"><i /><i /><i /><span>{t.file ? (t.type === "website" ? "Website" : "Landing page") : pages.length > 1 ? `${pages.length} pages` : "1 page"}</span></div>
            <div className="tg-frame">{t.file ? <>{t.thumb && <div className="tg-reel" style={{ "--i": i }}><img src={tplUrl({ file: t.thumb.replace("/thumbs/", "/long/") })} alt="" loading="lazy" decoding="async" onError={(e) => { e.currentTarget.parentNode.classList.add("short"); e.currentTarget.src = tplUrl({ file: t.thumb }); }} /><img src={tplUrl({ file: t.thumb.replace("/thumbs/", "/long/") })} alt="" loading="lazy" decoding="async" /></div>}{live === t.key && <iframe title={t.name} src={tplUrl(t)} sandbox="allow-scripts allow-same-origin" tabIndex={-1} scrolling="no" onLoad={(e) => { const f = e.currentTarget, c = f.closest(".tg-card"); f.classList.add("on"); f.dataset.ready = "1"; if (c && c.matches(":hover")) glide(c, true); }} />}</> : <iframe title={t.name} srcDoc={pages[0].html} sandbox="allow-same-origin" tabIndex={-1} scrolling="no" onLoad={(e) => { const f = e.currentTarget, c = f.closest(".tg-card"); f.classList.add("on"); f.dataset.ready = "1"; if (c && c.matches(":hover")) glide(c, true); }} />}</div>
            <div className="tg-hover"><button className="tg-tab" onClick={(e) => { e.preventDefault(); e.stopPropagation(); if (t.file) window.open(tplTabUrl(t), "_blank"); else setOpen(t); }} title="Opens in a new tab">👁 Preview</button><button className="pri" onClick={(e) => { e.preventDefault(); e.stopPropagation(); onUse(t); }} title="Open it in the editor">✏️ Use</button></div>
          </a>
          <div className="tg-info">
            <div className="tg-row"><b>{t.name}</b>{t.mine && <span className="tg-mine">★ Mine</span>}<span className={"tg-type " + t.type}>{t.type === "website" ? "Website" : "Landing"}</span></div>
            <p>{t.note}</p>
            <div className="tg-meta"><i style={{ background: t.accent || "#9aa3b8" }} />{t.cat}{t.mine && <button className="tg-del" onClick={() => { if (window.confirm(`Delete the template "${t.name}"? Your original project stays.`)) onDeleteMine(t.id); }}>Delete</button>}</div>
          </div>
        </div>); })}</div>
      {open && <PreviewModal t={open} onAi={onAi && ((t) => { setOpen(null); onAi(t); })} onClose={() => setOpen(null)} onUse={(t) => { setOpen(null); onUse(t); }} onSave={(t) => { setOpen(null); onSave(t); }} />}
    </>
  );
}
