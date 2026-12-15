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
  const save = async () => { setBusy(true); setMsg(""); try { const r = await wb("ai_save", { ai: a, aikey: key.trim() }); const r2 = await wb("auto_save", { drip, alert: al }); setA(r.ai); setDrip({ ...D0, ...r2.drip }); setAl({ ...A0, ...r2.alert }); setKey(""); setDirty(false); await reloadMe(); setMsg("Saved ✓"); setTimeout(() => setMsg(""), 2500); } catch (e) { setMsg(e.message); } setBusy(false); };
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
  const [adv, setAdv] = useState(false), [qk, setQk] = useState(""), [editKey, setEditKey] = useState(false);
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
  const quickKey = async () => { const k = qk.trim(); setBusy(true); try { const r = await wb("ai_save", { ai: { provider: keyProv(k), model: "" }, aikey: k }); setA((x) => ({ ...x, provider: r.ai.provider, model: "", last4: r.ai.last4 })); setQk(""); setEditKey(false); await reloadMe(); setMsg(a.on ? "Key works ✓ — the AI replies with it now" : "Key works ✓ — now switch the AI on"); } catch (e) { setMsg(e.message); } setBusy(false); };
  const Tg = (k, title, sub) => <label className="wba-tg" key={k}><Switch on={!!a[k]} onClick={() => up({ [k]: !a[k] })} /><span><b>{title}</b>{sub && <small>{sub}</small>}</span></label>;
  /* v249: the AI's last problem is shown once as a pop-up, not as red text */
  const [errT, setErrT] = useState("");
  useEffect(() => { if (me.ai_err && Date.now() / 1000 - me.ai_err.t < 86400 && !errSeen(me.ai_err.t)) setErrT("AI couldn't reply: " + me.ai_err.m); }, [me.ai_err]); // eslint-disable-line react-hooks/exhaustive-deps
  const okMsg = /✓|^Saved|^Removed/.test(msg || "");
  return (
    <div className="wba wba2">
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

      <ScoreStrip go={go} />
      <div className="wba-col">
        <div className="wbz-card"><h4><i className="wba-n">1</i>Who is your agent?</h4>
          <div className="wbz-cols2"><label className="wbz-f"><span>Agent name</span><input value={a.name} onChange={(e) => up({ name: e.target.value })} placeholder="Sunny" /></label><label className="wbz-f"><span>Business name</span><input value={a.biz} onChange={(e) => up({ biz: e.target.value })} placeholder="SDC Business" /></label></div>
          <label className="wbz-f"><span>About your business <em>(the AI only uses these facts)</em></span><textarea rows={5} value={a.about} onChange={(e) => up({ about: e.target.value })} placeholder={"What you sell + prices: Landing page builder ₹999/month…\nTimings: Mon–Sat 10 AM – 7 PM\nAddress / city: Shimla, Himachal Pradesh"} /></label>
        </div>
        <div className="wbz-card"><div className="wba-h"><h4><i className="wba-n">2</i>Common questions</h4><button className="wba-link" onClick={() => setFaqs([...faqs, { q: "", a: "" }])}>＋ Add question</button></div>
          <p className="wbz-sub">The AI answers these exactly. Add the questions customers ask most.</p>
          <div className="wba-faqs">{faqs.map((f, i) => <div key={i} className="wba-faq">
            <input value={f.q} onChange={(e) => { const l = [...faqs]; l[i] = { ...f, q: e.target.value }; setFaqs(l); }} placeholder="Question, e.g. What is the price?" />
            <textarea rows={2} value={f.a} onChange={(e) => { const l = [...faqs]; l[i] = { ...f, a: e.target.value }; setFaqs(l); }} placeholder="Answer, e.g. Plans start at ₹999/month, with a 7-day free trial." />
            <button className="wbt-x" onClick={() => setFaqs(faqs.filter((_, j) => j !== i))} aria-label="Remove"><XI /></button></div>)}
            {!faqs.length && <button className="wba-empty" onClick={() => setFaqs([{ q: "What is the price?", a: "" }, { q: "What are your timings?", a: "" }])}>＋ Add your first questions</button>}</div>
        </div>
        <div className="wbz-card"><div className="wba-h"><h4><i className="wba-n">5</i>Follow-up messages</h4><Switch on={!!drip.on} onClick={() => upD({ on: !drip.on, steps: steps.length ? steps : [{ d: 5, tpl: "", lang: "en", vars: [] }, { d: 10, tpl: "", lang: "en", vars: [] }, { d: 13, tpl: "", lang: "en", vars: [] }, { d: 16, tpl: "", lang: "en", vars: [] }] })} /></div>
          <p className="wbz-sub">When a customer stops replying, send a reminder after a few days — like a drip campaign. Days count from their <b>last message</b>; if they reply, the reminders start again from that reply. Uses approved templates (WhatsApp needs one after 24 hours).</p>
          {drip.on && <>
            <label className="wbz-f"><span>Who gets them</span><select value={drip.who} onChange={(e) => upD({ who: e.target.value })}><option value="all">Every chat</option><option value="leads">Only leads (Hot / Warm or details collected)</option><option value="manual">Only chats where I press "Start follow-ups"</option></select></label>
            <div className="wba-steps">{steps.map((st, i) => <StepRow key={i} st={st} i={i} tpls={approved} onChange={(o) => setSteps(steps.map((x, j) => (j === i ? { ...x, ...o } : x)))} onDel={() => setSteps(steps.filter((_, j) => j !== i))} />)}</div>
            {steps.length < 8 && <button className="wba-link" onClick={() => setSteps([...steps, { d: (steps.length ? +steps[steps.length - 1].d : 0) + 3, tpl: "", lang: "en", vars: [] }])}>＋ Add a step</button>}
            {!approved.length && <p className="wbz-sub warn">No approved templates yet — make them in <b>Templates</b> (e.g. "Hi {"{{1}}"}, just checking in…"). Meta approves them in a few minutes.</p>}
            <p className="wbz-sub">Never sent to chats that opted out, are marked done, or were stopped in the Inbox.</p>
          </>}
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
      </div>

      <div className="wba-col mid">
        <div className="wbz-card"><h4><i className="wba-n">3</i>What should it do?</h4>

          {Tg("new_on", "Switch AI on for every new chat", "New customers get replies until a person takes over.")}
          {Tg("collect", "Collect name, need & email", "Saved on the chat — add it to Leads CRM with one click.")}
          {Tg("score", "Mark leads Hot / Warm / Cold", "After every reply the AI rates the chat — see it in the Inbox and on the Dashboard.")}
          <label className="wbz-f"><span>Demo / booking link <em>(shared when they're interested)</em></span><input value={a.demo} onChange={(e) => up({ demo: e.target.value })} placeholder="https://crecapo.tech/book" /></label>
          <div className="wbz-cols2"><label className="wbz-f"><span>Tone</span><select value={a.tone} onChange={(e) => up({ tone: e.target.value })}>{TONES.map((x) => <option key={x}>{x}</option>)}</select></label>
            <label className="wbz-f"><span>Language</span><select value={a.lang} onChange={(e) => up({ lang: e.target.value })}>{LANG.map((x) => <option key={x}>{x}</option>)}</select></label></div>
        </div>
        <div className="wbz-card"><h4><i className="wba-n">4</i>When to hand over to your team</h4>
          {Tg("h_ask", "Customer asks for a person", "\"talk to someone\", \"call me\", \"इंसान से बात\"…")}
          {Tg("h_complain", "Customer complains", "\"refund\", \"not working\", \"शिकायत\"…")}
          <label className="wbz-f"><span>Message when handing over</span><input value={a.h_msg} onChange={(e) => up({ h_msg: e.target.value })} /></label>
        </div>
        <div className="wbz-card"><div className="wba-h"><h4><i className="wba-n">6</i>Alerts on your phone</h4><Switch on={!!al.on} onClick={() => upA({ on: !al.on })} /></div>
          <p className="wbz-sub">When a new lead comes in, a chat turns Hot, or a customer asks for a person, your business number sends a short WhatsApp to <b>your own phone</b> — so you never miss it.</p>
          {al.on && <>
            <label className="wbz-f"><span>Your WhatsApp number(s) <em>(comma between numbers)</em></span><input value={al.to} onChange={(e) => upA({ to: e.target.value })} placeholder="98765 43210" /></label>
            <div className="wba-chk">{[["lead", "📋 New lead (details collected)"], ["hot", "🔥 Chat becomes Hot"], ["hand", "🙋 Customer needs a person"], ["new", "💬 Every new chat"]].map(([k2, l]) => <label key={k2}><input type="checkbox" checked={!!al[k2]} onChange={() => upA({ [k2]: !al[k2] })} />{l}</label>)}</div>
            <label className="wbz-f"><span>Alert template <em>(needed when your phone hasn't messaged the business number in 24 h)</em></span>
              <select value={al.tpl ? al.tpl + "|" + al.lang : ""} onChange={(e) => { const [tpl, lang] = e.target.value.split("|"); upA({ tpl: tpl || "", lang: lang || "en" }); }}>
                <option value="">None — only inside the 24-hour window</option>
                {al.tpl && !tpls.some((t) => t.name === al.tpl) && <option value={al.tpl + "|" + al.lang}>{al.tpl}</option>}
                {tpls.filter((t) => t.status !== "REJECTED" && t.status !== "DELETED" && varCount(tplBody(t)) === 3).map((t) => <option key={t.id} value={t.name + "|" + t.lang}>{t.name} · {t.status === "APPROVED" ? "approved" : String(t.status).toLowerCase()}</option>)}
              </select></label>
            <div className="wba-albtns">{!tpls.some((t) => t.name === "crecapo_alert") && <button className="wbz-btn ghost sm" onClick={makeAlertTpl}>＋ Create the alert template</button>}<button className="wbz-btn wa sm" onClick={testAlert}>Send a test alert</button></div>
            <WaToast text={atMsg && !/…$/.test(atMsg) ? atMsg.replace(/^[⚠✓]\s*/, "") : ""} kind={atMsg && atMsg[0] === "⚠" ? "bad" : "ok"} ms={6000} onDone={() => setAtMsg("")} />{atMsg && /…$/.test(atMsg) && <p className="wbz-sub">{atMsg}</p>}
            <p className="wbz-sub">Tip: send "Hi" from your phone to your business number once a day — then alerts come as normal messages, free.</p>
          </>}
        </div>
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
