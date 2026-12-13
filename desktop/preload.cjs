const {contextBridge,ipcRenderer}=require('electron');
if(location.protocol==='file:'&&location.pathname.endsWith('/desktop/launcher.html')) {
  contextBridge.exposeInMainWorld('client',{play:mode=>ipcRenderer.send('play',mode)});
  ipcRenderer.on('version',(_,value)=>document.getElementById('version').textContent=value);
  ipcRenderer.on('status',(_,value)=>document.getElementById('status').textContent=value);
}
