// v210 — WhatsApp Inbox: every customer chat, replies, templates, media, AI agent on/off and human takeover
import { useEffect, useMemo, useRef, useState } from "react";
import { EmojiPicker, AttachMenu, QuickReplies, ACCEPT } from "./waPick.jsx";
import { scoreOf, n2t, errHuman, openLeadScores, TEMP_L, wb, fmtPhone, initials, colorOf, hhmm, listTime, dayLabel, windowLeft, fmtLeft, k, fileB64, mediaUrl } from "./waKit.js";
import { TplSend } from "./WaTemplates.jsx";
import LeadScores from "./WaScores.jsx";
import { XI, ChartI, BotFace } from "./waIcons.jsx";

const FILTERS = [["all", "All"], ["unread", "Unread"], ["hot", "🔥 Hot"], ["warm", "🌤 Warm"], ["cold", "❄️ Cold"], ["human", "Needs a person"], ["ai", "AI replying"], ["star", "Starred"], ["out", "Opted out"]];
/* v219: Hot / Warm / Cold — the AI's score, or the same activity rule the dashboard uses */
const TEMP = { hot: "🔥 Hot", warm: "🌤 Warm", cold: "❄️ Cold" };
export const tempOf = (c, now = Date.now()) => {   /* v244: from the 1-10 score */
  if (!c.cnt && c.tempBy !== "team" && c.opt !== "out") return "";
  return scoreOf(c, now).t;
};
const fuText = (c, me) => {
  const f = c.fu, steps = (me.drip && me.drip.steps) || [];
  if (!f) return null;
  if (f.x === "stopped") return ["Stopped", "mut"]; if (f.x === "done") return [`All ${steps.length} sent`, "ok"]; if (f.x) return ["Not sent — " + f.x, "mut"];
  const st = steps[f.i]; if (!st) return ["Waiting", "mut"];
  const at = f.a + st.d * 864e5;
  return [`Step ${f.i + 1} of ${steps.length} · ${new Date(at).toLocaleDateString([], { day: "numeric", month: "short" })}`, "on"];
};

function Avatar({ c, s = 44 }) { return <span className="wbi-av" style={{ width: s, height: s, background: colorOf(c.p), fontSize: s * 0.36 }}>{initials(c.n, c.p)}</span>; }
function Ticks({ st }) {
  if (st === "failed") return <i className="wbi-tk bad" title="Not sent">!</i>;
  if (st === "pending") return <i className="wbi-tk">🕓</i>;
  const two = st === "delivered" || st === "read";
  return <svg className={"wbi-tk " + (st === "read" ? "read" : "")} width={two ? 17 : 12} height="11" viewBox={two ? "0 0 17 11" : "0 0 12 11"} aria-label={st}><path d="M1 6l3 3 7-8" fill="none" stroke="currentColor" strokeWidth="1.6" />{two && <path d="M6 9l1 0 7-8" fill="none" stroke="currentColor" strokeWidth="1.6" />}</svg>;
}
function Media({ m }) {
  const [u, setU] = useState(""), [e, setE] = useState("");
  const isImg = m.ty === "image" || m.ty === "sticker";
  useEffect(() => { if (!isImg || !m.md) return; let on = true; mediaUrl(m.md).then((x) => on && setU(x)).catch((x) => on && setE(x.message)); return () => { on = false; }; }, [m.md, isImg]);
  const open = () => mediaUrl(m.md).then((x) => { const a = document.createElement("a"); a.href = x; a.target = "_blank"; if (m.ty === "document") a.download = (m.md && m.md.name) || "file"; a.click(); }).catch((x) => setE(x.message));
  if (!m.md) return null;
  if (isImg) return <div className={"wbi-img" + (m.ty === "sticker" ? " st" : "")} onClick={open}>{u ? <img src={u} alt="" /> : <span>{e || "Loading photo…"}</span>}</div>;
  const ic = { video: "🎥", audio: "🎤", document: "📄" }[m.ty] || "📎";
  return <button className="wbi-file" onClick={open}><b>{ic}</b><span>{(m.md && m.md.name) || (m.ty === "audio" ? "Voice message" : m.ty === "video" ? "Video" : "File")}<small>{e || "Click to open"}</small></span></button>;
}

export default function WaInbox({ me, reloadMe, tpls, loadTpls, onCampaign, go, addLead, leads = [] }) {
  const [convs, setConvs] = useState({}), [open, setOpen] = useState(() => { try { return sessionStorage.getItem("lb_wa_open") || ""; } catch { return ""; } });
  const [msgs, setMsgs] = useState([]), [stats, setStats] = useState(null), [total, setTotal] = useState(0);
  const [q, setQ] = useState(""), [flt, setFlt] = useState("all"), [text, setText] = useState(""), [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false), [err, setErr] = useState(""), [toast, setToast] = useState(""), [emo, setEmo] = useState(false), [menu, setMenu] = useState(false), [att, setAtt] = useState(false), [qr, setQr] = useState(false);
  const [tplOpen, setTplOpen] = useState(false), [newChat, setNewChat] = useState(false), [hist, setHist] = useState(false), [info, setInfo] = useState(true), [aiBusy, setAiBusy] = useState(false);
  const [aiOn, setAiOn] = useState(!!(me.ai && me.ai.on));
  const taRef = useRef(null), accRef = useRef("");
  const since = useRef(0), openRef = useRef(open), scroller = useRef(null), fileIn = useRef(null), stick = useRef(true);
  openRef.current = open;

  const flash = (t) => { setToast(t); setTimeout(() => setToast(""), 2600); };
  const poll = async (full, withStats) => {
    try {
      const o = openRef.current, r = await wb("poll", { since: full ? 0 : since.current, open: o, full: full ? 1 : 0, stats: withStats ? 1 : 0 });
      since.current = r.now;
      if (r.convs.length) setConvs((m) => { const n = full ? {} : { ...m }; r.convs.forEach((c) => { n[c.p] = c; }); return n; });
      if (r.msgs && o === openRef.current) setMsgs(r.msgs);
      if (r.stats) { setStats(r.stats); setTotal(r.total); }
      if (r.running) wb("tick").catch(() => {});
      setErr("");
    } catch (e) { setErr(e.message); }
  };
  useEffect(() => { poll(true, true); const t = setInterval(() => { if (!document.hidden) poll(false, false); }, 3500); const t2 = setInterval(() => { if (!document.hidden) poll(false, true); }, 15000); return () => { clearInterval(t); clearInterval(t2); }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { try { sessionStorage.setItem("lb_wa_open", open); } catch { /* */ } setMsgs([]); stick.current = true; if (open) { wb("poll", { since: 0, open }).then((r) => { if (openRef.current === open) setMsgs(r.msgs || []); }).catch(() => {}); if (convs[open] && convs[open].un) wb("read", { p: open }).then(() => setConvs((m) => (m[open] ? { ...m, [open]: { ...m[open], un: 0 } } : m))).catch(() => {}); } setText(""); setFile(null); setMenu(false); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const el = scroller.current; if (el && stick.current) el.scrollTop = el.scrollHeight; }, [msgs]);
  useEffect(() => { if (open && convs[open] && convs[open].un && !document.hidden) { wb("read", { p: open }).catch(() => {}); setConvs((m) => ({ ...m, [open]: { ...m[open], un: 0 } })); } }, [convs, open]);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase(), digits = s.replace(/\D/g, "");
    return Object.values(convs).filter((c) => {
      if (s && !((c.n || "").toLowerCase().includes(s) || (digits && c.p.includes(digits)) || (c.last || "").toLowerCase().includes(s))) return false;
      if (flt === "unread") return c.un > 0; if (flt === "human") return c.hand || c.human; if (flt === "ai") return chatAi(c, aiOn); if (flt === "star") return c.star; if (flt === "out") return c.opt === "out"; if (flt === "hot" || flt === "warm" || flt === "cold") return tempOf(c) === flt;
      return true;
    }).sort((a, b) => b.t - a.t);
  }, [convs, q, flt, aiOn]);
  const unreadAll = useMemo(() => Object.values(convs).reduce((n, c) => n + (c.un ? 1 : 0), 0), [convs]);
  /* v251: while you type, the customer sees "typing…" on their phone (sent at most every 20 s) */
  const typT = useRef(0);
  const typing = () => { const now = Date.now(); if (!open || now - typT.current < 20000) return; typT.current = now; wb("typing", { p: open }).catch(() => {}); };
  const cur = open ? convs[open] || { p: open, n: "", cnt: 0, un: 0, lastIn: 0, ai: false } : null;
  const left = cur ? windowLeft(cur.lastIn) : 0;
  const curAi = cur ? chatAi(cur, aiOn) : false;
  const toggleChatAi = () => setConv({ ai: !curAi }).then((c) => c && flash(!curAi ? "AI Chat Buddy will answer this chat" : "AI is off for this chat — you reply"));

  const setConv = async (set) => { if (!cur) return; try { const r = await wb("conv", { p: cur.p, set }); setConvs((m) => ({ ...m, [r.conv.p]: r.conv })); return r.conv; } catch (e) { flash(e.message); } };
  const send = async () => {
    if (!cur || busy || (!text.trim() && !file)) return;
    setBusy(true); setErr("");
    try {
      const body = { p: cur.p, text: text.trim() };
      if (file) { if (file.size > 16e6) throw new Error("The file must be under 16 MB."); body.media = { b64: await fileB64(file), mime: file.type || "application/octet-stream", name: file.name }; }
      const r = await wb("send", body); setMsgs((m) => [...m, r.msg]); setText(""); setFile(null); stick.current = true; poll(false, false);
    } catch (e) { if (/^More than 24 hours/.test(e.message) || e.code === "WINDOW") { setErr(e.message); setTplOpen(true); } else setErr(e.message); }
    setBusy(false);
  };
  /* v227: put an emoji / quick reply where the cursor is */
  const insert = (x) => { const el = taRef.current; if (!el) { setText((t) => t + x); return; } const a = el.selectionStart ?? text.length, b = el.selectionEnd ?? text.length; const v = text.slice(0, a) + x + text.slice(b); setText(v); requestAnimationFrame(() => { try { el.focus(); el.setSelectionRange(a + x.length, a + x.length); } catch { /* */ } }); };
  const aiSuggest = async () => {
    if (!cur) return; setAiBusy(true);
    try { const r = await wb("ai_test", { msgs: msgs.slice(-20).map((m) => ({ d: m.d, tx: m.tx || (m.ty !== "text" ? `[${m.ty}]` : "") })), cname: cur.n }); setText(r.reply); } catch (e) { flash(e.message); }
    setAiBusy(false);
  };
  const toggleGlobalAi = async () => { const v = !aiOn; setAiOn(v); try { await wb("ai_save", { ai: { on: v } }); reloadMe(); flash(v ? "AI Chat Buddy is ON — it replies to all chats (except ones you take over)" : "AI is OFF — it only replies in chats you switch on one by one"); } catch (e) { setAiOn(!v); flash(e.message); } };

  /* KPI cards: last 7 days vs the 7 days before */
  const kp = useMemo(() => {
    const sum = (from, to, key) => { let n = 0; for (let i = from; i < to; i++) { const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10); n += (stats && stats[d] && stats[d][key]) || 0; } return n; };
    const row = (key) => { const a = sum(0, 7, key), b = sum(7, 14, key); return [a, b ? Math.round(((a - b) / b) * 100) : null]; };
    const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(Date.now() - (6 - i) * 864e5).toISOString().slice(0, 10); return ((stats && stats[d]) || {}); });
    return { sent: row("out"), del: row("delivered"), read: row("read"), rep: row("in"), days };
  }, [stats]);

  const grouped = useMemo(() => { const out = []; let day = ""; msgs.forEach((m) => { const d = new Date(m.ts).toDateString(); if (d !== day) { day = d; out.push({ day: dayLabel(m.ts), key: "d" + m.ts }); } out.push(m); }); return out; }, [msgs]);
  const campCount = useMemo(() => msgs.filter((m) => m.by === "campaign").length, [msgs]);

  const [rank, setRank] = useState(false);
  return (
    <div className="wbi" onPointerDown={ripple}>
      {rank && <LeadScores modal convs={convs} go={go} onClose={() => setRank(false)} onOpen={(p) => { setOpen(p); setRank(false); }} />}
      <div className={"wbi-grid" + (open ? " has-open" : "") + (info && cur ? "" : " no-info")}>
        {/* ---- chat list ---- */}
        <aside className="wbi-list">
          <div className="wbi-search"><label className="wbi-sbox"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search chats" /></label>{(() => { const hot = Object.values(convs).filter((c) => c.cnt > 0 && c.opt !== "out" && scoreOf(c).t === "hot").length; return <button className="wbi-lsic" onClick={() => setRank(true)} title={"Lead scores — every chat ranked 1–10" + (hot ? ` · ${hot} hot` : "")} aria-label="Lead scores"><ChartI />{hot > 0 && <em>{hot > 99 ? "99+" : hot}</em>}</button>; })()}<button className="wbi-new" title="Start a new chat" onClick={() => setNewChat(true)}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg></button></div>
          <div className="wbi-flt">{FILTERS.map(([f, l]) => <button key={f} className={flt === f ? "on" : ""} onClick={() => setFlt(f)}>{l}{f === "unread" && unreadAll ? <b>{unreadAll}</b> : null}</button>)}</div>
          <div className="wbi-items">
            {list.map((c, i) => (
              <button key={c.p} className={"wbi-it" + (c.p === open ? " on" : "")} style={{ "--r": Math.min(i, 12) }} onClick={() => setOpen(c.p)}>
                <Avatar c={c} />
                <span className="wbi-it-m"><span className="wbi-it-r1"><b>{c.n || fmtPhone(c.p)}</b>{c.opt === "out" ? <i className="wbi-temp out sm">⛔ Out</i> : c.cnt > 0 && tempOf(c) ? <i className={"wbi-temp sm " + tempOf(c)} title={(scoreOf(c).why || "") + " — score " + scoreOf(c).n + "/10"}>{TEMP[tempOf(c)]} {scoreOf(c).n}</i> : null}<small className={c.un ? "new" : ""}>{listTime(c.t)}</small></span>
                  {c.n && <small className="wbi-ph">{fmtPhone(c.p)}</small>}
                  <span className="wbi-it-r2">{c.aiT && Date.now() - c.aiT < 60000 ? <em className="wbi-typ">typing…</em> : null}<em style={c.aiT && Date.now() - c.aiT < 60000 ? { display: "none" } : undefined}>{c.dir === "out" && <b className={"wbi-lt " + (c.lst || "sent")} title={c.lst || "sent"}>{c.lst === "failed" ? "!" : c.lst === "delivered" || c.lst === "read" ? "✓✓" : "✓"}</b>}{c.last || "—"}</em>{c.un ? <i className="wbi-badge">{c.un}</i> : c.hand ? <i className="wbi-hand" title="Needs a person">🙋</i> : c.star ? <i className="wbi-star">★</i> : null}</span>
</span>
              </button>
            ))}
            {!list.length && <div className="wbi-empty">{Object.keys(convs).length ? "No chats match." : me.connected ? "No chats yet. When a customer writes to your WhatsApp number, the chat appears here." : "Connect WhatsApp to see chats here."}</div>}
          </div>
          <div className={"wbi-aibar" + (aiOn ? " on" : "")}><span className="wbi-aibot"><BotFace s={30} live={false} /></span><div><b>AI Chat Buddy</b><small>{aiOn ? `${(me.ai && me.ai.name) || "AI"} replies to every chat` : "Off — only chats you switch on"}</small></div><Switch on={aiOn} onClick={toggleGlobalAi} label={aiOn ? "ON" : "OFF"} /></div>
        </aside>

        {/* ---- conversation ---- */}
        <div className="wbi-chat">
          {!cur ? <div className="wbi-pick">
            <div className="wbi-pick-art" aria-hidden="true"><svg viewBox="0 0 220 150"><rect x="20" y="18" width="140" height="94" rx="10" fill="#fff" stroke="#cfe9da" strokeWidth="3" /><rect x="30" y="30" width="120" height="70" rx="5" fill="#f0faf4" /><rect x="40" y="42" width="58" height="12" rx="6" fill="#d9f5e3" /><rect x="72" y="62" width="66" height="12" rx="6" fill="#25d366" opacity=".8" /><rect x="40" y="82" width="44" height="10" rx="5" fill="#d9f5e3" /><path d="M8 120h176l-10 12H18z" fill="#dcefe4" /><rect x="150" y="48" width="54" height="94" rx="10" fill="#0b5e46" /><rect x="155" y="58" width="44" height="74" rx="5" fill="#effcf4" /><circle cx="177" cy="95" r="15" fill="#25d366" /><path d="M171 95l4 4 8-8" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" /></svg></div>
            <h3>WhatsApp Business inbox</h3><p>Pick a chat on the left to reply, or start a new chat with an approved template.</p>
            <div className="wbi-pick-btns"><button className="wbz-btn wa" onClick={() => setNewChat(true)}>＋ New chat</button>{!me.connected && <button className="wbz-btn ghost" onClick={() => go("connect")}>Connect WhatsApp</button>}</div>
            <div className="wbi-pick-stats"><span><b>{Object.keys(convs).length}</b>chats</span><span><b>{unreadAll}</b>unread</span><span><b>{Object.values(convs).filter((c) => c.hand).length}</b>need a person</span></div>
            <small className="wbi-pick-lock">🔒 Sent through the official WhatsApp Cloud API</small>
          </div> : <>
            <div className="wbi-ch">
              <button className="wbi-back" onClick={() => setOpen("")} aria-label="Back">‹</button>
              <span className={"wbi-hav" + (left ? " on" : "")} key={"h" + cur.p}><Avatar c={cur} s={42} /></span>
              <div className="wbi-ch-who" key={"w" + cur.p}><b>{cur.n || fmtPhone(cur.p)}{cur.no ? <em className="lno">#{String(cur.no).padStart(3, "0")}</em> : null}</b><small><span>{fmtPhone(cur.p)}</span>{left ? <span className="wbi-win"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>{fmtLeft(left)} left</span> : <span className="wbi-win off">Template only · window closed</span>}</small></div>
              {cur.human ? <button className="wbi-take on" title="You are replying in this chat. Click to let the AI Chat Buddy answer again." onClick={() => setConv({ ai: true }).then(() => flash("AI Chat Buddy is answering this chat again"))}>🤖 Give back to AI</button>
                : <><button className="wbi-take" title="Pause the AI and reply yourself" onClick={() => setConv({ take: true }).then(() => flash("You took over — AI is paused for this chat"))}>👤 Take over</button>
                  <label className="wbi-aisw" title="AI Chat Buddy replies in this chat"><span>AI reply</span><Switch on={curAi} onClick={toggleChatAi} /></label></>}
              <div className="wbi-more"><button onClick={() => setMenu(!menu)} aria-label="More">⋮</button>
                {menu && <div className="wbi-menu" onMouseLeave={() => setMenu(false)}>
                  <button onClick={() => { const n = window.prompt("Contact name", cur.n || ""); if (n !== null) setConv({ n }); setMenu(false); }}>✏️ Rename contact</button>
                  <button onClick={() => { setConv({ star: !cur.star }); setMenu(false); }}>{cur.star ? "☆ Remove star" : "★ Star chat"}</button>
                  <button onClick={() => { setConv({ opt: cur.opt === "out" ? "in" : "out" }); setMenu(false); }}>{cur.opt === "out" ? "✅ Mark as opted in" : "⛔ Mark as opted out"}</button>
                  <button onClick={() => { setInfo(!info); setMenu(false); }}>{info ? "Hide contact panel" : "Show contact panel"}</button>
                  <button className="del" onClick={async () => { setMenu(false); if (!window.confirm(`Delete the chat with ${cur.n || fmtPhone(cur.p)}? All its messages are removed from Crecapo and it stops counting in your WhatsApp numbers. (Nothing is deleted on the customer's phone.)`)) return; try { await wb("conv_del", { p: cur.p }); setConvs((m) => { const n = { ...m }; delete n[cur.p]; return n; }); setOpen(""); flash("Chat deleted"); } catch (e) { flash(e.message); } }}>🗑 Delete chat</button>
                </div>}
              </div>
            </div>
            {cur.hand && <div className="wbi-handbar">🙋 <b>{cur.handWhy || "This customer needs a person"}.</b> AI stopped replying. <button onClick={() => setConv({ take: true })}>I'll handle it</button></div>}
            {cur.opt === "out" && <div className="wbi-handbar out">⛔ This customer sent STOP — don't send templates or campaigns unless they write again.</div>}
            <div className="wbi-msgs" ref={scroller} onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }}>
              {grouped.map((m) => m.day ? <div key={m.key} className="wbi-day"><span>{m.day}</span></div> : (
                <div key={m.id} className={"wbi-b " + (m.d === "out" ? "out" : "in") + (m.st === "failed" ? " fail" : "")}>
                  {m.by === "ai" && <span className="wbi-tag ai">🤖 AI</span>}{m.by === "follow-up" && <span className="wbi-tag fu">⏰ Follow-up</span>}{m.by === "flow" && <span className="wbi-tag fl">🔀 Flow</span>}{m.by === "campaign" && <span className="wbi-tag">📣 {m.camp || "Campaign"}</span>}{m.ty === "template" && m.by !== "campaign" && <span className="wbi-tag">📋 {m.tpl}</span>}
                  {m.ref && <span className="wbi-tag">From ad: {m.ref}</span>}
                  <Media m={m} />
                  {m.ty === "template" && (() => { const t = (tpls || []).find((x) => x.name === m.tpl), h = t && (t.components || []).find((c) => String(c.type).toUpperCase() === "HEADER"), ty = (m.hty || (h && String(h.format || "").toLowerCase())) || "", u = m.hu || (t && t.hurl) || ""; return ty === "image" && u ? <img className="wbi-thimg" src={u} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = "none"; }} /> : ty === "video" && u ? <video className="wbi-thimg" src={u} controls preload="none" /> : ty === "document" && u ? <a className="wbi-thdoc" href={u} target="_blank" rel="noopener">📄 PDF</a> : null; })()}
                  {m.geo && <a className="wbi-geo" href={`https://maps.google.com/?q=${m.geo[0]},${m.geo[1]}`} target="_blank" rel="noopener">📍 Open location</a>}
                  {m.tx && <p>{m.tx}</p>}
                  {m.ty === "template" && !Array.isArray(m.btns) && (() => { const t = (tpls || []).find((x) => x.name === m.tpl), b = t && (t.components || []).find((c) => String(c.type).toUpperCase() === "BUTTONS"); return b && b.buttons && b.buttons.length ? <div className="wbi-tbtns">{b.buttons.map((x, i) => <span key={i}>{/URL/i.test(x.type) ? "↗ " : /PHONE/i.test(x.type) ? "📞 " : "↩ "}{x.text}</span>)}</div> : null; })()}
                  {Array.isArray(m.btns) && m.btns.length > 0 && <div className="wbi-btns">{m.btns.map((b, i) => <span key={i}>{typeof b === "string" ? b : b.t || b.title || ""}</span>)}</div>}
                  <span className="wbi-meta" title={m.d === "out" && m.by && !["ai", "campaign", "system", "follow-up", "flow", "phone"].includes(m.by) ? "Sent by " + m.by : undefined}>{m.d === "out" && m.by === "phone" && <em>📱 </em>}{hhmm(m.ts)}{m.d === "out" && <Ticks st={m.st} />}</span>
                  {m.er && (() => { const h = errHuman(m.er); return <span className="wbi-er" title={m.er}>{h.t}{h.link && <> <a href={h.link} target="_blank" rel="noopener">Fix it →</a></>}</span>; })()}
                </div>))}
              {cur.aiT && Date.now() - cur.aiT < 90000 && <div className="wbi-b out wbi-typing" aria-label="AI is typing"><span className="wbi-tag ai">🤖 AI</span><span className="wbi-dots"><i /><i /><i /></span></div>}
              {!msgs.length && <div className="wbi-none">{cur.cnt ? "Loading messages…" : "No messages yet. Start with an approved template — WhatsApp needs one for the first message."}</div>}
              {cur.aiT && Date.now() - cur.aiT < 60000 && <div className="wbi-b out wbi-typing" title="Your AI is writing a reply"><span><i /><i /><i /></span><small>AI is typing…</small></div>}
            </div>
            <div className="wbi-quick">
              <button className="wbi-pill t" onClick={() => setTplOpen(true)}><i><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6M8 13h8M8 17h5" /></svg></i>Use template</button>
              <button className="wbi-pill m" disabled={!left} title={left ? "" : "Only inside the 24-hour window"} onClick={() => fileIn.current && fileIn.current.click()}><i><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="9" cy="9" r="2" /><path d="M21 15l-5-5L5 21" /></svg></i>Send media</button>
              <button className={"wbi-pill a" + (aiBusy ? " busy" : "")} disabled={aiBusy || !msgs.length} onClick={aiSuggest}><i><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /><path d="M19 16v4M17 18h4" /></svg></i>{aiBusy ? "Writing…" : "AI reply"}</button>
            </div>
            {err && <div className="wbi-err">{err}<button onClick={() => setErr("")}><XI /></button></div>}
            {file && <div className="wbi-filechip">📎 {file.name} <small>{Math.round(file.size / 1024)} KB</small><button onClick={() => setFile(null)}><XI /></button></div>}
            <div className={"wbi-comp" + (left ? "" : " locked")}>
              <div className="wbi-emo"><button className={"wbi-cbtn wbi-attbtn" + (att ? " on" : "")} onClick={() => { setAtt(!att); setEmo(false); }} aria-label="Attach" aria-expanded={att}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg></button>
                {att && <AttachMenu left={!!left} onClose={() => setAtt(false)} onTemplate={() => setTplOpen(true)} onQuick={() => setQr(true)} onFile={(k) => { const el = fileIn.current; if (!el) return; el.accept = ACCEPT[k]; el.click(); }} />}</div>
              <input ref={fileIn} type="file" hidden accept="image/jpeg,image/png,video/mp4,audio/*,application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt" onChange={(e) => { setFile(e.target.files[0] || null); e.target.value = ""; }} />
              {left ? <div className="wbi-fw"><div className="wbi-field"><div className="wbi-emo"><button className={"wbi-cbtn wbi-emobtn" + (emo ? " on" : "")} onClick={() => { setEmo(!emo); setAtt(false); }} aria-label="Emoji" aria-expanded={emo}><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01" /></svg></button>{emo && <EmojiPicker onClose={() => setEmo(false)} onPick={insert} />}</div><textarea ref={taRef} rows={1} value={text} placeholder={file ? "Add a caption…" : "Type a message"} onInput={typing} onChange={(e) => { setText(e.target.value); const el = e.target; el.style.height = "auto"; el.style.height = Math.min(140, el.scrollHeight) + "px"; }} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} /></div></div>
                : <button className="wbi-locked" onClick={() => setTplOpen(true)}>The 24-hour window is closed — <b>send an approved template</b> to start the chat again</button>}
              {qr && <QuickReplies onPick={insert} onClose={() => setQr(false)} />}
              {!!left && <Dictate onText={(t) => insert((text && !/\s$/.test(text) ? " " : "") + t)} />}
              {left && !text.trim() && !file ? <VoiceNote p={cur.p} onSent={(m) => { setMsgs((x) => [...x, m]); stick.current = true; poll(false, false); }} onErr={setErr} /> :
              <button className="wbi-send" disabled={busy || !left || (!text.trim() && !file)} onClick={send} aria-label="Send"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M3 20.5V14l9-2-9-2V3.5L22 12z" /></svg></button>}
            </div>
            {left && <div className="wbi-hint"><div>Enter to send · Shift + Enter for a new line</div></div>}
          </>}
        </div>

        {/* ---- contact panel ---- */}
        {cur && info && <aside className="wbi-info">
          <div className="wbi-card wbi-pcard">
            <div className="wbi-banner"><button className="wbi-bx" onClick={() => setInfo(false)} aria-label="Close details" title="Hide details"><XI /></button></div>
            <div className="wbi-cbody" key={cur.p}>
              <span className="wbi-avw"><Avatar c={cur} s={68} /><i className={"wbi-stdot" + (left ? " on" : "")} title={left ? "Chat window open — you can reply freely" : "24-hour window closed — send a template"} /></span>
              <b>{cur.n || "No name yet"}</b><small>{cur.no ? "Lead #" + String(cur.no).padStart(3, "0") + " · " : ""}{fmtPhone(cur.p)}</small>
              <div className="wbi-chips"><span className="cu">{cur.cnt > 1 ? "Customer" : "New"}</span>{cur.opt === "out" ? <span className="bad">Opted out</span> : <span className="ok">{cur.opt === "in" ? "Opted in" : "Can reply"}</span>}{cur.hand && <span className="warn">Needs a person</span>}</div>
              <div className="wbi-nums"><div><b>{cur.cnt || 0}</b><small>Messages</small></div><div><b>{campCount}</b><small>Campaigns</small></div>
                <div title={left ? fmtLeft(left) + " left in the 24-hour chat window" : "Chat window closed"}><span className="wbi-ring"><svg viewBox="0 0 56 56"><circle className="bg" cx="28" cy="28" r="22" /><circle className="fg" cx="28" cy="28" r="22" style={{ strokeDashoffset: 138.2 * (1 - Math.min(1, (left || 0) / 864e5)) }} /></svg><em>{left ? fmtLeft(left) : "—"}</em></span><small>Window left</small></div></div>
            </div>
          </div>
          <div className="wbi-card wbi-aic"><span className="wbi-aibot"><BotFace s={30} live={false} /></span><div><b>AI Chat Buddy</b><small>{cur.human ? `${cur.agent || "You"} took over — AI is paused` : curAi ? "Replies automatically in this chat" : "Off for this chat — you reply"}</small></div>{cur.human ? <button className="wbi-giveback" onClick={() => setConv({ ai: true }).then(() => flash("AI Chat Buddy is answering this chat again"))}>Give back</button> : <Switch on={curAi} onClick={toggleChatAi} />}</div>
          <div className="wbi-card wbi-fu"><div className="wbi-card-h"><b>⏰ Follow-ups</b>{(() => { const f = fuText(cur, me); return f ? <small className={f[1]}>{f[0]}</small> : <small>{me.drip && me.drip.on ? "Not started" : "Off"}</small>; })()}</div>
            {!(me.drip && me.drip.on && (me.drip.steps || []).length) ? <p className="wbi-why">Set up reminders in <button className="wba-link" onClick={() => go("ai-agent")}>AI Chat Buddy → Follow-up messages</button>.</p>
              : cur.fu && !cur.fu.x ? <button className="wbz-btn ghost sm" onClick={() => setConv({ fu: "stop" }).then(() => flash("Follow-ups stopped for this chat"))}>⏹ Stop follow-ups</button>
                : <button className="wbz-btn wa sm" disabled={cur.opt === "out"} onClick={() => setConv({ fu: "start" }).then(() => flash("Follow-ups started — days count from now"))}>▶ Start follow-ups</button>}
            {cur.fu && cur.fu.er && <p className="wbi-why bad" title={cur.fu.er}>Last try failed: {errHuman(cur.fu.er).t}</p>}
            <PlanBox cur={cur} tpls={tpls} loadTpls={loadTpls} go={go} onConv={(c) => setConvs((m) => ({ ...m, [c.p]: c }))} flash={flash} />
            <button className="wbi-fus" onClick={() => go("follow-ups")}>⚡ Follow-up Studio — plans for many chats →</button>
          </div>
          <div className="wbi-card wbi-score">{(() => { const sc = scoreOf(cur); return <><div className="wbi-card-h"><b>Lead score</b><span className={"wbi-scn " + sc.t}>{sc.n || "–"}<small>/10</small></span></div>
            <div className={"wbi-sc10 " + sc.t} title="Click to set the score yourself">{Array.from({ length: 10 }, (_, i) => <button key={i} className={(i < sc.n ? "on " : "") + n2t(i + 1)} onClick={() => setConv({ sc: i + 1 }).then(() => flash(`Score set to ${i + 1}/10`))} aria-label={`Set score ${i + 1}`} />)}</div>
            <small className="wbi-scby">{sc.by === "team" ? "Set by your team" : sc.by === "ai" ? "Scored by the AI" : "From activity"}{sc.why ? " · " + sc.why : ""}</small></>; })()}
            <div className={"wbi-tbtns seg t-" + (tempOf(cur) || "none")}><i className="wbi-thumb" />{["hot", "warm", "cold"].map((t) => <button key={t} className={"wbi-temp " + t + (tempOf(cur) === t ? " on" : "")} onClick={() => setConv({ temp: t }).then(() => flash("Marked " + TEMP[t]))}>{TEMP[t]}</button>)}</div>
            <button className="wbi-aibtn" disabled={aiBusy} onClick={async () => { setAiBusy(true); try { const r = await wb("score", { p: cur.p }); setConvs((m) => ({ ...m, [r.conv.p]: r.conv })); flash("AI says: " + TEMP[r.conv.temp] + " · " + (r.conv.sc || "?") + "/10"); } catch (e) { flash(e.message); } setAiBusy(false); }}>✨ {aiBusy ? "Reading the chat…" : "Score this chat with AI"}</button>
          </div>
          {cur.lead && <div className="wbi-card wbi-lead"><div className="wbi-card-h"><b>📋 Lead details</b><small>found by the AI</small></div>
            {cur.lead.name && <p><span>Name</span>{cur.lead.name}</p>}{cur.lead.email && <p><span>Email</span>{cur.lead.email}</p>}{cur.lead.need && <p><span>Needs</span>{cur.lead.need}</p>}
            {addLead && <button className="wbz-btn wa sm" disabled={!!cur.leadSaved} onClick={() => { addLead({ id: "wa" + cur.p + Date.now().toString(36), ts: Date.now(), form: "WhatsApp", status: "new", data: { Name: cur.lead.name || cur.n || "", Phone: "+" + cur.p, Email: cur.lead.email || "", Need: cur.lead.need || "" } }); setConv({ leadSaved: 1 }).then(() => flash("Added to Leads CRM ✓")); }}>{cur.leadSaved ? "✓ In Leads CRM" : "＋ Add to Leads CRM"}</button>}
          </div>}
          <div className="wbi-card"><div className="wbi-card-h"><b>Conversation actions</b></div>
            <div className="wbi-acts g2">
              <button onClick={() => setTplOpen(true)}><i><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6M8 13h8M8 17h5" /></svg></i>Send template</button>
              <button onClick={() => onCampaign({ recips: [{ p: cur.p, n: cur.n }], schedule: true, name: "Message to " + (cur.n || fmtPhone(cur.p)) })}><i><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></svg></i>Schedule message</button>
              <button onClick={() => onCampaign({ recips: [{ p: cur.p, n: cur.n }], name: "" })}><i><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 11v2a1 1 0 0 0 1 1h3l5 4V6L7 10H4a1 1 0 0 0-1 1zM16 8a5 5 0 0 1 0 8" /></svg></i>Create campaign</button>
              <button onClick={() => setHist(true)}><i><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg></i>View history</button>
            </div>
          </div>
          <div className={"wbi-card wbi-opt" + (cur.opt === "out" ? " out" : "")}><div><b>{cur.opt === "out" ? "⛔ Opted out" : "✅ Gets your messages"}</b><small>{cur.opt === "out" ? "No templates, campaigns or follow-ups go to this number. They can write START to join again." : "Templates, campaigns and follow-ups can be sent. They can write STOP anytime."}</small></div>
            <button className={"wbi-optbtn" + (cur.opt === "out" ? " back" : "")} onClick={() => setConv({ opt: cur.opt === "out" ? "in" : "out" }).then(() => flash(cur.opt === "out" ? "Opted in again" : "Opted out — no more marketing messages"))}>{cur.opt === "out" ? "Opt in again" : "Opt out"}</button></div>
          <div className="wbi-card"><div className="wbi-card-h"><b>Notes</b><small>Only your team sees this</small></div>
            <textarea key={cur.p} className="wbi-note" defaultValue={cur.note || ""} placeholder="e.g. Wants a demo on Monday, budget ₹5k" onBlur={(e) => { if (e.target.value !== (cur.note || "")) setConv({ note: e.target.value }).then(() => flash("Note saved")); }} />
          </div>
        </aside>}
      </div>

      {tplOpen && cur && <TplSend tpls={tpls} loadTpls={loadTpls} contact={cur} onClose={() => setTplOpen(false)} onSent={(m) => { setTplOpen(false); setErr(""); setMsgs((x) => [...x, m]); poll(false, false); flash("Template sent"); }} go={go} />}
      {newChat && <NewChat leads={leads} convs={convs} onClose={() => setNewChat(false)} onOpen={async (p, n) => { try { const r = await wb("conv", { p, set: n ? { n } : {} }); setConvs((m) => ({ ...m, [r.conv.p]: r.conv })); setOpen(r.conv.p); setNewChat(false); setTplOpen(true); } catch (e) { flash(e.message); } }} />}
      {hist && cur && <History msgs={msgs} cur={cur} onClose={() => setHist(false)} />}
      {toast && <div className="wbz-toast">{toast}</div>}
    </div>
  );
}

/* v242: "they come back in N days" → approved templates go out on the days in between, by themselves */
const PLAN_DAYS = [3, 7, 10, 15, 30];
function spread(n, D) { const out = []; for (let k = 1; k <= n; k++) { let d = Math.max(1, Math.round((D * k) / (n + 1))); while (out.includes(d) && d < D) d++; out.push(Math.min(d, D)); } return out; }
const usable = (t) => { const st = String(t.status || "").toUpperCase(); if (st !== "APPROVED") return false; const h = (t.components || []).find((c) => String(c.type).toUpperCase() === "HEADER"); if (h && /IMAGE|VIDEO|DOCUMENT/i.test(h.format || "")) return false; const b = (t.components || []).find((c) => String(c.type).toUpperCase() === "BODY"); const m = String((b && b.text) || "").match(/\{\{(\d+)\}\}/g); return !m || Math.max(...m.map((x) => +x.replace(/\D/g, ""))) <= 1; };
function PlanBox({ cur, tpls, loadTpls, go, onConv, flash }) {
  const [open, setOpen] = useState(false), [days, setDays] = useState(10), [pick, setPick] = useState([]), [stop, setStop] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  useEffect(() => { if (open && loadTpls) loadTpls().catch(() => {}); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = (tpls || []).filter(usable), approvedAny = (tpls || []).some((t) => String(t.status).toUpperCase() === "APPROVED"), pend = (tpls || []).filter((t) => /PENDING|IN_APPEAL/i.test(t.status || "")).length;
  const pl = cur.plan, live = pl && !pl.x, dd = spread(pick.length, days);
  const day = (ts) => new Date(ts).toLocaleDateString([], { day: "numeric", month: "short" });
  const save = async () => { setBusy(true); setErr(""); try { const r = await wb("plan", { p: cur.p, days, stop, steps: pick.map((t, i) => ({ tpl: t.name, lang: t.lang, d: dd[i] })) }); onConv(r.conv); setOpen(false); setPick([]); flash(`Planned ✓ — ${pick.length} message${pick.length === 1 ? "" : "s"} in the next ${days} days`); } catch (e) { setErr(e.message); } setBusy(false); };
  const cancel = async () => { if (!window.confirm("Cancel the planned messages for this chat? Messages already sent stay sent.")) return; try { const r = await wb("plan", { p: cur.p, cancel: 1 }); onConv(r.conv); flash("Plan cancelled"); } catch (e) { flash(e.message); } };
  if (pl && (live || pl.x === "done" || pl.x === "replied") && !open) return <div className="wbi-plan">
    <div className="wbi-plan-h"><b>🗓 Planned messages</b><small className={live ? "ok" : ""}>{live ? `until ${day(pl.until)}` : pl.x === "replied" ? "stopped — they replied" : "all sent"}</small></div>
    <ol className="wbi-plan-l">{pl.steps.map((st, i) => <li key={i} className={st.s || "wait"}><i>{st.s === "sent" ? "✓" : st.s === "failed" ? "!" : i + 1}</i><span><b>{st.tpl.replace(/_/g, " ")}</b><small>{st.s === "sent" ? "Sent " + day(st.t * 1000) : st.s === "failed" ? "Failed: " + (st.er || "") : "Day " + st.d + " · " + day(st.at)}</small></span></li>)}</ol>
    <div className="wbi-plan-a">{live ? <button className="wbi-plan-x" onClick={cancel}>Cancel plan</button> : <button className="wbi-plan-new" onClick={() => setOpen(true)}>＋ New plan</button>}</div>
  </div>;
  if (!open) return <button className="wbi-plan-open" disabled={cur.opt === "out"} onClick={() => setOpen(true)}><span>🗓</span><span><b>Plan messages until they come back</b><small>e.g. “I'll meet you in 10 days” → 3 messages on day 3, 5 and 8</small></span></button>;
  return <div className="wbi-plan form">
    <div className="wbi-plan-h"><b>🗓 Plan messages</b><button className="wbi-plan-c" onClick={() => setOpen(false)} aria-label="Close"><XI /></button></div>
    <label className="wbi-plan-lb">They come back in</label>
    <div className="wbi-plan-days">{PLAN_DAYS.map((n) => <button key={n} className={days === n ? "on" : ""} onClick={() => setDays(n)}>{n} days</button>)}<input type="number" min="2" max="90" value={days} onChange={(e) => setDays(Math.max(2, Math.min(90, +e.target.value || 2)))} /></div>
    <label className="wbi-plan-lb">Send these approved templates <em>(up to 4)</em></label>
    {!list.length ? <p className="wbi-why">{pend ? `${pend} template${pend === 1 ? " is" : "s are"} still waiting for Meta's approval — it usually takes minutes to a few hours.` : approvedAny ? "Your approved templates need a picture or several details — make a simple text one." : "No approved templates yet."} <button className="wba-link" onClick={() => go("templates")}>Open Templates →</button></p>
      : <div className="wbi-plan-t">{list.slice(0, 20).map((t) => { const on = pick.some((x) => x.name === t.name && x.lang === t.lang); return <button key={t.name + t.lang} className={on ? "on" : ""} disabled={!on && pick.length >= 4} onClick={() => setPick((x) => (on ? x.filter((y) => !(y.name === t.name && y.lang === t.lang)) : [...x, t]))}><i>{on ? pick.findIndex((y) => y.name === t.name && y.lang === t.lang) + 1 : "+"}</i>{t.name.replace(/_/g, " ")}<small>{t.lang}</small></button>; })}</div>}
    {pick.length > 0 && <div className="wbi-plan-prev">{pick.map((t, i) => <span key={i}><b>Day {dd[i]}</b>{t.name.replace(/_/g, " ")}</span>)}</div>}
    <label className="wbi-plan-chk"><input type="checkbox" checked={stop} onChange={(e) => setStop(e.target.checked)} />Stop if they reply before that</label>
    {err && <p className="wbi-why bad">{err}</p>}
    <button className="wbz-btn wa sm wbi-plan-go" disabled={busy || !pick.length} onClick={save}>{busy ? "Saving…" : `Plan ${pick.length || ""} message${pick.length === 1 ? "" : "s"}`}</button>
  </div>;
}
/* v240: a soft ripple where you press a button (inbox only) */
function ripple(e) {
  const b = e.target.closest && e.target.closest(".wbi-pill,.wbi-acts button,.wbi-flt button,.wbi-take,.wbi-aibtn,.wbi-send,.wbi-it"); if (!b) return;
  const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.2, z = (b.offsetWidth && r.width / b.offsetWidth) || 1, sp = document.createElement("span");
  sp.className = "wbi-ripple"; sp.style.cssText = `width:${d / z}px;height:${d / z}px;left:${(e.clientX - r.left - d / 2) / z}px;top:${(e.clientY - r.top - d / 2) / z}px`;
  b.appendChild(sp); setTimeout(() => sp.remove(), 700);
}
/* v236: is the AI Chat Buddy answering this chat? (switched on by hand, or the inbox-wide switch is on) */
function chatAi(c, aiOn) { if (!c || c.human || c.ai === false) return false; return !!aiOn || !!c.aiHand; }
export function Switch({ on, onClick, label }) { return <button type="button" role="switch" aria-checked={!!on} className={"wbz-sw" + (on ? " on" : "")} onClick={onClick}>{label && <span>{label}</span>}<i /></button>; }
function Spark({ days }) {
  const vals = days.map((d) => (d.out || 0) + (d.in || 0)), mx = Math.max(1, ...vals), W = 240, H = 64;
  const pts = vals.map((v, i) => [8 + (i * (W - 16)) / 6, H - 8 - (v / mx) * (H - 18)]);
  return <div className="wbi-spark"><svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none"><defs><linearGradient id="wbsp" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#3d6bff" stopOpacity=".28" /><stop offset="1" stopColor="#3d6bff" stopOpacity="0" /></linearGradient></defs><path d={`M${pts.map((p) => p.join(" ")).join(" L")} L${W - 8} ${H} L8 ${H}Z`} fill="url(#wbsp)" /><polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke="#3d6bff" strokeWidth="2.2" />{pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="3" fill="#fff" stroke="#3d6bff" strokeWidth="1.8" />)}</svg><div className="wbi-spark-l"><span>{vals.reduce((a, b) => a + b, 0)} messages</span><span>in + out</span></div></div>;
}
/* v232: a new chat is only with someone already in your Leads CRM (or an existing WhatsApp contact) — no outside numbers */
function NewChat({ onClose, onOpen, leads = [], convs = {} }) {
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const seen = new Set(), out = [];
    const pk = (o, re) => { const k = Object.keys(o || {}).find((x) => re.test(x)); return k ? String(o[k] || "") : ""; };
    leads.forEach((l) => { const ph = l.phone || l.whatsapp || pk(l.data, /phone|tel|mobile|whats/i), d = String(ph).replace(/\D/g, ""); if (d.length < 10) return; const k = d.slice(-10); if (seen.has(k)) return; seen.add(k); out.push({ p: ph, n: l.name || pk(l.data, /name/i), sub: l.email || pk(l.data, /mail/i) || l.formName || "Lead", k }); });
    Object.values(convs).forEach((c) => { const k = String(c.p).slice(-10); if (seen.has(k)) return; seen.add(k); out.push({ p: "+" + c.p, n: c.n || "", sub: "WhatsApp contact", k }); });
    const s = q.trim().toLowerCase(), dg = s.replace(/\D/g, "");
    return out.filter((x) => !s || (x.n + " " + x.sub).toLowerCase().includes(s) || (dg && String(x.p).replace(/\D/g, "").includes(dg))).slice(0, 60);
  }, [leads, convs, q]);
  return <div className="wbz-modal" onClick={onClose}><div className="wbz-dlg sm wnc" onClick={(e) => e.stopPropagation()}>
    <h3>New chat</h3><p className="wbz-sub">Pick someone from your <b>Leads CRM</b>. WhatsApp lets you start with an approved template; after they reply you can chat freely for 24 hours.</p>
    <label className="wnc-q"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4-4" /></svg><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email or number…" /></label>
    <div className="wnc-list">{list.length ? list.map((x) => <button key={x.k} onClick={() => onOpen(String(x.p), x.n)}><span className="wnc-av">{(x.n || "#")[0].toUpperCase()}</span><span><b>{x.n || fmtPhone(String(x.p).replace(/\D/g, ""))}</b><small>{fmtPhone(String(x.p).replace(/\D/g, "").length === 10 ? "91" + String(x.p).replace(/\D/g, "") : String(x.p).replace(/\D/g, ""))} · {x.sub}</small></span><em>Chat →</em></button>)
      : <div className="wnc-none">{leads.length ? "No lead matches “" + q + "”." : "No leads with a phone number yet."}<br /><small>Add the person in Leads CRM first — then start the chat here.</small></div>}</div>
    <div className="wbz-row"><button className="wbz-btn ghost" onClick={onClose}>Cancel</button></div>
  </div></div>;
}
function History({ msgs, cur, onClose }) {
  const ev = msgs.filter((m) => m.ty === "template" || m.by === "ai" || m.st === "failed");
  return <div className="wbz-modal" onClick={onClose}><div className="wbz-dlg" onClick={(e) => e.stopPropagation()}>
    <h3>History · {cur.n || fmtPhone(cur.p)}</h3><p className="wbz-sub">Templates, campaigns, AI replies and failed messages in this chat.</p>
    <div className="wbz-hist">{ev.length ? ev.slice().reverse().map((m) => <div key={m.id}><span>{new Date(m.ts).toLocaleString()}</span><b>{m.by === "campaign" ? "📣 " + (m.camp || "Campaign") : m.ty === "template" ? "📋 " + m.tpl : m.by === "ai" ? "🤖 AI reply" : "Message"}</b><em className={m.st}>{m.st === "failed" ? "Failed" : m.st}</em><p>{(m.tx || "").slice(0, 140)}{m.er ? " — " + m.er : ""}</p></div>) : <p className="wbz-sub">Nothing yet.</p>}</div>
    <div className="wbz-row"><button className="wbz-btn" onClick={onClose}>Close</button></div>
  </div></div>;
}

/* v246: lead scores inside the Inbox — every chat ranked 1–10; click one to open the chat */

/* v270: speak → it types (browser speech recognition; हिंदी / English) */
function Dictate({ onText }) {
  const SR = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
  const [on, setOn] = useState(false), [lang, setLang] = useState(() => { try { return localStorage.getItem("lb_dict_lang") || "hi-IN"; } catch { return "hi-IN"; } });
  const rec = useRef(null);
  if (!SR) return null;
  const start = () => { const r = new SR(); r.lang = lang; r.interimResults = false; r.continuous = true;
    r.onresult = (e) => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) onText(e.results[i][0].transcript.trim()); };
    r.onend = () => setOn(false); r.onerror = () => setOn(false); rec.current = r; r.start(); setOn(true); };
  const stop = () => { try { rec.current && rec.current.stop(); } catch { /* ended */ } setOn(false); };
  const flip = () => { const n = lang === "hi-IN" ? "en-IN" : "hi-IN"; setLang(n); try { localStorage.setItem("lb_dict_lang", n); } catch { /* ok */ } };
  return <div className={"wbi-dict" + (on ? " on" : "")}><button className="wbi-cbtn" title={on ? "Stop — the words are in the box" : "Speak and it types for you"} aria-label="Speak to type" onClick={on ? stop : start}><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 7V5h16v2M9 19h6M12 5v14" /></svg></button><button className="wbi-dl" title="Language you speak" onClick={flip}>{lang === "hi-IN" ? "हि" : "EN"}</button></div>;
}
/* v270: record a voice note and send it as WhatsApp audio */
function VoiceNote({ p, onSent, onErr }) {
  const [st, setSt] = useState(""), [sec, setSec] = useState(0); const mr = useRef(null), chunks = useRef([]), tm = useRef(null), cancel = useRef(false);
  const begin = async () => {
    onErr(""); if (!navigator.mediaDevices || typeof MediaRecorder === "undefined") { onErr("This browser can't record audio."); return; }
    let stream; try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { onErr("Allow the microphone to record a voice note."); return; }
    const mime = ["audio/ogg;codecs=opus", "audio/webm;codecs=opus", "audio/webm"].find((m) => MediaRecorder.isTypeSupported(m)) || "";
    const r = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined); chunks.current = []; cancel.current = false;
    r.ondataavailable = (e) => { if (e.data && e.data.size) chunks.current.push(e.data); };
    r.onstop = async () => { stream.getTracks().forEach((t) => t.stop()); clearInterval(tm.current); if (cancel.current) { setSt(""); return; }
      setSt("send"); try { const blob = new Blob(chunks.current, { type: (r.mimeType || "audio/webm").split(";")[0] }); if (blob.size < 800) throw new Error("Too short — hold on a little longer.");
        const b64 = await new Promise((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(",")[1]); fr.onerror = no; fr.readAsDataURL(blob); });
        const res = await wb("send", { p, text: "", media: { b64, mime: blob.type, name: "voice." + (/ogg/.test(blob.type) ? "ogg" : "webm") } }); onSent(res.msg); } catch (e) { onErr(e.message); } setSt(""); };
    mr.current = r; r.start(); setSt("rec"); setSec(0); tm.current = setInterval(() => setSec((x) => { if (x >= 179) { try { r.stop(); } catch { /* done */ } } return x + 1; }), 1000);
  };
  const end = (drop) => { cancel.current = !!drop; try { mr.current && mr.current.stop(); } catch { /* done */ } };
  if (st === "rec") return <div className="wbi-rec"><button className="wbi-rec-x" onClick={() => end(true)} title="Cancel">✕</button><i /><b>{Math.floor(sec / 60)}:{String(sec % 60).padStart(2, "0")}</b><button className="wbi-send" onClick={() => end(false)} aria-label="Send voice note"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M3 20.5V14l9-2-9-2V3.5L22 12z" /></svg></button></div>;
  return <button className="wbi-send wbi-mic" disabled={st === "send"} onClick={begin} title="Record a voice note" aria-label="Record a voice note">{st === "send" ? "…" : <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>}</button>;
}
