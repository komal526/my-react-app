// Runs inside the Crecapo window only. It gives the web app ONE small, safe door: "open WhatsApp for this number".
// Nothing else from the computer is exposed to the website.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('waBridge', {
  isDesktop: true,
  openWhatsApp: (userId, phone, text) => ipcRenderer.invoke('wa:open', { userId: String(userId || ''), phone: String(phone || ''), text: String(text || '') }),
  logoutWhatsApp: (userId) => ipcRenderer.invoke('wa:logout', { userId: String(userId || '') }),
});
