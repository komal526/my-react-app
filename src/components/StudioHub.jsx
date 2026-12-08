// LaunchBuilder v202 — StudioHub.jsx: the AI Studio page (menu → AI Studio) with its 4 ways to make a page.
const CARDS = [
  { k: "st-landing", ic: "🚀", t: "Landing Page", s: "One focused page that sells — webinar, offer, course or event.", pts: ["Write what you sell, AI builds the page", "Form and thank-you pop-up ready", "Live in one click"], tone: "a" },
  { k: "st-website", ic: "🌐", t: "Website", s: "A full business website with several pages.", pts: ["Home, About, Services, Contact…", "Menu links between pages", "Your colours and photos"], tone: "b" },
  { k: "st-clone", ic: "🪄", t: "Clone", s: "Copy a website you own (or may copy) and make it yours.", pts: ["Paste a link or a screenshot", "Edit every text and picture", "Forms send leads to you"], tone: "c" },
  { k: "st-canvas", ic: "📱", t: "Landing Page Canvas", s: "Design a mobile landing page freely, like Canva.", pts: ["Start blank — drag anything anywhere", "Ready-made sections and AI help", "Exactly the same on every phone"], tone: "d" },
];
export default function StudioHub({ onGo }) {
  return (
    <div className="sh2">
      <div className="sh2-hero">
        <span className="sh2-badge">✨ AI Studio</span>
        <h1>What do you want to make today?</h1>
        <p>Pick one — each opens in its own tab, so your dashboard stays here.</p>
      </div>
      <div className="sh2-grid">{CARDS.map((c, i) => (
        <button key={c.k} className={"sh2-card t-" + c.tone} style={{ "--d": i * 0.07 + "s" }} onClick={() => onGo(c.k)}>
          <span className="sh2-ic">{c.ic}</span>
          <b>{c.t}</b><small>{c.s}</small>
          <ul>{c.pts.map((x) => <li key={x}>{x}</li>)}</ul>
          <span className="sh2-go">Start <i>→</i></span>
        </button>))}</div>
    </div>
  );
}
