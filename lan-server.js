'use strict';

const http=require('node:http');
const crypto=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const vm=require('node:vm');
const {performance}=require('node:perf_hooks');
const {gzipSync}=require('node:zlib');

const PORT=Number(process.env.PORT||3000);
if(!Number.isInteger(PORT)||PORT<1||PORT>65535) {
  console.error('Defina PORT com um número de 1 a 65535.');
  process.exit(1);
}
function createServer(content=__dirname,version=require('./package.json').version,saveDir=path.join(os.homedir(),'.star-trek-empires','lan')) {
const MAX_ROOMS=8;
const ONLINE_MS=12000;
const IDLE_MS=120000; // Disconnected players have two minutes to resume the match.
const MAX_BODY=512*1024;
const REPLICA_HISTORY=240;
const html=path.join(content,'meridiano-estelar.html');
const core=new vm.Script(['data','simulation','stellar','meteors','walls','game-modes','ai','lan-actions']
  .map(name=>fs.readFileSync(path.join(content,name+'.js'),'utf8')).join('\n')+
  '\nglobalThis.engine={restore:s=>{game=s;initRuntime();rebuildSectors();updateVision();updateLogistics();return game},flushWarpDiscovery,gasZone,editGalaxy,createGame,restartRoster,generateGalaxy,generateCaptureZones,moveMapPreviewPoint,startPlacements:START_PLACEMENTS,zoneLayouts:ZONE_LAYOUTS,tick,applyLanAction,ally,visibleEntity,fogAt,known,fogCellSize:FOG_SIZE,activeScanner,scanProgress,planetAt,dominationCounts,modeStandings,surrenderPlayer,normalizeHordeInterval,state:()=>game,runtime:()=>runtime,step:SIMULATION_STEP,defaults:DEFAULTS,colors:COLORS,civilizations:CIVS.length,teams:TEAMS.length,unlimitedInitial:UNLIMITED_INITIAL,shapes:MAP_SHAPES.map(([id])=>id),mapSizes:WORLD.length,modeSettings:MODE_SETTINGS,extraModes:EXTRA_MODES};');
const template=vm.createContext();
core.runInContext(template);
const {defaults,colors,civilizations,teams,mapSizes,modeSettings,extraModes,startPlacements,zoneLayouts}=template.engine;
const validCiv=value=>Number.isInteger(value)&&value>=-1&&value<civilizations;
const validTeam=value=>Number.isInteger(value)&&value>=1&&value<teams;
const defaultAI=()=>({name:'',civ:-1,team:null,colorId:null,difficulty:null});
const rooms=new Map();

const settingOptions={
  reconnect:[2,5,10,'pause','ai'],
  shape:template.engine.shapes,
  map:['frontier','core','islands','void','rich','hostile','quadrants','random'],
  startPlacement:startPlacements.map(([id])=>id),zoneLayout:zoneLayouts.map(([id])=>id),
  size:Array.from({length:mapSizes},(_,index)=>index),density:[.72,1,1.3],deposits:[.6,1,1.65],initial:[.55,1,2.35,template.engine.unlimitedInitial],
  stage:[1,2,3,4],maxStage:[1,2,3,4],pop:[50,100,150,200,300,500,1000],speed:[.7,1,1.5,2],difficulty:[0,1,2,3],
  victory:['conquest','domination','economy','science',...extraModes.map(([id])=>id),'sandbox'],visibility:['hidden','explored','full'],peace:[0,3,8,15,30,60,-1],
  growthRenew:[0,1,2,3,4,5],growthDelay:[1,3,5,10],growthLimit:[20,30,50,100,0],growthFleet:[10,25,50,100,0],
  growthRate:[.5,1,2,3,4,5],growthPeace:[0,2,5,10]
};
function roomSettings(input) {
  const settings={...defaults};
  for(const [key,value] of Object.entries(input||{})) {
    if((Object.hasOwn(settingOptions,key)&&settingOptions[key].includes(value))||
      typeof defaults[key]==='boolean'&&typeof value==='boolean') settings[key]=value;
    if(key==='seed'&&typeof value==='string') settings.seed=value.trim().slice(0,48);
    if(Object.hasOwn(modeSettings,key)) {
      const {min,max}=modeSettings[key];
      if(Number.isInteger(value)&&value>=min&&value<=max) settings[key]=value;
    }
    if(key==='domination'&&Number.isInteger(value)&&value>=1&&value<=100) settings.domination=value;
  }
  template.engine.normalizeHordeInterval(settings);
  settings.maxStage=Math.max(settings.maxStage,settings.stage);
  return settings;
}
const validName=value=>typeof value==='string'?value.trim().slice(0,22):'';
function fail(message,status=400) {throw Object.assign(new Error(message),{status});}
function roomMember(room,name) {
  if(room.members.size>=8) fail('Esta sala já está cheia.',409);
  const id=colors.findIndex((_,seat)=>![...room.members.values()].some(member=>member.id===seat));
  const token=crypto.randomBytes(24).toString('hex');
  const previousAI=assignedAI(room).slice(0,colors.length-room.members.size-1);
  const occupied=new Set([...room.members.values(),...previousAI].map(slot=>slot.colorId));
  const colorId=colors.findIndex((_,index)=>!occupied.has(index+1))+1;
  room.ai=previousAI;
  const occupiedTeams=new Set([...room.members.values(),...previousAI].map(slot=>slot.team));
  const team=colors.findIndex((_,index)=>!occupiedTeams.has(index+1))+1;
  const member={id,colorId,name:validName(name)||'Comandante '+(id+1),civ:id%civilizations,team,seen:Date.now(),lastBatch:0};
  room.members.set(token,member);
  room.revision++;
  return {room:describeRoom(room,member),token,id};
}
function describeRoom(room,member=null) {
  const now=Date.now();
  return {code:room.code,revision:room.revision,started:Boolean(room.match),settings:member?.id===0?room.settings:{...room.settings,seed:''},ai:assignedAI(room),previewKey:roomPreviewKey(room,now),
    members:[...room.members.values()].map(({id,name,civ,team,colorId,seen})=>({id,name,civ,team,colorId,online:now-seen<ONLINE_MS}))};
}
function createRoom(name) {
  if(rooms.size>=MAX_ROOMS) fail('O servidor atingiu o limite de salas.',503);
  let code;
  do {code=crypto.randomBytes(4).toString('hex').toUpperCase();} while(rooms.has(code));
  const room={code,members:new Map(),ai:[],settings:{...defaults},revision:0,match:null,automaticSeed:crypto.randomBytes(6).toString('hex').toUpperCase()};
  rooms.set(code,room);
  const host=roomMember(room,name);
  room.ai=assignedAI({...room,ai:[defaultAI()]});
  return {...host,room:describeRoom(room,room.members.get(host.token))};
}
function assignedAI(room) {
  const members=[...room.members.values()];
  const seats=colors.map((_,id)=>id).filter(id=>!members.some(member=>member.id===id));
  const active=room.ai.slice(0,seats.length);
  const taken=new Set([...members,...active].map(slot=>slot.colorId));
  const occupiedTeams=new Set([...members,...active].map(slot=>slot.team));
  return active.map((slot,index)=>{
    const team=slot.team??colors.findIndex((_,id)=>!occupiedTeams.has(id+1))+1;
    occupiedTeams.add(team);
    const colorId=slot.colorId??colors.findIndex((_,id)=>!taken.has(id+1))+1;
    taken.add(colorId);
    return {...slot,id:seats[index],team,colorId};
  });
}
function lobbyRoster(room) {
  const humans=[...room.members.values()].map(({id,name,civ,team,colorId})=>({id,name,civ,team,colorId,
    control:'human',difficulty:room.settings.difficulty}));
  const ais=assignedAI(room).map((slot,index)=>({...slot,name:slot.name||'Comando IA '+(index+1),
    control:'ai',difficulty:slot.difficulty??room.settings.difficulty}));
  return [...humans,...ais].sort((a,b)=>a.id-b.id);
}
function onlineRoomMembers(room,now=Date.now()) {
  return new Map([...room.members].filter(([,member])=>now-member.seen<ONLINE_MS));
}
function roomPreviewKey(room,now) {
  return room.revision+':'+[...onlineRoomMembers(room,now).values()].map(member=>member.id).join(',');
}
function roomMapConfig(room) {
  return {...room.settings,seed:room.settings.seed||room.automaticSeed,lan:true};
}
function roomPreviewWorld(room,now=Date.now()) {
  const config=roomMapConfig(room);
  const roster=lobbyRoster({...room,members:onlineRoomMembers(room,now)});
  const sample=template.engine.generateGalaxy(config,roster);

  return {config,sample};
}
function roomPreview(room) {
  const now=Date.now(),key=roomPreviewKey(room,now);
  if(room.preview?.key===key) return room.preview;
  const {config,sample}=roomPreviewWorld(room,now);
  const geometry={
    editKey:sample.editKey,fields:sample.fields,arena:sample.arena,size:sample.size,planetCount:sample.planets.length,
    planets:sample.planets.map(({x,y,r,color,giant})=>({x,y,r,color,giant})),
    stars:sample.stars.map(({x,y,type,r})=>({x,y,type,r})),
    starts:sample.starts.map(({x,y,slot})=>({x,y,slot:{id:slot.id,colorId:slot.colorId}})),
    zones:sample.zones?.map(({id,x,y,r})=>({id,x,y,r}))
  };
  room.preview={key,map:config.map,sample:geometry};
  return room.preview;
}
const codec=require('node:v8');
const checkpointPath=code=>path.join(saveDir,code+'.save');
function checkpoint(room) {
  const frame=room.match;
  frame.engine.flushWarpDiscovery();
  const members=new Map([...room.members].map(([token,{replica,...member}])=>[token,member]));
  const {code,settings,ai,revision,automaticSeed}=room;
  const data=codec.serialize({code,settings,ai,revision,automaticSeed,members,version,game:frame.engine.state()});
  room.backup=data;
  room.saved=Date.now();
  fs.mkdirSync(saveDir,{recursive:true,mode:0o700});
  const file=checkpointPath(code);
  fs.writeFileSync(file+'.tmp',data,{mode:0o600});
  fs.renameSync(file+'.tmp',file);
}
function recover(input,backup) {
  if(typeof input.code!=='string'||!/^[A-F0-9]{8}$/.test(input.code)||typeof input.token!=='string') fail('Sala inválida.');
  if(!backup&&rooms.size>=MAX_ROOMS) fail('Servidor cheio.',503);
  let data,record;
  try {
    data=backup||fs.readFileSync(checkpointPath(input.code));
    record=codec.deserialize(data);
  } catch {fail('Cópia LAN indisponível.',404);}
  if(record.code!==input.code||!record.members.has(input.token)) fail('Sessão inválida.',401);
  if(record.version!==version) fail('A cópia exige a versão '+record.version,409);
  const {game,...room}=record;
  for(const member of room.members.values()) member.seen=Date.now();
  startRoom(room,game);
  room.backup=data;
  room.saved=Date.now();
  room.paused='Retomada';
  rooms.set(room.code,room);
  return room;
}
function startRoom(room,saved,restart=null) {
  if(room.match&&!restart) return;
  const members=onlineRoomMembers(room);
  if(!saved&&members.size<2) fail('É preciso ter pelo menos dois jogadores conectados.',409);
  room.members=members;
  const config=restart?{...restart.match.config}:roomMapConfig(room);
  const roster=restart?template.engine.restartRoster(restart.match,restart.id,restart.civ):lobbyRoster(room);
  if(config.victory==='conquest'&&roster[0].team&&roster.every(slot=>slot.team===roster[0].team)) config.victory='sandbox';
  const notices=new Map();
  let noticeId=0;
  const context=vm.createContext({
    recordLanNotice(owner,message,type,sound,loss,group) {
      if(!notices.has(owner)) notices.set(owner,[]);
      const history=notices.get(owner);
      if(loss) {
        const batch=history.findLast(n=>n.type===type&&n.owner===owner&&n.kind===loss.kind&&n.time===loss.time);
        if(batch) {batch.count++;return;}
      }
      history.push({id:++noticeId,owner,message,type,sound,group,time:context.engine.state()?.time??0,...loss,count:1});
      if(history.length>500) history.shift();
    }
  });
  core.runInContext(context);
  const engine=context.engine;
  const game=saved?engine.restore(saved):engine.createGame(config,roster);
  const {seed:requestedSeed,...publicConfig}=game.config;
  const frame={epoch:crypto.randomUUID(),engine,notices,version:0,elapsed:0,updated:performance.now(),published:0,records:{},fogKey:'',
    meta:{arena:game.arena,version:game.version,config:publicConfig,seed:0,size:game.size,mode:game.mode,fogCells:game.fogCells,planetCount:game.planets.length,economicTarget:game.economicTarget}};
  publish(frame);
  if(restart) {
    for(const m of members.values()) delete m.replica;
    frame.restarted=true;
  }
  room.match=frame;
  room.hostId=restart?restart.id:Math.min(...[...members.values()].map(m=>m.id));
  if(!saved) try {checkpoint(room);} catch(e) {console.error('LAN save',e.message);}
  room.revision++;
}
function packFog(cells) {
  const packed=Buffer.alloc(Math.ceil(cells.length/8));
  for(let i=0;i<cells.length;i++) if(cells[i]) packed[i>>3]|=1<<(i%8);
  return packed.toString('base64');
}
function publishRecords(frame,key,values,reuseValues=false) {
  const records=frame.records[key]??=new Map();
  const ids=new Set();
  for(const value of values) {
    ids.add(value.id);
    const previous=records.get(value.id);
    if(reuseValues&&previous?.value===value) continue;
    const encoded=JSON.stringify(value);
    if(encoded!==previous?.encoded) records.set(value.id,{value,encoded,version:frame.version});
    else if(reuseValues) previous.value=value;
  }
  for(const [id,entry] of records) {
    if(ids.has(id)) continue;
    if(entry.value) records.set(id,{value:null,version:frame.version});
    else if(frame.version-entry.version>REPLICA_HISTORY) records.delete(id);
  }
}
function publish(frame) {
  const {engine}=frame, game=engine.state(), runtime=engine.runtime();
  frame.version++;
  for(const [key,secret] of [['meteors','contacts'],['stars','pulseHits']]) {
    publishRecords(frame,key,game[key].map(({[secret]:omitted,chaseId,bossShares,...entity})=>entity));
  }
  if(game.territory&&frame.paintVersion!==game.paintVersion) {
    publishRecords(frame,'territory',game.territory);
    frame.paintVersion=game.paintVersion;
  }
  frame.summary={time:game.time,suddenStarted:game.suddenStarted,gasView:engine.gasZone(),space:game.space,sectorWave:engine.runtime().growthReveal?.wave??null,relations:{...game.relations},marketPrices:[...game.marketPrices],hazard:game.hazard,
    hazardUntil:game.hazardUntil,hordeWave:game.hordeWave,hordeWaveSize:game.hordeWaveSize,nextHorde:game.nextHorde,lanWinners:game.lanWinners||null,dominationWinner:game.dominationWinner??null,layout:runtime.layoutVersion,
    zones:game.zones,
    effects:runtime.effects.slice(),
    timedStandings:game.config.victory==='timed'?engine.modeStandings('timed'):undefined,
    dominationTotals:game.config.victory==='domination'?[...engine.dominationCounts()]:undefined};
  frame.published=performance.now();
}
function replicaEntity(entity,owner,visibleIds,engine) {
  const wallLinks=entity.wallLinks?.filter(link=>visibleIds.has(link));
  const wallGates=entity.wallGates&&Object.fromEntries(Object.entries(entity.wallGates)
    .filter(([node,gate])=>visibleIds.has(Number(node))&&visibleIds.has(gate)));
  if(entity.owner===owner) {
    const {nav,...own}=entity;
    const order=own.current;
    if(order?.type==='tow'||order?.path) {
      const {path,pathIndex,approach,pickup,checkedLayout,tugGoal,retryAt,stalled,approachWait,...current}=order;
      own.current=current;
    }
    return {...own,wallLinks,wallGates};
  }
  const {id,kind,x,y,r,angle,structure,build,hp,maxHp,shield,maxShield,warp,travelSpeed,cloak,mode,openUntil,bioStation}=entity;
  const conversion=entity.conversion?.owner===owner?entity.conversion:undefined;
  let survey,current,drop,cargoType;
  if(engine.state().config.vision&&engine.ally(owner,entity.owner)) {
    const order=entity.current;
    if(engine.activeScanner(entity)) {
      const planet=engine.planetAt(order.planet);
      if(planet&&engine.known(owner,planet)>0) survey={planet:planet.id,progress:engine.scanProgress(entity,planet)};
    } else if(order?.type==='gather') {
      current={type:'gather',planet:order.planet,resource:order.resource,selected:order.selected};
      drop=visibleIds.has(entity.drop)?entity.drop:undefined;
      cargoType=entity.cargoType;
    }
  }
  return {id,owner:entity.owner,kind,x,y,r,angle,formUntil:entity.formUntil,fuseEnd:entity.fuseEnd,snaredUntil:entity.snaredUntil,snaredBy:entity.snaredBy,lastHit:entity.lastHit,lastFire:entity.lastFire,boosts:entity.boosts,structure,build,hp,maxHp,shield,maxShield,warp,travelSpeed,cloak,mode,openUntil,
    secondBeamTarget:visibleIds.has(entity.secondBeamTarget)?entity.secondBeamTarget:undefined,
    beamTarget:visibleIds.has(entity.beamTarget)?entity.beamTarget:undefined,
    bioStation:visibleIds.has(bioStation)?bioStation:undefined,wallLinks,wallGates,conversion,survey,current,drop,cargoType,
    disabledLinks:entity.disabledLinks&&Object.fromEntries(Object.entries(entity.disabledLinks).filter(([id])=>visibleIds.has(Number(id)))),
    extendedWall:entity.kind==='wall'&&!!engine.state().players.find(p=>p.id===entity.owner)?.tech.mu01,queue:[]};
}
const emptyResources=[0,0,0,0],emptyIds=[];
const planetResourceHints=new WeakMap();
const sameList=(a,b)=>a===b||a.length===b.length&&a.every((value,index)=>value===b[index]);
function resourceHintsFor(planet) {
  const previous=planetResourceHints.get(planet);
  if(previous&&sameList(previous.original,planet.original)) return previous.hints;
  const original=[...planet.original];
  const hints=[0,1,2,3].filter(index=>original[index]>0).sort((a,b)=>original[b]-original[a]).slice(0,2);
  planetResourceHints.set(planet,{original,hints});
  return hints;
}
function planetForViewer(planet,level,owner,visible,visibleIds,previous) {
  const {id,x,y,r,type,seed,rings,capacity,name,controller,original,reserves,impactAt,hazard,pulse,influence,giant,small}=planet;
  const assigned=planet.assigned.length?planet.assigned.filter(id=>visibleIds.has(id)):emptyIds;
  const orbiters=planet.orbiters.length?planet.orbiters.filter(id=>visibleIds.has(id)):emptyIds;
  const resourceHints=level===2?resourceHintsFor(planet):undefined;
  const shownPulse=visible?pulse:undefined,shownInfluence=visible?influence:undefined;
  const shownImpact=visible?impactAt:undefined;
  const last=previous?.value;
  if(previous?.level===level&&last.x===x&&last.y===y&&last.grade===planet.grade&&last.special===planet.special&&last.barrier===planet.barrier&&last.integrity===planet.integrity&&last.cycle===planet.cycle&&last.controller===controller&&last.pulse===shownPulse&&last.influence===shownInfluence&&
    last.impactAt===shownImpact&&last.resourceHints===resourceHints&&sameList(last.assigned,assigned)&&sameList(last.orbiters,orbiters)&&
    (level<3||sameList(last.original,original)&&sameList(last.reserves,reserves))) return previous;
  const value={id,x,y,r,special:planet.special,barrier:planet.barrier,integrity:planet.integrity,grade:planet.grade,cycle:planet.cycle,type:level>=2?type:0,seed:level>=2?seed:0,rings:level>=2&&rings,
    name:level>=2?name:'Sinal desconhecido',capacity,controller,resourceHints,
    hazard:level>=2?hazard:undefined,giant:level>=2?giant:undefined,small:level>=2?small:undefined,
    pulse:shownPulse,influence:shownInfluence,startFor:planet.startFor===owner?owner:undefined,
    original:level>=3?[...original]:emptyResources,reserves:level>=3?[...reserves]:emptyResources,
    assigned,orbiters,impactAt:shownImpact};
  return {level,value};
}
function sharedPlanetKnowledge(replica,game,runtime,viewer,allies,allyKey) {
  const galactic=viewer.tech.galactic_vision||allies.some(player=>player.tech.galactic_vision);
  if(!game.config.vision&&!galactic) return null;
  const key=runtime.knowledgeVersion+':'+allyKey+':'+galactic;
  if(replica.knowledgeKey===key) return replica.sharedKnowledge;
  const levels=viewer.knowledge.map(level=>Math.max(level,galactic?2:0));
  for(const player of allies) for(let i=0;i<levels.length;i++) {
    if(player.knowledge[i]>levels[i]) levels[i]=player.knowledge[i];
  }
  replica.knowledgeKey=key;
  return replica.sharedKnowledge=levels;
}
function publishMemberFog(replica,runtime,viewer,allies,allyKey) {
  const key=runtime.visionVersion+':'+allyKey;
  if(key===replica.fogKey) return replica.visibleFog;
  const explored=allies.length?viewer.explored.slice():viewer.explored;
  const visible=allies.length?runtime.fog.get(viewer.id).slice():runtime.fog.get(viewer.id);
  for(const player of allies) {
    const allyFog=runtime.fog.get(player.id);
    for(let i=0;i<explored.length;i++) {
      explored[i]|=player.explored[i];
      visible[i]|=allyFog[i];
    }
  }
  publishRecords(replica,'fog',[{id:viewer.id,explored:packFog(explored),visible:packFog(visible)}]);
  replica.fogKey=key;
  return replica.visibleFog=visible;
}
function publishMember(frame,member) {
  const {engine,version}=frame,game=engine.state(),runtime=engine.runtime(),owner=member.id;
  const replica=member.replica??={records:{}};
  if(replica.version===version) return replica;
  replica.version=version;
  const viewer=game.players.find(player=>player.id===owner);
  const units=game.units.filter(entity=>entity.hp>0&&engine.visibleEntity(owner,entity));
  const buildings=game.buildings.filter(entity=>entity.hp>0&&engine.visibleEntity(owner,entity));
  const visibleIds=new Set([...units,...buildings].map(entity=>entity.id));
  for(const [key,entities] of [['units',units],['buildings',buildings]]) {
    publishRecords(replica,key,entities.map(entity=>replicaEntity(entity,owner,visibleIds,engine)));
  }
  publishRecords(replica,'rememberedBuildings',viewer.rememberedBuildings??[]);
  const allies=game.config.vision?game.players.filter(player=>player.id!==owner&&engine.ally(owner,player.id)):[];
  const allyKey=allies.map(player=>player.id).join(',');
  const sharedKnowledge=sharedPlanetKnowledge(replica,game,runtime,viewer,allies,allyKey);
  const visibleFog=publishMemberFog(replica,runtime,viewer,allies,allyKey);
  // Keep large discovery arrays out of frequently changing economic records.
  if(replica.mapVersion!==runtime.knowledgeVersion||replica.sharedMap!==sharedKnowledge) {
    publishRecords(replica,'charts',[{id:owner,knowledge:viewer.knowledge,sharedKnowledge}]);
    const levels=sharedKnowledge??viewer.knowledge;
    replica.discovered=game.planets.filter(p=>levels[p.id]>0);
    for(const id of replica.planetViews?.keys()||[]) {
      if(!levels[id]) replica.planetViews.delete(id);
    }
    replica.mapVersion=runtime.knowledgeVersion;
    replica.sharedMap=sharedKnowledge;
  }
  const now=performance.now();
  const final=game.lanWinners||viewer.defeated;
  const send=(key,interval,values)=>{
    if(!final&&now<replica[key]) return;
    publishRecords(replica,key,[{id:owner,...values}]);
    replica[key]=now+interval;
  };
  send('resources',250,{bank:viewer.bank});
  send('research',500,{tech:viewer.tech});
  send('statistics',1000,{battle:viewer.battle,combatScore:viewer.combatScore,totalDelivered:viewer.totalDelivered});
  publishRecords(replica,'players',game.players.map(player=>{
    const {id,name,civ,color,team,human,defeated}=player;
    if(id!==owner) return {id,name,civ,color,team,human,defeated,bossBuffs:player.bossBuffs,exoticUntil:player.exoticUntil,growthStreak:player.growthStreak,growthLevel:player.growthLevel,initialBase:player.initialBase,tech:{},knowledge:[]};
    const {explored,deliveries,discoveries,aiGoals,rememberedBuildings,knowledge,bank,tech,battle,combatScore,totalDelivered,...own}=player;
    return own;
  }));
  const planets=[],planetViews=replica.planetViews??=new Map();
  const fullView=game.config.visibility==='full'||viewer.tech.galactic_vision;
  const n=game.fogCells,cellSize=engine.fogCellSize;
  for(const planet of replica.discovered) {
    const level=sharedKnowledge?.[planet.id]??viewer.knowledge[planet.id];
    const visible=fullView||Boolean(visibleFog[
      Math.min(n-1,Math.floor(planet.y/cellSize))*n+Math.min(n-1,Math.floor(planet.x/cellSize))
    ]);
    const view=planetForViewer(planet,level,owner,visible,visibleIds,planetViews.get(planet.id));
    planetViews.set(planet.id,view);
    planets.push(view.value);
  }
  publishRecords(replica,'planets',planets,true);
  publishRecords(replica,'guidedMissiles',game.guidedMissiles.filter(missile=>engine.visibleEntity(owner,missile))
    .map(({id,owner,x,y,angle})=>({id,owner,x,y,angle})));
  return replica;
}
function matchState(room,member,input) {
  const frame=room.match;
  if(!frame) fail('A partida ainda está na sala de espera.',409);
  const since=input.epoch===frame.epoch&&Number.isInteger(input.since)&&input.since>0&&input.since<=frame.version&&frame.version-input.since<=REPLICA_HISTORY?input.since:0;
  const records={};
  const replica=publishMember(frame,member);
  for(const [key,entries] of Object.entries({...frame.records,...replica.records})) {
    records[key]=[];
    for(const [id,entry] of entries) {
      if(entry.version<=since) continue;
      if(since||entry.value) records[key].push([id,entry.value?JSON.parse(entry.encoded):null]);
    }
  }
  const game=frame.engine.state();
  const planetSignals=game.planetSignals.filter(signal=>signal.expires>game.time&&signal.audience.includes(member.id)&&
    frame.engine.ally(signal.owner,member.id)).map(({audience,...signal})=>signal);
  const {engine}=frame;
  const summary={...frame.summary,effects:frame.summary.effects.filter(effect=>
    effect.type==='damage'?Boolean(effect.viewers&(1<<member.id)):engine.visibleEntity(member.id,effect)&&
    (effect.toX===undefined||engine.visibleEntity(member.id,{x:effect.toX,y:effect.toY})))
    .map(effect=>effect.type==='damage'?{...effect,viewers:undefined}:effect),
    scanFlashes:[...frame.engine.runtime().scanFlashes].filter(([id])=>replica.records.planets.get(id)?.value&&
      engine.visibleEntity(member.id,game.planets[id]))};
  return {hostId:room.hostId,epoch:frame.epoch,paused:room.paused||'',version:frame.version,meta:since?null:frame.meta,summary,records,planetSignals,
    notices:(frame.notices.get(member.id)||[]).filter(notice=>!since||notice.id>(Number(input.notice)||0))};
}
function networkAdapters() {
  const virtualName=/radmin|hamachi|zerotier|tailscale|wireguard|wintun|openvpn|vpn|virtual|vethernet|hyper-v|vmware|vbox|docker|wsl|^(?:tun|tap|wg)\d|^br-/i;
  const localName=/wi[- ]?fi|wireless|wlan|ethernet|^(?:eth|enp|eno|wlp)\d/i;
  const ranked=Object.entries(os.networkInterfaces()).flatMap(([name,items])=>(items||[])
    .filter(item=>(item.family==='IPv4'||item.family===4)&&!item.internal)
    .map(({address})=>{
      const [first,second]=address.split('.').map(Number);
      const privateAddress=first===10||first===172&&second>=16&&second<=31||first===192&&second===168;
      const trusted=privateAddress&&!virtualName.test(name);
      return {name,address,preferred:trusted,rank:trusted?(localName.test(name)?3:2):privateAddress?1:0};
    }));
  const unique=new Map();
  for(const adapter of ranked.sort((a,b)=>b.rank-a.rank)) {
    if(!unique.has(adapter.address)) unique.set(adapter.address,adapter);
  }
  return [...unique.values()].map(({rank,...adapter})=>adapter);
}
function send(res,status,value,req) {
  const content=Buffer.from(JSON.stringify(value));
  const gzip=content.length>1600&&/\bgzip\b/.test(req.headers['accept-encoding']||'');
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store',
    ...(gzip?{'Content-Encoding':'gzip'}:{})});
  res.end(gzip?gzipSync(content,{level:1}):content);
}
async function readMessage(req) {
  if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||'')||req.headers['sec-fetch-site']==='cross-site')
    fail('Requisição LAN inválida.',415);
  const chunks=[];
  let length=0;
  for await(const chunk of req) {
    length+=chunk.length;
    if(length>MAX_BODY) fail('Mensagem LAN muito grande.',413);
    chunks.push(chunk);
  }
  try {
    const data=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if(data&&typeof data==='object'&&!Array.isArray(data)) return data;
  } catch {}
  fail('Mensagem LAN inválida.');
}
function availableRooms() {
  const now=Date.now(),result=[];
  for(const room of rooms.values()) {
    if(room.match) continue;
    const members=[...room.members.values()];
    const host=members.find(m=>m.id===0);
    const count=members.filter(m=>now-m.seen<=IDLE_MS).length;
    if(host&&now-host.seen<ONLINE_MS&&count<8) result.push({code:room.code,name:host.name,count});
  }
  return result;
}
function handleMessage(input) {
  if(input.version!==version) fail('Versões incompatíveis. Atualize o jogo ou reabra o convite do anfitrião.',409);
  if(input.op==='list') return availableRooms();
  if(input.op==='create') return createRoom(input.name);
  let room=rooms.get(input.code);
  if(!room&&input.token&&['room','state'].includes(input.op)) room=recover(input);
  if(!room) fail('Sala não encontrada.',404);
  if(input.op==='join') {
    if(room.match) fail('A partida já começou.',409);
    for(const [token,member] of room.members) {
      if(member.id!==0&&Date.now()-member.seen>IDLE_MS) {room.members.delete(token);room.revision++;}
    }
    return roomMember(room,input.name);
  }
  const member=room.members.get(input.token);
  if(!member) fail('Sua sessão LAN expirou.',401);
  member.seen=Date.now();
  if(member.substitute) {
    room.match.engine.state().players.find(p=>p.id===member.id).human=true;
    delete member.substitute;
  }
  switch(input.op) {
    case 'room':return describeRoom(room,member);
    case 'preview':return roomPreview(room);
    case 'profile':
      if(room.match) fail('A partida já começou.',409);
      if(input.colorId!==undefined) {
        if(!validTeam(input.colorId)) fail('Cor de frota inválida.');
        if(lobbyRoster(room).some(slot=>slot.id!==member.id&&slot.colorId===input.colorId)) fail('Essa cor já está ocupada.',409);
        member.colorId=input.colorId;
      }
      if(validName(input.name)) member.name=validName(input.name);
      if(validCiv(input.civ)) member.civ=input.civ;
      if(validTeam(input.team)) member.team=input.team;
      room.revision++;
      return describeRoom(room,member);
    case 'roster':
    case 'settings':
      if(member.id!==0||room.match) fail('Somente o anfitrião pode configurar a sala.',403);
      if(Array.isArray(input.ai)) {
        const ai=input.ai.slice(0,colors.length-room.members.size).map(slot=>({
          colorId:validTeam(slot?.colorId)?slot.colorId:null,
          name:validName(slot?.name),
          civ:validCiv(slot?.civ)?slot.civ:-1,
          team:validTeam(slot?.team)?slot.team:null,
          difficulty:settingOptions.difficulty.includes(slot?.difficulty)?slot.difficulty:null
        }));
        const taken=[...room.members.values(),...ai].map(slot=>slot.colorId).filter(Boolean);
        if(new Set(taken).size!==taken.length) fail('Essa cor já está ocupada.',409);
        room.ai=assignedAI({...room,ai});
      }
      if(input.op==='settings') {
        const {customStarts,customZones,design}=room.settings;
        room.settings={...roomSettings(input.settings),customStarts,customZones,design};
      }
      room.revision++;
      return describeRoom(room,member);
    case 'design': {
      if(member.id!==0||room.match) fail('Somente o anfitrião pode editar o mapa.',403);
      if(input.key!==roomPreviewKey(room)) fail('A sala mudou. Reabra o editor.',409);
      if(!Array.isArray(input.ops)||input.ops.length>512||JSON.stringify(input.ops).length>100000) fail('Mapa inválido.');
      const {sample,config}=roomPreviewWorld({...room,settings:{...room.settings,design:null}});
      for(const op of input.ops) if(!template.engine.editGalaxy(sample,config,op)) fail('Edição de mapa inválida.');
      room.settings.design=input.ops.length?{key:sample.editKey,ops:input.ops}:null;
      room.revision++;
      return describeRoom(room,member);
    }
    case 'movePreview': {
      if(member.id!==0||room.match) fail('Somente o anfitrião pode editar o mapa.',403);
      const now=Date.now();
      if(input.key!==roomPreviewKey(room,now)) fail('A prévia mudou. Tente mover o marcador novamente.',409);
      const {config,sample}=roomPreviewWorld(room,now);
      const updated=template.engine.moveMapPreviewPoint(config,sample,input.target,input.id,input.position);
      if(!updated) fail('Escolha uma posição livre, longe das bordas e dos outros marcadores.');
      room.settings={...room.settings,customStarts:updated.customStarts,customZones:updated.customZones};
      room.revision++;
      return describeRoom(room,member);
    }
    case 'restart': {
      if(!room.match||member.id!==room.hostId) fail('Somente o anfitrião pode reiniciar.',403);
      if(room.paused||input.epoch!==room.match.epoch) fail('Aguarde a sincronização da sala.',409);
      if(!validCiv(input.civ)||input.civ<0) fail('Civilização inválida.');
      const match=room.match.engine.state();
      if(onlineRoomMembers(room).size!==room.members.size||match.players.filter(p=>p.human).length!==room.members.size)
        fail('Aguarde a reconexão de todos os jogadores.',409);
      startRoom(room,null,{match,id:member.id,civ:input.civ});
      return {restarted:true};
    }
    case 'start':
      if(member.id!==0) fail('Somente o anfitrião pode iniciar.',403);
      startRoom(room);
      return describeRoom(room,member);
    case 'state':
      if(room.paused==='Falha') return {hostId:room.hostId,paused:'Falha',frozen:true};
      return matchState(room,member,input);
    case 'checkpoint':
      if(!room.match||member.id!==room.hostId) fail('Somente o anfitrião pode salvar.',403);
      if(room.paused) {
        if(room.paused==='Reconexão') fail('Aguardando reconexão.',409);
        if(room.paused==='Falha') room=recover(input,room.backup);
        room.hostId=member.id;
        room.paused='';
        room.match.updated=performance.now();
        return {resumed:true};
      }
      if(Date.now()-(room.manual||0)<5000) fail('Aguarde alguns segundos.',429);
      room.manual=Date.now();
      checkpoint(room);
      return {saved:true};
    case 'orders': {
      if(room.paused) fail('Sala pausada.',409);
      if(!room.match) fail('A partida ainda não começou.',409);
      if((room.match.restarted||input.epoch)&&input.epoch!==room.match.epoch) fail('Partida anterior encerrada.',409);
      if(!Array.isArray(input.actions)||input.actions.length>1100||!Number.isInteger(input.batch)||input.batch<=0)
        fail('Ordens LAN inválidas.');
      if(input.batch<=member.lastBatch) return {rejected:0,batch:member.lastBatch};
      member.lastBatch=input.batch;
      let rejected=0;
      for(const action of input.actions) {
        if(!room.match.engine.applyLanAction(member.id,action)) rejected++;
      }
      publish(room.match);
      return {rejected,batch:member.lastBatch};
    }
    case 'leave':
      if(room.match) {room.match.engine.surrenderPlayer(member.id);publish(room.match);}
      room.members.delete(input.token);
      if(room.match&&member.id===room.hostId) room.hostId=Math.min(...[...room.members.values()].map(m=>m.id));
      room.revision++;
      if(!room.members.size||member.id===0&&!room.match) rooms.delete(room.code);
      return {};
    default:fail('Operação LAN desconhecida.',404);
  }
}
const server=http.createServer(async(req,res)=>{
  try {
    const pathname=new URL(req.url,'http://localhost').pathname;
    if(pathname==='/api/lan/info'&&req.method==='GET') {
      const adapters=networkAdapters();
      send(res,200,{version,port:PORT,addresses:adapters.map(adapter=>adapter.address),adapters},req);return;
    }
    if(pathname==='/api/lan'&&req.method==='POST') {
      send(res,200,handleMessage(await readMessage(req)),req);return;
    }
    if(['GET','HEAD'].includes(req.method)&&['/','/star-trek-empires.html','/meridiano-estelar.html','/download'].includes(pathname)) {
      const content=await fs.promises.readFile(html);
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Length':content.length,'Cache-Control':'no-cache',
        ...(pathname==='/download'?{'Content-Disposition':'attachment; filename="star-trek-empires.html"'}:{})});
      res.end(req.method==='GET'?content:undefined);
      return;
    }
    fail('Página não encontrada.',404);
  } catch(error) {
    if(!error.status) console.error(error);
    if(!res.headersSent) send(res,error.status||500,{error:error.status?error.message:'O servidor LAN não conseguiu concluir a ação.'},req);
    else res.end();
  }
});
const timer=setInterval(()=>{
  const now=performance.now(), current=Date.now();
  for(const [code,room] of rooms) {
    const grace=room.settings.reconnect;
    const limit=typeof grace==='number'?grace*60000:grace==='pause'||grace==='ai'?600000:IDLE_MS;
    if([...room.members.values()].every(member=>current-member.seen>limit)) {rooms.delete(code);continue;}
    const frame=room.match;
    if(!frame||frame.engine.state().lanWinners) continue;
    try {
      if(grace==='pause'&&(!room.paused||room.paused==='Reconexão')) {
        room.paused=onlineRoomMembers(room).size<room.members.size?'Reconexão':'';
      }
      if(room.paused) {
        const online=[...onlineRoomMembers(room).values()];
        if(online.length&&![...room.members.values()].some(m=>m.id===room.hostId&&current-m.seen<=limit)) room.hostId=online[0].id;
        frame.updated=now;
        continue;
      }
      for(const [token,member] of room.members) {
        if(grace==='ai'&&current-member.seen>ONLINE_MS) {
          frame.engine.state().players.find(p=>p.id===member.id).human=false;
          member.substitute=true;
        }
        if(current-member.seen<=limit) continue;
        frame.engine.surrenderPlayer(member.id);
        room.members.delete(token);
        if(member.id===room.hostId) room.hostId=Math.min(...[...room.members.values()].map(m=>m.id));
        room.revision++;
      }
      if(frame.engine.state().lanWinners) {publish(frame);continue;}
      const {engine}=frame, step=engine.step;
      frame.elapsed+=Math.min(.25,(now-frame.updated)/1000)*engine.state().config.speed;
      frame.updated=now;
      if(current-(room.saved||0)>120000) {
        try {checkpoint(room);} catch(e) {room.saved=current;console.error('LAN save',e.message);}
      }
      while(frame.elapsed>=step&&!engine.state().lanWinners) {engine.tick(step);frame.elapsed-=step;}
      if(now-frame.published>=105||engine.state().lanWinners) publish(frame);
    } catch(error) {
      console.error(error);room.paused='Falha';
    }
  }
},25).unref();
server.on('error',error=>{
  if(error.code==='EADDRINUSE') {
    const alternate=PORT<65535?PORT+1:3000;
    console.error('A porta '+PORT+' já está em uso. Feche o servidor anterior ou abra em outra porta.');
    console.error(process.platform==='win32'?'PowerShell · $env:PORT = "'+alternate+'"; py serve.py --lan':
      'Terminal · PORT='+alternate+' python3 serve.py --lan');
  } else console.error('Não foi possível iniciar o servidor LAN na porta '+PORT+'.',error.message);
  process.exitCode=1;
});
server.once('close',()=>{clearInterval(timer);rooms.clear();});
server.once('listening',()=>{
  if(server.address().address==='0.0.0.0') require('./desktop/discovery.cjs').advertise(server,version,availableRooms);
});
server.addresses=networkAdapters;
return server;
}
module.exports=createServer;
if(require.main===module) {
const server=createServer();
server.listen(PORT,'0.0.0.0',()=>{
  console.log('Star Trek Empires LAN · http://localhost:'+PORT);
  for(const adapter of server.addresses()) {
    console.log((adapter.preferred?'Rede local':'Outro adaptador')+' · '+adapter.name+' · http://'+adapter.address+':'+PORT);
  }
});
}
