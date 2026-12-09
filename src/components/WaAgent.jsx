// v210 — AI agent for WhatsApp: who it is, what it knows, which AI it uses, memory, and when it hands the chat to a person.
import { useEffect, useRef, useState } from "react";
import { wb } from "./waKit.js";
import { Switch } from "./WaInbox.jsx";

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
    try { const r = await wb("ai_test", { ai: a, msgs: next }); setChat([...next, { d: "out", tx: r.reply, hand: r.handoff }]); } catch (e) { setTerr(e.message); }
    setThinking(false);
  };
  return (
    <div className="wba">
      <div className="wba-col">
        <div className="wbz-card"><h4>Agent</h4>
          <div className="wbz-cols2"><label className="wbz-f"><span>Agent name</span><input value={a.name} onChange={(e) => up({ name: e.target.value })} placeholder="Sunny" /></label><label className="wbz-f"><span>Business name</span><input value={a.biz} onChange={(e) => up({ biz: e.target.value })} placeholder="SDC Business" /></label></div>
          <label className="wbz-f"><span>About the business <em>(facts the AI may use)</em></span><textarea rows={5} value={a.about} onChange={(e) => up({ about: e.target.value })} placeholder={"Products: Landing page builder (₹999/month), WhatsApp automation…\nTimings: Mon–Sat 10 AM – 7 PM\nDemo link: https://crecapo.tech/demo\nOffice: Shimla, Himachal Pradesh"} /><small>The AI never invents prices or offers — put the real ones here.</small></label>
        </div>
        <div className="wbz-card"><div className="wba-h"><h4>System prompt</h4><button className="wba-link" onClick={() => up({ prompt: DEFAULT_PROMPT })}>↺ Reset to default</button></div>
          <p className="wbz-sub">The agent's identity, goal and rules.</p>
          <textarea ref={pr} className="wba-prompt" rows={11} value={a.prompt} onChange={(e) => up({ prompt: e.target.value })} />
          <div className="wba-vars"><small>Insert variable:</small>{["{{agent_name}}", "{{business_name}}", "{{customer_name}}"].map((v) => <button key={v} onClick={() => ins(v)}>{v}</button>)}</div>
        </div>
        <div className="wbz-card"><h4>Personality and language</h4>
          <div className="wbz-cols2"><label className="wbz-f"><span>Tone</span><select value={a.tone} onChange={(e) => up({ tone: e.target.value })}>{TONES.map((x) => <option key={x}>{x}</option>)}</select></label>
            <label className="wbz-f"><span>Reply language</span><select value={a.lang} onChange={(e) => up({ lang: e.target.value })}>{LANG.map((x) => <option key={x}>{x}</option>)}</select></label></div>
        </div>
      </div>
      <div className="wba-col mid">
        <div className="wbz-card"><h4>Status</h4>
          <label className="wba-tg"><Switch on={a.on} onClick={() => up({ on: !a.on })} /><span><b>{a.on ? "Active: replies to chats automatically" : "Off: no automatic replies"}</b><small>Works only in chats where AI is switched on (Inbox → AI Agent).</small></span></label>
          <label className="wba-tg"><Switch on={a.new_on} onClick={() => up({ new_on: !a.new_on })} /><span><b>Switch AI on for new chats</b><small>New customers get AI replies until a person takes over.</small></span></label>
        </div>
        <div className="wbz-card"><h4>Model</h4>
          <label className="wbz-f"><span>Provider</span><select value={a.provider} onChange={(e) => up({ provider: e.target.value, model: "" })}>{PROV.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>{!a.provider && <small>{me.ai_platform ? "Uses the Crecapo AI key on the server." : "No platform key on the server yet — choose a provider and add your key."}</small>}</label>
          {a.provider && <><label className="wbz-f"><span>Model</span><input value={a.model} onChange={(e) => up({ model: e.target.value })} placeholder={MODELS[a.provider]} /></label>
            <label className="wbz-f"><span>API key</span><input type="password" value={key} onChange={(e) => { setKey(e.target.value); setDirty(true); }} placeholder={me.ai_key ? `Saved ••••${a.last4 || ""} — paste to replace` : "sk-… (saved encrypted on the server)"} autoComplete="off" /><small>Saved encrypted on your server only — never shown again or put in pages.</small></label></>}
        </div>
        <div className="wbz-card"><h4>Memory</h4>
          <label className="wbz-f"><span>Recent messages to read</span><input type="number" min="5" max="40" value={a.memory} onChange={(e) => up({ memory: +e.target.value })} /><small>5 to 40 messages of this chat.</small></label>
        </div>
        <div className="wbz-card"><h4>Human handoff</h4>
          <label className="wba-tg"><Switch on={a.h_ask} onClick={() => up({ h_ask: !a.h_ask })} /><span><b>When the customer asks for a person</b><small>"talk to someone", "call me", "इंसान से बात"…</small></span></label>
          <label className="wba-tg"><Switch on={a.h_complain} onClick={() => up({ h_complain: !a.h_complain })} /><span><b>When the customer complains</b><small>"refund", "not working", "शिकायत"…</small></span></label>
          <label className="wbz-f"><span>AI replies before handoff</span><input type="number" min="0" max="50" value={a.h_after} onChange={(e) => up({ h_after: +e.target.value })} /><small>0 = no limit. After this many AI replies the chat goes to your team.</small></label>
          <label className="wbz-f"><span>Handoff message</span><textarea rows={2} value={a.h_msg} onChange={(e) => up({ h_msg: e.target.value })} /></label>
          <p className="wbz-sub">When a team member clicks <b>Take Over</b> in the Inbox, the AI stops in that chat until it's switched on again.</p>
        </div>
      </div>
      <div className="wba-test">
        <div className="wba-h"><b>Test chat</b><button className="wba-link" onClick={() => { setChat([]); setTerr(""); }}>↺ Reset</button></div>
        <small className="wbz-sub">Preview only — uses your unsaved changes. Nothing is sent on WhatsApp.</small>
        <div className="wba-phone"><div className="wba-notch" /><div className="wba-ph-h"><span>‹</span><i>{(a.name || "S")[0]}</i><div><b>{a.biz || "Business"} ✓</b><small>Business account</small></div></div>
          <div className="wba-ph-b" ref={box}><span className="wba-today">Today</span>{!chat.length && <p className="wba-hint">Type a message as the customer</p>}
            {chat.map((m, i) => <div key={i} className={"wbi-b " + (m.d === "out" ? "out" : "in")}><p>{m.tx}</p>{m.hand && <span className="wbi-tag">🙋 Handoff: {m.hand}</span>}</div>)}
            {thinking && <div className="wbi-b out typing"><p>typing…</p></div>}{terr && <div className="wbi-err">{terr}</div>}</div>
          <div className="wba-ph-in"><input value={inp} onChange={(e) => setInp(e.target.value)} onKeyDown={(e) => e.key === "Enter" && test()} placeholder="Message as the customer" /><button onClick={test} disabled={thinking}>➤</button></div></div>
      </div>
      <div className="wba-save"><span>{msg || (dirty ? "You have unsaved changes" : "")}</span><button className="wbz-btn ghost" disabled={!dirty || busy} onClick={() => { setA({ ...me.ai }); setKey(""); setDirty(false); }}>Cancel</button><button className="wbz-btn wa" disabled={!dirty || busy} onClick={save}>{busy ? "Saving…" : "Save changes"}</button></div>
    </div>
  );
}
