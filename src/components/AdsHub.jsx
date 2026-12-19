// v275 — Ads & Pixels: one place for Meta ads and tracking. Overview (how it works + results + what is connected),
// Ad Launcher (create & manage ads) and Tracking Pixels (Meta Pixel, Google Analytics / Ads, Tag Manager).
import { lazy, Suspense, useEffect, useState } from "react";
import { phpCall, acctSrv } from "../lib.js";

const AdLauncher = lazy(() => import("./AdLauncher.jsx"));
const Pixels = lazy(() => import("./Pixels.jsx"));
const ads = (action, body = {}) => phpCall(acctSrv(), { action: "ads_" + action, ...body });
const inr = (n) => "₹" + Math.round(n || 0).toLocaleString("en-IN");
const big = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e3 ? Math.round(n / 1e3) + "K" : String(n || 0));
const STEPS = [["Pick a page", "A published landing page — or a WhatsApp chat"], ["Write the ad", "Text, headline and picture — AI can write it"], ["Choose people", "Cities, age, gender, interests"], ["Set a budget", "Per day, for how many days"], ["Launch", "Meta checks it, then it runs"]];

export default function AdsHub({ integ, onChange, projects, start = "home" }) {
  const [tab, setTab] = useState(start), [cfg, setCfg] = useState(null), [list, setList] = useState(null);
  useEffect(() => { if (tab !== "home") return; ads("get").then((r) => setCfg(r.cfg)).catch(() => setCfg({})); ads("list").then((r) => setList(r.ads || [])).catch(() => setList([])); }, [tab]);
  const px = (integ && integ.pixels) || {}, live = projects.filter((p) => p.status === "published").length;
  const t = (list || []).reduce((s, x) => ({ spend: s.spend + (x.spend || 0), reach: s.reach + (x.reach || 0), clicks: s.clicks + (x.clicks || 0), res: s.res + (x.res || 0), on: s.on + (/ACTIVE/.test(x.status || x.st) ? 1 : 0) }), { spend: 0, reach: 0, clicks: 0, res: 0, on: 0 });
  return (
    <div className="ah">
      <div className="ah-top"><div><h1>Ads & Pixels</h1><p>Run Meta ads for your landing pages or WhatsApp, and track every visit and sign-up.</p></div>
        <div className="ah-tabs">{[["home", "Overview"], ["ads", "Ad Launcher"], ["px", "Tracking Pixels"]].map(([k, l]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>{l}</button>)}</div></div>
      <Suspense fallback={<div className="lazy-load"><span className="pub-spin" /></div>}>
        {tab === "ads" && <AdLauncher projects={projects} integ={integ} embed />}
        {tab === "px" && <Pixels integ={integ} onChange={onChange} projects={projects} />}
      </Suspense>
      {tab === "home" && <>
        <div className="ah-hero">
          <div className="ah-ht"><span className="ah-pill">Meta Ad Launcher</span><h2>Turn your landing pages into leads</h2><p>Pick a page, let AI write the ad, choose who sees it and your budget. Leads land in your CRM, chats in your WhatsApp Inbox.</p>
            <button className="ah-go" onClick={() => setTab("ads")}>{cfg && cfg.connected ? "Create an ad →" : "Connect Meta & start →"}</button></div>
          <ol className="ah-steps">{STEPS.map(([h, s], i) => <li key={h}><i>{i + 1}</i><b>{h}</b><small>{s}</small></li>)}</ol>
        </div>
        <div className="ah-kpis">{[["Spent", inr(t.spend)], ["People reached", big(t.reach)], ["Clicks", big(t.clicks)], ["Leads / chats", big(t.res)], ["Cost per lead", t.res ? inr(t.spend / t.res) : "—"], ["Ads running", String(t.on)]].map(([k, v]) => <div key={k}><small>{k}</small><b>{list ? v : "…"}</b></div>)}</div>
        <div className="ah-grid">
          <div className="ah-card"><h3>Connected</h3>
            {[["Meta ad account", cfg && cfg.connected ? "Connected" + (cfg.who ? " · " + cfg.who : "") : "Not connected", cfg && cfg.connected, () => setTab("ads")],
              ["Meta Pixel", px.meta ? "ID " + px.meta : "Not added", !!px.meta, () => setTab("px")],
              ["Google Analytics", px.ga4 || "Not added", !!px.ga4, () => setTab("px")],
              ["Live landing pages", live ? live + " published" : "None yet — publish one first", live > 0, null]].map(([l, v, ok, fn]) => <div key={l} className="ah-row"><span className={"ah-dot" + (ok ? " ok" : "")} /><span><b>{l}</b><small>{v}</small></span>{fn && <button onClick={fn}>{ok ? "Open" : "Set up"}</button>}</div>)}
          </div>
          <div className="ah-card"><h3>Latest ads</h3>
            {list && !list.length && <p className="ah-mut">No ads yet. Your ads and their results show here.</p>}
            {(list || []).slice(0, 5).map((x) => <div key={x.id} className="ah-ad">{x.img && <img src={x.img} alt="" />}<span><b>{x.name}</b><small>{x.dest === "whatsapp" ? "WhatsApp chat" : (x.url || "").replace(/^https:\/\//, "")}</small></span><em className={/ACTIVE/.test(x.status || x.st) ? "on" : ""}>{/ACTIVE/.test(x.status || x.st) ? "Running" : "Paused"}</em><b className="ah-n">{inr(x.spend)}</b></div>)}
            {list && list.length > 0 && <button className="ah-lk" onClick={() => setTab("ads")}>All ads →</button>}
          </div>
          <div className="ah-card ah-tips"><h3>Good to know</h3>
            <p><b>Two kinds of ads.</b> Landing-page ads send people to your page (add your Meta Pixel to count sign-ups). WhatsApp ads open a chat with your number — your flows and AI reply.</p>
            <p><b>Nothing spends by surprise.</b> New ads are saved paused unless you tick “Start now”. Meta reviews each ad first.</p>
            <p><b>Billing.</b> Meta charges your card / UPI directly, plus 18% GST. Start small: ₹300–500 a day for 3–5 days, then keep what works.</p>
          </div>
        </div>
      </>}
    </div>
  );
}
