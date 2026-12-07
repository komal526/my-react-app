// LaunchBuilder v192 — JourneyTest.jsx
// "Test the journey": three phones side by side — 1) the visitor sees the form, 2) fills it in, 3) presses the button and
// sees the thank-you. Step 3 sends a REAL test entry (marked TEST) through the same pipeline as the live site, so you can
// see that Leads, Google Sheet, webhook, email and WhatsApp automations really work.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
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
/* html = the page (or form page) · formIndex = which <form> on it · form = the saved form (for its settings) · email = owner */
export default function JourneyTest({ html, formIndex = 0, form, email: email0, title = "Form", onClose }) {
  const email = email0 || (form && (findForm(form.id) || {}).email) || (() => { try { return JSON.parse(localStorage.getItem("lb_session") || "{}").email || ""; } catch { return ""; } })();
  const [doc, setDoc] = useState(""), [step, setStep] = useState("ready"), [res, setRes] = useState(null), [thanks, setThanks] = useState("");
  const f1 = useRef(), f2 = useRef(), f3 = useRef(), t0 = useRef(0);
  const integ = (() => { try { return loadInteg(email) || {}; } catch { return {}; } })();
  useEffect(() => { let gone = false;
    finalize(html, { mode: "blob", preview: true, live: true, page: "test", leadUrl: (integ.server && integ.server.url) || defaultServerUrl(), site: "" }).then((r) => !gone && setDoc(r.html));
    return () => { gone = true; }; }, []); // eslint-disable-line react-hooks/exhaustive-deps   (the page is taken once, when the test opens)
  useEffect(() => { const k = (e) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  const formIn = (ifr) => { try { const d = ifr.current.contentDocument; return d.querySelectorAll("form")[formIndex] || d.querySelector("form"); } catch { return null; } };
  const show = (ifr, fill) => { const fm = formIn(ifr); if (!fm) return; try { fm.scrollIntoView({ block: "center" }); } catch { /* */ } if (fill) fillSample(fm); };
  /* step 3: the entry comes back from the page → save it in Leads (marked TEST) and check the Google Sheet / webhook result */
  useEffect(() => {
    const f = async (e) => {
      if (!f3.current || e.source !== f3.current.contentWindow || !e.data) return;
      if (e.data.lb === "nav") { setThanks("Goes to “" + String(e.data.href).split("#")[0] + "” after sending (your thank-you page)."); return; }
      if (e.data.lb !== "lead") return;
      const lead = e.data.lead, s = (form && form.settings) || {};
      if (email) addLead(email, { ...lead, form: "🧪 TEST · " + (lead.form || (form && form.name) || "Form"), test: true, projectId: "", projectName: "Journey test", page: "test", source: "test" });
      setStep("sent"); setTimeout(() => { const fm = formIn(f3); if (fm) try { (fm.parentNode.querySelector(".lbw-ok") || fm).scrollIntoView({ block: "center" }); } catch { /* */ } }, 300);
      const out = { lead: true, formId: lead.formId, sheet: null, hook: null, wa: !!(s.wa && s.wa.enabled), mail: !!(s.email && s.email.enabled) };
      setRes({ ...out, checking: true });
      let h = null; for (let i = 0; i < 6; i++) { await new Promise((r) => setTimeout(r, 1500)); try { h = (await hooksGet()).hooks; } catch { h = null; } if (h && h.last && h.last.t * 1000 >= t0.current - 2000) break; }
      const own = h && h.maps && lead.formId && h.maps[lead.formId] && h.maps[lead.formId].sid, any = h && (h.sid || own);
      const fresh = h && h.last && h.last.t * 1000 >= t0.current - 2000;
      setRes({ ...out, checking: false, sheet: !any ? "off" : fresh ? (h.last.code === 200 || !h.last.err ? "ok" : "err:" + h.last.err) : "wait", sheetName: h && (own ? h.maps[lead.formId].title || h.maps[lead.formId].name : h.title) });
    };
    window.addEventListener("message", f); return () => window.removeEventListener("message", f);
  }, [email, form]); // eslint-disable-line react-hooks/exhaustive-deps
  const run = () => { const fm = formIn(f3); if (!fm) return; fillSample(fm); t0.current = Date.now(); setStep("sending"); setRes(null); setThanks("");
    const b = fm.querySelector("[type=submit]") || fm.querySelector("button"); try { if (b) b.click(); else if (fm.requestSubmit) fm.requestSubmit(); } catch { /* */ }
    setTimeout(() => setStep((s) => (s === "sending" ? "stuck" : s)), 6000); };
  const again = () => { setStep("ready"); setRes(null); setThanks(""); try { f3.current.srcdoc = doc + " "; } catch { /* */ } };
  const P = (n, t, sub, r, fill, children) => <figure className="jt-ph"><figcaption><b>{n}</b><span>{t}<small>{sub}</small></span></figcaption>
    <div className="jt-fr">{doc ? <iframe ref={r} title={t} srcDoc={doc} sandbox={SB} onLoad={() => setTimeout(() => show(r, fill), 350)} /> : <span className="pub-spin" />}{children}</div></figure>;
  return createPortal(<div className="jt-ov" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
    <div className="jt-box">
      <header><div><b>🧪 Test the journey · {title}</b><small>See it the way a visitor does. Step 3 sends one real test entry, marked TEST, through Leads and your automations.</small></div><button className="jt-x" onClick={onClose}>✕</button></header>
      <div className="jt-row">
        {P("1", "Visitor sees the form", "How it looks on a phone", f1, false)}
        <i className="jt-arr">→</i>
        {P("2", "Fills it in", "Sample details are typed in", f2, true)}
        <i className="jt-arr">→</i>
        {P("3", "Presses the button", "…and sees the thank-you", f3, true, <>
          {step === "ready" && <button className="jt-run" onClick={run}>▶ Send test entry</button>}
          {step === "sending" && <span className="jt-tag">Sending…</span>}</>)}
      </div>
      <div className="jt-res">
        {step === "ready" && <p className="mut">Press <b>▶ Send test entry</b> on phone 3.</p>}
        {step === "stuck" && <p className="jt-bad">⚠ Nothing was sent. The page's own script may be blocking the form, or a required field is empty. Check the form in the editor (Form &amp; leads → “Save submissions to Leads” must be on).</p>}
        {thanks && <p className="jt-ok">↪ {thanks}</p>}
        {res && <ul>
          <li className="ok">✓ Saved in <b>Leads</b> as “🧪 TEST · …”{res.formId ? "" : " — not linked to a saved form, so form automations can't run (save it in Forms first)"}</li>
          <li className={res.checking ? "wait" : res.sheet === "ok" ? "ok" : res.sheet === "off" ? "off" : res.sheet === "wait" ? "wait" : "bad"}>{res.checking ? "… Checking your Google Sheet" : res.sheet === "ok" ? <>✓ Row added to Google Sheet{res.sheetName ? <> “{res.sheetName}”</> : ""}</> : res.sheet === "off" ? "○ No Google Sheet connected (Integrations or the form's Advanced tab)" : res.sheet === "wait" ? "… The sheet hasn't answered yet — open it in a minute" : "⚠ Google Sheet: " + res.sheet.slice(4)}</li>
          {res.mail && <li className="ok">✓ Email automation started (check the inbox)</li>}
          {res.wa && <li className="ok">✓ WhatsApp message started (check the phone)</li>}
          <li className="mut">Delete the test entry in Leads when you're done.</li></ul>}
        {(step === "sent" || step === "stuck") && <button className="jt-again" onClick={again}>↺ Test again</button>}
      </div>
    </div></div>, document.body);
}
