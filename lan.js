const CLIENT_VERSION='__CLIENT_VERSION__';
const lanEndpoint='/api/lan';
const lanStorage='star-trek-lan-session';
let lan=null;
const isLanGame=()=>Boolean(game?.config.lan&&game.networkViewer!==undefined);

async function lanRequest(op,body={},connection=lan) {
  if(location.protocol==='file:') throw Error('Abra o jogo pelo servidor LAN no computador anfitrião.');
  const data={op,version:CLIENT_VERSION,...(connection?{code:connection.code,token:connection.token}:{}),...body};
  const response=await fetch(lanEndpoint,{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify(data),cache:'no-store',signal:AbortSignal.timeout(6000)});
  let content;
  try {content=await response.json();} catch {throw Error('Inicie o servidor LAN com node lan-server.js.');}
  if(!response.ok) throw Object.assign(new Error(content.error||'O servidor LAN está indisponível.'),{status:response.status});
  return content;
}
function persistLan(connection) {
  try {
    if(connection) localStorage.setItem(lanStorage,JSON.stringify({id:connection.id,code:connection.code,token:connection.token}));
    if(connection) sessionStorage.setItem(lanStorage,JSON.stringify({id:connection.id,code:connection.code,token:connection.token,notice:connection.notice}));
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
function refreshLanMapPreview(connection,room) {
  if(room.started||connection.previewKey===room.previewKey||connection.previewLoading) return;
  const figure=$('lanMapProfile');
  if(!connection.previewKey) {
    figure.querySelector('figcaption strong').textContent='Prévia do mapa';
    figure.querySelector('figcaption span').textContent='Carregando…';
    figure.querySelector('.zone-key').hidden=true;
    figure.querySelector('[data-map-expand]').disabled=true;
    const canvas=figure.querySelector('canvas');
    canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);
  }
  connection.previewLoading=true;
  lanRequest('preview',{},connection).then(({key,map,sample})=>{
    if(lan!==connection||connection.room?.started||key!==connection.room?.previewKey) return;
    const editor=connection.id===0?makePreviewEditor(connection.room.settings,(target,id,position)=>
      runLanRequest('movePreview',{key,target,id,position})):null;
    renderMapPreview(figure,map,sample,editor);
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
  $('lanGrace').value=room.settings.reconnect??2;
  $('lanGrace').disabled=connection.id!==0||room.started;
  $('lanRoomCode').textContent='Sala '+connection.code;
  renderLanInvite(connection);
  const online=room.members.filter(member=>member.online).length;
  refreshLanMapPreview(connection,room);
  const roster=[
    ...room.members.map(slot=>({...slot,control:'human',difficulty:room.settings.difficulty})),
    ...room.ai.map((slot,index)=>({...slot,name:slot.name||'Comando IA '+(index+1),control:'ai',difficulty:slot.difficulty??-1}))
  ];
  const firstVacant=COLORS.findIndex((_,id)=>!roster.some(slot=>slot.id===id));
  const rows=range(COLORS.length,id=>{
    const slot=roster.find(item=>item.id===id)??{id,name:'Posição '+(id+1),control:'closed',civ:-1,colorId:id+1,team:id+1,difficulty:-1};
    const human=slot.control==='human',editable=!room.started&&(human?id===connection.id:
      connection.id===0&&(slot.control==='ai'||id===firstVacant));
    const role=id===0?'Anfitrião':id===connection.id?'Você':slot.online?'Humano':'Offline';
    return participantRow(slot,roster,{
      editable,toggle:editable&&!human,choices:human?[['human',role]]:undefined,
      difficulties:human?difficultyOptions:[[-1,'Padrão da sala'],...difficultyOptions]
    });
  });
  updateMarkup($('lanMembers'),rows.join(''));
  $('lanMemberCount').textContent=online+' conectados · '+room.ai.length+' IA';
  $('lanCivAdvantages').textContent=CIVS[mine.civ]?.note||'Sua civilização será sorteada no início da partida.';
  if(!previous||previous.started!==room.started||JSON.stringify(previous.settings)!==JSON.stringify(room.settings)) {
    const focus=document.activeElement.id;
    $('lanMatchFields').innerHTML='<div class="fields">'+fields(room.settings,'lan-opt-')+'</div>';
    $('lanRulesFields').innerHTML=lobbyRules(room.settings,'lan-opt-');
    for(const input of $('lanRoom').querySelectorAll('#lanMatchFields :is(input,select),#lanRulesFields input,#lanRulesTitle ~ button')) {
      input.disabled=connection.id!==0||room.started;
    }
    if(focus?.startsWith('lan-opt-')) $(focus)?.focus({preventScroll:true});
  }
  $('lanStart').hidden=connection.id!==0;
  $('lanStart').disabled=online<2||room.started;
  $('lanRoomStatus').textContent=room.started?'Carregando a galáxia…':
    connection.id!==0?'Aguardando o anfitrião iniciar.':online<2?'Aguardando outro jogador na mesma rede.':
    online!==room.members.length?'Somente os participantes conectados entrarão.':'Todos os jogadores estão conectados.';
}
function enterLan(connection,room=null) {
  connection.room=null;
  connection.version=0;
  connection.notice??=0;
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
function setupLanDiscovery() {
  const desktop=window.lanBrowser;
  if(!desktop&&!['http:','https:'].includes(location.protocol)) return;
  const panel=$('lanDiscovery'),status=$('lanSearch'),list=$('lanFound');
  let timer,generation=0,previous='',joining=false;
  const retry=$('lanRefresh'),empty=$('lanEmpty');
  retry.onclick=()=>{clearTimeout(timer);refresh(++generation);};
  async function refresh(id) {
    retry.disabled=true;
    try {
      const rooms=desktop?await desktop.scan():await lanRequest('list',{},null);
      if(id!==generation||joining) return;
      empty.hidden=rooms.length>0;
      const signature=JSON.stringify(rooms);
      if(signature!==previous) {
        previous=signature;
        list.replaceChildren();
        for(const room of rooms) {
          const button=document.createElement('button'),label=document.createElement('span');
          button.type='button';
          button.className='secondary';
          const details=document.createElement('small');
          details.textContent=room.count+'/8 jogadores'+(room.address?'  ·  '+room.address:'');
          label.append(room.name,details);
          const action=document.createElement('strong');
          action.textContent='Entrar →';
          button.append(label,action);
          button.onclick=async()=>{
            if(joining) return;
            joining=true;action.textContent='Entrando…';
            button.disabled=true;
            try {
              if(desktop) {
                if(!await desktop.join(room.invite)) throw Error();
              } else {
                $('lanCode').value=room.code;
                await createOrJoinLan('join');
              }
            } catch {status.textContent='Não foi possível entrar. Confira se a sala continua aberta.';}
            finally {joining=false;button.disabled=false;action.textContent='Entrar →';}
          };
          list.append(button);
        }
      }
      const message=rooms.length?(rooms.length===1?'1 partida encontrada':rooms.length+' partidas encontradas'):
        (desktop?'Nenhuma sala encontrada. Confira se todos estão na mesma rede e na mesma versão.':'Nenhuma sala aberta neste servidor.')+' A busca continua automaticamente.';
      if(status.textContent!==message) status.textContent=message;
    } catch {
      if(id!==generation) return;
      list.replaceChildren();
      previous='';
      empty.hidden=false;
      status.textContent='Busca indisponível. Tentando novamente…';
    } finally {
      if(id===generation) {retry.disabled=false;timer=setTimeout(()=>refresh(id),2500);}
    }
  }
  function sync() {
    clearTimeout(timer);
    generation++;
    panel.hidden=document.hidden||$('front').hidden||$('lan').hidden||$('lanEntry').hidden;
    previous='';
    list.replaceChildren();
    if(!panel.hidden) {
      empty.hidden=false;status.textContent='Buscando partidas na rede local…';
      refresh(generation);
    }
  }
  const observer=new MutationObserver(sync);
  for(const el of [$('front'),$('lan'),$('lanEntry')]) observer.observe(el,{attributeFilter:['hidden']});
  document.addEventListener('visibilitychange',sync);
  sync();
}
window.addEventListener('DOMContentLoaded',setupLanDiscovery);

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
    } catch(error) {
      if(lan===connection) {
        lanMessage(error.message);
        if(op==='movePreview') mapOverviewStatus(error.message);
      }
    }
  });
}

function unpackLanFog(encoded,size) {
  const bytes=atob(encoded);
  const array=new Uint8Array(size);
  for(let i=0;i<size;i++) array[i]=(bytes.charCodeAt(i>>3)>>(i%8))&1;
  return array;
}
function applyLanFrame(connection,frame) {
  const restarted=connection.inMatch&&connection.epoch!==frame.epoch;
  const opening=!connection.inMatch||restarted;
  const geo=frame.meta;
  if(opening&&!geo) throw Error('O servidor não enviou o mapa completo.');
  if(geo) connection.collections={};
  const collections=connection.collections;
  const oldPoses=!geo?new Map([...game.units,...game.guidedMissiles].map(unit=>[unit.id,renderShipPose(unit)])):new Map();
  let movedWorld=false;
  for(const [key,changes] of Object.entries(frame.records)) {
    const entries=collections[key]??=new Map();
    for(const [id,value] of changes) {
      if(!value) entries.delete(id);
      else if(entries.has(id)) {
        const previous=entries.get(id);
        if(key==='planets'&&(previous.x!==value.x||previous.y!==value.y||previous.special!==value.special||previous.r!==value.r)) movedWorld=true;
        if(key==='buildings') {
          if(previous.x!==value.x||previous.y!==value.y) {
            const {x,y}=renderShipPose(previous);
            oldPoses.set(id,{x,y,time:frame.summary.time});
          }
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
    connection.solo=!connection.inMatch?{game,runtime}:connection.solo;
    game={...geo,networkViewer:connection.id,groups:opening?{}:game.groups,markers:opening?[]:game.markers,
      logs:opening?[]:game.logs,camera:null,marketPrices:frame.summary.marketPrices};
  }
  for(const [key,entries] of Object.entries(collections)) {
    if(['charts','research','resources','statistics'].includes(key)) continue;
    if(key!=='fog'&&(geo||frame.records[key].length)) game[key]=[...entries.values()];
  }
  Object.assign(game,summary);
  const viewer=game.players.find(p=>p.id===connection.id);
  for(const key of ['charts','research','resources','statistics']) Object.assign(viewer,collections[key].get(connection.id));
  if(geo) {
    for(const player of game.players) player.explored=new Uint8Array(game.fogCells**2);
    initRuntime();
  }
  if(frame.records.fog.length) runtime.visionVersion++;
  for(const [id,fog] of frame.records.fog) if(fog) {
    const explored=unpackLanFog(fog.explored,game.fogCells**2);
    const visible=unpackLanFog(fog.visible,game.fogCells**2);
    const before=faction(id).explored,old=runtime.fog.get(id);
    const layers=Object.values(runtime.fogRasters||{}).filter(layer=>layer.sources.has(id));
    if(!geo&&layers.length) for(let i=0;i<visible.length;i++) {
      if(visible[i]!==old[i]||explored[i]!==before[i]) for(const layer of layers) layer.dirty.add(i);
    }
    faction(id).explored=explored;
    runtime.fog.set(id,visible);
  }
  if(!geo&&(movedWorld||frame.records.planets.some(([id,value])=>!value||!runtime.planets.has(id)))) {
    runtime.frozenWorlds=null;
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
    const seen=notice.id<=connection.notice;
    if(seen&&!opening) continue;
    connection.notice=Math.max(connection.notice,notice.id);
    if(notice.type==='ship-loss') {
      logShipLoss(notice.kind,notice.time,notice.count,seen);
      continue;
    }
    appendLog({time:game.time,...notice});
    if(seen) continue;
    toast(notice.message,notice.type);
    if(notice.sound!=='attack'&&notice.sound!=='meteor') playSound(notice.sound);
  }
  if(frame.notices.length) persistLan(connection);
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
  const started=performance.now();
  let delay=350;
  try {
    if(!connection.room?.started) {
      const room=await lanRequest('room',{},connection);
      if(lan!==connection) return;
      renderLanRoom(connection,room);
    }
    if(connection.room?.started) {
      const state=await lanRequest('state',{since:connection.version,epoch:connection.epoch,notice:connection.notice},connection);
      if(lan!==connection) return;
      connection.rtt=performance.now()-started;
      connection.paused=state.paused;
      if(!state.frozen&&(state.meta||state.version!==connection.version)) {
        if(state.epoch!==connection.epoch) connection.notice=0;
        applyLanFrame(connection,state);
        connection.epoch=state.epoch;
      }
      const host=connection.canSave=connection.id===state.hostId;
      $('lanMatchStatus').textContent=state.paused?(host&&state.paused!=='Reconexão'?'Retomar':state.paused):host?'LAN · Salvar':'LAN';
      $('lanMatchStatus').title=state.paused||(host?'Salvar partida no servidor':'Partida em rede');
      $('lanMatchStatus').disabled=!host||state.paused==='Reconexão';
      delay=Math.max(35,105-(performance.now()-started));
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
    const batch=++connection.batch,epoch=connection.epoch;
    connection.writing=connection.writing.then(async()=>{
      if(lan!==connection) return;
      let result;
      try {result=await lanRequest('orders',{batch,actions,epoch},connection);}
      catch(error) {
        if(error.status||lan!==connection) throw error;
        result=await lanRequest('orders',{batch,actions,epoch},connection);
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

$('lanEntry').addEventListener('submit',event=>{event.preventDefault();createOrJoinLan('join');});
if(!window.lanBrowser) $('lanCreate').addEventListener('click',()=>createOrJoinLan('create'));
$('lanBack').addEventListener('click',()=>leaveLan());
$('lanLeave').addEventListener('click',()=>leaveLan({page:'lan'}));
$('lanStart').addEventListener('click',()=>{unlockAudio();runLanRequest('start',{});});
function updateLanParticipant(control) {
  const room=lan?.room;
  if(!room||room.started||control.disabled) return;
  const id=Number(control.dataset.slot),field=control.dataset.field;
  const value=field==='name'||field==='control'?control.value:Number(control.value);
  if(id===lan.id) {
    runLanRequest('profile',{[field]:value});
    return;
  }
  if(lan.id!==0||room.members.some(member=>member.id===id)) return;
  const ai=room.ai.map(slot=>({...slot}));
  const index=ai.findIndex(slot=>slot.id===id);
  if(index===-1) ai.push({});
  else if(!field||field==='control'&&value==='closed') ai.splice(index,1);
  else ai[index][field]=value;
  runLanRequest('roster',{ai});
}
$('lanMembers').addEventListener('change',event=>{
  if(event.target.matches('[data-field]')) updateLanParticipant(event.target);
});
$('lanMembers').addEventListener('click',event=>{
  const toggle=event.target.closest('[data-toggle]');
  if(toggle) updateLanParticipant(toggle);
});
$('lanNetwork').addEventListener('change',()=>{
  if(!lan) return;
  lan.inviteAddress=$('lanNetwork').value;
  renderLanInvite(lan);
});
bindRuleButtons('lanRulesTitle','lanRulesFields',changes=>{
  if(lan?.id===0&&!lan.room.started) runLanRequest('settings',{settings:{...lan.room.settings,...changes}});
});
$('lanRoom').addEventListener('change',event=>{
  if(lan?.id!==0||!event.target.dataset.key) return;
  const settings={...lan.room.settings};
  for(const field of $('lanRoom').querySelectorAll('[data-key]')) {
    const key=field.dataset.key;
    settings[key]=key==='reconnect'?Number(field.value)||field.value:key==='domination'?dominationPercent(field.valueAsNumber):Object.hasOwn(MODE_SETTINGS,key)?modeSetting(key,field.valueAsNumber):field.type==='checkbox'?field.checked:
      typeof settings[key]==='number'?Number(field.value):field.value;
  }
  normalizeHordeInterval(settings);
  if($('lan-opt-hordeSeconds')) $('lan-opt-hordeSeconds').value=settings.hordeSeconds;
  if(event.target.dataset.key==='maxStage'&&settings.stage>settings.maxStage) {
    settings.stage=settings.maxStage;
    $('lan-opt-stage').value=String(settings.stage);
  }
  if(event.target.dataset.key==='stage'&&settings.maxStage<settings.stage) {
    settings.maxStage=settings.stage;
    $('lan-opt-maxStage').value=String(settings.maxStage);
  }
  runLanRequest('settings',{settings});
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
$('lanMatchStatus').onclick=async()=>{
  if(!lan?.canSave) return;
  try {
    const result=await lanRequest('checkpoint');
    toast(result.saved?'Partida salva no servidor.':'Partida retomada.');
  } catch(error) {toast(error.message,'warn');}
};
function restoreLanInvite() {
  try {
    const saved=JSON.parse(localStorage.getItem(lanStorage));
    if(saved&&location.protocol!=='file:') {
      $('lanResume').hidden=false;
      $('lanResume').textContent='Retomar '+saved.code;
      $('lanResume').onclick=()=>{if(!lan) enterLan({...saved});};
    }
  } catch {}
  const code=new URLSearchParams(location.search).get('lan')?.toUpperCase();
  if(!code||!/^[A-F0-9]{8}$/.test(code)) return;
  $('lanCode').value=code;
  showPage('lan');
  const saved=readLanSession();
  if(saved?.code===code) enterLan(saved);
}
