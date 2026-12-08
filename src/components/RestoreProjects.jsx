// LaunchBuilder v201 — RestoreProjects.jsx
// "Bring back projects": looks in EVERY copy that exists — this browser, your server (now + its automatic backups, up to 20)
// and Supabase — and lists each project that is not in your list now. You pick, it comes back. Nothing is changed or deleted
// anywhere while looking.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { cloudOn, cloudCopies, isDeleted } from "../cloud.js";

const when = (t) => (t ? new Date(t).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "");
const parse = (v) => { try { const a = JSON.parse(v); return Array.isArray(a) ? a : []; } catch { return []; } };

export default function RestoreProjects({ email, projects, onRestore, onClose }) {
  const [found, setFound] = useState(null), [pick, setPick] = useState({}), [err, setErr] = useState(""), [step, setStep] = useState("Looking in this browser…");
  useEffect(() => {
    let dead = false;
    (async () => {
      const have = new Set(projects.map((p) => p.id)), best = new Map();
      const add = (list, key, src, t) => list.forEach((x) => {
        if (!x || !x.id || !Array.isArray(x.pages) || !x.pages.length || have.has(x.id)) return;
        const o = best.get(x.id), ts = +(x.updated || x.created || 0);
        if (!o || ts > o.ts) best.set(x.id, { p: x, ts, key, src: o && o.ts === ts ? o.src : src, at: t || ts });
      });
      /* 1) this browser (the big store + any older copy) */
      ["lb_pages_", "lb_drafts_"].forEach((k) => { try { add(parse(localStorage.getItem(k + email)), k, "this browser"); } catch { /* */ } });
      /* 2) your server (now + backups) and Supabase */
      if (cloudOn()) {
        setStep("Looking on your server and in Supabase… (this can take a minute)");
        const r = await cloudCopies(["lb_pages_", "lb_drafts_"]); if (dead) return;
        if (r.err) setErr(r.err);
        r.copies.sort((a, b) => (b.t || 0) - (a.t || 0)).forEach((c) => add(parse(c.value), c.key, c.src, c.t));
      }
      const list = [...best.values()].sort((a, b) => b.ts - a.ts);
      setFound(list); setPick(Object.fromEntries(list.map((x) => [x.p.id, !isDeleted(x.p.id)])));
    })().catch((e) => { if (!dead) { setErr(e.message); setFound([]); } });
    return () => { dead = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const k = (e) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  const n = found ? found.filter((x) => pick[x.p.id]).length : 0;
  const go = () => { onRestore(found.filter((x) => pick[x.p.id]).map((x) => ({ ...x.p, ...(x.key === "lb_drafts_" ? { unsaved: true, kept: true } : { unsaved: false, orig: undefined, kept: undefined }), recovered: undefined }))); };
  return createPortal(
    <div className="rp-ov" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="rp-box" role="dialog" aria-label="Bring back projects">
        <div className="rp-h"><div><b>↺ Bring back projects</b><small>Every copy is checked — this browser, your server and its backups, and Supabase. Nothing is removed.</small></div><button onClick={onClose} aria-label="Close">✕</button></div>
        {err && <p className="rp-err">⚠ {/server|500|answer|timeout/i.test(err) ? "Your server didn't answer, so its copies and backups couldn't be checked yet. Fix the server (see the steps), then open this again. " : ""}{err}</p>}
        {!found ? <div className="rp-load"><span className="pub-spin" />{step}</div>
          : !found.length ? <div className="rp-none"><span>✓</span><b>Nothing missing</b><p className="mut">Every project in the copies we checked is already in your list.</p></div>
          : <>
            <div className="rp-bar"><span>{found.length} project{found.length === 1 ? "" : "s"} not in your list</span><button onClick={() => setPick(Object.fromEntries(found.map((x) => [x.p.id, true])))}>Select all</button><button onClick={() => setPick({})}>Clear</button></div>
            <div className="rp-list">{found.map((x) => (
              <label key={x.p.id} className={"rp-row" + (pick[x.p.id] ? " on" : "")}>
                <input type="checkbox" checked={!!pick[x.p.id]} onChange={(e) => setPick((m) => ({ ...m, [x.p.id]: e.target.checked }))} />
                <span className="rp-ic">{x.p.type === "website" ? "🌐" : "📄"}</span>
                <div><b>{x.p.name || "Untitled"}</b><small>{x.p.type === "website" ? "Website" : "Landing page"} · {x.p.pages.length} page{x.p.pages.length > 1 ? "s" : ""}{x.p.status === "published" ? " · was live" : ""}{x.key === "lb_drafts_" ? " · draft" : ""} · changed {when(x.ts)}</small></div>
                <em>{isDeleted(x.p.id) ? "you deleted it" : x.src}</em>
              </label>))}</div>
          </>}
        <div className="rp-f"><button onClick={onClose}>Close</button>{found && found.length > 0 && <button className="pri" disabled={!n} onClick={go}>↺ Bring back {n} project{n === 1 ? "" : "s"}</button>}</div>
      </div>
    </div>, document.querySelector(".dash") || document.body);
}
