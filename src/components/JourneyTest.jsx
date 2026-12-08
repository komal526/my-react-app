// LaunchBuilder v195 — JourneyTest.jsx
// "Test this form": one real phone on the left, three simple steps on the right — 1) see it, 2) fill it in, 3) send it.
// Sending makes ONE real test entry (marked TEST) that goes exactly where real entries go, and the panel shows where it arrived:
// Leads, Google Sheet, email and WhatsApp.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { layoutWidth } from "./Rail.jsx";
import { finalize } from "./tools.js";
import { addLead, loadInteg, defaultServerUrl, hooksGet, findForm } from "../lib.js";

/* sample answers for a test entry */
const SAMPLE_V = (el) => { const n = ((el.name || "") + " " + (el.placeholder || "") + " " + (el.type || "")).toLowerCase();
  if (el.type === "email" || /mail/.test(n)) return "test@example.com"; if (el.type === "tel" || /phone|whats|mobile/.test(n)) return "9876543210";
  if (el.type === "number") return "1"; if (el.type === "date") return new Date(Date.now() + 864e5).toISOString().slice(0, 10); if (el.type === "time") return "11:00"; if (el.type === "url" || /website|url/.test(n)) return "https://example.com";
  if (/name/.test(n)) return "Test Lead"; if (/city|location|place/.test(n)) return "Mohali"; return el.tagName === "TEXTAREA" ? "This is a test entry from LaunchBuilder." : "Test"; };
export function fillSample(root) {
  root.querySelectorAll("input,textarea,select").forEach((el) => { if (/^(hidden|submit|button|file|password)$/.test(el.type) || el.hasAttribute("data-lb-cc")) return;
    const doc = el.ownerDocument;
    if (el.tagName === "SELECT") { const o = [...el.options].find((x) => x.value && !x.disabled); if (o) el.value = o.value; }
    else if (el.type === "checkbox" || el.type === "radio") { if (el.required || !doc.querySelector(`[name="${el.name}"]:checked`)) el.checked = true; }
    else if (!el.value) el.value = SAMPLE_V(el);
    el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true })); });
}

const SB = "allow-same-origin allow-scripts allow-forms allow-popups allow-modals";
const PW = 390, PH = 780;
/* html = the page (or form page) · formIndex = which <form> on it · form = the saved form (for its settings) · email = owner */
export default function JourneyTest({ html, formIndex = 0, form, email: email0, title = "Form", onClose }) {
  const email = email0 || (form && (findForm(form.id) || {}).email) || (() => { try { return JSON.parse(localStorage.getItem("lb_session") || "{}").email || ""; } catch { return ""; } })();
  const [doc, setDoc] = useState(""), [ver, setVer] = useState(0), [loaded, setLoaded] = useState(null), [filled, setFilled] = useState(false), [step, setStep] = useState("ready"), [res, setRes] = useState(null), [thanks, setThanks] = useState("");
  const [k, setK] = useState(0.8);
  const fr = useRef(), t0 = useRef(0), stage = useRef();
  const integ = (() => { try { return loadInteg(email) || {}; } catch { return {}; } })();
  const s0 = (form && form.settings) || {};
  const LW = layoutWidth(html) || PW;   /* v202: laid out like a real phone would (the page's own viewport tag) */
  useEffect(() => { let gone = false;
    finalize(html, { mode: "blob", preview: true, live: true, phone: true, page: "test", leadUrl: (integ.server && integ.server.url) || defaultServerUrl(), site: "" }).then((r) => !gone && setDoc(r.html));
    return () => { gone = true; }; }, []); // eslint-disable-line react-hooks/exhaustive-deps   (the page is taken once, when the test opens)
  useEffect(() => { const k2 = (e) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k2); return () => window.removeEventListener("keydown", k2); }, [onClose]);
  /* the phone fits the window height */
  useEffect(() => { const fit = () => { const h = stage.current ? stage.current.clientHeight - 40 : 600; setK(Math.max(0.5, Math.min(1, h / (PH + 24)))); }; fit(); window.addEventListener("resize", fit); return () => window.removeEventListener("resize", fit); }, []);
  const formIn = () => { try { const d = fr.current.contentDocument; return d.querySelectorAll("form")[formIndex] || d.querySelector("form"); } catch { return null; } };
  const onLoad = () => setTimeout(() => { const fm = formIn(); setLoaded(!!fm); if (fm) { try { fm.scrollIntoView({ block: "center" }); } catch { /* */ } } }, 350);
  const fill = () => { const fm = formIn(); if (!fm) return; fillSample(fm); setFilled(true); try { fm.scrollIntoView({ block: "center", behavior: "smooth" }); } catch { /* */ } };
  /* the entry comes back from the page → save it in Leads (marked TEST) and check the Google Sheet / webhook result */
  useEffect(() => {
    const f = async (e) => {
      if (!fr.current || e.source !== fr.current.contentWindow || !e.data) return;
      if (e.data.lb === "nav") { setThanks("After sending, the visitor goes to “" + String(e.data.href).split("#")[0] + "”."); return; }
      if (e.data.lb !== "lead") return;
      const lead = e.data.lead, s = s0;
      /* v199: test entries get a place too — the phone's exact location if you allowed it, otherwise your internet's state */
      let geo = lead.geo || null;
      if (!geo || (!geo.region && !geo.city)) { try { const g = await (await fetch(defaultServerUrl() + "?action=geo_me", { cache: "no-store" })).json(); if (g && g.geo) geo = { ...g.geo, src: "ip" }; } catch { /* offline */ } }
      if (email) addLead(email, { ...lead, ...(geo ? { geo } : {}), form: "🧪 TEST · " + (lead.form || (form && form.name) || "Form"), test: true, projectId: "", projectName: "Form test", page: "test", source: "test" });
      setStep("sent"); setTimeout(() => { const fm = formIn(); if (fm) try { (fm.parentNode.querySelector(".lbw-ok") || fm).scrollIntoView({ block: "center", behavior: "smooth" }); } catch { /* */ } }, 300);
      const out = { formId: lead.formId, wa: !!(s.wa && s.wa.enabled), mail: !!(s.email && s.email.enabled) };
      setRes({ ...out, checking: true });
      let h = null; for (let i = 0; i < 6; i++) { await new Promise((r) => setTimeout(r, 1500)); try { h = (await hooksGet()).hooks; } catch { h = null; } if (h && h.last && h.last.t * 1000 >= t0.current - 2000) break; }
      const own = h && h.maps && lead.formId && h.maps[lead.formId] && h.maps[lead.formId].sid, any = h && (h.sid || own);
      const fresh = h && h.last && h.last.t * 1000 >= t0.current - 2000;
      setRes({ ...out, checking: false, sheet: !any ? "off" : fresh ? (h.last.code === 200 || !h.last.err ? "ok" : "err:" + h.last.err) : "wait", sheetName: h && (own ? h.maps[lead.formId].title || h.maps[lead.formId].name : h.title) });
    };
    window.addEventListener("message", f); return () => window.removeEventListener("message", f);
  }, [email, form]); // eslint-disable-line react-hooks/exhaustive-deps
  const send = () => { const fm = formIn(); if (!fm) return; fillSample(fm); setFilled(true); t0.current = Date.now(); setStep("sending"); setRes(null); setThanks("");
    const b = fm.querySelector("[type=submit]") || fm.querySelector("button"); try { if (b) b.click(); else if (fm.requestSubmit) fm.requestSubmit(); } catch { /* */ }
    setTimeout(() => setStep((x) => (x === "sending" ? "stuck" : x)), 7000); };
  const again = () => { setStep("ready"); setRes(null); setThanks(""); setFilled(false); setLoaded(null); setVer((v) => v + 1); };
  const st1 = loaded === null ? "now" : loaded ? "done" : "bad", st2 = filled ? "done" : loaded ? "now" : "todo", st3 = step === "sent" ? "done" : step === "stuck" ? "bad" : filled || step === "sending" ? "now" : "todo";
  const Dot = ({ st, n }) => <span className={"jt-dot " + st}>{st === "done" ? "✓" : st === "bad" ? "!" : n}</span>;
  const sheetRow = !res ? null : res.checking ? ["wait", "📊", "Google Sheet", "Checking…"] : res.sheet === "ok" ? ["ok", "📊", "Google Sheet", "Row added" + (res.sheetName ? " to “" + res.sheetName + "”" : "")] : res.sheet === "off" ? ["off", "📊", "Google Sheet", "Not connected (form → Advanced → Google Sheet)"] : res.sheet === "wait" ? ["wait", "📊", "Google Sheet", "No answer yet — open the sheet in a minute"] : ["bad", "📊", "Google Sheet", res.sheet.slice(4)];
  return createPortal(<div className="jt-ov" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
    <div className="jt-box">
      <header><span className="jt-ic">🧪</span><div><b>Test this form</b><small>{title} · try it exactly like a visitor on a phone</small></div><button className="jt-x" onClick={onClose} title="Close (Esc)">✕</button></header>
      <div className="jt-main">
        <div className="jt-stage" ref={stage}>
          <div className="jt-phone" style={{ width: PW * k + 20, height: PH * k + 20 }}>
            <span className="jt-notch" />
            <div className="jt-screen" style={{ width: PW * k, height: PH * k }}>{doc ? <iframe key={ver} ref={fr} title="Form test" srcDoc={doc} sandbox={SB} onLoad={onLoad} style={{ width: LW, height: PH * LW / PW, transform: `scale(${k * PW / LW})` }} /> : <span className="pub-spin" />}</div>
          </div>
          <small className="jt-hint">You can also type in the phone yourself.</small>
        </div>
        <aside className="jt-steps">
          <div className={"jt-step " + st1}><Dot st={st1} n={1} /><div><b>See the form</b><p>{st1 === "bad" ? "No form was found on this page." : st1 === "done" ? "It opens on a phone — check it looks right." : "Opening it on a phone…"}</p></div></div>
          <div className={"jt-step " + st2}><Dot st={st2} n={2} /><div><b>Fill it in</b><p>Sample details are typed for you, or type your own in the phone.</p>
            {loaded && step === "ready" && <button className="jt-b2" onClick={fill}>{filled ? "↺ Fill again" : "✍️ Fill sample details"}</button>}</div></div>
          <div className={"jt-step " + st3}><Dot st={st3} n={3} /><div><b>Send it</b><p>{step === "sent" ? "Sent — the visitor sees your thank-you." : step === "stuck" ? "Nothing was sent. A required field may be empty, or the page's own code blocks the form." : "One real test entry is sent, marked TEST."}</p>
            {loaded && (step === "ready" || step === "stuck") && <button className="jt-send" onClick={send}>Send test entry <span>➤</span></button>}
            {step === "sending" && <span className="jt-sending"><span className="pub-spin" /> Sending…</span>}</div></div>
          {thanks && <p className="jt-thx">↪ {thanks}</p>}
          {res && <div className="jt-where"><h4>Where it arrived</h4>
            <div className="jt-r ok"><span>📥</span><div><b>Leads</b><small>Saved as “🧪 TEST · {(form && form.name) || title}”{res.formId ? "" : " — this form isn't saved in Forms, so its automations can't run"}</small></div><i>✓</i></div>
            {sheetRow && <div className={"jt-r " + sheetRow[0]}><span>{sheetRow[1]}</span><div><b>{sheetRow[2]}</b><small>{sheetRow[3]}</small></div><i>{sheetRow[0] === "ok" ? "✓" : sheetRow[0] === "bad" ? "!" : sheetRow[0] === "wait" ? "…" : "–"}</i></div>}
            <div className={"jt-r " + (res.mail ? "ok" : "off")}><span>✉️</span><div><b>Email</b><small>{res.mail ? "Automation started — check the inbox" : "Not turned on for this form"}</small></div><i>{res.mail ? "✓" : "–"}</i></div>
            <div className={"jt-r " + (res.wa ? "ok" : "off")}><span>💬</span><div><b>WhatsApp</b><small>{res.wa ? "Message started — check the phone" : "Not turned on for this form"}</small></div><i>{res.wa ? "✓" : "–"}</i></div>
            <p className="jt-del">Delete the test entry in Leads when you are done.</p></div>}
          <div className="jt-foot"><button className="jt-again" onClick={again}>↺ Start again</button><button className="jt-done" onClick={onClose}>Done</button></div>
        </aside>
      </div>
    </div></div>, document.body);
}
