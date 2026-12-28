const { contextBridge, ipcRenderer } = require('electron');
const call = n => (...a) => ipcRenderer.invoke('ide-' + n, ...a);
contextBridge.exposeInMainWorld('ide', {
  cwd: call('cwd'), list: call('list'), enter: call('enter'), folder: call('folder'), read: call('read'),
  save: call('save'), run: call('run'), term: call('term'), stop: call('stop'), live: call('live'),
  onOut: f => ipcRenderer.on('ide-out', (_, t) => f(t)),
  onEnd: f => ipcRenderer.on('ide-end', (_, c) => f(c))
});
