// v162 — the learner side of Courses (public, no login):
//   #/learn/<courseId>          → course page: name + email/phone → watch lessons → certificate
//   #/cert/<courseId>/<certId>  → anyone can open / verify a certificate
// Watching is measured honestly: only seconds that really played count (skipping ahead doesn't), at any speed.
import { useEffect, useMemo, useRef, useState } from "react";
import { learnCall, ytApi, certLink } from "../lib.js";

const TK = (cid) => "lb_learn_" + cid;
const lessonsOf = (c) => (c ? c.sections.flatMap((s) => s.lessons) : []);
const fmtT = (s) => { s = Math.round(s || 0); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h}h ${m}m` : m ? `${m}m` : `${s % 60}s`; };
const thumb = (l) => (l && l.vid ? `https://i.ytimg.com/vi/${l.vid}/hqdefault.jpg` : "");
const dateTxt = (t) => new Date((t || Date.now() / 1000) * 1000).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

/* ---------- certificate: shown on the page, and drawn on a canvas for "Download" ---------- */
export function Certificate({ name, course, date, by, color = "#f5b301", id }) {
  return (
    <div className="lx-cert" style={{ "--cc": color }}>
      <div className="lx-cert-in">
        <div className="lx-cert-seal">★</div>
        <small>CERTIFICATE OF COMPLETION</small>
        <p>This certifies that</p>
        <h2>{name}</h2>
        <p>has successfully completed the course</p>
        <h3>{course}</h3>
        <div className="lx-cert-f"><span>{dateTxt(date)}</span>{by ? <span>Instructor · {by}</span> : null}</div>
        {id && <em>Certificate ID {id}</em>}
      </div>
    </div>
  );
}
function downloadCert({ name, course, date, by, color = "#f5b301", id }) {
  const W = 1600, H = 1130, c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
  x.fillStyle = "#fffdf6"; x.fillRect(0, 0, W, H);
  x.strokeStyle = color; x.lineWidth = 18; x.strokeRect(40, 40, W - 80, H - 80); x.strokeStyle = "#121852"; x.lineWidth = 3; x.strokeRect(78, 78, W - 156, H - 156);
  x.fillStyle = color; x.beginPath(); x.arc(W / 2, 220, 62, 0, Math.PI * 2); x.fill(); x.fillStyle = "#121852"; x.font = "bold 64px Georgia, serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("★", W / 2, 224);
  x.textBaseline = "alphabetic"; x.fillStyle = "#121852"; x.font = "700 30px Arial, sans-serif"; x.fillText("CERTIFICATE OF COMPLETION", W / 2, 350);
  x.fillStyle = "#5b6185"; x.font = "28px Georgia, serif"; x.fillText("This certifies that", W / 2, 430);
  const fit = (t, f, max) => { let s = f; do { x.font = `bold ${s}px Georgia, serif`; s -= 2; } while (x.measureText(t).width > max && s > 24); };
  x.fillStyle = "#0f1533"; fit(name, 92, W - 300); x.fillText(name, W / 2, 545);
  x.strokeStyle = color; x.lineWidth = 3; x.beginPath(); x.moveTo(W / 2 - 360, 580); x.lineTo(W / 2 + 360, 580); x.stroke();
  x.fillStyle = "#5b6185"; x.font = "28px Georgia, serif"; x.fillText("has successfully completed the course", W / 2, 650);
  x.fillStyle = "#121852"; fit(course, 54, W - 340); x.fillText(course, W / 2, 740);
  x.fillStyle = "#5b6185"; x.font = "26px Arial, sans-serif"; x.fillText(dateTxt(date) + (by ? "   ·   Instructor: " + by : ""), W / 2, 860);
  if (id) { x.font = "20px Arial, sans-serif"; x.fillStyle = "#9aa0bd"; x.fillText("Certificate ID " + id, W / 2, 960); }
  const a = document.createElement("a"); a.download = `Certificate - ${course}.png`.replace(/[\\/:*?"<>|]/g, ""); a.href = c.toDataURL("image/png"); a.click();
}

/* ---------- the player: counts only seconds that really played ---------- */
function useWatch(key) {
  const load = () => { try { return new Set(JSON.parse(localStorage.getItem(key) || "[]")); } catch { return new Set(); } };
  const ref = useRef(null); if (!ref.current || ref.current.key !== key) ref.current = { key, set: load() };
  const save = () => { try { localStorage.setItem(key, JSON.stringify([...ref.current.set])); } catch { /* */ } };
  return [ref.current.set, save];
}
function Player({ cid, tok, lesson, need, onReport, onEnded }) {
  const box = useRef(null), pl = useRef(null), last = useRef(null), sent = useRef(0), maxRate = useRef(1);
  const base = `lbw_${cid}_${tok}_${lesson.id}`;
  const [, rerender] = useState(0), [live, setLive] = useState(null), [err, setErr] = useState("");
  const [setV, saveV] = useWatch(base);   // seconds watched of a single video lesson
  const setsRef = useRef({});              // playlist lesson: one set per video
  const keyFor = (vid) => `${base}_${vid}`;
  const setFor = (vid) => { if (!setsRef.current[vid]) { try { setsRef.current[vid] = new Set(JSON.parse(localStorage.getItem(keyFor(vid)) || "[]")); } catch { setsRef.current[vid] = new Set(); } } return setsRef.current[vid]; };
  const measure = () => {
    const p = pl.current; if (!p || !p.getDuration) return null;
    if (lesson.type === "playlist") {
      const ids = (p.getPlaylist && p.getPlaylist()) || []; const durs = JSON.parse(localStorage.getItem(base + "_durs") || "{}");
      const cur = p.getVideoData ? p.getVideoData().video_id : ""; if (cur && p.getDuration()) { durs[cur] = Math.floor(p.getDuration()); localStorage.setItem(base + "_durs", JSON.stringify(durs)); }
      let fin = 0, secs = 0; ids.forEach((v) => { const s = setFor(v), d = durs[v]; secs += s.size; if (d && s.size / d * 100 >= need) fin++; });
      return { pct: ids.length ? Math.round((fin / ids.length) * 100) : 0, secs, dur: Object.values(durs).reduce((a, b) => a + b, 0), parts: `${fin}/${ids.length} videos` };
    }
    const d = Math.floor(p.getDuration() || 0); return { pct: d ? Math.min(100, Math.round((setV.size / d) * 100)) : 0, secs: setV.size, dur: d };
  };
  const report = (force) => { const m = measure(); if (!m) return; setLive(m); if (force || Date.now() - sent.current > 10000) { sent.current = Date.now(); onReport({ ...m, rate: maxRate.current }); } };
  useEffect(() => {
    let alive = true, tick = 0; setErr(""); last.current = null; maxRate.current = 1;
    const resumeAt = +(localStorage.getItem(base + "_pos") || 0);
    ytApi().then((YT) => {
      if (!alive || !box.current) return;
      const el = document.createElement("div"); box.current.innerHTML = ""; box.current.appendChild(el);
      const vars = { rel: 0, modestbranding: 1, playsinline: 1, ...(resumeAt > 5 && lesson.type !== "playlist" ? { start: Math.floor(resumeAt) } : {}) };
      pl.current = new YT.Player(el, {
        host: "https://www.youtube-nocookie.com", width: "100%", height: "100%",
        ...(lesson.type === "playlist" ? { playerVars: { ...vars, listType: "playlist", list: lesson.list } } : { videoId: lesson.vid, playerVars: vars }),
        events: {
          onReady: () => { report(false); rerender((n) => n + 1); },
          onStateChange: (e) => { if (e.data === 1) last.current = pl.current.getCurrentTime(); if (e.data === 2) { last.current = null; report(true); } if (e.data === 0) { last.current = null; report(true); if (lesson.type !== "playlist") onEnded(); } },
          onError: () => setErr("This video can't be played here. It may be private, removed, or not allowed on other websites."),
        },
      });
      /* every second while playing: add the seconds that really played (a jump = skipped, not counted) */
      tick = setInterval(() => {
        const p = pl.current; if (!p || !p.getPlayerState || p.getPlayerState() !== 1) return;
        const t = p.getCurrentTime(), r = p.getPlaybackRate ? p.getPlaybackRate() : 1; maxRate.current = Math.max(maxRate.current, r);
        const s = lesson.type === "playlist" ? setFor(p.getVideoData().video_id) : setV;
        if (last.current != null && t > last.current && t - last.current <= r * 1.6 + 0.6) for (let k = Math.floor(last.current); k < Math.floor(t); k++) s.add(k);
        last.current = t;
        if (lesson.type === "playlist") { try { localStorage.setItem(keyFor(p.getVideoData().video_id), JSON.stringify([...s])); } catch { /* */ } } else { saveV(); try { localStorage.setItem(base + "_pos", String(t)); } catch { /* */ } }
        report(false);
      }, 1000);
    }).catch(() => setErr("YouTube couldn't load — check your internet connection."));
    const hide = () => { if (document.hidden) report(true); };
    document.addEventListener("visibilitychange", hide);
    return () => { alive = false; clearInterval(tick); document.removeEventListener("visibilitychange", hide); report(true); try { pl.current && pl.current.destroy(); } catch { /* */ } pl.current = null; };
  }, [lesson.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <div className="lx-video">{err ? <div className="lx-verr">{err}</div> : <div ref={box} className="lx-yt" />}</div>
      {live && <div className="lx-watch"><div className="lx-wbar"><i style={{ width: live.pct + "%" }} /><b style={{ left: need + "%" }} title={`Watch ${need}% to complete`} /></div>
        <span>{live.pct >= need ? "✓ Completed" : `Watched ${live.pct}%`}{live.parts ? ` · ${live.parts}` : ""} · {fmtT(live.secs)}{live.dur ? ` of ${fmtT(live.dur)}` : ""}</span></div>}
    </>
  );
}

/* v253: the short test at the end of a course — one question at a time, big tappable answers */
export function Quiz({ qs, pass = 60, last, onSubmit }) {
  const [ans, setAns] = useState({}), [k, setK] = useState(0), [res, setRes] = useState(null), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const q = qs[k], all = qs.every((x) => ans[x.id] != null);
  const send = async () => { setBusy(true); setErr(""); try { setRes(await onSubmit(ans)); } catch (e) { setErr(e.message); } setBusy(false); };
  if (res) return <div className={"lx-quiz res " + (res.pass ? "ok" : "bad")}>
    <div className="lx-qscore"><b>{res.score}%</b><small>{res.pass ? "Passed" : "Need " + pass + "%"}</small></div>
    <div><h3>{res.pass ? "🎉 Well done — you passed!" : "Almost there — try once more"}</h3><p>{res.pass ? "Your certificate is ready." : "Watch the lessons again if you like, then take the test again."}</p>
      <div className="lx-qrev">{qs.map((x, i) => <span key={x.id} className={res.right && res.right[x.id] ? "y" : "n"}>{i + 1}</span>)}</div>
      {!res.pass && <button onClick={() => { setRes(null); setAns({}); setK(0); }}>Try again</button>}</div>
  </div>;
  return <div className="lx-quiz">
    <div className="lx-qh"><b>📝 Final test</b><small>{qs.length} questions · pass mark {pass}%{last != null ? ` · last try ${last}%` : ""}</small><span>{k + 1} / {qs.length}</span></div>
    <div className="lx-qbar"><i style={{ width: ((k + 1) / qs.length) * 100 + "%" }} /></div>
    <h3>{q.q}</h3>
    <div className="lx-qops">{q.opts.map((o, i) => <button key={i} className={ans[q.id] === i ? "on" : ""} onClick={() => setAns({ ...ans, [q.id]: i })}><em>{"ABCDEF"[i]}</em>{o}</button>)}</div>
    {err && <div className="lx-err">{err}</div>}
    <div className="lx-qnav"><button className="ghost" disabled={k === 0} onClick={() => setK(k - 1)}>← Back</button>
      {k < qs.length - 1 ? <button disabled={ans[q.id] == null} onClick={() => setK(k + 1)}>Next →</button> : <button disabled={!all || busy} onClick={send}>{busy ? "Checking…" : "Submit answers ✓"}</button>}</div>
  </div>;
}

export default function Learn({ cid }) {
  const [c, setC] = useState(null), [miss, setMiss] = useState(false), [tok, setTok] = useState(() => { try { return localStorage.getItem(TK(cid)) || ""; } catch { return ""; } });
  const [me, setMe] = useState(null), [cur, setCur] = useState(""), [f, setF] = useState({ name: "", contact: "" }), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [side, setSide] = useState(false);
  useEffect(() => { learnCall("learn_course", { cid }).then((r) => { setC(r.course); document.title = r.course.title; }).catch(() => setMiss(true)); }, [cid]);
  useEffect(() => { if (!tok) return; learnCall("learn_me", { cid, token: tok }).then((r) => setMe(r.me)).catch(() => { try { localStorage.removeItem(TK(cid)); } catch { /* */ } setTok(""); }); }, [tok, cid]);
  const all = useMemo(() => lessonsOf(c), [c]);
  useEffect(() => { if (all.length && !cur) { const lp = me && me.lessons ? all.find((l) => !(me.lessons[l.id] || {}).done) : null; setCur((lp || all[0]).id); } }, [all, me]); // eslint-disable-line react-hooks/exhaustive-deps
  const join = async (e) => {
    e.preventDefault(); setErr(""); setBusy(true);
    try { const r = await learnCall("learn_join", { cid, name: f.name, contact: f.contact }); try { localStorage.setItem(TK(cid), r.token); } catch { /* */ } setTok(r.token); setMe(r.me); } catch (x) { setErr(x.message); }
    setBusy(false);
  };
  const lp = (id) => (me && me.lessons && me.lessons[id]) || null;
  const doneN = all.filter((l) => (lp(l.id) || {}).done).length, pct = all.length ? Math.round((doneN / all.length) * 100) : 0;
  const report = (lid) => (m) => learnCall("learn_prog", { cid, token: tok, lid, pct: m.pct, secs: m.secs, dur: m.dur, rate: m.rate }).then((r) => setMe(r.me)).catch(() => {});
  const i = all.findIndex((l) => l.id === cur), l = all[i];
  const color = (c && c.color) || "#f5b301";

  if (miss) return <div className="lx-page lx-center"><div className="lx-card"><h2>Course not found</h2><p>This course link isn't active anymore. Ask the person who shared it for a new link.</p></div></div>;
  if (!c) return <div className="lx-page lx-center"><span className="pub-spin" /></div>;
  if (!tok || !me) return (
    <div className="lx-page" style={{ "--lx": color }}>
      <div className="lx-land">
        <div className="lx-cover">{c.thumb || thumb(all[0]) ? <img src={c.thumb || thumb(all[0])} alt="" /> : <span>🎓</span>}</div>
        <div className="lx-info">
          <small>{[c.level, c.language].filter(Boolean).join(" · ") || "Online course"}</small>
          <h1>{c.title}</h1>
          {c.by && <p className="lx-by">by {c.by}</p>}
          <div className="lx-meta"><span>▶ {all.length} lesson{all.length === 1 ? "" : "s"}</span><span>☰ {c.sections.length} section{c.sections.length === 1 ? "" : "s"}</span>{c.cert && <span>🎓 Certificate</span>}</div>
          {c.desc && <p className="lx-desc">{c.desc}</p>}
          <form className="lx-join" onSubmit={join}>
            <b>Start learning — it's free</b>
            <input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Your full name (shown on the certificate)" autoComplete="name" required />
            <input value={f.contact} onChange={(e) => setF({ ...f, contact: e.target.value })} placeholder="Email or phone number" autoComplete="email" required />
            {err && <div className="lx-err">{err}</div>}
            <button disabled={busy}>{busy ? "Starting…" : "Start the course →"}</button>
            <small>Already started? Use the same email or phone — you'll continue where you left off.</small>
          </form>
        </div>
      </div>
      <div className="lx-outline">{c.sections.map((s, si) => <div key={s.id}><b>{si + 1}. {s.title}</b>{s.lessons.map((x, k) => <span key={x.id}>{k + 1}. {x.title}</span>)}</div>)}</div>
    </div>
  );
  const finished = me.done || (all.length > 0 && doneN === all.length);
  const quizOn = !!(c.quiz && c.quiz.qs && c.quiz.qs.length), quizLeft = finished && quizOn && !(me.quiz && me.quiz.pass);
  return (
    <div className="lx-page lx-app" style={{ "--lx": color }}>
      <header className="lx-top">
        <div className="lx-tt"><b>{c.title}</b><small>Hi {me.name.split(" ")[0]} · {doneN} of {all.length} lessons done</small></div>
        <div className="lx-ring" style={{ "--p": pct }}><span>{pct}%</span></div>
        <button className="lx-menu" onClick={() => setSide((v) => !v)}>☰ Lessons</button>
      </header>
      <div className="lx-body">
        <main className="lx-main">
          {quizLeft && <Quiz qs={c.quiz.qs} pass={c.quiz.pass} last={me.quiz ? me.quiz.last : null} onSubmit={async (ans) => { const r = await learnCall("learn_quiz", { cid, token: tok, ans }); setMe(r.me); return r; }} />}
          {finished && !quizLeft && <div className="lx-done">
            <div><b>🎉 Course complete, {me.name.split(" ")[0]}!</b><span>{c.cert ? "Your certificate is ready." : "Great work — you finished every lesson."}{me.quiz && me.quiz.pass ? ` Test score: ${me.quiz.score}%.` : ""}</span></div>
            {c.cert && me.cert && <div className="lx-done-b"><button onClick={() => downloadCert({ name: me.name, course: c.title, date: me.done, by: c.by, color, id: me.cert })}>⬇ Download certificate</button>
              <button className="ghost" onClick={() => { navigator.clipboard && navigator.clipboard.writeText(certLink(cid, me.cert)); }}>🔗 Copy certificate link</button></div>}
          </div>}
          {finished && c.cert && me.cert && <Certificate name={me.name} course={c.title} date={me.done} by={c.by} color={color} id={me.cert} />}
          {l && <>
            <Player key={l.id} cid={cid} tok={tok} lesson={l} need={c.need || 90} onReport={report(l.id)} onEnded={() => {}} />
            <div className="lx-lh"><div><small>Lesson {i + 1} of {all.length}{l.type === "playlist" ? " · Playlist" : ""}</small><h2>{l.title}</h2></div>
              <div className="lx-nav"><button className="ghost" disabled={i <= 0} onClick={() => setCur(all[i - 1].id)}>← Previous</button><button disabled={i >= all.length - 1} onClick={() => setCur(all[i + 1].id)}>Next lesson →</button></div></div>
            {l.notes && <p className="lx-notes">{l.notes}</p>}
            {c.resources && c.resources.length > 0 && <div className="lx-res"><b>Resources</b>{c.resources.map((r, k) => <a key={k} href={r.url} target="_blank" rel="noopener noreferrer">📎 {r.title || r.url}</a>)}</div>}
            <p className="lx-hint">A lesson is completed when you've watched {c.need || 90}% of it. Skipping ahead doesn't count — watching faster does.{quizOn ? " After the last lesson there is a short test." : ""}</p>
          </>}
        </main>
        <aside className={"lx-side" + (side ? " open" : "")}>{c.sections.map((s, si) => <div key={s.id} className="lx-sec"><b>{si + 1}. {s.title}</b>
          {s.lessons.map((x) => { const p = lp(x.id) || {}; return <button key={x.id} className={"lx-li" + (x.id === cur ? " on" : "") + (p.done ? " done" : "")} onClick={() => { setCur(x.id); setSide(false); }}>
            <span className="lx-ck" style={{ "--p": p.pct || 0 }}>{p.done ? "✓" : x.type === "playlist" ? "☰" : "▶"}</span><span className="lx-lt">{x.title}</span>{!p.done && p.pct ? <em>{p.pct}%</em> : null}</button>; })}</div>)}</aside>
      </div>
    </div>
  );
}

export function CertPage({ cid, cert }) {
  const [r, setR] = useState(null), [miss, setMiss] = useState(false);
  useEffect(() => { learnCall("cert_get", { cid, cert }).then((x) => { setR(x); document.title = "Certificate · " + x.name; }).catch(() => setMiss(true)); }, [cid, cert]);
  if (miss) return <div className="lx-page lx-center"><div className="lx-card"><h2>Certificate not found</h2><p>Check the link — it may be incomplete.</p></div></div>;
  if (!r) return <div className="lx-page lx-center"><span className="pub-spin" /></div>;
  return (
    <div className="lx-page lx-center lx-certpage">
      <div className="lx-verified">✓ Verified certificate</div>
      <Certificate name={r.name} course={r.course} date={r.date} by={r.by} id={cert} />
      <button onClick={() => downloadCert({ name: r.name, course: r.course, date: r.date, by: r.by, id: cert })}>⬇ Download</button>
    </div>
  );
}
