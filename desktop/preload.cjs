const {contextBridge,ipcRenderer}=require('electron');
if(location.protocol==='file:'&&location.pathname.endsWith('/desktop/launcher.html')) {
  contextBridge.exposeInMainWorld('client',{install:()=>ipcRenderer.send('install'),cancel:()=>ipcRenderer.send('cancel'),repair:()=>ipcRenderer.send('repair'),verify:()=>ipcRenderer.send('verify'),onUpdate:fn=>ipcRenderer.on('update',(_,data)=>fn(data)),play:mode=>ipcRenderer.send('play',mode),check:()=>ipcRenderer.send('check'),folder:()=>ipcRenderer.send('folder')});
  ipcRenderer.on('version',(_,value)=>document.getElementById('version').textContent=value);
  ipcRenderer.on('status',(_,value)=>document.getElementById('status').textContent=value);
}

if(location.protocol==='file:'&&location.pathname.endsWith('/meridiano-estelar.html')||
   location.origin==='http://127.0.0.1:3000') {
  ipcRenderer.on('back-to-menu',()=>{
    const front=document.getElementById('front');
    if(front&&!front.hidden&&!document.querySelector('dialog[open]'))
      front.querySelector('.page:not([hidden]) .back')?.click();
  });
  contextBridge.exposeInMainWorld('returnToLauncher',save=>ipcRenderer.invoke('menu',save));
  if(location.protocol==='file:'&&location.hash==='#client-resume') {
    contextBridge.exposeInMainWorld('onResumeMatch',fn=>ipcRenderer.once('resume-match',(_,save)=>fn(save)));
  }
  if(location.protocol==='file:') contextBridge.exposeInMainWorld('lanBrowser',{
    scan:()=>ipcRenderer.invoke('discover'),
    join:invite=>ipcRenderer.invoke('network',invite,true)
  });
  if(location.protocol==='file:') window.addEventListener('DOMContentLoaded',()=>{
    const entry=document.getElementById('lanEntry');
    const direct=document.getElementById('lanDirect'),create=document.getElementById('lanCreate');
    direct.innerHTML='<h3>Conexão direta</h3><p>Recebeu um convite? Cole o link ou digite o IP do anfitrião.</p>'+
      '<label class="field">Convite ou IP<input required autocomplete="off" spellcheck="false" placeholder="192.168.1.10:3000"></label>'+
      '<button type="submit" class="primary">Conectar →</button><p role="status"></p>';
    create.textContent='＋ Hospedar partida';
    const hostHelp=create.previousElementSibling.textContent;
    async function open(invite) {
      const message=invite?direct.lastElementChild:create.previousElementSibling;

      if(create.disabled) return;
      create.disabled=direct.querySelector('button').disabled=true;
      message.textContent=invite?'Conectando…':'Abrindo servidor…';
      try {
        if(!await ipcRenderer.invoke('network',invite)) throw Error();
        message.textContent=invite?'':hostHelp;
      } catch {
        message.textContent=invite?'Confira o endereço e se o anfitrião está na mesma rede.':'Não foi possível hospedar. Confira a porta 3000.';
      } finally {create.disabled=direct.querySelector('button').disabled=false;}
    }
    create.onclick=()=>open('');
    entry.addEventListener('submit',event=>{
      event.preventDefault();event.stopImmediatePropagation();
      const input=direct.querySelector('input');
      if(input.value.trim()) open(input.value.trim());
      else {input.value='';input.reportValidity();}
    },true);
  });
}
window.addEventListener('DOMContentLoaded',()=>{
  const style=document.createElement('style');
  style.textContent=`
    dialog#bridgePrompt{padding:16px;color:#eef9ff;background:#19172a;border:1px solid #79669a;border-radius:10px;max-width:min(360px,88vw);font:14px/1.4 system-ui}
    #bridgePrompt::backdrop{background:#020915be;backdrop-filter:blur(6px)}
    #bridgePrompt button{display:inline-block;background:#28213d;border:1px solid #62badc;color:#d9f6ff;padding:6px 12px;margin:12px 6px 0 0;border-radius:4px}
    #bridgePrompt button:last-child{background:#ffca86;color:#001328}
  `;
  document.head.append(style);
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
