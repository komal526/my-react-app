// LaunchBuilder v9 — Leads.jsx
// LaunchBuilder v41 — Leads.jsx
import { useMemo, useState } from "react";
import Pipeline from "./Pipeline.jsx";
import { Icon } from "./icons.jsx";
import { WaButton } from "./FollowUps.jsx";
import { placeOf } from "./LeadMap.jsx";
import { SheetBtn } from "./EasyConnect.jsx";
import { saveLeads, LEAD_STATUS, ago, serverOn, phpCall, syncServerLeads, loadLeads } from "../lib.js";
/* v199: the exact date and time an entry arrived ("8 Dec 2026 · 11:52 AM"; today → "Today · 11:52 AM") */
const whenTxt = (ts) => { const d = new Date(ts), now = new Date(), t = d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true }).toUpperCase();
  const y = new Date(now); y.setDate(now.getDate() - 1);
  return d.toDateString() === now.toDateString() ? "Today · " + t : d.toDateString() === y.toDateString() ? "Yesterday · " + t : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", ...(d.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}) }) + " · " + t; };

/* ================= Leads / Form CRM: table + pipeline board, status, notes, CSV export ================= */
const csvCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
const pick = (d, re) => { const k = Object.keys(d || {}).find((x) => re.test(x)); return k ? d[k] : ""; };
const nameOf = (l) => pick(l.data, /name/i) || Object.values(l.data || {})[0] || "—";
const PAY = { paid: ["won", "Paid"], claimed: ["contacted", "Payment claimed"], pending: ["new", "Payment pending"] };
const PayTag = ({ l }) => (l.payment ? <span className={"lst " + (PAY[l.payment.status] || PAY.pending)[0]} title={l.payment.id || l.payment.ref || ""}>{(PAY[l.payment.status] || PAY.pending)[1]} · ₹{l.payment.amount}</span> : null);
const fillT = (t, d) => String(t || "").replace(/\{\{\s*([\w-]+)\s*\}\}/g, (m, k) => (d[k] != null ? d[k] : ""));
const phoneOf = (l) => pick(l.data, /phone|tel|mobile|whats/i), mailOf = (l) => pick(l.data, /mail/i);

export default function Leads({ user, projects = [], forms = [], leads, setLeads, integ }) {
  const [proj, setProj] = useState(""), [form, setForm] = useState(""), [st, setSt] = useState(""), [q, setQ] = useState(""), [open, setOpen] = useState(null);
  const [view, setView] = useState(() => { const v = localStorage.getItem("lb_leads_view"); localStorage.removeItem("lb_leads_view"); return v === "pipeline" ? "board" : "table"; }), [drag, setDrag] = useState(null), [over, setOver] = useState(""), [masked, setMasked] = useState(true);
  const hide = (v, keep = 4) => { const t = String(v || ""); if (!masked || !t) return t; if (t.includes("@")) { const [u, d] = t.split("@"); return u.slice(0, 2) + "•••@" + d; } return "•".repeat(Math.max(0, Math.min(8, t.length - keep))) + t.slice(-keep); };
  const update = (list) => { setLeads(list); saveLeads(user.email, list); };
  const patch = (id, o) => update(leads.map((l) => (l.id === id ? { ...l, ...o } : l)));
  const remove = (id) => {
    if (!window.confirm("Delete this lead?")) return;
    const l = leads.find((x) => x.id === id);
    if (l && l.lid && l.source === "live-site" && serverOn(integ)) phpCall(integ.server, { action: "deletelead", lids: [l.lid] }).catch(() => {});
    update(leads.filter((x) => x.id !== id)); setOpen(null);
  };
  const [syncing, setSyncing] = useState("");
  const syncNow = async () => { setSyncing("…"); try { const n = await syncServerLeads(user.email, integ, projects); setLeads(loadLeads(user.email)); setSyncing(n ? `✓ ${n} new` : "✓ Up to date"); } catch (e) { setSyncing("✕ " + e.message); } setTimeout(() => setSyncing(""), 4000); };

  const formNames = [...new Set([...forms.map((f) => f.name), ...leads.map((l) => l.form)])];
  /* v250: CRM-style table — date filters, sortable columns, row numbers, tick boxes for bulk actions, pages of 50 */
  const [range, setRange] = useState("all"), [from, setFrom] = useState(""), [to, setTo] = useState(""), [pay, setPay] = useState(""), [fOpen, setFOpen] = useState(false);
  const [sortK, setSortK] = useState("ts"), [sortD, setSortD] = useState(-1), [sel, setSel] = useState(() => new Set()), [pg, setPg] = useState(0);
  const inRange = (ts) => { if (range === "all") return true; const d = new Date(), t0 = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(), D = 864e5;
    if (range === "today") return ts >= t0; if (range === "yday") return ts >= t0 - D && ts < t0; if (range === "7") return ts >= t0 - 6 * D; if (range === "30") return ts >= t0 - 29 * D;
    if (range === "month") return ts >= new Date(d.getFullYear(), d.getMonth(), 1).getTime();
    if (range === "custom") { const a = from ? new Date(from).getTime() : 0, b = to ? new Date(to).getTime() + D : Infinity; return ts >= a && ts < b; } return true; };
  const SORTS = { name: (l) => String(nameOf(l)).toLowerCase(), status: (l) => l.status || "", email: (l) => String(mailOf(l)).toLowerCase(), form: (l) => l.form || "", ts: (l) => l.ts || 0 };
  const shown = useMemo(() => { const f = SORTS[sortK] || SORTS.ts; return leads.filter((l) => (!proj || l.projectId === proj) && (!form || l.form === form) && (!st || l.status === st) && (!pay || (pay === "none" ? !l.payment : l.payment && l.payment.status === pay)) && inRange(l.ts || 0) && (!q || JSON.stringify(l.data).toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => { const x = f(a), y = f(b); return (x > y ? 1 : x < y ? -1 : 0) * sortD; }); }, [leads, proj, form, st, q, pay, range, from, to, sortK, sortD]); // eslint-disable-line react-hooks/exhaustive-deps
  const PER = 50, pages = Math.max(1, Math.ceil(shown.length / PER)), page = Math.min(pg, pages - 1), rowsP = shown.slice(page * PER, page * PER + PER);
  const sortBy = (k) => { if (sortK === k) setSortD(-sortD); else { setSortK(k); setSortD(k === "ts" ? -1 : 1); } };
  const Th = ({ k, children }) => <th className={"lt-s" + (sortK === k ? " on" : "")} onClick={() => sortBy(k)}>{children}<i>{sortK === k ? (sortD > 0 ? "↑" : "↓") : "↕"}</i></th>;
  const togSel = (id) => setSel((x) => { const n = new Set(x); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const allOn = rowsP.length > 0 && rowsP.every((l) => sel.has(l.id));
  const bulkStatus = (v) => { if (!v) return; update(leads.map((l) => (sel.has(l.id) ? { ...l, status: v } : l))); setSel(new Set()); };
  const bulkDel = () => { if (!window.confirm(`Delete ${sel.size} lead${sel.size === 1 ? "" : "s"}?`)) return; const gone = leads.filter((l) => sel.has(l.id) && l.lid && l.source === "live-site"); if (gone.length && serverOn(integ)) phpCall(integ.server, { action: "deletelead", lids: gone.map((l) => l.lid) }).catch(() => {}); update(leads.filter((l) => !sel.has(l.id))); setSel(new Set()); };
  const nFil = [form, st, pay].filter(Boolean).length;
  const hasPay = leads.some((l) => l.payment);
  const cols = useMemo(() => { const c = []; shown.forEach((l) => Object.keys(l.data || {}).forEach((k) => !c.includes(k) && c.push(k))); return c; }, [shown]);
  const exportCsv = () => {
    const head = ["Date", "Status", "Payment", "Amount", "Payment ID / UTR", "Form", "Source", "Page", ...cols, "Note"];
    const rows = shown.map((l) => [new Date(l.ts).toLocaleString(), l.status, l.payment ? l.payment.status : "", l.payment ? l.payment.amount : "", l.payment ? l.payment.id || l.payment.ref || "" : "", l.form, l.projectName, l.page, ...cols.map((c) => (l.data || {})[c]), l.note]);
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\n")], { type: "text/csv" }));
    a.download = `leads-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  };
  const cur = open && leads.find((l) => l.id === open);
  const won = leads.filter((l) => l.status === "won").length;

  return (
    <>
      {(() => { const views = <div className="chips ld-views" style={{ margin: 0 }}><button className={view === "table" ? "on" : ""} onClick={() => setView("table")}><Icon n="grid" s={15} /> Table</button><button className={view === "board" ? "on" : ""} onClick={() => setView("board")}><Icon n="columns" s={15} /> Pipeline</button></div>;
        const acts = <>{serverOn(integ) && <button className="ld-act" onClick={syncNow} title="Fetch leads from your live sites">{syncing || <><Icon n="undo" s={15} /> Sync sites</>}</button>}{leads.length > 0 && <SheetBtn cls="ld-act ld-sheet" label={"Google Sheet" + (shown.length !== leads.length ? ` (${shown.length})` : "")} tab="Leads (from LaunchBuilder)" rows={shown.map((l) => ({ Date: new Date(l.ts).toLocaleString("en-IN"), Status: l.status || "", Form: l.form || "", Source: l.projectName || "", Page: l.page || "", ...Object.fromEntries(cols.map((c) => [c, String((l.data || {})[c] ?? "")])), Note: l.note || "" }))} />}{leads.length > 0 && <button className="ld-act" onClick={exportCsv}><Icon n="download" s={15} /> Export</button>}</>;
        /* v243: on the Pipeline page the top bar stays one line — Table/Pipeline + Export sit in the filter row */
        const topActs = <>{serverOn(integ) && <button className="ld-act" onClick={syncNow} title="Fetch leads from your live sites">{syncing || <><Icon n="undo" s={15} /> Sync live sites</>}</button>}{leads.length > 0 && <SheetBtn cls="ld-act ld-sheet" label={"Google Sheet" + (shown.length !== leads.length ? ` (${shown.length})` : "")} tab="Leads (from LaunchBuilder)" rows={shown.map((l) => ({ Date: new Date(l.ts).toLocaleString("en-IN"), Status: l.status || "", Form: l.form || "", Source: l.projectName || "", Page: l.page || "", ...Object.fromEntries(cols.map((c) => [c, String((l.data || {})[c] ?? "")])), Note: l.note || "" }))} />}</>;
        const expBtn = leads.length > 0 ? <button className="pl-exp" onClick={exportCsv} title="Download these leads as a CSV file"><Icon n="download" s={14} /> Export</button> : null;
        return view === "board" ? <Pipeline user={user} leads={leads} update={update} forms={forms} onOpen={setOpen} onBack={() => setView("table")} toolbar={<div className="ld-tools">{topActs}</div>} views={views} exportBtn={expBtn} /> : <>
      {/* v162: one row — title, then every action in a single capsule bar */}
      <div className="ld-head">
        <div className="ld-title"><i><Icon n="users" s={22} /></i><div><h1>Leads</h1><small>Your form CRM</small></div></div>
        <div className="ld-bar"><WaButton /><span className="ld-sep" />{views}{acts}<span className="ld-sep" /><button className={"ld-act ld-mask" + (masked ? " on" : "")} onClick={() => setMasked(!masked)} title={masked ? "Show contact details" : "Hide contact details"}><Icon n={masked ? "eyeoff" : "eye"} s={16} /> {masked ? "Masked" : "Visible"}</button></div>
      </div>
      <div className="ld-stats">
        <div className="ld-st s1"><i><Icon n="users" s={24} /></i><div><span>Total leads</span><b>{leads.length}</b></div><svg className="ld-deco" viewBox="0 0 120 60"><rect x="10" y="38" width="14" height="18" rx="3" /><rect x="32" y="28" width="14" height="28" rx="3" /><rect x="54" y="18" width="14" height="38" rx="3" /><rect x="76" y="8" width="14" height="48" rx="3" /></svg></div>
        <div className="ld-st s2"><i><Icon n="clock" s={24} /></i><div><span>Last 24 hours</span><b>{leads.filter((l) => Date.now() - l.ts < 864e5).length}</b></div><svg className="ld-deco" viewBox="0 0 120 60"><path d="M6 52 L32 34 L52 38 L74 22 L92 30 L114 8" fill="none" strokeWidth="3" /><circle cx="114" cy="8" r="4" /><circle cx="74" cy="22" r="3.5" /><circle cx="32" cy="34" r="3.5" /></svg></div>
        <div className="ld-st s3"><i><Icon n="star" s={24} /></i><div><span>Won</span><b>{won}</b><em>{leads.length ? Math.round((won / leads.length) * 100) : 0}% win rate</em></div><svg className="ld-deco" viewBox="0 0 120 60"><path d="M40 6h40v14a20 20 0 01-40 0z" /><path d="M54 40h12v8H54zM46 50h28v6H46z" /></svg></div>
      </div>
      {!leads.length ? (
        <div className="empty"><b>No leads yet</b>
          <p className="mut">Create a form in <b>Forms</b>, add it to a page (or share its link), then submit it once — the entry lands here instantly.</p></div>
      ) : <>
        <div className="lt-bar">
          <div className="lt-pop"><button className={"lt-btn" + (nFil ? " on" : "")} onClick={() => setFOpen(!fOpen)}><Icon n="filter" s={15} /> Filters{nFil > 0 && <em>{nFil}</em>}</button>
            {fOpen && <div className="lt-menu"><div className="lt-mh"><b>Filters</b><button onClick={() => setFOpen(false)} aria-label="Close">✕</button></div>
              <label>Form<select value={form} onChange={(e) => setForm(e.target.value)}><option value="">All forms</option>{formNames.map((f) => <option key={f}>{f}</option>)}</select></label>
              <label>Status<select value={st} onChange={(e) => setSt(e.target.value)}><option value="">Any status</option>{LEAD_STATUS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
              <label>Payment<select value={pay} onChange={(e) => setPay(e.target.value)}><option value="">Any</option><option value="paid">Paid</option><option value="claimed">Payment claimed</option><option value="pending">Payment pending</option><option value="none">No payment</option></select></label>
              <div className="lt-mf">{nFil > 0 ? <button className="lt-clear" onClick={() => { setProj(""); setForm(""); setSt(""); setPay(""); }}>Clear all</button> : <span />}<button className="lt-done" onClick={() => setFOpen(false)}>Done</button></div>
            </div>}</div>
          <select className="lt-sel" value={sortK + (sortD > 0 ? "+" : "-")} onChange={(e) => { const v = e.target.value; setSortK(v.slice(0, -1)); setSortD(v.endsWith("+") ? 1 : -1); }} title="Sort">
            <option value="ts-">Newest first</option><option value="ts+">Oldest first</option><option value="name+">Name A–Z</option><option value="status+">Status</option></select>
          <select className="lt-sel" value={range} onChange={(e) => { setRange(e.target.value); setPg(0); }} title="Date range">
            <option value="all">Any date</option><option value="today">Today</option><option value="yday">Yesterday</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="month">This month</option><option value="custom">Pick dates…</option></select>
          {range === "custom" && <span className="lt-dates"><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /><b>→</b><input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></span>}
          <label className="lt-q"><Icon n="search" s={15} /><input placeholder="Search name, email, phone…" value={q} onChange={(e) => { setQ(e.target.value); setPg(0); }} /></label>
          <span className="lt-n">{shown.length} lead{shown.length === 1 ? "" : "s"}</span>
        </div>
        {sel.size > 0 && <div className="lt-bulk"><b>{sel.size} selected</b><select value="" onChange={(e) => bulkStatus(e.target.value)}><option value="">Change status…</option>{LEAD_STATUS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select><button onClick={bulkDel}>Delete</button><button onClick={() => setSel(new Set())}>Clear</button></div>}
        {view === "table" ? (
          <div className="ltable lt2"><table>
            <thead><tr><th className="lt-c"><input type="checkbox" checked={allOn} onChange={() => setSel((x) => { const n = new Set(x); rowsP.forEach((l) => (allOn ? n.delete(l.id) : n.add(l.id))); return n; })} aria-label="Select all" /></th><th className="lt-i">#</th><Th k="name">Name</Th><Th k="status">Status</Th><Th k="email">Email</Th><th>Phone</th><Th k="form">Form</Th><th className="lt-locw">Location</th>{hasPay && <th className="lt-payw">Payment</th>}<Th k="ts">Received</Th></tr></thead>
            <tbody>{rowsP.map((l, i) => (
              <tr key={l.id} className={(open === l.id ? "on" : "") + (sel.has(l.id) ? " sel" : "")} onClick={() => setOpen(l.id)}>
                <td className="lt-c" onClick={(e) => e.stopPropagation()}><input type="checkbox" checked={sel.has(l.id)} onChange={() => togSel(l.id)} aria-label="Select" /></td>
                <td className="lt-i">{page * PER + i + 1}</td>
                <td><div className="lname"><div className="lav">{String(nameOf(l))[0].toUpperCase()}</div><b>{nameOf(l)}</b></div></td>
                <td onClick={(e) => e.stopPropagation()}><select className={"lst " + l.status} value={l.status} onChange={(e) => patch(l.id, { status: e.target.value })}>{LEAD_STATUS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></td>
                <td className="lt-mail">{hide(mailOf(l)) || <span className="mut">—</span>}</td>
                <td>{hide(phoneOf(l)) || <span className="mut">—</span>}</td>
                <td className="lt-form" title={(l.projectName || "") + (l.page ? " · " + l.page : "")}>{l.form}<span className="mut"> · {l.projectName}</span></td>
                <td>{(() => { const p = placeOf(l); return p.state || p.country ? <div className="ld-loc" title={p.how === "gps" ? "From the visitor's phone location (they allowed it) — exact" : p.how === "form" ? "From what the visitor typed in the form (exact)" : "From the visitor's internet connection — the state is usually right, the city often is not"}><i>📍</i><div><b>{p.state || p.country}</b><small>{p.how === "form" ? "from the form" : p.how === "gps" ? (p.city ? p.city + " · exact (GPS)" : "exact (GPS)") : p.unsure ? "state unclear · add a State field" : "approx. · internet"}</small></div></div> : <span className="mut">—</span>; })()}</td>
                {hasPay && <td><PayTag l={l} /></td>}
                <td className="lt-when" title={new Date(l.ts).toLocaleString("en-IN", { dateStyle: "full", timeStyle: "medium" }) + " · " + ago(l.ts)}>{whenTxt(l.ts)}</td>
              </tr>))}
              {!rowsP.length && <tr><td colSpan={hasPay ? 10 : 9} className="lt-none">No leads match these filters.</td></tr>}</tbody>
          </table>
          <div className="lt-foot"><span>Showing {shown.length ? page * PER + 1 : 0}–{Math.min(shown.length, page * PER + PER)} of {shown.length}</span>{pages > 1 && <span className="lt-pg"><button disabled={!page} onClick={() => setPg(page - 1)}>‹</button>{Array.from({ length: pages }, (_, k) => k).filter((k) => k < 2 || k > pages - 3 || Math.abs(k - page) < 2).map((k, ix, arr) => <span key={k}>{ix > 0 && k - arr[ix - 1] > 1 && <em>…</em>}<button className={k === page ? "on" : ""} onClick={() => setPg(k)}>{k + 1}</button></span>)}<button disabled={page >= pages - 1} onClick={() => setPg(page + 1)}>›</button></span>}</div>
          </div>
        ) : null}
      </>}
      </>; })()}
      {cur && <div className="ldrawer" onClick={() => setOpen(null)}><div onClick={(e) => e.stopPropagation()}>
        <div className="row between"><h3>{nameOf(cur)}</h3><button onClick={() => setOpen(null)}>Close</button></div>
        <p className="mut">{new Date(cur.ts).toLocaleString()} · {cur.form} · {cur.projectName}{cur.page ? " / " + cur.page : ""}</p>
        {cur.payment && <div className="lpay"><PayTag l={cur} />{cur.payment.id && <span className="mut sm">Razorpay ID: <code>{cur.payment.id}</code></span>}{cur.payment.ref && <span className="mut sm">UTR / ref: <code>{cur.payment.ref}</code></span>}
          {cur.payment.status !== "paid" && <button className="xs" onClick={() => patch(cur.id, { payment: { ...cur.payment, status: "paid", verified: Date.now() } })}>Mark as paid</button>}</div>}
        <dl>{Object.entries(cur.data || {}).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{String(v)}</dd></div>)}</dl>
        <div className="row">{phoneOf(cur) && <a className="btn go" href={`https://wa.me/${((p) => (p.length === 10 ? ((integ && integ.wa.country) || "91") + p : p))(String(phoneOf(cur)).replace(/\D/g, ""))}?text=${encodeURIComponent(fillT((integ && integ.wa.template) || "Hi {{name}},", cur.data || {}))}`} target="_blank" rel="noopener">WhatsApp</a>}
          {phoneOf(cur) && <a className="btn" href={`tel:${String(phoneOf(cur)).replace(/[^\d+]/g, "")}`}>Call</a>}
          {mailOf(cur) && <a className="btn" href={`mailto:${mailOf(cur)}`}>Email</a>}</div>
        <label className="mut">Status</label><select value={cur.status} onChange={(e) => patch(cur.id, { status: e.target.value })}>{LEAD_STATUS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
        <label className="mut">Notes</label><textarea rows={4} value={cur.note || ""} onChange={(e) => patch(cur.id, { note: e.target.value })} placeholder="Called on Monday, interested in the Pro plan…" />
        <button className="red" onClick={() => remove(cur.id)}>Delete lead</button>
      </div></div>}
    </>
  );
}
