// Crecapo desktop app (Electron MAIN process): your Crecapo dashboard in its own window + a built-in WhatsApp window.
const { app, BrowserWindow, Menu, shell, dialog } = require('electron');
const path = require('path');
const { APP_URL } = require('./config');
const { registerWhatsAppIpc, openChat, logout, isWhatsAppUrl } = require('./whatsapp');

const APP_ORIGIN = new URL(APP_URL).origin;
let main = null;
/* which Crecapo account is logged in (its email) — each account gets its own WhatsApp login on this computer */
async function appUser() {
  try { if (main && !main.isDestroyed()) return (await main.webContents.executeJavaScript('(()=>{try{return JSON.parse(localStorage.getItem("lb_session")||"{}").email||""}catch(e){return ""}})()')) || 'default'; } catch { /* page not ready */ }
  return 'default';
}
const openWa = async (phone, text) => openChat(await appUser(), phone, text, main);

// one Crecapo window only — opening the app again brings the existing window forward
if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { if (main) { if (main.isMinimized()) main.restore(); main.focus(); } });

const sameApp = (url) => { try { return new URL(url).origin === APP_ORIGIN; } catch { return false; } };
/* wa.me / api.whatsapp.com / web.whatsapp.com links → the built-in WhatsApp window */
function waTarget(url) {
  try {
    const u = new URL(url);
    if (!(u.hostname === 'wa.me' || isWhatsAppUrl(url))) return null;
    const phone = (u.hostname === 'wa.me' ? u.pathname : u.searchParams.get('phone') || '').replace(/\D/g, '');
    return { phone, text: u.searchParams.get('text') || '' };
  } catch { return null; }
}

function createMain() {
  main = new BrowserWindow({
    width: 1440, height: 900, minWidth: 1000, minHeight: 640, show: false, backgroundColor: '#0f1238', title: 'Crecapo',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true },
  });
  main.once('ready-to-show', () => { main.maximize(); main.show(); });
  main.loadURL(APP_URL);

  // new tabs: Crecapo pages (previews, live sites) open in a new app window; WhatsApp links go to the WhatsApp window; anything else → your browser
  main.webContents.setWindowOpenHandler(({ url }) => {
    const wa = waTarget(url);
    if (wa) { openWa(wa.phone, wa.text); return { action: 'deny' }; }
    if (sameApp(url)) return { action: 'allow', overrideBrowserWindowOptions: { autoHideMenuBar: true, webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true } } };
    if (/^https?:|^mailto:|^tel:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  main.webContents.on('will-navigate', (e, url) => {
    if (sameApp(url)) return;
    e.preventDefault();
    const wa = waTarget(url);
    if (wa) openWa(wa.phone, wa.text);
    else if (/^https?:|^mailto:|^tel:/i.test(url)) shell.openExternal(url);
  });
  main.webContents.on('did-fail-load', (_e, code, desc, url, isMain) => {
    if (isMain && code !== -3) main.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(`<body style="font-family:system-ui;background:#0f1238;color:#fff;display:grid;place-items:center;height:100vh;margin:0"><div style="text-align:center"><h2>Can't reach Crecapo</h2><p style="color:#c9cdf2">Check your internet connection.</p><button onclick="location.href='${APP_URL}'" style="height:44px;padding:0 22px;border:0;border-radius:12px;background:#f5b301;color:#121852;font-weight:800;cursor:pointer">Try again</button></div></body>`));
  });
  // closing Crecapo closes the whole app (also the hidden WhatsApp window)
  main.on('closed', () => { main = null; app.quit(); });
}

function buildMenu() {
  const tpl = [
    { label: 'Crecapo', submenu: [
      { label: 'Home', click: () => main && main.loadURL(APP_URL) },
      { role: 'reload' }, { role: 'forceReload' }, { type: 'separator' },
      { role: 'zoomIn' }, { role: 'zoomOut' }, { role: 'resetZoom' }, { role: 'togglefullscreen' }, { type: 'separator' },
      { role: 'toggleDevTools' }, { type: 'separator' }, { role: 'quit' },
    ] },
    { label: 'Edit', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
    { label: 'WhatsApp', submenu: [
      { label: 'Open WhatsApp', accelerator: 'CmdOrCtrl+Shift+W', click: () => openWa('', '') },
      { label: 'Log out of WhatsApp on this computer…', click: async () => {
        const r = await dialog.showMessageBox(main, { type: 'question', buttons: ['Log out', 'Cancel'], defaultId: 1, cancelId: 1, message: 'Log out of WhatsApp?', detail: 'Next time you open WhatsApp you will scan the QR code again (for example to link a different number).' });
        if (r.response === 0) { await logout(await appUser()); dialog.showMessageBox(main, { message: 'Logged out of WhatsApp.' }); }
      } },
    ] },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(tpl));
}

app.whenReady().then(() => {
  registerWhatsAppIpc(() => main, appUser);
  buildMenu();
  createMain();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createMain(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
