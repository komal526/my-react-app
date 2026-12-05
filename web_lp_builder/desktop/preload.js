// Runs inside the Crecapo page only. It gives the web app a few small, safe doors for the WhatsApp panel.
// Nothing else from the computer is exposed to the website.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('waBridge', {
  isDesktop: true,
  docked: true,
  openWhatsApp: (_userId, phone, text) => ipcRenderer.invoke('wa:open', { phone: String(phone || ''), text: String(text || '') }),
  dock: (r) => ipcRenderer.invoke('wa:dock', { x: +r.x, y: +r.y, w: +r.w, h: +r.h }),
  undock: () => ipcRenderer.invoke('wa:undock'),
  togglePanel: () => ipcRenderer.invoke('wa:toggle'),
  logoutWhatsApp: () => ipcRenderer.invoke('wa:logout'),
  onPanel: (cb) => { const f = (_e, on) => cb(!!on); ipcRenderer.on('wa:panel', f); return () => ipcRenderer.removeListener('wa:panel', f); },
});
