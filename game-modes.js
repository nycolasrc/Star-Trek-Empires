const EXTRA_MODES = [['timed','Limite de Tempo'],['horde','Horda'],['paint','Pintura Galáctica']];
const MODE_SETTINGS = {
  timeLimit:{mode:'timed',label:'Limite de tempo (min)',min:1,max:180},
  hordeInterval:{mode:'horde',label:'Intervalo entre hordas (min)',min:1,max:15},
  hordeGoal:{mode:'horde',label:'Quantidade de hordas',min:1,max:100},
  paintGoal:{mode:'paint',label:'Mapa a pintar (%)',min:1,max:100}
};
const LEGACY_HORDE_GOAL=10;
const HORDE_ATTACKERS_PER_BASE=4;
const HORDE_METEOR_LIMIT=8*HORDE_ATTACKERS_PER_BASE*4;

function modeSetting(key,value) {
  const {min,max}=MODE_SETTINGS[key];
  return Number.isFinite(value)?clamp(Math.round(value),min,max):DEFAULTS[key];
}

function paintGridSize(size) {
  return clamp(Math.ceil(size/160),24,72);
}

function initGameMode() {
  if(game.config.victory==='horde') {
    game.config.hordeGoal??=LEGACY_HORDE_GOAL;
    game.hordeWave??=0;
    for(const player of game.players) {
      player.hordeStation??=game.buildings.find(base=>base.owner===player.id&&base.kind==='base'&&alive(base))?.id;
    }
    for(const meteor of game.meteors) if(meteor.horde&&Number.isFinite(meteor.approachSpeed)) {
      meteor.speed=meteor.approachSpeed;
      delete meteor.approachSpeed;
      delete meteor.approachDistance;
    }
    game.nextHorde??=modeSetting('hordeInterval',game.config.hordeInterval)*60;
  }
  if(game.config.victory==='paint') {
    game.territory??=[];
    game.paintVersion??=0;
    runtime.paintCells=new Map(game.territory.map(cell=>[cell.id,cell]));
    runtime.paintOwners=new Map(game.players.map(player=>[player.id,teamOwner(player)]));
    const n=paintGridSize(game.size);
    runtime.paintTargets=new Map(game.units.filter(unit=>unit.autoScout==='autoPaint'&&Number.isInteger(unit.current?.paintSector))
      .map(unit=>[runtime.paintOwners.get(unit.owner)*n*n+unit.current.paintSector,unit.id]));
    runtime.lastPaintCell=new Map(game.territory.length?game.units.map(ship=>[ship.id,paintCellId(ship,n,game.size/n)]):[]);
  }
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
  const teams=new Map();
  for(const player of game.players) {
    const owner=teamOwner(player);
    if(!teams.has(owner)) teams.set(owner,{owner,score:0,active:false,members:[]});
    const team=teams.get(owner);
    team.members.push(player.id);
    team.active||=!player.defeated;
    if(goal==='timed') team.score+=timedScore(player);
  }
  if(goal==='paint') for(const cell of game.territory) {
    teams.get(cell.owner).score++;
  }
  return [...teams.values()].sort((a,b)=>b.score-a.score||a.owner-b.owner);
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
  if(goal==='timed'&&game.time<modeSetting('timeLimit',game.config.timeLimit)*60) return null;
  const standings=modeStandings(goal).filter(team=>team.active);
  const leader=standings[0];
  if(goal==='paint'&&leader.score<paintRequired()) return null;
  return standings.filter(team=>team.score===leader.score).flatMap(team=>team.members);
}

function scheduleHorde() {
  const goal=hordeGoal();
  if(game.time<game.nextHorde||game.hordeWave>=goal) return;
  const bases=game.players.filter(player=>!player.defeated).map(hordeCommandStation).filter(Boolean);
  const progress=game.hordeWave/Math.max(1,goal-1);
  const count=1+Math.min(HORDE_ATTACKERS_PER_BASE-1,Math.floor(progress*HORDE_ATTACKERS_PER_BASE));
  if(game.meteors.length+count*bases.length>HORDE_METEOR_LIMIT) return;
  const wave=++game.hordeWave;
  game.nextHorde=game.time+modeSetting('hordeInterval',game.config.hordeInterval)*60;
  const corners=[{x:0,y:0},{x:game.size,y:0},{x:game.size,y:game.size},{x:0,y:game.size}];
  for(const base of bases) {
    const approaches=corners.map(start=>{
      const blocked=game.planets.reduce((total,planet)=>total+Number(
        collisionTime(start,base,planet,planet,planet.r+72)!==null),0);
      return {start,blocked,order:randomState(game)};
    }).sort((a,b)=>a.blocked-b.blocked||a.order-b.order);
    for(let i=0;i<count;i++) {
      const {start}=approaches[i];
      const distance=dist(start,base);
      const direction=Math.atan2(base.y-start.y,base.x-start.x);
      const type=Math.min(METEORS.length-1,Math.floor((progress+i*.07)*METEORS.length));
      const meteor=addMeteor(type,start,direction,distance+200);
      meteor.horde=true;
      meteor.hp=meteor.maxHp=Math.round(meteor.hp*(1+.55*progress));
      meteor.damage=Math.round(meteor.damage*(1+.28*progress));
      const arrival=clamp(distance/90,35,150)+i*6;
      meteor.speed=distance/arrival;
    }
  }
  for(const player of game.players) if(player.human&&!player.defeated) {
    notifyPlayer(player.id,'Horda '+wave+'/'+goal+' · Meteoros detectados nos cantos do mapa.','warn','meteor');
  }
}

function paintRequired() {
  return Math.ceil(paintGridSize(game.size)**2*modeSetting('paintGoal',game.config.paintGoal)/100);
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
      if(id!==last) {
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
  const source=paintCellId(unit,n,step),x=source%n,y=Math.floor(source/n);
  const walls=wallSegments();
  for(let radius=1;radius<n;radius++) {
    let best=null;
    for(let row=y-radius;row<=y+radius;row++) {
      if(row<0||row>=n) continue;
      const stride=Math.abs(row-y)===radius?1:2*radius;
      for(let column=x-radius;column<=x+radius;column+=stride) {
        if(column<0||column>=n) continue;
        const sector=column+row*n;
        if(paintCells.get(sector)?.owner===owner) continue;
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

function aiPaintRoute(player,ship) {
  if(!ship||ship.current?.type==='move') return;
  const n=paintGridSize(game.size), step=game.size/n, owner=runtime.paintOwners.get(player.id);
  const source=paintCellId(ship,n,step);
  const x=source%n,y=Math.floor(source/n);
  let target=null;
  let best=-Infinity;
  for(let i=0;i<18;i++) {
    const angle=TAU*i/18;
    const length=3+player.difficulty+randomState(game)*5;
    const column=clamp(Math.round(x+Math.cos(angle)*length),0,n-1);
    const row=clamp(Math.round(y+Math.sin(angle)*length),0,n-1);
    const lengthInCells=Math.hypot(column-x,row-y);
    if(lengthInCells<2) continue;
    let score=0;
    for(let j=1;j<=6;j++) {
      const id=Math.round(x+(column-x)*j/6)+n*Math.round(y+(row-y)*j/6);
      if(runtime.paintCells.get(id)?.owner!==owner) score++;
    }
    score+=lengthInCells*.11;
    if(score>best) {
      target=navigablePoint((column+.5)*step,(row+.5)*step);
      best=score;
    }
  }
  if(target) command(ship,{type:'move',...target});
}
