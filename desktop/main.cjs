const {app,BrowserWindow,ipcMain}=require('electron');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {autoUpdater}=require('electron-updater');
let launcher=path.join(__dirname,'launcher.html');
let home=pathToFileURL(launcher).href;
const icon=path.join(__dirname,'icon.ico');
let win,server,updating=false,playing=false;
function status(text) {
  if(win&&!win.isDestroyed()&&!playing) win.webContents.send('status',text);
}
const content=require('./content.cjs');
const fs=require('node:fs');
const builtin=path.resolve(__dirname,'..');
const userFile=name=>path.join(app.getPath('userData'),name);
function diagnostic(stage,error) {
  try {
    const log=userFile('startup.log');
    if(fs.existsSync(log)&&fs.statSync(log).size>512000) fs.renameSync(log,log+'.old');
    fs.appendFileSync(log,new Date().toISOString()+' '+stage+' '+(error?.stack||'')+'\n');
  } catch {}
}
async function suspend(save) {
  const file=userFile('continue.json');
  if(save===null) await fs.promises.rm(file,{force:true});
  else {
    await fs.promises.writeFile(file+'.tmp',save,{mode:0o600});
    await fs.promises.rename(file+'.tmp',file);
  }
  suspendedMatch=save;
}
function watchRestart() {
  if(process.platform!=='win32'||!app.isPackaged) return;
  const flag=userFile('restart.pending');
  fs.writeFileSync(flag,String(Date.now()));
  // One bounded retry if NSIS exits without delivering a ready window.
  const script=`
    Wait-Process -Id $env:STE_PID -Timeout 45 -ErrorAction SilentlyContinue
    if (Get-Process -Id $env:STE_PID -ErrorAction SilentlyContinue) {exit}
    for ($i=0;$i -lt 60;$i++) {
      Start-Sleep -Seconds 2
      if (!(Test-Path -LiteralPath $env:STE_FLAG)) {exit}
      if ($i -ge 19 -and (Test-Path -LiteralPath $env:STE_EXE)) {
        if (Get-Process -Name 'Star Trek Empires' -ErrorAction SilentlyContinue) {exit}
        Start-Process -FilePath $env:STE_EXE -ArgumentList '--recover-menu'
        exit
      }
    }`;
  const helper=require('node:child_process').spawn(path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe'),
    ['-NoProfile','-NonInteractive','-Command',script],{windowsHide:true,detached:true,stdio:'ignore',
    cwd:app.getPath('temp'),env:{...process.env,STE_PID:String(process.pid),STE_EXE:process.execPath,STE_FLAG:flag}});
  helper.on('error',e=>diagnostic('watchdog',e));
  helper.unref();
}
let checkEpoch=0,checkRequest,suspendedMatch;
function stopCheck() {
  checkEpoch++;
  checkRequest?.abort();
  checkRequest=null;
  checking=false;
}
let library,current,base,checking=false,pending,controller,installing=false;
function send(data) {
  if(!playing&&win&&!win.isDestroyed()) win.webContents.send('update',data);
}
let latest;
function showCount() {
  if(latest) send({state:'badge',count:content.updateCount(current.m.version,latest)});
}
async function readRelease(signal) {
  const response=await fetch(content.origin+'latest/download/game.json',{signal});
  if(!response.ok) throw Error('Sem conexão');
  const envelope=await response.json();
  return {envelope,m:content.verify(envelope)};
}
// A background refresh must never replace an update already offered in the dialog.
async function refreshCount() {
  if(!library||playing||checking||updating) return;
  const epoch=checkEpoch;
  try {
    const {m}=await readRelease(AbortSignal.timeout(15000));
    if(epoch!==checkEpoch||playing||updating) return;
    latest=m;
    showCount();
  } catch {} // Keep the last verified count while offline.
}
function version() {
  showCount();
  send({state:'version',client:app.getVersion(),version:current.m.version,notes:current.m.notes});
}
async function checkUpdates() {
  if(checking||updating||playing) return;
  if(!library) return status('Armazenamento indisponível. Verifique as permissões da pasta de dados.');
  const epoch=++checkEpoch;
  checkRequest=new AbortController();
  checking=true;pending=null;
  status('Consultando atualizações…');
  try {
    const {envelope,m}=await readRelease(AbortSignal.any([checkRequest.signal,AbortSignal.timeout(15000)]));
    if(epoch!==checkEpoch) return;
    latest=m;
    showCount();
    if(!content.newer(m.version,current.m.version)) return status('Jogo atualizado');
    const restart=m.shell!==base.shell;
    const job=restart?null:content.plan(current.dir,m);
    pending={envelope,job,restart};
    if(!playing) send({state:'available',restart,notes:m.notes,version:m.version,total:restart?m.installer.size:job.size});
  } catch {if(epoch===checkEpoch) status('Consulta indisponível. Você pode jogar offline ou tentar novamente.');}
  finally {if(epoch===checkEpoch) {checking=false;checkRequest=null;}}
}
async function install() {
  if(!pending||playing||updating||checking) return;
  const {envelope,job,restart}=pending,m=envelope.manifest;
  controller=new AbortController();
  const {signal}=controller;
  updating=true;
  send({state:'busy',message:'Preparando download…'});
  try {
    if(restart) {
      const result=await autoUpdater.checkForUpdates();
      signal.throwIfAborted();
      const info=result?.updateInfo;
      if(!result?.isUpdateAvailable||info.version!==m.version||info.files.length!==1||
        info.files[0].sha512!==m.installer.sha512) throw Error('Instalador divergente');
      signal.addEventListener('abort',()=>result.cancellationToken.cancel(),{once:true});
      const [file]=await autoUpdater.downloadUpdate(result.cancellationToken);
      signal.throwIfAborted();
      send({state:'validating',message:'Validando o instalador…'});
      const digest=require('node:crypto').createHash('sha512');
      for await(const chunk of fs.createReadStream(file,{signal})) digest.update(chunk);
      signal.throwIfAborted();
      if(digest.digest('base64')!==m.installer.sha512)
        throw Error('Assinatura divergente');
      installing=true;
      send({state:'validating',message:'Reiniciando o cliente…'});
      diagnostic('installer '+m.version);
      try {watchRestart();} catch(e) {diagnostic('watchdog',e);}
      autoUpdater.quitAndInstall(true,true);
      return;
    }
    await content.download(m,job,signal,p=>send({state:'progress',...p}));
    signal.throwIfAborted();
    send({state:'validating',message:'Verificando e aplicando os arquivos…'});
    current=library.activate(envelope,job,current);
    pending=null;
    // Reload the activated launcher so its styles and scripts match the displayed version.
    await launchMenu('Jogo atualizado para v'+m.version+'. Tudo pronto para jogar.');
  } catch(error) {
    diagnostic('install',error);
    try {fs.rmSync(userFile('restart.pending'),{force:true});} catch {}
    installing=false;
    send({state:'done',message:signal.aborted?'Download cancelado. Versão anterior mantida.':'Falha na atualização. Verifique os arquivos e tente novamente.'});
  } finally {updating=installing;controller=null;}
}
function updates() {
  autoUpdater.autoDownload=false;
  autoUpdater.autoInstallOnAppQuit=false;
  autoUpdater.allowPrerelease=false;
  autoUpdater.on('error',()=>{
    if(installing) {
      updating=installing=false;
      try {fs.rmSync(userFile('restart.pending'),{force:true});} catch {}
      send({state:'done',message:'Não foi possível iniciar o instalador.'});
    }
  });
  autoUpdater.on('download-progress',p=>send({state:'progress',transferred:p.transferred,total:p.total,bytesPerSecond:p.bytesPerSecond}));
  for(const [name,fn] of Object.entries({
    install,cancel:()=>controller?.abort(),
    repair:async()=>{
      if(playing||updating) return;
      try {
        stopCheck();
        current=library.resolve();
        await launchMenu('Arquivos locais verificados. Procurando conteúdo atualizado…');
        await checkUpdates();
      } catch(e) {diagnostic('repair',e);status('Reinstale o cliente para restaurar os arquivos originais.');}
    },
    verify:()=>{
      if(playing||updating) return;
      try {
        stopCheck();current=library.resolve();version();
        status(current.recovered?'Arquivos restaurados. Versão '+current.m.version:'Integridade verificada · v'+current.m.version+' · Conteúdo adicional '+(library.maintain()/1048576).toFixed(1)+' MB');
      } catch {status('Arquivos originais danificados. Reinstale o cliente.');}
    }
  })) ipcMain.on(name,event=>{if(event.senderFrame?.url===home) fn();});
}
async function host(target=win) {
  process.env.PORT='3000';
  server=require('../lan-server.js')(current.dir,current.m.version,userFile('lan'));
  await new Promise((resolve,reject)=>{
    server.once('error',reject);
    server.listen(3000,'0.0.0.0',()=>{server.off('error',reject);resolve();});
  });
  await target.loadURL('http://127.0.0.1:3000/'+(target===win?'#client-lan':''));
}
function guard(window) {
  window.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  window.webContents.on('will-navigate',event=>event.preventDefault());
  window.webContents.on('will-prevent-unload',()=>{
    ask(window,'Fechar a partida? O progresso não salvo será perdido.','Sair').then(ok=>{
      if(ok&&!window.isDestroyed()) window.destroy();
    });
  });
}
const prompts=new Map();
ipcMain.on('answer',(event,answer)=>{
  if(event.senderFrame===event.sender.mainFrame) prompts.get(event.sender.id)?.(answer===true);
});
function ask(target,message,button) {
  const id=target.webContents.id;
  if(prompts.has(id)) return Promise.resolve(false);
  return new Promise(resolve=>{
    const close=()=>finish(false);
    function finish(value) {
      prompts.delete(id);target.off('closed',close);resolve(value);
    }
    prompts.set(id,finish);
    target.once('closed',close);
    target.webContents.send('prompt',{message,button});
  });
}
const windowChrome={frame:true,titleBarStyle:'default'};
function localInvite(raw) {
  const url=new URL(raw.includes('://')?raw:'http://'+raw);
  const [a,b]=url.hostname.split('.').map(Number);
  if(url.protocol!=='http:'||require('node:net').isIP(url.hostname)!==4||
    !(a===10||a===192&&b===168||a===172&&b>=16&&b<=31||a===127)||
    url.username||url.password||url.pathname!=='/') throw Error('Convite inválido');
  if(!url.port&&!raw.includes('://')) url.port='3000';
  return url.href;
}
async function launchMenu(message) {
  playing=false;
  launcher=path.join(current.dir,'desktop','launcher.html');
  home=pathToFileURL(launcher).href;
  try {
    if(current.id) content.validate(current.dir,current.m);
    await win.loadFile(launcher);
  } catch(error) {
    diagnostic('launcher fallback',error);
    if(!current.id) throw error;
    current=library.resolve(current.id);
    return launchMenu('Launcher recuperado · v'+current.m.version);
  }
  version();
  if(message) status(message);
  else if(current.recovered) status('Conteúdo recuperado · v'+current.m.version);
  else status('Pronto para jogar');
  send({state:'resume',available:Boolean(suspendedMatch)});
}
if(!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance',()=>{if(win){win.restore();win.focus();}});
  app.on('window-all-closed',()=>{server?.close();app.quit();});
  app.whenReady().then(async()=>{
    app.setAppUserModelId('io.github.nycolasrc.startrekempires');
    base=app.isPackaged?require('./base.json'):content.pack(builtin,app.getVersion(),'dev',fs.readFileSync(path.join(builtin,'release.txt'),'utf8')).manifest;
    diagnostic('startup '+app.getVersion());
    try {
      library=content.store(userFile('content'),builtin,base);
      current=process.argv.includes('--recover-menu')?{dir:builtin,m:base,recovered:true}:library.resolve();
    } catch(e) {
      diagnostic('fallback',e);
      content.validate(builtin,base);
      current={dir:builtin,m:base,recovered:true};
    }
    try {suspendedMatch=await fs.promises.readFile(userFile('continue.json'),'utf8');}
    catch(e) {if(e.code!=='ENOENT') diagnostic('resume',e);}
    win=new BrowserWindow({...windowChrome,width:1280,height:800,minWidth:900,minHeight:600,icon,
      backgroundColor:'#080c16',autoHideMenuBar:true,
      webPreferences:{preload:path.join(__dirname,'preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false}});
    win.removeMenu();
    guard(win);
    // Chromium history cannot restore the launcher's IPC state.
    win.webContents.on('did-finish-load',()=>win.webContents.navigationHistory.clear());
    function goBack(event) {
      event.preventDefault();
      if(playing) win.webContents.send('back-to-menu');
    }
    win.on('app-command',(event,command)=>{
      if(command==='browser-backward') goBack(event);
    });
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
    const gamePath=()=>path.join(current.dir,'meridiano-estelar.html');
    ipcMain.on('check',event=>{if(event.senderFrame?.url===home) checkUpdates();});
    ipcMain.handle('menu',async(event,save)=>{
      if(event.sender!==win.webContents||event.senderFrame!==win.webContents.mainFrame||!playing) return false;
      const local=event.senderFrame.url.split('#')[0]===pathToFileURL(gamePath()).href;
      if(save!==undefined&&(!local||!(typeof save==='string'||save===null))) return false;
      if(roomWindow&&!roomWindow.isDestroyed()) {
        roomWindow.focus();
        await ask(roomWindow,'Feche a janela LAN antes de voltar ao launcher.');
        return false;
      }
      if(server?.listening) {
        if(!await ask(win,'Encerrar o servidor LAN e voltar ao launcher?','Encerrar')) return false;
        server.close();
      }
      if(save!==undefined) await suspend(save);
      await launchMenu();
      return true;
    });
    let roomWindow,scan;
    ipcMain.handle('discover',async event=>{
      if(event.senderFrame?.url?.split('#')[0]!==pathToFileURL(gamePath()).href) return [];
      if(!scan) scan=require('./discovery.cjs').discover(current.m.version).finally(()=>{scan=null;});
      return scan;
    });
    ipcMain.handle('network',async(event,invite,quick=false)=>{
      if(event.senderFrame?.url?.split('#')[0]!==pathToFileURL(gamePath()).href) return false;
      if(roomWindow&&!roomWindow.isDestroyed()){roomWindow.focus();return true;}
      try {
        const url=invite?localInvite(invite):null;
        if(url) {
          const info=await fetch(new URL('/api/lan/info',url),{redirect:'error',signal:AbortSignal.timeout(5000)});
          if((await info.json()).version!==current.m.version) {
            await ask(win,'Versões LAN diferentes. Atualizem os dois jogos para a mesma versão.');
            return false;
          }
        }
        roomWindow=new BrowserWindow({...windowChrome,width:1200,height:760,parent:win,autoHideMenuBar:true,icon,
          webPreferences:{preload:path.join(__dirname,'preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false}});
        guard(roomWindow);
        roomWindow.on('closed',()=>{if(!url&&server?.listening) server.close();});
        if(url) await roomWindow.loadURL(url);
        else await host(roomWindow);
        if(url&&quick) await roomWindow.webContents.executeJavaScript(
          "if(!document.getElementById('lanEntry').hidden) document.getElementById('lanEntry').requestSubmit()");
        if(!url||!new URL(url).searchParams.has('lan'))
          await roomWindow.webContents.executeJavaScript("document.querySelector('.hero-lan').click()");
        return true;
      } catch {roomWindow?.destroy();return false;}
    });
    win.webContents.on('before-input-event',(event,key)=>{
      if(key.alt&&key.key==='ArrowLeft'&&key.type==='keyDown'&&!key.isAutoRepeat) goBack(event);
      if(key.key==='F11'&&key.type==='keyDown'&&!key.isAutoRepeat){
        event.preventDefault();
        win.setFullScreen(!win.isFullScreen());
      }
    });
    ipcMain.on('play',async(event,mode)=>{
      if(event.senderFrame?.url!==home||playing||updating) return;
      stopCheck();
      pending=null;
      playing=true;
      try {
        content.validate(current.dir,current.m);
        if(mode==='lan') await host();
        else {
          const page=['load','civs','tech','settings','shortcuts','guide','network'].includes(mode)?mode:'lobby';
          const resume=mode==='resume'&&suspendedMatch;
          await win.loadFile(gamePath(),{hash:'client-'+(resume?'resume':page)});
          if(resume) win.webContents.send('resume-match',resume);
        }
        win.webContents.send('version',current.m.version);
        if(current.id&&!await win.webContents.executeJavaScript("!!document.getElementById('home') && typeof createGame==='function'"))
          throw Error('Falha ao iniciar conteúdo');
      } catch {
        if(server?.listening) server.close();
        let message='Não foi possível iniciar. Confira a porta 3000 ou verifique os arquivos.';
        if(current.id&&mode!=='lan') {
          try {current=library.resolve(current.id);message='Conteúdo restaurado para v'+current.m.version+'. Tente jogar novamente.';} catch {}
        }
        await launchMenu(message);
        refreshCount();
      }
    });
    updates();
    setInterval(refreshCount,10*60*1000).unref();
    await launchMenu();
    diagnostic('ready '+current.m.version);
    try {fs.rmSync(userFile('restart.pending'),{force:true});} catch {}
    setImmediate(()=>{try {library?.maintain();} catch(e) {diagnostic('cleanup',e);}});
    if(library&&!process.argv.includes('--recover-menu')) checkUpdates();
  }).catch(error=>{
    diagnostic('startup failed',error);
    require('electron').dialog.showErrorBox('Star Trek Empires','Falha ao abrir. Verifique o espaço em disco e a instalação. Consulte startup.log na pasta de dados.');
    app.quit();
  });
}
