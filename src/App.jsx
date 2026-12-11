// LaunchBuilder v103 — App.jsx (also reads the login handed back by Google sign-in / reset links)
import { applyBrandMe } from "./brand.js";
import { useEffect, useState } from "react";
import Auth from "./components/Auth.jsx";
import { lazy, Suspense } from "react";
import { cloudOn, cloudUser, cloudLogout, startCloud, cloudFromHash, cloudVerifyHash, cloudAdopt } from "./cloud.js";
import { asOn, asToken, asExit } from "./as.js";
const Partner = lazy(() => import("./components/Partner.jsx"));
const Learn = lazy(() => import("./components/Learn.jsx"));
const CertPage = lazy(() => import("./components/Learn.jsx").then((m) => ({ default: m.CertPage })));
import Dashboard from "./components/Dashboard.jsx";
import { Preview, FormPage, BookPage } from "./components/parts.jsx";
import { TplView } from "./components/Rail.jsx";
import { formHtml } from "./components/tools.js";
import { findForm, loadInteg } from "./lib.js";
/* v192: a form saved from a page keeps its own design there — when the page is published or previewed, the saved form's
   automations (WhatsApp, email, payment, webhook) are attached to it, exactly like a form made in the builder */
window.lbFormLookup = (id) => { try { const r = findForm(id); return r ? formHtml(r.form, loadInteg(r.email)) : ""; } catch { return ""; } };

// Hash routes: "#/preview/<token>/<page.html>" = temporary preview link, "#/form/<id>" = form share link; everything else is the app.
const route = () => {
  if (/^#\/(partner|admin)\/?$/.test(location.hash)) return { partner: 1 };   /* v232: crecapo.tech/admin → the builder set-up page */
  const f = location.hash.match(/^#\/form\/([\w-]+)(\?test=1)?/); if (f) return { form: f[1], test: !!f[2] };
  const tp = location.hash.match(/^#\/tpl\/([\w%.-]+)/); if (tp) return { tpl: decodeURIComponent(tp[1]) };
  const bk = location.hash.match(/^#\/book\/([\w-]+)/); if (bk) return { book: bk[1] };
  const lr = location.hash.match(/^#\/learn\/([\w-]+)/); if (lr) return { learn: lr[1] };
  const ct = location.hash.match(/^#\/cert\/([\w-]+)\/([a-f0-9]+)/); if (ct) return { cert: ct[2], cid: ct[1] };
  const m = location.hash.match(/^#\/preview\/([^/]+)\/?(.*)$/); if (!m) return null; const [pf, q] = decodeURIComponent(m[2] || "").split("?"); return { token: m[1], file: pf || "index.html", dev: /(^|&)dev=(mobile|tablet)/.test(q || "") ? q.match(/dev=(mobile|tablet)/)[1] : "desktop" };
};

/* read once, before anything else looks at the address bar */
const INCOMING = cloudOn() ? cloudFromHash() : null;

export default function App() {
  /* v134: "Login as" link → a fresh login for that account (this tab only) */
  const [asT, setAsT] = useState(() => (cloudOn() ? asToken() : null)), [asErr, setAsErr] = useState("");
  /* v230: straight into their dashboard — no login screen in between */
  useEffect(() => { if (!asT) return; cloudVerifyHash(asT).then((t) => cloudAdopt(t)).then(async (u) => {
    const email = (u.email || "").toLowerCase(), md = u.user_metadata || {};
    await startCloud(u); localStorage.setItem("lb_session", JSON.stringify({ email, id: u.id, name: md.name || md.full_name || email.split("@")[0] })); setUser({ email, id: u.id, name: md.name || md.full_name || email.split("@")[0] }); setAsT(null);
  }).catch((e) => { setAsErr(e.message); setAsT(null); }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [user, setUser] = useState(() => { if (INCOMING || asToken()) return null; try { return JSON.parse(localStorage.getItem("lb_session")); } catch { return null; } });
  const [pv, setPv] = useState(route);
  useEffect(() => { const f = () => { if (/access_token=|error_description=/.test(location.hash)) { location.reload(); return; } setPv(route()); }; window.addEventListener("hashchange", f); return () => window.removeEventListener("hashchange", f); }, []);
  const [incoming, setIncoming] = useState(INCOMING);   /* used once */
  const login = (u) => { localStorage.setItem("lb_session", JSON.stringify(u)); setIncoming(null); setUser(u); };
  const logout = async () => { if (cloudOn()) await cloudLogout(); localStorage.removeItem("lb_session"); applyBrandMe(null); setUser(null); };
  /* the login expired or was signed out on another device → back to the login page (once, no error loop) */
  useEffect(() => { const f = () => { localStorage.removeItem("lb_session"); setUser(null); }; window.addEventListener("lb-session-expired", f); return () => window.removeEventListener("lb-session-expired", f); }, []);
  /* Supabase: if this browser already has the data, open instantly and sync in the background */
  const hasLocal = () => { try { return !!(user && localStorage.getItem("lb_pages_" + user.email)); } catch { return false; } };
  const [ready, setReady] = useState(() => !(cloudOn() && user) || hasLocal());

  useEffect(() => {
    if (!cloudOn() || !user) return;
    const u = cloudUser();
    if (!u) { localStorage.removeItem("lb_session"); setUser(null); setReady(true); return; }
    /* v199: if the workspace opened before the cloud answered (slow internet), the projects that arrive later are shown too */
    let shown = ready; const t = setTimeout(() => { shown = true; setReady(true); }, 5000);
    startCloud(u).then((r) => { if (r && r.changed && shown) window.dispatchEvent(new CustomEvent("lb-cloud-pull", { detail: ["all"] })); }).catch((e) => console.warn("cloud:", e)).finally(() => { clearTimeout(t); setReady(true); });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (pv && pv.partner) return <Suspense fallback={<div className="boot"><span className="pub-spin" /></div>}><Partner /></Suspense>;
  if (asT) return <div className="boot"><span className="pub-spin" />Opening the account…</div>;
  if (pv && pv.form) return <FormPage key={pv.form} id={pv.form} test={pv.test} />;
  if (pv && pv.tpl) return <TplView key={pv.tpl} k={pv.tpl} />;
  if (pv && pv.book) return <BookPage key={pv.book} id={pv.book} />;
  if (pv && pv.learn) return <Suspense fallback={<div className="boot"><span className="pub-spin" /></div>}><Learn key={pv.learn} cid={pv.learn} /></Suspense>;
  if (pv && pv.cert) return <Suspense fallback={<div className="boot"><span className="pub-spin" /></div>}><CertPage cid={pv.cid} cert={pv.cert} /></Suspense>;
  if (pv) return <Preview key={pv.token} token={pv.token} file={pv.file} dev={pv.dev} />;
  if (!ready) return /^#\/studio/.test(location.hash) ? <div className="ais-boot"><span className="pub-spin" /></div> : <div className="boot"><span className="pub-spin" />Loading your workspace…</div>;
  /* v136: a small pill in the bottom-left corner — never covers the editor's buttons; hover it to see whose account this is */
  const bar = asOn() && user ? <div className="as-bar" title={"Logged in as " + user.email + " — changes are saved to their account"}><span className="as-eye">👁</span><span className="as-txt">Viewing as <b>{user.email}</b></span><button onClick={asExit} title="Leave this account">✕ Exit</button></div> : null;
  if (asErr && !user) return <div className="acct-block"><div><span className="acct-ic">⚠</span><h2>Couldn't open the account</h2><p>{asErr}</p><button className="pri" onClick={asExit}>Close</button></div></div>;
  return user ? <>{bar}<Dashboard key={user.email} user={user} onLogout={asOn() ? asExit : logout} /></> : <Auth onLogin={login} incoming={incoming} />;
}
