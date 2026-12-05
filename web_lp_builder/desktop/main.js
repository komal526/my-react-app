// Crecapo desktop app (Electron MAIN process): your Crecapo dashboard + WhatsApp as a side panel in the SAME window.
const { app, BaseWindow, WebContentsView, BrowserWindow, Menu, shell, dialog } = require('electron');
const path = require('path');
const { APP_URL } = require('./config');
const wa = require('./whatsapp');

const APP_ORIGIN = new URL(APP_URL).origin;
let win = null, view = null;

// small log file next to the app, so we can see why it closed (Windows hides Electron's console output)
const fs = require('fs');
const LOG = path.join(__dirname, 'crecapo-log.txt');
const log = (m) => { try { fs.appendFileSync(LOG, new Date().toISOString() + '  ' + m + '\n'); } catch { /* read-only folder */ } console.log(m); };
process.on('uncaughtException', (e) => { log('ERROR: ' + (e && e.stack || e)); try { dialog.showErrorBox('Crecapo could not start', String(e && e.message || e)); } catch { /* not ready */ } });
log('Crecapo starting (Electron ' + process.versions.electron + ')');

// one Crecapo window only — opening the app again brings the existing window forward
if (!app.requestSingleInstanceLock()) { log('Crecapo is already running — showing that window instead. (If you see no window, end "Electron" in Task Manager and start again.)'); app.quit(); }
app.on('second-instance', () => {
  if (!win) { createMain(); return; }
  if (win.isMinimized()) win.restore();
  if (!win.isVisible()) win.show();
  win.focus();
});

/* which Crecapo account is logged in (its email) — each account gets its own WhatsApp login on this computer */
async function appUser() {
  try { if (view) return (await view.webContents.executeJavaScript('(()=>{try{return JSON.parse(localStorage.getItem("lb_session")||"{}").email||""}catch(e){return ""}})()')) || 'default'; } catch { /* page not ready */ }
  return 'default';
}
const openWa = async (phone, text) => wa.openChat(await appUser(), phone, text);

const sameApp = (url) => { try { return new URL(url).origin === APP_ORIGIN; } catch { return false; } };
/* wa.me / api.whatsapp.com / web.whatsapp.com links → the WhatsApp panel */
function waTarget(url) {
  try {
    const u = new URL(url);
    if (!(u.hostname === 'wa.me' || wa.isWhatsAppUrl(url))) return null;
    const phone = (u.hostname === 'wa.me' ? u.pathname : u.searchParams.get('phone') || '').replace(/\D/g, '');
    return { phone, text: u.searchParams.get('text') || '' };
  } catch { return null; }
}

function createMain() {
  win = new BaseWindow({ width: 1440, height: 900, minWidth: 1000, minHeight: 640, show: false, backgroundColor: '#0f1238', title: 'Crecapo' });
  view = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true } });
  win.contentView.addChildView(view);
  wa.attach(win, view, appUser);
  view.webContents.loadURL(APP_URL);
  view.webContents.once('did-finish-load', () => { win.maximize(); win.show(); view.webContents.focus(); });
  setTimeout(() => { if (win && !win.isVisible()) { win.maximize(); win.show(); } }, 8000);
  view.webContents.on('page-title-updated', (_e, t) => win.setTitle(t || 'Crecapo'));

  // new tabs: Crecapo pages (previews, live sites) open in a new app window; WhatsApp links → the panel; anything else → your browser
  view.webContents.setWindowOpenHandler(({ url }) => {
    const t = waTarget(url);
    if (t) { openWa(t.phone, t.text); return { action: 'deny' }; }
    if (sameApp(url)) return { action: 'allow', overrideBrowserWindowOptions: { autoHideMenuBar: true, webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true } } };
    if (/^(https?:|mailto:|tel:)/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  view.webContents.on('will-navigate', (e, url) => {
    if (sameApp(url)) return;
    e.preventDefault();
    const t = waTarget(url);
    if (t) openWa(t.phone, t.text);
    else if (/^(https?:|mailto:|tel:)/i.test(url)) shell.openExternal(url);
  });
  view.webContents.on('did-fail-load', (_e, code, _desc, _url, isMain) => {
    if (isMain && code !== -3) view.webContents.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(`<body style="font-family:system-ui;background:#0f1238;color:#fff;display:grid;place-items:center;height:100vh;margin:0"><div style="text-align:center"><h2>Can't reach Crecapo</h2><p style="color:#c9cdf2">Check your internet connection.</p><button onclick="location.href='${APP_URL}'" style="height:44px;padding:0 22px;border:0;border-radius:12px;background:#f5b301;color:#121852;font-weight:800;cursor:pointer">Try again</button></div></body>`));
  });
  // closing Crecapo closes the whole app
  win.on('closed', () => { win = null; view = null; app.quit(); });
}

function buildMenu() {
  const wc = () => view && view.webContents;
  const tpl = [
    { label: 'Crecapo', submenu: [
      { label: 'Home', click: () => wc() && wc().loadURL(APP_URL) },
      { label: 'Reload', accelerator: 'CmdOrCtrl+R', click: () => wc() && wc().reload() },
      { label: 'Zoom in', accelerator: 'CmdOrCtrl+=', click: () => wc() && wc().setZoomLevel(wc().getZoomLevel() + 0.5) },
      { label: 'Zoom out', accelerator: 'CmdOrCtrl+-', click: () => wc() && wc().setZoomLevel(wc().getZoomLevel() - 0.5) },
      { label: 'Actual size', accelerator: 'CmdOrCtrl+0', click: () => wc() && wc().setZoomLevel(0) },
      { label: 'Full screen', accelerator: 'F11', click: () => win && win.setFullScreen(!win.isFullScreen()) },
      { type: 'separator' },
      { label: 'Developer tools', accelerator: 'CmdOrCtrl+Shift+I', click: () => wc() && wc().toggleDevTools() },
      { type: 'separator' }, { role: 'quit' },
    ] },
    { label: 'Edit', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
    { label: 'WhatsApp', submenu: [
      { label: 'Show / hide WhatsApp panel', accelerator: 'CmdOrCtrl+Shift+W', click: async () => wa.toggle(await appUser()) },
      { label: 'Log out of WhatsApp on this computer…', click: async () => {
        const r = await dialog.showMessageBox(win, { type: 'question', buttons: ['Log out', 'Cancel'], defaultId: 1, cancelId: 1, message: 'Log out of WhatsApp?', detail: 'Next time you open WhatsApp you will scan the QR code again (for example to link a different number).' });
        if (r.response === 0) { await wa.logout(await appUser()); dialog.showMessageBox(win, { message: 'Logged out of WhatsApp.' }); }
      } },
    ] },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(tpl));
}

app.whenReady().then(() => {
  buildMenu();
  createMain();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length && !win) createMain(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
