const WALL_LINK_RANGE = 240;
const wallRange=owner=>faction(owner).tech.mu01?280:WALL_LINK_RANGE;
function configureDefense(owner,b,option) {
  if(!alive(b)||!b.structure||b.owner!==owner||b.build<1||typeof option!=='string') return false;
  const t=faction(owner).tech;
  if(b.kind==='turret'&&t.pd01&&option==='priority') {
    const modes=['light','heavy','support',null];
    b.priority=modes[(modes.indexOf(b.priority)+1)%modes.length];
    return true;
  }
  if(b.kind==='wallgate'&&option==='lock'&&t.pt03) {
    b.lockedGate=!b.lockedGate;
    b.openUntil=0;
  } else if(b.kind==='wallgate'&&option==='access'&&t.pt01) b.privateGate=!b.privateGate;
  else if(b.kind==='wall'&&t.mu03) {
    const link=wallLinks().find(({node,other})=>node===b&&String(other.id)===option||other===b&&String(node.id)===option);
    if(!link) return false;
    const disabled=link.node.disabledLinks??={};
    disabled[link.other.id]=!disabled[link.other.id];
  } else return false;
  runtime.layoutVersion++;
  return true;
}
const WALL_GATE_MIN_SPAN = 126;
const WALL_GATE_SNAP = 45;
const WALL_GATE_HALF_WIDTH = 78;

function wallLinks() {
  if(runtime.wallNetwork?.version===runtime.layoutVersion) return runtime.wallNetwork.links;
  const links=[];
  for(const node of game.buildings) {
    if(node.kind!=='wall'||!alive(node)||node.build<1) continue;
    for(const id of node.wallLinks||[]) {
      const other=at(id);
      if(!alive(other)||other.build<1||other.owner!==node.owner||dist(node,other)>(node.extendedWall?280:wallRange(node.owner))) continue;
      const center={x:(node.x+other.x)/2,y:(node.y+other.y)/2};
      const gateId=node.wallGates?.[id],gate=at(gateId);
      links.push({node,other,center,gateId,gate:alive(gate)&&gate.owner===node.owner&&dist(gate,center)<24?gate:null});
    }
  }
  const signature=links.map(({node,other,gate,gateId})=>
    [node.id,node.owner,node.x,node.y,other.id,other.x,other.y,gateId,gate?.id,gate?.build>=1,gate?.lockedGate,gate?.privateGate,node.disabledLinks?.[other.id]].join(':')).join('|');
  const previous=runtime.wallNetwork;
  runtime.wallNetwork={version:runtime.layoutVersion,links,signature,
    revision:(previous?.revision??0)+Number(previous?.signature!==signature)};
  return links;
}
function distanceToWall(a,b,point) {
  const dx=b.x-a.x,dy=b.y-a.y,length2=dx*dx+dy*dy;
  if(!length2) return dist(a,point);
  const t=clamp(((point.x-a.x)*dx+(point.y-a.y)*dy)/length2,0,1);
  return Math.hypot(point.x-a.x-dx*t,point.y-a.y-dy*t);
}
function wallNeighbors(owner,point) {
  const candidates=game.buildings.filter(node=>node.kind==='wall'&&alive(node)&&node.owner===owner&&dist(node,point)<=wallRange(owner))
    .sort((a,b)=>dist(point,a)-dist(point,b));
  return candidates.filter(node=>!candidates.some(middle=>middle!==node&&dist(point,middle)<dist(point,node)-1&&
    distanceToWall(point,node,middle)<35&&dist(middle,node)<dist(point,node))).slice(0,2);
}
function wallLinkToSplit(owner,point) {
  return wallLinks().find(link=>link.node.owner===owner&&link.gateId===undefined&&
    dist(link.node,point)<dist(link.node,link.other)&&dist(link.other,point)<dist(link.node,link.other)&&
    distanceToWall(link.node,link.other,point)<14);
}
function wallGateSlot(owner,point) {
  return wallLinks().filter(link=>link.node.owner===owner&&!link.gate&&dist(link.node,link.other)>=WALL_GATE_MIN_SPAN&&
    dist(link.center,point)<=WALL_GATE_SNAP&&placementAllowed(owner,'wallgate',link.center))
    .sort((a,b)=>dist(a.center,point)-dist(b.center,point))[0];
}
function wallSegments() {
  const links=wallLinks(),network=runtime.wallNetwork;
  if(network.segments) return network.segments;
  const segments=[];
  const add=(a,b,link,gate=null)=>segments.push({a,b,link,gate,
    minX:Math.min(a.x,b.x),maxX:Math.max(a.x,b.x),minY:Math.min(a.y,b.y),maxY:Math.max(a.y,b.y)});
  for(const link of links) {
    const {node,other,center,gate,gateId}=link;
    if(node.disabledLinks?.[other.id]) continue;
    if(gateId===undefined||gate?.build<1||dist(node,other)<WALL_GATE_MIN_SPAN) {
      add(node,other,link);
      continue;
    }
    const span=dist(node,other);
    const scale=Math.min(WALL_GATE_HALF_WIDTH,span/2-8)/span;
    const dx=(other.x-node.x)*scale,dy=(other.y-node.y)*scale;
    const left={x:center.x-dx,y:center.y-dy},right={x:center.x+dx,y:center.y+dy};
    add(node,left,link);
    if(gate) add(left,right,link,gate);
    add(right,other,link);
  }
  if(segments.length>=24) {
    const index=new Sectors(400);
    let span=0;
    for(const segment of segments) {
      const {minX,maxX,minY,maxY}=segment;
      index.add({x:(minX+maxX)/2,y:(minY+maxY)/2,segment});
      span=Math.max(span,(maxX-minX)/2,(maxY-minY)/2);
    }
    network.broadPhase={index,span};
  }
  network.segments=segments;
  return segments;
}
function wallHitTime(segment,from,to,radius) {
  const {a,b,minX,maxX,minY,maxY}=segment;
  if(Math.max(from.x,to.x)<minX-radius||Math.min(from.x,to.x)>maxX+radius||
    Math.max(from.y,to.y)<minY-radius||Math.min(from.y,to.y)>maxY+radius) return null;
  const length=dist(a,b);
  const dx=(b.x-a.x)/length,dy=(b.y-a.y)/length;
  const across=point=>(point.y-a.y)*dx-(point.x-a.x)*dy;
  const start=across(from),end=across(to);
  const initial=distanceToWall(a,b,from);
  if(initial<=radius) {
    // Let ships move out if a field has just formed around them.
    return start*end>=0&&distanceToWall(a,b,to)>initial?null:0;
  }
  let time=Math.min(collisionTime(from,to,a,a,radius)??Infinity,collisionTime(from,to,b,b,radius)??Infinity);
  if(start!==end) for(const edge of [-radius,radius]) {
    const t=(edge-start)/(end-start);
    if(t<0||t>1||t>=time) continue;
    const x=from.x+(to.x-from.x)*t-a.x,y=from.y+(to.y-from.y)*t-a.y;
    const along=x*dx+y*dy;
    if(along>=0&&along<=length) time=t;
  }
  return Number.isFinite(time)?time:null;
}
const wallPassable = (segment,ship) => segment.gate&&!segment.gate.lockedGate&&
  (ship.owner===segment.gate.owner||!segment.gate.privateGate&&ally(ship.owner,segment.gate.owner));
function firstWallHit(ship,from,to,segments=wallSegments()) {
  let hit=1;
  for(const segment of segments) {
    if(!wallPassable(segment,ship)) hit=Math.min(hit,wallHitTime(segment,from,to,ship.r+3)??1);
  }
  return hit;
}
function movementWalls(ship,from) {
  const segments=wallSegments();
  const grid=runtime.wallNetwork.broadPhase;
  if(!grid||segments.length<24) return segments;
  const padding=grid.span+ship.r+16;
  return grid.index.box(Math.min(from.x,ship.x)-padding,Math.min(from.y,ship.y)-padding,
    Math.max(from.x,ship.x)+padding,Math.max(from.y,ship.y)+padding).map(entry=>entry.segment);
}
function keepShipOutsideWalls(ship,from) {
  if(from.x===ship.x&&from.y===ship.y) return;
  if(game.arena&&!arenaClear(game.arena,from,ship)) {
    ship.x=from.x;ship.y=from.y;ship.nav=null;ship.travelSpeed=0;
    return;
  }
  const segments=movementWalls(ship,from);
  const hit=firstWallHit(ship,from,ship,segments);
  if(hit<1) {
    for(const segment of segments) {
      const node=segment.link.node;
      if(faction(node.owner).tech.mu04&&opposed(node.owner,ship.owner)&&!(node.alertAt>game.time)&&
        wallHitTime(segment,from,ship,ship.r+3)!==null) {
        node.alertAt=game.time+12;
        notifyPlayer(node.owner,'Tentativa de travessia · '+sectorName(node),'warn');
      }
    }
    const fraction=Math.max(0,hit-.03/Math.max(.03,dist(from,ship)));
    ship.x=from.x+(ship.x-from.x)*fraction;
    ship.y=from.y+(ship.y-from.y)*fraction;
    ship.travelSpeed=0;
    cancelWarp(ship);
  }
  for(const segment of segments) {
    if(wallPassable(segment,ship)&&wallHitTime(segment,from,ship,ship.r+16)!==null) segment.gate.openUntil=game.time+(faction(segment.gate.owner).tech.pt02?.375:.75);
  }
}
function gateCrossingPoints(segment,clearance) {
  const {a,b,link}=segment,span=dist(a,b);
  const dx=-(b.y-a.y)*clearance/span,dy=(b.x-a.x)*clearance/span;
  const {x,y}=link.center;
  return [{x:x+dx,y:y+dy},link.center,{x:x-dx,y:y-dy}];
}
function gateExitPoint(ship,gate) {
  const segment=wallSegments().find(segment=>segment.gate===gate&&wallPassable(segment,ship));
  if(!segment) return null;
  const [a,,b]=gateCrossingPoints(segment,Math.max(65,ship.r*2));
  return dist(ship,a)<dist(ship,b)?b:a;
}
function routeAroundWalls(ship,from,to) {
  const segments=wallSegments();
  if(firstWallHit(ship,from,to,segments)===1) return [to];
  const padding=ship.r+24;
  const nearby=segments.filter(segment=>distanceToWall(from,to,segment.link.center)<900&&!wallPassable(segment,ship))
    .sort((a,b)=>distanceToWall(from,to,a.link.center)-distanceToWall(from,to,b.link.center));
  const ends=[...new Set(nearby.slice(0,48).flatMap(segment=>[segment.a,segment.b]))];
  const points=[from,to];
  const candidates=segments.filter(segment=>wallPassable(segment,ship)&&distanceToWall(from,to,segment.link.center)<900)
    .sort((a,b)=>distanceToWall(from,to,a.link.center)-distanceToWall(from,to,b.link.center))
    .slice(0,16).flatMap(segment=>gateCrossingPoints(segment,ship.r+26));
  for(const end of ends) for(let i=0;i<8;i++) {
    const angle=i*TAU/8;
    candidates.push({x:end.x+Math.cos(angle)*padding,y:end.y+Math.sin(angle)*padding});
  }
  for(const point of candidates) {
    if(point.x<12||point.y<12||point.x>game.size-12||point.y>game.size-12) continue;
    if(nearNavigationBodies(point,180).some(body=>dist(point,body)<body.r+22)) continue;
    if(segments.some(segment=>!wallPassable(segment,ship)&&distanceToWall(segment.a,segment.b,point)<ship.r+9)) continue;
    points.push(point);
  }
  const cost=points.map(()=>Infinity),previous=[],visited=new Set();
  cost[0]=0;
  while(true) {
    let best=-1,score=Infinity;
    for(const [index,point] of points.entries()) {
      const estimate=cost[index]+dist(point,to);
      if(!visited.has(index)&&estimate<score) {score=estimate;best=index;}
    }
    if(best<0) return [to];
    if(best===1) {
      const path=[];
      for(let index=1;index!==0;index=previous[index]) path.unshift(points[index]);
      return path;
    }
    visited.add(best);
    for(const [index,point] of points.entries()) {
      if(visited.has(index)) continue;
      const candidate=cost[best]+dist(points[best],point);
      if(candidate>=cost[index]||firstWallHit(ship,points[best],point,segments)<1||blockingBody(points[best],point)) continue;
      previous[index]=best;
      cost[index]=candidate;
    }
  }
}
