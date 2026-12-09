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
  if(!overviewDialog.open||mapOverview?.figure!==figure) return;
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
  const button=mapOverview?.figure.querySelector('[data-map-expand]');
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
  ctx.strokeStyle='#7792b4';ctx.strokeRect(left+1,top+1,side-2,side-2);
  const coordinates=(point,type,id)=>{
    if(gesture?.target?.type===type&&gesture.target.id===id) return gesture.marker;
    return {x:left+point.x/sample.size*side,y:top+point.y/sample.size*side};
  };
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
overviewCanvas.addEventListener('keydown',event=>{
  const offsets={ArrowLeft:[-70,0],ArrowRight:[70,0],ArrowUp:[0,-70],ArrowDown:[0,70]};
  const offset=offsets[event.key];
  if(offset) {
    const {side}=overviewMetrics();
    positionOverview(mapOverview.x+offset[0]/side,mapOverview.y+offset[1]/side);
    paintMapOverview();
  } else if(['+','=','-','0'].includes(event.key)) {
    if(event.key==='0') fitMapOverview();
    else zoomMapOverview(event.key==='-'?1/1.35:1.35);
  } else return;
  event.preventDefault();
});
overviewCanvas.addEventListener('pointerdown',event=>{
  if(event.button!==0||mapOverview.gesture) return;
  const point=overviewPoint(event),{side,left,top}=overviewMetrics();
  const {sample,editor}=mapOverview.preview;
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
  if(gesture?.pointer!==event.pointerId) return;
  const point=overviewPoint(event),{side,left,top}=overviewMetrics();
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
