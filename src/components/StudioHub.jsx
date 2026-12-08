// LaunchBuilder v204 — StudioHub.jsx: menu → AI Studio. The same page as the AI Studio tab's home (robot, "What do you want to
// create?", 4 picture cards with a coloured arrow) — shown inside the dashboard; each card opens its studio.
import Robot from "./Robot.jsx";
import { HubArt, Swoosh } from "./AiStudio.jsx";

const ARROW = <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
const CARDS = [["landing", "st-landing", "🚀", "Landing Page", "Create high-converting landing pages"], ["website", "st-website", "🌐", "Website", "Build a complete website"], ["clone", "st-clone", "🧬", "Clone", "Copy from any URL or screenshots"], ["canvas", "st-canvas", "🎨", "Landing Page Canvas", "Drag & drop a mobile landing page"]];

export default function StudioHub({ onGo }) {
  return (
    <div className="ais sv sv-light shub-in">
      <main className="sv-main sv-hub">
        <section className="sh-hero">
          <div className="sh-bot"><span className="sh-spark s1" /><span className="sh-spark s2" /><Robot mood="happy" /></div>
          <div className="sh-tt"><h1>What do you want to<br /><em>create?<Swoosh /></em></h1><p>Choose an option and let AI bring your idea to life <span>✨</span></p></div>
          <div className="sh-deco" aria-hidden="true"><i className="sh-orbit" /><div className="sh-win"><i className="ha-bar"><b /><b /><b /></i><img src="/templates/thumbs/kashmir-journeys.webp" alt="" /></div><span className="sh-chip c1">🖼️</span><span className="sh-chip c2">Aa</span></div>
        </section>
        <div className="sh-cards">{CARDS.map(([k, go, ic, t, d], n) => (
          <button key={k} className={"sh-card h-" + k} style={{ "--i": n }} onClick={() => onGo(go)}>
            <div className="sh-art"><HubArt k={k} /><span className="sh-badge">{ic}</span></div>
            <div className="sh-foot"><span className="sh-ic">{ic}</span><span className="sh-txt"><b>{t}</b><small>{d}</small></span><span className="sh-go">{ARROW}</span></div>
          </button>))}</div>
        <p className="sh-tip"><span>💡</span>Each studio opens in its own tab — your dashboard stays here</p>
      </main>
    </div>
  );
}
