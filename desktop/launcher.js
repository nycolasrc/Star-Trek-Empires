const statusLine=document.getElementById('status');
const check=document.getElementById('check');
const folder=document.getElementById('folder');
folder.hidden=check.hidden=!window.client;
folder.onclick=()=>window.client.folder();
check.onclick=()=>window.client.check();
const bar=document.getElementById('progress');
new MutationObserver(()=>{
  const match=statusLine.textContent.match(/(\d+)%/);
  bar.hidden=!match;
  if(match) bar.value=Number(match[1]);
}).observe(statusLine,{childList:true});
if(!window.client) statusLine.textContent='Prévia no navegador · Jogue sem instalar';
document.getElementById('solo').onclick=()=>{
  if(window.client) window.client.play('solo');
  else location.href='../';
};
document.getElementById('lan').onclick=()=>{
  if(window.client) window.client.play('lan');
  else statusLine.textContent='Para hospedar na rede local, abra o cliente Windows.';
};
