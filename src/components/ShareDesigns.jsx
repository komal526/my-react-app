// v158 — Admin → customers design sharing. The admin picks designs + accounts and clicks "Give project".
// Each customer gets a frozen copy of the pages only (no leads, integrations, keys, domains); "Use design" makes it their own project.
import { useEffect, useMemo, useState } from "react";
import { admin, offloadImages, cachedAdminUsers, putAdminUsers } from "../lib.js";
import { Icon } from "./icons.jsx";
import { Thumb } from "./parts.jsx";

const when = (t) => new Date(t * 1000).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

export function ShareModal({ projects, onClose, onToast, pre = "", meEmail = "" }) {
  const [tab, setTab] = useState("give"), [users, setUsers] = useState(null), [shares, setShares] = useState(null), [err, setErr] = useState("");
  const [pick, setPick] = useState(pre ? { [pre]: true } : {}), [to, setTo] = useState({}), [q, setQ] = useState(""), [busy, setBusy] = useState("");
  /* v199: the accounts list opens instantly from the last copy, then refreshes in the background */
  const mine = (l) => (l || []).filter((u) => u.uid && u.email && u.email.toLowerCase() !== String(meEmail).toLowerCase());
  useEffect(() => { const c = cachedAdminUsers(); if (c) setUsers(mine(c.users)); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const load = () => {
    admin("users").then((r) => { putAdminUsers(r); setUsers(mine(r.users || r.list)); }).catch((e) => setErr(e.message));
    admin("share_list").then((r) => setShares(r.shares || [])).catch((e) => setErr(e.message));
  };
  useEffect(load, []);
  /* v199: opened from one project's ••• menu → only that design is shown (the others can be shown with one click) */
  const [allD, setAllD] = useState(!pre);
  const designs0 = projects.filter((p) => p.pages && p.pages.length && p.pages[0].html), designs = allD ? designs0 : designs0.filter((p) => p.id === pre);
  const nP = Object.values(pick).filter(Boolean).length, nU = Object.values(to).filter(Boolean).length;
  const shown = useMemo(() => (users || []).filter((u) => !q || (u.email + " " + (u.name || "") + " " + (u.tenantName || "")).toLowerCase().includes(q.toLowerCase())), [users, q]);
  const groups = useMemo(() => { const g = {}; shown.forEach((u) => { const k = u.tenant ? "Client workspace · " + (u.tenantName || u.tenant) : "Crecapo accounts"; (g[k] = g[k] || []).push(u); }); return Object.entries(g).sort((a, b) => (a[0] === "Crecapo accounts" ? -1 : b[0] === "Crecapo accounts" ? 1 : a[0].localeCompare(b[0]))); }, [shown]);
  const give = async () => {
    setErr(""); setBusy("Preparing the designs…");
    try {
      const chosen = designs.filter((p) => pick[p.id]), list = [];
      for (const p of chosen) {   /* pictures inside a page are uploaded on their own first (keeps the request small) */
        const pages = await Promise.all(p.pages.map(async (pg) => ({ name: pg.name, file: pg.file, html: pg.html.indexOf("data:image") >= 0 ? (await offloadImages(pg.html))[0] : pg.html })));
        list.push({ id: p.id, name: p.name, type: p.type, pages });
      }
      setBusy("Giving them to " + nU + " account" + (nU > 1 ? "s" : "") + "…");
      const r = await admin("share_give", { projects: list, users: Object.keys(to).filter((k) => to[k]) });
      onToast && onToast(`🎁 Shared ${chosen.length} design${chosen.length > 1 ? "s" : ""} with ${nU} account${nU > 1 ? "s" : ""} — they see it under “Shared with me”`);
      setPick({}); setTo({}); setTab("list"); load();
    } catch (e) { setErr(e.message); }
    setBusy("");
  };
  const revoke = async (s) => {
    if (!window.confirm(`Take back “${s.name}” from ${s.toEmail}? They haven't used it yet.`)) return;
    try { await admin("share_revoke", { id: s.id }); setShares((l) => l.filter((x) => x.id !== s.id)); } catch (e) { setErr(e.message); }
  };
  const all = (on) => setTo(on ? Object.fromEntries(shown.map((u) => [u.uid, true])) : {});
  return (
    <div className="sh-ov" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div className="sh-modal" role="dialog" aria-label="Share designs with users">
        <div className="sh-h"><div><b>🎁 Share designs with users</b><small>Customers get their own editable copy. Your original, leads, integrations and domains stay private.</small></div><button className="x" onClick={onClose} disabled={!!busy} aria-label="Close">✕</button></div>
        <div className="sh-tabs"><button className={tab === "give" ? "on" : ""} onClick={() => setTab("give")}>Give designs</button><button className={tab === "list" ? "on" : ""} onClick={() => setTab("list")}>Shared{shares ? ` · ${shares.length}` : ""}</button></div>
        {err && <div className="sh-err"><b>Couldn't share.</b> {/Call to undefined function|Server error/i.test(err) ? "Your server needs an update — run lb-deploy on the VPS, then try again." : err}<button onClick={() => setErr("")} aria-label="Dismiss">✕</button></div>}
        {tab === "give" ? (
          <div className="sh-body">
            <div className="sh-col">
              <div className="sh-ct"><b>1. Design{allD ? "s" : ""}</b><span>{nP} selected</span></div>
              <div className={"sh-designs" + (allD ? "" : " one")}>{!designs.length && <p className="mut">Create a landing page or website first.</p>}
                {designs.map((p) => <label key={p.id} className={"sh-d" + (pick[p.id] ? " on" : "")} title={p.name}><input type="checkbox" checked={!!pick[p.id]} onChange={(e) => setPick((m) => ({ ...m, [p.id]: e.target.checked }))} />
                  <div className="sh-th"><Thumb html={p.pages[0].html} /></div><div className="sh-dn"><b>{p.name}</b><small>{p.type === "website" ? "Website" : "Landing page"} · {p.pages.length} page{p.pages.length > 1 ? "s" : ""}{p.unsaved ? " · draft" : ""}</small></div></label>)}
                {!allD && designs0.length > 1 && <button className="sh-more" onClick={() => setAllD(true)}>+ Add more designs ({designs0.length - 1})</button>}</div>
            </div>
            <div className="sh-col">
              <div className="sh-ct"><b>2. Customer accounts</b><span>{nU} selected</span></div>
              <div className="sh-search"><Icon n="search" s={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by email, name or workspace" />{q && <button className="sh-qx" onClick={() => setQ("")} aria-label="Clear search">✕</button>}</div>
              <div className="sh-sel"><span>{shown.length} account{shown.length === 1 ? "" : "s"}{q ? " found" : ""}</span><button onClick={() => all(true)} disabled={!shown.length}>Select all</button>{nU > 0 && <button onClick={() => all(false)}>Clear</button>}</div>
              <div className="sh-users">{!users ? <p className="mut">Loading accounts…</p> : !shown.length ? <p className="mut">No accounts found.</p> : groups.map(([g, us]) => (
                <div key={g}><div className="sh-g">{g}</div>{us.map((u) => <label key={u.uid} className={"sh-u" + (to[u.uid] ? " on" : "")}><input type="checkbox" checked={!!to[u.uid]} onChange={(e) => setTo((m) => ({ ...m, [u.uid]: e.target.checked }))} /><span className="sh-av">{(u.name || u.email)[0].toUpperCase()}</span><div><b>{u.name || u.email.split("@")[0]}</b><small>{u.email}</small></div></label>)}</div>))}</div>
            </div>
          </div>
        ) : (
          <div className="sh-list">{!shares ? <p className="mut">Loading…</p> : !shares.length ? <p className="mut">Nothing shared yet.</p> : (
            <table><thead><tr><th>Design</th><th>Given to</th><th>Date</th><th>Status</th><th /></tr></thead>
              <tbody>{shares.map((s) => <tr key={s.id}><td><b>{s.name}</b><small>{s.type === "website" ? "Website" : "Landing page"}</small></td><td>{s.toEmail}</td><td>{when(s.t)}</td>
                <td>{s.used ? <span className="sh-st used">✓ Used {when(s.used)}</span> : <span className="sh-st wait">Not used yet</span>}</td>
                <td>{!s.used && <button className="sh-rv" onClick={() => revoke(s)} title="Take it back — it disappears from their Shared with me">Revoke</button>}</td></tr>)}</tbody></table>)}</div>
        )}
        {tab === "give" && <div className="sh-f"><div className="sh-sum">{busy ? <span className="sh-busy"><i />{busy}</span> : <><span className={"sh-pill" + (nP ? " on" : "")}>{nP} design{nP === 1 ? "" : "s"}</span><span className="sh-arr">→</span><span className={"sh-pill" + (nU ? " on" : "")}>{nU} account{nU === 1 ? "" : "s"}</span>{!(nP && nU) && <small>Pick at least one of each</small>}</>}</div>
          <button className="pri" disabled={!nP || !nU || !!busy} onClick={give}>🎁 Give project{nP > 1 ? "s" : ""}</button></div>}
      </div>
    </div>
  );
}

/* the customer side: designs given to me — "Use design" makes my own editable project */
export function SharedWithMe({ shared, onUse, busyId }) {
  if (!shared || !shared.length) return null;
  return (
    <div className="swm">
      <div className="db-lh"><h2>🎁 Shared with me <span>({shared.length})</span></h2><span className="mut sm">Ready-made designs from your admin — use one to get your own editable copy.</span></div>
      <div className="grid swm-grid">{shared.map((s) => (
        <div key={s.id} className="card swm-card">
          <div className="swm-th">{s.preview ? <Thumb html={s.preview} /> : <div className="swm-ph">🎁</div>}<span className="swm-tag">New</span></div>
          <div className="swm-b"><b>{s.name}</b><small>{s.type === "website" ? "Website" : "Landing page"}{s.pages > 1 ? ` · ${s.pages} pages` : ""} · from {s.from}</small>
            <button className="pri" disabled={busyId === s.id} onClick={() => onUse(s)}>{busyId === s.id ? "Making your copy…" : "Use design →"}</button></div>
        </div>))}</div>
    </div>
  );
}
