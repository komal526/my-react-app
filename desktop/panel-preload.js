// Runs only in the small top bar of the WhatsApp panel: its buttons (Hide, Wider, Narrower, Reload).
const { contextBridge, ipcRenderer } = require('electron');
const OK = ['hide', 'wider', 'narrower', 'reload'];
contextBridge.exposeInMainWorld('api', { do: (what) => { if (OK.includes(what)) ipcRenderer.send('panel:do', what); } });
