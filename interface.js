const ui = {
  selected:new Set(),planet:null,meteor:null,star:null,inspectedEntity:null,orbitEdit:null,mode:null,paused:false,routes:false,
  selectionStamp:0,commandsKey:'',selectionKey:'',quick:null,drag:null,pointer:null,keys:new Set(),waypoints:[],
  miniDirty:true,miniGrid:prefs.miniGrid!==false,miniTeams:true,miniPlanets:false,worldPlanets:true,miniStars:true,worldStars:true,routeCache:new Map(),lastGroup:null,noticeIndex:0,drawer:null,holdPanel:false,
  commandPreview:null,commandDefault:null,commandContext:null,fleetFormation:null,touches:new Map(),touchSelect:false,touchQueue:false
};
const touchLayout=matchMedia('(pointer:coarse) and (hover:none) and (max-width:1024px)');
const UNIT_MODES={idle:'Ociosa',tow:'Rebocando',travel:'Em trânsito',approach:'Aproximação',orbit:'Extração',delivery:'Em entrega',
  wait:'Aguardando descarga',build:'Construção',repair:'Reparando casco',scan:'Escaneamento',assimilate:'Assimilação',
  patrol:'Patrulha orbital',trade:'Em rota comercial'};
const RELATION_COLORS={ally:'#92e4c3',enemy:'#fb9a9e',neutral:'#e9c592'};
const BUILD_CATALOGS={
  civil:['hangar','post',...MINERAL_REFINERIES,'lab','bio','market','base','spaceport'],
  military:['shipyard','turret','laserTower','watch','wall','wallgate']
};
const clockLabel=seconds=>String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(Math.floor(seconds%60)).padStart(2,'0');
const formatWarpFactor = speed => warpFactor(speed).toLocaleString('pt-BR',{maximumFractionDigits:1});
const formatSupplyRate = rate => rate.toLocaleString('pt-BR',{maximumFractionDigits:1});
const shipDamageDescription = def => def.attack?
  'Dano base por disparo: '+number(def.attack)+'.':'Sem armamento (0 de dano).';
const shipBaseWarp = def => def.warpSpeed?'Dobra base '+formatWarpFactor(def.warpSpeed):'Sem dobra';
const shipStatsDescription = def => shipBaseWarp(def)+'. '+shipDamageDescription(def);
function selectionMetric(icon,palette,label,value='',spoken=label+(value?' '+value:'')) {
  const artwork=icon==='crystals'?gem(2):'<canvas width="28" height="28" data-research-icon="'+icon+
    '" data-research-palette="'+palette+'" aria-hidden="true"></canvas>';
  const caption={repairShip:'Casco',shield:'Escudo',weapons:'Dano',warp:'Dobra',crystals:'Cristais',cargo:'Manutenção'}[icon];
  const heading=caption?'<small class="metric-caption" aria-hidden="true">'+caption+'</small>':'';
  return '<span class="selection-metric" title="'+safe(spoken)+'">'+artwork+heading+'<span class="visually-hidden">'+safe(spoken)+
    '</span>'+(value?'<span aria-hidden="true">'+safe(value)+'</span>':'')+'</span>';
}
function costText(cost) {
  return cost.map((amount,r)=>amount?RES[r].short+' '+number(amount):'').filter(Boolean).join(' · ');
}
const gem = (r,miners) => '<span class="gem"'+(miners===undefined?'':' data-miners="'+miners+'"')+' style="--gem:'+RES[r].color+'" aria-hidden="true"'+
  (r===1?'>'+RES[r].symbol:' data-mineral="'+r+'">')+'</span>';
function costSummary(cost) {
  return '<span class="visually-hidden">'+safe(costText(cost))+'</span><span class="cost-items" aria-hidden="true">'+
    cost.map((amount,r)=>amount?'<span class="cost-item">'+gem(r)+number(amount)+'</span>':'').join('')+'</span>';
}
const COMMAND_HELP = {
  move:['move','Envia as naves selecionadas para um ponto do mapa.'],
  stop:['stop','Interrompe a ordem atual e limpa as ordens em fila.'],
  doctrine:['hold','Configure o comportamento militar das naves selecionadas.'],
  circuit:['move','Marque de 2 a 12 pontos para uma patrulha contínua.'],
  attackMove:['attack','Avança até um ponto e ataca os inimigos encontrados no caminho.'],
  attackStructure:['attack','Ordena que as naves armadas selecionadas ataquem esta construção.'],
  attackShip:['attack','Ordena que as naves armadas selecionadas ataquem esta nave.'],
  intercept:['attack','Envia as naves armadas selecionadas para destruir o meteoro antes do impacto.'],
  orbitStructure:['hold','Ajuste o raio da órbita desta instalação para as naves selecionadas.'],
  orbitStar:['train:satellite','Envia os satélites selecionados para captar os pulsos desta estrela.'],
  patrolOrbit:['hold','Envia as naves de combate e as naves de reboque selecionadas para a órbita do planeta.'],
  adjustOrbit:['hold','Altera o raio da patrulha das naves armadas selecionadas.'],
  hold:['hold','Mantém a posição e ataca apenas os inimigos ao alcance.'],
  warp:['warp','Alterna a dobra automática em viagens longas. Níveis maiores consomem mais cristais por segundo.'],
  releaseTow:['stop','Desliga o raio trator e solta a construção onde ela está.'],
  followShip:['move','A câmera acompanha a nave selecionada. Clique novamente ou mova a câmera manualmente para parar.'],
  explore:['explore','Explora regiões desconhecidas e revela o mapa. Clique novamente para desligar.'],
  autoScan:['scan','Escaneia planetas conhecidos e explora quando precisa encontrar novos alvos. Clique novamente para desligar.'],
  autoPaint:['paint','Envia as sondas para pintar setores neutros ou rivais na cor da equipe. Clique novamente para desligar.'],
  scan:['scan','Envia as sondas selecionadas, ou a mais próxima, para revelar as reservas do planeta.'],
  buildMenu:['hammer','Abre o catálogo de construções.'],
  militaryBuildMenu:['train:frigate','Abre o catálogo de construções militares.'],
  repair:['repair','Envia operárias para restaurar o casco do alvo aliado usando ligas metálicas.'],
  autoRepairStructures:['repair','Procura construções prontas e danificadas, próprias ou aliadas, e repara o casco usando ligas. Clique novamente para desligar.'],
  autoRepairShips:['repairShip','Procura naves danificadas, próprias ou aliadas, e repara o casco usando ligas. Clique novamente para desligar.'],
  trade:['trade','Escolha um Centro Comercial próprio e depois o destino. Quanto mais distantes os Centros, mais suprimentos a nave mercante recebe em cada chegada.'],
  openMarket:['trade','Compra e venda de ligas, cristais e raros em lotes de '+MARKET_LOT+'.'],
  cloak:['cloak','Oculta as naves dos inimigos enquanto houver energia. Desative a camuflagem para liberar os disparos.'],
  assimilate:['assimilate','Tenta capturar uma nave inimiga com até 30% de casco.'],
  intel:['intel','Envia uma sonda para obter dados de uma instalação inimiga.'],
  rally:['rally','Define para onde as novas naves desta instalação serão enviadas.'],
  openResearch:['research','Abre a árvore de pesquisa e mostra o que é liberado a cada estágio.'],
  relief:['train:apollo','Confira a rota e a recompensa antes de enviar a Apollo.'],
  discard:['redirect','Descarta toda a carga das operárias selecionadas sem creditá-la ao estoque. Interrompe a coleta e a entrega atuais.'],
  redirect:['redirect','Alterna a busca por outro planeta com o mesmo recurso após o esgotamento.'],
  planetBack:['back','Retorna aos comandos da frota ou estação selecionada.'],
  cancelMode:['back','Fecha o catálogo e retorna às ordens das naves selecionadas.']
};
function commandHelp(action) {
  const [type,key]=action.split(':');
  if(type==='build'&&BUILD[key].refines!==undefined) {
    const resource=BUILD[key].refines;
    return [action,formatSupplyRate(refiningRate(human(),resource))+' u brutas/s · '+Math.round(refiningYield(human(),resource)*100)+'% de aproveitamento · Tubo de até '+pipeRange(human().id)+' u.'];
  }
  if(type==='build'&&key==='hangar'&&!game.config.noHangars) return [action,'Amplia a capacidade em '+hangarSlots(human())+' vagas.'];
  if(type==='build') return [action,key==='hangar'&&game.config.noHangars?
    'O teto populacional já está liberado pela regra da partida.':BUILD[key].description.replace('240 u',wallRange(human().id)+' u').replace('15 suprimentos/min',human().tech.tl01?'12 suprimentos/min':'15 suprimentos/min')];
  if(type==='train') {
    const def=UNIT[key];
    return [action,def.description+' '+shipStatsDescription(def)+' Manutenção base de '+formatSupplyRate(def.upkeep)+' suprimentos/min.'];
  }
  if(type==='planetSignal') return [action,PLANET_SIGNALS[key].description];
  if(type==='formation') return ['formation-'+key,SHIP_FORMATIONS[key].description];
  if(type==='mine') return key==='auto'?['mine','Distribui os recursos disponíveis entre as operárias selecionadas e prioriza o que a civilização precisa.']:
    [action,'Atribui a extração de '+RES[Number(key)].name.toLowerCase()+' neste planeta.'];
  return COMMAND_HELP[type];
}
function cmd(action,text,detail='',options={}) {
  const help=commandHelp(action);
  const classes=[options.hot?'highlight':'',help?'command-card':''].filter(Boolean).join(' ');
  const icon=help?'<canvas class="command-icon" data-command-icon="'+safe(help[0])+'" width="28" height="28" aria-hidden="true"></canvas>':'';
  const label=help?'<span class="cmd-label">'+text+'</span>':text;
  const description=[shortcutHint(action),detail,options.note,help?.[1]].filter(Boolean).join(' · ');
  return '<button data-cmd="'+safe(action)+'"'+(options.disabled?' disabled':'')+(classes?' class="'+classes+'"':'')+
    (options.fullName?' data-full-name="'+safe(options.fullName)+'" aria-label="'+safe(options.fullName)+'"':'')+
    (options.pressed===undefined?'':' aria-pressed="'+options.pressed+'"')+
    (description?' aria-description="'+safe(description)+'" title="'+safe(description)+'"':'')+
    '>'+icon+(options.badge?'<span class="warp-badge">'+options.badge+'</span>':'')+'<span class="cmd-copy">'+label+
    (options.cost?'<span class="cmd-cost">'+costSummary(options.cost)+'</span>':'')+'</span></button>';
}
function statsBar(value,color='#77e5a9') {
  return '<span class="bar" aria-hidden="true"><i style="width:'+Math.round(clamp(value,0,1)*100)+'%;--fill:'+color+'"></i></span>';
}
function surveyRates(owner,planet,active) {
  const perMinute=speed=>(speed<.01?'&lt;0,01':speed.toLocaleString('pt-BR',{maximumFractionDigits:2}))+'%/min';
  const solo=6000/scanDuration(owner,planet);
  const total=6000/scanDuration(owner,planet,active);
  const multiplier=(total/solo).toLocaleString('pt-BR',{maximumFractionDigits:3});
  const bonus=active>1?' · Bônus da frota <b>+'+perMinute(total-solo)+'</b>':'';
  return '<div class="survey-rates">Velocidade <b>'+perMinute(total)+'</b> · '+multiplier+'×'+bonus+'</div>';
}
function surveyProgress(owner,planet,scanners,{showRates=false}={}) {
  const player=faction(owner);
  const active=scanners.filter(activeScanner).length;
  const fraction=player.surveys[planet.id]||0;
  const progress=Math.floor(fraction*100);
  const remaining=clockLabel(Math.ceil((1-fraction)*scanDuration(owner,planet,active)));
  const count=active===1?'1 nave em órbita':active+' naves em órbita';
  const label=active?'Escaneando · '+count+' · '+progress+'% · '+remaining:
    scanners.length&&!scanners.some(shipOperational)?'Escaneamento pausado por falta de suprimentos · '+progress+'%':
    scanners.length===1?'Nave a caminho · '+progress+'% · '+remaining:
    scanners.length>1?'Naves a caminho · '+progress+'% · '+remaining:'Escaneamento pausado · '+progress+'%';
  return '<div class="survey-progress"><span>'+label+'</span><progress value="'+progress+'" max="100" aria-label="Progresso de escaneamento"></progress>'+
    (showRates&&active?surveyRates(owner,planet,active):'')+'</div>';
}
function selectedEntities() {
  return [...ui.selected].map(at).filter(e=>alive(e)&&e.owner===human().id);
}
function selectedScuttleTargets(entities=selectedEntities()) {
  if(ui.planet!==null||ui.meteor!==null||ui.star||ui.inspectedEntity!==null) return [];
  const owner=human().id;
  return entities.filter(entity=>canScuttle(owner,entity));
}
function scuttleSelection() {
  const targets=selectedScuttleTargets();
  if(!targets.length||!gameAction('scuttle',{entities:targets.map(target=>target.id)},()=>scuttleEntities(human().id,targets))) return false;
  refreshHud(true);
  return true;
}
function groupPlanet(index) {
  const id=game.groups[index]?.planet;
  return id==null?null:planetAt(id);
}
const groupPlanetName=planet=>known(human().id,planet)>=2?planet.name:'Sinal desconhecido';
function controlGroup(index) {
  const ids=game.groups[index];
  return Array.isArray(ids)?ids.map(at).filter(entity=>alive(entity)&&entity.owner===human().id):[];
}
function renderControlGroups(civ,selection) {
  const bar=$('controlGroups');
  const groups=range(9,offset=>controlGroup(String(offset+1)));
  const markup=groups.map((members,offset)=>{
    const index=offset+1;
    const planet=groupPlanet(index);
    if(planet) {
      const label=safe('Grupo '+index+shortcutHint('recall'+index)+' · '+groupPlanetName(planet)+' · Duplo clique para centralizar');
      return '<button class="control-group" data-group="'+index+'" aria-label="'+label+'" title="'+label+'">'+
        '<span class="group-key" aria-hidden="true">'+index+'</span><span class="group-icons" aria-hidden="true">'+
        '<canvas data-group-planet="'+index+'" data-world-id="'+safe(String(planet.id))+'" width="40" height="40"></canvas></span></button>';
    }
    if(!members.length) return '';
    const types=new Map();
    for(const {kind,structure} of members) {
      if(!types.has(kind)) types.set(kind,{kind,structure,count:0});
      types.get(kind).count++;
    }
    const breakdown=[...types.values()].map(({kind,structure,count})=>(structure?BUILD[kind].name:UNIT[kind].role)+' × '+count).join(' · ');
    const label=safe('Grupo '+index+shortcutHint('recall'+index)+' · '+members.length+(members.length===1?' unidade':' unidades')+' · '+breakdown);
    const icons=[...types.values()].map(({kind,structure})=>'<canvas data-group-icon="'+kind+'"'+(structure?' data-structure':'')+' width="40" height="40"></canvas>').join('');
    return '<button class="control-group" data-group="'+index+'" aria-label="'+label+'" title="'+label+'">'+
      '<span class="group-key" aria-hidden="true">'+index+'</span><span class="group-icons" aria-hidden="true">'+icons+'</span>'+
      '<span class="group-count" aria-hidden="true">'+members.length+'</span></button>';
  }).join('');
  const focused=bar.contains(document.activeElement)?document.activeElement.dataset.group:null;
  bar.hidden=!markup;
  if(updateMarkup(bar,markup)) {
    for(const icon of bar.querySelectorAll('[data-group-planet]')) {
      const planet=groupPlanet(icon.dataset.groupPlanet);
      const ctx=icon.getContext('2d');
      if(known(human().id,planet)>=2) ctx.drawImage(planetSprite(planet,renderTime),0,0,40,40);
      else {
        ctx.strokeStyle='#91abca';ctx.lineWidth=2;circle(ctx,20,20,15);ctx.stroke();
        ctx.fillStyle='#cce6ff';ctx.font='bold 21px monospace';ctx.fillText('?',14,27);
      }
    }
    for(const icon of bar.querySelectorAll('[data-group-icon]')) {
      const ctx=icon.getContext('2d');
      ctx.imageSmoothingEnabled=false;
      ctx.drawImage(shipSprite(civ,icon.dataset.groupIcon,icon.hasAttribute('data-structure')),0,0,icon.width,icon.height);
    }
    if(focused) (bar.querySelector('[data-group="'+focused+'"]')||$('world')).focus({preventScroll:true});
  }
  for(const button of bar.children) {
    const members=groups[Number(button.dataset.group)-1];
    const planet=groupPlanet(button.dataset.group);
    const active=String(planet?ui.planet===planet.id:
      ui.planet==null&&members.length===selection.length&&members.every(entity=>ui.selected.has(entity.id)));
    if(button.getAttribute('aria-pressed')!==active) button.setAttribute('aria-pressed',active);
  }
}
const selectedShips = () => selectedEntities().filter(e=>!e.structure);
const selectedWorkers = () => selectedShips().filter(e=>e.kind==='worker');
const idleWorkers = owner => unitsOf(owner).filter(unit=>unit.kind==='worker'&&alive(unit)&&!unit.current&&!unit.autoRepair);
const idleScouts = owner => unitsOf(owner).filter(unit=>UNIT[unit.kind].scan&&alive(unit)&&!unit.current&&!unit.queue.length&&!unit.autoScout);
const idleMerchants = owner => unitsOf(owner).filter(unit=>UNIT[unit.kind].trade&&alive(unit)&&!unit.current&&!unit.queue.length);
const selectedScouts = () => selectedShips().filter(e=>UNIT[e.kind].scan);
function surveyShips(planet,scouts=selectedScouts()) {
  if(scouts.length) return scouts;
  const nearby=unitsOf(human().id).filter(unit=>UNIT[unit.kind].scan&&alive(unit))
    .sort((a,b)=>dist(a,planet)-dist(b,planet));
  return nearby.slice(0,1);
}
const surveyingPlanet = (unit,planet) => unit.current?.type==='scan'&&unit.current.planet===planet.id;
function firstBase() {
  if(game.config.victory==='growth') return unitsOf(human().id).find(alive);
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
  ui.star=null;
  ui.inspectedEntity=null;
  ui.selectionStamp++;
  ui.miniDirty=true;
  ui.selectionKey='';
  ui.commandsKey='';
  refreshHud(true);
}
function keepSelectionFor(planet) {
  if(ui.orbitEdit&&ui.orbitEdit.planet!==planet.id) closeOrbitSettings();
  ui.miniDirty=true;
  ui.planet=planet.id;ui.meteor=null;ui.star=null;ui.inspectedEntity=null;ui.selectionStamp++;refreshHud(true);
}
function inspectMeteor(meteor) {
  closeOrbitSettings();
  ui.planet=null;ui.meteor=meteor.id;ui.star=null;ui.inspectedEntity=null;ui.selectionStamp++;refreshHud(true);
}
function inspectStar(star) {
  closeOrbitSettings();
  ui.planet=null;ui.meteor=null;ui.star=star;ui.inspectedEntity=null;ui.selectionStamp++;ui.miniDirty=true;
  $('bottomHud').dataset.panel='selection';
  refreshHud(true);
}
function inspectEntity(entity) {
  closeOrbitSettings();
  ui.planet=null;ui.meteor=null;ui.star=null;ui.inspectedEntity=entity.id;ui.selectionStamp++;ui.miniDirty=true;
  refreshHud(true);
}
function setMode(mode,message='') {
  if(mode) {closeOrbitSettings();ui.touchSelect=false;}
  if(Boolean(ui.mode?.catalog)!==Boolean(mode?.catalog)) ui.miniDirty=true;
  $('circuitBar').hidden=mode?.order!=='circuit';
  ui.mode=mode;
  $('placeNotice').hidden=!message;
  $('placeNotice').textContent=message;
  $('world').style.cursor=mode?'crosshair':'';
}
const orderPrompt=(message,mobileHint='Cancelar na barra')=>message+' · '+(touchLayout.matches?mobileHint:'Esc cancela');
function galaxyZoom() {
  return Math.min(.26,Math.max(1,Math.min($('world').clientWidth||850,$('world').clientHeight||540)-36)/game.size);
}
function setViewMode(mode) {
  view.mode=mode;
  view.goal=mode==='galaxy'?galaxyZoom():zoomLevels[mode];
  if(mode==='galaxy'&&ui.followShip==null) focusPoint({x:game.size/2,y:game.size/2});
  ui.miniDirty=true;
  refreshHud(true);
}
function focusPoint(point,keepFollow=false) {
  if(!point) return;
  if(!keepFollow) ui.followShip=null;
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
  ui.followShip=null;
  ui.selected.clear();ui.planet=null;ui.meteor=null;ui.star=null;ui.inspectedEntity=null;ui.paused=false;ui.routeCache.clear();ui.routes=false;
  ui.miniDirty=true;ui.miniPlanets=false;ui.worldPlanets=true;ui.miniStars=true;ui.worldStars=true;ui.drag=null;ui.entityClick=null;ui.pointer=null;ui.quick=null;ui.commandsKey='';ui.selectionKey='';
  updateMapLayerButtons();
  $('bottomHud').dataset.panel='orders';
  ui.waypoints=[];ui.keys.clear();ui.selectionStamp++;ui.lastGroup=null;ui.localView=null;ui.noticeIndex=0;
  ui.touches.clear();ui.touchSelect=false;ui.touchQueue=false;
  ui.commandPreview=null;ui.commandDefault=null;ui.commandContext=null;ui.fleetFormation=null;
  setMode(null);hideDrawer();closeQuick();
  setBottomHud(false);
  $('notices').replaceChildren();
  threatSounds.combat=false;threatSounds.meteor=null;
}
function openOperation(restore) {
  if(!game) return;
  const sameView=restore&&game.cam;
  const p=human();
  if($('modal').open) $('modal').close();
  if($('researchPanel').open) $('researchPanel').close();
  if($('mapOverview').open) $('mapOverview').close();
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
  $('operation').classList.toggle('domination-mode',game.config.victory==='domination');
  const growth=game.config.victory==='growth';
  $('operation').classList.toggle('growth-mode',growth);
  $('fleetStatsDock').hidden=!growth;
  toggleFleetStats(false);
  ui.growthDetails=false;
  $('stock').setAttribute('aria-label',growth?'Progresso da frota':'Recursos e população');
  if(growth) {ui.miniPlanets=true;updateMapLayerButtons();}
  if(!restore) toast(growth?'Crescimento · Clique com o botão direito em um planeta para atacar.':'Estação de Comando operacional.');
  if(game.result) revealResult();
  refreshHud(true);
  $('world').focus({preventScroll:true});
  window.scrollTo(0,0);
}

function growthForecast(w) {
  if(!w.integrity) return '';
  const fleet=selectedEntities().filter(u=>u.owner===human().id&&u.boosts&&growthReady(u));
  if(!fleet.length) return '<p>Selecione naves antes do planeta para estimar o ataque.</p>';
  const p=human(),xp=growthWorldXP(w)*(growthTrait(p,4)?1.15:1);
  const dps=fleet.reduce((sum,u)=>{
    const frozen=w.special==='frozen'&&combatRange(u)<=300;
    const rate=frozen?.75*growthBaseRate(u)/growthFireRate(u):1;
    return sum+growthDps(u)*rate;
  },0);
  const seconds=(w.integrity+(w.barrier||0))/dps;
  let level=p.growthLevel,balance=p.growthXP+xp;
  while((!game.config.growthLimit||level<game.config.growthLimit)&&balance>=growthCost(level)) balance-=growthCost(level++);
  const risk=w.special==='radioactive'?' · Radiação ≈ '+Math.ceil(2*seconds)+'% do casco antes dos escudos':'';
  return '<p style="color:#91eddf" title="Estimativa com toda a seleção em alcance, sem concorrência, deslocamento ou perdas">≈ '+Math.ceil(seconds)+' s de fogo · '+(xp/seconds).toLocaleString('pt-BR',{maximumFractionDigits:1})+' XP/s · +'+(level-p.growthLevel)+' nv.'+risk+'</p>';
}
function planetPanel(planet,level) {
  if(planet.grade!==undefined) {
    const [type,hp]=GROWTH_WORLDS[planet.grade];
    const special=GROWTH_SPECIAL[planet.special];
    const details=special?'<p style="color:'+special[1]+'">'+special[0]+' · '+special[2]+'</p>':'';
    const shield=planet.barrier==null?'':' · Escudo '+Math.ceil(planet.barrier)+' / '+worldShieldMax(planet);
    return '<div class="planet-info"><canvas id="portrait" width="64" height="64"></canvas><div><h3>'+safe(planet.name)+'</h3><p>'+(planet.grade>=GROWTH_NORMAL_GRADES?'★ Lendário · ':'')+'Classe '+(planet.grade+1)+' · '+type+'</p><p>'+Math.ceil(planet.integrity)+' / '+hp+' HP · '+growthWorldXP(planet)+' XP'+shield+'</p>'+growthForecast(planet)+details+statsBar(planet.integrity/hp,'#ffba6a')+'</div></div>';
  }
  const scanned=level>=3;
  const player=human();
  const ownScan=hasOwnSurvey(player.id,planet);
  const type=PLANETS[planet.type];
  const title=level>=2?planet.name+(planet.giant?' · Planeta gigante':planet.small?' · Planeta pequeno':''):'Sinal desconhecido';
  const surveyLabel=ownScan?'Escaneado':scanned?'Dados de aliado':'Não escaneado';
  const category=level>=2?type.name+' · <span class="survey-state '+(ownScan?'complete':'pending')+'">'+surveyLabel+'</span>':'Não identificado';
  const depletion=scanned?planetDepletion(planet):'';
  const appearance=level>=2?planetAppearance(planet):null;
  const traits=appearance?'<p class="planet-traits">'+appearance.name+
    (appearance.moons.length?' · '+appearance.moons.length+(appearance.moons.length===1?' lua':' luas'):'')+'</p>':'';
  const dominant=planet.original.map((amount,index)=>({amount,index})).filter(item=>item.amount>0);
  dominant.sort((a,b)=>b.amount-a.amount);
  let minerals='';
  if(scanned) {
    const remaining=sum(planet.reserves);
    let share=0;
    const slices=[];
    const labels=RES.map((r,index)=>{
      const amount=planet.reserves[index];
      if(amount>0) {
        const start=share;
        share+=amount/remaining*100;
        slices.push(r.color+' '+start+'% '+Math.min(100,share)+'%');
      }
      const grade=amount>0?'<small title="Rendimento do depósito">'+Math.round(depositGrade(planet,index)*100)+'%</small>':'';
      return '<div class="planet-reserve">'+gem(index)+'<span>'+r.short+'</span><b>'+number(amount)+'</b>'+grade+'</div>';
    }).join('');
    const chart=slices.length?' style="--reserves:conic-gradient('+slices.join(',')+')"':'';
    minerals='<div class="planet-reserves"><div class="planet-pie"'+chart+' aria-hidden="true"></div>'+
      '<div class="planet-reserve-key" aria-label="Reservas restantes">'+labels+'</div></div>';
  }
  const canScan=canSurveyPlanet(player.id,planet);
  const scanners=canScan?unitsOf(player.id).filter(unit=>alive(unit)&&surveyingPlanet(unit,planet)):[];
  const showSurvey=canScan&&(scanners.length||player.surveys[planet.id]>0);
  const alliedProgress=showSurvey||!game.config.vision?null:
    visibleSurveys(player.id).get(planet.id)?.ships.reduce((progress,ship)=>
      ship.owner!==player.id&&ally(player.id,ship.owner)?Math.max(progress??0,shipSurvey(ship).progress):progress,null);
  const alliedSurvey=alliedProgress==null?'':'<div class="survey-progress"><span>Escaneamento aliado · '+
    Math.floor(alliedProgress*100)+'%</span><progress value="'+alliedProgress+'" max="1" aria-label="Progresso do escaneamento aliado"></progress></div>';
  const territory=game.config.victory==='domination'&&level>=2?planetTerritoryPanel(planet):'';
  return '<div class="planet-info planet-information"><canvas id="portrait" width="64" height="64" aria-hidden="true"></canvas><div><h3>'+safe(title)+'</h3><p>'+category+(depletion?' · <span class="survey-state depleted">'+depletion+'</span>':'')+
    '</p><p>'+(scanned?type.atmosphere+(planet.hazard?' · interferência local':''):player.predominant?.[planet.id]!==undefined?'Predominante · '+RES[player.predominant[planet.id]].short:level===2?'Predominância · '+(planet.resourceHints??dominant.slice(0,2).map(item=>item.index)).map(index=>RES[index].short).join(' e '):
    'Coordenadas '+number(planet.x)+' / '+number(planet.y))+'</p>'+traits+territory+'</div>'+minerals+
    (showSurvey?surveyProgress(player.id,planet,scanners,{showRates:true}):alliedSurvey)+'</div>';
}
function planetTerritoryPanel(planet) {
  const controller=faction(planet.controller);
  const active=controller&&!controller.defeated;
  return '<div class="planet-territory"'+(active?' style="--territory-color:'+safe(controller.color)+'"':'')+'><b>'+
    (active?'Dominado por '+safe(controller.name):'Sem domínio')+'</b></div>';
}
function stellarResourceList(amounts) {
  return amounts.map((amount,index)=>'<span>'+gem(index)+' '+formatSupplyRate(amount)+' '+RES[index].short.toLowerCase()+'</span>').join('');
}
function satelliteSummary(unit,player) {
  const star=starAt(unit.current?.star),profile=STELLAR_PROFILES[star?.type];
  const total=unit.stellarHarvest??[0,0,unit.crystalsHarvested||0,0];
  const income=profile?'<span>Por pulso</span>'+stellarResourceList(satellitePulseYield(profile,player)):'';
  return '<div class="metric-row facility-economy">'+income+'<span>Total captado</span>'+stellarResourceList(total)+'</div>';
}
function economicFacilitySummary(entity,player) {
  if(entity.build<1) return '';
  if(entity.kind==='hangar'&&player.tech.ha03) return '<div class="metric-row">Docas de manutenção · 1 HP/s</div>';
  if(entity.kind==='laserTower') return '<div class="metric-row">'+shipUpkeep(entity)+' suprimentos/min · '+(player.supplyCoverage>=.999?'Ativa':entity.capacitorUntil>game.time?'Capacitores · '+Math.ceil(entity.capacitorUntil-game.time)+' s':'Sem suprimentos')+'</div>';
  if(entity.kind==='watch') {
    return '<div class="metric-row"><span>Manutenção · '+formatSupplyRate(watchUpkeep(entity))+' suprimentos/min'+
      (entity.watchOrbit?' · Em órbita':'')+'</span></div>';
  }
  if(entity.kind==='bio') {
    if(!greenhouseFactor(entity,player)) return '<div class="metric-row">Cultivo interrompido · estação desconectada</div>';
    const rate=formatSupplyRate(bioSupplyRate(player)*greenhouseFactor(entity,player));
    return '<div class="metric-row facility-economy"><span>'+gem(1)+' Cultivo ativo · <b>'+rate+' suprimentos/min</b></span></div>';
  }
  if(entity.kind==='post') {
    const stock=oreStock(entity);
    const capacity=postOreCapacity(player);
    const pipes=refineryNetwork().connections.get(entity.id)||[];
    const minerals=MINERAL_REFINERIES.map(kind=>{
      const resource=BUILD[kind].refines;
      const count=connectedRefiners(entity,resource);
      return '<span>'+gem(resource)+' '+RES[resource].short+' brutos <b>'+number(storedOre(entity,resource))+'</b> · '+
        (count?formatSupplyRate(count*refiningRate(player,resource))+' u brutas/s':'sem refinaria operacional')+'</span>';
    });
    return '<div class="metric-row facility-economy pipe-summary"><span><b>'+number(stock)+' / '+number(capacity)+
      ' u armazenadas</b>'+(stock>=capacity?' · Armazém cheio':'')+' · '+pipes.length+' / '+EXTRACTION_PIPE_LIMIT+
      ' tubos</span>'+minerals.join('')+'</div>';
  }
  const resource=BUILD[entity.kind].refines;
  if(resource!==undefined) {
    const post=refineryNetwork().links.get(entity.id);
    const connection=post?'Conectada ao Posto · '+number(storedOre(post,resource))+' u brutas aguardando':
      'Sem conexão · precisa de um Posto próprio a até '+pipeRange(human().id)+' u com tubo livre';
    return '<div class="metric-row facility-economy"><span>'+gem(resource)+' <b>'+formatSupplyRate(refiningRate(player,resource))+
      ' u brutas/s</b> · '+Math.round(refiningYield(player,resource)*100)+'% de aproveitamento</span>'+
      '<span>'+connection+(player.tech.rf03?' · Reserva '+number(storedOre(entity,resource))+'/100':'')+'</span><span>'+number(entity.refined||0)+' u refinadas nesta partida</span></div>';
  }
  return '';
}
function warpCrystalMetric(entities) {
  if(!entities.some(entity=>!entity.structure&&UNIT[entity.kind].warpSpeed)) return '';
  const rate=sum(entities.filter(entity=>entity.warp==='cruise').map(entity=>warpCrystalRate(entity.travelSpeed||0,faction(entity.owner))));
  const amount=rate>0&&rate<.01?'<0,01':rate.toLocaleString('pt-BR',{maximumFractionDigits:2});
  return selectionMetric('crystals',null,'Consumo de cristais em dobra',(rate>0?'−':'')+amount+'/s',
    'Consumo de cristais em dobra: '+amount+' por segundo');
}
// Freeze one image per hull variant. Flying, turning and HUD refreshes never repaint it.
const portraitImages=new WeakMap();
function shipPortrait(ship,player) {
  const sprite=shipSprite(player.civ,ship.kind,false,ship.kind==='worker'?player.color:null);
  if(!portraitImages.has(sprite)) portraitImages.set(sprite,sprite.toDataURL('image/png'));
  return portraitImages.get(sprite);
}
function entitiesPanel(entities) {
  if(!entities.length) return '<div class="intro-selection"><span class="symbol">⌖</span><div><b>Nenhuma seleção</b>Selecione uma nave, estação ou planeta no mapa.</div></div>';
  const p=human();
  const e=entities[0];
  const def=defFor(e);
  const name=e.structure?def.name:unitName(p.civ,e.kind);
  const crystalUse=warpCrystalMetric(entities);
  if(entities.length>1) {
    const merchants=entities.filter(u=>UNIT[u.kind]?.trade).length;
    const upkeep=sum(entities.map(shipUpkeep));
    const facilities=entities.every(entity=>entity.structure);
    const summary=facilities?
      entities.filter(entity=>entity.build>=1).length+' operacionais':
      entities.filter(u=>u.kind==='worker').length+' operárias · '+entities.filter(u=>UNIT[u.kind]?.scan).length+' sondas · '+
      entities.filter(u=>UNIT[u.kind]?.attack).length+' militares'+(merchants?' · '+merchants+' mercantes':'')+
      (upkeep?' · '+formatSupplyRate(upkeep)+' suprimentos/min':'');
    return '<div class="group-summary"><div><b>'+entities.length+
      (facilities?' instalações selecionadas':' unidades selecionadas')+'</b><p title="'+safe(summary)+'">'+safe(summary)+
      '</p></div>'+crystalUse+'</div>'+
      '<div class="unit-list selection-grid">'+entities.slice(0,21).map(unit=>'<button class="unit-chip" data-unit="'+unit.id+
      '" title="'+safe((unit.structure?BUILD[unit.kind].name:unitName(p.civ,unit.kind))+' · '+defFor(unit).role)+'"><canvas width="28" height="28" data-unit-icon="'+unit.id+
      '"></canvas><span>'+Math.round(unit.hp/unit.maxHp*100)+'%</span></button>').join('')+(entities.length>21?'<span>+'+(entities.length-21)+'</span>':'')+'</div>';
  }
  const shipMode=e.current?.type==='bombard'?'Bombardeio':e.current?.type==='circuit'?'Patrulha · '+(e.current.index+1)+'/'+e.current.points.length:
    e.current?.type==='escort'?'Em escolta':e.current?.type==='withdraw'?'Em retirada':e.returnLoad?'Devolvendo carga':e.current?.type==='relief'?'Ajuda planetária':e.current?.paintSector!==undefined?'Pintando o mapa':
    e.autoScout==='autoPaint'&&!e.current?'Buscando setor para pintar':
    e.autoRepair&&!e.current?'Aguardando reparo':UNIT_MODES[e.mode]||e.mode;
  const mode=e.structure?(e.conversion?'Em conversão · '+Math.max(0,Math.ceil(e.conversion.ends-game.time))+' s':e.build<1?'Em construção · '+Math.round(e.build*100)+'%':e.kind==='bio'&&e.bioStation!==undefined&&!bioStation(e)?'Desconectado':'Operacional'):
    shipOperational(e)?shipMode+(e.warp==='cruise'?' · dobra':'')+(e.cloak?' · Camuflada':''):'Inoperante · Sem suprimentos';
  const patrol=!def.collector&&e.current?.type==='patrol'?'<span>Raio orbital '+number(e.current.radius)+' u</span>':'';
  const surveying=e.current?.type==='scan'?planetAt(e.current.planet):null;
  const survey=surveying?surveyProgress(e.owner,surveying,unitsOf(e.owner).filter(unit=>alive(unit)&&surveyingPlanet(unit,surveying))):'';
  const warpInFlight=e.warp==='cruise'||e.warp==='decel';
  const warpLimit=!e.structure&&canWarp(e)?formatWarpFactor(warpSpeed(e)):null;
  const baseWarp=def.warpSpeed?formatWarpFactor(def.warpSpeed):'';
  const boosted=warpLimit&&warpLimit!==baseWarp;
  const inFlight=warpInFlight?formatWarpFactor(e.travelSpeed||0):'';
  const warp=e.structure?'':selectionMetric('warp',3,'Dobra',
    inFlight||(baseWarp?baseWarp+(boosted?' ↑'+warpLimit:''):'—'),
    shipBaseWarp(def)+(boosted?' · máxima atual '+warpLimit:'')+
    (baseWarp&&!warpLimit?' · bloqueada':'')+(inFlight?' · atual '+inFlight:''));
  const damage=e.structure?'':selectionMetric('weapons',2,'Dano base por disparo',number((def.attack??0)*(e.boosts?growthDamage(e):1)));
  const route=e.current?.type==='trade'?e.current:null;
  const from=at(route?.from),target=at(route?.target);
  const income=route&&canTradeRoute(p.id,from,target)?'<span>Rota de '+number(dist(from,target))+' u</span>'+
    '<span>+'+number(tradeIncome(p,from,target))+' suprimentos por trecho</span>'+
    (route.dockUntil?'<span>Atracada · '+Math.max(0,Math.ceil(route.dockUntil-game.time))+' s</span>':''):'';
  const queue=!e.structure&&e.queue.length?'<div class="metric-row"><span>'+e.queue.length+' em fila</span></div>':'';
  const rate=shipUpkeep(e);
  const upkeep=rate?selectionMetric('cargo',1,'Suprimentos',formatSupplyRate(rate)+'/min',
    formatSupplyRate(rate)+' suprimentos por minuto'+
    (rate<def.upkeep*.6?' · −50% em órbita':rate>def.upkeep?' · +50% em dobra':'')):'';
  const speedFactor=stellarSpeedFactor(e);
  const slowdown=speedFactor<1?'<span class="stellar-slow">Pulso estelar · −'+Math.round((1-speedFactor)*100)+'% velocidade</span>':'';
  const support=p.civ===2&&!e.structure&&(e.kind==='worker'||def.attack)?'<span>Coletivo Borg · +'+Math.round(borgSupportBonus(e)*100)+
    '% '+(e.kind==='worker'?'extração':'dano')+'</span>':'';
  const armament=p.initialBase===e.id?'<span>⚑ Base inicial</span>':def.continuous?'<span>Laser · '+def.attack+(p.tech.dual_beam?' + '+number(def.attack*def.secondaryFactor):'')+' de dano/s</span>':e.kind==='turret'&&p.tech.guided_missiles?'<span>Armamento · '+TECH.guided_missiles.name+'</span>':'';
  const hull=selectionMetric('repairShip',1,'Casco',number(e.hp)+'/'+number(e.maxHp));
  const shield=selectionMetric('shield',0,'Escudo',number(e.shield)+'/'+number(e.maxShield));
  const hullBar=statsBar(e.hp/e.maxHp);
  const shieldBar=statsBar(e.shield/Math.max(1,e.maxShield),'#8bbbf5');
  const health='<div>'+hull+hullBar+'</div><div>'+shield+shieldBar+'</div>';
  const collected=def.trade?'<div class="trade-collected"><span>'+gem(1)+' Suprimentos coletados <b>'+number(e.tradeCollected??0)+'</b></span>'+
    (e.lastTradeAmount?'<span>Último trecho <b>+'+number(e.lastTradeAmount)+'</b></span>':'')+'</div>':'';
  const extra=patrol+income+slowdown+support+armament;
  const portrait='<canvas width="64" height="64" data-unit-icon="'+e.id+'" aria-hidden="true"></canvas>';
  const details=extra?'<div class="metric-row selection-details">'+extra+'</div>':'';
  const role=e.kind==='hangar'?'+'+hangarSlots(p)+' vagas para naves':def.role;
  if(e.structure) return '<div class="planet-info structure-selection">'+portrait+'<div><h3>'+safe(name)+'</h3><p title="'+safe(role+' · '+mode)+'">'+
    '<span class="unit-role">'+role+'</span> · '+mode+'</p><div class="facts">'+health+'</div>'+economicFacilitySummary(e,p)+'</div>'+details+survey+'</div>';
  const crystals=crystalUse||selectionMetric('crystals',null,'Sem dobra','—');
  const maintenance=upkeep||selectionMetric('cargo',1,'Manutenção','0/min');
  return {
    shell:'<div class="ship-selection" data-kind="'+safe(e.kind)+'" data-civ="'+p.civ+'" data-color="'+safe(p.color)+'"><div class="ship-heading"><img class="ship-portrait" width="64" height="64" draggable="false" alt="">'+
      '<div><h3>'+safe(name)+'</h3><span title="'+safe(e.boosts?GROWTH_ROLES[e.kind]:def.role)+'">'+safe(e.boosts?GROWTH_ROLES[e.kind]:def.role)+'</span></div><strong></strong></div><div class="ship-readings"></div></div>',
    mode,ship:e,player:p,
    readings:'<div class="ship-health">'+health+'</div>'+(e.boosts?growthReadings(e):'<div class="ship-values">'+damage+warp+crystals+maintenance+'</div>')+
      (e.kind==='worker'?workerCargoPanel(e):collected)+queue+(def.collector?satelliteSummary(e,p):'')+details+survey
  };
}
function updateSelection(panel,selection) {
  if(typeof selection==='string') return updateMarkup(panel,selection);
  // Only the readings and flight status change while a ship is selected.
  const changed=updateMarkup(panel,selection.shell);
  if(changed) panel.querySelector('.ship-portrait').src=shipPortrait(selection.ship,selection.player);
  const status=panel.querySelector('.ship-heading strong');
  if(status.textContent!==selection.mode) status.textContent=status.title=selection.mode;
  const readings=updateMarkup(panel.querySelector('.ship-readings'),selection.readings);
  if(!changed&&readings) {
    fitSelection();
    for(const icon of panel.querySelectorAll('[data-research-icon]')) drawResearchIcon(icon);
  }
  return changed;
}
function workerCargoPanel(worker) {
  const capacity=cargoCapacity(worker),resource=worker.cargo>0?RES[worker.cargoType]:null;
  const color=resource?.color||'#aaa5bf';
  return '<div class="ship-load"><div><small>Carga</small><strong style="color:'+color+'">'+
    (resource?gem(worker.cargoType)+resource.name:'Vazia')+'</strong><b>'+number(worker.cargo)+' / '+capacity+'</b></div>'+
    statsBar(worker.cargo/capacity,color)+'</div>';
}
function facilityCommands(entities) {
  const p=human();
  const entity=entities.find(building=>building.build>=1);
  if(!entity) return '<p class="action-hint">Atribua operárias para concluir a construção.</p>';
  const commandButtons=[];
  if(entity.kind==='turret'&&p.tech.pd01) {
    const choice={light:'Leves',heavy:'Pesadas',support:'Suporte'}[entity.priority]||'Proximidade';
    commandButtons.push(cmd('defense:priority','Alvo · '+choice,'Alternar prioridade de tiro'));
  }
  if(entity.kind==='wallgate') {
    if(p.tech.pt01) commandButtons.push(cmd('defense:access',entity.privateGate?'Só próprias':'Com aliados','Alternar permissão de passagem'));
    if(p.tech.pt03) commandButtons.push(cmd('defense:lock',entity.lockedGate?'Desbloquear':'Bloquear','Controlar portão'));
  }
  if(entity.kind==='wall'&&p.tech.mu03) {
    for(const {node,other} of wallLinks()) {
      if(node!==entity&&other!==entity) continue;
      const end=node===entity?other:node;
      const direction=['L','SE','S','SO','O','NO','N','NE'][(8+Math.round(Math.atan2(end.y-entity.y,end.x-entity.x)*4/Math.PI))%8];
      commandButtons.push(cmd('defense:'+end.id,(node.disabledLinks?.[other.id]?'Ativar ':'Desativar ')+direction,'Campo até o ponto #'+end.id));
    }
  }
  const capacity=populationCapacity(p.id);
  const noSlots=populationCommitted(p.id)>=capacity;
  if(entity.kind==='market') commandButtons.push(cmd('openMarket','Comprar e vender','Abrir câmbio',{hot:true}));
  if(canSetRally(entity)) {
    for(const unit of UNITS) {
      const locked=p.stage<unit.stage;
      if(!stationCanTrain(entity,unit.key)||(locked&&unit.key!=='apollo')) continue;
      const cost=costFor(p,'unit',unit.key);
      const detail=locked?'Requer estágio II':noSlots?(capacity>=game.config.pop?'Teto da partida atingido':'Requer vagas no hangar'):costText(cost);
      commandButtons.push(cmd('train:'+unit.key,safe(unitName(p.civ,unit.key)),detail,{
        disabled:locked||!hasCost(p,cost)||!entities.some(building=>building.build>=1&&building.queue.length<8&&stationCanTrain(building,unit.key))||noSlots,
        cost,hot:unit.key==='worker'||unit.collector,note:unit.collector?'Produção em '+civilianProductionTime(p,unit).toLocaleString('pt-BR')+' s':unit.role}));
    }
    commandButtons.push(cmd('rally','Ponto de reunião','Selecione o destino'));
  }
  if(facilityTechnologies(entity.kind,p.civ).length) {
    const focus={laserTower:TECH.dual_beam.name,base:'Estágios, economia e órbita',lab:'Ciência e tecnologia',post:'Capacidade de armazenamento',watch:'Raio atual '+number(visionRadius(entity))+' u'}[entity.kind]||'Abrir árvore';
    commandButtons.push(cmd('openResearch','Pesquisas',focus,{hot:true}));
  }
  return commandButtons.length?'<div class="cmd-grid">'+commandButtons.join('')+'</div>':'';
}
function cloakSelection(ships) {
  const fleet=ships.filter(canUseTacticalSystems);
  const active=fleet.filter(ship=>ship.cloak).length;
  const enable=fleet.some(ship=>!ship.cloak&&cloakReady(ship));
  return {fleet,active,enable};
}
function shipCommands(ships) {
  const p=human();
  const workers=ships.filter(u=>u.kind==='worker'),scouts=ships.filter(u=>UNIT[u.kind].scan);
  const combatShips=ships.filter(ship=>UNIT[ship.kind].attack);
  const military=combatShips.length>0;
  const warpFleet=ships.filter(canWarp);
  const following=ships.some(ship=>ship.id===ui.followShip);
  const actions=[];
  if(human().relief&&ships.some(u=>u.kind==='apollo')) actions.push(cmd('relief','Alerta verde','Ver pedido de ajuda',{hot:true}));
  if(workers.length) actions.push(cmd('buildMenu','Construções','Abrir catálogo',{hot:true}),
    cmd('militaryBuildMenu','Construções militares','Abrir catálogo',{hot:true}));
  if(workers.some(worker=>worker.cargo>0)) actions.push(cmd('discard','Descarregar no espaço'));
  if(warpFleet.length) {
    const on=warpFleet.filter(ship=>ship.autoWarp).length;
    const state=on===0?false:on===warpFleet.length?true:'mixed';
    actions.push(cmd('warp','Dobra',on+' de '+warpFleet.length+' com dobra automática',{pressed:state,badge:state==='mixed'?'ON/OFF':on?'ON':'OFF'}));
  }
  actions.push(cmd('followShip',following?'Parar acompanhamento':'Acompanhar objeto',
    ships.length>1&&!following?'Segue a primeira nave selecionada':'',{pressed:following}));
  if(workers.length) {
    const structures=workers.every(unit=>unit.autoRepair==='structures');
    const repairShips=workers.every(unit=>unit.autoRepair==='ships');
    actions.push(cmd('repair','Reparar alvo','Selecionar alvo'),
      cmd('autoRepairStructures','Reparar construções',structures?'Auto ativo':'Automático',{pressed:structures}),
      cmd('autoRepairShips','Autorreparo de naves',repairShips?'Ativo':'Desativado',{pressed:repairShips}));
  }
  if(ships.some(ship=>ship.current?.type==='tow')) actions.push(cmd('releaseTow','Soltar construção','Desligar raio trator',{hot:true}));
  if(military) actions.push(cmd('doctrine','Postura','Comportamento militar'),cmd('circuit','Patrulha','Traçar percurso'),cmd('attackMove','Avançar e atacar'),cmd('hold','Manter posição','Defender em alcance'));
  if(ships.some(ship=>ship.kind!=='worker'&&ship.current?.type==='patrol'&&ship.current.star===undefined&&(!UNIT[ship.kind].tug||ship.current.planet===undefined))) actions.push(cmd('adjustOrbit','Ajustar órbita'));
  if(scouts.length) {
    const exploring=scouts.every(unit=>unit.autoScout==='explore');
    const scanning=scouts.every(unit=>unit.autoScout==='autoScan');
    actions.push(cmd('explore','Somente explorar',exploring?'Ativo':'Revelar o mapa',{pressed:exploring}),
      cmd('autoScan','Escanear automaticamente',scanning?'Ativo':'Revelar reservas',{pressed:scanning}));
    if(game.config.victory==='paint') {
      const painting=scouts.every(unit=>unit.autoScout==='autoPaint');
      actions.push(cmd('autoPaint','Pintura automática',painting?'Ativa':'Pintar setores',{pressed:painting}));
    }
  }
  if(ships.some(ship=>UNIT[ship.kind].trade)) actions.push(cmd('trade','Definir rota comercial','Origem e destino',{hot:true}));
  const {fleet,active,enable}=cloakSelection(ships);
  if(p.tech.cloak&&fleet.length) {
    const label='Camuflagem'+(fleet.length>1?' '+active+'/'+fleet.length:'');
    const detail=enable?'Camuflar naves disponíveis':active?'Desativar camuflagem':'Aguardando energia, suprimentos ou recarga';
    actions.unshift(cmd('cloak',label,detail,{hot:true,disabled:!enable&&!active,
      pressed:active===fleet.length?true:active?'mixed':false}));
  }
  if(p.tech.assimilate&&p.civ===2&&military) actions.push(cmd('assimilate','Assimilar','Alvo com casco abaixo de 30%',{hot:true}));
  if(p.tech.intel&&p.civ===3&&scouts.length) actions.push(cmd('intel','Espionar','Instalação inimiga',{hot:true}));
  const formations=[];
  if(combatShips.length>=2) {
    for(const [style,{name}] of Object.entries(SHIP_FORMATIONS)) {
      formations.push(cmd('formation:'+style,name,'',{fullName:name,pressed:ui.fleetFormation===style}));
    }
  }
  const workerGrid=workers.length===ships.length?' worker-command-grid':'';
  return '<div class="cmd-grid ship-command-grid'+workerGrid+'">'+actions.join('')+'</div>'+
    (formations.length?'<div class="formation-strip" role="group" aria-label="Formações">'+formations.join('')+'</div>':'');
}

let commandPage=0,selectionPage=0,selectionPageStamp=-1;
function layoutHudPages(panel,selector,nav,page) {
  const grid=panel.querySelector(selector);
  nav.hidden=!grid||!panel.clientWidth;
  if(nav.hidden) return page;
  const {gridTemplateColumns,gridAutoRows,rowGap}=getComputedStyle(grid);
  const columns=gridTemplateColumns.split(' ').length;
  const gap=parseFloat(rowGap);
  const height=panel.getBoundingClientRect().bottom-grid.getBoundingClientRect().top-parseFloat(getComputedStyle(panel).paddingBottom);
  const strip=panel.querySelector('.formation-strip');
  const reserved=strip?strip.offsetHeight+4:0;
  const perPage=columns*Math.max(1,Math.floor((height-reserved+gap+.01)/(parseFloat(gridAutoRows)+gap)));
  const total=Math.ceil(grid.children.length/perPage);
  page=Math.min(Math.max(0,page),total-1);
  Array.from(grid.children).forEach((card,index)=>{
    card.hidden=Math.floor(index/perPage)!==page;
  });
  nav.hidden=total<=1;
  const label=nav.querySelector('span'),text=(page+1)+'/'+total;
  if(label.textContent!==text) label.textContent=text;
  nav.firstElementChild.disabled=page===0;
  nav.lastElementChild.disabled=page===total-1;
  return page;
}
function layoutShipCommands() {
  commandPage=layoutHudPages($('commands'),'.ship-command-grid',$('commandPages'),commandPage);
}
function fitSelection() {
  const panel=$('selectionInfo'),card=panel.querySelector('.structure-selection,.ship-selection');
  if(!card||!panel.clientHeight) return;
  const body=card.querySelector('.ship-readings')||card;
  body.style.zoom='';
  const style=getComputedStyle(panel);
  const height=panel.clientHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom);
  const available=height-(card.offsetHeight-body.offsetHeight);
  if(height>0&&body.offsetHeight>available) body.style.zoom=Math.max(.5,(available-2)/body.offsetHeight);
}
function layoutSelectionGroup() {
  fitSelection();
  if(selectionPageStamp!==ui.selectionStamp) {
    selectionPageStamp=ui.selectionStamp;
    selectionPage=0;
  }
  selectionPage=layoutHudPages($('selectionInfo'),'.selection-grid',$('selectionPages'),selectionPage);
}
new ResizeObserver(layoutShipCommands).observe($('commands'));
new ResizeObserver(layoutSelectionGroup).observe($('selectionInfo'));
for(const button of $('selectionPages').querySelectorAll('button')) {
  button.addEventListener('click',()=>{
    selectionPage+=Number(button.dataset.pageStep);
    layoutSelectionGroup();
  });
}
for(const button of $('commandPages').querySelectorAll('button')) {
  button.addEventListener('click',()=>{
    commandPage+=Number(button.dataset.pageStep);
    layoutShipCommands();
    ui.commandPreview=null;
    paintCommandBrief();
  });
}
function planetCommands(planet,entities) {
  if(planet.grade!==undefined) return '<div class="cmd-grid">'+cmd('bombard','Atacar planeta','Ganhar XP para o jogador',{hot:true,disabled:!entities.length})+cmd('planetBack','Voltar')+'</div>';
  const p=human();
  const workers=entities.filter(e=>e.kind==='worker');
  const base=entities.find(e=>e.structure&&e.kind==='base');
  const scouts=entities.filter(e=>UNIT[e.kind]?.scan);
  const actions=[];
  if(isLanGame()) {
    const active=ownMapSignal(p.id,'planet',planet.id);
    const canSignal=known(p.id,planet)>=2&&planetSignalAllies(p.id).length;
    for(const [kind,signal] of Object.entries(PLANET_SIGNALS)) {
      const pressed=active?.kind===kind;
      if(pressed||canSignal) actions.push(cmd('planetSignal:'+kind,signal.label,pressed?'Toque para remover':'Sinal de equipe',{pressed}));
    }
  }
  if(canSurveyPlanet(p.id,planet)) {
    const candidates=surveyShips(planet,scouts);
    const proceeding=candidates.length&&candidates.every(unit=>surveyingPlanet(unit,planet));
    if(!proceeding&&candidates.length) actions.push(cmd('scan',hasOwnSurvey(p.id,planet)?'Reescanear planeta':'Escanear planeta',
      scouts.length?'Usar sondas selecionadas':'Enviar sonda mais próxima',{hot:true}));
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
    const unlocked=Boolean(p.tech.planetary_patrol);
    const guarding=entities.some(unit=>unit.current?.type==='patrol'&&unit.current.planet===planet.id);
    actions.push(cmd('patrolOrbit',guarding&&unlocked?'Ajustar órbita':'Patrulhar órbita',
      unlocked?'Selecionar órbita':'Requer '+TECH.planetary_patrol.name,{hot:true,disabled:!unlocked}));
  }
  if(entities.length) actions.push(cmd('planetBack','Voltar à seleção','Comandos da frota ou estação'));
  if(!actions.length) return '<p class="action-hint">'+(planet.reserves.some(amount=>amount>0)?'Selecione uma nave para dar ordens.':'Reservas esgotadas.')+'</p>';
  return '<div class="cmd-grid">'+actions.join('')+'</div>';
}
const updateMarkup = (element,content) => {
  if(element.dataset.markup!==content) {
    element.dataset.markup=content;element.innerHTML=content;return true;
  }
  return false;
};
function commandContext(planet,entities,meteor,contact) {
  if(planet?.integrity) return ['CRESCIMENTO','Atacar planeta','XP proporcional ao dano de cada jogador. A contribuição expira após 30 s sem causar dano ao planeta.'];
  if(planet) return ['COMANDOS PLANETÁRIOS','Ordens orbitais','Envie uma sonda para revelar reservas ou atribua operárias à extração.'];
  if(meteor) return ['INTERCEPTAÇÃO',METEORS[meteor.type].name,'Selecione naves armadas e dê a ordem de interceptação antes do impacto.'];
  if(ui.star) return ['RISCO ESTELAR',STELLAR_PROFILES[ui.star.type].name,'Contorne o limite tracejado ou atravesse entre pulsos.'];
  if(contact) {
    const def=defFor(contact);
    const enemy=opposed(human().id,contact.owner);
    if(contact.structure) return ['CONSTRUÇÃO VISÍVEL',def.name,enemy?'Selecione naves armadas para atacar a construção.':def.description];
    return ['NAVE VISÍVEL',def.role,contact.boosts?GROWTH_ROLES[contact.kind]:def.description+' '+shipStatsDescription(def)];
  }
  if(ui.mode?.catalog) return ['CONSTRUÇÃO',ui.mode.catalog==='military'?'Construções militares':'Construções','Escolha uma instalação e depois indique onde construí-la no mapa.'];
  if(entities.length===1) {
    const entity=entities[0],def=defFor(entity);
    if(entity.boosts&&game.config.victory==='growth') return ['CRESCIMENTO',def.role,GROWTH_ROLES[entity.kind]];
    const description=def.tug?
      (entity.current?.type==='tow'?'Clique com o botão direito no destino ou em um Porto Espacial próprio.':'Clique numa construção para rebocar ou num planeta para orbitar. Alcance do raio trator de '+tractorRange(entity)+' u a partir da borda da construção.'):
      def.description;
    return ['COMANDOS',entity.structure?def.name:def.role,
      entity.boosts?GROWTH_ROLES[entity.kind]:entity.structure?description:description+' '+shipStatsDescription(def)];
  }
  if(entities.length>1&&entities.every(entity=>entity.structure)) return ['COMANDOS',entities.length+' instalações selecionadas',''];
  if(entities.length>1) return ['COMANDOS','Ordens da frota','Os comandos disponíveis dependem das naves selecionadas.'];
  return ['COMANDOS','Selecione uma unidade','Escolha uma nave, instalação ou planeta para ver as ordens disponíveis.'];
}
function starPanel(star) {
  const profile=STELLAR_PROFILES[star.type];
  const wait=Math.max(0,Math.ceil(star.nextPulse-game.time));
  const status=star.pulseAt!==null?'Onda em expansão':(wait<=STELLAR_WARNING_TIME?'Pulso iminente · ':'Próximo pulso em ')+clockLabel(wait);
  return '<div class="planet-info"><canvas id="stellarPortrait" width="64" height="64" aria-hidden="true"></canvas><div><h3>'+
    profile.name+'</h3><p class="stellar-status">'+status+'</p><div class="facts"><span>Alcance '+number(profile.range)+' u</span>'+
    '<span>Casco −'+profile.hullLoss+'</span><span>Escudo −'+profile.shieldLoss+'</span>'+
    '<span>Velocidade −'+Math.round(profile.slow*100)+'% por '+profile.slowTime+' s</span>'+
    '<span>Por satélite a cada pulso</span>'+stellarResourceList(satellitePulseYield(profile,human()))+'</div></div></div>';
}
function meteorPanel(meteor) {
  if(meteor.boss) return '<h3>'+bossProfile(meteor).name+'</h3><p>Chefe espacial · '+number(meteor.hp)+' / '+meteor.maxHp+' HP</p><p>'+'Fase '+bossPhase(meteor)+' · '+bossSkill(meteor)+' · Alcance 740 · '+meteor.damage+' de dano · '+meteorXP(meteor)+' XP compartilhados · Líder: '+BOSS_BONUS[meteor.form]+' por 60 s</p>';
  const profile=METEORS[meteor.type];
  return '<div class="planet-info"><canvas id="meteorPortrait" width="64" height="64" aria-hidden="true"></canvas><div><h3>'+
    profile.name+'</h3><p>Risco de colisão</p><div class="facts"><span>Velocidade '+number(meteor.speed)+' u/s</span><span>Dano no impacto '+number(meteor.damage)+'</span>'+
    (game.config.victory==='growth'?'<span>Interceptação · '+meteorXP(meteor)+' XP</span>':'<span>Perda das reservas planetárias '+Math.round(profile.planetLoss*100)+'%</span>')+'</div></div>'+
    '<div class="reserves"><div class="reserve"><span><small>Integridade</small><b>'+number(meteor.hp)+' / '+meteor.maxHp+'</b></span>'+
    statsBar(meteor.hp/meteor.maxHp,'#ffba87')+'</div></div></div>';
}
function meteorCommands(entities) {
  const fleet=entities.filter(ship=>UNIT[ship.kind]?.attack);
  return '<div class="cmd-grid">'+cmd('intercept',at(ui.meteor)?.boss?'Atacar chefe':'Interceptar meteoro',fleet.length?fleet.length+' na frota':'Selecione naves armadas',
    {hot:true,disabled:!fleet.length})+cmd('planetBack','Voltar à seleção')+'</div>';
}
function compareGrowth(owner,viewer) {
  const power=id=>game.units.reduce((sum,u)=>{
    if(u.owner!==id||!alive(u)||!u.boosts||!visibleEntity(viewer,u)) return sum;
    return sum+growthShipPower(u);
  },0);
  const a=Math.round(power(viewer)),b=Math.round(power(owner));
  const rival=faction(owner),reward=growthBounty(rival);
  const threat=reward?'<p style="color:#ffcd76">Ameaça · '+rival.growthStreak+' abates seguidos · +'+reward+'% XP no próximo abate</p>':'';
  return threat+'<p title="Estimativa por resistência atual e dano por segundo das naves detectadas" style="color:'+(a>=b?'#79e4bd':'#ff9984')+'">Força · Você '+a+' × '+b+' rival visível</p>';
}
function foreignEntityPanel(entity,viewer) {
  const owner=faction(entity.owner),def=defFor(entity),civ=CIVS[owner.civ];
  const name=entity.structure?def.name:unitName(owner.civ,entity.kind);
  const reading=faction(viewer).baseReadings?.[entity.id];
  const intelligence=reading?.stage?' · Estágio '+ROMAN_STAGES[reading.stage-1]:reading&&game.time-reading.last<1?' · Leitura '+Math.floor(reading.seconds*20)+'%':'';
  const classification=entity.structure?(entity.conversion?' · Conversão em '+Math.max(0,Math.ceil(entity.conversion.ends-game.time))+' s':entity.build<1?' · Em construção':''):' · '+def.role;
  const relation=relationTo(viewer,owner.id);
  const label={ally:'Aliada',enemy:'Inimiga',neutral:'Neutra'}[relation];
  const team=owner.team;
  const assignment=relation==='enemy'?attackAssignments(viewer).get(entity.id):null;
  const active=assignment?.active||0,queued=assignment?.queued||0;
  const status=active||queued?'<p class="attack-assignment '+(active?'active':'queued')+'"><strong>'+
    (active?'Alvo de ataque':'Ataque na fila')+'</strong><span>'+(active?active+(active===1?' nave designada':' naves designadas'):'')+
    (active&&queued?' · ':'')+(queued?queued+' na fila':'')+'</span></p>':'';
  return '<div class="planet-info"><canvas width="64" height="64" data-unit-icon="'+entity.id+'" aria-hidden="true"></canvas><div><h3>'+safe(name)+'</h3>'+
    '<p class="contact-owner"><span class="affiliation '+relation+'">'+label+'</span><span class="owner-name">'+safe(owner.name)+'</span>'+
    (team?'<span class="structure-team" style="--team-color:'+owner.color+'">Equipe '+team+'</span>':'')+'</p>'+
    '<p>'+safe(civ.name+classification+intelligence)+'</p>'+(game.config.victory==='growth'&&relation==='enemy'?compareGrowth(owner.id,viewer):'')+status+'</div>'+
    '<div class="reserves"><div class="reserve"><span><small>Casco</small><b>'+number(entity.hp)+' / '+number(entity.maxHp)+'</b></span>'+
    statsBar(entity.hp/entity.maxHp)+'</div><div class="reserve"><span><small>Escudos</small><b>'+number(entity.shield)+' / '+number(entity.maxShield)+'</b></span>'+
    statsBar(entity.shield/Math.max(1,entity.maxShield),'#90c8f5')+'</div></div></div>';
}
function foreignEntityCommands(entity,entities) {
  const viewer=human().id;
  const fleet=entities.filter(ship=>UNIT[ship.kind]?.attack);
  const enemy=opposed(viewer,entity.owner);
  const peace=enemy&&!hostile(viewer,entity.owner);
  const waiting=fleet.length&&fleet.every(ship=>ship.cloak);
  const protectedArea=enemy&&protectedByConversionArea(entity);
  const attack=enemy?cmd(entity.structure?'attackStructure':'attackShip',entity.structure?'Atacar construção':'Atacar nave',
    protectedArea?'Protegida na área de conversão':peace?'Tratado de paz em vigor':waiting?'Dispara após desativar a camuflagem':fleet.length?
      fleet.length+(fleet.length===1?' nave armada':' naves armadas'):'Selecione naves armadas',
    {disabled:protectedArea||peace||!fleet.length,hot:true}):'';
  const orbit=entity.structure&&entities.some(ship=>canOrbit(ship,entity))?cmd('orbitStructure','Orbitar construção','Ajustar raio',{hot:true}):'';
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
function combatAlertPoint() {
  const alert=runtime.combatAlert;
  return alert&&game.time<alert.until?alert:null;
}
const meteorAlertTarget = () => game.meteors.findLast(m=>alive(m)&&!m.boss);
const threatSounds={combat:false,meteor:null};
function reliefShip(job) {
  const idle=ship=>ship.kind==='apollo'&&alive(ship)&&!ship.current&&!ship.returnLoad;
  const source=planetAt(job.from);
  return selectedShips().find(idle)||unitsOf(human().id).filter(idle).sort((a,b)=>dist(a,source)-dist(b,source))[0];
}
function openRelief() {
  const job=human().relief;
  if(!job) return;
  const target=planetAt(job.picked?job.to:job.from);
  if(!target) return;
  if(view.goal<zoomLevels.strategy) setViewMode('strategy');
  focusPoint(target);
  $('reliefPanel').hidden=false;
  refreshRelief();
}
function refreshRelief() {
  const p=human(),job=p.relief,panel=$('reliefPanel');
  $('reliefAlert').hidden=!job;
  if(!job) {panel.hidden=true;return;}
  const from=planetAt(job.from),to=planetAt(job.to);
  if(!from) return;
  const remaining=clockLabel(Math.max(0,Math.ceil(job.ends-game.time)));
  const route=from.name+(to?' → '+to.name+' · '+number(job.distance)+' u':'');
  $('reliefAlert').title='Alerta verde · '+route+' · '+remaining;
  if(panel.hidden) return;
  $('reliefTitle').textContent=(to?'Evacuação':'Entrega')+' · '+remaining;
  $('reliefRoute').textContent=route;
  const amount=(index,n)=>gem(index)+' '+number(n)+' '+RES[index].short;
  updateMarkup($('reliefOffer'),(to?'Resgate os habitantes':'Envie '+amount(job.give,job.cost))+
    '<br>Receba '+amount(job.receive,job.reward));
  const status=job.ship?(job.picked?'Passageiros a bordo':to?'A caminho do embarque':'Entrega em andamento'):
    !reliefShip(job)?'Disponibilize uma Apollo na Estação de Comando (II).':
    p.bank[job.give]<job.cost?'Estoque insuficiente para esta entrega.':'';
  $('cancelRelief').hidden=!job.ship;
  $('reliefSend').disabled=!!status;
  $('reliefSend').textContent=status||'Enviar Apollo';
}
$('reliefAlert').onclick=openRelief;
$('reliefClose').onclick=()=>$('reliefPanel').hidden=true;
$('cancelRelief').onclick=()=>{
  const p=human(),job=p.relief;
  if(job?.ship) gameAction('cancelRelief',{ends:job.ends},()=>cancelRelief(p,job.ends));
  refreshRelief();
};
$('reliefSend').onclick=()=>{
  const p=human(),job=p.relief;
  if(!job||job.ship) return;
  const ship=reliefShip(job);
  if(ship&&gameAction('relief',{entity:ship.id,ends:job.ends},()=>dispatchRelief(p,ship,job.ends))) {
    $('reliefPanel').hidden=true;
    refreshHud(true);
  }
};
function refreshThreatAlerts() {
  refreshRelief();
  const combat=combatAlertPoint();
  const meteor=meteorAlertTarget();
  const exhausted=game.config.victory==="growth"?[]:criticalResources(human());
  const shortage=exhausted.length>0;
  const shortageMessage=shortage?'Alerta azul · '+exhaustedResources(exhausted)+' esgotados.':'';
  if(!combat) threatSounds.combat=false;
  else if(!threatSounds.combat&&playSound('attack')) threatSounds.combat=true;
  if(!meteor) threatSounds.meteor=null;
  else if(threatSounds.meteor!==meteor.id&&playSound('meteor')) threatSounds.meteor=meteor.id;
  $('combatAlert').hidden=!combat;
  $('meteorAlert').hidden=!meteor;
  $('resourceAlert').hidden=!shortage;
  $('resourceAlert').title=shortageMessage;
  $('hudAlerts').hidden=!combat&&!meteor&&!shortage&&!human().relief;
  $('hudAlerts').classList.toggle('hud-alert-motion',prefs.motion);
  const status=$('hudAlertStatus');
  const message=[combat?'Alerta vermelho. Combate inimigo.':'',meteor?'Alerta amarelo. Meteoro em trânsito.':'',shortageMessage].filter(Boolean).join(' ');
  if(status.textContent!==message) status.textContent=message;
}
function refreshFleetTotals(owner) {
  const miners=EMPTY_RES();
  let workers=0,scouts=0,merchants=0;
  const totals={worker:0,scout:0,satellite:0,science:0,apollo:0,anchor:0,combat:0};
  const fleet=runtime.nextIndex>0?unitsOf(owner):game.units;
  for(const unit of fleet) {
    if(unit.owner!==owner||!alive(unit)) continue;
    const resource=assignedResource(unit);
    if(resource!=null) miners[resource]++;
    const kind=UNIT[unit.kind]?.attack?'combat':unit.kind;
    if(Object.hasOwn(totals,kind)) totals[kind]++;
    if(!unit.current) {
      if(unit.kind==='worker'&&!unit.autoRepair) workers++;
      if(!unit.queue.length&&UNIT[unit.kind].scan&&!unit.autoScout) scouts++;
      if(!unit.queue.length&&UNIT[unit.kind].trade) merchants++;
    }
  }
  for(const [id,button,label,count] of [
    ['idleCount','idle','naves de extração',workers],['idleScoutCount','idleScouts','sondas',scouts],
    ['idleMerchantCount','idleMerchants','naves mercantes',merchants]
  ]) {
    const element=$(id);
    if(element.textContent!==String(count)) {
      element.textContent=count;
      $(button).setAttribute('aria-label','Selecionar '+label+' ociosas · '+count);
    }
  }
  for(const counter of $('hudFleet').children) {
    const count=number(totals[counter.dataset.fleetKind]);
    const value=counter.lastElementChild;
    if(value.textContent!==count) value.textContent=count;
  }
  return miners;
}
const standingColor = player => /^#(?:[a-f\d]{3}|[a-f\d]{6})$/i.test(player.color)?player.color:'#8295ab';
function compactScoreboard(viewer,goal,unit,required,formatScore=number) {
  const ownTeam=teamOwner(viewer);
  const rows=modeStandings(goal).map(team=>{
    const player=faction(team.owner);
    const own=team.members.includes(viewer.id)||viewer.defeated&&game.config.locked&&team.owner===ownTeam;
    const teamNumber=team.team??player.team;
    const score=formatScore(team.score);
    const label=(team.label||(teamNumber?'Equipe '+teamNumber:player.name))+(own?' (sua)':'')+
      ' · '+score+(required?' de '+number(required):'')+' '+(goal==='suddenBase'&&team.score===1?'base':goal==='sudden'&&team.score===1?'nave-mãe':unit);
    const short=teamNumber?'#'+teamNumber:team.label||player.name;
    return '<li class="mission-standing" style="--standing-color:'+standingColor(player)+'"'+
      (own?' aria-current="true"':'')+'><span class="visually-hidden">'+safe(label)+'</span>'+
      '<span class="domination-team" aria-hidden="true">'+safe(short)+'</span>'+
      '<b aria-hidden="true">'+score+'</b></li>';
  }).join('');
  return '<ul class="mission-standings domination-standings" aria-label="'+unit+' por equipe">'+rows+'</ul>';
}
function timedScoreboard(viewer) {
  const standings=modeStandings('timed');
  const leadingScore=standings.find(team=>team.active)?.score;
  const tied=standings.filter(team=>team.active&&team.score===leadingScore).length>1;
  standings.sort((a,b)=>Number(b.active)-Number(a.active));
  const ownTeam=teamOwner(viewer);
  const rows=standings.map(team=>{
    const player=faction(team.owner);
    const teamLabel=player.team?'Equipe '+player.team:player.name;
    const label=teamLabel+(team.owner===ownTeam?' (sua)':'');
    const status=!team.active?'Fora':team.score===leadingScore?(tied?'Empate':'Líder'):'';
    const short=player.team?'#'+player.team:player.name;
    const score=number(team.score);
    return '<li class="mission-standing" style="--standing-color:'+standingColor(player)+'"'+
      (team.owner===ownTeam?' aria-current="true"':'')+'><span class="visually-hidden">'+
      safe(label+' · '+score+' pontos'+(status?' · '+status:''))+'</span>'+
      '<span class="domination-team" aria-hidden="true">'+safe(short)+'</span>'+
      (status?'<small class="standing-status" aria-hidden="true">'+status+'</small>':'')+
      '<b aria-hidden="true">'+score+'</b></li>';
  }).join('');
  return '<ul class="mission-standings timed-standings" aria-label="Pontuação por equipe">'+rows+'</ul>';
}
function selectedWarpShips(entities) {
  return entities.filter(entity=>!entity.structure&&entity.owner===human().id);
}
function updateWarpControl(entities) {
  const control=$('warpControl'),slider=$('warpLimit'),value=$('warpLimitValue');
  const ships=selectedWarpShips(entities);
  const fleet=ships.filter(canWarp);
  control.hidden=!fleet.length||human().defeated||Boolean(game.result);
  if(control.hidden) return;
  const mixed=ships.some(ship=>ship.kind!==ships[0].kind);
  slider.hidden=value.hidden=mixed;
  for(const button of control.querySelectorAll('[data-warp-limit]')) button.hidden=!mixed;
  if(mixed||slider.matches(':active')) return;
  const capacities=fleet.map(ship=>warpFactor(warpCapacity(ship)));
  const maximum=Math.max(1,Math.round(Math.min(...capacities)*10)/10);
  const limits=fleet.map(ship=>Math.round(warpFactor(warpSpeed(ship))*10)/10);
  slider.max=maximum;
  slider.disabled=maximum<=1;
  const limit=Math.min(maximum,...limits);
  slider.value=limit;
  updateWarpControlLabel(limit,limits.some(other=>other!==limit));
}
function updateWarpControlLabel(factor,varied=false) {
  const speed=warpSpeedForFactor(factor);
  const label=varied?'Dobra variável':'Dobra '+formatWarpFactor(speed);
  const cost=warpCrystalRate(speed,human()).toLocaleString('pt-BR',{maximumFractionDigits:2});
  $('warpLimitValue').textContent=label;
  const hint=varied?label:label+' · até '+cost+' cristais/s por nave em cruzeiro';
  $('warpLimit').setAttribute('aria-valuetext',hint);
  $('warpLimit').title=$('warpLimitValue').title=hint;
}
function applyWarpControl(value) {
  const ships=selectedWarpShips(selectedEntities());
  gameAction('warpLimit',{ships:ships.map(ship=>ship.id),value},()=>setFleetWarpLimit(ships,value));
  if(!isLanGame()) refreshHud(true);
}
function refreshOffers(player) {
  if(ui.drawer==='registry'&&$('battleTotals')&&$('battleTotals').dataset.losses!==player.battle.shipsLost+':'+player.battle.structuresLost)
    refreshLossHistory();
  const panel=$('offers');
  if(player.terms&&!player.defeated&&!game.result) {
    const t=player.terms,key='terms-'+t.from+'-'+t.ends;
    panel.hidden=false;
    if(panel.dataset.offer!==key) {
      panel.dataset.offer=key;
      panel.innerHTML='<header><strong>Rendição</strong><time></time></header><div class="sender">'+safe(faction(t.from).name)+'</div>'+
        '<div class="terms-grid"><button data-answer="yield">Aceitar rendição</button>'+
        '<button data-answer="ally" '+(t.alliance?'':'disabled title="A confiança desta civilização ainda é baixa"')+'>Formar aliança</button>'+
        '<button data-answer="peace">Neutralidade<small>Até '+t.amount+' ligas</small></button>'+
        '<button data-answer="truce">Cessar-fogo<small>2 minutos</small></button></div>'+
        (t.alliance?'':'<small>Aliança indisponível · confiança baixa</small>')+
        '<button data-answer="decline">Recusar proposta</button>';
      panel.querySelectorAll('[data-answer]').forEach(button=>button.onclick=()=>{
        const action={type:'terms',from:t.from,ends:t.ends,answer:button.dataset.answer};
        if(gameAction('terms',action,()=>applyLanAction(player.id,action))) panel.hidden=true;
      });
    }
    panel.querySelector('time').textContent=clockLabel(Math.max(0,Math.ceil(t.ends-game.time)));
    return;
  }
  const offer=player.offers?.[0];
  panel.hidden=!offer||player.defeated||!!game.result;
  if(panel.hidden) return;
  const key=offer.from+'-'+offer.ends;
  if(panel.dataset.offer!==key) {
    panel.dataset.offer=key;
    panel.innerHTML='<header><strong>Aliança</strong><time></time></header><div class="sender">'+safe(faction(offer.from).name)+'</div>'+
      '<button>Aceitar</button> <button>Recusar</button>';
    panel.querySelectorAll('button').forEach((button,i)=>button.onclick=()=>{
      if(submitLanAction({type:'allianceReply',from:offer.from,ends:offer.ends,accept:i===0})) panel.hidden=true;
    });
  }
  panel.querySelector('time').textContent=clockLabel(Math.max(0,Math.ceil(offer.ends-game.time)));
}
function bossCountdown(m) {
  const t=game.time,phase=bossPhase(m),cadence=phase===3?.8:1.2;
  const seconds=end=>Math.max(1,Math.ceil(end-t))+' s';
  if(m.volley) return 'Impacto dos mísseis em '+seconds(m.volley.end);
  if(m.rush) return m.rush.start>t?'Investida em '+seconds(m.rush.start):'Investida em curso';
  if(m.rayStart+4>t) return 'Raios rotativos · '+seconds(m.rayStart+4);
  const basic=phase===1&&m.form!==2;
  const label=m.form===2&&phase>=2?'Raios rotativos':m.form===0&&phase===2?'Disparos dos drones':bossSkill(m);
  const next=basic||m.form===0&&phase===2?m.attackAt:
    m.attackAt+cadence*Math.max(0,Math.ceil((m.specialAt-m.attackAt)/cadence-1e-6));
  return label+(next>t?' em '+seconds(next):' · pronto');
}
function refreshBossHud(p) {
  const panel=$('bossHud'),warning=game.space?.bossWarning;
  $('bossLife').parentElement.hidden=Boolean(warning);
  if(warning) {
    const profile=BOSS_FORMS[warning.form];
    panel.hidden=false;
    panel.style.setProperty('--boss-color',profile.color);
    $('bossTitle').textContent='⚠ '+profile.name+' · Setor '+sectorName(warning);
    $('bossNext').textContent='Chegada em '+Math.max(1,Math.ceil(game.space.nextBoss-game.time))+' s';
    return;
  }
  const m=game.config.victory==='growth'&&!p.defeated&&p.bossCombatUntil>game.time&&
    game.meteors.find(b=>b.boss&&b.id===p.combatBoss&&alive(b));
  if(!m) {panel.hidden=true;return;}
  const phase=bossPhase(m),profile=bossProfile(m);
  const percent=clamp(100*m.hp/m.maxHp,0,100);
  panel.hidden=false;
  panel.style.setProperty('--boss-color',phase===3?'#ff8576':profile.color);
  $('bossTitle').textContent=['✦','◈','☀'][m.form||0]+' '+profile.name+' · Fase '+['I','II','III'][phase-1];
  $('bossLife').value=percent;
  $('bossPercent').textContent=Math.max(1,Math.round(percent))+'%';
  $('bossNext').textContent=bossCountdown(m);
}

function refreshHud(force=false) {
  if(!game||$('operation').hidden) return;
  const p=human();
  refreshBossHud(p);
  refreshOffers(p);
  const entities=selectedEntities();
  const planet=ui.planet===null?null:planetAt(ui.planet);
  const meteor=at(ui.meteor);
  if(ui.meteor!==null&&!alive(meteor)) {ui.meteor=null;ui.selectionStamp++;}
  const targetMeteor=alive(meteor)?meteor:null;
  const contact=at(ui.inspectedEntity);
  const inspected=alive(contact)&&contact.owner!==p.id&&visibleEntity(p.id,contact)?contact:null;
  if(ui.inspectedEntity!==null&&!inspected) {ui.inspectedEntity=null;ui.selectionStamp++;ui.miniDirty=true;}
  if(ui.orbitEdit&&!ui.orbitEdit.fleet.some(id=>canOrbit(at(id),orbitalBody(ui.orbitEdit)))) closeOrbitSettings();
  if(ui.selected.size!==entities.length) ui.selected=new Set(entities.map(e=>e.id));
  if(planet?.integrity===0) {ui.planet=null;return refreshHud(true);}
  renderControlGroups(p.civ,entities);
  renderProductionQueue(p);
  const miners=refreshFleetTotals(p.id);
  if(!ui.holdPanel||force) {
    const used=population(p.id),reserved=queuedPopulation(p.id),cap=populationCapacity(p.id);
    const capTitle='População · '+used+' em atividade · '+reserved+' em fila · teto '+game.config.pop+
      (cap<game.config.pop?' · Hangares ampliam a capacidade.':'');
    if(force) countFleetUpkeep();
    const upkeep=fleetUpkeep(p.id);
    const upkeepLabel=formatSupplyRate(upkeep)+'/min';
    const income=p.production.rates[1];
    const net=Math.round(income-upkeep);
    const netLabel=game.config.initial===UNLIMITED_INITIAL?RES[1].short:(net<0?'−':net>0?'+':'')+number(Math.abs(net))+'/min';
    const shortage=p.supplyCoverage<.999||p.bank[1]===0;
    const low=net<0&&p.bank[1]<-net/2;
    const status=shortage?' · Suprimentos esgotados.'+(p.supplyCoverage<.999?' Operárias em serviço.':''):low?' · Reserva baixa.':'';
    const supplyTitle='Suprimentos · Entrada estimada '+formatSupplyRate(income)+'/min · Manutenção '+upkeepLabel+status;
    const stockAmount=value=>'<b style="--stock-chars:'+value.length+'">'+value+'</b>';
    const assignment=i=>' · Operárias atribuídas: '+miners[i];
    const stock=p.bank.map((value,index)=>index===1?'<div id="stockSupply" class="stock-item supply-stock'+(shortage?' supply-shortage':low?' supply-low':'')+
      '" title="'+supplyTitle+assignment(index)+'">'+gem(index,miners[index])+stockAmount(stockLabel(value))+
      '<small><span class="visually-hidden">Suprimentos</span><span class="supply-rate"'+(net>0?' data-surplus':'')+' style="--stock-chars:'+netLabel.length+'">'+netLabel+'</span></small></div>':
      '<div class="stock-item'+(index===2&&value<=0?' supply-shortage':'')+'" title="'+RES[index].name+' · Produção estimada '+formatSupplyRate(p.production.rates[index])+'/min'+assignment(index)+'">'+
      gem(index,miners[index])+stockAmount(stockLabel(value))+'<small>'+RES[index].short+'</small></div>').join('')+
      '<div class="stock-item'+(used+reserved>=cap?' pop-warning':'')+'" id="popStat" title="'+capTitle+'"><span class="gem population-gem" style="--gem:#f3c98d" aria-hidden="true"></span>'+
      stockAmount(used+'/'+cap)+'<small>População</small></div>';
    updateMarkup($('stock'),game.config.victory==='growth'?growthStock(p):stock);
    $('inspectorLabel').textContent=planet?'INTELIGÊNCIA PLANETÁRIA':targetMeteor?'AMEAÇA ORBITAL':
      ui.star?'RISCO ESTELAR':inspected?(inspected.structure?'CONSTRUÇÃO':'NAVE'):'SELEÇÃO';
    const scuttleCount=selectedScuttleTargets(entities).length;
    const scuttleButton=$('scuttleButton');
    scuttleButton.hidden=scuttleCount===0;
    scuttleButton.title=(scuttleCount>1?'Autodestruir '+number(scuttleCount)+' unidades':'Autodestruir')+shortcutHint('scuttle');
    updateWarpControl(planet||targetMeteor||ui.star||inspected?[]:entities);
    const selection=planet?planetPanel(planet,known(p.id,planet)):targetMeteor?meteorPanel(targetMeteor):
      ui.star?starPanel(ui.star):inspected?foreignEntityPanel(inspected,p.id):entitiesPanel(entities);
    const busy=updateSelection($('selectionInfo'),selection);
    if(busy) layoutSelectionGroup();
    const portrait=$('portrait');
    if(portrait) {
      const ctx=portrait.getContext('2d');ctx.imageSmoothingEnabled=false;
      if(known(p.id,planet)>=2) {
        ctx.clearRect(0,0,64,64);
        ctx.drawImage(planetSprite(planet,renderTime),0,0,64,64);
      } else if(busy) {
        ctx.strokeStyle='#617894';circle(ctx,32,32,17);ctx.stroke();
        ctx.fillStyle='#a4b7d2';ctx.font='15px monospace';ctx.fillText('?',28,37);
      }
    }
    const starIcon=$('stellarPortrait');
    if(starIcon&&ui.star) {
      const ctx=starIcon.getContext('2d');
      ctx.clearRect(0,0,64,64);ctx.imageSmoothingEnabled=false;
      ctx.drawImage(stellarSprite(ui.star),0,0,64,64);
    }
    if(busy) {
      for(const icon of $('selectionInfo').querySelectorAll('[data-research-icon]')) drawResearchIcon(icon);
      const meteorIcon=$('meteorPortrait');
      if(meteorIcon&&targetMeteor) {
        const ctx=meteorIcon.getContext('2d');ctx.imageSmoothingEnabled=false;
        ctx.drawImage(meteorSprite(targetMeteor),0,0,64,64);
      }
      for(const icon of $('selectionInfo').querySelectorAll('[data-unit-icon]')) {
        const unit=at(Number(icon.dataset.unitIcon));
        if(!unit) continue;
        const ctx=icon.getContext('2d');ctx.imageSmoothingEnabled=false;
        ctx.drawImage(shipSprite(faction(unit.owner).civ,unit.kind,unit.structure,unit.structure||unit.kind==='worker'?faction(unit.owner).color:null),0,0,icon.width,icon.height);
      }
    }
    let commands='';
    if(planet) commands=planetCommands(planet,entities);
    else if(targetMeteor) commands=meteorCommands(entities);
    else if(ui.star) commands='<div class="cmd-grid">'+
      (entities.some(entity=>UNIT[entity.kind]?.collector)?cmd('orbitStar','Orbitar estrela','Captar pulsos',{hot:true}):'')+
      cmd('planetBack','Voltar à seleção')+'</div>';
    else if(inspected) commands=foreignEntityCommands(inspected,entities);
    else if(ui.mode?.catalog) {
      const cards=BUILD_CATALOGS[ui.mode.catalog].map(key=>{
        const def=BUILD[key];
        const restricted=isHordeStationRestricted(key),stage=constructionStage(p.id,key);
        const note=restricted?'Uma por jogador na Horda':key==='post'?postOreCapacity(p)+' u brutas · '+EXTRACTION_PIPE_LIMIT+' tubos':key==='hangar'&&game.config.noHangars?'Teto populacional já liberado':key==='hangar'?'+'+hangarSlots(p)+' vagas para naves':def.role;
        return cmd('build:'+key,safe(def.shortName||def.name),
          p.stage<stage?'Requer estágio '+stage:'',{
            disabled:restricted||p.stage<stage||!hasCost(p,costFor(p,'build',key)),hot:key==='post'||key==='hangar',
            note,cost:costFor(p,"build",key),fullName:def.shortName?def.name:null});
      });
      commands='<div class="cmd-grid build-grid">'+cards.join('')+cmd('cancelMode','Voltar','Comandos da seleção')+'</div>';
    } else if(entities.length&&entities.every(e=>e.structure)) commands=facilityCommands(entities.filter(e=>e.structure&&e.kind===entities[0].kind));
    else if(entities.length&&game.config.victory!=='growth') commands=shipCommands(entities.filter(entity=>!entity.structure));
    const panel=$('commands'),focused=panel.contains(document.activeElement)?document.activeElement.dataset.cmd:null;
    const context=ui.selectionStamp+':'+(ui.mode?.catalog??'');
    if(ui.commandContext!==context) {
      ui.commandContext=context;ui.commandPreview=null;panel.scrollTop=0;commandPage=0;
    }
    ui.commandDefault=game.config.victory==='growth'&&!commands?
      ['ATRIBUTOS DA FROTA','','']:commandContext(planet,entities,targetMeteor,inspected);
    if(updateMarkup(panel,commands)) {
      layoutShipCommands();
      for(const icon of panel.querySelectorAll('[data-command-icon]')) drawCommandIcon(icon,p.civ);
      if(focused) [...panel.querySelectorAll('[data-cmd]')].find(button=>button.dataset.cmd===focused)?.focus({preventScroll:true});
    }
    paintCommandBrief();
  }
  const cheatButton=$('cheatResources');
  cheatButton.hidden=game.config.cheats!==true;
  cheatButton.disabled=Boolean(p.defeated||game.result);
  const stage=ROMAN_STAGES[p.stage-1]||p.stage,maxStage=ROMAN_STAGES[game.config.maxStage-1]||game.config.maxStage;
  $('stageNumber').textContent=stage;
  $('stageLimit').textContent='Limite '+maxStage;
  $('hudStage').title='Estágio tecnológico '+stage+' de '+maxStage;
  $('clock').textContent=clockLabel(game.time);
  $('clock').dateTime='PT'+Math.floor(game.time)+'S';
  refreshThreatAlerts();
  $('lanMatchStatus').hidden=!isLanGame();
  $('pause').disabled=isLanGame();
  $('pause').setAttribute('aria-label',ui.paused?'Retomar partida':'Pausar');
  $('pause').title=isLanGame()?'A partida LAN funciona em tempo real.':(ui.paused?'Retomar partida':'Pausar')+shortcutHint('pause');
  $('touchSelect').setAttribute('aria-pressed',String(ui.touchSelect));
  $('touchOrder').setAttribute('aria-pressed',String(ui.mode?.order==='context'));
  $('touchOrder').disabled=!entities.some(entity=>!entity.structure||canSetRally(entity));
  $('touchQueue').setAttribute('aria-pressed',String(ui.touchQueue));
  $('touchCancel').hidden=!(ui.mode||ui.touchSelect);
  $('pause').setAttribute('aria-pressed',String(ui.paused));
  $('mute').dataset.muted=String(!prefs.sound);
  $('mute').title=prefs.sound?'Silenciar':'Ativar som';
  $('mute').setAttribute('aria-label',prefs.sound?'Silenciar':'Ativar som');
  const galaxy=document.querySelector('[data-zoom="galaxy"]');
  galaxy.classList.toggle('active',view.mode==='galaxy');
  galaxy.setAttribute('aria-pressed',String(view.mode==='galaxy'));
  $('routes').classList.toggle('active',ui.routes);
  $('routes').setAttribute('aria-pressed',String(ui.routes));
  const count=game.players.filter(rival=>!rival.defeated&&opposed(p.id,rival.id)).length;
  const treaty=peaceRemaining();
  const treatyStatus=treaty===Infinity?'Tratado infinito':treaty>0?'Tratado '+clockLabel(treaty):'';
  const title=game.mission?.name||{conquest:'Conquista',domination:'Dominação por planetas',economy:'Supremacia econômica',science:'Supremacia científica',sandbox:'Partida livre'}[game.config.victory]||EXTRA_MODES.find(([id])=>id===game.config.victory)?.[1];
  const goal=game.mission?.goal||game.config.victory;
  if(goal==='growth') {
    const survivors=game.players.filter(player=>!player.defeated).length;
    const created=updateMarkup($('mission'),
      '<button id="growthSummary" type="button" aria-controls="growthDetails" aria-expanded="false">'+
      '<b>Crescimento</b><strong id="survivors"></strong>'+
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 6 6 6-6M6 12l6 6 6-6"/></svg></button>'+
      '<div id="growthDetails" hidden></div>');
    const button=$('growthSummary'),details=$('growthDetails');
    if(created) button.onclick=()=>{ui.growthDetails=!ui.growthDetails;refreshHud(true);};
    updateMarkup($('survivors'),'Sobreviventes '+survivors+'/'+game.players.length);
    button.setAttribute('aria-expanded',String(!!ui.growthDetails));
    button.title=ui.growthDetails?'Recolher detalhes':'Ver detalhes da partida';
    details.hidden=!ui.growthDetails;
    if(ui.growthDetails) updateMarkup(details,(p.defeated?'Espectador · ':'')+count+(count===1?' rival':' rivais')+'<br>'+
      (treatyStatus?treatyStatus+'<br>':'')+(p.tech.galactic_vision?'Frotas reveladas':game.config.growthRenew?'Planetas renováveis':'Planetas finitos')+growthRuleStatus());
    return;
  }
  if(goal==='domination') {
    const required=dominationRequired();
    updateMarkup($('mission'),'<div class="domination-heading"><b>'+safe(game.mission?.name||'Dominação')+'</b><span>Meta <b>'+
      number(required)+'</b><span class="visually-hidden"> '+(required===1?'planeta':'planetas')+'</span></span></div>'+
      compactScoreboard(p,'domination','planetas',required)+(treatyStatus?'<small>'+treatyStatus+'</small>':'')+
      '<span class="mission-scan-key">Em escaneamento</span>');
    return;
  }
  if(goal==='zones'||goal==='sudden'||goal==='suddenBase') {
    const zones=goal==='zones',required=zones?game.zones.length:0;
    const heading=zones?'<b>Zonas</b><span>Meta <b>'+required+'</b></span>':
      goal==='suddenBase'?'<b>Base súbita</b><span>⚑ '+number(at(p.initialBase)?.hp||0)+' HP</span>':
      '<b>Nave-mãe</b>'+(p.defeated?'<span>Nave-mãe perdida</span>':'');
    updateMarkup($('mission'),'<div class="domination-heading">'+heading+'</div>'+
      compactScoreboard(p,goal,zones?'zonas':goal==='suddenBase'?'bases':'naves-mãe',required)+(treatyStatus?'<small>'+treatyStatus+'</small>':''));
    return;
  }
  if(goal==='paint') {
    const cells=paintAvailable();
    const percent=score=>(Math.floor(score*10000/cells)/100).toLocaleString('pt-BR',{maximumFractionDigits:2})+'%';
    updateMarkup($('mission'),'<div class="domination-heading"><b>Pintura</b><span>Meta <b>'+
      modeSetting('paintGoal',game.config.paintGoal)+'%</b></span></div>'+
      compactScoreboard(p,goal,'do mapa pintado',null,percent));
    return;
  }
  if(goal==='timed') {
    const remaining=Math.max(0,Math.ceil(modeSetting('timeLimit',game.config.timeLimit)*60-game.time));
    const info='Pontuação: dano em combate, 1 ponto a cada 10 recursos entregues, 50 por pesquisa, 100 por estágio acima do I e 25 por planeta escaneado.';
    updateMarkup($('mission'),'<div class="domination-heading"><b>'+safe(game.mission?.name||'Limite de tempo')+
      '</b><span title="'+safe(info)+'">Restam <b>'+clockLabel(remaining)+'</b></span></div>'+
      timedScoreboard(p)+(treatyStatus?'<small>'+treatyStatus+'</small>':''));
    return;
  }
  if(goal==='horde') {
    const incoming=game.meteors.filter(alive).length;
    const commanders=game.players.filter(player=>player.human);
    const surviving=commanders.filter(player=>!player.defeated).length;
    let progress='Ondas '+game.hordeWave+'/'+hordeGoal();
    if(game.config.lan) {
      progress+='<br>Bases '+surviving+'/'+commanders.length;
      if(p.defeated&&surviving) progress+='<br>Sua base caiu';
    }
    if(incoming) progress+='<br>Meteoros '+number(incoming);
    if(game.hordeWave<hordeGoal()) progress+='<br>Próxima '+clockLabel(Math.max(0,Math.ceil(game.nextHorde-game.time)));
    updateMarkup($('mission'),'<b>'+safe(title)+'</b><br>'+progress+(treatyStatus?'<br>'+treatyStatus:''));
    return;
  }
  const science=goal==='science'?scienceStanding(p):null;
  const line=goal==='scan'?p.scanCount+'/3 escaneamentos':goal==='supply'?number(p.totalDelivered)+'/1.600 entregues':
    goal==='economy'?number(p.totalDelivered)+'/'+number(game.economicTarget)+' entregues':science?p.scanCount+'/'+science.scans+' planetas<br>'+science.completed+'/'+science.required+' pesquisas':
    goal==='sandbox'?'Explore e expanda sua rede.':count+' '+(count===1?'potência rival':'potências rivais');
  updateMarkup($('mission'),'<b>'+safe(title||'Objetivo')+'</b><br>'+line+
    (treatyStatus?'<br>'+treatyStatus:'')+(game.hazardUntil>game.time?'<br>'+safe(game.hazard):''));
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
    const priorities=resource==='auto'&&available.length>1?miningResourcePriorities(human().id,planet):[];
    for(const [index,unit] of available.entries()) {
      const order={type:'gather',planet:planet.id,resource,retarget:false};
      if(priorities.length) order.preferredResource=priorities[index%priorities.length];
      orderShip(unit,order,append);
    }
    if(available.length) toast((queued?'Extração adicionada à fila':available.length+' '+
      (available.length===1?'operária atribuída':'operárias atribuídas'))+' · '+planet.name+'.');
    if(available.length<workers.length) toast(available.length?'Algumas operárias estão com a fila cheia.':
      'A fila das operárias está cheia. Aguarde uma ordem terminar.','warn');
  } else if(bases.length) {
    for(const base of bases) orderRally(base,{type:'gather',planet:planet.id,resource,retarget:false});
    toast('Ponto de reunião definido · '+planet.name+'.');
  } else toast('Selecione operárias ou uma Estação de Comando.','warn');
  closeQuick();setMode(null);refreshHud(true);
}
function assignScan(planet,append=false) {
  if(!canSurveyPlanet(human().id,planet)) {
    toast(game.config.victory==='domination'?planet.name+' já está sob seu controle.':planet.name+' já foi escaneado por você.');
    return;
  }
  const units=surveyShips(planet);
  if(!units.length) {toast('Produza uma sonda ou uma nave científica.','warn');return;}
  const ready=units.filter(unit=>!surveyingPlanet(unit,planet));
  if(!ready.length) {toast('Escaneamento em andamento.');return;}
  for(const unit of ready) orderShip(unit,{type:'scan',planet:planet.id},append);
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
  positionQuick(menu,x,y);
}
function positionQuick(menu,x,y) {
  menu.hidden=false;
  menu.style.left=clamp(x,3,Math.max(3,worldWidth-menu.offsetWidth-4))+'px';
  menu.style.top=clamp(y,3,Math.max(3,worldHeight-menu.offsetHeight-4))+'px';
}
function openZoneSignals(zone,{x,y}) {
  ui.quick={zone:zone.id};
  const menu=$('quick'),active=ownMapSignal(human().id,'zone',zone.id);
  menu.innerHTML='<b>Zona '+(zone.id+1)+'</b><div class="zone-signal-actions">'+Object.entries(PLANET_SIGNALS)
    .map(([kind,{label}])=>'<button type="button" data-zone-signal="'+kind+'" aria-pressed="'+(active?.kind===kind)+'">'+
      '<canvas width="20" height="20" aria-hidden="true"></canvas>'+label+'</button>').join('')+'</div>';
  for(const button of menu.querySelectorAll('[data-zone-signal]')) {
    button.firstElementChild.getContext('2d').drawImage(planetSignalSprite(button.dataset.zoneSignal),0,0,20,20);
  }
  positionQuick(menu,x,y);
}
function closeQuick() {ui.quick=null;$('quick').hidden=true;}
$('quick').addEventListener('click',event=>{
  const signal=event.target.closest('[data-zone-signal]');
  if(signal&&ui.quick?.zone!==undefined) {
    submitLanAction({type:'zoneSignal',zone:ui.quick.zone,kind:signal.dataset.zoneSignal});
    closeQuick();
    return;
  }
  const button=event.target.closest('[data-resource]');
  if(!button||!ui.quick) return;
  const {planet,append,baseOnly}=ui.quick;
  const r=button.dataset.resource;
  assignGather(planetAt(planet),r==='auto'?r:Number(r),append||queueHeld(event),baseOnly);
});

function executeCommand(action,event) {
  const [type,argument]=action.split(':');
  const active=selectedEntities(), p=human();
  const append=queueHeld(event)||ui.touchQueue;
  const ships=active.filter(e=>!e.structure);
  const facilityKind=active.find(e=>e.structure)?.kind;
  const base=active.find(e=>e.structure&&e.kind===facilityKind&&e.build>=1);
  const planet=ui.planet===null?null:planetAt(ui.planet);
  switch(type) {
    case 'train': {
      const facilities=active.filter(entity=>entity.structure&&entity.kind===facilityKind&&entity.build>=1&&stationCanTrain(entity,argument));
      const ordered=facilities.length&&gameAction('produce',{facilities:facilities.map(entity=>entity.id),key:argument,fill:append},
        ()=>enqueueFleetProduction(facilities,argument,append));
      if(!ordered) toast('Produção indisponível.','warn');
      break;
    }
    case 'bombard':if(planet&&orderBombard(ships,planet,append)) ui.planet=null;break;
    case 'defense':
      if(base) gameAction('defense',{entity:base.id,option:argument},()=>configureDefense(p.id,base,argument));
      refreshHud(true);
      break;
    case 'openResearch':if(base) openResearch(base);break;
    case 'openMarket':if(base) showMarket(base.id);break;
    case 'orbitStar':if(ui.star) assignStellarOrbit(ui.star,append);break;
    case 'buildMenu':setMode({catalog:'civil'});break;
    case 'militaryBuildMenu':setMode({catalog:'military'});break;
    case 'build':setMode({build:argument},orderPrompt(argument==='wallgate'?'Escolha o centro de um trecho de muro':argument==='wall'?'Posicione um ponto do muro a até '+wallRange(p.id)+' u de outro ponto':argument==='bio'?'Escolha um encaixe da Estação de Comando':BUILD[argument].refines===undefined?'Posicione a construção':
      'Refinaria a até '+pipeRange(human().id)+' u de um Posto', '+ Fila para repetir')+(touchLayout.matches?'':' · '+queueName()+' repete'));break;
    case 'cancelMode':setMode(null);break;
    case 'doctrine': {
      const fleet=ships.filter(u=>UNIT[u.kind].attack);
      dialog('<section class="tactical-menu"><h2>Postura militar</h2><div id="postures">'+
        Object.entries(POSTURES).map(([key,[label,hint]])=>'<button data-posture="'+key+'" aria-pressed="'+fleet.every(u=>(u.posture||'standard')===key)+'" aria-description="'+safe(hint)+'">'+label+'</button>').join('')+
        '</div><div id="postureHint" role="status">Trocar de postura substitui as ordens atuais.</div></section>');
      const describe=event=>{
        const key=event.target.closest('button')?.dataset.posture;
        if(key) $('postureHint').textContent=POSTURES[key][1];
      };
      $('postures').onpointerover=describe;
      $('postures').onfocusin=describe;
      $('postures').onclick=event=>{
        const mode=event.target.closest('button')?.dataset.posture;
        if(!mode) return;
        $('modal').close();
        if(mode==='escort') setMode({order:'escort'},orderPrompt('Selecione a nave a proteger'));
        else sendDoctrine(mode);
      };
      break;
    }
    case 'circuit':
      setMode({order:'circuit',points:[]},orderPrompt('Marque de 2 a 12 pontos no mapa ou minimapa'));
      updateCircuitBar();break;
    case 'hold':for(const ship of ships) orderShip(ship,{type:'hold'},append);break;
    case 'formation': {
      const fleet=ships.filter(ship=>UNIT[ship.kind].attack);
      if(fleet.length<2||!Object.hasOwn(SHIP_FORMATIONS,argument)) break;
      const ids=fleet.map(ship=>ship.id);
      if(ui.fleetFormation===argument) {
        ui.fleetFormation=null;
        gameAction('releaseFormation',{ships:ids},()=>releaseFleetFormation(fleet));
        break;
      }
      ui.fleetFormation=argument;
      gameAction('formFleet',{ships:ids,formation:argument},
        ()=>formFleet(fleet,argument));
      break;
    }
    case 'releaseTow':
      for(const ship of ships.filter(ship=>ship.current?.type==='tow')) orderFleetMode(ship,'releaseTow');
      break;
    case 'followShip': {
      if(ships.some(ship=>ship.id===ui.followShip)) ui.followShip=null;
      else if(ships.length) {
        ui.followShip=ships[0].id;
        focusPoint(renderShipPose(ships[0]),true);
      }
      break;
    }
    case 'stop':for(const ship of ships) orderFleetMode(ship,'stop');setMode(null);break;
    case 'scan':if(planet) assignScan(planet,append);break;
    case 'planetSignal':if(planet&&isLanGame()) submitLanAction({type,planet:planet.id,kind:argument});break;
    case 'mine':{
      if(!planet) break;
      assignGather(planet,argument==='auto'?argument:Number(argument),append||(ui.quick?.planet===planet.id&&ui.quick.append));
      break;
    }
    case 'redirect':{
      const working=ships.filter(e=>e.kind==='worker'&&e.current?.type==='gather');
      const enable=!working.every(ship=>ship.current.retarget);
      for(const unit of working) orderFleetMode(unit,'redirect',enable);
      toast(working.length?(enable?'Redirecionamento após esgotamento ativado.':'Redirecionamento após esgotamento desativado.'):'Atribua primeiro uma rota de extração.');
      break;
    }
    case 'intercept':interceptMeteor(ships,at(ui.meteor),append);break;
    case 'attackStructure':case 'attackShip':orderAttack(ships,at(ui.inspectedEntity),append);break;
    case 'patrolOrbit':if(planet) openOrbitSettings(planet,append);break;
    case 'orbitStructure':{
      const entity=at(ui.inspectedEntity);
      if(entity?.structure) openOrbitSettings(entity,append);
      break;
    }
    case 'adjustOrbit': {
      const guard=ships.find(ship=>ship.kind!=='worker'&&ship.current?.type==='patrol'&&ship.current.star===undefined);
      const target=guard&&orbitalBody(guard.current);
      if(target) openOrbitSettings(target,append);
      break;
    }
    case 'planetBack':closeOrbitSettings();ui.planet=null;ui.meteor=null;ui.star=null;ui.inspectedEntity=null;ui.miniDirty=true;break;
    case 'relief':openRelief();break;
    case 'discard':{
      const loaded=ships.filter(ship=>ship.kind==='worker'&&ship.cargo>0);
      gameAction('discard',{ships:loaded.map(ship=>ship.id)},()=>discardCargo(loaded));
      break;
    }
    case 'warp':{
      const fleet=ships.filter(canWarp);
      if(!fleet.length) break;
      const active=!fleet.some(ship=>ship.autoWarp);
      for(const ship of fleet) orderFleetMode(ship,'warp',active);
      toast('Dobra automática '+(active?'ativada.':'desativada.'));
      break;
    }
    case 'explore':case 'autoScan':case 'autoPaint':{
      const scouts=ships.filter(ship=>UNIT[ship.kind].scan);
      if(!scouts.length||type==='autoPaint'&&game.config.victory!=='paint') break;
      const active=!scouts.every(scout=>scout.autoScout===type);
      for(const scout of scouts) {
        if(type!=='autoPaint'||!active||scout.autoScout!==type) orderFleetMode(scout,'scout',active?type:false,append);
      }
      if(type==='autoPaint') toast('Pintura automática '+(active?'ativada.':'desativada.'));
      else {
        const name=type==='explore'?'Exploração automática':'Escaneamento automático';
        toast(name+(active?' · ativado.':' · desativado.'));
      }
      break;
    }
    case 'autoRepairStructures':case 'autoRepairShips':{
      const workers=ships.filter(ship=>ship.kind==='worker');
      if(!workers.length) break;
      const mode=type==='autoRepairStructures'?'structures':'ships';
      const active=!workers.every(worker=>worker.autoRepair===mode);
      for(const worker of workers) orderFleetMode(worker,'repair',active?mode:false,append);
      toast('Reparo automático de '+(mode==='structures'?'construções':'naves')+(active?' ativado.':' desativado.'));
      break;
    }
    case 'cloak':{
      const {fleet,enable}=cloakSelection(ships);
      gameAction('fleetCloak',{ships:fleet.map(ship=>ship.id),value:enable},()=>setFleetCloak(fleet,enable));
      break;
    }
    case 'trade':case 'repair':case 'intel':case 'assimilate':case 'attackMove':case 'move':case 'rally':{
      const prompts={trade:'Escolha o Centro Comercial de origem',repair:'Escolha uma construção ou nave danificada',
        intel:'Selecione uma instalação inimiga',assimilate:'Selecione uma nave inimiga danificada',
        attackMove:'Indique o destino da ofensiva',move:'Indique o destino',rally:'Indique o destino ou planeta do ponto de reunião'};
      setMode({order:type},orderPrompt(prompts[type]));break;
    }
  }
  refreshHud(true);
}
$('commands').addEventListener('click',event=>{
  const button=event.target.closest('[data-cmd]');
  if(button) executeCommand(button.dataset.cmd,event);
});
$('scuttleButton').addEventListener('click',()=>scuttleSelection());
$('warpLimit').addEventListener('input',event=>updateWarpControlLabel(event.target.valueAsNumber));
$('warpLimit').addEventListener('change',event=>{
  const slider=event.target;
  const ships=selectedWarpShips(selectedEntities()).filter(canWarp);
  const sameCapacity=ships.every(ship=>warpCapacity(ship)===warpCapacity(ships[0]));
  applyWarpControl(sameCapacity&&slider.valueAsNumber===Number(slider.max)?'max':slider.valueAsNumber);
});
for(const button of $('warpControl').querySelectorAll('[data-warp-limit]')) {
  button.addEventListener('click',()=>applyWarpControl(button.dataset.warpLimit));
}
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
    setSelection([at(Number(chip.dataset.unit))],{append:queueHeld(event)});return;
  }
});
for(const element of [$('commands'),$('selectionInfo')]) element.addEventListener('pointerdown',()=>{ui.holdPanel=true;});
document.addEventListener('pointerup',()=>{ui.holdPanel=false;});
document.addEventListener('pointercancel',()=>{ui.holdPanel=false;});

function orderBombard(ships,w,append) {
  if(!w.integrity||!ships.length) return false;
  for(const s of ships) orderShip(s,{type:'bombard',planet:w.id,cycle:w.cycle||0},append);
  toast(w.name+' · Bombardeio '+(append?'na fila':'iniciado'));
  return true;
}
function growthReadings(s) {
  return '<div class="growth-line" title="'+safe(GROWTH_ROLES[s.kind])+'"><span>Dano '+number(UNIT[s.kind].attack*growthDamage(s)*(civBonus(faction(s.owner),1)?1.1:1))+
    '</span><span>Alcance '+number(combatRange(s))+'</span><span>Visão '+number(visionRadius(s))+'</span><span>Dobra '+formatWarpFactor(warpCapacity(s))+'</span></div>';
}
const growthSymbols={
  warp:'M2 7h7M1 12h10M2 17h7M9 3l8 9-8 9M15 3l8 9-8 9',
  critical:'M12 1L15 8L23 9L17 14L19 22L12 18L5 22L7 14L1 9L9 8Z',
  sight:'M1 12Q12-4 23 12Q12 28 1 12ZM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  regen:'M4 8a9 9 0 1 1-1 7M4 3v6h6m2-1v8m-4-4h8',
  rate:'M2 5h8l5 4-5 4H2l5-4zM9 17h9m-2-4 5 4-5 4',
  fleet:'M12 2l6 13-6-3-6 3zM5 12l-4 9 7-3m11-6 4 9-7-3',
  evolve:'M3 11l9-8 9 8M3 20l9-8 9 8',
  worlds:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M5 10C-9 24 33 5 19 7',
  range:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v6m0 10v6M1 12h6m10 0h6M11 12h2',
  clone:'M7 7V3h14v14h-4M3 7h14v14H3zM10 10v8m-4-4h8',
  boost:'M12 2l9 4v6q-1 6-9 10-8-4-9-10V6zM12 7v8m-4-4h8',
  hull:'M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10',
  shield:'M12 2l9 4v6q-1 6-9 10-8-4-9-10V6zM12 6v12',
  power:'M14 2L4 14h7l-1 8 10-13h-7z',
  drive:'M4 4l7 8-7 8m9-16 7 8-7 8',
  points:'M12 2l9 10h-5v9H8v-9H3z'
};
function growthIcon(key) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="'+growthSymbols[key]+'"/></svg>';
}
function toggleFleetStats(open) {
  const button=$('fleetStatsToggle');
  button.setAttribute('aria-expanded',String(open));
  button.title=(open?'Fechar':'Abrir')+' atributos acumulados da frota';
  button.setAttribute('aria-label',button.title);
  $('fleetStats').hidden=!open;
  if(open) renderFleetStats(human(),growthFleet(human().id));
}
$('fleetStatsToggle').onclick=()=>toggleFleetStats($('fleetStats').hidden);

const fleetDecimal=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1});
function renderFleetStats(p,fleet) {
  if(!fleet.length) return;
  const fmt=n=>fleetDecimal.format(n);
  const total=read=>fleet.reduce((n,u)=>n+read(u),0);
  const span=read=>{
    let min=Infinity,max=-Infinity;
    for(const u of fleet) {const n=read(u);min=Math.min(min,n);max=Math.max(max,n);}
    return fmt(min)===fmt(max)?fmt(min):fmt(min)+'–'+fmt(max);
  };
  const row=(key,label,value)=>'<div>'+growthIcon(key)+label+'<b>'+value+'</b></div>';
  const meter=(key,label)=>{
    const cap=total(u=>key==='hp'?u.maxHp:u.maxShield),current=total(u=>u[key]);
    return row(key==='hp'?'hull':'shield',label,number(current)+' / '+number(cap))+
      '<i style="--fill:'+100*current/cap+'%"></i>';
  };
  const dps=total(u=>growthReady(u)?growthDps(u)*(1+borgSupportBonus(u)):0);
  const shots=total(u=>growthReady(u)?growthFireRate(u)/UNIT[u.kind].fire:0);
  const regen=p.attributes.regen||0;
  updateMarkup($('fleetStats'),
    '<header>Atributos da frota <b>Nv. '+p.growthLevel+'</b></header>'+
    '<small>'+fleet.length+(fleet.length===1?' nave':' naves')+' · Frota inteira</small>'+
    '<section>'+row('power','Dano por segundo',fmt(dps))+
    row('critical','Acerto crítico',4*(p.attributes.critical||0)+'% ×2')+
    row('rate','Disparos por segundo',fmt(shots))+
    row('range','Alcance',span(combatRange))+
    '<small>DPS estimado com críticos, antes da defesa do alvo e sem dano em área.</small></section>'+
    '<section>'+meter('hp','Casco')+meter('shield','Escudo')+
    row('regen','Regen. de casco',fmt(1+.2*regen)+'%/s')+
    row('shield','Regen. de escudo',fmt(total(u=>(5+.015*u.maxShield)*(u.kind==='cruiser'?1.25:1)))+'/s')+
    '<small>Fora de combate · Casco após '+(15-regen)+' s e escudo após 5 s. O gás bloqueia o reparo.</small></section>'+
    '<section>'+row('sight','Visão',span(visionRadius))+
    row('drive','Impulso',span(unitSpeed)+' u/s')+
    row('warp','Dobra',p.attributes.warp?'Fator '+p.attributes.warp:'Inativa')+
    '<small>Intervalos indicam o menor e o maior valor entre as naves.</small></section>');
}
function growthStock(p) {
  const fleet=growthFleet(p.id);
  growthPanel(p,fleet);
  $('fleetStatsDock').hidden=!!p.defeated;
  if(!$('fleetStats').hidden) renderFleetStats(p,fleet);
  const level=p.growthLevel,cap=level===game.config.growthLimit,max=growthCost(level);
  const xp=cap?'Máximo':Number(p.growthXP.toFixed(1))+' / '+max+' XP';
  return '<div class="xpBand" title="+3% casco, +2,5% escudo e dano, +0,5% impulso, 1 ponto e 10% de reparo por nível, até 30% por evento de XP. Metade durante os 5 s após combate entre frotas."><div>Nível '+level+'<b>'+xp+'</b></div>'+
    '<progress aria-label="Experiência do jogador" max="'+max+'" value="'+(cap?max:p.growthXP)+'"></progress></div>'+
    '<span>'+growthIcon('fleet')+'<b>'+fleet.length+'/'+(game.config.growthFleet||'∞')+'</b><small>Naves</small></span>'+
    '<span class="growth-points" title="Pontos disponíveis para melhorias e replicação">'+growthIcon('points')+
    '<b>'+(p.attributePoints||0)+'</b><small>'+(p.attributePoints===1?'Ponto':'Pontos')+'</small></span>';
}
function growthPanel(p,fleet) {
  const panel=$('growthPanel'),points=p.attributePoints||0;
  updateMarkup($('growthBalance'),p.defeated?'':growthIcon('points')+number(points)+(points===1?' ponto':' pontos'));
  if(p.defeated) {
    updateMarkup(panel,'<section><strong>Espectador</strong><p>'+game.players.filter(q=>!q.defeated).map(q=>safe(q.name)+' · Nv. '+q.growthLevel).join(' &nbsp; / &nbsp; ')+'</p></section>');
    return;
  }
  const selected=fleet.filter(u=>ui.selected.has(u.id));
  const ordered=selected.concat(fleet.filter(u=>!ui.selected.has(u.id))).filter(growthReady);
  const action=(key,label,enabled,ids=[],hint='')=>
    '<button data-growth="'+key+'" data-ids="'+ids.join(',')+'" title="'+safe(hint)+' · Shift + clique para '+(key==='merge'?'fundir todos os pares desta classe':key==='clone'?'replicar até o limite':'aplicar o máximo de pontos')+'"'+(enabled?'':' disabled')+'>'+growthIcon(key==='merge'?'evolve':key)+label+'</button>';
  const order=['hull','shield','regen','power','critical','rate','range','sight','drive','warp'];
  const rows=order.map(key=>{
    const label=GROWTH_BOOSTS[key];
    const rank=p.attributes?.[key]||0;
    const [name,bonus]=label.split(' +');
    const hint=key==='warp'?'Velocidade de dobra +1 por nível · Ativação automática em trajetos longos quando supera o impulso':key==='critical'?'Acerto crítico · +4% de chance de dano dobrado por nível':key==='sight'?'Campo de visão +10% por nível · Revela uma área maior sem alterar o alcance das armas':key==='regen'?'Regeneração de HP após '+(15-rank)+' s sem disparar nem receber dano · '+((5+rank)/5).toLocaleString('pt-BR')+'% do casco máximo por segundo':
      key==='rate'?'Velocidade de ataque +10%':key==='drive'?'Impulso +15% · −10% por 1 s após cada disparo':key==='shield'?'Escudo +25% · Recupera 5 + 1,5% do máximo por segundo após 5 s sem combate':label;
    return action(key,'<span>'+name+'</span><b>'+rank+'/'+GROWTH_RANKS+'</b><small>+'+bonus+'</small>',points&&rank<GROWTH_RANKS,[],hint+' · 1 ponto para toda a frota');
  }).join('');
  const pairs=GROWTH_CLASSES.slice(0,-1).map((kind,i)=>{
    const list=ordered.filter(u=>u.kind===kind);
    if(!list.length) return '';
    const from=safe(unitName(p.civ,kind)),to=safe(unitName(p.civ,GROWTH_CLASSES[i+1]));
    return action('merge','<span>2 '+from+' → '+to+'</span>',list.length>=2,list.slice(0,2).map(u=>u.id),
      GROWTH_ROLES[kind]+' → '+GROWTH_ROLES[GROWTH_CLASSES[i+1]]+' · Encontro automático até 350 u e fusão em 2 s. Mova para cancelar. Disponíveis: '+list.length);
  }).join('');
  const cost=growthCloneCost(fleet.length),room=growthCanClone(p.id);
  const delay=ordered.length?growthCloneDelay(ordered[0]):0;
  const priorities=Object.entries(GROWTH_TARGETS).map(([key,label])=>
    '<option value="'+key+'"'+(key===p.growthTarget?' selected':'')+'>'+label+'</option>').join('');
  updateMarkup(panel,'<section>'+rows+'</section><div><select aria-label="Prioridade de alvos" title="Alvo automático da frota · Ordens manuais têm prioridade">'+priorities+'</select>'+
    action('clone',room?'Replicar · '+cost+' pt'+(delay?' · '+delay+'s':''):suddenTime()>=0?'Morte súbita':'Frota cheia',room&&ordered.length&&points>=cost,ordered.length?[ordered[0].id]:[],
      'Cria uma escolta · 1/2/3/4/5 pontos com 1/5/10/20/40 naves. Imediata fora de combate, 5 s em combate, 7 s no gás. '+GROWTH_ROLES.frigate)+
    pairs+'</div>');
}
$('growthPanel').addEventListener('change',event=>{
  if(event.target.tagName!=='SELECT') return;
  const action={choice:'priority',priority:event.target.value};
  gameAction('growth',action,()=>growthAction(human().id,action));
});
$('growthPanel').addEventListener('click',event=>{
  const button=event.target.closest('button'),panel=$('growthPanel');
  if(!button||button.disabled||game.config.victory!=='growth') return;
  const choice=button.dataset.growth,ships=button.dataset.ids?button.dataset.ids.split(',').map(Number):[];
  const action={choice,ships,bulk:event.shiftKey};
  gameAction('growth',action,()=>growthAction(human().id,action));
  refreshHud(true);
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
    panel.animate([{boxShadow:'inset 0 0 20px #88eaff66'},{boxShadow:'none'}],260);
});
function growthRuleStatus() {
  const {growthGas,growthEdges,growthSectors}=game.config;
  const lines=[];
  const reward=growthBounty(human());
  if(reward&&!human().defeated) lines.push('<b style="color:#ffcd76">Sua frota · '+human().growthStreak+' abates · +'+reward+'% XP para quem abater uma nave sua</b>');
  if(game.space?.helioNova) lines.push('<b style="color:#ff967f">Supernova de Hélio · Evacue em '+Math.max(0,Math.ceil(game.space.helioNova.end-game.time))+' s</b>');
  for(const [form,end] of Object.entries(human().bossBuffs||{})) if(end>game.time)
    lines.push(BOSS_BONUS[form]+' · '+Math.ceil(end-game.time)+' s');
  if(human().exoticUntil>game.time) lines.push('Exótico · Dano +25% · '+Math.ceil(human().exoticUntil-game.time)+' s');
  if(human().fleetCombatUntil>game.time) lines.push('Em combate · Reparo por nível 5% (máx. 15%)');
  if(human().traitPoints){
    const civ=human().civ;
    lines.push('Início · '+growthStartLabel(civ));
    const passive=['Escudo +10% · Visão +15%','Casco +11% · Dano +10%','Adaptação · Apoio · Pesadas −14% impulso · Reparo em combate · Abate +5%','Alcance +13% · Evasão 10% · Camuflagem','XP planetário +15%'][civ];
    if(passive) lines.push(passive);
  }else if(game.config.growthTraits) lines.push(['Escudo +15% · Visão +10%','Dano naval +15%','Reparo +0,5%/s · Abate +5%','Evasão 10% · Camuflagem','XP planetário +15%'][human().civ]);
  function phase(label,start) {
    const f=growthFront(start);
    if(!f.wave) return label+' em '+clockLabel(Math.ceil(f.left));
    return label+' '+f.wave+'/'+GROWTH_WAVES+(f.moving?' · avança ':' · pausa ')+clockLabel(Math.ceil(f.left));
  }
  if(growthGas) {
    const zone=gasZone(),inset=gasInset();
    const exposed=inset&&growthFleet(human().id).filter(u=>!insideGasZone(u,zone)).length;
    const status=suddenTime()>=0?'Morte súbita · Sem réplicas':growthFront(growthGasStart()).progress===1?'Gás · limite final':phase('Gás',growthGasStart());
    const damage=gasDamagePercent();
    const rate=damage?' · −'+damage.toLocaleString('pt-BR')+'% HP/s':'';
    lines.push(exposed?status:status+rate);
    if(exposed) lines.push('<b style="color:#ff967f">'+exposed+' em risco'+rate+'</b>');
    else if(zone.next) lines.push('Próxima zona · '+sectorName(zone.refuge));
    else if(inset) lines.push(zone.routed?'Refúgio · '+sectorName(zone.refuge):'Zona segura · '+Math.round(zone.side)+' u');
  }
  if(growthEdges&&growthFront(60).progress<1) lines.push(phase('Bordas',60));
  if(growthSectors) {
    const wave=sectorSweep();
    if(wave) lines.push('Setor '+wave.code+' · revelando '+clockLabel(Math.ceil((1-wave.progress)*SECTOR_SWEEP)));
    else if(game.time<SECTOR_INTERVAL*sectorCount()**2) lines.push('Próximo setor em '+clockLabel(Math.ceil(SECTOR_INTERVAL-game.time%SECTOR_INTERVAL)));
  }
  return lines.length?'<br>'+lines.join('<br>'):'';
}
