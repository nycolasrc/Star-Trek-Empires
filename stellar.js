const STELLAR_PROFILES = [
  {name:'Anã vermelha',r:58,range:378,period:30,waveSpeed:208,hullLoss:4,shieldLoss:10,slow:.14,slowTime:3,color:'#ff876e',pulseYield:18},
  {name:'Anã laranja',r:76,range:495,period:35,waveSpeed:224,hullLoss:7,shieldLoss:17,slow:.20,slowTime:4,color:'#ffba72',pulseYield:26},
  {name:'Anã amarela',r:96,range:621,period:40,waveSpeed:242,hullLoss:11,shieldLoss:25,slow:.26,slowTime:5,color:'#ffe395',pulseYield:36},
  {name:'Gigante azul',r:146,range:882,period:48,waveSpeed:270,hullLoss:16,shieldLoss:36,slow:.32,slowTime:6,color:'#a7bfff',pulseYield:48}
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
      const crowded=terrain.near(point,profile.range+MAX_PLANET_RADIUS).some(body=>{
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
        nextPulse:time+12+random()*profile.period,pulseAt:null,pulseHits:[]});
      break;
    }
  }
  return stars;
}

const stellarSpeedFactor = unit => unit.stellarSlow?.until>game.time?unit.stellarSlow.factor:1;
const stellarWaveRadius = (star,profile,time) => clamp((time-star.pulseAt)*profile.waveSpeed,0,profile.range);
const starAt=id=>game.stars.find(star=>star.id===id);
const collectingSatellite=(ship,star)=>UNIT[ship.kind].collector&&ship.mode==='patrol'&&ship.current?.type==='patrol'&&ship.current.star===star;
function satellitePulseYield(profile,player) {
  const yieldPerPulse=profile.pulseYield*(player.tech.satellite_collectors?1.25:1);
  return [.25,.35,.45,.12].map(share=>yieldPerPulse*share);
}
const satelliteAssemblyTime=player=>player.tech.satellite_assembly?12:UNIT.satellite.time;

function applySatelliteArmor(satellite) {
  const armor=faction(satellite.owner).tech.satellite_armor;
  const hp=Math.round(UNIT.satellite.hp*(armor?1.3:1)),shield=Math.round(UNIT.satellite.shield*(armor?1.2:1));
  satellite.hp=Math.min(hp,satellite.hp*hp/satellite.maxHp);
  satellite.shield=Math.min(shield,satellite.shield*shield/satellite.maxShield);
  satellite.maxHp=hp;
  satellite.maxShield=shield;
}

function satelliteOrbitRadius(star) {
  const profile=STELLAR_PROFILES[star?.type];
  if(!profile) return null;
  if(runtime.satelliteRadii.has(star)) return runtime.satelliteRadii.get(star);
  const clearance=UNIT.satellite.r+24;
  const edge=Math.min(star.x,star.y,game.size-star.x,game.size-star.y);
  const ideal=Math.min(star.r+170,profile.range-clearance,edge-clearance);
  let radius=ideal;
  for(const body of nearNavigationBodies(star,ideal+160)) {
    if(body!==star) radius=Math.min(radius,dist(body,star)-body.r-clearance);
  }
  const result=radius>=star.r+clearance?Math.floor(radius):null;
  runtime.satelliteRadii.set(star,result);
  return result;
}
function migrateSatellites() {
  const legacy=game.buildings.filter(building=>building.kind==='satellite');
  if(!legacy.length) return;
  game.buildings=game.buildings.filter(building=>building.kind!=='satellite');
  for(const old of legacy) {
    if(!alive(old)) continue;
    const unit=unitState(old.owner,'satellite',old.x,old.y,old.id);
    const star=starAt(old.stellarOrbit.star),radius=satelliteOrbitRadius(star);
    unit.angle=old.angle;
    unit.hp=unit.maxHp*clamp(old.hp/old.maxHp,0,1);
    unit.shield=unit.maxShield*clamp(old.shield/old.maxShield,0,1);
    unit.lastHit=old.lastHit;
    unit.crystalsHarvested=old.crystalsHarvested;
    if(old.lastHarvestAt!==undefined) unit.lastHarvestAt=old.lastHarvestAt;
    if(radius!==null) {
      unit.current={type:'patrol',star:star.id,radius};
      if(dist(unit,star)<=STELLAR_PROFILES[star.type].range) {
        unit.mode='patrol';
        unit.orbitRadius=dist(unit,star);
        unit.orbitAngle=Math.atan2(unit.y-star.y,unit.x-star.x);
      } else unit.mode='travel';
    }
    game.units.push(unit);
  }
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
    const harvested=new Map();
    if(outer>inner) for(const ship of game.units) {
      if(!alive(ship)||hit.has(ship.id)) continue;
      const previous=runtime.shipPoses.get(ship.id)||ship;
      if(!stellarWaveTouches(star,previous,ship,inner,outer)) continue;
      star.pulseHits.push(ship.id);
      if(collectingSatellite(ship,star.id)) {
        const player=faction(ship.owner);
        if(shipOperational(ship)&&!player.defeated) {
          const amounts=satellitePulseYield(profile,player);
          const totals=harvested.get(player.id)??EMPTY_RES();
          ship.stellarHarvest??=[0,0,ship.crystalsHarvested||0,0];
          amounts.forEach((amount,resource)=>{
            creditProduction(player,resource,amount);
            ship.stellarHarvest[resource]+=amount;
            totals[resource]+=amount;
          });
          ship.lastHarvestAt=game.time;
          harvested.set(player.id,totals);
        }
        continue;
      }
      ship.shield=Math.max(0,ship.shield-profile.shieldLoss);
      ship.hp=Math.max(0,ship.hp-profile.hullLoss*(faction(ship.owner).tech.armor ? .82 : 1));
      ship.lastHit=game.time;
      const factor=stellarSpeedFactor(ship);
      ship.stellarSlow={factor:Math.min(factor,1-profile.slow),until:Math.max(game.time+profile.slowTime,ship.stellarSlow?.until||0)};
      if(!alive(ship)) destroy(ship);
    }
    for(const [owner,totals] of harvested) {
      const resources=totals.map((amount,index)=>'+'+amount.toLocaleString('pt-BR',{maximumFractionDigits:1})+' '+RES[index].short.toLowerCase());
      notifyPlayer(owner,profile.name+' · '+resources.join(' · '),'info');
    }
    if(outer>=profile.range) {star.pulseAt=null;star.pulseHits=[];}
  }
}
