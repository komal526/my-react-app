// WhatsApp side panel (Electron MAIN process).
// WhatsApp Web is shown as a panel on the right side of the SAME Crecapo window (not a browser, not a popup).
// - One panel, reused for every chat. "Hide" only hides it, so you stay logged in.
// - Each Crecapo account gets its own private WhatsApp login, saved only on this computer (never sent to a server).
// - No auto-sending, no reading of chats: you type and send every message yourself (keeps your number safe).
const { app, WebContentsView, session, shell, ipcMain } = require('electron');
const path = require('path');
const crypto = require('crypto');
const { APP_URL } = require('./config');

const WA_ORIGIN = 'https://web.whatsapp.com';
const APP_ORIGIN = new URL(APP_URL).origin;
const BAR = 44;                       // height of the panel's top bar
const SIZES = [400, 480, 600, 760];   // panel widths (Narrower / Wider)

let host = null, appView = null;      // the Crecapo window + the view that shows Crecapo
let bar = null, wa = null;            // the panel's top bar + WhatsApp itself
let user = null, open = false, size = 1;
let dockRect = null;                  // v172: when the WhatsApp page is open in Crecapo, the browser sits exactly in its box
const prepared = new Set();

const partitionFor = (u) => 'persist:wa-' + crypto.createHash('sha256').update(String(u || 'default')).digest('hex').slice(0, 24);
const isWhatsAppUrl = (url) => { try { const h = new URL(url).hostname; return h === 'whatsapp.com' || h.endsWith('.whatsapp.com') || h === 'whatsapp.net' || h.endsWith('.whatsapp.net'); } catch { return false; } };
const isExternal = (url) => /^(https?:|mailto:|tel:)/i.test(url);

function prepareSession(partition) {
  const ses = session.fromPartition(partition);
  if (prepared.has(partition)) return ses;
  prepared.add(partition);
  // Electron's own Chromium identity, without the "Electron/x" and app-name parts (WhatsApp Web wants a normal Chrome)
  const ua = ses.getUserAgent().replace(/\sElectron\/[\d.]+/, '').replace(new RegExp('\\s' + app.getName().replace(/[^\w]/g, '\\$&') + '\\/[\\d.]+'), '');
  ses.setUserAgent(ua);
  // only what WhatsApp needs: notifications, copy/paste, microphone/camera for voice notes
  const ALLOWED = ['notifications', 'clipboard-read', 'clipboard-sanitized-write', 'media', 'fullscreen'];
  ses.setPermissionRequestHandler((_wc, p, cb) => cb(ALLOWED.includes(p)));
  ses.setPermissionCheckHandler((_wc, p) => ALLOWED.includes(p));
  return ses;
}

/* ---------- layout: Crecapo on the left, the panel on the right ---------- */
function layout() {
  if (!host || host.isDestroyed()) return;
  const [W, H] = host.getContentSize();
  if (open && dockRect) {
    const z = appView.webContents.getZoomFactor() || 1, r = { x: Math.round(dockRect.x * z), y: Math.round(dockRect.y * z), width: Math.round(dockRect.w * z), height: Math.round(dockRect.h * z) };
    appView.setBounds({ x: 0, y: 0, width: W, height: H });
    if (bar) bar.setBounds({ x: r.x, y: r.y, width: r.width, height: BAR });
    if (wa) wa.setBounds({ x: r.x, y: r.y + BAR, width: r.width, height: Math.max(0, r.height - BAR) });
    if (bar) bar.webContents.send('panel:mode', 'dock');
    return;
  }
  if (bar) bar.webContents.send('panel:mode', 'side');
  const pw = open ? Math.min(SIZES[size], Math.max(320, W - 640)) : 0;
  appView.setBounds({ x: 0, y: 0, width: W - pw, height: H });
  if (bar) bar.setBounds({ x: W - pw, y: 0, width: pw, height: BAR });
  if (wa) wa.setBounds({ x: W - pw, y: BAR, width: pw, height: Math.max(0, H - BAR) });
}
function show(on) {
  open = on;
  const cv = host.contentView;
  for (const v of [bar, wa]) { if (!v) continue; try { cv.removeChildView(v); } catch { /* not added */ } if (on) cv.addChildView(v); }
  layout();
  if (on && wa) wa.webContents.focus();
  if (appView) appView.webContents.send('wa:panel', on);
}

/* ---------- the panel's top bar (Hide · Wider · Narrower · Reload) ---------- */
const BAR_HTML = `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<style>*{box-sizing:border-box}html,body{margin:0;height:100%;overflow:hidden;user-select:none;font:600 13px Inter,Segoe UI,system-ui,sans-serif}
body{display:flex;align-items:center;gap:6px;padding:0 8px 0 12px;background:linear-gradient(90deg,#0f1238,#1a2170);color:#fff;border-left:3px solid #f5b301}
.t{display:flex;align-items:center;gap:8px;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.d{width:22px;height:22px;border-radius:50%;background:#25d366;display:grid;place-items:center;flex:none}
button{height:30px;min-width:30px;padding:0 9px;border-radius:9px;border:1px solid rgba(255,255,255,.22);background:rgba(255,255,255,.08);color:#fff;font:inherit;cursor:pointer}
button:hover{background:rgba(245,179,1,.25);border-color:#f5b301}.x{background:#f5b301;color:#121852;border-color:#f5b301;font-weight:800}
.u{flex:1;min-width:0;height:28px;display:flex;align-items:center;padding:0 12px;border-radius:999px;background:rgba(255,255,255,.12);font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
body.dock{border-left:0;border-radius:14px 14px 0 0}body.dock .side{display:none}.nav{min-width:30px;padding:0}</style></head>
<body><button class="nav" title="Back" onclick="api.do('back')">←</button><button class="nav" title="Forward" onclick="api.do('fwd')">→</button><div class="t"><span class="d"><svg width="13" height="13" viewBox="0 0 24 24" fill="#fff"><path d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.8 0-1.3.7-2 1-2.3.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.3 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.8 1.3 1.6 2.1 1.1 1 2 1.3 2.3 1.4.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.6-.1l2 1c.3.1.4.2.5.3.1.2.1.7-.1 1.3z"/></svg></span><span class="u">🔒 web.whatsapp.com</span></div>
<button class="side" title="Make the panel narrower" onclick="api.do('narrower')">⇥</button><button class="side" title="Make the panel wider" onclick="api.do('wider')">⇤</button>
<button title="Reload WhatsApp" onclick="api.do('reload')">⟳</button><button class="x" title="Hide (you stay logged in) — Ctrl+Shift+W" onclick="api.do('hide')">✕ Hide</button>
<script>api.onMode(function(m){document.body.className=m==='dock'?'dock':''})</script></body></html>`;

function makeBar() {
  bar = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'panel-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true } });
  bar.webContents.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(BAR_HTML));
  bar.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  bar.webContents.on('will-navigate', (e) => e.preventDefault());
}

function makeWa(u) {
  const partition = partitionFor(u);
  prepareSession(partition);
  wa = new WebContentsView({ webPreferences: { partition, contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true } });
  wa.setBackgroundColor('#f0f2f5');
  // links inside chats open in your normal browser
  wa.webContents.setWindowOpenHandler(({ url }) => { if (isExternal(url)) shell.openExternal(url); return { action: 'deny' }; });
  wa.webContents.on('will-navigate', (e, url) => { if (!isWhatsAppUrl(url)) { e.preventDefault(); if (isExternal(url)) shell.openExternal(url); } });
  user = u;
}
function dropWa() {
  if (!wa) return;
  try { host.contentView.removeChildView(wa); } catch { /* not added */ }
  try { wa.webContents.close(); } catch { /* already gone */ }
  wa = null;
}

/* ---------- what the rest of the app calls ---------- */
async function openChat(u, phone, text) {
  if (!host || host.isDestroyed()) return { ok: false, error: 'Window not ready' };
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits && (digits.length < 8 || digits.length > 15)) return { ok: false, error: 'This phone number is not valid. Save it with the country code, e.g. 91 98765 43210.' };
  if (wa && user !== u) dropWa();            // a different Crecapo account → that account's own WhatsApp
  if (!bar) makeBar();
  const fresh = !wa;
  if (fresh) makeWa(u);
  const url = digits ? `${WA_ORIGIN}/send?phone=${digits}${text ? '&text=' + encodeURIComponent(text) : ''}` : `${WA_ORIGIN}/`;
  if (digits || fresh) wa.webContents.loadURL(url).catch((err) => console.error('WhatsApp load error:', err.message));
  show(true);
  return { ok: true };
}
function toggle(u) { if (open) { show(false); return { ok: true, open: false }; } return openChat(u, '', ''); }
async function logout(u) {
  if (user === u) { dropWa(); show(false); }
  await session.fromPartition(partitionFor(u)).clearStorageData();
  return { ok: true };
}

/* v172: the WhatsApp page in Crecapo → the browser fills that page's box; leaving the page hides it again */
async function dock(u, rect) {
  if (!rect || !(rect.w > 50 && rect.h > 50)) return { ok: false };
  dockRect = { x: +rect.x || 0, y: +rect.y || 0, w: +rect.w, h: +rect.h };
  if (!open || !wa) return openChat(u, '', '');
  layout(); return { ok: true };
}
function undock() { if (!dockRect) return { ok: true }; dockRect = null; show(false); return { ok: true }; }

// only the Crecapo page itself may ask for WhatsApp (not some other site)
const fromApp = (e) => { try { return new URL(e.senderFrame.url).origin === APP_ORIGIN; } catch { return false; } };

function attach(win, view, getUser) {
  host = win; appView = view;
  win.on('resize', layout);
  win.on('maximize', layout); win.on('unmaximize', layout); win.on('enter-full-screen', layout); win.on('leave-full-screen', layout);
  layout();
  ipcMain.handle('wa:open', async (e, o = {}) => (fromApp(e) ? openChat(await getUser(), o.phone, o.text) : { ok: false, error: 'Not allowed' }));
  ipcMain.handle('wa:toggle', async (e) => (fromApp(e) ? toggle(await getUser()) : { ok: false, error: 'Not allowed' }));
  ipcMain.handle('wa:dock', async (e, r) => (fromApp(e) ? dock(await getUser(), r) : { ok: false }));
  ipcMain.handle('wa:undock', (e) => (fromApp(e) ? undock() : { ok: false }));
  ipcMain.handle('wa:logout', async (e) => (fromApp(e) ? logout(await getUser()) : { ok: false, error: 'Not allowed' }));
  // buttons on the panel's own top bar
  ipcMain.on('panel:do', (e, what) => {
    if (!bar || e.sender !== bar.webContents) return;
    if (what === 'hide') { if (dockRect && appView) appView.webContents.send('wa:panel', false); show(false); }
    else if (what === 'back' && wa && wa.webContents.navigationHistory.canGoBack()) wa.webContents.navigationHistory.goBack();
    else if (what === 'fwd' && wa && wa.webContents.navigationHistory.canGoForward()) wa.webContents.navigationHistory.goForward();
    else if (what === 'wider') { size = Math.min(SIZES.length - 1, size + 1); layout(); }
    else if (what === 'narrower') { size = Math.max(0, size - 1); layout(); }
    else if (what === 'reload' && wa) wa.webContents.reload();
  });
}

module.exports = { attach, openChat, toggle, logout, isWhatsAppUrl };
