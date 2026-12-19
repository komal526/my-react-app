// v210 — AI agent for WhatsApp: who it is, what it knows, which AI it uses, memory, and when it hands the chat to a person.
import { useEffect, useRef, useState } from "react";
import { XI, BotFace, WaToast, errSeen } from "./waIcons.jsx";
import { wb, tplBody, varCount, langName, scoreOf } from "./waKit.js";
import { browserAi, loadInteg, phpCall, acctSrv } from "../lib.js";
import { Switch } from "./WaInbox.jsx";
import { WaPhone } from "./WaPhone.jsx";

const TEMP = { hot: "🔥 Hot", warm: "🌤 Warm", cold: "❄️ Cold" };
const TONES = ["Friendly", "Professional", "Warm & caring", "Short & direct", "Enthusiastic sales"];
const LANG = ["Same as the customer", "English", "Hindi", "Hinglish (Hindi in English letters)", "Punjabi"];
const PROV = [["", "Crecapo AI (platform key)"], ["openai", "OpenAI (ChatGPT)"], ["claude", "Anthropic (Claude)"], ["gemini", "Google (Gemini)"], ["deepseek", "DeepSeek"]];
const MODELS = { openai: "gpt-4o-mini", claude: "claude-sonnet-5-5", gemini: "gemini-flash-latest", deepseek: "deepseek-chat" };
const DEFAULT_PROMPT = "You are {{agent_name}}, the friendly sales & support executive of {{business_name}}.\nWelcome customers, understand what they need, explain our products simply, collect their name and requirement, and offer a demo or a call with the team.\nNever say you are an AI or a bot.";

/* v219: one follow-up step — "after N days send template X" */
function StepRow({ st, i, tpls, onChange, onDel }) {
  const t = tpls.find((x) => x.name === st.tpl && x.lang === st.lang) || tpls.find((x) => x.name === st.tpl);
  const n = t ? varCount(tplBody(t)) : 0, vars = st.vars || [];
  const setVar = (j, o) => { const v = [...vars]; while (v.length < n) v.push({ src: "name", v: "", fb: "there" }); v[j] = { ...v[j], ...o }; onChange({ vars: v }); };
  return (
    <div className="wba-step">
      <span className="wba-step-n">{i + 1}</span>
      <label className="wba-step-d">After<input type="number" min="1" max="365" value={st.d} onChange={(e) => onChange({ d: +e.target.value })} />days</label>
      <select value={t ? t.name + "|" + t.lang : st.tpl ? st.tpl + "|" + (st.lang || "en") : ""} onChange={(e) => { const [name, lang] = e.target.value.split("|"); const tt = tpls.find((x) => x.name === name && x.lang === lang); onChange({ tpl: name, lang, vars: Array.from({ length: tt ? varCount(tplBody(tt)) : 0 }, (_, j) => (j === 0 ? { src: "name", v: "", fb: "there" } : { src: "text", v: "", fb: "" })) }); }}>
        <option value="">Choose an approved template…</option>
        {st.tpl && !t && <option value={st.tpl + "|" + (st.lang || "en")}>{st.tpl} (not approved yet)</option>}
        {tpls.map((x) => <option key={x.id} value={x.name + "|" + x.lang}>{x.name} · {langName(x.lang)}</option>)}
      </select>
      <button className="wbt-x" onClick={onDel} aria-label="Remove step"><XI /></button>
      {t && <p className="wba-step-pv">{tplBody(t).slice(0, 140)}</p>}
      {n > 0 && <div className="wba-step-vars">{Array.from({ length: n }, (_, j) => { const v = vars[j] || { src: j === 0 ? "name" : "text", v: "", fb: "there" }; return (
        <span key={j}><em>{`{{${j + 1}}}`}</em><select value={v.src} onChange={(e) => setVar(j, { src: e.target.value })}><option value="name">Customer's first name</option><option value="fullname">Full name</option><option value="text">Fixed text</option></select>
          {v.src === "text" ? <input value={v.v} onChange={(e) => setVar(j, { v: e.target.value })} placeholder="e.g. 20% off this week" /> : <input value={v.fb} onChange={(e) => setVar(j, { fb: e.target.value })} placeholder="if no name: there" title="Used when the name is not known" />}</span>); })}</div>}
    </div>
  );
}

/* v245: a light lead-score strip — top leads at a glance, the full ranked table one click away */
function ScoreStrip({ go }) {
  const [cv, setCv] = useState(null);
  useEffect(() => { wb("poll", { since: 0 }).then((r) => setCv(r.convs || [])).catch(() => setCv([])); }, []);
  if (!cv) return null;
  const L = cv.filter((c) => c.cnt > 0 && c.opt !== "out").map((c) => ({ c, s: scoreOf(c) })).sort((a, b) => b.s.n - a.s.n || b.c.t - a.c.t);
  const n = (t) => L.filter((x) => x.s.t === t).length;
  return <div className="wba-ls">
    <b>Lead scores</b>
    <span className="wba-lsz"><i className="hot" />{n("hot")} hot</span><span className="wba-lsz"><i className="warm" />{n("warm")} warm</span><span className="wba-lsz"><i className="cold" />{n("cold")} cold</span>
    <span className="wba-lstop">{L.slice(0, 3).map((x, i) => <em key={x.c.p} title={x.s.why}>#{i + 1} {x.c.n || "+" + x.c.p} <b className={x.s.t}>{x.s.n}</b></em>)}</span>
    {go && <button onClick={() => go("scores")}>View all scores →</button>}
  </div>;
}
/* v273: what each link is for (shown in the empty box) + upload a file (PDF / picture) from your device instead of a link */
const LPH = { "Form to fill": "Link to your form — e.g. a Crecapo form", "Payment": "UPI / Razorpay / payment page link", "Brochure": "PDF link — or press ⬆ to upload your PDF", "Location": "Google Maps link of YOUR shop / office", "Other": "https://…" };
function LinkUp({ onUrl }) {
  const [busy, setBusy] = useState(false);
  const pick = async (f) => { if (!f) return; if (f.size > 15e6) { window.alert("The file must be under 15 MB."); return; } setBusy(true); try { const data = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = no; r.readAsDataURL(f); }); const r = await wb("file_put", { data }); onUrl(r.url); } catch (e) { window.alert(e.message); } setBusy(false); };
  return <label className="wba-up" title="Upload a PDF or picture from your device">{busy ? "…" : "⬆"}<input type="file" hidden accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => { pick(e.target.files[0]); e.target.value = ""; }} /></label>;
}
/* v274: AI follow-up autopilot — the AI follows up by itself on every chat that went quiet */
const tplVars = (t) => { const b = (t.components || []).find((c) => String(c.type).toUpperCase() === "BODY"); const m = String((b && b.text) || "").match(/\{\{\d+\}\}/g); return m ? new Set(m).size : 0; };
function AutoFu({ a, up, tpls }) {
  const f = { on: false, gaps: "1,4,20", goal: "", tpl: "", lang: "en", nv: 1, ...(a.afu || {}) }, set = (o) => up({ afu: { ...f, ...o } });
  const ok = (tpls || []).filter((t) => String(t.status).toUpperCase() === "APPROVED");
  const G = [["1,4,20", "1 h · 4 h · 20 h"], ["2,8,20", "2 h · 8 h · 20 h"], ["0.5,3,12,22", "30 min · 3 h · 12 h · 22 h"], ["6,20", "6 h · 20 h"]];
  return <div className={"wba-afu" + (f.on ? " on" : "")}>
    <label className="wba-tg sm"><Switch on={f.on} onClick={() => set({ on: !f.on })} /><span><b>✨ Follow up by itself</b><small>When a customer goes quiet, the AI reads that chat and sends a short personal follow-up — no plan needed.</small></span></label>
    {f.on && <div className="wba-afu-b">
      <label><span>When <em>(after their last message)</em></span><select value={f.gaps} onChange={(e) => set({ gaps: e.target.value })}>{G.map(([v, l]) => <option key={v} value={v}>{l}</option>)}{!G.some(([v]) => v === f.gaps) && <option value={f.gaps}>{f.gaps} h</option>}</select></label>
      <label><span>Goal <em>(optional)</em></span><input value={f.goal} onChange={(e) => set({ goal: e.target.value })} placeholder="e.g. get them to book a 10-min call" maxLength={200} /></label>
      <label><span>After 24 h <em>(WhatsApp allows only a template)</em></span><select value={f.tpl ? f.tpl + "|" + f.lang : ""} onChange={(e) => { const [n, l] = e.target.value.split("|"); const t = ok.find((x) => x.name === n && x.lang === l); set({ tpl: n || "", lang: l || "en", nv: t ? tplVars(t) : 1 }); }}><option value="">Nothing — stop after 24 h</option>{ok.map((t) => <option key={t.name + t.lang} value={t.name + "|" + t.lang}>{t.name} · {t.lang}</option>)}</select></label>
      <p className="wba-afu-n">It stops when they reply (and starts again from their new message), when you take over, or when they send STOP. Max one follow-up every 30 min per chat.</p>
    </div>}
  </div>;
}
export default function WaAgent({ me, reloadMe, tpls = [], loadTpls, go }) {
  const D0 = { on: false, who: "all", steps: [] }, A0 = { on: false, to: "", new: false, lead: true, hot: true, hand: true, tpl: "", lang: "en" };
  const [drip, setDrip] = useState(() => ({ ...D0, ...(me.drip || {}) })), [al, setAl] = useState(() => ({ ...A0, ...(me.alert || {}) })), [atMsg, setAtMsg] = useState("");
  const upD = (o) => { setDrip((x) => ({ ...x, ...o })); setDirty(true); }, upA = (o) => { setAl((x) => ({ ...x, ...o })); setDirty(true); };
  const approved = tpls.filter((t) => t.status === "APPROVED");
  const [a, setA] = useState(() => ({ ...me.ai })), [key, setKey] = useState(""), [busy, setBusy] = useState(false), [msg, setMsg] = useState(""), [dirty, setDirty] = useState(false);
  const [chat, setChat] = useState([]), [inp, setInp] = useState(""), [thinking, setThinking] = useState(false), [terr, setTerr] = useState("");
  const pr = useRef(null), box = useRef(null);
  const up = (o) => { setA((x) => ({ ...x, ...o })); setDirty(true); };
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight; }, [chat, thinking]);
  const save = async () => { setBusy(true); setMsg(""); try { const r = await wb("ai_save", { ai: a, aikey: key.trim() }); const r2 = await wb("auto_save", { drip, alert: al }); setA(r.ai); setDrip({ ...D0, ...r2.drip }); setAl({ ...A0, ...r2.alert }); setKey(""); setDirty(false); await reloadMe(); if (r.warn) setErrT(r.warn); setMsg("Saved ✓"); setTimeout(() => setMsg(""), 2500); } catch (e) { setMsg(e.message); } setBusy(false); };
  const cancel = () => { setA({ ...me.ai }); setDrip({ ...D0, ...(me.drip || {}) }); setAl({ ...A0, ...(me.alert || {}) }); setKey(""); setDirty(false); };
  const testAlert = async () => { setAtMsg("Sending…"); try { if (dirty) await save(); await wb("alert_test"); setAtMsg("✓ Test alert sent — check WhatsApp on that phone"); } catch (e) { setAtMsg("⚠ " + e.message); } };
  const makeAlertTpl = async () => { setAtMsg("Sending the template to Meta…"); try { /* v249: Meta refuses a short text with 3 blanks (#100) — so the fixed words are longer now, and it has a fresh name */
    await wb("tpl_save", { submit: 1, tpl: { name: "crecapo_alert", lang: "en", cat: "UTILITY", body: "Hello, there is a new update in your WhatsApp inbox on Crecapo.\n\nUpdate: {{1}}\nCustomer: {{2}}\nDetails: {{3}}\n\nPlease open Crecapo, go to WhatsApp and then Inbox to read the full chat and reply to this customer.", ex: ["New lead from WhatsApp", "Ritu, +91 98111 00001", "Wants a landing page for her shop"] } }); upA({ tpl: "crecapo_alert", lang: "en" }); loadTpls && loadTpls(false); setAtMsg("✓ Template sent to Meta — usually approved in a few minutes. Then press Save."); } catch (e) { setAtMsg("⚠ " + e.message); } };
  const steps = drip.steps || [], setSteps = (l) => upD({ steps: l });
  const ins = (v) => { const el = pr.current, s = el ? el.selectionStart : a.prompt.length; up({ prompt: a.prompt.slice(0, s) + v + a.prompt.slice(s) }); };
  const test = async () => {
    const t = inp.trim(); if (!t || thinking) return; const next = [...chat, { d: "in", tx: t }]; setChat(next); setInp(""); setThinking(true); setTerr("");
    try { const r = await wb("ai_test", { ai: a, msgs: next }); setChat([...next, { d: "out", tx: r.reply, hand: r.handoff, lead: r.lead, score: r.score }]); } catch (e) { setTerr(e.message); }
    setThinking(false);
  };
  const faqs = (() => { try { const x = JSON.parse(a.faqs || "[]"); return Array.isArray(x) ? x : []; } catch { return []; } })();
  const setFaqs = (l) => up({ faqs: JSON.stringify(l) });
  /* v272: "Learn from my chats" — the AI turns your team's real answers into new questions & answers (you approve each) */
  const [learn, setLearn] = useState(null);
  const doLearn = async () => { setLearn("…"); try { const r = await wb("ai_learn", { have: faqs.map((f) => f.q) }); setLearn(r.faqs || []); } catch (e) { setLearn(e.message); } };
  const [adv, setAdv] = useState(true), [qk, setQk] = useState(""), [editKey, setEditKey] = useState(false);
  const PNAME = { gemini: "Gemini", openai: "OpenAI", claude: "Claude", deepseek: "DeepSeek" };
  const removeKey = async () => { setBusy(true); try { const r = await wb("ai_save", { ai: {}, nokey: 1 }); setA((x) => ({ ...x, last4: r.ai.last4 })); await reloadMe(); setMsg("Removed ✓ — now WhatsApp uses your Integrations key"); } catch (e) { setMsg(e.message); } setBusy(false); };
  const hasKey = !!(me.ai_key || me.ai_platform);
  /* v239: the AI key you added in Integrations → AI (kept in this browser) — WhatsApp uses that same key, no second key needed */
  const browserKey = (() => { try { const ss = JSON.parse(localStorage.getItem("lb_session") || "{}"); const ai = browserAi(loadInteg(ss.email || "")); const k = ai && ai.keys && ai.keys[ai.provider]; return k ? { p: ai.provider, k, m: ai.model || "" } : null; } catch { return null; } })();
  const useBrowserKey = async () => { if (!browserKey) return; setBusy(true); setMsg(""); try { await phpCall(acctSrv(), { action: "aikey", provider: browserKey.p, apikey: browserKey.k, model: browserKey.m }); await reloadMe(); setEditKey(false); setMsg("Using your Integrations key ✓"); } catch (e) { setMsg(e.message); } setBusy(false); };
  useEffect(() => { if (me.admin && !me.ai_key && !me.ai_platform && browserKey) useBrowserKey(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  /* v244: by default WhatsApp uses the key from Integrations → AI; a WhatsApp-only key (optional) is used instead when added */
  const keyText = me.ai_key ? `${PNAME[a.provider] || "AI"} ••••${a.last4 || ""} · WhatsApp only` : me.ai_platform ? "Crecapo AI · included" : `${PNAME[me.ai_shared_prov] || "AI"} · from Integrations`;
  const keyProv = (k) => (/^AIza/.test(k) ? "gemini" : /^sk-ant-/.test(k) ? "claude" : /^sk-/.test(k) && k.length < 45 ? "deepseek" : "openai");
  /* v249: say which AI a pasted key belongs to, while typing */
  const qkP = qk.trim().length >= 20 ? keyProv(qk.trim()) : "";
  /* the switch and the key save at once — no separate Save needed */
  const quickOn = async () => { const v = !a.on; setA((x) => ({ ...x, on: v })); try { const r = await wb("ai_save", { ai: { on: v } }); setA((x) => ({ ...x, on: r.ai.on })); await reloadMe(); setMsg(v ? "AI Chat Buddy is ON ✓" : "AI Chat Buddy is OFF"); setTimeout(() => setMsg(""), 2500); } catch (e) { setA((x) => ({ ...x, on: !v })); setMsg(e.message); } };
  const quickKey = async () => { const k = qk.trim(); setBusy(true); try { const r = await wb("ai_save", { ai: { provider: keyProv(k), model: "" }, aikey: k }); setA((x) => ({ ...x, provider: r.ai.provider, model: "", last4: r.ai.last4 })); setQk(""); setEditKey(false); await reloadMe(); if (r.warn) { setErrT(r.warn); } else setMsg(a.on ? "Key saved ✓ — the AI replies with it now" : "Key saved ✓ — now switch the AI on"); } catch (e) { setMsg(e.message); } setBusy(false); };
  const Tg = (k, title, sub) => <label className="wba-tg sm" key={k} title={sub || ""}><Switch on={!!a[k]} onClick={() => up({ [k]: !a[k] })} /><span><b>{title}</b></span></label>;
  /* v269: links the AI can send (booking, form, payment, brochure…) */
  const links = (() => { try { const l = JSON.parse(a.links || "[]"); return Array.isArray(l) ? l : []; } catch { return []; } })();
  const setLinks = (l) => up({ links: JSON.stringify(l.slice(0, 8)) });
  /* v249: the AI's last problem is shown once as a pop-up, not as red text */
  const [errT, setErrT] = useState("");
  useEffect(() => { if (me.ai_err && Date.now() / 1000 - me.ai_err.t < 86400 && !errSeen(me.ai_err.t)) setErrT("AI couldn't reply: " + me.ai_err.m); }, [me.ai_err]); // eslint-disable-line react-hooks/exhaustive-deps
  const okMsg = /✓|^Saved|^Removed/.test(msg || "");
  return (
    <div className="wba wba2 wba3">
      <WaToast text={msg} kind={okMsg ? "ok" : "bad"} onDone={() => setMsg("")} />
      {!msg && <WaToast text={errT} kind="warn" ms={7000} onDone={() => setErrT("")} />}
      {/* v236: 3 simple steps — key, switch on, test */}
      {/* v247: one clean row — robot · AI key · reply automatically · test · save */}
      <div className={"wba-bar" + (a.on ? " on" : "")}>
        <div className="wba-bar-bot"><BotFace s={34} live={!!a.on} /><i className={a.on ? "on" : ""} /></div>
        <div className={"wba-bs key" + (hasKey && !editKey ? " ok" : " need")}>
          <em>{hasKey && !editKey ? "✓" : "1"}</em>
          {hasKey && !editKey ? <>
            <div className="wba-bt"><b>AI key</b><small title={keyText}>{keyText}</small></div>
            <span className="wba-ba"><button className="wba-kch" onClick={() => setEditKey(true)}>Change</button>{me.ai_key && (browserKey || me.ai_shared_prov) && <button className="wba-kch" disabled={busy} onClick={removeKey} title="Remove the WhatsApp-only key — WhatsApp then uses your Integrations key">Use Integrations key</button>}</span>
          </> : <>
            {browserKey && !me.ai_platform && !qk && <button className="wbz-btn wa sm wba-bk" disabled={busy} title={"Use my " + (PNAME[browserKey.p] || "AI") + " key from Integrations"} onClick={async () => { if (me.ai_key) await removeKey(); await useBrowserKey(); }}>Use my {PNAME[browserKey.p] || "AI"} key</button>}
            <span className="wba-keyin"><input type="password" value={qk} onChange={(e) => setQk(e.target.value)} placeholder={browserKey && !me.ai_platform ? "or paste any AI key" : "Paste any AI key — Gemini, OpenAI, Claude…"} autoComplete="off" />{qkP && <em className="wba-det">{PNAME[qkP]}</em>}<button className="wbz-btn wa sm" disabled={qk.trim().length < 20 || busy} onClick={quickKey}>{busy ? "Checking…" : "Save"}</button></span>
            {editKey ? <button className="wba-kch" onClick={() => { setEditKey(false); setQk(""); }}>Cancel</button> : !browserKey && <a className="wba-get" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Free key ↗</a>}
          </>}
        </div>
        <div className={"wba-bs" + (a.on ? " ok" : "")}><em>{a.on ? "✓" : "2"}</em><div className="wba-bt"><b>Reply automatically</b><small>{a.on ? "On — every chat" : "Off"}</small></div><Switch on={!!a.on} onClick={quickOn} /></div>
        <div className="wba-bs t"><em>3</em><div className="wba-bt"><b>Test it</b><small>Phone on the right →</small></div></div>
        <div className="wba-br">
          <button className="wbz-btn ghost sm" disabled={!dirty || busy} onClick={cancel}>Cancel</button>
          <button className="wbz-btn wa sm" disabled={!dirty || busy} onClick={save}>{busy ? "Saving…" : dirty ? "Save changes" : "Saved ✓"}</button>
        </div>
      </div>

      <div className="wba-col one">
        <div className="wbz-card"><h4><i className="wba-n">1</i>Your business</h4>
          <div className="wbz-cols2"><label className="wbz-f"><span>Agent name</span><input value={a.name} onChange={(e) => up({ name: e.target.value })} placeholder="Sunny" /></label><label className="wbz-f"><span>Business name</span><input value={a.biz} onChange={(e) => up({ biz: e.target.value })} placeholder="SDC Business" /></label></div>
          <label className="wbz-f"><span>What should it know? <em>(products, prices, timings, address)</em></span><textarea rows={5} value={a.about} onChange={(e) => up({ about: e.target.value })} placeholder={"What you sell + prices: Landing page builder ₹999/month…\nTimings: Mon–Sat 10 AM – 7 PM\nAddress / city: Shimla, Himachal Pradesh"} /></label>
        </div>
        <div className="wbz-card"><h4><i className="wba-n">2</i>What it does</h4>

          <div className="wba-tgs">{Tg("new_on", "Reply to every new chat", "New customers get replies until a person takes over.")}
          {Tg("collect", "Ask name, need & email", "Saved on the chat — add it to Leads CRM with one click.")}
          {Tg("score", "Mark Hot / Warm / Cold", "After every reply the AI rates the chat.")}</div>
          <AutoFu a={a} up={up} tpls={tpls} />
          <div className="wba-links"><span className="wba-lh">Links it can send <em>(it picks the right one)</em></span>
            <div className="wba-lrow"><i>📅</i><b>Book a call</b><input value={a.demo} onChange={(e) => up({ demo: e.target.value })} placeholder="https://calendly.com/you" /></div>
            {links.map((x, i) => <div key={i} className="wba-lrow"><i>{x.i || "🔗"}</i><input className="lbl" value={x.l} onChange={(e) => setLinks(links.map((y, j) => (j === i ? { ...y, l: e.target.value } : y)))} placeholder="Name" /><input value={x.u} onChange={(e) => setLinks(links.map((y, j) => (j === i ? { ...y, u: e.target.value.trim() } : y)))} placeholder={LPH[x.l] || "https://…"} /><LinkUp onUrl={(u) => setLinks(links.map((y, j) => (j === i ? { ...y, u } : y)))} /><button className="wbt-x" onClick={() => setLinks(links.filter((_, j) => j !== i))} aria-label="Remove"><XI /></button></div>)}
            {links.length < 7 && <div className="wba-ladd">{[["📝", "Form to fill"], ["💳", "Payment"], ["📄", "Brochure"], ["📍", "Location"], ["🔗", "Other"]].filter(([, l]) => !links.some((x) => x.l === l)).map(([ic, l]) => <button key={l} onClick={() => setLinks([...links, { i: ic, l: l === "Other" ? "" : l, u: "" }])}>+ {ic} {l}</button>)}</div>}
          </div>
          <div className="wbz-cols2"><label className="wbz-f"><span>Tone</span><select value={a.tone} onChange={(e) => up({ tone: e.target.value })}>{TONES.map((x) => <option key={x}>{x}</option>)}</select></label>
            <label className="wbz-f"><span>Language</span><select value={a.lang} onChange={(e) => up({ lang: e.target.value })}>{LANG.map((x) => <option key={x}>{x}</option>)}</select></label></div>
        </div>
        <div className="wbz-card"><div className="wba-h"><h4><i className="wba-n">3</i>Questions & answers</h4><span className="wba-hb"><button className="wba-learn" disabled={learn === "…"} onClick={doLearn} title="The AI reads how your team answered customers and suggests new questions & answers">{learn === "…" ? "Reading your chats…" : "✨ Learn from my chats"}</button><button className="wba-link" onClick={() => setFaqs([...faqs, { q: "", a: "" }])}>＋ Add question</button></span></div>
          {Array.isArray(learn) && <div className="wba-sug"><div className="wba-sug-h"><b>Suggested from your chats</b><small>Check each answer, then add it. Nothing is used until you add it and save.</small>{learn.length > 1 && <button onClick={() => { setFaqs([...faqs, ...learn]); setLearn(null); }}>Add all {learn.length}</button>}<button className="x" onClick={() => setLearn(null)}>✕</button></div>
            {learn.length ? learn.map((x, k) => <div key={k} className="wba-sug-r"><span><b>{x.q}</b><small>{x.a}</small></span><button onClick={() => { setFaqs([...faqs, x]); setLearn(learn.filter((_, j) => j !== k)); }}>＋ Add</button></div>) : <p className="wbz-sub">Nothing new found — your team needs to answer a few customers by hand first.</p>}</div>}
          {typeof learn === "string" && learn !== "…" && <p className="wbz-sub warn">{learn}</p>}
          <div className="wba-faqs">{faqs.map((f, i) => <div key={i} className="wba-faq">
            <input value={f.q} onChange={(e) => { const l = [...faqs]; l[i] = { ...f, q: e.target.value }; setFaqs(l); }} placeholder="Question, e.g. What is the price?" />
            <textarea rows={2} value={f.a} onChange={(e) => { const l = [...faqs]; l[i] = { ...f, a: e.target.value }; setFaqs(l); }} placeholder="Answer, e.g. Plans start at ₹999/month, with a 7-day free trial." />
            <button className="wbt-x" onClick={() => setFaqs(faqs.filter((_, j) => j !== i))} aria-label="Remove"><XI /></button></div>)}
            {!faqs.length && <button className="wba-empty" onClick={() => setFaqs([{ q: "What is the price?", a: "" }, { q: "What are your timings?", a: "" }])}>＋ Add your first questions</button>}</div>
        </div>
        <div className="wbz-card"><h4><i className="wba-n">4</i>Hand over to you</h4>
          <div className="wba-tgs">{Tg("h_ask", "They ask for a person", "\"talk to someone\", \"call me\", \"इंसान से बात\"…")}
          {Tg("h_complain", "They complain", "\"refund\", \"not working\", \"शिकायत\"…")}</div>
          <label className="wbz-f"><span>It says</span><input value={a.h_msg} onChange={(e) => up({ h_msg: e.target.value })} /></label>
          {/* v253: phone alerts in one simple line (templates & test moved out — they work by themselves) */}
          <label className="wba-tg"><Switch on={!!al.on} onClick={() => { upA({ on: !al.on, lead: true, hot: true, hand: true }); if (!al.on && me.connected && !tpls.some((t) => t.name === "crecapo_alert")) makeAlertTpl(); }} /><span><b>Also message me on WhatsApp</b><small>New lead, hot chat or "talk to a person" → a short alert on your phone.</small></span></label>
          {al.on && <label className="wbz-f"><span>Your WhatsApp number</span><input value={al.to} onChange={(e) => upA({ to: e.target.value })} placeholder="98765 43210" /></label>}
        </div>
        <div className="wbz-card">
          <button className="wbn-acc-h" onClick={() => setAdv(!adv)}><h4>⚙️ Advanced <em className="wbz-sub" style={{ margin: 0 }}>prompt, AI model, memory</em></h4><span>{adv ? "–" : "+"}</span></button>
          {adv && <div style={{ marginTop: 12 }}>
            <div className="wba-h"><b style={{ fontSize: 13 }}>System prompt</b><button className="wba-link" onClick={() => up({ prompt: DEFAULT_PROMPT })}>↺ Reset</button></div>
            <textarea ref={pr} className="wba-prompt" rows={7} value={a.prompt} onChange={(e) => up({ prompt: e.target.value })} />
            <div className="wba-vars"><small>Insert:</small>{["{{agent_name}}", "{{business_name}}", "{{customer_name}}"].map((v) => <button key={v} onClick={() => ins(v)}>{v}</button>)}</div>
            <div className="wbz-cols2" style={{ marginTop: 12 }}>
              <label className="wbz-f"><span>AI provider</span><select value={a.provider} onChange={(e) => up({ provider: e.target.value, model: "" })}>{PROV.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
              <label className="wbz-f"><span>Memory (messages)</span><input type="number" min="5" max="40" value={a.memory} onChange={(e) => up({ memory: +e.target.value })} /></label>
            </div>
            {!a.provider && !me.ai_platform && <p className="wbz-sub warn">No Crecapo AI key on the server yet — choose a provider and add your key.</p>}
            {a.provider && <div className="wbz-cols2"><label className="wbz-f"><span>Model</span><input value={a.model} onChange={(e) => up({ model: e.target.value })} placeholder={MODELS[a.provider]} /></label>
              <label className="wbz-f"><span>API key</span><input type="password" value={key} onChange={(e) => { setKey(e.target.value); setDirty(true); }} placeholder={me.ai_key ? `Saved ••••${a.last4 || ""}` : "sk-… (saved encrypted)"} autoComplete="off" /></label></div>}
            <label className="wbz-f"><span>AI replies before handing over <em>(0 = no limit)</em></span><input type="number" min="0" max="50" value={a.h_after} onChange={(e) => up({ h_after: +e.target.value })} /></label>
          </div>}
        </div>
        {drip.on && <div className="wbz-card wba-old"><div className="wba-h"><h4>⏰ Old reminder (on)</h4><Switch on={!!drip.on} onClick={() => upD({ on: !drip.on, steps: steps.length ? steps : [{ d: 5, tpl: "", lang: "en", vars: [] }, { d: 10, tpl: "", lang: "en", vars: [] }, { d: 13, tpl: "", lang: "en", vars: [] }, { d: 16, tpl: "", lang: "en", vars: [] }] })} /></div>
          <p className="wbz-sub">Follow-ups now live in <b>Follow-ups → Plans</b> (easier, with times). Turn this old one off when your plan is ready.</p>
          {drip.on && <>
            <label className="wbz-f"><span>Who gets them</span><select value={drip.who} onChange={(e) => upD({ who: e.target.value })}><option value="all">Every chat</option><option value="leads">Only leads (Hot / Warm or details collected)</option><option value="manual">Only chats where I press "Start follow-ups"</option></select></label>
            <div className="wba-steps">{steps.map((st, i) => <StepRow key={i} st={st} i={i} tpls={approved} onChange={(o) => setSteps(steps.map((x, j) => (j === i ? { ...x, ...o } : x)))} onDel={() => setSteps(steps.filter((_, j) => j !== i))} />)}</div>
            {steps.length < 8 && <button className="wba-link" onClick={() => setSteps([...steps, { d: (steps.length ? +steps[steps.length - 1].d : 0) + 3, tpl: "", lang: "en", vars: [] }])}>＋ Add a step</button>}
            {!approved.length && <p className="wbz-sub warn">No approved templates yet — make them in <b>Templates</b> (e.g. "Hi {"{{1}}"}, just checking in…"). Meta approves them in a few minutes.</p>}
            <p className="wbz-sub">Never sent to chats that opted out, are marked done, or were stopped in the Inbox.</p>
          </>}
        </div>}
      </div>

      <div className="wba-test">
        <div className="wba-h"><b>Try it</b><button className="wba-link" onClick={() => { setChat([]); setTerr(""); }}>↺ Reset</button></div>
        <small className="wbz-sub">Chat as a customer — uses your unsaved changes. Nothing is sent.</small>
        <WaPhone ref={box} name={a.biz || "Business"} input={<div className="wba-ph-in"><input value={inp} onChange={(e) => setInp(e.target.value)} onKeyDown={(e) => e.key === "Enter" && test()} placeholder="Message as the customer" /><button onClick={test} disabled={thinking}>➤</button></div>}>
          {!chat.length && <p className="wba-hint">Type a message as the customer</p>}
          {chat.map((m, i) => <div key={i} className={"wbi-b " + (m.d === "out" ? "out" : "in")}>{m.tx && <p>{m.tx}</p>}{m.hand && <span className="wbi-tag">🙋 Handoff: {m.hand}</span>}{m.lead && <span className="wbi-tag ai">📋 Lead saved: {[m.lead.name, m.lead.email, m.lead.need].filter(Boolean).join(" · ")}</span>}{m.score && <span className={"wbi-temp " + m.score.t}>{TEMP[m.score.t]} · {m.score.why}</span>}</div>)}
          {thinking && <div className="wbi-b out typing"><p>typing…</p></div>}{terr && <div className="wbi-err">{terr}</div>}
        </WaPhone>
      </div>
    </div>
  );
}
