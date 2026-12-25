const canSetScoutMode = (unit,value) => Boolean(UNIT[unit.kind].scan&&
  ([false,'explore','autoScan'].includes(value)||value==='autoPaint'&&game.config.victory==='paint'));

function configureFleetShip(unit,mode,value,append=false) {
  if(mode==='stop'||mode==='releaseTow') {
    if(unit.fusion) cancelFusion(unit);
    unit.queue=[];unit.autoScout=false;unit.autoRepair=false;finish(unit);
  } else if(mode==='warp'&&canWarp(unit)) unit.autoWarp=Boolean(value);
  else if(mode==='cloak') turnCloak(unit,Boolean(value));
  else if(mode==='redirect'&&unit.current?.type==='gather') unit.current.retarget=Boolean(value);
  else if(mode==='scout'&&canSetScoutMode(unit,value)) {
    const replace=value&&!append;
    if(replace) unit.queue=[];
    if(replace||unit.current?.automatic) finish(unit);
    if(value) unit.wake=game.time;
    unit.autoScout=value;
  } else if(mode==='repair'&&unit.kind==='worker'&&[false,'structures','ships'].includes(value)) {
    const replace=value&&!append;
    if(replace) unit.queue=[];
    if(replace||unit.current?.type==='repair'&&unit.current.automatic) finish(unit);
    unit.autoRepair=value;unit.wake=game.time;
  }
}

function discardCargo(ships) {
  const loaded=ships.filter(ship=>ship.kind==='worker'&&ship.cargo>0);
  for(const worker of loaded) {
    if(['gather','unload'].includes(worker.current?.type)) finish(worker);
    Object.assign(worker,{cargo:0,cargoType:null,cargoPlanet:null,drop:null,tripStart:null,unloadAt:null,routeCheck:0});
  }
  return loaded.length>0;
}

function setFleetCloak(ships,enabled) {
  let changed=false;
  for(const ship of ships) {
    if(ship.cloak!==enabled&&turnCloak(ship,enabled)) changed=true;
  }
  return changed;
}

function setFleetWarpLimit(ships,value) {
  const fleet=ships.filter(ship=>canWarp(ship));
  if(!fleet.length) return false;
  const endpoint=value==='min'||value==='max';
  if(!endpoint&&(!Number.isFinite(value)||value<1||value>10||
    ships.some(ship=>ship.kind!==ships[0].kind))) return false;
  for(const ship of fleet) {
    if(value==='max') delete ship.warpPreference;
    else ship.warpPreference=value==='min'?1:value;
    if(ship.warp==='cruise') ship.travelSpeed=Math.min(ship.travelSpeed||0,warpSpeed(ship)*stellarSpeedFactor(ship));
  }
  return true;
}

function lanPoint(point) {
  return point&&Number.isFinite(point.x)&&Number.isFinite(point.y)&&
    point.x>=0&&point.y>=0&&point.x<=game.size&&point.y<=game.size;
}
const lanResource = resource => resource==='auto'||Number.isInteger(resource)&&resource>=0&&resource<RES.length;
function lanShipOrder(unit,raw) {
  if(!raw||typeof raw!=='object') return null;
  const type=raw.type, owner=unit.owner, def=UNIT[unit.kind], p=faction(owner);
  const target=Number.isInteger(raw.target)?at(raw.target):null;
  const planet=Number.isInteger(raw.planet)?planetAt(raw.planet):null;
  switch(type) {
    case 'bombard':
      return game.config.victory==='growth'&&unit.boosts&&planet?.integrity&&known(owner,planet)>0?
        {type,planet:planet.id,cycle:planet.cycle||0}:null;
    case 'move':case 'attackMove':
      return lanPoint(raw)?{type,x:raw.x,y:raw.y}:null;
    case 'tow': {
      if(!canTow(unit,target)||!visibleEntity(owner,target)) return null;
      if(raw.port!==undefined) {
        const port=at(raw.port);
        return validSpaceport(port,owner)&&port!==target?{type,target:target.id,port:port.id}:null;
      }
      if(raw.x===undefined&&raw.y===undefined) return {type,target:target.id};
      return lanPoint(raw)&&structureFits(target,raw)?{type,target:target.id,x:raw.x,y:raw.y}:null;
    }
    case 'hold':return {type};
    case 'attack':
      return def.attack&&attackable(unit,target)&&(target.meteor||visibleEntity(owner,target))?{type,target:target.id}:null;
    case 'build':
      return unit.kind==='worker'&&alive(target)&&target.structure&&target.build<1&&ally(owner,target.owner)?{type,target:target.id}:null;
    case 'repair':
      return canRepair(unit,target)?{type,target:target.id}:null;
    case 'unload':
      return unit.kind==='worker'?{type,target:compatibleDock(target,owner,unit.cargoType)?target.id:undefined}:null;
    case 'gather':
      if(unit.kind!=='worker'||!canMinePlanet(owner,planet)||!lanResource(raw.resource)) return null;
      return {type,planet:planet.id,resource:raw.resource,retarget:false,
        preferredResource:Number.isInteger(raw.preferredResource)&&lanResource(raw.preferredResource)?raw.preferredResource:undefined};
    case 'scan':
      return def.scan&&canSurveyPlanet(owner,planet)?{type,planet:planet.id}:null;
    case 'patrol': {
      const star=starAt(raw.star);
      if(raw.star!==undefined&&!star) return null;
      const body=star||planet||(target?.structure?target:null);
      if(!canOrbit(unit,body)) return null;
      const limits=patrolLimits(body);
      const radius=star?satelliteOrbitRadius(star):Number.isFinite(raw.radius)?clamp(raw.radius,limits.min,limits.max):limits.initial;
      if(radius===null) return null;
      return {type,...(star?{star:star.id}:planet?{planet:planet.id}:{target:target.id}),radius,
        patrolSpeed:Number.isFinite(raw.patrolSpeed)?clamp(raw.patrolSpeed,1,unitSpeed(unit)*.70):undefined,
        spacing:Number.isFinite(raw.spacing)?clamp(raw.spacing,-Math.PI,Math.PI):0};
    }
    case 'trade': {
      const from=at(raw.from);
      return def.trade&&canTradeRoute(owner,from,target)?{type,from:from.id,target:target.id}:null;
    }
    case 'assimilate':
      return p.civ===2&&p.tech.assimilate&&canUseTacticalSystems(unit)&&alive(target)&&!target.structure&&!target.meteor&&target.kind!=='mothership'&&
        hostile(owner,target.owner)&&visibleEntity(owner,target)?{type,target:target.id}:null;
    case 'intel':
      return p.civ===3&&p.tech.intel&&def.scan&&alive(target)&&target.structure&&opposed(owner,target.owner)&&
        visibleEntity(owner,target)?{type,target:target.id}:null;
    default:return null;
  }
}

function planetSignalAllies(owner) {
  return game.players.filter(player=>player.id!==owner&&player.human&&!player.defeated&&ally(owner,player.id));
}
const captureZoneAt=id=>game.config.victory==='zones'&&Number.isInteger(id)?game.zones?.[id]:undefined;
const mapSignalTarget=signal=>signal.zone===undefined?planetAt(signal.planet):captureZoneAt(signal.zone);
const ownMapSignal=(owner,target,id)=>game.planetSignals?.find(signal=>
  signal.owner===owner&&signal[target]===id&&signal.expires>game.time);
function removePlanetSignal(owner,id) {
  const index=game.planetSignals.findIndex(signal=>signal.id===id&&signal.owner===owner);
  if(index<0) return false;
  game.planetSignals.splice(index,1);
  return true;
}
function sendMapSignal(owner,target,id,kind) {
  if(!Number.isInteger(id)||typeof kind!=='string'||!Object.hasOwn(PLANET_SIGNALS,kind)) return false;
  const point=mapSignalTarget({[target]:id});
  if(!point||target==='planet'&&known(owner,point)<2) return false;
  const current=ownMapSignal(owner,target,id);
  if(current?.kind===kind) return removePlanetSignal(owner,current.id);
  const allies=planetSignalAllies(owner);
  if(target==='planet'&&!allies.length) return false;
  game.planetSignals=game.planetSignals.filter(signal=>signal.expires>game.time&&(signal.owner!==owner||signal[target]!==id));
  const owned=game.planetSignals.filter(signal=>signal.owner===owner);
  if(owned.length>=8) game.planetSignals.splice(game.planetSignals.indexOf(owned[0]),1);
  game.planetSignals.push({id:game.nextId++,owner,[target]:id,kind,expires:game.time+PLANET_SIGNAL_DURATION,
    audience:[owner,...allies.map(player=>player.id)]});
  return true;
}
function applyLanAction(owner,action) {
  const p=faction(owner);
  if(!p?.human||p.defeated||!action||game.lanWinners) return false;
  const entity=at(action.entity);
  const owned=alive(entity)&&entity.owner===owner;
  const ship=owned&&!entity.structure?entity:null;
  const building=owned&&entity.structure?entity:null;
  switch(action.type) {
    case 'terms':return settleTerms(p,action);
    case 'doctrine': {
      if(!Array.isArray(action.ships)||!action.ships.length||action.ships.length>game.units.length) return false;
      const fleet=[...new Set(action.ships)].map(at);
      if(fleet.some(u=>!alive(u)||u.structure||u.owner!==owner||!UNIT[u.kind]?.attack)) return false;
      const mode=action.mode,target=at(action.target);
      if(mode==='circuit') {
        const route=action.points;
        if(!Array.isArray(route)||route.length<2||route.length>12||!route.every(lanPoint)||
          !route.some(point=>dist(point,route[0])>30)) return false;
        for(const [i,u] of fleet.entries()) {
          const angle=i*2.39996,radius=Math.sqrt(i)*26;
          const points=route.map(q=>navigablePoint(q.x+radius*Math.cos(angle),q.y+radius*Math.sin(angle)));
          if(['escort','hold'].includes(u.posture)) u.posture='standard';
          command(u,{type:'circuit',points,index:0});
        }
        return true;
      }
      if(typeof mode!=='string'||!Object.hasOwn(POSTURES,mode)) return false;
      if(mode==='escort'&&(!alive(target)||target.structure||!UNIT[target.kind]||fleet.includes(target)||
        !ally(owner,target.owner)||!visibleEntity(owner,target))) return false;
      for(const u of fleet) {
        u.posture=mode;
        delete u.guard;
        u.queue=[];
        finish(u);
        if(mode==='hold') command(u,{type:'hold'});
        if(mode==='escort') command(u,{type:'escort',target:target.id});
      }
      return true;
    }
    case 'cancelRelief':return cancelRelief(p,action.ends);
    case 'relief':return dispatchRelief(p,ship,action.ends);
    case 'cheatResources':return grantCheatResources(p);
    case 'planetSignal':return sendMapSignal(owner,'planet',action.planet,action.kind);
    case 'zoneSignal':return sendMapSignal(owner,'zone',action.zone,action.kind);
    case 'removePlanetSignal':return removePlanetSignal(owner,action.signal);
    case 'growth':return growthAction(owner,action);
    case 'defense':return configureDefense(owner,building,action.option);
    case 'scuttle': {
      if(action.entities===undefined) return scuttleEntities(owner,[entity]);
      if(!Array.isArray(action.entities)) return false;
      return scuttleEntities(owner,action.entities.map(at));
    }
    case 'order': {
      const order=ship&&lanShipOrder(ship,action.order);
      if(!order||action.append&&!canQueueOrder(ship)) return false;
      command(ship,order,action.append===true);return true;
    }
    case 'discard':case 'fleetCloak':case 'warpLimit': {
      if(!Array.isArray(action.ships)||action.ships.length>game.units.length) return false;
      const fleet=[...new Set(action.ships)].map(at);
      if(fleet.some(unit=>!alive(unit)||unit.structure||unit.meteor||unit.owner!==owner)) return false;
      if(action.type==='discard') return discardCargo(fleet);
      if(action.type==='fleetCloak') return typeof action.value==='boolean'&&setFleetCloak(fleet,action.value);
      return setFleetWarpLimit(fleet,action.value);
    }
    case 'moveFleet':case 'formFleet':case 'releaseFormation': {
      if(!Array.isArray(action.ships)||action.ships.length>game.config.pop||
        action.formation!=null&&(typeof action.formation!=='string'||!Object.hasOwn(SHIP_FORMATIONS,action.formation))) return false;
      const fleet=[...new Set(action.ships)].map(at).filter(unit=>alive(unit)&&!unit.structure&&!unit.meteor&&unit.owner===owner);
      if(action.type==='releaseFormation') return releaseFleetFormation(fleet.filter(unit=>UNIT[unit.kind].attack));
      if(action.type==='formFleet') return formFleet(fleet.filter(unit=>UNIT[unit.kind].attack),action.formation);
      if(!lanPoint(action.point)||!['move','attackMove'].includes(action.order)) return false;
      return moveFleet(fleet,action.point,action.order,action.append===true,action.formation);
    }
    case 'fleet':
      if(!ship||!['stop','releaseTow','warp','cloak','redirect','scout','repair'].includes(action.mode)||
        action.mode==='releaseTow'&&ship.current?.type!=='tow'||action.mode==='scout'&&!canSetScoutMode(ship,action.value)) return false;
      configureFleetShip(ship,action.mode,action.value,action.append===true);return true;
    case 'place': {
      if(typeof action.kind!=='string'||!Object.hasOwn(BUILD,action.kind)||!lanPoint(action.point)||!Array.isArray(action.builders)) return false;
      const workers=[...new Set(action.builders)].map(at).filter(u=>alive(u)&&u.owner===owner&&u.kind==='worker');
      return Boolean(placeBuilding(owner,action.kind,action.point,workers,action.append===true));
    }
    case 'produce': {
      if(!Array.isArray(action.facilities)||typeof action.key!=='string'||!Object.hasOwn(UNIT,action.key)) return false;
      const facilities=[...new Set(action.facilities)].map(at).filter(entity=>alive(entity)&&entity.structure&&entity.owner===owner);
      return enqueueFleetProduction(facilities,action.key,action.fill===true)>0;
    }
    case 'queue':
      if(!building||typeof action.key!=='string') return false;
      if(action.job==='unit'&&Object.hasOwn(UNIT,action.key)) return enqueue(building,'unit',action.key);
      return action.job==='tech'&&Object.hasOwn(TECH,action.key)&&enqueue(building,'tech',action.key);
    case 'cancel': {
      const ids=action.jobs??[action.job];
      if(!building||!Array.isArray(ids)||ids.length>8||!ids.every(Number.isInteger)) return false;
      return cancelQueueTasks(building,building.queue.filter(task=>ids.includes(task.id)));
    }
    case 'rally': {
      if(!building||!canSetRally(building)) return false;
      const order=action.order;
      if(order?.type==='move'&&lanPoint(order)) building.rally={type:'move',...navigablePoint(order.x,order.y)};
      else if(order?.type==='gather'&&building.kind==='base'&&canMinePlanet(owner,planetAt(order.planet))&&lanResource(order.resource))
        building.rally={type:'gather',planet:order.planet,resource:order.resource,retarget:false};
      else return false;
      return true;
    }
    case 'exchange':
      return building&&typeof action.buy==='boolean'&&marketExchange(p,building,action.resource,action.buy);
    case 'tribute':return sendTribute(p,action.deliveries);
    case 'allianceReply': {
      const from=faction(action.from);
      const offer=p.offers?.find(o=>o.from===action.from&&o.ends===action.ends);
      if(!offer||offer.ends<=game.time||!from?.human||from.defeated||game.config.locked||
        !game.config.diplomacy||typeof action.accept!=='boolean') return false;
      p.offers=p.offers.filter(o=>o!==offer);
      if(action.accept) {
        game.relations[keyFor(owner,from.id)]='ally';
        runtime.layoutVersion++;
        updateVision();
      }
      const outcome=action.accept?'Aliança aceita':'Aliança recusada';
      notifyPlayer(owner,outcome+' · '+from.name);
      notifyPlayer(from.id,outcome+' · '+p.name);
      return true;
    }
    case 'relation': {
      const other=faction(action.to);
      if(!other||other===p||other.defeated||game.config.locked||!game.config.diplomacy||
        !['ally','enemy','neutral'].includes(action.relation)) return false;
      if(game.relations[keyFor(owner,other.id)]===action.relation) return false;
      if(action.relation==='ally'&&other.human) {
        other.offers??=[];
        if(other.offers.some(o=>o.from===owner)||p.offers?.some(o=>o.from===other.id)) return false;
        other.offers.push({from:owner,ends:game.time+60});
        notifyPlayer(owner,'Proposta de aliança enviada · '+other.name);
        notifyPlayer(other.id,p.name+' propôs uma aliança.');
        return true;
      }
      if(other.offers) other.offers=other.offers.filter(o=>o.from!==owner);
      if(p.offers) p.offers=p.offers.filter(o=>o.from!==other.id);
      if(action.relation==='ally'&&!other.human) {
        if(action.pay!==true||!hasMarket(p)||!hasCost(p,ALLIANCE_PRICE)) return false;
        pay(p,ALLIANCE_PRICE);
        ALLIANCE_PRICE.forEach((amount,index)=>other.bank[index]+=amount);
        notifyPlayer(owner,other.name+' recebeu os recursos e aceitou a aliança.');
      }
      if(other.standingOrders?.sender===owner) other.standingOrders=null;
      if(!other.human) {
        if(other.aiGoals.truce?.with===owner) delete other.aiGoals.truce;
        if(ally(owner,other.id)) remember(other,owner,'betrayal',-5);
        remember(other,owner,action.relation,action.relation==='enemy'?-3:action.relation==='ally'?2:1);
      }
      game.relations[keyFor(owner,other.id)]=action.relation;
      if(other.human) for(const [a,b] of [[p,other],[other,p]])
        notifyPlayer(a.id,(action.relation==='enemy'?'Guerra':'Neutralidade')+' · '+b.name);
      runtime.layoutVersion++;updateVision();return true;
    }
    case 'coordinate': {
      const other=faction(action.to);
      if(!other||other.human||other.defeated||!ally(owner,other.id)||!lanPoint(action.point)||
        !['attack','defend','base','reinforce','send','rally','joint','explore'].includes(action.order)||
        action.order==='send'&&!game.config.commerce) return false;
      const target=action.order==='attack'?at(action.target):null;
      if(action.order==='attack'&&(!alive(target)||target.meteor||!opposed(owner,target.owner)||!visibleEntity(owner,target))) return false;
      other.standingOrders={id:game.time+game.nextId++,sender:owner,type:action.order,x:action.point.x,y:action.point.y,
        target:target?.id,startAt:game.time+8,ends:game.time+63};
      return true;
    }
    default:return false;
  }
}
