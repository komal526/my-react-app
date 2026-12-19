// v274 — Meta Ad Launcher: one simple 5-step flow to run Facebook + Instagram ads for a landing page, or ads that open WhatsApp.
// Steps: 1 What to promote · 2 The ad · 3 Who sees it · 4 Budget · 5 Check & launch. Ads are made PAUSED unless you tick "Start now".
import { useEffect, useMemo, useState } from "react";
import { phpCall, acctSrv, liveAddr, imgPut, callAI, browserAi } from "../lib.js";

const ads = (action, body = {}) => phpCall(acctSrv(), { action: "ads_" + action, ...body });
const STEPS = ["Promote", "Ad", "Audience", "Budget", "Launch"];
const CTAS = [["LEARN_MORE", "Learn more"], ["SIGN_UP", "Sign up"], ["BOOK_TRAVEL", "Book now"], ["CONTACT_US", "Contact us"], ["APPLY_NOW", "Apply now"], ["GET_OFFER", "Get offer"], ["SHOP_NOW", "Shop now"], ["REGISTER_NOW", "Register now"]];
const inr = (n) => "₹" + Math.round(n).toLocaleString("en-IN");
const big = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e3 ? Math.round(n / 1e3) + "K" : String(n));

export default function AdLauncher({ projects = [], integ, embed = false }) {
  const [cfg, setCfg] = useState(null), [view, setView] = useState("home"), [err, setErr] = useState("");
  useEffect(() => { ads("get").then((r) => setCfg(r.cfg)).catch((e) => { setErr(e.message); setCfg({}); }); }, []);
  if (!cfg) return <div className="lazy-load"><span className="pub-spin" /></div>;
  return (
    <div className="adl">
      <div className="adl-top">{embed ? <span /> : <div><h1>Ad Launcher</h1><p>Run Facebook & Instagram ads for your landing pages — or ads that open a WhatsApp chat with you.</p></div>}
        <div className="adl-tabs">{[["home", "My ads"], ["new", "＋ New ad"], ["connect", cfg.connected ? "⚙ Meta account" : "Connect Meta"]].map(([k, l]) => <button key={k} className={view === k ? "on" : ""} onClick={() => setView(k)}>{l}</button>)}</div></div>
      {err && <div className="adl-err">{err}</div>}
      {view === "connect" || (!cfg.connected && view !== "home") ? <Connect cfg={cfg} onDone={(c) => { setCfg(c); setView("new"); }} />
        : view === "new" ? <Wizard cfg={cfg} projects={projects} integ={integ} onDone={() => setView("home")} />
        : <MyAds cfg={cfg} onNew={() => setView(cfg.connected ? "new" : "connect")} />}
    </div>
  );
}

/* ---------- connect your Meta ad account ---------- */
function Connect({ cfg, onDone }) {
  const [tok, setTok] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [lists, setLists] = useState(null);
  const [pick, setPick] = useState({ act: cfg.act || "", page: cfg.page || "", ig: cfg.ig || "", pixel: cfg.pixel || "" });
  const go = async (save) => { setBusy(true); setErr(""); try { const r = await ads("connect", save ? { ...pick } : { token: tok.trim() }); setLists(r); setTok(""); if (!pick.act && r.accounts[0]) setPick((p) => ({ ...p, act: r.accounts[0].id, page: p.page || (r.pages[0] || {}).id || "", ig: p.ig || (r.pages[0] || {}).ig || "" })); if (save) onDone(r.cfg); } catch (e) { setErr(e.message); } setBusy(false); };
  useEffect(() => { if (cfg.connected) go(false); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="adl-card adl-conn">
      <h3>{cfg.connected ? "Your Meta ad account" : "Connect your Meta ad account"}</h3>
      {cfg.connected && <p className="adl-ok">✓ Connected as <b>{cfg.who}</b> · token …{cfg.tail}</p>}
      {!lists && <>
        <ol className="adl-how"><li>Open <a href="https://business.facebook.com/settings/system-users" target="_blank" rel="noreferrer">Meta Business Settings → System users</a> and add a system user (Admin).</li>
          <li>Press <b>Assign assets</b>: give it your <b>ad account</b> (Manage campaigns) and your <b>Facebook page</b>.</li>
          <li>Press <b>Generate token</b> → pick your app → tick <b>ads_management, ads_read, pages_show_list, pages_read_engagement, business_management</b> → copy the token.</li>
          <li>Paste it below. It is saved encrypted on your server and never shown again.</li></ol>
        <div className="adl-row"><input type="password" value={tok} onChange={(e) => setTok(e.target.value)} placeholder={cfg.connected ? "Paste a new token to replace it (optional)" : "Paste the access token"} /><button className="adl-go" disabled={busy || (!tok.trim() && !cfg.connected)} onClick={() => go(false)}>{busy ? "Checking…" : "Connect"}</button></div>
      </>}
      {lists && <div className="adl-grid2">
        <label><span>Ad account</span><select value={pick.act} onChange={(e) => setPick({ ...pick, act: e.target.value })}>{lists.accounts.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.cur}{a.st !== 1 ? " (not active)" : ""}</option>)}</select></label>
        <label><span>Facebook page (shows as the advertiser)</span><select value={pick.page} onChange={(e) => { const pg = lists.pages.find((x) => x.id === e.target.value) || {}; setPick({ ...pick, page: e.target.value, ig: pg.ig || "" }); }}>{lists.pages.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label><span>Instagram account</span><input readOnly value={(lists.pages.find((x) => x.id === pick.page) || {}).igu ? "@" + lists.pages.find((x) => x.id === pick.page).igu : "Not linked to this page — ads run on Facebook + Instagram as the page"} /></label>
        <label><span>Meta Pixel ID <em>(optional — counts sign-ups)</em></span><input value={pick.pixel} onChange={(e) => setPick({ ...pick, pixel: e.target.value.replace(/\D/g, "") })} placeholder="e.g. 1234567890" /></label>
        {lists.pageErr && <p className="adl-warn">Pages: {lists.pageErr}</p>}
        <div className="adl-row end"><button className="adl-go" disabled={busy || !pick.act || !pick.page} onClick={() => go(true)}>{busy ? "Saving…" : "Save & continue →"}</button></div>
      </div>}
      {err && <div className="adl-err">{err}</div>}
    </div>
  );
}

/* ---------- the 5-step wizard ---------- */
function Wizard({ cfg, projects, integ, onDone }) {
  const pages = useMemo(() => projects.filter((p) => p.status === "published").map((p) => ({ p, url: liveAddr(p) })).filter((x) => /^https:/.test(x.url)), [projects]);
  const [st, setSt] = useState(0), [busy, setBusy] = useState(""), [err, setErr] = useState(""), [est, setEst] = useState(null), [done, setDone] = useState(null);
  const [a, setA] = useState({ dest: "web", url: "", pid: "", name: "", text: "", head: "", desc: "", cta: "LEARN_MORE", img: "", t: { amin: 25, amax: 45, gender: "all", places: [], interests: [] }, budget: 500, days: 7, from: new Date().toISOString().slice(0, 10), start: false });
  const up = (o) => setA((x) => ({ ...x, ...o })), upT = (o) => setA((x) => ({ ...x, t: { ...x.t, ...o } }));
  const pg = pages.find((x) => x.p.id === a.pid);
  const firstImg = (p) => { const m = String(((p && p.pages && p.pages[0]) || {}).html || "").match(/<img[^>]+src=["'](https:[^"']+)["']/i); return m ? m[1] : ""; };
  const write = async () => { setBusy("ai"); setErr(""); try {
      const src = pg ? String(pg.p.pages[0].html || "").replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>|<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 3500) : "";
      const out = await callAI(browserAi(integ), "You write Meta (Facebook/Instagram) ads for Indian businesses. Reply ONLY JSON: {\"text\":\"primary text, 2-4 short lines with 1-2 emojis, a clear benefit and next step\",\"head\":\"headline max 40 chars\",\"desc\":\"description max 30 chars\"}. No fake claims.", (a.dest === "whatsapp" ? "The ad opens a WhatsApp chat with the business." : "The ad sends people to this landing page: " + a.url) + "\nPage content: " + src + "\nExtra notes: " + a.text, 800);
      const j = JSON.parse((out.match(/\{[\s\S]*\}/) || ["{}"])[0]); up({ text: j.text || a.text, head: (j.head || a.head).slice(0, 40), desc: (j.desc || a.desc).slice(0, 30) });
    } catch (e) { setErr("AI: " + e.message); } setBusy(""); };
  const upImg = async (f) => { if (!f) return; setBusy("img"); try { const d = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = no; r.readAsDataURL(f); }); up({ img: await imgPut(d) }); } catch (e) { setErr(e.message); } setBusy(""); };
  useEffect(() => { if (st !== 2 || !cfg.act) return; const t = setTimeout(() => ads("estimate", { t: a.t }).then((r) => setEst(r)).catch(() => setEst(null)), 600); return () => clearTimeout(t); }, [st, a.t, cfg.act]);
  const ok = [a.dest === "whatsapp" || !!a.url, !!(a.text.trim() && a.head.trim() && a.img), true, a.budget >= 100, true];
  const launch = async () => { setBusy("go"); setErr(""); try { const to = new Date(new Date(a.from).getTime() + (a.days - 1) * 864e5).toISOString().slice(0, 10); const r = await ads("launch", { ad: { ...a, to: a.days > 0 ? to : "" } }); setDone(r.ad); } catch (e) { setErr(e.message); } setBusy(""); };
  if (done) return <div className="adl-card adl-done"><span>🎉</span><h3>{done.st === "ACTIVE" ? "Your ad is live" : "Your ad is ready (paused)"}</h3><p>{done.st === "ACTIVE" ? "Meta reviews it first (usually within a few hours), then it starts showing." : "Nothing is spent yet. Switch it on in My ads when you are ready — Meta reviews it, then it starts."}</p><button className="adl-go" onClick={onDone}>Go to My ads →</button></div>;
  return (
    <div className="adl-wiz">
      <div className="adl-steps">{STEPS.map((l, i) => <button key={l} className={(i === st ? "on " : "") + (i < st ? "ok" : "")} onClick={() => i <= st || ok.slice(0, i).every(Boolean) ? setSt(i) : null}><i>{i < st ? "✓" : i + 1}</i>{l}</button>)}</div>
      <div className="adl-body">
        <div className="adl-card adl-main">
          {st === 0 && <>
            <h3>What do you want to promote?</h3>
            <div className="adl-dest">{[["web", "🌐", "My landing page", "People tap the ad and open your page"], ["whatsapp", "💬", "A WhatsApp chat", "People tap the ad and start a chat with your business number"]].map(([k, ic, t, s]) => <button key={k} className={a.dest === k ? "on" : ""} onClick={() => up({ dest: k, cta: k === "whatsapp" ? "WHATSAPP_MESSAGE" : "LEARN_MORE" })}><span>{ic}</span><b>{t}</b><small>{s}</small></button>)}</div>
            {a.dest === "web" && <>{!pages.length ? <p className="adl-warn">Publish a landing page first — it needs a live https:// link.</p> : <div className="adl-pages">{pages.map(({ p, url }) => <button key={p.id} className={a.pid === p.id ? "on" : ""} onClick={() => up({ pid: p.id, url, name: a.name || p.name, img: a.img || firstImg(p) })}><b>{p.name}</b><small>{url.replace(/^https:\/\//, "")}</small>{a.pid === p.id && <em>✓</em>}</button>)}</div>}</>}
            {a.dest === "whatsapp" && <p className="adl-note">The ad opens WhatsApp with your business number (the one linked to your Facebook page). New chats show in Inbox, and your AI Chat Buddy and flows reply automatically.</p>}
          </>}
          {st === 1 && <>
            <div className="adl-h"><h3>Your ad</h3><button className="adl-ai" disabled={busy === "ai"} onClick={write}>{busy === "ai" ? "Writing…" : "✨ Write it with AI"}</button></div>
            <label><span>Primary text</span><textarea rows={4} value={a.text} onChange={(e) => up({ text: e.target.value })} maxLength={600} placeholder="e.g. Struggling to get leads? 🚀 Join our free webinar this Sunday and learn…" /><small>{a.text.length}/600 · the first 125 characters show before “See more”</small></label>
            <div className="adl-grid2"><label><span>Headline</span><input value={a.head} onChange={(e) => up({ head: e.target.value })} maxLength={40} placeholder="Free webinar · Sunday 8 PM" /></label>
              <label><span>Description <em>(optional)</em></span><input value={a.desc} onChange={(e) => up({ desc: e.target.value })} maxLength={30} placeholder="Seats are limited" /></label>
              {a.dest === "web" && <label><span>Button</span><select value={a.cta} onChange={(e) => up({ cta: e.target.value })}>{CTAS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>}
              <label><span>Picture <em>(1080 × 1080 works best)</em></span><div className="adl-up"><label className="adl-ub">{busy === "img" ? "Uploading…" : "⬆ Upload"}<input type="file" hidden accept="image/*" onChange={(e) => upImg(e.target.files[0])} /></label><input value={a.img} onChange={(e) => up({ img: e.target.value.trim() })} placeholder="…or a picture link" /></div></label></div>
          </>}
          {st === 2 && <>
            <h3>Who should see it?</h3>
            <label><span>Places <em>(empty = all of India)</em></span><Places value={a.t.places} onChange={(places) => upT({ places })} /></label>
            <div className="adl-grid3"><label><span>Age</span><div className="adl-age"><input type="number" min="18" max="65" value={a.t.amin} onChange={(e) => upT({ amin: +e.target.value })} /> to <input type="number" min="18" max="65" value={a.t.amax} onChange={(e) => upT({ amax: +e.target.value })} /></div></label>
              <label><span>Gender</span><div className="adl-seg">{[["all", "All"], ["men", "Men"], ["women", "Women"]].map(([v, l]) => <button key={v} className={a.t.gender === v ? "on" : ""} onClick={() => upT({ gender: v })}>{l}</button>)}</div></label></div>
            <label><span>Interests <em>(optional — empty = Meta finds the right people by itself, often the best)</em></span><Interests value={a.t.interests} onChange={(interests) => upT({ interests })} /></label>
          </>}
          {st === 3 && <>
            <h3>Budget & time</h3>
            <label><span>Daily budget</span><div className="adl-bud">{[300, 500, 1000, 2000].map((v) => <button key={v} className={a.budget === v ? "on" : ""} onClick={() => up({ budget: v })}>{inr(v)}/day</button>)}<input type="number" min="100" value={a.budget} onChange={(e) => up({ budget: Math.max(0, +e.target.value) })} /></div></label>
            <div className="adl-grid2"><label><span>Start</span><input type="date" value={a.from} min={new Date().toISOString().slice(0, 10)} onChange={(e) => up({ from: e.target.value })} /></label>
              <label><span>Run for</span><select value={a.days} onChange={(e) => up({ days: +e.target.value })}>{[3, 5, 7, 14, 30].map((d) => <option key={d} value={d}>{d} days</option>)}<option value={0}>Until I stop it</option></select></label></div>
            <div className="adl-sum"><div><small>Total (max)</small><b>{a.days ? inr(a.budget * a.days) : inr(a.budget) + " / day"}</b></div><div><small>Meta charges</small><b>only what is spent</b></div><div><small>GST</small><b>+18% on Meta's bill</b></div></div>
          </>}
          {st === 4 && <>
            <h3>Check & launch</h3>
            <dl className="adl-check"><dt>Promotes</dt><dd>{a.dest === "whatsapp" ? "WhatsApp chat" : a.url}</dd><dt>Places</dt><dd>{a.t.places.map((p) => p.name).join(", ") || "All of India"} · {a.t.amin}–{a.t.amax} · {a.t.gender}</dd><dt>Interests</dt><dd>{a.t.interests.map((x) => x.name).join(", ") || "Advantage+ (Meta decides)"}</dd><dt>Budget</dt><dd>{inr(a.budget)}/day · {a.days ? a.days + " days from " + a.from : "until you stop it"}</dd></dl>
            <label><span>Ad name <em>(only you see it)</em></span><input value={a.name} onChange={(e) => up({ name: e.target.value })} placeholder="e.g. Webinar Dec · Punjab 25-45" /></label>
            <label className="adl-tick"><input type="checkbox" checked={a.start} onChange={(e) => up({ start: e.target.checked })} /> Start right after Meta's review <small>(otherwise it is saved paused — nothing is spent)</small></label>
          </>}
          {err && <div className="adl-err">{err}</div>}
          <div className="adl-nav">{st > 0 && <button onClick={() => setSt(st - 1)}>← Back</button>}<span />{st < 4 ? <button className="adl-go" disabled={!ok[st]} onClick={() => setSt(st + 1)}>Continue to {STEPS[st + 1]} →</button> : <button className="adl-go" disabled={busy === "go"} onClick={launch}>{busy === "go" ? "Creating your ad…" : a.start ? "🚀 Launch ad" : "Save ad (paused)"}</button>}</div>
        </div>
        <div className="adl-side">
          <div className="adl-card adl-prev"><small>Ad preview</small>
            <div className="adl-fb"><div className="adl-fbh"><i>{(cfg.who || "B")[0]}</i><span><b>Your page</b><small>Sponsored</small></span></div>
              <p>{a.text || "Your primary text shows here…"}</p>
              {a.img ? <img src={a.img} alt="" /> : <div className="adl-noimg">Picture</div>}
              <div className="adl-fbf"><span><small>{a.dest === "whatsapp" ? "WHATSAPP" : (a.url || "yourpage.com").replace(/^https:\/\//, "").split("/")[0].toUpperCase()}</small><b>{a.head || "Your headline"}</b>{a.desc && <em>{a.desc}</em>}</span><button>{a.dest === "whatsapp" ? "Send message" : (CTAS.find((x) => x[0] === a.cta) || CTAS[0])[1]}</button></div></div>
          </div>
          {st === 2 && <div className="adl-card adl-est"><small>Audience estimate</small><b>{est && est.hi ? big(est.lo) + " – " + big(est.hi) : "—"}</b><span>people</span></div>}
          {st === 3 && <div className="adl-card adl-est"><small>Rough results</small><b>{big(Math.round(a.budget * 2.2))} – {big(Math.round(a.budget * 6))}</b><span>people reached per day (varies a lot by niche)</span></div>}
        </div>
      </div>
    </div>
  );
}

function Places({ value, onChange }) {
  const [q, setQ] = useState(""), [l, setL] = useState([]);
  useEffect(() => { if (q.trim().length < 2) { setL([]); return; } const t = setTimeout(() => ads("cities", { q }).then((r) => setL(r.list)).catch(() => setL([])), 350); return () => clearTimeout(t); }, [q]);
  return <div className="adl-tags">{value.map((p) => <em key={p.key}>{p.name}<button onClick={() => onChange(value.filter((x) => x.key !== p.key))}>✕</button></em>)}
    <span className="adl-tq"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type a city or state…" />{l.length > 0 && <div className="adl-dd">{l.map((x) => <button key={x.key} onClick={() => { if (!value.some((v) => v.key === x.key)) onChange([...value, x]); setQ(""); setL([]); }}>{x.name} <small>{x.type}</small></button>)}</div>}</span></div>;
}
function Interests({ value, onChange }) {
  const [q, setQ] = useState(""), [l, setL] = useState([]);
  useEffect(() => { if (q.trim().length < 2) { setL([]); return; } const t = setTimeout(() => ads("interests", { q }).then((r) => setL(r.list)).catch(() => setL([])), 350); return () => clearTimeout(t); }, [q]);
  return <div className="adl-tags">{value.map((p) => <em key={p.id}>{p.name}<button onClick={() => onChange(value.filter((x) => x.id !== p.id))}>✕</button></em>)}
    <span className="adl-tq"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. Real estate, Digital marketing…" />{l.length > 0 && <div className="adl-dd">{l.map((x) => <button key={x.id} onClick={() => { if (!value.some((v) => v.id === x.id)) onChange([...value, { id: x.id, name: x.name }]); setQ(""); setL([]); }}>{x.name} <small>{x.size ? big(x.size) + " people" : ""}</small></button>)}</div>}</span></div>;
}

/* ---------- my ads: results + switch on / off ---------- */
function MyAds({ cfg, onNew }) {
  const [l, setL] = useState(null), [warn, setWarn] = useState(""), [busy, setBusy] = useState("");
  const load = () => ads("list").then((r) => { setL(r.ads || []); setWarn(r.warn || ""); }).catch((e) => { setL([]); setWarn(e.message); });
  useEffect(() => { load(); }, []);
  const flip = async (x) => { setBusy(x.campaign); try { await ads("status", { campaign: x.campaign, on: !/ACTIVE/.test(x.status) }); await load(); } catch (e) { window.alert(e.message); } setBusy(""); };
  if (!l) return <div className="lazy-load"><span className="pub-spin" /></div>;
  const tot = l.reduce((s, x) => ({ spend: s.spend + (x.spend || 0), reach: s.reach + (x.reach || 0), clicks: s.clicks + (x.clicks || 0), res: s.res + (x.res || 0) }), { spend: 0, reach: 0, clicks: 0, res: 0 });
  return <>
    <div className="adl-kpis">{[["Spent", inr(tot.spend)], ["People reached", big(tot.reach)], ["Clicks", big(tot.clicks)], ["Results", big(tot.res)], ["Cost / result", tot.res ? inr(tot.spend / tot.res) : "—"]].map(([k, v]) => <div key={k} className="adl-card"><small>{k}</small><b>{v}</b></div>)}</div>
    {warn && <div className="adl-warn">{warn}</div>}
    {!cfg.connected && <div className="adl-card adl-empty"><b>Connect your Meta ad account to start</b><p>One time: a token from Meta Business Settings. Then every ad takes about a minute.</p><button className="adl-go" onClick={onNew}>Connect Meta →</button></div>}
    {cfg.connected && !l.length && <div className="adl-card adl-empty"><b>No ads yet</b><p>Pick a landing page (or WhatsApp), write the ad with AI, choose the audience and budget — done.</p><button className="adl-go" onClick={onNew}>＋ Create your first ad</button></div>}
    {l.length > 0 && <div className="adl-card adl-list"><table><thead><tr><th>Ad</th><th>Status</th><th>Budget</th><th>Spent</th><th>Reach</th><th>Clicks</th><th>Results</th><th /></tr></thead><tbody>
      {l.map((x) => <tr key={x.id}><td><div className="adl-ad">{x.img && <img src={x.img} alt="" />}<span><b>{x.name}</b><small>{x.dest === "whatsapp" ? "💬 WhatsApp" : "🌐 " + (x.url || "").replace(/^https:\/\//, "")}</small></span></div></td>
        <td><span className={"adl-st " + (/ACTIVE/.test(x.status || x.st) ? "on" : /REJECT|DISAPPROV/.test(x.status) ? "bad" : "off")}>{String(x.status || x.st || "").replace(/_/g, " ").toLowerCase()}</span></td>
        <td>{inr(x.budget)}/day</td><td>{inr(x.spend || 0)}</td><td>{big(x.reach || 0)}</td><td>{big(x.clicks || 0)}{x.ctr ? <small> · {x.ctr}%</small> : null}</td><td>{big(x.res || 0)}</td>
        <td><button className="adl-sw" disabled={busy === x.campaign} onClick={() => flip(x)}>{/ACTIVE/.test(x.status || x.st) ? "⏸ Pause" : "▶ Start"}</button><a href={"https://adsmanager.facebook.com/adsmanager/manage/campaigns?selected_campaign_ids=" + x.campaign} target="_blank" rel="noreferrer">Ads Manager ↗</a></td></tr>)}
    </tbody></table></div>}
  </>;
}
