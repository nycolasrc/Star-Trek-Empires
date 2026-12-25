function aiConstruction(player,kind,origin,workers) {
  const available=workers.filter(unit=>!['build','repair'].includes(unit.current?.type));
  if(!available.length||player.stage<constructionStage(player.id,kind)||!hasCost(player,costFor(player,'build',kind))) return false;
  const ordered=available.sort((a,b)=>(a.mode==='delivery')-(b.mode==='delivery')||dist(a,origin)-dist(b,origin));
  if(kind==='bio') {
    for(const base of buildingsOf(player.id).filter(b=>b.kind==='base'&&b.build>=1&&alive(b))) {
      for(const socket of bioSockets(base)) {
        if(placementAllowed(player.id,kind,socket)&&placeBuilding(player.id,kind,socket,[ordered[0]])) return true;
      }
    }
    return false;
  }
  for(let i=0;i<30;i++) {
    const angle=player.id*1.6+i*2.4;
    const r=(origin.r||0)+BUILD[kind].r+110+Math.floor(i/6)*120;
    const point={x:origin.x+Math.cos(angle)*r,y:origin.y+Math.sin(angle)*r};
    // Keep the six biological sockets clear as the base expands.
    if(i<24&&buildingsOf(player.id).some(b=>b.kind==='base'&&dist(b,point)<400&&
      bioSockets(b).some(socket=>dist(point,socket)<BUILD.bio.r+BUILD[kind].r+38))) continue;
    if(BUILD[kind].refines!==undefined&&nextPipePost(player.id,point)!==origin) continue;
    const site=placeBuilding(player.id,kind,point,[ordered[0]]);
    if(site) return site;
  }
  return false;
}
function aiResumeConstruction(buildings,workers) {
  const staffed=new Set(workers.filter(unit=>unit.current?.type==='build').map(unit=>unit.current.target));
  const site=buildings.find(building=>building.build<1&&!staffed.has(building.id));
  if(!site) return;
  const worker=workers.filter(unit=>unit.current?.type!=='build').sort((a,b)=>
    Number(a.cargo>0)-Number(b.cargo>0)||dist(a,site)-dist(b,site))[0];
  if(worker) command(worker,{type:'build',target:site.id});
}
const AI_HOME_MINING_RANGE = 900;
function aiMiningArea(player,base) {
  const friends=game.players.filter(p=>p.id!==player.id&&!p.defeated&&ally(player.id,p.id));
  const alliedIds=new Set(friends.map(p=>p.id));
  const alliedBases=friends.flatMap(p=>buildingsOf(p.id).filter(b=>b.kind==='base'&&b.build>=1&&alive(b)));
  return point=>{
    const distance=dist(base,point);
    if(point.startFor!==player.id&&(alliedIds.has(point.startFor)||
      alliedBases.some(friend=>dist(friend,point)<Math.min(distance,AI_HOME_MINING_RANGE)))) return 2;
    return distance<=AI_HOME_MINING_RANGE?0:1;
  };
}
function aiMining(player,worker,planets,areas,load,assignments,targets,resource=null) {
  let best=null;
  let area=Infinity;
  let priority=-Infinity;
  for(const planet of planets) {
    const region=areas.get(planet.id);
    const transit=dist(worker,planet);
    if(region>area||transit>game.size*.45) continue;
    for(let r=0;r<4;r++) {
      if(resource!==null&&r!==resource) continue;
      const distance=load.get(planet.id)[r];
      if(!Number.isFinite(distance)) continue;
      const congestion=planet.assigned.length/planet.capacity;
      const available=player.bank[r]+targets[r]*.34;
      const supplyNeed=targets[r]/available;
      const score=supplyNeed*planet.rate*depositGrade(planet,r)*Math.min(1,planet.reserves[r]/250)/
        (1+congestion*.8+transit/1450+distance/730+assignments[r]*.44);
      if(region<area||score>priority) {
        area=region;
        priority=score;
        best={type:'gather',planet:planet.id,resource:r};
      }
    }
  }
  return best;
}
function aiTargets(player,fleet,base) {
  const candidates=new Map();
  for(const unit of [base,...fleet,...unitsOf(player.id).filter(u=>UNIT[u.kind].scan)]) {
    for(const target of runtime.dynamicGrid.near(unit,visionRadius(unit))) {
      if(!hostile(player.id,target.owner)||!alive(target)||protectedByConversionArea(target)||!visibleEntity(player.id,target)||dist(unit,target)>visionRadius(unit)) continue;
      candidates.set(target.id,target);
    }
  }
  const score=target=>{
    let value=target.structure?(target.kind==='post'?300:target.kind==='base'?370:150):(target.kind==='worker'?345:180);
    if(player.civ===1&&(target.kind==='post'||target.kind==='worker')) value+=220;
    if(player.civ===3&&target.hp<target.maxHp*.75) value+=120;
    if(player.civ===2&&!target.structure&&target.hp<target.maxHp*.3) value+=195;
    const goals=player.aiGoals;
    if(STRATEGIES[player.civ].targets.includes(target.kind)) value+=105;
    if(goals.pact?.against===target.owner) value+=360;
    if(goals.flank&&target.structure&&defFor(target).attack) value-=170;
    if(goals.expand&&['worker','post'].includes(target.kind)) value+=155;
    value-=(goals.history?.[target.owner]?.trust||0)*16;
    return value-dist(base,target)*.07;
  };
  return [...candidates.values()].sort((a,b)=>score(b)-score(a));
}
function aiMeteorThreats(base) {
  return game.meteors.flatMap(meteor=>{
    if(!alive(meteor)) return [];
    const dx=base.x-meteor.x,dy=base.y-meteor.y;
    const x=Math.cos(meteor.angle),y=Math.sin(meteor.angle);
    const distance=dx*x+dy*y;
    const eta=distance/meteor.speed;
    return distance>0&&distance<=meteor.remaining&&eta<60&&Math.abs(dx*y-dy*x)<base.r+meteor.r+85?
      [{meteor,eta}]:[];
  }).sort((a,b)=>a.eta-b.eta);
}
function aiBuildDefense(player,base,buildings,workers,front,turretGoal,wallGoal) {
  const turrets=buildings.filter(b=>(b.kind==='turret'||b.kind==='laserTower')&&dist(b,base)<630);
  const direction=front?Math.atan2(front.y-base.y,front.x-base.x):player.id*2.4;
  if(turrets.length<turretGoal) {
    const sites=range(20,index=>{
      const angle=direction+index*TAU/10;
      const radius=index<10?280:440;
      return {x:base.x+Math.cos(angle)*radius,y:base.y+Math.sin(angle)*radius};
    }).sort((a,b)=>{
      const score=point=>Math.min(620,...turrets.map(turret=>dist(turret,point)))-(front?dist(front,point)*.36:0);
      return score(b)-score(a);
    });
    const worker=workers.find(unit=>unit.current?.type!=='build'&&unit.current?.type!=='repair');
    if(worker&&player.stage>=4&&hasCost(player,BUILD.laserTower.cost)&&sites.some(site=>placeBuilding(player.id,'laserTower',site,[worker]))) return true;
    if(worker&&hasCost(player,BUILD.turret.cost)&&sites.some(site=>placeBuilding(player.id,'turret',site,[worker]))) return true;
  }
  if(!wallGoal) return false;
  const builders=workers.filter(unit=>!['build','repair'].includes(unit.current?.type)).sort((a,b)=>dist(a,base)-dist(b,base));
  if(!builders.length) return false;
  for(const link of wallLinks()) {
    if(link.node.owner===player.id&&!link.gate&&dist(link.center,base)<580&&placeBuilding(player.id,'wallgate',link.center,[builders[0]])) return true;
  }
  const walls=buildings.filter(b=>b.kind==='wall'&&dist(b,base)<580);
  if(walls.length>=wallGoal||builders.length<2||!hasCost(player,BUILD.wall.cost.map(cost=>cost*2))) return false;
  for(let index=0;index<8;index++) {
    const angle=direction+index*Math.PI/4;
    const dx=Math.cos(angle),dy=Math.sin(angle);
    const center={x:base.x+dx*385,y:base.y+dy*385};
    const ends=[-105,105].map(side=>({x:center.x-dy*side,y:center.y+dx*side}));
    if(walls.some(wall=>dist(wall,center)<170)||!ends.every(point=>placementAllowed(player.id,'wall',point))) continue;
    placeBuilding(player.id,'wall',ends[0],[builders[0]]);
    return Boolean(placeBuilding(player.id,'wall',ends[1],[builders[1]]));
  }
  return false;
}
function aiRallyRepairs(player,base,buildings,workers,fleet,urgent) {
  if(player.bank[0]<35||workers.length<3) return;
  const assigned=new Set(workers.filter(unit=>unit.current?.type==='repair').map(unit=>unit.current.target));
  if(assigned.size>=(urgent&&player.difficulty>=2?2:1)) return;
  const target=[base,...buildings.filter(b=>b!==base),...fleet].find(entity=>entity.hp<entity.maxHp*(urgent?.83:.58)&&
    dist(base,entity)<850&&!assigned.has(entity.id)&&(entity.build??1)>=1);
  if(!target) return;
  const worker=workers.filter(u=>!u.cargo&&(!u.current||u.current.type==='gather')).sort((a,b)=>dist(a,target)-dist(b,target))[0];
  if(worker) command(worker,{type:'repair',target:target.id});
}
function aiEconomicRoutes(player,base,units,buildings) {
  const collectors=units.filter(unit=>UNIT[unit.kind].collector);
  const occupied=new Set(collectors.map(unit=>unit.current?.star));
  const orbits=player.stage>=2?game.stars.filter(star=>!occupied.has(star.id)&&dist(base,star)<3000+player.difficulty*200&&
    fogAt(player.id,star.x,star.y)>0&&satelliteOrbitRadius(star)!==null):[];
  for(const unit of collectors.filter(ship=>!ship.current)) {
    orbits.sort((a,b)=>dist(a,unit)-dist(b,unit));
    const star=orbits.shift();
    if(star) command(unit,{type:'patrol',star:star.id,radius:satelliteOrbitRadius(star)});
  }
  const terminals=buildings.filter(tradeCenter);
  const merchants=units.filter(unit=>UNIT[unit.kind].trade);
  const destinations=terminals.length?game.buildings.filter(center=>tradeDestination(player.id,center)):[];
  const loads=new Map();
  for(const ship of merchants) if(ship.current?.type==='trade') {
    const id=ship.current.target;
    loads.set(id,(loads.get(id)||0)+1);
  }
  let route,longest=-1;
  const choices=merchants.some(ship=>!ship.current)?[]:null;
  for(const from of terminals) for(const to of destinations) {
    if(!canTradeRoute(player.id,from,to)) continue;
    const length=dist(from,to);
    if(choices) choices.push({from,to,length});
    if(length>longest) {route={from,to};longest=length;}
  }
  if(route&&choices) for(const merchant of merchants) {
    if(merchant.current) continue;
    let best=-Infinity,selected=route;
    for(const pair of choices) {
      const threat=player.combatSignal;
      const risk=threat&&game.time-threat.time<20&&dist(threat,pair.to)<1200 ? .35 : 1;
      const value=risk*pair.length/(1+(loads.get(pair.to.id)||0)*.5)-dist(merchant,pair.from)*.1;
      if(value>best) {selected=pair;best=value;}
    }
    const {from,to}=selected;
    command(merchant,{type:'trade',target:to.id,from:from.id});
    loads.set(to.id,(loads.get(to.id)||0)+1);
  }
  return {collectors,orbits,merchants,route};
}
function aiTowing(player,port,targets,units) {
  const tugs=units.filter(unit=>UNIT[unit.kind].tug);
  if(!port||peaceRemaining()>0) return {tugs};
  const busy=new Set(tugs.filter(unit=>unit.current?.port===port.id).map(unit=>unit.current.target));
  // A failed path can leave the tractor attached. Release it and try another installation.
  for(const unit of tugs) if(unit.current?.type==='tow'&&unit.current.port===undefined) {
    player.aiGoals.towRetry={id:unit.current.target,until:game.time+45};
    finish(unit);
  }
  const retry=player.aiGoals.towRetry;
  const target=targets.find(site=>site.structure&&site.build>=1&&site.kind!=='base'&&site.kind!=='wall'&&site.kind!=='wallgate'&&
    !site.conversion&&!busy.has(site.id)&&dist(site,port)<1300&&!(retry?.id===site.id&&retry.until>game.time)&&towDock(site,port));
  const tug=tugs.filter(unit=>!unit.current).sort((a,b)=>target?dist(a,target)-dist(b,target):0)[0];
  if(tug&&target&&canTow(tug,target)) command(tug,{type:'tow',target:target.id,port:port.id});
  return {tugs,target};
}
function aiTrainCombat(player,yard,fleet,buildings,defending) {
  const roster=[...fleet.map(unit=>unit.kind),...buildings.flatMap(b=>b.queue.filter(task=>UNIT[task.key]?.attack).map(task=>task.key))];
  const choices=UNITS.filter(def=>def.attack&&def.stage<=player.stage).map(def=>{
    const count=roster.filter(kind=>kind===def.key).length;
    const fast=def.speed>=140;
    const focus=defending?fast:player.civ===2?def.key==='tactical':player.civ===3?def.reach>=300:player.civ===1?fast:!fast;
    const expensive=def.cost[1]+def.cost[2]+def.cost[3];
    const affluence=Math.min(1,player.bank[1]/800,player.bank[2]/475);
    return {def,score:def.attack*.45+affluence*16-(1-affluence)*expensive*.12-count*(player.civ===2?5:9)+
      (focus?14:0)+randomState(game)*8};
  }).sort((a,b)=>b.score-a.score);
  return choices.some(({def})=>enqueue(yard,'unit',def.key));
}
const hasMarket=player=>game.buildings.some(b=>b.owner===player.id&&tradeCenter(b));
const ALLIANCE_PRICE=[250,200,100,40];
// Validate the complete order before moving any resources.
function sendTribute(from,deliveries) {
  if(!from||from.defeated||!game.config.commerce||!hasMarket(from)||
    !Array.isArray(deliveries)||!deliveries.length||deliveries.length>=game.players.length) return false;
  const totals=EMPTY_RES(),seen=new Set();
  for(const entry of deliveries) {
    if(!entry||!Number.isInteger(entry.to)||seen.has(entry.to)) return false;
    const other=faction(entry.to),amounts=entry.amounts;
    if(!other||other===from||other.defeated||!ally(from.id,other.id)||
      !Array.isArray(amounts)||amounts.length!==RES.length||!amounts.some(Boolean)) return false;
    seen.add(entry.to);
    for(let i=0;i<RES.length;i++) {
      const n=amounts[i];
      if(!Number.isSafeInteger(n)||n<0||n%100!==0||!Number.isSafeInteger(totals[i]+n)) return false;
      totals[i]+=n;
    }
  }
  if(!hasCost(from,totals)) return false;
  pay(from,totals);
  for(const {to,amounts} of deliveries) {
    const other=faction(to);
    amounts.forEach((n,i)=>other.bank[i]+=n);
    remember(other,from.id,"aid",2);
    const summary=amounts.map((n,i)=>n?number(n)+' '+RES[i].short.toLowerCase():'').filter(Boolean).join(', ');
    notifyPlayer(to,from.name+' enviou '+summary+'.');
  }
  notifyPlayer(from.id,'Envio concluído · '+number(sum(totals))+' unidades.');
  return true;
}
function transferResources(from,to,r,quantity) {
  if(!from||!to||from.defeated||to.defeated||!hasMarket(from)||!Number.isSafeInteger(quantity)||!Number.isInteger(r)) return false;
  if(!RES[r]||!ally(from.id,to.id)||from.id===to.id||!game.config.commerce||quantity<=0||from.bank[r]<quantity) return false;
  from.bank[r]-=quantity;
  to.bank[r]+=quantity;
  remember(to,from.id,"aid",2);
  notifyPlayer(to.id,from.name+' enviou '+number(quantity)+' · '+RES[r].name.toLowerCase()+'.','info');
  return true;
}
function aiCooperation(player,fleet,scouts) {
  const orders=player.standingOrders;
  if(orders&&(orders.ends<=game.time||!ally(player.id,orders.sender)||faction(orders.sender)?.defeated)) {
    player.standingOrders=null;
    return false;
  }
  if(orders) {
    if(orders.type==='send') {
      const sender=faction(orders.sender);
      const r=[0,1,2,3].filter(i=>player.bank[i]>=175).sort((a,b)=>sender.bank[a]-sender.bank[b])[0]??-1;
      if(!hasMarket(player)) notifyPlayer(sender.id,player.name+' precisa de um Centro Comercial para enviar recursos.','warn');
      else if(r>=0) transferResources(player,sender,r,Math.min(150+10*(player.aiGoals.history?.[sender.id]?.trust||0),Math.floor(player.bank[r]*.28)));
      else notifyPlayer(sender.id,player.name+' está com reservas insuficientes.','warn');
      player.standingOrders=null;
      return false;
    }
    if(orders.type==='explore') {
      const observer=scouts[0];
      if(observer) command(observer,{type:'move',x:orders.x,y:orders.y});
      if(observer) observer.autoScout='autoScan';
      else notifyPlayer(orders.sender,player.name+' não tem sondas disponíveis.','warn');
      player.standingOrders=null;
      return false;
    }
    if(!fleet.length&&!orders.waiting) {
      notifyPlayer(orders.sender,player.name+' aguarda naves de combate para cumprir a ordem.','warn');
      orders.waiting=true;
    }
    const defenders=orders.type==='reinforce'||orders.type==='base'?fleet.slice(0,Math.max(3,Math.ceil(fleet.length*.62))):fleet;
    if(orders.type==='joint'&&game.time<orders.startAt) return true;
    for(const [index,ship] of defenders.entries()) {
      if(ship.allyOrder===orders.id) continue;
      ship.allyOrder=orders.id;
      if(orders.target&&alive(at(orders.target))&&opposed(player.id,at(orders.target).owner)) {
        command(ship,{type:'attack',target:orders.target});continue;
      }
      const angle=index*2.39996;
      const spread=Math.sqrt(index)*29;
      const type=orders.type==='rally'?'move':'attackMove';
      command(ship,{type,x:orders.x+Math.cos(angle)*spread,y:orders.y+Math.sin(angle)*spread});
      if(['rally','defend','base'].includes(orders.type)) command(ship,{type:'hold'},true);
    }
    return true;
  }
  const friends=game.players.filter(p=>p.id!==player.id&&!p.defeated&&ally(p.id,player.id));
  const alert=friends.map(p=>p.combatSignal).filter(signal=>signal&&game.time-signal.time<20&&
    hostile(player.id,signal.attacker)&&
    !(game.config.victory==='zones'&&game.zones.some(zone=>dist(signal,zone)<=zone.r))).sort((a,b)=>b.time-a.time)[0];
  if(alert&&fleet.length>=2) {
    for(const ship of fleet.slice(0,Math.max(2,Math.floor(fleet.length/2)))) {
      if(!ship.current||ship.current.type==='hold') command(ship,{type:'attackMove',x:alert.x,y:alert.y});
    }
    return true;
  }
  if(game.config.commerce&&friends.length&&game.time>(player.civ===FERENGI?60:90)&&game.time>(player.aiGoals.trade||0)) {
    const priority=q=>dist(q,player)-(player.aiGoals.history?.[q.id]?.trust||0)*450;
    const friend=friends.sort((a,b)=>priority(a)-priority(b))[0];
    const savings=[750,800,475,260];
    const resource=player.bank.findIndex((value,index)=>value>savings[index]&&friend.bank[index]<140);
    if(resource>=0) transferResources(player,friend,resource,100);
    player.aiGoals.trade=game.time+50;
  }
  return false;
}
function protectMothership(player,buildings,fleet) {
  const mother=at(player.mothership);
  if(!alive(mother)) return fleet;
  const threats=runtime.dynamicGrid.near(mother,850).filter(enemy=>alive(enemy)&&
    hostile(player.id,enemy.owner)&&defFor(enemy).attack&&dist(mother,enemy)<850&&visibleEntity(player.id,enemy));
  const nearest=threats.sort((a,b)=>dist(mother,a)-dist(mother,b))[0];
  if(nearest) {
    const shelters=buildings.filter(building=>building.build>=1&&
      (building.kind==='turret'||building.kind==='base')&&dist(building,mother)<1500);
    const candidateScore=point=>Math.min(...threats.map(enemy=>dist(point,enemy)))+
      Math.max(0,380-Math.min(380,...shelters.map(building=>dist(point,building))))*.55;
    const offsets=range(8,index=>{
      const angle=index*TAU/8;
      return navigablePoint(mother.x+Math.cos(angle)*510,mother.y+Math.sin(angle)*510);
    });
    const target=offsets.reduce((best,point)=>candidateScore(point)>candidateScore(best)?point:best,mother);
    if(target!==mother&&(mother.current?.type!=='move'||dist(mother.current,target)>230&&
      candidateScore(target)>candidateScore(mother.current)+95)) command(mother,{type:'move',...target});
  }
  const reserve=nearest?Math.max(1,Math.ceil(fleet.length*.55)):fleet.length>=2?1+Number(player.difficulty>=2&&fleet.length>=6):0;
  const escort=[...fleet].sort((a,b)=>Number(Boolean(b.aiMotherGuard))-Number(Boolean(a.aiMotherGuard))||dist(a,mother)-dist(b,mother)).slice(0,reserve);
  for(const ship of fleet) ship.aiMotherGuard=escort.includes(ship);
  for(const ship of escort) {
    if(nearest&&dist(ship,mother)<680) {
      if(ship.current?.target!==nearest.id) command(ship,{type:'attack',target:nearest.id});
    } else {
      const point=mother.current?.type==='move'?mother.current:mother;
      if(dist(ship,point)>225) {
        if(ship.current?.type!=='attackMove'||dist(ship.current,point)>100) {
          command(ship,{type:'attackMove',...navigablePoint(point.x,point.y)});
        }
      } else if(ship.current&&ship.current.type!=='hold') command(ship,{type:'hold'});
    }
  }
  return fleet.filter(ship=>!ship.aiMotherGuard);
}

function aiCaptureZones(player,ships,visible,scouting=false) {
  if(!ships.length) return;
  const allied=owner=>owner!==null&&ally(player.id,owner);
  const objectives=game.zones.map(zone=>{
    const threat=visible.filter(enemy=>!enemy.structure&&dist(enemy,zone)<zone.r+290)
      .sort((a,b)=>dist(a,zone)-dist(b,zone))[0];
    const controlled=allied(zone.owner);
    return {zone,threat,controlled,slots:controlled?1:threat?3:player.difficulty>=2?2:3,assigned:0};
  }).filter(({zone,threat,controlled})=>scouting?!controlled&&!threat&&
    (zone.claimant===null||allied(zone.claimant)):!controlled||threat||zone.contested||zone.claimant!==null);
  if(!objectives.length) return;
  const stationed=ship=>objectives.find(({zone})=>ship.current?.aiZone===zone.id&&dist(ship,zone)<=zone.r);
  const ranked=ships.map(ship=>({ship,station:stationed(ship)})).sort((a,b)=>Boolean(b.station)-Boolean(a.station));
  for(const {ship,station} of ranked) {
    const score=objective=>{
      const {zone,controlled,threat,assigned,slots}=objective;
      return dist(ship,zone)-Number(controlled)*850-Number(allied(zone.claimant))*470-
        Number(ship.current?.aiZone===zone.id)*350-
        Number(threat&&zone.owner!==null)*250+Math.max(0,assigned-slots+1)*1750;
    };
    const available=objectives.filter(item=>item.assigned<item.slots);
    const objective=station??(available.length?available:objectives).reduce((best,item)=>score(item)<score(best)?item:best);
    const {zone,threat}=objective;
    objective.assigned++;
    if(dist(ship,zone)<=zone.r) {
      if(scouting) {
        if(ship.current?.aiZone!==zone.id&&ship.current) finish(ship);
        ship.autoScout=false;
        continue;
      }
      if(threat&&dist(threat,zone)<=zone.r&&dist(ship,threat)>combatRange(ship)+threat.r) {
        const point=navigablePoint(threat.x,threat.y);
        if(dist(point,zone)<=zone.r) {
          if(ship.current?.type!=='move'||ship.current.aiZone!==zone.id||dist(ship.current,point)>28) {
            command(ship,{type:'move',...point,aiZone:zone.id});
          }
          continue;
        }
      }
      if(ship.current?.type!=='hold'||ship.current.aiZone!==zone.id) command(ship,{type:'hold',aiZone:zone.id});
      continue;
    }
    if(ship.current?.aiZone===zone.id&&ship.current.type==='move') continue;
    // Fly into the zone before engaging. Holding position still allows weapons fire.
    command(ship,{type:'move',...navigablePoint(zone.x,zone.y),aiZone:zone.id});
  }
}
function aiRelief(p,base,units,buildings,targets,pressure,visible) {
  const job=p.relief;
  if(!job||job.ship||pressure||p.defeated) return;
  const transport=units.find(u=>u.kind==='apollo');
  const source=planetAt(job.from),destination=planetAt(job.to);
  if(!source||transport&&(transport.current||transport.returnLoad)) return;
  const origin=transport||base;
  const travel=dist(origin,source)+job.distance;
  if(job.ends-game.time<travel/UNIT.apollo.speed+20+(transport?0:UNIT.apollo.time)) return;
  const value=i=>i===1?1:MARKET_BASE_PRICES[i]/MARKET_LOT;
  if(job.reward*value(job.receive)-job.cost*value(job.give)<travel/120) return;
  if(job.cost&&p.bank[job.give]-job.cost<Math.min(targets[job.give],costFor(p,'build','base')[job.give]+100)) return;
  const unsafe=(a,b)=>visible.some(enemy=>{
    if(!defFor(enemy).attack) return false;
    const dx=b.x-a.x,dy=b.y-a.y;
    const t=clamp(((enemy.x-a.x)*dx+(enemy.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
    return Math.hypot(enemy.x-a.x-t*dx,enemy.y-a.y-t*dy)<combatRange(enemy)+100;
  });
  if(unsafe(origin,source)||destination&&unsafe(source,destination)) return;
  if(transport) dispatchRelief(p,transport,job.ends);
  else if(!buildings.some(b=>b.queue.some(task=>task.key==='apollo'))&&base.queue.length<2&&
    costFor(p,'unit','apollo').every((cost,i)=>!cost||p.bank[i]-cost>=Math.min(targets[i],i===1?Math.max(90,fleetUpkeep(p.id)):cost*.2))) enqueue(base,'unit','apollo');
}
function aiSurvival(player,workers,combat,buildings) {
  const id=player.id;
  if(workers.length&&!buildings.some(b=>b.kind==='base')) {
    if(!hasCost(player,costFor(player,'build','base'))&&game.config.commerce) {
      const market=buildings.find(tradeCenter);
      if(market) {
        const cost=costFor(player,'build','base');
        const need=MARKET_RESOURCES.find(i=>player.bank[i]<cost[i]);
        const spare=MARKET_RESOURCES.find(i=>player.bank[i]>=cost[i]+MARKET_LOT);
        if(need!==undefined&&player.bank[1]>=cost[1]+marketQuote(need,true,player)) marketExchange(player,market,need,true);
        else if(spare!==undefined) marketExchange(player,market,spare,false);
      }
      for(const friend of game.players) {
        if(friend===player||friend.defeated||!ally(friend.id,id)||!hasMarket(friend)) continue;
        if(friend.human) {
          if((player.nextHelp??0)<=game.time) notifyPlayer(friend.id,player.name+' pede recursos para reconstruir a estação.');
        } else costFor(player,'build','base').forEach((cost,i)=>{
          const amount=Math.floor(Math.min(cost-player.bank[i],friend.bank[i]-cost*2));
          if(amount>0) transferResources(friend,player,i,amount);
        });
      }
      player.nextHelp??=0;
      if(player.nextHelp<=game.time) player.nextHelp=game.time+120;
    }
    aiConstruction(player,'base',workers[0],workers);
  }
  const free=combat.filter(u=>!u.current);
  if(!free.length) return;
  const target=aiTargets(player,combat,free[0])[0]||player.rememberedBuildings?.find(b=>hostile(id,b.owner));
  const point=target||navigablePoint(game.size*randomState(game),game.size*randomState(game));
  moveFleet(free,point,'attackMove');
}
function updateAI(player) {
  const admiral=isAdmiralAI(player);
  player.aiNext=game.time+[5.6,3.5,2.55,1.05][player.difficulty]+randomState(game)*.68;
  const units=unitsOf(player.id).filter(alive);
  const buildings=buildingsOf(player.id).filter(alive);
  const workers=units.filter(u=>u.kind==='worker');
  const scouts=units.filter(u=>UNIT[u.kind].scan);
  const combat=units.filter(u=>UNIT[u.kind].attack);
  const offensive=game.config.victory==='sudden'?protectMothership(player,buildings,combat):combat;
  let fleet=combat;
  const hasOrder=Boolean(player.standingOrders);
  const coordinating=hasOrder&&aiCooperation(player,offensive,scouts);
  aiResumeConstruction(buildings,workers);
  const base=buildings.find(b=>b.kind==='base'&&b.build>=1);
  if(!base) {
    aiSurvival(player,workers,offensive,buildings);
    return;
  }
  const outposts=buildings.filter(b=>b.kind==='post');
  const storagePressure=postOreCapacity(player)*.6;
  const network=refineryNetwork();
  const needsAlloyRefinery=!buildings.some(b=>b.kind==='refinery'&&b.build>=1&&network.links.has(b.id));
  // Alliance membership changes independently of survey progress.
  const sources=game.players.filter(q=>q===player||game.config.vision&&ally(player.id,q.id));
  const charts=runtime.surveyCharts??=new Map();
  const key=[runtime.knowledgeVersion,Math.floor((game.time+player.id)/15),...sources.map(q=>q.id)].join(':');
  if(charts.get(player.id)?.key!==key) {
    const worlds=game.planets.filter(p=>player.sharedKnowledge?.[p.id]>=3||sources.some(q=>q.knowledge[p.id]>=3));
    const rivals=game.planets.filter(p=>p.influence!==null&&opposed(player.id,p.influence)&&fogAt(player.id,p.x,p.y)>0);
    charts.set(player.id,{key,worlds,rivals});
  }
  const chart=charts.get(player.id).worlds.filter(p=>p.reserves.some(amount=>amount>15));
  const miningArea=aiMiningArea(player,base);
  const areas=new Map(chart.map(planet=>[planet.id,miningArea(planet)]));
  const miningChart=chart.filter(p=>canMinePlanet(player.id,p)&&(!needsAlloyRefinery||areas.get(p.id)<2));
  const goals=player.aiGoals;
  const science=game.config.victory==='science';
  const horde=game.config.victory==='horde';
  const painting=game.config.victory==='paint';
  const upkeep=fleetUpkeep(player.id);
  const reserve=Math.max(95,upkeep*1.8);
  const ageCost=player.stage<game.config.maxStage?costFor(player,'tech','age'):EMPTY_RES();
  const targets=[Math.max(450,ageCost[0]),Math.max(230,reserve,ageCost[1]),Math.max(110,ageCost[2]),Math.max(65,ageCost[3])];
  const meteors=aiMeteorThreats(base);
  const visible=aiTargets(player,fleet,base);
  assessFront(player,fleet,base,visible);
  const nearThreat=visible.find(e=>(e.structure?BUILD[e.kind]:UNIT[e.kind]).attack&&dist(e,base)<690);
  const attacked=nearThreat||player.combatSignal&&game.time-player.combatSignal.time<28;
  const pressure=Boolean(attacked||meteors.some(({eta})=>eta<26));
  // Reserve enough for replacement and upkeep before optional spending.
  const basePrice=costFor(player,'build','base');
  const reserves=targets.map((target,i)=>Math.max(target,basePrice[i]+(i===1?reserve:0)));
  aiRelief(player,base,units,buildings,reserves,pressure,visible);
  const pursuingStage=ageCost[0]>0&&!needsAlloyRefinery&&workers.length>=5&&!base.queue.some(task=>task.key==='age');
  const savingForStage=pursuingStage&&!pressure&&(player.stage===1||player.bank[3]>=ageCost[3]*.4);
  const seekingYard=!needsAlloyRefinery&&workers.length>=5&&game.time>(admiral?50:80)&&
    (!savingForStage||admiral&&fleet.length>=2)&&!buildings.some(b=>b.kind==='shipyard');
  if(pursuingStage&&base.queue.length<2) enqueue(base,'tech','age');
  const load=new Map();
  if(workers.length) {
    for(const p of miningChart) {
      const docks=range(4,r=>p.reserves[r]>15?bestDrop(player.id,r,p)?.distance??Infinity:Infinity);
      load.set(p.id,docks);
    }
  }
  const painters=painting?Math.min(1+player.difficulty,Math.max(1,scouts.length-1)):0;
  for(const [index,scout] of scouts.entries()) if(!scout.current) {
    scout.autoScout=index>=scouts.length-painters&&!needsAlloyRefinery?'autoPaint':'autoScan';
  }
  if(game.config.victory==='zones'&&!fleet.length&&!nearThreat) {
    const scout=scouts.find(unit=>unit.current?.type!=='scan');
    if(scout) aiCaptureZones(player,[scout],visible,true);
  }
  const capacity=populationCapacity(player.id);
  if(!savingForStage&&!needsAlloyRefinery&&capacity<game.config.pop&&capacity-populationCommitted(player.id)<=2) {
    const stalled=buildings.find(b=>b.kind==='hangar'&&b.build<1);
    if(!stalled) aiConstruction(player,'hangar',base,workers);
    else if(!workers.some(unit=>unit.current?.type==='build'&&unit.current.target===stalled.id)) {
      const worker=workers.find(unit=>unit.current?.type!=='build'&&unit.mode!=='delivery');
      if(worker) command(worker,{type:'build',target:stalled.id});
    }
  }
  const lowSupplies=player.bank[1]<reserve;
  const market=buildings.find(tradeCenter);
  if(market&&game.time>=(goals.exchange||0)) {
    if(lowSupplies) {
      const surplus=[2,3,0].find(resource=>player.bank[resource]>=MARKET_LOT+reserves[resource]);
      if(surplus!==undefined) marketExchange(player,market,surplus,false);
    } else {
      const shortage=MARKET_RESOURCES.find(r=>player.bank[r]<targets[r]*.5&&
        (r===0&&player.bank[1]>reserve*3||!miningChart.some(world=>Number.isFinite(load.get(world.id)?.[r])))&&
        player.bank[1]>=reserve+marketQuote(r,true,player));
      if(shortage!==undefined) marketExchange(player,market,shortage,true);
    }
    goals.exchange=game.time+12;
  }
  const workingLimit=Math.min(player.stage===1?6:savingForStage?5+player.stage:7+player.difficulty*3+(player.civ===2?2:0)+Math.floor(game.time/135),
    Math.floor(game.config.pop*.42));
  const queuedWorkers=base.queue.filter(task=>task.key==='worker').length;
  const defenseMinimum=(pressure?(admiral?5:3):admiral?3:player.civ===1?2:1)+
    STRATEGIES[player.civ].reserve+(goals.reinforce?2:0);
  const yard=buildings.find(b=>b.kind==='shipyard'&&b.build>=1&&b.queue.length<2);
  const queuedDefense=buildings.flatMap(b=>b.queue).filter(task=>task.key==='frigate').length;
  const defenseCost=costFor(player,'unit','frigate');
  const defenseReserve=[pressure?0:seekingYard?BUILD.shipyard.cost[0]:60,Math.round(reserve*.55),attacked?0:player.stage===1?50:15,0];
  const hiredDefense=!needsAlloyRefinery&&workers.length>=3&&game.time>=(admiral?45:65)&&fleet.length+queuedDefense<defenseMinimum&&
    yard&&hasCost(player,defenseCost.map((cost,index)=>cost+defenseReserve[index]))&&enqueue(yard,'unit','frigate');
  const surveying=game.config.victory==='domination'||science;
  const scoutLimit=needsAlloyRefinery?1:painting?2+player.difficulty:surveying&&game.time>120?3+Number(admiral):
    game.time>240&&miningChart.length<3?3:2;
  const scoutQueued=base.queue.some(task=>UNIT[task.key]?.scan);
  const trainedScout=!hiredDefense&&workers.length>0&&!scoutQueued&&scouts.length<scoutLimit&&
    (scouts.length===0||!seekingYard||player.bank[0]>=BUILD.shipyard.cost[0]+UNIT.scout.cost[0])&&
    (!scouts.length||!lowSupplies)&&(!needsAlloyRefinery||player.bank[0]>=BUILD.post.cost[0]+BUILD.refinery.cost[0]+UNIT.scout.cost[0])&&
    enqueue(base,'unit','scout');
  if(!hiredDefense&&!trainedScout&&(!needsAlloyRefinery||!workers.length&&!queuedWorkers)&&workers.length+queuedWorkers<workingLimit&&base.queue.length<2&&
    (!seekingYard||player.bank[0]>=BUILD.shipyard.cost[0]+UNIT.worker.cost[0])) {
    enqueue(base,'unit','worker');
  }
  const assignments=RES.map((_,resource)=>workers.filter(worker=>worker.current?.type==='gather'&&worker.current.resource===resource&&
    Number.isFinite(load.get(worker.current.planet)?.[resource])).length);
  let missingSuppliers=player.bank[1]<reserve*1.6?Math.max(0,Math.ceil(upkeep/160)+(lowSupplies?1:0)-assignments[1]):0;
  let missingAlloyMiners=player.bank[0]<targets[0]*.65?Math.max(0,Math.ceil(workers.length*.55)-assignments[0]):0;
  const deficits=targets.some((target,r)=>player.bank[r]<target*.6&&miningChart.some(world=>Number.isFinite(load.get(world.id)?.[r])));
  for(const worker of workers) {
    const current=worker.current;
    if(worker.cargo>0) {
      if(!current) command(worker,{type:'unload'});
      continue;
    }
    if(current&&current.type!=='gather') continue;
    const old=planetAt(current?.planet);
    const r=current?.resource;
    const oldArea=areas.get(old?.id)??Infinity;
    const hasRoute=Number.isFinite(load.get(old?.id)?.[r]);
    const keepResource=hasRoute&&!(deficits&&player.bank[r]>targets[r]*1.25&&assignments[r]>1);
    if(missingSuppliers>0&&!(keepResource&&r===1)) {
      const supplyOrder=aiMining(player,worker,miningChart,areas,load,assignments,targets,1);
      if(supplyOrder) {
        command(worker,supplyOrder);
        if(hasRoute) assignments[r]--;
        assignments[1]++;
        missingSuppliers--;
        continue;
      }
    }
    if(missingAlloyMiners>0&&r!==0&&(!hasRoute||player.bank[r]>targets[r]*.75)) {
      const alloyOrder=aiMining(player,worker,miningChart,areas,load,assignments,targets,0);
      if(alloyOrder&&areas.get(alloyOrder.planet)<2) {
        command(worker,alloyOrder);
        if(hasRoute) assignments[r]--;
        assignments[0]++;
        missingAlloyMiners--;
        continue;
      }
    }
    const missing=[3,2,0].find(i=>ageCost[i]>player.bank[i]&&!assignments[i]);
    if(missing!==undefined&&(!hasRoute||assignments[r]>1||player.bank[r]>targets[r])) {
      const plan=aiMining(player,worker,miningChart,areas,load,assignments,targets,missing);
      if(plan) {
        if(hasRoute) assignments[r]--;
        assignments[missing]++;
        command(worker,plan);
        continue;
      }
    }
    if(keepResource&&(oldArea===0||lowSupplies&&r===1)) continue;
    const order=aiMining(player,worker,miningChart,areas,load,assignments,targets);
    if(order&&(!keepResource||areas.get(order.planet)<oldArea)&&
      (order.planet!==current?.planet||order.resource!==r)) {
      command(worker,order);
      if(hasRoute) assignments[r]--;
      assignments[order.resource]++;
    }
  }
  if(!needsAlloyRefinery) aiRallyRepairs(player,base,buildings,workers,fleet,pressure);
  const port=buildings.find(b=>validSpaceport(b,player.id));
  const objectives=visible.filter(e=>e.structure&&e.build>=1&&e.kind!=='base'&&e.kind!=='wall'&&e.kind!=='wallgate');
  const orbitalEconomy=!needsAlloyRefinery&&aiEconomicRoutes(player,base,units,buildings);
  const tugPlan=!needsAlloyRefinery&&aiTowing(player,port,objectives,units);
  const turretGoal=horde?1+Math.floor(game.hordeWave/([18,14,11,8][player.difficulty]))+
    Math.min(3,Math.ceil(meteors.length/4))+(player.stage>=3?1:0):
    attacked?Math.min(6,1+player.difficulty+Math.floor(visible.filter(e=>dist(e,base)<850).length/4)):0;
  const wallGoal=horde&&game.hordeWave>=2||attacked?2+2*Number(player.difficulty>=2):0;
  if((goals.build||0)<=game.time) {
    const candidates=miningChart.filter(p=>areas.get(p.id)<2&&!outposts.some(b=>dist(b,p)<450)&&workers.some(w=>dist(w,p)<2100)&&
      MARKET_RESOURCES.some(r=>p.reserves[r]>180&&(load.get(p.id)?.[r]??Infinity)>690&&player.bank[r]<targets[r]*1.8));
    candidates.sort((a,b)=>(sum(b.reserves)/(dist(b,base)+450))-(sum(a.reserves)/(dist(a,base)+450)));
    const yards=buildings.filter(b=>b.kind==='shipyard').length;
    const lab=buildings.some(b=>b.kind==='lab');
    let built=false;
    if(hasCost(player,BUILD.post.cost)&&!outposts.some(post=>miningArea(post)<2)) {
      const sites=miningChart.filter(p=>areas.get(p.id)<2).sort((a,b)=>
        Number(b.reserves[0]>15)-Number(a.reserves[0]>15)||areas.get(a.id)-areas.get(b.id)||dist(base,a)-dist(base,b));
      built=sites.some(planet=>aiConstruction(player,'post',planet,workers));
    }
    const ready=workers.length>=4&&!needsAlloyRefinery;
    const count=kind=>buildings.filter(b=>b.kind===kind).length;
    if(ready&&!built&&ageCost[3]>player.bank[3]&&!count('refinery_rare')&&count('refinery_crystal')) {
      built=outposts.some(post=>post.build>=1&&aiConstruction(player,'refinery_rare',post,workers));
    }
    if(ready&&!built&&player.stage>=2&&!count('bio')) built=aiConstruction(player,'bio',base,workers);
    if(ready&&!built&&!yards&&game.time>100) built=aiConstruction(player,'shipyard',base,workers);
    if(ready&&!built&&player.stage>=2&&!lab) built=aiConstruction(player,'lab',base,workers);
    if(!built) {
      for(const post of outposts) {
        const pipes=network.connections.get(post.id);
        if(!pipes||pipes.length>=EXTRACTION_PIPE_LIMIT) continue;
        const kind=MINERAL_REFINERIES.find(kind=>{
          const resource=BUILD[kind].refines;
          const matching=pipes.filter(refinery=>refinery.kind===kind);
          if(matching.length) return count('refinery_rare')&&count('refinery_crystal')&&!needsAlloyRefinery&&matching.every(refinery=>refinery.build>=1)&&
            storedOre(post,resource)>storagePressure&&player.bank[resource]<targets[resource]*.75;
          if(needsAlloyRefinery) return resource===0&&miningChart.some(world=>world.reserves[0]>0&&dist(post,world)<780);
          return storedOre(post,resource)>0||player.bank[resource]<targets[resource]&&miningChart.some(world=>
            world.reserves[resource]>120&&dist(post,world)<780&&
            !(load.get(world.id)?.[resource]<670));
        });
        if(kind&&aiConstruction(player,kind,post,workers)) {built=true;break;}
      }
    }
    if(needsAlloyRefinery) {
      goals.build=game.time+(admiral?(built?7:3):(built?12:5));
      return;
    }
    if(!built&&workers.length>=3&&(!savingForStage||pressure)&&
      (pressure||horde&&game.time>=30)&&player.bank[1]>=BUILD.turret.cost[1]+reserve*.35) {
      const front=meteors[0]?.meteor||nearThreat||attacked&&player.combatSignal||null;
      built=aiBuildDefense(player,base,buildings,workers,front,turretGoal,wallGoal);
    }
    if(!built&&workers.length>=3&&buildings.some(b=>b.kind==='wall')&&player.bank[1]>=BUILD.wallgate.cost[1]+reserve*.35) {
      // Complete an existing passage even after the attack that prompted the wall has ended.
      built=aiBuildDefense(player,base,buildings,workers,null,0,buildings.filter(b=>b.kind==='wall').length);
    }
    if(!built&&ready&&player.stage>=2&&(!savingForStage||player.bank[0]>ageCost[0]+200||!count('wallgate'))&&game.time>160) {
      const level=Math.max(1,Math.min(player.stage-1,Math.floor(game.time/220)));
      if(!count('market')) built=aiConstruction(player,'market',base,workers);
      if(!built&&count('bio')<Math.min(6,Math.max(level,Math.ceil(upkeep/80)))) built=aiConstruction(player,'bio',base,workers);
      if(!built&&count('watch')<level&&count('bio')>count('watch')) {
        const worlds=chart.filter(world=>dist(world,base)<1700&&!buildings.some(b=>b.kind==='watch'&&dist(b,world)<world.r+320));
        built=worlds.some(world=>aiConstruction(player,'watch',world,workers));
      }
      if(!built&&player.bank[1]>150) built=aiBuildDefense(player,base,buildings,workers,null,level,2*level);
    }
    if(!built&&science) {
      built=['lab','bio','shipyard','turret','spaceport','market','watch','hangar','laserTower'].some(kind=>!buildings.some(building=>building.kind===kind)&&
        facilityTechnologies(kind,player.civ).some(key=>TECH[key].stage<=player.stage&&!player.tech[key])&&
        aiConstruction(player,kind,base,workers));
    }
    const bioCount=buildings.filter(b=>b.kind==='bio'&&b.bioStation===base.id).length;
    const bioGoal=Math.min(3,Math.max(Number(orbitalEconomy.orbits.length>0),Math.ceil((upkeep-48)/75)));
    if(!built&&bioCount<bioGoal&&(player.bank[1]<reserve*2||orbitalEconomy.orbits.length>0)&&
      (!savingForStage||upkeep>=80)) built=aiConstruction(player,'bio',base,workers);
    const yardGoal=player.stage>=3&&workers.length>=7&&player.bank[0]>720&&player.bank[1]>reserve*2&&
      (fleet.length>=5||attacked)?2+Number(admiral&&fleet.length>=12):1;
    if(!built&&yards<yardGoal&&(!savingForStage||admiral||player.stage>=2&&fleet.length<3)&&
      game.time>(admiral?50:80)) built=aiConstruction(player,'shipyard',base,workers);
    if(!built&&!savingForStage&&!horde&&player.stage>=3&&!buildings.some(b=>b.kind==='spaceport')&&
      player.bank[0]>=BUILD.spaceport.cost[0]+UNIT.anchor.cost[0]&&peaceRemaining()===0&&
      objectives.some(target=>dist(target,base)<1500)) built=aiConstruction(player,'spaceport',base,workers);
    if(!built&&candidates.length&&outposts.filter(post=>miningChart.some(world=>dist(post,world)<730)).length<3+player.difficulty) {
      built=candidates.some(world=>aiConstruction(player,'post',world,workers));
    }
    if(!built&&!lab&&(admiral||player.stage>=2)&&(!savingForStage||player.scanCount<2)) built=aiConstruction(player,'lab',base,workers);
    if(!built&&!savingForStage&&!seekingYard&&game.time>100&&workers.length>=5) {
      const markets=buildings.filter(b=>b.kind==='market');
      if(!markets.length&&(player.bank[1]>=reserve*2||game.config.commerce&&game.players.some(p=>p.id!==player.id&&!p.defeated&&ally(p.id,player.id)))) {
        built=aiConstruction(player,'market',base,workers);
      } else if(markets.length===1&&!orbitalEconomy.route&&(player.civ===FERENGI||game.config.victory==='economy')&&player.bank[0]>450) {
        const remote=outposts.find(post=>dist(post,markets[0])>=TRADE_MIN_DISTANCE+280&&dist(post,base)<2500);
        if(remote) built=aiConstruction(player,'market',remote,workers);
      }
    }
    goals.build=game.time+(admiral?(built?7:3):(built?10:5));
  }
  if(needsAlloyRefinery) return;
  const yardsReady=buildings.some(b=>b.kind==='shipyard');
  const coreReady=['lab','market','bio','watch','wallgate','turret'].every(kind=>buildings.some(b=>b.kind===kind));
  const pendingSpecial=key=>buildings.reduce((count,building)=>count+building.queue.filter(task=>task.key===key).length,0);
  let satelliteOrders=orbitalEconomy.collectors.length+pendingSpecial('satellite');
  let merchantOrders=orbitalEconomy.merchants.length+pendingSpecial('science');
  let tugOrders=tugPlan.tugs.length+pendingSpecial('anchor');
  for(const building of buildings) {
    if(building.build<1||building.queue.length>1) continue;
    if(building.kind==='watch'&&enqueue(building,'tech','watch_orbit')) continue;
    if(!pressure&&workers.length>=4&&(!yardsReady||player.stage>=2&&!coreReady)&&player.bank[0]<380&&
      !(building.kind==='shipyard'&&fleet.length<defenseMinimum)&&building.kind!=='bio') continue;
    const admiralRecruiting=admiral&&building.kind==='shipyard'&&fleet.length<4&&!lowSupplies;
    if(seekingYard&&!pressure&&player.bank[0]<BUILD.shipyard.cost[0]*2||
      savingForStage&&!admiralRecruiting&&!(building.kind==='lab'&&!player.tech.scan_calibration)) continue;
    if(building.kind==='shipyard') {
      if(!admiralRecruiting&&(fleet.length>=5&&!pressure||science)&&facilityTechnologies(building.kind,player.civ).some(key=>enqueue(building,'tech',key))) continue;
      if(!lowSupplies||pressure&&fleet.length<defenseMinimum) aiTrainCombat(player,building,fleet,buildings,pressure||horde);
    } else if(building.kind==='lab') {
      facilityTechnologies('lab',player.civ).some(key=>enqueue(building,'tech',key));
    } else if(building.kind==='base'&&workers.length>=5) {
      facilityTechnologies('base',player.civ).some(key=>key!=='age'&&enqueue(building,'tech',key));
    } else if(building.kind==='post'&&(science||oreStock(building)>storagePressure)) {
      RESEARCH_FACILITIES.post.some(key=>enqueue(building,'tech',key));
    } else if(BUILD[building.kind].refines!==undefined) REFINERY_UPGRADES.some(key=>enqueue(building,'tech',key));
    else if(['wall','wallgate','hangar'].includes(building.kind)||building.kind==='turret'||building.kind==='laserTower'||building.kind==='bio'||building.kind==='spaceport'||building.kind==='market'||building.kind==='watch') {
      if(building.kind==='bio'&&!lowSupplies&&orbitalEconomy.orbits.length>0&&
        satelliteOrders<Math.min(1+player.difficulty,orbitalEconomy.orbits.length+orbitalEconomy.collectors.length)&&
        enqueue(building,'unit','satellite')) {satelliteOrders++;continue;}
      if(building.kind==='spaceport'&&tugPlan.target&&!lowSupplies&&tugOrders<1+Number(admiral)&&
        enqueue(building,'unit','anchor')) {tugOrders++;continue;}
      if(building===orbitalEconomy.route?.from&&merchantOrders<(player.civ===FERENGI?3:1)+Number(admiral)&&
        enqueue(building,'unit','science')) {merchantOrders++;continue;}
      facilityTechnologies(building.kind,player.civ).some(key=>
        (science||!key.startsWith('satellite_')||satelliteOrders>0)&&enqueue(building,'tech',key));
    }
  }
  fleet=offensive;
  if(coordinating||!hasOrder&&aiCooperation(player,fleet,scouts)) return;
  if(!fleet.length) return;
  if(horde&&(!nearThreat||meteors.some(({eta})=>eta<12))) {
    const incoming=meteors.filter(({meteor})=>dist(meteor,base)<970);
    for(const [index,ship] of fleet.entries()) {
      const target=incoming.length?incoming[Math.floor(index/3)%incoming.length].meteor:null;
      if(target&&dist(ship,base)<920) {
        if(ship.current?.target!==target.id) command(ship,{type:'attack',target:target.id});
      } else if(!ship.current&&dist(ship,base)>300) command(ship,{type:'attackMove',x:base.x,y:base.y});
    }
    return;
  }
  const emergency=player.combatSignal&&game.time-player.combatSignal.time<18;
  const tugTargets=new Set(tugPlan.tugs.filter(ship=>ship.current?.type==='tow').map(ship=>ship.current.target));
  const rivalMother=game.config.victory==='sudden'&&visible.find(target=>target.kind==='mothership');
  const critical=rivalMother||nearThreat||visible.find(target=>!tugTargets.has(target.id));
  if(game.config.victory==='zones') {
    const inZone=point=>game.zones.some(zone=>dist(point,zone)<=zone.r);
    const baseEmergency=emergency&&dist(player.combatSignal,base)<690&&!inZone(player.combatSignal);
    const baseIntruder=nearThreat&&!inZone(nearThreat);
    if(!baseIntruder&&!baseEmergency) {
      aiCaptureZones(player,fleet,visible);
      return;
    }
  }
  if(goals.regroupUntil>game.time&&!pressure&&!hasOrder&&!rivalMother&&!horde) {
    const survivors=fleet.filter(ship=>dist(ship,base)>500&&ship.current?.type!=='move');
    if(survivors.length) moveFleet(survivors,navigablePoint(base.x+180,base.y),'move');
    return;
  }
  const threshold=Math.max(2,[8,6,5,3][player.difficulty]+STRATEGIES[player.civ].threshold+(goals.reinforce?1:0)-(goals.pact?2:0));
  const cooperating=game.players.some(p=>p.id!==player.id&&ally(p.id,player.id)&&p.aiGoals.attack&&
    game.time-p.aiGoals.attack.time<16&&dist(p.aiGoals.attack,base)<game.size*.62);
  if(critical&&(rivalMother||nearThreat||fleet.length>=threshold||emergency||cooperating)) {
    goals.attack={x:critical.x,y:critical.y,time:game.time};
    for(const ship of fleet) {
      if(ship.current?.type==='assimilate') continue;
      if(player.civ===2&&player.tech.assimilate&&UNIT[ship.kind].index>=4&&ship.energy>=45) {
        const weak=visible.find(e=>!e.structure&&e.kind!=='mothership'&&e.hp<e.maxHp*.29&&dist(ship,e)<355);
        if(weak) {command(ship,{type:'assimilate',target:weak.id});continue;}
      }
      if(player.civ===3&&player.tech.cloak&&canUseTacticalSystems(ship)) {
        const gap=dist(ship,critical);
        if(ship.cloak&&gap<=combatRange(ship)+critical.r) turnCloak(ship,false);
        else if(!ship.cloak&&gap>Math.max(520,combatRange(ship)+critical.r)&&ship.energy>64) turnCloak(ship,true);
      }
      if(ship.current?.target!==critical.id) command(ship,{type:'attack',target:critical.id});
    }
  } else if(emergency||cooperating) {
    const signal=emergency?player.combatSignal:game.players.find(p=>p.id!==player.id&&ally(p.id,player.id)&&p.aiGoals.attack&&game.time-p.aiGoals.attack.time<16)?.aiGoals.attack;
    if(signal) for(const ship of fleet.filter(s=>!s.current)) command(ship,{type:'attackMove',x:signal.x,y:signal.y});
  } else if(game.time>(admiral?70:player.civ===1?75:145)&&fleet.length>=threshold&&game.time>=(goals.patrol||0)) {
    const free=fleet.filter(ship=>!ship.current);
    if(free.length) {
      const knownRivals=charts.get(player.id).rivals.filter(p=>p.influence!==null&&opposed(player.id,p.influence)&&fogAt(player.id,p.x,p.y)>0);
      const options=knownRivals.length?knownRivals:chart.filter(p=>dist(p,base)>620);
      const score=planet=>sum(planet.reserves)*.02-dist(planet,base)-(planet.id===goals.lastPatrol?800:0);
      let target={x:game.size*.5,y:game.size*.5},best=-Infinity;
      for(const option of options) {
        const value=score(option);
        if(value>best) {target=option;best=value;}
      }
      goals.lastPatrol=target.id;
      const formation=['line','wedge','box','flank','staggered'][player.civ];
      moveFleet(free,target,'attackMove',false,formation);
    }
    goals.patrol=game.time+(admiral?8:12);
  } else {
    const working=workers.find(u=>u.mode==='delivery')||workers.find(u=>u.mode==='orbit');
    const escort=fleet.find(ship=>!ship.current);
    if(working&&escort&&dist(working,base)>500&&dist(working,escort)>420) {
      command(escort,{type:'attackMove',x:working.x,y:working.y});
    }
  }
}

const STRATEGIES=[
  {name:'Proteção coletiva',reserve:1,threshold:1,targets:['frigate','tactical','heavy']},
  {name:'Ofensiva rápida',reserve:0,threshold:-3,targets:['post','worker','shipyard']},
  {name:'Assimilação',reserve:0,threshold:1,targets:['cruiser','heavy','flagship']},
  {name:'Emboscada',reserve:0,threshold:0,targets:['watch','scout','worker']},
  {name:'Defesa comercial',reserve:1,threshold:2,targets:['market','science','post']}
];
function remember(p,id,event,delta) {
  if(!p||p.human||p.id===id) return;
  const history=p.aiGoals.history??={};
  const item=history[id]??={trust:0};
  if(event==='raid'&&game.time-(item.raid??-Infinity)<25) return;
  item[event]=game.time;
  item.trust=clamp(item.trust+delta,-10,10);
}
function freeDiplomacy() {
  return !game.config.locked&&game.config.diplomacy&&!game.mission&&
    !['horde','sudden','suddenBase'].includes(game.config.victory);
}
function assessFront(player,fleet,base,visible) {
  const goals=player.aiGoals;
  const reports=goals.reports??={};
  // Only count simultaneous sensor contacts. Old estimates expire.
  const groups=new Map();
  for(const e of visible) {
    if(!groups.has(e.owner)) groups.set(e.owner,{time:game.time,ships:0,forts:0,industry:0});
    const row=groups.get(e.owner);
    if(defFor(e).attack) e.structure?row.forts++:row.ships++;
    else if(['worker','post','market','base'].includes(e.kind)) row.industry++;
  }
  for(const [id,row] of groups) reports[id]=row;
  const recent=game.players.filter(q=>!q.defeated&&hostile(player.id,q.id)&&
    reports[q.id]&&game.time-reports[q.id].time<55);
  for(const row of groups.values()) row.own=fleet.length;
  goals.reinforce=recent.some(q=>reports[q.id].ships>Math.max(2,fleet.length));
  goals.flank=recent.some(q=>reports[q.id].forts>=2);
  goals.expand=recent.some(q=>reports[q.id].industry>=4);
  if(!freeDiplomacy()||game.time<120||player.standingOrders||game.time<(goals.reviewDiplomacy||0)) return;
  goals.reviewDiplomacy=game.time+10;
  for(const rival of recent) {
    const strength=reports[rival.id].ships;
    const trust=goals.history?.[rival.id]?.trust||0;
    if(strength>=Math.max(5,fleet.length*2+1)&&!goals.pact&&game.time>=(goals.pactAfter||0)) {
      const partner=game.players.find(q=>!q.human&&!q.defeated&&q!==player&&opposed(player.id,q.id)&&
        hostile(q.id,rival.id)&&!q.aiGoals.pact&&game.time>=(q.aiGoals.pactAfter||0)&&
        (q.aiGoals.history?.[player.id]?.trust||0)>-6&&(goals.history?.[q.id]?.trust||0)>-6&&
        game.time-q.aiGoals.reports?.[rival.id]?.time<55&&
        q.aiGoals.reports[rival.id].ships>=Math.max(5,2*q.aiGoals.reports[rival.id].own+1));
      if(partner) {
        for(const [a,b] of [[player,partner],[partner,player]]) {
          a.aiGoals.pact={with:b.id,against:rival.id,ends:game.time+120};
          a.aiGoals.pactAfter=game.time+210;
        }
        game.relations[keyFor(player.id,partner.id)]='neutral';
        notifyPlayer(rival.id,player.name+' e '+partner.name+' formaram uma coalizão contra você por 2 min.','warn','warn','Diplomacia');
      }
    }
    if(!rival.human||rival.terms||game.time<(goals.nextTerms||0)||goals.pact||
       fleet.length>2||strength<4||base.hp/base.maxHp>(player.civ===1?.14:.32)+trust*.01||
       !visible.some(e=>e.owner===rival.id&&defFor(e).attack&&dist(e,base)<800)) continue;
    const amount=Math.min(400,Math.floor(player.bank[0]*.5));
    rival.terms={from:player.id,ends:game.time+45,amount,alliance:trust>=2};
    goals.nextTerms=game.time+240;
    notifyPlayer(rival.id,player.name+' propõe rendição ou neutralidade.','info','info','Diplomacia');
  }
}
function expireAgreements() {
  for(const a of game.players) {
    const t=a.terms;
    if(t&&(a.defeated||faction(t.from)?.defeated||!opposed(a.id,t.from)||game.time>=t.ends)) delete a.terms;
    const truce=a.aiGoals?.truce;
    if(truce&&game.time>=truce.ends) {
      const key=keyFor(a.id,truce.with);
      if(game.relations[key]==='neutral'&&!a.defeated&&!faction(truce.with).defeated) {
        game.relations[key]='enemy';
        notifyPlayer(truce.with,'Fim do cessar-fogo · '+a.name,'warn');
      }
      delete a.aiGoals.truce;
    }
    const pact=a.aiGoals?.pact;
    if(!pact) continue;
    const b=faction(pact.with),r=faction(pact.against);
    if(!a.defeated&&!b.defeated&&!r.defeated&&game.time<pact.ends&&opposed(a.id,r.id)&&opposed(b.id,r.id)) continue;
    if(game.relations[keyFor(a.id,b.id)]==='neutral') game.relations[keyFor(a.id,b.id)]='enemy';
    delete a.aiGoals.pact;delete b.aiGoals.pact;
    notifyPlayer(r.id,'Coalizão encerrada · '+a.name+' e '+b.name+'.');
  }
}
function settleTerms(p,action) {
  const t=p.terms;
  if(!freeDiplomacy()||!t||t.from!==action.from||t.ends!==action.ends||t.ends<=game.time||
    !['decline','yield','peace','truce','ally'].includes(action.answer)||action.answer==='ally'&&!t.alliance) return false;
  const ai=faction(t.from);
  if(!ai||ai.human||ai.defeated||!opposed(p.id,ai.id)) return false;
  delete p.terms;
  if(action.answer==='yield') surrenderPlayer(ai.id);
  else if(action.answer==='truce') {
    game.relations[keyFor(p.id,ai.id)]='neutral';
    ai.aiGoals.truce={with:p.id,ends:game.time+120};
    remember(ai,p.id,'truce',1);
    notifyPlayer(p.id,'Cessar-fogo por 2 minutos · '+ai.name);
  } else if(action.answer==='ally') {
    game.relations[keyFor(p.id,ai.id)]='ally';
    remember(ai,p.id,'ally',3);
    runtime.layoutVersion++;updateVision();
    notifyPlayer(p.id,'Aliança estabelecida · '+ai.name);
  } else if(action.answer==='peace') {
    const paid=Math.min(ai.bank[0],t.amount);
    ai.bank[0]-=paid;p.bank[0]+=paid;
    game.relations[keyFor(p.id,ai.id)]='neutral';
    remember(ai,p.id,'mercy',4);
    notifyPlayer(p.id,'Neutralidade com '+ai.name+' · +'+number(paid)+' ligas.');
  } else remember(ai,p.id,'refused',-2);
  return true;
}

// Growth AI. Rank preferences are weighted so secondary upgrades remain competitive.
const GROWTH_PLANS=[
  {weights:{shield:3,range:2.6,hull:1.6,rate:1.5},keep:6,clone:3},
  {weights:{power:3,critical:2.6,rate:2,drive:1.5},keep:5,clone:3},
  {weights:{hull:3,regen:2.8,shield:1.5},keep:3,clone:2},
  {weights:{drive:3,range:2.7,sight:2,critical:1.6},keep:5,clone:3},
  {weights:{sight:3,drive:2.5,power:2,rate:1.5},keep:9,clone:2}
];
// Retain an objective across decisions, but let emergencies override it immediately.
function growthStrategy(p,fleet,enemies,env) {
  const closing=env.gas&&env.gas.side<game.size*.32;
  const wounded=fleet.filter(u=>u.hp<u.maxHp*.45).length;
  const urgent=closing?'refuge':wounded>fleet.length/2?'recover':null;
  const old=p.growthPlan;
  if(old&&old.until>game.time&&(!urgent||urgent===old.goal)&&
     (old.goal!=='boss'||env.boss)&&(old.target==null||enemies.some(e=>e.owner===old.target))) return old;
  const seen=enemies.filter(e=>fleet.some(u=>dist(u,e)<3000));
  const counter={};
  const boost=(key,n)=>counter[key]=Math.max(n,counter[key]||0);
  if(seen.length) {
    if(seen.filter(e=>e.kind==='frigate').length>=3) boost('rate',4);
    if(seen.some(e=>['heavy','flagship'].includes(e.kind))) {boost('range',4);boost('drive',3);}
    if(seen.some(e=>unitSpeed(e)>unitSpeed(fleet[0])*1.1)) boost('drive',5);
    if(seen.some(e=>combatRange(e)>combatRange(fleet[0])*1.15)) {boost('range',5);boost('drive',4);}
    if(seen.some(e=>e.boosts.regen>=3)) boost('power',4);
  }
  const leader=seen.reduce((a,b)=>!a||faction(b.owner).growthLevel>faction(a.owner).growthLevel?b:a,null);
  const power=group=>group.reduce((s,u)=>s+growthShipPower(u),0);
  const goal=urgent||(seen.length&&power(seen)>power(fleet)*1.45?'rebuild':
    env.boss&&fleet.some(u=>dist(u,env.boss)<2000)?'boss':
    p.growthLevel<10?'expand':leader&&power(fleet)>power(seen)*1.25?'hunt':
    fleet.length>=6&&!fleet.some(u=>u.kind==='flagship')?'fuse':'expand');
  return p.growthPlan={goal,until:game.time+24,counter,target:goal==='hunt'?leader.owner:null,
    focus:seen.some(e=>e.boosts.regen>=3),fast:counter.drive>=4,swarm:counter.rate===4,
    splash:seen.some(e=>e.kind==='heavy')};
}
function growComputerFleet(p,planState={},enemies=[],env=null) {
  const fleet=growthFleet(p.id),plan=GROWTH_PLANS[p.civ];
  const anchor=fleet.find(growthReady);
  if(!anchor) return;
  const ranks=p.attributes;
  if(p.attributePoints>0) {
    const spent=sum(Object.values(ranks))+(p.battle.shipsBuilt||0);
    const clone=growthCanClone(p.id)&&p.attributePoints>=growthCloneCost(fleet.length)&&(fleet.length===1&&p.growthLevel>=3||
      spent%plan.clone===plan.clone-1||p.civ===4&&fleet.length<3);
    const warp=(ranks.warp||0)<Math.min(5,Math.floor(p.growthLevel/4));
    const priority=k=>Math.max(plan.weights[k]||1,planState.counter?.[k]||0)/(1+(ranks[k]||0));
    const key=Object.keys(GROWTH_BOOSTS).filter(k=>(ranks[k]||0)<GROWTH_RANKS)
      .sort((a,b)=>priority(b)-priority(a))[0];
    const choice=warp?'warp':(clone||!key?'clone':key);
    growthAction(p.id,{choice,ships:[anchor.id]});
  }
  const full=game.config.growthFleet&&fleet.length>=game.config.growthFleet,compact=planState.splash||planState.swarm||['fuse','boss','refuge'].includes(planState.goal);
  const preserve=planState.fast||planState.goal==='rebuild'||planState.goal==='expand'&&p.growthLevel<10;
  const keep=full?1:compact?2:plan.keep+(preserve?2:0);
  if(fleet.some(u=>u.fusion)||fleet.length<=keep) return;
  for(const kind of GROWTH_CLASSES.slice(0,-1)) {
    if(!full&&planState.fast&&kind==='tactical'&&!compact) continue;
    const pair=fleet.filter(u=>growthReady(u)&&u.kind===kind&&u.hp>=u.maxHp*.35&&
      (!env||growthSafe(u,env))&&!enemies.some(e=>dist(u,e)<combatRange(e)+240)&&
      (!env?.boss||dist(u,env.boss)>850)).sort((a,b)=>b.hp-a.hp);
    for(let i=0;i<pair.length-1;i++) {
      const a=pair[i],b=growthNearest(a,pair.slice(i+1));
      if(dist(a,b)>(compact||full?950:350)||!arenaClear(game.arena,a,b)) continue;
      return growthAction(p.id,{choice:'merge',ships:[a.id,b.id]});
    }
  }
}
function growthThreats() {
  const s=game.space||{},fields=s.fields||[];
  const boss=game.meteors.find(m=>m.boss&&alive(m));
  const gas=gasZone(game.time+12);
  const danger=fields.filter(f=>f.kind==='hole').map(f=>({...f,r:f.r+90}));
  if(s.nova) danger.push({...s.nova,r:s.nova.r+70,square:true});
  if(s.helioNova) danger.push({...s.helioNova,r:s.helioNova.r+70});
  if(boss?.volley) for(const point of boss.volley.points) danger.push({...point,r:point.r+35});
  return {danger,gas,boss,crate:s.crate,clouds:fields.filter(f=>f.kind==='cloud'),
    portals:fields.filter(f=>f.kind==='portal')};
}
function growthHazard(q,env) {
  return env.danger.find(f=>(f.square?Math.max(Math.abs(q.x-f.x),Math.abs(q.y-f.y)):dist(q,f))<f.r);
}
function growthSafe(q,env) {
  return insideGasZone(q,env.gas)&&!growthHazard(q,env)&&arenaContains(game.arena,q);
}
function growthPortal(u,goal,env) {
  if(env.portals.length!==2||u.portalUntil>game.time||dist(u,goal)<900) return null;
  let best=null,cost=dist(u,goal)*.78;
  for(let i=0;i<2;i++) {
    const entry=env.portals[i],exit=env.portals[1-i];
    const d=dist(u,entry)+dist(exit,goal)+160;
    if(d<cost&&growthSafe(entry,env)&&growthSafe(exit,env)&&
      arenaClear(game.arena,u,entry)&&arenaClear(game.arena,exit,goal)) {best=entry;cost=d;}
  }
  return best;
}
function growthMove(u,q,reason) {
  if(u.current?.type==='move'&&u.current.intent===reason&&dist(u.current,q)<40) return;
  command(u,{type:'move',x:q.x,y:q.y,intent:reason});
}
function growthRoute(u,goal,env,reason,order=null) {
  const gate=growthPortal(u,goal,env),end=gate||goal;
  let detour=null,nearest=Infinity;
  for(const f of env.danger) {
    const radius=f.square?f.r*Math.SQRT2:f.r;
    if(dist(u,f)>=nearest||distanceToWall(u,end,f)>=radius||dist(u,f)<radius) continue;
    const angle=Math.atan2(u.y-f.y,u.x-f.x);
    const turn=Math.acos(radius/dist(u,f))+.38;
    let best=Infinity;
    for(const sign of [-1,1]) {
      const a=angle+turn*sign;
      const q={x:f.x+Math.cos(a)*(radius+170),y:f.y+Math.sin(a)*(radius+170)};
      if(!growthSafe(q,env)||distanceToWall(u,q,f)<radius-5) continue;
      if(dist(q,end)<best) {best=dist(q,end);detour=q;nearest=dist(u,f);}
    }
  }
  if(detour) return growthMove(u,detour,'detour');
  if(gate) return growthMove(u,gate,'portal');
  if(!order) return growthMove(u,end,reason);
  if(order.type===u.current?.type&&order.target===u.current.target&&order.planet===u.current.planet&&order.cycle===u.current.cycle) return;
  command(u,order);
}
function growthEscape(u,from,env,reason,length) {
  const away=Math.atan2(u.y-from.y,u.x-from.x);
  let best=null,value=-Infinity;
  for(let i=0;i<16;i++) {
    const a=away+i*TAU/16;
    const q=navigablePoint(u.x+length*Math.cos(a),u.y+length*Math.sin(a));
    const crosses=env.danger.some(f=>dist(u,f)>f.r&&distanceToWall(u,q,f)<f.r);
    const score=dist(q,from)+.2*dist(u,q)-(crosses?2*length:0)-(growthSafe(q,env)?0:game.size*3)-
      (arenaClear(game.arena,u,q)?0:length);
    if(score>value) {best=q;value=score;}
  }
  growthMove(u,best,reason);
}
function growthDps(u) {
  const d=UNIT[u.kind];
  return d.attack*growthDamage(u)*growthFireRate(u)*(civBonus(faction(u.owner),1)?1.1:1)*
    (1+.04*(u.boosts.critical||0))/d.fire;
}
function growthTravel(u,distance) {
  const normal=unitSpeed(u);
  if(distance<=920||!autoWarpReady(u)||game.time<u.warpReady) return distance/normal;
  return warpPreparation(faction(u.owner).tech)+(distance-330)/warpSpeed(u)+330/normal;
}
function growthUtility(w,ctx) {
  if(w.special==='golden') return growthCost(ctx.p.growthLevel);
  if(w.special==='habitable') return (ctx.injury||0)*1800;
  if(w.special==='exotic'&&!(ctx.p.exoticUntil>game.time+10)) return 650;
  if(['volcanic','collapsed'].includes(w.special)&&ctx.enemies?.some(e=>dist(e,w)<w.r+300)) return 350;
  return 0;
}
function growthYield(u,w,ctx) {
  const {env,reserved,enemies}=ctx;
  if(!growthSafe(w,env)) return 0;
  const hp=w.integrity+(w.barrier||0),dps=ctx.dps.get(u);
  const assigned=reserved.get(w.id)||0;
  if(assigned&&hp<=assigned*9) return 0;
  const gate=growthPortal(u,w,env);
  const distance=gate?dist(u,gate)+dist(env.portals.find(f=>f!==gate),w):dist(u,w);
  const travel=growthTravel(u,Math.max(0,distance-w.r-combatRange(u)));
  if(assigned&&hp<=assigned*travel) return 0;
  const duration=hp/(assigned+dps);
  let risk=1;
  if(w.special==='radioactive'&&duration*u.maxHp*.02>u.shield+u.hp*.55) return 0;
  if(w.special==='volcanic'&&combatRange(u)<=300) risk*=.65;
  if(w.special==='frozen') risk*=.75;
  if(env.boss&&dist(w,env.boss)<950) risk*=.1;
  if(env.danger.some(f=>distanceToWall(u,w,f)<f.r)) risk*=.5;
  if(ctx.enemyGrid.candidates(w,800).some(e=>dist(e,w)<800)) risk*=.35;
  if(w.special==='golden') risk*=1.5;
  const utility=growthUtility(w,ctx);
  const xp=((ctx.capped?0:growthWorldXP(w))+utility)*dps/(assigned+dps);
  if(ctx.plan?.goal==='recover'&&w.special==='habitable') risk*=3;
  if(ctx.plan?.goal==='expand'&&ctx.plan.region&&dist(w,ctx.plan.region)<1300) risk*=1.4;
  // XP arrives only on destruction. Discount long commitments, especially at low levels.
  const seconds=travel+duration;
  const horizon=(ctx.p.civ===4?18:30)+Math.min(90,ctx.p.growthLevel*2);
  return risk*xp/((seconds+.25)*Math.sqrt(1+seconds/horizon));
}
function growthDecision(ratio) {
  return ratio>=1.65?'pursue':ratio>=1.15?'attack':ratio>=.85?'regroup':ratio>=.55?'avoid':'flee';
}
function growthCanFightBoss(m,group,dps) {
  if(!group.length) return false;
  const damage=group.reduce((n,u)=>n+dps.get(u),0);
  const health=group.reduce((n,u)=>n+u.hp+u.shield,0);
  const targets=m.form===1?1:Math.min(4,group.length);
  const incoming=m.damage*targets*(bossPhase(m)===3?2:1.45);
  return health/incoming>m.hp/Math.max(1,damage-(m.form===1?m.damage*.65:0))*1.2;
}
function growthNearest(u,list) {
  let best=null,d=Infinity;
  for(const q of list) {
    const distance=dist(q,u);
    if(distance<d) {best=q;d=distance;}
  }
  return best;
}
function growthRest(u,enemy,env) {
  const cloud=growthNearest(u,env.clouds.filter(f=>growthSafe(f,env)&&dist(u,f)<2100&&(!enemy||dist(enemy,f)>550)));
  if(cloud) {
    if(dist(u,cloud)>cloud.r*.55) return growthRoute(u,cloud,env,'hide');
    return command(u,{type:'hold'});
  }
  if(enemy&&dist(u,enemy)<1100) return growthEscape(u,enemy,env,'recover',1500);
  if(u.current?.intent!=='recover') command(u,{type:'hold'});
}
function growthScout(u,ctx) {
  const {env}=ctx;
  if(u.current?.intent==='explore'&&growthSafe(u.current,env)) return;
  let goal=null,score=-Infinity;
  for(let i=0;i<16;i++) {
    const angle=TAU*(i/16+u.id*.618);
    const d=Math.min(game.size*.35,Math.max(1200,warpSpeed(u)*4));
    const q=navigablePoint(u.x+Math.cos(angle)*d,u.y+Math.sin(angle)*d);
    if(!growthSafe(q,env)) continue;
    const value=(fogAt(u.owner,q.x,q.y)===0?3:0)+dist(u,q)/d+randomState(game)*.25;
    if(value>score) {goal=q;score=value;}
  }
  if(goal) growthRoute(u,goal,env,'explore');
  else growthMove(u,ctx.center,'safe');
}
function growthFarm(u,ctx) {
  let best=null,score=0;
  // Limit expensive route and threat checks to nearby known worlds on giant maps.
  const local=ctx.worlds.length>80?ctx.grid.candidates(u,3500):ctx.worlds;
  let candidates=local;
  if(!local.length&&ctx.worlds.length) {
    // Sample a stable spread rather than evaluating every remote world per ship.
    const step=ctx.worlds.length/64;
    candidates=Array.from({length:64},(_,i)=>ctx.worlds[Math.floor(i*step)]);
  }
  for(const w of candidates) {
    let value=growthYield(u,w,ctx);
    if(u.current?.planet===w.id) value*=1.25;
    if(value>score) {score=value;best=w;}
  }
  if(!best) return growthScout(u,ctx);
  if(ctx.plan?.goal==='expand'&&!ctx.plan.region) ctx.plan.region={x:best.x,y:best.y};
  ctx.reserved.set(best.id,(ctx.reserved.get(best.id)||0)+ctx.dps.get(u));
  growthRoute(u,best,ctx.env,'farm',{type:'bombard',planet:best.id,cycle:best.cycle||0});
}
function growthTacticalFactor(u,foe,ctx) {
  let factor=1;
  if(combatRange(u)>combatRange(foe)*1.1) factor*=1.15;
  if(unitSpeed(u)>unitSpeed(foe)*1.1) factor*=1.1;
  if(!insideGasZone(foe,ctx.env.gas)) factor*=1.1;
  if(!arenaClear(game.arena,u,ctx.center)) factor*=.8;
  if(u.boosts.regen) factor*=1+.01*u.boosts.regen;
  if(growthTrait(faction(u.owner),3)) factor*=1.1;
  if(civBonus(faction(u.owner),2)) factor*=1+(u.adapt?.[UNIT[foe.kind].damage]?.value||0)*.5;
  return factor;
}
function growthEngage(u,foe,ctx) {
  const {env,ready,enemies,power,p,leader}=ctx;
  const allies=ready.filter(q=>dist(u,q)<850);
  const threats=enemies.filter(q=>dist(foe,q)<800);
  const strength=list=>list.reduce((n,q)=>n+power.get(q),0);
  let ratio=strength(allies)/Math.max(1,strength(threats));
  ratio*=growthTacticalFactor(u,foe,ctx)/growthTacticalFactor(foe,u,ctx);
  if(allies.length*2<ready.length) ratio*=.75;
  if(ready.some(a=>dist(a,u)>=850&&dist(a,u)<1300&&arenaClear(game.arena,a,u))) ratio*=1.15;
  if(ctx.plan.goal==='rebuild') ratio*=.8;
  const decision=growthDecision(ratio*(p.civ===1?1.12:1));
  if(decision==='flee'||decision==='avoid') {
    delete u.rallySince;
    return growthEscape(u,foe,env,decision,decision==='flee'?1750:780);
  }
  if(decision==='regroup') {
    u.rallySince??=game.time;
    const cloud=p.civ===3&&growthNearest(u,env.clouds.filter(f=>growthSafe(f,env)&&dist(f,foe)<1100));
    if(cloud&&game.time-u.rallySince<6&&dist(u,foe)>combatRange(u)) {
      if(dist(u,cloud)<cloud.r*.65) return command(u,{type:'hold'});
      return growthRoute(u,cloud,env,'ambush');
    }
    if(leader!==u&&dist(leader,u)>220) return growthRoute(u,leader,env,'regroup');
    if(game.time-u.rallySince<4&&dist(u,foe)>combatRange(u)) return command(u,{type:'hold'});
  } else delete u.rallySince;
  if(!growthSafe(foe,env)&&dist(u,foe)>combatRange(u)+foe.r) return growthMove(u,ctx.center,'safe');
  growthRoute(u,foe,env,decision,{type:'attack',target:foe.id,intent:decision});
}
function growthAI(p) {
  p.aiNext=game.time+1.1+p.id*.05;
  const env=growthThreats(),{boss,crate}=env;
  const enemies=game.units.filter(u=>alive(u)&&hostile(p.id,u.owner)&&visibleEntity(p.id,u));
  const active=growthFleet(p.id);
  if(!active.length) return;
  const plan=growthStrategy(p,active,enemies,env);
  growComputerFleet(p,plan,enemies,env);
  const fleet=growthFleet(p.id).filter(growthReady);
  if(!fleet.length) return;
  const power=new Map([...fleet,...enemies].map(u=>[u,growthShipPower(u)]));
  const dps=new Map(fleet.map(u=>[u,growthDps(u)]));
  const center=env.gas?.refuge||arenaProject(game.arena,{x:game.size/2,y:game.size*(.5-.45*gasOffset())});
  const ready=[];
  for(const u of fleet) {
    u.recovering=u.hp<u.maxHp*(u.recovering ? .65 : .25);
    const hazard=growthHazard(u,env);
    if(hazard) {
      const radius=hazard.r*(hazard.square?Math.SQRT2:1);
      growthEscape(u,hazard,env,'evacuate',Math.max(1100,radius+250-dist(u,hazard)));
    } else if(!insideGasZone(u,env.gas)) growthRoute(u,center,env,'escapeGas');
    else if(u.recovering) growthRest(u,growthNearest(u,enemies),env);
    else ready.push(u);
  }
  ready.sort((a,b)=>power.get(b)-power.get(a));
  const leader=ready[0];
  if(!leader) return;
  const capped=game.config.growthLimit&&p.growthLevel>=game.config.growthLimit;
  const injury=Math.max(...fleet.map(u=>1-u.hp/u.maxHp));
  const utility={p,injury,enemies};
  const worlds=game.planets.filter(w=>w.integrity&&known(p.id,w)&&insideGasZone(w,env.gas)&&(!capped||growthUtility(w,utility)>0));
  const grid=new Sectors(1750);
  if(worlds.length>80) for(const w of worlds) grid.add(w);
  const enemyGrid=new Sectors(800);
  for(const enemy of enemies) enemyGrid.add(enemy);
  const ctx={p,plan,capped,injury,env,enemies,power,dps,ready,leader,worlds,grid,enemyGrid,center,reserved:new Map()};
  const collector=crate&&growthSafe(crate,env)&&growthNearest(crate,ready.filter(u=>dist(u,crate)<1800));
  const squad=ready.filter(u=>u!==collector);
  const scout=squad.length>=(p.civ===4?2:4)&&game.config.visibility==='hidden'&&!p.tech.galactic_vision?squad.at(-1):null;
  const hunters=squad.length>=3?squad.slice(1,1+Math.floor(squad.length/3)):[];
  const bossGroup=boss?squad.filter(u=>dist(u,boss)<1250&&!enemies.some(e=>dist(u,e)<Math.max(760,visionRadius(u)))):[];
  const challenge=boss&&growthSafe(boss,env)&&growthCanFightBoss(boss,bossGroup,dps);
  const focus=growthNearest(leader,enemies.filter(e=>plan.target==null||e.owner===plan.target));
  for(const u of ready) {
    const nearest=growthNearest(u,enemies);
    const foe=focus&&(plan.focus||plan.goal==='hunt')&&dist(u,focus)<1100?focus:nearest;
    const distance=foe?dist(u,foe):Infinity;
    const hunt=hunters.includes(u)||capped||!worlds.length||p.civ===1;
    if(boss&&dist(u,boss)<900&&!challenge) {
      growthEscape(u,boss,env,'avoidBoss',1300);continue;
    }
    if(distance<Math.max(760,visionRadius(u))) {
      growthEngage(u,foe,ctx);continue;
    }
    if(!foe) delete u.rallySince;
    if(u===collector) {growthRoute(u,crate,env,'collect');continue;}
    if(challenge&&bossGroup.includes(u)) {
      growthRoute(u,boss,env,'boss',{type:'attack',target:boss.id,intent:'boss'});continue;
    }
    if(plan.goal==='refuge'&&dist(u,center)>Math.max(100,env.gas.side*.25)) {
      growthRoute(u,center,env,'refuge');continue;
    }
    if(capped&&worlds.length&&u===leader) {growthFarm(u,ctx);continue;}
    if(plan.goal==='boss'&&boss&&dist(u,boss)>1100&&growthSafe(boss,env)&&growthCanFightBoss(boss,ready,dps)) {
      growthRoute(u,boss,env,'assemble');continue;
    }
    if(plan.goal==='hunt'&&focus&&growthSafe(focus,env)&&distance>1100) {growthRoute(u,focus,env,'intercept');continue;}
    if(u===scout) {growthScout(u,ctx);continue;}
    if(plan.goal==='rebuild'&&worlds.length) {growthFarm(u,ctx);continue;}
    if(foe&&hunt&&(capped||!worlds.length||distance<(p.civ===1?2600:1800))) {
      const ratio=power.get(u)/Math.max(1,power.get(foe));
      if(ratio>=1.65) {growthEngage(u,foe,ctx);continue;}
      if(capped||!worlds.length) {
        // Close as a group, then reassess before committing at contact range.
        const rally=u!==leader&&dist(u,leader)>600;
        growthRoute(u,rally?leader:foe,env,rally?'regroup':'hunt');continue;
      }
    }
    if(u!==leader&&dist(u,leader)>1300&&!hunters.includes(u)&&!capped&&worlds.length) {
      growthRoute(u,leader,env,'regroup');continue;
    }
    growthFarm(u,ctx);
  }
}
