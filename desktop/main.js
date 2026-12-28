const { app, BrowserWindow, ipcMain, dialog, shell, desktopCapturer, screen, session, globalShortcut } = require('electron');
const { execFile } = require('child_process');
const fs = require('fs/promises');
const path = require('path');
let win;
require('./ide');
const home = app.getPath('home');
const full = p => path.resolve(home, p);
const crypto = require('crypto');
// Toda a ação no computador é confirmada pelo utilizador numa janela do sistema.
async function ok(title, detail) {
  const opts = { type: 'warning', title: 'Jarvis', message: title, detail: detail.slice(0, 3000), buttons: ['Cancelar', 'Permitir'], defaultId: 0, cancelId: 0 };
  const r = await (win.isMinimized() ? dialog.showMessageBox(opts) : dialog.showMessageBox(win, opts));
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
let agent=false;
const PS=`Add-Type -AssemblyName System.Windows.Forms;Add-Type 'using System;using System.Runtime.InteropServices;public class U{[DllImport("user32.dll")]public static extern bool SetProcessDPIAware();[DllImport("user32.dll")]public static extern bool SetCursorPos(int x,int y);[DllImport("user32.dll")]public static extern void mouse_event(uint f,int x,int y,int d,int e);}';[void][U]::SetProcessDPIAware();$a=$env:JV|ConvertFrom-Json
if($null -ne $a.x){$b=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds;$p=[System.Windows.Forms.Cursor]::Position;$x=$a.x*$b.Width/1000;$y=$a.y*$b.Height/1000;1..25|%{[void][U]::SetCursorPos($p.X+($x-$p.X)*$_/25,$p.Y+($y-$p.Y)*$_/25);Start-Sleep -m 12}}
function c($d,$u){[U]::mouse_event($d,0,0,0,0);[U]::mouse_event($u,0,0,0,0)}
switch($a.a){'click'{c 2 4}'double'{c 2 4;c 2 4}'right'{c 8 16}'scroll'{[U]::mouse_event(2048,0,0,$(if($a.text -eq 'up'){480}else{-480}),0)}'type'{Set-Clipboard -Value $a.text;[System.Windows.Forms.SendKeys]::SendWait('^v')}'key'{[System.Windows.Forms.SendKeys]::SendWait($a.k)}}`;
const KEYS={enter:'{ENTER}',tab:'{TAB}',esc:'{ESC}',backspace:'{BACKSPACE}',up:'{UP}',down:'{DOWN}','ctrl+l':'^l','ctrl+t':'^t','ctrl+w':'^w','ctrl+a':'^a','alt+tab':'%{TAB}'};
const ps=(cmd,env)=>new Promise(r=>execFile('powershell.exe',['-NoProfile','-STA','-EncodedCommand',Buffer.from("$ProgressPreference='SilentlyContinue';$ErrorActionPreference='Stop';"+cmd,'utf16le').toString('base64')],{env:{...process.env,...env},timeout:20000},(e,o,err)=>r(e?String(err||e.message).slice(0,300):'ok')));
ipcMain.handle('agent-start',async(_,task)=>{task=String(task);if(task.length>2800)return false;
  if(!await ok('O Jarvis quer controlar o rato e o teclado (Ctrl+Shift+X para parar)',task+'\n\nImagens do teu ecrã serão enviadas à IA.'))return false;
  // sem tecla de emergência não há controlo
  if(!globalShortcut.register('Control+Shift+X',()=>{agent=false}))return false;agent=true;win.minimize();return true});
ipcMain.handle('agent-end',()=>{agent=false;globalShortcut.unregisterAll();win.restore()});
ipcMain.handle('agent-shot',async()=>{if(!agent)return null;const[s]=await desktopCapturer.getSources({types:['screen'],thumbnailSize:{width:1400,height:900}});return s.thumbnail.toJPEG(75).toString('base64')});
ipcMain.handle('agent-act',async(_,a)=>{if(!agent)return 'parado';
  // quem decide o que precisa de autorização é a app, não a IA: o que está no ecrã pode tentar enganá-la
  if(!a||!['click','double','right','type','key','scroll','open'].includes(a.a))return 'ação não permitida';
  const text=String(a.text??''),num=v=>v==null?null:Math.max(0,Math.min(1000,Number(v)||0));
  a={a:a.a,text,x:num(a.x),y:num(a.y),risky:!!a.risky};
  if(a.a==='type'&&(text.length>500||/[\r\n]/.test(text)))return 'texto demasiado longo ou com várias linhas';
  if((a.risky||a.a==='type'||a.a==='open')&&!await ok('Permitir esta ação?',({type:'Escrever: ',open:'Abrir: '}[a.a]||a.a+' ')+text))return NO;
  if(!agent)return 'parado';
  if(a.a==='open'){if(/^https:\/\//i.test(a.text))await shell.openExternal(a.text);else if(a.text==='chrome')return ps('Start-Process chrome');else return 'só https ou chrome';return 'ok'}
  if(a.a==='key'&&!KEYS[a.text])return 'tecla não permitida';
  return ps(PS,{JV:JSON.stringify({...a,k:KEYS[a.text]})})});
async function update(manual){
  const say=m=>manual?dialog.showMessageBox(win,{message:m}):null;
  try{
    const r=await fetch('https://api.github.com/repos/nimialukeni007-hub/jarvis/releases/latest');if(!r.ok)throw new Error('GitHub '+r.status);
    const j=await r.json(),v=j.tag_name.slice(1),f=j.assets.find(a=>a.name==='Jarvis-Windows.exe');
    if(!f||v.localeCompare(app.getVersion(),undefined,{numeric:true})<=0)return say('Já tens a versão mais recente ('+app.getVersion()+').');
    const q=await dialog.showMessageBox(win,{message:'Há uma atualização ('+v+'). Atualizar agora?',buttons:['Depois','Atualizar'],defaultId:1,cancelId:0});
    if(q.response!==1)return;
    const d=await fetch(f.browser_download_url);if(!d.ok)throw new Error('download '+d.status);
    const bin=Buffer.from(await d.arrayBuffer());
    if(f.digest!=='sha256:'+crypto.createHash('sha256').update(bin).digest('hex'))throw new Error('o ficheiro não passou na verificação');
    const exe=path.join(await fs.mkdtemp(path.join(app.getPath('temp'),'jarvis-up-')),'Jarvis-'+v+'.exe');await fs.writeFile(exe,bin);
    const err=await shell.openPath(exe);if(err)throw new Error(err);app.quit();
  }catch(e){return say('Não consegui atualizar: '+e.message)}
}
ipcMain.handle('update',()=>update(true));
app.whenReady().then(() => {
  setTimeout(()=>update(false),5000);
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
