function addMeteor(type,start,angle,length) {
  const profile=METEORS[type];
  const roll=([min,max])=>Math.round(min+(max-min)*randomState(game));
  const hp=roll(profile.hp);
  const meteor={
    id:game.nextId++,meteor:true,type,x:start.x,y:start.y,angle,remaining:length,
    speed:roll(profile.speed),r:roll(profile.r),damage:roll(profile.damage),
    hp,maxHp:hp,seed:Math.floor(randomState(game)*2147483647),lastHit:-100,contacts:[]
  };
  game.meteors.push(meteor);
  runtime.entities.set(meteor.id,meteor);
  game.meteorCount++;
  return meteor;
}
function distanceToEdge(point,dx,dy) {
  const axis=(value,velocity)=>velocity>0?(game.size-value)/velocity:velocity<0?-value/velocity:Infinity;
  return Math.min(axis(point.x,dx),axis(point.y,dy));
}
function scheduleMeteor() {
  if(!game.config.meteors||game.time<game.nextMeteor) return;
  if(game.meteors.filter(alive).length>=3) {
    game.nextMeteor=game.time+12;
    return;
  }
  game.nextMeteor=game.time+48+randomState(game)*47;
  const players=game.players.filter(p=>!p.defeated);
  const first=game.meteorCount===0;
  const roll=randomState(game);
  const type=first||roll<.43?0:roll<.80?1:2;
  const growth=game.config.victory==='growth';
  const owner=growth?players[Math.floor(randomState(game)*players.length)]:
    first||randomState(game)<.46?human():players[Math.floor(randomState(game)*players.length)];
  if(!owner) return;
  const ships=growth?growthFleet(owner.id):null;
  const origin=growth?ships[Math.floor(randomState(game)*ships.length)]:
    buildingsOf(owner.id).find(b=>alive(b)&&b.kind==='base')||owner;
  if(!origin) return;
  const angle=randomState(game)*TAU;
  const dx=Math.cos(angle),dy=Math.sin(angle);
  const offset=(first?96:42)+randomState(game)*(first?145:245);
  const side=randomState(game)<.5?1:-1;
  const point={x:clamp(origin.x-side*dy*offset,96,game.size-96),y:clamp(origin.y+side*dx*offset,96,game.size-96)};
  const approach=Math.min(870+randomState(game)*510,distanceToEdge(point,-dx,-dy)+28);
  const exit=Math.min(1380+randomState(game)*900,distanceToEdge(point,dx,dy)+68);
  const start={x:point.x-dx*approach,y:point.y-dy*approach};
  const meteor=addMeteor(type,start,angle,approach+exit);
  for(const player of game.config.lan?game.players:[human()]) {
    if(!player.human) continue;
    const nearby=owner===player||fogAt(player.id,point.x,point.y)===2;
    const message=nearby?' detectado nas proximidades. Naves armadas podem interceptá-lo.':' detectado no mapa.';
    notifyPlayer(player.id,METEORS[meteor.type].name+message,'meteor','meteor');
  }
}
function destroyMeteor(meteor,attacker=null) {
  if(meteor.rewarded) return;
  meteor.rewarded=true;
  if(meteor.boss&&meteor.form===2) {
    game.space.helioNova={x:meteor.x,y:meteor.y,r:850,end:game.time+10};
    spaceNotice('Hélio · Supernova em '+sectorName(meteor)+' · Evacue em 10 s!');
  }
  if(attacker&&game.config.victory==='growth') {
    const p=faction(attacker.owner);
    const xp=meteorXP(meteor);
    const key=meteor.boss?'bossKills':'meteorKills';
    p[key]=(p[key]||0)+1;
    if(meteor.boss) rewardBoss(meteor,p.id);
    else {
      awardGrowth(p,xp);
      notifyPlayer(p.id,METEORS[meteor.type].name+' · +'+xp+' XP','survey',null);
    }
  }
  meteor.hp=0;
  runtime.effects.push({type:'explosion',meteor:true,x:meteor.x,y:meteor.y,time:game.time,style:'#ffbb8d',size:meteor.r*.82});
  if(game.config.victory!=='growth'&&attacker&&faction(attacker.owner)?.human) {
    notifyPlayer(attacker.owner,METEORS[meteor.type].name+' interceptado.','meteor','info');
  }
}
function hitMeteor(attacker,meteor,damage) {
  if(meteor.boss&&attacker&&damage>0) {
    const shares=meteor.bossShares??={},id=attacker.owner;
    const old=shares[id],prior=old&&game.time-old.time<30?old.damage:0;
    shares[id]={id,time:game.time,damage:prior+Math.min(meteor.hp,damage)};
    bossContact(meteor,attacker);
    meteor.chaseId=attacker.id;
    meteor.chaseUntil=game.time+8;
  }
  meteor.hp=Math.max(0,meteor.hp-damage);
  meteor.lastHit=game.time;
  if(!alive(meteor)) destroyMeteor(meteor,attacker);
}
function collisionTime(from,to,targetFrom,targetTo,radius) {
  const x=from.x-targetFrom.x,y=from.y-targetFrom.y;
  const dx=to.x-targetTo.x-x,dy=to.y-targetTo.y-y;
  const endX=x+dx,endY=y+dy;
  if(Math.min(x,endX)>radius||Math.max(x,endX)<-radius||Math.min(y,endY)>radius||Math.max(y,endY)<-radius) return null;
  const difference=x*x+y*y-radius*radius;
  if(difference<=0) return 0;
  const speed2=dx*dx+dy*dy;
  const direction=x*dx+y*dy;
  if(speed2===0||direction>=0) return null;
  const discriminant=direction*direction-speed2*difference;
  if(discriminant<0) return null;
  const time=-(direction+Math.sqrt(discriminant))/speed2;
  return time<=1?time:null;
}
function impactPlanet(meteor,planet) {
  const planetLoss=METEORS[meteor.type].planetLoss*(meteor.planetLossScale??1);
  const hadReserves=game.config.victory!=='growth'&&planet.reserves.some(amount=>amount>0);
  if(hadReserves) planet.reserves=planet.reserves.map(amount=>{
    const remaining=amount*(1-planetLoss);
    return remaining<=.001?0:remaining;
  });
  planet.impactAt=game.time;
  for(const player of game.config.lan?game.players:[human()]) if(player.human&&known(player.id,planet)>=2) {
    const loss=hadReserves?' · '+Math.round(planetLoss*100)+'% das reservas perdidas.':'.';
    notifyPlayer(player.id,'Impacto em '+planet.name+loss,'meteor','warn');
  }
  if(!meteor.horde) destroyMeteor(meteor);
}
function advanceMeteors(dt,previousPositions) {
  const impactables=[...game.buildings,...game.units];
  for(const meteor of game.meteors) {
    if(!alive(meteor)) continue;
    if(meteor.boss) {bossAttack(meteor,dt);continue;}
    const from={x:meteor.x,y:meteor.y};
    const travel=Math.min(meteor.remaining,meteor.speed*dt);
    const to={x:from.x+Math.cos(meteor.angle)*travel,y:from.y+Math.sin(meteor.angle)*travel};
    const previousContacts=new Set(meteor.contacts), contacts=[];
    const impacts=[];
    for(const target of impactables) {
      if(!alive(target)) continue;
      const scale=target.structure?(BUILD[target.kind].meteorRadiusScale??1):1;
      const radius=target.r*scale+meteor.r;
      const time=collisionTime(from,to,previousPositions.get(target.id)||target,target,radius);
      if(time===null) continue;
      if(!previousContacts.has(target.id)) impacts.push({time,target});
      const dx=to.x-target.x,dy=to.y-target.y;
      if(dx*dx+dy*dy<=radius*radius) contacts.push(target.id);
    }
    for(const segment of wallSegments()) {
      if(segment.gate?.openUntil>game.time) continue;
      const time=wallHitTime(segment,from,to,meteor.r+3);
      if(time!==null) impacts.push({time,segment});
    }
    const planetMargin=MAX_PLANET_RADIUS+meteor.r;
    const planets=runtime.staticGrid.box(Math.min(from.x,to.x)-planetMargin,Math.min(from.y,to.y)-planetMargin,
      Math.max(from.x,to.x)+planetMargin,Math.max(from.y,to.y)+planetMargin);
    for(const planet of planets) {
      if(planet.integrity===0) continue;
      const time=collisionTime(from,to,planet,planet,planet.r+meteor.r);
      if(time===null) continue;
      const contact=-1-planet.id;
      if(!previousContacts.has(contact)) impacts.push({time,planet});
      if(dist(to,planet)<=planet.r+meteor.r) contacts.push(contact);
    }
    impacts.sort((a,b)=>a.time-b.time||Number(Boolean(b.segment))-Number(Boolean(a.segment)));
    for(const hit of impacts) {
      const location={x:from.x+(to.x-from.x)*hit.time,y:from.y+(to.y-from.y)*hit.time};
      if(hit.planet) {
        Object.assign(meteor,location);
        impactPlanet(meteor,hit.planet);
        if(!alive(meteor)) break;
        continue;
      }
      const link=hit.segment?.link;
      if(link&&(!alive(link.node)||!alive(link.other))) continue;
      const target=hit.target||(hit.segment.gate??(dist(location,link.node)<=dist(location,link.other)?link.node:link.other));
      if(!alive(target)) continue;
      const field=Boolean(hit.segment)||target.kind==='wall'||target.kind==='wallgate';
      const shieldBefore=target.shield,hullBefore=target.hp;
      const breaching=field&&meteor.horde&&meteor.type===METEORS.length-1;
      let damage=meteor.damage*(field?2.9:1);
      if(breaching) {
        const wallResistance=shieldBefore+hullBefore/(faction(target.owner).tech.armor?.82:1);
        damage=Math.max(damage,wallResistance+1);
      }
      applyDamage(null,target,damage,'impacto');
      const scale=target.structure&&!field?Math.min(1,meteor.r/Math.max(1,dist(location,target))):0;
      const x=location.x+(target.x-location.x)*scale;
      const y=location.y+(target.y-location.y)*scale;
      runtime.effects.push({type:'impact',meteor:true,x,y,time:game.time,size:Math.min(target.r,meteor.r)*.85,style:'#ffc49e'});
      if(target.structure&&!field&&alive(target)) {
        const push=meteor.r*3.6;
        relocateStructure(target,{x:target.x+Math.cos(meteor.angle)*push,y:target.y+Math.sin(meteor.angle)*push});
      }
      if(faction(target.owner).human) {
        const name=target.structure?BUILD[target.kind].name:unitName(faction(target.owner).civ,target.kind);
        const shieldLost=Math.round(shieldBefore-target.shield);
        const hullLost=Math.round(hullBefore-target.hp);
        const losses=[shieldLost?'Escudo −'+number(shieldLost):'',hullLost?'Casco −'+number(hullLost):''].filter(Boolean);
        notifyPlayer(target.owner,'Impacto de meteoro em '+name+(losses.length?' · '+losses.join(' · '):'')+'.','meteor','warn');
      }
      if(field) {
        if(breaching&&!alive(target)) {
          meteor.hp=Math.max(0,meteor.hp-Math.ceil(meteor.maxHp*.25));
          meteor.lastHit=game.time;
          if(alive(meteor)) continue;
        }
        Object.assign(meteor,location);
        destroyMeteor(meteor);
        break;
      }
    }
    if(!alive(meteor)) continue;
    meteor.x=to.x;meteor.y=to.y;
    meteor.contacts=contacts;
    meteor.remaining-=travel;
    if(meteor.remaining<=0) meteor.hp=0;
  }
  game.meteors=game.meteors.filter(alive);
}
