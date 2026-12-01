// v159 — Leads by location: an India-first map (Leaflet + free CARTO/OpenStreetMap tiles, no API key) with leads per state and city.
// Where a lead's place comes from: a State / City / PIN code field in the form (most reliable), otherwise the visitor's
// approximate location from their internet address (added by your server when the lead arrives).
import { useEffect, useMemo, useRef, useState } from "react";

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
export function placeOf(l) {
  const g = l.geo || {}, pin = field(l, /^(pin|pin ?code|pincode|zip|zip ?code|postal ?code|postcode)$/i);
  const st = field(l, /^(state|province|region)$/i), city = field(l, /^(city|town|location|place|district)$/i);
  const state = canon(st || pinState(pin) || g.region || "");
  const country = (st || pin) && !g.country ? "India" : g.country || (state && STATE_LL[state] ? "India" : "");
  return { state, city: city ? city.replace(/\b\w/g, (c) => c.toUpperCase()) : g.city || "", country, lat: g.lat, lon: g.lon, how: st || city || pin ? "form" : g.city || g.region ? "ip" : "" };
}

/* Leaflet from a CDN, loaded only when this panel is shown */
let LP = null;
const loadLeaflet = () => LP || (LP = new Promise((res, rej) => {
  if (window.L) return res(window.L);
  const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css"; document.head.appendChild(css);
  const s = document.createElement("script"); s.src = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"; s.onload = () => res(window.L); s.onerror = () => { LP = null; rej(new Error("map")); }; document.head.appendChild(s);
}));

export default function LeadMap({ leads, range }) {
  const [sel, setSel] = useState(""), [mapErr, setMapErr] = useState(false), box = useRef(null), mapRef = useRef(null), layer = useRef(null);
  const rows = useMemo(() => leads.map((l) => ({ l, p: placeOf(l) })), [leads]);
  const known = rows.filter((r) => r.p.state || r.p.city), unknown = rows.length - known.length;
  const states = useMemo(() => {
    const m = new Map();
    known.forEach(({ p }) => { const k = (p.state && p.country && p.country !== "India" ? `${p.state}, ${p.country}` : p.state) || (p.country && p.country !== "India" ? p.country : "") || "Unknown state"; const o = m.get(k) || { name: k, n: 0, cities: new Map(), lat: 0, lon: 0, ll: 0, country: p.country }; o.n++; if (p.city) o.cities.set(p.city, (o.cities.get(p.city) || 0) + 1); if (p.lat != null && p.lon != null) { o.lat += p.lat; o.lon += p.lon; o.ll++; } m.set(k, o); });
    return [...m.values()].map((o) => ({ ...o, cities: [...o.cities.entries()].sort((a, b) => b[1] - a[1]), at: STATE_LL[o.name] || (o.ll ? [o.lat / o.ll, o.lon / o.ll] : null) })).sort((a, b) => b.n - a.n);
  }, [known]); // eslint-disable-line react-hooks/exhaustive-deps
  const max = states.length ? states[0].n : 1, total = known.length;
  const cur = states.find((s) => s.name === sel);
  const cityList = cur ? cur.cities : (() => { const m = new Map(); known.forEach(({ p }) => p.city && m.set(p.city, (m.get(p.city) || 0) + 1)); return [...m.entries()].sort((a, b) => b[1] - a[1]); })();

  /* draw / refresh the map */
  useEffect(() => {
    let dead = false;
    loadLeaflet().then((L) => {
      if (dead || !box.current) return;
      if (!mapRef.current) {
        mapRef.current = L.map(box.current, { zoomControl: true, scrollWheelZoom: false, attributionControl: true }).setView([22.6, 80.5], 4);
        L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", { maxZoom: 12, subdomains: "abcd", attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> © <a href="https://carto.com/attributions">CARTO</a>' }).addTo(mapRef.current);
      }
      if (layer.current) layer.current.remove();
      const g = L.layerGroup().addTo(mapRef.current); layer.current = g;
      const pts = [];
      states.forEach((s) => {
        if (!s.at) return; pts.push(s.at);
        const r = 8 + Math.sqrt(s.n / max) * 26, on = s.name === sel;
        const c = L.circleMarker(s.at, { radius: r, color: on ? "#121852" : "#f5b301", weight: on ? 3 : 2, fillColor: "#f5b301", fillOpacity: on ? 0.75 : 0.5 }).addTo(g);
        c.bindTooltip(`<b>${s.name}</b><br>${s.n} lead${s.n > 1 ? "s" : ""}${s.cities.length ? "<br>" + s.cities.slice(0, 3).map(([n, k]) => `${n} · ${k}`).join("<br>") : ""}`, { direction: "top" });
        c.on("click", () => setSel((x) => (x === s.name ? "" : s.name)));
        L.marker(s.at, { icon: L.divIcon({ className: "lm-num", html: String(s.n), iconSize: [30, 16] }), interactive: false }).addTo(g);
      });
      if (pts.length > 1 && !sel) mapRef.current.fitBounds(pts, { padding: [36, 36], maxZoom: 6 });
      else if (cur && cur.at) mapRef.current.setView(cur.at, 6);
      setTimeout(() => mapRef.current && mapRef.current.invalidateSize(), 120);
    }).catch(() => setMapErr(true));
    return () => { dead = true; };
  }, [states, sel]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { if (mapRef.current) { mapRef.current.remove(); mapRef.current = null; } }, []);

  return (
    <div className="panel lm">
      <div className="row between"><b>📍 Leads by location</b><span className="mut sm">{states.filter((s) => s.name !== "Unknown state").length} states / regions · {total} of {rows.length} leads with a location · last {range} days</span></div>
      <div className="lm-grid">
        <div className="lm-mapw">{mapErr ? <div className="lm-nomap">The map couldn't load (no internet?) — the list on the right still works.</div> : <div ref={box} className="lm-map" />}
          {sel && <button className="lm-clear" onClick={() => setSel("")}>✕ {sel}</button>}</div>
        <div className="lm-side">
          {!states.length ? <p className="mut">No location data yet. New leads from your live pages get their state and city automatically — or add a <b>State</b>, <b>City</b> or <b>PIN code</b> field to your form for exact places.</p> : <>
            <div className="lm-h">By state</div>
            <div className="lm-list">{states.slice(0, 12).map((s) => (
              <button key={s.name} className={"lm-row" + (sel === s.name ? " on" : "")} onClick={() => setSel(sel === s.name ? "" : s.name)}>
                <span className="lm-n">{s.name}</span><span className="lm-bar"><i style={{ width: (s.n / max) * 100 + "%" }} /></span><b>{s.n}</b><small>{Math.round((s.n / total) * 100)}%</small></button>))}</div>
            <div className="lm-h">{cur ? `Cities in ${cur.name}` : "Top cities"}</div>
            <div className="lm-cities">{cityList.length ? cityList.slice(0, 8).map(([c, n]) => <span key={c}>{c} <b>{n}</b></span>) : <span className="mut sm">No city names yet.</span>}</div>
          </>}
          {unknown > 0 && <p className="mut sm lm-note">{unknown} lead{unknown === 1 ? "" : "s"} without a location (older leads, added by hand, or location not available).</p>}
          <p className="mut sm lm-note">Places from your form's State / City / PIN code fields are exact; others are estimated from the visitor's internet address (state is usually right, city can be off).</p>
        </div>
      </div>
    </div>
  );
}
