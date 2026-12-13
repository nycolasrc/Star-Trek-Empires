const {contextBridge,ipcRenderer}=require('electron');
if(location.protocol==='file:'&&location.pathname.endsWith('/desktop/launcher.html')) {
  contextBridge.exposeInMainWorld('client',{install:()=>ipcRenderer.send('install'),cancel:()=>ipcRenderer.send('cancel'),verify:()=>ipcRenderer.send('verify'),onUpdate:fn=>ipcRenderer.on('update',(_,data)=>fn(data)),play:mode=>ipcRenderer.send('play',mode),check:()=>ipcRenderer.send('check'),folder:()=>ipcRenderer.send('folder')});
  ipcRenderer.on('version',(_,value)=>document.getElementById('version').textContent=value);
  ipcRenderer.on('status',(_,value)=>document.getElementById('status').textContent=value);
}

if(location.protocol==='file:'&&location.pathname.endsWith('/meridiano-estelar.html')||
   location.origin==='http://127.0.0.1:3000') {
  contextBridge.exposeInMainWorld('returnToLauncher',()=>ipcRenderer.send('menu'));
  ipcRenderer.on('version',(_,version)=>{
    const button=document.querySelector('.hero-tools .download-game');
    if(!button) return;
    button.classList.remove('download-game');
    button.textContent='Launcher · v'+version;
    button.onclick=()=>ipcRenderer.send('menu');
  });
  if(location.protocol==='file:') window.addEventListener('DOMContentLoaded',()=>{
    const entry=document.getElementById('lanEntry');
    entry.innerHTML='<h3>Multiplayer LAN</h3><button type="button" class="primary">Hospedar partida</button>'+
      '<label class="field">Convite ou IP do anfitrião<input required placeholder="192.168.1.10:3000"></label>'+
      '<button class="secondary">Entrar no servidor</button><p role="status"></p>';
    async function open(invite) {
      if(!await ipcRenderer.invoke('network',invite))
        entry.querySelector('p').textContent='Confira o endereço da rede local ou a disponibilidade da porta 3000.';
    }
    entry.querySelector('button').onclick=()=>open('');
    entry.addEventListener('submit',event=>{
      event.preventDefault();event.stopImmediatePropagation();open(entry.querySelector('input').value.trim());
    },true);
  });
}
window.addEventListener('DOMContentLoaded',()=>{
  const head=document.createElement('div');
  head.id='desktopStrip';
  head.textContent='✦    STAR TREK EMPIRES';
  const style=document.createElement('style');
  style.textContent=`
    #desktopStrip{display:none}
    @media(display-mode:window-controls-overlay) {
      #desktopStrip{display:block;position:fixed;inset:0 0 auto;height:32px;padding-left:16px;z-index:99999;background:#091529;color:#a3e6fa;letter-spacing:3px;font:600 11px/32px system-ui;-webkit-app-region:drag}
      body{padding-top:32px!important}
      #operation{height:calc(100dvh - 32px)!important}
      body:has(#solo){padding-top:60px!important}
    }
    dialog#bridgePrompt{padding:16px;color:#eef9ff;background:#19172a;border:1px solid #79669a;border-radius:10px;max-width:min(360px,88vw);font:14px/1.4 system-ui}
    #bridgePrompt::backdrop{background:#020915be;backdrop-filter:blur(6px)}
    #bridgePrompt button{display:inline-block;background:#28213d;border:1px solid #62badc;color:#d9f6ff;padding:6px 12px;margin:12px 6px 0 0;border-radius:4px}
    #bridgePrompt button:last-child{background:#ffca86;color:#001328}
  `;
  document.head.append(style);document.body.prepend(head);
});
ipcRenderer.on('prompt',(_,data)=>{
  const box=document.createElement('dialog');
  box.id='bridgePrompt';
  box.innerHTML='<strong>COMANDO ESTELAR</strong><div></div>';
  box.querySelector('div').textContent=data.message;
  for(const label of data.button?['Cancelar',data.button]:['Entendi']) {
    const button=document.createElement('button');
    button.textContent=label;button.onclick=()=>box.close(label);box.append(button);
  }
  box.onclose=()=>{ipcRenderer.send('answer',box.returnValue===data.button);box.remove();};
  document.body.append(box);box.showModal();
});
