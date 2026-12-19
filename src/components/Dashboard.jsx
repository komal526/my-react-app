// LaunchBuilder v66 — Dashboard.jsx
import { getMode, setMode, THEMES, QUICK, myTheme, setMyTheme, currentTheme } from "../theme.js";
import { useState, useEffect, useRef, useMemo, lazy, Suspense } from "react";
import { Sidebar, NewModal, PublishModal, republishLive } from "./parts.jsx";
import { ShareModal, SharedWithMe } from "./ShareDesigns.jsx";
import MyPages from "./MyPages.jsx";
import Leads from "./Leads.jsx";
import { Icon } from "./icons.jsx";
import { RailView, RI } from "./Rail.jsx";
import { BRAND, applyBrandMe } from "../brand.js";
import { ROUTES, viewFromUrl, urlForView, appUrl } from "../route.js";
import { allFileTemplates, loadSiteTemplates, asTemplate, shrinkDataUrl, browserAi, phpCall as phpCallAi, acctSrv as acctSrvAi, planRequest } from "../lib.js";
import { cloudOn, flush } from "../cloud.js";
import { adoptPageForms } from "./formFromPage.js";
import { openWhatsApp, shareList, shareUse, shareDone, formPublish, saveProjectsSafe, hasBigImg, offloadImages, imgPut, setProjLimit, projLimit, limitText, LIMIT, uid, slugify, pg, loadProjects, saveProjects, loadLeads, loadForms, saveForms, loadEvents, previewToken, previewUrl, loadInteg, saveInteg, syncServerLeads, serverOn, loadCal, saveCal, saveLeads, loadMyTpl, saveMyTpl, loadTemplateHtml, syncServerEvents, fuDue, myAccount, FILE_TEMPLATES } from "../lib.js";
import { formHtml, formPageHtml, bookingWidget } from "./tools.js";
import { resolveEvents } from "./insights.js";
import WaMini, { openWaChat } from "./WaMini.jsx";
const Editor = lazy(() => import("./Editor.jsx"));
const Templates = lazy(() => import("./Templates.jsx"));
const Domains = lazy(() => import("./Domains.jsx"));
const Forms = lazy(() => import("./Forms.jsx"));
const Analytics = lazy(() => import("./Analytics.jsx"));
const Integrations = lazy(() => import("./Integrations.jsx"));
const Calendar = lazy(() => import("./Calendar.jsx"));
const Settings = lazy(() => import("./Settings.jsx"));
const Pixels = lazy(() => import("./Pixels.jsx"));
const AdLauncher = lazy(() => import("./AdLauncher.jsx"));
const LMS = lazy(() => import("./LMS.jsx"));
const WhatsAppBiz = lazy(() => import("./WhatsApp.jsx"));   /* v210: WhatsApp Business (Inbox, Templates, Campaigns, AI agent); WhatsApp Web stays inside it */
const ImportPage = lazy(() => import("./ImportPage.jsx"));
const RestoreProjects = lazy(() => import("./RestoreProjects.jsx"));
const CoverPicker = lazy(() => import("./CoverPicker.jsx"));
const FollowUps = lazy(() => import("./FollowUps.jsx"));
const Consultant = lazy(() => import("./Consultant.jsx"));
/* AI Studio: one loader for both screens · opened as #/studio in a new tab → start loading it right away (no dashboard flash) */
const loadStudio = () => import("./AiStudio.jsx");
const AiStudio = lazy(loadStudio);
const CanvasStudio = lazy(() => import("./CanvasStudio.jsx"));
const AdminPanel = lazy(() => import("./Admin.jsx"));
const LeadFinder = lazy(() => import("./LeadFinder.jsx"));
const AiEditor = lazy(() => loadStudio().then((m) => ({ default: m.AiEditor })));
if (/^#\/studio/.test(location.hash)) { loadStudio(); }

/* replace every copy of a linked calendar inside a page with its latest version */
/* a quick fingerprint of a project's pages, to know whether a new project was changed */
const pagesHash = (pages) => { const t = (pages || []).map((x) => x.html || "").join("\u0001"); let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return h + ":" + t.length; };
const syncCalInHtml = (html, ev, integ) => {
  if (!html.includes(ev.id)) return html;
  const d = new DOMParser().parseFromString(html, "text/html"); let n = 0;
  d.querySelectorAll(`[data-lb-calendar="${ev.id}"]`).forEach((w) => { w.innerHTML = bookingWidget(ev, integ); w.setAttribute("data-lb-name", "Calendar: " + ev.name); n++; });
  d.querySelectorAll(`[data-lb-event="${ev.id}"]`).forEach((w) => { if (w.closest("[data-lb-calendar]")) return; const t = d.createElement("template"); t.innerHTML = bookingWidget(ev, integ); w.replaceWith(t.content.firstElementChild); n++; });
  return n ? "<!DOCTYPE html>\n" + d.documentElement.outerHTML : html;
};
/* replace every copy of a linked form inside a page with its latest version */
const syncFormInHtml = (html, f, integ) => {
  if (!html.includes(`data-lb-formbox="${f.id}"`)) return html;
  const d = new DOMParser().parseFromString(html, "text/html");
  d.querySelectorAll(`[data-lb-formbox="${f.id}"]`).forEach((n) => {
    const t = d.createElement("template"); t.innerHTML = formHtml(f, integ); const nn = t.content.firstElementChild;
    if (n.getAttribute("data-lb-id")) nn.setAttribute("data-lb-id", n.getAttribute("data-lb-id"));
    n.replaceWith(nn);
  });
  return "<!DOCTYPE html>\n" + d.documentElement.outerHTML;
};

/* greeting · search · notifications · account */
/* search across projects, forms, calendars and pages */
const PAGES = [["pages", "grid", "Dashboard"], ["projects", "globe", "Projects"], ["templates", "card", "Templates"], ["landings", "pages", "Landing Pages"], ["followups", "clock", "Follow-ups"], ["whatsapp", "whatsapp", "WhatsApp"], ["lms", "pages", "Courses (Academy)"], ["forms", "form", "Forms"], ["calendar", "calendar", "Calendar"], ["leads", "users", "Leads"], ["domains", "share", "Domains"], ["integrations", "apps", "Integrations"], ["analytics", "chart", "Analytics"], ["pixels", "eye", "Tracking Pixels"], ["ads", "chart", "Ad Launcher"], ["settings", "gear", "Settings"]];
function Search({ projects, forms, cal, onOpenProject, onGo }) {
  const [q, setQ] = useState(""), [open, setOpen] = useState(false), [hi, setHi] = useState(0), ref = useRef(null), box = useRef(null);
  useEffect(() => {
    const k = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); ref.current && ref.current.focus(); setOpen(true); } };
    const out = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    window.addEventListener("keydown", k); document.addEventListener("mousedown", out);
    return () => { window.removeEventListener("keydown", k); document.removeEventListener("mousedown", out); };
  }, []);
  const t = q.trim().toLowerCase(), has = (x) => (x || "").toLowerCase().includes(t);
  const groups = !t ? [] : [
    ["Projects", projects.filter((p) => has(p.name) || has(p.domain)).slice(0, 5).map((p) => ({ ic: p.type === "website" ? "globe" : "pages", t: p.name, s: (p.type === "website" ? "Website" : "Landing page") + " · " + (p.status === "published" ? "Published" : "Draft"), go: () => onOpenProject(p.id) }))],
    ["Forms", forms.filter((f) => has(f.name)).slice(0, 4).map((f) => ({ ic: "form", t: f.name, s: "Form", go: () => onGo("forms") }))],
    ["Calendars", cal.filter((c) => has(c.name)).slice(0, 4).map((c) => ({ ic: "calendar", t: c.name, s: "Calendar · " + (c.duration || 30) + " min", go: () => onGo("calendar") }))],
    ["Pages", PAGES.filter(([, , n]) => has(n)).slice(0, 4).map(([k, ic, n]) => ({ ic, t: n, s: "Go to page", go: () => onGo(k) }))],
  ].filter(([, list]) => list.length);
  const flat = groups.flatMap(([, list]) => list);
  const pick = (r) => { if (!r) return; r.go(); setQ(""); setOpen(false); ref.current && ref.current.blur(); };
  const key = (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(flat.length - 1, h + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(0, h - 1)); }
    else if (e.key === "Enter") pick(flat[hi]);
    else if (e.key === "Escape") { setOpen(false); ref.current.blur(); }
  };
  let n = -1;
  return (
    <div className={"sx" + (open ? " on" : "")} ref={box}>
      <label className="sx-in"><Icon n="search" s={16} />
        <input ref={ref} value={q} placeholder="Search projects, forms, pages…" onFocus={() => setOpen(true)} onChange={(e) => { setQ(e.target.value); setHi(0); setOpen(true); }} onKeyDown={key} aria-label="Search" />
        {q ? <button className="sx-x" onClick={() => { setQ(""); ref.current.focus(); }} aria-label="Clear">✕</button> : <kbd>Ctrl K</kbd>}
      </label>
      {open && t && <div className="sx-dd">
        {flat.length ? groups.map(([g, list]) => <div key={g} className="sx-g"><small>{g}</small>{list.map((r) => { n++; const i = n; return (
          <button key={g + r.t + i} className={"sx-r" + (i === hi ? " hi" : "")} onMouseEnter={() => setHi(i)} onClick={() => pick(r)}><span className="sx-ic"><Icon n={r.ic} s={15} /></span><span className="sx-t"><b>{r.t}</b><em>{r.s}</em></span><span className="sx-go">↵</span></button>); })}</div>)
          : <div className="sx-none">No results for “{q}”</div>}
        <div className="sx-foot"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>Enter</kbd> open</span><span><kbd>Esc</kbd> close</span></div>
      </div>}
    </div>
  );
}

/* v223: the colour dots in the top bar — my own theme (this browser); the workspace default is set in Settings */
function ThemeDots() {
  const [cur, setCur] = useState(() => (currentTheme() || {}).id);
  useEffect(() => { const f = (e) => setCur(e.detail.id); window.addEventListener("lb-theme", f); return () => window.removeEventListener("lb-theme", f); }, []);
  const list = THEMES.filter((t) => QUICK.includes(t.id));
  return <div className="tb2-dots" role="group" aria-label="Colour theme">{list.map((t) => (
    <button key={t.id} className={"tb2-dot" + (cur === t.id ? " on" : "")} title={t.name + (cur === t.id && myTheme() ? " — click again for the workspace colours" : "")} aria-label={t.name}
      style={{ "--g": `linear-gradient(135deg, ${t.s || t.n} 50%, ${t.y} 50%)` }} onClick={() => setMyTheme(cur === t.id && myTheme() === t.id ? "" : t.id)} />))}</div>;
}

/* v222: light / dark switch in the top bar (the same choice as Settings → Appearance) */
function ModeBtn() {
  const [m, setM] = useState(getMode);
  useEffect(() => { const f = (e) => setM(e.detail); window.addEventListener("lb-mode", f); return () => window.removeEventListener("lb-mode", f); }, []);
  return <button className="tb2-bell tb2-mode" title={m === "dark" ? "Switch to light" : "Switch to dark"} aria-label="Light or dark" onClick={() => setMode(m === "dark" ? "light" : "dark")}>{m === "dark"
    ? <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="4.5" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
    : <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" /></svg>}</button>;
}

function TopBar({ full = true, title = "", onHome = () => {}, user, newLeads, onLeads, onSettings, onLogout, um, setUm, onGo = () => {}, projects = [], forms = [], cal = [], onOpenProject = () => {} }) {
  const h = new Date().getHours(), hi = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  const first = (user.name || "").split(" ")[0] || "there";
  return (
    <div className={"tb2" + (full ? "" : " slim")}>
      {full ? <div className="tb2-hi tb2-hi2">
        <small className="tb2-day">{new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).replace(/^(\w+) /, "$1, ")}</small>
        <h1>{hi}, <span className="tb2-name">{first}</span></h1>
      </div> : <div className="tb2-hi tb2-crumb">
        <button className="tb2-home" onClick={onHome}><Icon n="grid" s={15} /><span>Dashboard</span></button>
        {title && <><i className="tb2-sl">/</i><b>{title}</b></>}
      </div>}
      {!full && <span className="tb2-date"><Icon n="calendar" s={15} /><b>{new Date().toLocaleDateString("en-IN", { weekday: "long" })}</b><span>{new Date().toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</span></span>}
      <Search projects={projects} forms={forms} cal={cal} onOpenProject={onOpenProject} onGo={onGo} />
      <ThemeDots /><ModeBtn />
      <button className={"tb2-bell" + (newLeads ? " dot" : "")} onClick={onLeads} title={newLeads ? newLeads + " new leads" : "Leads"}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" /></svg></button>
      {!full && <div className="tb2-me" onClick={(e) => { e.stopPropagation(); setUm(!um); }}><span className="av">{(user.name || "U")[0].toUpperCase()}</span><b>{first}</b><Icon n="chevd" s={14} />
        {um && <div className="tb2-dd" role="menu" onClick={(e) => e.stopPropagation()}>
          <div className="tb2-ddh"><span className="av">{(user.name || "U")[0].toUpperCase()}</span><div><b>{user.name}</b><small>{user.email}</small></div></div>
          {[["gear", "Settings", onSettings], ["eye", "Tracking Pixels", () => onGo("pixels")], ["apps", "Integrations", () => onGo("integrations")]].map(([ic, l, fn]) => (
            <button key={l} role="menuitem" onClick={() => { setUm(false); fn(); }}><Icon n={ic} s={16} /><span>{l}</span></button>))}
          <i className="tb2-sep" />
          <button role="menuitem" className="out" onClick={() => { setUm(false); onLogout(); }}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="M16 17l5-5-5-5" /><path d="M21 12H9" /></svg><span>Log out</span></button>
        </div>}</div>}
    </div>
  );
}

export default function Dashboard({ user, onLogout }) {
  const E = user.email;
  /* new projects (from scratch, a template or AI) stay "unsaved" until you press Save — they live in lb_drafts_ (this browser only).
     After a reload, a draft you changed comes back marked "Not saved"; an untouched one is dropped. */
  const DK = "lb_drafts_" + E;
  /* v119: drafts are synced like projects (every device of this account shows the same drafts);
     a draft that is already LIVE is a real project → it moves to Projects automatically */
  const loadDrafts = () => { let d = []; try { d = JSON.parse(localStorage.getItem(DK) || "[]") || []; } catch { d = []; } return d.filter((p) => p && (p.kept || p.host || pagesHash(p.pages) !== p.orig || location.hash === "#/canvas/" + p.id)).map((p) => (location.hash === "#/canvas/" + p.id ? p : { ...p, recovered: true })); };   /* v187: the canvas page open right now is never dropped */
  const promoted = useRef(false);
  const combine = (drafts, saved0) => {
    /* v244: a project you deleted (moved to Drafts) AFTER its saved copy last changed stays in Drafts — an old saved copy
       (from the server or another device) no longer pulls it back into your projects */
    const gone = new Set(drafts.filter((d) => d.kept && d.drafted && saved0.some((x) => x.id === d.id && d.drafted >= (x.updated || 0) - 2000)).map((d) => d.id));
    const saved = saved0.filter((p) => !gone.has(p.id));
    const out = [...saved], at = new Map(saved.map((p, i) => [p.id, i])), asSaved = ({ recovered, orig, kept, ...p }) => ({ ...p, unsaved: false });
    drafts.forEach((d) => {
      if (at.has(d.id)) { const i = at.get(d.id); if ((d.updated || 0) > (out[i].updated || 0)) { out[i] = asSaved(d); promoted.current = true; } return; }
      if (d.status === "published" && d.host) { out.unshift(asSaved(d)); promoted.current = true; } else out.unshift(d);
    });
    return out;
  };
  const [projects, setProjects] = useState(() => combine(loadDrafts(), loadProjects(E)));
  useEffect(() => { if (promoted.current) { promoted.current = false; setProjects((ps) => [...ps]); } }); // a promoted draft gets saved as a project
  const [toast, setToast] = useState(""); useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 3500); return () => clearTimeout(t); }, [toast]);
  /* v160: every WhatsApp link in the app (leads, pipeline, follow-ups, calendar…) opens in the docked WhatsApp window */
  useEffect(() => {
    /* v244: …now they open the small WhatsApp window inside Crecapo (your WhatsApp inbox), not an outside window */
    const f = (e) => { if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return; const a = e.target.closest && e.target.closest('a[href^="https://wa.me/"], a[href^="https://api.whatsapp.com/"]'); if (!a || a.closest("iframe, .ed-canvas, .wam")) return; e.preventDefault();
      let ph = "", tx = ""; try { const u = new URL(a.getAttribute("href")); ph = (u.searchParams.get("phone") || u.pathname).replace(/\D/g, ""); tx = u.searchParams.get("text") || ""; } catch { /* */ }
      openWaChat({ p: ph, text: tx, n: a.dataset.name || "" }); };
    document.addEventListener("click", f); return () => document.removeEventListener("click", f);
  }, []);
  useEffect(() => { const f = (e) => setToast(e.detail); window.addEventListener("lb-toast", f); return () => window.removeEventListener("lb-toast", f); }, []);
  const [forms, setForms] = useState(() => loadForms(E)), [leads, setLeads] = useState(() => loadLeads(E)), [events, setEvents] = useState(() => loadEvents(E));
  const [view, setView] = useState(() => viewFromUrl()), [openId, setOpenId] = useState(null), [modal, setModal] = useState(null);
  /* v150: views this account may open (null = all). Dashboard / websites / landing pages belong to "projects" */
  const VIEW_KEY = { ads: "pixels", studio: "projects", whatsapp: "whatsapp", pages: "projects", websites: "projects", landings: "projects", projects: "projects", import: "projects" };
  const syncT = useRef(0);
  const [integ, setInteg] = useState(() => loadInteg(E));
  /* v231: an AI key connected in Integrations → AI is also saved (encrypted) on your server, so server-side AI — WhatsApp AI Chat Buddy, scoring, workspace accounts — uses it too */
  useEffect(() => {
    const ai = browserAi(integ), k = ai && ai.keys && ai.keys[ai.provider]; if (!k) return;
    let was = ""; const sig = ai.provider + ":" + k.slice(-6); try { was = localStorage.getItem("lb_ai_synced2_" + E) || ""; if (was === sig) return; } catch { /* */ }
    const srv = acctSrvAi();   /* a key saved only on the server (AI Consultant → Settings) is kept, unless you changed the Integrations key since */
    phpCallAi(srv, { action: "aistatus" }).then((st) => (st.own && !was ? null : phpCallAi(srv, { action: "aikey", provider: ai.provider, apikey: k, model: ai.model || "" }))).then(() => { try { localStorage.setItem("lb_ai_synced2_" + E, sig); } catch { /* */ } }).catch(() => {});
  }, [integ]); // eslint-disable-line react-hooks/exhaustive-deps
  const onInteg = (v) => { setInteg(v); saveInteg(E, v); };
  const [igTile, setIgTile] = useState(""), [navOpen, setNavOpen] = useState(false), [um, setUm] = useState(false), [mini, setMini] = useState(() => localStorage.getItem("lb_nav_mini") === "1");
  /* tablets & phones always get the normal (full) menu */
  const [wide, setWide] = useState(() => window.innerWidth > 900);
  useEffect(() => { const f = () => setWide(window.innerWidth > 900); window.addEventListener("resize", f); return () => window.removeEventListener("resize", f); }, []);
  const [cal, setCal] = useState(() => loadCal(E));
  const [myTpl, setMyTpl] = useState(() => loadMyTpl(E));
  const [ai, setAi] = useState(null);
  const consultOpen = (o = {}) => setAi({ ...o, nonce: Date.now() });
  /* AI Studio opens in its own browser tab: #/studio (the brief is handed over through this browser's storage) */
  /* v118: every sidebar page has its own address — crecapo.tech/projects, /forms, /leads, /admin … (Back / Forward work too) */
  const firstNav = useRef(true);
  useEffect(() => {
    const want = urlForView(view), hashNav = /^#\/[\w-]+\/?$/.test(location.hash) && viewFromUrl() === view;
    if (view === "whatsapp") {   /* v213: keep /whatsapp/inbox etc. */
      const sub = location.hash.match(/^#\/whatsapp\/([\w-]+)/);
      if (sub) { history.replaceState(null, "", want.replace(/\/$/, "") + "/" + sub[1] + location.search); firstNav.current = false; return; }
      if (location.pathname.startsWith(want.replace(/\/$/, "") + "/")) { firstNav.current = false; return; }
    }
    if (ROUTES[view] && (location.pathname !== want || hashNav)) history[firstNav.current || hashNav ? "replaceState" : "pushState"](null, "", want + location.search);
    firstNav.current = false;
  }, [view]);
  useEffect(() => { const f = () => { if (/^#\/(preview|form|book|tpl|studio)\//.test(location.hash)) return; setView(viewFromUrl()); }; window.addEventListener("popstate", f); return () => window.removeEventListener("popstate", f); }, []);
  useEffect(() => { const g = (e) => { const d = e.detail; if (d && typeof d === "object") { setIgTile(d.card || ""); setView(d.view); } else setView(d); }; window.addEventListener("lb-go", g); return () => window.removeEventListener("lb-go", g); }, []);   /* other screens can jump to a view */
  useEffect(() => { const h = () => { if (/^#\/[\w-]+\/?$/.test(location.hash) && viewFromUrl() !== "pages") setView(viewFromUrl()); }; window.addEventListener("hashchange", h); return () => window.removeEventListener("hashchange", h); }, []);
  const [studio, setStudio] = useState(() => { if (!/^#\/studio/.test(location.hash) || /^#\/studio\/canvas/.test(location.hash)) return null; let o = {}; try { o = JSON.parse(localStorage.getItem("lb_studio_go") || "{}"); localStorage.removeItem("lb_studio_go"); } catch { o = {}; } const hs = ((location.hash.match(/^#\/studio\/(landing|website)/) || [])[1] || o.studio || "").replace(/^clone$/, "landing");   /* v220: no Clone studio any more */
    return { type: hs === "landing" ? "landing" : hs ? "website" : o.type || "landing", studio: hs, name: o.name || "", prompt: o.prompt || "", tab: true }; });
  const studioTab = (o = {}) => { try { localStorage.setItem("lb_studio_go", JSON.stringify(o)); } catch { /* ignore */ } const w = window.open(appUrl() + "#/studio" + (o.studio ? "/" + o.studio : ""), "_blank"); if (!w) setStudio(o); };
  /* v175: the AI Studio menu (Landing Page · Website · Clone) opens that studio in its own tab */
  /* v244: open a WhatsApp sub-page (inbox, follow-ups, connect…) from anywhere — e.g. the small WhatsApp window */
  const navWa = (v, sub) => { if (v !== "whatsapp" || !sub) return navTo(v); const base = urlForView("whatsapp").replace(/\/$/, ""); history.pushState(null, "", base + "/" + sub + location.search); if (view === "whatsapp") window.dispatchEvent(new PopStateEvent("popstate")); else { setOpenId(null); setView("whatsapp"); } };
  const navTo = (k) => { if (k === "studio") { studioTab({}); return; }   /* v206: menu → AI Studio = the real AI Studio (the chooser with the 4 studios) */
    if (k === "st-canvas") { newCanvas(); return; } if (/^st-/.test(k)) { const s2 = k.slice(3); studioTab({ studio: s2, type: s2 === "landing" ? "landing" : "website" }); } else setView(k); };
  /* the studio finished: save → your projects · editor → opens it (kept in Drafts until saved) · draft → Drafts */
  const studioDone = (n, pages, t, how = "editor") => {
    if (studio && studio.tab) history.replaceState(null, "", location.pathname + location.search);
    setStudio(null);
    /* v154: plan full → never lose the AI result: it goes to Drafts instead */
    if (how === "save" && projects.filter((p) => !p.unsaved).length >= projLimit()) { withForms(create(n, pages, t, undefined, { open: false, kept: true })); setView("projects"); setPjKind({ k: "drafts" }); setToast(`Your plan allows ${limitText()} projects — “${n}” is kept in Drafts. Delete a project, then save it.`); return; }
    if (how === "save") { withForms(create(n, pages, t, undefined, { save: true, open: false })); setView("projects"); setPjKind({ k: "all" }); setToast("✓ “" + n + "” saved to your projects"); }
    else if (how === "draft") { withForms(create(n, pages, t, undefined, { open: false, kept: true })); setView("projects"); setPjKind({ k: "drafts" }); setToast("📝 “" + n + "” kept in Drafts"); }
    else if (how === "canvas") toCanvas(n, pages, t);
    else withForms(create(n, pages, t, undefined, { ask: false, kept: true }));
  };
  /* v186: Canvas Studio — a phone-width, Canva-style canvas for landing pages */
  const [canvasId, setCanvasId] = useState(() => { const m = location.hash.match(/^#\/canvas\/([\w-]+)/); return m ? m[1] : null; });
  const openCanvas = (pid) => { setCanvasId(pid); try { history.replaceState(null, "", location.pathname + location.search + "#/canvas/" + pid); } catch { /* */ } };
  const closeCanvas = () => { setCanvasId(null); try { history.replaceState(null, "", location.pathname + location.search); } catch { /* */ } setView("projects"); };
  const toCanvas = (n, pages, t) => { const pg = pages.map((x) => ({ ...x, id: x.id || uid() })); const p = create(n || "Mobile landing page", pg, t === "website" ? "website" : "landing", undefined, { open: false, ask: false }); openCanvas(p.id); };   /* v187: not in Projects until you press Save to projects / Save draft */
  /* v189: menu → AI Studio → Landing Page Canvas: a fresh, empty mobile canvas */
  const newCanvas = () => toCanvas("Mobile landing page", [{ name: "Home", file: "index.html", html: "" }], "landing");
  useEffect(() => { if (/^#\/studio\/canvas/.test(location.hash)) newCanvas(); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const closeStudio = () => { if (studio && studio.tab) { history.replaceState(null, "", location.pathname + location.search); if (window.opener) { window.close(); } } setStudio(null); };
  /* my account on the server: role (admin / workspace owner / user), free-subdomain limit, paused accounts */
  /* v242: the account details are remembered, so the Admin menu, limits and access are the same on every load and every device
     (they used to be missing when the first check was slow) — and checked again in the background */
  const [me, setMe] = useState(() => { let c = null; try { c = JSON.parse(localStorage.getItem("lb_me_" + E) || "null"); c = c && c.email === E ? c : null; } catch { c = null; } setProjLimit(c || { role: "admin" }); return c; })   /* v263: the right project limit from the first second (admin = unlimited) — the account check refines it */, [blocked, setBlocked] = useState(null), [domFocus, setDomFocus] = useState(null);
  /* v158: designs an admin shared with me (and the admin's Share with users window) */
  const [shared, setShared] = useState([]), [shBusy, setShBusy] = useState(""), [shareOpen, setShareOpen] = useState(false);
  useEffect(() => { const f = () => shareList().then(setShared).catch(() => {}); f(); const t = setInterval(() => { if (!document.hidden) f(); }, 120000); return () => clearInterval(t); }, []);
  const acc = me && Array.isArray(me.access) ? me.access : null;
  const canView = (v) => !acc || v === "admin" || v === "editor" || acc.includes(VIEW_KEY[v] || v);
  useEffect(() => { if (acc && !canView(view)) { const first = ["projects", "leads", "forms", "finder", "followups", "calendar", "templates", "lms", "domains", "integrations", "analytics", "pixels", "settings"].find((k) => acc.includes(k)); setView(first === "projects" || !first ? "pages" : first); } }, [acc && acc.join(","), view]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let n = 0, t = 0;
    const get = () => myAccount().then((m) => { setProjLimit(m); applyBrandMe(m.brand_me, E); setMe(m); try { localStorage.setItem("lb_me_" + E, JSON.stringify(m)); } catch { /* full */ } }).catch((e) => {
      if (e.code === "ACCOUNT_PAUSED" || e.code === "WRONG_WORKSPACE" || e.code === "ACCOUNT_DELETED") { try { localStorage.removeItem("lb_me_" + E); } catch { /* */ } setBlocked({ code: e.code, msg: e.message }); return; }
      if (++n < 6) t = setTimeout(get, 1500 * n);   /* a slow / failed check is tried again */
    });
    get(); const onF = () => { if (!document.hidden) get(); }; document.addEventListener("visibilitychange", onF);
    const f = (e) => setBlocked(e.detail); window.addEventListener("lb-blocked", f); return () => { clearTimeout(t); document.removeEventListener("visibilitychange", onF); window.removeEventListener("lb-blocked", f); };
  }, []);
  /* v242: my colour pick and light / dark are saved with my account — the same look on every device */
  useEffect(() => {
    window.__lbSavePref = (o) => { phpCallAi(acctSrvAi(), { action: "theme_my_save", ...o }).catch(() => {}); };
    /* v253: Emerald is the default for everyone — an old top-bar pick is cleared once (you can still pick another colour any time) */
    let reset = false; try { reset = !localStorage.getItem("lb_theme_v253"); localStorage.setItem("lb_theme_v253", "1"); } catch { /* private window */ }
    if (reset) { setMyTheme("", true); window.__lbSavePref({ pick: "" }); }
    phpCallAi(acctSrvAi(), { action: "theme_my" }).then((j) => { if (!reset && j.pick != null && j.pick !== myTheme()) setMyTheme(j.pick, true); if (j.mode && j.mode !== getMode()) setMode(j.mode, true); }).catch(() => {});
    return () => { delete window.__lbSavePref; };
  }, []);
  /* v199: templates the super admin imported — fetched once when the workspace opens, so every account sees them everywhere */
  useEffect(() => { loadSiteTemplates(); }, []);
  /* warm up the builder in the background — skipped when the browser asks to save data */
  useEffect(() => { const c = navigator.connection; if (c && (c.saveData || /2g/.test(c.effectiveType || ""))) return; const t = setTimeout(() => { import("./Editor.jsx"); import("./Templates.jsx"); import("./Domains.jsx"); }, 700); return () => clearTimeout(t); }, []);
  /* pause every animation while the tab is in the background */
  useEffect(() => { const f = () => document.documentElement.classList.toggle("lb-hidden", document.visibilityState === "hidden"); document.addEventListener("visibilitychange", f); return () => document.removeEventListener("visibilitychange", f); }, []);
  /* live updates from your other devices — refresh what's on screen (projects wait while the editor is open) */
  const openRef = useRef(null);
  useEffect(() => {
    const f = (e) => {
      const k = e.detail || [], all = k.includes("all"), has = (x) => all || k.includes(x);
      if ((has("lb_pages_") || has("lb_drafts_")) && !openRef.current && !/^#\/canvas\//.test(location.hash)) setProjects(() => combine(loadDrafts(), loadProjects(E)));
      if (has("lb_forms_")) setForms(loadForms(E));
      if (has("lb_leads_")) setLeads(loadLeads(E));
      if (has("lb_events_")) setEvents(loadEvents(E));
      if (has("lb_cal_")) setCal(loadCal(E));
      if (has("lb_integrations_")) setInteg(loadInteg(E));
      if (has("lb_mytpl_")) setMyTpl(loadMyTpl(E));
    };
    /* v154: another Crecapo tab saved something → show it here too, so this tab never saves an old list over it */
    const g = (e) => { if (!e.key || e.newValue === e.oldValue || !e.key.endsWith(E)) return; const pre = e.key.slice(0, -E.length); if (/^lb_(pages|drafts|forms|leads|events|cal|integrations|mytpl)_$/.test(pre)) f({ detail: [pre] }); };
    window.addEventListener("lb-cloud-pull", f); window.addEventListener("storage", g); return () => { window.removeEventListener("lb-cloud-pull", f); window.removeEventListener("storage", g); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const putTpl = (list) => { setMyTpl(list); saveMyTpl(E, list); };
  const saveAsTpl = (p) => {
    const n = window.prompt("Template name", p.name); if (!n || !n.trim()) return;
    putTpl([{ id: uid(), name: n.trim(), type: p.type === "website" ? "website" : "landing", note: p.type === "website" ? `${p.pages.length} pages · saved by you` : "Saved by you", pages: p.pages.map((x) => ({ name: x.name, file: x.file, html: x.html })), created: Date.now() }, ...myTpl]);
    window.alert(`"${n.trim()}" saved — find it in Templates → My templates, and in Create new.`);
  };
  const calT = useRef(0);
  const onSaveCal = (list) => {
    const changed = list.filter((e) => { const o = cal.find((x) => x.id === e.id); return o && o.updated !== e.updated; });
    setCal(list); saveCal(E, list);
    if (!changed.length) return;
    clearTimeout(calT.current);
    calT.current = setTimeout(() => setProjects((ps) => ps.map((p) => ({ ...p, pages: p.pages.map((x) => ({ ...x, html: changed.reduce((h, e) => syncCalInHtml(h, e, integ), x.html) })) }))), 500);
  };
  const patchPage = (pid, pageId, o) => patchPages(pid, (pages) => pages.map((x) => (x.id === pageId ? { ...x, ...o } : x)));
  const patchLead = (id, o) => setLeads((ls) => { const list = ls.map((l) => (l.id === id ? { ...l, ...o } : l)); saveLeads(E, list); return list; });
  const deleteLead = (id) => setLeads((ls) => { const list = ls.filter((l) => l.id !== id); saveLeads(E, list); return list; });
  /* leads from live sites on your own server → CRM (on load + every minute) */
  const projRef = useRef(projects); projRef.current = projects;
  const srv = serverOn(integ);
  useEffect(() => {
    if (!srv) return;
    const run = () => syncServerLeads(E, integ, projRef.current).then((n) => { if (n) setLeads(loadLeads(E)); }).catch(() => {});
    run(); const t = setInterval(run, 60000); return () => clearInterval(t);
  }, [srv, E]); // eslint-disable-line react-hooks/exhaustive-deps
  /* Smart Insights: views, clicks and form starts from your live sites (every 2 minutes) */
  useEffect(() => {
    if (/^(localhost|127\.)/.test(location.hostname) && !srv) return;
    const run = () => syncServerEvents(E, integ, projRef.current).then((n) => { if (n) setEvents(loadEvents(E)); }).catch(() => {});
    const t0 = setTimeout(run, 1500), t = setInterval(run, 60000); return () => { clearTimeout(t0); clearInterval(t); };
  }, [srv, E]); // eslint-disable-line react-hooks/exhaustive-deps
  /* saving is batched: big projects are written once after you pause (not on every keystroke) — and always before the tab closes */
  const saveNow = useRef(null), dirty = useRef(false), fullNote = useRef(0);
  saveNow.current = () => {
    if (!dirty.current) return; dirty.current = false;   /* nothing changed here → never overwrite what another tab saved */
    /* v137: never a pop-up loop — a quiet note at most once every 10 minutes (the cloud copy is still saved) */
    if (!saveProjectsSafe(E, projects.filter((p) => !p.unsaved)) && !offloadAll(true) && Date.now() - fullNote.current > 600000) { fullNote.current = Date.now(); setToast("⚠ This browser's storage is full — your work is still saved to the cloud. Delete old projects you don't need to free space."); }
    try { localStorage.setItem(DK, JSON.stringify(projects.filter((p) => p.unsaved).map(({ recovered, ...p }) => p))); } catch { /* storage full: the draft just isn't kept after a reload */ }
  };
  /* v118: pictures inside projects → saved as files on your server (keeps this browser's storage free, so projects never get lost) */
  useEffect(() => { window.__lbImgPut = imgPut; return () => { delete window.__lbImgPut; }; }, []);
  const offBusy = useRef(false), offT = useRef(0);
  const offloadAll = (now = false) => {
    const todo = projRef.current.filter((p) => p.id !== openRef.current && hasBigImg(JSON.stringify(p)));
    if (!todo.length || offBusy.current) return todo.length > 0;
    offBusy.current = true; if (now) setToast("Moving pictures to your server to free browser storage…");
    (async () => {
      for (const p of todo) {
        const [txt, n] = await offloadImages(JSON.stringify(p)); if (!n) continue;
        let np; try { np = JSON.parse(txt); } catch { continue; }
        setProjects((ps) => ps.map((x) => (x.id === p.id && x.updated === p.updated ? np : x)));
      }
      offBusy.current = false; if (now) setToast("✓ Pictures moved — your projects are saved");
    })();
    return true;
  };
  useEffect(() => { clearTimeout(offT.current); offT.current = setTimeout(() => offloadAll(), 2500); return () => clearTimeout(offT.current); }, [projects]); // eslint-disable-line react-hooks/exhaustive-deps
  const firstSave = useRef(true);
  useEffect(() => {
    if (firstSave.current) { firstSave.current = false; return; }   /* just loaded — nothing changed */
    dirty.current = true; const t = setTimeout(() => saveNow.current(), 350); return () => clearTimeout(t);
  }, [projects, E]); // eslint-disable-line react-hooks/exhaustive-deps
  /* v199: also when the tab is hidden (switching tabs, closing the AI Studio tab) — and the cloud copy is sent at once */
  useEffect(() => { const f = () => { saveNow.current(); if (cloudOn()) flush(); }, v = () => document.visibilityState === "hidden" && f(); window.__lbSave = f; window.addEventListener("pagehide", f); window.addEventListener("beforeunload", f); document.addEventListener("visibilitychange", v); return () => { window.removeEventListener("pagehide", f); window.removeEventListener("beforeunload", f); document.removeEventListener("visibilitychange", v); f(); }; }, []);
  /* v200: SAVED = LIVE. A project that is live on your server is updated on its own a few seconds after you save a change,
     so the live link shows the same thing on every phone and computer (no need to press Update). While you are still editing
     it waits until you pause for 12 seconds. */
  /* only YOUR edits (editor or canvas) go live this way — and one upload at a time, so the server is never flooded */
  const liveT = useRef({}), liveDirty = useRef({}), liveQ = useRef(Promise.resolve());
  useEffect(() => {
    projects.forEach((p) => {
      if (p.status !== "published" || !p.host || !p.host.slug || p.unsaved) return;
      const h = pagesHash(p.pages);
      if (p.liveHash == null) { setProjects((ps) => ps.map((x) => (x.id === p.id && x.liveHash == null ? { ...x, liveHash: h } : x))); return; }   /* first time: this is the live version */
      const editing = openRef.current === p.id || canvasId === p.id;
      if (p.liveHash === h) { delete liveDirty.current[p.id]; clearTimeout(liveT.current[p.id]); return; }
      if (editing) liveDirty.current[p.id] = true; else if (!liveDirty.current[p.id]) return;   /* changed in the background (not by you) → left alone */
      clearTimeout(liveT.current[p.id]);
      liveT.current[p.id] = setTimeout(() => {
        liveQ.current = liveQ.current.then(async () => {
          const cur = projRef.current.find((x) => x.id === p.id); if (!cur || cur.status !== "published" || cur.liveHash === pagesHash(cur.pages)) return;
          const h0 = pagesHash(cur.pages);
          try { const o = await republishLive(cur, integ); delete liveDirty.current[p.id]; patch(p.id, { ...o, liveHash: h0 }); setToast("🌐 Live site updated — “" + cur.name + "”"); }
          catch (e) { if (e.message !== "NOT_LIVE") setToast("⚠ Saved, but the live site couldn't be updated yet: " + e.message); }
          const now = projRef.current.find((x) => x.id === p.id); if (now && pagesHash(now.pages) !== h0) { liveDirty.current[p.id] = true; setProjects((ps) => [...ps]); }
        });
      }, editing ? 12000 : 2500);
    });
  }, [projects, openId, canvasId]); // eslint-disable-line react-hooks/exhaustive-deps
  /* v206: crecapo.tech/ai-studio opened directly → the AI Studio chooser right here */
  useEffect(() => { if (view === "studio") { setView("pages"); setStudio({ type: "landing", studio: "", name: "", prompt: "" }); } }, [view]); // eslint-disable-line react-hooks/exhaustive-deps
  /* v202: "Make it phone-friendly" — adds the phone setting (viewport) to every page of the project; a live site updates by itself */
  const VP = '<meta name="viewport" content="width=device-width, initial-scale=1">';
  const addVp = (h) => (/<meta[^>]+name=["']?viewport/i.test(h) ? h.replace(/<meta[^>]+name=["']?viewport["']?[^>]*>/i, VP) : /<head[^>]*>/i.test(h) ? h.replace(/<head([^>]*)>/i, "<head$1>" + VP) : VP + h);
  const fixMobile = (p) => { liveDirty.current[p.id] = true; patchPages(p.id, (pages) => pages.map((x) => ({ ...x, html: addVp(x.html || "") }))); setToast("📱 “" + p.name + "” now uses the phone layout" + (p.status === "published" ? " — the live site updates in a few seconds" : "")); };
  /* v205: choose what a project card shows — scroll the page inside a card-shaped frame (or upload a picture) */
  const [coverP, setCoverP] = useState(null);
  const uploadCover = (p) => {
    const inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*";
    inp.onchange = async () => { const f = inp.files && inp.files[0]; if (!f) return;
      const data = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(String(fr.result)); fr.readAsDataURL(f); });
      let url = ""; try { url = (await imgPut(data)) || ""; } catch { url = ""; }
      if (!url) url = await shrinkDataUrl(data, 900, 160000);
      patch(p.id, { cover: url, coverY: undefined }); setCoverP(null); setToast("🖼 Thumbnail changed for “" + p.name + "”"); };
    inp.click();
  };
  const pickCover = (p, reset) => { if (reset) { patch(p.id, { cover: "", coverY: undefined }); return; } setCoverP(p); };
  /* what the lists show: saved projects + drafts you changed but haven't saved */
  const listed = useMemo(() => projects.filter((p) => !p.unsaved), [projects]);
  /* new projects you changed but never saved (e.g. the browser was closed) — shown apart, never counted as projects */
  const drafts = useMemo(() => projects.filter((p) => p.unsaved && (p.recovered || p.kept) && p.id !== openId), [projects, openId]); // eslint-disable-line react-hooks/exhaustive-deps
  const [pjKind, setPjKind] = useState({ k: "all" });
  /* v201: Bring back projects (from this browser, your server + backups, Supabase) */
  const [restore, setRestore] = useState(false);
  const doRestore = (list) => { if (!list.length) return; setProjects((ps) => [...list.filter((x) => !ps.some((y) => y.id === x.id)), ...ps]); setRestore(false); setToast(`✓ ${list.length} project${list.length === 1 ? "" : "s"} brought back`); };
  /* leads / visits arrive from preview & form-link tabs */
  useEffect(() => {
    const f = (e) => { if (!e || !e.key || e.key === "lb_leads_" + E) setLeads(loadLeads(E)); if (!e || !e.key || e.key === "lb_events_" + E) setEvents(loadEvents(E)); };
    const g = () => f(); window.addEventListener("storage", f); window.addEventListener("lb-leads", g);
    return () => { window.removeEventListener("storage", f); window.removeEventListener("lb-leads", g); };
  }, [E]);
  const openPreview = (p, dev) => saveNow.current() || window.open(previewUrl(previewToken(E, p.id), "index.html", dev === "mobile" ? "mobile" : ""), "_blank");

  /* ---- project actions ---- */
  /* v200: when a project goes live (Publish / Update), remember which version is live — so later saves can update it by themselves */
  const patch = (id, o) => setProjects((ps) => ps.map((p) => (p.id === id ? { ...p, ...o, ...(o && o.host && o.status === "published" && o.liveHash == null ? { liveHash: pagesHash(o.pages || p.pages) } : {}), updated: Date.now() } : p)));
  const patchHtml = (id, pid, html) => setProjects((ps) => ps.map((p) => (p.id === id ? { ...p, updated: Date.now(), pages: p.pages.map((x) => (x.id === pid ? { ...x, html } : x)) } : p)));
  const patchPages = (id, fn) => setProjects((ps) => ps.map((p) => (p.id === id ? { ...p, updated: Date.now(), pages: fn(p.pages) } : p)));
  const full = () => projects.filter((p) => !p.unsaved).length >= projLimit() && (alert(`Your plan allows ${limitText()} projects. Delete one to add another.`), true);
  /* save = true → goes straight into your projects (import, duplicate, "Save to my projects"); otherwise it opens as an unsaved draft */
  /* ask = true → right after it opens: "Save to projects" or "Keep as draft" */
  const create = (name, pages, type, tpl, { save = false, open = true, ask = true, kept = false } = {}) => {
    const p = { id: uid(), name, type, status: "draft", slug: slugify(name), domain: "", pages, updated: Date.now(), created: Date.now(), ...(tpl ? { tpl } : {}), ...(save ? {} : { unsaved: true, orig: pagesHash(pages), ...(kept ? { kept: true } : {}) }) };
    setProjects((ps) => [p, ...ps]); setModal(!save && open && ask ? { type: "askSave", id: p.id } : null); if (open) { setOpenId(p.id); setView("pages"); }
    return p;
  };
  /* a saved project can go back to Drafts (not counted as a project; save it again any time) */
  const toDraft = (p) => {
    if (p.status === "published" && !window.confirm(`"${p.name}" is live. Move it to Drafts? The live website stays online — unpublish it first if you want it offline.`)) return;
    window.lbDeleted && window.lbDeleted(p.id);   /* v201: leaves the saved list on every device (it is in Drafts now) */
    setProjects((ps) => ps.map((x) => (x.id === p.id ? { ...x, unsaved: true, kept: true, orig: pagesHash(x.pages), drafted: Date.now() } : x)));
    setToast("📝 “" + p.name + "” moved to Drafts — open Drafts to save it back");
  };
  const keepDraft = (id) => { setProjects((ps) => ps.map((p) => (p.id === id ? { ...p, kept: true } : p))); setToast("📝 Kept in Drafts — save it to your projects any time"); };
  /* v211: saving a draft back works in ONE click — the "deleted" mark is replaced by a newer "brought back" mark on every device */
  const saveDraft = (id) => { if (projects.filter((p) => !p.unsaved).length >= projLimit()) return alert(`Your plan allows ${limitText()} projects. Delete one to save this one.`), false; window.lbRestored && window.lbRestored(id); setProjects((ps) => ps.map(({ recovered, ...p }) => (p.id === id ? { ...p, unsaved: false, orig: undefined, kept: undefined, drafted: undefined, updated: Date.now() } : { ...p, ...(recovered ? { recovered } : {}) }))); setToast("✓ Saved to your projects"); return true; };
  const discardDraft = (id) => setProjects((ps) => ps.filter((p) => p.id !== id));
  /* v211: deleting drafts for good (by you, or by itself 30 days after the last change) also deletes the forms that ONLY those
     drafts used — their leads stay in Leads CRM. Forms used by any other project are never touched. */
  const formIdsIn = (list) => { const s0 = new Set(); list.forEach((p) => p.pages.forEach((pg) => { const re = /data-lb-form-id="([\w-]+)"/g; let x; while ((x = re.exec(pg.html || ""))) s0.add(x[1]); })); return s0; };
  const purgeDrafts = (ids) => {
    const gone = new Set(ids), all = projRef.current || projects, used = formIdsIn(all.filter((p) => !gone.has(p.id))), own = formIdsIn(all.filter((p) => gone.has(p.id)));
    const drop = forms.filter((f) => own.has(f.id) && !used.has(f.id));
    drop.forEach((f) => window.lbDeleted && window.lbDeleted(f.id));
    if (drop.length) onSaveForms(forms.filter((f) => !drop.some((d) => d.id === f.id)));
    ids.forEach((id) => window.lbDeleted && window.lbDeleted(id));
    setProjects((ps) => ps.filter((p) => !gone.has(p.id)));
    return drop.length;
  };
  const DRAFT_DAYS = 30;
  /* v240: the 30 days count from the day it went to Drafts — editing it doesn't start them again */
  const draftAge = (p) => Date.now() - (p.drafted || p.updated || Date.now());
  /* v219: the countdown on each draft ("deletes in 28 days" → "5 hours" → "12 min") and deleting at the exact moment */
  const [dNow, setDNow] = useState(Date.now());
  const draftLeft = (p) => DRAFT_DAYS * 864e5 - draftAge(p);
  const draftLeftText = (p) => { const ms = Math.max(0, draftLeft(p)), H = 3600e3; if (ms > 24 * H) { const d = Math.ceil(ms / 864e5); return d + " day" + (d === 1 ? "" : "s"); } if (ms > H) { const h = Math.ceil(ms / H); return h + " hour" + (h === 1 ? "" : "s"); } const m = Math.max(1, Math.ceil(ms / 60e3)); return m + " min"; };
  useEffect(() => {
    const ds = projects.filter((p) => p.unsaved && (p.kept || p.recovered) && p.drafted); if (!ds.length) return undefined;
    const soon = Math.min(...ds.map(draftLeft));
    /* re-check every minute (the label counts down), and exactly when the next draft runs out */
    const iv = setInterval(() => setDNow(Date.now()), 60e3);
    const to = soon > 0 && soon < 3600e3 ? setTimeout(() => setDNow(Date.now()), soon + 500) : 0;
    return () => { clearInterval(iv); clearTimeout(to); };
  }, [projects, dNow]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {   /* every draft gets a date; drafts untouched for 30 days are deleted for good */
    if (projects.some((p) => p.unsaved && !p.drafted)) { setProjects((ps) => ps.map((p) => (p.unsaved && !p.drafted ? { ...p, drafted: Date.now() } : p))); return; }
    const old = projects.filter((p) => p.unsaved && (p.kept || p.recovered) && p.id !== openId && draftAge(p) > DRAFT_DAYS * 864e5).map((p) => p.id);
    if (old.length) { const nf = purgeDrafts(old); setToast(`🧹 ${old.length} draft${old.length === 1 ? "" : "s"} older than ${DRAFT_DAYS} days deleted${nf ? ` (and ${nf} form${nf === 1 ? "" : "s"} only they used)` : ""}`); }
  }, [projects, dNow]); // eslint-disable-line react-hooks/exhaustive-deps
  /* "Use design": a fresh, independent project in MY account (the admin's original is never touched) */
  const useShared = async (sh) => {
    setShBusy(sh.id);
    try {
      const r = await shareUse(sh.id);
      const pages = (r.pages || []).map((x) => pg(x.name, x.file, x.html)); if (!pages.length) throw new Error("This design has no pages.");
      const full = projects.filter((p) => !p.unsaved).length >= projLimit();
      create(r.name, pages, r.type === "website" ? "website" : "landing", undefined, full ? { open: true, ask: false, kept: true } : { save: true, open: true, ask: false });
      await shareDone(sh.id).catch(() => {}); setShared((l) => l.filter((x) => x.id !== sh.id));
      setToast(full ? `Your plan is full — “${r.name}” is kept in Drafts` : `✓ “${r.name}” is now your own project — edit it freely`);
    } catch (e) { alert(e.message); }
    setShBusy("");
  };
  /* leaving the editor: an untouched new project just disappears; a changed one asks Save / Don't save */

  const leaveEditor = (p0) => { const p = projRef.current.find((x) => x.id === p0.id) || p0; if (!p.unsaved || p.kept) return setOpenId(null); if (pagesHash(p.pages) === p.orig) { discardDraft(p.id); return setOpenId(null); } setModal({ type: "unsaved", id: p.id }); };
  const [peek, setPeek] = useState(null);   /* project preview window (click on a project card) */
  const startNew = (kind) => !full() && setModal({ type: "new", kind: kind === "website" ? "website" : "landing" });
  const duplicate = (p) => !full() && create(p.name + " copy", p.pages.map((x) => ({ ...x, id: uid() })), p.type, undefined, { save: true });
  /* v202: Delete on a saved project → it goes to Drafts first (safe). Deleting it from Drafts removes it for good. */
  const remove = (p) => {
    if (p.unsaved) { if (!window.confirm(`Delete "${p.name}" for good? This can't be undone.`)) return; const nf = purgeDrafts([p.id]); setToast(`🗑 “${p.name}” deleted for good${nf ? ` with ${nf} form${nf === 1 ? "" : "s"} only it used` : ""}`); return; }
    setDelAsk(p);
  };
  /* v264: our own dialog (browsers can silently block window.confirm) — a live project says so clearly */
  const [delAsk, setDelAsk] = useState(null);
  const toDrafts = (p, unpub) => {
    setDelAsk(null); if (unpub && p.status === "published") patch(p.id, { status: "draft" });
    window.lbDeleted && window.lbDeleted(p.id);
    const now = Date.now(); setProjects((ps) => ps.map((x) => (x.id === p.id ? { ...x, unsaved: true, kept: true, orig: pagesHash(x.pages), updated: now, drafted: now } : x)));
    setToast("🗑 “" + p.name + "” moved to Drafts" + (unpub ? " and taken offline" : "") + " — delete it for good from Drafts if you don't need it");
  };
  /* v240: select many → Delete. Saved projects go to Drafts (one question for all); drafts are deleted for good. */
  const removeMany = (list) => {
    const ps = list.filter((p) => !p.unsaved), live = ps.filter((p) => p.status === "published").length; if (!ps.length) return;
    if (!window.confirm(`Move ${ps.length} project${ps.length === 1 ? "" : "s"} to Drafts?${live ? `\n\n${live} of them ${live === 1 ? "is" : "are"} live — the live website${live === 1 ? " stays" : "s stay"} online (unpublish first if you want ${live === 1 ? "it" : "them"} offline).` : ""}\n\nYou can bring them back from Drafts any time.`)) return false;
    const ids = new Set(ps.map((p) => p.id)), now = Date.now();
    ps.forEach((p) => window.lbDeleted && window.lbDeleted(p.id));
    setProjects((all) => all.map((x) => (ids.has(x.id) ? { ...x, unsaved: true, kept: true, orig: pagesHash(x.pages), updated: now, drafted: now } : x)));
    setToast(`🗑 ${ps.length} project${ps.length === 1 ? "" : "s"} moved to Drafts`); return true;
  };
  const discardMany = (list) => {
    if (!list.length) return false;
    if (!window.confirm(`Delete ${list.length} draft${list.length === 1 ? "" : "s"} for good? This can't be undone.\n\nForms used only by these drafts are deleted too (their leads stay in Leads CRM).`)) return false;
    const nf = purgeDrafts(list.map((p) => p.id)); setToast(`🗑 ${list.length} draft${list.length === 1 ? "" : "s"} deleted for good${nf ? ` with ${nf} form${nf === 1 ? "" : "s"} only they used` : ""}`); return true;
  };
  const rename = (p) => { const n = window.prompt("Name", p.name); if (n && n.trim()) patch(p.id, { name: n.trim() }); };
  const importFile = async (f) => {
    if (!f) return;
    if (!/\.html?$/i.test(f.name)) return "Please choose a .html file.";
    if (f.size > 20 * 1024 * 1024) return "File is larger than 20 MB.";
    if (full()) return "Free plan limit reached.";
    const nm = f.name.replace(/\.html?$/i, "");
    /* v197: the page's own forms are saved in Forms straight away (keeping their design), so leads + automations work */
    const { html, defs } = await adoptPageForms(await f.text(), nm);
    create(nm, [pg("Home", "index.html", html)], "landing");
    if (defs.length) keepForms(defs);
  };
  const keepForms = (defs) => { onSaveForms([...defs, ...loadForms(E).filter((x) => !defs.some((d) => d.id === x.id))]); defs.forEach((d) => formPublish(d, formPageHtml(d, integ)).catch(() => {})); setToast(`✓ ${defs.length} form${defs.length > 1 ? "s" : ""} from this page saved in Forms — leads and automations work for ${defs.length > 1 ? "them" : "it"}`); };
  /* project ⋯ → "Save its forms in Forms" */
  /* AI Studio / Clone results: their forms go to Forms by themselves */
  const withForms = (p) => { if (p && p.pages && p.pages.some((x) => /<form[\s>]/i.test(x.html || ""))) setTimeout(() => adoptProjectForms(p, true), 400); return p; };
  const adoptProjectForms = async (p, quiet = false) => {
    if (!p.pages.some((x) => /<form[\s>]/i.test(x.html || ""))) { if (!quiet) setToast("This project has no forms to save"); return; }
    let all = [], changed = false; const pages = [];
    for (const x of p.pages) { const r = await adoptPageForms(x.html, p.name); all = all.concat(r.defs); if (r.defs.length) changed = true; pages.push(r.defs.length ? { ...x, html: r.html } : x); }
    if (!changed) { if (!quiet) setToast("All forms on this project are already saved in Forms ✓"); return; }
    setProjects((ps) => ps.map((q) => (q.id === p.id ? { ...q, pages, updated: Date.now() } : q))); keepForms(all);
  };

  /* ---- forms: save + keep every page that uses a form up to date ---- */
  const onSaveForms = (list0) => {
    /* v151: a form that is saved in this browser but this screen didn't know about yet is never dropped */
    const known = new Set(forms.map((f) => f.id)), extra = loadForms(E).filter((f) => f && f.id && !known.has(f.id) && !list0.some((x) => x.id === f.id));
    const list = extra.length ? [...list0, ...extra] : list0;
    const changed = list.filter((f) => { const o = forms.find((x) => x.id === f.id); return o && o.updated !== f.updated; });
    setForms(list); saveForms(E, list);
    if (!changed.length) return;
    clearTimeout(syncT.current);
    syncT.current = setTimeout(() => setProjects((ps) => ps.map((p) => ({ ...p, pages: p.pages.map((x) => ({ ...x, html: changed.reduce((h, f) => syncFormInHtml(h, f, integ), x.html) })) }))), 500);
  };
  /* v191: a form saved from a page (it keeps the page's own design) → put the builder's version on the page instead, so it stays linked */
  const useFormOnPages = (f) => {
    const f2 = { ...f, fromPage: false, updated: Date.now() };
    setProjects((ps) => ps.map((p) => { let hit = false; const pages = p.pages.map((x) => { if (!x.html.includes(`data-lb-form-id="${f.id}"`)) return x; const d = new DOMParser().parseFromString(x.html, "text/html"); let n = 0;
      d.querySelectorAll(`form[data-lb-form-id="${f.id}"]`).forEach((fm) => { if (fm.closest("[data-lb-formbox]")) return; const t = d.createElement("template"); t.innerHTML = formHtml(f2, integ); const nn = t.content.firstElementChild; if (nn) { fm.replaceWith(nn); n++; } });
      if (!n) return x; hit = true; return { ...x, html: "<!DOCTYPE html>\n" + d.documentElement.outerHTML }; }); return hit ? { ...p, pages, updated: Date.now() } : p; }));
    onSaveForms(forms.map((x) => (x.id === f.id ? f2 : x)));
  };
  /* "Save & update live": the form link + every published page that uses this form get the latest version now */
  const onLiveForm = async (f) => {
    await formPublish(f, formPageHtml(f, integ));
    const live = projRef.current.filter((p) => p.host && p.host.slug && p.pages.some((x) => x.html.includes(`data-lb-formbox="${f.id}"`)));
    let done = 0, err = "";
    for (const p of live) {
      const synced = { ...p, pages: p.pages.map((x) => ({ ...x, html: syncFormInHtml(x.html, f, integ) })) };
      try { const o = await republishLive(synced, integ); patch(p.id, { ...o, pages: synced.pages }); done++; } catch (e) { err = e.message === "NOT_LIVE" ? "" : e.message; }
    }
    return { pages: done, total: live.length, err };
  };
  const addHtmlToPage = (html, pid, pageId) => patchPages(pid, (pages) => pages.map((x) => {
    if (x.id !== pageId) return x;
    const d = new DOMParser().parseFromString(x.html, "text/html"), t = d.createElement("template");
    t.innerHTML = html;
    const sec = t.content.firstElementChild, foot = [...d.body.children].reverse().find((n) => n.tagName === "FOOTER");
    foot ? foot.before(sec) : d.body.appendChild(sec);
    return { ...x, html: "<!DOCTYPE html>\n" + d.documentElement.outerHTML };
  }));
  const addFormToPage = (form, pid, pageId) => addHtmlToPage(`<section data-lb-name="Form section" style="padding:64px 24px">${formHtml(form, integ)}</section>`, pid, pageId);
  const visits7 = events.filter((e) => e.t === "view" && Date.now() - e.ts < 7 * 864e5).length;

  /* template → "Edit" opens it as an unsaved draft · "Save to my projects" keeps it without opening the editor */
  const applyTpl = async (t, save = false) => {
    if (save && full()) return;
    const o = save ? { save: true, open: false } : {};
    if (t.file) { try { create(t.name, [pg("Home", "index.html", await loadTemplateHtml(t))], t.type, t.key, o); } catch (e) { return alert(e.message); } }
    else create(t.mine ? t.name + " (copy)" : t.name, t.make(t.name), t.type, undefined, o);
    if (save) { setToast("✓ “" + t.name + "” saved to your projects"); }
  };
  /* ---- Edit with AI: a project or a template opens in the AI preview, where you ask for changes ---- */
  const [aiEdit, setAiEdit] = useState(null);
  const aiProject = (p) => { setPeek(null); setAiEdit({ kind: "project", pid: p.id, name: p.name, type: p.type, pages: p.pages }); };
  const aiTpl = async (t) => {
    try { const pages = t.file ? [pg("Home", "index.html", await loadTemplateHtml(t))] : t.make(t.mine ? t.name + " (copy)" : t.name); setAiEdit({ kind: "tpl", tpl: t.key, name: t.name, type: t.type, pages }); }
    catch (e) { alert(e.message); }
  };
  const aiDone = (how, r) => {
    const a = aiEdit; setAiEdit(null);
    if (a.kind === "tpl") return studioDone(r.name, r.pages, r.type, how);
    const p = projects.find((x) => x.id === a.pid); if (!p) return;
    if (how === "copy") { if (full()) return; create(r.name + " (AI copy)", r.pages.map((x) => ({ ...x, id: uid() })), r.type, undefined, { save: true, open: false }); setToast("✓ Saved as a new project"); return; }
    if (r.hist.length) setProjects((ps) => ps.map((x) => (x.id === p.id ? { ...x, name: r.name || x.name, pages: r.pages, updated: Date.now() } : x)));
    else if (r.name !== p.name) patch(p.id, { name: r.name });
    if (how === "editor") setOpenId(p.id);
    else setToast(r.hist.length ? (p.status === "published" ? "✓ Changes saved — press Update to put them on your live site" : "✓ Changes saved") : "No changes to save");
  };
  const aiClose = (r) => { if (r && r.hist && r.hist.length && !window.confirm("Close without saving the AI changes?")) return; setAiEdit(null); };
  /* "Use" / "Edit with AI" pressed in a template or preview opened in its own tab */
  useEffect(() => {
    let k = "", ai = "", pid = ""; try { k = localStorage.getItem("lb_tpl_go") || ""; ai = localStorage.getItem("lb_tpl_ai") || ""; pid = localStorage.getItem("lb_ai_go") || ""; ["lb_tpl_go", "lb_tpl_ai", "lb_ai_go"].forEach((x) => localStorage.removeItem(x)); } catch { /* ignore */ }
    const mt = /^mine\./.test(k) && myTpl.find((x) => x.id === k.slice(5)); if (mt && !full()) applyTpl(asTemplate(mt));
    const t = k && allFileTemplates().find((x) => x.key === k); if (t) { if (ai) aiTpl(t); else if (!full()) applyTpl(t); }
    const p = pid && projects.find((x) => x.id === pid); if (p) aiProject(p);
    /* "Edit" pressed in a project preview opened in its own tab */
    let eg = ""; try { eg = localStorage.getItem("lb_edit_go") || ""; localStorage.removeItem("lb_edit_go"); } catch { /* ignore */ }
    if (eg && projects.some((x) => x.id === eg)) setOpenId(eg);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const evs = useMemo(() => resolveEvents(events, projects), [events, projects]);
  const open = projects.find((p) => p.id === openId);
  openRef.current = openId;
  const pub = modal && modal.type === "publish" && projects.find((p) => p.id === modal.id);
  const goView = (v, tile = "") => { setModal(null); setOpenId(null); setIgTile(tile); setView(v); };
  const pubModal = pub && <PublishModal page={pub} projects={projects} integ={integ} onInteg={onInteg} onClose={() => setModal(null)} onDone={(o, keep) => { const wasDraft = (projRef.current.find((x) => x.id === pub.id) || {}).unsaved; patch(pub.id, wasDraft && o && o.status === "published" ? { ...o, unsaved: false, orig: undefined, kept: undefined, recovered: undefined } : o); if (wasDraft && o && o.status === "published") setToast("✓ Live — and saved to your projects"); if (!keep) setModal(null); }} onSetup={(tile) => goView("integrations", typeof tile === "string" ? tile : "server")} onDomains={() => goView("domains")} />;

  const cvp = canvasId && projects.find((p) => p.id === canvasId);
  if (cvp) return (
    <Suspense fallback={<div className="lbc-boot"><span className="pub-spin" /><b>Opening the canvas…</b></div>}>
      <CanvasStudio key={cvp.id} integ={integ} page={cvp} unsaved={!!cvp.unsaved} kept={!!cvp.kept}
        onSaveProject={() => { if (saveDraft(cvp.id)) setToast("✓ “" + cvp.name + "” saved to your projects"); }} onSaveDraft={() => keepDraft(cvp.id)} onDiscard={() => { discardDraft(cvp.id); closeCanvas(); }}
        onSave={(h) => setProjects((ps) => ps.map((p) => (p.id === cvp.id ? { ...p, updated: Date.now(), pages: p.pages.map((x, k) => (k === 0 ? { ...x, html: h } : x)) } : p)))} onBack={closeCanvas} onPreview={() => openPreview(cvp, "mobile")} />
      {toast && <div className="dash-toast">{toast}</div>}
    </Suspense>);

  if (open) return (
    <Suspense fallback={<div className="boot"><span className="pub-spin" />Opening the editor…</div>}>
      <Editor key={open.id} page={open} user={user} forms={forms} onAddForm={(f) => { onSaveForms([f, ...forms]); formPublish(f, formPageHtml(f, integ)).catch(() => {}); setToast("✓ “" + f.name + "” saved in Forms — set up its automations there"); }} events={cal} integ={integ} onSave={(pid, h) => patchHtml(open.id, pid, h)} onPages={(fn) => patchPages(open.id, fn)} onType={(t) => patch(open.id, { type: t })}
        unsaved={!!open.unsaved} onSaveProject={() => saveDraft(open.id)} kept={!!open.kept} onSaveDraft={() => keepDraft(open.id)}
        onBack={() => { const o = open; setTimeout(() => leaveEditor(o), 30); }} onPublish={() => { if (open.unsaved && !saveDraft(open.id)) return; setModal({ type: "publish", id: open.id }); }}
        onUpdate={open.status === "published" && open.host && open.host.slug && !open.unsaved ? async () => { const p = projRef.current.find((x) => x.id === open.id) || open; try { const o = await republishLive(p, integ); patch(p.id, o); } catch (e) { if (e.message === "NOT_LIVE") { setModal({ type: "publish", id: p.id }); return; } throw e; } } : undefined} />
      {pubModal}
      {modal && modal.type === "askSave" && <div className="uv-ov"><div className="uv-box">
        <span className="uv-ic">✨</span><h3>“{open.name}” is ready</h3>
        <p>Save it to your projects now, or keep it in Drafts (drafts aren't counted as projects — save them any time).</p>
        <div className="uv-row"><button className="uv-save" onClick={() => { if (saveDraft(open.id)) setModal(null); }}>💾 Save to projects</button>
          <button className="uv-keep" onClick={() => { keepDraft(open.id); setModal(null); }}>📝 Keep as draft</button></div></div></div>}
      {modal && modal.type === "unsaved" && <div className="uv-ov"><div className="uv-box">
        <span className="uv-ic">💾</span><h3>Save “{open.name}” to your projects?</h3>
        <p>You made changes to this new {open.type === "website" ? "website" : "page"}. If you don't save it, it's deleted.</p>
        <div className="uv-row"><button className="uv-save" onClick={() => { if (saveDraft(open.id)) { setModal(null); setOpenId(null); } }}>💾 Save to projects</button>
          <button className="uv-no" onClick={() => { discardDraft(open.id); setModal(null); setOpenId(null); }}>Don't save</button>
          <button className="uv-keep" onClick={() => setModal(null)}>Keep editing</button></div></div></div>}
      {toast && <div className="dash-toast">{toast}</div>}
    </Suspense>
  );

  /* AI Studio in its own browser tab: only the studio, nothing else first */
  if (studio && studio.tab) return (
    <Suspense fallback={<div className="ais-boot"><span className="pub-spin" /></div>}>
      <AiStudio {...studio} integ={integ} onClose={closeStudio} onSetupAI={() => { closeStudio(); setView("integrations"); setIgTile("ai"); }} onCreate={studioDone} onCanvas={(r) => studioDone(r.name, r.pages, r.type, "canvas")} />
      {toast && <div className="dash-toast">{toast}</div>}
    </Suspense>
  );

  /* v274: free trial / plan over → an upgrade screen (live websites and forms keep working) */
  if ((me && me.plan && me.plan.expired) || (blocked && blocked.code === "PLAN_EXPIRED")) return <PlanOver plan={(me && me.plan) || {}} onLogout={onLogout} />;
  if (blocked) return (
    <div className="acct-block"><div><span className="acct-ic">{blocked.code === "WRONG_WORKSPACE" ? "↪" : blocked.code === "ACCOUNT_DELETED" ? "🗑" : "⏸"}</span>
      <h2>{blocked.code === "WRONG_WORKSPACE" ? "This account belongs to another workspace" : blocked.code === "ACCOUNT_DELETED" ? "This account has been deleted" : "Your account is paused"}</h2>
      <p>{blocked.msg}</p>
      {BRAND.email && <p>Help: <a href={"mailto:" + BRAND.email}>{BRAND.email}</a></p>}
      <button className="pri" onClick={onLogout}>Log out</button></div></div>
  );

  return (
    <div className={"dash" + (mini && wide ? " mini" : "")} onClick={() => um && setUm(false)}>
      <Sidebar role={me ? me.role : ""} access={me && Array.isArray(me.access) ? me.access : null} mini={mini && wide} onMini={() => { const v = !mini; setMini(v); localStorage.setItem("lb_nav_mini", v ? "1" : "0"); }} open={navOpen} onClose={() => setNavOpen(false)} view={view} onView={navTo} count={listed.length} user={user} onLogout={onLogout} badges={{ leads: leads.filter((l) => l.status === "new").length, followups: leads.filter((l) => l.fu && l.fu.at).length,   /* every follow-up still to do (due now + upcoming) */ forms: forms.length, calendar: cal.length }} />
      {navOpen && <div className="nv-ov" onClick={() => setNavOpen(false)} />}
      <section><Suspense fallback={<div className="lazy-load"><span className="pub-spin" /></div>}>
        {me && me.plan && me.plan.until && !me.plan.expired && (me.plan.trial || me.plan.left <= 5) && <PlanBar plan={me.plan} />}
        <div className="mbar"><button className="mbar-btn" onClick={() => setNavOpen(true)} aria-label="Open menu"><span /><span /><span /></button>
          <div className="mbar-brand">{BRAND.logo ? <img className="mbar-img" src={BRAND.logo} alt="" /> : <span className="mbar-logo">⬡</span>}{BRAND.product}</div>
          {["pages", "websites", "landings", "projects"].includes(view) && <button className="mbar-new" onClick={() => startNew(view === "websites" ? "website" : "landing")} aria-label="Create new">＋</button>}</div>
        {view !== "lms" && view !== "whatsapp" && <TopBar full={view === "pages"} title={({ projects: "All projects", websites: "Websites", import: "Import HTML", lms: "Academy · Courses", finder: "Lead Finder", admin: "Admin panel" })[view] || (PAGES.find(([k]) => k === view) || [])[2] || ""} onHome={() => setView("pages")} user={user} newLeads={leads.filter((l) => l.status === "new").length}
          onLeads={() => setView("leads")} onSettings={() => setView("settings")} onLogout={onLogout} um={um} setUm={setUm} onGo={setView} projects={listed} forms={forms} cal={cal} onOpenProject={setOpenId} />}
        {acc && !canView(view) && <div className="panel no-acc"><span>🔒</span><h3>No parts of the builder are switched on for your account yet</h3><p className="mut">Ask your admin to give you access.</p></div>}
        {["pages", "websites", "landings", "projects"].includes(view) && canView(view) && <MyPages onFixMobile={fixMobile} onCover={pickCover} onView={(p) => (p.unsaved ? setPeek(p) : openPreview(p))} onViewAll={(w) => setView(w || "projects")} mode={view === "websites" ? "website" : view === "landings" ? "landing" : view === "projects" ? "all" : "dash"} query="" projects={listed} drafts={drafts} kind0={pjKind} onSaveDraft={(p) => saveDraft(p.id)} onToDraft={toDraft} sharedBlock={<SharedWithMe shared={shared} onUse={useShared} busyId={shBusy} />} onShare={me && (me.role === "admin" || me.role === "owner") ? (p) => setShareOpen(p && p.id ? p.id : true) : undefined} onDiscardDraft={(p) => { if (!window.confirm(`Delete "${p.name}" for good? It is removed from Drafts and can't be brought back here.\n\nForms used only by this draft are deleted too (their leads stay in Leads CRM).`)) return; const nf = purgeDrafts([p.id]); setToast(`🗑 “${p.name}” deleted for good${nf ? ` with ${nf} form${nf === 1 ? "" : "s"} only it used` : ""}`); }} draftDays={draftLeftText} onDeleteMany={removeMany} onDiscardMany={discardMany} leads={leads} events={evs} user={user}
          onOpen={setOpenId} onCanvas={(p) => (/lb-canvas-doc/.test((p.pages[0] || {}).html || "") ? openCanvas(p.id) : toCanvas(p.name + " (canvas)", p.pages.slice(0, 1).map((x) => ({ ...x, id: uid() })), "landing"))} onNew={startNew} onImport={() => setView("import")} onRename={rename} onDuplicate={duplicate}
          onPublish={(p) => setModal({ type: "publish", id: p.id })} onUnpublish={(p) => patch(p.id, { status: "draft" })} onDelete={remove} onPreview={openPreview} onMobile={(p) => openPreview(p, "mobile")} onSaveTpl={saveAsTpl} onSaveForms={adoptProjectForms}
          onLeads={() => setView("leads")} onAnalytics={() => setView("analytics")} onTemplates={() => setView("templates")} onConsult={consultOpen} onUseTpl={applyTpl} onDomain={(p) => { setDomFocus({ id: p.id, ts: Date.now() }); setView("domains"); }} />}
        {view === "import" && <ImportPage admin={!!(me && me.role === "admin")} onTemplate={() => setView("templates")} onBack={() => setView("pages")} onFile={importFile} />}
        {view === "templates" && <Templates admin={!!(me && me.role === "admin")} projects={listed} mine={myTpl} onDeleteMine={(id) => putTpl(myTpl.filter((x) => x.id !== id))} onUse={(t) => applyTpl(t)} onSave={(t) => applyTpl(t, true)} />}
        {view === "forms" && <Forms draftProjects={projects.filter((p) => p.unsaved)} forms={forms} onUsePage={useFormOnPages} onSave={onSaveForms} onLive={onLiveForm} projects={listed} leads={leads} onAddToPage={addFormToPage} onLeads={() => setView("leads")} integ={integ} onIntegrations={() => setView("integrations")} />}
        {view === "calendar" && <Calendar events={cal} onSave={onSaveCal} leads={leads} projects={listed} integ={integ} onInteg={onInteg} onAddToPage={addHtmlToPage} onPatchLead={patchLead} onDeleteLead={deleteLead} />}
        {view === "integrations" && <Integrations key={igTile} initial={igTile} integ={integ} onChange={onInteg} />}
        {view === "followups" && <FollowUps leads={leads} setLeads={(list) => { setLeads(list); saveLeads(E, list); }} onPipeline={() => { localStorage.setItem("lb_leads_view", "pipeline"); setView("leads"); }} />}
        {view === "finder" && <Suspense fallback={<div className="lazy-load"><span className="pub-spin" /></div>}><LeadFinder user={user} integ={integ} me={me} onLeads={() => setLeads(loadLeads(E))} /></Suspense>}
        {view === "leads" && <Leads user={user} projects={listed} forms={forms} leads={leads} setLeads={setLeads} integ={integ} />}
        {view === "analytics" && <Analytics projects={listed} events={evs} leads={leads} onOpenProject={setOpenId} />}
        {view === "admin" && (me && (me.role === "admin" || me.role === "owner") ? <Suspense fallback={<div className="lazy-load"><span className="pub-spin" /></div>}><AdminPanel me={me} page /></Suspense>
          : <div className="panel adm-locked"><b>🔒 Admin panel</b><p className="mut">{me ? "Only the admin can open this page." : "Loading…"}</p></div>)}
        {view === "domains" && <Domains projects={listed} onPatch={patch} onPatchPage={patchPage} onInteg={onInteg} onOpen={setOpenId} integ={integ} onSetup={(tile) => goView("integrations", typeof tile === "string" ? tile : "server")} onPublish={(p) => setModal({ type: "publish", id: p.id })} me={me} focus={domFocus} />}
        {view === "lms" && <LMS user={user} />}
        {view === "whatsapp" && <WhatsAppBiz leads={leads} onNav={navTo} addLead={(l) => { const list = [l, ...leads]; setLeads(list); saveLeads(E, list); }} />}
        {view === "pixels" && <Pixels integ={integ} onChange={onInteg} projects={listed} />}
        {view === "ads" && canView("ads") && <AdLauncher projects={listed} integ={integ} />}
        {view === "settings" && <Settings me={me} onBrand={(b) => { applyBrandMe(b, E); setMe((x) => ({ ...(x || {}), brand_me: b })); }} admin={!!(me && me.role === "admin")} owner={!!(me && me.role === "owner")} user={user} count={listed.length} onDeleteAll={() => { projects.forEach((p) => window.lbDeleted && window.lbDeleted(p.id)); setProjects([]); }} />}
      </Suspense></section>
      {modal && modal.type === "new" && <NewModal mine={myTpl} kind={modal.kind || "landing"} onClose={() => setModal(null)} onCreate={create} onImport={() => { setModal(null); setView("import"); }} ai={integ.ai} onSetupAI={() => { setModal(null); setView("integrations"); }} onStudio={(o) => { setModal(null); studioTab(o); }} />}
      {coverP && <Suspense fallback={null}><CoverPicker p={coverP} onClose={() => setCoverP(null)} onUpload={() => uploadCover(coverP)} onReset={() => { pickCover(coverP, true); setCoverP(null); setToast("↺ Thumbnail shows the top of the page again"); }} onSave={(y) => { patch(coverP.id, { coverY: y, cover: "" }); setToast("🖼 Thumbnail saved — the card shows the part you chose"); setCoverP(null); }} /></Suspense>}{restore && <Suspense fallback={null}><RestoreProjects email={E} projects={projects} onRestore={doRestore} onClose={() => setRestore(false)} /></Suspense>}{pubModal}
      {ai && <Suspense fallback={null}><Consultant open={!!ai} initial={ai} onClose={() => setAi(null)} projects={listed} events={evs} leads={leads} integ={integ} user={user} onCreate={(n, pages, t) => { if (!full()) create(n, pages, t); }} onStudio={(o) => { setAi(null); studioTab(o); }} /></Suspense>}
      {peek && (() => { const p = projects.find((x) => x.id === peek.id); return p ? <ProjectPeek p={p} onAi={() => aiProject(p)} onClose={() => setPeek(null)} onEdit={() => { setPeek(null); setOpenId(p.id); }} onTab={() => openPreview(p)}
        onSave={p.unsaved ? () => { if (saveDraft(p.id)) setPeek(null); } : null} onDiscard={p.unsaved ? () => { if (window.confirm(`Delete the unsaved "${p.name}"?`)) { discardDraft(p.id); setPeek(null); } } : null} onPublish={() => { setPeek(null); setModal({ type: "publish", id: p.id }); }} /> : null; })()}
      {aiEdit && <Suspense fallback={<div className="ais-boot"><span className="pub-spin" /></div>}><AiEditor integ={integ} item={aiEdit} onClose={aiClose} onDone={aiDone}
        badge={aiEdit.kind === "project" ? "Edit with AI" : "Template · edit with AI"}
        acts={aiEdit.kind === "project" ? [["save", "💾", "Save changes", "aip-save"], ["editor", "✏️", "Open in editor", "aip-edit"], ["copy", "📄", "Save as a new copy", "aip-draft"]] : undefined} /></Suspense>}
      {shareOpen && <ShareModal meEmail={me ? me.email : ""} pre={typeof shareOpen === "string" ? shareOpen : ""} projects={[...projects].sort((a, b) => (b.created || b.updated || 0) - (a.created || a.updated || 0))} onClose={() => setShareOpen(false)} onToast={setToast} />}
      {toast && <div className="dash-toast">{toast}</div>}
      {delAsk && <div className="uv-ov" onClick={() => setDelAsk(null)}><div className="uv-box" onClick={(e) => e.stopPropagation()}>
        <span className="uv-ic">{delAsk.status === "published" ? "🟢" : "🗑"}</span>
        <h3>{delAsk.status === "published" ? `“${delAsk.name}” is live` : `Move “${delAsk.name}” to Drafts?`}</h3>
        <p>{delAsk.status === "published" ? "This website is online right now. Unpublish it first so visitors can't open it, then it goes to Drafts. You can bring it back from Drafts any time." : "It goes to Drafts. You can bring it back any time, or delete it for good from there."}</p>
        <div className="uv-row">{delAsk.status === "published" ? <><button className="uv-no" onClick={() => toDrafts(delAsk, true)}>Unpublish & move to Drafts</button><button className="uv-keep" onClick={() => toDrafts(delAsk, false)}>Keep it live, move to Drafts</button></>
          : <button className="uv-no" onClick={() => toDrafts(delAsk, false)}>🗑 Move to Drafts</button>}
          <button className="uv-keep" onClick={() => setDelAsk(null)}>Cancel</button></div></div></div>}
      <WaMini leads={leads} onNav={navWa} />
      {studio && <Suspense fallback={null}><AiStudio {...studio} integ={integ} onClose={closeStudio} onSetupAI={() => { closeStudio(); setView("integrations"); setIgTile("ai"); }} onCreate={studioDone} onCanvas={(r) => studioDone(r.name, r.pages, r.type, "canvas")} /></Suspense>}
    </div>
  );
}

/* preview of a project, full screen — exactly as visitors see it, with the action bar on the right */
function ProjectPeek({ p, onClose, onEdit, onSave, onDiscard, onTab, onPublish, onAi }) {
  const [i, setI] = useState("0"), [dev, setDev] = useState("desktop");
  const page = p.pages[Math.min(+i, p.pages.length - 1)];
  return (
    <RailView dev={dev} setDev={setDev} onClose={onClose} pages={p.pages.map((x, k) => ({ v: String(k), l: x.name }))} page={i} setPage={setI}
      actions={[{ ic: RI.edit, l: "Edit", cls: "k-pri", fn: onEdit }, onSave && { ic: RI.save, l: "Save", cls: "k-ok", fn: onSave },
        !onSave && { ic: RI.pub, l: p.status === "published" ? "Republish" : "Publish", fn: onPublish }, { ic: RI.tab, l: "New tab", fn: onTab },
        onDiscard && { ic: RI.del, l: "Delete", cls: "k-del", fn: onDiscard }]}>
      <iframe title={p.name} srcDoc={page.html} sandbox="allow-scripts allow-forms" />
    </RailView>
  );
}

/* v274: trial / plan ending soon — a slim bar with "Upgrade" (sends a request to the admin) */
function PlanBar({ plan }) {
  const [sent, setSent] = useState(!!plan.req);
  const ask = async () => { try { await planRequest(); setSent(true); } catch (e) { window.alert(e.message); } };
  return <div className={"plan-bar" + (plan.left <= 2 ? " hot" : "")}><span>{plan.trial ? "🎁 Free trial" : "⭐ Your plan"} · <b>{plan.left} day{plan.left === 1 ? "" : "s"} left</b> <em>(till {new Date(plan.until * 1000).toLocaleDateString("en-IN", { day: "numeric", month: "short" })})</em></span>{sent ? <i>✓ Upgrade asked — your admin will contact you</i> : <button onClick={ask}>Upgrade →</button>}</div>;
}
function PlanOver({ plan, onLogout }) {
  const [msg, setMsg] = useState(""), [sent, setSent] = useState(!!plan.req), [err, setErr] = useState("");
  const ask = async () => { setErr(""); try { await planRequest(msg); setSent(true); } catch (e) { setErr(e.message); } };
  return <div className="acct-block plan-over"><div><span className="acct-ic">⏳</span>
    <h2>{plan.trial ? `Your ${plan.days || 7}-day free trial has ended` : "Your plan has ended"}</h2>
    <p>Your live websites, forms and WhatsApp keep working. To edit, publish and use the builder again, ask your admin to upgrade your account.</p>
    {sent ? <p className="plan-ok">✓ Upgrade request sent — your admin will contact you.</p> : <><textarea rows={2} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Message to your admin (optional) — e.g. which plan you want" maxLength={300} /><button className="pri" onClick={ask}>Ask to upgrade</button></>}
    {err && <p className="plan-err">{err}</p>}
    {BRAND.email && <p>Help: <a href={"mailto:" + BRAND.email}>{BRAND.email}</a></p>}
    <button className="ghost" onClick={onLogout}>Log out</button></div></div>;
}
