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
async function updates() {
  autoUpdater.autoDownload=false;
  autoUpdater.autoInstallOnAppQuit=false;
  autoUpdater.allowPrerelease=false;
  autoUpdater.on('error',()=>status('Atualização indisponível. Você pode jogar offline.'));
  autoUpdater.on('update-not-available',()=>status('Jogo atualizado'));
  autoUpdater.on('download-progress',p=>status('Baixando atualização · '+Math.floor(p.percent)+'%'));
  autoUpdater.once('update-available',async info=>{
    if(playing||win.isDestroyed()) return;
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
  try {await autoUpdater.checkForUpdates();}
  catch {status('Sem conexão com o GitHub. Modo offline disponível.');}
}
async function host() {
  process.env.PORT='3000';
  server=require('../lan-server.js');
  if(!server.listening) await new Promise((resolve,reject)=>{
    server.once('error',reject);
    server.listen(3000,'0.0.0.0',()=>{server.off('error',reject);resolve();});
  });
  await win.loadURL('http://127.0.0.1:3000/');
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
    win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
    win.webContents.on('will-navigate',event=>event.preventDefault());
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
        await win.webContents.executeJavaScript("document.querySelector('.download-game').textContent='Versão "+app.getVersion()+"';document.querySelector('.download-game').disabled=true");
      } catch {
        playing=false;
        await dialog.showMessageBox(win,{message:'Não foi possível iniciar. Para hospedar, libere a porta 3000 ou jogue offline.'});
        await win.loadFile(launcher);
      }
    });
    await win.loadFile(launcher);
    win.webContents.send('version',app.getVersion());
    if(app.isPackaged) updates();
    else status('Ambiente de desenvolvimento');
  });
}
