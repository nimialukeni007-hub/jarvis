// Editor com terminal. Só a janela do editor pode usar estes canais.
const { BrowserWindow, ipcMain, dialog, shell } = require('electron');
const { spawn, execFile } = require('child_process');
const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const WIN = process.platform === 'win32';
let ide = null, cwd = os.homedir(), child = null;
const send = (c, v) => ide && !ide.isDestroyed() && ide.webContents.send(c, v);
const out = t => send('ide-out', String(t));
const mine = f => (e, ...a) => { if (!ide || e.sender !== ide.webContents) throw new Error('não autorizado'); return f(...a); };
const handle = (n, f) => ipcMain.handle(n, mine(f));

function open() {
  if (ide && !ide.isDestroyed()) return ide.focus();
  ide = new BrowserWindow({ width: 1200, height: 800, backgroundColor: '#1e1e1e', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'ide-preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true } });
  ide.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  ide.webContents.on('will-navigate', e => e.preventDefault());
  ide.on('closed', () => { stop(); ide = null; });
  ide.loadFile(path.join(__dirname, 'ide.html'));
}
function stop() {
  if (!child) return;
  if (WIN) execFile('taskkill', ['/pid', String(child.pid), '/t', '/f'], () => {});
  else try { process.kill(-child.pid, 'SIGKILL'); } catch {}
}
function start(cmd, args) {
  return new Promise(res => {
    const p = child = spawn(cmd, args, { cwd, detached: !WIN, windowsHide: true, env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
    p.stdout.on('data', out); p.stderr.on('data', out);
    p.on('error', e => { out(e.code === 'ENOENT' ? cmd + ' não está instalado neste computador (ou não está no PATH).\n' : e.message + '\n'); });
    p.on('close', code => { if (child === p) child = null; res(code); });
  });
}
async function terminal(line) {
  if (child) return child.stdin.write(line + '\n');   // responde a input() / scanf
  const cd = line.match(/^\s*cd(?:\s+(.*))?$/);
  if (cd) {
    const to = path.resolve(cwd, (cd[1] || os.homedir()).trim().replace(/^["']|["']$/g, '').replace(/^~/, os.homedir()));
    try { if (!(await fs.stat(to)).isDirectory()) throw 0; cwd = to; } catch { out('Pasta não encontrada.\n'); }
  } else await start(WIN ? 'powershell.exe' : 'bash', WIN ? ['-NoProfile', '-Command', '[Console]::OutputEncoding=[Text.Encoding]::UTF8; ' + line] : ['-c', line]);
  send('ide-end', cwd);
}
async function run(file) {
  if (child) return out('Já há um programa a correr. Carrega em Parar.\n');
  const ext = path.extname(file).toLowerCase(), exe = path.join(os.tmpdir(), 'jarvis-' + Date.now() + (WIN ? '.exe' : ''));
  cwd = path.dirname(file);
  const direct = { '.py': [WIN ? 'python' : 'python3', ['-u', file]], '.js': ['node', [file]], '.java': ['java', [file]] }[ext];
  let code;
  if (direct) code = await start(...direct);
  else if (ext === '.c' || ext === '.cpp') {
    code = await start(ext === '.c' ? 'gcc' : 'g++', [file, '-o', exe]);
    if (code === 0) code = await start(exe, []);
    fs.rm(exe, { force: true }).catch(() => {});
  } else return out('Só corro .py, .js, .java, .c e .cpp.\n');
  out('\n[terminou com código ' + code + ']\n'); send('ide-end', cwd);
}
const list = async () => (await fs.readdir(cwd, { withFileTypes: true })).filter(d => !d.name.startsWith('.'))
  .map(d => ({ name: d.name, dir: d.isDirectory() })).sort((a, b) => b.dir - a.dir || a.name.localeCompare(b.name)).slice(0, 500);

ipcMain.handle('ide-open', () => open());
handle('ide-cwd', () => cwd);
handle('ide-list', list);
handle('ide-enter', async name => { cwd = path.resolve(cwd, String(name)); return cwd; });
handle('ide-folder', async () => { const r = await dialog.showOpenDialog(ide, { properties: ['openDirectory'] }); if (!r.canceled) cwd = r.filePaths[0]; return cwd; });
handle('ide-read', async name => { const f = path.resolve(cwd, String(name)); if ((await fs.stat(f)).size > 1e6) throw new Error('ficheiro demasiado grande'); return { file: f, text: await fs.readFile(f, 'utf8') }; });
handle('ide-save', async (file, text) => {
  let f = file;
  if (!f) { const r = await dialog.showSaveDialog(ide, { defaultPath: path.join(cwd, 'programa.py') }); if (r.canceled) return null; f = r.filePath; }
  await fs.writeFile(f, String(text)); return f;
});
handle('ide-run', f => run(String(f)));
handle('ide-term', l => terminal(String(l)));
handle('ide-stop', () => stop());
