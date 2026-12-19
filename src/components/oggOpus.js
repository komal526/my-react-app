// v272 — turn a browser recording (WebM with Opus sound, what Chrome / Edge record) into an Ogg Opus file,
// the voice-note format WhatsApp accepts. No server tool (ffmpeg) needed: the sound itself is not changed,
// only the "box" around it. Returns null if the file can't be read (then the server tries ffmpeg).

const MASTER = new Set([0x18538067, 0x1654ae6b, 0xae, 0x1f43b675, 0xa0]);   /* Segment, Tracks, TrackEntry, Cluster, BlockGroup */

function vint(b, p, keepMarker) {
  const first = b[p]; if (first === undefined) return null;
  let len = 1, mask = 0x80; while (len <= 8 && !(first & mask)) { len++; mask >>= 1; }
  if (len > 8) return null;
  let v = keepMarker ? first : first & (mask - 1), unknown = (first & (mask - 1)) === mask - 1;
  for (let i = 1; i < len; i++) { v = v * 256 + b[p + i]; if (b[p + i] !== 0xff) unknown = false; }
  return { v, len, unknown };
}

/* read the Opus packets (and the OpusHead) out of a WebM file */
export function webmOpusPackets(buf) {
  const b = new Uint8Array(buf); let p = 0, head = null, isOpus = false; const pk = [];
  while (p < b.length) {
    const id = vint(b, p, true); if (!id) break; p += id.len;
    const sz = vint(b, p, false); if (!sz) break; p += sz.len;
    if (MASTER.has(id.v)) continue;   /* go inside (also works when the size is "unknown", as Chrome writes it) */
    const size = sz.unknown ? 0 : sz.v; const end = Math.min(b.length, p + size);
    if (id.v === 0x86) isOpus = new TextDecoder().decode(b.subarray(p, end)).indexOf("OPUS") >= 0;
    else if (id.v === 0x63a2) head = b.slice(p, end);
    else if (id.v === 0xa3 || id.v === 0xa1) {   /* SimpleBlock / Block: track · time · flags · data */
      const tn = vint(b, p, false); if (tn) { const q = p + tn.len + 3, flags = b[p + tn.len + 2]; if (!(flags & 0x06) && q < end) pk.push(b.slice(q, end)); }
    }
    p = end;
  }
  return isOpus && pk.length ? { head, packets: pk } : null;
}

const CRC = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let r = i << 24; for (let j = 0; j < 8; j++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1; t[i] = r >>> 0; } return t; })();
const crc32 = (d) => { let c = 0; for (let i = 0; i < d.length; i++) c = ((c << 8) ^ CRC[((c >>> 24) ^ d[i]) & 0xff]) >>> 0; return c >>> 0; };

/* how many 48 kHz samples one Opus packet holds (from its first byte) */
function samples(pkt) {
  if (!pkt.length) return 0; const toc = pkt[0], cfg = toc >> 3, c = toc & 3;
  const ms = cfg < 12 ? [10, 20, 40, 60][cfg & 3] : cfg < 16 ? [10, 20][cfg & 1] : [2.5, 5, 10, 20][cfg & 3];
  const n = c === 0 ? 1 : c === 3 ? (pkt[1] || 0) & 0x3f : 2;
  return Math.round(n * ms * 48);
}

function page(serial, seq, granule, flags, packets) {
  const segs = []; packets.forEach((d) => { let l = d.length; while (l >= 255) { segs.push(255); l -= 255; } segs.push(l); });
  const body = packets.reduce((n, d) => n + d.length, 0), out = new Uint8Array(27 + segs.length + body), v = new DataView(out.buffer);
  out.set([0x4f, 0x67, 0x67, 0x53], 0); out[4] = 0; out[5] = flags;
  v.setUint32(6, granule % 0x100000000, true); v.setUint32(10, Math.floor(granule / 0x100000000), true);
  v.setUint32(14, serial, true); v.setUint32(18, seq, true); v.setUint32(22, 0, true); out[26] = segs.length; out.set(segs, 27);
  let o = 27 + segs.length; packets.forEach((d) => { out.set(d, o); o += d.length; });
  v.setUint32(22, crc32(out), true); return out;
}

/* WebM (Opus) → Ogg Opus Blob, or null */
export function webmToOgg(buf) {
  const r = webmOpusPackets(buf); if (!r) return null;
  let head = r.head && r.head.length >= 19 && new TextDecoder().decode(r.head.subarray(0, 8)) === "OpusHead" ? r.head : null;
  if (!head) { head = new Uint8Array(19); head.set(new TextEncoder().encode("OpusHead")); const v = new DataView(head.buffer); head[8] = 1; head[9] = 1; v.setUint16(10, 3840, true); v.setUint32(12, 48000, true); }
  const vendor = new TextEncoder().encode("Crecapo"), tags = new Uint8Array(8 + 4 + vendor.length + 4), tv = new DataView(tags.buffer);
  tags.set(new TextEncoder().encode("OpusTags")); tv.setUint32(8, vendor.length, true); tags.set(vendor, 12); tv.setUint32(12 + vendor.length, 0, true);
  const serial = (Math.random() * 0xffffffff) >>> 0, pages = [page(serial, 0, 0, 0x02, [head]), page(serial, 1, 0, 0, [tags])];
  let seq = 2, gran = 0, cur = [], segN = 0;
  const flush = (last) => { if (!cur.length) return; pages.push(page(serial, seq++, gran, last ? 0x04 : 0, cur)); cur = []; segN = 0; };
  r.packets.forEach((d, i) => { const ns = Math.floor(d.length / 255) + 1; if (segN + ns > 255) flush(false); cur.push(d); segN += ns; gran += samples(d); if (i === r.packets.length - 1) flush(true); });
  return new Blob(pages, { type: "audio/ogg" });
}
