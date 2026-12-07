// LaunchBuilder v197 — formFromPage.js
// A form that came with a page (AI, imported, cloned) → a form in Dashboard → Forms (same fields, the page's colours),
// so its automations (email, WhatsApp, webhook, Google Sheet) run. Used by the editor and when a project is imported.
import { newField, uid, FORM_DEF } from "../lib.js";

const FTYPES = ["email", "tel", "number", "date", "time", "url", "textarea"];
export function formDefFrom(form, name) {
  const fields = [], seen = new Set(); let k = 0;
  const lbTxt = (lb) => { if (!lb) return ""; const c = lb.cloneNode(true); c.querySelectorAll("input,select,textarea,option,button").forEach((x) => x.remove()); return c.textContent; };
  const labelOf = (i) => { const l = (i.labels && i.labels[0] && lbTxt(i.labels[0])) || i.getAttribute("aria-label") || i.placeholder || (i.tagName === "SELECT" && i.options[0] && i.options[0].value === "" ? i.options[0].textContent : "") || i.name || ""; return l.replace(/\s+/g, " ").replace(/\*$/, "").trim(); };
  [...form.querySelectorAll("input,textarea,select")].forEach((i) => {
    const t = (i.getAttribute("type") || (i.tagName === "TEXTAREA" ? "textarea" : i.tagName === "SELECT" ? "select" : "text")).toLowerCase();
    if (/^(hidden|submit|button|reset|image|file|password)$/.test(t)) return;
    if (!i.name) i.setAttribute("name", "field" + (++k));
    if (seen.has(i.name)) return; seen.add(i.name);
    const group = t === "radio" || t === "checkbox" ? [...form.querySelectorAll(`input[name="${(window.CSS && CSS.escape ? CSS.escape(i.name) : i.name)}"]`)] : null;
    const type = t === "radio" ? "radio" : t === "checkbox" ? (group.length > 1 ? "checkboxes" : "consent") : i.tagName === "SELECT" ? "select" : FTYPES.includes(t) ? t : "text";
    const grpLabel = group && group.length > 1 ? ((i.closest("fieldset") && i.closest("fieldset").querySelector("legend")) || {}).textContent : "";
    const f = newField(type);
    f.label = (grpLabel || (group && group.length > 1 ? "" : labelOf(i)) || i.name).replace(/\s+/g, " ").trim().slice(0, 80) || "Field";
    f.name = i.name; f.required = !!i.required; f.placeholder = i.placeholder || "";
    f.options = type === "select" ? [...i.options].filter((o) => o.value !== "").map((o) => o.textContent.trim()) : group && group.length > 1 ? group.map((g) => labelOf(g) || g.value) : [];
    fields.push(f);
  });
  const btn = form.querySelector("button:not([type=button]),input[type=submit]");
  /* keep the page form's colours in the builder copy */
  const w = form.ownerDocument.defaultView, hx = (c) => { const m = String(c || "").match(/rgba?\(([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.]+))?/); return m && (m[4] === undefined || +m[4] > 0.5) ? "#" + [m[1], m[2], m[3]].map((v) => Math.round(+v).toString(16).padStart(2, "0")).join("") : ""; };
  const look = {}; try { const fs = w.getComputedStyle(form), bs = btn ? w.getComputedStyle(btn) : null, inp = form.querySelector("input,textarea,select"), is = inp ? w.getComputedStyle(inp) : null;
    if (bs && hx(bs.backgroundColor)) look.color = hx(bs.backgroundColor); if (hx(fs.backgroundColor)) look.cardBg = hx(fs.backgroundColor); if (hx(fs.color)) look.text = hx(fs.color);
    if (is) { if (hx(is.backgroundColor)) look.inputBg = hx(is.backgroundColor); if (hx(is.color)) look.inputText = hx(is.color); if (hx(is.borderTopColor)) look.inputBorder = hx(is.borderTopColor); }
    if (bs && hx(bs.color)) look.btn = { fg: hx(bs.color) };
    /* v195: a dark page form usually gets its colour from the box / section around it — use that for the card, and the page behind for the page */
    let n = form, card = "", page = ""; while (n && n.nodeType === 1) { const b = hx(w.getComputedStyle(n).backgroundColor); if (b) { if (!card) card = b; else if (!page && n !== form) page = b; } n = n.parentElement; }
    const bodyBg = hx(w.getComputedStyle(form.ownerDocument.body).backgroundColor) || hx(w.getComputedStyle(form.ownerDocument.documentElement).backgroundColor);
    if (card) look.cardBg = card; if (page || bodyBg) look.pageBg = page || bodyBg;
    const lb = form.querySelector("label"), ls = lb ? w.getComputedStyle(lb) : null, fx = {};
    if (ls && hx(ls.color)) { fx.labelColor = hx(ls.color); if (!look.text) look.text = hx(ls.color); if (ls.textTransform === "uppercase") fx.labelUpper = true; }
    const ph = form.querySelector("[placeholder]"); if (ph) { try { const pc = hx(w.getComputedStyle(ph, "::placeholder").color); if (pc) fx.placeholder = pc; } catch { /* */ } }
    if (is) { const r = parseFloat(is.borderTopLeftRadius); if (r >= 0) fx.inputRadius = Math.round(r); }
    if (bs) { const r = parseFloat(bs.borderTopLeftRadius); if (r >= 0) fx.btnRadius = Math.round(Math.min(40, r)); if (/gradient/.test(bs.backgroundImage)) { const cs2 = bs.backgroundImage.match(/rgba?\([^)]*\)|#[0-9a-f]{3,6}/gi) || []; if (cs2.length > 1) look.btn = { ...(look.btn || {}), bg: hx(cs2[0]) || cs2[0], grad: hx(cs2[cs2.length - 1]) || cs2[cs2.length - 1] }; } }
    const fst = w.getComputedStyle(form); const fam = (fst.fontFamily || "").split(",")[0].replace(/["']/g, "").trim(); if (fam) look.font = ["Inter", "Poppins", "DM Sans", "Montserrat", "Lora", "Playfair Display"].includes(fam) ? fam : "";
    look.fx = fx; look.style = "card"; look.shadow = false; } catch { /* keep the defaults */ }
  return { id: "f" + uid(), name, template: "page", fields, settings: { ...FORM_DEF, ...look, title: name, submit: btn ? (btn.value || btn.textContent || "Submit").trim().slice(0, 40) : "Submit", success: form.getAttribute("data-lb-success") || FORM_DEF.success }, fromPage: true, created: Date.now(), updated: Date.now() };
}

/* should this <form> become a lead form? (not a search box, not a builder form, not opted out) */
export const adoptable = (f) => !f.hasAttribute("data-lb-form-id") && !f.closest("[data-lb-formbox]") && !f.hasAttribute("data-lb-noleads") && f.getAttribute("role") !== "search" && !/search/i.test((f.getAttribute("action") || "") + " " + (f.className || "") + " " + (f.id || ""))
  && [...f.querySelectorAll("input,textarea,select")].filter((i) => !/^(hidden|submit|button|reset|image|search|password|file)$/i.test(i.type || "")).length >= 1;
/* read every adoptable form of a page (rendered off-screen so the real colours can be read) and link them.
   Returns { html, defs } — html has data-lb-form-id on each linked form. */
export function adoptPageForms(html, baseName) {
  return new Promise((res) => {
    if (!/<form[\s>]/i.test(html || "")) { res({ html, defs: [] }); return; }
    const fr = document.createElement("iframe"); fr.setAttribute("sandbox", "allow-same-origin"); fr.style.cssText = "position:fixed;left:-10000px;top:0;width:1200px;height:900px;opacity:0;pointer-events:none";
    let done = false;
    const finish = () => { if (done) return; done = true;
      try {
        const live = fr.contentDocument, pd = new DOMParser().parseFromString(html, "text/html"), lf = [...live.querySelectorAll("form")], pf = [...pd.querySelectorAll("form")], defs = [];
        lf.forEach((f, k) => { const g = pf[k]; if (!g || !adoptable(f)) return;
          const sec = f.closest("section,header,footer,div[id]"), h = sec && sec.querySelector("h1,h2,h3"), title = h ? h.textContent.replace(/\s+/g, " ").trim().slice(0, 40) : "";
          const name = (baseName || "Website") + (title ? " — " + title : lf.length > 1 ? " · form " + (k + 1) : " form");
          const d = formDefFrom(f, name); if (!d.fields.length) return;
          const li = [...f.querySelectorAll("input,textarea,select")], gi = [...g.querySelectorAll("input,textarea,select")];
          li.forEach((x, j) => { if (gi[j] && x.name && !gi[j].getAttribute("name")) gi[j].setAttribute("name", x.name); });
          g.setAttribute("data-lb-form", name); g.setAttribute("data-lb-form-id", d.id); g.removeAttribute("data-lb-noleads");
          defs.push(d); });
        const dt = /^\s*<!doctype/i.test(html) ? "<!DOCTYPE html>\n" : "";
        res({ html: defs.length ? dt + pd.documentElement.outerHTML : html, defs });
      } catch { res({ html, defs: [] }); }
      fr.remove(); };
    fr.onload = () => setTimeout(finish, 300); setTimeout(finish, 6000);
    document.body.appendChild(fr); fr.srcdoc = html;
  });
}
