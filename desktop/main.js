const { app, BrowserWindow, ipcMain, dialog, shell, desktopCapturer, screen, session } = require('electron');
const { execFile } = require('child_process');
const fs = require('fs/promises');
const path = require('path');
let win;
const home = app.getPath('home');
const full = p => path.resolve(home, p);
// Toda a ação no computador é confirmada pelo utilizador numa janela do sistema.
async function ok(title, detail) {
  const r = await dialog.showMessageBox(win, { type: 'warning', message: title, detail: detail.slice(0, 3000), buttons: ['Cancelar', 'Permitir'], defaultId: 0, cancelId: 0 });
  return r.response === 1;
}
const NO = 'O utilizador cancelou.';
ipcMain.handle('run', async (_, cmd) => {
  if (cmd.length > 2800 || cmd.split('\n').length > 30) return 'Comando demasiado longo para mostrar por inteiro. Divide-o.';
  if (!await ok('O Jarvis quer executar este comando', cmd)) return NO;
  return new Promise(res => execFile('powershell.exe', ['-NoProfile', '-Command', cmd], { cwd: home, timeout: 60000, maxBuffer: 1e6 },
    (e, out, err) => res((String(out) + String(err) || (e ? e.message : 'feito')).slice(0, 8000))));
});
ipcMain.handle('read', async (_, p) => {
  if (!await ok('O Jarvis quer ler este ficheiro (o texto é enviado à IA)', full(p))) return NO;
  try { return (await fs.readFile(full(p), 'utf8')).slice(0, 12000); } catch (e) { return e.message; }
});
ipcMain.handle('write', async (_, p, text) => {
  // nunca se aprova texto que não se vê: se for longo, abre-se por inteiro no editor de texto
  if (text.length > 2800 || text.split('\n').length > 30) {
    const preview = path.join(await fs.mkdtemp(path.join(app.getPath('temp'), 'jarvis-')), 'rever.txt');
    await fs.writeFile(preview, text);
    if (await shell.openPath(preview)) return 'Não consegui mostrar o conteúdo; nada foi gravado.';
    if (!await ok('O Jarvis quer gravar ' + full(p), 'O conteúdo completo foi aberto no editor de texto. Revê-o antes de permitir.')) return NO;
  } else if (!await ok('O Jarvis quer gravar ' + full(p), text)) return NO;
  try { await fs.writeFile(full(p), text); return 'Gravado em ' + full(p); } catch (e) { return e.message; }
});
ipcMain.handle('screen', async () => {
  if (!await ok('O Jarvis quer ver o teu ecrã', 'A imagem é enviada à IA.')) return null;
  const { width, height } = screen.getPrimaryDisplay().size;
  const [s] = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width, height } });
  return s.thumbnail.resize({ width: Math.min(1600, width) }).toJPEG(80).toString('base64');
});
app.whenReady().then(() => {
  // só a própria app pode usar microfone e câmara
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb, det) => cb(['media', 'screen-wake-lock', 'clipboard-sanitized-write'].includes(perm) && det.requestingUrl.startsWith('file://')));
  // a NVIDIA não envia CORS: dentro da app acrescentamo-lo
  session.defaultSession.webRequest.onHeadersReceived({ urls: ['https://integrate.api.nvidia.com/*'] }, (d, cb) => {
    const h = Object.fromEntries(Object.entries(d.responseHeaders).filter(([k]) => !/^access-control-/i.test(k)));
    h['access-control-allow-origin'] = ['*'];
    h['access-control-allow-headers'] = ['authorization,content-type'];
    cb({ responseHeaders: h, statusLine: d.method === 'OPTIONS' ? 'HTTP/1.1 200 OK' : d.statusLine });
  });
  win = new BrowserWindow({ width: 1000, height: 800, backgroundColor: '#03060c', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true } });
  const external = url => { if (/^(https?|mailto|tel):/i.test(url)) shell.openExternal(url); };
  win.webContents.setWindowOpenHandler(({ url }) => { external(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { e.preventDefault(); external(url); });
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
});
app.on('window-all-closed', () => app.quit());
