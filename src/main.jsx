import "./as.js";   /* v134: must run first */
import { bigReady } from "./bigstore.js";   /* v199: projects live in the browser's big database — must load before the app */
import { StrictMode, Component } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { initTheme } from "./theme.js";   /* v219: the app colour theme (picked by the super admin) */
initTheme();
import App from "./App.jsx";

/* v259: after an update (lb-deploy) an open tab still asks for the OLD screen files, which are gone →
   "Failed to fetch dynamically imported module". Load the new version by itself (once per minute at most) instead of showing an error. */
const isOldFiles = (e) => /dynamically imported module|Importing a module script failed|error loading dynamically imported|ChunkLoadError|Unable to preload/i.test(String((e && e.message) || e || ""));
const freshReload = () => { try { const t = +sessionStorage.getItem("lb_fresh") || 0; if (Date.now() - t < 60000) return false; sessionStorage.setItem("lb_fresh", String(Date.now())); } catch { /* private window */ } location.reload(); return true; };
window.addEventListener("vite:preloadError", (ev) => { if (freshReload()) ev.preventDefault(); });
window.addEventListener("unhandledrejection", (ev) => { if (isOldFiles(ev.reason)) freshReload(); });

/* if something on the screen crashes, show the reason and a way out — never an endless "Loading…" */
class Guard extends Component {
  constructor(p) { super(p); this.state = { err: null }; }
  static getDerivedStateFromError(err) { return { err }; }
  componentDidCatch(err, info) { if (isOldFiles(err) && freshReload()) return; console.error("LaunchBuilder crashed:", err, info && info.componentStack); }
  render() {
    const e = this.state.err; if (!e) return this.props.children;
    const reset = () => { try { ["lb_pk_fold", "lb_studio_go", "lb_tpl_go", "lb_tpl_ai", "lb_ai_go"].forEach((k) => localStorage.removeItem(k)); } catch { /* ignore */ } location.hash = ""; location.reload(); };
    return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#f4f5fa", fontFamily: "system-ui, sans-serif", padding: 20 }}>
        <div style={{ maxWidth: 680, background: "#fff", border: "1px solid #e5e7eb", borderRadius: 16, padding: 24 }}>
          <b style={{ color: "#b91c1c", fontSize: 18 }}>Something went wrong on this screen</b>
          <p style={{ color: "#475569" }}>Your projects are safe (they are saved in this browser and in the cloud). Press the button to reload. If it happens again, send a screenshot of this box.</p>
          <pre style={{ whiteSpace: "pre-wrap", fontSize: 12, background: "#f8fafc", border: "1px solid #e5e7eb", padding: 12, borderRadius: 10, maxHeight: 260, overflow: "auto" }}>{String((e && (e.stack || e.message)) || e).slice(0, 2500)}</pre>
          <button onClick={reset} style={{ padding: "10px 18px", borderRadius: 10, border: 0, background: "var(--lb-n)", color: "var(--lb-y)", fontWeight: 700, cursor: "pointer" }}>Reload {""}</button>
        </div>
      </div>
    );
  }
}

bigReady.finally(() => createRoot(document.getElementById("root")).render(<StrictMode><Guard><App /></Guard></StrictMode>));
