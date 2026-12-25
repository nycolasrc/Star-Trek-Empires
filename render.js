const shipCache=new Map();
const canvas = (width,height=width) => Object.assign(document.createElement('canvas'),{width,height});
const zoomLevels={tactical:1.05,strategy:.48,galaxy:.12};
let view={x:0,y:0,zoom:1,mode:'tactical',goal:1};
let renderTime=0;
let shipBlend=1;
let worldWidth=0,worldHeight=0;
let landingBase=null, landingW=0, landingH=0;
let miniAt=0, pixelRatio=1;
const worldCtx=$('world').getContext('2d',{alpha:false});
const miniCtx=$('mini').getContext('2d',{alpha:false});
const galaxyCtx=$('galaxy').getContext('2d',{alpha:false});
const STAR_TILE={width:2300,height:1600};
const starColors=['#b7d2f1','#8cc9fa','#ffdbb6','#d4d2ff','#f2f8ff'];
const starSprites=new Map();
const fixedStars=range(3,layer=>{
  const random=seeded(22+layer*23451);
  const movement=[{x:-.32,y:.09},{x:-.77,y:.27},{x:-1.65,y:.51}][layer];
  const parallax=[.027,.061,.111][layer];
  const stars=range([690,400,158][layer],()=>{
    const x=random()*STAR_TILE.width,y=random()*STAR_TILE.height;
    const size=random(),phase=random()*TAU;
    const tint=Math.floor(random()*starColors.length);
    const form=layer===0?0:layer===2&&size>.77?2:1;
    return {x,y,size,phase,tint,form};
  });
  return {movement,parallax,stars};
});
const eventColors={fog:'#0b121e',memory:'#1a2d44'};
const rgb = hex => [1,3,5].map(index=>parseInt(hex.slice(index,index+2),16));
function resetCanvas(element,context,limit=2) {
  const ratio=Math.min(window.devicePixelRatio||1,limit);
  const w=element.clientWidth,h=element.clientHeight;
  if(element.width!==Math.round(w*ratio)||element.height!==Math.round(h*ratio)) {
    element.width=Math.round(w*ratio);element.height=Math.round(h*ratio);
  }
  context.setTransform(ratio,0,0,ratio,0,0);
  return [w,h,ratio];
}
function circle(ctx,x,y,r) {ctx.beginPath();ctx.arc(x,y,Math.max(0,r),0,TAU);}
function fract(value){return value-Math.floor(value);}
function cellNoise(x,y,seed) {
  let n=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(seed|0,69069);
  n=Math.imul(n^(n>>>13),1274126177);
  return ((n^(n>>>16))>>>0)/4294967295;
}
function noise(x,y,seed,wrap=0) {
  const ix=Math.floor(x),iy=Math.floor(y);
  const fx=x-ix,fy=y-iy;
  const a=fx*fx*(3-2*fx), b=fy*fy*(3-2*fy);
  const x1=wrap?((ix%wrap)+wrap)%wrap:ix, x2=wrap?(x1+1)%wrap:ix+1;
  const c=cellNoise(x1,iy,seed)*(1-a)+cellNoise(x2,iy,seed)*a;
  const d=cellNoise(x1,iy+1,seed)*(1-a)+cellNoise(x2,iy+1,seed)*a;
  return c*(1-b)+d*b;
}
function field(x,y,seed) {
  return noise(x,y,seed)*.52+noise(x*2.03,y*2.03,seed+24)*.25+
    noise(x*5.9,y*5.9,seed+57)*.15+noise(x*12.6,y*12.6,seed+117)*.08;
}

function landingSky(width,height) {
  const image=canvas(width,height);
  const ctx=image.getContext('2d');
  ctx.fillStyle='#080d19';ctx.fillRect(0,0,width,height);
  const random=seeded(5710152);
  const small=canvas(320,Math.max(145,Math.round(height/width*320)));
  const surface=small.getContext('2d');
  const pixels=surface.createImageData(small.width,small.height);
  const centerX=width*.713,centerY=height*.455;
  const diameter=Math.min(width*.52,height*.9);
  const rotate=-.29, co=Math.cos(rotate), si=Math.sin(rotate);
  for(let y=0;y<small.height;y++) for(let x=0;x<small.width;x++) {
    const sx=(x/small.width*width-centerX)/(diameter*.58),sy=(y/small.height*height-centerY)/(diameter*.58);
    const rx=sx*co+sy*si,ry=(sy*co-sx*si)*1.62;
    const radius=Math.hypot(rx,ry), angle=Math.atan2(ry,rx);
    const turbulence=field(rx*3.9+11,ry*3.9+13,918);
    const channels=.53+.47*Math.sin(angle*3.0-radius*8.0+turbulence*2.2);
    const glow=Math.exp(-radius*radius*1.15)*Math.pow(channels,2)*(turbulence*.65+.15)*.82;
    const halo=Math.exp(-radius*radius*.86)*(.1+turbulence*.15);
    const core=Math.exp(-radius*radius*22)*(.52+turbulence*.28);
    const cloud=Math.max(0,turbulence-.39)*Math.max(0,1-radius*.55);
    const purple=.5+.5*Math.sin(angle+radius*2);
    const i=(y*small.width+x)*4;
    pixels.data[i]=7+glow*(64+purple*38)+cloud*28+core*153+halo*30;
    pixels.data[i+1]=12+glow*(124-purple*37)+cloud*40+core*177+halo*45;
    pixels.data[i+2]=25+glow*157+cloud*96+core*202+halo*46;
    pixels.data[i+3]=255;
  }
  surface.putImageData(pixels,0,0);
  ctx.drawImage(small,0,0,width,height);
  const pool=['#80c9e4','#b4caf5','#c2b4ed','#87e6e2','#f2d4cd','#eff8ff'];
  for(let i=0;i<7600;i++) {
    let sx=random()*width,sy=random()*height;
    let strength=random();
    if(i>1000) {
      const radius=Math.pow(random(),.92)*1.2;
      const angle=(i%3)*TAU/3+radius*2.66+(random()-.5)*(.15+radius*.86);
      const x=Math.cos(angle)*radius, y=Math.sin(angle)*radius*.62;
      sx=centerX+(x*co-y*si)*diameter*.57;
      sy=centerY+(x*si+y*co)*diameter*.57;
      strength*=.84+Math.exp(-radius*3)*.28;
    }
    ctx.fillStyle=pool[i%pool.length];
    ctx.globalAlpha=.06+strength*.55;
    const size=strength>.90?1.45:strength>.59?.95:.6;
    ctx.fillRect(sx,sy,size,size);
    if(i%247===0) {
      ctx.globalAlpha=.21;
      ctx.fillRect(sx-3,sy+.34,8,.65);
      ctx.fillRect(sx+.34,sy-3,.65,8);
    }
  }
  ctx.globalAlpha=1;
  ctx.strokeStyle='#7bb7d02a';ctx.lineWidth=1;
  for(const multiplier of [.55,.73,.91,1.08]) {
    ctx.beginPath();
    ctx.ellipse(centerX,centerY,diameter*.56*multiplier,diameter*.39*multiplier,rotate,0,TAU);
    ctx.stroke();
  }
  ctx.strokeStyle='#89bcd224';ctx.setLineDash([1,8]);
  ctx.beginPath();ctx.moveTo(centerX-diameter*.65,centerY);ctx.lineTo(centerX+diameter*.59,centerY);
  ctx.moveTo(centerX,centerY-diameter*.49);ctx.lineTo(centerX,centerY+diameter*.47);ctx.stroke();ctx.setLineDash([]);
  const bright=[[.61,.30],[.85,.22],[.86,.60],[.68,.68],[.93,.40]];
  for(const [x0,y0] of bright) {
    const x=x0*width,y=y0*height;
    const blur=ctx.createRadialGradient(x,y,0,x,y,13);blur.addColorStop(0,'#8af4ff69');blur.addColorStop(1,'#8af4ff00');
    ctx.fillStyle=blur;ctx.fillRect(x-13,y-13,26,26);ctx.fillStyle='#e5fbfd';ctx.fillRect(x-1,y-1,2,2);
    ctx.strokeStyle='#8df3ea8f';ctx.strokeRect(x-4.5,y-4.5,9,9);
    ctx.beginPath();ctx.moveTo(x+6,y-6);ctx.lineTo(x+15,y-15);ctx.lineTo(x+35,y-15);ctx.stroke();
  }
  return image;
}
function drawLanding() {
  const [width,height]=resetCanvas($('galaxy'),galaxyCtx,1.25);
  if(!width||!height) return;
  if(width!==landingW||height!==landingH) {
    landingBase=landingSky(width,height);landingW=width;landingH=height;
  }
  galaxyCtx.drawImage(landingBase,0,0,width,height);
  const t=prefs.motion?renderTime:0;
  drawStars(galaxyCtx,width,height,t*.28,0,0,.45);
  if(prefs.motion) {
    for(let i=0;i<2;i++) {
      const fraction=fract(t*.018+i*.46);
      const x=width*(.46+fraction*.49),y=height*(.81-i*.50-fraction*.16);
      galaxyCtx.strokeStyle='#7fecf77a';galaxyCtx.beginPath();galaxyCtx.moveTo(x-29,y+8);
      galaxyCtx.lineTo(x,y);galaxyCtx.stroke();
      galaxyCtx.save();galaxyCtx.translate(x,y);galaxyCtx.rotate(-.27);
      galaxyCtx.imageSmoothingEnabled=false;galaxyCtx.drawImage(shipSprite(i,'scout'),-8,-8,16,16);galaxyCtx.restore();
    }
  }
}
function starSprite(form,tint) {
  const key=form*starColors.length+tint;
  if(starSprites.has(key)) return starSprites.get(key);
  const size=[5,11,19][form],star=canvas(size),ctx=star.getContext('2d');
  const center=Math.floor(size/2),radius=center+.3;
  const hex=starColors[tint];
  for(let y=-center;y<=center;y++) for(let x=-center;x<=center;x++) {
    const distance=Math.hypot(x,y);
    if(distance>radius) continue;
    let brightness=(1-distance/radius)**3*(form===0?.58:.65);
    if(form===2&&(x===0||y===0)) brightness=Math.max(brightness,.62*(1-distance/radius)**1.35);
    if(form===2&&Math.abs(x)===Math.abs(y)&&distance<5) brightness=Math.max(brightness,.26*(1-distance/5));
    if(distance<.2) brightness=.99;
    if(brightness<.022) continue;
    ctx.fillStyle=hex+Math.round(brightness*255).toString(16).padStart(2,'0');
    ctx.fillRect(center+x,center+y,1,1);
  }
  starSprites.set(key,star);
  return star;
}
function drawStars(ctx,width,height,t,cameraX,cameraY,scale=1) {
  const {width:tileW,height:tileH}=STAR_TILE;
  ctx.save();
  ctx.imageSmoothingEnabled=true;
  for(const {movement,parallax,stars} of fixedStars) {
    const offsetX=movement.x*t-cameraX*parallax;
    const offsetY=movement.y*t-cameraY*parallax;
    const limit=Math.ceil(stars.length*prefs.particles/100*(scale===1&&game?[1,.52,.22][runtime.detail||0]:1));
    for(let i=0;i<limit;i++) {
      const {x,y,size,phase,tint,form}=stars[i];
      const directionX=fract((x+offsetX)/tileW)*tileW;
      const directionY=fract((y+offsetY)/tileH)*tileH;
      const sprite=starSprite(form,tint);
      const side=[2.9,6.4,13.5][form]*(.70+size*.52);
      const half=side/2;
      ctx.globalAlpha=(.25+size*.47)*(.87+.13*Math.sin(t*(.41+size*.64)+phase))*scale;
      for(let drawX=directionX-tileW;drawX<width+half;drawX+=tileW) {
        if(drawX<-half) continue;
        for(let drawY=directionY-tileH;drawY<height+half;drawY+=tileH) {
          if(drawY>=-half) ctx.drawImage(sprite,drawX-half,drawY-half,side,side);
        }
      }
    }
  }
  ctx.restore();
}
function shipSprite(civ,kind,structure=false,fleetColor=null,compact=false) {
  if(militaryKinds.includes(kind)) return militarySprite(civ,kind,prefs.motion&&prefs.stationMotion?renderTime:0);
  const key=civ+':'+kind+':'+(fleetColor??'')+(compact?':compact':'');
  if(shipCache.has(key)) return shipCache.get(key);
  const station=structure&&hasStationArt(kind);
  const defenseYard=structure&&kind==='shipyard';
  const hangar=structure&&kind==='hangar';
  const sprite=canvas(station&&kind!=='base'?104:hangar?96:kind==='apollo'?88:structure&&kind==='base'?160:station||defenseYard||kind==='worker'||kind==='science'||kind==='scout'||kind==='anchor'||kind==='satellite'?64:40),ctx=sprite.getContext('2d');
  const [shadow,mid,light,edge]=CIVS[civ].hull;
  const glow=CIVS[civ].engine;
  const mark=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
  const polygon=(points,color)=>{ctx.fillStyle=color;ctx.beginPath();for(const [x,y] of points) ctx.lineTo(x,y);ctx.closePath();ctx.fill();};
  const hull=UNIT[kind]?.index??0;
  const heavy=hull>=5;
  const art=structure?FACILITY_ART[kind]:null;
  if(structure&&kind==='base') {
    paintCommandBase(ctx,civ);
  } else if(hangar) {
    paintHangar(ctx,civ);
  } else if(station) {
    paintStation(ctx,civ,kind);
  } else if(defenseYard) {
    paintDefenseYard(ctx,civ,fleetColor);
  } else if(!structure&&kind==='worker') {
    paintWorker(ctx,civ,fleetColor,compact);
  } else if(!structure&&kind==='science') {
    paintMerchant(ctx,civ,compact);
  } else if(!structure&&kind==='scout') {
    paintScout(ctx,civ,compact);
  } else if(!structure&&kind==='satellite') {
    paintSatellite(ctx,civ,compact);
  } else if(!structure&&kind==='mothership') {
    polygon([[2,12],[12,12],[17,5],[28,5],[37,13],[39,20],[37,27],[28,35],[17,35],[12,28],[2,28]],shadow);
    polygon([[5,14],[14,14],[19,8],[27,8],[35,15],[37,20],[35,25],[27,32],[19,32],[14,26],[5,26]],mid);
    polygon([[13,19],[22,10],[31,15],[35,20],[31,25],[22,30]],light);
    mark(2,15,7,3,glow);mark(2,22,7,3,glow);
    mark(20,16,9,8,shadow);mark(22,18,5,4,'#ffe6a1');
  } else if(!structure&&kind==='anchor') {
    paintTug(ctx,civ,compact);
  } else if(kind==='apollo') {
    paintApollo(ctx,civ);
  } else if(civ===FERENGI&&!structure&&!UNIT[kind]?.collector&&!UNIT[kind]?.tug) {
    paintFerengiShip(ctx,kind,fleetColor);
  } else if(art) {
    paintRoleSprite(ctx,art,civ,fleetColor??art.color);
  } else if(civ===0) {
    const width=heavy?13:11;
    for(const side of [-1,1]) {
      mark(5,20+side*width-2,heavy?22:16,5,shadow);
      mark(7,20+side*width-1,heavy?18:13,3,light);
      mark(6,20+side*width-1,4,2,glow);
      mark(11,side<0?20-width:20,4,width,mid);
    }
    mark(8,17,24,6,shadow);
    ctx.fillStyle=mid;ctx.beginPath();ctx.ellipse(26,20,heavy?10:8,heavy?11:8,0,0,TAU);ctx.fill();
    ctx.fillStyle=light;ctx.beginPath();ctx.ellipse(26,20,heavy?8:6,heavy?9:6,0,0,TAU);ctx.fill();
    mark(22,18,8,4,edge);mark(25,19,4,2,glow);mark(5,19,4,2,glow);
  } else if(civ===1) {
    const w=heavy?16:13;
    polygon([[4,20-w],[18,13],[24,17],[35,17],[38,20],[35,23],[24,23],[18,27],[4,20+w],[9,24],[9,16]],shadow);
    polygon([[5,20-w],[18,14],[24,18],[35,18],[35,22],[24,22],[18,26],[5,20+w],[10,23],[10,17]],mid);
    for(const side of [-1,1]) {
      mark(7,20+side*(w-3),5,2,glow);mark(12,20+side*5,7,2,light);
    }
    mark(14,18,12,4,edge);mark(30,19,5,2,glow);
  } else if(civ===2) {
    const extent=heavy?29:21;
    const left=20-Math.floor(extent/2), top=left;
    if(hull===5) {ctx.fillStyle=mid;circle(ctx,20,20,14);ctx.fill();}
    else {
      mark(left,top,extent,extent,shadow);mark(left+2,top+2,extent-4,extent-4,mid);
    }
    for(let y=top+2;y<top+extent-3;y+=5) for(let x=left+2;x<left+extent-3;x+=5) {
      if(hull===5&&Math.hypot(x-20,y-20)>11) continue;
      mark(x,y,3,3,(x+y)%4===0?glow:(x+y)%3===0?light:shadow);
    }
    mark(left+extent-5,15,3,10,light);mark(left,18,2,4,glow);
  } else {
    const w=heavy?16:12;
    polygon([[4,20-w],[14,20-w],[26,12],[34,13],[38,20],[34,27],[26,28],[14,20+w],[4,20+w],[11,24],[19,20],[11,16]],shadow);
    polygon([[7,21-w],[14,21-w],[26,14],[33,15],[36,20],[33,25],[26,26],[14,19+w],[7,19+w],[15,24],[22,20],[15,16]],mid);
    for(const side of [-1,1]) {
      mark(11,20+side*(w-2),5,2,light);mark(22,20+side*5,6,2,glow);
    }
    mark(24,18,8,4,edge);mark(30,19,4,2,glow);
  }
  shipCache.set(key,sprite);return sprite;
}
const mapPreviews=new WeakMap();
const mapPreviewProject=(width,height,x,y)=>[width*(.5+(x-y)*.46),height*(.5+(x+y-1)*.45)];
function makePreviewEditor(config,move) {
  if(config.design) return null;
  const bases=initialPlacement(config)==='custom'&&!['maze','realms'].includes(config.shape);
  const zones=config.victory==='zones'&&config.zoneLayout==='custom';
  return bases||zones?{bases,zones,move}:null;
}
function drawPreviewMap() {
  const config={...lobby,seed:lobby.seed.trim()||lobbySeed};
  const sample=generateGalaxy(config,slots);

  const editor=makePreviewEditor(config,(target,id,position)=>{
    const updated=moveMapPreviewPoint(config,sample,target,id,position);
    if(!updated) {
      const message='Escolha uma posição livre, longe das bordas e dos outros marcadores.';
      $('mapProfile').querySelector('.map-edit-help').textContent=message;
      mapOverviewStatus(message);
      return;
    }
    lobby.customStarts=updated.customStarts;
    lobby.customZones=updated.customZones;
    drawPreviewMap();
  });
  renderMapPreview($('mapProfile'),config.map,sample,editor);
}
function renderMapPreview(figure,map,sample,editor=null) {
  const element=figure.querySelector('canvas');
  if(!mapPreviews.has(element)) bindMapPreview(element);
  const state={sample,editor,drag:null,frame:0};
  mapPreviews.set(element,state);
  element.classList.toggle('map-editable',Boolean(editor));
  element.classList.remove('map-dragging');
  const help=figure.querySelector('.map-edit-help');
  help.hidden=!editor;
  if(editor) help.textContent='Arraste '+(editor.bases&&editor.zones?'as bases e as zonas':editor.bases?'as bases':'as zonas')+' para escolher suas posições.';
  const label=sample.arena?.shape==='realms'?sample.starts.length+' reinos':MAP_SHAPES.find(([id])=>id===sample.arena?.shape)?.[1];
  figure.querySelector('figcaption strong').textContent=MAPS.find(item=>item[0]===map)[1]+(label?' · '+label:'');
  figure.querySelector('figcaption span').textContent=number(sample.size)+' × '+number(sample.size)+' · '+
    number(sample.planetCount??sample.planets.length)+' planetas · '+sample.stars.length+(sample.stars.length===1?' estrela':' estrelas')+
    (sample.zones?' · '+sample.zones.length+(sample.zones.length===1?' zona':' zonas'):'');
  figure.querySelector('.zone-key').hidden=!sample.zones;
  const pencil=figure.querySelector('.map-pencil');
  const design=figure.id==='lanMapProfile'?lan?.room.settings.design:lobby.design;
  if(design) {
    help.hidden=false;
    help.textContent=design.key===sample.editKey?'Mapa personalizado · Use o lápis para editar.':
      'Edições inativas. Volte à configuração e aos participantes originais para recuperá-las.';
  }
  pencil.disabled=false;
  pencil.hidden=figure.id==='lanMapProfile'&&lan?.id!==0;
  figure.querySelector('[data-map-expand]').disabled=false;
  paintMapPreview(element,state);
  refreshMapOverview(figure);
}
function mapPreviewPointer(element,event) {
  const rect=element.getBoundingClientRect();
  const scale=Math.min(rect.width/element.width,rect.height/element.height);
  return {x:(event.clientX-rect.left-(rect.width-element.width*scale)/2)/scale,
    y:(event.clientY-rect.top-(rect.height-element.height*scale)/2)/scale};
}
function mapPreviewTargets(sample,editor) {
  const targets=[];
  if(editor?.bases) for(const base of sample.starts) targets.push({type:'base',id:base.slot.id,point:base});
  if(editor?.zones) for(const zone of sample.zones??[]) targets.push({type:'zone',id:zone.id,point:zone});
  return targets;
}
function bindMapPreview(element) {
  element.addEventListener('pointerdown',event=>{
    const state=mapPreviews.get(element);
    if(!state.editor||event.button!==0||state.drag) return;
    const {sample,editor}=state,point=mapPreviewPointer(element,event);
    const targets=mapPreviewTargets(sample,editor);
    for(const target of targets) {
      const [x,y]=mapPreviewProject(element.width,element.height,target.point.x/sample.size,target.point.y/sample.size);
      Object.assign(target,{x,y,distance:Math.hypot(x-point.x,y-point.y)});
    }
    const hit=targets.sort((a,b)=>a.distance-b.distance)[0];
    if(!hit||hit.distance>20) return;
    state.drag={...hit,pointer:event.pointerId,offsetX:hit.x-point.x,offsetY:hit.y-point.y};
    element.setPointerCapture(event.pointerId);
    element.classList.add('map-dragging');
    event.preventDefault();
  });
  element.addEventListener('pointermove',event=>{
    const state=mapPreviews.get(element),drag=state.drag;
    if(drag?.pointer!==event.pointerId) return;
    const point=mapPreviewPointer(element,event);
    drag.x=point.x+drag.offsetX;
    drag.y=point.y+drag.offsetY;
    if(!state.frame) state.frame=requestAnimationFrame(()=>{
      state.frame=0;
      if(mapPreviews.get(element)===state) paintMapPreview(element,state);
    });
  });
  function end(event) {
    const state=mapPreviews.get(element),drag=state.drag;
    if(drag?.pointer!==event.pointerId) return;
    state.drag=null;
    element.classList.remove('map-dragging');
    paintMapPreview(element,state);
    if(event.type!=='pointerup') return;
    const point=mapPreviewPointer(element,event);
    const x=point.x+drag.offsetX,y=point.y+drag.offsetY;
    const [startX,startY]=mapPreviewProject(element.width,element.height,drag.point.x/state.sample.size,drag.point.y/state.sample.size);
    if(Math.hypot(x-startX,y-startY)<3) return;
    const across=(x/element.width-.5)/.46,along=(y/element.height-.5)/.45+1;
    state.editor.move(drag.type,drag.id,{x:(along+across)/2,y:(along-across)/2});
  }
  element.addEventListener('pointerup',end);
  element.addEventListener('pointercancel',end);
  element.addEventListener('lostpointercapture',end);
}
function animateMapPreview() {
  if(currentPage!=='lobby'&&currentPage!=='lan') return;
  const figure=$(currentPage==='lan'?'lanMapProfile':'mapProfile');
  const element=figure.querySelector('canvas'),state=mapPreviews.get(element);
  if(!state?.sample.zones?.length||!element.clientWidth||renderTime-state.paintedAt<1/16) return;
  paintMapPreview(element,state);
}
function drawSpace(ctx,x,y,scale,mini=false) {
  const s=game.space;
  if(!s) return;
  const k=mini?1:1/view.zoom;
  ctx.save();
  ctx.translate(x,y);
  for(const f of [...s.fields,s.crate&&{...s.crate,kind:'crate'},s.storm&&{...s.storm,kind:'storm'},s.nova&&{...s.nova,kind:'nova'},s.helioNova&&{...s.helioNova,kind:'nova',helio:true}]) {
    if(!f||(mini&&!miniVisible(f.kind))) continue;
    const [color,label]={
      cloud:['#ad92ff','Nebulosa'],hole:['#ff9e67','Buraco negro'],portal:['#66eaff','Portal'],
      crate:['#6bf7ad','Suprimentos'],storm:['#ffd676','Tempestade solar'],nova:['#ff626e','Supernova']
    }[f.kind];
    const r=Math.max(f.r*scale,(mini?3:7)*k);
    ctx.save();ctx.translate(f.x*scale,f.y*scale);
    ctx.strokeStyle=color;ctx.lineWidth=1.5*k;
    if(f.helio) {
      ctx.fillStyle='#ff471e30';circle(ctx,0,0,r);ctx.fill();ctx.stroke();
      circle(ctx,0,0,r*clamp((f.end-game.time)/10,0,1));ctx.stroke();
    } else if(!mini&&cosmicField(ctx,f.kind,r,k)) { /* sprite */ }
    else if(f.kind==='nova') {
      ctx.fillStyle=color+'30';ctx.fillRect(-r,-r,2*r,2*r);ctx.strokeRect(-r,-r,2*r,2*r);
    } else if(f.kind==='crate') {
      ctx.fillStyle='#0c362e';ctx.fillRect(-r/2,-r/2,r,r);ctx.strokeRect(-r/2,-r/2,r,r);
      ctx.fillStyle=color;ctx.fillRect(-r*.3,-r*.07,r*.6,r*.14);ctx.fillRect(-r*.07,-r*.3,r*.14,r*.6);
    } else {
      const glow=ctx.createRadialGradient(0,0,0,0,0,r);
      glow.addColorStop(0,color+'68');glow.addColorStop(.66,color+'38');glow.addColorStop(1,color+'08');
      ctx.fillStyle=glow;circle(ctx,0,0,r);ctx.fill();
      if(f.kind==='hole'||f.kind==='portal') {
        ctx.save();ctx.rotate(-.4);
        for(let i=0;i<3;i++) {
          ctx.beginPath();ctx.ellipse(0,0,r*(.44+i*.13),r*(.23+i*.095),0,0,TAU);ctx.stroke();
        }
        ctx.fillStyle=f.kind==='hole'?'#01010a':'#2282a5';circle(ctx,0,0,r*.32);ctx.fill();ctx.restore();
      }
      ctx.setLineDash([5*k,5*k]);circle(ctx,0,0,r);ctx.stroke();ctx.setLineDash([]);
    }
    if(!mini) {
      ctx.font='bold '+13*k+'px sans-serif';ctx.textAlign='center';
      const text=label+(f.end?' · '+Math.max(0,Math.ceil(f.end-game.time))+' s':'');
      const pos=f.end?0:-r-6*k;
      ctx.strokeStyle='#09101f';ctx.lineWidth=4*k;ctx.strokeText(text,0,pos);ctx.fillStyle=color;ctx.fillText(text,0,pos);
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawArena(ctx,arena,project,width,world=null) {
  if(!arena) return;
  ctx.save();
  const at=p=>project(p.x/arena.size,p.y/arena.size);
  function ring(points) {
    if(!points.length) return;
    ctx.moveTo(...at(points[0]));
    for(let i=1;i<points.length;i++) ctx.lineTo(...at(points[i]));
    ctx.closePath();
  }
  ctx.beginPath();
  const s=arena.size;
  ring([{x:0,y:0},{x:s,y:0},{x:s,y:s},{x:0,y:s}]);
  ring(arena.outer);ring(arena.hole);
  ctx.fillStyle='#040710';ctx.fill('evenodd');
  ctx.beginPath();ring(arena.outer);ring(arena.hole);
  ctx.lineJoin='round';ctx.lineWidth=width;ctx.strokeStyle='#71cbe2';ctx.stroke();
  ctx.imageSmoothingEnabled=false;
  for(const [i,[a,b]] of arena.walls.entries()) {
    drawMeteorWall(ctx,at(a),at(b),i,world);
  }
  ctx.restore();
}
function mapPreviewBackdrop(width,height,sample) {
  const backdrop=document.createElement('canvas');
  backdrop.width=width;backdrop.height=height;
  const ctx=backdrop.getContext('2d');
  const project=(x,y)=>mapPreviewProject(width,height,x,y);
  const line=(x1,y1,x2,y2)=>{
    ctx.moveTo(...project(x1,y1));
    ctx.lineTo(...project(x2,y2));
  };
  const glow=ctx.createRadialGradient(width*.5,height*.5,0,width*.5,height*.5,width*.52);
  glow.addColorStop(0,'#232c49');
  glow.addColorStop(.55,'#131b32');
  glow.addColorStop(1,'#0c101f');
  ctx.fillStyle=glow;
  ctx.fillRect(0,0,width,height);

  const stars=seeded(1701);
  for(let i=0;i<130;i++) {
    const x=stars()*width,y=stars()*height,light=stars();
    ctx.fillStyle=light>.92?'#7e94bb80':'#7e94bb30';
    ctx.fillRect(x,y,light>.92?2:1,light>.92?2:1);
  }
  ctx.beginPath();
  for(let i=0;i<=8;i++) {
    const step=i/8;
    line(step,0,step,1);
    line(0,step,1,step);
  }
  ctx.lineWidth=1;
  ctx.strokeStyle='#86a4dc40';
  ctx.stroke();
  ctx.beginPath();
  line(0,.5,1,.5);
  line(.5,0,.5,1);
  ctx.strokeStyle='#a3c3fb8a';
  ctx.stroke();
  ctx.beginPath();
  for(const radius of [.21,.41]) {
    ctx.moveTo(width*(.5+radius*.46*Math.SQRT2),height*.5);
    ctx.ellipse(width*.5,height*.5,radius*width*.46*Math.SQRT2,radius*height*.45*Math.SQRT2,0,0,TAU);
  }
  ctx.setLineDash([4,5]);
  ctx.strokeStyle='#7d95c592';
  ctx.stroke();
  ctx.setLineDash([]);

  const dot=sample.planets.length>600?1.4:sample.planets.length>200?2:3;
  const step=Math.max(1,Math.ceil(sample.planets.length/2400));
  for(let index=0;index<sample.planets.length;index+=step) {
    const planet=sample.planets[index];
    const [x,y]=project(planet.x/sample.size,planet.y/sample.size);
    ctx.fillStyle=planet.color+(dot===1.4?'86':'d9');
    ctx.fillRect(x-dot/2,y-dot/2,dot,dot);
  }
  for(const star of sample.stars) {
    const [x,y]=project(star.x/sample.size,star.y/sample.size);
    drawStellarMarker(ctx,x,y,6,STELLAR_PROFILES[star.type].color);
  }
  drawArena(ctx,sample.arena,project,Math.max(1,width/340));
  for(const f of sample.fields||[]) {
    ctx.fillStyle={cloud:'#be95ff',portal:'#60ffff',hole:'#ff9055'}[f.kind];
    circle(ctx,...project(f.x/sample.size,f.y/sample.size),5);ctx.fill();
  }
  return backdrop;
}
function paintMapPreview(element,state) {
  const {sample,drag}=state,{width,height}=element;
  const ctx=element.getContext('2d');
  const project=(x,y)=>mapPreviewProject(width,height,x,y);
  state.backdrop??=mapPreviewBackdrop(width,height,sample);
  state.paintedAt=renderTime;
  ctx.drawImage(state.backdrop,0,0);
  for(const zone of sample.zones??[]) {
    const [x,y]=drag?.type==='zone'&&drag.id===zone.id?[drag.x,drag.y]:project(zone.x/sample.size,zone.y/sample.size);
    const rx=Math.max(10,zone.r/sample.size*width*.46*Math.SQRT2);
    const ry=Math.max(8,zone.r/sample.size*height*.45*Math.SQRT2);
    drawAsteroidBelt(ctx,zone.id,x,y,rx,1,renderTime,null,ry/rx);
    drawCaptureNumber(ctx,zone.id,x,y,14,1,'#def5f2');
  }
  for(const start of sample.starts) {
    const [x,y]=drag?.type==='base'&&drag.id===start.slot.id?[drag.x,drag.y]:project(start.x/sample.size,start.y/sample.size);
    const color=COLORS[start.slot.colorId-1]??start.slot.color;
    drawPreviewBase(ctx,x,y,color);
  }
}
function drawPreviewBase(ctx,x,y,color) {
  ctx.fillStyle=color+'24';
  ctx.fillRect(x-10,y-10,20,20);
  ctx.beginPath();ctx.moveTo(x,y-8);ctx.lineTo(x+8,y);ctx.lineTo(x,y+8);ctx.lineTo(x-8,y);ctx.closePath();
  ctx.fillStyle='#121729';ctx.fill();
  ctx.lineWidth=2;ctx.strokeStyle=color;ctx.stroke();
  ctx.fillStyle=color;ctx.fillRect(x-2,y-2,4,4);
}

function renderShipPose(entity) {
  const previous=runtime.shipPoses.get(entity.id);
  if(!previous||shipBlend===1||entity.structure&&previous.time!==game.time) return entity;
  return {
    x:previous.x+(entity.x-previous.x)*shipBlend,
    y:previous.y+(entity.y-previous.y)*shipBlend,
    angle:entity.structure?entity.angle:previous.angle+turnDelta(previous.angle,entity.angle)*shipBlend
  };
}
const structureSpriteSize=entity=>entity.r*2.22*(entity.artScale??BUILD[entity.kind]?.artScale??1);
function worldToScreen(point) {
  return {x:(point.x-view.x)*view.zoom+worldWidth/2,y:(point.y-view.y)*view.zoom+worldHeight/2};
}
function screenToWorld(x,y) {
  return {x:clamp((x-worldWidth/2)/view.zoom+view.x,0,game.size),y:clamp((y-worldHeight/2)/view.zoom+view.y,0,game.size)};
}
function viewBounds() {
  return [view.x-worldWidth/2/view.zoom,view.y-worldHeight/2/view.zoom,
    view.x+worldWidth/2/view.zoom,view.y+worldHeight/2/view.zoom];
}
function drawWorld() {
  const ctx=worldCtx;
  [worldWidth,worldHeight,pixelRatio]=resetCanvas($('world'),ctx,1.75);
  if(!worldWidth||!worldHeight) return;
  const t=prefs.motion?renderTime:0;
  ctx.fillStyle='#080e1a';ctx.fillRect(0,0,worldWidth,worldHeight);
  const haze=ctx.createRadialGradient(worldWidth*.72,worldHeight*.18,0,worldWidth*.72,worldHeight*.18,worldWidth*.79);
  haze.addColorStop(0,'#222c5480');haze.addColorStop(.54,'#1629432c');haze.addColorStop(1,'#16214000');
  ctx.fillStyle=haze;ctx.fillRect(0,0,worldWidth,worldHeight);
  drawStars(ctx,worldWidth,worldHeight,t,view.x,view.y,1);
  const p=human();
  const [left,top,right,bottom]=viewBounds();
  const thin=view.zoom<.30;
  ctx.save();
  ctx.translate(worldWidth/2-view.x*view.zoom,worldHeight/2-view.y*view.zoom);
  ctx.scale(view.zoom,view.zoom);
  drawSectorSweep(ctx,0,0,1,false,()=>drawFog(ctx,p.id,left,top,right,bottom));
  drawGas(ctx,0,0,game.size,2/view.zoom);
  drawPaintedTerritory(ctx,0,0,game.size,.26,[left,top,right,bottom]);
  drawCoordinates(ctx,left,top,right,bottom);
  drawSectors(ctx,0,0,game.size);
  const sun=game.meteors.find(m=>m.sun&&alive(m))?.sun;
  if(sun) {
    const sprite=runtime.helioSprite??={...sun};
    ctx.drawImage(stellarSprite(sprite),sun.x-136,sun.y-136,272,272);
  }
  drawSpace(ctx,0,0,1);
  drawArena(ctx,game.arena,(x,y)=>[x*game.size,y*game.size],2/view.zoom,{left,top,right,bottom,time:prefs.motion?renderTime:0});
  if(ui.worldStars) drawStellarBodies(ctx,thin,[left,top,right,bottom]);
  const wholeMap=left<=0&&top<=0&&right>=game.size&&bottom>=game.size;
  // At strategic zoom reuse the minimap's discovery list, including allied
  // observations, instead of testing thousands of hidden planets per frame.
  const wide=game.size>=262144&&(right-left)*(bottom-top)>game.size*game.size*.08;
  const chart=wide?miniWorlds(p):game.planets;
  const seen=wholeMap?chart:wide?chart.filter(body=>body.x>=left-310&&body.x<=right+310&&
    body.y>=top-310&&body.y<=bottom+310):
    runtime.staticGrid.box(Math.max(0,left-310),Math.max(0,top-310),Math.min(game.size,right+310),Math.min(game.size,bottom+310));
  const nearby=wholeMap?[...game.buildings,...game.units]:
    runtime.dynamicGrid.box(Math.max(0,left-465),Math.max(0,top-465),Math.min(game.size,right+465),Math.min(game.size,bottom+465));
  const ships=nearby.filter(entity=>{
    if(!alive(entity)) return false;
    const {x,y}=renderShipPose(entity);
    return x>=left-136&&x<=right+136&&y>=top-136&&y<=bottom+136&&visibleEntity(p.id,entity);
  });
  const surveys=visibleSurveys(p.id);
  const attackTargets=attackAssignments(p.id);
  if(ui.routes) drawLogistics(ctx,seen,p.id);
  drawRefineryPipes(ctx,p.id,[left,top,right,bottom]);
  drawBioPipes(ctx,p.id,[left,top,right,bottom]);
  drawWallFields(ctx,p.id,[left,top,right,bottom]);
  if(ui.worldPlanets) for(const planet of seen) {
    const level=known(p.id,planet);
    if(level) drawPlanet(ctx,planet,level,thin,t,surveys.get(planet.id));
    const legendary=level&&planet.integrity&&planet.grade>=GROWTH_NORMAL_GRADES;
    if(legendary) {
      ctx.save();ctx.strokeStyle='#ffda80';ctx.lineWidth=2/view.zoom;
      for(const offset of [4,9]) {
        ctx.beginPath();ctx.arc(planet.x,planet.y,planet.r+offset/view.zoom,0,Math.PI*2);ctx.stroke();
      }
      ctx.restore();
    }
    const special=level&&planet.integrity&&GROWTH_SPECIAL[planet.special];
    if(special) {
      ctx.save();
      ctx.strokeStyle=special[1];ctx.lineWidth=2/view.zoom;
      ctx.beginPath();ctx.arc(planet.x,planet.y,planet.r+4/view.zoom,0,Math.PI*2);ctx.stroke();
      ctx.restore();
    }
    if(level&&planet.integrity&&!thin&&view.zoom>=.35) {
      const w=planet,[,max]=GROWTH_WORLDS[w.grade];
      ctx.save();ctx.translate(w.x,w.y-w.r-15/view.zoom);ctx.scale(1/view.zoom,1/view.zoom);
      ctx.fillStyle='#0a1021ee';ctx.fillRect(-54,-15,108,21);
      ctx.font='bold 12px monospace';ctx.textAlign='center';ctx.fillStyle='#ffe0a4';
      ctx.fillText((w.grade+1)+' · '+growthWorldXP(w)+' XP',0,-2);
      if(legendary) {
        ctx.fillStyle='#271b0df5';ctx.fillRect(-82,-32,164,17);
        ctx.fillStyle='#ffda80';ctx.fillText('★ '+GROWTH_WORLDS[w.grade][0],0,-19);
      }
      if(special) {
        ctx.fillStyle='#0a1021ee';ctx.fillRect(-54,-30,108,16);
        ctx.fillStyle=special[1];ctx.fillText(special[0],0,-18);
        if(w.barrier) ctx.fillRect(-38,5,76*w.barrier/worldShieldMax(w),3);
      }
      ctx.fillStyle='#40364a';ctx.fillRect(-38,1,76,3);
      ctx.fillStyle='#f2a957';ctx.fillRect(-38,1,76*w.integrity/max,3);ctx.restore();
    }
  }
  drawDefenseOrbits(ctx,p.id,[left,top,right,bottom]);
  drawConversionAreas(ctx,p.id,[left,top,right,bottom]);
  drawOrbitPreview(ctx);
  if(!thin) {
    drawExtraction(ctx,ships);
    for(const {planet,ships} of surveys.values()) {
      for(const ship of ships) drawSurveyBeam(ctx,{ship,planet});
    }
  }
  drawOrderPaths(ctx,ships);
  drawRememberedBuildings(ctx,p,thin,[left,top,right,bottom]);
  drawEntities(ctx,ships,thin,t,attackTargets);
  drawMeteors(ctx,thin,[left,top,right,bottom]);
  if(!thin) {
    drawGuidedMissiles(ctx,p.id,[left,top,right,bottom]);
    drawBattle(ctx);
  }
  if(game.config.victory==='growth') drawHitNumbers(ctx,left,top,right,bottom);
  drawMarkers(ctx,thin);
  drawCaptureZones(ctx,[left,top,right,bottom],renderTime);
  drawPlanetSignals(ctx,[left,top,right,bottom]);
  drawRelief(ctx);
  drawCircuit(ctx,0,0,1,1/view.zoom);
  if(p.radar?.length) {
    ctx.save();
    ctx.font='bold '+12/view.zoom+'px sans-serif';
    ctx.textAlign='center';
    for(const mark of p.radar) {
      if(mark.x<left||mark.x>right||mark.y<top||mark.y>bottom) continue;
      ctx.fillStyle=mark.until?'#efb1a3aa':'#ffbc85';
      ctx.fillText((mark.until?'◇':mark.warp?'» DOBRA':'▾')+(mark.eta?' ~'+mark.eta+'s':''),mark.x,mark.y-24/view.zoom);
    }
    ctx.restore();
  }
  drawConstructionGhost(ctx,t);
  ctx.restore();
  const location=ui.pointer?screenToWorld(ui.pointer.x,ui.pointer.y):view;
  const label='Setor '+sectorName(location);
  if($('sectorReadout').textContent!==label) $('sectorReadout').textContent=label;
  if(ui.drag&&ui.drag.distance>5&&ui.drag.button===0&&!ui.drag.pan) {
    const {startX,startY,x,y}=ui.drag;
    ctx.fillStyle='#79eeee25';ctx.strokeStyle='#8ef2e9ba';ctx.lineWidth=1;
    ctx.fillRect(startX,startY,x-startX,y-startY);ctx.strokeRect(startX+.5,startY+.5,x-startX,y-startY);
  }
  if(!$('bottomHud').hidden&&(renderTime>=miniAt||ui.miniDirty)&&$('mini').clientWidth) {
    const interval=(game.meteors.length||p.relief ? .11 : ui.paused ? 1 : .37)/prefs.miniRate;
    miniAt=renderTime+interval;
    ui.miniDirty=false;
    drawMini(attackTargets,surveys);
  }
}
const captureBeltLayouts=new Map();
const captureRockSeeds=range(8,index=>({seed:6151+index*1627}));
function captureBeltLayout(id) {
  if(!captureBeltLayouts.has(id)) {
    const random=seeded(hash('cinturão:'+id));
    captureBeltLayouts.set(id,range(72,index=>({
      angle:(index+random()*.8)*TAU/72,
      spread:.87+random()*.26,
      size:.64+random()**1.5*.96,
      speed:.24+random()*.044,
      spin:(index%2?-1:1)*(.45+random()*.4),
      rock:choose(random,captureRockSeeds)
    })));
  }
  return captureBeltLayouts.get(id);
}
// Fixed rock positions keep gates readable as the camera pans and zooms.
function drawMeteorWall(ctx,[x,y],[endX,endY],id,world) {
  const dx=endX-x,dy=endY-y,length=Math.hypot(dx,dy);
  if(!length) return;
  const unit=world?1/view.zoom:1;
  const spacing=world?Math.max(18,2.8*unit):3;
  const count=Math.max(1,Math.round(length/spacing)),step=length/count;
  const rocks=captureBeltLayout(id%16);
  const compact=step<6*unit;
  const nx=-dy/length,ny=dx/length;
  for(let i=0;i<count;i++) {
    const rock=rocks[i%rocks.length],t=(i+.5+(rock.spread-1)*1.6)/count;
    const offset=Math.sin(rock.angle*17)*step*.36;
    const px=x+t*dx+nx*offset,py=y+t*dy+ny*offset;
    if(world&&(px<world.left-2*step||py<world.top-2*step||
       px>world.right+2*step||py>world.bottom+2*step)) continue;
    const size=step*(.68+.73*rock.size);
    const sprite=meteorSprite(rock.rock);
    if(compact) ctx.drawImage(sprite,px-size/2,py-size/2,size,size);
    else {
      ctx.save();
      ctx.translate(px,py);
      ctx.rotate(rock.angle+world.time*rock.spin*.18);
      ctx.drawImage(sprite,-size/2,-size/2,size,size);
      ctx.restore();
    }
  }
}
function drawAsteroidBelt(ctx,id,x,y,radius,unit,time,accent=null,aspect=1) {
  const diameter=clamp(radius*.11,2.5*unit,27*unit);
  const compact=radius<26*unit;
  const rocks=captureBeltLayout(id);
  ctx.save();
  ctx.imageSmoothingEnabled=false;
  for(let index=0;index<rocks.length;index+=compact?4:1) {
    const rock=rocks[index],angle=rock.angle+time*rock.speed;
    const orbit=radius*rock.spread;
    const px=x+Math.cos(angle)*orbit,py=y+Math.sin(angle)*orbit*aspect;
    const size=diameter*rock.size;
    if(accent&&index%3===0) {
      ctx.fillStyle=accent;
      ctx.globalAlpha=.30;
      circle(ctx,px,py,size*.63);ctx.fill();
      ctx.globalAlpha=1;
    }
    const sprite=meteorSprite(rock.rock);
    if(compact) ctx.drawImage(sprite,px-size/2,py-size/2,size,size);
    else {
      ctx.save();
      ctx.translate(px,py);
      ctx.rotate(rock.angle+time*rock.spin);
      ctx.drawImage(sprite,-size/2,-size/2,size,size);
      ctx.restore();
    }
  }
  ctx.restore();
}
function drawCaptureNumber(ctx,id,x,y,size,unit,color) {
  ctx.font='600 '+size+'px "Barlow Condensed", "Arial Narrow", sans-serif';
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.lineJoin='round';ctx.lineWidth=3*unit;
  ctx.strokeStyle='#080e1a';ctx.fillStyle=color;
  const text=String(id+1).padStart(2,'0');
  ctx.strokeText(text,x,y);
  ctx.save();ctx.globalAlpha*=.72;ctx.fillText(text,x,y);ctx.restore();
}
function drawZoneOwnership(ctx,x,y,radius,unit,color) {
  ctx.save();
  circle(ctx,x,y,radius);
  ctx.fillStyle=color;
  ctx.globalAlpha=.46;ctx.fill();
  ctx.globalAlpha=1;
  ctx.strokeStyle='#090e19';ctx.lineWidth=5*unit;ctx.stroke();
  const outline=rgb(color).map(channel=>Math.round(channel*.72+255*.28));
  ctx.strokeStyle='rgb('+outline.join(',')+')';
  ctx.lineWidth=2.6*unit;ctx.stroke();
  ctx.restore();
}
function drawCaptureZone(ctx,zone,x,y,radius,unit,time=null) {
  const owned=faction(zone.owner)?.color;
  const accent=zone.contested?'#ffb173':owned;
  const claiming=faction(zone.claimant)?.color??owned??'#92afc7';
  const compact=radius/unit<=32;
  if(time!==null) drawAsteroidBelt(ctx,zone.id,x,y,radius,unit,time,accent);
  if(owned&&(compact||time===null)) drawZoneOwnership(ctx,x,y,radius,unit,owned);
  else if(time===null) {
    ctx.strokeStyle=accent??'#92afc7';
    ctx.lineWidth=2*unit;
    circle(ctx,x,y,radius);ctx.stroke();
  }
  if(time!==null) drawCaptureNumber(ctx,zone.id,x,y,clamp(radius*.34,17*unit,48*unit),unit,zone.contested?'#ffd2ad':'#e1f5ff');
  if(zone.progress>0) {
    const ratio=zone.progress/modeSetting('zoneSeconds',game.config.zoneSeconds);
    const edge=time===null?radius+4*unit:radius*1.13+clamp(radius*.06,4*unit,16*unit);
    ctx.strokeStyle=claiming;ctx.lineWidth=3*unit;
    ctx.lineCap='round';
    ctx.beginPath();ctx.arc(x,y,edge,-Math.PI/2,-Math.PI/2+ratio*TAU);ctx.stroke();
    ctx.lineCap='butt';
  }
}
function drawCaptureZones(ctx,[left,top,right,bottom],time) {
  if(game.config.victory!=='zones') return;
  ctx.save();
  const unit=1/view.zoom;
  for(const zone of game.zones) {
    const radius=Math.max(zone.r,12*unit),edge=radius*1.2+18*unit;
    if(zone.x+edge<left||zone.x-edge>right||zone.y+edge<top||zone.y-edge>bottom) continue;
    drawCaptureZone(ctx,zone,zone.x,zone.y,radius,unit,time);
  }
  ctx.restore();
}
function drawConversionAreas(ctx,owner,[left,top,right,bottom]) {
  const ships=selectedShips();
  const anchor=ships.find(ship=>ship.current?.type==='tow')||ships.find(ship=>UNIT[ship.kind].tug);
  const towed=at(anchor?.current?.type==='tow'?anchor.current.target:undefined);
  const conversions=new Map(game.buildings.filter(building=>alive(building)&&building.conversion?.owner===owner)
    .map(building=>[building.conversion.port,building]));
  ctx.save();
  const step=1/view.zoom;
  for(const port of buildingsOf(owner)) {
    if(!validSpaceport(port,owner)||!anchor&&!ui.selected.has(port.id)&&!conversions.has(port.id)) continue;
    const radius=conversionRadius(port,towed||conversions.get(port.id));
    if(port.x+radius<left||port.x-radius>right||port.y+radius<top||port.y-radius>bottom) continue;
    ctx.strokeStyle='#8beee2cc';
    ctx.lineWidth=1.5*step;
    ctx.setLineDash([6*step,4*step]);
    circle(ctx,port.x,port.y,radius);ctx.stroke();
    ctx.setLineDash([]);
    if(radius/step<28) continue;
    ctx.font='600 '+10*step+'px system-ui';
    ctx.textAlign='center';ctx.textBaseline='bottom';
    ctx.lineWidth=3*step;ctx.strokeStyle='#091725';ctx.fillStyle='#abfff1';
    const label='Área de conversão';
    ctx.strokeText(label,port.x,port.y-radius-3*step);ctx.fillText(label,port.x,port.y-radius-3*step);
  }
  ctx.restore();
}
function drawDefenseOrbits(ctx,viewer,[left,top,right,bottom]) {
  const rings=new Set();
  ctx.lineWidth=1.3/view.zoom;
  ctx.setLineDash([7/view.zoom,5/view.zoom]);
  for(const unit of game.units) {
    const order=unit.current;
    if(!alive(unit)||order?.type!=='patrol'||!ally(viewer,unit.owner)) continue;
    const body=orbitalBody(order);
    if(!canOrbit(unit,body)) continue;
    const stellar=order.star!==undefined;
    const inspected=stellar?ui.star===body:body.structure?ui.inspectedEntity===body.id:ui.planet===body.id;
    if(!ui.routes&&!inspected&&!ui.selected.has(unit.id)) continue;
    if(!stellar&&(body.structure?!visibleEntity(viewer,body):known(viewer,body)===0)) continue;
    const radius=order.radius??patrolLimits(body).initial;
    if(body.x+radius<left||body.x-radius>right||body.y+radius<top||body.y-radius>bottom) continue;
    const key=(stellar?'star':body.structure?'s':'p')+body.id+':'+radius+':'+unit.owner;
    if(rings.has(key)) continue;
    rings.add(key);
    ctx.strokeStyle=faction(unit.owner).color+'a6';
    circle(ctx,body.x,body.y,radius);ctx.stroke();
  }
  ctx.setLineDash([]);
}
function drawOrbitPreview(ctx) {
  const edit=ui.orbitEdit;
  const body=orbitalBody(edit);
  if(!body) return;
  const zoom=1/view.zoom;
  const {x,y}=body;
  ctx.save();
  circle(ctx,x,y,edit.radius);
  ctx.lineWidth=5*zoom;ctx.strokeStyle='#12222cd9';ctx.stroke();
  ctx.lineWidth=2*zoom;ctx.strokeStyle='#f5d89a';ctx.setLineDash([6*zoom,4*zoom]);ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+edit.radius,y);ctx.strokeStyle='#f5d89a9b';ctx.lineWidth=zoom;ctx.stroke();
  for(const angle of [0,Math.PI/2,Math.PI,Math.PI*1.5]) {
    ctx.fillStyle='#ffe8ab';
    ctx.fillRect(x+Math.cos(angle)*edit.radius-2*zoom,y+Math.sin(angle)*edit.radius-2*zoom,4*zoom,4*zoom);
  }
  ctx.restore();
}
function drawSectors(ctx,x,y,size,mini=false) {
  const n=sectorCount(),step=size/n,k=mini?1:1/view.zoom;
  ctx.save();
  ctx.lineWidth=k;
  ctx.strokeStyle=mini?'#9cc9ea21':'#85ccee20';
  ctx.beginPath();
  for(let i=1;i<n;i++) {
    ctx.moveTo(x+i*step,y);ctx.lineTo(x+i*step,y+size);
    ctx.moveTo(x,y+i*step);ctx.lineTo(x+size,y+i*step);
  }
  ctx.stroke();
  ctx.font=(mini?9:12*k)+'px monospace';
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle=mini?'#adcbe2cb':'#b4d6eac9';
  const offset=(mini?7:10)*k;
  for(let i=0;i<n;i++) {
    const center=(i+.5)*step;
    ctx.fillText(SECTOR_NAMES[i][0],x+center,y-offset);
    ctx.fillText(String(i+1),x-offset,y+center);
  }
  ctx.restore();
}
function drawCircuit(ctx,x,y,scale,k) {
  let points=ui.mode?.points;
  if(!points) for(const id of ui.selected) {
    const order=at(id)?.current;
    if(order?.type==='circuit') {points=order.points;break;}
  }
  if(!points?.length) return;
  ctx.save();ctx.strokeStyle='#74f3cf';ctx.fillStyle='#a1ffdb';ctx.lineWidth=1.5*k;
  ctx.setLineDash([5*k,4*k]);ctx.beginPath();
  for(const p of points) ctx.lineTo(x+p.x*scale,y+p.y*scale);
  ctx.closePath();ctx.stroke();
  ctx.font='bold '+12*k+'px monospace';
  points.forEach((p,i)=>{
    const a=x+p.x*scale,b=y+p.y*scale;
    ctx.beginPath();ctx.arc(a,b,3*k,0,TAU);ctx.fill();
    if(scale===1) ctx.fillText(String(i+1),a+5*k,b-5*k);
  });
  ctx.restore();
}
function drawCoordinates(ctx,left,top,right,bottom) {
  const spacing=view.zoom>.3?384:1024;
  ctx.strokeStyle='#7391ae09';ctx.lineWidth=1/view.zoom;ctx.beginPath();
  for(let i=Math.floor(Math.max(0,left)/spacing)*spacing;i<Math.min(game.size,right);i+=spacing) {
    ctx.moveTo(i,Math.max(0,top));ctx.lineTo(i,Math.min(game.size,bottom));
  }
  for(let i=Math.floor(Math.max(0,top)/spacing)*spacing;i<Math.min(game.size,bottom);i+=spacing) {
    ctx.moveTo(Math.max(0,left),i);ctx.lineTo(Math.min(game.size,right),i);
  }
  ctx.stroke();
  ctx.strokeStyle='#59859c65';ctx.strokeRect(0,0,game.size,game.size);
}
function fogRaster(owner,mini=false) {
  const allies=game.config.vision?game.players.filter(player=>player.id!==owner&&ally(owner,player.id)):[];
  const team=[owner,...allies.map(player=>player.id)];
  const identity=team.join(':');
  const key=runtime.visionVersion+'|'+identity;
  const cache=runtime.fogRasters??={};
  const slot=mini?'mini':'world';
  const previous=cache[slot];
  if(previous?.key===key) return previous.canvas;
  const canvas=previous?.canvas??document.createElement('canvas');
  const n=game.fogCells;
  if(canvas.width!==n||canvas.height!==n) canvas.width=canvas.height=n;
  const ctx=canvas.getContext('2d');
  const image=previous?.image?.width===n?previous.image:ctx.createImageData(n,n);
  const pixels=new Uint32Array(image.data.buffer);
  // ImageData stores bytes as RGBA.
  const palette=mini?[0,0xff352312,0xff45351c]:[0xaa140a06,0x541b0e08,0x15433f27];
  const visible=runtime.fog.get(owner),explored=faction(owner).explored;
  const layers=allies.map(player=>({visible:runtime.fog.get(player.id),explored:player.explored}));
  const full=!previous||previous.identity!==identity||previous.full;
  const dirty=previous?.dirty??new Set();
  let minX=n,minY=n,maxX=-1,maxY=-1;
  function paint(i) {
    let level=visible[i]?2:explored[i];
    for(let layer=0;level<2&&layer<layers.length;layer++) {
      const other=layers[layer];
      level=other.visible[i]?2:Math.max(level,other.explored[i]);
    }
    if(pixels[i]!==palette[level]) {
      pixels[i]=palette[level];
      if(!full) {
        const x=i%n,y=Math.floor(i/n);
        minX=Math.min(minX,x);minY=Math.min(minY,y);
        maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);
      }
    }
  }
  if(full) for(let i=0;i<pixels.length;i++) paint(i);
  else for(const i of dirty) paint(i);
  if(full) ctx.putImageData(image,0,0);
  else if(maxX>=0) ctx.putImageData(image,0,0,minX,minY,maxX-minX+1,maxY-minY+1);
  dirty.clear();
  cache[slot]={key,canvas,image,identity,sources:new Set(team),dirty};
  return canvas;
}
// Trace the intersection of the expanding disk and its square, even after the sides are reached.
function drawSectorSweep(ctx,x,y,scale,mini,paint) {
  const w=game.config.growthSectors&&game.config.victory==='growth'&&sectorSweep();
  if(!w||!w.radius) return paint();
  const cx=x+w.x*scale,cy=y+w.y*scale,r=w.radius*scale,h=w.half*scale;
  const cut=Math.acos(Math.min(1,h/r));
  const path=new Path2D();
  for(let i=0;i<4;i++) path.arc(cx,cy,r,i*Math.PI/2+cut,(i+1)*Math.PI/2-cut);
  path.closePath();
  const outside=new Path2D();
  outside.rect(x,y,game.size*scale,game.size*scale);
  outside.addPath(path);
  ctx.save();
  ctx.clip(outside,'evenodd');
  paint();
  ctx.restore();
  ctx.save();
  ctx.fillStyle=mini?'#1c3545':'#273f4315';
  ctx.fill(path);
  ctx.globalAlpha=Math.min(1,(1-w.progress)*6);
  ctx.beginPath();
  ctx.rect(cx-h,cy-h,2*h,2*h);
  ctx.clip();
  const glow=ctx.createRadialGradient(cx,cy,r*.76,cx,cy,r);
  glow.addColorStop(0,'#56dfff00');glow.addColorStop(1,'#56dfff48');
  ctx.fillStyle=glow;
  circle(ctx,cx,cy,r);ctx.fill();
  ctx.lineWidth=mini?1.4:2/view.zoom;
  ctx.strokeStyle='#8be6ff';ctx.stroke();
  ctx.restore();
}
function drawFog(ctx,owner,left,top,right,bottom) {
  if(game.config.visibility==='full'||hasGalacticVision(owner)) return;
  const n=game.fogCells;
  const x0=clamp(Math.floor(left/FOG_SIZE),0,n), x1=clamp(Math.ceil(right/FOG_SIZE),0,n);
  const y0=clamp(Math.floor(top/FOG_SIZE),0,n), y1=clamp(Math.ceil(bottom/FOG_SIZE),0,n);
  if((x1-x0)*(y1-y0)>12000) {
    const width=x1-x0,height=y1-y0;
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(fogRaster(owner),x0,y0,width,height,x0*FOG_SIZE,y0*FOG_SIZE,width*FOG_SIZE,height*FOG_SIZE);
    ctx.restore();
    return;
  }
  for(let y=y0;y<y1;y++) {
    let x=x0;
    while(x<x1) {
      const level=fogCell(owner,y*n+x);
      let end=x+1;
      while(end<x1&&fogCell(owner,y*n+end)===level) end++;
      ctx.fillStyle=level===0?'#060a14aa':level===1?'#080e1b54':'#273f4315';
      ctx.fillRect(x*FOG_SIZE,y*FOG_SIZE,(end-x)*FOG_SIZE+.4,FOG_SIZE+.4);
      x=end;
    }
  }
}
function shipSurvey(ship) {
  if(ship.survey) return ship.survey;
  if(!activeScanner(ship)) return null;
  const planet=planetAt(ship.current.planet);
  return planet&&canSurveyPlanet(ship.owner,planet)?{planet:planet.id,progress:scanProgress(ship,planet)}:null;
}
function visibleSurveys(owner) {
  const scans=new Map();
  const domination=game.config.victory==='domination';
  for(const ship of game.units) {
    const reading=shipSurvey(ship);
    if(!reading||!visibleEntity(owner,ship)||
      !(domination||ship.owner===owner||game.config.vision&&ally(owner,ship.owner))) continue;
    const planet=planetAt(reading.planet);
    if(!planet||known(owner,planet)===0) continue;
    if(!scans.has(planet.id)) scans.set(planet.id,{planet,progress:0,ships:[]});
    const survey=scans.get(planet.id);
    const progress=reading.progress;
    if(ship.owner===owner) survey.ownProgress=Math.max(survey.ownProgress||0,progress);
    survey.progress=Math.max(survey.progress,progress);
    survey.ships.push(ship);
  }
  return scans;
}

const DOMINATION_SCAN_COLOR='#ffc568';
function planetControllerColor(planet,level) {
  const controller=faction(planet.controller);
  return level>=2&&controller&&!controller.defeated?controller.color:null;
}
function drawDominationRing(ctx,x,y,radius,unit,progress) {
  ctx.save();
  ctx.strokeStyle='#0b1320';ctx.lineWidth=2.8*unit;
  circle(ctx,x,y,radius);ctx.stroke();
  ctx.strokeStyle=DOMINATION_SCAN_COLOR;ctx.lineWidth=1.1*unit;
  ctx.setLineDash([2*unit,2*unit]);
  ctx.lineDashOffset=prefs.motion?-renderTime*4*unit:0;
  circle(ctx,x,y,radius);ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();ctx.arc(x,y,radius,-Math.PI/2,-Math.PI/2+TAU*clamp(progress,0,1));ctx.stroke();
  ctx.restore();
}
function drawDominationContact(ctx,x,y,unit,color,progress) {
  circle(ctx,x,y,2.5*unit);
  ctx.fillStyle=color||'#333342';ctx.fill();
  ctx.strokeStyle='#0b1320';ctx.lineWidth=1.3*unit;ctx.stroke();
  if(progress!==undefined) drawDominationRing(ctx,x,y,4.2*unit,unit,progress);
}

function drawPlanet(ctx,p,level,thin,t,survey) {
  const selected=ui.planet===p.id;
  const ownScan=hasOwnSurvey(human().id,p);
  const type=PLANETS[p.type];
  const radius=p.r;
  const domination=game.config.victory==='domination';
  const depleted=level>=3&&planetDepletion(p);
  if(thin&&!domination&&radius*view.zoom<3&&!selected&&!survey&&!depleted&&!(ui.routes&&p.assigned.length)) {
    const size=(level>=2&&p.giant?4:ownScan?3:level>=2?2.4:1.6)/view.zoom;
    ctx.fillStyle=ownScan?'#77d9bc':level>=2?'#dac092':'#64778c';
    ctx.fillRect(p.x-size/2,p.y-size/2,size,size);
    return;
  }
  const control=faction(p.influence);
  const controlledColor=domination?planetControllerColor(p,level):level>=2&&control&&!control.defeated?control.color:null;
  const label=(text,color,y)=> {
    ctx.font='600 '+(11/view.zoom)+'px '+ 'system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.lineWidth=3.2/view.zoom;ctx.strokeStyle='#080f1b';ctx.strokeText(text,p.x,y);ctx.fillStyle=color;ctx.fillText(text,p.x,y);
  };
  if(thin) {
    const detailed=level>=2&&view.mode!=='galaxy'&&radius*view.zoom>=10;
    if(domination&&!detailed) {
      if(controlledColor||survey) drawDominationContact(ctx,p.x,p.y,1.18/view.zoom,controlledColor,survey?.progress);
      else {
        ctx.fillStyle=selected?'#d2e9f9':'#62778f';
        circle(ctx,p.x,p.y,(selected?2.2:level>=2?1.55:1.05)/view.zoom);ctx.fill();
      }
      if(depleted&&view.zoom>=.05) drawDepletionBadge(ctx,p.x-11/view.zoom,p.y-11/view.zoom,.66);
      if(selected||ui.routes&&p.assigned.length) label(level===1?'Sinal desconhecido':p.name,'#dfebff',p.y+12/view.zoom);
      return;
    }
    const size=Math.max(4.6/view.zoom,radius*.66);
    if(detailed) {
      drawPlanetoid(ctx,p,p.x,p.y);
    } else if(level>=3) {
      ctx.fillStyle=type.air;circle(ctx,p.x,p.y,size);ctx.fill();
    } else if(level>=2) {
      ctx.strokeStyle=type.air;ctx.lineWidth=1/view.zoom;
      circle(ctx,p.x,p.y,size*.73);ctx.stroke();
    } else {
      ctx.fillStyle='#74859f';circle(ctx,p.x,p.y,size*.44);ctx.fill();
    }
    ctx.strokeStyle=domination?controlledColor||(selected?'#c8fffc':'#74859f'):
      survey?'#a8eaff':selected?'#c8fffc':ownScan?'#77d9bc':level>=2?'#dac092':'#64778c';
    ctx.lineWidth=(domination&&controlledColor?2:1.1)/view.zoom;
    if(level>=2&&!ownScan&&!survey&&!(domination&&controlledColor)) ctx.setLineDash([1.6/view.zoom,2.2/view.zoom]);
    const outline=detailed?radius:size;
    circle(ctx,p.x,p.y,outline+2.4/view.zoom);ctx.stroke();ctx.setLineDash([]);
    if(domination&&survey) drawDominationRing(ctx,p.x,p.y,outline+6/view.zoom,1/view.zoom,survey.progress);
    if(depleted) drawDepletionBadge(ctx,p.x-outline-4/view.zoom,p.y-outline-4/view.zoom,.72);
    if(selected||ui.routes&&p.assigned.length) label(level===1?'Sinal desconhecido':p.name,'#dfebff',p.y+outline+10/view.zoom);
    return;
  }
  const rgbColor=level>1?type.air:'#7889a6';
  const aura=ctx.createRadialGradient(p.x,p.y,radius*.79,p.x,p.y,radius*1.43);
  aura.addColorStop(0,rgbColor+'19');aura.addColorStop(.63,rgbColor+'11');aura.addColorStop(1,rgbColor+'00');
  ctx.fillStyle=aura;ctx.fillRect(p.x-radius*1.44,p.y-radius*1.44,radius*2.88,radius*2.88);
  if(controlledColor) {
    ctx.strokeStyle=controlledColor+'a6';ctx.lineWidth=1.3/view.zoom;
    circle(ctx,p.x,p.y,radius*1.43);ctx.stroke();
  }
  if(level>1) {
    const moons=planetAppearance(p).moons;
    const orbitTime=Math.max(0,game.time-(1-shipBlend)*SIMULATION_STEP);
    const visibleMoons=moons.map(moon=>({moon,...moonPosition(p,moon,orbitTime)}));
    for(const place of visibleMoons) {
      if(selected) drawMoonOrbit(ctx,p,place.moon);
      if(!place.inFront) drawPlanetoid(ctx,place.moon,place.x,place.y);
    }
    if(p.rings) {
      ctx.strokeStyle=type.air+'48';ctx.lineWidth=4.2;
      ctx.beginPath();ctx.ellipse(p.x,p.y,radius*1.64,radius*.41,-.33,Math.PI,TAU);ctx.stroke();
    }
    drawPlanetoid(ctx,p,p.x,p.y);
    if(p.rings) {
      ctx.strokeStyle=type.air+'8f';ctx.lineWidth=3.4;
      ctx.beginPath();ctx.ellipse(p.x,p.y,radius*1.64,radius*.41,-.33,0,Math.PI);ctx.stroke();
    }
    for(const place of visibleMoons) if(place.inFront) drawPlanetoid(ctx,place.moon,place.x,place.y);
  } else {
    ctx.fillStyle='#152038';circle(ctx,p.x,p.y,radius);ctx.fill();
    ctx.lineWidth=1.8;ctx.strokeStyle='#64759299';ctx.setLineDash([6,7]);ctx.stroke();ctx.setLineDash([]);
    label('?','#a7bad3',p.y);
  }
  if(selected||ui.routes) {
    const n=Math.min(8,Math.max(1,Math.ceil(p.assigned.length/p.capacity)));
    for(let i=0;i<n;i++) {
      ctx.strokeStyle=i===0&&selected?'#abf5e6ba':'#569aaf66';ctx.lineWidth=1/view.zoom;
      ctx.setLineDash(i===0&&selected?[]:[4/view.zoom,6/view.zoom]);ctx.lineDashOffset=-t*5;
      circle(ctx,p.x,p.y,radius+32+19*i);ctx.stroke();
    }
    ctx.setLineDash([]);ctx.lineDashOffset=0;
    if(selected||level>1) label(level===1?'Sinal desconhecido':p.name,'#ddecf8',p.y+radius+48/view.zoom);
    if(ui.routes&&level>=3) {
      label(p.assigned.length+' operárias · '+Math.round(extractionEfficiency(p)*100)+'%',extractionEfficiency(p)<.72?'#f1ab89':'#a6e8e3',p.y+radius+63/view.zoom);
    }
  }
  if(p.pulse>game.time) {
    const sweep=.15+.85*fract(t*1.3);
    ctx.strokeStyle='#9df6ff'+Math.round(155*(1-sweep)+25).toString(16).padStart(2,'0');ctx.lineWidth=2/view.zoom;
    circle(ctx,p.x,p.y,radius*(1+sweep*.87));ctx.stroke();
  }
  if(survey) drawPlanetSurvey(ctx,p,survey.ownProgress??survey.progress);
  if(level>=2&&!p.integrity) drawSurveyBadge(ctx,p.x+p.r*.83,p.y-p.r*.85,ownScan,Boolean(survey));
  if(depleted) drawDepletionBadge(ctx,p.x-radius*.83,p.y-radius*.85);
  const finished=runtime.scanFlashes.get(p.id);
  if(prefs.motion&&ownScan&&finished!==undefined&&game.time-finished<1.25) {
    const amount=(game.time-finished)/1.25;
    ctx.strokeStyle='rgba(134,255,217,'+(.72*(1-amount))+')';ctx.lineWidth=(2.1-amount)/view.zoom;
    circle(ctx,p.x,p.y,radius*(1.04+.54*amount));ctx.stroke();
  }
  if(p.impactAt!==undefined&&game.time-p.impactAt<1.4) {
    const progress=clamp((game.time-p.impactAt)/1.4,0,1);
    ctx.strokeStyle='rgba(255,161,117,'+(.78*(1-progress))+')';ctx.lineWidth=2.5/view.zoom;
    circle(ctx,p.x,p.y,radius*(1.08+(prefs.motion?progress*.72:0)));ctx.stroke();
  }
}
function drawDepletionBadge(ctx,x,y,scale=1) {
  const unit=scale/view.zoom;
  ctx.save();ctx.translate(x,y);ctx.scale(unit,unit);
  ctx.fillStyle='#241e28';ctx.fillRect(-8,-8,16,16);
  ctx.strokeStyle='#f4ac80';ctx.lineWidth=1;
  ctx.strokeRect(-7.5,-7.5,15,15);
  ctx.beginPath();
  ctx.moveTo(-5,-1);ctx.lineTo(-3,-4);ctx.lineTo(3,-4);ctx.lineTo(5,-1);ctx.lineTo(5,4);
  ctx.lineTo(-5,4);ctx.closePath();
  ctx.moveTo(-5,-1);ctx.lineTo(5,-1);
  ctx.stroke();
  ctx.strokeStyle='#241e28';ctx.lineWidth=3;
  ctx.beginPath();ctx.moveTo(-5,5);ctx.lineTo(5,-5);ctx.stroke();
  ctx.strokeStyle='#ffc7a1';ctx.lineWidth=1.5;ctx.stroke();
  ctx.restore();
}
function drawSurveyBadge(ctx,x,y,scanned,active) {
  const unit=1/view.zoom;
  ctx.save();ctx.translate(x,y);ctx.scale(unit,unit);
  ctx.fillStyle='#101d2c';ctx.fillRect(-8,-8,16,16);
  ctx.strokeStyle=active?(game.config.victory==='domination'?DOMINATION_SCAN_COLOR:'#a3ebff'):scanned?'#8de5bf':'#e4c586';
  ctx.lineWidth=1;
  if(!scanned&&!active) ctx.setLineDash([2,2]);
  ctx.strokeRect(-7.5,-7.5,15,15);ctx.setLineDash([]);
  if(active) {
    circle(ctx,0,0,3.1);ctx.stroke();
  } else if(scanned) {
    ctx.beginPath();ctx.moveTo(-4,.2);ctx.lineTo(-1,3.1);ctx.lineTo(4,-3.1);ctx.stroke();
  } else {
    ctx.beginPath();ctx.moveTo(-3.2,0);ctx.lineTo(3.2,0);ctx.stroke();
  }
  ctx.restore();
}
function drawPlanetSurvey(ctx,p,progress) {
  const {x,y,r}=p;
  const angle=prefs.motion?game.time*.94:-Math.PI/3;
  ctx.save();
  circle(ctx,x,y,r);ctx.clip();
  if(prefs.motion) {
    const sweep=1-2*fract(game.time*.60);
    const bar=y+sweep*r;
    const light=ctx.createLinearGradient(0,bar-r*.30,0,bar+r*.14);
    light.addColorStop(0,'#73d6ff00');light.addColorStop(.72,'#75d9ff48');light.addColorStop(1,'#75d9ff00');
    ctx.fillStyle=light;ctx.fillRect(x-r,bar-r*.30,2*r,r*.44);
    ctx.strokeStyle='#a9ecffb5';ctx.lineWidth=1/view.zoom;
    ctx.beginPath();ctx.moveTo(x-r,bar);ctx.lineTo(x+r,bar);ctx.stroke();
  }
  ctx.restore();
  const orbit=r+9/view.zoom;
  ctx.lineWidth=1.35/view.zoom;ctx.strokeStyle='#6ea6c46d';
  ctx.setLineDash([2/view.zoom,4/view.zoom]);circle(ctx,x,y,orbit);ctx.stroke();ctx.setLineDash([]);
  ctx.lineWidth=2.1/view.zoom;ctx.strokeStyle='#9fe7ff';
  ctx.beginPath();ctx.arc(x,y,orbit,-Math.PI/2,-Math.PI/2+TAU*progress);ctx.stroke();
  ctx.lineWidth=1.55/view.zoom;ctx.strokeStyle='#cefbffdc';
  ctx.beginPath();ctx.arc(x,y,orbit+4/view.zoom,angle,angle+.60);ctx.stroke();
}
function drawSurveyBeam(ctx,{ship,planet}) {
  const {x,y}=renderShipPose(ship);
  const angle=Math.atan2(y-planet.y,x-planet.x);
  const span=.32;
  const reach=planet.r*.91;
  const edgeA={x:planet.x+Math.cos(angle-span)*reach,y:planet.y+Math.sin(angle-span)*reach};
  const edgeB={x:planet.x+Math.cos(angle+span)*reach,y:planet.y+Math.sin(angle+span)*reach};
  const end={x:planet.x+Math.cos(angle)*reach,y:planet.y+Math.sin(angle)*reach};
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(edgeA.x,edgeA.y);ctx.lineTo(edgeB.x,edgeB.y);ctx.closePath();
  ctx.fillStyle='#6fbcff25';ctx.fill();
  ctx.lineWidth=1/view.zoom;ctx.strokeStyle='#90ceffb8';ctx.setLineDash([3/view.zoom,5/view.zoom]);
  ctx.lineDashOffset=prefs.motion?-game.time*11:0;
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(end.x,end.y);ctx.stroke();
  ctx.setLineDash([]);ctx.lineDashOffset=0;
}
function drawLogistics(ctx,planets,owner) {
  const seenRoutes=new Set();
  ctx.lineWidth=1.25/view.zoom;
  ctx.setLineDash([7/view.zoom,8/view.zoom]);
  ctx.lineDashOffset=-(prefs.motion?renderTime:0)*9/view.zoom;
  for(const planet of planets) {
    if(!planet.assigned.length||known(owner,planet)<3) continue;
    for(const id of planet.assigned) {
      const unit=at(id),order=unit?.current;
      if(!alive(unit)||order?.type!=='gather'||order.planet!==planet.id||!ally(owner,unit.owner)) continue;
      const r=order.resource==='auto'?(unit.cargoType??order.selected):order.resource;
      if(r===null||r===undefined) continue;
      const drop=at(unit.drop);
      const map=ui.routeCache;
      const key=planet.id+':'+unit.owner+':'+r;
      let item=map.get(key);
      if(!item||item.until<game.time||item.layout!==runtime.layoutVersion) {
        const pick=bestDrop(unit.owner,r,planet);
        item={station:pick?.building.id ?? null,length:pick?.distance??0,until:game.time+4,layout:runtime.layoutVersion};
        map.set(key,item);
      }
      const station=alive(drop)?drop:at(item.station);
      if(!alive(station)) continue;
      const route=planet.id+'-'+station.id;
      if(seenRoutes.has(route)) continue;
      seenRoutes.add(route);
      const pathKey='path:'+route;
      let shipping=map.get(pathKey);
      if(!shipping) {
        const angle=Math.atan2(station.y-planet.y,station.x-planet.x);
        const origin={x:planet.x+Math.cos(angle)*(planet.r+32),y:planet.y+Math.sin(angle)*(planet.r+32)};
        const path=routePath(origin,station);
        const length=path.reduce((length,point,index)=>length+dist(point,index===0?origin:path[index-1]),0);
        shipping={path,length};map.set(pathKey,shipping);
      }
      ctx.strokeStyle=shipping.length>1500?'#d8a07486':'#79e9e98a';
      ctx.beginPath();ctx.moveTo(planet.x,planet.y);
      for(const point of shipping.path) ctx.lineTo(point.x,point.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle='#97e2e9';ctx.fillRect(station.x-3/view.zoom,station.y-3/view.zoom,6/view.zoom,6/view.zoom);
      ctx.setLineDash([7/view.zoom,8/view.zoom]);
    }
  }
  ctx.setLineDash([3/view.zoom,6/view.zoom]);
  ctx.strokeStyle='#ffc76ab8';ctx.fillStyle='#ffd98d';
  for(const unit of game.units) {
    const order=unit.current;
    if(!alive(unit)||order?.type!=='trade'||(unit.owner!==owner&&!(game.config.vision&&ally(owner,unit.owner)))) continue;
    const home=at(order.from), target=at(order.target);
    if(!canTradeRoute(unit.owner,home,target)) continue;
    const key='trade:'+Math.min(home.id,target.id)+':'+Math.max(home.id,target.id);
    if(seenRoutes.has(key)) continue;
    seenRoutes.add(key);
    let route=ui.routeCache.get(key);
    if(!route) {route={origin:home,path:routePath(home,target)};ui.routeCache.set(key,route);}
    ctx.beginPath();ctx.moveTo(route.origin.x,route.origin.y);
    for(const point of route.path) ctx.lineTo(point.x,point.y);
    ctx.stroke();
    for(const port of [home,target]) ctx.fillRect(port.x-2.5/view.zoom,port.y-2.5/view.zoom,5/view.zoom,5/view.zoom);
  }
  ctx.setLineDash([]);ctx.lineDashOffset=0;
}
function drawOrderPaths(ctx,entities) {
  const ordered=entities.filter(entity=>ui.selected.has(entity.id)&&entity.queue?.length&&entity.current).slice(0,8);
  for(const unit of ordered) {
    const positions=[unit.current,...unit.queue].map(order=>order.planet!==undefined?planetAt(order.planet):
      order.target?at(order.target):Number.isFinite(order.x)?order:null).filter(point=>point&&
      (point.owner===undefined||visibleEntity(human().id,point)));
    if(!positions.length) continue;
    ctx.strokeStyle='#92b8ed91';ctx.lineWidth=1/view.zoom;ctx.setLineDash([3/view.zoom,5/view.zoom]);
    const pose=renderShipPose(unit);
    ctx.beginPath();ctx.moveTo(pose.x,pose.y);
    for(const point of positions) ctx.lineTo(point.x,point.y);
    ctx.stroke();ctx.setLineDash([]);
    for(const point of positions) {
      circle(ctx,point.x,point.y,3.1/view.zoom);ctx.stroke();
    }
  }
}
function drawExtraction(ctx,entities) {
  for(const unit of entities) {
    if(unit.mode!=='orbit'||unit.current?.type!=='gather') continue;
    const planet=planetAt(unit.current.planet);
    const resource=unit.cargoType;
    if(!planet||resource===null) continue;
    const pose=renderShipPose(unit);
    const angle=Math.atan2(pose.y-planet.y,pose.x-planet.x);
    const x=planet.x+Math.cos(angle)*planet.r*.90,y=planet.y+Math.sin(angle)*planet.r*.90;
    const color=RES[resource].color;
    ctx.beginPath();ctx.moveTo(pose.x,pose.y);ctx.lineTo(x,y);
    ctx.lineWidth=6;ctx.strokeStyle=color+'25';ctx.stroke();ctx.lineWidth=1;ctx.strokeStyle=color+'cd';ctx.stroke();
    for(let i=0;i<3;i++) {
      const progress=fract(game.time*2.8+i/3+unit.id*.31);
      ctx.fillStyle=color;
      const jitter=Math.sin(i*9+game.time*8)*4;
      ctx.fillRect(x+(pose.x-x)*progress+jitter,y+(pose.y-y)*progress-jitter,1.9,1.9);
    }
  }
}
function drawEngagementMarker(ctx,entity,x,y,relation,target,inspected,thin) {
  const step=1/view.zoom;
  const radius=thin?(entity.structure?13:10)*step:Math.max(13*step,entity.r*(entity.structure?1.21:1.43));
  const color=target?(target.active?'#ff909a':'#ffcc99'):RELATION_COLORS[relation];
  if(!color) return;
  ctx.save();
  ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=(target?.active?2:1.2)*step;
  if(target||inspected) {
    const arm=Math.min(radius*.48,10*step);
    if(target&&!target.active) ctx.setLineDash([2.8*step,2*step]);
    ctx.beginPath();
    for(const sx of [-1,1]) for(const sy of [-1,1]) {
      ctx.moveTo(x+sx*(radius-arm),y+sy*radius);
      ctx.lineTo(x+sx*radius,y+sy*radius);
      ctx.lineTo(x+sx*radius,y+sy*(radius-arm));
    }
    ctx.stroke();ctx.setLineDash([]);
  } else if(entity.structure&&relation!=='neutral') {
    const size=3*step;
    const cx=x+radius*.65,cy=y-radius*.65;
    ctx.beginPath();
    if(relation==='ally') {
      ctx.moveTo(cx,cy-size);ctx.lineTo(cx+size,cy);ctx.lineTo(cx,cy+size);ctx.lineTo(cx-size,cy);ctx.closePath();
    } else {
      ctx.moveTo(cx-size,cy-size);ctx.lineTo(cx+size,cy+size);ctx.moveTo(cx+size,cy-size);ctx.lineTo(cx-size,cy+size);
    }
    ctx.stroke();
  }
  if(target) {
    const label=target.active?'ALVO':'NA FILA';
    ctx.textAlign='center';ctx.textBaseline='bottom';ctx.font='700 '+10*step+'px monospace';
    ctx.lineWidth=3*step;ctx.strokeStyle='#0b121e';ctx.strokeText(label,x,y-radius-10*step);ctx.fillText(label,x,y-radius-10*step);
  }
  ctx.restore();
}
function rememberedBuildings(viewer) {
  const records=game.networkViewer===undefined?viewer.rememberedBuildings:game.rememberedBuildings;
  return (records??[]).filter(building=>{
    const current=at(building.id);
    return fogAt(viewer.id,building.x,building.y)===1&&!(alive(current)&&visibleEntity(viewer.id,current));
  });
}
function drawRememberedBuildings(ctx,viewer,thin,[left,top,right,bottom]) {
  ctx.save();
  ctx.globalAlpha=.6;
  ctx.imageSmoothingEnabled=false;
  for(const building of rememberedBuildings(viewer)) {
    const {x,y,kind}=building;
    const size=thin?15/view.zoom:structureSpriteSize(building);
    const offset=size/2;
    if(x+offset<left||x-offset>right||y+offset<top||y-offset>bottom) continue;
    const player=faction(building.owner);
    const sprite=thin?structureMarkerSprite(kind,player.color):shipSprite(player.civ,kind,true,player.color,kind==='base'&&size*view.zoom<85);
    ctx.drawImage(sprite,x-offset,y-offset,size,size);
  }
  ctx.restore();
}
function drawLaserTowerBeam(ctx,tower,t,targetId) {
  const target=at(targetId);
  if(!alive(target)||(!target.meteor&&!visibleEntity(human().id,target))) return;
  const end=renderShipPose(target);
  const width=clamp(1/view.zoom,.7,3);
  ctx.save();
  ctx.globalCompositeOperation='lighter';
  ctx.lineCap='round';
  ctx.beginPath();
  ctx.moveTo(tower.x,tower.y);
  ctx.lineTo(end.x,end.y);
  for(const [size,color] of [[10,'#f4143226'],[4,'#ff204999'],[1.4,'#fff2e6']]) {
    ctx.lineWidth=size*width;
    ctx.strokeStyle=color;
    ctx.stroke();
  }
  const radius=(14+2*Math.sin(t*21))*width;
  for(const {x,y} of [tower,end]) {
    const light=ctx.createRadialGradient(x,y,0,x,y,radius);
    light.addColorStop(0,'#fffddd');
    light.addColorStop(.3,'#ff4667aa');
    light.addColorStop(1,'#ff183000');
    ctx.fillStyle=light;
    ctx.fillRect(x-radius,y-radius,2*radius,2*radius);
  }
  ctx.restore();
}
function drawBaseFlag(ctx,x,y,color) {
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(1/view.zoom,1/view.zoom);
  ctx.fillStyle='#101322';
  ctx.fillRect(-2,-22,4,23);
  ctx.fillStyle='#fff6cf';
  ctx.fillRect(-1,-21,2,21);
  ctx.beginPath();
  ctx.moveTo(1,-21);ctx.lineTo(20,-21);ctx.lineTo(15,-15);ctx.lineTo(20,-9);ctx.lineTo(1,-9);ctx.closePath();
  ctx.fillStyle=color;ctx.fill();
  ctx.strokeStyle='#101322';ctx.lineWidth=3;ctx.stroke();
  ctx.strokeStyle='#ffe5a4';ctx.lineWidth=1;ctx.stroke();
  ctx.restore();
}
// Sample closed loops on demand. Each civilization shares up to 48 frames
// across all its stations and zoom levels. Production doors are a separate layer.
function commandStationSprite(base,civ,pixels) {
  if(!prefs.stationMotion||base.build<1) return shipSprite(civ,'base',true);
  const period=commandPeriods[civ];
  const steps=Math.min(48,period*(pixels<85?4:pixels<120?6:[20,12,6][runtime.detail||0]));
  const fps=steps/period;
  const frame=Math.floor(game.time*fps);
  let door=-1,opening=0;
  if(civ===0) {
    const task=base.queue?.[0];
    const age=game.time-(base.lastLaunch??-Infinity);
    if(age>=0&&age<1.6) {
      door=base.launchDock;
      opening=clamp((1.6-age)/.85,0,1);
    } else if(task?.type==='unit'&&task.left<1) {
      door=((base.launchDock??-1)+1)%3;
      opening=1-task.left;
    }
  }
  const frames=runtime.commandFrames??=new Map();
  const key=civ*4;
  let cycle=frames.get(key);
  if(!cycle) {
    cycle={images:[]};
    frames.set(key,cycle);
  }
  const index=Math.floor((frame%steps)*48/steps);
  let image=cycle.images[index];
  if(!image) {
    image=canvas(160);
    paintCommandBase(image.getContext('2d'),civ,index*period/48);
    cycle.images[index]=image;
  }
  cycle.sprite=image;
  cycle.fps=fps;
  if(door<0) return image;
  const dockKey=key+door+1;
  let slot=frames.get(dockKey);
  if(!slot) {
    slot={sprite:canvas(160)};
    frames.set(dockKey,slot);
  }
  const aperture=Math.round(opening*16);
  if(slot.index!==index||slot.aperture!==aperture) {
    const ctx=slot.sprite.getContext('2d');
    ctx.clearRect(0,0,160,160);
    ctx.drawImage(image,0,0);
    paintCommandBase(ctx,civ,0,door,aperture/16);
    Object.assign(slot,{index,aperture});
  }
  return slot.sprite;
}
// Fade across the inner rim. Overlapping clouds never stack opacity losses.
function nebulaOpacity(x,y,fields){
  let opacity=1;
  for(const f of fields){
    if(f.kind!=='cloud') continue;
    const dx=x-f.x,dy=y-f.y,d2=dx*dx+dy*dy;
    if(d2>=f.r*f.r) continue;
    const depth=(1-Math.sqrt(d2)/f.r)/.15;
    if(depth>=1) return .45;
    opacity=Math.min(opacity,1-.55*depth*depth*(3-2*depth));
  }
  return opacity;
}
function drawEntities(ctx,entities,thin,t,attackTargets) {
  for(const e of entities) {
    const {x,y,angle}=renderShipPose(e);
    let towing=false;
    if(e.current?.type==='tow'&&e.current.latched) {
      const target=at(e.current.target);
      if(alive(target)&&inTractorRange(e,target)&&visibleEntity(human().id,target)) {
        towing=true;
        const load=renderShipPose(target);
        const dx=load.x-x,dy=load.y-y;
        const along=dx*Math.cos(angle)+dy*Math.sin(angle);
        const across=dy*Math.cos(angle)-dx*Math.sin(angle);
        const tint=CIVS[faction(e.owner).civ].engine;
        const scale=thin?0:e.r*2.8/64;
        ctx.save();
        ctx.translate(x,y);
        ctx.rotate(angle);
        const light=ctx.createLinearGradient(0,0,along,across);
        light.addColorStop(0,tint+'cc');light.addColorStop(1,tint+'55');
        ctx.strokeStyle=light;
        for(const side of [-1,1]) {
          ctx.beginPath();
          ctx.moveTo(28*scale,side*10*scale);
          ctx.lineTo(along,across+side*Math.min(target.r*.35,16));
          ctx.lineWidth=4/view.zoom;ctx.globalAlpha=.26;ctx.stroke();
          ctx.lineWidth=1.4/view.zoom;ctx.globalAlpha=1;ctx.stroke();
        }
        ctx.restore();
      }
    }
    const p=faction(e.owner),color=p.color;
    const selected=ui.selected.has(e.id);
    const inspected=ui.inspectedEntity===e.id;
    const target=attackTargets.get(e.id);
    const displayRadius=e.kind==='base'&&!thin?structureSpriteSize(e)*.47:e.r;
    const operating=e.structure||shipOperational(e);
    const forming=e.formUntil>game.time;
    const visibility=forming?.45:e.cloak?.35:operating?1:.5;
    if(forming||e.fuseEnd||e.fusion) {
      ctx.save();
      ctx.strokeStyle=forming?'#79efff':'#ffd58a';
      ctx.lineWidth=2/view.zoom;
      const partner=e.fusionLead&&at(e.fusion);
      if(partner&&e.owner===human().id) {
        ctx.setLineDash([6/view.zoom,5/view.zoom]);
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(partner.x,partner.y);ctx.stroke();
        ctx.setLineDash([]);
      }
      const left=(forming?e.formUntil:e.fuseEnd)-game.time;
      if(left>0) {
        ctx.beginPath();ctx.arc(x,y,e.r+6/view.zoom,t*4,t*4+5);ctx.stroke();
        ctx.font='bold '+12/view.zoom+'px sans-serif';
        ctx.textAlign='center';ctx.fillStyle=ctx.strokeStyle;
        ctx.fillText(Math.ceil(left)+'s',x,y-e.r-9/view.zoom);
      }
      ctx.restore();
    }
    const watch=e.kind==='watch'&&e.build>=1;
    if(watch&&selected&&e.owner===human().id) {
      ctx.save();
      ctx.strokeStyle='#89e8ef70';ctx.lineWidth=1/view.zoom;
      ctx.setLineDash([5/view.zoom,5/view.zoom]);
      circle(ctx,x,y,visionRadius(e));ctx.stroke();
      ctx.restore();
    }
    const baseAlpha=visibility*(e.structure&&e.build<1?.65:1);
    ctx.globalAlpha=!e.structure&&game.config.nebulae&&game.space
      ?Math.min(baseAlpha,nebulaOpacity(x,y,game.space.fields)):baseAlpha;
    if(thin) {
      const radius=2.4/view.zoom;
      ctx.fillStyle=color;
      if(e.structure||UNIT[e.kind].collector||UNIT[e.kind].tug) {
        const size=15/view.zoom;
        ctx.imageSmoothingEnabled=false;
        ctx.drawImage(structureMarkerSprite(e.kind,color),x-size/2,y-size/2,size,size);
      } else if(e.kind==='worker') {
        ctx.strokeStyle=color;ctx.lineWidth=1/view.zoom;
        ctx.strokeRect(x-radius,y-radius*.72,2*radius,1.44*radius);
      } else if(UNIT[e.kind].trade) {
        ctx.fillStyle='#ffd98d';ctx.fillRect(x-radius*1.2,y-radius*.65,2.4*radius,1.3*radius);
      } else if(UNIT[e.kind].scan) {
        ctx.beginPath();ctx.moveTo(x+radius*1.65,y);ctx.lineTo(x,y+radius);
        ctx.lineTo(x-radius*1.65,y);ctx.lineTo(x,y-radius);ctx.fill();
      } else {
        ctx.beginPath();ctx.moveTo(x+radius*1.3,y);ctx.lineTo(x-radius*.5,y+radius);ctx.lineTo(x-radius*.5,y-radius);ctx.fill();
      }
      ctx.globalAlpha=baseAlpha;
    } else {
      const sensor=!e.structure&&UNIT[e.kind].scan;
      const size=e.structure?structureSpriteSize(e):e.r*(e.kind==='apollo'?3.85:sensor?3.58:e.kind==='worker'?3.18:e.kind==='science'?3.65:2.8);
      const compact=e.kind==='base'?size*view.zoom<85:(e.kind==='worker'||e.kind==='science'||e.kind==='scout'||e.kind==='anchor'||e.kind==='satellite')&&size*view.zoom<24;
      const sprite=e.kind==='base'?commandStationSprite(e,p.civ,size*view.zoom):shipSprite(p.civ,e.kind,e.structure,e.structure||e.kind==='worker'?p.color:null,compact);
      ctx.save();
      ctx.translate(x,y);
      if(!e.structure) ctx.rotate(angle);

      const thrust=(e.kind==='anchor'||e.kind==='apollo')?clamp((e.travelSpeed||0)/unitSpeed(e),0,1):1;
      if(thrust>0&&!e.structure&&operating&&e.current&&e.mode!=='wait'&&e.mode!=='build'&&e.mode!=='scan') {
        const tail=thrust*(6+3*Math.sin(t*25+e.id)+(e.warp==='cruise'?41:0));
        const twin=e.kind==='apollo'||e.kind==='scout'||e.kind==='anchor';
        const exhaust=-size*(twin ? .46 : e.kind==='science' ? .48 : .28);
        const flame=ctx.createLinearGradient(exhaust,0,exhaust-tail,0);
        flame.addColorStop(0,CIVS[p.civ].engine);flame.addColorStop(1,CIVS[p.civ].engine+'00');
        ctx.fillStyle=flame;
        if(twin) {
          const offset=size*(e.kind==='apollo'?12.5/88:(e.kind==='anchor'?15:9)/64);
          for(const y of [-offset,offset]) ctx.fillRect(exhaust-tail,y-1.5,tail,3);
        } else ctx.fillRect(exhaust-size*.01-tail,-1.5,tail,3);
        if(e.warp!=='idle') {
          ctx.strokeStyle=e.warp==='cruise'?'#a5dfff78':'#bdc0f7a1';
          ctx.beginPath();ctx.ellipse(1,0,e.r*(1.5+Math.sin(t*15)*.3),e.r*.82,0,0,TAU);ctx.stroke();
        }
      }
      const extent=size*(sprite.renderScale||1);
      ctx.imageSmoothingEnabled=false;
      ctx.drawImage(sprite,-extent/2,-extent/2,extent,extent);
      if(e.structure && !thin) drawPipeFittings(ctx,e,size);
      if(towing) {
        ctx.fillStyle=CIVS[p.civ].engine+'77';
        for(const side of [-1,1]) {
          circle(ctx,size*28/64,side*size*10/64,size*5/64);ctx.fill();
        }
      }
      ctx.restore();
      ctx.globalAlpha=baseAlpha;
      if(!e.structure&&UNIT[e.kind].collector&&game.time-e.lastHarvestAt<1.3) {
        const progress=clamp((game.time-e.lastHarvestAt)/1.3,0,1);
        ctx.strokeStyle='rgba(147,240,255,'+(.8*(1-progress))+')';ctx.lineWidth=1.6/view.zoom;
        circle(ctx,x,y,e.r*(1.4+(prefs.motion?progress*.95:0)));ctx.stroke();
      }
      ctx.fillStyle=color;
      if(e.structure && (e.kind==='lab'||INDUSTRIAL_ART[e.kind])) {
        // Inset ownership lights in the two front panels.
        for(const side of [-1,1]) {
          ctx.fillRect(x+(side*.272-.031)*size,y+.247*size,.062*size,.036*size);
        }
      } else {
        ctx.fillRect(x-e.r*.26,e.kind==='base'?y-displayRadius*.92:y+e.r*.76,e.r*.52,Math.max(1.1,e.r*.10));
      }
      if(e.assimilated) {ctx.fillStyle='#b2fc86';ctx.fillRect(x+e.r*.19,y-e.r*.5,2.8,2.8);}
      if(e.lastHit>game.time-.19&&e.shield>0) {
        ctx.strokeStyle=CIVS[p.civ].engine+'ae';ctx.lineWidth=1.1;
        circle(ctx,x,y,e.r*1.29);ctx.stroke();
      }
      if(!e.structure&&stellarSpeedFactor(e)<1) {
        ctx.lineWidth=1.4/view.zoom;ctx.strokeStyle='#b8ebffbd';ctx.setLineDash([2.5/view.zoom,4/view.zoom]);
        circle(ctx,x,y,Math.max(e.r*1.52,12/view.zoom));ctx.stroke();ctx.setLineDash([]);
      }
      if(e.cargo>.2&&e.kind==='worker') {
        ctx.fillStyle='#182939';ctx.fillRect(x-10,y+e.r+4,20,2);
        ctx.fillStyle=RES[e.cargoType].color;ctx.fillRect(x-10,y+e.r+4,20*(e.cargo/cargoCapacity(e)),2);
      }
      const reading=shipSurvey(e);
      if(reading&&(e.owner===human().id||game.config.vision&&ally(e.owner,human().id))&&planetAt(reading.planet)) {
        drawProbeProgress(ctx,x,y+e.r,reading.progress);
      }
    }
    if(watch) {
      const orbit=thin?9/view.zoom:structureSpriteSize(e)*.54;
      const phase=-renderTime*1.9+e.id;
      const ox=x+Math.cos(phase)*orbit,oy=y+Math.sin(phase)*orbit;
      const bulb=Math.max(2,1.75/view.zoom);
      ctx.fillStyle='#77ecff55';circle(ctx,ox,oy,bulb*1.65);ctx.fill();
      ctx.fillStyle='#c4fbff';circle(ctx,ox,oy,bulb);ctx.fill();
    }
    if(selected) {
      ctx.strokeStyle=color;ctx.lineWidth=1.1/view.zoom;
      circle(ctx,x,y,Math.max((thin&&!e.structure?7:11)/view.zoom,displayRadius*(e.structure?1.13:1.30)));ctx.stroke();
    }
    if(selected||inspected||target||!thin&&e.lastHit>game.time-3||!thin&&e.structure&&e.build<1) {
      const r=Math.max(displayRadius,12/view.zoom),barWidth=r*1.53;
      const barX=x-barWidth/2,barY=y-r-8/view.zoom;
      ctx.fillStyle='#1a2536';ctx.fillRect(barX,barY,barWidth,3/view.zoom);
      ctx.fillStyle=e.hp>e.maxHp*.33?'#8feaaf':'#fd899d';
      ctx.fillRect(barX,barY,barWidth*(e.structure&&e.build<1?e.build:e.hp/e.maxHp),2/view.zoom);
      if(e.structure&&e.build>=1&&e.maxShield>0) {
        const shieldY=barY+4/view.zoom;
        ctx.fillStyle='#203040';ctx.fillRect(barX,shieldY,barWidth,2/view.zoom);
        ctx.fillStyle='#89c7fa';ctx.fillRect(barX,shieldY,barWidth*(e.shield/e.maxShield),2/view.zoom);
      }
    }
    ctx.globalAlpha=1;
    if(e.conversion) {
      const left=Math.max(0,Math.ceil(e.conversion.ends-game.time));
      drawProbeProgress(ctx,x,y+(thin?8/view.zoom:e.r*1.1),conversionProgress(e.conversion),'Conversão · '+left+' s','#83f3d6');
    }
    if(target||inspected||e.structure) drawEngagementMarker(ctx,e,x,y,relationTo(human().id,e.owner),target,inspected,thin);
    if(p.initialBase===e.id) drawBaseFlag(ctx,x,y-(thin?10/view.zoom:displayRadius+5/view.zoom),color);
    if(e.beamTarget) drawLaserTowerBeam(ctx,e,t,e.beamTarget);
    if(e.secondBeamTarget) drawLaserTowerBeam(ctx,e,t,e.secondBeamTarget);
    if(e.structure&&e.rally&&selected) {
      const point=e.rally.planet===undefined?e.rally:planetAt(e.rally.planet);
      if(point) {
        ctx.strokeStyle=color+'8c';ctx.setLineDash([6/view.zoom,5/view.zoom]);
        ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(point.x,point.y);ctx.stroke();ctx.setLineDash([]);
        ctx.strokeRect(point.x-5/view.zoom,point.y-5/view.zoom,10/view.zoom,10/view.zoom);
      }
    }
  }
}
function drawProbeProgress(ctx,x,bottom,progress,label=Math.floor(progress*100)+'%',color='#97e9ff') {
  const step=1/view.zoom,y=bottom+8*step;
  ctx.fillStyle='#091727';ctx.fillRect(x-19*step,y,38*step,4*step);
  ctx.strokeStyle='#496b8c';ctx.lineWidth=step;ctx.strokeRect(x-19*step,y,38*step,4*step);
  ctx.fillStyle=color;ctx.fillRect(x-19*step,y,38*step*progress,4*step);
  ctx.font='600 '+10*step+'px system-ui';ctx.textAlign='center';ctx.textBaseline='top';
  ctx.strokeStyle='#08121e';ctx.lineWidth=3*step;
  ctx.strokeText(label,x,y+6*step);ctx.fillText(label,x,y+6*step);
}
function drawGuidedMissiles(ctx,viewer,[left,top,right,bottom]) {
  for(const missile of game.guidedMissiles) {
    const {x,y,angle}=renderShipPose(missile);
    if(x<left-32||x>right+32||y<top-32||y>bottom+32||!ally(viewer,missile.owner)&&fogAt(viewer,x,y)<2) continue;
    const color=CIVS[faction(missile.owner).civ].weapon;
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);
    const trail=ctx.createLinearGradient(-32,0,-5,0);
    trail.addColorStop(0,color+'00');trail.addColorStop(1,color+'b0');
    ctx.fillStyle=trail;ctx.fillRect(-32,-2,27,4);
    ctx.fillStyle=color;ctx.fillRect(-6,-3,10,6);
    ctx.fillStyle='#fff2ce';ctx.fillRect(-2,-1.5,9,3);
    ctx.restore();
  }
}
function drawHitNumbers(ctx,left,top,right,bottom) {
  const k=1/view.zoom,margin=90*k,viewer=human().id;
  ctx.save();
  ctx.textAlign='center';ctx.lineJoin='round';ctx.strokeStyle='#080c1c';ctx.lineWidth=3*k;
  for(const fx of runtime.effects) {
    if(fx.type!=='damage'||(fx.viewers!=null&&!(fx.viewers&(1<<viewer)))) continue;
    const age=game.time-fx.time;
    if(age<0||age>=.78||fx.x<left-margin||fx.x>right+margin||fx.y<top-margin||fx.y>bottom+margin) continue;
    const y=fx.y-(fx.boss?bossDisplayRadius(fx):fx.r)-(fx.critical?51:33)*k-(prefs.motion?age*37*k:0);
    const value=fx.amount<1?'<1':number(Math.round(fx.amount));
    const label=fx.critical?value+'!':value;
    ctx.globalAlpha=clamp((.78-age)/.28,0,1);
    ctx.font='bold '+(fx.critical?17:14)*k+'px sans-serif';
    ctx.fillStyle=fx.critical?'#ffca42':'#ffffff';
    ctx.strokeText(label,fx.x,y);ctx.fillText(label,fx.x,y);
  }
  ctx.restore();
}
function drawBattle(ctx) {
  for(const fx of runtime.effects) {
    if(fx.type==='damage') continue;
    if(!fx.meteor&&fogAt(human().id,fx.x,fx.y)<2) continue;
    const age=game.time-fx.time;
    const alpha=Math.round(255*clamp(1-age/(fx.type==='shot'?.28:.78),0,1)).toString(16).padStart(2,'0');
    if(fx.type==='explosion'||fx.type==='impact') {
      if(!prefs.explosions||runtime.detail&&fx.type==='impact'||runtime.detail===2&&age>.32) continue;
      ctx.save();
      ctx.globalAlpha*=prefs.explosions/100;
      const radius=(age+.14)*fx.size*3.6;
      ctx.strokeStyle=fx.style+alpha;ctx.lineWidth=2.5;
      circle(ctx,fx.x,fx.y,radius);ctx.stroke();
      ctx.fillStyle='#fff2b7'+alpha;circle(ctx,fx.x,fx.y,Math.max(0,fx.size*(.67-age)*1.4));ctx.fill();
      ctx.restore();
    } else {
      const blend=fx.kind==='torpedo'?clamp(age*4.8,0,1):1;
      const x=fx.x+(fx.toX-fx.x)*blend,y=fx.y+(fx.toY-fx.y)*blend;
      ctx.beginPath();ctx.moveTo(fx.x,fx.y);ctx.lineTo(x,y);
      if(!runtime.detail) {ctx.strokeStyle=fx.style+'31';ctx.lineWidth=6;ctx.stroke();}
      ctx.strokeStyle=fx.style+alpha;ctx.lineWidth=fx.kind==='assimilação'?3.5:1.45;ctx.stroke();
    }
  }
}
function drawMarkers(ctx,thin) {
  ctx.textAlign='center';
  for(const mark of game.markers) {
    const r=(thin?5:7)/view.zoom;
    ctx.strokeStyle='#f1c080';ctx.lineWidth=1/view.zoom;
    ctx.strokeRect(mark.x-r,mark.y-r,r*2,r*2);
    ctx.font=11/view.zoom+'px system-ui';ctx.fillStyle='#ffd6a7';
    ctx.fillText(mark.name,mark.x,mark.y-r*1.8);
  }
  for(const waypoint of ui.waypoints) {
    ctx.strokeStyle='#92faf5aa';ctx.lineWidth=1.25/view.zoom;
    circle(ctx,waypoint.x,waypoint.y,7/view.zoom+(renderTime-waypoint.time)*8/view.zoom);ctx.stroke();
  }
}
function drawPlanetSignalBadge(ctx,kind,x,y,size) {
  const {color}=PLANET_SIGNALS[kind];
  const half=size/2;
  ctx.fillStyle='#111c2e';
  ctx.fillRect(x-half,y-half,size,size);
  ctx.strokeStyle=color;
  ctx.lineWidth=size/20;
  ctx.strokeRect(x-half,y-half,size,size);
  ctx.drawImage(planetSignalSprite(kind),x-half,y-half,size,size);
}
function planetSignalPins() {
  const perTarget=new Map();
  const px=1/view.zoom,size=22*px,spacing=26*px;
  for(const signal of game.planetSignals||[]) {
    const target=mapSignalTarget(signal);
    if(!target) continue;
    if(!perTarget.has(target)) perTarget.set(target,[]);
    perTarget.get(target).push(signal);
  }
  return [...perTarget].map(([target,signals])=>{
    const {x}=target;
    const zoomRadius=signals[0].zone===undefined?5:12;
    const pinY=target.y-Math.max(target.r,zoomRadius*px),y=pinY-17*px;
    const badges=signals.map((signal,index)=>({signal,x:x+(index-(signals.length-1)/2)*spacing}));
    return {x,y,pinY,size,badges};
  });
}
function drawPlanetSignals(ctx,[left,top,right,bottom]) {
  if(!game.planetSignals?.length) return;
  ctx.save();
  ctx.imageSmoothingEnabled=false;
  for(const {x,y,pinY,size,badges} of planetSignalPins()) {
    if(y+size<top||y-size>bottom||badges.at(-1).x+size<left||badges[0].x-size>right) continue;
    ctx.strokeStyle=PLANET_SIGNALS[badges.at(-1).signal.kind].color;
    ctx.lineWidth=1/view.zoom;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,pinY);ctx.stroke();
    for(const badge of badges) drawPlanetSignalBadge(ctx,badge.signal.kind,badge.x,y,size);
  }
  ctx.restore();
}
function refinerySocket(refinery,post) {
  // Diagonal approaches turn outside the hull, never on a tank.
  const dx=post.x-refinery.x,dy=post.y-refinery.y;
  if(Math.abs(dx)>=Math.abs(dy)) return dx>=0?0:2;
  return dy>0?1:3;
}
function industrialPort(entity,index) {
  const [portX,portY]=INDUSTRIAL_ART[entity.kind].ports[index];
  const scale=structureSpriteSize(entity)/32;
  const dx=(portX-16)*scale,dy=(portY-16)*scale;
  const x=entity.x+dx,y=entity.y+dy;
  const clearance=16*scale+9;
  const outer=Math.abs(dx)>Math.abs(dy)?{x:entity.x+Math.sign(dx)*clearance,y}:
    {x,y:entity.y+Math.sign(dy)*clearance};
  return {x,y,outer};
}
function industrialPipeRoute(post,refinery,socket) {
  const source=industrialPort(post,socket);
  const target=industrialPort(refinery,refinerySocket(refinery,post));
  const a=source.outer,b=target.outer;
  // Aligned ports share an exact centerline, including the two different sprite sizes.
  if(socket && Math.abs(source.y-target.y)<1e-8 && (socket===1?target.x>source.x:target.x<source.x)) {
    return [source,target];
  }
  const boxes=[post,refinery].map(entity=>{
    const half=structureSpriteSize(entity)/2+4;
    return {left:entity.x-half,right:entity.x+half,top:entity.y-half,bottom:entity.y+half};
  });
  const left=Math.min(...boxes.map(box=>box.left))-5,right=Math.max(...boxes.map(box=>box.right))+5;
  const top=Math.min(...boxes.map(box=>box.top))-5,bottom=Math.max(...boxes.map(box=>box.bottom))+5;
  const candidates=[...[(a.x+b.x)/2,a.x,b.x,left,right].map(x=>[a,{x,y:a.y},{x,y:b.y},b]),
    ...[(a.y+b.y)/2,a.y,b.y,top,bottom].map(y=>[a,{x:a.x,y},{x:b.x,y},b])];
  const cost=route=>route.slice(1).reduce((sum,p,index)=>{
    const q=route[index];
    const length=Math.abs(p.x-q.x)+Math.abs(p.y-q.y);
    if(!length) return sum;
    const crosses=boxes.some(box=>p.x===q.x?
      p.x>box.left&&p.x<box.right&&Math.max(p.y,q.y)>box.top&&Math.min(p.y,q.y)<box.bottom:
      p.y>box.top&&p.y<box.bottom&&Math.max(p.x,q.x)>box.left&&Math.min(p.x,q.x)<box.right);
    return sum+length+6+(crosses?10000:0);
  },0);
  let route,best=Infinity;
  for(const candidate of candidates) {
    const score=cost(candidate);
    if(score<best) {route=candidate;best=score;}
  }
  return [source,...route,target];
}
// Shared static metal sections. Only the straight runs stretch with distance.
const pipeParts=new Map();
function pipePart(type,color='') {
  const key=type+color;
  if(pipeParts.has(key)) return pipeParts.get(key);
  const part=canvas(32),g=part.getContext('2d');
  const steel=['#14263f','#7998b5','#effaff','#a3bcd2','#506b8b','#233556','#091728','#416283'];
  function band(x,w,h,colors) {
    const gradient=g.createLinearGradient(0,16-h,0,16+h);
    colors.forEach((value,i)=>gradient.addColorStop(i/(colors.length-1),value));
    g.fillStyle=gradient;g.fillRect(x,16-h,w,2*h);
  }
  if(type==='joint') {
    for(const [r,fill] of [[16,'#071325'],[14,'#7392ae'],[11,'#cde5ed'],[8,'#294364'],[4,color]]) {
      g.fillStyle=fill;g.beginPath();g.arc(16,16,r,0,Math.PI*2);g.fill();
    }
  } else if(type==='tube') {
    band(0,32,12,['#040913','#040913']);band(0,32,10,steel);
  } else {
    band(8,16,14,['#061322','#040811']);band(10,12,13,steel);
    if(color) {
      band(2,28,7,['#354859','#071325','#122437']);
      band(6,20,3,['white',color,color]);
    }
  }
  pipeParts.set(key,part);
  return part;
}
const pipePaths=new WeakMap();
function pipePath(post,refinery,socket) {
  const cached=pipePaths.get(refinery);
  if(cached && cached.post===post && cached.socket===socket &&
    cached.x===refinery.x && cached.y===refinery.y && cached.px===post.x && cached.py===post.y)
    return cached.points;
  const route=industrialPipeRoute(post,refinery,socket);
  const points=[];
  for(const p of route) {
    const a=points.at(-2),b=points.at(-1);
    if(b&&b.x===p.x&&b.y===p.y) continue;
    if(a&&((a.x===b.x&&b.x===p.x)||(a.y===b.y&&b.y===p.y))) points.pop();
    points.push(p);
  }
  pipePaths.set(refinery,{post,socket,x:refinery.x,y:refinery.y,px:post.x,py:post.y,points});
  return points;
}
function industrialPipe(ctx,post,refinery,socket,preview=false) {
  const points=pipePath(post,refinery,socket);
  const resource=BUILD[refinery.kind].refines;
  const color=resource===0?'#ffae37':RES[resource].color;
  ctx.save();
  if(preview||view.zoom<.30) {
    ctx.beginPath();
    for(const p of points) ctx.lineTo(p.x,p.y);
    ctx.strokeStyle=color+'a0';ctx.lineWidth=2/view.zoom;
    if(preview) ctx.setLineDash([5/view.zoom,5/view.zoom]);
    ctx.stroke();
  } else {
    if(refinery.build<1) ctx.globalAlpha*=.65;
    const scale=structureSpriteSize(refinery)/208;
    for(let i=1;i<points.length;i++) {
      const a=points[i-1],b=points[i];
      ctx.save();ctx.translate(a.x,a.y);
      ctx.rotate(Math.atan2(b.y-a.y,b.x-a.x));
      ctx.scale(scale,scale);
      const length=Math.hypot(b.x-a.x,b.y-a.y)/scale;
      ctx.drawImage(pipePart('tube'),0,-16,length,32);
      ctx.fillStyle='#091728aa';
      for(let x=12;x<length-6;x+=14) ctx.fillRect(x,-10,2,20);
      if(length>50) ctx.drawImage(pipePart('collar',color),length/2-16,-16);
      if(length>24) for(const x of [8,length-8]) ctx.drawImage(pipePart('collar'),x-16,-16);
      ctx.restore();
    }
    for(let i=1;i<points.length-1;i++) {
      const p=points[i],r=16*scale;
      ctx.drawImage(pipePart('joint',color),p.x-r,p.y-r,2*r,2*r);
    }
  }
  ctx.restore();
}
// Match each visible connection to the socket nearest its destination.
// Keep the order stable so placement previews use the same free port.
function freeIndustrialSocket(post,target,used) {
  const dx=target.x-post.x,dy=target.y-post.y;
  let best=-Infinity,index=0;
  for(const [i,score] of [dy,dx,-dx].entries()) {
    if(!(used&(1<<i)) && score>best) {best=score;index=i;}
  }
  return index;
}
const connectedSockets=new Map();
// The long spans stay behind buildings. Only the ends overlap the socket lips.
function drawPipeFittings(ctx,entity,size,mask=connectedSockets.get(entity.id)) {
  if(!mask) return;
  for(const [i,[x,y]] of INDUSTRIAL_ART[entity.kind].ports.entries()) {
    if(!(mask&(1<<i))) continue;
    ctx.save();
    ctx.translate((x-16)*size/32,(y-16)*size/32);
    ctx.rotate(entity.kind==='post'?[Math.PI/2,0,Math.PI][i]:i*Math.PI/2);
    const scale=size/208;
    ctx.scale(scale,scale);
    if(entity.kind!=='post') {
      ctx.drawImage(pipePart('collar'),-36,-23,54,46);
      ctx.fillStyle='#122338';ctx.fillRect(-8,-17,10,34);
      ctx.fillStyle='#ffb537';ctx.fillRect(-6,-16,5,32);
      ctx.fillStyle='#fff3a6';ctx.fillRect(-6,-10,5,5);
    }
    ctx.drawImage(pipePart('tube'),-5,-16,27,32);
    ctx.drawImage(pipePart('collar'),-10,-16);
    ctx.restore();
  }
}
function drawRefineryPipes(ctx,viewer,[left,top,right,bottom]) {
  connectedSockets.clear();
  for(const [id,refineries] of refineryNetwork().connections) {
    if(!refineries.length) continue;
    const post=at(id);
    if(!visibleEntity(viewer,post)) continue;
    let used=0;
    for(const refinery of refineries) {
      const socket=freeIndustrialSocket(post,refinery,used);
      used|=1<<socket;
      const margin=Math.max(structureSpriteSize(post),structureSpriteSize(refinery))/2+12;
      if(Math.max(post.x,refinery.x)+margin<left||Math.min(post.x,refinery.x)-margin>right||
        Math.max(post.y,refinery.y)+margin<top||Math.min(post.y,refinery.y)-margin>bottom||
        !visibleEntity(viewer,refinery)) continue;
      connectedSockets.set(post.id,(connectedSockets.get(post.id)||0)|(1<<socket));
      connectedSockets.set(refinery.id,1<<refinerySocket(refinery,post));
      industrialPipe(ctx,post,refinery,socket);
    }
  }
}
// One reusable sleeve per civilization, rotated to match each of the six sockets.
const bioPipeCache=new Map();
function bioPipeSprite(civ) {
  if(bioPipeCache.has(civ)) return bioPipeCache.get(civ);
  const pipe=canvas(BIO_SOCKET_RADIUS,24),g=pipe.getContext('2d');
  const {hull:[shadow,mid,light,edge],engine}=CIVS[civ];
  const rect=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h);};
  const end=pipe.width-14;
  const steel=g.createLinearGradient(0,2,0,22);
  for(const [offset,color] of [[0,shadow],[.18,edge],[.38,light],[.67,mid],[.92,shadow],[1,mid]]) steel.addColorStop(offset,color);
  rect(15,4,end-15,16,'#050d1c');
  rect(15,5,end-15,13,steel);
  rect(15,9,end-15,6,shadow);
  rect(15,10,end-15,3,engine);
  rect(15,10,end-15,1,'#dbfff7');
  for(let x=44;x<end-20;x+=20) {
    rect(x,3,6,18,'#061026');
    rect(x+1,4,4,16,steel);
    rect(x+1,5,1,12,light);
  }
  for(const x of [63,end-17]) {
    rect(x-8,2,16,20,'#071124');
    rect(x-7,3,14,18,steel);
    rect(x-4,0,8,24,shadow);
    rect(x-3,1,6,21,steel);
    rect(x-3,8,6,8,shadow);
    rect(x-2,9,4,5,engine);
  }
  bioPipeCache.set(civ,pipe);
  return pipe;
}
function drawBioPipe(ctx,base,center,preview=false) {
  const sleeve=bioPipeSprite(faction(base.owner).civ);
  ctx.save();
  ctx.globalAlpha=preview?.55:center.build<1?.7:1;
  ctx.translate(base.x,base.y);
  ctx.rotate(Math.atan2(center.y-base.y,center.x-base.x));
  ctx.imageSmoothingEnabled=view.zoom<1;
  ctx.drawImage(sleeve,0,-12,dist(base,center),24);
  ctx.restore();
}
function drawBioPipes(ctx,owner,[left,top,right,bottom]) {
  for(const center of game.buildings) {
    if(center.kind!=='bio'||!alive(center)||center.x<left-280||center.x>right+280||center.y<top-280||center.y>bottom+280) continue;
    const base=bioStation(center);
    if(base&&visibleEntity(owner,base)&&visibleEntity(owner,center)) drawBioPipe(ctx,base,center);
  }
}
function drawWallField(ctx,a,b,color,preview=false) {
  ctx.save();
  ctx.globalAlpha=preview?.45:1;
  ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);
  ctx.lineWidth=9;ctx.strokeStyle=color+'40';ctx.stroke();
  ctx.lineWidth=Math.max(1/view.zoom,3);ctx.strokeStyle=color;ctx.stroke();
  ctx.lineWidth=Math.max(.6/view.zoom,1);ctx.strokeStyle='#d3fcff';
  ctx.setLineDash([7,8]);ctx.stroke();
  ctx.restore();
}
function drawWallFields(ctx,owner,[left,top,right,bottom]) {
  for(const {a,b,link,gate,minX,maxX,minY,maxY} of wallSegments()) {
    if(maxX<left||minX>right||maxY<top||minY>bottom||gate?.openUntil>game.time) continue;
    if(!visibleEntity(owner,link.node)||!visibleEntity(owner,link.other)) continue;
    drawWallField(ctx,a,b,faction(link.node.owner).color);
  }
}
function drawConstructionGhost(ctx,t) {
  if(!ui.mode?.build||!ui.pointer) return;
  let pos=screenToWorld(ui.pointer.x,ui.pointer.y);
  const def=BUILD[ui.mode.build];
  const owner=human().id;
  let valid;
  if(ui.mode.build==='wallgate') {
    const slot=wallGateSlot(owner,pos);
    valid=Boolean(slot);
    if(slot) pos=slot.center;
  } else if(ui.mode.build==='bio') {
    for(const base of buildingsOf(owner)) {
      if(base.kind!=='base'||base.build<1||!alive(base)||!visibleEntity(owner,base)) continue;
      for(const socket of bioSockets(base)) {
        ctx.strokeStyle=placementAllowed(owner,'bio',socket)?'#8bf0eb':'#8d5768';
        ctx.lineWidth=1/view.zoom;
        circle(ctx,socket.x,socket.y,def.r);ctx.stroke();
      }
    }
    const socket=nearestBioSocket(owner,pos);
    valid=Boolean(socket);
    if(socket) {
      pos=socket;
      drawBioPipe(ctx,at(socket.base),socket,true);
    }
  } else valid=placementAllowed(owner,ui.mode.build,pos);
  if(ui.mode.build==='watch'&&human().tech.watch_orbit) {
    const active=valid?nearbyWatchPlanet(owner,pos):null;
    const [left,top,right,bottom]=viewBounds();
    const margin=MAX_PLANET_RADIUS+320;
    ctx.save();
    ctx.setLineDash([5/view.zoom,5/view.zoom]);
    for(const planet of runtime.staticGrid.box(left-margin,top-margin,right+margin,bottom+margin)) {
      if(known(owner,planet)<2) continue;
      ctx.strokeStyle=planet===active?'#8bf0eb':'#8bf0eb70';
      ctx.lineWidth=(planet===active?2:1)/view.zoom;
      circle(ctx,planet.x,planet.y,watchOrbitLimit(planet));ctx.stroke();
    }
    ctx.restore();
  }
  if(valid&&ui.mode.build==='wall') {
    for(const node of wallNeighbors(owner,pos)) drawWallField(ctx,node,pos,human().color,true);
  }
  const post=valid&&def.refines!==undefined?nextPipePost(owner,pos):null;
  const color=!valid?'#ff7c92':def.refines!==undefined&&!post?'#ffd08b':'#8bf0eb';
  if(post) {
    let used=0;
    for(const other of refineryNetwork().connections.get(post.id)) used|=1<<freeIndustrialSocket(post,other,used);
    const socket=freeIndustrialSocket(post,pos,used);
    industrialPipe(ctx,post,{...pos,kind:ui.mode.build,r:def.r},socket,true);
  }
  ctx.strokeStyle=color;ctx.lineWidth=1/view.zoom;ctx.setLineDash([4/view.zoom,4/view.zoom]);
  circle(ctx,pos.x,pos.y,def.r+21);ctx.stroke();ctx.setLineDash([]);
  ctx.globalAlpha=.6;
  const sprite=shipSprite(human().civ,ui.mode.build,true,human().color);
  const size=structureSpriteSize(def);
  ctx.imageSmoothingEnabled=false;ctx.drawImage(sprite,pos.x-size/2,pos.y-size/2,size,size);
  if(post) {
    ctx.save();ctx.translate(pos.x,pos.y);
    drawPipeFittings(ctx,{kind:ui.mode.build},size,1<<refinerySocket(pos,post));
    ctx.restore();
  }
  ctx.globalAlpha=1;
}
function miniLayout() {
  const w=$('mini').clientWidth,h=$('mini').clientHeight;
  const gutter=ui.miniGrid?10:0;
  const d=Math.max(1,Math.min(w,h)-10-gutter);
  return {w,h,d,x:(w-d+gutter)/2,y:(h-d+gutter)/2};
}
function miniColor(owner) {
  return ui.miniTeams?MINI_CONTACT_COLORS[relationTo(human().id,owner)]:faction(owner).color;
}
const MINI_CONTACT_COLORS={own:'#bbf5ff',ally:'#77c9a9',enemy:'#ff8994',neutral:'#bdacd3'};
function drawPaintedTerritory(ctx,x,y,size,opacity,bounds=null) {
  if(game.config.victory!=='paint'||!game.territory.length) return;
  const n=paintGridSize(game.size),step=size/n;
  const colors=new Map(game.players.map(player=>[player.id,ctx===miniCtx?miniColor(player.id):player.color]));
  ctx.save();
  ctx.globalAlpha=opacity;
  for(const cell of game.territory) {
    const left=x+(cell.id%n)*step,top=y+Math.floor(cell.id/n)*step;
    if(bounds&&(left+step<bounds[0]||top+step<bounds[1]||left>bounds[2]||top>bounds[3])) continue;
    ctx.fillStyle=colors.get(cell.owner);
    ctx.fillRect(left,top,step,step);
  }
  ctx.restore();
}
function drawRelief(ctx,mini=null) {
  const job=human().relief;
  if(!job) return;
  const from=planetAt(job.from),to=planetAt(job.to);
  if(!from) return;
  const scale=mini?mini.d/game.size:view.zoom;
  const point=w=>({x:w.x*scale,y:w.y*scale,r:mini?5:Math.max(15,w.r*scale+7)});
  const a=point(from),b=to&&point(to);
  const pulse=prefs.motion?(1+Math.sin(renderTime*5))/2:1;
  ctx.save();
  if(mini) ctx.translate(mini.x,mini.y);
  else ctx.scale(1/scale,1/scale);
  ctx.strokeStyle='#65ffc0';
  ctx.fillStyle='#65ffc0';
  if(b) {
    ctx.save();
    ctx.translate(a.x,a.y);
    ctx.rotate(Math.atan2(b.y-a.y,b.x-a.x));
    const length=Math.hypot(b.x-a.x,b.y-a.y);
    ctx.lineWidth=mini?1:2;
    ctx.setLineDash(mini?[3,2]:[10,6]);
    if(prefs.motion) ctx.lineDashOffset=-renderTime*18;
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(length,0);ctx.stroke();
    const step=mini?32:140,h=mini?3:7;
    for(let x=Math.min(step/2,length/2);x<length;x+=step) {
      ctx.beginPath();ctx.moveTo(x+h,0);ctx.lineTo(x-h,-h);ctx.lineTo(x-h,h);ctx.fill();
    }
    ctx.restore();
  }
  for(const pos of b?[a,b]:[a]) {
    const active=job.picked?pos===b:pos===a;
    ctx.globalAlpha=active?.5+.5*pulse:.75;
    ctx.lineWidth=mini?1.6:2.5;
    circle(ctx,pos.x,pos.y,pos.r+(active?pulse*(mini?2:6):0));ctx.stroke();
    const y=pos.y-(mini?0:pos.r+14),size=mini?2:10;
    ctx.fillStyle='#072d25';circle(ctx,pos.x,y,size);ctx.fill();ctx.stroke();
    ctx.fillStyle='#97ffca';
    if(!mini) {
      ctx.font='bold 16px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(pos===a?'+':'✓',pos.x,y);
    }
  }
  ctx.restore();
}
function miniWorlds(player) {
  if(game.config.lan||hasGalacticVision(player.id)) return game.planets;
  const team=game.players.filter(p=>p===player||game.config.vision&&ally(player.id,p.id));
  const key=[player.id,runtime.knowledgeVersion,...team.map(p=>p.id)].join(':');
  if(runtime.miniChart?.key!==key)
    runtime.miniChart={key,worlds:game.planets.filter(p=>known(player.id,p)>0)};
  return runtime.miniChart.worlds;
}
function drawMini(attackTargets=attackAssignments(human().id),surveys=visibleSurveys(human().id)) {
  resetCanvas($('mini'),miniCtx,1.25);
  const m=miniLayout(),ctx=miniCtx,p=human(),scale=m.d/game.size;
  ctx.fillStyle='#080e1a';ctx.fillRect(0,0,m.w,m.h);
  ctx.fillStyle='#0d1929';ctx.fillRect(m.x,m.y,m.d,m.d);
  const n=game.fogCells;
  const step=m.d/n;
  drawSectorSweep(ctx,m.x,m.y,scale,true,()=>{
  if(game.config.visibility!=='full'&&!hasGalacticVision(p.id)&&n>=192) {
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(fogRaster(p.id,true),m.x,m.y,m.d,m.d);
    ctx.restore();
  } else if(game.config.visibility!=='full'&&!hasGalacticVision(p.id)) for(let y=0;y<n;y++) {
    let i=0;
    while(i<n) {
      const level=fogCell(p.id,y*n+i);
      let end=i+1;
      while(end<n&&fogCell(p.id,y*n+end)===level) end++;
      if(level>0) {
        ctx.fillStyle=level===2?'#1c3545':'#122335';
        ctx.fillRect(m.x+i*step,m.y+y*step,(end-i)*step+.2,step+.2);
      }
      i=end;
    }
  }
  });
  drawPaintedTerritory(ctx,m.x,m.y,m.d,.54);
  if(miniVisible('gas')) drawGas(ctx,m.x,m.y,m.d,1);
  if(ui.miniGrid) drawSectors(ctx,m.x,m.y,m.d,true);
  drawSpace(ctx,m.x,m.y,scale,true);
  drawArena(ctx,game.arena,(x,y)=>[m.x+x*m.d,m.y+y*m.d],1);
  drawCircuit(ctx,m.x,m.y,scale,1);
  const planetDots=new Set();
  if(ui.miniPlanets) for(const planet of miniWorlds(p)) {
    const level=known(p.id,planet);
    if(level===0) continue;
    const scanned=hasOwnSurvey(p.id,planet);
    const selected=ui.planet===planet.id;
    const x=m.x+planet.x*scale,y=m.y+planet.y*scale;
    if(selected) {
      ctx.strokeStyle='#c8f0ff';ctx.lineWidth=1;circle(ctx,x,y,3.1);ctx.stroke();
      continue;
    }
    const dot=level>=2&&planet.giant?2.8:scanned?1.8:1.1;
    const key=dot+':'+Math.floor(x/2)+':'+Math.floor(y/2);
    if(planetDots.has(key)) continue;
    planetDots.add(key);
    ctx.fillStyle=scanned?'#659ca4':level===2?'#708da4':'#596c80';
    ctx.fillRect(x-dot/2,y-dot/2,dot,dot);
  }
  ctx.save();
  ctx.globalAlpha=.6;
  for(const building of rememberedBuildings(p)) {
    const size=building.kind==='base'?5:3;
    ctx.strokeStyle=miniColor(building.owner);
    ctx.lineWidth=1;
    ctx.strokeRect(m.x+building.x*scale-size/2,m.y+building.y*scale-size/2,size,size);
  }
  ctx.restore();
  const contacts=new Map();
  for(const entity of [...game.buildings,...game.units]) {
    if(!alive(entity)||!visibleEntity(p.id,entity)) continue;
    const x=m.x+entity.x*scale,y=m.y+entity.y*scale;
    const target=attackTargets.get(entity.id);
    const selected=ui.selected.has(entity.id)||ui.inspectedEntity===entity.id,station=entity.kind==='base';
    const relation=relationTo(p.id,entity.owner),mother=entity.kind==='mothership';
    const priority=mother?6:target?5:selected?4:station?3:relation==='enemy'||relation==='own'?2:1;
    const key=Math.floor(x/3)+':'+Math.floor(y/3);
    if((contacts.get(key)?.priority||0)>=priority) continue;
    contacts.set(key,{x,y,target,selected,station,mother,relation,priority,owner:entity.owner});
  }
  for(const {x,y,target,selected,station,mother,relation,owner} of [...contacts.values()].sort((a,b)=>a.priority-b.priority)) {
    const color=miniColor(owner);
    ctx.fillStyle=color;
    if(mother) {
      ctx.beginPath();ctx.moveTo(x,y-4);ctx.lineTo(x+4,y);ctx.lineTo(x,y+4);ctx.lineTo(x-4,y);ctx.closePath();
      ctx.fill();
    } else {
      const dot=station?3:2;
      ctx.fillRect(x-dot/2,y-dot/2,dot,dot);
    }
    if(station||target||selected) {
      ctx.strokeStyle=target?(target.active?'#ff909a':'#ffcc99'):color;
      ctx.lineWidth=1;
      circle(ctx,x,y,station?3.8:3);ctx.stroke();
    }
  }
  for(const mark of game.markers) {
    ctx.fillStyle='#f7c886';ctx.fillRect(m.x+mark.x*scale-1,m.y+mark.y*scale-1,2,2);
  }
  if(ui.miniStars) for(const star of game.stars) {
    const x=m.x+star.x*scale,y=m.y+star.y*scale;
    if(ui.star===star) {
      ctx.strokeStyle='#ffe8a2a8';ctx.lineWidth=1;
      circle(ctx,x,y,Math.max(4,STELLAR_PROFILES[star.type].range*scale));ctx.stroke();
    }
    drawStellarMarker(ctx,x,y,3.9,STELLAR_PROFILES[star.type].color);
  }
  for(const meteor of game.meteors) {
    if(alive(meteor)&&miniVisible(meteor.boss?"boss":"meteor")) drawMeteorPing(ctx,m.x+clamp(meteor.x,0,game.size)*scale,m.y+clamp(meteor.y,0,game.size)*scale,.76,meteor);
  }
  if(ui.miniPlanets&&game.config.victory==='domination') {
    const territories=new Map();
    for(const planet of game.planets) {
      const color=planetControllerColor(planet,known(p.id,planet))&&miniColor(planet.controller),progress=surveys.get(planet.id)?.progress;
      if(!color&&progress===undefined) continue;
      const x=m.x+planet.x*scale,y=m.y+planet.y*scale;
      const key=Math.floor(x/3)+':'+Math.floor(y/3);
      if(territories.get(key)?.progress!==undefined) continue;
      territories.set(key,{x,y,color,progress});
    }
    for(const {x,y,color,progress} of territories.values()) drawDominationContact(ctx,x,y,.93,color,progress);
  }
  if(game.config.victory==='zones') for(const zone of game.zones) {
    drawCaptureZone(ctx,zone,m.x+zone.x*scale,m.y+zone.y*scale,Math.max(3,zone.r*scale),.65);
  }
  const [left,top,right,bottom]=viewBounds().map(value=>clamp(value,0,game.size));
  const w=Math.min(m.d,Math.max(5,(right-left)*scale)),h=Math.min(m.d,Math.max(5,(bottom-top)*scale));
  const x=clamp(m.x+(left+right)*scale/2-w/2,m.x,m.x+m.d-w);
  const y=clamp(m.y+(top+bottom)*scale/2-h/2,m.y,m.y+m.d-h);
  ctx.strokeStyle='#08121f';ctx.lineWidth=3;ctx.strokeRect(x,y,w,h);
  ctx.strokeStyle='#e2fafc';ctx.lineWidth=1.2;ctx.strokeRect(x,y,w,h);
  ctx.strokeStyle='#3a5665';ctx.strokeRect(m.x-.5,m.y-.5,m.d+1,m.d+1);
  drawRelief(ctx,m);
  const warning=game.space?.bossWarning;
  if(warning&&miniVisible('boss')) {
    const color=BOSS_FORMS[warning.form].color;
    const pulse=prefs.motion?(1+Math.sin(game.time*5))*.5:.5;
    const radius=Math.max(10,740*scale);
    ctx.save();
    ctx.translate(m.x+warning.x*scale,m.y+warning.y*scale);
    ctx.fillStyle=color+'38';ctx.strokeStyle=color;ctx.lineWidth=2;
    circle(ctx,0,0,radius);ctx.fill();ctx.stroke();
    ctx.globalAlpha=1-pulse*.8;
    circle(ctx,0,0,radius+2+6*pulse);ctx.stroke();
    ctx.globalAlpha=1;ctx.fillStyle='#160f25';circle(ctx,0,0,8);ctx.fill();
    ctx.fillStyle='#fff';ctx.font='bold 14px sans-serif';ctx.textAlign='center';
    ctx.fillText('!',0,5);
    ctx.restore();
  }
  const signals=new Map((game.planetSignals||[]).map(signal=>[mapSignalTarget(signal),signal.kind]));
  ctx.imageSmoothingEnabled=false;
  for(const [target,kind] of signals) {
    if(target) drawPlanetSignalBadge(ctx,kind,m.x+target.x*scale,m.y+target.y*scale,9);
  }
}
function drawGas(ctx,x,y,size,line) {
  const zone=gasZone();
  if(!zone||zone.side>=game.size) return;
  const scale=size/game.size,left=zone.x*scale,top=zone.y*scale,safe=zone.side*scale;
  ctx.save();
  function ring(points) {
    points.forEach((p,i)=>ctx[i?'lineTo':'moveTo'](x+p.x*scale,y+p.y*scale));
    ctx.closePath();
  }
  if(game.arena) {
    ctx.beginPath();ring(game.arena.outer);ring(game.arena.hole);ctx.clip('evenodd');
  }
  if(zone.routed&&zone.refuge) {
    const field=gasField(game.arena,zone.refuge),{n,step,depth}=field;
    const limit=gasDepth(zone,field,game.arena);
    if(zone.side>=step*4) {
      if(field.limit!==limit) {
        const area=new Path2D(),edge=new Path2D();
        const safeCell=(i,j)=>i>=0&&j>=0&&i<n&&j<n&&depth[j*n+i]>=0&&depth[j*n+i]<=limit;
        for(let j=0;j<n;j++) for(let i=0;i<n;i++) {
          if(!safeCell(i,j)) continue;
          area.rect(i,j,1,1);
          for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]]) if(!safeCell(i+dx,j+dy)) {
            const a=i+Math.max(dx,0),b=j+Math.max(dy,0);
            edge.moveTo(a,b);edge.lineTo(a+Math.abs(dy),b+Math.abs(dx));
          }
        }
        area.rect(0,0,n,n);
        Object.assign(field,{area,edge,limit});
      }
      ctx.translate(x,y);ctx.scale(scale*step,scale*step);
      ctx.fillStyle='rgba(170,220,58,.22)';ctx.fill(field.area,'evenodd');
      ctx.lineWidth=line/(scale*step);ctx.strokeStyle='#c6f864';ctx.stroke(field.edge);
      ctx.restore();return;
    }
  }
  function boundary() {
    if(zone.routed) {
      const cx=x+zone.refuge.x*scale,cy=y+zone.refuge.y*scale;
      ctx.moveTo(cx+safe/2,cy);ctx.arc(cx,cy,safe/2,0,TAU);ctx.closePath();
    } else if(['round','maze','realms','rooms'].includes(zone.shape)) {
      const cx=x+left+safe/2,cy=y+top+safe/2,r=gasRadius(zone,game.arena)*scale;
      ctx.moveTo(cx+r,cy);ctx.arc(cx,cy,r,0,TAU);ctx.closePath();
    } else if(zone.shape&&zone.shape!=='hollow') ring(gasOutline(zone,game.arena));
    else ctx.rect(x+left,y+top,safe,safe);
  }
  ctx.beginPath();ctx.rect(x,y,size,size);boundary();
  ctx.fillStyle='rgba(170,220,58,.22)';
  ctx.fill('evenodd');
  if(size===game.size) cosmicSmoke(ctx,left,top,zone.shape?0:safe);
  ctx.beginPath();boundary();
  ctx.lineWidth=line;
  ctx.strokeStyle='#c6f864';
  ctx.stroke();
  ctx.restore();
}
