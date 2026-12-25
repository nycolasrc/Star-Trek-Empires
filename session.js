function dialog(html) {
  $('modal').removeAttribute('aria-labelledby');
  $('modalContent').innerHTML='<div class="dialog-body">'+html+'</div>';
  if(!$('modal').open) $('modal').showModal();
  ui.keys.clear();
}
function showNoticeDialog(title,text) {
  dialog('<h2>'+safe(title)+'</h2><p>'+safe(text)+'</p>'+
    '<div class="cmd-grid"><button data-dialog="close">Fechar</button></div>');
}
const marketBook=()=> $('modal').open?$('modal').querySelector('[data-market]'):null;
function showMarket(id) {
  const player=human(), center=at(id);
  if(!tradeCenter(center)||center.owner!==player.id) {
    showNoticeDialog('Centro Comercial','O câmbio exige um Centro Comercial próprio e operacional.');
    return;
  }
  const rows=MARKET_RESOURCES.map(resource=>'<div class="market-row" data-market-resource="'+resource+'"><div><strong>'+gem(resource)+
    safe(RES[resource].short)+'</strong><small data-market-stock></small><small data-market-price></small></div>'+
    [['buy','Comprar'],['sell','Vender']].map(([direction,label])=>'<button type="button" class="list-button" data-dialog="exchange" data-center="'+id+
      '" data-resource="'+resource+'" data-direction="'+direction+'">'+label+' '+MARKET_LOT+'<small>'+gem(1)+'<span></span></small></button>').join('')+'</div>').join('');
  dialog('<h2>Centro Comercial</h2><p>A cotação é compartilhada por todas as civilizações. Compras aumentam o preço e vendas reduzem, em lotes de '+MARKET_LOT+'.</p>'+
    '<div class="market-balance">'+gem(1)+'<strong></strong> suprimentos disponíveis</div>'+
    '<div class="market-book" data-market="'+id+'">'+rows+'</div><p class="market-status" role="status"></p>');
  refreshMarket();
}
function refreshMarket(message) {
  const book=marketBook();
  if(!book) return;
  const player=human(),center=at(Number(book.dataset.market));
  if(!tradeCenter(center)||center.owner!==player.id) {
    showNoticeDialog('Centro Comercial','O câmbio exige um Centro Comercial próprio e operacional.');return;
  }
  const content=$('modalContent');
  content.querySelector('.market-balance strong').textContent=stockLabel(player.bank[1]);
  for(const row of book.children) {
    const resource=Number(row.dataset.marketResource);
    row.querySelector('[data-market-stock]').textContent=stockLabel(player.bank[resource])+' em estoque';
    row.querySelector('[data-market-price]').textContent='Cotação base '+number(game.marketPrices[resource]);
    for(const button of row.querySelectorAll('button')) {
      const buy=button.dataset.direction==='buy',price=marketQuote(resource,buy,player);
      button.disabled=buy?player.bank[1]<price:player.bank[resource]<MARKET_LOT;
      button.querySelector('small span').textContent=number(price)+' suprimentos';
      button.setAttribute('aria-label',(buy?'Comprar ':'Vender ')+MARKET_LOT+' '+RES[resource].name.toLowerCase()+' por '+price+' suprimentos');
    }
  }
  if(message!==undefined) content.querySelector('.market-status').textContent=message;
}
function restartPrompt(change) {
  const networked=isLanGame();
  if(networked&&!lan.canSave) return;
  const me=human();
  const choices=CIVS.map((c,i)=>[i,c.name]).filter(([i])=>i!==me.civ);
  const field=change?'<label class="restart-civ">Nova civilização<select id="restartCiv">'+selectOptions(choices,choices[0][0])+'</select></label>':'';
  dialog('<section class="match-menu"><header class="match-menu-heading"><h2 id="restartHeading">Reiniciar partida?</h2>'+
    '<p>Mapa, regras e adversários serão mantidos.</p></header><div class="match-menu-actions">'+field+
    '<p>'+(networked?'Todos voltarão ao início. O salvamento da sala será substituído.':'O progresso não salvo será perdido.')+'</p>'+
    '<div class="match-menu-navigation cmd-grid">'+cmd('dialog:backMatch','Cancelar')+
    cmd('dialog:confirmRestart',networked?'Reiniciar para todos':'Reiniciar')+'</div></div></section>');
  $('modal').setAttribute('aria-labelledby','restartHeading');
  ($('restartCiv')||$('modal').querySelector('[data-cmd="dialog:backMatch"]')).focus();
}
async function restartMatch(button) {
  const me=human(),civ=$('restartCiv')?Number($('restartCiv').value):me.civ;
  if(!Number.isInteger(civ)||!CIVS[civ]) return;
  if(isLanGame()) {
    if(!lan.canSave||button.disabled) return;
    button.disabled=true;
    try {await lanRequest('restart',{epoch:lan.epoch,civ});}
    catch(error) {if(button.isConnected) showNoticeDialog('Não foi possível reiniciar',error.message);}
    return;
  }
  const previous=game,oldRuntime=runtime;
  try {
    createGame({...previous.config},restartRoster(previous,me.id,civ),previous.mission);
    if(previous.setup){
      game.setup=previous.setup;
      if(civ!==me.civ) game.setup.slots[me.id].civ=civ;
    }
    accumulator=0;
    openOperation(false);
  } catch(error) {
    game=previous;runtime=oldRuntime;
    showNoticeDialog('Não foi possível reiniciar',error.message);
  }
}
function returnToSetup(){
  if(isLanGame()||game.mission) return;
  game.cam={...view};game.savedRoutes=ui.routes;
  const setup=game.setup;
  lobby={...DEFAULTS,...(setup?.options||game.config),seed:game.config.seed};
  slots=defaultSlots();
  if(Array.isArray(setup?.slots)&&setup.slots.length===slots.length){
    slots=slots.map((slot,id)=>({...slot,...setup.slots[id],id}));
  }else{
    // Older saves only contain the players that took part.
    for(const slot of slots) slot.control='closed';
    for(const p of game.players){
      const slot=slots[p.id];
      if(!slot) continue;
      const color=slots.find(row=>row.colorId===COLORS.indexOf(p.color)+1);
      if(color) [slot.colorId,color.colorId]=[color.colorId,slot.colorId];
      Object.assign(slot,{name:p.name,civ:p.civ,team:p.team,difficulty:p.difficulty,control:p.human?'human':'ai'});
    }
  }
  $('modal').close();
  showPage('lobby');
}
function gameMenu() {
  closeOrbitSettings();closeQuick();hideDrawer();
  const networked=isLanGame();
  const identity=networked?'Sala <b>'+safe(lan.code)+'</b>':'Semente <b>'+safe(game.config.seed)+'</b>';
  const restarts=networked&&!lan.canSave?'':'<div class="match-menu-navigation match-restart cmd-grid">'+
    cmd('dialog:restart','Reiniciar')+cmd('dialog:restartCiv','Reiniciar com outra civilização')+'</div>';
  const saves=networked?'':'<div class="match-menu-files cmd-grid">'+cmd('dialog:save','Salvar neste navegador')+
    cmd('dialog:export','Exportar salvamento','Arquivo JSON')+cmd('dialog:import','Importar salvamento','Arquivo JSON')+'</div>';
  const setup=networked||game.mission?'':'<div class="cmd-grid" style="grid-template-columns:1fr">'+
    cmd('dialog:setup','Voltar às configurações da partida')+'</div>';
  const navigation=networked?cmd('dialog:leaveLan','Sair da partida'):cmd('dialog:menu','Menu principal');
  dialog('<section class="match-menu"><header class="match-menu-heading"><h2 id="matchMenuHeading">'+
    (networked?'Partida LAN':'Menu da partida')+'</h2><p><span>'+identity+'</span><time datetime="PT'+Math.floor(game.time)+'S" title="Tempo de partida">'+
    clockLabel(game.time)+'</time></p></header><div class="match-menu-actions">'+
    '<div class="match-menu-resume cmd-grid">'+cmd('dialog:close',networked?'Voltar à partida':'Retomar partida')+'</div>'+restarts+setup+saves+
    '<div class="match-menu-navigation cmd-grid">'+navigation+cmd('dialog:guide','Controles')+'</div></div></section>');
  $('modal').setAttribute('aria-labelledby','matchMenuHeading');
}
const resultTabs = {
  economy:'Economia', military:'Militar', research:'Pesquisa', stages:'Estágios', exploration:'Exploração'
};
function resultMetrics(metrics) {
  return '<dl class="result-metrics">'+metrics.map(([label,value])=>
    '<div><dt>'+safe(label)+'</dt><dd>'+safe(value)+'</dd></div>').join('')+'</dl>';
}
function resultTabContent(tab,player) {
  const stats=player.battle??newBattleStats(player);
  if(game.config.victory==='growth') {
    if(tab==='economy') return resultMetrics([['Nível',player.growthLevel],['XP recebido',number(player.totalXP||0)],
      ['Planetas destruídos',player.worldKills||0],['Sobrevivência',clockLabel(player.eliminatedAt??game.time)],
      ['Caixas coletadas',player.crates||0],['Pontos disponíveis',player.attributePoints]]);
    if(tab==='military') return resultMetrics([['Dano causado',number(player.combatScore||0)],['Abates',stats.shipsDestroyed],
      ['Naves perdidas',stats.shipsLost],['Críticos',player.criticals||0],['Meteoros',player.meteorKills||0],['Chefes',player.bossKills||0]]);
    return resultMetrics(Object.entries(GROWTH_BOOSTS).map(([key,label])=>[label.split(' +')[0],(player.attributes[key]||0)+'/10']));
  }
  const research=Object.values(player.tech).filter(Boolean).length;
  if(tab==='economy') return resultMetrics([['Total entregue',number(player.totalDelivered)],
    ...RES.map((resource,index)=>[resource.name+' em estoque',stockLabel(player.bank[index])])])+
    '<h3 class="result-section-title">Entregas registradas por recurso</h3>'+
    resultMetrics(RES.map((resource,index)=>[resource.name,number(stats.delivered[index])]));
  if(tab==='military') return resultMetrics([
    ['Dano causado',number(player.combatScore||0)],['Naves produzidas',number(stats.shipsBuilt)],
    ['Naves rivais destruídas',number(stats.shipsDestroyed)],['Naves perdidas',number(stats.shipsLost)],
    ['Instalações construídas',number(stats.structuresBuilt)],['Instalações rivais destruídas',number(stats.structuresDestroyed)]
  ]);
  if(tab==='research') {
    const completed=Object.keys(player.tech).filter(key=>player.tech[key]&&TECH[key]);
    return resultMetrics([['Pesquisas concluídas na partida',number(Math.max(0,research-stats.startResearch))],
      ['Pesquisas iniciais',number(stats.startResearch)],['Total disponível na partida',number(scienceStanding(player).required)]])+
      (completed.length?'<details class="result-research"><summary>Tecnologias concluídas</summary><ul>'+
        completed.map(key=>'<li>'+safe(TECH[key].name)+'</li>').join('')+'</ul></details>':'');
  }
  if(tab==='stages') return '<ol class="result-timeline">'+ROMAN_STAGES.slice(0,game.config.maxStage).map((label,index)=>{
    const stage=index+1,entry=stats.stages.find(item=>item.stage===stage);
    const status=entry?(entry.time===0?'Início da partida':clockLabel(entry.time)):
      stage<=player.stage?'Sem horário registrado':'Não alcançado';
    return '<li><span>Estágio '+label+'</span><b>'+status+'</b></li>';
  }).join('')+'</ol>';
  return resultMetrics([['Planetas descobertos',number(player.knowledge.filter(level=>level>0).length)],
    ['Planetas escaneados na partida',number(player.scanCount)],
    ...(game.config.victory==='paint'?[['Área pintada pela equipe',
      (100*(modeStandings('paint').find(team=>team.owner===teamOwner(player))?.score??0)/paintGridSize(game.size)**2)
        .toLocaleString('pt-BR',{maximumFractionDigits:2})+'%']]:[])]);
}
function showResultTab(tab) {
  if(!Object.hasOwn(resultTabs,tab)) return;
  const panel=$('resultStats');
  if(!panel) return;
  for(const button of $('modalContent').querySelectorAll('[data-result-tab]')) {
    const selected=button.dataset.resultTab===tab;
    button.setAttribute('aria-selected',String(selected));
    button.tabIndex=selected?0:-1;
  }
  panel.setAttribute('aria-labelledby','result-tab-'+tab);
  panel.innerHTML=resultTabContent(tab,human());
}
function revealResult() {
  ui.paused=true;
  if($('researchPanel').open) $('researchPanel').close();
  const conqueror=faction(game.dominationWinner);
  let reason='';
  if(game.config.victory==='domination'&&conqueror) {
    const {hasAllies,total}=dominationStanding(conqueror.id);
    reason='<p>'+(hasAllies?'A equipe de ':'')+safe(conqueror.name)+' dominou '+number(total)+' de '+number(game.planetCount??game.planets.length)+' planetas.</p>';
  }
  if(game.config.victory==='timed'&&game.time>=modeSetting('timeLimit',game.config.timeLimit)*60) {
    const leaders=modeStandings('timed').filter(team=>team.active);
    if(leaders.length) reason='<p>Maior pontuação ao fim do tempo: '+number(leaders[0].score)+' pontos.</p>';
  } else if(game.config.victory==='horde') {
    reason=game.result==='win'?'<p>'+(isLanGame()?'O grupo sobreviveu':'Você sobreviveu')+
      (hordeGoal()===1?' à única horda.':' às '+hordeGoal()+' hordas.')+'</p>':
      '<p>'+(isLanGame()?'Todas as Estações de Comando dos jogadores foram perdidas.':'Sua Estação de Comando foi destruída.')+'</p>';
  } else if(game.config.victory==='paint') {
    const leader=modeStandings('paint').find(team=>team.active);
    if(leader&&leader.score>=paintRequired()) {
      const coverage=(leader.score*100/paintGridSize(game.size)**2).toLocaleString('pt-BR',{maximumFractionDigits:1});
      reason='<p>A equipe vencedora pintou '+coverage+'% do mapa.</p>';
    }
  }
  const growth=game.config.victory==='growth';
  const winners=game.growthWinners||game.lanWinners;
  if(growth&&winners?.length) reason='<p>Vitória de '+winners.map(id=>safe(faction(id).name)).join(', ')+'</p>';
  const tabs=Object.entries(growth?{economy:'Evolução',military:'Combate',research:'Atributos'}:resultTabs).map(([key,label])=>'<button type="button" role="tab" id="result-tab-'+key+
    '" data-result-tab="'+key+'" aria-controls="resultStats">'+label+'</button>').join('');
  const actions=isLanGame()?cmd('dialog:leaveLan','Sair da partida'):cmd('dialog:menu','Menu principal')+
    cmd('dialog:export','Exportar salvamento')+(growth?(human().defeated&&!winners?cmd('dialog:watch','Assistir à partida'):''):cmd('dialog:free','Continuar em modo livre'));
  dialog('<section class="battle-result '+(game.result==='win'?'result-win':'result-defeat')+'"><header class="result-heading">'+
    '<div class="result-operation">Relatório da operação · '+clockLabel(game.time)+'</div>'+
    '<h2 id="resultHeading">'+(game.result==='win'?'Vitória':'Derrota')+'</h2>'+reason+'</header>'+
    '<nav class="result-tabs" role="tablist" aria-label="Estatísticas da partida">'+tabs+'</nav>'+
    '<div id="resultStats" class="result-stats" role="tabpanel" tabindex="0"></div>'+
    '<div class="result-actions cmd-grid">'+actions+
    '<button type="button" data-dialog="resultSound">'+(prefs.sound?'Silenciar':'Ativar som')+'</button></div></section>');
  $('modal').setAttribute('aria-labelledby','resultHeading');
  showResultTab('economy');
  playResultMusic();
}
let hasIndexedSave=false;
function savedGameAvailable() {
  return hasIndexedSave||Boolean(storage.get(SAVE_KEY));
}
function openSaveDatabase() {
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('star-trek-empires-saves',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('games');
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
    request.onblocked=()=>reject(new Error('Salvamentos ocupados em outra aba.'));
  });
}
async function accessBrowserSave(mode,operation) {
  const db=await openSaveDatabase();
  try {
    return await new Promise((resolve,reject)=>{
      const transaction=db.transaction('games',mode);
      const request=operation(transaction.objectStore('games'));
      transaction.oncomplete=()=>resolve(request.result);
      transaction.onabort=()=>reject(transaction.error||request.error);
    });
  } finally {db.close();}
}
function checkedSave(text) {
  try {
    const candidate=JSON.parse(text);
    decodeSaveFog(candidate);
    if(validSnapshot(candidate)) return {text,revision:Number(candidate.savedAt)||0};
  } catch {}
}
async function readBrowserSave() {
  const copies=[storage.get(SAVE_KEY)];
  try {
    copies.unshift(await accessBrowserSave('readonly',games=>games.get(SAVE_KEY)));
  } catch {}
  try {copies.push(await accessBrowserSave('readonly',games=>games.get(SAVE_KEY+'-backup')));} catch {}
  return copies.map(checkedSave).filter(Boolean).sort((a,b)=>b.revision-a.revision)[0]?.text;
}
async function writeBrowserSave(saved) {
  if(!checkedSave(saved)) return false;
  try {
    const previous=await accessBrowserSave('readonly',games=>games.get(SAVE_KEY));
    await accessBrowserSave('readwrite',games=>{
      if(checkedSave(previous)) games.put(previous,SAVE_KEY+'-backup');
      return games.put(saved,SAVE_KEY);
    });
    hasIndexedSave=true;
    return true;
  } catch {
    return storage.set(SAVE_KEY,saved);
  }
}
function packSaveFog(cells) {
  const bytes=new Uint8Array(Math.ceil(cells.length/8));
  for(let i=0;i<cells.length;i++) if(cells[i]) bytes[i>>3]|=1<<(i%8);
  let binary='';
  for(let i=0;i<bytes.length;i+=8192) binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(binary);
}
const autoTimes=new WeakMap();
let autoBusy=false;
async function checkAutosave() {
  if(!game||isLanGame()||!prefs.autosave||game.result||autoBusy||$('operation').hidden) return;
  const match=game;
  const next=autoTimes.get(match)??(match.time+300);
  if(!autoTimes.has(match)) autoTimes.set(match,next);
  if(match.time<next) return;
  autoTimes.set(match,match.time+300);
  autoBusy=true;
  try {
    const record={when:Date.now(),time:match.time,version:CLIENT_VERSION,name:human().name,data:await backgroundSnapshot()};
    await accessBrowserSave('readwrite',games=>{
      const request=games.get('auto-next');
      request.onsuccess=()=>{
        const index=request.result??0;
        games.put(record,'auto-'+index);
        games.put((index+1)%3,'auto-next');
      };
      return request;
    });
    if(game===match) toast('Recuperação automática salva.');
  } catch {
    autoTimes.set(match,match.time+60);
    if(game===match) toast('Falha ao salvar automaticamente. Exporte a partida.','warn');
  } finally {autoBusy=false;}
}
async function listRecoveries() {
  const panel=$('recoveries');
  try {
    const records=await Promise.all([0,1,2].map(i=>accessBrowserSave('readonly',games=>games.get('auto-'+i))));
    panel.textContent='';
    for(const item of records.filter(item=>item&&checkedSave(item.data)).sort((a,b)=>b.when-a.when)) {
      const button=document.createElement('button');
      button.className='list-button';
      button.textContent=item.name+' · '+clockLabel(item.time)+' · v'+item.version+' · '+new Date(item.when).toLocaleString('pt-BR');
      button.onclick=()=>loadSnapshot(item.data);
      panel.append(button);
    }
    if(!panel.children.length) panel.textContent='Nenhuma cópia automática neste dispositivo.';
  } catch {panel.textContent='Armazenamento indisponível.';}
}
function encodeMatch(match,compact) {
  return JSON.stringify(match,(_,value)=>value instanceof Uint8Array?
    (compact?{fogBits:packSaveFog(value)}:Array.from(value)):value);
}
async function backgroundSnapshot() {
  const match=game;
  prepareSnapshot();
  const state=runtime;
  let worker,url;
  try {
    const source=[packSaveFog.toString(),encodeMatch.toString(),
      'onmessage=event=>postMessage(encodeMatch(event.data,true));'].join('\n');
    url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
    worker=new Worker(url);
    state.saveMode='Processando';
    // Structured clone preserves the live fog buffers while the match continues.
    const data=await new Promise((resolve,reject)=>{
      worker.onmessage=event=>resolve(event.data);
      worker.onmessageerror=worker.onerror=reject;
      worker.postMessage(match);
    });
    state.saveMode='Worker';
    return data;
  } catch {
    state.saveMode='Local';
    return encodeMatch(match,true);
  } finally {
    worker?.terminate();
    if(url) URL.revokeObjectURL(url);
  }
}
function snapshot({compact=false}={}) {
  prepareSnapshot();
  return encodeMatch(game,compact);
}
function prepareSnapshot() {
  game.savedAt=Math.max(Date.now(),(Number(game.savedAt)||0)+1);
  flushWarpDiscovery();
  game.clientVersion=CLIENT_VERSION;
  game.cam={...view};
  game.savedRoutes=ui.routes;
}
function decodeSaveFog(candidate) {
  if(!Array.isArray(candidate?.players)||candidate.players.length>8||
    !WORLD.some(item=>item[1]===candidate.size)||candidate.fogCells!==Math.ceil(candidate.size/FOG_SIZE)) return;
  const size=candidate.fogCells**2;
  const length=Math.ceil(size/8);
  for(const player of candidate.players) {
    const encoded=player?.explored?.fogBits;
    if(typeof encoded!=='string') continue;
    if(encoded.length!==4*Math.ceil(length/3)||atob(encoded).length!==length) throw Error('Névoa inválida');
    player.explored=unpackLanFog(encoded,size);
  }
}
function validSnapshot(candidate) {
  if(!candidate||candidate.version!==SAVE_VERSION||!WORLD.some(item=>item[1]===candidate.size)||
    !candidate.config||!Number.isFinite(candidate.time)||!Number.isFinite(candidate.nextId)||
    !Array.isArray(candidate.players)||candidate.players.length>8||candidate.players.filter(p=>p.human).length!==1||
    !Array.isArray(candidate.units)||!Array.isArray(candidate.buildings)||!Array.isArray(candidate.planets)||candidate.planets.length>MAX_PLANETS||
    candidate.fogCells!==Math.ceil(candidate.size/FOG_SIZE)||!candidate.groups||!candidate.relations) return false;
  for(const {relief:job} of candidate.players) if(job) {
    const validWorld=id=>Number.isInteger(id)&&id>=0&&id<candidate.planets.length;
    if(!validWorld(job.from)||(job.to!==null&&(!validWorld(job.to)||job.to===job.from))||
      ![job.give,job.receive].every(i=>Number.isInteger(i)&&RES[i])||job.give===job.receive||
      ![job.ends,job.cost,job.reward,job.distance].every(n=>Number.isFinite(n)&&n>=0)) return false;
  }
  const ids=new Set(candidate.players.map(p=>p.id));
  if(ids.size!==candidate.players.length||candidate.players.some(p=>!CIVS[p.civ]||!p.tech||
    !Array.isArray(p.bank)||p.bank.length!==4||!p.bank.every(Number.isFinite)||!Array.isArray(p.knowledge)||p.knowledge.length!==candidate.planets.length||
    (p.supplyCoverage!==undefined&&(!Number.isFinite(p.supplyCoverage)||p.supplyCoverage<0||p.supplyCoverage>1))||
    (p.battle!==undefined&&(!p.battle||!Array.isArray(p.battle.stages)||
      p.battle.stages.some(entry=>!entry||!Number.isInteger(entry.stage)||!Number.isFinite(entry.time))||
      !Array.isArray(p.battle.delivered)||p.battle.delivered.length!==4||!p.battle.delivered.every(Number.isFinite)||
      !['startStage','startResearch','shipsBuilt','structuresBuilt','shipsLost','shipsDestroyed','structuresDestroyed']
        .every(key=>Number.isFinite(p.battle[key]))))||
    (p.production!==undefined&&(!Number.isFinite(p.production?.sampleAt)||
      [p.production.pending,p.production.rates].some(values=>!Array.isArray(values)||values.length!==4||!values.every(Number.isFinite))))||
    !(Array.isArray(p.explored)||p.explored instanceof Uint8Array)||p.explored.length!==candidate.fogCells*candidate.fogCells)) return false;
  const entityShape=e=>e&&ids.has(e.owner)&&Number.isFinite(e.x)&&Number.isFinite(e.y)&&Number.isFinite(e.hp)&&Array.isArray(e.queue);
  if(candidate.players.some(p=>p.rememberedBuildings!==undefined&&(!Array.isArray(p.rememberedBuildings)||
    p.rememberedBuildings.some(b=>!b||!ids.has(b.owner)||!Object.hasOwn(BUILD,b.kind)||!Number.isInteger(b.id)||
      ![b.x,b.y,b.r,b.build].every(Number.isFinite)||b.r<=0||b.build<0||b.build>1)))) return false;
  const badRoute=o=>o?.type==='circuit'&&(!Array.isArray(o.points)||o.points.length<2||o.points.length>12||
    !Number.isInteger(o.index)||o.index<0||o.index>=o.points.length||
    o.points.some(q=>!q||![q.x,q.y].every(v=>Number.isFinite(v)&&v>=0&&v<=candidate.size)));
  if(candidate.players.some(p=>p.terms&&(!ids.has(p.terms.from)||!Number.isFinite(p.terms.ends)||
      !Number.isFinite(p.terms.amount)||p.terms.amount<0)||
      p.aiGoals?.pact&&(!ids.has(p.aiGoals.pact.with)||!ids.has(p.aiGoals.pact.against))||
      p.aiGoals?.truce&&!ids.has(p.aiGoals.truce.with))) return false;
  if(candidate.units.some(e=>!entityShape(e)||!UNIT[e.kind]||
    e.posture!==undefined&&!Object.hasOwn(POSTURES,e.posture)||badRoute(e.current)||e.queue.some(badRoute)||
    (e.returnLoad&&(e.kind!=='apollo'||!Number.isInteger(e.returnLoad.resource)||!RES[e.returnLoad.resource]||
      !Number.isInteger(e.returnLoad.amount)||e.returnLoad.amount<1||e.returnLoad.amount>300))||
    (e.stellarSlow!==undefined&&(!Number.isFinite(e.stellarSlow?.until)||
      !Number.isFinite(e.stellarSlow.factor)||e.stellarSlow.factor<=0||e.stellarSlow.factor>1)))||
    candidate.buildings.some(e=>!entityShape(e)||!e.structure||(e.kind!=='satellite'&&!BUILD[e.kind]))) return false;
  if(candidate.buildings.some(building=>building.ore!==undefined&&(
    (building.kind!=='post'&&!MINERAL_REFINERIES.includes(building.kind))||!building.ore||typeof building.ore!=='object'||Array.isArray(building.ore)||
    Object.entries(building.ore).some(([resource,lots])=>![0,2,3].includes(Number(resource))||!Array.isArray(lots)||
      (building.kind!=='post'&&(BUILD[building.kind].refines!==Number(resource)||sum(lots.map(lot=>lot?.remaining))>100.001))||
      lots.some(lot=>!lot||!ids.has(lot.owner)||lot.resource!==Number(resource)||
        !Number.isFinite(lot.amount)||!Number.isFinite(lot.remaining)||lot.remaining<0||lot.remaining>lot.amount||
        (lot.credited!==undefined&&(!Number.isFinite(lot.credited)||lot.credited<0||lot.credited>lot.amount+.001))))))) return false;
  if(candidate.gasZones!==undefined) {
    const zones=candidate.gasZones;
    if(!Array.isArray(zones)||zones.length!==GROWTH_WAVES+1) return false;
    for(const [i,z] of zones.entries()) {
      if(!z||![z.x,z.y,z.side].every(Number.isFinite)||
         Math.abs(z.side-candidate.size*(1-.9*i/GROWTH_WAVES))>1e-5) return false;
      const prev=zones[i-1]||{x:0,y:0,side:candidate.size};
      if(z.x<prev.x-1e-5||z.y<prev.y-1e-5||z.x+z.side>prev.x+prev.side+1e-5||
         z.y+z.side>prev.y+prev.side+1e-5) return false;
      if(z.shape&&z.shape!==candidate.arena?.shape) return false;
      if(i&&(!z.refuge||![z.refuge.x,z.refuge.y].every(Number.isFinite)||!insideGasZone(z.refuge,z,candidate.arena))) return false;
    }
  }
  if(candidate.space) {
    const s=candidate.space;
    const warning=s.bossWarning;
    if(warning&&(!candidate.config.growthBoss||candidate.config.victory!=='growth'||
      !Number.isInteger(warning.form)||!BOSS_FORMS[warning.form]||!Number.isFinite(s.nextBoss)||
      ![warning.x,warning.y].every(v=>Number.isFinite(v)&&v>=0&&v<=candidate.size))) return false;
    const validField=f=>f&&[f.x,f.y,f.r].every(Number.isFinite)&&f.r>0;
    if(!Array.isArray(s.fields)||s.fields.length>(candidate.config.victory==='growth'&&candidate.config.growthSpecial?20:16)||s.fields.some(f=>!validField(f)||
      !['portal','cloud','hole'].includes(f.kind))||
      s.fields.filter(f=>f.kind==='portal').length!==(candidate.config.wormholes?2:0)||
      s.fields.some((f,i)=>(f.kind==='portal')!==(Boolean(candidate.config.wormholes)&&i<2))||
      s.crate&&!validField(s.crate)||[s.nova,s.helioNova,s.storm].some(f=>f&&(!validField(f)||!Number.isFinite(f.end)))) return false;
  }
  const meteorLimit=(candidate.config.victory==='horde'?HORDE_METEOR_LIMIT:3)+
    (candidate.config.meteorRain?5:0)+(candidate.config.growthBoss?1:0);
  if(candidate.meteors!==undefined&&(!Array.isArray(candidate.meteors)||candidate.meteors.length>meteorLimit||candidate.meteors.some(m=>
    !m?.meteor||!METEORS[m.type]||!Array.isArray(m.contacts)||
    ![m.id,m.x,m.y,m.hp,m.maxHp,m.r,m.speed,m.damage,m.angle,m.remaining].every(Number.isFinite)))) return false;
  if(candidate.config.victory==='horde'&&(!Number.isInteger(candidate.hordeWave)||candidate.hordeWave<0||
    candidate.hordeWave>modeSetting('hordeGoal',candidate.config.hordeGoal??LEGACY_HORDE_GOAL)||
    !Number.isFinite(candidate.nextHorde)||candidate.meteors?.some(m=>m.horde&&
      (m.speed<=0||m.approachSpeed!==undefined&&(!Number.isFinite(m.approachSpeed)||m.approachSpeed<=0)||
        m.planetLossScale!==undefined&&(!Number.isFinite(m.planetLossScale)||m.planetLossScale<=0||m.planetLossScale>1))))) return false;
  if(candidate.config.victory==='zones'&&(!Array.isArray(candidate.zones)||
    candidate.zones.length!==modeSetting('zoneCount',candidate.config.zoneCount)||
    candidate.zones.some((zone,index)=>!zone||zone.id!==index||![zone.x,zone.y,zone.r,zone.progress].every(Number.isFinite)||
      zone.x<0||zone.y<0||zone.x>candidate.size||zone.y>candidate.size||zone.r<=0||
      zone.progress<0||zone.progress>modeSetting('zoneSeconds',candidate.config.zoneSeconds)||
      typeof zone.contested!=='boolean'||[zone.owner,zone.claimant].some(owner=>owner!==null&&!ids.has(owner))))) return false;
  if(candidate.config.victory==='suddenBase'&&candidate.players.some(p=>!Number.isSafeInteger(p.initialBase)||
    !p.defeated&&!candidate.buildings.some(b=>b.id===p.initialBase&&b.owner===p.id&&b.kind==='base'&&b.hp>0))) return false;
  if(candidate.config.victory==='sudden'&&candidate.players.some(p=>!Number.isSafeInteger(p.mothership)||
    !p.defeated&&!candidate.units.some(unit=>unit.id===p.mothership&&unit.owner===p.id&&unit.kind==='mothership'&&unit.hp>0))) return false;
  const cells=paintGridSize(candidate.size)**2;
  if(candidate.config.victory==='paint'&&(!Array.isArray(candidate.territory)||candidate.territory.length>cells||
    new Set(candidate.territory.map(cell=>cell?.id)).size!==candidate.territory.length||
    candidate.territory.some(cell=>!cell||!Number.isInteger(cell.id)||cell.id<0||cell.id>=cells||!ids.has(cell.owner)))) return false;
  if(candidate.guidedMissiles!==undefined&&(!Array.isArray(candidate.guidedMissiles)||candidate.guidedMissiles.some(missile=>
    !missile||!ids.has(missile.owner)||!Number.isInteger(missile.id)||!Number.isInteger(missile.target)||
    ![missile.x,missile.y,missile.angle,missile.damage,missile.left].every(Number.isFinite)||
    missile.damage<=0||missile.left<=0||missile.left>GUIDED_MISSILE_LIFETIME))) return false;
  if(candidate.stars!==undefined&&(!Array.isArray(candidate.stars)||candidate.stars.length>MAX_STELLAR_BODIES||
    candidate.stars.some((star,index)=>!star||star.id!==-1-index||!Number.isInteger(star.type)||!STELLAR_PROFILES[star.type]||
      star.r!==STELLAR_PROFILES[star.type].r||![star.x,star.y,star.seed,star.nextPulse].every(Number.isFinite)||
      star.x<0||star.y<0||star.x>candidate.size||star.y>candidate.size||
      star.pulseAt!==null&&!Number.isFinite(star.pulseAt)||
      !Array.isArray(star.pulseHits)||!star.pulseHits.every(Number.isInteger)))) return false;
  for(const building of candidate.buildings) {
    const orbit=building.stellarOrbit;
    if(building.kind!=='satellite') {
      if(orbit!=null) return false;
      continue;
    }
    const star=candidate.stars?.find(star=>star.id===orbit?.star);
    const profile=STELLAR_PROFILES[star?.type];
    if(!profile?.pulseYield||![orbit.radius,orbit.phase,building.angle,building.crystalsHarvested,building.maxHp,building.maxShield].every(Number.isFinite)||
      building.maxHp<=0||building.maxShield<=0||
      !Number.isInteger(orbit.slot)||orbit.slot<0||orbit.radius<=star.r||orbit.radius>=profile.range||
      building.crystalsHarvested<0||building.lastHarvestAt!==undefined&&!Number.isFinite(building.lastHarvestAt)) return false;
  }
  if(candidate.marketPrices!==undefined&&(!Array.isArray(candidate.marketPrices)||candidate.marketPrices.length!==4||
    MARKET_RESOURCES.some(resource=>!Number.isFinite(candidate.marketPrices[resource])||
      candidate.marketPrices[resource]<MARKET_PRICE_LIMITS[0]||candidate.marketPrices[resource]>MARKET_PRICE_LIMITS[1]))) return false;
  return candidate.planets.every((p,i)=>p&&p.id===i&&PLANETS[p.type]&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&
    Number.isFinite(p.r)&&Array.isArray(p.reserves)&&p.reserves.length===4&&(p.controller==null||ids.has(p.controller))&&
    (p.capture==null||ids.has(p.capture.owner)&&Number.isFinite(p.capture.since)&&p.capture.since>=0&&p.capture.since<=candidate.time));
}
function loadSnapshot(text) {
  try {
    const candidate=JSON.parse(text);
    decodeSaveFog(candidate);
    if(!validSnapshot(candidate)) throw new Error('Formato inválido');
    const previous=game;
    try {
      game=candidate;
      initRuntime();rebuildSectors();updateVision();updateLogistics();
      const assigned=new Set();
      const groups={},assignedPlanets=new Set();
      for(let index=1;index<=9;index++) {
        const planet=groupPlanet(index);
        if(planet&&!assignedPlanets.has(planet.id)) {
          groups[index]={planet:planet.id};
          assignedPlanets.add(planet.id);
          continue;
        }
        const members=controlGroup(index).filter(entity=>{
          if(assigned.has(entity.id)) return false;
          assigned.add(entity.id);
          return true;
        });
        if(members.length) groups[index]=members.map(entity=>entity.id);
      }
      game.groups=groups;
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
    if($('front').hidden&&$('operation').hidden) showPage('load');
    showNoticeDialog('Salvamento incompatível','Escolha um arquivo JSON exportado pelo jogo.');
  }
}
$('gameMenu').addEventListener('click',gameMenu);
$('modal').addEventListener('click',async event=>{
  const button=event.target.closest('button');
  if(!button) return;
  if(button.dataset.resultTab) {showResultTab(button.dataset.resultTab);return;}
  const action=button.dataset.dialog||button.dataset.cmd?.split(':')[1];
  if(!action) return;
  switch(action) {
    case 'restart':case 'restartCiv':restartPrompt(action==='restartCiv');break;
    case 'backMatch':gameMenu();break;
    case 'confirmRestart':await restartMatch(button);break;
    case 'resultSound':
      setSoundEnabled(!prefs.sound);
      button.textContent=prefs.sound?'Silenciar':'Ativar som';
      refreshHud(true);
      break;
    case 'close': $('modal').close();break;
    case 'save': {
      button.disabled=true;
      const saved=await writeBrowserSave(await backgroundSnapshot());
      if(button.isConnected) $('modal').close();
      toast(saved?'Partida salva neste navegador.':'Armazenamento indisponível. Use Exportar salvamento.',saved?'info':'warn');
      break;
    }
    case 'export':downloadBlob(await backgroundSnapshot(),'application/json','star-trek-empires-'+game.config.seed.replace(/[^a-zA-Z0-9_-]/g,'-')+'.json');break;
    case 'import':$('importSave').click();break;
    case 'leaveLan':leaveLan();break;
    case 'setup':returnToSetup();break;
    case 'menu':
      game.cam={...view};game.savedRoutes=ui.routes;
      $('modal').close();showPage('home');break;
    case 'watch': {
      if(isLanGame()||!human().defeated||game.config.victory!=='growth'||game.growthWinners) break;
      game.spectating=true;game.result=null;ui.paused=false;
      $('modal').close();updateVision();refreshHud(true);
      const ship=game.units.find(alive);
      if(ship) focusPoint(ship);
      break;
    }
    case 'free':
      if(game.config.victory==='horde') game.meteors=game.meteors.filter(meteor=>!meteor.horde);
      if(game.config.victory==='paint') for(const unit of game.units) {
        if(unit.autoScout==='autoPaint') configureFleetShip(unit,'scout',false,true);
      }
      game.config.victory='sandbox';game.mission=null;game.result=null;ui.paused=false;
      $('operation').classList.remove('domination-mode');ui.miniDirty=true;$('modal').close();break;
    case 'guide':
      dialog('<h2>Controles da partida</h2><p>Use a roda do mouse para o zoom, clique para selecionar e clique com o botão direito para ordenar. Segure '+queueName()+' para enfileirar.</p>'+
        Object.entries(shortcutSections).filter(([name])=>name!=='Mapa ampliado').map(([name,rows])=>
          '<h3>'+name+'</h3><p>'+rows.map(([id,title])=>title+(shortcutHint(id)||' (sem atalho)')).join(' · ')+'</p>').join('')+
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
    case 'diplomacy':showDiplomacy();break;
    case 'exchange':{
      const id=Number(button.dataset.center),resource=Number(button.dataset.resource);
      const direction=button.dataset.direction;
      if(direction!=='buy'&&direction!=='sell') break;
      const done=gameAction('exchange',{entity:id,resource,buy:direction==='buy'},()=>marketExchange(human(),at(id),resource,direction==='buy'));
      refreshMarket(done?(isLanGame()?'Ordem de troca enviada.':direction==='buy'?'Compra concluída.':'Venda concluída.'):'A troca está indisponível. Confira o saldo e o Centro Comercial.');
      refreshHud(true);
      break;
    }
    case 'relation':{
      const owner=Number(button.dataset.owner);
      if(game.config.locked||!game.config.diplomacy) break;
      const relation=button.dataset.relation;
      const pay=button.dataset.pay==='yes';
      if(relation==='ally'&&!faction(owner).human&&!pay) {showAlliance(owner);break;}
      const data={to:owner,relation,pay};
      const ok=gameAction('relation',data,()=>applyLanAction(human().id,{type:'relation',...data}));
      if(!ok&&pay) {showAlliance(owner);break;}
      if(isLanGame()) $('modal').close();
      else showDiplomacy();
      break;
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
  stopResultMusic();
  if(game&&!$('operation').hidden) $('world').focus({preventScroll:true});
});

$('modal').addEventListener('keydown',event=>{
  const tab=event.target.closest('[data-result-tab]');
  if(!tab||!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
  event.preventDefault();
  const tabs=[...tab.parentElement.querySelectorAll('[data-result-tab]')];
  const current=tabs.indexOf(tab),last=tabs.length-1;
  const index=event.key==='Home'?0:event.key==='End'?last:(current+(event.key==='ArrowLeft'?last:1))%tabs.length;
  showResultTab(tabs[index].dataset.resultTab);
  tabs[index].focus();
});

function hideDrawer() {ui.drawer=null;$('drawer').hidden=true;}
function openDrawer(name,content) {
  ui.drawer=name;$('drawer').innerHTML=content;$('drawer').hidden=false;
}
function lossRow(loss,history=false) {
  const row=document.createElement('div');
  row.className=history?'ship-loss':'notice warn ship-loss';
  row.dataset.lossKind=loss.kind;
  if(history) {
    const time=document.createElement('small');
    time.textContent=clockLabel(loss.time);
    row.append(time);
  }
  const icon=canvas(24),ctx=icon.getContext('2d');
  ctx.imageSmoothingEnabled=false;
  ctx.drawImage(shipSprite(human().civ,loss.kind),0,0,24,24);
  const name=document.createElement('span'),total=document.createElement('strong');
  name.textContent=unitName(human().civ,loss.kind);
  total.textContent='↓ '+number(loss.count);
  total.setAttribute('aria-label','Perdas de naves: '+number(loss.count));
  row.append(icon,name,total);
  return row;
}
function logGroup(log) {
  if(log.type==='ship-loss') return 'Militar';
  if(log.group) return log.group;
  const message=log.message||'';
  if(/aliança|guerra|neutralidade|rendeu|aliado/i.test(message)) return 'Diplomacia';
  if(/apollo|tempestade|alerta verde|pedido de ajuda|ajuda concluída|meteoro|novos cristais/i.test(message)||log.type==='meteor') return 'Eventos';
  if((/compra|venda|enviou|envio|suprimentos|esgotou|refinaria|reservas|transferência/i.test(message)&&!/destruíd|perdida/i.test(message))||log.type==='shortage') return 'Economia';
  if(/ataque|perdida|destruíd|autodestruição|eliminado|combate|assimilada/i.test(message)) return 'Militar';
  if(['scan','survey'].includes(log.type)||/pesquisa|escaneado|estágio/i.test(message)) return 'Ciência';
  return 'Geral';
}
function refreshLossHistory() {
  const panel=$('lossHistory');
  if(!panel||ui.drawer!=='registry') return;
  if(panel.dataset.busy) return;
  panel.dataset.busy='1';
  queueMicrotask(()=>{
    delete panel.dataset.busy;
    if(panel.isConnected&&ui.drawer==='registry') renderHistory(panel);
  });
}
function renderHistory(panel) {
  const filter=$('logFilter').value;
  const battle=human().battle;
  $('battleTotals').dataset.losses=battle.shipsLost+':'+battle.structuresLost;
  $('battleTotals').textContent='Perdas · '+number(battle.shipsLost)+' naves · '+number(battle.structuresLost||0)+' estruturas';
  const rows=game.logs.filter(log=>!filter||logGroup(log)===filter).reverse().map(log=>{
    if(log.type==='ship-loss'&&Object.hasOwn(UNIT,log.kind)) return lossRow(log,true);
    const row=document.createElement('div');
    row.className='action-hint';
    row.textContent=clockLabel(log.time)+' · '+log.message;
    return row;
  });
  panel.replaceChildren(...rows);
  if(!rows.length) panel.textContent='Sem ocorrências nesta categoria.';
}
function showShipLoss(loss) {
  if($('operation').hidden) return;
  $('notices').querySelector('[data-loss-kind="'+loss.kind+'"]')?.remove();
  addNotice(lossRow(loss),5200);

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
  openDrawer('registry','<header class="registry-heading"><h2>Registro estelar</h2></header><select id="logFilter" aria-label="Categoria do registro"><option value="">Todas as ocorrências</option><option>Geral</option><option>Militar</option><option>Economia</option><option>Ciência</option><option>Diplomacia</option><option>Eventos</option></select><small id="battleTotals"></small><section id="lossHistory"></section><button class="list-button" data-new-marker>Nomear posição da câmera</button>'+
    (markers?'<b>Marcadores</b>'+markers:'')+(rich.length?'<b>Reservas mais ricas</b>'+discover(rich):'')+
    (recent.length?'<b>Sistemas próximos da câmera</b>'+discover(recent):'')+
    (scientific?'<b>Descobertas científicas</b>'+scientific:'')+(intel?'<b>Relatórios de espionagem</b>'+intel:'')+
    '');
  $('logFilter').onchange=()=>{refreshLossHistory();$('lossHistory').scrollTop=0;};
  refreshLossHistory();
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
  const p=human(),draft=new Map();
  const others=game.players.filter(other=>other.id!==p.id);
  const editable=!game.config.locked&&game.config.diplomacy;
  const labels={ally:'Aliado',enemy:'Rival',neutral:'Neutro'};
  const rows=others.map(other=>{
    const relation=game.relations[keyFor(p.id,other.id)];
    const friend=relation==='ally'&&!other.defeated;
    const changes=editable&&!other.defeated?Object.entries(labels).filter(([key])=>key!==relation)
      .map(([key,label])=>'<button data-dialog="relation" data-owner="'+other.id+'" data-relation="'+key+'">'+label+'</button>').join(''):'';
    const contact=friend&&!other.human?'<button data-dialog="coord" data-owner="'+other.id+'">Comunicar</button>':'';
    const canSend=friend&&game.config.commerce;
    if(canSend) draft.set(other.id,EMPTY_RES());
    const resources=canSend?RES.map((r,i)=>{
      const label=safe(r.name+' para '+other.name);
      return '<div class="tribute-cell"><button class="tribute-add" data-resource="'+i+'" aria-label="Adicionar 100 de '+label+'" title="Adicionar 100 de '+label+'">'+
        gem(i)+'<b>0</b></button><button class="tribute-minus" data-resource="'+i+'" aria-label="Retirar 100 de '+label+'" title="Retirar 100">−</button></div>';
    }).join(''):'<span class="tribute-empty">'+(other.defeated?'Civilização eliminada':!game.config.commerce?'Comércio desativado':'Somente aliados')+'</span>';
    return '<div class="tribute-row" data-recipient="'+other.id+'"><div class="tribute-player"><strong style="border-color:'+safe(other.color)+'">'+safe(other.name)+'</strong>'+
      '<small>'+safe(CIVS[other.civ].name)+' · '+(other.defeated?'Derrotado':labels[relation])+(!other.human?' · '+STRATEGIES[other.civ].name:'')+'</small></div>'+
      '<div class="tribute-actions">'+contact+changes+'</div><div class="tribute-resources">'+resources+'</div></div>';
  }).join('');
  const stock=RES.map((r,i)=>'<div>'+gem(i)+'<span>'+r.short+'</span><b data-stock="'+i+'"></b></div>').join('');
  diplomacyDialog('Diplomacia',editable?'Alianças com a IA exigem pagamento.':'As relações estão bloqueadas nesta partida.',
    '<div id="tributePanel"><div class="tribute-stock">'+stock+'</div>'+
    '<p id="tributeHint"></p><div class="tribute-list">'+(rows||'Você está sozinho nesta partida.')+'</div>'+
    '<div class="tribute-footer"><div id="tributeTotal" aria-live="polite"></div><button data-dialog="close">Cancelar</button>'+
    '<button id="clearTribute">Limpar</button><button id="confirmTransfer">Confirmar envio</button></div></div>');
  const panel=$('tributePanel'),confirm=$('confirmTransfer'),clear=$('clearTribute');
  function refresh() {
    const sender=human(),market=hasMarket(sender);
    const totals=RES.map((_,i)=>sum([...draft.values()].map(amounts=>amounts[i])));
    const total=sum(totals),remaining=sender.bank.map((value,i)=>Math.floor(value)-totals[i]);
    const short=remaining.some(v=>v<0);
    const hint=!game.config.commerce?'Comércio entre aliados desativado.':!draft.size?'Forme uma aliança para enviar recursos.':
      !market?'Construa um Centro Comercial para enviar recursos.':short?'Estoque insuficiente. Reduza as quantidades selecionadas.':
      'Clique no ícone para adicionar 100. Use − para retirar 100. O saldo acima já desconta a seleção.';
    $('tributeHint').textContent=hint;
    panel.querySelectorAll('[data-stock]').forEach(el=>{
      const left=remaining[el.dataset.stock];
      el.textContent=stockLabel(left);
      el.classList.toggle('short',left<0);
    });
    for(const el of panel.querySelectorAll('[data-resource]')) {
      const id=Number(el.closest('[data-recipient]').dataset.recipient),i=Number(el.dataset.resource);
      const value=draft.get(id)[i],amount=el.querySelector('b');
      if(amount) {
        amount.textContent=number(value);
        el.disabled=!market||remaining[i]<100;
        el.closest('.tribute-cell').classList.toggle('selected',value>0);
      } else el.disabled=!value;
    }
    const summary=total?costSummary(totals):'Nenhum recurso selecionado';
    updateMarkup($('tributeTotal'),summary);
    clear.disabled=!total;
    confirm.disabled=!total||short||!market;
    for(const button of panel.querySelectorAll('.tribute-actions button')) button.disabled=total>0;
  }
  panel.onclick=event=>{
    const button=event.target.closest('[data-resource]');
    if(!button||button.disabled) return;
    const id=Number(button.closest('[data-recipient]').dataset.recipient);
    draft.get(id)[button.dataset.resource]+=button.classList.contains('tribute-add')?100:-100;
    refresh();
  };
  clear.onclick=()=>{for(const amounts of draft.values()) amounts.fill(0);refresh();};
  confirm.onclick=()=>{
    refresh();
    if(confirm.disabled) return;
    const deliveries=[...draft].filter(([,amounts])=>sum(amounts)>0).map(([to,amounts])=>({to,amounts}));
    if(!gameAction('tribute',{deliveries},()=>sendTribute(human(),deliveries))) {
      $('tributeHint').textContent='Envio indisponível. Confira o estoque e as alianças.';
      return;
    }
    $('modal').close();
  };
  panel.closest('.diplomacy-menu').refreshStock=refresh;
  refresh();
}
function diplomacyDialog(title,message,body) {
  dialog('<section class="match-menu diplomacy-menu"><header class="match-menu-heading"><h2 id="diplomacyHeading">'+safe(title)+
    '</h2>'+(message?'<p>'+safe(message)+'</p>':'')+'</header><div class="diplomacy-content">'+body+'</div></section>');
  $('modal').setAttribute('aria-labelledby','diplomacyHeading');
}
function showCoordination(owner) {
  const other=faction(owner);
  const actions=[['attack','Ataque este inimigo'],['defend','Defenda esta posição'],['base','Proteja minha base'],
    ['reinforce','Envie reforços'],['send','Envie recursos'],['rally','Concentre suas forças aqui'],
    ['joint','Prepare um ataque conjunto'],['explore','Explore esta região']];
  diplomacyDialog('Comunicação · '+other.name,'Indique o alvo no mapa. Pedidos de recursos e proteção da base são imediatos.','<div class="cmd-grid">'+diplomacyBack+
    actions.filter(([key])=>key!=='send'||game.config.commerce).map(([key,label])=>
      '<button data-dialog="order" data-owner="'+owner+'" data-order="'+key+'">'+label+'</button>').join('')+'</div>');
}
function sendAllyOrder(owner,type,point,label,target=null) {
  const player=faction(owner);
  if(!player||!ally(human().id,owner)) return false;
  if(isLanGame()) return submitLanAction({type:'coordinate',to:owner,order:type,point:{x:point.x,y:point.y},target:target?.id});
  if(!applyLanAction(human().id,{type:'coordinate',to:owner,order:type,point:{x:point.x,y:point.y},target:target?.id})) return false;
  notifyPlayer(human().id,player.name+' recebeu a ordem · '+label+'.');
  return true;
}
const diplomacyBack='<button data-dialog="diplomacy">Voltar</button>';
function showAlliance(owner) {
  diplomacyDialog('Aliança com '+faction(owner).name,'Este pagamento único será transferido para a outra civilização.',
    ALLIANCE_PRICE.map((amount,i)=>'<div class="offer-row">'+gem(i)+safe(RES[i].name)+'<b>'+amount+'</b><span data-stock></span></div>').join('')+
    '<p data-status></p><div class="cmd-grid">'+diplomacyBack+'<button data-dialog="relation" data-relation="ally" data-pay="yes" data-owner="'+owner+'">Pagar e formar aliança</button></div>');
  const menu=$('modal').querySelector('.diplomacy-menu');
  menu.refreshStock=()=>{
    const p=human(),market=hasMarket(p),ready=market&&hasCost(p,ALLIANCE_PRICE);
    menu.querySelectorAll('[data-stock]').forEach((el,i)=>el.textContent='Estoque '+stockLabel(p.bank[i]));
    menu.querySelector('[data-status]').textContent=!market?'Construa um Centro Comercial.':ready?'A aliança começará após o pagamento.':'Estoque insuficiente para esta proposta.';
    menu.querySelector('[data-pay]').disabled=!ready;
  };
  menu.refreshStock();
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
  notice.className='notice';
  if(type==='survey'||type==='warn'||type==='meteor'||type==='shortage') notice.classList.add(type);
  notice.textContent=text;
  addNotice(notice,5200);
}
function showPlanetSignalNotice(signal) {
  const target=mapSignalTarget(signal);
  const sender=faction(signal.owner);
  const action=PLANET_SIGNALS[signal.kind];
  if(!target||!sender||!action) return;
  const label=signal.zone===undefined?target.name:'Zona '+(target.id+1);
  const notice=document.createElement('button');
  notice.type='button';
  notice.className='notice planet-signal-notice';
  notice.dataset.planetSignal=signal.id;
  notice.style.setProperty('--signal-color',action.color);
  const icon=canvas(24);
  icon.setAttribute('aria-hidden','true');
  icon.getContext('2d').drawImage(planetSignalSprite(signal.kind),2,2);
  const copy=document.createElement('span'),name=document.createElement('strong'),order=document.createElement('small');
  name.textContent=label;
  order.textContent=action.label+' · '+sender.name;
  copy.append(name,order);
  notice.append(icon,copy);
  notice.title='Centralizar em '+label;
  notice.addEventListener('click',()=>{
    closeQuick();setMode(null);
    if(view.goal<zoomLevels.strategy) setViewMode('strategy');
    focusPoint(target);
    if(signal.zone===undefined&&known(human().id,target)>0) keepSelectionFor(target);
    $('world').focus({preventScroll:true});
    notice.remove();
  });
  addNotice(notice,9000);
}
let previousFrame=performance.now(), accumulator=0, hudElapsed=0;
let backgroundTimer=null, simulationGame=null;
const activeDiplomacy=()=> $('modal').open && $('modal').querySelector('.diplomacy-menu');
// Speculatively plan the static legs of long fleet orders. Timing never
// affects which ships depart on a tick, including on the headless LAN host.
function prepareFleetRoutes() {
  const state=runtime,ships=state.deferredRoutes;
  if(!ships||ships.size<80||state.routeBusy||state.routeDisabled||
     navigator.hardwareConcurrency<2) return;
  const cache=state.preparedRoutes??=new WeakMap();
  const batch=Array.from(ships).filter(ship=>ship.current?.formation&&!cache.has(ship));
  if(batch.length<40) return;
  let worker,url;
  function close(failed) {
    state.routeBusy=false;
    state.routeDisabled=failed;
    worker?.terminate();
    if(url) URL.revokeObjectURL(url);
  }
  try {
    const source=[Sectors,nearNavigationBodies,blockingBody,navigablePoint,routePath,
      'const clamp='+clamp+',dist='+dist+',MAX_PLANET_RADIUS='+MAX_PLANET_RADIUS+';',
      'let game,runtime;',
      'onmessage=({data})=>{game=data;runtime={staticGrid:new Sectors()};',
      'for(const p of data.planets) runtime.staticGrid.add(p);',
      'for(const job of data.jobs) postMessage({...job,path:routePath(job,job.to)});',
      'postMessage(null);}'].join('\n');
    url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
    worker=new Worker(url);
    state.routeBusy=true;
    worker.onerror=worker.onmessageerror=()=>close(true);
    worker.onmessage=({data})=>{
      if(!data||state!==runtime) return close(false);
      cache.set(batch[data.index],data);
    };
    const body=({id,x,y,r})=>({id,x,y,r});
    worker.postMessage({size:game.size,stars:game.stars.map(body),planets:game.planets.map(body),
      jobs:batch.map(({x,y,current},index)=>({index,x,y,to:navigablePoint(current.x,current.y)}))});
  } catch { close(true); }
}
function advanceMatch(elapsed) {
  if(simulationGame!==game) {
    simulationGame=game;
    accumulator=0;
  }
  if(returningToMenu||!game||$('operation').hidden||isLanGame()||ui.paused||game.result||
    ($('modal').open&&!activeDiplomacy()&&!marketBook())) return false;
  accumulator+=elapsed*game.config.speed;
  // Recover throttled timers in batches so input stays responsive after a long absence.
  const deadline=performance.now()+(document.hidden?24:12);
  while(accumulator>=SIMULATION_STEP&&!game.result) {
    tick(SIMULATION_STEP);
    if(runtime.deferredRoutes) prepareFleetRoutes();
    accumulator-=SIMULATION_STEP;
    if(performance.now()>=deadline) break;
  }
  return true;
}
function backgroundStep() {
  const now=performance.now();
  advanceMatch(Math.max(0,now-previousFrame)/1000);
  previousFrame=now;
  checkAutosave();
}
function syncVisibility() {
  if(document.hidden && backgroundTimer===null) {
    previousFrame=performance.now();
    backgroundTimer=setInterval(backgroundStep,150);
  } else if(!document.hidden && backgroundTimer!==null) {
    clearInterval(backgroundTimer);
    backgroundTimer=null;
    backgroundStep();
  }
}
document.addEventListener('visibilitychange',syncVisibility);
syncVisibility();
let lastDraw=0;
window.addEventListener('keydown',event=>{
  if(event.key!=='F3'||!game||$('operation').hidden) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if(!event.repeat) $('performancePanel').hidden=!$('performancePanel').hidden;
},true);
function measureFrame(start,simEnd,networked) {
  const m=runtime.monitor;
  const end=performance.now();
  m.frames++;
  m.sim+=simEnd-start;
  m.draw+=end-simEnd;
  m.peak=Math.max(m.peak,end-start);
  if(end-m.start<500) return;
  const avg=value=>(value/m.frames).toFixed(1);
  $('performancePanel').textContent=[
    Math.round(m.frames*1000/(end-m.start))+' FPS   ·   F3 para fechar',
    'Desenho '+avg(m.draw)+' ms   Pico '+m.peak.toFixed(1)+' ms',
    networked?'LAN · simulação no servidor':'Simulação '+avg(m.sim)+' ms   IA '+avg(m.ai)+' ms',
    'Visão '+(runtime.visionMs||0).toFixed(2)+' ms · '+(networked?'Rede '+Math.round(lan.rtt||0)+' ms':'Fila '+Math.round(accumulator*1000)+' ms'),
    game.units.length+' naves · '+game.buildings.length+' estruturas · '+game.players.length+' civilizações',
    game.planets.length+' planetas · '+runtime.dynamicGrid.cells.size+' setores ativos',
    'Efeitos · '+(['completos','reduzidos','mínimos'][runtime.detail||0]),
    networked?'Dados da visão local':'Salvamento · '+(runtime.saveMode||'aguardando')
  ].join('\n');
  runtime.monitor=null;
}
// Use sustained frame windows. Manual preferences remain the upper bound.
function adjustDetail(now) {
  if(!prefs.adaptive||document.hidden) {runtime.detail=0;runtime.windowFPS=null;return;}
  const sample=runtime.windowFPS??={since:now,last:now,frames:0,good:0};
  if(now-sample.last>1000) {runtime.windowFPS=null;return;}
  sample.last=now;
  sample.frames++;
  const elapsed=now-sample.since;
  if(elapsed<1800) return;
  const fps=sample.frames*1000/elapsed;
  const target=Math.min(prefs.fps,60);
  let level=runtime.detail||0;
  sample.good=fps>=target*.9?sample.good+1:0;
  if(fps<target*.74) level=Math.min(2,level+1);
  else if(sample.good>=3) {level=Math.max(0,level-1);sample.good=0;}
  runtime.detail=level;
  sample.frames=0;sample.since=now;
}
function frame(now) {
  if(backgroundTimer!==null) {
    requestAnimationFrame(frame);
    return;
  }
  const interval=1000/prefs.fps;
  if(now-lastDraw<interval-.5) {requestAnimationFrame(frame);return;}
  lastDraw=now-Math.max(0,now-lastDraw-interval)%interval;
  const elapsed=clamp((now-previousFrame)/1000,0,.088);
  previousFrame=now;renderTime+=elapsed;
  if(game&&!$('operation').hidden) {
    const networked=isLanGame();
    adjustDetail(now);
    const measuring=!$('performancePanel').hidden;
    const start=measuring?performance.now():0;
    if(measuring) runtime.monitor??={start,frames:0,sim:0,draw:0,peak:0,ai:0};
    else runtime.monitor=null;
    const running=advanceMatch(elapsed);
    const simEnd=measuring?performance.now():0;
    const diplomacy=activeDiplomacy();
    shipBlend=networked?clamp((now-lan.lastFrame)/105,0,1):running?Math.min(1,accumulator/SIMULATION_STEP):1;
    updateCamera(elapsed);
    ui.waypoints=ui.waypoints.filter(waypoint=>renderTime-waypoint.time<.80);
    drawWorld();
    if(measuring) measureFrame(start,simEnd,networked);
    hudElapsed+=elapsed;
    if(hudElapsed>.20) {hudElapsed=0;refreshHud();checkAutosave();refreshMarket();if(diplomacy) diplomacy.refreshStock?.();if($('researchPanel').open) refreshResearch();}
  } else if(currentPage!=='home') {
    const staticReady=!prefs.motion&&landingBase&&landingW===$('galaxy').clientWidth&&landingH===$('galaxy').clientHeight;
    if(!staticReady) drawLanding();
    animateMapPreview();
  }
  requestAnimationFrame(frame);
}
let returningToMenu=false;
async function backToLauncher() {
  if(returningToMenu) return;
  returningToMenu=true;
  const inMatch=game&&!$('operation').hidden&&!isLanGame();
  try {
    if(inMatch&&!game.result) toast('Salvando partida…');
    const save=inMatch?(game.result?null:await backgroundSnapshot()):undefined;
    if(window.returnToLauncher) {
      if(inMatch) $('operation').hidden=true;
      if(!await window.returnToLauncher(save)&&inMatch) $('operation').hidden=false;
    } else {
      if(save) sessionStorage.setItem('preview-match',save);
      else if(save===null) sessionStorage.removeItem('preview-match');
      $('operation').hidden=true;
      location.replace('desktop/launcher.html');
    }
  } catch {
    if(inMatch) $('operation').hidden=false;
    showNoticeDialog('Retorno interrompido','Salve a partida antes de tentar novamente.');
  } finally {returningToMenu=false;}
}
const entryPage=startRoute?.[2];
if(entryPage==='resume'&&window.onResumeMatch) window.onResumeMatch(loadSnapshot);
else if(entryPage==='resume') {
  let saved;
  try {saved=sessionStorage.getItem('preview-match');} catch {}
  if(saved) loadSnapshot(saved);
  else showPage('lobby');
} else showPage(entryPage==='network'?'lan':entryPage||'home');
accessBrowserSave('readonly',games=>games.getKey(SAVE_KEY)).then(key=>{
  hasIndexedSave=key!==undefined;
  $('continueGame').disabled=!game&&!savedGameAvailable();
  if(currentPage==='load'&&!$('front').hidden) showLibrary('load');
}).catch(()=>{});
restoreLanInvite();
requestAnimationFrame(frame);

window.addEventListener('beforeunload',event=>{
  if(game&&!game.result&&!$('operation').hidden) {
    event.preventDefault();
    event.returnValue='';
  }
});
