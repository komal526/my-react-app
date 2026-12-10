// v213 — one phone preview for the whole WhatsApp area (AI Agent test chat, template builder, campaign preview)
import { forwardRef } from "react";

export const WaPhone = forwardRef(function WaPhone({ name, sub = "Business account", children, input, className = "" }, bodyRef) {
  return (
    <div className={"wba-phone " + className}>
      <div className="wba-notch" />
      <div className="wba-ph-h"><span>‹</span><i>{String(name || "C")[0].toUpperCase()}</i><div><b>{name || "Business"} <em className="wba-ok">✓</em></b><small>{sub}</small></div><span className="wba-ph-ic">📹 📞</span></div>
      <div className="wba-ph-b" ref={bodyRef}><span className="wba-today">Today</span>{children}</div>
      {input || <div className="wba-ph-in"><input disabled placeholder="Message" /><button disabled>➤</button></div>}
    </div>
  );
});
