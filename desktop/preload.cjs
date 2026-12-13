const {contextBridge,ipcRenderer}=require('electron');
if(location.protocol==='file:'&&location.pathname.endsWith('/desktop/launcher.html')) {
  contextBridge.exposeInMainWorld('client',{play:mode=>ipcRenderer.send('play',mode),check:()=>ipcRenderer.send('check'),folder:()=>ipcRenderer.send('folder')});
  ipcRenderer.on('version',(_,value)=>document.getElementById('version').textContent=value);
  ipcRenderer.on('status',(_,value)=>document.getElementById('status').textContent=value);
}

if(location.protocol==='file:'&&location.pathname.endsWith('/meridiano-estelar.html')||
   location.origin==='http://127.0.0.1:3000') {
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
