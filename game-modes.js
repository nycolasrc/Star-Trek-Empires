const EXTRA_MODES = [['growth','Crescimento'],['timed','Limite de Tempo'],['horde','Horda'],['paint','Pintura Galáctica'],['zones','Dominação por zonas'],['sudden','Nave-mãe'],['suddenBase','Base súbita']];
const MODE_SETTINGS = {
  timeLimit:{mode:'timed',label:'Limite de tempo (min)',min:1,max:180},
  hordeInterval:{mode:'horde',label:'Intervalo entre hordas (minutos)',min:0,max:15},
  hordeSeconds:{mode:'horde',label:'Intervalo entre hordas (segundos)',min:0,max:59,help:'Use minutos e segundos juntos. Intervalo mínimo de 10 segundos.'},
  hordeGoal:{mode:'horde',label:'Quantidade de hordas',min:1,max:100},
  paintGoal:{mode:'paint',label:'Mapa a pintar (%)',min:1,max:100},
  zoneCount:{mode:'zones',label:'Quantidade de zonas',min:1,max:12,help:'Mantenha uma nave na zona para capturá-la. Aliados podem capturar juntos. A presença de frotas sem aliança mútua pausa a captura. Controle todas as zonas com seus aliados para vencer.'},
  zoneSeconds:{mode:'zones',label:'Tempo de captura (segundos)',min:10,max:180}
};
const LEGACY_HORDE_GOAL=10;
const MAX_HORDE_METEORS=50;
const HORDE_METEOR_LIMIT=MAX_HORDE_METEORS*11;
const MIN_HORDE_INTERVAL=10;
const HORDE_SPEED_BY_SIZE=[1.32,1,.78];

function modeSetting(key,value) {
  const {min,max}=MODE_SETTINGS[key];
  return Number.isFinite(value)?clamp(Math.round(value),min,max):DEFAULTS[key];
}

function hordeInterval(config) {
  return Math.max(MIN_HORDE_INTERVAL,modeSetting('hordeInterval',config.hordeInterval)*60+
    modeSetting('hordeSeconds',config.hordeSeconds));
}

function normalizeHordeInterval(config) {
  if(config.hordeInterval===0) config.hordeSeconds=hordeInterval(config);
}

function paintGridSize(size) {
  return clamp(Math.ceil(size/160),24,72);
}

function initGameMode() {
  if(game.config.victory==='horde') {
    game.config.hordeGoal??=LEGACY_HORDE_GOAL;
    game.hordeWave??=0;
    if(!Number.isSafeInteger(game.hordeBaseCursor)||game.hordeBaseCursor<0) game.hordeBaseCursor=0;
    for(const player of game.players) {
      player.hordeStation??=game.buildings.find(base=>base.owner===player.id&&base.kind==='base'&&alive(base))?.id;
    }
    for(const meteor of game.meteors) if(meteor.horde&&Number.isFinite(meteor.approachSpeed)) {
      meteor.speed=meteor.approachSpeed;
      delete meteor.approachSpeed;
      delete meteor.approachDistance;
    }
    game.nextHorde??=hordeInterval(game.config);
  }
  if(game.config.victory==='paint') {
    game.territory??=[];
    game.paintVersion??=0;
    runtime.paintCells=new Map(game.territory.map(cell=>[cell.id,cell]));
    runtime.paintOwners=new Map(game.players.map(player=>[player.id,teamOwner(player)]));
    runtime.paintNavigation=new WeakMap();
    const n=paintGridSize(game.size);
    runtime.paintTargets=new Map(game.units.filter(unit=>unit.autoScout==='autoPaint'&&Number.isInteger(unit.current?.paintSector))
      .map(unit=>[runtime.paintOwners.get(unit.owner)*n*n+unit.current.paintSector,unit.id]));
    runtime.lastPaintCell=new Map(game.territory.length?game.units.map(ship=>[ship.id,paintCellId(ship,n,game.size/n)]):[]);
  }
}

function zonePresetSite(layout,id,count,size,rotation) {
  const center=size/2;
  if(count===1) return {x:center,y:center};
  if(layout==='line') return {x:size*(.12+.76*id/(count-1)),y:center};
  if(layout==='cross') {
    if(id===0) return {x:center,y:center};
    const arm=(id-1)%4,tier=Math.floor((id-1)/4)+1;
    const spacing=size*.34/Math.ceil((count-1)/4);
    return {x:center+Math.cos(arm*TAU/4)*tier*spacing,y:center+Math.sin(arm*TAU/4)*tier*spacing};
  }
  if(layout==='grid') {
    const columns=Math.ceil(Math.sqrt(count)),rows=Math.ceil(count/columns),row=Math.floor(id/columns);
    const items=Math.min(columns,count-row*columns);
    return {x:center+(id%columns-(items-1)/2)*size*.65/Math.max(1,columns-1),
      y:center+(row-(rows-1)/2)*size*.59/Math.max(1,rows-1)};
  }
  const angle=rotation+id*TAU/count;
  return {x:center+Math.cos(angle)*size*.28,y:center+Math.sin(angle)*size*.28};
}
function validZonePosition(point,size,r,starts,zones,terrain,id) {
  return point&&point.x>=r+40&&point.y>=r+40&&point.x<=size-r-40&&point.y<=size-r-40&&
    zones.every(zone=>zone.id===id||dist(zone,point)>=r*2+90)&&
    starts.every(start=>dist(start,point)>=r+Math.min(size*.08,900))&&
    terrain.near(point,r+MAX_PLANET_RADIUS).every(body=>dist(body,point)>=body.r+r*.48+25);
}
function zoneTerrain(planets,stars) {
  const terrain=new Sectors();
  for(const body of [...planets,...stars]) terrain.add(body);
  return terrain;
}
function generateCaptureZones(config,{size,seed,starts,planets,stars,arena}) {
  const count=modeSetting('zoneCount',config.zoneCount),r=clamp(size*.035,145,290);
  const random=seeded(hash(seed+':zonas'));
  const terrain=zoneTerrain(planets,stars);
  const rotation=random()*TAU;
  const zones=[],custom=new Set();
  const add=(id,point)=>zones.push({id,...point,r,owner:null,claimant:null,progress:0,contested:false});
  if(config.zoneLayout==='custom') for(let id=0;id<count;id++) {
    const point=previewPoint(config.customZones?.[id],size);
    if(!arenaContains(arena,point,r)||!validZonePosition(point,size,r,starts,zones,terrain,id)) continue;
    add(id,point);
    custom.add(id);
  }
  for(let id=0;id<count;id++) {
    if(custom.has(id)) continue;
    const aim=zonePresetSite(config.zoneLayout,id,count,size,rotation);
    let best=null,bestDistance=Infinity;
    for(let attempt=0;attempt<600;attempt++) {
      const offset=attempt===0?0:Math.min(size*.65,(attempt/90)*size*.17)*Math.sqrt(random());
      const direction=random()*TAU;
      const point={x:aim.x+Math.cos(direction)*offset,y:aim.y+Math.sin(direction)*offset};
      if(offset>=bestDistance||!arenaContains(arena,point,r)||!validZonePosition(point,size,r,starts,zones,terrain,id)) continue;
      best=point;bestDistance=offset;
      if(offset===0) break;
    }
    if(!best) {
      // At minimum leave the capture ring accessible even if its edge overlaps terrain.
      for(let row=1;!best&&row<20;row++) for(let column=1;!best&&column<20;column++) {
        const point={x:column*size/20,y:row*size/20};
        if(arenaContains(arena,point,24)&&point.x>=r&&point.y>=r&&point.x<=size-r&&point.y<=size-r&&
          zones.every(zone=>dist(zone,point)>=r*2)&&starts.every(start=>dist(start,point)>r)) best=point;
      }
    }
    if(best) add(id,best);
  }
  return zones.sort((a,b)=>a.id-b.id);
}
function moveMapPreviewPoint(config,sample,target,id,position) {
  const point=previewPoint(position,sample.size);
  if(!point||!Number.isInteger(id)||!arenaContains(sample.arena,point,150)) return null;
  if(target==='base'&&initialPlacement(config)==='custom'&&!['maze','realms'].includes(config.shape)) {
    if(!sample.starts.some(start=>start.slot.id===id)||!validCustomStart(point,sample.size,sample.starts,id)) return null;
    return {...config,customStarts:{...config.customStarts,[id]:position}};
  }
  if(target==='zone'&&config.victory==='zones'&&config.zoneLayout==='custom') {
    const zones=sample.zones??generateCaptureZones(config,sample);
    const zone=zones.find(zone=>zone.id===id);
    if(!zone||!validZonePosition(point,sample.size,zone.r,sample.starts,zones,zoneTerrain(sample.planets,sample.stars),id)) return null;
    return {...config,customZones:{...config.customZones,[id]:position}};
  }
  return null;
}

function advanceCaptureZones(dt) {
  const duration=modeSetting('zoneSeconds',game.config.zoneSeconds);
  const occupants=game.units.filter(ship=>alive(ship)&&!faction(ship.owner).defeated&&shipOperational(ship)&&ship.warp!=='cruise');
  const active=game.players.filter(player=>!player.defeated);
  const activeIds=new Set(active.map(player=>player.id));
  let changed=false;
  for(const zone of game.zones) {
    if(zone.owner!==null&&!activeIds.has(zone.owner)) {
      zone.owner=active.find(player=>ally(player.id,zone.owner))?.id??null;
      changed=true;
    }
    const counts=new Map();
    for(const ship of occupants) {
      if(dist(ship,zone)<=zone.r) counts.set(ship.owner,(counts.get(ship.owner)??0)+1);
    }
    const present=[...counts];
    const sides=present.map(([owner])=>({
      owner, ships:sum(present.map(([other,count])=>ally(owner,other)?count:0))
    })).sort((a,b)=>b.ships-a.ships||a.owner-b.owner);
    const leader=sides[0];
    zone.contested=Boolean(leader&&sides.some(side=>side.ships===leader.ships&&!ally(leader.owner,side.owner)));
    if(zone.contested) continue;
    if(!leader||zone.owner!==null&&ally(leader.owner,zone.owner)) {
      zone.claimant=null;
      zone.progress=0;
      continue;
    }
    const continuing=zone.claimant!==null&&activeIds.has(zone.claimant)&&ally(leader.owner,zone.claimant);
    if(!continuing) {
      zone.claimant=leader.owner;
      zone.progress=0;
    }
    zone.progress=Math.min(duration,zone.progress+dt);
    if(zone.progress+1e-8>=duration) {
      zone.owner=zone.claimant;
      zone.claimant=null;
      zone.progress=0;
      changed=true;
    }
  }
  return changed;
}

function teamOwner(player) {
  if(!player.team) return player.id;
  return game.players.reduce((first,member)=>member.team===player.team?Math.min(first,member.id):first,player.id);
}

function timedScore(player) {
  const {startStage,startResearch}=player.battle??newBattleStats(player);
  return Math.floor((player.combatScore||0)+(player.totalDelivered||0)/10)+
    50*Math.max(0,Object.values(player.tech).filter(Boolean).length-startResearch)+
    100*Math.max(0,player.stage-startStage)+25*(player.scanCount||0);
}

function modeStandings(goal) {
  if(goal==='timed'&&game.timedStandings) return [...game.timedStandings];
  if(goal==='domination') return dominationStandings();
  if(goal==='zones') {
    const counts=new Map();
    for(const {owner} of game.zones) if(owner!==null) counts.set(owner,(counts.get(owner)||0)+1);
    return dominationStandings(counts);
  }
  const teams=new Map();
  for(const player of game.players) {
    const owner=teamOwner(player);
    if(!teams.has(owner)) teams.set(owner,{owner,score:0,active:false,members:[]});
    const team=teams.get(owner);
    team.members.push(player.id);
    team.active||=!player.defeated;
    if(goal==='timed') team.score+=timedScore(player);
    if((goal==='sudden'||goal==='suddenBase')&&!player.defeated) team.score++;
  }
  if(goal==='paint') for(const cell of game.territory) {
    teams.get(cell.owner).score++;
  }
  return [...teams.values()].sort((a,b)=>b.score-a.score||a.owner-b.owner);
}

function dominationStandings(counts=dominationCounts()) {
  const active=game.players.filter(player=>!player.defeated);
  const standings=new Map();
  for(const player of active) {
    const {total,allies}=dominationStanding(player.id,counts);
    const coalition=[player,...allies].sort((a,b)=>a.id-b.id);
    const key=coalition.map(member=>member.id).join(',');
    if(!standings.has(key)) {
      const originalTeam=player.team&&allies.every(member=>member.team===player.team)&&
        coalition.length===active.filter(member=>member.team===player.team).length;
      const owner=originalTeam?teamOwner(player):player.id;
      const label=originalTeam?'Equipe '+player.team:coalition.map(member=>member.name).join(' + ');
      standings.set(key,{owner,score:total,label,team:originalTeam?player.team:0,members:[]});
    }
    standings.get(key).members.push(player.id);
  }
  return [...standings.values()].sort((a,b)=>b.score-a.score||a.owner-b.owner);
}

function hordeGoal() {
  return modeSetting('hordeGoal',game.config.hordeGoal);
}

function hordeCommandStation(player) {
  const station=at(player.hordeStation);
  return alive(station)&&station.owner===player.id?station:null;
}

function modeWinners(goal,remaining) {
  if(goal==='horde') {
    const commanders=game.players.filter(player=>player.human&&!player.surrendered);
    if(!commanders.some(player=>!player.defeated)) return [];
    if(game.hordeWave<hordeGoal()||game.meteors.some(alive)) return null;
    return commanders.map(player=>player.id);
  }
  if(!remaining.length) return [];
  if(goal==='sudden'||goal==='suddenBase') {
    const team=teamOwner(remaining[0]);
    return remaining.every(player=>teamOwner(player)===team)?remaining.map(player=>player.id):null;
  }
  if(goal==='growth') {
    if(game.players.every(p=>teamOwner(p)===teamOwner(game.players[0]))) return null;
    return remaining.every(p=>teamOwner(p)===teamOwner(remaining[0]))?remaining.map(p=>p.id):null;
  }
  if(goal==='zones') {
    if(!game.zones.length) return null;
    const winners=remaining.filter(player=>game.zones.every(zone=>zone.owner!==null&&ally(player.id,zone.owner)));
    return winners.length?winners.map(player=>player.id):null;
  }
  if(goal==='timed'&&game.time<modeSetting('timeLimit',game.config.timeLimit)*60) return null;
  const standings=modeStandings(goal).filter(team=>team.active);
  const leader=standings[0];
  if(goal==='paint'&&leader.score<paintRequired()) return null;
  return standings.filter(team=>team.score===leader.score).flatMap(team=>team.members);
}

function hordeSpawnPoint(index,count,sides,base) {
  const size=game.size,band=Math.floor(index/4);
  const fraction=(band+.12+.76*randomState(game))/Math.ceil(count/4);
  const along=fraction*size;
  const points=[{x:along,y:0},{x:size,y:along},{x:size-along,y:size},{x:0,y:size-along}];
  const first=(index+band)%sides.length;
  for(let i=0;i<sides.length;i++) {
    const point=points[sides[(first+i)%sides.length].side];
    if(dist(point,base)>=650) return point;
  }
  return points.reduce((farthest,point)=>dist(point,base)>dist(farthest,base)?point:farthest);
}

function scheduleHorde() {
  const goal=hordeGoal();
  if(game.time<game.nextHorde||game.hordeWave>=goal) return;
  const bases=game.players.filter(player=>!player.defeated).map(hordeCommandStation).filter(Boolean);
  if(!bases.length) return;
  const progress=game.hordeWave/(MODE_SETTINGS.hordeGoal.max-1);
  const expected=2+(MAX_HORDE_METEORS-2)*progress**1.6;
  const spread=2+Math.floor(3*progress);
  const min=Math.max(2,Math.floor(expected-spread));
  const max=Math.min(MAX_HORDE_METEORS,Math.ceil(expected+spread));
  if(game.meteors.length+max>HORDE_METEOR_LIMIT) return;
  const wave=++game.hordeWave;
  const count=wave===MODE_SETTINGS.hordeGoal.max?MAX_HORDE_METEORS:
    min+Math.floor(randomState(game)*(max-min+1));
  game.hordeWaveSize=count;
  const interval=hordeInterval(game.config);
  game.nextHorde+=interval;

  const sides=range(4,side=>({side,order:randomState(game)})).sort((a,b)=>a.order-b.order);
  const large=wave>=5?Math.max(1,Math.round(count*(.02+.14*progress))):0;
  const medium=Math.min(count-large-1,Math.round((count-large)*(.29+.10*progress)));
  const types=range(count,index=>({type:index<large?2:index<large+medium?1:0,order:randomState(game)}))
    .sort((a,b)=>a.order-b.order);
  const cursor=game.hordeBaseCursor;
  game.hordeBaseCursor=(cursor+count)%bases.length;
  const ranks=Math.ceil(count/bases.length);
  const flightTime=Math.min(interval*7,Math.max(clamp(game.size*.62/90,45,140),game.size/500));
  // Stagger impacts at each base without changing a meteor's speed after launch.
  const arrivalGap=ranks>1?Math.min(6,interval*.78/(ranks-1)):0;
  for(let index=0;index<count;index++) {
    const base=bases[(cursor+index)%bases.length];
    const start=hordeSpawnPoint(index,count,sides,base);
    const distance=dist(start,base);
    const direction=Math.atan2(base.y-start.y,base.x-start.x);
    const meteor=addMeteor(types[index].type,start,direction,distance+200);
    meteor.horde=true;
    meteor.planetLossScale=Math.min(1,10/count);
    meteor.hp=meteor.maxHp=Math.round(meteor.hp*(1+.24*progress));
    meteor.damage=Math.round(meteor.damage*(1+.18*progress));
    const arrival=flightTime+Math.floor(index/bases.length)*arrivalGap+randomState(game)*4;
    const [slow,fast]=METEORS[meteor.type].speed;
    const speedVariation=.94+.12*(meteor.speed-slow)/(fast-slow);
    meteor.speed=distance/arrival*HORDE_SPEED_BY_SIZE[meteor.type]*speedVariation;
  }
  for(const player of game.players) if(player.human&&!player.defeated) {
    notifyPlayer(player.id,'Horda '+wave+'/'+goal+' · '+count+' meteoros surgiram nas bordas do mapa.','meteor','meteor');
  }
}

function paintAvailable() {
  const n=paintGridSize(game.size);
  if(game.arena&&runtime.paintAvailable==null) {
    let count=0;
    for(let y=0;y<n;y++) for(let x=0;x<n;x++) if(arenaContains(game.arena,{x:(x+.5)*game.size/n,y:(y+.5)*game.size/n})) count++;
    runtime.paintAvailable=count;
  }
  return runtime.paintAvailable??n*n;
}
function paintRequired() {
  return Math.ceil(paintAvailable()*modeSetting('paintGoal',game.config.paintGoal)/100);
}

function paintCellId(point,n,step) {
  return clamp(Math.floor(point.x/step),0,n-1)+clamp(Math.floor(point.y/step),0,n-1)*n;
}

function paintShipTrails() {
  const n=paintGridSize(game.size), step=game.size/n;
  const {paintCells,paintOwners,lastPaintCell}=runtime;
  for(const ship of game.units) {
    if(!alive(ship)||faction(ship.owner).defeated) continue;
    const from=runtime.shipPoses.get(ship.id)||ship;
    const source=paintCellId(from,n,step),destination=paintCellId(ship,n,step);
    const previous=lastPaintCell.get(ship.id);
    if(source===destination&&source===previous) continue;
    const owner=paintOwners.get(ship.owner);
    const dx=ship.x-from.x,dy=ship.y-from.y;
    const directionX=Math.sign(dx),directionY=Math.sign(dy);
    const xEnd=destination%n,yEnd=Math.floor(destination/n);
    let x=source%n,y=Math.floor(source/n);
    let last=previous;
    while(true) {
      const id=x+y*n;
      if(id!==last&&(!game.arena||arenaContains(game.arena,{x:(x+.5)*step,y:(y+.5)*step}))) {
        last=id;
        const cell=paintCells.get(id);
        if(cell?.owner!==owner) {
          if(cell) cell.owner=owner;
          else {
            const painted={id,owner};
            paintCells.set(id,painted);
            game.territory.push(painted);
          }
          game.paintVersion++;
        }
      }
      if(x===xEnd&&y===yEnd) break;
      // Cross the next grid boundary on the ship's actual route, even at warp speed.
      const crossX=x===xEnd?Infinity:((x+Number(dx>0))*step-from.x)/dx;
      const crossY=y===yEnd?Infinity:((y+Number(dy>0))*step-from.y)/dy;
      if(crossX<=crossY) x+=directionX;
      if(crossY<=crossX) y+=directionY;
    }
    if(last!==previous) lastPaintCell.set(ship.id,last);
  }
}

function seekPaintSector(unit) {
  const n=paintGridSize(game.size), step=game.size/n;
  const {paintOwners,paintCells,paintTargets}=runtime;
  const owner=paintOwners.get(unit.owner);
  const offset=owner*n*n;
  const failed=runtime.paintNavigation.get(unit)?.failed;
  const source=paintCellId(unit,n,step),x=source%n,y=Math.floor(source/n);
  const walls=wallSegments();
  for(let radius=1;radius<n;radius++) {
    let best=null;
    for(let row=y-radius;row<=y+radius;row++) {
      if(row<0||row>=n) continue;
      const stride=Math.abs(row-y)===radius?1:2*radius;
      for(let column=x-radius;column<=x+radius;column+=stride) {
        if(column<0||column>=n) continue;
        if(game.arena&&!arenaContains(game.arena,{x:(column+.5)*step,y:(row+.5)*step})) continue;
        const sector=column+row*n;
        if(paintCells.get(sector)?.owner===owner||failed?.get(sector)>game.time) continue;
        const reserved=at(paintTargets.get(offset+sector));
        if(alive(reserved)&&reserved.current?.paintSector===sector&&paintOwners.get(reserved.owner)===owner) continue;
        const point=navigablePoint((column+.5)*step,(row+.5)*step);
        const distance=dist(unit,point);
        if(distance<=6||distance>=(best?.distance??Infinity)||paintCellId(point,n,step)!==sector) continue;
        if(firstWallHit(unit,unit,point,walls)<1&&routeAroundWalls(unit,unit,point).length===1) continue;
        best={point,sector,distance};
      }
    }
    if(best) {
      unit.current={type:'move',...best.point,automatic:true,paintSector:best.sector};
      unit.mode='travel';
      unit.nav=null;
      paintTargets.set(offset+best.sector,unit.id);
      return;
    }
  }
  unit.wake=game.time+3;
}

function checkPaintNavigation(unit) {
  const order=unit.current;
  if(!Number.isInteger(order?.paintSector)) return;
  const n=paintGridSize(game.size);
  if(paintCellId(unit,n,game.size/n)===order.paintSector&&
    runtime.paintCells.get(order.paintSector)?.owner===runtime.paintOwners.get(unit.owner)) {
    finish(unit);
    return;
  }
  const nav=unit.nav;
  const waypoint=nav?.index??0;
  const distance=dist(unit,nav?.path[waypoint]||order);
  let state=runtime.paintNavigation.get(unit);
  if(!state||state.order!==order) {
    const failed=state?.failed??new Map();
    for(const [sector,until] of failed) if(until<=game.time) failed.delete(sector);
    state={order,waypoint,distance,lastProgress:game.time,failed};
    runtime.paintNavigation.set(unit,state);
  } else if(waypoint>state.waypoint||waypoint===state.waypoint&&distance<state.distance-4) {
    state.waypoint=waypoint;
    state.distance=distance;
    state.lastProgress=game.time;
  } else if(game.time-state.lastProgress>=5) {
    state.failed.set(order.paintSector,game.time+30);
    finish(unit);
  }
}

// Crescimento. Planet IDs remain stable across destruction and renewal.
// Independent clocks and deterministic placement. All coordinates are in world units.
function spaceSite(radius,avoid=[],middle=false) {
  let best=null,score=-Infinity;
  for(let i=0;i<90;i++) {
    const p={x:game.size*(.06+.88*randomState(game)),y:game.size*(.06+.88*randomState(game)),r:radius};
    if(!arenaContains(game.arena,p,Math.min(80,radius))) continue;
    const clearance=Math.min(...game.players.map(q=>dist(q,p)-450),...avoid.map(q=>dist(q,p)-q.r-radius),
      ...game.stars.map(q=>dist(q,p)-q.r-120),...Array.from(runtime.staticGrid.box(p.x-450,p.y-450,p.x+450,p.y+450)).map(q=>dist(q,p)-q.r-90));
    const value=Math.min(clearance,game.size*.14)-(middle?Math.hypot(p.x-game.size/2,p.y-game.size/2):0);
    if(clearance>=0&&value>score) {score=value;best=p;}
  }
  return best||arenaProject(game.arena,{x:game.size/2,y:game.size/2});
}
function spaceNotice(message) {
  for(const p of game.players) if(p.human) notifyPlayer(p.id,message,'info',null);
}
// Simulated seconds keep saves, LAN and the map overlay in sync.
const holeRadius=seconds=>310*(1+.5*Math.min(1,seconds/150));
function initSpace(custom=[]) {
  for(const [kind,key] of [['portal','wormholes'],['cloud','nebulae'],['hole','blackHoles']])
    if(custom.some(f=>f.kind===kind)) game.config[key]=true;
  const c=game.config,g=c.victory==='growth';
  if(!(c.nebulae||c.blackHoles||c.wormholes||c.solarStorms||c.meteorRain||c.supernova||
       g&&(c.growthBoss||c.growthCrates||c.growthSpecial))) return;
  const s=game.space={fields:[],nextStorm:150,nextRain:120,nextNova:240,nextBoss:300,nextCrate:75};
  const add=(kind,r)=>s.fields.push({...spaceSite(r,s.fields),kind,r});
  for(const kind of ['portal','hole','cloud']) s.fields.push(...custom.filter(f=>f.kind===kind));
  if(c.wormholes) for(let i=s.fields.filter(f=>f.kind==='portal').length;i<2;i++) {
    const entry={...spaceSite(85,s.fields),kind:'portal',r:85};
    s.fields.splice(i,0,entry);
  }
  if(c.blackHoles&&!custom.some(f=>f.kind==='hole')) for(let i=0;i<Math.min(4,1+c.size);i++) add('hole',holeRadius(0));
  if(c.nebulae&&!custom.some(f=>f.kind==='cloud')) for(let i=0;i<Math.min(10,3+c.size);i++) add('cloud',390);
}
function spaceHit(u,amount) {
  const absorbed=Math.min(u.shield,amount);
  u.shield-=absorbed;u.hp-=amount-absorbed;u.lastHit=game.time;
  if(!alive(u)) destroy(u);
}
function advanceSpace(dt) {
  const s=game.space,c=game.config,t=game.time;
  if(!s) return;
  const growth=c.victory==='growth';
  if(c.blackHoles) {
    const radius=holeRadius(t);
    for(const field of s.fields) if(field.kind==='hole'&&!field.collapseEnd) field.r=radius;
  }
  if(c.meteorRain&&t>=s.nextRain) {
    s.nextRain=t+210;
    const ships=game.units.filter(alive);
    const origin=ships[Math.floor(randomState(game)*ships.length)]||game.players[0];
    const a=randomState(game)*TAU,dx=Math.cos(a),dy=Math.sin(a);
    for(let i=-2;i<=2;i++) {
      const length=1000+randomState(game)*500;
      const start={x:origin.x-dx*length-dy*i*160,y:origin.y-dy*length+dx*i*160};
      addMeteor(Math.abs(i)%2,start,a,length+1600);
    }
    spaceNotice('Chuva de meteoros · '+sectorName(origin));
  }
  if(c.solarStorms&&t>=s.nextStorm) {
    s.nextStorm=t+180;
    const u=game.units.filter(alive);
    const p=u[Math.floor(randomState(game)*u.length)]||game.players[0];
    s.storm={x:p.x,y:p.y,r:670,end:t+18};
    spaceNotice('Tempestade solar · '+sectorName(p)+' · Escudos desativados por 18 s');
  }
  if(s.storm&&t>=s.storm.end) delete s.storm;
  if(c.supernova&&t>=s.nextNova) {
    s.nextNova=t+300;
    const n=sectorCount(),side=game.size/n;
    const ships=game.units.filter(alive),p=ships[Math.floor(randomState(game)*ships.length)]||game.players[0];
    s.nova={x:(Math.floor(p.x/side)+.5)*side,y:(Math.floor(p.y/side)+.5)*side,r:side/2,end:t+25};
    spaceNotice('Supernova em '+sectorName(s.nova)+' · Evacue o setor em 25 s');
  }
  const flare=s.helioNova;
  if(flare&&t>=flare.end) {
    for(const u of game.units) if(alive(u)&&dist(u,flare)<=flare.r) spaceHit(u,u.maxHp*.65);
    runtime.effects.push({type:'impact',x:flare.x,y:flare.y,time:t,size:flare.r,style:'#ff9865'});
    delete s.helioNova;
  }
  const nova=s.nova;
  if(nova&&t>=nova.end) {
    for(const u of game.units) if(alive(u)&&Math.max(Math.abs(u.x-nova.x),Math.abs(u.y-nova.y))<=nova.r)
      spaceHit(u,u.maxHp*.65);
    runtime.effects.push({type:'impact',x:nova.x,y:nova.y,time:t,size:Math.min(600,nova.r),style:'#ff9865'});
    delete s.nova;
  }
  if(growth&&c.growthCrates&&t>=s.nextCrate) {
    s.nextCrate=t+100;
    s.crate={...spaceSite(60,s.fields),r:75};
    spaceNotice('Caixa de suprimentos · '+sectorName(s.crate));
  }
  for(const field of s.fields) if(field.kind==='portal') driftSpace(field,dt,18);
  if(s.crate) driftSpace(s.crate,dt,15);
  if(growth&&c.growthBoss&&t>=s.nextBoss-BOSS_WARNING_SECONDS&&!game.meteors.some(m=>m.boss&&alive(m))) {
    if(!s.bossWarning) {
      // A previous boss may have survived past the scheduled arrival.
      const {x,y}=spaceSite(125,s.fields,true),form=s.nextForm||0;
      s.nextBoss=t+BOSS_WARNING_SECONDS;
      s.bossWarning={x,y,form};
      spaceNotice(BOSS_FORMS[form].name+' em '+BOSS_WARNING_SECONDS+' s · Setor '+sectorName(s.bossWarning));
    }
    if(t>=s.nextBoss) {
      const pos=s.bossWarning,form=pos.form,profile=BOSS_FORMS[form];
      delete s.bossWarning;
      s.nextBoss=t+360;
      s.nextForm=(form+1)%BOSS_FORMS.length;
      const {hp,damage}=bossStats(profile);
      Object.assign(addMeteor(2,pos,0,game.size),{boss:true,form,r:105,hp,maxHp:hp,speed:profile.speed,
        damage,phase:1,attackAt:t+3,specialAt:t+6});
      spaceNotice(profile.name+' · '+profile.skill+' · '+sectorName(pos));
    }
  }
  if(!s.fields.length&&!s.crate&&!c.solarStorms) return;
  for(const u of game.units) {
    if(!alive(u)) continue;
    for(const f of s.fields) {
      if(Math.abs(u.x-f.x)>f.r||Math.abs(u.y-f.y)>f.r) continue;
      const d=dist(u,f);
      if(d>f.r) continue;
      if(f.kind==='portal'&&!(u.portalUntil>t)&&!u.current?.latched) {
        const exit=s.fields[f===s.fields[0]?1:0];
        cancelWarp(u);u.x=exit.x;u.y=exit.y;u.nav=null;u.portalUntil=t+12;
        runtime.shipPoses.set(u.id,{x:u.x,y:u.y,angle:u.angle});
        if(u.current?.type==='move'&&dist(u.current,f)<f.r+12) finish(u);
        runtime.nextVision=0;
        break;
      }
      if(f.kind==='hole') {
        const pull=Math.min(1,dt*(32+90*(1-d/f.r))/Math.max(d,1));
        const q={x:u.x+(f.x-u.x)*pull,y:u.y+(f.y-u.y)*pull};
        if(arenaClear(game.arena,u,q)) {u.x=q.x;u.y=q.y;}
        spaceHit(u,dt*u.maxHp*(d<f.r*(100/310)?.10:.02));
        if(!alive(u)) break;
      }
    }
    if(!alive(u)) continue;

    if(growth&&s.crate&&dist(u,s.crate)<s.crate.r+u.r) {
      delete s.crate;
      const p=faction(u.owner);
      p.crates=(p.crates||0)+1;
      const gift=Math.floor(randomState(game)*3);
      if(!gift) p.attributePoints++;
      else if(gift===1) awardGrowth(p,60*c.growthRate);
      else for(const ship of growthFleet(p.id)) {ship.hp=Math.min(ship.maxHp,ship.hp+ship.maxHp*.3);ship.shield=ship.maxShield;}
      notifyPlayer(u.owner,'Suprimentos · '+['+1 ponto de atributo','+'+60*c.growthRate+' XP','Reparo de 30% e escudos restaurados'][gift],'survey',null);
    }
    if(s.storm&&dist(u,s.storm)<=s.storm.r) {
      u.storedShield??=u.shield;
      u.shield=0;
    } else if(u.storedShield!=null) {
      u.shield=Math.min(u.maxShield,u.storedShield);
      delete u.storedShield;
    }
  }
}
const BOSS_WARNING_SECONDS=15;
const BOSS_FORMS=[
  {name:'Guardião de Órion',skill:'Salva em até 4 alvos',hp:9000,speed:52,damage:52,xp:1200,color:'#dc92ff'},
  {name:'Leviatã',skill:'Drena vida do alvo',hp:11000,speed:68,damage:65,xp:1600,color:'#74ecff'},
  {name:'Hélio',skill:'Pulso solar em área',hp:14000,speed:38,damage:72,xp:2000,color:'#ffae49'}
];
const bossProfile=m=>BOSS_FORMS[m.form]||BOSS_FORMS[0];
const BOSS_BONUS=['Cadência +15%','Reparo em combate +1%/s','Dano +20%'];
function meteorXP(m) {
  if(!m.boss) return [15,35,75][m.type]*game.config.growthRate;
  const base=bossProfile(m);
  return Math.round(base.xp*game.config.growthRate*Math.sqrt(Math.max(1,(m.maxHp||base.hp)/base.hp)));
}
function rewardBoss(m,killer) {
  const entries=Object.values(m.bossShares||{}).filter(c=>game.time-c.time<30&&!faction(c.id).defeated);
  if(!entries.length) return;
  const total=entries.reduce((n,c)=>n+c.damage,0),pool=meteorXP(m);
  const leader=entries.reduce((a,b)=>a.damage>=b.damage?a:b);
  const winner=faction(leader.id);
  (winner.bossBuffs??={})[m.form]=game.time+60;
  for(const c of entries) {
    const p=faction(c.id);
    const xp=pool*(.85*c.damage/total+(leader===c ? .10 : 0)+(killer===c.id ? .05 : 0));
    awardGrowth(p,xp);
    notifyPlayer(p.id,bossProfile(m).name+' · +'+Number(xp.toFixed(2))+' XP'+
      (leader===c?' · '+BOSS_BONUS[m.form]+' por 60 s':''),'survey',null);
  }
}

function portalBlocked(m,q) {
  // Allow a portal already inside a growing hazard to move away from it.
  const approaching=o=>dist(q,o)<o.r+m.r+20&&dist(q,o)<=dist(m,o);
  return (!arenaContains(game.arena,q,m.r)&&arenaContains(game.arena,m,m.r))||
    game.space.fields.some(o=>o!==m&&(o.kind==='hole'||o.kind==='portal')&&approaching(o))||
    game.stars.some(approaching)||
    runtime.staticGrid.candidates(q,MAX_PLANET_RADIUS+m.r+20).some(approaching);
}
function driftSpace(m,dt,speed) {
  if(!(m.turnAt>game.time)) {
    m.turnAt=game.time+6+randomState(game)*8;
    m.angle=randomState(game)*TAU;
  }
  const q={x:m.x+Math.cos(m.angle)*speed*dt,y:m.y+Math.sin(m.angle)*speed*dt};
  if(Math.min(q.x,q.y,game.size-q.x,game.size-q.y)<m.r||!arenaClear(game.arena,m,q)||
     (m.kind==='portal'&&portalBlocked(m,q))){
    m.angle+=2.4;return;
  }
  m.x=q.x;m.y=q.y;
}
const BOSS_SKILLS=[
  ['Disparos múltiplos','Drones auxiliares','Rajada de mísseis'],
  ['Roubo de vida','Investida','Tentáculos imobilizantes'],
  ['Pulso solar','Raios solares rotativos','Supernova ao morrer']
];
const bossPhase=m=>Math.max(m.phase||1,m.hp<=m.maxHp*.30?3:m.hp<=m.maxHp*.70?2:1);
const bossSkill=m=>BOSS_SKILLS[m.form||0][bossPhase(m)-1];
function growthShipPower(u) {
  const d=UNIT[u.kind],p=faction(u.owner);
  const dps=d.attack*growthDamage(u)*growthFireRate(u)*(civBonus(p,1)?1.1:1)*
    (legacyGrowthTrait(p,1)?1.15:1)*(1+.04*(u.boosts.critical||0))/d.fire;
  return Math.sqrt((u.hp+u.shield)*dps);
}
function bossStats(profile) {
  const fleets=new Map(game.players.filter(p=>!p.defeated).map(p=>[p.id,0]));
  for(const u of game.units) if(u.boosts&&alive(u)&&fleets.has(u.owner))
    fleets.set(u.owner,fleets.get(u.owner)+growthShipPower(u));
  let count=0,level=0,power=0;
  for(const [id,value] of fleets) if(value>0) {
    count++;level+=faction(id).growthLevel;power+=value;
  }
  const n=Math.max(1,count);
  // One basic escort is about 62 power. Logarithmic scaling limits extreme fleets.
  const strength=Math.log2(1+power/n/250);
  const progression=Math.log2(1+level/n/15);
  const scale=1+.32*strength+.25*progression+.075*(n-1)+.12*(game.config.growthRate-1);
  const base=profile.hp+Math.floor(game.time/300)*2200;
  return {hp:Math.round(base*scale),damage:Math.round(profile.damage*Math.sqrt(scale))};
}
function bossContact(m,u) {
  const p=faction(u.owner);
  if(!p) return;
  p.combatBoss=m.id;
  p.bossCombatUntil=game.time+8;
}
function bossHitShip(m,u,damage) {
  bossContact(m,u);
  growthHitNumber(u,Math.min(damage,u.hp+u.shield));
  spaceHit(u,damage);
}
function guardianSite(m) {
  // Aggregate intact planets once per patrol decision, including adjacent cells.
  const grid=new Sectors(1000),cells=grid.cells,width=grid.step;
  for(const w of game.planets) if(w.integrity) {
    const x=Math.floor(w.x/width),y=Math.floor(w.y/width),key=grid.key(x,y);
    if(!cells.has(key)) cells.set(key,{x,y,world:w,count:0});
    cells.get(key).count++;
  }
  let best=null,score=-1;
  for(const {x,y,world,count} of cells.values()) {
    let density=count;
    for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++)
      if(i||j) density+=.35*(cells.get(grid.key(x+i,y+j))?.count||0);
    const value=density/(1+dist(m,world)/5000)*(world.id===m.lastSite ? .3 : 1);
    if(value>score) {best=world;score=value;}
  }
  return best;
}
function isolatedPrey(m) {
  const ships=game.units.filter(u=>alive(u)&&!faction(u.owner).defeated);
  const grid=new Sectors(800);
  for(const u of ships) grid.add(u);
  let best=null,cost=Infinity;
  for(const u of ships) {
    const d=dist(m,u);
    if(d>=cost) continue;
    const supported=grid.candidates(u,800).some(v=>v!==u&&(v.owner===u.owner||ally(v.owner,u.owner))&&dist(v,u)<800);
    const score=d+(supported?2000:0);
    if(score<cost) {cost=score;best=u;}
  }
  return best;
}
function helioAnchor(m) {
  const center={x:game.size/2,y:game.size/2};
  if(game.stars.length) return game.stars.reduce((a,b)=>dist(a,center)<dist(b,center)?a:b);
  // Growth has no economic stars. The spawn site already favors clear central space.
  return m.sun??={x:m.x,y:m.y,type:1,seed:m.seed};
}
function bossPatrol(m,dt) {
  const t=game.time;
  const attacker=m.chaseUntil>t?at(m.chaseId):null;
  const chase=alive(attacker)&&dist(m,attacker)<=1600;
  const plan=runtime.bossPatrol;
  if(!plan||plan.id!==m.id||plan.chasing!==chase||t>=plan.next||!plan.path.length) {
    let goal,delay=5;
    if(chase) {
      goal=attacker;delay=.45;
    } else if(m.form===1) {
      goal=isolatedPrey(m);delay=2;
    } else if(m.form===2) {
      const star=helioAnchor(m);
      const angle=Math.atan2(m.y-star.y,m.x-star.x)+.75;
      goal={x:star.x+Math.cos(angle)*480,y:star.y+Math.sin(angle)*480};
    } else {
      const w=guardianSite(m);
      if(w) {
        const angle=t*.14;
        goal={x:w.x+Math.cos(angle)*(w.r+300),y:w.y+Math.sin(angle)*(w.r+300)};
        m.lastSite=w.id;delay=24;
      }
    }
    if(goal&&dist(m,goal)<50) {
      const angle=t*.6;
      goal={x:goal.x+140*Math.cos(angle),y:goal.y+140*Math.sin(angle)};
    }
    if(!goal) {driftSpace(m,dt,m.speed);return;}
    const point=arenaProject(game.arena,{x:clamp(goal.x,m.r,game.size-m.r),y:clamp(goal.y,m.r,game.size-m.r)},m.r);
    runtime.bossPatrol={id:m.id,chasing:chase,next:t+delay,path:arenaRoute(m,point)};
  }
  const path=runtime.bossPatrol.path,q=path[0],d=dist(m,q);
  if(d<1) {path.shift();return;}
  m.angle=Math.atan2(q.y-m.y,q.x-m.x);
  const step=Math.min(d,m.speed*dt*(chase?1.45:1));
  const next={x:m.x+step*Math.cos(m.angle),y:m.y+step*Math.sin(m.angle)};
  if(arenaClear(game.arena,m,next)) Object.assign(m,next);
  else {runtime.bossPatrol=null;driftSpace(m,dt,m.speed);}
  if(step===d) path.shift();
}
function bossShot(m,u,amount,origin=m,kind='laser') {
  const dealt=Math.min(u.hp+u.shield,amount);
  bossHitShip(m,u,amount);
  runtime.effects.push({type:'shot',x:origin.x,y:origin.y,toX:u.x,toY:u.y,time:game.time,style:bossProfile(m).color,kind});
  return dealt;
}
function dronePosition(m,i) {
  const a=game.time*1.5+i*TAU/3;
  return {x:m.x+Math.cos(a)*285,y:m.y+Math.sin(a)*285};
}
const solarAngle=m=>(game.time-m.rayStart)*1.3;
function advanceBossSkills(m,dt) {
  const t=game.time;
  if(m.volley&&t>=m.volley.end) {
    for(const point of m.volley.points) {
      for(const u of game.units) if(alive(u)&&dist(point,u)<=point.r&&arenaClear(game.arena,point,u))
        bossHitShip(m,u,m.damage*.85);
      runtime.effects.push({type:'impact',x:point.x,y:point.y,size:point.r,time:t,style:'#ff8860'});
    }
    delete m.volley;
  }
  if(m.rayStart+4>t) {
    const a=solarAngle(m),c=Math.cos(a),s=Math.sin(a);
    for(const u of game.units) {
      if(!alive(u)||dist(m,u)>740) continue;
      const x=u.x-m.x,y=u.y-m.y;
      if(Math.min(Math.abs(x*c+y*s),Math.abs(y*c-x*s))<=18+u.r&&arenaClear(game.arena,m,u))
        bossHitShip(m,u,m.damage*dt*2);
    }
  }
  const rush=m.rush;
  if(!rush) return false;
  if(t<rush.start) return true;
  const d=dist(m,rush),fraction=Math.min(1,dt*850/Math.max(d,.01));
  const next={x:m.x+(rush.x-m.x)*fraction,y:m.y+(rush.y-m.y)*fraction};
  if(!arenaClear(game.arena,m,next)) {delete m.rush;return false;}
  Object.assign(m,next);
  for(const u of game.units) if(alive(u)&&dist(m,u)<=m.r+u.r&&!rush.hit.includes(u.id)&&arenaClear(game.arena,m,u)) {
    rush.hit.push(u.id);
    bossHitShip(m,u,m.damage*1.6);
  }
  if(fraction===1||d<1) delete m.rush;
  return true;
}
function bossAttack(m,dt) {
  const profile=bossProfile(m),t=game.time,phase=bossPhase(m);
  if(m.form===2) helioAnchor(m);
  if(phase>(m.phase||1)) {
    if(phase===3) delete m.rush;
    m.specialAt=t;
    m.attackAt=Math.min(t,m.attackAt);
    spaceNotice(profile.name+' · Fase '+phase+(phase===3?' · Enfurecido':'')+' · '+bossSkill(m));
  }
  m.phase=phase;
  if(!advanceBossSkills(m,dt)) bossPatrol(m,dt);
  if(m.attackAt>t) return;
  m.attackAt=t+(phase===3?.8:1.2);
  const targets=game.units.filter(u=>alive(u)&&dist(m,u)<=740&&arenaClear(game.arena,m,u))
    .sort((a,b)=>dist(m,a)-dist(m,b));
  if(!targets.length) return;
  const dealt=bossShot(m,targets[0],m.damage);
  if(m.form===1) m.hp=Math.min(m.maxHp,m.hp+Math.round(dealt*.65));
  const fleet=targets.filter(alive);
  if(!fleet.length) return;
  if(m.form===0||m.form==null) {
    for(const u of targets.slice(1,4)) bossShot(m,u,m.damage);
    if(phase>=2&&!(m.dronesUntil>t)) m.dronesUntil=t+12;
    const survivors=fleet.filter(alive);
    if(survivors.length&&m.dronesUntil>t) for(let i=0;i<3;i++) {
      const u=survivors[i%survivors.length];
      if(u&&alive(u)) bossShot(m,u,m.damage*.22,dronePosition(m,i));
    }
    if(phase===3&&!(m.specialAt>t)) {
      const points=fleet.filter(alive).slice(0,3).map(u=>({x:u.x,y:u.y,r:165}));
      if(points.length) {
        while(points.length<3) points.push({...points[0],x:points[0].x+(points.length===1?210:-210)});
        m.volley={points,end:t+2.5};
      }
      m.specialAt=t+7;
    }
  } else if(m.form===1&&phase>=2&&!(m.specialAt>t)) {
    if(phase===2) {
      const {x,y}=fleet.at(-1);
      m.rush={x,y,start:t+1.2,hit:[]};
    } else {
      for(const u of fleet.slice(0,3)) {
        cancelWarp(u);u.snaredUntil=t+2.5;u.snaredBy=m.id;
      }
    }
    m.specialAt=t+7;
  } else if(m.form===2&&!(m.specialAt>t)) {
    if(phase===1) {
      m.pulseAt=t;
      for(const u of fleet) if(dist(m,u)<=480) bossShot(m,u,m.damage*1.18);
    } else m.rayStart=t;
    m.specialAt=t+(phase===3?5:8);
  }
}
function growthTrait(p,id) {
  return game.config.victory==='growth'&&game.config.growthTraits&&p?.civ===id;
}
// Keep normal and critical hits separate, coalescing rapid hits on the same target.
function growthHitNumber(target,amount,critical=false) {
  if(game.config.victory!=='growth'||!(amount>0)) return;
  let viewers=0;
  for(const p of game.players) {
    if(p.human&&visibleEntity(p.id,target)) viewers|=1<<p.id;
  }
  if(!viewers) return;
  const groups=runtime.hitNumbers??=new WeakMap();
  if(!groups.has(target)) groups.set(target,[]);
  const pair=groups.get(target),key=critical?1:0,last=pair[key];
  if(last&&game.time-last.time<.18&&last.viewers===viewers) {
    last.amount+=amount;
    return;
  }
  const fx={type:'damage',x:target.x,y:target.y,r:target.r,boss:!!target.boss,
    time:game.time,amount,critical,viewers};
  pair[key]=fx;
  runtime.effects.push(fx);
}
function growthStrike(u,damage) {
  if(u?.boosts?.critical&&randomState(game)<.04*u.boosts.critical) {
    const p=faction(u.owner);
    p.criticals=(p.criticals||0)+1;
    return damage*2;
  }
  return damage;
}
function concealedFrom(owner,target) {
  if(game.suddenStarted) return false;
  if(!game.space&&!game.config.growthTraits) return false;
  if(!target||target.structure||target.meteor||owner===target.owner||target.owner==null||ally(owner,target.owner)||faction(owner)?.defeated&&faction(owner).tech.galactic_vision) return false;
  const idle=target.boosts&&growthTrait(faction(target.owner),3)?outOfCombat(target):0;
  if(idle>=12&&idle<20) return true;
  return game.space?.fields.some(f=>f.kind==='cloud'&&dist(target,f)<f.r);
}

const GROWTH_NORMAL_GRADES=15;
const GROWTH_WORLDS=[
  ['Microplaneta',100,10],['Planeta anão',200,20],['Rochoso',350,35],
  ['Árido',550,55],['Oceânico',850,90],['Terrestre',1300,145],
  ['Superterra',2000,240],['Gigante de gelo',3200,400],['Gigante gasoso',5000,650],['Colosso',8000,1100],
  ['Supercolosso',12000,1700],['Titã de gelo',18000,2600],['Titã de magma',27000,4000],
  ['Gigante primordial',40000,6100],['Leviatã',60000,9400],
  ['Mundo ancestral',90000,14000],['Gigante ancestral',130000,21000],
  ['Mundo titânico',190000,32000],['Mundo celestial',280000,48000],
  ['Coração galáctico',400000,75000]
];
const GROWTH_CLASSES=['frigate','tactical','cruiser','heavy','flagship'];
const GROWTH_BOOSTS={critical:'Crítico +4%',hull:'Casco +25%',regen:'Regen. HP +0,2%/s',shield:'Escudo +25%',power:'Dano +20%',drive:'Impulso +15%',warp:'Dobra +1',range:'Alcance +10%',rate:'Cadência +10%',sight:'Visão +10%'};
const GROWTH_RANKS=10;
const GROWTH_STARTS=[
  {shield:1,sight:1}, {power:1,rate:1}, {regen:2}, {drive:1,critical:1}, {drive:1,sight:1}
];
const growthStartLabel=civ=>Object.entries(GROWTH_STARTS[civ]).map(([key,n])=>
  GROWTH_BOOSTS[key].split(' +')[0]+' +'+n).join(' · ');
// Saves created before starting ranks still use the original passive modifiers.
const legacyGrowthTrait=(p,id)=>growthTrait(p,id)&&!p.traitPoints;
const GROWTH_SPECIAL={
  volcanic:['Vulcânico','#ff805e','Explode a até 300 da superfície. Dano de 25% do casco máximo.'],
  frozen:['Congelado','#8ceaff','Cadência −25% a até 300 da superfície. Não acumula.'],
  crystal:['Cristalino','#68ffde','Concede 50% mais XP.'],
  radioactive:['Radioativo','#cfff63','Ao bombardear, sofre dano de 2% do casco máximo por segundo.'],
  habitable:['Habitável','#7bf398','Repara até 20% do casco da frota conforme sua participação.'],
  fortified:['Fortificado','#85adff','Escudo de 25% da vida. Regenera 5% do escudo por segundo após 5 s sem ataques.'],
  exotic:['Exótico','#db97ff','Maior contribuição recebe +25% de dano por 30 s. Não acumula.'],
  golden:['Dourado','#ffd452','Maior contribuição recebe +1 ponto de atributo.'],
  collapsed:['Colapsado','#baaaff','35% de chance de criar um buraco negro por 45 s, mesmo sem buracos negros iniciais.']
};
const growthWorldXP=w=>GROWTH_WORLDS[w.grade][2]*game.config.growthRate*(w.special==='crystal'?1.5:1);
const worldShieldMax=w=>GROWTH_WORLDS[w.grade][1]*.25;
function renewGrowthWorld(w) {
  const mode=game.config.growthRenew;
  const valid=(q,r)=>Math.min(q.x,q.y,game.size-q.x,game.size-q.y)>r+15&&arenaContains(game.arena,q,r+15)&&
    !game.planets.some(v=>v!==w&&dist(v,q)<r+v.r+25)&&
    !game.units.some(u=>alive(u)&&dist(u,q)<r+u.r+5)&&
    !game.gasZones?.some(z=>z.refuge&&dist(z.refuge,q)<r+60);
  if(mode===3) {
    for(let i=0;i<80;i++) {
      const q={x:randomState(game)*game.size,y:randomState(game)*game.size};
      if(!valid(q,w.r)||!gasReachable(q)) continue;
      Object.assign(w,q);
      runtime.staticGrid=new Sectors();
      for(const v of game.planets) runtime.staticGrid.add(v);
      runtime.nextVision=0;
      break;
    }
  } else if(mode===2||mode===4) {
    const legendary=w.grade>=15;
    const grade=clamp(w.grade+(mode===4||randomState(game)<.5?1:-1),legendary?15:0,legendary?19:14);
    const r=30+10*grade;
    if(r<=w.r||valid(w,r)) Object.assign(w,{grade,r,small:grade<2,giant:grade>=7});
  } else if(mode===5&&game.config.growthSpecial&&w.grade<15&&w.startFor==null) {
    const kinds=Object.keys(GROWTH_SPECIAL);
    delete w.special;delete w.barrier;delete w.barrierHit;
    if(randomState(game)<.15) w.special=kinds[Math.floor(randomState(game)*kinds.length)];
    runtime.frozenWorlds=null;
  }
  resetGrowthWorld(w);
}
function resetGrowthWorld(w) {
  w.integrity=GROWTH_WORLDS[w.grade][1];
  if(w.special==='fortified') {
    w.barrier=worldShieldMax(w);
    delete w.barrierHit;
  }
}
function assignSpecialWorlds(free,count,seed) {
  const random=seeded(hash(seed+':special-worlds'));
  const kinds=Object.keys(GROWTH_SPECIAL);
  for(let i=0;i<Math.min(count,free.length);i++) {
    const j=i+Math.floor(random()*(free.length-i));
    [free[i],free[j]]=[free[j],free[i]];
    free[i].special=kinds[Math.floor(random()*kinds.length)];
  }
}
function advanceSpecialWorlds(dt) {
  const worlds=runtime.specialWorlds??=game.planets.filter(w=>w.special==='fortified');
  for(const w of worlds) {
    if(!w.integrity||!(game.time>=w.barrierHit+5)) continue;
    const max=worldShieldMax(w);
    w.barrier=Math.min(max,w.barrier+max*.05*dt);
    if(w.barrier===max) delete w.barrierHit;
  }
  const fields=game.space?.fields;
  if(fields) for(let i=fields.length-1;i>=0;i--) {
    if(fields[i].collapseEnd<=game.time) fields.splice(i,1);
  }
}
function specialWorldAftermath(w) {
  if(w.special==='volcanic') {
    for(const u of game.units) if(alive(u)&&dist(u,w)<=w.r+300) spaceHit(u,u.maxHp*.25);
    runtime.effects.push({type:'impact',x:w.x,y:w.y,time:game.time,size:w.r+300,style:'#ff805e'});
  }
  if(w.special==='collapsed'&&randomState(game)<.35) {
    const fields=game.space.fields;
    const temporary=fields.filter(f=>f.collapseEnd);
    if(temporary.length>=4) fields.splice(fields.indexOf(temporary[0]),1);
    fields.push({kind:'hole',x:w.x,y:w.y,r:310,collapseEnd:game.time+45});
    spaceNotice('Colapso · Buraco negro por 45 s · '+sectorName(w));
  }
}
function growthWorlds(planets,config,seed) {
  const homes=new Map();
  const free=planets.filter(w=>w.startFor==null).sort((a,b)=>a.r-b.r);
  if(config.growthLegendary) {
    const random=seeded(hash(seed+':legendary-worlds'));
    const count=Math.min(free.length,Math.max(1,Math.round(planets.length/200)));
    // Reserve the largest sites and roll independently of the other map rules.
    for(const w of free.splice(free.length-count)) {
      const roll=random();
      w.grade=GROWTH_NORMAL_GRADES+(roll<.40?0:roll<.67?1:roll<.85?2:roll<.95?3:4);
    }
  }
  // Keep the largest worlds rare and preserve the opening around each spawn.
  const high=Math.min(free.length,Math.max(GROWTH_NORMAL_GRADES-10,Math.round(free.length*.12)));
  const common=free.length-high;
  for(const [i,w] of free.entries()) {
    w.grade=i<common?Math.round(i*9/Math.max(1,common-1)):
      10+Math.floor((i-common)*(GROWTH_NORMAL_GRADES-10)/high);
  }
  if(config.growthSpecial) assignSpecialWorlds(free,Math.round(planets.length*.15),seed);
  for(const w of planets) {
    if(w.startFor!=null) {
      w.grade=(homes.get(w.startFor)||0)%3;
      homes.set(w.startFor,w.grade+1);
    }
    w.r=30+w.grade*10;
    w.small=w.grade<2;
    w.giant=w.grade>=7;
    resetGrowthWorld(w);
  }
}
function growthCost(level) {
  const steps=[[1,20],[2,30],[3,45],[4,65],[5,90],[10,220],[15,400],[20,650],[25,950],[30,1300]];
  for(let i=1;i<steps.length;i++) {
    const [hi,b]=steps[i],[lo,a]=steps[i-1];
    if(level<=hi) return Math.round(a+(b-a)*(level-lo)/(hi-lo));
  }
  return 1300+80*(level-30);
}
function growthShip(owner,x,y) {
  const ship=Object.assign(addUnit(owner,'frigate',x,y),{boosts:{...faction(owner).attributes}});
  growthStats(ship);
  return ship;
}
// Base stats before civilization, level and fleet bonuses. Frigates keep their original stats.
const GROWTH_ROLES={
  frigate:'Exploração · +15% de visão',
  tactical:'Perseguição · +15% de dano contra escoltas',
  cruiser:'Defesa · +25% de regeneração de escudo',
  heavy:'Artilharia · 25% do dano em área (raio 100) contra outras naves inimigas',
  flagship:'Comando · outras naves aliadas a até 400 recebem 10% menos dano de armas. Não acumula.'
};
const GROWTH_FUSIONS={
  tactical:{hp:298,shield:122,dps:30},
  cruiser:{hp:571,shield:229,dps:55},
  heavy:{hp:1065,shield:435,dps:105},
  flagship:{hp:2086,shield:814,dps:200}
};
function growthStats(ship) {
  const base=unitState(ship.owner,ship.kind,ship.x,ship.y,ship.id,{...UNIT[ship.kind],...GROWTH_FUSIONS[ship.kind]}),n=faction(ship.owner).growthLevel-1,b=ship.boosts;
  const hp=Math.round(base.maxHp*(1+.03*n+.25*(b.hull||0)));
  const shield=Math.round(base.maxShield*(legacyGrowthTrait(faction(ship.owner),0)?1.15:1)*(1+.025*n+.25*(b.shield||0)));
  ship.hp=ship.hp/ship.maxHp*hp;
  ship.shield=ship.shield/ship.maxShield*shield;
  Object.assign(ship,{maxHp:hp,maxShield:shield,r:base.r});
}
function growthBaseRate(ship) {
  return (1+.1*(ship.boosts.rate||0))*(faction(ship.owner).bossBuffs?.[0]>game.time?1.15:1);
}
function growthFireRate(ship) {
  const rate=growthBaseRate(ship);
  if(!game.config.growthSpecial) return rate;
  const frozen=runtime.frozenWorlds??=game.planets.filter(w=>w.special==='frozen');
  return frozen.some(w=>w.integrity&&dist(ship,w)<=w.r+300)?rate*.75:rate;
}
function growthDamage(ship) {
  const fusion=GROWTH_FUSIONS[ship.kind],def=UNIT[ship.kind];
  const scale=fusion?fusion.dps*def.fire/def.attack:1;
  return scale*(faction(ship.owner).bossBuffs?.[2]>game.time?1.2:1)*(faction(ship.owner).exoticUntil>game.time?1.25:1)*(1+.025*(faction(ship.owner).growthLevel-1)+.20*(ship.boosts.power||0));
}
const growthCloneCost=n=>n<5?1:n<10?2:n<20?3:n<40?4:5;
const growthReady=u=>alive(u)&&!u.fusion&&!(u.formUntil>game.time);
function growthCloneDelay(u) {
  if(!insideGasZone(u,gasZone())) return 7;
  const p=faction(u.owner);
  return p.fleetCombatUntil>game.time||p.bossCombatUntil>game.time?5:0;
}
function cancelFusion(u) {
  const v=at(u.fusion);
  if(v?.fusion===u.id) {
    delete v.fusionLead;delete v.fusion;delete v.fuseEnd;v.nav=null;cancelWarp(v);
  }
  delete u.fusionLead;delete u.fusion;delete u.fuseEnd;u.nav=null;cancelWarp(u);
}
function advanceFusion(u,dt) {
  const v=at(u.fusion);
  if(!alive(v)||v.fusion!==u.id||u.kind!==v.kind) return cancelFusion(u);
  if(dist(u,v)>350||!arenaClear(game.arena,u,v)) {
    delete u.fuseEnd;delete v.fuseEnd;
    navigate(u,v,dt,35);
    return;
  }
  cancelWarp(u);u.travelSpeed=0;
  if(!u.fuseEnd) u.fuseEnd=v.fuseEnd=game.time+2;
  if(game.time<u.fuseEnd) return;
  const first=u.fusionLead?u:v,second=first===u?v:u;
  first.hp=first.maxHp*(u.hp+v.hp)/(u.maxHp+v.maxHp);
  first.shield=first.maxShield*(u.shield+v.shield)/(u.maxShield+v.maxShield);
  first.lastHit=Math.max(u.lastHit,v.lastHit);
  first.lastFire=Math.max(u.lastFire??-100,v.lastFire??-100);
  first.attackAt=Math.max(u.attackAt,v.attackAt);
  cancelFusion(first);
  first.kind=GROWTH_CLASSES[GROWTH_CLASSES.indexOf(first.kind)+1];
  growthStats(first);
  second.hp=0;
  runtime.nextVision=0;
  reindex();
}
function growthCanClone(owner) {
  if(suddenTime()>=0) return false;
  const limit=game.config.growthFleet;
  return !limit||population(owner)<limit;
}
function growthFleet(owner) {
  return (runtime.nextIndex>0?unitsOf(owner):game.units).filter(u=>u.owner===owner&&u.boosts&&alive(u));
}
const GROWTH_TARGETS={nearest:'Mais próximo',weak:'Mais fraco',strong:'Mais forte',dps:'Maior DPS',
  flagship:'Capitânias',defend:'Defesa',focus:'Concentrar fogo'};
function growthTarget(ship,range,targets,excluded) {
  const p=faction(ship.owner),mode=p.growthTarget;
  let best=null,score=-Infinity,distance=Infinity;
  for(const u of targets) {
    if(!u.boosts||u===excluded||u.warp==='cruise'||!attackable(ship,u)) continue;
    const d=dist(ship,u)-u.r;
    if(d>range) continue;
    let value=0;
    switch(mode) {
      case 'weak':value=-u.hp-u.shield;break;
      case 'strong':value=growthShipPower(u);break;
      case 'dps':value=growthDps(u);break;
      case 'flagship':value=Number(u.kind==='flagship');break;
      case 'defend':value=u.lastVictim===p.id&&game.time-u.lastDamageTime<5?1:0;break;
      case 'focus':value=Number(p.focusId===u.id);break;
    }
    if(value>score||value===score&&d<distance) {best=u;score=value;distance=d;}
  }
  if(mode==='focus'&&best&&(!alive(at(p.focusId))||!attackable(ship,at(p.focusId)))) p.focusId=best.id;
  return best;
}
function growthAction(owner,{choice,ships=[],bulk=false,priority}) {
  if(game.config.victory!=='growth'||typeof choice!=='string'||!Array.isArray(ships)) return false;
  const p=faction(owner),a=at(ships[0]),b=at(ships[1]);
  if(!p||p.defeated) return false;
  if(choice==='priority') {
    if(typeof priority!=='string'||!Object.hasOwn(GROWTH_TARGETS,priority)) return false;
    p.growthTarget=priority;delete p.focusId;return true;
  }
  const valid=u=>growthReady(u)&&u.owner===owner&&u.boosts;
  if(choice==='merge') {
    if(!valid(a)||!valid(b)||a===b||a.kind!==b.kind) return false;
    const index=GROWTH_CLASSES.indexOf(a.kind);
    if(index<0||!GROWTH_CLASSES[index+1]) return false;
    // Snapshot one class to avoid cascading into the next tier.
    const pairs=[a,b];
    if(bulk===true) for(const u of growthFleet(owner)) {
      if(valid(u)&&u.kind===a.kind&&u!==a&&u!==b) pairs.push(u);
    }
    for(let i=0;i+1<pairs.length;i+=2) {
      const first=pairs[i],second=pairs[i+1];
      for(const u of [first,second]) {
        u.queue=[];finish(u);
        u.fusion=u===first?second.id:first.id;
        u.fusionLead=u===first;
      }
      if(dist(first,second)<=350&&arenaClear(game.arena,first,second))
        first.fuseEnd=second.fuseEnd=game.time+2;
    }
    return true;
  }
  if(!Number.isSafeInteger(p.attributePoints)||p.attributePoints<=0) return false;
  let spend=bulk===true?p.attributePoints:1;
  if(choice==='clone') {
    if(!growthCanClone(owner)||!valid(a)) return false;
    const count=growthFleet(owner).length,limit=game.config.growthFleet||Infinity;
    const delay=growthCloneDelay(a);
    let made=0;
    spend=0;
    while(count+made<limit) {
      const cost=growthCloneCost(count+made);
      if(spend+cost>p.attributePoints) break;
      const angle=game.nextId*2.4,radius=55*Math.sqrt(1+made/4);
      const pos=navigablePoint(a.x+radius*Math.cos(angle),a.y+radius*Math.sin(angle));
      const ship=growthShip(owner,pos.x,pos.y);
      if(delay) ship.formUntil=game.time+delay;
      made++;spend+=cost;
      if(bulk!==true) break;
    }
    if(!made) return false;
    p.battle.shipsBuilt+=made;
  } else if(Object.hasOwn(GROWTH_BOOSTS,choice)) {
    const rank=p.attributes[choice]||0;
    if(rank>=GROWTH_RANKS) return false;
    spend=Math.min(spend,GROWTH_RANKS-rank);
    p.attributes[choice]=rank+spend;
    if(choice==='sight') runtime.nextVision=0;
    for(const u of growthFleet(owner)) {
      u.boosts[choice]=(u.boosts[choice]||0)+spend;
      if(choice==='hull'||choice==='shield') growthStats(u);
    }
  } else return false;
  p.attributePoints-=spend;
  return true;
}
function awardGrowth(player,xp) {
  const limit=game.config.growthLimit,prior=player.growthLevel;
  player.totalXP=(player.totalXP||0)+xp;
  player.growthXP+=xp;
  while(!limit||player.growthLevel<limit) {
    const cost=growthCost(player.growthLevel);
    if(player.growthXP+1e-8<cost) break;
    player.growthXP=Math.max(0,player.growthXP-cost);
    player.growthLevel++;
  }
  if(player.growthLevel===limit) player.growthXP=0;
  const gained=player.growthLevel-prior;
  if(!gained) return 0;
  player.attributePoints+=gained;
  const repair=Math.min(3,gained)*(player.fleetCombatUntil>game.time?.05:.10);
  for(const ship of growthFleet(player.id)) {
    growthStats(ship);
    ship.hp=Math.min(ship.maxHp,ship.hp+ship.maxHp*repair);
  }
  return gained;
}
function growthBounty(p) {
  const n=p.growthStreak||0;
  return n>=8?100:n>=5?60:n>=3?35:n>=2?20:0;
}
function rewardGrowthKill(player,target,killer) {
  if(growthTrait(player,2)&&killer) {
    killer.hp=Math.min(killer.maxHp,killer.hp+.05*killer.maxHp);
  }
  const tier=GROWTH_CLASSES.indexOf(target.kind);
  if(tier<0) return;
  // Resolve the fleet bounty once, even when a single blast kills several ships.
  const victim=faction(target.owner),reward=growthBounty(victim),previous=growthBounty(player);
  victim.growthStreak=0;
  player.growthStreak=(player.growthStreak||0)+1;
  const bounty=growthBounty(player);
  if(bounty!==previous) spaceNotice('Ameaça · '+player.name+' · '+player.growthStreak+' abates seguidos · +'+bounty+'% de XP pelo próximo abate contra essa frota.');
  if(reward) notifyPlayer(victim.id,'Sequência encerrada por '+player.name+' · Recompensa removida.','info',null,'Militar');
  if(player.growthLevel===game.config.growthLimit) return;
  const xp=10*2**tier*game.config.growthRate*(100+reward)/100;
  const levels=awardGrowth(player,xp);
  const bonus=levels?' · +'+levels+(levels===1?' ponto':' pontos'):'';
  const name=unitName(faction(target.owner).civ,target.kind);
  const extra=reward?' · Ameaça +'+reward+'%':'';
  notifyPlayer(player.id,'Abate · '+name+' · +'+xp+' XP'+extra+bonus,'survey',null,'Militar');
}
function bombard(ship,order,dt) {
  const w=planetAt(order.planet);
  if(!w?.integrity||order.cycle!==(w.cycle||0)) {finish(ship);return;}
  const range=combatRange(ship);
  if(dist(ship,w)>range+w.r) {navigate(ship,w,dt,8);return;}
  if(ship.warp!=='idle') cancelWarp(ship);
  if(w.special==='radioactive') {
    spaceHit(ship,ship.maxHp*.02*dt);
    if(!alive(ship)) return;
  }
  ship.travelSpeed=0;
  ship.angle=Math.atan2(w.y-ship.y,w.x-ship.x);
  if(ship.attackAt>game.time) return;
  const def=UNIT[ship.kind],p=faction(ship.owner);
  ship.attackAt=game.time+def.fire/growthFireRate(ship);
  ship.lastFire=game.time;
  const baseDamage=def.attack*growthDamage(ship)*(civBonus(p,1)?1.1:1);
  const strike=growthStrike(ship,baseDamage);
  const damage=Math.min(w.integrity+(w.barrier||0),strike);
  growthHitNumber(w,damage,strike>baseDamage);
  // Prune before crediting the shot so returning players cannot revive expired damage.
  const contributions=w.growthDamageByOwner??={};
  for(const id in contributions) {
    if(game.time-contributions[id].lastHit>=30) delete contributions[id];
  }
  const entry=contributions[ship.owner]??={damage:0};
  entry.damage+=damage;
  entry.lastHit=game.time;
  const absorbed=Math.min(w.barrier||0,damage);
  if(w.special==='fortified') {
    w.barrier-=absorbed;
    w.barrierHit=game.time;
  }
  w.integrity=Math.max(0,w.integrity-(damage-absorbed));
  runtime.effects.push({type:'shot',x:ship.x,y:ship.y,toX:w.x,toY:w.y,time:game.time,style:CIVS[p.civ].weapon,kind:def.damage});
  if(w.integrity) return;
  delete w.growthDamageByOwner;
  delete w.hitBy; // Legacy saves tracked ship IDs without damage or timestamps.
  w.cycle=(w.cycle||0)+1;
  runtime.knowledgeVersion++;
  const owners=Object.keys(contributions).map(Number);
  const total=owners.reduce((sum,id)=>sum+contributions[id].damage,0);
  const reward=growthWorldXP(w);
  const leader=owners.reduce((a,b)=>contributions[b].damage>contributions[a].damage?b:a);
  for(const owner of owners) {
    const player=faction(owner);
    const share=reward*(contributions[owner].damage/total);
    const earned=share*(growthTrait(player,4)?1.15:1);
    let points=awardGrowth(player,earned);
    if(w.special==='habitable') {
      const repair=.2*contributions[owner].damage/total;
      for(const u of growthFleet(owner)) u.hp=Math.min(u.maxHp,u.hp+u.maxHp*repair);
    }
    if(owner===leader&&w.special==='golden') {player.attributePoints++;points++;}
    if(owner===leader&&w.special==='exotic') player.exoticUntil=game.time+30;
    player.worldKills=(player.worldKills||0)+1;
    const bonus=points?' · +'+points+(points===1?' ponto':' pontos')+' de atributo':'';
    notifyPlayer(owner,w.name+' destruído · +'+Number(earned.toFixed(2))+' XP'+bonus+'.','survey','planetDestroyed');
  }
  runtime.effects.push({type:'impact',x:w.x,y:w.y,time:game.time,size:w.r,style:'#ffc374'});
  if(w.special) specialWorldAftermath(w);
  if(game.config.growthRenew) w.respawn=game.time+60*game.config.growthDelay;
  else if(!--game.worldsLeft) {
    for(const player of game.players) {
      player.tech.galactic_vision=true;
      notifyPlayer(player.id,'Último planeta destruído · Todas as frotas estão visíveis.','warn',owners.includes(player.id)?null:'warn');
    }
    updateVision();
  }
  finish(ship);
}
// Match time drives both the authoritative simulation and the client overlay.
const growthGasStart=()=>Math.max(180,60*game.config.growthPeace);
const GROWTH_WAVES=8, GROWTH_STEP=60;
// Even steps advance, odd steps hold. Derive both from simulation time for LAN and saves.
function growthFront(start,time=game.time) {
  const elapsed=time-start;
  const step=Math.floor(elapsed/GROWTH_STEP);
  if(elapsed<0) return {progress:0,left:-elapsed};
  if(step>=2*GROWTH_WAVES-1) return {progress:1,left:0};
  const moving=step%2===0, wave=Math.floor(step/2)+1;
  const fraction=elapsed/GROWTH_STEP-step;
  return {moving,wave,left:(step+1)*GROWTH_STEP-elapsed,
    progress:(wave-1+(moving?fraction:1))/GROWTH_WAVES};
}
const GAS_DAMAGE_PERCENT=[1,1.5,2,3,4,5,7,10];
function suddenTime(time=game.time) {
  return game.config.victory==='growth'&&game.config.growthSudden?
    time-growthGasStart()-(2*GROWTH_WAVES-1)*GROWTH_STEP:-1;
}
function gasDamagePercent(time=game.time) {
  if(suddenTime(time)>=0) return 10+Math.min(15,Math.floor(suddenTime(time)/8));
  const front=growthFront(growthGasStart(),time);
  return front.progress===1?GAS_DAMAGE_PERCENT.at(-1):front.wave?GAS_DAMAGE_PERCENT[front.wave-1]:0;
}
function gasInset() {
  if(game.config.victory!=='growth'||!game.config.growthGas) return 0;
  return game.size*.45*growthFront(growthGasStart()).progress;
}
const gasOffset=()=>game.arena?.shape==='hollow'?.86:0;
function gasRefugeClear(q,pad) {
  if(!arenaContains(game.arena,q,pad)) return false;
  if(runtime.staticGrid.candidates(q,MAX_PLANET_RADIUS+pad).some(w=>dist(q,w)<w.r+pad)) return false;
  return !game.space?.fields.some(f=>(f.kind==='hole'||f.kind==='portal')&&
    dist(q,f)<pad+(f.kind==='hole'?holeRadius(150):f.r));
}
function gasReachable(q) {
  return game.players.every(start=>{
    let prev=start;
    for(const point of arenaRoute(start,q)) {
      if(!arenaClear(game.arena,prev,point)) return false;
      prev=point;
    }
    return true;
  });
}
// Scale the outline around a point visible from every edge, keeping waves nested.
function gasAnchor(q,shape,size) {
  if(['maze','realms','rooms'].includes(shape)) return Math.hypot(q.x-size/2,q.y-size/2)<size*.052;
  if(shape==='round') return Math.hypot(q.x-size/2,q.y-size/2)<size*.43;
  const ring=game.arena.outer;
  return ring.every((a,i)=>{
    const b=ring[(i+1)%ring.length];
    return (b.x-a.x)*(q.y-a.y)-(b.y-a.y)*(q.x-a.x)>size*.012*dist(a,b);
  });
}
function gasRadius(zone,arena) {
  if(zone.shape==='round') return zone.side/2;
  // The corners of divided maps are farther from the hub than the outer gates.
  const t=(1-zone.side/arena.size)/.9;
  if(zone.shape==='maze') {
    // Reach each successive ring of gates before advancing through the next corridor.
    const layers=arena.size<6000?2:arena.size<12000?3:5;
    const radii=[Math.SQRT1_2,.5,...Array.from({length:layers},(_,i)=>.33-.16*i/(layers-1)),.115,.05];
    const index=clamp(t,0,1)*(radii.length-1),i=Math.min(Math.floor(index),radii.length-2);
    return arena.size*(radii[i]+(radii[i+1]-radii[i])*(index-i));
  }
  const hub=zone.shape==='rooms'?1/6:.115;
  return arena.size*(t<.75?Math.SQRT1_2+(hub-Math.SQRT1_2)*t/.75:hub+(.05-hub)*(t-.75)*4);
}
function gasOutline(zone,arena) {
  const scale=zone.side/arena.size;
  return arena.outer.map(p=>({x:zone.x+p.x*scale,y:zone.y+p.y*scale}));
}
function planGasZones() {
  const size=game.size,random=seeded(hash(game.seed+':gas-zones'));
  const shrink=size*.9/GROWTH_WAVES,half=size*.05;
  const shape=game.arena?.shape;
  const shaped=shape&&shape!=='hollow'&&shape!=='square';
  const hub=['maze','realms','rooms'].includes(shape);
  const routed=hub||shape==='hollow'||game.arena?.walls.length>0;
  const valid=q=>!shaped||gasAnchor(q,shape,size);
  // Reserve a navigable core first so no sequence can close over a void or a wall.
  let core;
  for(const pad of [Math.min(half,360),120,55]) {
    for(let i=0;i<160;i++) {
      const spread=hub?.05:['lake','star'].includes(shape)?.11:.43;
      const q={x:size*(.5+spread*(2*random()-1)),y:size*(.5+spread*(2*random()-1))};
      if(!valid(q)) continue;
      if(gasRefugeClear(q,pad)&&gasReachable(q)) {core=q;break;}
    }
    if(core) break;
  }
  if(!core) {
    for(let row=1;row<32&&!core;row++) for(let col=1;col<32;col++) {
      const q={x:size*col/32,y:size*row/32};
      if(valid(q)&&gasRefugeClear(q,30)&&gasReachable(q)) {core=q;break;}
    }
  }
  // Spawn positions are navigable even on unusually crowded custom layouts.
  core??=game.players.find(p=>gasReachable(p))||game.players[0];
  if(shaped&&!valid(core)) core={x:size/2,y:size/2};
  const zones=[{x:0,y:0,side:size,shape}];
  for(let step=1;step<=GROWTH_WAVES;step++) {
    const prev=zones.at(-1),side=size-shrink*step;
    function origin(last,target) {
      const end=clamp(target-half,0,size-2*half);
      const low=Math.max(last,end-(side-2*half)),high=Math.min(last+shrink,end);
      return low+random()*(high-low);
    }
    const x=shaped?core.x*(1-side/size):origin(prev.x,core.x);
    const y=shaped?core.y*(1-side/size):origin(prev.y,core.y);
    let refuge={x:core.x,y:core.y};
    // Prefer a central rally point, retaining the guaranteed core as a fallback.
    if(!routed&&step<GROWTH_WAVES) for(let i=0;i<16;i++) {
      const q={x:x+side*(.5+(random()-.5)*i/20),y:y+side*(.5+(random()-.5)*i/20)};
      if(insideGasZone(q,{x,y,side,shape})&&gasRefugeClear(q,70)&&gasReachable(q)) {refuge=q;break;}
    }
    zones.push({x,y,side,refuge,shape,...(routed?{routed:true}:{})});
  }
  return zones;
}
function gasZone(time=game.time) {
  if(game.config.victory!=='growth'||!game.config.growthGas) return null;
  if(game.networkViewer!=null&&game.gasView) return game.gasView;
  const start=growthGasStart(),progress=growthFront(start,time).progress;
  const inset=game.size*.45*progress,side=game.size-2*inset;
  // Existing saves keep their original boundary.
  if(!game.gasZones) return {x:inset,y:inset*(1-gasOffset()),side};
  const index=progress*GROWTH_WAVES,i=Math.min(GROWTH_WAVES-1,Math.floor(index));
  const a=game.gasZones[i],b=game.gasZones[i+1],f=index-i;
  const next=time>=start-60&&progress<1?{x:b.x,y:b.y,side:b.side}:null;
  const end=clamp(suddenTime(time)/120,0,1),core=b.refuge;
  const k=1-end*(1-Math.min(1,120/side));
  return {shape:b.shape,routed:b.routed,x:core.x+(a.x+(b.x-a.x)*f-core.x)*k,
    y:core.y+(a.y+(b.y-a.y)*f-core.y)*k,side:side*k,next,refuge:time>=start-60?core:null};
}
// Flood from the final refuge. Reversing this order closes dead ends before their exits.
// Cache only terrain data locally, so saves and LAN frames carry just the refuge and width.
const gasFields=new WeakMap();
function gasField(arena,core) {
  const cached=gasFields.get(arena);
  if(cached&&cached.x===core.x&&cached.y===core.y) return cached;
  const n=144,step=arena.size/n,depth=new Int32Array(n*n).fill(-1);
  const cell=q=>clamp(Math.floor(q.x/step),0,n-1)+n*clamp(Math.floor(q.y/step),0,n-1);
  const point=i=>({x:(i%n+.5)*step,y:(Math.floor(i/n)+.5)*step});
  const queue=[cell(core)];
  depth[queue[0]]=0;
  for(let h=0;h<queue.length;h++) {
    const i=queue[h],a=h?point(i):core;
    for(const offset of [-1,1,-n,n,-n-1,-n+1,n-1,n+1]) {
      const j=i+offset;
      if(depth[j]!==-1||Math.abs(j%n-i%n)>1) continue;
      const b=point(j);
      if(!arenaContains(arena,b)||!arenaClear(arena,a,b)) continue;
      depth[j]=depth[i]+1;queue.push(j);
    }
  }
  const field={n,step,depth,cell,max:depth[queue.at(-1)],x:core.x,y:core.y};
  gasFields.set(arena,field);
  return field;
}
function gasDepth(zone,field,arena) {
  const finish=field.n*.05;
  return Math.ceil(zone.side<=arena.size*.1?zone.side/(2*field.step):
    finish+(field.max-finish)*(zone.side/arena.size-.1)/.9);
}
function insideGasZone(q,zone,arena=game.arena) {
  if(zone?.shape&&arena&&zone.side>=arena.size) return true;
  if(zone?.routed&&zone.refuge&&arena) {
    const field=gasField(arena,zone.refuge),d=field.depth[field.cell(q)];
    if(zone.side<field.step*4) return dist(q,zone.refuge)<=zone.side/2;
    return d>=0&&d<=gasDepth(zone,field,arena);
  }
  if(['round','maze','realms','rooms'].includes(zone?.shape)) {
    const r=gasRadius(zone,arena);
    return (q.x-zone.x-zone.side/2)**2+(q.y-zone.y-zone.side/2)**2<=r*r;
  }
  if(zone?.shape&&zone.shape!=='hollow') {
    const k=arena.size/zone.side;
    return arenaInside(arena.outer,{x:(q.x-zone.x)*k,y:(q.y-zone.y)*k});
  }
  return !zone||q.x>=zone.x&&q.y>=zone.y&&q.x<=zone.x+zone.side&&q.y<=zone.y+zone.side;
}
const SECTOR_INTERVAL=60, SECTOR_SWEEP=10;
function sectorSweep() {
  const wave=game.networkViewer!=null?game.sectorWave:runtime.growthReveal?.wave;
  if(!wave) return null;
  const progress=clamp((game.time-wave.start)/SECTOR_SWEEP,0,1);
  return {...wave,progress,radius:wave.half*Math.SQRT2*progress};
}
function sweptPoint(wave,x,y) {
  const dx=x-wave.x,dy=y-wave.y;
  return Math.abs(dx)<=wave.half&&Math.abs(dy)<=wave.half&&dx*dx+dy*dy<=wave.radius*wave.radius;
}
function growthReveal() {
  const {growthEdges,growthSectors}=game.config;
  if(!growthEdges&&!growthSectors) return null;
  const n=sectorCount(),cells=game.fogCells;
  const depth=growthEdges?Math.ceil(cells*.5*growthFront(60).progress):0;
  const started=growthSectors?Math.min(n*n,Math.floor(game.time/SECTOR_INTERVAL)):0;
  const count=started&&game.time<started*SECTOR_INTERVAL+SECTOR_SWEEP?started-1:started;
  const old=runtime.growthReveal;
  if(old&&old.depth===depth&&old.count===count&&old.started===started) {
    old.changed=false;
    return old;
  }
  // Recreate the same permutation after a save without consuming simulation RNG.
  const order=old?.order||Array.from({length:n*n},(_,i)=>i);
  if(!old&&growthSectors) {
    const random=seeded(game.seed^0x41629);
    for(let i=order.length-1;i>0;i--) {
      const j=Math.floor(random()*(i+1));
      [order[i],order[j]]=[order[j],order[i]];
    }
  }
  // During the sweep use exact coordinates. Only rasterize the sector once it is complete.
  let wave=null;
  if(started>count) {
    const id=order[count],side=game.size/n;
    wave={x:(id%n+.5)*side,y:(Math.floor(id/n)+.5)*side,half:side/2,start:started*SECTOR_INTERVAL,
      code:SECTOR_NAMES[id%n][0]+(1+Math.floor(id/n))};
    if(old&&started>old.started) for(const p of game.players) if(!p.defeated)
      notifyPlayer(p.id,'Revelando setor '+wave.code+'.','info',null);
    if(old&&old.depth===depth&&old.count===count)
      return Object.assign(old,{wave,started,changed:false});
  }
  const sectors=new Set(order.slice(0,count));
  const includes=(x,y)=>Math.min(x,y,game.size-x,game.size-y)<depth*FOG_SIZE||
    sectors.has(Math.floor(x*n/game.size)+n*Math.floor(y*n/game.size));
  const mask=old?.mask||new Uint8Array(cells*cells);
  for(let i=0;i<mask.length;i++) {
    const x=Math.min(game.size-.01,(i%cells+.5)*FOG_SIZE);
    const y=Math.min(game.size-.01,(Math.floor(i/cells)+.5)*FOG_SIZE);
    mask[i]=includes(x,y);
  }
  return runtime.growthReveal={order,depth,count,started,wave,mask,includes,changed:true};
}
