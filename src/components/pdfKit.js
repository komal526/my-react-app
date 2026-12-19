// v270 — real PDF files with no library: each A4 page is drawn on a canvas (so Hindi, emoji and any font work),
// saved as JPEG and wrapped in a small PDF. Used by the AI business report ("Download PDF" downloads straight away).

const W = 1240, H = 1754, M = 70;   /* A4 at 150 dpi */

/* the smallest valid PDF holding one JPEG per page */
export function jpegsToPdf(pages) {
  const enc = new TextEncoder(), parts = [], offs = [];
  let len = 0;
  const add = (x) => { const b = typeof x === "string" ? enc.encode(x) : x; parts.push(b); len += b.length; };
  const obj = (n, body, stream) => { offs[n] = len; add(`${n} 0 obj\n${body}\n`); if (stream) { add("stream\n"); add(stream); add("\nendstream\n"); } add("endobj\n"); };
  add("%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n");
  const kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(" ");
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
  obj(2, `<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`);
  pages.forEach((pg, i) => {
    const n = 3 + i * 3, pw = 595.28, ph = 841.89;
    const cs = enc.encode(`q ${pw} 0 0 ${ph} 0 0 cm /Im${i} Do Q`);
    obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im${i} ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`);
    obj(n + 1, `<< /Length ${cs.length} >>`, cs);
    obj(n + 2, `<< /Type /XObject /Subtype /Image /Width ${pg.w} /Height ${pg.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${pg.bytes.length} >>`, pg.bytes);
  });
  const xref = len, total = 3 + pages.length * 3;
  let x = `xref\n0 ${total}\n0000000000 65535 f \n`;
  for (let i = 1; i < total; i++) x += String(offs[i]).padStart(10, "0") + " 00000 n \n";
  add(x + `trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts, { type: "application/pdf" });
}

const toJpeg = (cv) => new Promise((ok) => cv.toBlob((b) => b.arrayBuffer().then((a) => ok({ w: cv.width, h: cv.height, bytes: new Uint8Array(a) })), "image/jpeg", 0.9));

/* a tiny page-flow writer: text that wraps, boxes, and new pages when it runs out of room */
function Pager() {
  const pages = []; let cv, c, y;
  const FONT = 'system-ui,"Segoe UI","Noto Sans","Noto Sans Devanagari",Arial,sans-serif';
  const page = () => { cv = document.createElement("canvas"); cv.width = W; cv.height = H; c = cv.getContext("2d"); c.fillStyle = "#fff"; c.fillRect(0, 0, W, H); c.textBaseline = "top"; pages.push(cv); y = M; };
  const font = (sz, wt = 400) => { c.font = `${wt} ${sz}px ${FONT}`; };
  const lines = (t, w) => { const out = []; String(t || "").split("\n").forEach((para) => { let cur = ""; para.split(/(\s+)/).forEach((wd) => { const nx = cur + wd; if (c.measureText(nx).width > w && cur.trim()) { out.push(cur.trim()); cur = wd.trimStart(); } else cur = nx; }); out.push(cur.trim()); }); return out; };
  const room = (h) => { if (y + h > H - M) page(); };
  page();
  return {
    get y() { return y; }, set y(v) { y = v; }, get c() { return c; }, font, lines, room, pages,
    text(t, { sz = 22, wt = 400, col = "#16142b", x = M, w = W - 2 * M, lh = 1.4, gap = 6 } = {}) { font(sz, wt); c.fillStyle = col; lines(t, w).forEach((ln) => { room(sz * lh); c.fillText(ln, x, y); y += sz * lh; }); y += gap; },
    rule(col = "#e5e7eb") { room(10); c.fillStyle = col; c.fillRect(M, y, W - 2 * M, 2); y += 14; },
    box(h, fill, r = 18, x = M, w = W - 2 * M) { c.fillStyle = fill; c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); c.fill(); },
  };
}

const TEMP = { hot: ["#fee2e2", "#b91c1c"], warm: ["#fef3c7", "#b45309"], cold: ["#e0f2fe", "#0369a1"] };

/* draw the WhatsApp business report and download it as a .pdf */
export async function downloadReportPdf(r, fileName) {
  const P = Pager(), c = () => P.c;
  /* header band */
  P.box(150, "#0f3d2e", 24); c().fillStyle = "#fff"; P.font(44, 800); c().fillText("WhatsApp business report", 100, P.y + 34); P.font(24, 500); c().fillStyle = "#bbf7d0"; c().fillText(r.label || "", 100, P.y + 94); P.y += 180;
  /* numbers */
  const st = r.stats || {}, cells = [["Chats", st.chats], ["New", st.new], ["Leads", st.leads], ["Hot", st.hot], ["Warm", st.warm], ["Meetings", st.meets || 0], ["Need a person", st.hand], ["AI replies", st.ai]];
  const cw = (W - 2 * M - 7 * 14) / 8;
  cells.forEach(([l, n], i) => { const x = M + i * (cw + 14); c().fillStyle = "#f1f8f4"; c().beginPath(); c().roundRect ? c().roundRect(x, P.y, cw, 110, 16) : c().rect(x, P.y, cw, 110); c().fill(); c().fillStyle = "#0f3d2e"; P.font(40, 800); c().textAlign = "center"; c().fillText(String(n || 0), x + cw / 2, P.y + 18); P.font(17, 600); c().fillStyle = "#667085"; c().fillText(l, x + cw / 2, P.y + 72); c().textAlign = "left"; });
  P.y += 140;
  if (r.ai && r.ai.summary) { P.text("Summary", { sz: 28, wt: 800 }); P.text(r.ai.summary, { sz: 22, col: "#344054", lh: 1.5, gap: 18 }); }
  if (r.meets && r.meets.length) {
    P.text("📅 Meetings booked", { sz: 28, wt: 800 });
    r.meets.forEach((m) => { P.room(60); P.box(52, "#eef6ff", 12); c().fillStyle = "#1d4ed8"; P.font(21, 800); c().fillText(m.when || "—", M + 16, P.y + 14); c().fillStyle = "#16142b"; P.font(21, 600); c().fillText(((m.n || "") + (m.ph ? "  +" + m.ph : "")).slice(0, 44), M + 300, P.y + 14); c().fillStyle = "#667085"; P.font(19); c().fillText(((m.ev || "") + (m.dur ? " · " + m.dur : "")).slice(0, 40), M + 760, P.y + 15); P.y += 62; });
    P.y += 10;
  }
  P.text("Every lead", { sz: 28, wt: 800, gap: 10 });
  (r.rows || []).forEach((x) => {
    const tc = TEMP[x.temp] || TEMP.cold; P.font(20); const body = []; if (x.need) body.push(["Wants", x.need]); if (x.talk) body.push(["Talked about", x.talk]); if (x.meet) body.push(["Meeting", x.meet]); if (x.next) body.push(["Next step", x.next]);
    let h = 70; body.forEach(([, v]) => { h += P.lines(v, W - 2 * M - 230).length * 29 + 6; }); P.room(h + 14);
    P.box(h, "#fafbfc", 16); c().fillStyle = tc[1]; c().fillRect(M, P.y + 10, 6, h - 20);
    const nm = ((x.n || "") + "  " + (x.no || "")).slice(0, 40); P.font(24, 800); c().fillStyle = "#16142b"; c().fillText(nm, M + 24, P.y + 16); const nw = c().measureText(nm).width;
    P.font(18, 500); c().fillStyle = "#667085"; c().fillText("+" + x.p, M + 24 + nw + 18, P.y + 21);
    const tag = (x.temp || "") + " " + (x.score || 0) + "/10" + (x.status ? "  ·  " + x.status : ""); P.font(18, 800); const tw = c().measureText(tag).width + 28; c().fillStyle = tc[0]; c().beginPath(); c().roundRect ? c().roundRect(W - M - tw - 14, P.y + 14, tw, 34, 17) : c().rect(W - M - tw - 14, P.y + 14, tw, 34); c().fill(); c().fillStyle = tc[1]; c().fillText(tag, W - M - tw, P.y + 21);
    let yy = P.y + 62; body.forEach(([k, v]) => { P.font(18, 700); c().fillStyle = "#98a2b3"; c().fillText(k.toUpperCase(), M + 24, yy + 3); P.font(20); c().fillStyle = "#344054"; P.lines(v, W - 2 * M - 230).forEach((ln) => { c().fillText(ln, M + 210, yy); yy += 29; }); yy += 6; });
    P.y += h + 14;
  });
  if (!(r.rows || []).length) P.text("No chats in this period.", { col: "#667085" });
  if (r.ai && r.ai.tips && r.ai.tips.length) { P.y += 8; P.text("💡 Tips", { sz: 28, wt: 800 }); r.ai.tips.forEach((t) => P.text("•  " + t, { sz: 21, col: "#344054", gap: 4 })); }
  /* page numbers */
  P.pages.forEach((cv, i) => { const x = cv.getContext("2d"); x.font = "500 16px system-ui,Arial"; x.fillStyle = "#98a2b3"; x.fillText("Crecapo · page " + (i + 1) + " of " + P.pages.length, M, H - 44); });
  const blob = jpegsToPdf(await Promise.all(P.pages.map(toJpeg)));
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = (fileName || "whatsapp-report").replace(/[^\w\- ]+/g, "").trim() + ".pdf"; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
