// v244 — a small WhatsApp chat window inside Crecapo (no outside WhatsApp window).
// Any WhatsApp icon / wa.me link in the app opens it: it shows that number's chat from your WhatsApp inbox,
// lets you reply (text inside 24 h, an approved template outside it) and put the number on a follow-up plan.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { wb, fmtPhone, initials, colorOf, hhmm, listTime, windowLeft, fmtLeft, tplBody, tplPart, varCount, fillVars, langName, scoreOf, TEMP_L } from "./waKit.js";
import { openWhatsApp } from "../lib.js";

export const openWaChat = (o) => window.dispatchEvent(new CustomEvent("lb-wa-chat", { detail: o || {} }));
const normP = (v, cc = "91") => { let d = String(v || "").replace(/\D/g, ""); if (d.length === 11 && d[0] === "0") d = d.slice(1); if (d.length === 10) d = cc + d; return d.length >= 11 && d.length <= 15 ? d : ""; };
const Ic = ({ n, s = 16 }) => {
  const P = { x: <path d="M6 6l12 12M18 6 6 18" />, min: <path d="M5 12h14" />, max: <><rect x="5" y="5" width="14" height="14" rx="2" /></>, send: <path d="m4 12 16-8-6 16-3-7z" />, bolt: <path d="M13 3 5 14h6l-1 7 8-11h-6z" />, ext: <><path d="M14 4h6v6M20 4l-9 9" /><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5" /></>, back: <path d="m15 18-6-6 6-6" />, doc: <><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /></>, search: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></>, check: <path d="m5 12.5 4.5 4.5L19 7.5" />, plus: <path d="M12 5v14M5 12h14" /> };
  return <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[n]}</svg>;
};
const WaLogo = ({ s = 20 }) => <svg width={s} height={s} viewBox="0 0 32 32" aria-hidden="true"><path fill="#fff" d="M16 3C9 3 3.3 8.6 3.3 15.6c0 2.4.7 4.7 1.9 6.6L3 29l7-2.1c1.8 1 3.9 1.6 6 1.6 7 0 12.7-5.7 12.7-12.7S23 3 16 3z" /><path fill="#25d366" d="M16 5.2c-5.8 0-10.5 4.6-10.5 10.4 0 2.1.6 4.1 1.8 5.8l-1.2 4.3 4.4-1.2c1.7 1 3.6 1.5 5.5 1.5 5.8 0 10.5-4.7 10.5-10.4S21.8 5.2 16 5.2z" /><path fill="#fff" d="M12.2 10.3c-.3-.6-.5-.6-.8-.6h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.4s1 2.8 1.2 3c.1.2 2 3.2 5 4.4 2.5 1 3 .8 3.5.7.5-.1 1.7-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.4l-2-1c-.3-.1-.5-.1-.7.2l-.9 1.2c-.2.2-.3.2-.6.1-.3-.2-1.3-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6l.5-.5.3-.5c.1-.2 0-.4 0-.5l-1-2.4z" /></svg>;

export default function WaMini({ leads = [], onNav }) {
  const [o, setO] = useState(null);           /* { p, n, text, auto } — null = closed */
  const [min, setMin] = useState(false);
  const [me, setMe] = useState(null), [convs, setConvs] = useState({}), [msgs, setMsgs] = useState([]);
  const [text, setText] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [note, setNote] = useState("");
  const [q, setQ] = useState(""), [tpls, setTpls] = useState(null), [tplOpen, setTplOpen] = useState(false), [tk, setTk] = useState(""), [tv, setTv] = useState([]);
  const [auto, setAuto] = useState(false), [fu, setFu] = useState(null);
  const since = useRef(0), pRef = useRef(""), scroller = useRef(null);
  const p = o ? o.p : ""; pRef.current = p;

  /* any part of the app can open it: openWaChat({ p, n, text, auto }) */
  useEffect(() => {
    const f = (e) => { const d = e.detail || {}; const cc = (me && me.cc) || "91"; const pp = normP(d.p, cc); setO({ p: pp, n: d.n || "", text: d.text || "" }); setText(d.text || ""); setMin(false); setErr(""); setNote(""); setTplOpen(false); setAuto(!!d.auto && !!pp); };
    window.addEventListener("lb-wa-chat", f); return () => window.removeEventListener("lb-wa-chat", f);
  }, [me]);
  const open = !!o;
  /* who am I on WhatsApp (connected? access?) — asked once, when the window first opens */
  useEffect(() => { if (open && !me) wb("me").then(setMe).catch(() => setMe({ team: false })); }, [open, me]);
  const ready = !!(me && me.team && me.connected);
  const poll = useCallback(async (full) => {
    try {
      const r = await wb("poll", { since: full ? 0 : since.current, open: pRef.current || undefined, full: full ? 1 : 0 });
      since.current = r.now;
      if (r.convs.length) setConvs((m) => { const n = full ? {} : { ...m }; r.convs.forEach((c) => { n[c.p] = c; }); return n; });
      if (r.msgs && pRef.current) setMsgs(r.msgs);
    } catch (e) { setErr(e.message); }
  }, []);
  useEffect(() => { if (!open || !ready || min) return undefined; poll(true); const t = setInterval(() => { if (!document.hidden) poll(false); }, 3500); return () => clearInterval(t); }, [open, ready, min, p, poll]);
  useEffect(() => { setMsgs([]); }, [p]);
  useEffect(() => { const el = scroller.current; if (el) el.scrollTop = el.scrollHeight; }, [msgs, p]);
  useEffect(() => { if (ready && open && tpls === null) wb("tpls").then((r) => setTpls(r.tpls || [])).catch(() => setTpls([])); }, [ready, open, tpls]);
  useEffect(() => { if (ready && auto && !fu) wb("fu").then(setFu).catch((e) => setNote(e.message)); }, [ready, auto, fu]);

  const leadName = useMemo(() => { if (!p) return ""; const l = leads.find((x) => normP(Object.values(x.data || {}).find((v) => String(v).replace(/\D/g, "").length >= 10)) === p); if (!l) return ""; const d = l.data || {}; const k = Object.keys(d).find((x) => /name/i.test(x)); return k ? String(d[k]) : ""; }, [leads, p]);
  const cur = p ? convs[p] || { p, n: o.n || leadName, cnt: 0, lastIn: 0, opt: "" } : null;
  const name = cur ? cur.n || o.n || leadName || fmtPhone(p) : "";
  const left = cur ? windowLeft(cur.lastIn) : 0;
  const sc = cur ? scoreOf(cur) : null;
  const approved = (tpls || []).filter((t) => String(t.status).toUpperCase() === "APPROVED" && !["IMAGE", "VIDEO", "DOCUMENT"].includes(String((tplPart(t, "HEADER") || {}).format || "").toUpperCase()));
  const tSel = approved.find((t) => t.name + "|" + t.lang === tk);
  const first = String(name || "").replace(/^\+.*/, "").split(/\s+/)[0] || "there";

  const send = async () => {
    if (!text.trim() || busy) return; setBusy(true); setErr("");
    try { const r = await wb("send", { p, text: text.trim() }); setMsgs((m) => [...m, r.msg]); setText(""); poll(false); }
    catch (e) { if (/^WINDOW|More than 24 hours/.test(e.message)) { setTplOpen(true); setErr("Their 24-hour window is closed — WhatsApp only allows an approved template now."); } else setErr(e.message); }
    setBusy(false);
  };
  const sendTpl = async () => {
    if (!tSel || busy) return; setBusy(true); setErr("");
    try { const n = varCount(tplBody(tSel)); const body = Array.from({ length: n }, (_, i) => (tv[i] || (i === 0 ? first : "")).trim() || "-"); const r = await wb("send", { p, tpl: { name: tSel.name, lang: tSel.lang, body } }); setMsgs((m) => [...m, r.msg]); setTplOpen(false); setTk(""); setTv([]); poll(false); setNote("✓ Template sent"); }
    catch (e) { setErr(e.message); }
    setBusy(false);
  };
  const addPlan = async (id, nm) => { setBusy(true); setNote(""); try { const r = await wb("fu_people", { id, do: "add", ps: [p], names: { [p]: name } }); setNote(r.n ? `✓ Added to “${nm}” — it follows this number automatically` : r.skip ? "This number sent STOP — it can't be added" : `Already in “${nm}”`); setFu(null); poll(false); } catch (e) { setNote("⚠ " + e.message); } setBusy(false); };
  const removePlan = async (id, nm) => { setBusy(true); try { await wb("fu_people", { id, do: "remove", ps: [p] }); setNote(`Removed from “${nm}”`); setFu(null); } catch (e) { setNote("⚠ " + e.message); } setBusy(false); };
  const close = () => { setO(null); setAuto(false); setFu(null); };
  const extUrl = p ? `https://wa.me/${p}${text ? "?text=" + encodeURIComponent(text) : ""}` : "https://wa.me/";

  if (!open) return null;
  const list = Object.values(convs).filter((c) => c.cnt > 0 && (!q || (c.n + " " + c.p).toLowerCase().includes(q.toLowerCase()) || c.p.includes(q.replace(/\D/g, "") || "~"))).sort((a, b) => b.t - a.t).slice(0, 60);
  const qNum = normP(q, (me && me.cc) || "91");

  return (
    <div className={"wam" + (min ? " min" : "")} role="dialog" aria-label="WhatsApp chat">
      <div className="wam-h" onClick={() => min && setMin(false)}>
        {p && !min && <button className="wam-ib" title="All chats" onClick={(e) => { e.stopPropagation(); setO({ p: "", n: "" }); setAuto(false); }}><Ic n="back" /></button>}
        {p ? <span className="wam-av" style={{ background: colorOf(p) }}>{initials(name, p)}<i className={left ? "on" : ""} /></span> : <span className="wam-logo"><WaLogo s={22} /></span>}
        <div className="wam-who"><b>{p ? name : "WhatsApp"}</b><small>{p ? (left ? `Window open · ${fmtLeft(left)} left` : fmtPhone(p)) : ready ? "Your WhatsApp inbox" : "Chat without leaving Crecapo"}</small></div>
        {p && ready && !min && <button className={"wam-ib" + (auto ? " on" : "")} title="Follow-up automation for this number" onClick={(e) => { e.stopPropagation(); setAuto(!auto); }}><Ic n="bolt" /></button>}
        {ready && !min && <button className="wam-ib" title="Open in the full Inbox" onClick={(e) => { e.stopPropagation(); if (p) try { sessionStorage.setItem("lb_wa_open", p); } catch { /* */ } onNav && onNav("whatsapp", p ? "inbox" : ""); setMin(true); }}><Ic n="ext" /></button>}
        <button className="wam-ib" title={min ? "Open" : "Minimise"} onClick={(e) => { e.stopPropagation(); setMin(!min); }}><Ic n={min ? "max" : "min"} /></button>
        <button className="wam-ib" title="Close" onClick={(e) => { e.stopPropagation(); close(); }}><Ic n="x" /></button>
      </div>
      {!min && <div className="wam-b">
        {!me ? <div className="wam-load"><i className="wbn-spin" />Opening WhatsApp…</div>
          : !ready ? <div className="wam-empty">
            <span className="wam-big"><WaLogo s={38} /></span>
            <b>{me.team === false ? "WhatsApp inbox isn't available on this account" : "Connect WhatsApp Business to chat here"}</b>
            <p>{me.team === false ? "Ask your admin for WhatsApp access." : "Once connected, every WhatsApp icon in Crecapo opens the chat right here — no extra window."}</p>
            {me.team !== false && <button className="wam-go" onClick={() => { onNav && onNav("whatsapp", "connect"); close(); }}>Connect WhatsApp</button>}
            {p && <button className="wam-link" onClick={() => openWhatsApp(extUrl)}>Open {fmtPhone(p)} in WhatsApp instead</button>}
          </div>
          : !p ? <div className="wam-list">
            <div className="wam-search"><Ic n="search" s={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a chat or type a number…" autoFocus /></div>
            {qNum && !convs[qNum] && <button className="wam-new" onClick={() => { setO({ p: qNum, n: "" }); setQ(""); }}><span><Ic n="plus" s={15} /></span>Start chat with {fmtPhone(qNum)}</button>}
            <div className="wam-items">{list.map((c) => { const s2 = scoreOf(c); return <button key={c.p} onClick={() => setO({ p: c.p, n: c.n })}><span className="wam-av sm" style={{ background: colorOf(c.p) }}>{initials(c.n, c.p)}</span><span className="wam-it"><b>{c.n || fmtPhone(c.p)}</b><small>{c.last}</small></span><span className="wam-it-r"><time>{listTime(c.t)}</time>{c.un > 0 ? <em>{c.un}</em> : s2.t && <i className={"wam-sc " + s2.t}>{s2.n}</i>}</span></button>; })}
              {!list.length && <p className="wam-hint">No chats yet{q ? " for this search" : ""}.</p>}</div>
          </div>
          : <>
            {auto && <div className="wam-auto">
              <div className="wam-auto-h"><Ic n="bolt" s={15} /><b>Follow-up automation</b><button className="wam-link" onClick={() => setAuto(false)}>Done</button></div>
              {!fu ? <div className="wam-load sm"><i className="wbn-spin" />Loading plans…</div> : !fu.plans.length ? <p className="wam-hint">No plans yet. <button className="wam-link" onClick={() => { onNav && onNav("whatsapp", "follow-ups"); setMin(true); }}>Create one in Follow-up Studio →</button></p>
                : <div className="wam-plans">{fu.plans.map((pl) => { const m = (fu.mem[p] || []).find((x) => x[0] === pl.id), inIt = m && !m[1]; return <div key={pl.id} className={"wam-plan" + (inIt ? " in" : "")}><span><b>{pl.name}</b><small>{pl.st === "active" ? "Active" : pl.st === "paused" ? "Paused" : pl.st === "draft" ? "Draft — turn it on in Follow-up Studio" : pl.st}{m && m[1] ? " · was: " + m[1] : ""}</small></span>{inIt ? <button className="wam-chip on" disabled={busy} onClick={() => removePlan(pl.id, pl.name)}><Ic n="check" s={13} />On</button> : <button className="wam-chip" disabled={busy} onClick={() => addPlan(pl.id, pl.name)}>Add</button>}</div>; })}</div>}
            </div>}
            {sc && sc.n > 0 && !auto && <div className="wam-strip"><span className={"wam-sc " + sc.t}>{sc.n}/10</span><span>{TEMP_L[sc.t]} lead{sc.why ? " · " + sc.why : ""}</span>{cur.opt === "out" && <em>Opted out</em>}</div>}
            <div className="wam-msgs" ref={scroller}>
              {!msgs.length && <div className="wam-hint c">{cur.cnt ? "Loading messages…" : left ? "Say hello 👋" : "No chat yet. The first message to a number has to be an approved template — WhatsApp's rule."}</div>}
              {msgs.slice(-120).map((m) => <div key={m.id} className={"wam-m " + (m.d === "out" ? "out" : "in")}><p>{m.tx || (m.ty !== "text" ? `[${m.ty}]` : "")}</p><time>{hhmm(m.ts)}{m.d === "out" && <i className={"st " + (m.st || "")}>{m.st === "read" ? "✓✓" : m.st === "delivered" ? "✓✓" : m.st === "failed" ? "!" : "✓"}</i>}</time></div>)}
            </div>
            {note && <div className="wam-note">{note}</div>}
            {err && <div className="wam-err">{err}</div>}
            {tplOpen || !left ? <div className="wam-tpl">
              {!approved.length ? <p className="wam-hint">{(tpls || []).length ? "Your templates are still waiting for Meta's approval." : "No approved templates yet."} Until then you can reply only when the customer writes first. <button className="wam-link" onClick={() => openWhatsApp(extUrl)}>Open in WhatsApp</button></p>
                : <><select value={tk} onChange={(e) => { setTk(e.target.value); setTv([]); }}><option value="">Choose an approved template…</option>{approved.map((t) => <option key={t.name + t.lang} value={t.name + "|" + t.lang}>{t.name} · {langName(t.lang)}</option>)}</select>
                  {tSel && <><div className="wam-tprev">{fillVars(tplBody(tSel), Array.from({ length: varCount(tplBody(tSel)) }, (_, i) => tv[i] || (i === 0 ? first : `{{${i + 1}}}`)))}</div>
                    {varCount(tplBody(tSel)) > 0 && <div className="wam-vars">{Array.from({ length: varCount(tplBody(tSel)) }, (_, i) => <input key={i} value={tv[i] ?? (i === 0 ? first : "")} onChange={(e) => { const v = [...tv]; v[i] = e.target.value; setTv(v); }} placeholder={`{{${i + 1}}}`} />)}</div>}</>}
                  <div className="wam-row">{left > 0 && <button className="wam-link" onClick={() => setTplOpen(false)}>← Type a message</button>}<button className="wam-send wide" disabled={!tSel || busy} onClick={sendTpl}><Ic n="send" s={15} />{busy ? "Sending…" : "Send template"}</button></div></>}
            </div>
              : <div className="wam-comp"><button className="wam-ib g" title="Send an approved template" onClick={() => setTplOpen(true)}><Ic n="doc" /></button><textarea rows={1} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} placeholder="Type a message" /><button className="wam-send" disabled={!text.trim() || busy} onClick={send} title="Send"><Ic n="send" /></button></div>}
          </>}
      </div>}
    </div>
  );
}
