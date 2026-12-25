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
  closeMapPalette();mapTools.hidden=true;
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
overviewCanvas.addEventListener('mousedown',event=>{
  if(event.button===1) event.preventDefault();
});
overviewCanvas.addEventListener('pointerdown',event=>{
  const middle=event.button===1;
  if((!middle&&event.button!==0)||mapOverview.gesture) return;
  if(middle) event.preventDefault();
  closeMapPalette();
  const point=overviewPoint(event),{side,left,top}=overviewMetrics();
  const {sample,editor}=mapOverview.preview;
  if(!middle&&mapOverview.design&&mapTool.dataset.value!=='pan') {
    const q=designPoint(event),hit=designHit(q,mapTool.dataset.value==='erase');
    if(mapTool.dataset.value!=='move') {beginBrush(event,point,q);return;}
    if(hit) {
      mapOverview.gesture={pointer:event.pointerId,point,hit};
      overviewCanvas.setPointerCapture(event.pointerId);
      return;
    }
  }
  let target=null,marker=null,nearest=18;
  for(const item of middle?[]:mapPreviewTargets(sample,editor)) {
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
  if(gesture.brush) return traceBrush(gesture,event);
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
  if(gesture.brush) return endBrush(gesture,event);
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
  pan:'Use a roda para ampliar. Segure o botão do meio e arraste com qualquer ferramenta.',
  planet:'Clique para colocar, segure para criar um grupo ou arraste para pintar.',
  star:'Clique no mapa para colocar uma estrela. Máximo de oito.',
  wall:'Arraste para desenhar ou clique em dois pontos para criar uma reta.',
  zone:'Clique em uma área livre para adicionar uma zona de captura. Máximo de 12.',
  erase:'Clique ou arraste para apagar. Preserve as bases, pelo menos um planeta e a última zona.',
  cloud:'Clique para posicionar nebulosas. Elas substituem as nebulosas aleatórias.',
  hole:'Clique para posicionar buracos negros. Eles substituem os aleatórios.',
  portal:'Coloque dois portais. Se colocar apenas um, o outro será sorteado.'
};
const mapIcons={
  move:'M12 2v20M2 12h20M8 6l4-4 4 4M8 18l4 4 4-4M6 8l-4 4 4 4M18 8l4 4-4 4',
  pan:'M7 12V6a1.5 1.5 0 0 1 3 0v5-8a1.5 1.5 0 0 1 3 0v8-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v8a6 6 0 0 1-6 6h-1c-3 0-4-1-6-4l-3-5q0-3 4-1l1 2',
  planet:'M5 13a7 7 0 1 1 3 5M4 12C-9 27 36 5 19 8',
  star:'M12 1l2.5 8.5L23 12l-8.5 2.5L12 23l-2.5-8.5L1 12l8.5-2.5Z',
  wall:'M2 15l5-3 4 4-2 5H4ZM11 6l5-4 5 3-1 6-6 1ZM15 17l3-2 4 3-3 4-4-1ZM3 5l3-2 2 4-4 1Z',
  zone:'M12 4a8 8 0 1 0 .01 0M12 1v6m0 10v6M1 12h6m10 0h6M12 10a2 2 0 1 0 .01 0',
  cloud:'M6 18a5 5 0 1 1 1-10 6 6 0 0 1 11 2 4 4 0 1 1 0 8ZM9 13h.1m4-2h.1m2 4h.1',
  hole:'M21 8C16-4 0 5 6 15c3 5 11 2 10-4s-9-2-5 2M3 16c5 12 21 3 15-7',
  portal:'M12 2a7 10 0 1 0 .01 0M12 6a3 6 0 1 0 .01 0M2 12h4m12 0h4',
  erase:'M3 12l10-10 9 9-10 10H9l-6-6zM7 8l9 9M11 21h11',
  mapUndo:'M8 4L2 10l6 6M3 10h10q8 0 8 9',
  mapRedo:'M16 4l6 6-6 6M21 10H11q-8 0-8 9',
  mapStore:'M3 3h14l4 4v14H3ZM7 3v6h9V3M7 21v-8h10v8',
  mapRecall:'M3 18V4h7l3 3h7v3M3 20l3-9h17l-3 9Z',
  mapReset:'M3 4v6h6M3 10a9 9 0 1 1 2 8',
  mapApply:'M3 12l6 6L21 5'
};
const mapPalette=$('mapPalette');
mapTools.addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(button&&prefs.motion&&!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    button.animate([{transform:'translateY(3px) scale(.96)'},{transform:'translateY(-1px)'},{transform:'none'}],
      {duration:180,easing:'ease-out'});
  }
});
function mapIcon(button,key,label) {
  button.title=label;button.setAttribute('aria-label',label);
  button.innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+mapIcons[key]+'"/></svg>';
}
for(const b of mapTools.querySelectorAll(':scope > button')) {
  mapIcon(b,b.id,b.textContent.replace(/[↶↷]/g,'').trim());
  if(b.id==='mapApply') b.append('Aplicar');
}
function markChoice(group,value) {
  group.dataset.value=String(value);
  for(const b of group.children) b.setAttribute('aria-pressed',String(b.dataset.key===String(value)));
}
function editorOptions(el,items) {
  el.replaceChildren();
  for(const [key,name] of items) {
    const b=document.createElement('button');
    b.type='button';b.dataset.key=key;b.title=name;
    if(el===mapTool) {
      mapIcon(b,key,name);
      if(['planet','star'].includes(key)) {
        b.setAttribute('aria-controls','mapPalette');
        b.setAttribute('aria-expanded','false');
      }
    } else {
      const color=el.id==='mapPlanet'?PLANETS[key].air:el.id==='mapStar'?STELLAR_PROFILES[key].color:
        el.id==='mapSpecial'?GROWTH_SPECIAL[key]?.[1]:null;
      if(color) {
        const orb=document.createElement('i');orb.style.setProperty('--orb',color);
        b.append(orb);
      }
      b.append(name);
    }
    b.onclick=()=>{
      markChoice(el,key);
      if(el===mapTool) {
        const toggle=b.getAttribute('aria-expanded')==='false';
        changeMapTool();
        if(toggle) {
          mapPalette.hidden=false;
          b.setAttribute('aria-expanded','true');
          mapPalette.scrollTop=0;
          mapPalette.querySelector('[data-for]:not([hidden]) button[aria-pressed=true]')?.focus({preventScroll:true});
        }
      } else {
        if(el.id==='mapSize') updateSpecialOptions();
        if(el.id==='mapStar') {closeMapPalette();overviewCanvas.focus();}
      }
    };
    el.append(b);
  }
  markChoice(el,items[0][0]);
}
function updateSpecialOptions() {
  const legendary=mapOverview.design.config.victory==='growth'&&+$('mapSize').dataset.value>=15;
  $('mapSpecial').hidden=legendary||!mapOverview.design.config.growthSpecial||mapOverview.design.config.victory!=='growth';
  if(legendary) markChoice($('mapSpecial'),'');
}
function closeMapPalette() {
  mapPalette.hidden=true;
  for(const b of mapTool.querySelectorAll('[aria-expanded]')) b.setAttribute('aria-expanded','false');
}
$('mapReady').onclick=()=>{closeMapPalette();overviewCanvas.focus();};
overviewDialog.addEventListener('cancel',e=>{
  const g=mapOverview?.gesture;
  if(g?.brush) {
    e.preventDefault();mapOverview.gesture=null;endBrush(g,e);
    if(overviewCanvas.hasPointerCapture(g.pointer)) overviewCanvas.releasePointerCapture(g.pointer);
    return;
  }
  if(mapOverview?.design?.anchor) {e.preventDefault();changeMapTool();return;}
  if(!mapPalette.hidden) {e.preventDefault();closeMapPalette();mapTool.querySelector('[aria-pressed=true]').focus();}
});
function changeMapTool() {
  const d=mapOverview.design,t=mapTool.dataset.value;
  closeMapPalette();
  d.anchor=null;
  $('brushGap').hidden=['move','pan','wall','erase'].includes(t);
  $('mapOverviewHelp').textContent=mapTool.querySelector('[aria-pressed=true]').title+' · '+toolHelp[t]+(['star','hole','cloud','zone','portal'].includes(t)?' Arraste para repetir.':'');
  for(const el of mapTools.querySelectorAll('[data-for]')) el.hidden=el.dataset.for!==t;
  mapOverviewStatus(d.config.design&&d.config.design.key!==d.source.editKey?'As edições anteriores estão inativas. Aplicar substituirá o mapa anterior.':'');
  paintMapOverview();
}

function beginDesign(figure) {
  const remote=figure.id==='lanMapProfile';
  const config=remote?lan.room.settings:lobby;
  const source=mapPreviews.get(figure.querySelector('canvas'))?.sample;
  if(!source||remote&&(lan.id!==0||lan.previewKey!==lan.room.previewKey)) return;
  const growth=config.victory==='growth';
  const d={remote,config,source,key:remote?lan.previewKey:null,ops:[],groups:[],redo:[],anchor:null,
    prior:config.design?.key===source.editKey?config.design.ops:[]};
  mapOverview={figure,zoom:1,x:.5,y:.5,gesture:null,frame:0,design:d,preview:{sample:structuredClone(source)}};
  editorOptions($('brushGap'),[[1,'Junto'],[1.5,'Médio'],[2.25,'Amplo']]);
  editorOptions(mapTool,[['move','Mover'],['pan','Navegar'],['planet','Planeta'],['wall','Barreira de meteoros'],
    ...(config.victory==='zones'?[['zone','Zona de captura']]:[]),...(!growth&&config.stars?[['star','Estrela']]:[]),['cloud','Nebulosa'],['hole','Buraco negro'],['portal','Portal'],['erase','Apagar']]);
  editorOptions($('mapPlanet'),PLANETS.map((p,i)=>[i,p.name]));
  editorOptions($('mapStar'),STELLAR_PROFILES.map((p,i)=>[i,p.name]));
  editorOptions($('mapSize'),growth?GROWTH_WORLDS.slice(0,config.growthLegendary?20:15).map((w,i)=>[i,'Nível '+(i+1)]):
    [[68,'Médio'],[40,'Pequeno'],[110,'Grande'],[190,'Gigante']]);
  editorOptions($('mapSpecial'),[['','Comum'],...Object.entries(GROWTH_SPECIAL).map(([k,v])=>[k,v[0]])]);
  editorOptions($('mapRich'),[[1,'Normal'],[.5,'×0,5'],[2,'×2'],[4,'×4']]);
  $('mapSize').setAttribute('aria-label',growth?'Nível':'Tamanho');
  $('mapRings').checked=false;
  updateSpecialOptions();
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
  if(d.ops.length) {d.redo.push(d.ops.splice(-d.groups.pop()));replayDesign();}
};
$('mapRedo').onclick=()=>{
  const d=mapOverview.design;
  if(d.redo.length) {const batch=d.redo.pop();d.groups.push(batch.length);d.ops.push(...batch);replayDesign();}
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
// Space samples by distance rather than pointer event frequency.
function beginBrush(event,point,q) {
  const d=mapOverview.design,tool=mapTool.dataset.value;
  const scale=mapOverview.preview.sample.size/overviewMetrics().side;
  const r=d.config.victory==='growth'?30+10*Number($('mapSize').dataset.value):Number($('mapSize').dataset.value);
  const gap={planet:2*r+55,cloud:835,hole:675,portal:225,star:2*STELLAR_PROFILES[$('mapStar').dataset.value].r+55,
    zone:2*clamp(mapOverview.preview.sample.size*.035,145,290)+55};
  const step=tool==='wall'?Math.max(90,scale*16):tool==='erase'?Math.max(2,scale*6):
    Math.max(scale*12,gap[tool])*Number($('brushGap').dataset.value);
  const g=mapOverview.gesture={pointer:event.pointerId,point,brush:true,tool,start:d.ops.length,
    last:q,step,redo:d.redo,anchor:d.anchor,drag:false};
  overviewCanvas.setPointerCapture(event.pointerId);
  if(tool==='wall') return;
  designAction(q,tool==='erase'?designHit(q,true):null,g);
  paintMapOverview();
  if(tool==='planet'&&d.ops.length>g.start) {
    let i=0;
    function scatter() {
      if(mapOverview?.gesture!==g||g.drag||i>=12||d.prior.length+d.ops.length>=512) return;
      const angle=i*Math.PI/3,rad=step*(1+Math.floor(i/6));
      const target={x:Math.round(q.x+rad*Math.cos(angle)),y:Math.round(q.y+rad*Math.sin(angle))};
      designAction(target,null,g);
      i++;
      showStroke(g);
      g.timer=setTimeout(scatter,135);
    }
    g.timer=setTimeout(scatter,500);
  }
}
function showStroke(g) {
  const d=mapOverview.design,count=d.ops.length-g.start;
  paintMapOverview();
  if(count) mapOverviewStatus('Traço · '+count+
    ' · '+(512-d.prior.length-d.ops.length)+' edições livres · Esc cancela');
}
function traceBrush(g,event,finish=false) {
  if(!g.drag&&dist(g.point,overviewPoint(event))<4) return;
  g.drag=true;
  clearTimeout(g.timer);
  const q=designPoint(event),d=mapOverview.design;
  if(g.anchor) return;
  let length=dist(g.last,q);
  while(length>=g.step&&d.prior.length+d.ops.length<512) {
    const t=g.step/length;
    const p={x:Math.round(g.last.x+(q.x-g.last.x)*t),y:Math.round(g.last.y+(q.y-g.last.y)*t)};
    if(g.tool==='wall') d.anchor=g.last;
    designAction(p,g.tool==='erase'?designHit(p,true):null,g);
    g.last=p;
    length=dist(g.last,q);
  }
  if(finish&&g.tool==='wall'&&length>=70) {
    d.anchor=g.last;
    designAction(q,null,g);
  }
  showStroke(g);
  if(!finish&&g.tool==='wall') {
    const {left,top,side}=overviewMetrics(),k=side/mapOverview.preview.sample.size;
    overviewCtx.beginPath();overviewCtx.moveTo(left+g.last.x*k,top+g.last.y*k);
    overviewCtx.lineTo(left+q.x*k,top+q.y*k);overviewCtx.strokeStyle='#ffcf86';overviewCtx.lineWidth=2;overviewCtx.stroke();
  }
}
function endBrush(g,event) {
  clearTimeout(g.timer);
  const d=mapOverview.design;
  if(event.type!=='pointerup') {
    d.ops.length=g.start;d.redo=g.redo;
    replayDesign();
    mapOverviewStatus('Traço cancelado.');
    return;
  }
  traceBrush(g,event,true);
  if(g.tool==='wall'&&(!g.drag||g.anchor)) {
    designAction(designPoint(event),null);
    return;
  }
  const count=d.ops.length-g.start;
  if(count) d.groups.push(count);
  if(g.tool==='wall'&&mapOverview.preview.sample.arena?.walls.length>=256) {
    paintMapOverview();mapOverviewStatus('Limite de 256 segmentos atingido.');return;
  }
  mapOverviewStatus(d.prior.length+d.ops.length>=512?'Limite de 512 edições atingido.':
    count?'Alterações no traço: '+count+' · Desfazer remove o traço inteiro.':'Sem alterações. Confira o espaço livre e os limites da ferramenta.');
  paintMapOverview();
}

function designAction(q,hit,brush=null) {
  const {design:d,preview:{sample}}=mapOverview,t=mapTool.dataset.value;
  if(t==='wall'&&!d.anchor) {d.anchor=q;mapOverviewStatus('Escolha o ponto final.');paintMapOverview();return;}
  let op={kind:t,index:-1,...q};
  if(t==='wall') {op={...op,...d.anchor,endX:q.x,endY:q.y};d.anchor=null;}
  if(t==='planet') Object.assign(op,{type:+$('mapPlanet').dataset.value,grade:+$('mapSize').dataset.value,radius:d.config.victory==='growth'?68:+$('mapSize').dataset.value,
    rich:+$('mapRich').dataset.value,rings:$('mapRings').checked,special:$('mapSpecial').dataset.value});
  if(t==='star') op.type=+$('mapStar').dataset.value;
  if(['cloud','hole','portal'].includes(t)) Object.assign(op,{kind:'field',type:t});
  if(t==='erase'||t==='move') {
    if(!hit) return;
    Object.assign(op,hit,{remove:t==='erase'});
  }
  if(d.prior.length+d.ops.length>=512) return mapOverviewStatus('Limite de 512 edições atingido.');
  if(editGalaxy(sample,d.config,op)) {
    d.ops.push(op);d.redo=[];
    if(brush) return;
    d.groups.push(1);
    mapOverviewStatus('Alteração registrada. Clique em Aplicar para salvar na partida.');
  } else if(brush) return;
  else mapOverviewStatus('Edição inválida. Confira o espaço livre, os limites e as regras do modo.');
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

overviewDialog.addEventListener('keydown',e=>{
  if(!mapOverview?.design||mapOverview.gesture||!(e.ctrlKey||e.metaKey)) return;
  if(e.code!=='KeyZ'&&e.code!=='KeyY') return;
  e.preventDefault();e.stopPropagation();
  $(e.shiftKey||e.code==='KeyY'?'mapRedo':'mapUndo').click();
});
