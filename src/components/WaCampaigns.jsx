// v210 — WhatsApp campaigns: approved template + contacts from Crecapo (leads, WhatsApp chats, pasted list),
// personalised variables, send now or schedule, pause / resume / cancel, and live Sent · Delivered · Read · Failed · Replies.
import { useEffect, useMemo, useState } from "react";
import { XI } from "./waIcons.jsx";
import { wb, varCount, langName, fmtPhone, k, errHuman, errWhyFix, scoreOf, lfGroups, lfMobile, pipeLeads, myEmail } from "./waKit.js";
import { loadPipes } from "../lib.js";
import { WaBubble, toForm, TrashI } from "./WaTemplates.jsx";
import { WaPhone } from "./WaPhone.jsx";

const ST = { draft: ["Draft", "mut"], scheduled: ["Scheduled", "warn"], running: ["Sending", "run"], paused: ["Paused", "warn"], done: ["Completed", "ok"], cancelled: ["Cancelled", "bad"] };
const pick = (d, re) => { const key = Object.keys(d || {}).find((x) => re.test(x)); return key ? d[key] : ""; };
const leadPhone = (l) => String(pick(l.data, /phone|tel|mobile|whats/i) || "").replace(/\D/g, "");
const leadName = (l) => String(pick(l.data, /name/i) || "");
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
const toLocal = (s) => { const d = new Date(s * 1000); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };

export default function WaCampaigns({ me, tpls, loadTpls, leads, draft, clearDraft, go }) {
  const [camps, setCamps] = useState(null), [edit, setEdit] = useState(null), [view, setView] = useState(null), [msg, setMsg] = useState(""), [busy, setBusy] = useState("");
  const load = () => wb("camps").then((r) => setCamps(r.camps)).catch((e) => { setMsg(e.message); setCamps([]); });
  useEffect(() => { load(); }, []);
  useEffect(() => { if (draft) { setEdit({ name: draft.name || "", recips: draft.recips || [], at: draft.schedule ? Math.floor(Date.now() / 1000) + 3600 : 0, mode: draft.schedule ? "schedule" : "now" }); clearDraft(); } }, [draft]); // eslint-disable-line react-hooks/exhaustive-deps
  const live = camps && camps.some((c) => c.st === "running" || c.st === "scheduled");
  /* sending → tick + refresh every 5 s; otherwise refresh every 15 s so delivered / read / replies keep updating */
  useEffect(() => { const t = setInterval(() => { if (document.hidden) return; if (live) wb("tick").catch(() => {}).finally(load); else load(); }, live ? 5000 : 15000); return () => clearInterval(t); }, [live]);
  const act = async (c, d) => {
    if (d === "cancel" && !window.confirm(`Cancel "${c.name}"? People not sent yet won't get it.`)) return;
    if (d === "delete" && !window.confirm(["running", "scheduled", "paused"].includes(c.st) ? `Stop and delete "${c.name}"? People not sent yet won't get it. Messages already sent stay in the chats.` : `Delete "${c.name}" from the list? Messages already sent stay in the chats.`)) return;
    setBusy(c.id + d); try { await wb("camp_act", { id: c.id, do: d }); await load(); } catch (e) { setMsg(e.message); } setBusy("");
  };
  const dup = async (c) => { setBusy(c.id + "dup"); try { const r = await wb("camp", { id: c.id }); setEdit({ name: c.name + " (copy)", tpl: c.tpl, lang: c.lang, vars: c.vars, hdr: c.hdr, btn: c.btn, recips: r.camp.r.map((x) => ({ p: x.p, n: x.n })) }); } catch (e) { setMsg(e.message); } setBusy(""); };
  if (edit) return <Wizard me={me} init={edit} tpls={tpls} loadTpls={loadTpls} leads={leads} go={go} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />;
  const tot = (camps || []).reduce((a, c) => { const x = c.k || {}; a.s += x.sent || 0; a.d += x.delivered || 0; a.r += x.read || 0; a.f += x.failed || 0; a.p += x.replies || 0; return a; }, { s: 0, d: 0, r: 0, f: 0, p: 0 });
  return (
    <div className="wbc">
      <div className="wbc-top">
        <div className="wbc-sum">{[["Campaigns", (camps || []).length, "b", "M4 10v4h3l5 4V6L7 10zM16 9a4 4 0 0 1 0 6"], ["Sent", tot.s, "g", "M4 12 20 4l-6 16-3-7z"], ["Delivered", tot.d, "p", "m3 13 4 4L17 7M11 15l2 2 8-10"], ["Read", tot.r, "m", "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6"], ["Replies", tot.p, "o", "M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3"], ["Failed", tot.f, "r", "M12 8v5M12 16h.01M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"]].map(([l, v, c, d], i) => <div key={l} className={"wbc-s " + c} style={{ "--i": i }}><i><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg></i><span><small>{l}</small><b>{k(v)}</b></span></div>)}</div>
        <button className="wbz-btn" onClick={() => setEdit({})}>＋ New campaign</button>
      </div>
      {msg && <div className="wbz-note">{msg}<button onClick={() => setMsg("")}><XI /></button></div>}
      {!me.connected && <div className="wbi-warn"><b>Connect WhatsApp</b> before sending campaigns. <button onClick={() => go("connect")}>Connect →</button></div>}
      <div className="wbc-list">
        {camps && !camps.length && <button className="wbc-newc big" onClick={() => setEdit({})}>
          <i>＋</i><span><b>New campaign</b><small>Send an approved template to many people at once — leads from your forms, WhatsApp chats or a pasted list.</small></span>
          <ol><li><em>1</em>Pick a template</li><li><em>2</em>Choose people</li><li><em>3</em>Send now or schedule</li></ol>
        </button>}
        {(camps || []).map((c) => { const x = c.k || {}, [lab, cls] = ST[c.st] || [c.st, "mut"], done = (x.sent || 0) + (x.failed || 0) + (x.skip || 0); return (
          <div key={c.id} className="wbc-row">
            <div className="wbc-r1" onClick={() => setView(c)}>
              <div className="wbc-n"><b title={c.name}>{c.name}</b><small>📋 {c.tpl} · {langName(c.lang)}</small><small>{c.st === "scheduled" ? "Sends " + new Date(c.at * 1000).toLocaleString() : new Date(c.created * 1000).toLocaleDateString()} · by {c.by}</small></div>
              {x.failed > 0 && (c.st === "done" || c.st === "paused")
                ? <CampFix c={c} busy={busy} setBusy={setBusy} setMsg={setMsg} load={load} retry={() => act(c, "retry")} />
                : <span className={"wbz-pill " + cls}>{c.st === "running" && <i className="wbc-dot" />}{lab}</span>}
            </div>
            <div className="wbc-prog" title={`${done} of ${x.total} processed`}><i style={{ width: pct(done, x.total) + "%" }} /></div>
            {/* v253: six numbers with their colour dot + ONE ring, in the same row */}
            <div className="wbc-mid v3" onClick={() => setView(c)}>
              <div className="wbc-stats">
                {[["Contacts", x.total, "#94a3b8"], ["Sent", x.sent, "#10b981"], ["Delivered", x.delivered, "#8b5cf6"], ["Read", x.read, "#3b82f6"], ["Replies", x.replies, "#f59e0b"], ["Failed", x.failed, "#ef4444"]].map(([l, v, col]) => <span key={l}><small><i style={{ background: col }} />{l}</small><b>{v || 0}</b></span>)}
              </div>
              <CampRings x={x} />
            </div>
            <div className="wbc-acts">
              {(c.st === "running" || c.st === "scheduled") && <button disabled={!!busy} onClick={() => act(c, "pause")}>⏸ Pause</button>}
              {c.st === "paused" && <button disabled={!!busy} onClick={() => act(c, "resume")}>▶ Resume</button>}
              {["running", "scheduled", "paused"].includes(c.st) && <button className="bad" disabled={!!busy} onClick={() => act(c, "cancel")}>✕ Cancel</button>}
              {c.st === "draft" && <button onClick={async () => { const r = await wb("camp", { id: c.id }); setEdit({ ...c, recips: r.camp.r.map((y) => ({ p: y.p, n: y.n })) }); }}>✏️ Edit</button>}
              <button disabled={!!busy} onClick={() => dup(c)}>⧉ Duplicate</button>
              <button onClick={() => setView(c)}>📊 Report</button>
              <button className="bad wbc-del" title="Delete campaign" disabled={!!busy} onClick={() => act(c, "delete")}><TrashI s={15} /></button>
            </div>
          </div>); })}
        {!camps && <div className="wbt-empty">Loading…</div>}
      </div>
      {view && <Report c={view} onClose={() => setView(null)} />}
    </div>
  );
}

function Report({ c, onClose }) {
  const [d, setD] = useState(null), [f, setF] = useState("all"), [err, setErr] = useState("");
  useEffect(() => { const ld = () => wb("camp", { id: c.id }).then((r) => setD(r.camp)).catch((e) => setErr(e.message)); ld(); const t = setInterval(ld, 6000); return () => clearInterval(t); }, [c.id]);
  const x = (d && d.k) || c.k || {};
  const rows = d ? d.r.filter((r) => f === "all" || (f === "replied" ? r.rep : f === "delivered" ? r.s === "delivered" || r.s === "read" : r.s === f)) : [];
  const csv = () => { const lines = [["Phone", "Name", "Status", "Replied", "Error"], ...d.r.map((r) => ["+" + r.p, r.n, r.s, r.rep ? "yes" : "", r.er])].map((l) => l.map((v) => `"${String(v || "").replace(/"/g, '""')}"`).join(",")).join("\n"); const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + lines], { type: "text/csv" })); a.download = c.name.replace(/[^\w]+/g, "_") + ".csv"; a.click(); };
  const S = { q: "Waiting", sent: "Sent", delivered: "Delivered", read: "Read", failed: "Failed", skip: "Skipped" };
  /* v249: a clearer report — the journey from Sent to Replied as bars */
  const st = (d || c).st, [lab, cls] = ST[st] || [st, "mut"];
  const fun = [["Sent", x.sent, "g"], ["Delivered", x.delivered, "p"], ["Read", x.read, "m"], ["Replied", x.replies, "o"]];
  return <div className="wbz-modal" onClick={onClose}><div className="wbz-dlg wide wbc-repd" onClick={(e) => e.stopPropagation()}>
    <div className="wbc-rh"><div><h3>{c.name}</h3><p className="wbz-sub">📋 {c.tpl} · {langName(c.lang)} · {new Date(c.created * 1000).toLocaleDateString()} · by {c.by}</p></div><span className={"wbz-pill " + cls}>{lab}</span><button className="wls-x" onClick={onClose} aria-label="Close"><XI s={16} /></button></div>
    <div className="wbc-fun">{fun.map(([l, v, cl]) => <div key={l} className={"wbc-fr " + cl}><span>{l}</span><div className="wbc-fb"><i style={{ width: (l === "Sent" ? pct(v, x.total) : pct(v, x.sent)) + "%" }} /></div><b>{v || 0}</b><em>{l === "Sent" ? pct(v, x.total) + "% of " + (x.total || 0) : pct(v, x.sent) + "%"}</em></div>)}
      <div className="wbc-fx">{x.failed > 0 && <span className="bad">{x.failed} failed</span>}{x.q > 0 && <span>{x.q} waiting</span>}{x.skip > 0 && <span>{x.skip} skipped</span>}</div></div>
    {err && <div className="wbi-err">{err}</div>}
    <div className="wbc-rep">
      <div><div className="wbt-fl">{[["all", "All"], ["read", "Read"], ["delivered", "Delivered"], ["sent", "Sent only"], ["replied", "Replied"], ["failed", "Failed"], ["skip", "Skipped"]].map(([key, l]) => <button key={key} className={f === key ? "on" : ""} onClick={() => setF(key)}>{l}</button>)}</div>
        <div className="wbc-tbl">{!d ? <p className="wbz-sub">Loading…</p> : rows.slice(0, 500).map((r) => <div key={r.p}><b>{r.n || "—"}</b><span>{fmtPhone(r.p)}</span><em className={r.s}>{S[r.s] || r.s}{r.rep ? " · replied" : ""}</em>{r.er && (() => { const f = errWhyFix(r.er); return <small className="wbc-wf" title={r.er}><span><i>Why:</i> {f.why}</span><span><i>Fix:</i> {f.fix}{f.link && <> <a href={f.link} target="_blank" rel="noopener">Open →</a></>}</span></small>; })()}</div>)}{d && rows.length > 500 && <p className="wbz-sub">Showing 500 of {rows.length} — download the CSV for everyone.</p>}</div></div>
      <div className="wbc-log"><b>Activity</b>{d && !(d.log || []).length && <p><small>Nothing here yet.</small></p>}{d && (d.log || []).slice().reverse().map((l, i) => <p key={i}><small>{new Date(l[0] * 1000).toLocaleString()}</small>{l[1]}</p>)}</div>
    </div>
    <div className="wbz-row"><button className="wbz-btn ghost" disabled={!d} onClick={csv}>⬇ Download CSV</button></div>
  </div></div>;
}

/* v246: upload the header picture / video / PDF to your server → a real file link Meta accepts */
/* v247: the latest error on a campaign card — in plain words, with the fix right there */
/* v252: ONE ring split into parts (like the AI Chat Buddy ring) — replied · read · delivered · failed — with % read in the middle */
/* v264: ONE ring for every contact — each colour = one status (same colours as the dots on the numbers); the middle = how many it reached */
function CampRings({ x }) {
  const tot = Math.max(1, x.total || (x.sent || 0) + (x.failed || 0)), rep = x.replies || 0, rd = Math.max(0, (x.read || 0) - rep), dl = Math.max(0, (x.delivered || 0) - (x.read || 0)), sn = Math.max(0, (x.sent || 0) - (x.delivered || 0)), fl = x.failed || 0;
  const wait = Math.max(0, tot - rep - rd - dl - sn - fl);
  const parts = [[rep, "#f59e0b", "Replied"], [rd, "#3b82f6", "Read"], [dl, "#8b5cf6", "Delivered"], [sn, "#10b981", "Sent"], [fl, "#ef4444", "Failed"], [wait, "#cbd5e1", "Waiting"]];
  const R = 26, L = 2 * Math.PI * R; let off = 0;
  const reached = Math.round(((x.delivered || 0) / tot) * 100);
  const tip = parts.filter(([v]) => v).map(([v, , l]) => `${l}: ${v} (${Math.round((v / tot) * 100)}%)`).join("\n");
  return <div className="wbc-ringw" title={tip}>
    <div className="wbc-ring"><svg viewBox="0 0 64 64" width="70" height="70"><circle cx="32" cy="32" r={R} fill="none" stroke="#eef2f4" strokeWidth="7" />
      {parts.map(([v, col, l], i) => { if (!v) return null; const len = (v / tot) * L, el = <circle key={i} cx="32" cy="32" r={R} fill="none" stroke={col} strokeWidth="7" strokeDasharray={`${Math.max(0.5, len - (v === tot ? 0 : 1.5))} ${L}`} strokeDashoffset={-off} transform="rotate(-90 32 32)"><title>{`${l}: ${v} (${Math.round((v / tot) * 100)}%)`}</title></circle>; off += len; return el; })}</svg>
      <span><b>{reached}%</b><small>reached</small></span></div>
  </div>;
}
/* v253: the badge itself becomes "Retry failed" — the reason shows on hover and in a short note when you click */
function CampFix({ c, busy, setBusy, setMsg, load, retry }) {
  const h = c.er ? errHuman(c.er) || { t: c.er } : { t: "Some messages did not go out." }, bill = /131042|currency|payment|billing/i.test(c.er || ""), media = /131053|mime type|media upload|unsupported image/i.test(c.er || "");
  const retryWith = async (u) => { setBusy(c.id + "hdr"); try { await wb("camp_hdr", { id: c.id, v: u }); await wb("camp_act", { id: c.id, do: "retry" }); setMsg("New file saved — sending the failed messages again."); await load(); } catch (e) { setMsg(e.message); } setBusy(""); };
  const stop = (e) => e.stopPropagation();
  if (media && c.hdr && ["image", "video", "document"].includes(c.hdr.type)) return <span className="wbc-rb" onClick={stop} title={h.t}>{busy === c.id + "hdr" ? <em>Sending…</em> : <HdrUpload type={c.hdr.type} label="⬆ New file & retry" onUrl={retryWith} />}</span>;
  return <span className="wbc-rb" onClick={stop}>
    <button disabled={!!busy} title={h.t} onClick={() => { if (bill && !window.confirm("Meta needs a payment method for these messages.\n\nOK = I added it, send again now\nCancel = open Meta Billing first")) { window.open(h.link || "https://business.facebook.com/billing_hub/", "_blank", "noopener"); return; } retry(); }}>↻ Retry failed</button>
  </span>;
}
function HdrUpload({ type, onUrl, label }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const acc = type === "image" ? "image/jpeg,image/png,image/webp" : type === "video" ? "video/mp4" : "application/pdf";
  const pick = async (file) => { if (!file) return; setBusy(true); setErr(""); try { const data = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(file); }); const r = await wb("file_put", { data }); onUrl(r.url); } catch (e) { setErr(e.message); } setBusy(false); };
  return <span className="wbc-up"><label className="wbc-upb">{busy ? "Uploading…" : label || "⬆ Upload"}<input type="file" hidden accept={acc} onChange={(e) => { pick(e.target.files[0]); e.target.value = ""; }} /></label>{err && <em>{err}</em>}</span>;
}
const SRC = [["name", "First name"], ["fullname", "Full name"], ["phone", "Phone number"], ["text", "Same text for everyone"], ["col", "A field from the lead / list"]];
function Wizard({ me, init, tpls, loadTpls, leads, go, onClose, onSaved }) {
  const ok = tpls.filter((t) => t.status === "APPROVED");
  const [c, setC] = useState(() => ({ name: "", tpl: "", lang: "", vars: [], hdr: null, btn: null, recips: [], consent: false, at: 0, mode: "now", ...init }));
  const [src, setSrc] = useState(init.recips && init.recips.length ? "picked" : "leads"), [busy, setBusy] = useState(""), [err, setErr] = useState(""), [lq, setLq] = useState(""), [lform, setLform] = useState(""), [paste, setPaste] = useState(""), [chats, setChats] = useState(null);
  const t = ok.find((x) => x.name === c.tpl && x.lang === c.lang), fm = t ? toForm(t) : null, nv = fm ? varCount(fm.body) : 0;
  const hdrNeeds = fm && (fm.header.type === "text" ? (fm.header.text || "").includes("{{1}}") : ["image", "video", "document"].includes(fm.header.type));
  const urlBtn = fm && fm.buttons.find((b) => b.type === "URL" && b.url.includes("{{1}}"));
  const up = (o) => setC((x) => ({ ...x, ...o }));
  useEffect(() => { if (!t) return; setC((x) => ({ ...x, vars: Array.from({ length: nv }, (_, i) => (x.vars && x.vars[i]) || (i === 0 ? { src: "name", fb: "there" } : { src: "text", v: "" })), hdr: hdrNeeds ? (x.hdr && (x.hdr.v || x.hdr.src !== "text") ? x.hdr : { type: fm.header.type, src: "text", v: fm.header.type !== "text" && t.hurl ? t.hurl : "" }) : null, btn: urlBtn ? x.btn || { src: "text", v: "" } : null })); }, [c.tpl, c.lang]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (src === "chats" && !chats) wb("poll", { since: 0 }).then((r) => setChats(r.convs)).catch(() => setChats([])); }, [src, chats]);

  const withPhone = useMemo(() => leads.filter((l) => leadPhone(l).length >= 10), [leads]);
  const forms = useMemo(() => [...new Set(withPhone.map((l) => l.form).filter(Boolean))], [withPhone]);
  const shownLeads = useMemo(() => withPhone.filter((l) => (!lform || l.form === lform) && (!lq || JSON.stringify(l.data).toLowerCase().includes(lq.toLowerCase()))), [withPhone, lform, lq]);
  const picked = useMemo(() => new Set(c.recips.map((r) => String(r.p).replace(/\D/g, "").slice(-10))), [c.recips]);
  const has = (p) => picked.has(String(p).replace(/\D/g, "").slice(-10));
  const add = (list) => { const n = [...c.recips]; list.forEach((r) => { if (!has(r.p)) n.push(r); }); up({ recips: n }); };
  const remove = (p) => up({ recips: c.recips.filter((r) => String(r.p).replace(/\D/g, "").slice(-10) !== String(p).replace(/\D/g, "").slice(-10)) });
  const leadR = (l) => ({ p: leadPhone(l), n: leadName(l), v: Object.fromEntries(Object.entries(l.data || {}).map(([a, b]) => [a, String(b)])) });
  /* v244: groups — Lead Finder groups, pipeline stages, and chats by lead score */
  const [ctemp, setCtemp] = useState(""), [pipeId, setPipeId] = useState(""), [stageId, setStageId] = useState("");
  const groups = useMemo(() => (src === "lf" ? lfGroups() : []), [src]);
  const pipes = useMemo(() => (src === "pipe" ? loadPipes(myEmail()) : []), [src]);
  const pipe = pipes.find((p) => p.id === pipeId) || pipes[0];
  const inStage = useMemo(() => (pipe ? pipeLeads(pipes, pipe, withPhone).filter((x) => !stageId || x.stage === stageId).map((x) => x.l) : []), [pipes, pipe, stageId, withPhone]);
  const lfRows = (g) => g.leads.filter((l) => lfMobile(l.phone)).map((l) => ({ p: "91" + lfMobile(l.phone), n: l.name || "", v: { Business: l.name || "", City: l.city || "", Category: l.category || "" } }));
  const chatsShown = (chats || []).filter((x) => !ctemp || (x.opt !== "out" && scoreOf(x).t === ctemp));
  const cols = useMemo(() => [...new Set(c.recips.flatMap((r) => Object.keys(r.v || {})))], [c.recips]);
  const parsePaste = () => {
    const rows = paste.split(/\r?\n/).map((l) => l.trim()).filter(Boolean); if (!rows.length) return;
    const head = rows[0].split(/[,\t;]/).map((x) => x.trim()); const hasHead = head.some((h) => /phone|mobile|number|whats/i.test(h));
    const out = [];
    (hasHead ? rows.slice(1) : rows).forEach((ln) => { const cells = ln.split(/[,\t;]/).map((x) => x.trim()); let p = "", n = ""; const v = {};
      if (hasHead) { cells.forEach((x, i) => { const h = head[i] || "col" + (i + 1); v[h] = x; if (/phone|mobile|number|whats/i.test(h)) p = x; else if (/name/i.test(h) && !n) n = x; }); }
      else cells.forEach((x) => { if (!p && x.replace(/\D/g, "").length >= 10) p = x; else if (!n) n = x; });
      if (p.replace(/\D/g, "").length >= 10) out.push({ p: p.replace(/[^\d+]/g, ""), n, v }); });
    add(out); setPaste("");
  };
  const csvFile = (f) => { if (!f) return; const r = new FileReader(); r.onload = () => setPaste(String(r.result)); r.readAsText(f); };
  const sample = c.recips[0] || { p: "919876543210", n: "Priya Sharma", v: {} };
  const val = (s, r) => !s ? "" : s.src === "name" ? (String(r.n || "").split(/\s+/)[0] || s.fb || "there") : s.src === "fullname" ? (r.n || s.fb || "there") : s.src === "phone" ? "+" + String(r.p).replace(/\D/g, "") : s.src === "col" ? ((r.v || {})[s.v] || s.fb || "-") : s.v || "";
  const save = async (goMode) => {
    setBusy(goMode); setErr("");
    try {
      if (goMode !== "draft" && c.vars.some((v) => v.src === "text" && !String(v.v || "").trim())) throw new Error("Fill the text for every variable.");
      if (goMode !== "draft" && hdrNeeds && fm.header.type !== "text" && !/^https:\/\//.test((c.hdr && c.hdr.v) || "")) throw new Error("Paste a https:// link for the header " + fm.header.type + ".");
      await wb("camp_save", { go: goMode, camp: { ...c, at: goMode === "schedule" ? c.at : 0 } });
      onSaved();
    } catch (e) { setErr(e.message); }
    setBusy("");
  };
  const varPick = (s, onChange, label, key) => <div key={key} className="wbc-var"><b>{label}</b><select value={s.src} onChange={(e) => onChange({ ...s, src: e.target.value, v: e.target.value === "col" ? cols[0] || "" : "" })}>{SRC.map(([a, b]) => <option key={a} value={a}>{b}</option>)}</select>
    {s.src === "text" && <input value={s.v || ""} onChange={(e) => onChange({ ...s, v: e.target.value })} placeholder="e.g. Sunday 7 PM" />}
    {s.src === "col" && <select value={s.v || ""} onChange={(e) => onChange({ ...s, v: e.target.value })}>{cols.length ? cols.map((x) => <option key={x}>{x}</option>) : <option value="">Add contacts first</option>}</select>}
    {(s.src === "name" || s.src === "fullname" || s.src === "col") && <input className="wbc-fb" value={s.fb || ""} onChange={(e) => onChange({ ...s, fb: e.target.value })} placeholder="If empty use… (there)" />}</div>;

  return (
    <div className="wbc-w">
      <div className="wbt-b-top"><button className="wbz-btn ghost" onClick={onClose}>← Back</button><h2>{init.id ? "Edit campaign" : "New campaign"}</h2></div>
      <div className="wbc-w-grid">
        <div className="wbc-steps">
          <div className="wbc-st"><h4><i>1</i>Name</h4><input className="wbc-in" value={c.name} onChange={(e) => up({ name: e.target.value })} placeholder="e.g. December Masterclass invite" /></div>
          <div className="wbc-st"><h4><i>2</i>Approved template</h4>
            {!ok.length ? <div className="wbi-warn">No approved templates yet. <button onClick={() => go("templates")}>Create one →</button> <button onClick={() => loadTpls(true).catch((e) => setErr(e.message))}>⟳ Sync</button></div>
              : <div className="wbc-tpls">{ok.map((x) => <button key={x.id} className={c.tpl === x.name && c.lang === x.lang ? "on" : ""} onClick={() => up({ tpl: x.name, lang: x.lang })}><b>{x.name}</b><small>{x.cat} · {langName(x.lang)}</small></button>)}</div>}
            <small className="wbz-sub">Only templates approved by Meta can be used. Pending or rejected ones are hidden.</small>
          </div>
          {t && (nv > 0 || hdrNeeds || urlBtn) && <div className="wbc-st"><h4><i>3</i>Personalise</h4>
            {c.vars.map((s, i) => varPick(s, (n) => { const vs = [...c.vars]; vs[i] = n; up({ vars: vs }); }, `{{${i + 1}}}`, i))}
            {hdrNeeds && (fm.header.type === "text" ? varPick(c.hdr || { src: "text" }, (n) => up({ hdr: { ...n, type: "text" } }), "Header {{1}}", "h")
              : <div className="wbc-hdrp"><span className="wbc-hdrl">{fm.header.type === "image" ? "🖼 Picture on top of the message" : fm.header.type === "video" ? "🎬 Video on top of the message" : "📄 PDF on top of the message"}</span>
                <div className="wbc-hdrb">{c.hdr && c.hdr.v ? (fm.header.type === "image" ? <img src={c.hdr.v} alt="" onError={(e) => { e.currentTarget.style.opacity = ".25"; }} /> : <a href={c.hdr.v} target="_blank" rel="noopener">{fm.header.type === "video" ? "🎬 Open video" : "📄 Open PDF"}</a>) : <em>No file yet — {t.hurl ? "use the template's own one" : "upload one"}</em>}
                  <div>{t.hurl && (c.hdr && c.hdr.v) !== t.hurl && <button type="button" className="wbc-upb" onClick={() => up({ hdr: { type: fm.header.type, src: "text", v: t.hurl } })}>↺ Use template's {fm.header.type === "document" ? "PDF" : fm.header.type}</button>}{t.hurl && (c.hdr && c.hdr.v) === t.hurl && <small className="wbc-hdrok">✓ Template's own {fm.header.type === "document" ? "PDF" : fm.header.type}</small>}
                    <HdrUpload type={fm.header.type} label={"⬆ Upload another"} onUrl={(u) => up({ hdr: { type: fm.header.type, src: "text", v: u } })} /></div></div>
                <input value={(c.hdr && c.hdr.v) || ""} onChange={(e) => up({ hdr: { type: fm.header.type, src: "text", v: e.target.value } })} placeholder="…or paste a direct https:// link to the file" /></div>)}
            {urlBtn && varPick(c.btn || { src: "text" }, (n) => up({ btn: n }), `Link ending for "${urlBtn.text}"`, "b")}
          </div>}
          <div className="wbc-st"><h4><i>{t && (nv > 0 || hdrNeeds || urlBtn) ? 4 : 3}</i>Contacts <span className="wbc-cnt">{c.recips.length} selected</span></h4>
            <div className="wbt-fl">{[["leads", `Leads (${withPhone.length})`], ["pipe", "Pipeline"], ["chats", "WhatsApp chats"], ["lf", "Lead Finder groups"], ["paste", "Paste / CSV"], ["picked", `Selected (${c.recips.length})`]].map(([key, l]) => <button key={key} className={src === key ? "on" : ""} onClick={() => setSrc(key)}>{l}</button>)}</div>
            {src === "leads" && <div className="wbc-pick">
              <div className="wbc-pick-bar"><input value={lq} onChange={(e) => setLq(e.target.value)} placeholder="Search leads" /><select value={lform} onChange={(e) => setLform(e.target.value)}><option value="">All forms</option>{forms.map((f) => <option key={f}>{f}</option>)}</select><button onClick={() => add(shownLeads.map(leadR))}>＋ Add all {shownLeads.length}</button></div>
              <div className="wbc-plist">{shownLeads.slice(0, 300).map((l) => <label key={l.id}><input type="checkbox" checked={has(leadPhone(l))} onChange={(e) => (e.target.checked ? add([leadR(l)]) : remove(leadPhone(l)))} /><b>{leadName(l) || "—"}</b><span>{leadPhone(l)}</span><small>{l.form}</small></label>)}{!shownLeads.length && <p className="wbz-sub">No leads with a phone number{lq || lform ? " match" : " yet"}.</p>}</div></div>}
            {src === "chats" && <div className="wbc-pick">
              <div className="wbc-pick-bar"><span className="wbc-temps">{[["", "All"], ["hot", "🔥 Hot 8–10"], ["warm", "🌤 Warm 4–7"], ["cold", "❄️ Cold 1–3"]].map(([v, l]) => <button key={v} className={ctemp === v ? "on" : ""} onClick={() => setCtemp(v)}>{l}</button>)}</span>{chats && <button onClick={() => add(chatsShown.filter((x) => x.opt !== "out").map((x) => ({ p: x.p, n: x.n })))}>＋ Add all {chatsShown.filter((x) => x.opt !== "out").length}</button>}</div>
              <div className="wbc-plist">{!chats ? <p className="wbz-sub">Loading…</p> : chatsShown.map((x) => <label key={x.p} className={x.opt === "out" ? "off" : ""}><input type="checkbox" disabled={x.opt === "out"} checked={has(x.p)} onChange={(e) => (e.target.checked ? add([{ p: x.p, n: x.n }]) : remove(x.p))} /><b>{x.n || "—"}</b><span>{fmtPhone(x.p)}</span><small>{x.opt === "out" ? "opted out" : ""}</small></label>)}</div></div>}
            {src === "lf" && <div className="wbc-pick">
              <div className="wbc-pick-bar"><span className="wbz-sub">Groups you saved in Lead Finder. Only mobile numbers (WhatsApp-ready) are added.</span></div>
              <div className="wbc-groups">{!groups.length ? <p className="wbz-sub">No Lead Finder groups yet — find businesses in Lead Finder and save them to a group.</p> : groups.map((g) => { const rows = lfRows(g), inIt = rows.length && rows.every((r) => has(r.p)); return <div key={g.id} className={"wbc-grp" + (inIt ? " on" : "")}><span className="wbc-gi">🗂</span><span className="wbc-gt"><b>{g.name}</b><small>{g.leads.length} businesses · {rows.length} WhatsApp-ready{g.desc ? " · " + g.desc : ""}</small></span><button disabled={!rows.length || inIt} onClick={() => add(rows)}>{inIt ? "✓ Added" : `＋ Add ${rows.length}`}</button></div>; })}</div></div>}
            {src === "pipe" && <div className="wbc-pick">
              <div className="wbc-pick-bar"><select value={pipe ? pipe.id : ""} onChange={(e) => { setPipeId(e.target.value); setStageId(""); }}>{pipes.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
                <select value={stageId} onChange={(e) => setStageId(e.target.value)}><option value="">All stages</option>{pipe && pipe.stages.map((st) => <option key={st.id} value={st.id}>{st.name}</option>)}</select>
                <button disabled={!inStage.length} onClick={() => add(inStage.map(leadR))}>＋ Add all {inStage.length}</button></div>
              <div className="wbc-plist">{inStage.slice(0, 300).map((l) => <label key={l.id}><input type="checkbox" checked={has(leadPhone(l))} onChange={(e) => (e.target.checked ? add([leadR(l)]) : remove(leadPhone(l)))} /><b>{leadName(l) || "—"}</b><span>{leadPhone(l)}</span><small>{(pipe.stages.find((x) => x.id === ((l.pst || {})[pipe.id] || (pipe.def ? l.status : ""))) || pipe.stages[0]).name}</small></label>)}{!inStage.length && <p className="wbz-sub">No leads with a phone number in this stage.</p>}</div></div>}
            {src === "paste" && <div className="wbc-pick"><textarea rows={6} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={"name,phone,city\nPriya Sharma,9876543210,Shimla\nRahul,+91 98765 11111,Mandi\n\n…or just one number per line"} />
              <div className="wbc-pick-bar"><label className="wbz-btn ghost sm">⬆ Upload CSV<input type="file" hidden accept=".csv,.txt" onChange={(e) => csvFile(e.target.files[0])} /></label><button onClick={parsePaste} disabled={!paste.trim()}>＋ Add these contacts</button></div></div>}
            {src === "picked" && <div className="wbc-pick"><div className="wbc-pick-bar"><span className="wbz-sub">{c.recips.length} contacts</span>{c.recips.length > 0 && <button onClick={() => up({ recips: [] })}>Clear all</button>}</div>
              <div className="wbc-plist">{c.recips.slice(0, 500).map((r) => <label key={r.p}><b>{r.n || "—"}</b><span>{r.p}</span><button className="wbt-x" onClick={() => remove(r.p)}><XI /></button></label>)}</div></div>}
          </div>
          <div className="wbc-st"><h4><i>✓</i>When</h4>
            <div className="wbt-seg">{[["now", "Send now"], ["schedule", "Schedule"]].map(([m, l]) => <button key={m} className={c.mode === m ? "on" : ""} onClick={() => up({ mode: m, at: m === "schedule" && !c.at ? Math.floor(Date.now() / 1000) + 3600 : c.at })}>{l}</button>)}</div>
            {c.mode === "schedule" && <input type="datetime-local" className="wbc-in" value={c.at ? toLocal(c.at) : ""} onChange={(e) => up({ at: Math.floor(new Date(e.target.value).getTime() / 1000) })} />}
            <label className="wbc-consent"><input type="checkbox" checked={!!c.consent} onChange={(e) => up({ consent: e.target.checked })} /><span>These people agreed to get WhatsApp messages from us (opt-in). People who send <b>STOP</b> are skipped automatically.</span></label>
          </div>
          {err && <div className="wbi-err">{err}</div>}
          <div className="wbt-b-save"><button className="wbz-btn ghost" disabled={!!busy} onClick={() => save("draft")}>{busy === "draft" ? "Saving…" : "Save draft"}</button>
            <button className="wbz-btn wa" disabled={!!busy || !t || !c.recips.length || !c.consent || !me.connected} onClick={() => save(c.mode === "schedule" ? "schedule" : "now")}>{busy && busy !== "draft" ? "Starting…" : c.mode === "schedule" ? `Schedule for ${c.recips.length} contacts` : `Send to ${c.recips.length} contacts`}</button></div>
        </div>
        <div className="wbt-b-prev"><b className="wbt-prev-h">Preview</b><WaPhone name={me.vname || "Crecapo"}>{fm ? <WaBubble t={fm} vals={c.vars.map((s) => val(s, sample))} hdrVal={c.hdr && c.hdr.type === "text" ? val(c.hdr, sample) : ""} hdrUrl={c.hdr && c.hdr.type !== "text" ? c.hdr.v : ""} /> : <p className="wba-hint">Pick a template to see the preview</p>}</WaPhone>
          <small className="wbz-sub">Preview for {sample.n || fmtPhone(sample.p)}{c.recips.length ? "" : " (sample)"}</small></div>
      </div>
    </div>
  );
}
