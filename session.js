function dialog(html) {
  $('modalContent').innerHTML='<div class="dialog-body">'+html+'</div>';
  if(!$('modal').open) $('modal').showModal();
  ui.keys.clear();
}
function showNoticeDialog(title,text) {
  dialog('<h2>'+safe(title)+'</h2><p>'+safe(text)+'</p>'+
    '<div class="cmd-grid"><button data-dialog="close">Fechar</button></div>');
}
function showMarket(id,message='') {
  const player=human(), center=at(id);
  if(!tradeCenter(center)||center.owner!==player.id) {
    showNoticeDialog('Centro Comercial','O câmbio exige um Centro Comercial próprio e operacional.');
    return;
  }
  const rows=MARKET_RESOURCES.map(resource=>{
    const buy=marketQuote(resource,true), sell=marketQuote(resource,false);
    const buttons=[['buy','Comprar',buy,player.bank[1]>=buy],['sell','Vender',sell,player.bank[resource]>=MARKET_LOT]];
    return '<div class="market-row"><div><strong>'+gem(resource)+safe(RES[resource].short)+'</strong><small>'+number(player.bank[resource])+' em estoque</small></div>'+
      buttons.map(([direction,label,price,enabled])=>'<button type="button" class="list-button" data-dialog="exchange" data-center="'+id+
        '" data-resource="'+resource+'" data-direction="'+direction+'" aria-label="'+label+' '+MARKET_LOT+' '+safe(RES[resource].name.toLowerCase())+
        ' por '+price+' suprimentos"'+(enabled?'':' disabled')+'>'+label+' '+MARKET_LOT+'<small>'+gem(1)+number(price)+' suprimentos</small></button>').join('')+'</div>';
  }).join('');
  dialog('<h2>Centro Comercial</h2><p>Compre ou venda em lotes de '+MARKET_LOT+'. Os preços variam a cada troca.</p>'+
    '<div class="market-balance">'+gem(1)+'<strong>'+number(player.bank[1])+'</strong> suprimentos disponíveis</div>'+
    '<div class="market-book">'+rows+'</div><p class="market-status" role="status">'+safe(message)+'</p>');
}
function gameMenu() {
  closeOrbitSettings();closeQuick();hideDrawer();
  if(isLanGame()) {
    dialog('<h2>Partida LAN</h2><p>Sala '+safe(lan.code)+' · '+clockLabel(game.time)+'</p><div class="cmd-grid">'+
      cmd('dialog:close','Voltar à partida')+cmd('dialog:leaveLan','Sair da partida')+cmd('dialog:guide','Controles')+'</div>');
    return;
  }
  dialog('<h2>Menu da partida</h2><p>Semente '+safe(game.config.seed)+' · '+clockLabel(game.time)+'</p><div class="cmd-grid">'+
    cmd('dialog:close','Retomar partida')+cmd('dialog:save','Salvar neste navegador')+
    cmd('dialog:export','Exportar salvamento','Arquivo JSON')+cmd('dialog:import','Importar salvamento','Arquivo JSON')+
    cmd('dialog:menu','Menu principal')+cmd('dialog:guide','Controles')+'</div>');
}
function revealResult() {
  ui.paused=true;
  if($('researchPanel').open) $('researchPanel').close();
  dialog('<h2>'+(game.result==='win'?'Vitória':'Derrota')+'</h2><p>'+clockLabel(game.time)+' de operação · '+
    number(human().totalDelivered)+' recursos entregues · '+human().scanCount+' planetas escaneados.</p>'+
    '<div class="cmd-grid">'+(isLanGame()?cmd('dialog:leaveLan','Sair da partida'):cmd('dialog:menu','Menu principal')+
      cmd('dialog:export','Exportar salvamento')+cmd('dialog:free','Continuar em modo livre'))+'</div>');
}
function snapshot() {
  game.cam={...view};
  game.savedRoutes=ui.routes;
  return JSON.stringify(game,(_,value)=>value instanceof Uint8Array?Array.from(value):value);
}
function validSnapshot(candidate) {
  if(!candidate||candidate.version!==SAVE_VERSION||!WORLD.some(item=>item[1]===candidate.size)||
    !candidate.config||!Number.isFinite(candidate.time)||!Number.isFinite(candidate.nextId)||
    !Array.isArray(candidate.players)||candidate.players.length>8||candidate.players.filter(p=>p.human).length!==1||
    !Array.isArray(candidate.units)||!Array.isArray(candidate.buildings)||!Array.isArray(candidate.planets)||candidate.planets.length>MAX_PLANETS||
    candidate.fogCells!==Math.ceil(candidate.size/FOG_SIZE)||!candidate.groups||!candidate.relations) return false;
  const ids=new Set(candidate.players.map(p=>p.id));
  if(ids.size!==candidate.players.length||candidate.players.some(p=>!CIVS[p.civ]||!p.tech||
    !Array.isArray(p.bank)||p.bank.length!==4||!p.bank.every(Number.isFinite)||!Array.isArray(p.knowledge)||p.knowledge.length!==candidate.planets.length||
    (p.supplyCoverage!==undefined&&(!Number.isFinite(p.supplyCoverage)||p.supplyCoverage<0||p.supplyCoverage>1))||
    !Array.isArray(p.explored)||p.explored.length!==candidate.fogCells*candidate.fogCells)) return false;
  const entityShape=e=>e&&ids.has(e.owner)&&Number.isFinite(e.x)&&Number.isFinite(e.y)&&Number.isFinite(e.hp)&&Array.isArray(e.queue);
  if(candidate.units.some(e=>!entityShape(e)||!UNIT[e.kind]||
    (e.stellarSlow!==undefined&&(!Number.isFinite(e.stellarSlow?.until)||
      !Number.isFinite(e.stellarSlow.factor)||e.stellarSlow.factor<=0||e.stellarSlow.factor>1)))||
    candidate.buildings.some(e=>!entityShape(e)||!BUILD[e.kind]||!e.structure)) return false;
  if(candidate.buildings.some(building=>building.ore!==undefined&&(
    building.kind!=='post'||!building.ore||typeof building.ore!=='object'||Array.isArray(building.ore)||
    Object.entries(building.ore).some(([resource,lots])=>![0,2,3].includes(Number(resource))||!Array.isArray(lots)||
      lots.some(lot=>!lot||!ids.has(lot.owner)||lot.resource!==Number(resource)||
        !Number.isFinite(lot.amount)||!Number.isFinite(lot.remaining)||lot.remaining<0||lot.remaining>lot.amount))))) return false;
  if(candidate.meteors!==undefined&&(!Array.isArray(candidate.meteors)||candidate.meteors.length>3||candidate.meteors.some(m=>
    !m?.meteor||!METEORS[m.type]||!Array.isArray(m.contacts)||
    ![m.id,m.x,m.y,m.hp,m.maxHp,m.r,m.speed,m.damage,m.angle,m.remaining].every(Number.isFinite)))) return false;
  if(candidate.stars!==undefined&&(!Array.isArray(candidate.stars)||candidate.stars.length>MAX_STELLAR_BODIES||
    candidate.stars.some((star,index)=>!star||star.id!==-1-index||!Number.isInteger(star.type)||!STELLAR_PROFILES[star.type]||
      star.r!==STELLAR_PROFILES[star.type].r||![star.x,star.y,star.seed,star.nextPulse].every(Number.isFinite)||
      star.x<0||star.y<0||star.x>candidate.size||star.y>candidate.size||
      star.pulseAt!==null&&!Number.isFinite(star.pulseAt)||
      !Array.isArray(star.pulseHits)||!star.pulseHits.every(Number.isInteger)))) return false;
  if(candidate.marketPrices!==undefined&&(!Array.isArray(candidate.marketPrices)||candidate.marketPrices.length!==4||
    MARKET_RESOURCES.some(resource=>!Number.isInteger(candidate.marketPrices[resource])||
      candidate.marketPrices[resource]<20||candidate.marketPrices[resource]>300))) return false;
  return candidate.planets.every((p,i)=>p&&p.id===i&&PLANETS[p.type]&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&
    Number.isFinite(p.r)&&Array.isArray(p.reserves)&&p.reserves.length===4);
}
function loadSnapshot(text) {
  try {
    const candidate=JSON.parse(text);
    if(!validSnapshot(candidate)) throw new Error('Formato inválido');
    const previous=game;
    try {
      game=candidate;
      initRuntime();rebuildSectors();updateVision();updateLogistics();
    } catch(error) {
      game=previous;
      if(game) {initRuntime();rebuildSectors();updateVision();updateLogistics();}
      throw error;
    }
    unlockAudio();
    openOperation(true);
    toast('Partida carregada.');
    if(population(human().id)>populationCapacity(human().id)) toast('Frota acima da capacidade · construa hangares para liberar a produção.','warn');
  } catch {
    showNoticeDialog('Salvamento incompatível','Escolha um arquivo JSON exportado pelo jogo.');
  }
}
$('gameMenu').addEventListener('click',gameMenu);
$('modal').addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(!button) return;
  const action=button.dataset.dialog||button.dataset.cmd?.split(':')[1];
  if(!action) return;
  switch(action) {
    case 'close': $('modal').close();break;
    case 'save': {
      const saved=storage.set(SAVE_KEY,snapshot());
      $('modal').close();
      toast(saved?'Partida salva neste navegador.':'Armazenamento indisponível. Use Exportar salvamento.',saved?'info':'warn');
      break;
    }
    case 'export':downloadBlob(snapshot(),'application/json','star-trek-empires-'+game.config.seed.replace(/[^a-zA-Z0-9_-]/g,'-')+'.json');break;
    case 'import':$('importSave').click();break;
    case 'leaveLan':leaveLan();break;
    case 'menu':
      game.cam={...view};game.savedRoutes=ui.routes;
      $('modal').close();showPage('home');break;
    case 'free':
      game.config.victory='sandbox';game.mission=null;game.result=null;ui.paused=false;$('modal').close();break;
    case 'guide':
      dialog('<h2>Controles da partida</h2><p>WASD / setas movem a câmera. Roda do mouse altera o zoom. Clique para selecionar, clique direito para ordenar e Shift para enfileirar.</p>'+
        '<p>Ctrl + 1–9 grava grupos acima do painel inferior. Espaço centraliza a base, I seleciona operárias ociosas, L mostra rotas, X cancela ordens e P pausa.</p>'+
        '<div class="cmd-grid"><button data-dialog="close">Retomar partida</button></div>');break;
    case 'mark':{
      const input=$('markerName');const name=input.value.trim();
      if(name) {
        game.markers.push({x:view.x,y:view.y,name:name.slice(0,36)});
        ui.miniDirty=true;
        $('modal').close();showRegistry();
      }
      break;
    }
    case 'transfer':{
      const to=faction(Number(button.dataset.owner));
      const item=$('transferItem');
      const amount=Number($('transferAmount').value);
      const resource=Number(item.value);
      if(!Number.isInteger(amount)||!gameAction('transfer',{to:to?.id,resource,quantity:amount},()=>transferResources(human(),to,resource,amount))) {
        $('transferHelp').textContent='Informe um valor inteiro disponível no seu estoque.';break;
      }
      showDiplomacy();break;
    }
    case 'funds':showTransfer(Number(button.dataset.owner));break;
    case 'exchange':{
      const id=Number(button.dataset.center),resource=Number(button.dataset.resource);
      const direction=button.dataset.direction;
      if(direction!=='buy'&&direction!=='sell') break;
      const done=gameAction('exchange',{entity:id,resource,buy:direction==='buy'},()=>marketExchange(human(),at(id),resource,direction==='buy'));
      showMarket(id,done?(isLanGame()?'Ordem de troca enviada.':direction==='buy'?'Compra concluída.':'Venda concluída.'):'A troca está indisponível. Confira o saldo e o Centro Comercial.');
      $('modalContent').querySelector('[data-direction="'+direction+'"][data-resource="'+resource+'"]:enabled')?.focus();
      refreshHud(true);
      break;
    }
    case 'relation':{
      const owner=Number(button.dataset.owner);
      if(game.config.locked||!game.config.diplomacy) break;
      const relation=button.dataset.relation;
      gameAction('relation',{to:owner,relation},()=>{
        game.relations[keyFor(human().id,owner)]=relation;
        runtime.layoutVersion++;updateVision();
      });
      showDiplomacy();break;
    }
    case 'coord':showCoordination(Number(button.dataset.owner));break;
    case 'order':{
      const owner=Number(button.dataset.owner),player=faction(owner);
      if(!player||!ally(human().id,owner)) break;
      const type=button.dataset.order;
      const label=button.textContent.trim();
      $('modal').close();
      if(type==='base'||type==='send') sendAllyOrder(owner,type,firstBase()||human(),label);
      else setMode({order:'ally',ally:{owner,type,label}},'Clique no mapa para indicar o '+(type==='attack'?'alvo inimigo':'destino')+' · Esc cancela');
      break;
    }
  }
});
$('modal').addEventListener('close',()=> {
  if(game&&!$('operation').hidden) $('world').focus({preventScroll:true});
});

function hideDrawer() {ui.drawer=null;$('drawer').hidden=true;}
function openDrawer(name,content) {
  ui.drawer=name;$('drawer').innerHTML=content;$('drawer').hidden=false;
}
function showRegistry() {
  const p=human();
  const planets=game.planets.filter(planet=>known(p.id,planet)>0);
  const rich=planets.filter(planet=>known(p.id,planet)>=3).sort((a,b)=>sum(b.reserves)-sum(a.reserves)).slice(0,4);
  const recent=planets.sort((a,b)=>dist(a,view)-dist(b,view)).slice(0,7);
  const discover=(list)=>list.map(planet=>'<button class="list-button" data-go-planet="'+planet.id+'">'+
    (known(p.id,planet)>=2?safe(planet.name):'Sinal desconhecido')+'<small>'+
    (known(p.id,planet)>=3?number(sum(planet.reserves))+' em reserva':known(p.id,planet)===2?PLANETS[planet.type].name:'Não identificado')+'</small></button>').join('');
  const markers=game.markers.map((item,i)=>'<button class="list-button" data-go-marker="'+i+'">'+safe(item.name)+' <small>'+
    number(item.x)+' / '+number(item.y)+'</small></button>').join('');
  const intel=Object.entries(p.intel).map(([owner,report])=>'<section class="dip-row"><strong>'+safe(faction(Number(owner)).name)+
    '</strong><span>Estágio '+report.stage+' · '+report.ships+' naves militares · '+clockLabel(report.time)+'</span><span>Pesquisas · '+
    (report.tech.map(t=>safe(TECH[t]?.name||t)).join(', ')||'—')+'</span><span>Instalações · '+(report.stations.map(safe).join(', ')||'—')+'</span></section>').join('');
  const scientific=p.reports.slice(-4).map(report=>'<div class="action-hint">'+safe(planetAt(report.planet).name)+' · '+safe(report.note)+'</div>').join('');
  openDrawer('registry','<b>Registro estelar</b><button class="list-button" data-new-marker>Nomear posição da câmera</button>'+
    (markers?'<b>Marcadores</b>'+markers:'')+(rich.length?'<b>Reservas mais ricas</b>'+discover(rich):'')+
    (recent.length?'<b>Sistemas próximos da câmera</b>'+discover(recent):'')+
    (scientific?'<b>Descobertas científicas</b>'+scientific:'')+(intel?'<b>Relatórios de espionagem</b>'+intel:'')+
    '<b>Ocorrências</b>'+game.logs.slice(-5).reverse().map(log=>'<div class="action-hint">'+clockLabel(log.time)+' · '+safe(log.message)+'</div>').join(''));
}
$('markers').addEventListener('click',()=>ui.drawer==='registry'?hideDrawer():showRegistry());
$('drawer').addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(!button) return;
  if(button.hasAttribute('data-new-marker')) {
    dialog('<h2>Nomear posição</h2><p>'+number(view.x)+' / '+number(view.y)+'</p><label for="markerName">Nome da região</label>'+
      '<input id="markerName" maxlength="36" autocomplete="off"><div class="cmd-grid"><button data-dialog="mark">Salvar marcador</button></div>');
    $('markerName').focus();
  }
  if(button.dataset.goPlanet!==undefined) {
    const planet=planetAt(Number(button.dataset.goPlanet));focusPoint(planet);keepSelectionFor(planet);hideDrawer();
  }
  if(button.dataset.goMarker!==undefined) {
    focusPoint(game.markers[Number(button.dataset.goMarker)]);hideDrawer();
  }
});
function showDiplomacy() {
  const p=human();
  const message=game.config.locked?'As relações estão bloqueadas nesta partida.':game.config.diplomacy?
    'Você pode declarar aliança, neutralidade ou hostilidade.':'Mudanças diplomáticas foram desativadas na configuração.';
  const players=game.players.filter(other=>other.id!==p.id).map(other=>{
    const relation=game.relations[keyFor(p.id,other.id)];
    const labels={ally:'Aliado',enemy:'Rival',neutral:'Neutro'};
    const status=other.defeated?'Derrotado':labels[relation];
    const changes=!game.config.locked&&game.config.diplomacy&&!other.defeated?
      Object.entries(labels).filter(([key])=>key!==relation).map(([key,label])=>
        '<button class="list-button" data-dialog="relation" data-owner="'+other.id+'" data-relation="'+key+'">'+label+'</button>').join(''):'';
    return '<div class="dip-row"><strong style="color:'+safe(other.color)+'">'+safe(other.name)+'</strong><span>'+status+'</span>'+changes+
      (relation==='ally'&&!other.defeated?(!isLanGame()||!other.human?'<button class="list-button" data-dialog="coord" data-owner="'+other.id+'">Comunicar</button>':'')+
      (game.config.commerce?'<button class="list-button" data-dialog="funds" data-owner="'+other.id+'">Enviar recursos</button>':''):'')+'</div>';
  }).join('');
  dialog('<h2>Diplomacia</h2><p>'+message+'</p>'+(players||'<p>Esta galáxia tem um único participante.</p>'));
}
function showCoordination(owner) {
  const other=faction(owner);
  const actions=[['attack','Ataque este inimigo'],['defend','Defenda esta posição'],['base','Proteja minha base'],
    ['reinforce','Envie reforços'],['send','Envie recursos'],['rally','Concentre suas forças aqui'],
    ['joint','Prepare um ataque conjunto'],['explore','Explore esta região']];
  dialog('<h2>Comunicação · '+safe(other.name)+'</h2><p>Depois de escolher uma ordem, indique a região ou o alvo no mapa.</p><div class="cmd-grid">'+
    actions.filter(([key])=>key!=='send'||game.config.commerce).map(([key,label])=>
      '<button data-dialog="order" data-owner="'+owner+'" data-order="'+key+'">'+label+'</button>').join('')+'</div>');
}
function sendAllyOrder(owner,type,point,label,target=null) {
  const player=faction(owner);
  if(!player||!ally(human().id,owner)) return false;
  if(isLanGame()) return submitLanAction({type:'coordinate',to:owner,order:type,point:{x:point.x,y:point.y},target:target?.id});
  player.standingOrders={id:game.time+game.nextId++,sender:human().id,type,x:point.x,y:point.y,target:target?.id,
    startAt:game.time+8,ends:game.time+63};
  notifyPlayer(human().id,player.name+' recebeu a ordem · '+label+'.');
  return true;
}
function showTransfer(owner) {
  dialog('<h2>Enviar recursos · '+safe(faction(owner).name)+'</h2>'+
    '<label for="transferItem">Recurso</label><select id="transferItem">'+selectOptions(RES.map((r,index)=>[index,r.name+' · '+number(human().bank[index])]),0)+'</select>'+
    '<label for="transferAmount">Quantidade</label><input id="transferAmount" type="number" min="1" value="100">'+
    '<p id="transferHelp"></p><div class="cmd-grid"><button data-dialog="transfer" data-owner="'+owner+'">Enviar</button></div>');
}
$('diplomacy').addEventListener('click',showDiplomacy);

function addNotice(notice,duration) {
  const panel=$('notices');
  panel.prepend(notice);
  while(panel.children.length>4) panel.lastElementChild.remove();
  setTimeout(()=>notice.remove(),duration);
}
function toast(text,type='info') {
  if($('operation').hidden) return;
  const notice=document.createElement('div');
  notice.className='notice'+(type==='warn'?' warn':'');notice.textContent=text;
  addNotice(notice,5200);
}
function showPlanetSignalNotice(signal) {
  const planet=planetAt(signal.planet);
  const sender=faction(signal.owner);
  const action=PLANET_SIGNALS[signal.kind];
  if(!planet||!sender||!action) return;
  const notice=document.createElement('button');
  notice.type='button';
  notice.className='notice planet-signal-notice';
  notice.dataset.planetSignal=signal.id;
  notice.style.setProperty('--signal-color',action.color);
  const icon=canvas(24);
  icon.setAttribute('aria-hidden','true');
  icon.getContext('2d').drawImage(planetSignalSprite(signal.kind),2,2);
  const copy=document.createElement('span'),name=document.createElement('strong'),order=document.createElement('small');
  name.textContent=planet.name;
  order.textContent=action.label+' · '+sender.name;
  copy.append(name,order);
  notice.append(icon,copy);
  notice.title='Centralizar em '+planet.name;
  notice.addEventListener('click',()=>{
    closeQuick();setMode(null);
    if(view.goal<zoomLevels.strategy) setViewMode('strategy');
    focusPoint(planet);
    if(known(human().id,planet)>0) keepSelectionFor(planet);
    $('world').focus({preventScroll:true});
    notice.remove();
  });
  addNotice(notice,9000);
}
let audioContext=null;
let lastCombatSound=-Infinity;
function unlockAudio() {
  if(!prefs.sound) return;
  const Ctx=window.AudioContext||window.webkitAudioContext;
  if(!Ctx) return;
  if(!audioContext) audioContext=new Ctx();
  if(audioContext.state!=='running'&&audioContext.state!=='closed') audioContext.resume().catch(()=>{});
}
document.addEventListener('pointerdown',()=>{if(!$('operation').hidden) unlockAudio();},{passive:true});
const SOUND_EFFECTS={
  info:{tones:[395,565]},
  warn:{tones:[265,185],wave:'triangle'},
  scan:{tones:[485,650,965]},
  contact:{tones:[330,493,659,990]},
  meteor:{tones:[670,510,370],spacing:.18,length:.29,sweep:.74,volume:.16},
  attack:{tones:[880,545,880,545],wave:'triangle',spacing:.11,length:.14,volume:.15}
};
function playSound(type) {
  if(!prefs.sound||!audioContext||audioContext.state!=='running') return false;
  const time=audioContext.currentTime;
  const {tones,wave='sine',spacing=.095,length=.18,sweep=1,volume=.055}=SOUND_EFFECTS[type]||SOUND_EFFECTS.info;
  for(const [i,pitch] of tones.entries()) {
    const oscillator=audioContext.createOscillator(), gain=audioContext.createGain();
    const start=time+i*spacing,stop=start+length+i*.013;
    oscillator.type=wave;
    oscillator.frequency.setValueAtTime(pitch,start);
    if(sweep!==1) oscillator.frequency.exponentialRampToValueAtTime(pitch*sweep,stop);
    gain.gain.setValueAtTime(.001,start);gain.gain.linearRampToValueAtTime(volume,start+.028);
    gain.gain.exponentialRampToValueAtTime(.001,stop);
    oscillator.connect(gain);gain.connect(audioContext.destination);
    oscillator.start(start);oscillator.stop(stop);
  }
  return true;
}
function playCombat(civ,kind) {
  if(!prefs.sound||!audioContext||audioContext.state!=='running'||$('operation').hidden) return;
  const start=audioContext.currentTime;
  if(start-lastCombatSound<.19) return;
  lastCombatSound=start;
  const duration=kind==='torpedo'?.21:.115;
  const oscillator=audioContext.createOscillator(),gain=audioContext.createGain();
  oscillator.type=['sine','triangle','sawtooth','sine','triangle'][civ];
  const pitch=[670,210,128,915,515][civ];
  oscillator.frequency.setValueAtTime(pitch,start);
  oscillator.frequency.exponentialRampToValueAtTime(pitch*[.87,.45,1.75,.67,.72][civ],start+duration);
  gain.gain.setValueAtTime(.017,start);
  gain.gain.exponentialRampToValueAtTime(.001,start+duration);
  oscillator.connect(gain);gain.connect(audioContext.destination);
  oscillator.start(start);oscillator.stop(start+duration);
}
let previousFrame=performance.now(), accumulator=0, hudElapsed=0;
function frame(now) {
  const elapsed=clamp((now-previousFrame)/1000,0,.088);
  previousFrame=now;renderTime+=elapsed;
  if(game&&!$('operation').hidden) {
    const networked=isLanGame();
    const running=!networked&&!ui.paused&&!$('modal').open&&!game.result;
    if(running) {
      accumulator+=elapsed*game.config.speed;
      while(accumulator>=SIMULATION_STEP) {tick(SIMULATION_STEP);accumulator-=SIMULATION_STEP;}
    }
    shipBlend=networked?clamp((now-lan.lastFrame)/105,0,1):running?accumulator/SIMULATION_STEP:1;
    updateCamera(elapsed);
    ui.waypoints=ui.waypoints.filter(waypoint=>renderTime-waypoint.time<.80);
    drawWorld();
    hudElapsed+=elapsed;
    if(hudElapsed>.20) {hudElapsed=0;refreshHud();if($('researchPanel').open) refreshResearch();}
  } else if(currentPage!=='home') {
    const staticReady=!prefs.motion&&landingBase&&landingW===$('galaxy').clientWidth&&landingH===$('galaxy').clientHeight;
    if(!staticReady) drawLanding();
  }
  requestAnimationFrame(frame);
}
showPage('home');
restoreLanInvite();
requestAnimationFrame(frame);
