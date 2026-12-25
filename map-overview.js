const overviewDialog=$('mapOverview');
const overviewCanvas=$('overviewCanvas');
const overviewCtx=overviewCanvas.getContext('2d');
let mapOverview=null;

function mapOverviewStatus(message) {
  if(overviewDialog.open) $('mapOverviewStatus').textContent=message;
}
function overviewMetrics() {
  const width=overviewCanvas.clientWidth,height=overviewCanvas.clientHeight;
  const side=Math.max(1,Math.min(width,height)-32)*mapOverview.zoom;
  return {width,height,side,left:width/2-mapOverview.x*side,top:height/2-mapOverview.y*side};
}
function overviewPoint(event) {
  const {left,top}=overviewCanvas.getBoundingClientRect();
  return {x:event.clientX-left,y:event.clientY-top};
}
function overviewCoordinates(point,{left,top,side}=overviewMetrics()) {
  return {x:(point.x-left)/side,y:(point.y-top)/side};
}
function positionOverview(x,y) {
  const {width,height,side}=overviewMetrics();
  const bound=(value,viewport)=>{
    const margin=Math.min(.5,viewport/(2*side));
    return clamp(value,margin,1-margin);
  };
  mapOverview.x=bound(x,width);
  mapOverview.y=bound(y,height);
}
function zoomMapOverview(factor,anchor) {
  const {width,height}=overviewMetrics();
  anchor??={x:width/2,y:height/2};
  const point=overviewCoordinates(anchor);
  mapOverview.zoom=clamp(mapOverview.zoom*factor,1,12);
  const {side}=overviewMetrics();
  positionOverview(point.x-(anchor.x-width/2)/side,point.y-(anchor.y-height/2)/side);
  paintMapOverview();
}
function fitMapOverview() {
  Object.assign(mapOverview,{x:.5,y:.5,zoom:1});
  paintMapOverview();
}

function refreshMapOverview(figure) {
  if(!overviewDialog.open||mapOverview?.design||mapOverview?.figure!==figure) return;
  mapOverview.gesture=null;
  overviewCanvas.classList.remove('overview-dragging');
  mapOverview.preview=mapPreviews.get(figure.querySelector('canvas'));
  $('mapOverviewTitle').textContent=figure.querySelector('figcaption strong').textContent;
  $('mapOverviewDetail').textContent=figure.querySelector('figcaption span').textContent;
  $('mapOverviewHelp').textContent=mapOverview.preview.editor?
    'Arraste um marcador para reposicioná-lo. Arraste o fundo para mover o mapa.':
    'Use a roda do mouse ou os botões para dar zoom. Arraste para mover o mapa.';
  overviewDialog.querySelector('.zone-key').hidden=!mapOverview.preview.sample.zones;
  mapOverviewStatus('');
  paintMapOverview();
}
for(const button of document.querySelectorAll('[data-map-expand]')) button.addEventListener('click',()=>{
  const figure=button.closest('.map-profile');
  if(!mapPreviews.has(figure.querySelector('canvas'))) return;
  mapOverview={figure,zoom:1,x:.5,y:.5,gesture:null,frame:0};
  overviewDialog.showModal();
  refreshMapOverview(figure);
  overviewCanvas.focus();
});
overviewDialog.addEventListener('close',()=>{
  overviewCanvas.classList.remove('overview-dragging');
  mapTools.hidden=true;
  const button=mapOverview?.figure.querySelector(mapOverview.design?'.map-pencil':'[data-map-expand]');
  mapOverview=null;
  if(button?.offsetParent) button.focus();
});
$('mapZoomIn').addEventListener('click',()=>zoomMapOverview(1.35));
$('mapZoomOut').addEventListener('click',()=>zoomMapOverview(1/1.35));
$('mapZoomFit').addEventListener('click',fitMapOverview);

function paintMapOverview() {
  if(!overviewDialog.open||!mapOverview?.preview) return;
  const {width,height,side,left,top}=overviewMetrics();
  const {preview:{sample},gesture,zoom}=mapOverview;
  const ctx=overviewCtx;
  resetCanvas(overviewCanvas,ctx,1.75);
  ctx.fillStyle='#080e1c';ctx.fillRect(0,0,width,height);
  ctx.save();
  ctx.beginPath();ctx.rect(left,top,side,side);ctx.clip();
  ctx.fillStyle='#131c32';ctx.fillRect(left,top,side,side);
  ctx.lineWidth=1;ctx.strokeStyle='#3e54736b';ctx.beginPath();
  for(let i=1;i<12;i++) {
    const delta=i*side/12;
    ctx.moveTo(left+delta,top);ctx.lineTo(left+delta,top+side);
    ctx.moveTo(left,top+delta);ctx.lineTo(left+side,top+delta);
  }
  ctx.stroke();
  if(sample.arena) {
    drawArena(ctx,sample.arena,(x,y)=>[left+x*side,top+y*side],2);
  } else {
    ctx.strokeStyle='#7792b4';ctx.strokeRect(left+1,top+1,side-2,side-2);
  }
  const coordinates=(point,type,id)=>{
    if(gesture?.target?.type===type&&gesture.target.id===id) return gesture.marker;
    return {x:left+point.x/sample.size*side,y:top+point.y/sample.size*side};
  };
  for(const field of sample.fields||[]) {
    const x=left+field.x/sample.size*side,y=top+field.y/sample.size*side;
    ctx.strokeStyle={hole:'#ff9055',cloud:'#be95ff',portal:'#60ffff'}[field.kind];
    ctx.fillStyle=ctx.strokeStyle+'38';
    circle(ctx,x,y,Math.max(6,field.r/sample.size*side));ctx.fill();ctx.stroke();
    ctx.fillStyle=ctx.strokeStyle;circle(ctx,x,y,3);ctx.fill();
  }
  if(mapOverview.design) {
    const d=mapOverview.design;
    $('mapUndo').disabled=!d.ops.length&&!d.anchor;
    $('mapRedo').disabled=!d.redo.length;
    if(d.anchor) {
      ctx.fillStyle='#ffcf86';circle(ctx,left+d.anchor.x/sample.size*side,top+d.anchor.y/sample.size*side,6);ctx.fill();
    }
  }
  for(const planet of sample.planets) {
    const x=left+planet.x/sample.size*side,y=top+planet.y/sample.size*side;
    const r=clamp((planet.r??40)/sample.size*side,planet.giant?3:1.35,16);
    if(x+r<0||y+r<0||x-r>width||y-r>height) continue;
    ctx.fillStyle=planet.color;circle(ctx,x,y,r);ctx.fill();
  }
  for(const star of sample.stars) {
    const x=left+star.x/sample.size*side,y=top+star.y/sample.size*side;
    drawStellarMarker(ctx,x,y,6,STELLAR_PROFILES[star.type].color);
  }
  for(const zone of sample.zones??[]) {
    const {x,y}=coordinates(zone,'zone',zone.id),r=Math.max(11,zone.r/sample.size*side);
    ctx.fillStyle='#103a43b0';circle(ctx,x,y,r);ctx.fill();
    ctx.strokeStyle='#91ead6';ctx.lineWidth=1.5;ctx.stroke();
    drawCaptureNumber(ctx,zone.id,x,y,17,1,'#dcfff5');
  }
  for(const base of sample.starts) {
    const {x,y}=coordinates(base,'base',base.slot.id);
    drawPreviewBase(ctx,x,y,COLORS[base.slot.colorId-1]??base.slot.color);
  }
  ctx.restore();
  $('mapZoomValue').textContent=Math.round(zoom*100)+'%';
  $('mapZoomOut').disabled=zoom<=1;
  $('mapZoomIn').disabled=zoom>=12;
}

overviewCanvas.addEventListener('wheel',event=>{
  event.preventDefault();
  if(!event.deltaY||mapOverview.gesture) return;
  zoomMapOverview(event.deltaY<0?1.22:1/1.22,overviewPoint(event));
},{passive:false});
function overviewShortcut(id) {
  const offset={mapLeft:[-70,0],mapRight:[70,0],mapUp:[0,-70],mapDown:[0,70]}[id];
  if(offset) {
    const {side}=overviewMetrics();
    positionOverview(mapOverview.x+offset[0]/side,mapOverview.y+offset[1]/side);
    paintMapOverview();
  } else if(id==='fit') fitMapOverview();
  else zoomMapOverview(id==='zoomOut'?1/1.35:1.35);
}
overviewCanvas.addEventListener('pointerdown',event=>{
  if(event.button!==0||mapOverview.gesture) return;
  const point=overviewPoint(event),{side,left,top}=overviewMetrics();
  const {sample,editor}=mapOverview.preview;
  if(mapOverview.design&&mapTool.value!=='pan') {
    const q=designPoint(event),hit=designHit(q,mapTool.value==='erase');
    if(mapTool.value!=='move') {designAction(q,hit);return;}
    if(hit) {
      mapOverview.gesture={pointer:event.pointerId,point,hit};
      overviewCanvas.setPointerCapture(event.pointerId);
      return;
    }
  }
  let target=null,marker=null,nearest=18;
  for(const item of mapPreviewTargets(sample,editor)) {
    const x=left+item.point.x/sample.size*side,y=top+item.point.y/sample.size*side;
    const distance=Math.hypot(x-point.x,y-point.y);
    if(distance>=nearest) continue;
    nearest=distance;target=item;marker={x,y};
  }
  mapOverview.gesture={pointer:event.pointerId,point,target,marker,x:mapOverview.x,y:mapOverview.y};
  overviewCanvas.setPointerCapture(event.pointerId);
  overviewCanvas.classList.add('overview-dragging');
  mapOverviewStatus('');
});
overviewCanvas.addEventListener('pointermove',event=>{
  const state=mapOverview,gesture=state?.gesture;
  if(!gesture&&state?.design?.anchor) {
    paintMapOverview();
    const {side,left,top}=overviewMetrics(),a=state.design.anchor,q=overviewPoint(event);
    overviewCtx.beginPath();
    overviewCtx.moveTo(left+a.x*side/state.preview.sample.size,top+a.y*side/state.preview.sample.size);
    overviewCtx.lineTo(q.x,q.y);overviewCtx.strokeStyle='#ffcf86';overviewCtx.lineWidth=2;overviewCtx.stroke();
    return;
  }
  if(gesture?.pointer!==event.pointerId) return;
  const point=overviewPoint(event),{side,left,top}=overviewMetrics();
  if(gesture.hit) {
    paintMapOverview();
    overviewCtx.strokeStyle='#8ef';circle(overviewCtx,point.x,point.y,10);overviewCtx.stroke();
    return;
  }
  if(gesture.target) {
    const {sample}=state.preview;
    gesture.marker={x:left+gesture.target.point.x/sample.size*side+point.x-gesture.point.x,
      y:top+gesture.target.point.y/sample.size*side+point.y-gesture.point.y};
  } else positionOverview(gesture.x-(point.x-gesture.point.x)/side,gesture.y-(point.y-gesture.point.y)/side);
  if(!state.frame) state.frame=requestAnimationFrame(()=>{
    state.frame=0;
    if(mapOverview===state) paintMapOverview();
  });
});
function endMapOverviewGesture(event) {
  const gesture=mapOverview?.gesture;
  if(gesture?.pointer!==event.pointerId) return;
  mapOverview.gesture=null;
  overviewCanvas.classList.remove('overview-dragging');
  paintMapOverview();
  if(event.type==='pointerup'&&gesture.hit) {
    if(dist(gesture.point,overviewPoint(event))>3) designAction(designPoint(event),gesture.hit);
    return;
  }
  if(event.type!=='pointerup'||!gesture.target) return;
  const point=overviewPoint(event);
  if(dist(point,gesture.point)<3) return;
  const {target}=gesture,{side}=overviewMetrics(),{sample,editor}=mapOverview.preview;
  editor.move(target.type,target.id,{
    x:target.point.x/sample.size+(point.x-gesture.point.x)/side,
    y:target.point.y/sample.size+(point.y-gesture.point.y)/side
  });
}
for(const event of ['pointerup','pointercancel','lostpointercapture']) overviewCanvas.addEventListener(event,endMapOverviewGesture);
new ResizeObserver(()=>{
  if(!overviewDialog.open) return;
  positionOverview(mapOverview.x,mapOverview.y);
  paintMapOverview();
}).observe(overviewCanvas);

const mapTools=$('mapTools');
const mapTool=$('mapTool');
const toolHelp={
  move:'Arraste bases, planetas, estrelas, fenômenos ou zonas. Arraste o fundo para navegar.',
  pan:'Arraste o mapa para navegar. Use a roda do mouse para ampliar.',
  planet:'Clique em um espaço livre para adicionar um planeta.',
  star:'Clique no mapa para colocar uma estrela. Máximo de oito.',
  wall:'Clique no início e depois no fim da barreira. Deixe passagens entre os segmentos.',
  zone:'Clique em uma área livre para adicionar uma zona de captura. Máximo de 12.',
  erase:'Clique para apagar. Preserve as bases, pelo menos um planeta e a última zona.',
  cloud:'Clique para posicionar nebulosas. Elas substituem as nebulosas aleatórias.',
  hole:'Clique para posicionar buracos negros. Eles substituem os aleatórios.',
  portal:'Coloque dois portais. Se colocar apenas um, o outro será sorteado.'
};
function editorOptions(el,items) {
  el.replaceChildren(...items.map(([key,name])=>new Option(name,key)));
}
function changeMapTool() {
  const d=mapOverview.design,t=mapTool.value;
  d.anchor=null;
  $('mapOverviewHelp').textContent=toolHelp[t];
  for(const el of mapTools.querySelectorAll('[data-for]')) el.hidden=el.dataset.for!==t;
  mapOverviewStatus(d.config.design&&d.config.design.key!==d.source.editKey?'As edições anteriores estão inativas. Aplicar substituirá o mapa anterior.':'');
  paintMapOverview();
}
mapTool.onchange=changeMapTool;
function beginDesign(figure) {
  const remote=figure.id==='lanMapProfile';
  const config=remote?lan.room.settings:lobby;
  const source=mapPreviews.get(figure.querySelector('canvas'))?.sample;
  if(!source||remote&&(lan.id!==0||lan.previewKey!==lan.room.previewKey)) return;
  const growth=config.victory==='growth';
  const d={remote,config,source,key:remote?lan.previewKey:null,ops:[],redo:[],anchor:null,
    prior:config.design?.key===source.editKey?config.design.ops:[]};
  mapOverview={figure,zoom:1,x:.5,y:.5,gesture:null,frame:0,design:d,preview:{sample:structuredClone(source)}};
  editorOptions(mapTool,[['move','Mover'],['pan','Navegar'],['planet','Planeta'],['wall','Barreira de meteoros'],
    ...(config.victory==='zones'?[['zone','Zona de captura']]:[]),...(!growth&&config.stars?[['star','Estrela']]:[]),['cloud','Nebulosa'],['hole','Buraco negro'],['portal','Portal'],['erase','Apagar']]);
  editorOptions($('mapPlanet'),PLANETS.map((p,i)=>[i,p.name]));
  editorOptions($('mapStar'),STELLAR_PROFILES.map((p,i)=>[i,p.name]));
  editorOptions($('mapSize'),growth?GROWTH_WORLDS.slice(0,config.growthLegendary?20:15).map((w,i)=>[i,'Nível '+(i+1)]):
    [[68,'Médio'],[40,'Pequeno'],[110,'Grande'],[190,'Gigante']]);
  editorOptions($('mapSpecial'),[['','Comum'],...Object.entries(GROWTH_SPECIAL).map(([k,v])=>[k,v[0]])]);
  $('mapSpecial').hidden=!growth||!config.growthSpecial;
  $('mapSize').onchange=()=>{
    $('mapSpecial').disabled=growth&&+$('mapSize').value>=15;
    if($('mapSpecial').disabled) $('mapSpecial').value='';
  };
  $('mapSize').onchange();
  $('mapRich').hidden=growth;
  $('mapOverviewTitle').textContent='Editor de mapa';
  $('mapOverviewDetail').textContent=figure.querySelector('figcaption strong').textContent;
  $('mapStore').hidden=$('mapRecall').hidden=remote;
  mapTools.hidden=false;
  overviewDialog.showModal();
  changeMapTool();
}
function replayDesign() {
  const {design:d,preview}=mapOverview;
  preview.sample=structuredClone(d.source);
  for(const op of d.ops) editGalaxy(preview.sample,d.config,op);
  d.anchor=null;
  mapOverviewStatus('');
  paintMapOverview();
}
$('mapUndo').onclick=()=>{
  const d=mapOverview.design;
  if(d.anchor) return changeMapTool();
  if(d.ops.length) {d.redo.push(d.ops.pop());replayDesign();}
};
$('mapRedo').onclick=()=>{
  const d=mapOverview.design;
  if(d.redo.length) {d.ops.push(d.redo.pop());replayDesign();}
};
async function commitDesign(reset) {
  const d=mapOverview.design;
  if(!reset&&d.anchor) return mapOverviewStatus('Conclua a barreira ou use Desfazer.');
  const ops=reset?[]:[...d.prior,...d.ops];
  if(d.remote) {
    try {
      const room=await lanRequest('design',{key:d.key,ops});
      overviewDialog.close();
      renderLanRoom(lan,room);
    } catch(e) {mapOverviewStatus(e.message);}
  } else {
    lobby.design=ops.length?{key:d.source.editKey,ops}:null;
    if(ops.length&&!lobby.seed.trim()) lobby.seed=lobbySeed;
    overviewDialog.close();
    renderLobby();
  }
}
$('mapApply').onclick=()=>commitDesign(false);
$('mapReset').onclick=()=>{
  if(confirm('Descartar as edições e restaurar o mapa gerado?')) commitDesign(true);
};
function designPoint(event) {
  const q=overviewCoordinates(overviewPoint(event)),size=mapOverview.preview.sample.size;
  return {x:Math.round(q.x*size),y:Math.round(q.y*size)};
}
function designHit(q,erase) {
  const s=mapOverview.preview.sample;
  let best=null,limit=14*s.size/overviewMetrics().side;
  for(const [kind,list] of Object.entries({base:s.starts,zone:s.zones,planet:s.planets,star:s.stars,field:s.fields})) {
    list?.forEach((p,index)=>{
      const distance=dist(q,p);
      if(distance<=limit) {best={kind,index};limit=distance;}
    });
  }
  if(erase&&!best) s.arena?.walls.forEach(([a,b],index)=>{
    const distance=distanceToWall(a,b,q);
    if(distance<=limit) {limit=distance;best={kind:'wall',index};}
  });
  return best;
}
function designAction(q,hit) {
  const {design:d,preview:{sample}}=mapOverview,t=mapTool.value;
  if(t==='wall'&&!d.anchor) {d.anchor=q;mapOverviewStatus('Escolha o ponto final.');paintMapOverview();return;}
  let op={kind:t,index:-1,...q};
  if(t==='wall') {op={...op,...d.anchor,endX:q.x,endY:q.y};d.anchor=null;}
  if(t==='planet') Object.assign(op,{type:+$('mapPlanet').value,grade:+$('mapSize').value,radius:d.config.victory==='growth'?68:+$('mapSize').value,
    rich:+$('mapRich').value,rings:$('mapRings').checked,special:$('mapSpecial').value});
  if(t==='star') op.type=+$('mapStar').value;
  if(['cloud','hole','portal'].includes(t)) Object.assign(op,{kind:'field',type:t});
  if(t==='erase'||t==='move') {
    if(!hit) return;
    Object.assign(op,hit,{remove:t==='erase'});
  }
  if(d.prior.length+d.ops.length>=512) return mapOverviewStatus('Limite de 512 edições atingido.');
  if(editGalaxy(sample,d.config,op)) {
    d.ops.push(op);d.redo=[];
    mapOverviewStatus('Alteração registrada. Clique em Aplicar para salvar na partida.');
  } else mapOverviewStatus('Edição inválida. Confira o espaço livre, os limites e as regras do modo.');
  paintMapOverview();
}

for(const pencil of document.querySelectorAll('.map-pencil')) pencil.onclick=()=>beginDesign(pencil.closest('figure'));
const storedGalaxyKey='ste-editor-v1';
$('mapStore').onclick=()=>{
  const d=mapOverview.design;
  if(d.remote) return;
  const design={key:d.source.editKey,ops:[...d.prior,...d.ops]};
  try {
    if(localStorage.getItem(storedGalaxyKey)&&!confirm('Substituir o mapa guardado neste dispositivo?')) return;
    localStorage.setItem(storedGalaxyKey,JSON.stringify({slots,settings:{...lobby,seed:lobby.seed.trim()||lobbySeed,design}}));
    mapOverviewStatus('Mapa guardado com as regras e participantes. Use Aplicar para jogar.');
  } catch {mapOverviewStatus('Não foi possível guardar o mapa neste dispositivo.');}
};
$('mapRecall').onclick=()=>{
  if(mapOverview.design.remote) return;
  try {
    const saved=JSON.parse(localStorage.getItem(storedGalaxyKey));
    if(!saved) return mapOverviewStatus('Nenhum mapa guardado neste dispositivo.');
    if(!confirm('Carregar o mapa guardado, incluindo regras e participantes? As edições atuais serão descartadas.')) return;
    const sample=generateGalaxy(saved.settings,saved.slots);
    if(sample.editKey!==saved.settings.design.key) throw Error();
    slots=saved.slots;lobby=saved.settings;
    overviewDialog.close();
    renderLobby();
  } catch {mapOverviewStatus('O mapa guardado é incompatível com esta versão.');}
};
