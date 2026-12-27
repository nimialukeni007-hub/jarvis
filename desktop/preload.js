const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('jarvisPC', {
  run: c => ipcRenderer.invoke('run', c),
  read: p => ipcRenderer.invoke('read', p),
  write: (p, t) => ipcRenderer.invoke('write', p, t),
  screen: () => ipcRenderer.invoke('screen')
});
