const STELLAR_PROFILES = [
  {name:'Anã vermelha',r:58,range:420,period:56,waveSpeed:208,hullLoss:4,shieldLoss:10,slow:.14,slowTime:3,color:'#ff876e',crystalYield:18},
  {name:'Anã laranja',r:76,range:550,period:65,waveSpeed:224,hullLoss:7,shieldLoss:17,slow:.20,slowTime:4,color:'#ffba72',crystalYield:26},
  {name:'Anã amarela',r:96,range:690,period:75,waveSpeed:242,hullLoss:11,shieldLoss:25,slow:.26,slowTime:5,color:'#ffe395',crystalYield:36},
  {name:'Gigante azul',r:146,range:980,period:88,waveSpeed:270,hullLoss:16,shieldLoss:36,slow:.32,slowTime:6,color:'#a7bfff'}
];
const MAX_STELLAR_BODIES = 6;
const STELLAR_WARNING_TIME = 5;

function generateStars(size,seed,starts,planets,time=0,buildings=[]) {
  const random=seeded(hash(seed+':estrelas anãs'));
  const count=clamp(Math.ceil(Math.sqrt(size/4096)*1.5),2,MAX_STELLAR_BODIES);
  const types=size>=16384?[2,0,3,0,1,2]:[2,0,1,0,1,2];
  const terrain=new Sectors(440);
  for(const body of [...planets,...buildings]) terrain.add(body);
  const stars=[];
  function findSite(profile) {
    const inset=Math.min(profile.range+90,size*.05);
    const preferredDistance=profile.range+1750;
    let best=null,bestScore=-Infinity;
    for(let attempt=0;attempt<180;attempt++) {
      const anchor=starts.length&&attempt%2===0?choose(random,starts):null;
      const angle=random()*TAU;
      const offset=profile.range+980+random()*Math.min(3100,size*.27);
      const point=anchor?{x:anchor.x+Math.cos(angle)*offset,y:anchor.y+Math.sin(angle)*offset}:
        {x:inset+random()*(size-inset*2),y:inset+random()*(size-inset*2)};
      if(point.x<inset||point.y<inset||point.x>size-inset||point.y>size-inset) continue;
      const fromStart=Math.min(...starts.map(start=>dist(point,start)));
      if(fromStart<profile.range+220) continue;
      if(stars.some(star=>dist(point,star)<profile.range+STELLAR_PROFILES[star.type].range+210)) continue;
      const crowded=terrain.near(point,profile.range+160).some(body=>{
        const clearance=body.startFor!=null?profile.range+20:profile.r+105;
        return dist(point,body)<body.r+clearance;
      });
      if(crowded) continue;
      const separation=Math.min(size*.26,...stars.map(star=>dist(point,star)));
      const score=separation-(starts.length?Math.abs(fromStart-preferredDistance)*.42:0);
      if(score>bestScore) {best=point;bestScore=score;}
    }
    return best;
  }
  for(const preferred of types.slice(0,count)) {
    const candidates=preferred>=2?[preferred,1]:[preferred];
    for(const type of candidates) {
      const profile=STELLAR_PROFILES[type];
      const site=findSite(profile);
      if(!site) continue;
      stars.push({id:-1-stars.length,type,...site,r:profile.r,seed:Math.floor(random()*2147483647),
        nextPulse:time+25+random()*profile.period,pulseAt:null,pulseHits:[]});
      break;
    }
  }
  return stars;
}

const stellarSpeedFactor = unit => unit.stellarSlow?.until>game.time?unit.stellarSlow.factor:1;
const stellarWaveRadius = (star,profile,time) => clamp((time-star.pulseAt)*profile.waveSpeed,0,profile.range);
const starAt=id=>game.stars.find(star=>star.id===id);
const satelliteCenter=building=>alive(building)&&building.kind==='bio'&&building.build>=1;

function satelliteOrbitRadius(star) {
  const profile=STELLAR_PROFILES[star?.type];
  if(!profile?.crystalYield) return null;
  const clearance=BUILD.satellite.r+24;
  const edge=Math.min(star.x,star.y,game.size-star.x,game.size-star.y);
  const ideal=Math.min(star.r+170,profile.range-clearance,edge-clearance);
  let radius=ideal;
  for(const body of nearNavigationBodies(star,ideal+160)) {
    if(body!==star) radius=Math.min(radius,dist(body,star)-body.r-clearance);
  }
  return radius>=star.r+clearance?Math.floor(radius):null;
}
function satellitePosition(star,orbit,time) {
  const angle=orbit.phase+time*TAU/106;
  return {x:star.x+Math.cos(angle)*orbit.radius,y:star.y+Math.sin(angle)*orbit.radius,angle:angle+Math.PI/2};
}
function nextSatelliteOrbit(star) {
  const radius=satelliteOrbitRadius(star);
  if(radius===null) return null;
  const slots=Math.floor(TAU*radius/(BUILD.satellite.r*2+54));
  const used=new Set(game.buildings.filter(building=>alive(building)&&building.stellarOrbit?.star===star.id)
    .map(building=>building.stellarOrbit.slot));
  const slot=range(slots,index=>index).find(index=>!used.has(index));
  return slot===undefined?null:{star:star.id,radius,slot,phase:slot*TAU/slots};
}
function deploySatellite(center,star) {
  if(!satelliteCenter(center)) return false;
  const player=faction(center.owner),def=BUILD.satellite;
  if(player.defeated||player.stage<def.stage||!hasCost(player,def.cost)) return false;
  const orbit=nextSatelliteOrbit(star);
  if(!orbit) return false;
  const position=satellitePosition(star,orbit,game.time);
  pay(player,def.cost);
  const satellite=addBuilding(player.id,'satellite',position.x,position.y);
  satellite.stellarOrbit=orbit;
  satellite.angle=position.angle;
  satellite.crystalsHarvested=0;
  return satellite;
}
function advanceSatellites(dt) {
  for(const satellite of game.buildings) {
    const orbit=satellite.stellarOrbit;
    if(!orbit||!alive(satellite)) continue;
    const star=starAt(orbit.star);
    if(!star) continue;
    runtime.shipPoses.set(satellite.id,{x:satellite.x,y:satellite.y,angle:satellite.angle});
    Object.assign(satellite,satellitePosition(star,orbit,game.time));
    if(satellite.build<1) advanceConstruction(satellite,dt/BUILD.satellite.time);
  }
}

function harvestStellarPulse(star,profile,hit,inner,outer) {
  if(!profile.crystalYield) return;
  const harvested=new Map();
  for(const satellite of game.buildings) {
    const orbit=satellite.stellarOrbit;
    if(orbit?.star!==star.id||!alive(satellite)||satellite.build<1||hit.has(satellite.id)||
      orbit.radius<=inner||orbit.radius>outer) continue;
    const player=faction(satellite.owner);
    if(player.defeated) continue;
    star.pulseHits.push(satellite.id);
    player.bank[2]+=profile.crystalYield;
    satellite.crystalsHarvested=(satellite.crystalsHarvested||0)+profile.crystalYield;
    satellite.lastHarvestAt=game.time;
    harvested.set(player.id,(harvested.get(player.id)||0)+profile.crystalYield);
  }
  for(const [owner,amount] of harvested) notifyPlayer(owner,profile.name+' · +'+amount+' cristais captados do pulso.','info');
}

function stellarWaveTouches(star,previous,ship,inner,outer) {
  const px=previous.x-star.x,py=previous.y-star.y;
  const qx=ship.x-star.x,qy=ship.y-star.y;
  const dx=qx-px,dy=qy-py;
  const before=px*px+py*py,after=qx*qx+qy*qy;
  if(before<Math.max(0,inner-ship.r)**2&&after<Math.max(0,outer-ship.r)**2) return false;
  const startRadius=inner+ship.r,endRadius=outer+ship.r;
  if(before<=startRadius**2||after<=endRadius**2) return true;
  // The minimum of squared distance minus squared wave radius catches a crossing between ticks.
  const growth=outer-inner;
  const a=dx*dx+dy*dy-growth*growth;
  const b=px*dx+py*dy-startRadius*growth;
  return a>0&&b<0&&-b<a&&before-startRadius**2<=b*b/a;
}

function advanceStellarPulses(dt) {
  for(const star of game.stars) {
    const profile=STELLAR_PROFILES[star.type];
    if(game.time>=star.nextPulse) {
      star.pulseAt=star.nextPulse;
      star.nextPulse=star.pulseAt+profile.period;
      star.pulseHits=[];
    }
    if(star.pulseAt===null) continue;
    const inner=stellarWaveRadius(star,profile,game.time-dt);
    const outer=stellarWaveRadius(star,profile,game.time);
    const hit=new Set(star.pulseHits);
    if(outer>inner) for(const ship of game.units) {
      if(!alive(ship)||hit.has(ship.id)) continue;
      const previous=runtime.shipPoses.get(ship.id)||ship;
      if(!stellarWaveTouches(star,previous,ship,inner,outer)) continue;
      star.pulseHits.push(ship.id);
      ship.shield=Math.max(0,ship.shield-profile.shieldLoss);
      ship.hp=Math.max(0,ship.hp-profile.hullLoss*(faction(ship.owner).tech.armor ? .82 : 1));
      ship.lastHit=game.time;
      const factor=stellarSpeedFactor(ship);
      ship.stellarSlow={factor:Math.min(factor,1-profile.slow),until:Math.max(game.time+profile.slowTime,ship.stellarSlow?.until||0)};
      if(!alive(ship)) destroy(ship);
    }
    if(outer>inner) harvestStellarPulse(star,profile,hit,inner,outer);
    if(outer>=profile.range) {star.pulseAt=null;star.pulseHits=[];}
  }
}
