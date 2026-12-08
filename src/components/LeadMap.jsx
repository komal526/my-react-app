// v159/v164 — Leads by location: an India-first map (Leaflet + free OpenStreetMap tiles, no API key) with leads per state and city.
// v164: places typed in a form ("Hamirpur, HP", "Phagwara") are found on the map with OpenStreetMap search (through your server, cached).
// Where a lead's place comes from: a State / City / PIN code field in the form (most reliable), otherwise the visitor's
// approximate location from their internet address (added by your server when the lead arrives).
import { useEffect, useMemo, useRef, useState } from "react";
import { geoPlaces } from "../lib.js";

/* rough middle of each Indian state / union territory (for the map bubbles) */
const STATE_LL = {
  "Andhra Pradesh": [15.9, 79.7], "Arunachal Pradesh": [28.2, 94.7], Assam: [26.2, 92.9], Bihar: [25.6, 85.6], Chhattisgarh: [21.3, 81.9], Goa: [15.3, 74.1], Gujarat: [22.3, 71.6],
  Haryana: [29.1, 76.1], "Himachal Pradesh": [31.9, 77.2], Jharkhand: [23.6, 85.3], Karnataka: [15.3, 75.7], Kerala: [10.4, 76.4], "Madhya Pradesh": [23.5, 78.3], Maharashtra: [19.5, 75.7],
  Manipur: [24.7, 93.9], Meghalaya: [25.5, 91.4], Mizoram: [23.2, 92.9], Nagaland: [26.1, 94.5], Odisha: [20.5, 84.4], Punjab: [31.0, 75.4], Rajasthan: [26.6, 73.8], Sikkim: [27.5, 88.5],
  "Tamil Nadu": [11.1, 78.4], Telangana: [17.9, 79.1], Tripura: [23.8, 91.6], "Uttar Pradesh": [26.9, 80.9], Uttarakhand: [30.1, 79.1], "West Bengal": [23.0, 87.9],
  Delhi: [28.64, 77.2], "Jammu and Kashmir": [33.6, 75.0], Ladakh: [34.2, 77.6], Chandigarh: [30.73, 76.78], Puducherry: [11.93, 79.8], "Andaman and Nicobar Islands": [11.7, 92.7],
  "Dadra and Nagar Haveli and Daman and Diu": [20.4, 72.9], Lakshadweep: [10.6, 72.6],
};
const ALIAS = { "national capital territory of delhi": "Delhi", "nct of delhi": "Delhi", "new delhi": "Delhi", "delhi ncr": "Delhi", orissa: "Odisha", "jammu & kashmir": "Jammu and Kashmir", "j&k": "Jammu and Kashmir", pondicherry: "Puducherry", "andaman & nicobar": "Andaman and Nicobar Islands", uttaranchal: "Uttarakhand", "tamilnadu": "Tamil Nadu", "up": "Uttar Pradesh", "mp": "Madhya Pradesh", "hp": "Himachal Pradesh", "wb": "West Bengal" };
const canon = (s) => { const t = String(s || "").trim(); if (!t) return ""; const k = t.toLowerCase(); if (ALIAS[k]) return ALIAS[k]; const hit = Object.keys(STATE_LL).find((x) => x.toLowerCase() === k); return hit || t.replace(/\b\w/g, (c) => c.toUpperCase()); };
/* Indian PIN code → state (by its first digits; good enough for a map) */
const pinState = (pin) => {
  const p = String(pin || "").replace(/\D/g, ""); if (p.length !== 6) return "";
  const a = +p.slice(0, 2), b = +p.slice(0, 3);
  if (b >= 246 && b <= 249 || b === 262 || b === 263) return "Uttarakhand";
  if (b === 403) return "Goa"; if (b === 605) return "Puducherry"; if (b === 737) return "Sikkim"; if (b === 744) return "Andaman and Nicobar Islands"; if (b === 160) return "Chandigarh";
  if (b >= 790 && b <= 792) return "Arunachal Pradesh"; if (b === 793 || b === 794) return "Meghalaya"; if (b === 795) return "Manipur"; if (b === 796) return "Mizoram"; if (b === 797 || b === 798) return "Nagaland"; if (b === 799) return "Tripura";
  if ([813, 814, 815, 816, 822, 825, 826, 827, 828, 829, 831, 832, 833, 834, 835].includes(b)) return "Jharkhand";
  if (b >= 500 && b <= 509) return "Telangana"; if (b === 194) return "Ladakh";
  const M = [[11, 11, "Delhi"], [12, 13, "Haryana"], [14, 16, "Punjab"], [17, 17, "Himachal Pradesh"], [18, 19, "Jammu and Kashmir"], [20, 28, "Uttar Pradesh"], [30, 34, "Rajasthan"], [36, 39, "Gujarat"], [40, 44, "Maharashtra"], [45, 48, "Madhya Pradesh"], [49, 49, "Chhattisgarh"], [51, 53, "Andhra Pradesh"], [56, 59, "Karnataka"], [60, 64, "Tamil Nadu"], [67, 69, "Kerala"], [70, 74, "West Bengal"], [75, 77, "Odisha"], [78, 78, "Assam"], [80, 85, "Bihar"]];
  const m = M.find(([x, y]) => a >= x && a <= y); return m ? m[2] : "";
};
const field = (l, re) => { const d = l.data || {}; const k = Object.keys(d).find((x) => re.test(x.trim())); return k ? String(d[k] || "").trim() : ""; };
/* short state codes people type after a city: "Hamirpur, HP" */
const CODE = { AP: "Andhra Pradesh", AR: "Arunachal Pradesh", AS: "Assam", BR: "Bihar", CG: "Chhattisgarh", CT: "Chhattisgarh", GA: "Goa", GJ: "Gujarat", HR: "Haryana", HP: "Himachal Pradesh", JH: "Jharkhand", KA: "Karnataka", KL: "Kerala",
  MP: "Madhya Pradesh", MH: "Maharashtra", MN: "Manipur", ML: "Meghalaya", MZ: "Mizoram", NL: "Nagaland", OD: "Odisha", OR: "Odisha", PB: "Punjab", RJ: "Rajasthan", SK: "Sikkim", TN: "Tamil Nadu", TS: "Telangana", TG: "Telangana",
  TR: "Tripura", UP: "Uttar Pradesh", UK: "Uttarakhand", UT: "Uttarakhand", WB: "West Bengal", DL: "Delhi", JK: "Jammu and Kashmir", LA: "Ladakh", CH: "Chandigarh", PY: "Puducherry", AN: "Andaman and Nicobar Islands" };
const stateIn = (t) => { const k = String(t || "").trim(); if (!k) return ""; if (CODE[k.toUpperCase()] && k.length <= 3) return CODE[k.toUpperCase()]; const c = canon(k); return STATE_LL[c] ? c : ""; };
const tidy = (t) => String(t || "").replace(/\s+/g, " ").trim().replace(/\b\w/g, (c) => c.toUpperCase());

/* found places, kept in the browser so the map is instant next time */
const GK = "lb_geoc_v1";
let GC = (() => { try { return JSON.parse(localStorage.getItem(GK) || "{}") || {}; } catch { return {}; } })();
const gcSave = () => { try { localStorage.setItem(GK, JSON.stringify(GC)); } catch { /* full */ } };
const gq = (city, st) => (st ? `${city}, ${st}` : city).toLowerCase();

/* what the person typed → the text we search for (null = nothing to look up) */
function typed(l) {
  const pin = field(l, /^(pin|pin ?code|pincode|zip|zip ?code|postal ?code|postcode)$/i);
  const st0 = field(l, /^(state|province|region)$/i), raw = field(l, /^(city|town|location|place|district|address|area)$/i);
  let city = raw, st = stateIn(st0);
  const parts = raw.split(",").map((x) => x.trim()).filter(Boolean);
  if (parts.length > 1) { const s2 = stateIn(parts[parts.length - 1]); if (s2) { st = st || s2; parts.pop(); } city = parts.slice(-1)[0] || ""; }
  else if (stateIn(raw)) { st = st || stateIn(raw); city = ""; }
  return { pin, st: st || (st0 ? canon(st0) : "") || pinState(pin), city: city ? tidy(city) : "" };
}

export function placeOf(l) {
  const g = l.geo || {}, t = typed(l);
  /* v199: the visitor allowed their phone's location (GPS) → exact city and state */
  if (g.src === "gps" && (g.region || g.city)) { const st = canon(g.region || ""), at = STATE_LL[st]; return { state: st, city: g.city || "", country: g.country || "India", lat: g.lat != null ? +g.lat : at ? at[0] : null, lon: g.lon != null ? +g.lon : at ? at[1] : null, how: "gps" }; }
  if (t.city || t.st || t.pin) {
    const hit = t.city ? GC[gq(t.city, t.st)] : null;
    if (hit) return { state: canon(hit.state) || t.st, city: hit.city || t.city, country: hit.country || "India", lat: hit.lat, lon: hit.lon, how: "form" };
    const at = STATE_LL[t.st];
    return { state: t.st, city: t.city, country: t.st ? "India" : "", lat: at ? at[0] : null, lon: at ? at[1] : null, how: "form", rough: true, look: t.city && hit !== null ? gq(t.city, t.st) : "", q: t.city ? (t.st ? `${t.city}, ${t.st}` : t.city) : "" };
  }
  /* v197: an internet connection only tells the STATE reliably (the city is usually the network's hub city) — so only the state is used */
  if (g.unsure) return { state: "", city: "", country: g.country || "India", lat: null, lon: null, how: "ip", unsure: true };   /* v205: the two lookups disagreed */
  if (g.city || g.region) { const st = canon(g.region || ""), at = STATE_LL[st]; return { state: st, city: "", country: g.country || "", lat: at ? at[0] : g.lat, lon: at ? at[1] : g.lon, how: "ip", rough: true }; }
  return { state: "", city: "", country: "", lat: null, lon: null, how: "" };
}

/* Leaflet from a CDN, loaded only when this panel is shown */
let LP = null;
const loadLeaflet = () => LP || (LP = new Promise((res, rej) => {
  if (window.L) return res(window.L);
  const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css"; document.head.appendChild(css);
  const s = document.createElement("script"); s.src = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"; s.onload = () => res(window.L); s.onerror = () => { LP = null; rej(new Error("map")); }; document.head.appendChild(s);
}));
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export default function LeadMap({ leads, range }) {
  const [sel, setSel] = useState(""), [mapErr, setMapErr] = useState(false), [tick, setTick] = useState(0), [finding, setFinding] = useState(0);
  const box = useRef(null), mapRef = useRef(null), layer = useRef(null);

  /* look up typed places we haven't found yet (a few per second — OpenStreetMap's fair-use rule) */
  useEffect(() => {
    let dead = false;
    const run = async (round) => {
      const want = new Map(); leads.forEach((l) => { const p = placeOf(l); if (p.look && !(p.look in GC)) want.set(p.look, p.q); });
      if (!want.size || round > 40 || dead) { setFinding(0); return; }
      setFinding(want.size);
      try {
        const r = await geoPlaces([...want.values()].slice(0, 60)); if (dead) return;
        let got = 0; Object.entries(r.places).forEach(([q, g]) => { GC[q.toLowerCase()] = g || null; got++; }); gcSave(); setTick((x) => x + 1);
        if (!r.err && (r.more || got)) setTimeout(() => run(round + 1), got ? 300 : 2500); else setFinding(0);
      } catch { setFinding(0); }
    };
    run(0); return () => { dead = true; };
  }, [leads]);

  const rows = useMemo(() => leads.map((l) => ({ l, p: placeOf(l) })), [leads, tick]); // eslint-disable-line react-hooks/exhaustive-deps
  const known = rows.filter((r) => r.p.state || r.p.city), unknown = rows.length - known.length;
  const states = useMemo(() => {
    const m = new Map();
    known.forEach(({ p }) => { const k = p.state ? (p.country && p.country !== "India" ? `${p.state}, ${p.country}` : p.state) : p.country && p.country !== "India" ? p.country : "Place not found"; const o = m.get(k) || { name: k, n: 0, cities: new Map(), pts: [] }; o.n++; if (p.city) o.cities.set(p.city, (o.cities.get(p.city) || 0) + 1); if (p.lat != null) o.pts.push([p.lat, p.lon]); m.set(k, o); });
    return [...m.values()].map((o) => ({ ...o, cities: [...o.cities.entries()].sort((a, b) => b[1] - a[1]) })).sort((a, b) => (a.name === "Place not found") - (b.name === "Place not found") || b.n - a.n);
  }, [known]); // eslint-disable-line react-hooks/exhaustive-deps
  /* one pin per place on the map */
  const spots = useMemo(() => {
    const m = new Map();
    known.forEach(({ p }) => { if (p.lat == null) return; const k = p.lat.toFixed(2) + "," + p.lon.toFixed(2); const o = m.get(k) || { at: [p.lat, p.lon], n: 0, name: p.rough ? p.state : p.city || p.state, state: p.state, rough: !!p.rough, form: 0, ip: 0 }; o.n++; o[p.how === "ip" ? "ip" : "form"]++; m.set(k, o); });
    return [...m.values()].sort((a, b) => b.n - a.n);
  }, [known]);
  const max = Math.max(1, ...states.map((s) => s.n)), smax = Math.max(1, ...spots.map((s) => s.n)), total = known.length;
  const cur = states.find((s) => s.name === sel);
  const cityList = cur ? cur.cities : (() => { const m = new Map(); known.forEach(({ p }) => p.city && m.set(p.city, (m.get(p.city) || 0) + 1)); return [...m.entries()].sort((a, b) => b[1] - a[1]); })();
  const nStates = states.filter((s) => s.name !== "Place not found").length;

  /* draw / refresh the map */
  useEffect(() => {
    let dead = false;
    loadLeaflet().then((L) => {
      if (dead || !box.current) return;
      if (!mapRef.current) {
        mapRef.current = L.map(box.current, { zoomControl: true, scrollWheelZoom: false, attributionControl: true }).setView([22.6, 80.5], 4);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 14, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(mapRef.current);
        mapRef.current.attributionControl.setPrefix(false);
      }
      if (layer.current) layer.current.remove();
      const g = L.layerGroup().addTo(mapRef.current); layer.current = g;
      const show = spots.filter((s) => !sel || s.state === sel || (sel === "Place not found" && !s.state));
      spots.forEach((s) => {
        const on = !sel || show.includes(s), r = 9 + Math.sqrt(s.n / smax) * 20;
        const c = L.circleMarker(s.at, { radius: r, color: "#fff", weight: 2.5, fillColor: on ? (s.rough ? "#f59e0b" : "#121852") : "#9aa0bd", fillOpacity: on ? 0.9 : 0.35 }).addTo(g);
        c.bindTooltip(`<div class="lm-tip"><b>${esc(s.name || "Unknown")}</b>${s.state && s.state !== s.name ? `<span>${esc(s.state)}</span>` : ""}<em>${s.n} lead${s.n > 1 ? "s" : ""}</em>${s.rough ? "<small>Somewhere in this state</small>" : s.ip && !s.form ? "<small>From the visitor's internet address</small>" : ""}</div>`, { direction: "top", offset: [0, -r + 2], className: "lm-tt" });
        c.on("click", () => s.state && setSel((x) => (x === s.state ? "" : s.state)));
        if (on) L.marker(s.at, { icon: L.divIcon({ className: "lm-num" + (s.rough ? " r" : ""), html: String(s.n), iconSize: [30, 16] }), interactive: false }).addTo(g);
      });
      const pts = (sel ? show : spots).map((s) => s.at);
      if (pts.length > 1) mapRef.current.fitBounds(pts, { padding: [40, 40], maxZoom: sel ? 9 : 6 });
      else if (pts.length === 1) mapRef.current.setView(pts[0], sel ? 8 : 6);
      setTimeout(() => mapRef.current && mapRef.current.invalidateSize(), 120);
    }).catch(() => setMapErr(true));
    return () => { dead = true; };
  }, [spots, sel]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (mapRef.current) { mapRef.current.remove(); mapRef.current = null; } }, []);

  return (
    <div className="panel lm">
      <div className="lm-head"><div><b>📍 Leads by location</b><small>By state. Exact when the form has a <b>State</b> or <b>PIN code</b> field; otherwise approximate, from the visitor's internet connection (mobile networks can show a nearby state){rows.length > total ? ` · ${rows.length - total} test or preview entr${rows.length - total === 1 ? "y has" : "ies have"} no location` : ""}</small></div>
        <div className="lm-kpis"><span><b>{total}</b>of {rows.length} leads placed</span><span><b>{nStates}</b>state{nStates === 1 ? "" : "s"}</span><span><b>{spots.filter((s) => !s.rough).length}</b>cities</span><span className="lm-rng">Last {range} days</span></div></div>
      <div className="lm-grid">
        <div className="lm-mapw">{mapErr ? <div className="lm-nomap">The map couldn't load (no internet?) — the list on the right still works.</div> : <div ref={box} className="lm-map" />}
          {finding > 0 && <div className="lm-finding"><i />Finding {finding} place{finding === 1 ? "" : "s"} on the map…</div>}
          {sel && <button className="lm-clear" onClick={() => setSel("")}>✕ {sel}</button>}
          <div className="lm-legend"><span><i className="d" />City</span><span><i className="r" />State only</span></div></div>
        <div className="lm-side">
          {!states.length ? <p className="mut">No location data yet. New leads from your live pages get their place automatically — or add a <b>City</b>, <b>State</b> or <b>PIN code</b> field to your form for exact places.</p> : <>
            <div className="lm-h">By state</div>
            <div className="lm-list">{states.slice(0, 14).map((s) => (
              <button key={s.name} className={"lm-row" + (sel === s.name ? " on" : "") + (s.name === "Place not found" ? " nf" : "")} onClick={() => setSel(sel === s.name ? "" : s.name)}>
                <span className="lm-n">{s.name}</span><span className="lm-bar"><i style={{ width: (s.n / max) * 100 + "%" }} /></span><b>{s.n}</b><small>{Math.round((s.n / Math.max(1, total)) * 100)}%</small></button>))}</div>
            <div className="lm-h">{cur ? `Cities in ${cur.name}` : "Top cities"}</div>
            <div className="lm-cities">{cityList.length ? cityList.slice(0, 10).map(([c, n]) => <span key={c}>{c} <b>{n}</b></span>) : <span className="mut sm">No city names yet.</span>}</div>
          </>}
          {unknown > 0 && <p className="mut sm lm-note">{unknown} lead{unknown === 1 ? "" : "s"} without any place (added by hand, or from before tracking was on).</p>}
          {states.some((s) => s.name === "Place not found") && <p className="mut sm lm-note">"Place not found" = the city typed in the form couldn't be found (for example a spelling mistake).</p>}
        </div>
      </div>
    </div>
  );
}
