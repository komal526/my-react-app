// v227 — Inbox composer helpers: the attach menu (document, image, video, audio, quick replies, template) and the emoji picker.
import { useEffect, useMemo, useRef, useState } from "react";

const E = (s) => s.trim().split(/\n/).map((l) => { const [e, ...w] = l.trim().split(" "); return [e, w.join(" ")]; });
export const EMO_CATS = [
  ["smile", "😊", "Smileys", E(`😀 grin happy smile
😃 smile happy
😄 laugh happy
😁 grin beam
😆 laugh
😅 sweat laugh relief
😂 joy tears laugh lol
🤣 rofl laugh
🙂 slight smile
😉 wink
😊 blush smile happy
😇 angel innocent
🥰 love hearts
😍 heart eyes love
🤩 star struck wow
😘 kiss
😋 yum tasty
😜 wink tongue
🤗 hug
🤭 oops giggle
🤔 think hmm
🤐 zip quiet
😐 neutral
😏 smirk
😌 relieved calm
😴 sleep
🤒 sick
😎 cool sunglasses
🤓 nerd
😕 confused
😟 worried
😮 wow surprised
😲 shocked
🥺 please pleading
😢 cry sad
😭 sob cry
😤 angry huff
😡 angry mad
🤯 mind blown
🥳 party celebrate
😬 grimace awkward
🙄 eye roll`)],
  ["hand", "👍", "Gestures", E(`👍 thumbs up ok yes like
👎 thumbs down no
👌 ok perfect
✌️ peace victory
🤞 fingers crossed luck
🤝 handshake deal
🙏 please thanks pray namaste
👏 clap applause
🙌 hooray raise hands
👋 wave hello hi bye
👉 point right
👈 point left
👆 point up
👇 point down
☝️ one point
✋ stop hand
💪 strong muscle
🫶 heart hands love
✍️ write
🤙 call me
👀 eyes look
🧠 brain smart`)],
  ["heart", "❤️", "Hearts", E(`❤️ heart love red
🧡 orange heart
💛 yellow heart
💚 green heart
💙 blue heart
💜 purple heart
🖤 black heart
🤍 white heart
💖 sparkle heart
💕 two hearts
💯 hundred perfect
✨ sparkles
⭐ star
🌟 glowing star
🔥 fire hot lit
💥 boom
🎉 party tada celebrate
🎊 confetti
🎁 gift present
🏆 trophy win
🥇 gold first medal
🎯 target goal`)],
  ["work", "💼", "Business", E(`💼 briefcase work business
📈 chart up growth
📉 chart down
📊 bar chart stats
💰 money bag
💵 cash dollar
💳 card payment
🧾 receipt bill invoice
🏷️ tag price label
🛒 cart shop buy
📦 package delivery box
🚚 truck delivery shipping
📞 phone call
📱 mobile phone
💻 laptop computer
🖥️ desktop
📧 email mail
✉️ envelope letter
📩 inbox message
📝 memo note write
📄 document page file
📎 paperclip attach
📌 pin
📍 location pin map
📅 calendar date
⏰ alarm clock time
⌛ hourglass wait
🔔 bell notify
💡 idea bulb
🔗 link
🔒 lock secure
🔑 key
⚙️ settings gear
🚀 rocket launch fast
🏠 home house
🏢 office building`)],
  ["sym", "✅", "Symbols", E(`✅ check done yes tick
☑️ checkbox
✔️ check mark
❌ cross no wrong
❎ cross mark
⚠️ warning alert
❗ exclamation important
❓ question
➡️ right arrow
⬅️ left arrow
⬆️ up arrow
⬇️ down arrow
🔄 repeat refresh
🆕 new
🆓 free
🔝 top
🔴 red circle
🟢 green circle
🟡 yellow circle
🔵 blue circle
⏩ fast forward
▶️ play
⏸️ pause
💬 speech chat
🗨️ comment
👤 person user
👥 people group team
☎️ telephone
🕐 one o clock
🇮🇳 india flag`)],
  ["food", "☕", "Food & travel", E(`☕ coffee tea chai
🍵 tea
🍰 cake
🎂 birthday cake
🍕 pizza
🍔 burger
🍟 fries
🍛 curry
🍎 apple
🍌 banana
🥭 mango
🍫 chocolate
🍬 candy sweet
🥤 drink
🌸 flower blossom
🌹 rose
🌞 sun
🌙 moon night
🌈 rainbow
⛰️ mountain
🏔️ snow mountain himachal
🌲 tree
✈️ plane travel flight
🚗 car
🏖️ beach holiday
🗺️ map`)],
];
const ALL = EMO_CATS.flatMap((c) => c[3]);
const RK = "lb_wa_emo_recent";
const getRecent = () => { try { return JSON.parse(localStorage.getItem(RK) || "[]").filter((x) => typeof x === "string").slice(0, 24); } catch { return []; } };

export function EmojiPicker({ onPick, onClose }) {
  const [q, setQ] = useState(""), [cat, setCat] = useState(() => (getRecent().length ? "recent" : "smile")), [recent, setRecent] = useState(getRecent);
  const box = useRef(null), body = useRef(null);
  useEffect(() => { const f = (e) => { if (box.current && !box.current.contains(e.target) && !e.target.closest(".wbi-emobtn")) onClose(); }; const k = (e) => { if (e.key === "Escape") onClose(); }; document.addEventListener("pointerdown", f); document.addEventListener("keydown", k); return () => { document.removeEventListener("pointerdown", f); document.removeEventListener("keydown", k); }; }, [onClose]);
  const pick = (e) => { onPick(e); const r = [e, ...recent.filter((x) => x !== e)].slice(0, 24); setRecent(r); try { localStorage.setItem(RK, JSON.stringify(r)); } catch { /* */ } };
  const list = useMemo(() => { const s = q.trim().toLowerCase(); if (s) return ALL.filter(([e, w]) => w.includes(s) || e === s); if (cat === "recent") return recent.map((e) => [e, ""]); return (EMO_CATS.find((c) => c[0] === cat) || EMO_CATS[0])[3]; }, [q, cat, recent]);
  const title = q.trim() ? `Results for “${q.trim()}”` : cat === "recent" ? "Recently used" : (EMO_CATS.find((c) => c[0] === cat) || [])[2];
  return (
    <div className="wem" ref={box} role="dialog" aria-label="Emoji">
      <div className="wem-s"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4-4" /></svg><input autoFocus placeholder="Search emoji" value={q} onChange={(e) => setQ(e.target.value)} />{q && <button onClick={() => setQ("")} aria-label="Clear">×</button>}</div>
      <div className="wem-tabs">
        {recent.length > 0 && <button className={cat === "recent" && !q ? "on" : ""} onClick={() => { setCat("recent"); setQ(""); body.current && (body.current.scrollTop = 0); }} title="Recent">🕘</button>}
        {EMO_CATS.map(([k, ic, l]) => <button key={k} className={cat === k && !q ? "on" : ""} onClick={() => { setCat(k); setQ(""); body.current && (body.current.scrollTop = 0); }} title={l}>{ic}</button>)}
      </div>
      <div className="wem-t">{title}</div>
      <div className="wem-g" ref={body}>{list.length ? list.map(([e, w]) => <button key={e} onClick={() => pick(e)} title={w}>{e}</button>) : <span className="wem-none">No emoji found</span>}</div>
    </div>
  );
}

/* the 📎 menu */
const AT = [
  ["document", "Document", "#7f66ff", "application/pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip", <path key="d" d="M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6" />],
  ["image", "Photo", "#0ea5e9", "image/jpeg,image/png,image/webp", <><rect key="r" x="3" y="4" width="18" height="16" rx="2" /><circle key="c" cx="9" cy="10" r="2" /><path key="p" d="m21 16-5-5-9 9" /></>],
  ["video", "Video", "#ec4899", "video/mp4,video/3gpp", <><rect key="r" x="3" y="6" width="13" height="12" rx="2" /><path key="p" d="m16 10 5-3v10l-5-3z" /></>],
  ["audio", "Audio", "#f97316", "audio/aac,audio/mp4,audio/mpeg,audio/amr,audio/ogg", <path key="a" d="M9 18V5l11-2v13M9 18a3 3 0 1 1-3-3 3 3 0 0 1 3 3zM20 16a3 3 0 1 1-3-3 3 3 0 0 1 3 3z" />],
  ["quick", "Quick reply", "#10b981", "", <path key="q" d="M13 3 5 14h6l-1 7 8-11h-6z" />],
  ["template", "Template", "#0b8a5f", "", <><rect key="r" x="5" y="3" width="14" height="18" rx="2" /><path key="p" d="M9 8h6M9 12h6M9 16h4" /></>],
];
export const ACCEPT = Object.fromEntries(AT.filter((a) => a[3]).map((a) => [a[0], a[3]]));
export function AttachMenu({ left, onFile, onQuick, onTemplate, onClose }) {
  const box = useRef(null);
  useEffect(() => { const f = (e) => { if (box.current && !box.current.contains(e.target) && !e.target.closest(".wbi-attbtn")) onClose(); }; document.addEventListener("pointerdown", f); return () => document.removeEventListener("pointerdown", f); }, [onClose]);
  return (
    <div className="wat" ref={box} role="menu">
      {AT.map(([k, l, c, , ic]) => { const off = !left && k !== "template"; return (
        <button key={k} role="menuitem" disabled={off} title={off ? "Only inside the 24-hour window — use a template" : ""} style={{ "--c": c }} onClick={() => { onClose(); if (k === "template") onTemplate(); else if (k === "quick") onQuick(); else onFile(k); }}>
          <i><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{ic}</svg></i>{l}
        </button>); })}
    </div>
  );
}

/* saved quick replies (kept in this browser) */
const QK = "lb_wa_quick_v1";
const DEF = ["Thank you for contacting us! 🙏 How can I help you today?", "Sure! Could you please share your name and email?", "Our team will call you shortly ☎️", "Here is our price list 👇"];
const getQ = () => { try { const v = JSON.parse(localStorage.getItem(QK) || "null"); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : DEF; } catch { return DEF; } };
export function QuickReplies({ onPick, onClose }) {
  const [items, setItems] = useState(getQ), [nw, setNw] = useState(""), [q, setQ] = useState("");
  const save = (v) => { setItems(v); try { localStorage.setItem(QK, JSON.stringify(v)); } catch { /* */ } };
  const shown = items.filter((x) => x.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="wqr-wrap" onPointerDown={onClose}>
      <div className="wqr" onPointerDown={(e) => e.stopPropagation()} role="dialog" aria-label="Quick replies">
        <div className="wqr-h"><b>⚡ Quick replies</b><button onClick={onClose} aria-label="Close">×</button></div>
        <input className="wqr-s" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="wqr-l">{shown.map((x) => <div key={x} className="wqr-i"><button onClick={() => { onPick(x); onClose(); }}>{x}</button><button className="rm" onClick={() => save(items.filter((y) => y !== x))} title="Remove">×</button></div>)}
          {!shown.length && <div className="wqr-none">No saved replies{q ? " match" : " yet"}.</div>}</div>
        <form className="wqr-add" onSubmit={(e) => { e.preventDefault(); const v = nw.trim(); if (v && !items.includes(v)) save([v, ...items].slice(0, 50)); setNw(""); }}>
          <input placeholder="Save a new quick reply…" value={nw} maxLength={1000} onChange={(e) => setNw(e.target.value)} /><button disabled={!nw.trim()}>Save</button>
        </form>
      </div>
    </div>
  );
}
