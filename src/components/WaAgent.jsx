// v210 — AI agent for WhatsApp: who it is, what it knows, which AI it uses, memory, and when it hands the chat to a person.
import { useEffect, useRef, useState } from "react";
import { wb } from "./waKit.js";
import { Switch } from "./WaInbox.jsx";
import { WaPhone } from "./WaPhone.jsx";

const TONES = ["Friendly", "Professional", "Warm & caring", "Short & direct", "Enthusiastic sales"];
const LANG = ["Same as the customer", "English", "Hindi", "Hinglish (Hindi in English letters)", "Punjabi"];
const PROV = [["", "Crecapo AI (platform key)"], ["openai", "OpenAI (ChatGPT)"], ["claude", "Anthropic (Claude)"], ["gemini", "Google (Gemini)"], ["deepseek", "DeepSeek"]];
const MODELS = { openai: "gpt-4o-mini", claude: "claude-sonnet-5-5", gemini: "gemini-flash-latest", deepseek: "deepseek-chat" };
const DEFAULT_PROMPT = "You are {{agent_name}}, the friendly sales & support executive of {{business_name}}.\nWelcome customers, understand what they need, explain our products simply, collect their name and requirement, and offer a demo or a call with the team.\nNever say you are an AI or a bot.";

export default function WaAgent({ me, reloadMe }) {
  const [a, setA] = useState(() => ({ ...me.ai })), [key, setKey] = useState(""), [busy, setBusy] = useState(false), [msg, setMsg] = useState(""), [dirty, setDirty] = useState(false);
  const [chat, setChat] = useState([]), [inp, setInp] = useState(""), [thinking, setThinking] = useState(false), [terr, setTerr] = useState("");
  const pr = useRef(null), box = useRef(null);
  const up = (o) => { setA((x) => ({ ...x, ...o })); setDirty(true); };
  useEffect(() => { if (box.current) box.current.scrollTop = box.current.scrollHeight; }, [chat, thinking]);
  const save = async () => { setBusy(true); setMsg(""); try { const r = await wb("ai_save", { ai: a, key: key.trim() }); setA(r.ai); setKey(""); setDirty(false); await reloadMe(); setMsg("Saved ✓"); setTimeout(() => setMsg(""), 2500); } catch (e) { setMsg(e.message); } setBusy(false); };
  const ins = (v) => { const el = pr.current, s = el ? el.selectionStart : a.prompt.length; up({ prompt: a.prompt.slice(0, s) + v + a.prompt.slice(s) }); };
  const test = async () => {
    const t = inp.trim(); if (!t || thinking) return; const next = [...chat, { d: "in", tx: t }]; setChat(next); setInp(""); setThinking(true); setTerr("");
    try { const r = await wb("ai_test", { ai: a, msgs: next }); setChat([...next, { d: "out", tx: r.reply, hand: r.handoff, lead: r.lead }]); } catch (e) { setTerr(e.message); }
    setThinking(false);
  };
  const faqs = (() => { try { const x = JSON.parse(a.faqs || "[]"); return Array.isArray(x) ? x : []; } catch { return []; } })();
  const setFaqs = (l) => up({ faqs: JSON.stringify(l) });
  const [adv, setAdv] = useState(false);
  const Tg = (k, title, sub) => <label className="wba-tg" key={k}><Switch on={!!a[k]} onClick={() => up({ [k]: !a[k] })} /><span><b>{title}</b>{sub && <small>{sub}</small>}</span></label>;
  return (
    <div className="wba wba2">
      <div className="wba-top">
        <span className={"wba-dot" + (a.on ? " on" : "")} />
        <div><b>{a.name || "AI agent"} · {a.on ? "On" : "Off"}</b><small>{msg || (dirty ? "You have unsaved changes" : a.on ? "Replying automatically in chats where AI is switched on" : "Switch it on below, then Save")}</small></div>
        <button className="wbz-btn ghost sm" disabled={!dirty || busy} onClick={() => { setA({ ...me.ai }); setKey(""); setDirty(false); }}>Cancel</button><button className="wbz-btn wa sm" disabled={!dirty || busy} onClick={save}>{busy ? "Saving…" : "Save changes"}</button>
      </div>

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
            <button className="wbt-x" onClick={() => setFaqs(faqs.filter((_, j) => j !== i))} aria-label="Remove">×</button></div>)}
            {!faqs.length && <button className="wba-empty" onClick={() => setFaqs([{ q: "What is the price?", a: "" }, { q: "What are your timings?", a: "" }])}>＋ Add your first questions</button>}</div>
        </div>
      </div>

      <div className="wba-col mid">
        <div className="wbz-card"><h4><i className="wba-n">3</i>What should it do?</h4>
          {Tg("on", "Reply automatically", "In chats where AI is switched on (Inbox → AI Agent).")}
          {Tg("new_on", "Switch AI on for every new chat", "New customers get replies until a person takes over.")}
          {Tg("collect", "Collect name, need & email", "Saved on the chat — add it to Leads CRM with one click.")}
          <label className="wbz-f"><span>Demo / booking link <em>(shared when they're interested)</em></span><input value={a.demo} onChange={(e) => up({ demo: e.target.value })} placeholder="https://crecapo.tech/book" /></label>
          <div className="wbz-cols2"><label className="wbz-f"><span>Tone</span><select value={a.tone} onChange={(e) => up({ tone: e.target.value })}>{TONES.map((x) => <option key={x}>{x}</option>)}</select></label>
            <label className="wbz-f"><span>Language</span><select value={a.lang} onChange={(e) => up({ lang: e.target.value })}>{LANG.map((x) => <option key={x}>{x}</option>)}</select></label></div>
        </div>
        <div className="wbz-card"><h4><i className="wba-n">4</i>When to hand over to your team</h4>
          {Tg("h_ask", "Customer asks for a person", "\"talk to someone\", \"call me\", \"इंसान से बात\"…")}
          {Tg("h_complain", "Customer complains", "\"refund\", \"not working\", \"शिकायत\"…")}
          <label className="wbz-f"><span>Message when handing over</span><input value={a.h_msg} onChange={(e) => up({ h_msg: e.target.value })} /></label>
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

      <div className="wba-test">
        <div className="wba-h"><b>Try it</b><button className="wba-link" onClick={() => { setChat([]); setTerr(""); }}>↺ Reset</button></div>
        <small className="wbz-sub">Chat as a customer — uses your unsaved changes. Nothing is sent.</small>
        <WaPhone ref={box} name={a.biz || "Business"} input={<div className="wba-ph-in"><input value={inp} onChange={(e) => setInp(e.target.value)} onKeyDown={(e) => e.key === "Enter" && test()} placeholder="Message as the customer" /><button onClick={test} disabled={thinking}>➤</button></div>}>
          {!chat.length && <p className="wba-hint">Type a message as the customer</p>}
          {chat.map((m, i) => <div key={i} className={"wbi-b " + (m.d === "out" ? "out" : "in")}>{m.tx && <p>{m.tx}</p>}{m.hand && <span className="wbi-tag">🙋 Handoff: {m.hand}</span>}{m.lead && <span className="wbi-tag ai">📋 Lead saved: {[m.lead.name, m.lead.email, m.lead.need].filter(Boolean).join(" · ")}</span>}</div>)}
          {thinking && <div className="wbi-b out typing"><p>typing…</p></div>}{terr && <div className="wbi-err">{terr}</div>}
        </WaPhone>
      </div>
    </div>
  );
}
