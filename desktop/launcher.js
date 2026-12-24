(()=>{
const el=id=>document.getElementById(id),client=window.client;
const panel=el('update'),bar=el('progress'),statusLine=el('status');
const size=n=>n<1024?Math.round(n)+' B':(n/1048576).toLocaleString('pt-BR',{maximumFractionDigits:2})+' MB';
let busy=false,timer,revision=el('version').textContent,state='';
document.querySelectorAll('[data-panel]').forEach(button=>{
  button.setAttribute('aria-haspopup','dialog');
  button.onclick=()=>el(button.dataset.panel).showModal();
});
document.querySelectorAll('.menu').forEach(menu=>{
  menu.addEventListener('click',event=>{
    if(event.target.closest('button')) menu.close();
  },true);
});
function sound() {
  try {
    const ctx=new AudioContext(),osc=ctx.createOscillator(),gain=ctx.createGain();
    osc.connect(gain).connect(ctx.destination);gain.gain.value=.045;
    osc.frequency.value=510;osc.frequency.setValueAtTime(755,ctx.currentTime+.09);
    gain.gain.exponentialRampToValueAtTime(.0001,ctx.currentTime+.29);
    osc.onended=()=>ctx.close();osc.start();osc.stop(ctx.currentTime+.3);
  } catch {}
}
function update(data) {
  if(data.state==='badge') {
    const badge=el('updateCount');
    badge.hidden=!data.count;
    badge.textContent=data.count?String(data.count):'';
    badge.title=data.count===1?'1 atualização disponível':data.count+' atualizações disponíveis';
    badge.setAttribute('aria-label',badge.title);
    return;
  }
  if(data.state==='resume') {el('resume').hidden=!data.available;return;}
  if(data.state==='version') {
    revision=data.version;
    el('version').textContent=revision;el('notes').textContent=data.notes;
    el('build').textContent='Cliente '+data.client+' · Jogo '+revision;
    if(!el('history').firstElementChild.textContent.startsWith(revision+' ')){
      const item=document.createElement('li');item.textContent=revision+' · '+data.notes;el('history').prepend(item);
    }
    return;
  }
  state=data.state;
  busy=['busy','progress','validating'].includes(state);
  el('later').disabled=state==='validating';
  el('accept').hidden=busy;
  el('later').hidden=state==='done';
  el('later').textContent=busy?'Cancelar':'Mais tarde';
  if(state==='available') {
    bar.hidden=true;
    el('accept').textContent='Atualizar agora';
    el('headline').textContent='Atualização disponível';
    el('versions').textContent='v'+revision+'   →   v'+data.version;
    el('changes').textContent=data.notes;
    el('phase').textContent=data.restart?'Instalador completo':'Conteúdo do jogo';
    el('amount').textContent=size(data.total);
    el('notice').textContent=(data.restart?'O cliente será reiniciado após a instalação.':'Sem reiniciar o cliente.')+' Seus jogos salvos serão mantidos.';
    statusLine.textContent='Atualização disponível · v'+data.version;
    panel.showModal();sound();
  } else if(state==='busy'||state==='validating'){
    el('headline').textContent='Atualizando o jogo';
    el('phase').textContent=data.message;el('amount').textContent='';
    bar.hidden=false;bar.removeAttribute('value');
  } else if(state==='progress'){
    bar.hidden=false;bar.value=100*data.transferred/Math.max(1,data.total);
    el('phase').textContent=size(data.transferred)+' de '+size(data.total)+' · '+size(data.bytesPerSecond)+'/s';
    el('amount').textContent=Math.floor(bar.value)+'%';
  } else if(state==='done'){
    bar.hidden=true;el('headline').textContent='Atualização';
    el('changes').textContent=statusLine.textContent=data.message;
    el('notice').textContent=el('phase').textContent=el('amount').textContent='';
    el('accept').textContent='Voltar ao menu';
  }
}
function preview() {
  update({state:'available',version:'1.5.49',notes:'Demonstração interativa do atualizador. O progresso é simulado e nenhum arquivo será alterado.',total:4810000});
}
el('accept').onclick=()=>{
  if(state==='done') return panel.close();
  if(client) return client.install();
  let step=0;
  update({state:'busy',message:'Preparando download…'});
  timer=setInterval(()=>{
    if(++step<=20) update({state:'progress',transferred:240500*step,total:4810000,bytesPerSecond:1202500});
    else if(step===21) update({state:'validating',message:'Verificando integridade…'});
    else if(step===25) {clearInterval(timer);update({state:'done',message:'Simulação concluída. Nenhum arquivo foi alterado.'});}
  },200);
};
el('later').onclick=()=>{
  if(!busy) return panel.close();
  if(client) client.cancel();
  else {clearInterval(timer);update({state:'done',message:'Simulação cancelada.'});}
};
panel.oncancel=e=>{if(busy)e.preventDefault();};
el('check').onclick=()=>client?client.check():preview();
el('repair').onclick=()=>client?client.repair():statusLine.textContent='Reparo disponível no cliente Windows.';
el('verify').onclick=()=>client?client.verify():statusLine.textContent='A verificação dos arquivos está disponível no cliente Windows.';
el('folder').hidden=!client;
el('folder').onclick=()=>client.folder();
function openPage(page) {
  if(client) client.play(page);
  else location.replace('../#preview-'+page);
}
el('solo').onclick=()=>openPage('lobby');
document.querySelectorAll('[data-page]').forEach(button=>button.onclick=()=>openPage(button.dataset.page));
el('lan').onclick=()=>client?client.play('lan'):statusLine.textContent='Para hospedar na rede local, abra o cliente Windows.';
if(client) client.onUpdate(update);
else {
  statusLine.textContent='Prévia no navegador · Jogue sem instalar';
  try {el('resume').hidden=!sessionStorage.getItem('preview-match');} catch {}
  if(location.hash==='#atualizar') preview();
}
})();
