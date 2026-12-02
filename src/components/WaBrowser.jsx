// v172 — WhatsApp inside Crecapo. In the Crecapo desktop app, WhatsApp Web is shown right here, in the space next to the menu
// (a real browser view placed exactly over this box). On the website, WhatsApp blocks being shown inside another site,
// so this page explains that and opens the docked WhatsApp window instead.
import { useEffect, useRef, useState } from "react";
import { openWhatsApp } from "../lib.js";

const desk = () => !!(window.waBridge && window.waBridge.dock);

export default function WaBrowser() {
  const box = useRef(null), [ok, setOk] = useState(true), [hid, setHid] = useState(false);
  useEffect(() => {
    if (!desk()) return undefined;
    let raf = 0;
    const send = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const el = box.current; if (!el) return; const r = el.getBoundingClientRect(); window.waBridge.dock({ x: r.left, y: r.top, w: r.width, h: r.height }).then((x) => setOk(!x || x.ok !== false)).catch(() => setOk(false)); }); };
    send();
    const off = window.waBridge.onPanel ? window.waBridge.onPanel((on) => setHid(!on)) : () => {};
    const ro = new ResizeObserver(send); ro.observe(box.current); ro.observe(document.body);
    window.addEventListener("resize", send); window.addEventListener("scroll", send, true);
    return () => { off(); cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener("resize", send); window.removeEventListener("scroll", send, true); window.waBridge.undock(); };
  }, []);
  if (desk()) return (
    <div className="wab" ref={box}>{!ok && <div className="wab-off"><b>Couldn't open WhatsApp here.</b><span>Close and open the Crecapo app again.</span></div>}{hid ? <div className="wab-load"><b>WhatsApp is hidden</b><button className="wab-show" onClick={() => { setHid(false); window.waBridge.togglePanel(); }}>Show WhatsApp</button></div> : <div className="wab-load"><span className="pub-spin" />Opening WhatsApp…</div>}</div>
  );
  return (
    <div className="wab wab-web">
      <div className="wab-chrome"><span className="wab-tab"><i className="wab-wa">✆</i>WhatsApp Web</span><div className="wab-url">🔒 https://web.whatsapp.com</div></div>
      <div className="wab-body">
        <div className="wab-art" aria-hidden="true"><span className="wab-ph">📱</span><span className="wab-lap">💻<i>✓</i></span></div>
        <h2>WhatsApp inside Crecapo</h2>
        <p>In a web browser, WhatsApp doesn't allow itself to be shown inside another website — that's WhatsApp's own security rule, so no website can do it.</p>
        <div className="wab-two">
          <div><b>🖥️ Crecapo desktop app</b><span>WhatsApp opens right here, in this space next to the menu — log in once with the QR code, then chat with any lead in one click.</span></div>
          <div><b>🌐 In this browser</b><span>WhatsApp opens in a window docked next to Crecapo.</span><button onClick={() => openWhatsApp("")}>Open WhatsApp window →</button></div>
        </div>
      </div>
    </div>
  );
}
