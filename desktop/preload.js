const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('jarvisPC', {
  run: c => ipcRenderer.invoke('run', c),
  read: p => ipcRenderer.invoke('read', p),
  write: (p, t) => ipcRenderer.invoke('write', p, t),
  screen: () => ipcRenderer.invoke('screen'),
  ide: () => ipcRenderer.invoke('ide-open'),
  update: () => ipcRenderer.invoke('update'),
  start: t => ipcRenderer.invoke('agent-start', t),
  end: () => ipcRenderer.invoke('agent-end'),
  shot: () => ipcRenderer.invoke('agent-shot'),
  act: a => ipcRenderer.invoke('agent-act', a)
});
