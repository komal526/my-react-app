// LaunchBuilder v190 — CanvasPanels.jsx
// Panels for the mobile Canvas Studio:
//   • page structure (Layers) — the page as sections → boxes → items, like the website editor
//   • the right-hand settings panel — every option for the selected item (fill, gradient, picture, video,
//     overlay, border, corners, shadow, blur, blend, typography, button hover, form style, animation …)
//   • the AI helper — create a page, add a section, or change the selected items / a section / the whole page
import { useEffect, useState } from "react";
import { Icon } from "./icons.jsx";
import { askAI } from "../lib.js";

/* ============================== helpers ============================== */
const plain = (h) => String(h || "").replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const hex6 = (c) => (/^#[0-9a-f]{6}$/i.test(c || "") ? c : /^#[0-9a-f]{3}$/i.test(c || "") ? "#" + c.slice(1).split("").map((x) => x + x).join("") : (() => { const m = String(c || "").match(/rgba?\(([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)/); return m ? "#" + [m[1], m[2], m[3]].map((v) => Math.round(+v).toString(16).padStart(2, "0")).join("") : "#111827"; })());
const alphaOf = (c) => { const m = String(c || "").match(/rgba\([^)]*[ ,/]([\d.]+)\s*\)$/); return m ? +m[1] : c ? 1 : 0; };
const rgba = (hex, a) => { const h = hex6(hex); return `rgba(${parseInt(h.slice(1, 3), 16)},${parseInt(h.slice(3, 5), 16)},${parseInt(h.slice(5, 7), 16)},${+(+a).toFixed(2)})`; };

/* ============================== page structure ============================== */
/* Sections come from (1) sections you added / named (saved on each item as grp), (2) full-width background boxes,
   (3) items close together. Inside a section, items that sit on top of a box are shown inside that box. */
export function deriveGroups(doc, W = 390) {
  const names = doc.groups || {}, G = new Map(), rest = [];
  const get = (id, name) => { if (!G.has(id)) G.set(id, { id, name, list: [] }); return G.get(id); };
  doc.els.forEach((e, i) => { const o = { e, i }; if (e.grp && names[e.grp] != null) get(e.grp, names[e.grp]).list.push(o); else rest.push(o); });
  const band = (l) => ({ t: Math.min(...l.map((o) => o.e.y)), b: Math.max(...l.map((o) => o.e.y + o.e.h)) });
  const bands = [...G.values()].filter((g) => g.list.length).map((g) => ({ g, ...band(g.list) }));
  const isBg = (e) => e.type === "shape" && e.x <= 12 && e.x + e.w >= W - 12 && e.h >= 90;
  rest.filter((o) => isBg(o.e)).forEach((o) => { if (bands.some((b) => o.e.y + o.e.h / 2 >= b.t && o.e.y + o.e.h / 2 <= b.b)) return; const g = get("a-" + o.e.id, (o.e.name || "Section").replace(/\s*(background|bg)$/i, "").trim() || "Section"); g.list.push(o); g.bgId = o.e.id; bands.push({ g, t: o.e.y, b: o.e.y + o.e.h }); });
  const left = [];
  rest.filter((o) => !G.has("a-" + o.e.id)).forEach((o) => { const cy = o.e.y + o.e.h / 2; const hit = bands.filter((b) => cy >= b.t && cy <= b.b).sort((a, b) => (a.b - a.t) - (b.b - b.t))[0]; if (hit) hit.g.list.push(o); else left.push(o); });
  left.sort((a, b) => a.e.y - b.e.y); let cur = null, bot = 0;
  left.forEach((o) => { if (!cur || o.e.y > bot + 48) { cur = get("c-" + o.e.id, ""); bot = -1e9; } cur.list.push(o); bot = Math.max(bot, o.e.y + o.e.h); });
  const out = [...G.values()].filter((g) => g.list.length).map((g) => {
    if (!g.bgId) { const bg = g.list.filter((o) => isBg(o.e)).sort((a, b) => a.i - b.i)[0]; if (bg) g.bgId = bg.e.id; }
    const L = g.list.slice().sort((a, b) => (a.e.id === g.bgId ? -1 : b.e.id === g.bgId ? 1 : a.e.y - b.e.y || a.e.x - b.e.x));
    let name = g.name; if (!name) { const tx = L.find((o) => o.e.type === "text" && plain(o.e.html)); name = L.some((o) => o.e.type === "form") && !tx ? "Lead form" : tx ? plain(tx.e.html).slice(0, 28) : "Section"; }
    const boxes = L.filter((o) => o.e.type === "shape" && o.e.id !== g.bgId), parent = new Map();
    L.forEach((o) => { if (o.e.id === g.bgId) return; let best = null; boxes.forEach((bx) => { if (bx === o || bx.i > o.i) return; const a = bx.e, c = o.e; if (c.x >= a.x - 2 && c.y >= a.y - 2 && c.x + c.w <= a.x + a.w + 2 && c.y + c.h <= a.y + a.h + 2 && (!best || a.w * a.h < best.e.w * best.e.h)) best = bx; }); if (best) parent.set(o.e.id, best.e.id); });
    const { t, b } = band(L);
    return { id: g.id, name, bgId: g.bgId, top: t, bottom: b, ids: L.map((o) => o.e.id), all: L.map((o) => o.e), parent };
  });
  return out.sort((a, b) => a.top - b.top);
}
/* write the current grouping onto the items, so moving things around keeps each item in its section */
export const freeze = (d, gs = deriveGroups(d)) => { const map = {}, groups = { ...(d.groups || {}) }; gs.forEach((g) => { groups[g.id] = g.name; g.ids.forEach((id) => { map[id] = g.id; }); }); return { ...d, groups, els: d.els.map((e) => (map[e.id] ? { ...e, grp: map[e.id] } : e)) }; };

const ICO = (e) => ({ text: /^H|Heading|Title/i.test(e.name || "") ? "H" : "T", image: "🖼", button: "▭", form: "📝", icon: "★", svg: "★", video: "▶", countdown: "⏳", line: "—" }[e.type] || (e.ellipse ? "●" : "■"));

export function LayersTree({ api }) {
  const { doc, setDoc, upd, sel, setSel, W } = api;
  const [shut, setShut] = useState(() => new Set()), [over, setOver] = useState("");
  const gs = deriveGroups(doc, W);
  const tog = (k) => setShut((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; });
  const gapOf = (k) => (k < gs.length - 1 ? Math.max(0, gs[k + 1].top - gs[k].bottom) : 0);
  const reorder = (ids) => setDoc((d) => { const g2 = deriveGroups(d, W); const by = Object.fromEntries(g2.map((g, k) => [g.id, { g, gap: k < g2.length - 1 ? Math.max(0, g2[k + 1].top - g.bottom) : 0 }])); let cur = g2.length ? g2[0].top : 0; const dy = {};
    ids.forEach((id) => { const { g, gap } = by[id]; g.ids.forEach((x) => { dy[x] = cur - g.top; }); cur += g.bottom - g.top + gap; });
    return freeze({ ...d, els: d.els.map((e) => (dy[e.id] ? { ...e, y: e.y + dy[e.id] } : e)) }, g2); });
  const move = (k, dir) => { const ids = gs.map((g) => g.id); const j = k + dir; if (j < 0 || j >= ids.length) return; [ids[k], ids[j]] = [ids[j], ids[k]]; reorder(ids); };
  const dropOn = (from, to) => { const ids = gs.map((g) => g.id).filter((x) => x !== from); ids.splice(ids.indexOf(to), 0, from); reorder(ids); };
  const delSec = (k) => { const g = gs[k], sh = g.bottom - g.top + gapOf(k), set = new Set(g.ids); setDoc((d) => ({ ...freeze(d, gs), h: Math.max(400, d.h - sh), els: freeze(d, gs).els.filter((e) => !set.has(e.id)).map((e) => (e.y >= g.bottom - 1 ? { ...e, y: e.y - sh } : e)) })); setSel([]); api.setToast("Section deleted — Ctrl+Z brings it back"); };
  const dupSec = (k) => { const g = gs[k], sh = g.bottom - g.top + Math.max(gapOf(k), 0), nid = "s" + Math.random().toString(36).slice(2, 8); const copies = g.all.map((e) => ({ ...JSON.parse(JSON.stringify(e)), id: api.id_(), y: e.y + sh, grp: nid, lock: false }));
    setDoc((d) => { const f = freeze(d, gs); return { ...f, groups: { ...f.groups, [nid]: g.name + " copy" }, h: f.h + sh, els: [...f.els.map((e) => (e.y >= g.bottom - 1 ? { ...e, y: e.y + sh } : e)), ...copies] }; }); setSel(copies.map((e) => e.id)); };
  const rename = (g, v) => setDoc((d) => { const f = freeze(d); return { ...f, groups: { ...f.groups, [g.id]: v } }; }, false);
  const intoSec = (eid, g) => setDoc((d) => { const f = freeze(d); const e = f.els.find((x) => x.id === eid); if (!e) return d; const inside = e.y >= g.top && e.y + e.h <= g.bottom; return { ...f, els: f.els.map((x) => (x.id === eid ? { ...x, grp: g.id, ...(inside ? {} : { y: g.top + 20 }) } : x)) }; });
  const row = (e, g, depth) => { const kids = g.all.filter((k) => g.parent.get(k.id) === e.id), key = g.id + ":" + e.id;
    return <div key={e.id}>
      <div className={"lt-row" + (sel.includes(e.id) ? " on" : "") + (e.hidden ? " hid" : "")} style={{ paddingLeft: 10 + depth * 16 }} draggable onDragStart={(ev) => { ev.stopPropagation(); ev.dataTransfer.setData("text/lb-layer", e.id); }}
        onDragOver={(ev) => ev.preventDefault()} onDrop={(ev) => { ev.preventDefault(); ev.stopPropagation(); const from = ev.dataTransfer.getData("text/lb-layer"); if (!from || from === e.id) return; setDoc((d) => { const a = d.els.filter((x) => x.id !== from), m = d.els.find((x) => x.id === from); if (!m) return d; const at = a.findIndex((x) => x.id === e.id); a.splice(at + 1, 0, { ...m, grp: e.grp || m.grp }); return { ...d, els: a }; }); }}
        onClick={(ev) => { setSel(ev.shiftKey ? [...new Set([...sel, e.id])] : [e.id]); api.reveal && api.reveal(e); }} onDoubleClick={() => kids.length && setSel([e.id, ...kids.map((k) => k.id)])}>
        {kids.length ? <button className="lt-car" onClick={(ev) => { ev.stopPropagation(); tog(key); }}>{shut.has(key) ? "▸" : "▾"}</button> : <span className="lt-car" />}
        <span className="lt-ic">{e.id === g.bgId ? "▤" : ICO(e)}</span>
        <input value={e.id === g.bgId && !e.name ? "Background" : e.name || e.type} style={{ width: Math.min(130, Math.max(4, String(e.name || e.type).length + 1)) + "ch" }} onChange={(ev) => upd([e.id], { name: ev.target.value }, false)} title={(e.type === "text" ? plain(e.html).slice(0, 80) + " · " : "") + "Click to select · type to rename"} />
        <small className="lt-pv">{e.type === "text" ? plain(e.html).slice(0, 18) : ""}</small>
        <button title={e.hidden ? "Show" : "Hide"} onClick={(ev) => { ev.stopPropagation(); upd([e.id], { hidden: !e.hidden }); }}><Icon n={e.hidden ? "eyeoff" : "eye"} s={13} /></button>
        <button title={e.lock ? "Unlock" : "Lock"} className={e.lock ? "on" : ""} onClick={(ev) => { ev.stopPropagation(); upd([e.id], { lock: !e.lock }); }}><Icon n="lock" s={12} /></button>
      </div>
      {!shut.has(key) && kids.map((k) => row(k, g, depth + 1))}</div>; };
  return <div className="lt">
    <div className={"lt-page" + (!sel.length ? " on" : "")} onClick={() => setSel([])}><span>📱</span><b>Mobile landing page</b><small>{gs.length} section{gs.length === 1 ? "" : "s"}</small></div>
    {gs.map((g, k) => { const on = g.ids.length && g.ids.every((id) => sel.includes(id)), hid = g.all.every((e) => e.hidden);
      return <div key={g.id} className={"lt-sec" + (over === g.id ? " over" : "")} onDragOver={(ev) => { ev.preventDefault(); setOver(g.id); }} onDragLeave={() => setOver("")}
        onDrop={(ev) => { ev.preventDefault(); setOver(""); const s2 = ev.dataTransfer.getData("text/lb-sec"); if (s2 && s2 !== g.id) { dropOn(s2, g.id); return; } const e2 = ev.dataTransfer.getData("text/lb-layer"); if (e2 && !g.ids.includes(e2)) intoSec(e2, g); }}>
        <div className={"lt-sh" + (on ? " on" : "")} draggable onDragStart={(ev) => ev.dataTransfer.setData("text/lb-sec", g.id)} onClick={() => { setSel(g.ids.filter((id) => !(doc.els.find((x) => x.id === id) || {}).lock)); api.reveal && api.reveal({ y: g.top, h: 0 }); }} title="Click to select the whole section · drag to move it up or down">
          <button className="lt-car" onClick={(ev) => { ev.stopPropagation(); tog(g.id); }}>{shut.has(g.id) ? "▸" : "▾"}</button>
          <span className="lt-grip">⋮⋮</span>
          <input value={g.name} onChange={(ev) => rename(g, ev.target.value)} title="Click to select the section · type to rename" />
          <span className="lt-acts" onClick={(ev) => ev.stopPropagation()}>
            <button title="Move section up" disabled={!k} onClick={() => move(k, -1)}>↑</button><button title="Move section down" disabled={k === gs.length - 1} onClick={() => move(k, 1)}>↓</button>
            <button title="Duplicate section" onClick={() => dupSec(k)}><Icon n="copy" s={12} /></button>
            <button title={hid ? "Show section" : "Hide section"} onClick={() => upd(g.ids, { hidden: !hid })}><Icon n={hid ? "eyeoff" : "eye"} s={12} /></button>
            <button title="Delete section" className="dz" onClick={() => delSec(k)}><Icon n="trash" s={12} /></button></span>
        </div>
        {!shut.has(g.id) && <div className="lt-kids">{g.all.filter((e) => !g.parent.has(e.id)).map((e) => row(e, g, 1))}</div>}
      </div>; })}
    <p className="lbc-hint" style={{ marginTop: 10 }}>Click a section name to select all of it · drag a section to move it · drag an item onto another section to move it there · double-click a box to select what is inside.</p>
  </div>;
}

/* ============================== AI helper ============================== */
const AI_SYS = (icons) => `You edit a MOBILE landing page built from absolutely positioned items on a canvas 390 px wide (x to the right, y down, all sizes in px).
Every item: id, type, name, x, y, w, h, rot (degrees), opacity (0-1), anim ("" | "fade-up" | "fade-down" | "fade-left" | "fade-right" | "zoom" | "flip").
Types and their fields:
- text: html (only inline tags: b, i, u, br, span with style), font (Google font), size, weight (300-900), color, align (left|center|right), lh (line height like 1.4), ls (letter spacing px), upper, italic, bg (highlight colour or ""), pad, radius, shadow (CSS text-shadow or "")
- button: text, href ("#form" scrolls to the form, or a link), fill (colour or CSS gradient), color, radius (999 = pill), font, size, weight, hfill (hover colour), bshadow
- shape (boxes, cards, section backgrounds): fill (colour, CSS gradient or url("https://…")), radius, ellipse, ov (overlay rgba colour), border {w, style, color}, bshadow (CSS box-shadow)
- image: src (https link), fit (cover|contain), radius, alt
- form (a lead form, entries go to Leads): title, fields [{label, type (text|email|tel|number), name}], btn, fill (button colour), color (button text colour), card (card colour), radius, font, success, fbg (field colour), fbd (field border), fcol (field text), tcol (title colour)
- countdown: date ("YYYY-MM-DDTHH:MM"), fill, color, radius, font
- icon: icon (one of: ${icons.join(", ")}), color
- line: color, dash (solid|dashed)
- video: url (YouTube link), radius
Answer with ONLY one JSON object, no markdown, no explanation: {"els":[ … ], "h": height, "bg": page background (only when changing the whole page), "name": section name (only for a new section), "note": "one short sentence saying what you changed"}.
Rules: keep the "id" of every item you keep; new items get ids "new1", "new2", …; items you leave out are deleted. Keep everything between x 0 and 390. Section backgrounds are shapes with x 0 and w 390. Text items need w; their height is measured automatically. Use 20-30 px side margins, readable sizes (body 14-17, headings 24-40), strong contrast, consistent spacing, a clear look. For new pictures use https://picsum.photos/seed/<one-word>/800/600. Keep the language of the page text unless asked.`;
const TYPES = ["text", "button", "shape", "image", "form", "countdown", "icon", "line", "video", "svg"];

export function AiPanel({ api, mini = false, onClose }) {
  const { doc, S, sel, W } = api;
  const gs = deriveGroups(doc, W), secOf = S.length ? gs.find((g) => S.every((e) => g.ids.includes(e.id))) : null;
  const [q, setQ] = useState(""), [scope, setScope] = useState(""), [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  const sc = scope === "sel" && !S.length ? "page" : scope === "section" && !secOf ? "page" : scope || (S.length ? (secOf && S.length === secOf.ids.length ? "section" : "sel") : "page");
  const IDEAS = { sel: ["Make this bigger and bolder", "Use a blue gradient and white text", "Rewrite this to sound more exciting"], section: ["Make this section more premium with a dark blue gradient", "Rewrite the texts for a dental clinic", "Add a 4th item in the same style"], page: ["Make the whole page more premium: dark blue gradient, yellow buttons", "Change every colour to green and white", "Create a full landing page for a yoga class in Shimla with a lead form"], add: ["Add a reviews section with 3 reviews", "Add an FAQ with 4 questions", "Add a pricing card for ₹999 with 4 benefits"] };
  const run = async (q0) => {
    const ask = (q0 || q).trim(); if (!ask || busy) return; setBusy(true); setMsg("");
    try {
      const cur = sc === "sel" ? S : sc === "section" ? secOf.all : sc === "page" ? doc.els : [];
      const keep = new Map(cur.map((e) => [e.id, e]));
      const slim = cur.map((e) => { const o = { ...e }; ["ff", "svg", "raw", "grp", "lock", "hidden"].forEach((k) => delete o[k]); if (/^data:/.test(o.src || "")) o.src = "(uploaded picture)"; if (/^url\(["']?data:/.test(o.fill || "")) o.fill = "(uploaded picture)"; if (e.type === "icon") o.icon = e.icon || (e.name || "").replace(/^Icon · /, ""); return o; });
      const top = cur.length ? Math.min(...cur.map((e) => e.y)) : 0, bot = cur.length ? Math.max(...cur.map((e) => e.y + e.h)) : 0;
      const where = sc === "sel" ? `SCOPE: only the ${cur.length} selected item(s) below. Return the new version of these items (you may add new items near them).` : sc === "section" ? `SCOPE: one section of the page, from y ${top} to y ${bot}. Return the whole new section (absolute y values; it may become taller or shorter — the rest of the page moves by itself).` : sc === "page" ? `SCOPE: the whole page (page height ${doc.h}, page background ${doc.bg}). Return every item of the new page and "h" (page height) and "bg".` : `SCOPE: a NEW section to add to the page. Put its items from y 0 downwards and return "h" (the section height) and "name". Match the page's style. Other texts on the page: ${doc.els.filter((e) => e.type === "text").slice(0, 8).map((e) => plain(e.html).slice(0, 60)).join(" | ")}. Colours used: ${[...new Set(doc.els.map((e) => e.fill || e.color).filter((c) => /^#/.test(c || "")))].slice(0, 8).join(", ")}.`;
      const out = await askAI(api.integ || {}, AI_SYS(api.icons), [{ role: "user", content: where + "\n\nITEMS:\n" + JSON.stringify(slim) + "\n\nINSTRUCTION: " + ask }], 9000);
      const t = String(out || "").replace(/^[\s\S]*?(\{)/, "$1").replace(/\}[^}]*$/, "}"); let j; try { j = JSON.parse(t); } catch { throw new Error("The AI answer couldn't be read — try again, or say it a little differently."); }
      const num = (v, d) => (Number.isFinite(+v) ? Math.round(+v) : d);
      const fresh = (Array.isArray(j.els) ? j.els : []).filter((x) => x && TYPES.includes(x.type)).map((x) => {
        const old = keep.get(x.id), o = { rot: 0, opacity: 1, ...(old || api.preset(x.type) || {}), ...x };
        o.id = old ? old.id : api.id_(); o.x = num(o.x, 20); o.y = num(o.y, 0); o.w = Math.max(4, Math.min(W + 40, num(o.w, 300))); o.h = Math.max(1, num(o.h, 40));
        if (o.src === "(uploaded picture)") o.src = old ? old.src : ""; if (o.fill === "(uploaded picture)") o.fill = old ? old.fill : "#eef2ff";
        if (o.type === "image" && !/^(https?:|data:|\/)/.test(o.src || "")) o.src = "https://picsum.photos/seed/" + encodeURIComponent((o.alt || "photo").split(/\s+/)[0]) + "/800/600";
        if (o.type === "icon") { const k = api.icons.includes(o.icon) ? o.icon : old && old.icon ? old.icon : "star"; if (!old || k !== (old.icon || (old.name || "").replace(/^Icon · /, ""))) o.svg = api.iconSvg(k); o.icon = k; if (!o.name || /^Icon · /.test(o.name)) o.name = "Icon · " + k; }
        if (o.type === "svg" && old) o.raw = old.raw; if (old && old.ff && o.font === old.font) o.ff = old.ff; else delete o.ff;
        return o; });
      if (!fresh.length && sc !== "sel") throw new Error("The AI didn't send anything back — try again.");
      const ids = fresh.map((e) => e.id);
      api.setDoc((d) => {
        if (sc === "page") return { ...d, els: fresh, bg: j.bg || d.bg, h: Math.max(400, num(j.h, 0), ...fresh.map((e) => e.y + e.h + 30)), groups: {} };
        if (sc === "add") { const f = freeze(d), y0 = Math.round(Math.max(0, ...d.els.filter((e) => !e.hidden).map((e) => e.y + e.h))), gid = "s" + Math.random().toString(36).slice(2, 8); const hh = Math.max(num(j.h, 0), ...fresh.map((e) => e.y + e.h + 30));
          return { ...f, groups: { ...f.groups, [gid]: String(j.name || "New section").slice(0, 40) }, h: Math.max(d.h, y0 + hh), els: [...f.els, ...fresh.map((e) => ({ ...e, y: e.y + y0, grp: gid }))] }; }
        const gone = new Set(cur.map((e) => e.id)), at = d.els.findIndex((e) => gone.has(e.id)), nb = fresh.length ? Math.max(...fresh.map((e) => e.y + e.h)) : top, delta = sc === "section" ? nb - bot : Math.max(0, nb - bot);
        const f = sc === "section" ? freeze(d) : d, gid = sc === "section" ? secOf.id : null;
        const base = f.els.filter((e) => !gone.has(e.id)).map((e) => (delta && e.y >= bot - 1 ? { ...e, y: e.y + delta } : e)), add = fresh.map((e) => (gid ? { ...e, grp: gid } : { ...e, grp: (cur.find((c) => c.id === e.id) || cur[0] || {}).grp || e.grp }));
        base.splice(Math.max(0, Math.min(at, base.length)), 0, ...add);
        return { ...f, els: base, h: Math.max(400, d.h + delta) }; });
      api.setSel(sc === "page" ? [] : ids); setMsg("✓ " + (j.note || "Done") + " — Ctrl+Z to undo"); setQ("");
    } catch (e) { setMsg(/NO_AI_KEY/.test(e.message) ? "Connect an AI first: Dashboard → Integrations → AI builders (a free Gemini key works)." : "⚠ " + e.message); }
    setBusy(false); };
  if (mini) return <div className="lai mini">
    <div className="lai-mh"><b>✨ Change with AI</b><small>{sc === "section" ? "this section" : `${S.length} selected item${S.length === 1 ? "" : "s"}`}</small><button onClick={onClose} title="Close">✕</button></div>
    <textarea rows={2} autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. make it bigger, gold gradient, more exciting text" onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); run(); } }} />
    <div className="lai-ideas row">{IDEAS[sc === "section" ? "section" : "sel"].slice(0, 3).map((t) => <button key={t} disabled={busy} onClick={() => { setQ(t); run(t); }}>{t}</button>)}</div>
    <button className="lbc-btn lai-go" disabled={busy || !q.trim()} onClick={() => run()}>{busy ? <><span className="pub-spin" /> Working…</> : "✨ Apply"}</button>
    {msg && <p className={"lai-msg" + (/^✓/.test(msg) ? " ok" : "")}>{msg}</p>}
  </div>;
  const SC = [["sel", `Selected (${S.length})`, !S.length], ["section", secOf ? `Section: ${secOf.name.slice(0, 18)}` : "Section", !secOf], ["page", "Whole page", false], ["add", "Add a new section", false]];
  return <div className="lai">
    <h4>✨ AI helper</h4>
    <p className="lbc-hint">Tell the AI what to change. It edits the canvas directly — Ctrl+Z undoes it.</p>
    <div className="lai-sc">{SC.map(([k, l, off]) => <button key={k} disabled={off} className={sc === k ? "on" : ""} onClick={() => setScope(k)}>{l}</button>)}</div>
    <textarea rows={4} value={q} onChange={(e) => setQ(e.target.value)} placeholder={sc === "page" ? "e.g. Make the hero more premium, blue gradient background, bigger heading, yellow button" : sc === "add" ? "e.g. Add a reviews section with 3 reviews" : "e.g. Make this bigger, bold and white"} onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) run(); }} />
    <button className="lbc-btn lai-go" disabled={busy || !q.trim()} onClick={() => run()}>{busy ? <><span className="pub-spin" /> Working…</> : "✨ Apply with AI"}</button>
    {msg && <p className={"lai-msg" + (/^✓/.test(msg) ? " ok" : "")}>{msg}</p>}
    <h5>Try</h5><div className="lai-ideas">{IDEAS[sc].map((t) => <button key={t} disabled={busy} onClick={() => { setQ(t); run(t); }}>{t}</button>)}</div>
    {!sel.length && <p className="lbc-hint">Tip: select an item or click a section name in Layers first to change only that part.</p>}
  </div>;
}

/* ============================== settings panel ============================== */
export function G({ t, children, open = true, ic }) { const [o, setO] = useState(open); return <section className={"lp-g" + (o ? " open" : "")}><button className="lp-gh" onClick={() => setO(!o)}>{ic && <span>{ic}</span>}{t}<i>{o ? "−" : "+"}</i></button>{o && <div className="lp-gb">{children}</div>}</section>; }
export const N = ({ l, v, on, step = 1, min, max, w }) => <label className="lp-n" style={w ? { width: w } : undefined}><small>{l}</small><input type="number" value={Number.isFinite(+v) ? Math.round(+v * 100) / 100 : ""} step={step} min={min} max={max} onChange={(e) => e.target.value !== "" && on(+e.target.value)} /></label>;
export const C = ({ l, v, on, none }) => <label className="lp-c"><small>{l}</small><span><i style={{ background: v || "transparent" }} /><input type="color" value={hex6(v)} onChange={(e) => on(e.target.value)} /><input className="lp-hex" value={v || ""} placeholder="none" onChange={(e) => on(e.target.value)} />{none && v ? <button title="Remove" onClick={() => on("")}>×</button> : null}</span></label>;
const Rg = ({ l, v, on, min = 0, max = 100, step = 1, unit = "" }) => <label className="lp-rg"><small>{l}<b>{Math.round((+v || 0) * 100) / 100}{unit}</b></small><input type="range" min={min} max={max} step={step} value={+v || 0} onChange={(e) => on(+e.target.value)} /></label>;
const Sel = ({ l, v, on, opts }) => <label className="lp-s"><small>{l}</small><select value={v} onChange={(e) => on(e.target.value)}>{opts.map((o) => (Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o}>{o}</option>))}</select></label>;
const Tabs = ({ v, on, opts }) => <div className="lp-tabs">{opts.map(([k, l]) => <button key={k} className={v === k ? "on" : ""} onClick={() => on(k)}>{l}</button>)}</div>;
const POS = ["left top", "center top", "right top", "left center", "center", "right center", "left bottom", "center bottom", "right bottom"];
const PosGrid = ({ v, on }) => <div className="lp-pos">{POS.map((p) => <button key={p} className={(v || "center") === p || (p === "center" && v === "center center") ? "on" : ""} title={p} onClick={() => on(p)}><i /></button>)}</div>;

/* fill editor: solid · gradient · picture · video + overlay */
const parseGrad = (f) => { const m = String(f || "").match(/^(linear|radial)-gradient\(\s*(?:(\d+)deg|circle[^,]*)?\s*,?\s*(#[0-9a-f]{3,8}|rgba?\([^)]*\))(?:\s+\d+%)?\s*,\s*(#[0-9a-f]{3,8}|rgba?\([^)]*\))(?:\s+\d+%)?(?:\s*,\s*(#[0-9a-f]{3,8}|rgba?\([^)]*\))(?:\s+\d+%)?)?\s*\)$/i); return m ? { type: m[1], ang: +(m[2] || 135), a: m[3], b: m[4], c: m[5] || "" } : null; };
const mkGrad = (g) => (g.type === "radial" ? `radial-gradient(circle at 30% 20%,${g.a},${g.c ? g.c + "," : ""}${g.b})` : `linear-gradient(${g.ang}deg,${g.a},${g.c ? g.c + "," : ""}${g.b})`);
export function FillEd({ e, on, grads, swatch, video, upload, label = "Fill" }) {
  const f = e.fill || "", mode0 = e.video ? "video" : /url\(/.test(f) ? "image" : /gradient/.test(f) ? "grad" : "solid";
  const [mode, setMode] = useState(mode0);
  const g = parseGrad(f) || { type: "linear", ang: 135, a: "#6366f1", b: "#ec4899", c: "" };
  const url = (f.match(/url\(["']?([^"')]+)["']?\)/) || [])[1] || "";
  const ovA = alphaOf(e.ov);
  return <>
    <Tabs v={mode} on={(m) => { setMode(m); if (m === "solid" && mode0 !== "solid") on({ fill: "#6366f1", video: "" }); if (m === "grad" && mode0 !== "grad") on({ fill: mkGrad(g), video: "" }); }} opts={[["solid", "Colour"], ["grad", "Gradient"], ["image", "Picture"], ...(video ? [["video", "Video"]] : [])]} />
    {mode === "solid" && <><C l={label + " colour"} v={/gradient|url/.test(f) ? "" : f} on={(c) => on({ fill: c || "transparent", video: "" })} /><div className="lp-sw">{swatch.map((c) => <button key={c} style={{ background: c === "transparent" ? "repeating-conic-gradient(#ddd 0 25%,#fff 0 50%) 0/8px 8px" : c }} title={c} onClick={() => on({ fill: c, video: "" })} />)}</div></>}
    {mode === "grad" && <>
      <div className="lp-gprev" style={{ background: mkGrad(g) }} />
      <div className="lp-row"><Sel l="Type" v={g.type} on={(v) => on({ fill: mkGrad({ ...g, type: v }) })} opts={[["linear", "Linear"], ["radial", "Radial"]]} />{g.type === "linear" && <N l="Angle °" v={g.ang} on={(v) => on({ fill: mkGrad({ ...g, ang: v }) })} />}</div>
      {g.type === "linear" && <Rg l="Direction" v={g.ang} max={360} unit="°" on={(v) => on({ fill: mkGrad({ ...g, ang: v }) })} />}
      <div className="lp-row"><C l="From" v={g.a} on={(c) => c && on({ fill: mkGrad({ ...g, a: c }) })} /><C l="To" v={g.b} on={(c) => c && on({ fill: mkGrad({ ...g, b: c }) })} /></div>
      <C l="Middle colour (optional)" v={g.c} none on={(c) => on({ fill: mkGrad({ ...g, c }) })} />
      <div className="lp-sw g">{grads.map((c) => <button key={c} style={{ background: c }} onClick={() => on({ fill: c, video: "" })} />)}</div></>}
    {mode === "image" && <>
      {url && <div className="lp-iprev" style={{ backgroundImage: `url("${url}")`, backgroundSize: e.bgSize || "cover", backgroundPosition: e.bgPos || "center" }} />}
      <div className="lp-row"><button className="lbc-btn sm" onClick={() => upload((u) => on({ fill: `url("${u}")`, video: "" }))}>⬆ Upload picture</button>{url && <button className="lbc-btn sm ghost" onClick={() => on({ fill: "#eef2ff" })}>× Remove</button>}</div>
      <label className="lp-f"><small>…or picture link</small><input defaultValue={url} key={url} placeholder="https://…" onBlur={(ev) => { const v = ev.target.value.trim(); if (/^https?:\/\//.test(v)) on({ fill: `url("${v}")`, video: "" }); }} /></label>
      <Sel l="Size" v={e.bgSize || "cover"} on={(v) => on({ bgSize: v })} opts={[["cover", "Fill the box (cover)"], ["contain", "Show all (contain)"], ["100% 100%", "Stretch"], ["auto", "Original size"], ["50%", "Small · repeat off"]]} />
      <small className="lp-lab">Position</small><PosGrid v={e.bgPos} on={(v) => on({ bgPos: v })} /></>}
    {mode === "video" && <>
      <label className="lp-f"><small>Video link (.mp4)</small><input defaultValue={e.video || ""} placeholder="https://…/clip.mp4" onBlur={(ev) => on({ video: ev.target.value.trim() })} /></label>
      <p className="lbc-hint">Plays silently on repeat behind the section. Use a short, small .mp4 (under 5 MB) so the page stays fast. For YouTube use the Video item instead.</p></>}
    <h6>Overlay (tint on top)</h6>
    <div className="lp-row"><C l="Colour" v={e.ov ? hex6(e.ov) : ""} none on={(c) => on({ ov: c ? rgba(c, ovA || 0.4) : "" })} /></div>
    {e.ov && <Rg l="Overlay strength" v={Math.round(ovA * 100)} unit="%" on={(v) => on({ ov: rgba(e.ov, v / 100) })} />}
    <div className="lp-sw">{["rgba(0,0,0,.35)", "rgba(0,0,0,.6)", "rgba(255,255,255,.45)", "rgba(67,56,202,.45)", "rgba(236,72,153,.35)"].map((c) => <button key={c} style={{ background: c }} title={c} onClick={() => on({ ov: c })} />)}</div>
  </>;
}
const SHADOWS = [["", "None"], ["0 6px 16px rgba(17,24,39,.10)", "Soft"], ["0 18px 40px rgba(17,24,39,.20)", "Medium"], ["0 28px 60px rgba(0,0,0,.35)", "Strong"], ["0 0 28px rgba(99,102,241,.55)", "Glow"], ["inset 0 2px 10px rgba(0,0,0,.25)", "Inner"]];
const parseSh = (s) => { const m = String(s || "").match(/^(-?\d+)px\s+(-?\d+)px\s+(\d+)px(?:\s+(-?\d+)px)?\s+(.+)$/); return m ? { x: +m[1], y: +m[2], b: +m[3], s: +(m[4] || 0), c: m[5] } : { x: 0, y: 12, b: 30, s: 0, c: "rgba(17,24,39,.2)" }; };
export function ShadowEd({ v, on, text }) {
  const p = parseSh(v), mk = (o) => { const q = { ...p, ...o }; return `${q.x}px ${q.y}px ${q.b}px${text ? "" : " " + q.s + "px"} ${q.c}`; };
  const list = text ? [["", "None"], ["0 2px 10px rgba(0,0,0,.35)", "Soft"], ["0 3px 0 rgba(0,0,0,.35)", "Hard"], ["0 0 18px rgba(255,255,255,.8)", "Glow"]] : SHADOWS;
  return <><div className="lp-chips">{list.map(([k, l]) => <button key={l} className={(v || "") === k ? "on" : ""} onClick={() => on(k)}>{l}</button>)}</div>
    {v && !/inset/.test(v) && <><div className="lp-row4"><N l="X" v={p.x} on={(x) => on(mk({ x }))} /><N l="Y" v={p.y} on={(y) => on(mk({ y }))} /><N l="Blur" v={p.b} min={0} on={(b) => on(mk({ b }))} />{!text && <N l="Spread" v={p.s} on={(s) => on(mk({ s }))} />}</div>
      <div className="lp-row"><C l="Shadow colour" v={hex6(p.c)} on={(c) => c && on(mk({ c: rgba(c, alphaOf(p.c) || 0.25) }))} /><Rg l="Strength" v={Math.round((alphaOf(p.c) || 0.25) * 100)} unit="%" on={(a) => on(mk({ c: rgba(p.c, a / 100) }))} /></div></>}</>;
}
const WEIGHTS = [[300, "Light"], [400, "Regular"], [500, "Medium"], [600, "Semi-bold"], [700, "Bold"], [800, "Extra bold"], [900, "Black"]];
const BLENDS = [["", "Normal"], ["multiply", "Multiply"], ["screen", "Screen"], ["overlay", "Overlay"], ["darken", "Darken"], ["lighten", "Lighten"], ["color-dodge", "Colour dodge"], ["soft-light", "Soft light"], ["difference", "Difference"], ["luminosity", "Luminosity"]];

export function PropsPanel({ api }) {
  const { one, S, SET, doc, setDoc, upd, sel, order, W, fonts, grads, swatch, anims, AUTO_H, upload, replace, onClose } = api;
  const Typo = (size = true) => <G t="Typography" ic="𝐓">
    <Sel l="Font" v={one.font} on={(v) => SET({ font: v, ff: "" })} opts={[...new Set([one.font, ...fonts])]} />
    <div className="lp-row">{size && <N l="Size" v={one.size} min={6} on={(v) => SET({ size: Math.max(1, v) })} />}<Sel l="Weight" v={one.weight} on={(v) => SET({ weight: +v })} opts={WEIGHTS.map(([k, l]) => [k, l])} /></div>
    <C l="Text colour" v={one.color} on={(c) => SET({ color: c })} />
    {one.type === "text" && <><small className="lp-lab">Align</small><div className="lp-tabs">{[["left", "⯇≡"], ["center", "≡"], ["right", "≡⯈"], ["justify", "☰"]].map(([k, l]) => <button key={k} className={one.align === k ? "on" : ""} onClick={() => SET({ align: k })}>{l}</button>)}</div></>}
    <div className="lp-row">{one.type === "text" && <N l="Line height" step={0.05} v={one.lh} on={(v) => SET({ lh: v || 1.4 })} />}<N l="Letter spacing" step={0.5} v={one.ls || 0} on={(v) => SET({ ls: v })} /></div>
    <div className="lp-tabs">{one.type === "text" && <><button className={one.italic ? "on" : ""} onClick={() => SET({ italic: !one.italic })}><i>Italic</i></button><button className={one.underline ? "on" : ""} onClick={() => SET({ underline: !one.underline })}><u>Underline</u></button></>}<button className={one.upper ? "on" : ""} onClick={() => SET({ upper: !one.upper })}>AA Caps</button></div>
    {one.type === "text" && <><h6>Text shadow</h6><ShadowEd text v={one.shadow} on={(v) => SET({ shadow: v })} />
      <h6>Highlight box behind the text</h6><C l="Box colour" v={one.bg} none on={(c) => SET({ bg: c })} />{one.bg && <div className="lp-row"><N l="Padding" v={one.pad || 0} min={0} on={(v) => SET({ pad: v })} /><N l="Corners" v={one.radius || 0} min={0} on={(v) => SET({ radius: v })} /></div>}</>}
  </G>;
  const Border = () => <G t="Border & corners" ic="▢" open={false}>
    <div className="lp-row"><N l="Border" v={(one.border && one.border.w) || 0} min={0} on={(v) => SET({ border: { ...(one.border || { color: "#111827", style: "solid" }), w: v } })} /><Sel l="Style" v={(one.border && one.border.style) || "solid"} on={(v) => SET({ border: { ...(one.border || { w: 2, color: "#111827" }), style: v } })} opts={["solid", "dashed", "dotted", "double"]} /></div>
    <C l="Border colour" v={(one.border && one.border.color) || "#111827"} on={(c) => SET({ border: { ...(one.border || { w: 2, style: "solid" }), color: c } })} />
    {one.type !== "text" && !one.ellipse && <><Rg l="Rounded corners" v={one.radius >= 999 ? 200 : one.radius || 0} max={200} unit="px" on={(v) => SET({ radius: v })} /><div className="lp-chips">{[[0, "Square"], [12, "Soft"], [24, "Round"], [999, "Pill"]].map(([k, l]) => <button key={l} className={(one.radius || 0) === k ? "on" : ""} onClick={() => SET({ radius: k })}>{l}</button>)}</div></>}
  </G>;
  const Shadow = () => <G t="Shadow" ic="◐" open={false}><ShadowEd v={one.bshadow} on={(v) => SET({ bshadow: v })} /></G>;
  const Effects = () => <G t="Effects" ic="✦" open={false}>
    <Rg l="See-through (opacity)" v={Math.round((one.opacity ?? 1) * 100)} unit="%" on={(v) => SET({ opacity: v / 100 })} />
    {one.type !== "image" && <Rg l="Blur" v={one.blur || 0} max={30} unit="px" on={(v) => SET({ blur: v })} />}
    {(one.type === "shape" || one.type === "text" || one.type === "form") && <Rg l="Frosted glass (blurs what is behind)" v={one.glass || 0} max={30} unit="px" on={(v) => SET({ glass: v })} />}
    <Sel l="Blend mode" v={one.blend || ""} on={(v) => SET({ blend: v })} opts={BLENDS} />
  </G>;
  const Anim = () => <G t="Animation" ic="➚" open={false}>
    <div className="lp-chips">{anims.map(([k, l]) => <button key={k} className={(one.anim || "") === k ? "on" : ""} onClick={() => SET({ anim: k })}>{l}</button>)}</div>
    {one.anim && <><Rg l="Duration" v={one.adur || 0.8} min={0.2} max={2.5} step={0.1} unit="s" on={(v) => SET({ adur: v })} /><Rg l="Delay" v={one.adel || 0} max={2} step={0.1} unit="s" on={(v) => SET({ adel: v })} /></>}
    <p className="lbc-hint">Plays when the item scrolls into view on the live page.</p>
  </G>;
  const head = <div className="lp-top"><b>{one ? one.name || one.type : S.length > 1 ? S.length + " items" : "Page"}</b>{one && <small>{one.type}</small>}<span className="grow" /><button className="lp-x" title="Hide this panel" onClick={onClose}>⟩</button></div>;
  if (!one && S.length > 1) return <>{head}<div className="lp-body">
    <G t="Line them up" ic="⇔"><div className="lbc-grid3">{[["left", "⇤ Left"], ["hc", "↔ Center"], ["right", "Right ⇥"], ["top", "⤒ Top"], ["vc", "↕ Middle"], ["bottom", "Bottom ⤓"]].map(([k, l]) => <button key={k} onClick={() => { const b = { x: Math.min(...S.map((e) => e.x)), y: Math.min(...S.map((e) => e.y)), r: Math.max(...S.map((e) => e.x + e.w)), bt: Math.max(...S.map((e) => e.y + e.h)) }; upd(sel, (e) => (k === "left" ? { x: b.x } : k === "right" ? { x: b.r - e.w } : k === "hc" ? { x: Math.round((b.x + b.r - e.w) / 2) } : k === "top" ? { y: b.y } : k === "bottom" ? { y: b.bt - e.h } : { y: Math.round((b.y + b.bt - e.h) / 2) })); }}>{l}</button>)}</div>
      <button className="lbc-btn sm" onClick={() => upd(sel, (e) => ({ x: Math.round((W - e.w) / 2) }))}>Center on the page</button></G>
    <G t="Effects" ic="✦"><Rg l="See-through (opacity)" v={Math.round((S[0].opacity ?? 1) * 100)} unit="%" on={(v) => SET({ opacity: v / 100 })} /><Sel l="Animation" v={S[0].anim || ""} on={(v) => SET({ anim: v })} opts={anims} /></G>
    <p className="lbc-hint">Drag any of them to move them together.</p></div></>;
  if (!one) return <>{head}<div className="lp-body">
    <G t="Page background" ic="▤"><FillEd e={{ fill: doc.bg, bgSize: doc.bgSize, bgPos: doc.bgPos, ov: doc.overlay }} grads={grads} swatch={swatch} upload={upload} label="Page" on={(o) => setDoc((d) => ({ ...d, ...(o.fill !== undefined ? { bg: o.fill, bgImg: "" } : {}), ...(o.bgSize !== undefined ? { bgSize: o.bgSize } : {}), ...(o.bgPos !== undefined ? { bgPos: o.bgPos } : {}), ...(o.ov !== undefined ? { overlay: o.ov } : {}) }))} /></G>
    <G t="Page length" ic="↕"><div className="lp-row"><N l="Height (px)" v={doc.h} on={(v) => setDoc((d) => ({ ...d, h: Math.max(100, v) }))} /><button className="lbc-btn sm" onClick={() => setDoc((d) => ({ ...d, h: d.h + 300 }))}>+ Add space</button></div>
      <button className="lbc-btn sm ghost" onClick={() => setDoc((d) => ({ ...d, h: Math.max(400, Math.ceil(Math.max(0, ...d.els.filter((e) => !e.hidden).map((e) => e.y + e.h)) + 20)) }))}>✂ Remove empty space at the end</button></G>
    <G t="On tablets & computers" ic="🖥" open={false}><C l="Colour beside the page" v={doc.outer} on={(c) => setDoc((d) => ({ ...d, outer: c }))} /><p className="lbc-hint">Canvas pages are made for phones; on big screens they show as a centred phone-width column.</p></G>
    <p className="lbc-hint">Click anything on the phone to change it. Shortcuts: Ctrl+Z / Y · Ctrl+D copy · Del delete · arrows nudge (Shift = 10) · double-click text to type · Alt while dragging = no snapping.</p></div></>;
  return <>{head}<div className="lp-body">
    <G t="Position & size" ic="⌖" open={false}>
      <div className="lp-row4"><N l="X" v={one.x} on={(v) => SET({ x: v })} /><N l="Y" v={one.y} on={(v) => SET({ y: v })} /><N l="Width" v={one.w} on={(v) => SET({ w: Math.max(1, v) })} />{!AUTO_H(one) ? <N l="Height" v={one.h} on={(v) => SET({ h: Math.max(1, v) })} /> : <N l="Rotate" v={one.rot || 0} on={(v) => SET({ rot: v })} />}</div>
      {!AUTO_H(one) && <Rg l="Rotate" v={one.rot || 0} min={-180} max={180} unit="°" on={(v) => SET({ rot: v })} />}
      <div className="lp-chips"><button onClick={() => SET({ x: Math.round((W - one.w) / 2) })}>↔ Center</button><button onClick={() => SET({ x: 0, w: W })}>⇔ Full width</button><button onClick={() => order("front")}>To front</button><button onClick={() => order("back")}>To back</button><button className={one.flipX ? "on" : ""} onClick={() => SET({ flipX: !one.flipX })}>⇋ Flip</button></div>
    </G>
    {one.type === "text" && Typo()}
    {one.type === "button" && <><G t="Button" ic="▭">
      <label className="lp-f"><small>Button text</small><input value={one.text} onChange={(e) => SET({ text: e.target.value })} /></label>
      <label className="lp-f"><small>When clicked, go to</small><input value={one.href || ""} placeholder="#form · https://… · tel:… · https://wa.me/91…" onChange={(e) => SET({ href: e.target.value })} /></label>
      <div className="lp-chips">{[["#form", "Scroll to form"], ["https://wa.me/91", "WhatsApp"], ["tel:+91", "Call"]].map(([k, l]) => <button key={l} onClick={() => SET({ href: k })}>{l}</button>)}</div>
      <h6>On hover</h6><div className="lp-row"><C l="Hover fill" v={one.hfill} none on={(c) => SET({ hfill: c })} /><C l="Hover text" v={one.hcolor} none on={(c) => SET({ hcolor: c })} /></div>
      <Sel l="Hover effect" v={one.hov || ""} on={(v) => SET({ hov: v })} opts={[["", "None"], ["lift", "Lift up"], ["grow", "Grow"], ["glow", "Glow"]]} /></G>
      {Typo()}<G t="Button fill" ic="🎨"><FillEd e={one} grads={grads} swatch={swatch} upload={upload} on={SET} /></G></>}
    {one.type === "shape" && <G t="Fill & background" ic="🎨"><FillEd e={one} video grads={grads} swatch={swatch} upload={upload} on={SET} />{!one.ellipse ? <button className="lbc-btn sm ghost" onClick={() => SET({ ellipse: true })}>● Make it a circle</button> : <button className="lbc-btn sm ghost" onClick={() => SET({ ellipse: false })}>■ Make it a box</button>}</G>}
    {one.type === "image" && <G t="Picture" ic="🖼">
      <div className="lp-row"><button className="lbc-btn sm" onClick={replace}>⬆ Replace picture</button></div>
      <label className="lp-f"><small>Picture link</small><input value={one.src} onChange={(e) => SET({ src: e.target.value })} /></label>
      <label className="lp-f"><small>Description (for Google & screen readers)</small><input value={one.alt || ""} onChange={(e) => SET({ alt: e.target.value })} /></label>
      <label className="lp-f"><small>Link when tapped (optional)</small><input value={one.link || ""} placeholder="https://…" onChange={(e) => SET({ link: e.target.value })} /></label>
      <Sel l="Fit" v={one.fit || "cover"} on={(v) => SET({ fit: v })} opts={[["cover", "Fill the frame (crop)"], ["contain", "Show the whole picture"], ["fill", "Stretch"]]} />
      <small className="lp-lab">Focus point</small><PosGrid v={one.pos} on={(v) => SET({ pos: v })} />
      <h6>Adjust</h6>{[["bright", "Brightness", 0, 200, 100], ["contrast", "Contrast", 0, 200, 100], ["sat", "Saturation", 0, 200, 100], ["gray", "Black & white", 0, 100, 0], ["hue", "Hue shift", 0, 360, 0], ["blur", "Blur", 0, 20, 0]].map(([k, l, a, b, d]) => <Rg key={k} l={l} v={one[k] ?? d} min={a} max={b} on={(v) => SET({ [k]: v })} />)}
      <button className="lbc-btn sm ghost" onClick={() => SET({ bright: 100, contrast: 100, sat: 100, gray: 0, hue: 0, blur: 0 })}>↺ Reset adjustments</button></G>}
    {one.type === "form" && <><G t="Form" ic="📝">
      <label className="lp-f"><small>Title</small><input value={one.title} onChange={(e) => SET({ title: e.target.value })} /></label>
      <small className="lp-lab">Fields</small>
      {one.fields.map((f, k) => <div key={k} className="lbc-ff"><input value={f.label} onChange={(e) => SET({ fields: one.fields.map((x, j) => (j === k ? { ...x, label: e.target.value } : x)) })} /><select value={f.type} onChange={(e) => SET({ fields: one.fields.map((x, j) => (j === k ? { ...x, type: e.target.value } : x)) })}>{["text", "tel", "email", "number", "date"].map((t) => <option key={t}>{t}</option>)}</select><button title={f.opt ? "Optional — click to make required" : "Required — click to make optional"} onClick={() => SET({ fields: one.fields.map((x, j) => (j === k ? { ...x, opt: !x.opt } : x)) })}>{f.opt ? "○" : "✱"}</button><button onClick={() => SET({ fields: one.fields.filter((_, j) => j !== k) })}>×</button></div>)}
      <div className="lp-chips">{[["City", "text", "city"], ["Email", "email", "email"], ["Phone", "tel", "phone"], ["Message", "text", "message"]].map(([l, t, n]) => <button key={l} onClick={() => SET({ fields: [...one.fields, { label: l, type: t, name: one.fields.some((x) => x.name === n) ? n + (one.fields.length + 1) : n }] })}>+ {l}</button>)}</div>
      <label className="lp-f"><small>Button text</small><input value={one.btn} onChange={(e) => SET({ btn: e.target.value })} /></label>
      <label className="lp-f"><small>Thank-you message</small><input value={one.success || ""} onChange={(e) => SET({ success: e.target.value })} /></label>
      <p className="lbc-hint ok">✓ Every entry goes to Leads, like any form.</p></G>
      <G t="Form style" ic="🎨" open={false}>
        <div className="lp-row"><C l="Card" v={one.card} on={(c) => SET({ card: c })} /><C l="Title" v={one.tcol || one.fill} on={(c) => SET({ tcol: c })} /></div>
        <div className="lp-row"><C l="Button" v={one.fill} on={(c) => SET({ fill: c })} /><C l="Button text" v={one.color} on={(c) => SET({ color: c })} /></div>
        <div className="lp-row"><C l="Field" v={one.fbg || "#ffffff"} on={(c) => SET({ fbg: c })} /><C l="Field border" v={one.fbd || "#d1d5db"} on={(c) => SET({ fbd: c })} /></div>
        <div className="lp-row"><C l="Field text" v={one.fcol || "#111111"} on={(c) => SET({ fcol: c })} /><N l="Field corners" v={one.frad ?? 10} min={0} on={(v) => SET({ frad: v })} /></div>
        <Sel l="Font" v={one.font} on={(v) => SET({ font: v })} opts={[...new Set([one.font, ...fonts])]} /></G></>}
    {one.type === "countdown" && <G t="Countdown" ic="⏳"><label className="lp-f"><small>Counts down to</small><input type="datetime-local" value={one.date} onChange={(e) => SET({ date: e.target.value })} /></label><div className="lp-row"><C l="Box" v={one.fill} on={(c) => SET({ fill: c })} /><C l="Numbers" v={one.color} on={(c) => SET({ color: c })} /></div><Sel l="Font" v={one.font} on={(v) => SET({ font: v })} opts={[...new Set([one.font, ...fonts])]} /></G>}
    {one.type === "video" && <G t="Video" ic="▶"><label className="lp-f"><small>YouTube link</small><input value={one.url} onChange={(e) => SET({ url: e.target.value })} /></label></G>}
    {(one.type === "icon" || one.type === "line" || one.type === "svg") && <G t="Colour" ic="🎨"><C l="Colour" v={one.color} on={(c) => SET({ color: c })} />{one.type === "icon" && <Rg l="Line thickness" v={one.stroke || 1.8} min={0.5} max={4} step={0.1} on={(v) => SET({ stroke: v })} />}{one.type === "line" && <Sel l="Style" v={one.dash || "solid"} on={(v) => SET({ dash: v })} opts={["solid", "dashed", "dotted"]} />}</G>}
    {one.type !== "line" && one.type !== "icon" && Border()}
    {one.type !== "line" && Shadow()}
    {Effects()}
    {Anim()}
  </div></>;
}

/* ============================== landing page anatomy ============================== */
/* v197: "Page structure" — the parts of a high-converting landing page, in order, shown on an animated phone. Add any part, or all. */
export const ANATOMY = [
  ["nav", "Navigation bar", "Logo and one clear button. Keep it simple so visitors don't wander off."],
  ["hero", "Hero section", "Capture attention: a big promise, who it is for and one main button."],
  ["stats", "Trust numbers", "Quick proof — customers, rating, years of experience."],
  ["problem", "Problem statement", "Name the pain your visitor feels, so they think “that's me”."],
  ["features", "Products & features", "Explain what they get — three clear points with icons."],
  ["benefits", "Benefits", "Show the result they will get, with a picture."],
  ["reviews", "Testimonials", "Real reviews from real people build confidence."],
  ["pricing", "Offer & price", "The price, what's included and a strong button."],
  ["form", "Lead form", "Collect name and phone — every entry goes to Leads."],
  ["faq", "FAQ", "Answer the doubts that stop people from saying yes."],
  ["cta", "Final call to action", "One last push — a little urgency and the button again."],
  ["footer", "Footer", "Contact details, links and copyright."],
];
const WF = {
  nav: <div className="wf-nav"><i className="lg" /><i className="bt" /></div>,
  hero: <div className="wf-hero"><i className="t1" /><i className="t2" /><i className="t3" /><i className="bt" /><i className="im" /></div>,
  stats: <div className="wf-cols"><i /><i /><i /></div>,
  problem: <div className="wf-prob"><i className="h" /><div className="wf-cols"><i /><i /><i /></div></div>,
  features: <div className="wf-feat">{[0, 1, 2].map((k) => <div key={k}><i className="dot" /><i className="ln" /></div>)}</div>,
  benefits: <div className="wf-ben"><div><i /><i /><i /></div><i className="im" /></div>,
  reviews: <div className="wf-cols rv"><i>★★★★★</i><i>★★★★★</i><i>★★★★★</i></div>,
  pricing: <div className="wf-price"><i className="p" /><i className="l" /><i className="l" /><i className="bt" /></div>,
  form: <div className="wf-form"><i /><i /><i className="bt" /></div>,
  faq: <div className="wf-faq"><i /><i /><i /></div>,
  cta: <div className="wf-cta"><i className="l" /><i className="bt" /></div>,
  footer: <div className="wf-foot"><i /><i /></div>,
};
export function Anatomy({ onClose, onAdd, onAll }) {
  const [on, setOn] = useState(0), [auto, setAuto] = useState(true), [added, setAdded] = useState(() => new Set());
  useEffect(() => { if (!auto) return undefined; const t = setInterval(() => setOn((x) => (x + 1) % ANATOMY.length), 1800); return () => clearInterval(t); }, [auto]);
  useEffect(() => { const k = (e) => e.key === "Escape" && onClose(); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [onClose]);
  useEffect(() => { const el = document.querySelector(".an-wf .on"); if (el) el.scrollIntoView({ block: "nearest", behavior: "smooth" }); const li = document.querySelector(".an-list .on"); if (li) li.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [on]);
  const pick = (k) => { setAuto(false); setOn(k); };
  return <div className="an-ov" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
    <div className="an-box">
      <header><div><b>🧩 The perfect landing page</b><small>Every section has a purpose — together they take a visitor from “who are you?” to “sign me up”.</small></div><button className="an-x" onClick={onClose}>✕</button></header>
      <div className="an-main">
        <div className="an-phone"><div className="an-wf">{ANATOMY.map(([k, l], i) => <div key={k} className={"an-blk b-" + k + (i === on ? " on" : "")} style={{ animationDelay: i * 70 + "ms" }} onClick={() => pick(i)}>{WF[k]}<span className="an-tag">{String(i + 1).padStart(2, "0")} · {l}</span></div>)}</div></div>
        <div className="an-side">
          <div className="an-now" key={on}><span>{String(on + 1).padStart(2, "0")} / {ANATOMY.length}</span><b>{ANATOMY[on][1]}</b><p>{ANATOMY[on][2]}</p>
            <button className="an-add big" onClick={() => { onAdd(ANATOMY[on][0]); setAdded((s) => new Set(s).add(on)); }}>{added.has(on) ? "✓ Added — add again" : "+ Add this section to my page"}</button></div>
          <ol className="an-list">{ANATOMY.map(([k, l, d], i) => <li key={k} className={i === on ? "on" : ""} onClick={() => pick(i)}><em>{String(i + 1).padStart(2, "0")}</em><div><b>{l}</b><small>{d}</small></div>
            <button className="an-add" onClick={(e) => { e.stopPropagation(); onAdd(k); setAdded((s) => new Set(s).add(i)); }} title="Add to the end of my page">{added.has(i) ? "✓" : "+"}</button></li>)}</ol>
        </div>
      </div>
      <footer><button className={"an-play" + (auto ? " on" : "")} onClick={() => setAuto(!auto)}>{auto ? "❚❚ Pause" : "▶ Play"}</button><span className="grow" /><button className="an-ghost" onClick={onClose}>Close</button><button className="an-all" onClick={() => onAll(ANATOMY.map((x) => x[0]))}>⚡ Build the whole structure</button></footer>
    </div>
  </div>;
}
