// LaunchBuilder v206 — coverKit.js: the "Thumbnail" (chosen part of a page) is drawn the SAME way in the picker and on the card:
// the page runs with its own scripts (so loading screens, "needs JavaScript" pages and animations show their real content),
// then it is scrolled to the chosen spot — the page itself, or its own inner scroll box when the page scrolls inside a box.
export const CW = 1280, CH = 680;
export const coverDoc = (h) => {
  const css = "<style id=\"lb-cv\">html{scroll-behavior:auto!important;scrollbar-width:none}html::-webkit-scrollbar,body::-webkit-scrollbar{display:none}</style>";
  h = String(h || ""); return /<\/head>/i.test(h) ? h.replace(/<\/head>/i, css + "</head>") : css + h;
};
/* the element that really scrolls: the page, or the biggest inner box that scrolls */
export function scroller(w) {
  try {
    const d = w.document, se = d.scrollingElement || d.documentElement;
    if (se.scrollHeight > w.innerHeight + 4) return se;
    let best = null, bh = 0; const all = d.querySelectorAll("body *");
    for (let i = 0; i < all.length && i < 4000; i++) {
      const el = all[i]; if (el.scrollHeight <= el.clientHeight + 40 || el.clientHeight < w.innerHeight * 0.5) continue;
      const oy = w.getComputedStyle(el).overflowY; if (/(auto|scroll|overlay)/.test(oy) && el.scrollHeight > bh) { best = el; bh = el.scrollHeight; }
    }
    return best || se;
  } catch { return null; }
}
export const maxY = (w) => { const s = scroller(w); return s ? Math.max(0, s.scrollHeight - s.clientHeight) : 0; };
export function setY(w, y) { const s = scroller(w); if (!s) return 0; const m = Math.max(0, s.scrollHeight - s.clientHeight), v = Math.max(0, Math.min(m, Math.round(y))); s.scrollTop = v; if (s === w.document.scrollingElement) w.scrollTo(0, v); return v; }
