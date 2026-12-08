function aiConstruction(player,kind,origin,workers) {
  const available=workers.filter(unit=>unit.current?.type!=='build');
  if(!available.length||player.stage<BUILD[kind].stage||!hasCost(player,BUILD[kind].cost)) return false;
  const ordered=available.sort((a,b)=>(a.mode==='delivery')-(b.mode==='delivery')||dist(a,origin)-dist(b,origin));
  if(kind==='bio') {
    for(const base of buildingsOf(player.id).filter(b=>b.kind==='base'&&b.build>=1&&alive(b))) {
      for(const socket of bioSockets(base)) {
        if(placementAllowed(player.id,kind,socket)&&placeBuilding(player.id,kind,socket,[ordered[0]])) return true;
      }
    }
    return false;
  }
  for(let i=0;i<12;i++) {
    const angle=player.id*1.6+i*2.4;
    const r=(origin.r||0)+BUILD[kind].r+110+Math.floor(i/6)*120;
    const point={x:origin.x+Math.cos(angle)*r,y:origin.y+Math.sin(angle)*r};
    if(BUILD[kind].refines!==undefined&&!nextPipePost(player.id,point)) continue;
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
  for(const unit of [...fleet,...unitsOf(player.id).filter(u=>UNIT[u.kind].scan)]) {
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
    return value-dist(base,target)*.07;
  };
  return [...candidates.values()].sort((a,b)=>score(b)-score(a));
}
function transferResources(from,to,r,quantity) {
  if(!from||!to||!RES[r]||!ally(from.id,to.id)||from.id===to.id||!game.config.commerce||quantity<=0||from.bank[r]<quantity) return false;
  from.bank[r]-=quantity;
  to.bank[r]+=quantity;
  notifyPlayer(to.id,from.name+' enviou '+number(quantity)+' · '+RES[r].name.toLowerCase()+'.','info');
  return true;
}
function aiCooperation(player,fleet,scouts) {
  const orders=player.standingOrders;
  if(orders&&orders.ends>game.time) {
    if(orders.type==='send') {
      const sender=faction(orders.sender);
      const r=player.bank.findIndex((value,index)=>value>=175&&sender.bank[index]<250);
      if(r>=0) transferResources(player,sender,r,Math.min(150,Math.floor(player.bank[r]*.28)));
      else notifyPlayer(sender.id,player.name+' está com reservas insuficientes.','warn');
      player.standingOrders=null;
      return false;
    }
    if(orders.type==='explore') {
      const observer=scouts[0];
      if(observer) command(observer,{type:'move',x:orders.x,y:orders.y});
      if(observer) observer.autoScout='autoScan';
      player.standingOrders=null;
      return false;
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
    hostile(player.id,signal.attacker)).sort((a,b)=>b.time-a.time)[0];
  if(alert&&fleet.length>=2) {
    for(const ship of fleet.slice(0,Math.max(2,Math.floor(fleet.length/2)))) {
      if(!ship.current||ship.current.type==='hold') command(ship,{type:'attackMove',x:alert.x,y:alert.y});
    }
    return true;
  }
  if(game.config.commerce&&friends.length&&game.time>(player.civ===FERENGI?60:90)&&game.time>(player.aiGoals.trade||0)) {
    const friend=friends.sort((a,b)=>dist(a,player)-dist(b,player))[0];
    const savings=[750,800,475,260];
    const resource=player.bank.findIndex((value,index)=>value>savings[index]&&friend.bank[index]<140);
    if(resource>=0) transferResources(player,friend,resource,100);
    else if(CIVS[player.civ].tradeYield>=1) {
      const home=buildingsOf(player.id).find(tradeCenter);
      const target=home&&friends.flatMap(p=>buildingsOf(p.id)).find(center=>canTradeRoute(player.id,home,center));
      if(target) {
        const merchants=unitsOf(player.id).filter(unit=>alive(unit)&&UNIT[unit.kind].trade);
        const available=merchants.find(unit=>!unit.current);
        if(available) command(available,{type:'trade',target:target.id,from:home.id});
        else if(!merchants.length&&!home.queue.length) enqueue(home,'unit','science');
      }
    }
    player.aiGoals.trade=game.time+50;
  }
  return false;
}
function updateAI(player) {
  const admiral=isAdmiralAI(player);
  player.aiNext=game.time+[5.6,3.5,2.55,1.05][player.difficulty]+randomState(game)*.68;
  const units=unitsOf(player.id).filter(alive);
  const buildings=buildingsOf(player.id).filter(alive);
  const workers=units.filter(u=>u.kind==='worker');
  const scouts=units.filter(u=>UNIT[u.kind].scan);
  const fleet=units.filter(u=>UNIT[u.kind].attack);
  aiResumeConstruction(buildings,workers);
  const base=buildings.find(b=>b.kind==='base'&&b.build>=1);
  if(!base) {
    if(workers.length&&!buildings.some(b=>b.kind==='base')) aiConstruction(player,'base',workers[0],workers);
    return;
  }
  const outposts=buildings.filter(b=>b.kind==='post');
  const storagePressure=postOreCapacity(player)*.6;
  const network=refineryNetwork();
  const needsAlloyRefinery=!buildings.some(b=>b.kind==='refinery'&&b.build>=1&&network.links.has(b.id));
  const chart=game.planets.filter(p=>known(player.id,p)>=3&&p.reserves.some(amount=>amount>15));
  const miningArea=aiMiningArea(player,base);
  const areas=new Map(chart.map(planet=>[planet.id,miningArea(planet)]));
  const miningChart=chart.filter(p=>canMinePlanet(player.id,p)&&(!needsAlloyRefinery||areas.get(p.id)<2));
  const goals=player.aiGoals;
  const science=game.config.victory==='science';
  const upkeep=fleetUpkeep(player.id);
  const reserve=Math.max(95,upkeep*1.8);
  const ageCost=player.stage<game.config.maxStage?costFor(player,'tech','age'):EMPTY_RES();
  const targets=[Math.max(300,ageCost[0]),Math.max(230,reserve,ageCost[1]),Math.max(110,ageCost[2]),Math.max(65,ageCost[3])];
  const attacked=player.combatSignal&&game.time-player.combatSignal.time<28;
  const pursuingStage=ageCost[0]>0&&!needsAlloyRefinery&&workers.length>=5&&!base.queue.some(task=>task.key==='age');
  const savingForStage=pursuingStage&&!attacked&&(player.stage===1||player.bank[3]>=ageCost[3]*.4);
  const load=new Map();
  if(workers.length) {
    for(const p of miningChart) {
      const docks=range(4,r=>p.reserves[r]>15?bestDrop(player.id,r,p)?.distance??Infinity:Infinity);
      load.set(p.id,docks);
    }
  }
  const painter=game.config.victory==='paint'?scouts.at(-1):null;
  if(painter) aiPaintRoute(player,painter);
  for(const scout of scouts) if(scout!==painter&&!scout.current) scout.autoScout='autoScan';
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
      const surplus=[2,3,0].find(resource=>player.bank[resource]>=MARKET_LOT+200);
      if(surplus!==undefined) marketExchange(player,market,surplus,false);
    } else {
      const shortage=MARKET_RESOURCES.find(r=>player.bank[r]<targets[r]*.5&&
        !miningChart.some(world=>Number.isFinite(load.get(world.id)?.[r]))&&player.bank[1]>=reserve+marketQuote(r,true,player));
      if(shortage!==undefined) marketExchange(player,market,shortage,true);
    }
    goals.exchange=game.time+12;
  }
  const workingLimit=Math.min(savingForStage?5+player.stage:7+player.difficulty*3+(player.civ===2?2:0)+Math.floor(game.time/135),
    Math.floor(game.config.pop*.42));
  const queuedWorkers=base.queue.filter(task=>task.key==='worker').length;
  const defenseMinimum=attacked?(admiral?5:3):admiral?3:player.civ===1?2:1;
  const queuedDefense=base.queue.filter(task=>task.key==='frigate').length;
  const defenseCost=costFor(player,'unit','frigate');
  const defenseReserve=[attacked?0:60,Math.round(reserve*.55),attacked?0:player.stage===1?50:15,0];
  const hiredDefense=!needsAlloyRefinery&&game.time>=(admiral?45:65)&&fleet.length+queuedDefense<defenseMinimum&&base.queue.length<2&&
    hasCost(player,defenseCost.map((cost,index)=>cost+defenseReserve[index]))&&enqueue(base,'unit','frigate');
  const scoutLimit=needsAlloyRefinery?1:game.time>240&&miningChart.length<3?3:2;
  const scoutQueued=base.queue.some(task=>UNIT[task.key]?.scan);
  const trainedScout=!hiredDefense&&workers.length>0&&!scoutQueued&&scouts.length<scoutLimit&&
    (!scouts.length||!lowSupplies)&&(!needsAlloyRefinery||player.bank[0]>=BUILD.post.cost[0]+BUILD.refinery.cost[0]+UNIT.scout.cost[0])&&
    enqueue(base,'unit','scout');
  if(!hiredDefense&&!trainedScout&&(!needsAlloyRefinery||!workers.length&&!queuedWorkers)&&workers.length+queuedWorkers<workingLimit&&base.queue.length<2) {
    enqueue(base,'unit','worker');
  }
  const assignments=RES.map((_,resource)=>workers.filter(worker=>worker.current?.type==='gather'&&worker.current.resource===resource&&
    Number.isFinite(load.get(worker.current.planet)?.[resource])).length);
  let missingSuppliers=Math.max(0,Math.ceil(upkeep/160)+(lowSupplies?1:0)-assignments[1]);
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
    if(keepResource&&(oldArea===0||lowSupplies&&r===1)) continue;
    const order=aiMining(player,worker,miningChart,areas,load,assignments,targets);
    if(order&&(!keepResource||areas.get(order.planet)<oldArea)&&
      (order.planet!==current?.planet||order.resource!==r)) {
      command(worker,order);
      if(hasRoute) assignments[r]--;
      assignments[order.resource]++;
    }
  }
  if(pursuingStage&&base.queue.length<2) enqueue(base,'tech','age');
  if((goals.build||0)<=game.time) {
    const candidates=miningChart.filter(p=>areas.get(p.id)<2&&!outposts.some(b=>dist(b,p)<450)&&workers.some(w=>dist(w,p)<2100)&&
      MARKET_RESOURCES.some(r=>p.reserves[r]>180&&(load.get(p.id)?.[r]??Infinity)>690&&player.bank[r]<targets[r]*1.8));
    candidates.sort((a,b)=>(sum(b.reserves)/(dist(b,base)+450))-(sum(a.reserves)/(dist(a,base)+450)));
    const yard=buildings.some(b=>b.kind==='shipyard');
    const lab=buildings.some(b=>b.kind==='lab');
    let built=false;
    if(hasCost(player,BUILD.post.cost)&&!outposts.some(post=>miningArea(post)<2)) {
      const sites=miningChart.filter(p=>areas.get(p.id)<2).sort((a,b)=>
        Number(b.reserves[0]>15)-Number(a.reserves[0]>15)||areas.get(a.id)-areas.get(b.id)||dist(base,a)-dist(base,b));
      built=sites.some(planet=>aiConstruction(player,'post',planet,workers));
    }
    if(!built) {
      for(const post of outposts) {
        const pipes=network.connections.get(post.id);
        if(!pipes||pipes.length>=EXTRACTION_PIPE_LIMIT) continue;
        const kind=MINERAL_REFINERIES.find(kind=>{
          const resource=BUILD[kind].refines;
          const matching=pipes.filter(refinery=>refinery.kind===kind);
          if(matching.length) return !needsAlloyRefinery&&matching.every(refinery=>refinery.build>=1)&&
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
    if(!built&&science) {
      built=['lab','bio','shipyard','turret','spaceport','market'].some(kind=>!buildings.some(building=>building.kind===kind)&&
        facilityTechnologies(kind,player.civ).some(key=>TECH[key].stage<=player.stage&&!player.tech[key])&&
        aiConstruction(player,kind,base,workers));
    }
    if(!built&&upkeep>=65&&player.bank[1]<reserve*1.5&&!buildings.some(b=>b.kind==='bio')) built=aiConstruction(player,'bio',base,workers);
    if(!built&&!yard&&(!savingForStage||admiral||player.stage>=2&&fleet.length<3)&&game.time>(admiral?50:80)) built=aiConstruction(player,'shipyard',base,workers);
    if(!built&&attacked&&!buildings.some(b=>b.kind==='turret')&&workers.length>3) built=aiConstruction(player,'turret',base,workers);
    if(!built&&candidates.length&&outposts.filter(post=>miningChart.some(world=>dist(post,world)<730)).length<3+player.difficulty) {
      built=candidates.some(world=>aiConstruction(player,'post',world,workers));
    }
    if(!built&&!lab&&(admiral||player.stage>=2)&&(!savingForStage||player.scanCount<2)) built=aiConstruction(player,'lab',base,workers);
    if(!built&&!savingForStage&&game.time>100&&workers.length>=5&&!buildings.some(b=>b.kind==='market')&&
      (player.bank[1]>=reserve*2||game.config.commerce&&game.players.some(p=>p.id!==player.id&&!p.defeated&&ally(p.id,player.id)))) {
      built=aiConstruction(player,'market',base,workers);
    }
    goals.build=game.time+(admiral?(built?11:5):(built?19:9));
  }
  if(needsAlloyRefinery) return;
  for(const building of buildings) {
    if(building.build<1||building.queue.length>1) continue;
    const admiralRecruiting=admiral&&building.kind==='shipyard'&&fleet.length<4&&!lowSupplies;
    if(savingForStage&&!admiralRecruiting&&!(building.kind==='lab'&&!player.tech.scan_calibration)) continue;
    if(building.kind==='shipyard') {
      if(!admiralRecruiting&&(fleet.length>=5||science)&&facilityTechnologies(building.kind,player.civ).some(key=>enqueue(building,'tech',key))) continue;
      const wanted=UNITS.filter(def=>def.attack&&def.stage<=player.stage);
      if(player.civ!==1||randomState(game)>.30) wanted.reverse();
      if(player.civ===2&&player.tech.assimilate&&wanted.some(u=>u.key==='tactical')&&!fleet.some(u=>u.kind==='tactical')) {
        wanted.unshift(UNIT.tactical);
      }
      for(const def of wanted) if(enqueue(building,'unit',def.key)) break;
    } else if(building.kind==='lab') {
      facilityTechnologies('lab',player.civ).some(key=>enqueue(building,'tech',key));
    } else if(building.kind==='base'&&workers.length>=5) {
      facilityTechnologies('base',player.civ).some(key=>key!=='age'&&enqueue(building,'tech',key));
    } else if(building.kind==='post'&&(science||oreStock(building)>storagePressure)) {
      POST_STORAGE_TECHS.some(key=>enqueue(building,'tech',key));
    } else if(BUILD[building.kind].refines!==undefined) [...REFINING_TECHS,'industry','deep_mining','bulk_cargo'].some(key=>enqueue(building,'tech',key));
    else if(building.kind==='turret'||building.kind==='bio'||building.kind==='spaceport'||building.kind==='market') facilityTechnologies(building.kind,player.civ)
      .some(key=>(science||!key.startsWith('satellite_')||units.some(unit=>UNIT[unit.kind].collector))&&enqueue(building,'tech',key));
  }
  if(aiCooperation(player,fleet,scouts)) return;
  if(!fleet.length) return;
  const visible=aiTargets(player,fleet,base);
  const emergency=player.combatSignal&&game.time-player.combatSignal.time<18;
  const nearThreat=visible.find(e=>dist(e,base)<690);
  const critical=nearThreat||visible[0];
  const threshold=Math.max(2,[8,6,5,3][player.difficulty]-(player.civ===1?3:player.civ===2?-1:0));
  const cooperating=game.players.some(p=>p.id!==player.id&&ally(p.id,player.id)&&p.aiGoals.attack&&
    game.time-p.aiGoals.attack.time<16&&dist(p.aiGoals.attack,base)<game.size*.62);
  if(critical&&(nearThreat||fleet.length>=threshold||emergency||cooperating)) {
    goals.attack={x:critical.x,y:critical.y,time:game.time};
    for(const ship of fleet) {
      if(ship.current?.type==='assimilate') continue;
      if(player.civ===2&&player.tech.assimilate&&UNIT[ship.kind].index>=4&&ship.energy>=45) {
        const weak=visible.find(e=>!e.structure&&e.hp<e.maxHp*.29&&dist(ship,e)<355);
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
    const knownRivals=game.planets.filter(p=>p.influence!==null&&opposed(player.id,p.influence)&&fogAt(player.id,p.x,p.y)>0);
    const target=knownRivals.sort((a,b)=>(sum(b.reserves)*.02-dist(b,base))-(sum(a.reserves)*.02-dist(a,base)))[0]||
      choose(randomState.bind(null,game),chart.filter(p=>dist(p,base)>620))||{x:game.size*.5,y:game.size*.5};
    const free=fleet.filter(ship=>!ship.current);
    for(const [i,ship] of free.entries()) {
      const angle=i*2.39996;
      command(ship,{type:'attackMove',x:target.x+Math.cos(angle)*85,y:target.y+Math.sin(angle)*85});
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
