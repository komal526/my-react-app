// LaunchBuilder v42 — LMS.jsx (Beta) · Academy: courses, store, bundles, events, tiers, certificates, leaderboard
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "./icons.jsx";
import { uid, coursePub, courseUnpub, courseLearners, courseLink, ytApi } from "../lib.js";
import { Certificate, Quiz } from "./Learn.jsx";

const KEY = (e) => "lb_lms_" + e;
export const loadCourses = (e) => { try { return JSON.parse(localStorage.getItem(KEY(e)) || "[]"); } catch { return []; } };
const saveCourses = (e, l) => { try { localStorage.setItem(KEY(e), JSON.stringify(l)); } catch { window.lbFull("Browser storage is full."); } };

/* ---------- YouTube helpers ---------- */
export const ytParse = (url) => {
  const u = String(url || "").trim(); if (!u) return null;
  const list = (u.match(/[?&]list=([\w-]+)/) || [])[1];
  const vid = (u.match(/(?:youtu\.be\/|v=|\/embed\/|\/shorts\/|\/live\/)([\w-]{11})/) || [])[1] || (/^[\w-]{11}$/.test(u) ? u : "");
  if (list && !/[?&]v=/.test(u) && !/youtu\.be\//.test(u)) return { type: "playlist", list, vid: "" };
  if (vid) return { type: list ? "playlist" : "video", vid, list: list || "" };
  if (list) return { type: "playlist", list, vid: "" };
  return null;
};
const thumbOf = (l) => (l && l.vid ? `https://i.ytimg.com/vi/${l.vid}/hqdefault.jpg` : "");
const embedOf = (l) => (!l ? "" : l.type === "playlist" ? `https://www.youtube-nocookie.com/embed/${l.vid ? l.vid + "?list=" + l.list + "&" : "videoseries?list=" + l.list + "&"}rel=0&modestbranding=1` : `https://www.youtube-nocookie.com/embed/${l.vid}?rel=0&modestbranding=1`);
async function ytTitle(url) {
  for (const api of [`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`, `https://noembed.com/embed?url=${encodeURIComponent(url)}`]) {
    try { const r = await fetch(api); if (r.ok) { const j = await r.json(); if (j.title) return j.title; } } catch { /* try next */ }
  }
  return "";
}

/* the video ids of a YouTube playlist (works for unlisted playlists too) — read with a hidden YouTube player, no API key */
function playlistIds(list) {
  return ytApi().then((YT) => new Promise((res, rej) => {
    const el = document.createElement("div"); el.style.cssText = "position:fixed;left:-9999px;top:0;width:320px;height:180px"; document.body.appendChild(el);
    let done = false; const end = (v, e) => { if (done) return; done = true; clearInterval(t); try { p.destroy(); } catch { /* */ } el.remove(); e ? rej(e) : res(v); };
    const p = new YT.Player(el, { host: "https://www.youtube-nocookie.com", playerVars: { listType: "playlist", list }, events: { onError: () => end(null, new Error("playlist")) } });
    let n = 0; const t = setInterval(() => { n++; try { const ids = p.getPlaylist && p.getPlaylist(); if (ids && ids.length) end(ids.slice(0, 200)); } catch { /* not ready */ } if (n > 40) end(null, new Error("timeout")); }, 250);
  }));
}
const CATS = ["Business", "Marketing", "Technology", "Design", "Personal growth", "Health & fitness", "Languages", "Finance", "Education", "Other"];
const LEVELS = ["Beginner", "Intermediate", "Advanced", "All levels"];
const newCourse = () => ({ id: "c" + uid(), title: "", desc: "", category: "Business", level: "Beginner", language: "English", instructor: "", thumb: "", status: "draft", paid: false, price: "",
  sections: [{ id: "s" + uid(), title: "Getting started", lessons: [] }], resources: [], cert: { on: false, title: "Certificate of Completion", signer: "", rule: 100 }, created: Date.now(), updated: Date.now() });
const lessonsOf = (c) => c.sections.flatMap((s) => s.lessons);
const coverOf = (c) => c.thumb || thumbOf(lessonsOf(c).find((l) => l.vid)) || "";
const minsOf = (c) => lessonsOf(c).reduce((n, l) => n + (+l.mins || 0), 0);
const hrs = (m) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60 ? (m % 60) + "m" : ""}` : `${m}m`);

/* ---------------------------------------------------------------- course player */
function Player({ c, onClose, email }) {
  const PK = "lb_lms_prog_" + email + "_" + c.id;
  const all = lessonsOf(c);
  const [cur, setCur] = useState(all[0] ? all[0].id : ""), [done, setDone] = useState(() => { try { return JSON.parse(localStorage.getItem(PK) || "[]"); } catch { return []; } });
  const l = all.find((x) => x.id === cur), i = all.findIndex((x) => x.id === cur);
  const mark = () => { const d = done.includes(cur) ? done : [...done, cur]; setDone(d); localStorage.setItem(PK, JSON.stringify(d)); if (all[i + 1]) setCur(all[i + 1].id); };
  const pct = all.length ? Math.round((done.length / all.length) * 100) : 0;
  return (
    <div className="lms-player">
      <div className="lms-ph"><button className="lms-back" onClick={onClose}><Icon n="back" s={16} /> Back</button><div className="grow"><b>{c.title || "Untitled course"}</b><span>{all.length} lessons · {hrs(minsOf(c))} · {pct}% complete</span></div>
        <div className="lms-prog"><i style={{ width: pct + "%" }} /></div></div>
      <div className="lms-pbody">
        <div className="lms-stage">
          {l ? <><div className="lms-video"><iframe title={l.title} src={embedOf(l)} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen /></div>
            <div className="lms-lt"><div><small>Lesson {i + 1} of {all.length}{l.type === "playlist" ? " · Playlist" : ""}</small><h2>{l.title}</h2></div>
              <button className="pri" onClick={mark}>{done.includes(cur) ? (all[i + 1] ? "Next lesson →" : "✓ Completed") : all[i + 1] ? "Mark complete & next →" : "Mark complete ✓"}</button></div>
            {l.notes && <p className="lms-notes">{l.notes}</p>}
            {pct === 100 && c.quiz && c.quiz.on && (c.quiz.qs || []).length > 0 && <Quiz qs={c.quiz.qs.filter((q) => q.q && q.opts.filter(Boolean).length > 1).map((q) => ({ ...q, opts: q.opts.filter(Boolean) }))} pass={c.quiz.pass || 60} onSubmit={async (ans) => { const qs = c.quiz.qs, right = Object.fromEntries(qs.map((q) => [q.id, ans[q.id] === q.a])), ok = qs.filter((q) => ans[q.id] === q.a).length, score = Math.round((ok / qs.length) * 100); return { score, pass: score >= (c.quiz.pass || 60), right }; }} />}
            {pct === 100 && c.cert.on && <div className="lms-done">🎓 Course complete! Certificate: <b>{c.cert.title}</b></div>}
            {c.resources.length > 0 && <div className="lms-res"><b>Resources</b>{c.resources.map((r) => <a key={r.id} href={r.url} target="_blank" rel="noopener">📎 {r.title || r.url}</a>)}</div>}</>
            : <div className="empty"><b>No lessons yet</b><p className="mut">Add YouTube videos in Course content.</p></div>}
        </div>
        <aside className="lms-side">{c.sections.map((s, si) => <div key={s.id} className="lms-sec"><b>{si + 1}. {s.title}</b>
          {s.lessons.map((x) => <button key={x.id} className={"lms-li" + (x.id === cur ? " on" : "") + (done.includes(x.id) ? " done" : "")} onClick={() => setCur(x.id)}>
            <span className="lms-ck">{done.includes(x.id) ? "✓" : x.type === "playlist" ? "☰" : "▶"}</span><span className="grow">{x.title}</span>{x.mins ? <em>{x.mins}m</em> : null}</button>)}</div>)}</aside>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- course editor */
function Editor({ course, onSave, onClose, onPreview }) {
  const [c, setC] = useState(course), [tab, setTab] = useState(course.title ? "content" : "info"), [add, setAdd] = useState({}), [busy, setBusy] = useState(""), [cp, setCp] = useState(false);
  /* v253: a new course is saved only once it has a name or a lesson (no more empty "Untitled course" cards) */
  useEffect(() => { if (!c.title.trim() && !lessonsOf(c).length) return undefined; const t = setTimeout(() => onSave({ ...c, updated: Date.now() }), 500); return () => clearTimeout(t); }, [c]); // eslint-disable-line react-hooks/exhaustive-deps
  const up = (o) => setC({ ...c, ...o });
  const secUp = (sid, fn) => up({ sections: c.sections.map((s) => (s.id === sid ? fn(s) : s)) });
  /* v162: paste one or many links; a playlist link becomes one lesson per video (so each video's watching is tracked) */
  const addLesson = async (sid) => {
    const raw = (add[sid] || "").trim(); const urls = raw.split(/[\s,]+/).filter(Boolean);
    const ys = urls.map((u) => [u, ytParse(u)]).filter(([, y]) => y);
    if (!ys.length) return alert("Paste YouTube video or playlist links, e.g. https://youtu.be/… or https://www.youtube.com/playlist?list=… (several links: one per line)");
    const made = [];
    for (const [u, y] of ys) {
      if (y.type === "playlist") {
        setBusy(sid + ":Reading the playlist…");
        const ids = await playlistIds(y.list).catch(() => []);
        if (ids.length) { let k = 0; for (const v of ids) { setBusy(sid + `:Adding video ${++k} of ${ids.length}…`); made.push({ id: "l" + uid(), title: (await ytTitle("https://youtu.be/" + v)) || "Lesson " + k, url: "https://youtu.be/" + v, type: "video", vid: v, list: "", mins: "", preview: false, notes: "" }); } continue; }
        made.push({ id: "l" + uid(), title: (await ytTitle(u)) || "Playlist", url: u, ...y, mins: "", preview: false, notes: "" }); continue;
      }
      setBusy(sid + ":Adding…"); made.push({ id: "l" + uid(), title: (await ytTitle(u)) || "New lesson", url: u, ...y, mins: "", preview: false, notes: "" });
    }
    setBusy(""); secUp(sid, (s) => ({ ...s, lessons: [...s.lessons, ...made] })); setAdd({ ...add, [sid]: "" });
  };
  const moveL = (sid, idx, d) => secUp(sid, (s) => { const l = [...s.lessons], j = idx + d; if (j < 0 || j >= l.length) return s; [l[idx], l[j]] = [l[j], l[idx]]; return { ...s, lessons: l }; });
  const lUp = (sid, lid, o) => secUp(sid, (s) => ({ ...s, lessons: s.lessons.map((l) => (l.id === lid ? { ...l, ...o } : l)) }));
  const cover = coverOf(c);
  const T = [["info", "Course information", "card"], ["content", "Course content", "pages"], ["res", "Resources", "share"], ["cert", "Test & certificate", "star"]];
  return (
    <div className="lms-ed">
      <div className="lms-edh"><button className="lms-back" onClick={onClose}><Icon n="back" s={16} /></button><h1>{c.title || "Create course"}</h1>
        <span className={"lms-st " + c.status}>{c.status === "published" ? "● Published" : "● Draft"}</span><div className="grow" />
        <span className="mut sm">Saved automatically</span><button onClick={() => onPreview(c)}><Icon n="eye" s={15} /> Preview</button>
        {c.status === "published" ? <button className="pri" onClick={() => { navigator.clipboard && navigator.clipboard.writeText(courseLink(c.id)); setCp(true); setTimeout(() => setCp(false), 1800); }} title={courseLink(c.id)}>{cp ? "✓ Link copied" : "🔗 Copy course link"}</button>
          : <button className="pri" onClick={() => up({ status: "published" })} disabled={!lessonsOf(c).length || !c.title} title={!c.title ? "Give the course a name first" : !lessonsOf(c).length ? "Add at least one lesson" : "Publish — learners can open it with its link"}>🚀 Publish</button>}</div>
      <div className="lms-tabs">{T.map(([k, l, ic]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}><Icon n={ic} s={15} />{l}{k === "content" && <em>{lessonsOf(c).length}</em>}{k === "res" && c.resources.length ? <em>{c.resources.length}</em> : null}</button>)}</div>

      {tab === "info" && <div className="lms-grid">
        <div className="panel lms-card">
          <label className="lms-f">Course name *<input maxLength={120} value={c.title} onChange={(e) => up({ title: e.target.value })} placeholder="e.g. Meta Ads Masterclass" /><small>{c.title.length}/120 characters</small></label>
          <label className="lms-f">Course description *<textarea rows={7} value={c.desc} onChange={(e) => up({ desc: e.target.value })} placeholder="What will students learn? Who is it for? What do they need?" /></label>
          <div className="lms-two">
            <label className="lms-f">Category<select value={c.category} onChange={(e) => up({ category: e.target.value })}>{CATS.map((x) => <option key={x}>{x}</option>)}</select></label>
            <label className="lms-f">Level<select value={c.level} onChange={(e) => up({ level: e.target.value })}>{LEVELS.map((x) => <option key={x}>{x}</option>)}</select></label>
            <label className="lms-f">Language<input value={c.language} onChange={(e) => up({ language: e.target.value })} /></label>
            <label className="lms-f">Instructor<input value={c.instructor} onChange={(e) => up({ instructor: e.target.value })} placeholder="Your name" /></label>
          </div>
        </div>
        <div className="panel lms-card">
          <span className="lms-lbl">Course status</span>
          <div className="lms-radio">{[["published", "Published"], ["draft", "Draft"]].map(([k, l]) => <label key={k}><input type="radio" checked={c.status === k} onChange={() => up({ status: k })} />{l}</label>)}</div>
          <span className="lms-lbl">Pricing</span>
          <div className="lms-radio">{[[false, "Free"], [true, "Paid"]].map(([k, l]) => <label key={l}><input type="radio" checked={c.paid === k} onChange={() => up({ paid: k })} />{l}</label>)}</div>
          {c.paid && <label className="lms-f">Price (₹)<input type="number" min="0" value={c.price} onChange={(e) => up({ price: e.target.value })} placeholder="e.g. 999" /></label>}
          <span className="lms-lbl">Course thumbnail</span>
          <div className="lms-thumb">{cover ? <img src={cover} alt="" /> : <div><Icon n="card" s={28} /><small>Recommended 1280 × 720</small></div>}</div>
          <label className="lms-f"><input value={c.thumb} onChange={(e) => up({ thumb: e.target.value })} placeholder="Image link — or leave empty to use the first video's thumbnail" /></label>
        </div>
      </div>}

      {tab === "content" && <div className="lms-content">
        {c.sections.map((s, si) => (
          <div key={s.id} className="panel lms-sec-ed">
            <div className="lms-sh"><span className="lms-sn">{si + 1}</span><input value={s.title} onChange={(e) => secUp(s.id, (x) => ({ ...x, title: e.target.value }))} placeholder="Section title" />
              <span className="mut sm">{s.lessons.length} lessons</span>
              {c.sections.length > 1 && <button className="lms-ib red" title="Delete section" onClick={() => window.confirm(`Delete section "${s.title}" and its lessons?`) && up({ sections: c.sections.filter((x) => x.id !== s.id) })}><Icon n="trash" s={14} /></button>}</div>
            {s.lessons.map((l, li) => (
              <div key={l.id} className="lms-lesson">
                <div className="lms-lthumb">{thumbOf(l) ? <img src={thumbOf(l)} alt="" /> : <span>☰</span>}{l.type === "playlist" && <em>Playlist</em>}</div>
                <div className="grow"><input value={l.title} onChange={(e) => lUp(s.id, l.id, { title: e.target.value })} /><input className="lms-notes-in" value={l.notes} onChange={(e) => lUp(s.id, l.id, { notes: e.target.value })} placeholder="Lesson notes (optional)" /></div>
                <label className="lms-mins"><input type="number" min="0" value={l.mins} onChange={(e) => lUp(s.id, l.id, { mins: e.target.value })} placeholder="0" />min</label>
                <label className="lms-pv" title="Visitors can watch this lesson before buying"><input type="checkbox" checked={!!l.preview} onChange={(e) => lUp(s.id, l.id, { preview: e.target.checked })} />Free preview</label>
                <div className="lms-mv"><button className="lms-ib" onClick={() => moveL(s.id, li, -1)} title="Move up">↑</button><button className="lms-ib" onClick={() => moveL(s.id, li, 1)} title="Move down">↓</button>
                  <button className="lms-ib red" onClick={() => secUp(s.id, (x) => ({ ...x, lessons: x.lessons.filter((y) => y.id !== l.id) }))} title="Delete lesson"><Icon n="trash" s={13} /></button></div>
              </div>))}
            <div className="lms-add"><span className="lms-yt">▶</span><textarea rows={(add[s.id] || "").includes("\n") ? 4 : 1} value={add[s.id] || ""} onChange={(e) => setAdd({ ...add, [s.id]: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); addLesson(s.id); } }} placeholder="Paste YouTube video or playlist links — several at once: one per line (Shift+Enter)" />
              <button className="pri" disabled={busy.startsWith(s.id + ":")} onClick={() => addLesson(s.id)}>{busy.startsWith(s.id + ":") ? busy.split(":")[1] : "＋ Add lessons"}</button></div>
          </div>))}
        <button className="lms-addsec" onClick={() => up({ sections: [...c.sections, { id: "s" + uid(), title: "New section", lessons: [] }] })}>＋ Add section</button>
        <p className="mut sm">Tip: upload your videos to YouTube as <b>Unlisted</b> — only people with the course link can watch them. A <b>playlist link</b> adds every video of the playlist as its own lesson. Several links at once: one per line.</p>
      </div>}

      {tab === "res" && <div className="panel lms-card">
        <p className="mut">Links students can open — PDFs, Google Drive files, worksheets, notes.</p>
        {c.resources.map((r) => <div key={r.id} className="lms-resrow"><input value={r.title} onChange={(e) => up({ resources: c.resources.map((x) => (x.id === r.id ? { ...x, title: e.target.value } : x)) })} placeholder="Title" />
          <input value={r.url} onChange={(e) => up({ resources: c.resources.map((x) => (x.id === r.id ? { ...x, url: e.target.value } : x)) })} placeholder="https://…" />
          <button className="lms-ib red" onClick={() => up({ resources: c.resources.filter((x) => x.id !== r.id) })}><Icon n="trash" s={13} /></button></div>)}
        <button onClick={() => up({ resources: [...c.resources, { id: "r" + uid(), title: "", url: "" }] })}>＋ Add resource</button>
      </div>}

      {tab === "cert" && <div className="lms-grid">
        <div className="panel lms-card">
          <span className="lms-lbl">When is a lesson complete?</span>
          <div className="lx-need">{[75, 80, 90, 100].map((v) => <button key={v} className={(c.need || 90) === v ? "on" : ""} onClick={() => up({ need: v })}>{v}% watched</button>)}</div>
          <p className="mut sm">Only seconds that really played count — skipping ahead doesn't. Watching at a faster speed is fine.</p>
          <label className="chk lx-certon"><input type="checkbox" checked={c.cert.on} onChange={(e) => up({ cert: { ...c.cert, on: e.target.checked } })} />Give a certificate when every lesson is complete</label>
          <p className="mut sm">The certificate shows the learner's name (as they typed it), the course name and the date. They can download it and share a link anyone can check.</p>
        </div>
        <div className={"lx-certwrap" + (c.cert.on ? "" : " off")}><Certificate name="Learner Name" course={c.title || "Course name"} by={c.instructor} /></div>
        {/* v253: a short test after the last lesson — the certificate comes only after passing it */}
        <div className="panel lms-card lms-quiz">
          <label className="chk"><input type="checkbox" checked={!!(c.quiz && c.quiz.on)} onChange={(e) => up({ quiz: { pass: 60, qs: [], ...(c.quiz || {}), on: e.target.checked } })} /><b>Ask a few questions at the end</b></label>
          <p className="mut sm">After the last lesson the learner answers these. The answers are checked on the server{c.cert.on ? ", and the certificate comes only after they pass" : ""}.</p>
          {c.quiz && c.quiz.on && <>
            <div className="lx-need"><span className="mut sm">Pass mark</span>{[50, 60, 70, 80].map((v) => <button key={v} className={(c.quiz.pass || 60) === v ? "on" : ""} onClick={() => up({ quiz: { ...c.quiz, pass: v } })}>{v}%</button>)}</div>
            {(c.quiz.qs || []).map((q, qi) => { const setQ = (o) => up({ quiz: { ...c.quiz, qs: c.quiz.qs.map((x) => (x.id === q.id ? { ...x, ...o } : x)) } }); return (
              <div key={q.id} className="lms-q">
                <div className="lms-qh"><span className="lms-sn">{qi + 1}</span><input value={q.q} onChange={(e) => setQ({ q: e.target.value })} placeholder="Question, e.g. Where do you set the daily budget?" /><button className="lms-ib red" title="Delete question" onClick={() => up({ quiz: { ...c.quiz, qs: c.quiz.qs.filter((x) => x.id !== q.id) } })}><Icon n="trash" s={13} /></button></div>
                <div className="lms-qo">{q.opts.map((o, oi) => <label key={oi} className={q.a === oi ? "on" : ""} title="Tick the right answer"><input type="radio" name={"qa" + q.id} checked={q.a === oi} onChange={() => setQ({ a: oi })} /><input value={o} onChange={(e) => setQ({ opts: q.opts.map((y, j) => (j === oi ? e.target.value : y)) })} placeholder={"Answer " + "ABCD"[oi]} /></label>)}</div>
              </div>); })}
            {(c.quiz.qs || []).length < 30 && <button onClick={() => up({ quiz: { ...c.quiz, qs: [...(c.quiz.qs || []), { id: "q" + uid(), q: "", opts: ["", "", "", ""], a: 0 }] } })}>＋ Add question</button>}
            <p className="mut sm">Tick the circle next to the right answer. Fill the answers from the top — empty ones at the end are left out.</p>
          </>}
        </div>
      </div>}
    </div>
  );
}

/* ---------------------------------------------------------------- course list */
function CoursesTab({ user, list, put, setEditing, learners = {}, onCopy, copied }) {
  const E = user.email;
  const [edit, setEdit0] = useState(null), [play, setPlay0] = useState(null), [q, setQ] = useState(""), [f, setF] = useState("all");
  const setEdit = (c) => { setEdit0(c); setEditing(!!c); }, setPlay = (c) => { setPlay0(c); setEditing(!!c); };
  const save = (c) => put(list.some((x) => x.id === c.id) ? list.map((x) => (x.id === c.id ? c : x)) : [c, ...list]);
  const shown = useMemo(() => list.filter((c) => (f === "all" || c.status === f) && (!q || (c.title + c.category).toLowerCase().includes(q.toLowerCase()))), [list, q, f]);
  if (play) return <Player c={play} email={E} onClose={() => setPlay(null)} />;
  if (edit) return <Editor course={edit} onSave={(c) => { save(c); }} onClose={() => setEdit(null)} onPreview={(c) => { save(c); setPlay(c); }} />;
  const lessons = list.reduce((n, c) => n + lessonsOf(c).length, 0), mins = list.reduce((n, c) => n + minsOf(c), 0);
  return (
    <div className="lms">
      <div className="ac-sub"><div><h2>Courses</h2><p className="mut">Build online courses from your YouTube videos and playlists.</p></div>
        <button className="pri big" onClick={() => setEdit(newCourse())}>＋ New course</button></div>
      <div className="db-stats fx lms-stats">
        {[["Courses", list.length, "card", "blue"], ["Published", list.filter((c) => c.status === "published").length, "globe", "green"], ["Lessons", lessons, "pages", "purple"], ["Watch time", hrs(mins), "chart", "orange"]].map(([l, v, ic, c]) => (
          <div key={l} className={"fx-stat fx-" + c}><span className="fx-orb"><Icon n={ic} s={22} /></span><div className="fx-txt"><span className="fx-lbl">{l}</span><b className="fx-num">{v}</b></div></div>))}
      </div>
      <div className="lms-bar"><label className="pl-search"><Icon n="search" s={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search courses…" /></label>
        <div className="chips" style={{ margin: 0 }}>{[["all", "All"], ["published", "Published"], ["draft", "Draft"]].map(([k, l]) => <button key={k} className={f === k ? "on" : ""} onClick={() => setF(k)}>{l}</button>)}</div></div>
      {!shown.length ? <div className="empty lms-empty"><span>🎓</span><b>{list.length ? "No courses match" : "Create your first course"}</b><p className="mut">Upload videos to YouTube (Unlisted is fine), paste the links here, and your course is ready.</p><button className="pri" onClick={() => setEdit(newCourse())}>＋ New course</button></div>
        : <div className="lms-cards">{shown.map((c) => (
          <div key={c.id} className="lms-cc">
            <div className="lms-cover" onClick={() => setPlay(c)}>{coverOf(c) ? <img src={coverOf(c)} alt="" loading="lazy" /> : <span>🎓</span>}<span className={"lms-st " + c.status}>{c.status === "published" ? "Published" : "Draft"}</span><i className="lms-play">▶</i></div>
            <div className="lms-cb"><small>{c.category} · {c.level}</small><b>{c.title || "Untitled course"}</b>
              <div className="lms-meta"><span>{c.sections.length} sections</span><span>{lessonsOf(c).length} lessons</span>{minsOf(c) > 0 && <span>{hrs(minsOf(c))}</span>}<span className="lms-price">{c.paid ? "₹" + (c.price || 0) : "Free"}</span></div>
              {c.status === "published" && <div className="lx-cl"><span>👥 {(learners[c.id] || []).length} learners · 🎓 {(learners[c.id] || []).filter((r) => r.cert).length}</span><button onClick={() => onCopy(c)}>{copied === c.id ? "✓ Copied" : "🔗 Copy link"}</button></div>}
              <div className="db-cardbtns"><button onClick={() => setEdit(c)}><Icon n="pen" s={14} /> Edit</button><button onClick={() => setPlay(c)}><Icon n="eye" s={14} /> Preview</button>
                <button onClick={() => window.confirm(`Delete "${c.title || "this course"}"?`) && put(list.filter((x) => x.id !== c.id))} title="Delete"><Icon n="trash" s={14} /></button></div></div>
          </div>))}</div>}
    </div>
  );
}

/* ================================================================ Academy hub ================================================================ */
const XK = (e) => "lb_lmsx_" + e;
const loadX = (e) => { try { return { store: [], bundles: [], events: [], tiers: [], certs: {}, settings: {}, ...JSON.parse(localStorage.getItem(XK(e)) || "{}") }; } catch { return { store: [], bundles: [], events: [], tiers: [], certs: {}, settings: {} }; } };
const saveX = (e, x) => { try { localStorage.setItem(XK(e), JSON.stringify(x)); } catch { window.lbFull("Browser storage is full."); } };
const inr = (n) => (+n ? "₹" + Number(n).toLocaleString("en-IN") : "Free");

/* ================================================================ v162: Academy — Dashboard · Courses · Learners · Settings ================================================================ */
const TABS = [["home", "grid", "Dashboard"], ["courses", "pages", "Courses"], ["learners", "users", "Learners"], ["settings", "gear", "Settings"]];
const lpct = (c, r) => { const ls = lessonsOf(c); return ls.length ? Math.round((ls.filter((l) => ((r.lessons || {})[l.id] || {}).done).length / ls.length) * 100) : 0; };
const lsecs = (r) => Object.values(r.lessons || {}).reduce((n, x) => n + (x.secs || 0), 0);
const agoS = (t) => { const s = Date.now() / 1000 - t; return s < 60 ? "just now" : s < 3600 ? Math.floor(s / 60) + "m ago" : s < 86400 ? Math.floor(s / 3600) + "h ago" : Math.floor(s / 86400) + "d ago"; };
const tm = (s) => { s = Math.round(s || 0); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h ? `${h}h ${m}m` : m ? `${m}m` : `${s}s`; };

function Learners({ list, learners, masked, setMasked }) {
  const pub = list.filter((c) => c.status === "published");
  const [cid, setCid] = useState(pub[0] ? pub[0].id : ""), [open, setOpen] = useState(""), [q, setQ] = useState("");
  const c = list.find((x) => x.id === cid), rows = ((learners || {})[cid] || []).filter((r) => !q || (r.name + " " + r.contact).toLowerCase().includes(q.toLowerCase())).sort((a, b) => b.last - a.last);
  const hide = (t) => { t = String(t || ""); if (!masked) return t; if (t.includes("@")) { const [u, d] = t.split("@"); return u.slice(0, 2) + "•••@" + d; } return "•".repeat(Math.max(0, t.length - 4)) + t.slice(-4); };
  if (!pub.length) return <div className="empty lms-empty"><span>👥</span><b>No learners yet</b><p className="mut">Publish a course and share its link — everyone who starts it shows up here with their progress.</p></div>;
  return (
    <div className="lx-learn">
      <div className="lx-lbar">
        <select value={cid} onChange={(e) => { setCid(e.target.value); setOpen(""); }}>{pub.map((x) => <option key={x.id} value={x.id}>{x.title || "Untitled course"}</option>)}</select>
        <label className="pl-search"><Icon n="search" s={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search learners…" /></label>
        <button className={"ld-act ld-mask fu-mask" + (masked ? " on" : "")} onClick={() => setMasked(!masked)}><Icon n={masked ? "eyeoff" : "eye"} s={15} /> {masked ? "Masked" : "Visible"}</button>
      </div>
      {!rows.length ? <div className="empty"><b>{q ? "No one matches" : "No learners in this course yet"}</b><p className="mut">Share the course link — learners appear here as soon as they start.</p></div> : (
        <div className="panel lx-tbl"><table><thead><tr><th>Learner</th><th>Progress</th><th>Watched</th><th>Last active</th><th>Test</th><th>Certificate</th></tr></thead>
          <tbody>{rows.map((r, k) => { const p = lpct(c, r), id = r.contact + k; return [
            <tr key={id} className={open === id ? "on" : ""} onClick={() => setOpen(open === id ? "" : id)}>
              <td><div className="lx-who"><span>{(r.name || "?")[0].toUpperCase()}</span><div><b>{r.name}</b><small>{hide(r.contact)}</small></div></div></td>
              <td><div className="lx-pbar"><i style={{ width: p + "%" }} /></div><small>{p}% · {lessonsOf(c).filter((l) => ((r.lessons || {})[l.id] || {}).done).length}/{lessonsOf(c).length} lessons</small></td>
              <td>{tm(lsecs(r))}</td><td className="mut">{agoS(r.last)}</td>
              <td>{r.quiz ? <span className={r.quiz.pass ? "lx-ok" : "mut"}>{r.quiz.score}%{r.quiz.pass ? " ✓" : ""}</span> : <span className="mut">—</span>}</td>
              <td>{r.cert ? <span className="lx-ok">🎓 Earned</span> : <span className="mut">—</span>}</td></tr>,
            open === id && <tr key={id + "x"} className="lx-det"><td colSpan={6}><div className="lx-lessons">{lessonsOf(c).map((l, n) => { const x = (r.lessons || {})[l.id] || {}; return (
              <div key={l.id} className={"lx-lrow" + (x.done ? " done" : "")}><span className="lx-n">{n + 1}</span><span className="lx-lt">{l.title}</span><div className="lx-pbar sm"><i style={{ width: (x.pct || 0) + "%" }} /></div><b>{x.pct || 0}%</b><small>{x.secs ? tm(x.secs) + " watched" : "not started"}{x.rate > 1 ? ` · up to ${x.rate}× speed` : ""}</small></div>); })}</div></td></tr>]; })}</tbody></table></div>)}
      <p className="mut sm">“Watched” counts only the seconds that really played — skipping ahead doesn't count. A lesson is complete at the % you chose in the course (Completion tab).</p>
    </div>
  );
}

/* v171: pictures for the academy banner + default course photos (from your design) */
const AC = (import.meta.env.BASE_URL || "/") + "lb-assets/academy/";
const LA_IC = {
  enroll: <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="10" cy="8" r="4" /><path d="M3 20c0-4 3-6 7-6M17 13v6M14 16h6" /></svg>,
  learn: <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M2 5c3-1 7-1 10 1 3-2 7-2 10-1v14c-3-1-7-1-10 1-3-2-7-2-10-1z" /><path d="M12 6v14" /></svg>,
  practice: <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="9" /><path d="M8 12l3 3 6-6" /></svg>,
  cert: <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><circle cx="12" cy="9" r="6" /><path d="M9 14l-2 7 5-3 5 3-2-7" /><path d="M12 6l.9 1.8 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2L9.1 8.1l2-.3z" /></svg>,
};
/* a number that counts up when the dashboard opens */
function Count({ to }) {
  const n = +to, [v, setV] = useState(Number.isFinite(n) ? 0 : to);
  useEffect(() => { if (!Number.isFinite(n)) { setV(to); return undefined; } let raf = 0; const t0 = performance.now(); const f = (t) => { const k = Math.min(1, (t - t0) / 900); setV(Math.round(n * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf); }, [n, to]);
  return <>{v}</>;
}
const whenS = (w, mins = 60) => { const d = new Date(w); if (isNaN(d)) return ""; const e = new Date(d.getTime() + mins * 6e4), t0 = new Date(); t0.setHours(0, 0, 0, 0); const dd = Math.round((new Date(d).setHours(0, 0, 0, 0) - t0) / 864e5);
  const day = dd === 0 ? "Today" : dd === 1 ? "Tomorrow" : d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }); const tt = (x) => x.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }).toUpperCase();
  return `${day}, ${tt(d)} – ${tt(e)}`; };
export default function LMS({ user }) {
  const E = user.email;
  const [list, setList] = useState(() => loadCourses(E)), [x, setX] = useState(() => loadX(E)), [tab, setTab] = useState("home"), [editing, setEditing] = useState(false), [learners, setLearners] = useState({}), [masked, setMasked] = useState(true), [copied, setCopied] = useState("");
  useEffect(() => { const h = (e) => { const k = e.detail || []; if (editing) return; if (k.includes("all") || k.includes("lb_lms_")) setList(loadCourses(E)); if (k.includes("all") || k.includes("lb_lmsx_")) setX(loadX(E)); }; window.addEventListener("lb-cloud-pull", h); return () => window.removeEventListener("lb-cloud-pull", h); }, [E, editing]);
  /* published courses are kept up to date on the server (their link works for learners); a course set back to draft is taken offline */
  const pubT = useRef({});
  const put = (l) => {
    const before = list; setList(l); saveCourses(E, l);
    l.forEach((c) => { const old = before.find((y) => y.id === c.id); if (c.status === "published" && (!old || old.updated !== c.updated || old.status !== "published")) { clearTimeout(pubT.current[c.id]); pubT.current[c.id] = setTimeout(() => coursePub({ ...c, color: (x.settings || {}).color }).catch(() => {}), 1200); } if (c.status !== "published" && old && old.status === "published") courseUnpub(c.id).catch(() => {}); });
    before.filter((o) => o.status === "published" && !l.some((y) => y.id === o.id)).forEach((o) => courseUnpub(o.id).catch(() => {}));
  };
  const upX = (o) => { const n = { ...x, ...o }; setX(n); saveX(E, n); };
  const st = x.settings || {}, pub = list.filter((c) => c.status === "published");
  const loadL = () => { if (pub.length) courseLearners(pub.map((c) => c.id)).then(setLearners).catch(() => {}); };
  useEffect(() => { loadL(); const t = setInterval(() => !document.hidden && loadL(), 60000); return () => clearInterval(t); }, [pub.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const allL = Object.entries(learners).flatMap(([cid, rs]) => rs.map((r) => ({ ...r, cid })));
  const certs = allL.filter((r) => r.cert).length;
  const avg = allL.length ? Math.round(allL.reduce((n, r) => { const c = list.find((y) => y.id === r.cid); return n + (c ? lpct(c, r) : 0); }, 0) / allL.length) : 0;
  const [addCls, setAddCls] = useState(null);
  const upcoming = (x.classes || []).filter((u) => new Date(u.when).getTime() + (u.mins || 60) * 6e4 > Date.now()).sort((a, b) => new Date(a.when) - new Date(b.when));
  const wk = allL.filter((r) => r.t > Date.now() - 7 * 864e5).length;
  const doneL = allL.reduce((n, r) => n + Object.values(r.lessons || {}).filter((v) => v.done).length, 0), watch = allL.reduce((n, r) => n + lsecs(r), 0);
  /* new learners per day, last 14 days → little area chart */
  const days = Array.from({ length: 14 }, (_, k) => { const d0 = new Date(); d0.setHours(0, 0, 0, 0); const st0 = d0.getTime() - (13 - k) * 864e5; return allL.filter((r) => r.t < st0 + 864e5).length; });
  const dmax = Math.max(1, ...days), pts = days.map((v, k) => [6 + k * (288 / 13), 108 - (v / dmax) * 92]);
  const line = pts.map(([px, py], k) => { if (!k) return `M${px.toFixed(1)} ${py.toFixed(1)}`; const [ax, ay] = pts[k - 1], mx = (ax + px) / 2; return `C${mx.toFixed(1)} ${ay.toFixed(1)} ${mx.toFixed(1)} ${py.toFixed(1)} ${px.toFixed(1)} ${py.toFixed(1)}`; }).join(" "), area = line + ` L${pts[13][0].toFixed(1)} 120 L6 120 Z`;
  const first = String(user.name || user.email || "there").split(/[\s@]/)[0];
  const copy = (c) => { navigator.clipboard && navigator.clipboard.writeText(courseLink(c.id)); setCopied(c.id); setTimeout(() => setCopied(""), 1800); };

  return (
    <div className="ac lx-ac">
      {!editing && <div className="lx-head la-top">
        <div className="la-crumb"><img src={AC + "i-cap.jpg"} alt="" /><b>Academy</b><span>/</span>Learning Management System</div>
        <div className="la-tr">{tab === "home" && <button className="la-new" onClick={() => setTab("courses")}>＋ New course</button>}
          <div className="lx-tabs" role="tablist">{TABS.map(([k, ic, l]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}><Icon n={ic} s={16} /><span>{l}</span>{k === "learners" && allL.length ? <em>{allL.length}</em> : null}</button>)}</div></div>
      </div>}

      {tab === "home" && !editing && <div className="lx-home v2 v3">
        {/* v172: the academy dashboard — built from the design you shared */}
        <div className="la-hero">
          <img className="la-h-l" src={AC + "hero-laptop.jpg"} alt="" />
          <div className="la-h-c">
            <h2>Your Online Learning <em>Academy</em></h2><p>Create, Deliver and Grow Your Courses</p>
            <div className="la-steps">{[["enroll", "Enroll"], ["learn", "Learn"], ["practice", "Practice"], ["cert", "Get Certificate"]].map(([k, t], i) => <span key={k} style={{ animationDelay: 0.25 + i * 0.12 + "s" }}>{i > 0 && <i className="la-arr">→</i>}<img className="la-si" src={AC + "s-" + k + ".jpg"} alt="" />{t}</span>)}</div>
          </div>
          <img className="la-h-r" src={AC + "hero-girl.jpg"} alt="" />
          <div className="la-orn" aria-hidden="true"><i /><img src={AC + "i-cap.jpg"} alt="" /><i /></div>
        </div>
        <div className="la-stats">{[["Total Courses", list.length, `+${pub.length} live`, "i-courses", "g", "courses"], ["Total Learners", allL.length, `+${wk} this week`, "i-learners", "y", "learners"], ["Certificates", certs, `${allL.length ? Math.round((certs / allL.length) * 100) : 0}%`, "i-certs", "g", "learners"], ["Avg. Completion", avg, "all", "i-done", "y", "learners", "%"]].map(([l, v, chip, ic, k, go, suf], i) => (
          <button key={l} className={"la-st " + k} style={{ animationDelay: 0.1 + i * 0.07 + "s" }} onClick={() => setTab(go)}><img src={AC + ic + ".jpg"} alt="" /><div><span>{l}</span><b><Count to={v} />{suf || ""}<em>↑ {chip}</em></b></div></button>))}</div>
        <div className="la-sh"><h3><img src={AC + "i-play.jpg"} alt="" />Continue Learning</h3><button className="link" onClick={() => setTab("courses")}>View All Courses →</button></div>
        {!list.length ? <div className="la-empty"><img src={AC + "c2.jpg"} alt="" /><div><b>Create your first course in 2 minutes</b><span>Paste YouTube video or playlist links (Unlisted works best) → publish → share the link. Learners sign in with their name.</span><button onClick={() => setTab("courses")}>＋ Create a course →</button></div></div>
          : <div className="la-cards">{[...list].sort((a, b) => b.updated - a.updated).slice(0, 3).map((c, k) => { const rs = learners[c.id] || []; const p = rs.length ? Math.round(rs.reduce((n, r) => n + lpct(c, r), 0) / rs.length) : 0; const th = coverOf(c) || AC + "c" + ((k % 3) + 1) + ".jpg"; return (
            <div key={c.id} className="la-cc" style={{ animationDelay: 0.3 + k * 0.08 + "s" }}><div className="la-cc-th"><img src={th} alt="" /><span className="la-pl">▶</span>{c.status !== "published" && <i>Draft</i>}</div>
              <div className="la-cc-b"><b title={c.title}>{c.title || "Untitled course"}</b><small>{lessonsOf(c).length} lessons · {rs.length} learner{rs.length === 1 ? "" : "s"}</small>
                <div className="la-cc-p"><div className="la-pb"><i style={{ "--w": p + "%" }} /></div><em>{p}%</em></div>
                {c.status === "published" ? <button onClick={() => copy(c)}>{copied === c.id ? "✓ Link copied" : "Copy Course Link →"}</button> : <button onClick={() => setTab("courses")}>Finish &amp; Publish →</button>}</div></div>); })}</div>}
        <div className="la-grid2">
          <div className="la-pan la-prog"><div className="la-ph"><img src={AC + "i-prog.jpg"} alt="" /><div><h3>Learning Progress</h3><small>Track overall learning performance and engagement.</small></div></div>
            <div className="la-prog-in">
              <div className="la-donut" style={{ "--p": avg }}><div><b>{avg}%</b><small>Overall<br />Completion</small></div></div>
              <ul>{[["s-enroll", "Learners Enrolled", allL.length], ["s-learn", "Lessons Completed", doneL], ["s-practice", "Watch Time", tm(watch)], ["s-cert", "Certificates Earned", certs]].map(([e, l, v]) => <li key={l}><img src={AC + e + ".jpg"} alt="" />{l}<b>{v}</b></li>)}</ul>
              <div className="la-chart"><svg viewBox="0 0 300 120" preserveAspectRatio="none"><defs><linearGradient id="laa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f5b301" stopOpacity=".55" /><stop offset="1" stopColor="#f5b301" stopOpacity=".05" /></linearGradient></defs>
                <path className="la-area" d={area} fill="url(#laa)" /><path className="la-line" pathLength="1" d={line} fill="none" stroke="#15803d" strokeWidth="3" strokeLinejoin="round" />{pts.filter((_, k) => k % 4 === 1 || k === 13).map(([px, py], k, a) => <circle key={k} className="la-dot" style={{ animationDelay: 0.9 + k * 0.15 + "s" }} cx={px} cy={py} r="5" fill="#fff" stroke="#15803d" strokeWidth="2.5" />)}</svg>
                <small>Learners · last 14 days</small></div>
            </div></div>
          <div className="la-pan la-up"><div className="la-ph"><img src={AC + "i-cal.jpg"} alt="" /><div><h3>Upcoming Classes</h3></div><button className="link" onClick={() => setAddCls({ t: "", when: "", kind: "Live Class", link: "" })}>＋ Add class →</button></div>
            {!upcoming.length ? <p className="mut la-none">No classes planned. Add a live class or webinar — your learners see the time and link.</p> : upcoming.slice(0, 3).map((u) => (
              <div key={u.id} className="la-cls"><img src={AC + (u.kind === "Webinar" ? "i-cal2.jpg" : "i-video.jpg")} alt="" /><div><b>{u.t}</b><small>{whenS(u.when, u.mins)}</small></div>
                {u.link ? <a className={"la-tag" + (u.kind === "Webinar" ? " w" : "")} href={u.link} target="_blank" rel="noopener noreferrer">{u.kind}</a> : <span className={"la-tag" + (u.kind === "Webinar" ? " w" : "")}>{u.kind}</span>}
                <button className="la-x" title="Remove" onClick={() => upX({ classes: (x.classes || []).filter((y) => y.id !== u.id) })}>✕</button></div>))}
          </div>
        </div>
        {addCls && <div className="la-ov" onClick={() => setAddCls(null)}><form className="la-add" onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); if (!addCls.t.trim() || !addCls.when) return; upX({ classes: [...(x.classes || []), { id: Date.now().toString(36), t: addCls.t.trim().slice(0, 80), when: addCls.when, mins: +addCls.mins || 60, kind: addCls.kind, link: /^https?:\/\//.test(addCls.link) ? addCls.link : "" }] }); setAddCls(null); }}>
          <b>Add a class</b>
          <input autoFocus placeholder="Title — e.g. Live: Marketing Strategy Workshop" value={addCls.t} onChange={(e) => setAddCls({ ...addCls, t: e.target.value })} />
          <div className="la-add2"><input type="datetime-local" value={addCls.when} onChange={(e) => setAddCls({ ...addCls, when: e.target.value })} /><select value={addCls.mins || 60} onChange={(e) => setAddCls({ ...addCls, mins: e.target.value })}>{[30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{m} min</option>)}</select></div>
          <div className="la-kind">{["Live Class", "Webinar"].map((k) => <button type="button" key={k} className={addCls.kind === k ? "on" : ""} onClick={() => setAddCls({ ...addCls, kind: k })}>{k}</button>)}</div>
          <input placeholder="Meeting link (Zoom / Google Meet) — optional" value={addCls.link} onChange={(e) => setAddCls({ ...addCls, link: e.target.value })} />
          <div className="la-add3"><button type="button" onClick={() => setAddCls(null)}>Cancel</button><button type="submit" className="pri">Add class</button></div>
        </form></div>}
      </div>}
      {tab === "courses" && <CoursesTab user={user} list={list} put={put} setEditing={setEditing} learners={learners} onCopy={copy} copied={copied} />}
      {tab === "learners" && !editing && <Learners list={list} learners={learners} masked={masked} setMasked={setMasked} />}
      {tab === "settings" && !editing && <div className="panel lms-card">
        <b>Academy settings</b>
        <div className="lms-two">
          <label className="lms-f">Academy name<input value={st.name || ""} onChange={(e) => upX({ settings: { ...st, name: e.target.value } })} placeholder="e.g. Crecapo Academy" /></label>
          <label className="lms-f">Brand colour (course page &amp; certificate)<input type="color" value={st.color || "#f5b301"} onChange={(e) => upX({ settings: { ...st, color: e.target.value } })} /></label>
          <label className="lms-f">Support WhatsApp<input value={st.wa || ""} onChange={(e) => upX({ settings: { ...st, wa: e.target.value } })} placeholder="98765 43210" /></label>
          <label className="lms-f">Support email<input value={st.email || ""} onChange={(e) => upX({ settings: { ...st, email: e.target.value } })} placeholder="support@…" /></label>
        </div>
        <p className="mut sm">The brand colour is used on every course page and certificate after you next save a course.</p>
      </div>}
    </div>
  );
}
