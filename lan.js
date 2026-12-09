const lanEndpoint='/api/lan';
const lanStorage='star-trek-lan-session';
let lan=null;
const isLanGame=()=>Boolean(game?.config.lan&&game.networkViewer!==undefined);

async function lanRequest(op,body={},connection=lan) {
  if(location.protocol==='file:') throw Error('Abra o jogo pelo servidor LAN no computador anfitrião.');
  const data={op,...(connection?{code:connection.code,token:connection.token}:{}),...body};
  const response=await fetch(lanEndpoint,{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(data),cache:'no-store',signal:AbortSignal.timeout(6000)});
  let content;
  try {content=await response.json();} catch {throw Error('Inicie o servidor LAN com node lan-server.js.');}
  if(!response.ok) throw Object.assign(new Error(content.error||'O servidor LAN está indisponível.'),{status:response.status});
  return content;
}
function persistLan(connection) {
  try {
    if(connection) sessionStorage.setItem(lanStorage,JSON.stringify({id:connection.id,code:connection.code,token:connection.token}));
    else sessionStorage.removeItem(lanStorage);
  } catch {}
}
function readLanSession() {
  try {return JSON.parse(sessionStorage.getItem(lanStorage)||'null');} catch {return null;}
}
function renderLanInvite(connection) {
  const invite=new URL(location.pathname,location.origin);
  const {info,code}=connection;
  const adapters=info?.adapters??(info?.addresses||[]).map(address=>({name:'Adaptador',address,preferred:false}));
  const currentAdapter=adapters.find(adapter=>adapter.address===invite.hostname);
  const localHost=/^127\./.test(invite.hostname)||['localhost','[::1]','[::]','0.0.0.0'].includes(invite.hostname);
  const detectingIP=info===undefined&&/^(?:\d{1,3}\.){3}\d{1,3}$/.test(invite.hostname);
  const field=$('lanInvite'), network=$('lanNetwork'), help=$('lanInviteHelp');
  let address=invite.hostname,message='';
  $('lanNetworkField').hidden=true;
  invite.searchParams.set('lan',code);
  if(localHost||currentAdapter||detectingIP) {
    const manual=adapters.find(adapter=>adapter.address===connection.inviteAddress);
    const selected=manual||(currentAdapter?.preferred?currentAdapter:adapters.find(adapter=>adapter.preferred));
    address=selected?.address||'';
    if(adapters.length>1||adapters.length&&!address) {
      $('lanNetworkField').hidden=false;
      const choices=[['','Selecione o Wi-Fi ou a Ethernet'],...adapters.map(adapter=>
        [adapter.address,adapter.name+' · '+adapter.address+(adapter.preferred?'':' · Outro adaptador')])];
      updateMarkup(network,selectOptions(choices,address));
      network.value=address;
      message='Escolha o adaptador da rede em que os outros dispositivos estão conectados.';
    } else if(!adapters.length) {
      message=info===undefined?'Buscando os endereços do anfitrião…':
        'O servidor não encontrou um endereço IPv4. Confira o Wi-Fi ou a Ethernet do computador anfitrião.';
    }
    if(address) {
      invite.protocol='http:';
      invite.hostname=address;
      invite.port=info.port;
    }
  }
  field.value=address?invite.href:'';
  field.placeholder=address?'':'Aguardando um endereço da rede';
  $('lanCopy').disabled=!address;
  help.hidden=!message;
  if(help.textContent!==message) help.textContent=message;
}
function lanMessage(message='') {$('lanMessage').textContent=message;}
const lanCivBadge=id=>'<canvas class="lan-civ-badge" data-lan-civ-badge="'+id+'" width="24" height="24" aria-hidden="true"></canvas>';
function paintLanCivBadges(panel) {
  for(const icon of panel.querySelectorAll('[data-lan-civ-badge]')) paintCivilizationBadge(icon,Number(icon.dataset.lanCivBadge));
}
const lanTeamSwatch=()=>'<span class="lan-team-swatch" aria-hidden="true"></span>';
function refreshLanMapPreview(connection,room) {
  if(room.started||connection.previewKey===room.previewKey||connection.previewLoading) return;
  const figure=$('lanMapProfile');
  if(!connection.previewKey) {
    figure.querySelector('figcaption strong').textContent='Prévia do mapa';
    figure.querySelector('figcaption span').textContent='Carregando…';
    figure.querySelector('.zone-key').hidden=true;
    const canvas=figure.querySelector('canvas');
    canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);
  }
  connection.previewLoading=true;
  lanRequest('preview',{},connection).then(({key,map,sample})=>{
    if(lan!==connection||connection.room?.started||key!==connection.room?.previewKey) return;
    renderMapPreview(figure,map,sample);
    connection.previewKey=key;
  }).catch(()=>{
    if(lan===connection&&!connection.previewKey) figure.querySelector('figcaption span').textContent='Prévia indisponível';
  }).finally(()=>{connection.previewLoading=false;});
}
function renderLanRoom(connection,room) {
  const previous=connection.room;
  if(previous&&previous.revision>room.revision) return;
  connection.room=room;
  const mine=room.members.find(member=>member.id===connection.id);
  $('lanEntry').hidden=true;$('lanRoom').hidden=false;
  $('lanRoomCode').textContent='Sala '+connection.code;
  renderLanInvite(connection);
  const online=room.members.filter(member=>member.online).length;
  const free=COLORS.length-room.members.length;
  const ai=room.ai;
  $('lanAICount').textContent=ai.length;
  refreshLanMapPreview(connection,room);
  const roster=[...room.members,...ai];
  const members=$('lanMembers');
  const cards=roster.map((slot,index)=>{
    const automated=index>=room.members.length;
    const color=TEAMS[slot.colorId],civ=CIVS[slot.civ]?.people||'Civilização aleatória';
    const roles=automated?['IA',DIFFICULTIES[slot.difficulty??room.settings.difficulty]]:
      [slot.id===connection.id?'Você':'',slot.id===0?'Anfitrião':'',slot.online?'':'Desconectado'].filter(Boolean);
    return '<li class="lan-member'+(!automated&&!slot.online?' lan-offline':'')+'" style="--team-color:'+color.color+'">'+
      lanCivBadge(slot.civ)+'<div class="lan-member-details"><strong>'+safe(slot.name||'Comando IA '+(index-room.members.length+1))+
      '</strong><small>'+[civ,...roles].join(' · ')+'</small></div><span class="lan-member-team">'+lanTeamSwatch()+
      color.name+' · Equipe '+slot.team+'</span></li>';
  }).join('');
  if(updateMarkup(members,cards)) paintLanCivBadges(members);
  $('lanMemberCount').textContent=online+' / 8 conectados';
  $('lanCiv').disabled=room.started;
  $('lanCiv').querySelector('input[value="'+mine.civ+'"]').checked=true;
  $('lanColorSwatch').style.setProperty('--team-color',TEAMS[mine.colorId].color);
  updateMarkup($('lanColor'),selectOptions(availableColors(mine,roster),mine.colorId));
  updateMarkup($('lanTeam'),selectOptions(teamOptions,mine.team));
  for(const id of ['lanColor','lanTeam']) $(id).disabled=room.started;
  $('lanCivAdvantages').textContent=CIVS[mine.civ]?.note||'A civilização será sorteada no início da partida.';
  const aiOptions=selectOptions(range(free+1,value=>[value,value]),ai.length);
  updateMarkup($('lanAI'),aiOptions);
  updateMarkup($('lanAISlots'),ai.map((slot,index)=>{
    const field=(name,label,options,value)=>'<label class="field">'+label+'<select data-ai="'+name+'">'+
      selectOptions(options,value)+'</select></label>';
    return '<fieldset class="lan-ai-slot"'+(connection.id!==0||room.started?' disabled':'')+'><legend>Comando IA '+(index+1)+'</legend>'+
      '<label class="field">Nome<input data-ai="name" maxlength="22" value="'+safe(slot.name)+'" placeholder="Comando IA '+(index+1)+'"></label>'+
      field('civ','Civilização',lanCivilizations,slot.civ)+field('colorId','Cor da frota',availableColors(slot,roster),slot.colorId)+
      field('team','Equipe',teamOptions,slot.team)+
      field('difficulty','Dificuldade',[[-1,'Padrão da sala'],...DIFFICULTIES.map((label,id)=>[id,label])],slot.difficulty??-1)+'</fieldset>';
  }).join(''));
  if(!previous||previous.started!==room.started||JSON.stringify(previous.settings)!==JSON.stringify(room.settings)) {
    const settings=$('lanSettings');
    const openField=settings.contains(document.activeElement)?document.activeElement.id:'';
    $('lanMatchFields').innerHTML='<div class="fields">'+fields(room.settings,'lan-opt-')+'</div>';
    $('lanRulesFields').innerHTML=lobbyRules(room.settings,'lan-opt-');
    for(const input of settings.querySelectorAll('input,select')) input.disabled=connection.id!==0||room.started;
    if(openField) $(openField)?.focus({preventScroll:true});
  }
  const stage=$('lan-opt-stage'),maxStage=$('lan-opt-maxStage');
  if(stage) stage.value=String(room.settings.stage);
  if(maxStage) maxStage.value=String(room.settings.maxStage);
  $('lanAI').disabled=connection.id!==0||room.started;
  $('lanStart').hidden=connection.id!==0;
  $('lanStart').disabled=online<2||room.started;
  $('lanRoomStatus').textContent=room.started?'Carregando a galáxia…':
    connection.id!==0?'Aguardando o anfitrião iniciar.':online<2?'Aguardando outro jogador na mesma rede.':
    online!==room.members.length?'Somente os participantes conectados entrarão.':'Todos os jogadores estão conectados.';
}
function enterLan(connection,room=null) {
  connection.room=null;
  connection.version=0;
  connection.notice=0;
  connection.batch=Date.now()*1000;
  connection.writing=Promise.resolve();
  connection.actions=[];
  connection.lastFrame=0;
  connection.solo={game,runtime};
  lan=connection;
  const url=new URL(location.href);
  url.searchParams.set('lan',connection.code);
  if(location.protocol!=='file:') history.replaceState(null,'',url);
  persistLan(connection);
  showPage('lan');
  if(room) renderLanRoom(connection,room);
  fetch('/api/lan/info',{signal:AbortSignal.timeout(4000)}).then(res=>res.ok?res.json():null).catch(()=>null).then(info=>{
    connection.info=info;
    if(lan===connection&&connection.room) renderLanInvite(connection);
  });
  pollLan(connection);
}
function leaveLan({notify=true,page='home',message=''}={}) {
  const connection=lan;
  if(connection&&notify) lanRequest('leave',{},connection).catch(()=>{});
  if(connection?.inMatch) {
    game=connection.solo.game;runtime=connection.solo.runtime;
  }
  lan=null;persistLan(null);
  const url=new URL(location.href);
  url.searchParams.delete('lan');
  if(location.protocol!=='file:') history.replaceState(null,'',url);
  if($('modal').open) $('modal').close();
  if($('researchPanel').open) $('researchPanel').close();
  $('lanEntry').hidden=false;$('lanRoom').hidden=true;
  showPage(page);
  lanMessage(message);
}
async function createOrJoinLan(op) {
  if(lan||$('lanEntry').ariaBusy==='true') return;
  const code=$('lanCode').value.trim().toUpperCase();
  if(op==='join'&&!/^[A-F0-9]{8}$/.test(code)) {lanMessage('Digite o código de oito caracteres da sala.');return;}
  unlockAudio();
  $('lanEntry').ariaBusy='true';
  lanMessage('Conectando ao servidor LAN…');
  try {
    const result=await lanRequest(op,{name:$('lanName').value,...(op==='join'?{code}:{})},null);
    lanMessage('');
    enterLan({code:result.room.code,token:result.token,id:result.id},result.room);
  } catch(error) {
    lanMessage(error.message);
  } finally {$('lanEntry').ariaBusy='false';}
}
function runLanRequest(op,body) {
  const connection=lan;
  if(!connection) return;
  connection.pending=(connection.pending||Promise.resolve()).then(async()=>{
    if(lan!==connection) return;
    try {
      const room=await lanRequest(op,body,connection);
      if(lan===connection) {lanMessage('');renderLanRoom(connection,room);}
    } catch(error) {if(lan===connection) lanMessage(error.message);}
  });
}

function unpackLanFog(encoded,size) {
  const bytes=atob(encoded);
  const array=new Uint8Array(size);
  for(let i=0;i<size;i++) array[i]=(bytes.charCodeAt(i>>3)>>(i%8))&1;
  return array;
}
function applyLanFrame(connection,frame) {
  const opening=!connection.inMatch;
  const geo=frame.meta;
  if(opening&&!geo) throw Error('O servidor não enviou o mapa completo.');
  if(geo) connection.collections={};
  const collections=connection.collections;
  const oldPoses=!geo?new Map([...game.units,...game.guidedMissiles].map(unit=>[unit.id,renderShipPose(unit)])):new Map();
  for(const [key,changes] of Object.entries(frame.records)) {
    const entries=collections[key]??=new Map();
    for(const [id,value] of changes) {
      if(!value) entries.delete(id);
      else if(entries.has(id)) {
        const previous=entries.get(id);
        if(key==='buildings') {
          const tasks=new Map(previous.queue.map(task=>[task.id,task]));
          value.queue=value.queue.map(task=>tasks.has(task.id)?Object.assign(tasks.get(task.id),task):task);
        }
        if(key!=='fog') for(const field of Object.keys(previous)) {
          if(!Object.hasOwn(value,field)&&!(key==='players'&&field==='explored')) delete previous[field];
        }
        Object.assign(previous,value);
      }
      else entries.set(id,value);
    }
  }
  const {layout,effects,scanFlashes,...summary}=frame.summary;
  if(geo) {
    connection.solo=opening?{game,runtime}:connection.solo;
    game={...geo,networkViewer:connection.id,groups:opening?{}:game.groups,markers:opening?[]:game.markers,
      logs:opening?[]:game.logs,camera:null,marketPrices:frame.summary.marketPrices};
  }
  for(const [key,entries] of Object.entries(collections)) {
    if(key!=='fog'&&(geo||frame.records[key].length)) game[key]=[...entries.values()];
  }
  Object.assign(game,summary);
  if(geo) {
    for(const player of game.players) player.explored=new Uint8Array(game.fogCells**2);
    initRuntime();
  }
  if(frame.records.fog.length) runtime.visionVersion++;
  for(const [id,fog] of frame.records.fog) if(fog) {
    faction(id).explored=unpackLanFog(fog.explored,game.fogCells**2);
    runtime.fog.set(id,unpackLanFog(fog.visible,game.fogCells**2));
  }
  if(!geo&&frame.records.planets.some(([id,value])=>!value||!runtime.planets.has(id))) {
    runtime.planets=new Map(game.planets.map(planet=>[planet.id,planet]));
    runtime.staticGrid=new Sectors();
    for(const planet of game.planets) runtime.staticGrid.add(planet);
  }
  if(runtime.layoutVersion!==layout||frame.records.buildings.length) {
    runtime.wallNetwork=null;
    runtime.refineryNetwork=null;
  }
  runtime.layoutVersion=layout;
  runtime.effects=effects;
  runtime.scanFlashes=new Map(scanFlashes);
  runtime.combatAlert=human().combatAlert;
  runtime.entities=new Map([...game.units,...game.buildings,...game.meteors].map(entity=>[entity.id,entity]));
  runtime.shipPoses=oldPoses;
  runtime.nextIndex=game.time+.34;
  rebuildSectors();countFleetUpkeep();
  if(geo&&!opening&&ui.star) ui.star=game.stars.find(star=>star.id===ui.star.id)||null;
  const result=game.lanWinners?(game.lanWinners.includes(connection.id)?'win':'defeat'):null;
  const newlyFinished=result&&!game.result;
  game.result=result;
  connection.version=frame.version;
  connection.lastFrame=performance.now();
  if(opening) {
    connection.inMatch=true;
    unlockAudio();openOperation(false);
  } else if(newlyFinished) revealResult();
  for(const notice of frame.notices) {
    connection.notice=Math.max(connection.notice,notice.id);
    game.logs.push({time:game.time,...notice});
    if(game.logs.length>130) game.logs.shift();
    toast(notice.message,notice.type);
    if(notice.sound!=='attack'&&notice.sound!=='meteor') playSound(notice.sound);
  }
  const signals=frame.planetSignals||[];
  const previous=game.planetSignals||[];
  game.planetSignals=signals;
  if(previous.length!==signals.length||signals.some((signal,index)=>signal.id!==previous[index]?.id)) {
    ui.miniDirty=true;
    const ids=new Set(signals.map(signal=>String(signal.id)));
    for(const notice of $('notices').querySelectorAll('[data-planet-signal]')) {
      if(!ids.has(notice.dataset.planetSignal)) notice.remove();
    }
    const seen=new Set(previous.map(signal=>signal.id));
    for(const signal of signals) if(!seen.has(signal.id)) showPlanetSignalNotice(signal);
  }
}
async function pollLan(connection) {
  if(lan!==connection) return;
  let delay=350;
  try {
    if(!connection.room?.started) {
      const room=await lanRequest('room',{},connection);
      if(lan!==connection) return;
      renderLanRoom(connection,room);
    }
    if(connection.room?.started) {
      const state=await lanRequest('state',{since:connection.version,notice:connection.notice},connection);
      if(lan!==connection) return;
      if(state.version!==connection.version) applyLanFrame(connection,state);
      $('lanMatchStatus').textContent='LAN';
      delay=85;
    }
  } catch(error) {
    if(lan!==connection) return;
    if([401,404].includes(error.status)) {
      leaveLan({notify:false,page:'lan',message:error.message});return;
    }
    if(connection.inMatch) $('lanMatchStatus').textContent='LAN · Reconectando';
    else lanMessage(error.message);
    delay=1000;
  }
  setTimeout(()=>pollLan(connection),delay);
}

function submitLanAction(action) {
  if(!lan?.inMatch||human().defeated||game.result) return false;
  const connection=lan;
  connection.actions.push(action);
  if(connection.actions.length===1) queueMicrotask(()=>{
    const actions=connection.actions.splice(0);
    const batch=++connection.batch;
    connection.writing=connection.writing.then(async()=>{
      if(lan!==connection) return;
      let result;
      try {result=await lanRequest('orders',{batch,actions},connection);}
      catch(error) {
        if(error.status||lan!==connection) throw error;
        result=await lanRequest('orders',{batch,actions},connection);
      }
      if(lan===connection&&result.rejected) toast('Uma ou mais ordens já não estão disponíveis.','warn');
    }).catch(()=>{if(lan===connection) toast('Não foi possível enviar a ordem LAN.','warn');});
  });
  return true;
}
const gameAction = (type,data,offline) => isLanGame()?submitLanAction({type,...data}):offline();
const orderShip = (ship,order,append=false) =>
  gameAction('order',{entity:ship.id,order,append},()=>command(ship,order,append));
const orderFleetMode = (ship,mode,value,append=false) =>
  gameAction('fleet',{entity:ship.id,mode,value,append},()=>configureFleetShip(ship,mode,value,append));
const orderProduction = (building,job,key) => building&&
  gameAction('queue',{entity:building.id,job,key},()=>enqueue(building,job,key));
const orderRally = (building,order) =>
  gameAction('rally',{entity:building.id,order},()=>{building.rally=order;});

const lanCivilizations=[[-1,'Aleatória'],...CIVS.map((civ,id)=>[id,civ.name])];
$('lanCivOptions').innerHTML=[...CIVS.map((civ,id)=>({...civ,id})),{id:-1,name:'Civilização aleatória',people:'Aleatória',theme:'#c8a6f5'}]
  .map(({id,name,people,theme,note})=>'<label class="lan-option" style="--choice-color:'+theme+'" title="'+safe(note?name+' · '+note:name)+'">'+
    '<input class="visually-hidden" type="radio" name="lan-civ" value="'+id+'"><span class="lan-option-face">'+
    lanCivBadge(id)+'<span>'+safe(people)+'</span></span></label>').join('');
paintLanCivBadges($('lanCivOptions'));
$('lanEntry').addEventListener('submit',event=>{event.preventDefault();createOrJoinLan('join');});
$('lanCreate').addEventListener('click',()=>createOrJoinLan('create'));
$('lanBack').addEventListener('click',()=>leaveLan());
$('lanLeave').addEventListener('click',()=>leaveLan({page:'lan'}));
$('lanStart').addEventListener('click',()=>{unlockAudio();runLanRequest('start',{});});
$('lanCiv').addEventListener('change',event=>{
  const civ=Number(event.target.value);
  $('lanCivAdvantages').textContent=CIVS[civ]?.note||'A civilização será sorteada no início da partida.';
  runLanRequest('profile',{civ});
});
$('lanColor').addEventListener('change',event=>runLanRequest('profile',{colorId:Number(event.target.value)}));
$('lanTeam').addEventListener('change',event=>runLanRequest('profile',{team:Number(event.target.value)}));
$('lanNetwork').addEventListener('change',()=>{
  if(!lan) return;
  lan.inviteAddress=$('lanNetwork').value;
  renderLanInvite(lan);
});
$('lanConfig').addEventListener('change',event=>{
  if(lan?.id!==0) return;
  const settings={...lan.room.settings};
  for(const field of $('lanSettings').querySelectorAll('[data-key]')) {
    const key=field.dataset.key;
    settings[key]=key==='domination'?dominationPercent(field.valueAsNumber):Object.hasOwn(MODE_SETTINGS,key)?modeSetting(key,field.valueAsNumber):field.type==='checkbox'?field.checked:key==='grouped'?Boolean(Number(field.value)):
      typeof settings[key]==='number'?Number(field.value):field.value;
  }
  normalizeHordeInterval(settings);
  $('lan-opt-hordeSeconds').value=settings.hordeSeconds;
  if(event.target.dataset.key==='maxStage'&&settings.stage>settings.maxStage) {
    settings.stage=settings.maxStage;
    $('lan-opt-stage').value=String(settings.stage);
  }
  if(event.target.dataset.key==='stage'&&settings.maxStage<settings.stage) {
    settings.maxStage=settings.stage;
    $('lan-opt-maxStage').value=String(settings.maxStage);
  }
  const rows=$('lanAISlots').querySelectorAll('fieldset');
  const ai=range(Number($('lanAI').value),index=>{
    const fields=rows[index];
    if(!fields) return {civ:-1,team:null,difficulty:null};
    const read=name=>fields.querySelector('[data-ai="'+name+'"]');
    const difficulty=Number(read('difficulty').value);
    return {name:read('name').value,colorId:Number(read('colorId').value),
      civ:Number(read('civ').value),team:Number(read('team').value),difficulty:difficulty<0?null:difficulty};
  });
  runLanRequest('settings',{settings,ai});
});
$('lanCopy').addEventListener('click',async()=>{
  const input=$('lanInvite');
  if(!input.value) return;
  try {await navigator.clipboard.writeText(input.value);lanMessage('Convite copiado.');}
  catch {
    input.closest('details').open=true;
    input.focus();input.select();
    if(document.execCommand('copy')) lanMessage('Convite copiado.');
    else lanMessage('Copie o endereço selecionado e envie aos outros jogadores.');
  }
});
function restoreLanInvite() {
  const code=new URLSearchParams(location.search).get('lan')?.toUpperCase();
  if(!code||!/^[A-F0-9]{8}$/.test(code)) return;
  $('lanCode').value=code;
  showPage('lan');
  const saved=readLanSession();
  if(saved?.code===code) enterLan(saved);
}
