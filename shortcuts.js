const shortcutSections={
  'Partida':[
    ['cancel','Cancelar ordem / Menu','Escape'],['pause','Pausar ou retomar','KeyP'],
    ['routes','Rotas logísticas','KeyL'],['base','Centralizar na base','Space']],
  'Operárias':[
    ['idle','Selecionar todas as ociosas','KeyI'],['previous','Ociosa anterior','Mouse4'],
    ['next','Próxima ociosa','Mouse5'],['buildMenu','Construções','KeyQ'],
    ['militaryBuildMenu','Construções militares','KeyE']],
  'Ordens':[
    ['move','Mover','KeyM'],['attackMove','Avançar e atacar','KeyF'],
    ['stop','Interromper','KeyX'],['scuttle','Autodestruir','Delete']],
  'Câmera':[
    ['up','Cima','KeyW','ArrowUp'],['down','Baixo','KeyS','ArrowDown'],
    ['left','Esquerda','KeyA','ArrowLeft'],['right','Direita','KeyD','ArrowRight']],
  'Mapa ampliado':[
    ['mapUp','Cima','ArrowUp'],['mapDown','Baixo','ArrowDown'],
    ['mapLeft','Esquerda','ArrowLeft'],['mapRight','Direita','ArrowRight'],
    ['zoomIn','Aproximar','Equal','NumpadAdd'],['zoomOut','Afastar','Minus','NumpadSubtract'],
    ['fit','Enquadrar mapa','Digit0','Numpad0']],
  'Selecionar grupos':[], 'Salvar grupos':[]
};
for(let i=1;i<=9;i++) {
  shortcutSections['Selecionar grupos'].push(['recall'+i,'Selecionar grupo '+i,'Digit'+i,'Numpad'+i]);
  shortcutSections['Salvar grupos'].push(['save'+i,'Salvar grupo '+i,'Ctrl+Digit'+i,'Ctrl+Numpad'+i]);
}
const shortcutRows=Object.values(shortcutSections).flat();
const mapKeys=new Set(shortcutSections['Mapa ampliado'].map(row=>row[0]));
const shortcutDefaults=()=>Object.fromEntries(shortcutRows.map(([id,,a,b])=>[id,[a,b||'']]));
let shortcutKeys=shortcutDefaults();
for(const [id] of shortcutRows) {
  const keys=prefs.shortcuts?.[id];
  if(Array.isArray(keys)&&keys.length===2&&keys.every(k=>typeof k==='string'&&/^[a-zA-Z0-9+]*$/.test(k))) shortcutKeys[id]=keys;
}
if(!prefs.shortcuts) {
  if(!prefs.mouseBack) shortcutKeys.previous[0]='';
  if(!prefs.mouseForward) shortcutKeys.next[0]='';
}
const queueName=()=>({ctrlKey:'Ctrl',altKey:'Alt'}[prefs.queueModifier]||'Shift');
const queueHeld=event=>event[prefs.queueModifier||'shiftKey'];
function keyLabel(key) {
  const labels={ArrowLeft:'←',ArrowRight:'→',ArrowDown:'↓',ArrowUp:'↑',Space:'Espaço',Escape:'Esc',
    Mouse4:'Mouse 4',Mouse5:'Mouse 5',Equal:'= / +',Minus:'−',NumpadAdd:'Num +',NumpadSubtract:'Num −',
    Semicolon:';',Comma:',',Period:'.',Slash:'/',Backquote:'`',BracketLeft:'[',BracketRight:']'};
  return key.split('+').map(k=>labels[k]||k.replace(/^(Key|Digit)/,'').replace(/^Numpad/,'Num ')).join(' + ');
}
function shortcutHint(id) {
  const keys=shortcutKeys[id]?.filter(Boolean).map(keyLabel);
  return keys?.length?' ('+keys.join(' / ')+')':'';
}
function shortcutCode(e,omitQueue=false) {
  const code=e.code||([3,4].includes(e.button)?'Mouse'+(e.button+1):'');
  if(!code||/^(Shift|Control|Alt|Meta)(Left|Right)$/.test(code)||code==='Unidentified') return '';
  const mods=['Ctrl','Alt','Shift','Meta'].filter(m=>e[m.toLowerCase()+'Key']&&(!omitQueue||m!==queueName()));
  return [...mods,code].join('+');
}
function shortcutOwner(key,map) {
  return key&&shortcutRows.find(([id])=>mapKeys.has(id)===map&&shortcutKeys[id].includes(key));
}
function updateShortcutHints() {
  $('idle').title='Selecionar naves de extração ociosas'+shortcutHint('idle');
  $('routes').title='Rotas logísticas'+shortcutHint('routes');
  ui.commandsKey='';
}
updateShortcutHints();
function storeShortcuts() {
  prefs.shortcuts=shortcutKeys;
  updateShortcutHints();
  return storage.set('meridiano-prefs',JSON.stringify(prefs));
}
function renderShortcuts() {
  const root=$('libraryContent');
  root.className='shortcut-editor';
  root.innerHTML='<div class="shortcut-toolbar"><label>Adicionar à seleção e à fila <select id="queueModifier">'+
    '<option value="shiftKey">Shift</option><option value="ctrlKey">Ctrl</option><option value="altKey">Alt</option></select></label>'+
    '<button id="resetKeys">Restaurar padrões</button></div><p role="status" id="keyStatus"></p><div class="shortcut-grid">'+
    Object.entries(shortcutSections).map(([name,rows])=>'<article class="pane"><h3>'+name+'</h3>'+
      rows.map(([id,title])=>'<div class="shortcut-row"><span>'+title+'</span>'+
        shortcutKeys[id].map((key,i)=>'<button data-bind="'+id+'" data-slot="'+i+'" aria-label="'+title+' · '+(i?'Alternativo':'Principal')+' · '+(keyLabel(key)||'Livre')+'">'+(keyLabel(key)||'＋')+'</button>').join('')+'</div>').join('')+
    '</article>').join('')+'</div><dialog id="keyCapture" aria-labelledby="bindTitle"><h3 id="bindTitle" tabindex="-1"></h3><p id="bindHelp" role="status"></p>'+
    '<button id="applyKey"></button> <button id="clearKey">Remover</button> <button id="cancelKey">Cancelar</button></dialog>';
  const dialog=$('keyCapture');
  function persist() {
    $('keyStatus').textContent=storeShortcuts()?'Alterações salvas.':'Não foi possível salvar neste navegador.';
  }
  $('queueModifier').value=prefs.queueModifier||'shiftKey';
  $('queueModifier').onchange=e=>{prefs.queueModifier=e.target.value;persist();};
  function finish() {
    dialog.close();
    const scroll=window.scrollY;
    renderShortcuts();
    persist();
    window.scrollTo(0,scroll);
  }
  $('cancelKey').onclick=()=>dialog.close();
  $('resetKeys').onclick=()=>{
    $('bindTitle').textContent='Restaurar padrões?';
    $('bindHelp').textContent='Todas as atribuições personalizadas serão substituídas.';
    $('clearKey').hidden=true;
    $('applyKey').hidden=false;
    $('applyKey').textContent='Restaurar';
    $('applyKey').onclick=()=>{shortcutKeys=shortcutDefaults();prefs.queueModifier='shiftKey';finish();};
    dialog.onkeydown=dialog.onmousedown=null;
    dialog.showModal();
  };
  for(const button of root.querySelectorAll('[data-bind]')) button.onclick=()=>{
    const id=button.dataset.bind,slot=Number(button.dataset.slot);
    $('bindTitle').textContent=shortcutRows.find(row=>row[0]===id)[1];
    $('bindHelp').textContent='Pressione uma tecla, combinação ou Mouse 4 / 5. Para atribuir Esc, pressione Esc e confirme.';
    $('applyKey').hidden=true;
    $('clearKey').hidden=!shortcutKeys[id][slot];
    $('clearKey').onclick=()=>{shortcutKeys[id][slot]='';finish();};
    dialog.onkeydown=dialog.onmousedown=e=>{
      if(e.type==='mousedown'&&![3,4].includes(e.button)) return;
      if(e.code==='Tab'||['Enter','Space'].includes(e.code)&&e.target.tagName==='BUTTON') return;
      e.preventDefault();
      const key=shortcutCode(e);
      if(!key||e.repeat) return;
      const owner=shortcutOwner(key,mapKeys.has(id));
      const conflict=owner&&owner[0]!==id;
      $('bindHelp').textContent=keyLabel(key)+(conflict?' já está em uso por “'+owner[1]+'”. Transferir para esta ação?':'');
      $('applyKey').hidden=false;
      $('applyKey').textContent=conflict?'Transferir':'Confirmar';
      $('applyKey').onclick=()=>{
        if(owner) shortcutKeys[owner[0]][shortcutKeys[owner[0]].indexOf(key)]='';
        shortcutKeys[id][slot]=key;
        finish();
      };
    };
    dialog.showModal();
    $('bindTitle').focus();
  };
}

function runShortcut(event) {
  if($('miniLayers').matches(':popover-open')) return;
  const mouse=event.type==='mousedown';
  if(mouse&&![3,4].includes(event.button)) return;
  const map=overviewDialog.open;
  if(map ? !mouse&&event.target!==overviewCanvas :
    !game||$('operation').hidden||$('modal').open||$('researchPanel').open) return;
  const code=shortcutCode(event);
  if(!code) return;
  let row=shortcutOwner(code,map),key=code;
  if(!row&&queueHeld(event)) {
    key=shortcutCode(event,true);
    row=shortcutOwner(key,map);
  }
  if(!row) return;
  const [id]=row;
  if(map) {event.preventDefault();overviewShortcut(id);return;}
  if(id==='cancel'&&ui.orbitEdit) {event.preventDefault();closeOrbitSettings();return;}
  if(!mouse&&(['INPUT','SELECT','TEXTAREA'].includes(document.activeElement.tagName)||document.activeElement.isContentEditable)) return;
  if(code==='Space'&&document.activeElement.closest('#hudAlerts')) return;
  if(['buildMenu','militaryBuildMenu'].includes(id)&&!selectedWorkers().length) return;
  event.preventDefault();
  if(['up','down','left','right'].includes(id)) {ui.keys.add(key);return;}
  if(event.repeat) return;
  if(id.startsWith('save')) return saveControlGroup(id.slice(-1));
  if(id.startsWith('recall')) return recallGroup(id.slice(-1),queueHeld(event));
  switch(id) {
    case 'base':focusBase();break;
    case 'idle':selectIdle();break;
    case 'previous':cycleIdleWorker(-1);break;
    case 'next':cycleIdleWorker(1);break;
    case 'scuttle':scuttleSelection();break;
    case 'routes':toggleRoutes();break;
    case 'pause':togglePause();break;
    case 'cancel':
      if(ui.quick) closeQuick();
      else if(ui.mode||ui.touchSelect) {ui.touchSelect=false;setMode(null);refreshHud(true);}
      else if(!$('fleetStats').hidden) toggleFleetStats(false);
      else if(ui.growthDetails) $('growthSummary').click();
      else if(ui.drawer) hideDrawer();
      else gameMenu();
      break;
    default:executeCommand(id,event);
  }
}
document.addEventListener('keydown',runShortcut);
window.addEventListener('mousedown',runShortcut,true);
function releaseShortcut(e) {
  const code=e.type==='keyup'?e.code:'Mouse'+(e.button+1);
  for(const key of ui.keys) if(key.split('+').pop()===code) ui.keys.delete(key);
}
window.addEventListener('keyup',releaseShortcut);
window.addEventListener('mouseup',releaseShortcut,true);
for(const type of ['mouseup','auxclick']) window.addEventListener(type,e=>{
  if(![3,4].includes(e.button)) return;
  if($('keyCapture')?.open||((overviewDialog.open||game&&!$('operation').hidden)&&
    shortcutOwner(shortcutCode(e),overviewDialog.open))) e.preventDefault();
},true);
