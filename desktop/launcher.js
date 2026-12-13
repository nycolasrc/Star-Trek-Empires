const statusLine=document.getElementById('status');
if(!window.client) statusLine.textContent='Prévia no navegador · Jogue sem instalar';
document.getElementById('solo').onclick=()=>{
  if(window.client) window.client.play('solo');
  else location.href='../';
};
document.getElementById('lan').onclick=()=>{
  if(window.client) window.client.play('lan');
  else statusLine.textContent='Para hospedar na rede local, abra o cliente Windows.';
};
