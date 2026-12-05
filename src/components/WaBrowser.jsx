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
  /* v183: on the website → get the Crecapo app (WhatsApp is built in there); the window over this area stays as a backup */
  return <WebView />;
}

const DL = "/downloads/Crecapo-Setup.exe";
function WebView() {
  const [has, setHas] = useState(null);   /* is the installer uploaded to the server yet? */
  useEffect(() => { fetch(DL, { method: "HEAD", cache: "no-store" }).then((r) => setHas(r.ok && !/text\/html/.test(r.headers.get("content-type") || ""))).catch(() => setHas(false)); }, []);
  const win = /Windows/i.test(navigator.userAgent);
  return (
    <div className="wab wab-web">
      <div className="wab-chrome"><span className="wab-tab"><i className="wab-wa">✆</i>WhatsApp Web</span><div className="wab-url">🔒 https://web.whatsapp.com</div></div>
      <div className="wab-body">
        <div className="wab-art" aria-hidden="true"><span className="wab-ph">📱</span><span className="wab-lap">💻<i>✓</i></span></div>
        <h2>WhatsApp inside Crecapo</h2>
        <p>Install the <b>Crecapo app</b> once — then WhatsApp opens right in this space: scan the QR code here with your phone and chat next to your leads. No extra window.</p>
        <div className="wab-acts">
          {/* v184: no installer on the server yet → the main button simply opens WhatsApp over this area (no dead "coming soon" button) */}
          {has ? <><a className="wab-go" href={DL} download><span aria-hidden="true">⬇</span>Download Crecapo for Windows</a>
            <button className="wab-alt" onClick={() => openWhatsApp("")}>Open WhatsApp in a window instead</button></>
            : <button className="wab-go" onClick={() => openWhatsApp("")}><i className="wab-wa">✆</i>Open WhatsApp here</button>}
        </div>
        <ol className="wab-steps"><li><b>Download</b> and open the installer{win ? "" : " (Windows PC)"}</li><li><b>Log in</b> to Crecapo in the app</li><li>Click <b>WhatsApp</b> in the menu and <b>scan the QR code</b> once</li></ol>
        <small className="wab-note">Why an app? WhatsApp doesn't allow itself to be shown inside another website in Chrome, Edge or any browser. The Crecapo app is not a website, so WhatsApp works fully inside it — and it always shows your live Crecapo.</small>
      </div>
    </div>
  );
}
