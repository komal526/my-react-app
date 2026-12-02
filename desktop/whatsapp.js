// WhatsApp window manager (Electron MAIN process).
// - One WhatsApp Web window, reused for every chat. Closing it only hides it, so you stay logged in.
// - Each Crecapo account gets its own private WhatsApp session, saved only on this computer (never sent to any server).
// - No auto-sending, no reading of chats: you type and send every message yourself (keeps your number safe).
const { app, BrowserWindow, session, shell, ipcMain } = require('electron');
const crypto = require('crypto');
const { APP_URL } = require('./config');

const WA_ORIGIN = 'https://web.whatsapp.com';
const APP_ORIGIN = new URL(APP_URL).origin;
let win = null;
let currentUser = null;
const prepared = new Set();

const partitionFor = (userId) => 'persist:wa-' + crypto.createHash('sha256').update(String(userId || 'default')).digest('hex').slice(0, 24);
const isWhatsAppUrl = (url) => { try { const h = new URL(url).hostname; return h === 'whatsapp.com' || h.endsWith('.whatsapp.com') || h === 'whatsapp.net' || h.endsWith('.whatsapp.net'); } catch { return false; } };
const isExternal = (url) => /^https?:/i.test(url) || /^mailto:|^tel:/i.test(url);

function prepareSession(partition) {
  const ses = session.fromPartition(partition);
  if (prepared.has(partition)) return ses;
  prepared.add(partition);
  // Electron's own Chromium identity, without the "Electron/x" and app-name parts (WhatsApp Web wants a normal Chrome)
  const ua = ses.getUserAgent().replace(/\sElectron\/[\d.]+/, '').replace(new RegExp('\\s' + app.getName().replace(/[^\w]/g, '\\$&') + '\\/[\\d.]+'), '');
  ses.setUserAgent(ua);
  // only what WhatsApp needs: notifications, copy/paste, microphone/camera for voice notes and calls
  const ALLOWED = ['notifications', 'clipboard-read', 'clipboard-sanitized-write', 'media', 'fullscreen'];
  ses.setPermissionRequestHandler((_wc, permission, cb) => cb(ALLOWED.includes(permission)));
  ses.setPermissionCheckHandler((_wc, permission) => ALLOWED.includes(permission));
  return ses;
}

function createWindow(userId, parent) {
  const partition = partitionFor(userId);
  prepareSession(partition);
  const pb = parent && !parent.isDestroyed() ? parent.getBounds() : null;
  const w = new BrowserWindow({
    width: 1100, height: 780, minWidth: 760, minHeight: 560,
    x: pb ? Math.max(0, pb.x + pb.width - 1100 - 20) : undefined, y: pb ? pb.y + 40 : undefined,
    title: 'WhatsApp — Crecapo', autoHideMenuBar: true, show: false, backgroundColor: '#f0f2f5',
    webPreferences: { partition, contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true },
  });
  // the close button only hides the window — your WhatsApp login stays
  w.on('close', (e) => { if (!app.isQuitting) { e.preventDefault(); w.hide(); } });
  // links inside chats open in your normal browser
  w.webContents.setWindowOpenHandler(({ url }) => { if (isExternal(url)) shell.openExternal(url); return { action: 'deny' }; });
  w.webContents.on('will-navigate', (e, url) => { if (!isWhatsAppUrl(url)) { e.preventDefault(); if (isExternal(url)) shell.openExternal(url); } });
  w.on('page-title-updated', (e) => { e.preventDefault(); w.setTitle('WhatsApp — Crecapo'); });
  return w;
}

function destroyWindow() { if (win && !win.isDestroyed()) win.destroy(); win = null; }

async function openChat(userId, phone, text, parent) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits && (digits.length < 8 || digits.length > 15)) return { ok: false, error: 'This phone number is not valid. Save it with the country code, e.g. 91 98765 43210.' };
  // a different Crecapo account → that account's own WhatsApp
  if (win && !win.isDestroyed() && currentUser !== userId) destroyWindow();
  const fresh = !win || win.isDestroyed();
  if (fresh) win = createWindow(userId, parent);
  currentUser = userId;
  const url = digits ? `${WA_ORIGIN}/send?phone=${digits}${text ? '&text=' + encodeURIComponent(text) : ''}` : `${WA_ORIGIN}/`;
  // no number + window already open → just bring it to the front
  if (digits || fresh) win.loadURL(url).catch((err) => console.error('WhatsApp load error:', err.message));
  if (win.isMinimized()) win.restore();
  win.show(); win.focus();
  return { ok: true };
}

async function logout(userId) {
  if (currentUser === userId) destroyWindow();
  await session.fromPartition(partitionFor(userId)).clearStorageData();
  return { ok: true };
}

// only the Crecapo page itself may ask for WhatsApp (not some other site)
const fromApp = (e) => { try { return new URL(e.senderFrame.url).origin === APP_ORIGIN; } catch { return false; } };

function registerWhatsAppIpc(getMainWindow, getUser) {
  // the account is read from the Crecapo page itself, so links and buttons always use the same WhatsApp login
  ipcMain.handle('wa:open', async (e, o = {}) => (fromApp(e) ? openChat(await getUser(), o.phone, o.text, getMainWindow()) : { ok: false, error: 'Not allowed' }));
  ipcMain.handle('wa:logout', async (e) => (fromApp(e) ? logout(await getUser()) : { ok: false, error: 'Not allowed' }));
  app.on('before-quit', () => { app.isQuitting = true; });
}

module.exports = { openChat, logout, registerWhatsAppIpc, isWhatsAppUrl };
