function sendDoctrine(mode,data={}) {
  const ships=selectedShips().filter(u=>UNIT[u.kind].attack).map(u=>u.id);
  const action={type:'doctrine',mode,ships,...data};
  if(!ships.length||!gameAction('doctrine',action,()=>applyLanAction(human().id,action))) {
    toast('Verifique a seleção e o destino.','warn');return false;
  }
  setMode(null);refreshHud(true);return true;
}
function updateCircuitBar() {
  const points=ui.mode.points;
  ui.miniDirty=true;
  $('undoPoint').disabled=!points.length;
  $('startCircuit').disabled=!points.some(q=>dist(points[0],q)>30);
  $('startCircuit').textContent='Patrulhar · '+points.length+'/12';
}
$('undoPoint').onclick=()=>{ui.mode.points.pop();updateCircuitBar();};
$('startCircuit').onclick=()=>sendDoctrine('circuit',{points:ui.mode.points});
$('cancelCircuit').onclick=()=>setMode(null);
function clickedEntities(point,hitPixels=13) {
  const radius=Math.max(28,hitPixels/view.zoom);
  return runtime.dynamicGrid.near(point,radius+465).filter(entity=>alive(entity)&&visibleEntity(human().id,entity)&&
    dist(renderShipPose(entity),point)<=Math.max(entity.r+6,radius))
    .sort((a,b)=>dist(renderShipPose(a),point)-dist(renderShipPose(b),point));
}
function clickedPlanet(point,planetsVisible=ui.worldPlanets,hitPixels=9) {
  if(!planetsVisible) return null;
  const radius=Math.max(MAX_PLANET_RADIUS+12,hitPixels/view.zoom);
  return runtime.staticGrid.near(point,radius).filter(planet=>known(human().id,planet)>0&&dist(planet,point)<=Math.max(planet.r+12,hitPixels/view.zoom))
    .sort((a,b)=>dist(a,point)-dist(b,point))[0];
}
function clickedMeteor(point,radius=11/view.zoom,mini=false) {
  return game.meteors.filter(meteor=>alive(meteor)&&dist(meteor,point)<=Math.max((meteor.boss&&!mini?bossDisplayRadius(meteor):meteor.r)+6,radius))
    .sort((a,b)=>dist(a,point)-dist(b,point))[0];
}
function clickedStar(point,radius=8/view.zoom,visible=ui.worldStars) {
  if(!visible) return;
  return game.stars.filter(star=>dist(star,point)<=Math.max(star.r,radius))
    .sort((a,b)=>dist(a,point)-dist(b,point))[0];
}
function clickedOwnSignal(point) {
  const owner=human().id;
  for(const {y,size,badges} of planetSignalPins()) {
    if(Math.abs(point.y-y)>size/2) continue;
    const hit=badges.find(badge=>Math.abs(point.x-badge.x)<=size/2);
    if(hit?.signal.owner===owner) return hit.signal;
  }
  return null;
}
function interceptMeteor(ships,meteor,append=false) {
  if(!alive(meteor)) return false;
  const armed=ships.filter(ship=>UNIT[ship.kind]?.attack);
  if(!armed.length) {toast('Selecione naves armadas para interceptar o meteoro.','meteor');return false;}
  for(const ship of armed) orderShip(ship,{type:'attack',target:meteor.id},append);
  if(armed.every(ship=>ship.cloak)) toast('Desative a camuflagem para disparar.');
  inspectMeteor(meteor);
  return true;
}
function orderAttack(ships,target,append=false) {
  const viewer=human().id;
  if(!alive(target)||!opposed(viewer,target.owner)||!visibleEntity(viewer,target)) return false;
  if(target.structure) inspectEntity(target);
  if(protectedByConversionArea(target)) {toast('A construção está protegida na área de conversão.');return true;}
  if(!hostile(viewer,target.owner)) {toast('O tratado de paz ainda está em vigor.','warn');return true;}
  const fleet=ships.filter(ship=>UNIT[ship.kind]?.attack);
  if(!fleet.length) {toast('Selecione naves armadas para atacar.','warn');return true;}
  for(const ship of fleet) orderShip(ship,{type:'attack',target:target.id},append);
  if(fleet.every(ship=>ship.cloak)) toast('Desative a camuflagem para disparar.');
  ui.miniDirty=true;
  refreshHud(true);
  return true;
}
function closeOrbitSettings() {
  const editor=$('orbitEditor');
  ui.orbitEdit=null;
  editor.hidden=true;
  if(editor.contains(document.activeElement)) $('world').focus({preventScroll:true});
}
function fitOrbitPreview(body,radius) {
  const width=worldWidth||$('world').clientWidth,height=worldHeight||$('world').clientHeight;
  if(!width||!height) return;
  const screen=worldToScreen(body);
  const padding=24;
  const edge=radius*view.zoom+padding;
  if(screen.x>=edge&&screen.y>=edge&&screen.x<=width-edge&&screen.y<=height-edge) return;
  view.zoom=view.goal=clamp(Math.min(view.zoom,(Math.min(width,height)-padding*2)/(2*radius)),Math.min(.025,galaxyZoom()),1.7);
  view.mode=view.zoom>.66?'tactical':view.zoom>.26?'strategy':'galaxy';
  focusPoint(body);
}
function updateOrbitPreview() {
  const edit=ui.orbitEdit;
  if(!edit) return;
  const body=orbitalBody(edit);
  const fleet=edit.fleet.map(at).filter(ship=>canOrbit(ship,body));
  if(!body||!fleet.length) {closeOrbitSettings();return;}
  edit.radius=Number($('patrolRadius').value);
  $('patrolValue').value=number(edit.radius)+' u';
  fitOrbitPreview(body,edit.radius);
}
function openOrbitSettings(body,append=false) {
  if(!body) return;
  const fleet=selectedShips().filter(ship=>canOrbit(ship,body));
  if(!fleet.length) {
    const message=body.structure?'Escolha uma construção própria ou aliada e selecione suas naves.':
      human().tech.planetary_patrol?'Selecione naves de combate ou uma nave de reboque para orbitar o planeta.':
      'Pesquise '+TECH.planetary_patrol.name+' na Estação de Comando.';
    toast(message,'warn');return;
  }
  const bounds=patrolLimits(body);
  const previous=fleet.find(ship=>ship.current?.type==='patrol'&&orbitalBody(ship.current)===body);
  const range=$('patrolRadius');
  range.min=bounds.min;range.max=bounds.max;range.value=clamp(previous?.current.radius??bounds.initial,bounds.min,bounds.max);
  ui.orbitEdit={...(body.structure?{target:body.id}:{planet:body.id}),radius:Number(range.value),append,fleet:fleet.map(ship=>ship.id)};
  $('orbitEditTitle').textContent=body.structure?'Órbita da construção':'Patrulha orbital';
  const name=body.structure?BUILD[body.kind].name:known(human().id,body)>=2?body.name:'Sinal desconhecido';
  $('orbitEditPlanet').textContent=name;
  $('orbitEditor').hidden=false;
  updateOrbitPreview();
  range.focus({preventScroll:true});
}
function assignOrbitalPatrol(body,radius,append=false,ships=selectedShips()) {
  if(!body) return;
  const fleet=ships.filter(ship=>canOrbit(ship,body));
  if(!fleet.length) return;
  const {min,max,initial}=patrolLimits(body);
  const orbit=clamp(Number.isFinite(radius)?radius:initial,min,max);
  const patrolSpeed=Math.min(...fleet.map(unitSpeed))*.62;
  const separation=Math.min(.32,29/orbit);
  const target=body.structure?{target:body.id}:{planet:body.id};
  for(const [index,ship] of fleet.entries()) {
    orderShip(ship,{type:'patrol',...target,radius:orbit,patrolSpeed,spacing:(index-(fleet.length-1)/2)*separation},append);
  }
  if(body.structure) {
    if(body.owner!==human().id) inspectEntity(body);
    else refreshHud(true);
  } else keepSelectionFor(body);
  toast('Órbita atribuída · raio de '+number(orbit)+' u.');
}
$('patrolRadius').addEventListener('input',updateOrbitPreview);
$('orbitCancel').addEventListener('click',closeOrbitSettings);
$('orbitEditor').addEventListener('submit',event=>{
  event.preventDefault();
  const edit=ui.orbitEdit;
  if(!edit) return;
  closeOrbitSettings();
  assignOrbitalPatrol(orbitalBody(edit),edit.radius,edit.append||queueHeld(event),edit.fleet.map(at));
});
function movement(ships,point,type,append) {
  const goal={x:clamp(point.x,0,game.size),y:clamp(point.y,0,game.size)};
  const formation=ui.fleetFormation;
  gameAction('moveFleet',{ships:ships.map(ship=>ship.id),point:goal,order:type,append,formation},
    ()=>moveFleet(ships,goal,type,append,formation));
  ui.waypoints.push({...goal,time:renderTime});
}
function assignTradeRoute(ships,target,append,origin=null) {
  let assigned=0;
  for(const ship of ships.filter(unit=>UNIT[unit.kind].trade)) {
    const home=origin||tradeOrigin(ship,target);
    if(!canTradeRoute(ship.owner,home,target)||append&&!canQueueOrder(ship)) continue;
    orderShip(ship,{type:'trade',from:home.id,target:target.id},append);
    assigned++;
  }
  if(assigned) toast('Rota comercial definida · suprimentos pagos nas duas chegadas.');
  else toast('Escolha dois Centros Comerciais operacionais a pelo menos '+TRADE_MIN_DISTANCE+' u de distância, com origem própria.','warn');
  return assigned>0;
}
function openPlanetExtraction(planet,position,append) {
  if(!canMinePlanet(human().id,planet)||!selectedWorkers().length) return false;
  keepSelectionFor(planet);
  chooseResource(planet,position.x,position.y,append);
  return true;
}
function assignStellarOrbit(star,append=false) {
  const satellites=selectedShips().filter(ship=>UNIT[ship.kind].collector);
  if(!satellites.length) {
    toast('Selecione um Satélite Coletor.','warn');
    return false;
  }
  if(!star) {
    toast('Escolha uma estrela para orbitar.','warn');
    return false;
  }
  const radius=satelliteOrbitRadius(star);
  if(radius===null) {toast('Sem espaço para orbitar perto dessa estrela.','warn');return false;}
  for(const [index,ship] of satellites.entries()) {
    const spacing=(index-(satellites.length-1)/2)*Math.min(.32,44/radius);
    orderShip(ship,{type:'patrol',star:star.id,radius,spacing},append);
  }
  toast('Satélite a caminho · '+STELLAR_PROFILES[star.type].name+'.');
  return true;
}
function tractorClick(ships,point,hits,selecting=false) {
  const anchors=ships.filter(ship=>UNIT[ship.kind].tug);
  if(!anchors.length) return false;
  const clicked=hits[0];
  const attached=anchors.find(ship=>ship.current?.type==='tow');
  if(attached&&!selecting) {
    const target=at(attached.current.target);
    const port=hits.find(entity=>entity!==target&&validSpaceport(entity,attached.owner));
    if(!alive(target)) return false;
    if(clicked===target) {
      for(const ship of anchors.filter(ship=>ship.current?.type!=='tow')) orderShip(ship,{type:'tow',target:target.id});
      return true;
    }
    if(!port&&!structureFits(target,point)) {
      toast('Escolha um destino livre ou um Porto Espacial próprio.','warn');
      return true;
    }
    const order={type:'tow',target:target.id,...(port?{port:port.id}:{x:point.x,y:point.y})};
    for(const ship of anchors.filter(ship=>ship.current?.type==='tow'&&ship.current.target===target.id)) orderShip(ship,order);
    return true;
  }
  const fleet=anchors.filter(ship=>canTow(ship,clicked));
  if(!fleet.length) return false;
  for(const ship of fleet) {
    if(ship.current?.type!=='tow'||ship.current.target!==clicked.id) orderShip(ship,{type:'tow',target:clicked.id});
  }
  return true;
}
function openAnchorPlanetOrbit(ships,planet,append) {
  if(!planet||!ships.some(ship=>UNIT[ship.kind].tug)) return false;
  keepSelectionFor(planet);
  openOrbitSettings(planet,append);
  return true;
}
function orderAt(point,position,append,explicit=null,planetsVisible=ui.worldPlanets,touch=false,starsVisible=ui.worldStars) {
  if(explicit==='circuit') {
    const points=ui.mode.points;
    if(points.length<12) points.push({x:clamp(point.x,0,game.size),y:clamp(point.y,0,game.size)});
    updateCircuitBar();return false;
  }
  if(explicit==='escort') {
    const leader=clickedEntities(point).find(u=>!u.structure&&!ui.selected.has(u.id)&&ally(human().id,u.owner));
    if(!leader) {toast('Escolha outra nave própria ou aliada.','warn');return false;}
    return sendDoctrine('escort',{target:leader.id});
  }
  if(explicit==='context') explicit=null;
  const p=human();
  const chosen=selectedEntities();
  const ships=chosen.filter(e=>!e.structure);
  const bases=chosen.filter(canSetRally);
  const star=clickedStar(point,(touch?16:8)/view.zoom,starsVisible);
  if(!explicit&&star&&ships.some(ship=>UNIT[ship.kind].collector)) return assignStellarOrbit(star,append);
  const hits=clickedEntities(point,touch?19:13);
  const targeted=hits[0];
  const planet=clickedPlanet(point,planetsVisible,touch?16:9);
  if(planet?.integrity&&ships.length&&!targeted&&(!explicit||explicit==='attackMove')) {
    return orderBombard(ships,planet,append);
  }
  if(!explicit&&planet&&planet.id===p.relief?.from&&ships.some(u=>u.kind==='apollo')) {openRelief();return true;}
  if(!explicit&&!targeted&&openAnchorPlanetOrbit(ships,planet,append)) return true;
  if((!explicit||explicit==='move')&&tractorClick(ships,point,hits)) return true;
  if(explicit==='ally') {
    const request=ui.mode.ally;
    const enemy=targeted&&opposed(p.id,targeted.owner)?targeted:null;
    if(request.type==='attack'&&!enemy) {toast('Escolha uma nave ou instalação inimiga visível.','warn');return false;}
    return sendAllyOrder(request.owner,request.type,point,request.label,request.type==='attack'?enemy:null);
  }
  const meteor=(!explicit||explicit==='attackMove')?clickedMeteor(point):null;
  if(meteor&&ships.length) return interceptMeteor(ships,meteor,append);
  if(explicit==='attackMove'&&ships.length&&orderAttack(ships,targeted,append)) return true;
  if(explicit==='move'||explicit==='attackMove') {
    movement(ships,point,explicit,append);
    return true;
  }
  if(explicit==='rally'||!ships.length&&bases.length&&!explicit) {
    if(!bases.length) return false;
    if(planet&&bases.some(b=>b.kind==='base')&&known(p.id,planet)>=3) {
      keepSelectionFor(planet);
      chooseResource(planet,position.x,position.y,append,true);
      return !ui.quick;
    }
    for(const base of bases) orderRally(base,{type:'move',...navigablePoint(point.x,point.y)});
    toast('Ponto de reunião atualizado.');
    return true;
  }
  if(explicit==='trade') {
    const market=hits.find(tradeCenter);
    if(ui.mode.from===undefined) {
      if(market?.owner!==p.id) {toast('Escolha um Centro Comercial próprio e pronto.','warn');return false;}
      setMode({order:'trade',from:market.id,append},orderPrompt('Escolha o Centro Comercial de destino'));
      return false;
    }
    const home=at(ui.mode.from);
    if(!tradeCenter(home)) {
      setMode({order:'trade'},'Escolha outro Centro Comercial próprio · Esc cancela');
      return false;
    }
    if(!tradeDestination(p.id,market)) {toast('Escolha um Centro Comercial de destino próprio ou de um parceiro habilitado.','warn');return false;}
    return assignTradeRoute(ships,market,append||ui.mode.append,home);
  }
  if(explicit==='repair') {
    const workers=ships.filter(ship=>canRepair(ship,targeted));
    for(const worker of workers) orderShip(worker,{type:'repair',target:targeted.id},append);
    return workers.length>0;
  }
  if(explicit==='assimilate'||explicit==='intel') {
    if(!targeted||!opposed(p.id,targeted.owner)) return false;
    if(explicit==='assimilate'&&(targeted.structure||targeted.hp>targeted.maxHp*.30)) {
      toast('A assimilação exige uma nave com 30% de casco ou menos.','warn');
      return false;
    }
    if(explicit==='intel'&&!targeted.structure) return false;
    const eligible=ships.filter(ship=>explicit==='intel'?UNIT[ship.kind].scan:canUseTacticalSystems(ship));
    if(eligible[0]) orderShip(eligible[0],{type:explicit,target:targeted.id},append);
    return true;
  }
  const workers=ships.filter(ship=>ship.kind==='worker');
  if(ships.length&&orderAttack(ships,targeted,append)) return true;
  const market=hits.find(entity=>tradeDestination(p.id,entity));
  if(market&&ships.some(ship=>UNIT[ship.kind].trade)) {
    assignTradeRoute(ships,market,append);
    return true;
  }
  if(targeted?.structure&&ally(p.id,targeted.owner)&&workers.length) {
    if(targeted.build<1||targeted.hp<targeted.maxHp) {
      const type=targeted.build<1?'build':'repair';
      for(const unit of workers) orderShip(unit,{type,target:targeted.id},append);
      return true;
    }
    const loaded=workers.filter(unit=>unit.cargo>0);
    if(loaded.length) {
      for(const unit of loaded) {
        const target=compatibleDock(targeted,p.id,unit.cargoType)?targeted.id:undefined;
        orderShip(unit,{type:'unload',target},append);
      }
      return true;
    }
  }
  if(targeted?.kind==='wallgate'&&ships.length) {
    const exit=gateExitPoint(ships[0],targeted);
    if(exit) {movement(ships,exit,'move',append);return true;}
  }
  if(targeted?.structure&&ships.some(ship=>canOrbit(ship,targeted))) {
    if(targeted.owner!==p.id) inspectEntity(targeted);
    openOrbitSettings(targeted,append);
    return true;
  }
  if(planet) {
    if(openPlanetExtraction(planet,position,append)) return !ui.quick;
    keepSelectionFor(planet);
    if(ships.some(unit=>UNIT[unit.kind].scan)&&canSurveyPlanet(p.id,planet)) {
      assignScan(planet,append);
      return true;
    }
    if(ships.some(unit=>UNIT[unit.kind].attack)) {
      openOrbitSettings(planet,append);
      return true;
    }
    if(workers.length) {
      toast('Escaneie o planeta com uma sonda sua para liberar a extração.','warn');
      return true;
    }
  }
  if(ships.length) movement(ships,point,'move',append);
  return true;
}

function mouseLocal(event,element=$('world')) {
  const bounds=element.getBoundingClientRect();
  return {x:event.clientX-bounds.left,y:event.clientY-bounds.top};
}
function zoomMapAt(from,to,factor) {
  const x=view.x+(from.x-worldWidth/2)/view.zoom,y=view.y+(from.y-worldHeight/2)/view.zoom;
  const zoom=clamp(view.zoom*factor,Math.min(.025,galaxyZoom()),1.7);
  view.zoom=view.goal=zoom;
  view.mode=zoom>.66?'tactical':zoom>.26?'strategy':'galaxy';
  if(ui.followShip==null) focusPoint({x:x-(to.x-worldWidth/2)/zoom,y:y-(to.y-worldHeight/2)/zoom});
  ui.miniDirty=true;
}
const touchCenter=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2});
function moveMapTouch(id,position) {
  const [a,b]=ui.touches.values();
  ui.touches.set(id,position);
  if(!b) return false;
  const [nextA,nextB]=ui.touches.values();
  zoomMapAt(touchCenter(a,b),touchCenter(nextA,nextB),dist(nextA,nextB)/Math.max(1,dist(a,b)));
  return true;
}
$('world').addEventListener('pointerdown',event=>{
  if(!game||event.button>2) return;
  const touch=event.pointerType==='touch';
  const pos=mouseLocal(event);
  $('world').setPointerCapture(event.pointerId);
  if(touch) {
    ui.touches.set(event.pointerId,pos);
    if(ui.touches.size>1) {ui.drag=null;event.preventDefault();return;}
  } else if(ui.orbitEdit&&event.button!==1) closeOrbitSettings();
  $('world').focus({preventScroll:true});
  ui.drag={id:event.pointerId,touch,startX:pos.x,startY:pos.y,x:pos.x,y:pos.y,button:event.button,
    pan:event.button===1||touch&&(!ui.touchSelect||ui.mode?.build||ui.mode?.order),distance:0,shift:queueHeld(event)};
  ui.pointer=pos;
  event.preventDefault();
});
$('world').addEventListener('pointermove',event=>{
  if(!game) return;
  const pos=mouseLocal(event);
  if(ui.touches.has(event.pointerId)&&moveMapTouch(event.pointerId,pos)) return;
  ui.pointer=pos;
  const drag=ui.drag;
  if(drag?.id!==event.pointerId) return;
  const distance=Math.hypot(drag.startX-pos.x,drag.startY-pos.y);
  drag.distance=drag.touch?Math.max(drag.distance,distance):distance;
  if(drag.touch&&drag.pan&&drag.distance<=7) return;
  if(drag.pan) focusPoint({x:view.x-(pos.x-drag.x)/view.zoom,y:view.y-(pos.y-drag.y)/view.zoom});
  drag.x=pos.x;drag.y=pos.y;
});
$('world').addEventListener('pointercancel',event=>{
  ui.touches.delete(event.pointerId);
  if(ui.drag?.id===event.pointerId) ui.drag=null;
});
$('world').addEventListener('pointerup',event=>{
  ui.touches.delete(event.pointerId);
  const drag=ui.drag;
  if(drag?.id!==event.pointerId) return;
  const previousClick=ui.entityClick;
  ui.drag=null;
  ui.entityClick=null;
  if(drag.button===1||drag.pan&&drag.distance>7) return;
  if(drag.touch) closeOrbitSettings();
  closeQuick();
  const position=mouseLocal(event);
  const point=screenToWorld(position.x,position.y);
  const appendOrder=queueHeld(event)||drag.shift||drag.touch&&!ui.touchSelect&&ui.touchQueue;
  if(drag.button===2) {
    if(ui.mode?.build) {
      setMode(null);
      if(appendOrder) openPlanetExtraction(clickedPlanet(point),position,true);
      refreshHud(true);return;
    }
    if(orderAt(point,position,appendOrder,ui.mode?.order)) setMode(null);
    refreshHud(true);return;
  }
  if(!drag.pan&&drag.distance>6&&!ui.mode?.build&&!ui.mode?.order) {
    const start=screenToWorld(drag.startX,drag.startY);
    const x0=Math.min(start.x,point.x),x1=Math.max(start.x,point.x);
    const y0=Math.min(start.y,point.y),y1=Math.max(start.y,point.y);
    const matches=ownedInRect(x0,y0,x1,y1);
    if(drag.touch) {ui.touchSelect=false;setMode(null);$('bottomHud').dataset.panel='orders';}
    setSelection(matches,{append:appendOrder});return;
  }
  if(drag.touch&&ui.touchSelect) {ui.touchSelect=false;setMode(null);}
  if(ui.mode?.build) {
    if(appendOrder&&openPlanetExtraction(clickedPlanet(point),position,true)) {
      setMode(null);return;
    }
    const key=ui.mode.build;
    if(key==='wallgate'&&!wallGateSlot(human().id,point)) {
      toast('Escolha o centro de um trecho livre do seu muro.','warn');return;
    }
    if(key==='bio'&&!nearestBioSocket(human().id,point)) {
      toast('Escolha um encaixe livre da sua Estação de Comando.','warn');return;
    }
    const append=appendOrder||ui.mode.append;
    const workers=selectedWorkers();
    const placement=gameAction('place',{kind:key,point,builders:workers.map(worker=>worker.id),append},
      ()=>placeBuilding(human().id,key,point,workers,append));
    if(placement) {
      if(appendOrder) ui.mode.append=true;
      else setMode(null);
      if(isLanGame()) toast('Ordem de construção enviada.');
      else if(BUILD[key].refines!==undefined&&!refineryNetwork().links.has(placement.id)) {
        toast('Refinaria sem tubo. Ela precisa de um Posto próprio a até '+pipeRange(human().id)+' u com uma saída livre.','warn');
      } else toast('Construção posicionada · '+BUILD[key].name+'.');
    } else if(append&&workers.length&&!workers.some(canQueueOrder)) {
      toast('A fila das operárias está cheia. Aguarde uma ordem terminar.','warn');
    } else toast('Escolha uma posição explorada e livre, com operárias e recursos disponíveis.','warn');
    refreshHud(true);return;
  }
  if(ui.mode?.order) {
    if(orderAt(point,position,appendOrder,ui.mode.order,ui.worldPlanets,drag.touch)&&
       !(drag.touch&&ui.touchQueue&&ui.mode?.order==='context')) setMode(null);
    refreshHud(true);return;
  }
  const signal=isLanGame()&&clickedOwnSignal(point);
  if(signal) {submitLanAction({type:'removePlanetSignal',signal:signal.id});return;}
  const hits=clickedEntities(point,drag.touch?19:13);
  const entity=hits[0];
  const ships=selectedShips();
  const planet=clickedPlanet(point,ui.worldPlanets,drag.touch?16:9);
  if(!entity&&openAnchorPlanetOrbit(ships,planet,appendOrder)) return;
  if(!appendOrder&&entity?.structure&&ships.length&&ships.every(ship=>UNIT[ship.kind].tug)&&tractorClick(ships,point,hits,true)) {
    refreshHud(true);
    return;
  }
  if(entity) {
    ui.touchSelect=false;
    setMode(null);
    if(entity.owner===human().id) {
      if(!drag.touch&&!appendOrder) ui.entityClick={id:entity.id,repeated:previousClick?.id===entity.id};
      if(drag.touch) $('bottomHud').dataset.panel='orders';
      setSelection([entity],{append:queueHeld(event)||drag.shift});
    } else {
      if(!entity.structure) $('bottomHud').dataset.panel='selection';
      inspectEntity(entity);
    }
    return;
  }
  const meteor=clickedMeteor(point);
  if(meteor) {setMode(null);inspectMeteor(meteor);return;}
  const star=clickedStar(point);
  if(star) {setMode(null);inspectStar(star);return;}
  if(isLanGame()&&!human().defeated&&!game.result&&!appendOrder) {
    const zone=game.zones?.filter(zone=>dist(zone,point)<=Math.max(zone.r,12/view.zoom))
      .sort((a,b)=>dist(a,point)-dist(b,point))[0];
    if(zone&&(!planet||dist(zone,point)<=12/view.zoom)) {openZoneSignals(zone,position);return;}
  }
  if(planet) {
    setMode(null);
    if(!(queueHeld(event)||drag.shift)||!openPlanetExtraction(planet,position,true)) keepSelectionFor(planet);
    return;
  }
  if(!queueHeld(event)&&!drag.shift) {ui.touchSelect=false;setMode(null);setSelection([]);}
});
// Pointer handlers issue game orders. Suppress the browser menu even when an
// in-game overlay appears between pointerup and contextmenu.
$('operation').addEventListener('contextmenu',event=>event.preventDefault(),{capture:true});
function ownedInRect(x0,y0,x1,y1) {
  return [...game.units,...game.buildings].filter(entity=>{
    if(!alive(entity)||entity.owner!==human().id) return false;
    const {x,y}=entity.structure?entity:renderShipPose(entity);
    return x>=x0&&x<=x1&&y>=y0&&y<=y1;
  });
}
$('world').addEventListener('dblclick',event=>{
  if(!game||ui.mode||queueHeld(event)||!ui.entityClick?.repeated) return;
  const pos=mouseLocal(event),point=screenToWorld(pos.x,pos.y);
  const entity=clickedEntities(point)[0];
  if(entity?.id!==ui.entityClick.id) return;
  const matches=ownedInRect(...viewBounds()).filter(other=>other.kind===entity.kind);
  setSelection(matches);
});
$('world').addEventListener('wheel',event=>{
  if(!game) return;
  event.preventDefault();
  const pos=mouseLocal(event);
  zoomMapAt(pos,pos,Math.exp(-event.deltaY*.00125));
  refreshHud(true);
},{passive:false});

function miniPoint(event) {
  const position=mouseLocal(event,$('mini')), layout=miniLayout();
  return {x:clamp((position.x-layout.x)/layout.d,0,1)*game.size,y:clamp((position.y-layout.y)/layout.d,0,1)*game.size};
}
$('mini').addEventListener('pointerdown',event=>{
  if(!game||event.button>2) return;
  const point=miniPoint(event);
  const meteor=clickedMeteor(point,6*game.size/miniLayout().d,true);
  if(meteor&&!ui.mode) {
    if(event.button===2) interceptMeteor(selectedShips(),meteor,queueHeld(event));
    else {focusPoint(meteor);inspectMeteor(meteor);}
    return;
  }
  if(event.button===2||ui.mode?.order) {
    const touch=event.pointerType==='touch';
    if(orderAt(point,{x:worldWidth*.5,y:worldHeight*.55},queueHeld(event)||touch&&ui.touchQueue,ui.mode?.order,ui.miniPlanets,touch,ui.miniStars)&&
       !(touch&&ui.touchQueue&&ui.mode?.order==='context')) setMode(null);
  } else {
    const star=clickedStar(point,5*game.size/miniLayout().d,ui.miniStars);
    if(star) {
      if(view.goal<zoomLevels.strategy) setViewMode('strategy');
      focusPoint(star);inspectStar(star);
    } else {
      const planet=clickedPlanet(point,ui.miniPlanets,5*game.size/miniLayout().d*view.zoom);
      if(!openAnchorPlanetOrbit(selectedShips(),planet,queueHeld(event)||ui.touchQueue)) focusPoint(point);
    }
  }
});
$('mini').addEventListener('pointermove',event=>{
  if(game&&(event.buttons&1)&&!ui.mode) focusPoint(miniPoint(event));
});
$('miniTeams').addEventListener('click',()=>{
  ui.miniTeams=!ui.miniTeams;
  ui.miniDirty=true;
  $('miniTeams').setAttribute('aria-pressed',String(ui.miniTeams));
  $('miniTeams').title=ui.miniTeams?'Usar cores das frotas':'Usar cores de equipe';
  document.querySelector('.mini-key-own').textContent=ui.miniTeams?'Sua frota':'Cores das frotas';
  for(const el of document.querySelectorAll('.mini-key-ally,.mini-key-enemy')) el.hidden=!ui.miniTeams;
});
const miniKinds=[
  ['cloud','Nebulosas'],['hole','Buracos negros'],['portal','Buracos de minhoca'],
  ['storm','Tempestades solares'],['nova','Supernovas'],['meteor','Meteoros e chuvas'],
  ['boss','Chefes espaciais'],['crate','Suprimentos'],['gas','Gás tóxico']
];
function miniVisible(kind){return prefs.miniLayers?.[kind]!==false;}
function updateMiniFilters(){
  $('miniFilters').classList.toggle('filtered',miniKinds.some(([kind])=>!miniVisible(kind)));
  document.querySelector('.radar-key').hidden=!miniVisible('meteor');
}
$('miniChoices').innerHTML=miniKinds.map(([kind,name])=>
  '<label><input type="checkbox" value="'+kind+'" '+(miniVisible(kind)?'checked':'')+'>'+name+'</label>').join('');
$('miniChoices').addEventListener('change',({target})=>{
  prefs.miniLayers={...prefs.miniLayers,[target.value]:target.checked};
  savePrefs();
  updateMiniFilters();
  ui.miniDirty=true;
});
function placeMiniFilters(){
  const panel=$('miniLayers');
  if(!panel.matches(':popover-open')) return;
  const anchor=document.querySelector('.minimap-panel').getBoundingClientRect();
  panel.style.right=Math.max(6,Math.min(innerWidth-panel.offsetWidth-6,innerWidth-anchor.right))+'px';
  panel.style.bottom=Math.max(6,Math.min(innerHeight-panel.offsetHeight-6,innerHeight-anchor.top+6))+'px';
}
$('miniLayers').addEventListener('toggle',placeMiniFilters);
window.addEventListener('resize',placeMiniFilters);
updateMiniFilters();
const mapLayers=[
  ['miniGrid','miniGrid','grade de setores','minimapa'],
  ['mapPlanets','worldPlanets','planetas','mapa'],['miniPlanets','miniPlanets','planetas','minimapa'],
  ['mapStars','worldStars','estrelas','mapa'],['miniStars','miniStars','estrelas','minimapa']
];
function updateMapLayerButtons() {
  for(const [id,key,objects,map] of mapLayers) {
    const button=$(id),visible=ui[key];
    const label=(visible?'Ocultar':'Mostrar')+' '+objects+' no '+map;
    button.setAttribute('aria-pressed',String(visible));
    button.setAttribute('aria-label',label);
    button.title=label;
  }
}
for(const [id,key] of mapLayers) $(id).addEventListener('click',()=>{
  ui[key]=!ui[key];
  if(key==="miniGrid") {prefs.miniGrid=ui.miniGrid;savePrefs();}
  updateMapLayerButtons();
  ui.miniDirty=true;
});
function selectIdleShips(ships,emptyMessage) {
  if(!ships.length) {toast(emptyMessage);return;}
  setMode(null);setSelection(ships);
  const point=worldToScreen(ships[0]);
  if(point.x<28||point.y<28||point.x>worldWidth-28||point.y>worldHeight-28) focusPoint(ships[0]);
}
function selectIdle() {selectIdleShips(idleWorkers(human().id),'Nenhuma nave de extração ociosa.');}
function cycleIdleWorker(direction) {
  const workers=idleWorkers(human().id);
  if(!workers.length) {toast('Nenhuma operária ociosa.');return;}
  const index=ui.selected.size===1?workers.findIndex(worker=>ui.selected.has(worker.id)):-1;
  const next=index<0?(direction>0?0:workers.length-1):(index+direction+workers.length)%workers.length;
  const worker=workers[next];
  setMode(null);
  setSelection([worker]);
  focusPoint(worker);
}
function togglePause() {if(!isLanGame()) {ui.paused=!ui.paused;refreshHud(true);}}
function toggleRoutes() {ui.routes=!ui.routes;refreshHud(true);}
function focusBase() {focusPoint(firstBase()||human());}
function saveControlGroup(index) {
  // A planet can be inspected while workers remain selected for orders.
  const planet=ui.planet==null?null:planetAt(ui.planet);
  const members=new Set(planet?[]:selectedEntities().map(entity=>entity.id));
  for(const [key,ids] of Object.entries(game.groups)) {
    if(planet) {
      if(ids?.planet===planet.id) delete game.groups[key];
      continue;
    }
    if(!Array.isArray(ids)) continue;
    if(key===index) continue;
    const remaining=ids.filter(id=>!members.has(id));
    if(remaining.length) game.groups[key]=remaining;
    else delete game.groups[key];
  }
  if(planet) game.groups[index]={planet:planet.id};
  else if(members.size) game.groups[index]=[...members];
  else delete game.groups[index];
  ui.lastGroup=null;
  toast('Grupo '+index+(planet?' salvo · '+groupPlanetName(planet):members.size?' salvo · '+members.size+(members.size===1?' unidade.':' unidades.'):' liberado.'));
  refreshHud(true);
}
function recallGroup(index,append=false) {
  const planet=groupPlanet(index);
  const group=controlGroup(index);
  if(!planet&&!group.length) return;
  const time=performance.now();
  const repeated=ui.lastGroup?.index===index&&time-ui.lastGroup.time<450;
  ui.lastGroup={index,time};
  closeQuick();setMode(null);
  if(planet) {
    keepSelectionFor(planet);
    if(repeated) focusPoint(planet);
    return;
  }
  setSelection(append?[...new Set([...selectedEntities(),...group])]:group);
  if(repeated) focusPoint({x:sum(group.map(e=>e.x))/group.length,y:sum(group.map(e=>e.y))/group.length});
}
$('controlGroups').addEventListener('click',event=>{
  const button=event.target.closest('[data-group]');
  if(button) recallGroup(button.dataset.group,queueHeld(event));
});
$('homeCam').addEventListener('click',focusBase);
function bindTouchAction(id,action) {
  const button=$(id);
  button.addEventListener('click',action);
  button.addEventListener('touchend',event=>{
    if(button.disabled||event.touches.length||event.changedTouches.length!==1) return;
    const touch=event.changedTouches[0];
    if(!button.contains(document.elementFromPoint(touch.clientX,touch.clientY))) return;
    event.preventDefault();
    action();
  },{passive:false});
}
bindTouchAction('touchBase',focusBase);
bindTouchAction('touchSelect',()=>{
  closeQuick();
  ui.touchSelect=!ui.touchSelect;
  setMode(null,ui.touchSelect?'Arraste sobre as naves para selecionar.':'');
  refreshHud(true);
});
bindTouchAction('touchOrder',()=>{
  closeQuick();
  const active=ui.mode?.order==='context';
  setMode(active?null:{order:'context'},active?'':'Toque no destino ou no alvo da ordem.');
  refreshHud(true);
});
bindTouchAction('touchQueue',()=>{
  ui.touchQueue=!ui.touchQueue;
  refreshHud(true);
});
bindTouchAction('touchCancel',()=>{
  closeQuick();closeOrbitSettings();ui.touchSelect=false;setMode(null);refreshHud(true);
});
for(const [id,destination] of [['combatAlert',combatAlertPoint],['meteorAlert',meteorAlertTarget]]) {
  $(id).addEventListener('click',()=>{
    if(!game) return;
    const point=destination();
    if(!point) return;
    if(view.goal<zoomLevels.strategy) setViewMode('strategy');
    focusPoint(point);
  });
}
$('idle').addEventListener('click',selectIdle);
$('idleScouts').addEventListener('click',()=>selectIdleShips(idleScouts(human().id),'Nenhuma sonda ou nave científica ociosa.'));
$('idleMerchants').addEventListener('click',()=>selectIdleShips(idleMerchants(human().id),'Nenhuma nave mercante ociosa.'));
$('cheatResources').addEventListener('click',()=>{
  if(game&&gameAction('cheatResources',{},()=>grantCheatResources(human()))) refreshHud(true);
});
bindTouchAction('toggleBottomHud',()=>setBottomHud(!$('bottomHud').hidden));
$('routes').addEventListener('click',toggleRoutes);
$('pause').addEventListener('click',togglePause);
$('mute').addEventListener('click',async()=>{
  const enabled=!prefs.sound;
  const unlocking=setSoundEnabled(enabled);
  refreshHud(true);
  if(enabled&&await unlocking) playSound('info');
});
document.querySelector('[data-zoom="galaxy"]').addEventListener('click',()=>{
  if(view.mode!=='galaxy') {
    ui.localView={x:view.x,y:view.y,mode:view.mode,goal:view.goal};
    setViewMode('galaxy');
  } else if(ui.localView) {
    const {mode,goal,x,y}=ui.localView;
    view.mode=mode;view.goal=goal;
    if(ui.followShip==null) focusPoint({x,y});
    refreshHud(true);
  } else {
    if(ui.followShip==null) focusBase();
    setViewMode('tactical');
  }
});
window.addEventListener('blur',()=>ui.keys.clear());
function updateCamera(dt) {
  const pressed=id=>shortcutKeys[id].some(key=>key&&ui.keys.has(key));
  const x=Number(pressed('right'))-Number(pressed('left'));
  const y=Number(pressed('down'))-Number(pressed('up'));
  if(x||y) {
    const scale=510*dt/view.zoom/Math.max(1,Math.hypot(x,y));
    focusPoint({x:view.x+x*scale,y:view.y+y*scale});
  }
  if(ui.followShip!=null) {
    const ship=at(ui.followShip);
    if(alive(ship)&&ship.owner===human().id) {
      const pose=renderShipPose(ship);
      view.x=pose.x;
      view.y=pose.y;
    } else ui.followShip=null;
  }
  if(Math.abs(view.zoom-view.goal)>.0001) {
    view.zoom+=(view.goal-view.zoom)*(prefs.motion?Math.min(1,dt*9):1);
    ui.miniDirty=true;
  }
}
