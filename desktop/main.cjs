const {app,BrowserWindow,ipcMain,dialog}=require('electron');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {autoUpdater}=require('electron-updater');
const launcher=path.join(__dirname,'launcher.html');
const home=pathToFileURL(launcher).href;
const icon=path.join(__dirname,'icon.ico');
let win,server,updating=false,playing=false;
function status(text) {
  if(win&&!win.isDestroyed()&&!playing) win.webContents.send('status',text);
}
let checking=false,pending=null;
async function checkUpdates() {
  if(checking||updating||playing) return;
  if(!app.isPackaged) return status('Ambiente de desenvolvimento');
  checking=true;
  pending=null;
  status('Consultando atualizações…');
  try {await autoUpdater.checkForUpdates();}
  catch {status('Sem conexão com o GitHub. Modo offline disponível.');}
  finally {checking=false;}
}
function updates() {
  autoUpdater.autoDownload=false;
  autoUpdater.autoInstallOnAppQuit=false;
  autoUpdater.allowPrerelease=false;
  autoUpdater.on('error',()=>status('Atualização indisponível. Você pode jogar offline.'));
  autoUpdater.on('update-not-available',()=>status('Jogo atualizado'));
  autoUpdater.on('download-progress',p=>status('Baixando atualização · '+Math.floor(p.percent)+'%'));
  autoUpdater.on('update-available',async info=>{
    if(win.isDestroyed()||updating) return;
    if(playing) {
      pending=info.version;
      win.setTitle('Star Trek Empires · Atualização '+pending+' disponível no launcher');
      return;
    }
    updating=true;
    try {
      const choice=await dialog.showMessageBox(win,{type:'info',title:'Atualização disponível',
        message:'Star Trek Empires  '+app.getVersion()+' → '+info.version,
        detail:'Baixar a nova versão e reiniciar o cliente? Seus jogos salvos serão mantidos.',
        buttons:['Atualizar agora','Mais tarde'],cancelId:1});
      if(choice.response!==0) return status('Versão '+info.version+' disponível na próxima abertura');
      status('Preparando atualização…');
      await autoUpdater.downloadUpdate();
      autoUpdater.quitAndInstall(false,true);
    } catch {status('Falha na atualização. Tente novamente ao abrir o cliente.');}
    finally {updating=false;}
  });
}
async function host(target=win) {
  process.env.PORT='3000';
  server=require('../lan-server.js');
  if(!server.listening) await new Promise((resolve,reject)=>{
    server.once('error',reject);
    server.listen(3000,'0.0.0.0',()=>{server.off('error',reject);resolve();});
  });
  await target.loadURL('http://127.0.0.1:3000/');
}
function guard(window) {
  window.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  window.webContents.on('will-navigate',event=>event.preventDefault());
  window.webContents.on('will-prevent-unload',event=>{
    if(dialog.showMessageBoxSync(window,{message:'Fechar a partida? O progresso não salvo será perdido.',
      buttons:['Continuar jogando','Sair'],cancelId:0,defaultId:0})===1) event.preventDefault();
  });
}
function localInvite(raw) {
  const url=new URL(raw.includes('://')?raw:'http://'+raw);
  const [a,b]=url.hostname.split('.').map(Number);
  if(url.protocol!=='http:'||require('node:net').isIP(url.hostname)!==4||
    !(a===10||a===192&&b===168||a===172&&b>=16&&b<=31||a===127)||
    url.username||url.password||url.pathname!=='/') throw Error('Convite inválido');
  if(!url.port&&!raw.includes('://')) url.port='3000';
  return url.href;
}
async function launchMenu() {
  playing=false;
  await win.loadFile(launcher);
  win.webContents.send('version',app.getVersion());
  if(pending) status('Versão '+pending+' disponível. Clique em Verificar atualizações.');
  else checkUpdates();
}
if(!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance',()=>{if(win){win.restore();win.focus();}});
  app.on('window-all-closed',()=>{server?.close();app.quit();});
  app.whenReady().then(async()=>{
    app.setAppUserModelId('io.github.nycolasrc.startrekempires');
    win=new BrowserWindow({width:1280,height:800,minWidth:900,minHeight:600,icon,
      backgroundColor:'#080c16',autoHideMenuBar:true,
      webPreferences:{preload:path.join(__dirname,'preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false}});
    win.removeMenu();
    guard(win);
    const folder=path.join(app.getPath('downloads'),'Star Trek Empires');
    ipcMain.on('folder',event=>{
      if(event.senderFrame?.url!==home) return;
      require('node:fs').promises.mkdir(folder,{recursive:true})
        .then(()=>require('electron').shell.openPath(folder)).catch(()=>status('Pasta indisponível.'));
    });
    win.webContents.session.on('will-download',(event,item,source)=>{
      if(source!==win.webContents||!item.getFilename().endsWith('.json')) return;
      try {
        require('node:fs').mkdirSync(folder,{recursive:true});
        item.setSaveDialogOptions({defaultPath:path.join(folder,path.basename(item.getFilename()))});
      } catch { /* Keep the system download destination. */ }
    });
    const gameURL=pathToFileURL(path.join(__dirname,'../meridiano-estelar.html')).href;
    ipcMain.on('check',event=>{if(event.senderFrame?.url===home) checkUpdates();});
    ipcMain.on('menu',event=>{
      if(event.sender!==win.webContents||!playing) return;
      if(roomWindow&&!roomWindow.isDestroyed()) {
        roomWindow.focus();
        dialog.showMessageBox(roomWindow,{message:'Feche a janela LAN antes de voltar ao launcher.'});
        return;
      }
      if(server?.listening) {
        if(dialog.showMessageBoxSync(win,{message:'Encerrar o servidor LAN e voltar ao launcher?',buttons:['Cancelar','Encerrar'],cancelId:0})!==1) return;
        server.close();
      }
      launchMenu();
    });
    let roomWindow;
    ipcMain.handle('network',async(event,invite)=>{
      if(event.senderFrame?.url!==gameURL) return false;
      if(roomWindow&&!roomWindow.isDestroyed()){roomWindow.focus();return true;}
      try {
        const url=invite?localInvite(invite):null;
        roomWindow=new BrowserWindow({width:1200,height:760,parent:win,autoHideMenuBar:true,icon,
          webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false}});
        guard(roomWindow);
        roomWindow.on('closed',()=>{if(!url&&server?.listening) server.close();});
        if(url) await roomWindow.loadURL(url);
        else await host(roomWindow);
        if(!url||!new URL(url).searchParams.has('lan'))
          await roomWindow.webContents.executeJavaScript("document.querySelector('.hero-lan').click()");
        return true;
      } catch {roomWindow?.destroy();return false;}
    });
    win.webContents.on('before-input-event',(event,key)=>{
      if(key.key==='F11'&&key.type==='keyDown'&&!key.isAutoRepeat){
        event.preventDefault();
        win.setFullScreen(!win.isFullScreen());
      }
    });
    ipcMain.on('play',async(event,mode)=>{
      if(event.senderFrame?.url!==home||playing||updating) return;
      playing=true;
      try {
        if(mode==='lan') await host();
        else await win.loadFile(path.join(__dirname,'../meridiano-estelar.html'));
        win.webContents.send('version',app.getVersion());
        if(pending) win.setTitle('Star Trek Empires · Atualização '+pending+' disponível no launcher');
      } catch {
        playing=false;
        await dialog.showMessageBox(win,{message:'Não foi possível iniciar. Para hospedar, libere a porta 3000 ou jogue offline.'});
        await launchMenu();
      }
    });
    updates();
    await launchMenu();
  });
}
