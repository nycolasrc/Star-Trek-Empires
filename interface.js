const ui = {
  selected:new Set(),planet:null,meteor:null,inspectedStructure:null,orbitEdit:null,mode:null,paused:false,routes:false,
  selectionStamp:0,commandsKey:'',selectionKey:'',quick:null,drag:null,pointer:null,keys:new Set(),waypoints:[],
  miniDirty:true,miniPlanets:false,worldPlanets:true,routeCache:new Map(),lastGroup:null,noticeIndex:0,drawer:null,holdPanel:false,
  commandPreview:null,commandDefault:null,commandContext:null
};
const UNIT_MODES={idle:'Ociosa',travel:'Em trânsito',approach:'Aproximação',orbit:'Extração',delivery:'Em entrega',
  wait:'Aguardando descarga',build:'Construção',scan:'Escaneamento',assimilate:'Assimilação',patrol:'Patrulha orbital',trade:'Em rota comercial'};
const RELATION_COLORS={ally:'#92e4c3',enemy:'#fb9a9e',neutral:'#e9c592'};
const BUILD_CATALOG_ORDER=['hangar','post',...MINERAL_REFINERIES,'lab','bio','market','base','shipyard','turret'];
const clockLabel=seconds=>String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(Math.floor(seconds%60)).padStart(2,'0');
const formatWarpFactor = speed => clamp(10*speed/MAX_WARP_SPEED,0,10).toLocaleString('pt-BR',{maximumFractionDigits:1});
function costText(cost) {
  return cost.map((amount,r)=>amount?RES[r].short+' '+number(amount):'').filter(Boolean).join(' · ');
}
const gem = r => '<span class="gem" style="--gem:'+RES[r].color+'" aria-hidden="true"'+
  (r===1?'>'+RES[r].symbol:' data-mineral="'+r+'">')+'</span>';
function costSummary(cost) {
  return '<span class="visually-hidden">'+safe(costText(cost))+'</span><span class="cost-items" aria-hidden="true">'+
    cost.map((amount,r)=>amount?'<span class="cost-item">'+gem(r)+number(amount)+'</span>':'').join('')+'</span>';
}
const COMMAND_HELP = {
  move:['move','Envia as naves selecionadas para um ponto do mapa.'],
  stop:['stop','Interrompe a ordem atual e limpa as ordens em fila.'],
  attackMove:['attack','Avança até um ponto e ataca os inimigos encontrados no caminho.'],
  attackStructure:['attack','Ordena que as naves armadas selecionadas ataquem esta construção.'],
  intercept:['attack','Envia as naves armadas selecionadas para destruir o meteoro antes do impacto.'],
  patrolMode:['hold','Escolha um planeta e o raio da patrulha das naves armadas selecionadas.'],
  orbitStructure:['hold','Ajuste o raio da órbita desta instalação para as naves selecionadas.'],
  orbitStructureMode:['hold','Escolha uma construção própria ou aliada para orbitar.'],
  patrolOrbit:['hold','Mantém as naves armadas em órbita. Elas interceptam meteoros e atacam naves inimigas ao alcance.'],
  adjustOrbit:['hold','Altera o raio da patrulha das naves armadas selecionadas.'],
  hold:['hold','Mantém a posição e ataca apenas os inimigos ao alcance.'],
  warp:['warp','Alterna o uso automático da dobra em viagens longas.'],
  explore:['explore','Explora regiões desconhecidas e revela o mapa. Clique novamente para desligar.'],
  autoScan:['scan','Escaneia planetas conhecidos e explora quando precisa encontrar novos alvos. Clique novamente para desligar.'],
  scanMode:['scan','Escolha um planeta no mapa para enviar as sondas selecionadas.'],
  scan:['scan','Envia as sondas selecionadas, ou a mais próxima, para revelar as reservas do planeta.'],
  buildMenu:['build','Abre o catálogo de instalações que as operárias podem construir.'],
  unload:['unload','Leva a carga à doca compatível mais próxima. Use o botão direito sobre uma doca para escolher o destino.'],
  repair:['repair','Envia operárias para restaurar o casco do alvo aliado usando ligas metálicas.'],
  trade:['trade','Escolha um Centro Comercial próprio e depois o destino. Quanto mais distantes os Centros, mais suprimentos a Nova recebe em cada chegada.'],
  openMarket:['trade','Compra e venda de ligas, cristais e raros em lotes de '+MARKET_LOT+'.'],
  cloak:['cloak','Alterna a camuflagem. As naves gastam energia enquanto estiverem ocultas.'],
  assimilate:['assimilate','Tenta capturar uma nave inimiga com até 30% de casco.'],
  intel:['intel','Envia uma sonda para obter dados de uma instalação inimiga.'],
  rally:['rally','Define para onde as novas naves desta instalação serão enviadas.'],
  openResearch:['research','Abre a árvore de pesquisa e mostra o que é liberado a cada estágio.'],
  redirect:['redirect','Alterna a busca por outro planeta com o mesmo recurso após o esgotamento.'],
  planetBack:['back','Retorna aos comandos da frota ou estação selecionada.'],
  cancelMode:['back','Fecha o catálogo e retorna às ordens das naves selecionadas.']
};
function commandHelp(action) {
  const [type,key]=action.split(':');
  if(type==='build') return [action,BUILD[key].description];
  if(type==='train') return [action,UNIT[key].description+' Manutenção de '+UNIT[key].upkeep+' suprimentos/min.'];
  if(type==='mine') return key==='auto'?['mine','Escolhe o recurso de acordo com as necessidades da sua civilização.']:
    [action,'Atribui a extração de '+RES[Number(key)].name.toLowerCase()+' neste planeta.'];
  return COMMAND_HELP[type];
}
function cmd(action,text,detail='',options={}) {
  const help=commandHelp(action);
  const classes=[options.hot?'highlight':'',help?'command-card':''].filter(Boolean).join(' ');
  const icon=help?'<canvas class="command-icon" data-command-icon="'+safe(help[0])+'" width="28" height="28" aria-hidden="true"></canvas>':'';
  const label=help?'<span class="cmd-label">'+text+'</span>':text;
  const note=options.note?'<small class="cmd-note">'+safe(options.note)+'</small>':'';
  return '<button data-cmd="'+safe(action)+'"'+(options.disabled?' disabled':'')+(classes?' class="'+classes+'"':'')+
    (options.fullName?' data-full-name="'+safe(options.fullName)+'" aria-label="'+safe(options.fullName)+'"':'')+
    (options.pressed===undefined?'':' aria-pressed="'+options.pressed+'"')+
    (help?' aria-description="'+safe(help[1])+'"':'')+'>'+icon+'<span class="cmd-copy">'+label+note+(detail?'<small>'+detail+'</small>':'')+'</span></button>';
}
function statsBar(value,color='#77e5a9') {
  return '<span class="bar" aria-hidden="true"><i style="width:'+Math.round(clamp(value,0,1)*100)+'%;--fill:'+color+'"></i></span>';
}
function surveyProgress(owner,planet,scanners) {
  const player=faction(owner);
  const active=scanners.filter(activeScanner).length;
  const fraction=player.surveys[planet.id]||0;
  const progress=Math.floor(fraction*100);
  const remaining=clockLabel(Math.ceil((1-fraction)*scanDuration(owner,active)));
  const count=active===1?'1 nave em órbita':active+' naves em órbita';
  const label=active?'Escaneando · '+count+' · '+progress+'% · '+remaining:
    scanners.length&&!scanners.some(shipOperational)?'Escaneamento pausado por falta de suprimentos · '+progress+'%':
    scanners.length===1?'Nave a caminho · '+progress+'% · '+remaining:
    scanners.length>1?'Naves a caminho · '+progress+'% · '+remaining:'Escaneamento pausado · '+progress+'%';
  return '<div class="survey-progress"><span>'+label+'</span><progress value="'+progress+'" max="100" aria-label="Progresso de escaneamento"></progress></div>';
}
function selectedEntities() {
  return [...ui.selected].map(at).filter(e=>alive(e)&&e.owner===human().id);
}
function controlGroup(index) {
  const ids=game.groups[index];
  return Array.isArray(ids)?ids.map(at).filter(entity=>alive(entity)&&entity.owner===human().id):[];
}
function renderControlGroups(civ,selection) {
  const bar=$('controlGroups');
  const groups=range(9,offset=>controlGroup(String(offset+1)));
  const markup=groups.map((members,offset)=>{
    if(!members.length) return '';
    const index=offset+1;
    const label='Grupo '+index+' · '+members.length+(members.length===1?' unidade':' unidades');
    return '<button class="control-group" data-group="'+index+'" aria-label="'+label+'" aria-keyshortcuts="'+index+'" title="'+label+'">'+
      '<span class="group-key" aria-hidden="true">'+index+'</span><canvas data-group-icon="'+members[0].id+'" width="40" height="40" aria-hidden="true"></canvas>'+
      '<span class="group-count" aria-hidden="true">'+members.length+'</span></button>';
  }).join('');
  const focused=bar.contains(document.activeElement)?document.activeElement.dataset.group:null;
  bar.hidden=!markup;
  if(updateMarkup(bar,markup)) {
    for(const icon of bar.querySelectorAll('[data-group-icon]')) {
      const entity=at(Number(icon.dataset.groupIcon));
      const ctx=icon.getContext('2d');
      ctx.imageSmoothingEnabled=false;
      ctx.drawImage(shipSprite(civ,entity.kind,entity.structure),0,0,icon.width,icon.height);
    }
    if(focused) (bar.querySelector('[data-group="'+focused+'"]')||$('world')).focus({preventScroll:true});
  }
  for(const button of bar.children) {
    const members=groups[Number(button.dataset.group)-1];
    const active=String(members.length===selection.length&&members.every(entity=>ui.selected.has(entity.id)));
    if(button.getAttribute('aria-pressed')!==active) button.setAttribute('aria-pressed',active);
  }
}
const selectedShips = () => selectedEntities().filter(e=>!e.structure);
const selectedWorkers = () => selectedShips().filter(e=>e.kind==='worker');
const idleWorkers = owner => unitsOf(owner).filter(unit=>unit.kind==='worker'&&alive(unit)&&!unit.current);
const idleScouts = owner => unitsOf(owner).filter(unit=>UNIT[unit.kind].scan&&alive(unit)&&!unit.current&&!unit.queue.length&&!unit.autoScout);
const selectedScouts = () => selectedShips().filter(e=>UNIT[e.kind].scan);
function surveyShips(planet,scouts=selectedScouts()) {
  if(scouts.length) return scouts;
  const nearby=unitsOf(human().id).filter(unit=>UNIT[unit.kind].scan&&alive(unit))
    .sort((a,b)=>dist(a,planet)-dist(b,planet));
  return nearby.slice(0,1);
}
const surveyingPlanet = (unit,planet) => unit.current?.type==='scan'&&unit.current.planet===planet.id;
function firstBase() {
  const structures=buildingsOf(human().id).filter(alive);
  return structures.find(b=>b.kind==='base')||structures[0];
}
function setSelection(entities,{append=false,planet=null}={}) {
  closeOrbitSettings();
  if(!append) ui.selected.clear();
  for(const e of entities) {
    if(!alive(e)||e.owner!==human().id) continue;
    if(append&&ui.selected.has(e.id)) ui.selected.delete(e.id);
    else ui.selected.add(e.id);
  }
  ui.planet=planet;
  ui.meteor=null;
  ui.inspectedStructure=null;
  ui.selectionStamp++;
  ui.miniDirty=true;
  ui.selectionKey='';
  ui.commandsKey='';
  refreshHud(true);
}
function keepSelectionFor(planet) {
  if(ui.orbitEdit&&ui.orbitEdit.planet!==planet.id) closeOrbitSettings();
  ui.miniDirty=true;
  ui.planet=planet.id;ui.meteor=null;ui.inspectedStructure=null;ui.selectionStamp++;refreshHud(true);
}
function inspectMeteor(meteor) {
  closeOrbitSettings();
  ui.planet=null;ui.meteor=meteor.id;ui.inspectedStructure=null;ui.selectionStamp++;refreshHud(true);
}
function inspectStructure(structure) {
  closeOrbitSettings();
  ui.planet=null;ui.meteor=null;ui.inspectedStructure=structure.id;ui.selectionStamp++;refreshHud(true);
}
function setMode(mode,message='') {
  if(mode) closeOrbitSettings();
  if(Boolean(ui.mode?.catalog)!==Boolean(mode?.catalog)) ui.miniDirty=true;
  ui.mode=mode;
  $('placeNotice').hidden=!message;
  $('placeNotice').textContent=message;
  $('world').style.cursor=mode?'crosshair':'';
}
function galaxyZoom() {
  return Math.min(.26,Math.min($('world').clientWidth||850,$('world').clientHeight||540)*.92/game.size);
}
function setViewMode(mode) {
  view.mode=mode;
  view.goal=mode==='galaxy'?galaxyZoom():zoomLevels[mode];
  if(mode==='galaxy') focusPoint({x:game.size/2,y:game.size/2});
  ui.miniDirty=true;
  refreshHud(true);
}
function focusPoint(point) {
  if(!point) return;
  view.x=clamp(point.x,0,game.size);
  view.y=clamp(point.y,0,game.size);
  ui.miniDirty=true;
}
function setBottomHud(collapsed) {
  $('bottomHud').hidden=collapsed;
  $('operation').classList.toggle('hud-collapsed',collapsed);
  const button=$('toggleBottomHud');
  const label=collapsed?'Expandir painel inferior':'Recolher painel inferior';
  button.setAttribute('aria-expanded',String(!collapsed));
  button.setAttribute('aria-label',label);
  button.title=label;
  ui.miniDirty=true;
}
new ResizeObserver(([entry])=>{
  $('operation').style.setProperty('--hud-actual-height',entry.borderBoxSize[0].blockSize+'px');
}).observe($('bottomHud'));
for(const [button,panel,back] of [['showSelection','selection','showOrders'],['showOrders','orders','showSelection']]) {
  $(button).addEventListener('click',()=>{
    $('bottomHud').dataset.panel=panel;
    $(back).focus({preventScroll:true});
  });
}
function resetUI() {
  closeOrbitSettings();
  ui.selected.clear();ui.planet=null;ui.meteor=null;ui.inspectedStructure=null;ui.paused=false;ui.routeCache.clear();ui.routes=false;
  ui.miniDirty=true;ui.miniPlanets=false;ui.worldPlanets=true;ui.drag=null;ui.pointer=null;ui.quick=null;ui.commandsKey='';ui.selectionKey='';
  updatePlanetLayerButtons();
  $('bottomHud').dataset.panel='orders';
  ui.waypoints=[];ui.keys.clear();ui.selectionStamp++;ui.lastGroup=null;ui.noticeIndex=0;
  ui.commandPreview=null;ui.commandDefault=null;ui.commandContext=null;
  setMode(null);hideDrawer();closeQuick();
  setBottomHud(false);
  $('notices').replaceChildren();
}
function openOperation(restore) {
  if(!game) return;
  const sameView=restore&&game.cam;
  const p=human();
  if($('modal').open) $('modal').close();
  if($('researchPanel').open) $('researchPanel').close();
  $('front').hidden=true;$('operation').hidden=false;
  resetUI();
  view={x:p.x,y:p.y,zoom:.90,goal:.90,mode:'tactical'};
  if(sameView) Object.assign(view,game.cam);
  else {
    const nearest=game.planets.find(planet=>planet.startFor===p.id&&p.knowledge[planet.id]===3);
    if(nearest) {
      view.x=p.x+(nearest.x-p.x)*.42;
      view.y=p.y+(nearest.y-p.y)*.42;
      const width=$('world').clientWidth,height=$('world').clientHeight;
      view.zoom=view.goal=clamp(Math.min((width-95)/(Math.abs(nearest.x-p.x)+nearest.r*2),
        (height-90)/(Math.abs(nearest.y-p.y)+nearest.r*2)),.40,.90);
    }
  }
  ui.routes=Boolean(game.savedRoutes&&restore);
  const base=firstBase();
  if(base) ui.selected.add(base.id);
  $('sectorLabel').textContent=CIVS[p.civ].name;
  $('hudCivilization').title=CIVS[p.civ].name;
  const speed=game.config.speed??DEFAULTS.speed;
  $('hudSpeed').textContent=speed.toLocaleString('pt-BR')+'×';
  $('hudDifficulty').textContent=DIFFICULTIES[game.config.difficulty]||DIFFICULTIES[DEFAULTS.difficulty];
  for(const icon of $('operation').querySelectorAll('[data-hud-ship]')) {
    const kind=icon.dataset.hudShip;
    const ctx=icon.getContext('2d');
    ctx.clearRect(0,0,icon.width,icon.height);
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(shipSprite(p.civ,kind,kind==='base'),0,0,icon.width,icon.height);
  }
  $('operation').style.setProperty('--faction',prefs.theme?CIVS[p.civ].theme:'#8bf0eb');
  if(!restore) toast('Estação de Comando operacional.');
  if(game.result) revealResult();
  refreshHud(true);
  $('world').focus({preventScroll:true});
  window.scrollTo(0,0);
}

function planetMetrics(planet) {
  const p=human();
  const assigned=planet.assigned.map(at).filter(unit=>alive(unit)&&unit.owner===p.id);
  const orbital=assigned.filter(unit=>unit.mode==='orbit').length;
  const transit=assigned.filter(unit=>unit.mode==='approach'||unit.mode==='delivery').length;
  const waiting=assigned.filter(unit=>unit.mode==='wait').length;
  const recent=p.deliveries.filter(item=>item.planet===planet.id&&game.time-item.time<=60);
  const total=sum(recent.map(item=>item.amount));
  const seconds=recent.length?sum(recent.map(item=>item.seconds))/recent.length:null;
  const remaining=sum(planet.reserves);
  const present=new Set(planet.assigned.map(id=>at(id)).filter(unit=>alive(unit)&&visibleEntity(p.id,unit)).map(unit=>unit.owner));
  for(const owner of planet.controlled) if(fogAt(p.id,planet.x,planet.y)===2) present.add(owner);
  const ideal=6.8;
  return {assigned,orbital,transit,waiting,total,seconds,remaining,present,ideal};
}
function nearbyDock(planet) {
  const player=human();
  const candidates=new Set(planet.assigned.map(id=>at(id)).filter(unit=>alive(unit)&&unit.owner===player.id)
    .map(unit=>unit.cargoType??unit.current?.selected??unit.current?.resource).filter(r=>r!==undefined&&r!==null&&r!=='auto'));
  if(!candidates.size) for(const [resource,amount] of planet.reserves.entries()) if(amount>0) candidates.add(resource);
  if(!candidates.size) for(const resource of [0,1,2,3]) candidates.add(resource);
  const key='panel:'+planet.id+':'+[...candidates].join(',');
  let item=ui.routeCache.get(key);
  if(!item||item.until<game.time||item.layout!==runtime.layoutVersion) {
    const options=[...candidates].map(r=>bestDrop(player.id,r,planet)).filter(Boolean).sort((a,b)=>a.distance-b.distance);
    item={route:options[0]||null,until:game.time+2.5,layout:runtime.layoutVersion};
    ui.routeCache.set(key,item);
  }
  return item.route;
}
function planetPanel(planet,level) {
  const data=planetMetrics(planet);
  const scanned=level>=3;
  const owner=human().id;
  const ownScan=hasOwnSurvey(owner,planet);
  const type=PLANETS[planet.type];
  const title=level>=2?planet.name:'Sinal desconhecido';
  const surveyLabel=ownScan?'Escaneado · Extração reservada':scanned?'Dados de aliado · Escaneie para extrair':'Não escaneado por você';
  const category=level>=2?type.name+' · <span class="survey-state '+(ownScan?'complete':'pending')+'">'+surveyLabel+'</span>':'Não identificado';
  const depletion=scanned?planetDepletion(planet):'';
  const appearance=level>=2?planetAppearance(planet):null;
  const traits=appearance?'<p class="planet-traits">'+appearance.name+
    (appearance.moons.length?' · '+appearance.moons.length+(appearance.moons.length===1?' lua':' luas'):'')+'</p>':'';
  const station=scanned?nearbyDock(planet):null;
  const carrier=data.assigned[0]||unitsOf(human().id).find(unit=>unit.kind==='worker');
  const estimated=station&&carrier?travelEstimate(carrier,Math.max(0,station.distance-planet.r-station.building.r)):null;
  const seconds=data.seconds??estimated;
  const efficiency=seconds===null?null:Math.round(100*data.ideal/(data.ideal+seconds*2));
  const dominant=planet.original.map((amount,index)=>({amount,index})).filter(item=>item.amount>0);
  dominant.sort((a,b)=>b.amount-a.amount);
  let notes='';
  if(scanned) {
    notes='<div class="facts"><span>Raio '+planet.r+' u</span><span>• '+data.orbital+'/'+planet.capacity+' em órbita</span><span>• '+Math.round(planet.rate*extractionEfficiency(planet)*100)+'% extração</span></div>'+
      '<div class="facts"><span>'+data.assigned.length+' atribuídas</span><span>• '+data.transit+' em trânsito</span>'+
      (data.waiting?'<span>• '+data.waiting+' em espera</span>':'')+
      '<span>• '+number(data.remaining)+' em reservas</span></div>';
  }
  let minerals='';
  if(scanned) {
    let share=0;
    const slices=[];
    const labels=RES.map((r,index)=>{
      const amount=planet.reserves[index];
      if(amount>0) {
        const start=share;
        share+=amount/data.remaining*100;
        slices.push(r.color+' '+start+'% '+Math.min(100,share)+'%');
      }
      return '<div class="planet-reserve">'+gem(index)+'<span>'+r.short+'</span><b>'+number(amount)+'</b></div>';
    }).join('');
    const chart=slices.length?' style="--reserves:conic-gradient('+slices.join(',')+')"':'';
    minerals='<div class="planet-reserves"><div class="planet-pie"'+chart+' aria-hidden="true"></div>'+
      '<div class="planet-reserve-key" aria-label="Reservas restantes">'+labels+'</div></div>';
  }
  const presence=[...data.present].map(id=>safe(faction(id).name));
  const scanners=unitsOf(human().id).filter(unit=>alive(unit)&&surveyingPlanet(unit,planet));
  const showSurvey=!ownScan&&(scanners.length||human().surveys[planet.id]>0);
  const metric=scanned?'<div class="metric-row"><span>'+number(data.total)+'/min</span><span>• '+(seconds===null?'Transporte —':(data.seconds===null?'≈ ':'')+seconds.toFixed(1)+' s por entrega')+
    '</span><span>• Ef. logística '+(efficiency===null?'—':efficiency+'%')+'</span><span>• '+(station?number(station.distance)+' u até '+BUILD[station.building.kind].name:'Sem doca compatível')+'</span>'+
    '<span>• '+(presence.length?presence.join(', '):'Sem presença detectada')+'</span>'+
    (planet.influence===null?'':'<span>• Influência · '+safe(faction(planet.influence).name)+'</span>')+'</div>':'';
  return '<div class="planet-info planet-information"><canvas id="portrait" width="64" height="64" aria-hidden="true"></canvas><div><h3>'+safe(title)+'</h3><p>'+category+(depletion?' · <span class="survey-state depleted">'+depletion+'</span>':'')+
    '</p><p>'+(scanned?type.atmosphere+(planet.hazard?' · interferência local':''):level===2?'Predominância · '+dominant.slice(0,2).map(item=>RES[item.index].short).join(' e '):
    'Coordenadas '+number(planet.x)+' / '+number(planet.y))+'</p>'+traits+notes+'</div>'+minerals+
    (showSurvey?surveyProgress(human().id,planet,scanners):'')+'</div>'+metric;
}
function economicFacilitySummary(entity,player) {
  if(entity.build<1) return '';
  if(entity.kind==='bio') {
    const rate=bioSupplyRate(player).toLocaleString('pt-BR',{maximumFractionDigits:1});
    return '<div class="metric-row facility-economy"><span>'+gem(1)+' Cultivo ativo · <b>'+rate+' suprimentos/min</b></span></div>';
  }
  if(entity.kind==='post') {
    const pipes=refineryNetwork().connections.get(entity.id)||[];
    const minerals=MINERAL_REFINERIES.map(kind=>{
      const resource=BUILD[kind].refines;
      const count=pipes.filter(refinery=>refinery.build>=1&&BUILD[refinery.kind].refines===resource).length;
      return '<span>'+gem(resource)+' '+RES[resource].short+' brutos <b>'+number(storedOre(entity,resource))+'</b> · '+
        (count?number(count*REFINERY_RATE)+' u/s':'aguardando refino')+'</span>';
    });
    return '<div class="metric-row facility-economy pipe-summary"><span><b>'+pipes.length+' / '+EXTRACTION_PIPE_LIMIT+
      ' tubos</b> · alcance '+REFINERY_PIPE_RANGE+' u</span>'+minerals.join('')+'</div>';
  }
  const resource=BUILD[entity.kind].refines;
  if(resource!==undefined) {
    const post=refineryNetwork().links.get(entity.id);
    const connection=post?'Conectada ao Posto · '+number(storedOre(post,resource))+' u brutas aguardando':
      'Sem conexão · precisa de um Posto próprio a até '+REFINERY_PIPE_RANGE+' u com tubo livre';
    return '<div class="metric-row facility-economy"><span>'+gem(resource)+' <b>'+REFINERY_RATE+' u/s</b></span>'+
      '<span>'+connection+'</span><span>'+number(entity.refined||0)+' u refinadas nesta partida</span></div>';
  }
  return '';
}
function entitiesPanel(entities) {
  if(!entities.length) return '<div class="intro-selection"><span class="symbol">⌖</span><div><b>Nenhuma seleção</b>Selecione uma nave, estação ou planeta no mapa.</div></div>';
  const p=human();
  const e=entities[0];
  const def=defFor(e);
  const name=e.structure?def.name:CIVS[p.civ].hulls[def.index];
  if(entities.length>1) {
    const merchants=entities.filter(u=>UNIT[u.kind]?.trade).length;
    const upkeep=sum(entities.map(u=>u.structure?0:UNIT[u.kind].upkeep));
    return '<div class="intro-selection"><span class="symbol">◇</span><div><b>'+entities.length+' unidades selecionadas</b>'+
      entities.filter(u=>u.kind==='worker').length+' operárias · '+entities.filter(u=>UNIT[u.kind]?.scan).length+' sondas · '+
      entities.filter(u=>UNIT[u.kind]?.attack).length+' militares'+(merchants?' · '+merchants+' mercantes':'')+
      (upkeep?' · '+number(upkeep)+' suprimentos/min':'')+'</div></div>'+
      '<div class="unit-list">'+entities.slice(0,21).map(unit=>'<button class="unit-chip" data-unit="'+unit.id+
      '" title="'+safe((unit.structure?BUILD[unit.kind].name:CIVS[p.civ].hulls[UNIT[unit.kind].index])+' · '+defFor(unit).role)+'"><canvas width="28" height="28" data-unit-icon="'+unit.id+
      '"></canvas><span>'+Math.round(unit.hp/unit.maxHp*100)+'%</span></button>').join('')+(entities.length>21?'<span>+'+(entities.length-21)+'</span>':'')+'</div>';
  }
  const mode=e.structure?(e.build<1?'Em construção · '+Math.round(e.build*100)+'%':'Operacional'):
    shipOperational(e)?(UNIT_MODES[e.mode]||e.mode)+(e.warp==='cruise'?' · dobra':''):'Inoperante · Sem suprimentos';
  const count=e.kind==='worker'?'<span>Carga '+number(e.cargo)+' / '+cargoCapacity(e)+'</span>':'';
  const patrol=e.current?.type==='patrol'?'<span>Raio orbital '+number(e.current.radius)+' u</span>':'';
  const surveying=e.current?.type==='scan'?planetAt(e.current.planet):null;
  const survey=surveying?surveyProgress(e.owner,surveying,unitsOf(e.owner).filter(unit=>alive(unit)&&surveyingPlanet(unit,surveying))):'';
  const warpInFlight=e.warp==='cruise'||e.warp==='decel';
  const warp=!e.structure&&canWarp(e)?'<span>Dobra '+formatWarpFactor(warpInFlight?e.travelSpeed||0:0)+
    ' · máx. '+formatWarpFactor(warpSpeed(e))+'</span>':'';
  const route=e.current?.type==='trade'?e.current:null;
  const from=at(route?.from),target=at(route?.target);
  const income=route&&canTradeRoute(p.id,from,target)?'<span>Rota de '+number(dist(from,target))+' u</span>'+
    '<span>+'+number(tradeIncome(p,from,target))+' suprimentos por trecho</span>':'';
  const queue=!e.structure&&e.queue.length?'<div class="metric-row"><span>'+e.queue.length+' em fila</span></div>':'';
  const upkeep=e.structure?'':'<span>'+def.upkeep+' suprimentos/min</span>';
  return '<div class="planet-info"><canvas width="64" height="64" data-unit-icon="'+e.id+'" aria-hidden="true"></canvas><div><h3>'+safe(name)+'</h3><p>'+
    '<span class="unit-role">'+def.role+'</span> · '+mode+'</p><div class="facts"><span>Casco '+number(e.hp)+'/'+e.maxHp+'</span><span>Escudo '+number(e.shield)+'/'+e.maxShield+'</span>'+count+patrol+warp+income+upkeep+
    '</div>'+queue+(e.structure?economicFacilitySummary(e,p):'')+'</div><div class="reserves"><div class="reserve"><small>Integridade do casco</small>'+statsBar(e.hp/e.maxHp)+'</div>'+
    '<div class="reserve"><small>'+(e.kind==='worker'?'Carga':'Escudos')+'</small>'+
    statsBar(e.kind==='worker'?e.cargo/cargoCapacity(e):e.shield/e.maxShield,e.kind==='worker'?'#f1c786':'#8bbbf5')+'</div></div>'+survey+'</div>';
}
function facilityCommands(entity) {
  const p=human();
  if(entity.build<1) return '<p class="action-hint">Atribua operárias para concluir a construção.</p>';
  const commandButtons=[];
  const capacity=populationCapacity(p.id);
  const noSlots=populationCommitted(p.id)>=capacity;
  if(entity.kind==='market') commandButtons.push(cmd('openMarket','Comprar e vender','Abrir câmbio',{hot:true}));
  if(entity.kind==='base'||entity.kind==='shipyard'||entity.kind==='market') {
    for(const unit of UNITS) {
      if(!stationCanTrain(entity,unit.key)||p.stage<unit.stage) continue;
      const cost=costFor(p,'unit',unit.key);
      const detail=noSlots?(capacity>=game.config.pop?'Teto da partida atingido':'Requer vagas no hangar'):costSummary(cost);
      commandButtons.push(cmd('train:'+unit.key,safe(CIVS[p.civ].hulls[UNIT[unit.key].index]),detail,{
        disabled:!hasCost(p,cost)||entity.queue.length>=8||noSlots,
        hot:unit.key==='worker',note:unit.role}));
    }
    commandButtons.push(cmd('rally','Ponto de reunião','Selecione o destino'));
  }
  if(facilityTechnologies(entity.kind,p.civ).length) {
    const focus={base:'Estágios e economia',lab:'Ciência e tecnologia'}[entity.kind]||'Abrir árvore';
    commandButtons.push(cmd('openResearch','Pesquisas',focus,{hot:true}));
  }
  return commandButtons.length?'<div class="cmd-grid">'+commandButtons.join('')+'</div>':'';
}
function shipCommands(ships) {
  const p=human();
  const workers=ships.some(u=>u.kind==='worker'),scouts=ships.filter(u=>UNIT[u.kind].scan);
  const military=ships.some(u=>UNIT[u.kind].attack);
  const warpFleet=ships.filter(canWarp);
  const actions=[cmd('move','Mover'),cmd('stop','Parar'),cmd('orbitStructureMode','Orbitar construção','Própria ou aliada')];
  if(military) {
    actions.push(cmd('attackMove','Avançar e atacar'),cmd('hold','Manter posição','Defender em alcance'),cmd('patrolMode','Patrulhar planeta','Defesa orbital'));
  }
  if(ships.some(ship=>ship.current?.type==='patrol')) actions.push(cmd('adjustOrbit','Ajustar órbita'));
  if(warpFleet.length) actions.push(cmd('warp','Dobra automática',warpFleet.some(ship=>ship.autoWarp)?'Ativa':'Desativada'));
  if(scouts.length) {
    const exploring=scouts.every(unit=>unit.autoScout==='explore');
    const scanning=scouts.every(unit=>unit.autoScout==='autoScan');
    actions.push(cmd('explore','Somente explorar',exploring?'Ativo':'Revelar o mapa',{pressed:exploring}),
      cmd('autoScan','Escanear automaticamente',scanning?'Ativo':'Revelar reservas',{pressed:scanning}),
      cmd('scanMode','Escanear','Escolha um planeta'));
  }
  if(workers) {
    actions.push(cmd('buildMenu','Construir','Abrir catálogo',{hot:true}),cmd('unload','Descarregar','Doca compatível'),
      cmd('repair','Reparar','Estrutura aliada'));
  }
  if(ships.some(ship=>UNIT[ship.kind].trade)) actions.push(cmd('trade','Definir rota comercial','Origem e destino',{hot:true}));
  if(p.tech.cloak&&ships.some(u=>UNIT[u.kind].index>=4)) actions.push(cmd('cloak','Camuflagem','Ativar / desativar',{hot:true}));
  if(p.tech.assimilate&&p.civ===2&&military) actions.push(cmd('assimilate','Assimilar','Alvo com casco abaixo de 30%',{hot:true}));
  if(p.tech.intel&&p.civ===3&&scouts.length) actions.push(cmd('intel','Espionar','Instalação inimiga',{hot:true}));
  return '<div class="cmd-grid">'+actions.join('')+'</div>';
}
function planetCommands(planet,entities) {
  const p=human();
  const workers=entities.filter(e=>e.kind==='worker');
  const base=entities.find(e=>e.structure&&e.kind==='base');
  const scouts=entities.filter(e=>UNIT[e.kind]?.scan);
  const actions=[];
  if(!hasOwnSurvey(p.id,planet)) {
    const candidates=surveyShips(planet,scouts);
    const proceeding=candidates.length&&candidates.every(unit=>surveyingPlanet(unit,planet));
    const detail=proceeding?'Escaneamento em andamento':!candidates.length?'Requer sonda':scouts.length?'Usar sondas selecionadas':'Enviar sonda mais próxima';
    actions.push(cmd('scan','Escanear planeta',detail,{hot:true,disabled:proceeding||!candidates.length}));
  }
  if(canMinePlanet(p.id,planet)&&planet.reserves.some(amount=>amount>0)) {
    const detail=base?'Ponto de reunião':!workers.length?'Selecione operárias':'Atribuir '+workers.length+' operária'+(workers.length>1?'s':'');
    for(const [r,amount] of planet.reserves.entries()) {
      if(amount>0) actions.push(cmd('mine:'+r,RES[r].short,number(amount)+' restantes',{disabled:!workers.length&&!base}));
    }
    actions.push(cmd('mine:auto','Extração automática',detail,{hot:true,disabled:!workers.length&&!base}));
    if(workers.length) actions.push(cmd('redirect','Redirecionar ao esgotar','Manter o recurso em outro planeta'));
  }
  if(entities.some(unit=>UNIT[unit.kind]?.attack)) {
    const guarding=entities.some(unit=>unit.current?.type==='patrol'&&unit.current.planet===planet.id);
    actions.push(cmd('patrolOrbit',guarding?'Ajustar órbita':'Patrulhar órbita','Defesa do planeta',{hot:true}));
  }
  if(entities.length) actions.push(cmd('planetBack','Voltar à seleção','Comandos da frota ou estação'));
  if(!actions.length) return '<p class="action-hint">Reservas esgotadas.</p>';
  return '<div class="cmd-grid">'+actions.join('')+'</div>';
}
const updateMarkup = (element,content) => {
  if(element.dataset.markup!==content) {
    element.dataset.markup=content;element.innerHTML=content;return true;
  }
  return false;
};
function commandContext(planet,entities,meteor,structure) {
  if(planet) return ['COMANDOS PLANETÁRIOS','Ordens orbitais','Envie uma sonda para revelar reservas ou atribua operárias à extração.'];
  if(meteor) return ['INTERCEPTAÇÃO',METEORS[meteor.type].name,'Selecione naves armadas e dê a ordem de interceptação antes do impacto.'];
  if(structure) {
    const enemy=opposed(human().id,structure.owner);
    return ['CONSTRUÇÃO VISÍVEL',BUILD[structure.kind].name,enemy?'Selecione naves armadas para atacar a construção.':BUILD[structure.kind].description];
  }
  if(ui.mode?.catalog) return ['CONSTRUÇÃO','Catálogo de instalações','Escolha uma instalação e depois indique onde construí-la no mapa.'];
  if(entities.length===1) {
    const entity=entities[0],def=defFor(entity);
    return ['COMANDOS',entity.structure?def.name:def.role,def.description];
  }
  if(entities.length>1) return ['COMANDOS','Ordens da frota','Os comandos disponíveis dependem das naves selecionadas.'];
  return ['COMANDOS','Selecione uma unidade','Escolha uma nave, instalação ou planeta para ver as ordens disponíveis.'];
}
function meteorPanel(meteor) {
  const profile=METEORS[meteor.type];
  return '<div class="planet-info"><canvas id="meteorPortrait" width="64" height="64" aria-hidden="true"></canvas><div><h3>'+
    profile.name+'</h3><p>Risco de colisão</p><div class="facts"><span>Velocidade '+number(meteor.speed)+' u/s</span><span>Dano no impacto '+number(meteor.damage)+'</span>'+
    '<span>Perda das reservas planetárias '+Math.round(profile.planetLoss*100)+'%</span></div></div>'+
    '<div class="reserves"><div class="reserve"><span><small>Integridade</small><b>'+number(meteor.hp)+' / '+meteor.maxHp+'</b></span>'+
    statsBar(meteor.hp/meteor.maxHp,'#ffba87')+'</div></div></div>';
}
function meteorCommands(entities) {
  const fleet=entities.filter(ship=>UNIT[ship.kind]?.attack);
  return '<div class="cmd-grid">'+cmd('intercept','Interceptar meteoro',fleet.length?fleet.length+' na frota':'Selecione naves armadas',
    {hot:true,disabled:!fleet.length})+cmd('planetBack','Voltar à seleção')+'</div>';
}
function foreignStructurePanel(structure,viewer) {
  const owner=faction(structure.owner),def=BUILD[structure.kind];
  const relation=relationTo(viewer,owner.id);
  const label={ally:'Aliada',enemy:'Inimiga',neutral:'Neutra'}[relation];
  const team=relation==='ally'&&owner.team?TEAMS[owner.team]:null;
  const assignment=relation==='enemy'?attackAssignments(viewer).get(structure.id):null;
  const active=assignment?.active||0,queued=assignment?.queued||0;
  const status=active||queued?'<p class="attack-assignment '+(active?'active':'queued')+'"><strong>'+
    (active?'Alvo de ataque':'Ataque na fila')+'</strong><span>'+(active?active+(active===1?' nave designada':' naves designadas'):'')+
    (active&&queued?' · ':'')+(queued?queued+' na fila':'')+'</span></p>':'';
  return '<div class="planet-info foreign-structure"><canvas width="64" height="64" data-unit-icon="'+structure.id+'" aria-hidden="true"></canvas><div><h3>'+safe(def.name)+'</h3>'+
    '<p class="structure-owner"><span class="affiliation '+relation+'">'+label+'</span><span class="owner-name">'+safe(owner.name)+'</span>'+
    (team?'<span class="structure-team" style="--team-color:'+team.color+'">Equipe '+team.name+'</span>':'')+'</p>'+
    '<p>'+safe(CIVS[owner.civ].name)+(structure.build<1?' · Em construção':'')+'</p>'+status+'</div>'+
    '<div class="reserves"><div class="reserve"><span><small>Casco</small><b>'+number(structure.hp)+' / '+number(structure.maxHp)+'</b></span>'+
    statsBar(structure.hp/structure.maxHp)+'</div><div class="reserve"><span><small>Escudos</small><b>'+number(structure.shield)+' / '+number(structure.maxShield)+'</b></span>'+
    statsBar(structure.shield/Math.max(1,structure.maxShield),'#90c8f5')+'</div></div></div>';
}
function foreignStructureCommands(structure,entities) {
  const viewer=human().id;
  const fleet=entities.filter(ship=>UNIT[ship.kind]?.attack);
  const enemy=opposed(viewer,structure.owner);
  const peace=enemy&&!hostile(viewer,structure.owner);
  const attack=enemy?cmd('attackStructure','Atacar construção',peace?'Tratado de paz em vigor':fleet.length?fleet.length+(fleet.length===1?' nave armada':' naves armadas'):'Selecione naves armadas',
    {disabled:peace||!fleet.length,hot:true}):'';
  const orbit=entities.some(ship=>canOrbit(ship,structure))?cmd('orbitStructure','Orbitar construção','Ajustar raio',{hot:true}):'';
  return '<div class="cmd-grid">'+attack+orbit+cmd('planetBack','Voltar à seleção')+'</div>';
}
function paintCommandBrief() {
  if(!ui.commandDefault) return;
  const [title,name,description]=ui.commandDefault;
  const action=[...$('commands').querySelectorAll('[data-cmd]')].find(button=>button.dataset.cmd===ui.commandPreview);
  $('commandTitle').textContent=title;
  $('commandName').textContent=action?.dataset.fullName||action?.querySelector('.cmd-label')?.textContent||name;
  $('commandDescription').textContent=action?.getAttribute('aria-description')||description;
}
function refreshHud(force=false) {
  if(!game||$('operation').hidden) return;
  const p=human();
  const entities=selectedEntities();
  const planet=ui.planet===null?null:planetAt(ui.planet);
  const meteor=at(ui.meteor);
  if(ui.meteor!==null&&!alive(meteor)) {ui.meteor=null;ui.selectionStamp++;}
  const targetMeteor=alive(meteor)?meteor:null;
  const structure=at(ui.inspectedStructure);
  const inspected=alive(structure)&&structure.structure&&structure.owner!==p.id&&visibleEntity(p.id,structure)?structure:null;
  if(ui.inspectedStructure!==null&&!inspected) {ui.inspectedStructure=null;ui.selectionStamp++;}
  if(ui.orbitEdit&&!ui.orbitEdit.fleet.some(id=>canOrbit(at(id),orbitalBody(ui.orbitEdit)))) closeOrbitSettings();
  if(ui.selected.size!==entities.length) ui.selected=new Set(entities.map(e=>e.id));
  renderControlGroups(p.civ,entities);
  renderProductionQueue(p);
  if(!ui.holdPanel||force) {
    const used=population(p.id),reserved=queuedPopulation(p.id),cap=populationCapacity(p.id);
    const capTitle='População · '+used+' em atividade · '+reserved+' em fila · teto '+game.config.pop+
      (cap<game.config.pop?' · Hangares ampliam a capacidade.':'');
    const upkeep=fleetUpkeep(p.id);
    const shortage=p.supplyCoverage<.999;
    const low=upkeep>0&&p.bank[1]<upkeep/2;
    const status=shortage?' · Suprimentos esgotados. Operárias em serviço.':low?' · Reserva baixa.':'';
    const supplyTitle='Suprimentos · Manutenção da frota '+number(upkeep)+'/min'+status;
    const stock=p.bank.map((value,index)=>index===1?'<div id="stockSupply" class="stock-item supply-stock'+(shortage?' supply-shortage':low?' supply-low':'')+
      '" title="'+supplyTitle+'">'+gem(index)+'<b>'+number(value)+'</b><small><span class="supply-label">Suprimentos</span><span class="supply-rate">−'+number(upkeep)+'/min</span></small></div>':
      '<div class="stock-item" title="'+RES[index].name+'">'+gem(index)+'<b>'+number(value)+'</b><small>'+RES[index].short+'</small></div>').join('')+
      '<div class="stock-item'+(used+reserved>=cap?' pop-warning':'')+'" id="popStat" title="'+capTitle+'"><span class="gem population-gem" style="--gem:#f3c98d" aria-hidden="true"></span><b>'+used+'/'+cap+'</b><small>População</small></div>';
    updateMarkup($('stock'),stock);
    $('inspectorLabel').textContent=planet?'INTELIGÊNCIA PLANETÁRIA':targetMeteor?'AMEAÇA ORBITAL':inspected?'CONSTRUÇÃO':'SELEÇÃO';
    const selection=planet?planetPanel(planet,known(p.id,planet)):targetMeteor?meteorPanel(targetMeteor):
      inspected?foreignStructurePanel(inspected,p.id):entitiesPanel(entities);
    const busy=updateMarkup($('selectionInfo'),selection);
    const portrait=$('portrait');
    if(portrait) {
      const ctx=portrait.getContext('2d');ctx.imageSmoothingEnabled=false;
      if(known(p.id,planet)>=2) {
        ctx.clearRect(0,0,64,64);
        ctx.drawImage(planetSprite(planet,game.time),0,0,64,64);
      } else if(busy) {
        ctx.strokeStyle='#617894';circle(ctx,32,32,17);ctx.stroke();
        ctx.fillStyle='#a4b7d2';ctx.font='15px monospace';ctx.fillText('?',28,37);
      }
    }
    if(busy) {
      const meteorIcon=$('meteorPortrait');
      if(meteorIcon&&targetMeteor) {
        const ctx=meteorIcon.getContext('2d');ctx.imageSmoothingEnabled=false;
        ctx.drawImage(meteorSprite(targetMeteor),0,0,64,64);
      }
      for(const icon of $('selectionInfo').querySelectorAll('[data-unit-icon]')) {
        const unit=at(Number(icon.dataset.unitIcon));
        if(!unit) continue;
        const ctx=icon.getContext('2d');ctx.imageSmoothingEnabled=false;
        ctx.drawImage(shipSprite(faction(unit.owner).civ,unit.kind,unit.structure),0,0,icon.width,icon.height);
      }
    }
    let commands='';
    if(planet) commands=planetCommands(planet,entities);
    else if(targetMeteor) commands=meteorCommands(entities);
    else if(inspected) commands=foreignStructureCommands(inspected,entities);
    else if(ui.mode?.catalog) {
      const cards=BUILD_CATALOG_ORDER.map(key=>{
        const def=BUILD[key];
        return cmd('build:'+key,safe(def.shortName||def.name),
          p.stage<def.stage?'Requer estágio '+def.stage:costSummary(def.cost),{
            disabled:p.stage<def.stage||!hasCost(p,def.cost),hot:key==='post'||key==='hangar',note:def.role,fullName:def.shortName?def.name:null});
      });
      commands='<div class="cmd-grid build-grid">'+cards.join('')+cmd('cancelMode','Voltar','Comandos da seleção')+'</div>';
    } else if(entities[0]?.structure) commands=facilityCommands(entities[0]);
    else if(entities.length) commands=shipCommands(entities);
    const panel=$('commands'),focused=panel.contains(document.activeElement)?document.activeElement.dataset.cmd:null;
    const context=ui.selectionStamp+':'+Boolean(ui.mode?.catalog);
    if(ui.commandContext!==context) {
      ui.commandContext=context;ui.commandPreview=null;panel.scrollTop=0;
    }
    ui.commandDefault=commandContext(planet,entities,targetMeteor,inspected);
    if(updateMarkup(panel,commands)) {
      for(const icon of panel.querySelectorAll('[data-command-icon]')) drawCommandIcon(icon,p.civ);
      if(focused) [...panel.querySelectorAll('[data-cmd]')].find(button=>button.dataset.cmd===focused)?.focus({preventScroll:true});
    }
    paintCommandBrief();
  }
  const idleCount=idleWorkers(p.id).length, idleScoutCount=idleScouts(p.id).length;
  $('idleCount').textContent=idleCount;
  $('idleScoutCount').textContent=idleScoutCount;
  $('idle').setAttribute('aria-label','Selecionar naves de extração ociosas · '+idleCount);
  $('idleScouts').setAttribute('aria-label','Selecionar sondas ociosas · '+idleScoutCount);
  const stage=ROMAN_STAGES[p.stage-1]||p.stage,maxStage=ROMAN_STAGES[game.config.maxStage-1]||game.config.maxStage;
  $('stageNumber').textContent=stage;
  $('stageLimit').textContent='Limite '+maxStage;
  $('hudStage').title='Estágio tecnológico '+stage+' de '+maxStage;
  $('clock').textContent=clockLabel(game.time);
  $('clock').dateTime='PT'+Math.floor(game.time)+'S';
  $('pause').textContent=ui.paused?'▶':'Ⅱ';
  $('pause').setAttribute('aria-label',ui.paused?'Retomar partida':'Pausar');
  $('pause').title=ui.paused?'Retomar partida (P)':'Pausar (P)';
  $('pause').setAttribute('aria-pressed',String(ui.paused));
  $('mute').textContent=prefs.sound?'◖':'×';
  $('mute').setAttribute('aria-label',prefs.sound?'Silenciar':'Ativar som');
  for(const el of document.querySelectorAll('[data-zoom]')) el.classList.toggle('active',el.dataset.zoom===view.mode);
  $('routes').classList.toggle('active',ui.routes);
  const count=game.players.filter(rival=>!rival.defeated&&opposed(p.id,rival.id)).length;
  const treaty=Math.max(0,game.config.peace*60-game.time);
  const title=game.mission?.name||{conquest:'Conquista',economy:'Supremacia econômica',science:'Supremacia científica',sandbox:'Partida livre'}[game.config.victory];
  const goal=game.mission?.goal||game.config.victory;
  const line=goal==='scan'?p.scanCount+'/3 escaneamentos':goal==='supply'?number(p.totalDelivered)+'/1.600 entregues':
    goal==='economy'?number(p.totalDelivered)+'/12.500 entregues':goal==='science'?p.scanCount+'/6 planetas · '+Object.keys(p.tech).length+'/6 pesquisas':
    goal==='sandbox'?'Explore e expanda sua rede.':count+' '+(count===1?'potência rival':'potências rivais');
  updateMarkup($('mission'),'<b>'+safe(title||'Objetivo')+'</b><br>'+line+(treaty>0?' · Tratado '+clockLabel(treaty):'')+(game.hazardUntil>game.time?' · '+safe(game.hazard):''));
}

function assignGather(planet,resource,append=false,baseOnly=false) {
  const entities=selectedEntities();
  const workers=entities.filter(e=>e.kind==='worker');
  const bases=entities.filter(e=>e.structure&&e.kind==='base');
  if(!canMinePlanet(human().id,planet)) {toast('Escaneie o planeta com uma sonda sua para liberar a extração.','warn');return;}
  if(resource!=='auto'&&!planet.reserves[resource]) {toast('Este recurso está esgotado.','warn');return;}
  if(!baseOnly&&workers.length) {
    const available=append?workers.filter(canQueueOrder):workers;
    const queued=append&&available.some(unit=>unit.current);
    for(const unit of available) command(unit,{type:'gather',planet:planet.id,resource,retarget:false},append);
    if(available.length) toast((queued?'Extração adicionada à fila':available.length+' '+
      (available.length===1?'operária atribuída':'operárias atribuídas'))+' · '+planet.name+'.');
    if(available.length<workers.length) toast(available.length?'Algumas operárias estão com a fila cheia.':
      'A fila das operárias está cheia. Aguarde uma ordem terminar.','warn');
  } else if(bases.length) {
    for(const base of bases) base.rally={type:'gather',planet:planet.id,resource,retarget:false};
    toast('Ponto de reunião definido · '+planet.name+'.');
  } else toast('Selecione operárias ou uma Estação de Comando.','warn');
  closeQuick();setMode(null);refreshHud(true);
}
function assignScan(planet,append=false) {
  if(hasOwnSurvey(human().id,planet)) {toast(planet.name+' já foi escaneado por você.');return;}
  const units=surveyShips(planet);
  if(!units.length) {toast('Produza uma sonda ou uma nave científica.','warn');return;}
  const ready=units.filter(unit=>!surveyingPlanet(unit,planet));
  if(!ready.length) {toast('Escaneamento em andamento.');return;}
  for(const unit of ready) command(unit,{type:'scan',planet:planet.id},append);
  closeQuick();setMode(null);toast('Escaneamento atribuído · '+(known(human().id,planet)>=2?planet.name:'sinal desconhecido')+'.');
}
function chooseResource(planet,x,y,append,baseOnly=false) {
  closeQuick();
  if(!canMinePlanet(human().id,planet)) {toast('Escaneie o planeta com uma sonda sua para liberar a extração.','warn');return;}
  const options=planet.reserves.map((quantity,index)=>quantity>0?index:null).filter(index=>index!==null);
  if(options.length===1) {assignGather(planet,options[0],append,baseOnly);return;}
  if(!options.length) {toast('O planeta está esgotado.','warn');return;}
  ui.quick={planet:planet.id,append,baseOnly};
  const menu=$('quick');
  menu.innerHTML='<b>'+safe(planet.name)+(append&&!baseOnly?' · Extração na fila':'')+'</b>'+options.map(index=>'<button class="list-button" data-resource="'+index+'">'+gem(index)+' '+
    RES[index].name+'<small>'+number(planet.reserves[index])+' em reserva</small></button>').join('')+
    '<button class="list-button" data-resource="auto">Extração automática</button>';
  menu.hidden=false;
  menu.style.left=clamp(x,3,Math.max(3,worldWidth-menu.offsetWidth-4))+'px';
  menu.style.top=clamp(y,3,Math.max(3,worldHeight-menu.offsetHeight-4))+'px';
}
function closeQuick() {ui.quick=null;$('quick').hidden=true;}
$('quick').addEventListener('click',event=>{
  const button=event.target.closest('[data-resource]');
  if(!button||!ui.quick) return;
  const {planet,append,baseOnly}=ui.quick;
  const r=button.dataset.resource;
  assignGather(planetAt(planet),r==='auto'?r:Number(r),append||event.shiftKey,baseOnly);
});

function executeCommand(action,event) {
  const [type,argument]=action.split(':');
  const active=selectedEntities(), p=human();
  const ships=active.filter(e=>!e.structure);
  const base=active.find(e=>e.structure);
  const planet=ui.planet===null?null:planetAt(ui.planet);
  switch(type) {
    case 'train':if(!enqueue(base,'unit',argument)) toast('Produção indisponível.','warn');break;
    case 'openResearch':if(base) openResearch(base);break;
    case 'openMarket':if(base) showMarket(base.id);break;
    case 'buildMenu':setMode({catalog:true});break;
    case 'build':setMode({build:argument},BUILD[argument].refines===undefined?
      'Posicione a construção · Shift repete · Esc cancela':'Refinaria a até '+REFINERY_PIPE_RANGE+' u de um Posto · Shift repete');break;
    case 'cancelMode':setMode(null);break;
    case 'hold':for(const ship of ships) command(ship,{type:'hold'},event.shiftKey);break;
    case 'stop':for(const ship of ships) {ship.queue=[];ship.autoScout=false;finish(ship);}setMode(null);break;
    case 'unload':for(const ship of ships.filter(e=>e.kind==='worker'&&e.cargo>0)) command(ship,{type:'unload'},event.shiftKey);break;
    case 'scan':if(planet) assignScan(planet,event.shiftKey);break;
    case 'mine':{
      if(!planet) break;
      const append=event.shiftKey||(ui.quick?.planet===planet.id&&ui.quick.append);
      assignGather(planet,argument==='auto'?argument:Number(argument),append);
      break;
    }
    case 'redirect':{
      const working=ships.filter(e=>e.kind==='worker'&&e.current?.type==='gather');
      const enable=!working.every(ship=>ship.current.retarget);
      for(const unit of working) unit.current.retarget=enable;
      toast(working.length?(enable?'Redirecionamento após esgotamento ativado.':'Redirecionamento após esgotamento desativado.'):'Atribua primeiro uma rota de extração.');
      break;
    }
    case 'intercept':interceptMeteor(ships,at(ui.meteor),event.shiftKey);break;
    case 'attackStructure':orderAttack(ships,at(ui.inspectedStructure),event.shiftKey);break;
    case 'patrolOrbit':if(planet) openOrbitSettings(planet,event.shiftKey);break;
    case 'orbitStructure':if(ui.inspectedStructure!==null) openOrbitSettings(at(ui.inspectedStructure),event.shiftKey);break;
    case 'orbitStructureMode':setMode({order:type},'Escolha uma construção própria ou aliada · Esc cancela');break;
    case 'adjustOrbit': {
      const guard=ships.find(ship=>ship.current?.type==='patrol');
      const target=guard&&orbitalBody(guard.current);
      if(target) openOrbitSettings(target,event.shiftKey);
      break;
    }
    case 'planetBack':closeOrbitSettings();ui.planet=null;ui.meteor=null;ui.inspectedStructure=null;ui.miniDirty=true;break;
    case 'warp':{
      const fleet=ships.filter(canWarp);
      if(!fleet.length) break;
      const active=!fleet.some(ship=>ship.autoWarp);
      for(const ship of fleet) ship.autoWarp=active;
      toast('Dobra automática '+(active?'ativada.':'desativada.'));
      break;
    }
    case 'explore':case 'autoScan':{
      const scouts=ships.filter(ship=>UNIT[ship.kind].scan);
      if(!scouts.length) break;
      const active=!scouts.every(scout=>scout.autoScout===type);
      for(const scout of scouts) {
        const replaceOrders=active&&!event.shiftKey;
        if(replaceOrders) scout.queue=[];
        if(replaceOrders||scout.current?.automatic) finish(scout);
        if(active) scout.wake=game.time;
        scout.autoScout=active?type:false;
      }
      const name=type==='explore'?'Exploração automática':'Escaneamento automático';
      toast(name+(active?' · ativado.':' · desativado.'));
      break;
    }
    case 'cloak':{
      const fleet=ships.filter(ship=>UNIT[ship.kind].index>=4);
      const enable=!fleet.every(unit=>unit.cloak);
      for(const ship of fleet) turnCloak(ship,enable);
      break;
    }
    case 'trade':case 'repair':case 'intel':case 'assimilate':case 'attackMove':case 'move':case 'rally':case 'scanMode':case 'patrolMode':{
      const prompts={trade:'Escolha o Centro Comercial de origem',repair:'Selecione a estrutura aliada a reparar',
        intel:'Selecione uma instalação inimiga',assimilate:'Selecione uma nave inimiga danificada',
        attackMove:'Indique o destino da ofensiva',move:'Indique o destino',rally:'Indique o destino ou planeta do ponto de reunião',
        scanMode:'Selecione o planeta a escanear',patrolMode:'Escolha o planeta a proteger'};
      setMode({order:type},prompts[type]+' · Esc cancela');break;
    }
  }
  refreshHud(true);
}
$('commands').addEventListener('click',event=>{
  const button=event.target.closest('[data-cmd]');
  if(button) executeCommand(button.dataset.cmd,event);
});
for(const eventType of ['pointermove','focusin']) $('commands').addEventListener(eventType,event=>{
  const button=event.target.closest('[data-cmd]');
  if(!button||ui.commandPreview===button.dataset.cmd) return;
  ui.commandPreview=button.dataset.cmd;
  paintCommandBrief();
});
$('commands').addEventListener('pointerleave',()=>{
  ui.commandPreview=$('commands').contains(document.activeElement)?document.activeElement.dataset.cmd:null;
  paintCommandBrief();
});
$('commands').addEventListener('focusout',event=>{
  if(event.relatedTarget&&$('commands').contains(event.relatedTarget)) return;
  ui.commandPreview=null;
  paintCommandBrief();
});
$('selectionInfo').addEventListener('click',event=>{
  const chip=event.target.closest('[data-unit]');
  if(chip) {
    setSelection([at(Number(chip.dataset.unit))],{append:event.shiftKey});return;
  }
});
for(const element of [$('commands'),$('selectionInfo')]) element.addEventListener('pointerdown',()=>{ui.holdPanel=true;});
document.addEventListener('pointerup',()=>{ui.holdPanel=false;});
document.addEventListener('pointercancel',()=>{ui.holdPanel=false;});
