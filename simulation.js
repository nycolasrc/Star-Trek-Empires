let game = null;
let runtime = null;
const FOG_SIZE = 256;
const SAVE_VERSION = 1;
const SAVE_KEY = 'meridiano-estelar-save-1';
const EMPTY_RES = () => [0,0,0,0];
const GUIDED_MISSILE_SPEED = 520;
const GUIDED_MISSILE_LIFETIME = 2.6;

function randomState(state) {
  let value=state.rng;
  value ^= value << 13;
  value ^= value >>> 17;
  value ^= value << 5;
  state.rng=value >>> 0;
  return state.rng/4294967296;
}

function previewPoint(position,size) {
  if(!position||![position.x,position.y].every(value=>Number.isFinite(value)&&value>=0&&value<=1)) return null;
  return {x:position.x*size,y:position.y*size};
}
function validCustomStart(point,size,starts,id) {
  const margin=350;
  return point&&point.x>=margin&&point.y>=margin&&point.x<=size-margin&&point.y<=size-margin&&
    starts.every(start=>start.slot.id===id||dist(start,point)>=520);
}
function playerStarts(slots, size, config, mode, random) {
  const active=slots.filter(slot=>slot.control!=='closed');
  const layout=initialPlacement(config);
  if(layout!=='random') active.sort((a,b)=>(a.team||a.id+10)-(b.team||b.id+10)||a.id-b.id);
  else active.sort((a,b)=>hash(config.seed+a.id)-hash(config.seed+b.id));
  const angle=random()*TAU;
  const spread=mode==='quadrants'?.37:.353;
  const radius=config.centerStarts?(active.length<=1?0:270+active.length*78):size*spread;
  const starts=active.map((slot,index)=>{
    const rotation=angle+TAU*index/active.length+(random()-.5)*.15/active.length;
    return {slot,x:size/2+radius*Math.cos(rotation),y:size/2+radius*Math.sin(rotation),rotation};
  });
  if(layout==='custom') {
    const placed=[];
    const assign=(start,point)=>{
      Object.assign(start,point,{rotation:Math.atan2(point.y-size/2,point.x-size/2)});
      placed.push(start);
    };
    for(const start of starts) {
      const point=previewPoint(config.customStarts?.[start.slot.id],size);
      if(validCustomStart(point,size,placed,start.slot.id)) assign(start,point);
    }
    for(const start of starts) {
      if(placed.includes(start)) continue;
      if(validCustomStart(start,size,placed,start.slot.id)) {
        placed.push(start);
        continue;
      }
      let closest=null;
      for(let y=350;y<=size-350;y+=Math.max(260,size/16)) for(let x=350;x<=size-350;x+=Math.max(260,size/16)) {
        const point={x,y};
        if(validCustomStart(point,size,placed,start.slot.id)&&(!closest||dist(start,point)<dist(start,closest))) closest=point;
      }
      if(closest) assign(start,closest);
    }
  }
  return starts;
}

function galaxyPlanetSite(style,random,clusters,orientation) {
  const u=random(),v=random();
  if(style==='core'&&random()<.90) {
    const angle=u*TAU,radius=.34*Math.sqrt(v);
    return [.5+Math.cos(angle)*radius,.5+Math.sin(angle)*radius];
  }
  if(style==='islands'&&random()<.94) {
    const [x,y]=choose(random,clusters);
    const angle=u*TAU,radius=.108*Math.sqrt(v);
    return [x+Math.cos(angle)*radius,y+Math.sin(angle)*radius];
  }
  if(style==='void'&&random()<.96) {
    const angle=u*TAU,radius=.31+.16*v;
    return [.5+Math.cos(angle)*radius,.5+Math.sin(angle)*radius];
  }
  if(style==='rich'&&random()<.88) {
    const across=.5+.13*Math.sin(u*TAU)+(v-.5)*.18;
    return orientation?[u,across]:[across,u];
  }
  if(style==='hostile'&&random()<.87) {
    const across=(random()<.5?u:1-u)+(v-.5)*.20;
    return [u,across];
  }
  if(style==='quadrants') {
    return [(random()<.5?.06:.65)+u*.29,(random()<.5?.06:.65)+v*.29];
  }
  return [u,v];
}

// Map coordinates remain in the square simulation space, including LAN and saves.
function makeArena(shape,size,starts,config) {
  if(!shape||shape==='square'||!MAP_SHAPES.some(([id])=>id===shape)) return null;
  const point=(x,y)=>({x:x*size,y:y*size});
  const radial=(a,r)=>point(.5+r*Math.cos(a),.5+r*Math.sin(a));
  const box=(x,y)=>[point(x,y),point(1-x,y),point(1-x,1-y),point(x,1-y)];
  const arena={shape,size,outer:box(0,0),hole:[],walls:[],nodes:[]};
  const {nodes,walls}=arena;
  const n=Math.max(2,starts.length),step=TAU/n;
  const divided=shape==='realms'||shape==='maze';
  const phase=n===4?Math.PI/4:-Math.PI/2;
  if(shape==='rectangle') arena.outer=box(0,.19);
  if(shape==='triangle') arena.outer=[point(.5,0),point(1,1),point(0,1)];
  if(shape==='round'||shape==='star'||shape==='lake') {
    const count=shape==='star'?10:64;
    arena.outer=Array.from({length:count},(_,i)=>{
      const a=i*TAU/count-Math.PI/2;
      const r=shape==='round'?.5:shape==='star'?(i%2?.254:.5):
        .382+.071*Math.sin(3*a)+.042*Math.cos(5*a)+.017*Math.sin(9*a);
      if(shape==='lake'&&i%2===0||shape==='star'&&i%2) nodes.push(radial(a,r-.025));
      return radial(a,r);
    });
    nodes.push(point(.5,.5));
  }
  if(shape==='hollow') {
    arena.hole=box(.225,.225);
    nodes.push(...box(.21,.21));
  }
  if(shape==='rooms') {
    for(const axis of [false,true]) for(const k of [1,2]) for(let j=0;j<3;j++) {
      const p=t=>axis?point(t,k/3):point(k/3,t);
      const mid=(j+((k+j+Number(axis))%2?.4:.6))/3;
      walls.push([p(j/3),p(mid-.038)],[p(mid+.038),p((j+1)/3)]);
      nodes.push(p(mid));
    }
    for(let i=0;i<3;i++) for(let j=0;j<3;j++) nodes.push(point((i+.5)/3,(j+.5)/3));
  }
  if(divided) {
    nodes.push(point(.5,.5));
    for(let i=0;i<n;i++) {
      const a=phase+i*step,b=a-step/2;
      walls.push([radial(b,.115),radial(b,.5/Math.max(Math.abs(Math.cos(b)),Math.abs(Math.sin(b))))]);
      nodes.push(radial(a,.088));
      if(shape!=='maze') continue;
      // Alternating gates inside each sector, with a clear central arena.
      const layers=size<6000?2:size<12000?3:5;
      for(let j=0;j<layers;j++) {
        const r=.17+j*.16/(layers-1),side=j%2?1:-1;
        const arc=t=>radial(a+side*step*t,r);
        const pieces=Math.ceil(step/.38);
        for(let k=0;k<pieces;k++) walls.push([arc(-.5+.68*k/pieces),arc(-.5+.68*(k+1)/pieces)]);
        nodes.push(arc(.33));
        for(const d of [-1,1]) for(let k=-Math.ceil(6/n);k<=Math.ceil(6/n);k++) nodes.push(radial(a+step*k*.33/Math.ceil(6/n),r+d*.023));
      }
    }
  }
  arena.edges=[...walls];
  for(const ring of [arena.outer,arena.hole]) ring.forEach((p,i)=>arena.edges.push([p,ring[(i+1)%ring.length]]));
  const placed=[];
  for(const [i,start] of starts.entries()) {
    const a=divided?phase+i*step:start.rotation;
    let target=divided?radial(a,.416):start;
    if(!divided&&(initialPlacement(config)==='custom'||config.centerStarts&&shape!=='hollow')) target=start;
    else if(shape==='hollow') target=radial(a,.39/Math.max(Math.abs(Math.cos(a)),Math.abs(Math.sin(a))));
    else if(shape==='rectangle') target=point(.5+.405*Math.cos(a),.5+.222*Math.sin(a));
    else if(shape==='triangle') target=point(.5+.32*Math.cos(a)*(.85+.45*Math.sin(a)),.63+.267*Math.sin(a));
    let best=null,cost=Infinity;
    function consider(p) {
      const score=dist(p,target)+Math.max(0,size*.16-Math.min(Infinity,...placed.map(q=>dist(q,p))))*4;
      if(score<cost&&arenaContains(arena,p,Math.min(205,size*.048))) {best=p;cost=score;}
    }
    consider(target);
    if(cost!==0) for(let u=1;u<32;u++) for(let v=1;v<32;v++) consider(point(u/32,v/32));
    Object.assign(start,best,{rotation:Math.atan2(best.y-size/2,best.x-size/2)});
    placed.push(start);
  }
  return arena;
}
function arenaInside(ring,p) {
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++) {
    const a=ring[i],b=ring[j];
    if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x) inside=!inside;
  }
  return inside;
}
function arenaContains(arena,p,pad=0) {
  if(!arena) return true;
  if(!arenaInside(arena.outer,p)||arenaInside(arena.hole,p)) return false;
  return !pad||!arena.edges.some(([a,b])=>p.x>=Math.min(a.x,b.x)-pad&&p.x<=Math.max(a.x,b.x)+pad&&
    p.y>=Math.min(a.y,b.y)-pad&&p.y<=Math.max(a.y,b.y)+pad&&distanceToWall(a,b,p)<pad);
}
function arenaClear(arena,p,q) {
  if(!arena) return true;
  const dx=q.x-p.x,dy=q.y-p.y;
  for(const [a,b] of arena.edges) {
    const x=b.x-a.x,y=b.y-a.y,det=dx*y-dy*x;
    if(!det) continue;
    const t=((a.x-p.x)*y-(a.y-p.y)*x)/det;
    if(t<0||t>1) continue;
    const u=((a.x-p.x)*dy-(a.y-p.y)*dx)/det;
    if(u>=0&&u<=1) return false;
  }
  return true;
}
function arenaProject(arena,p,pad=16) {
  if(arenaContains(arena,p,pad)) return p;
  let best=null,cost=Infinity;
  for(const [a,b] of arena.edges) {
    const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
    const t=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(len*len),0,1);
    for(const sign of [-1,1]) {
      const q={x:a.x+t*dx-sign*dy*(pad+2)/len,y:a.y+t*dy+sign*dx*(pad+2)/len};
      if(dist(q,p)<cost&&arenaContains(arena,q,pad)) {best=q;cost=dist(q,p);}
    }
  }
  for(const q of arena.nodes) if(dist(q,p)<cost&&arenaContains(arena,q,pad)) {best=q;cost=dist(q,p);}
  return best?{x:best.x,y:best.y}:p;
}
// Cache the visibility graph only in runtime. Saves contain the geometry alone.
function arenaRoute(from,to) {
  const a=game.arena;
  if(arenaClear(a,from,to)) return [to];
  const v=a.nodes;
  if(!runtime.arenaGraph) {
    const graph=v.map(()=>[]);
    for(let i=0;i<v.length;i++) for(let j=0;j<i;j++) if(arenaClear(a,v[i],v[j])) {
      const d=dist(v[i],v[j]);
      graph[i].push([j,d]);graph[j].push([i,d]);
    }
    runtime.arenaGraph=graph;
  }
  const cost=v.map(p=>arenaClear(a,from,p)?dist(from,p):Infinity),prev=v.map(()=>-1),done=new Set();
  let end=-1,total=Infinity;
  for(;;) {
    let i=-1,best=total;
    for(let j=0;j<v.length;j++) if(!done.has(j)&&cost[j]<best) {best=cost[j];i=j;}
    if(i<0) break;
    done.add(i);
    const last=best+dist(v[i],to);
    if(last<total&&arenaClear(a,v[i],to)) {total=last;end=i;}
    for(const [j,d] of runtime.arenaGraph[i]) if(best+d<cost[j]) {cost[j]=best+d;prev[j]=i;}
  }
  const path=[to];
  for(let i=end;i>=0;i=prev[i]) path.unshift(v[i]);
  return path;
}

// Replay only validated map operations. Never accept entity records from the lobby.
function editGalaxy(s,c,o) {
  const {size,planets,starts,stars,zones=[],fields=[]}=s;
  const {kind,index,x,y}=o||{},p={x,y};
  const groups={base:starts,planet:planets,star:stars,zone:zones,field:fields,wall:s.arena?.walls||[]};
  if(!Object.hasOwn(groups,kind)) return false;
  const list=groups[kind],adding=index===-1;
  if(!Number.isInteger(index)||(!adding&&!list[index])) return false;
  const item=list[index];
  if(o.remove) {
    if(adding||kind==='base'||kind==='zone'&&zones.length<=1||kind==='planet'&&planets.length<=1) return false;
    list.splice(index,1);
    if(kind==='planet'||kind==='star'||kind==='zone') list.forEach((v,i)=>v.id=kind==='star'?-1-i:i);
    if(kind==='wall') rebuildEditorWalls(s);
    return true;
  }
  const valid=(q,r)=>Number.isFinite(q.x)&&Number.isFinite(q.y)&&Math.min(q.x,q.y,size-q.x,size-q.y)>=r&&arenaContains(s.arena,q,r);
  const growth=c.victory==='growth';
  const radius=v=>v.slot?145:v.r;
  const bodies=[...starts,...planets,...stars,...zones,...fields];
  if(kind==='wall') {
    const q={x:o.endX,y:o.endY};
    // A brush stroke may continue from the previous custom segment's endpoint.
    const prev=list.at(-1);
    const joined=prev?.[0].custom&&prev[1].x===x&&prev[1].y===y;
    const boundary=joined?{...s.arena,edges:s.arena.edges.filter(edge=>edge!==prev)}:s.arena;
    if(!adding||list.length>=256||!(joined?arenaContains(boundary,p,30):valid(p,30))||!valid(q,30)||dist(p,q)<70||
       !arenaClear(boundary,p,q)||bodies.some(v=>distanceToWall(p,q,v)<radius(v)+35)) return false;
    if(!s.arena) s.arena={shape:'square',size,outer:[{x:0,y:0},{x:size,y:0},{x:size,y:size},{x:0,y:size}],hole:[],walls:[],nodes:[],edges:[]};
    p.custom=true;
    s.arena.walls.push([p,q]);
    rebuildEditorWalls(s);
    return true;
  }
  let added;
  if(adding) {
    const type=o.type;
    if(kind==='planet') {
      if(!Number.isInteger(type)||!PLANETS[type]||planets.length>=MAX_PLANETS||
         ![40,68,110,190].includes(o.radius)||![.5,1,2,4].includes(o.rich)) return false;
      const def=PLANETS[type],grade=o.grade;
      if(growth&&(!Number.isInteger(grade)||grade<0||grade>=(c.growthLegendary?20:15)||
        o.special&&(!c.growthSpecial||grade>=15||!Object.hasOwn(GROWTH_SPECIAL,o.special)))) return false;
      const r=growth?30+grade*10:o.radius,id=planets.length;
      const reserves=PLANET_DEPOSITS.map((n,i)=>Math.round(n*def.rich[i]*o.rich*c.deposits));
      added={id,r,type,color:def.air,name:def.name+' '+(id+1),seed:hash(x+':'+y)>>>1,
        reserves,original:[...reserves],rings:!!o.rings,small:r<=40,giant:r>=170,capacity:clamp(Math.round(r/20),3,12),
        rate:def.rate,startFor:null,influence:null,controlled:[],orbiters:[],assigned:[],pulse:0,hazard:false,anomaly:type===8};
      if(growth) {
        Object.assign(added,{grade,small:grade<2,giant:grade>=7});
        if(o.special) added.special=o.special;
        resetGrowthWorld(added);
      }
      if(c.victory==='domination') added.controller=null;
    } else if(kind==='star') {
      if(!c.stars||growth||stars.length>=8||!Number.isInteger(type)||!STELLAR_PROFILES[type]) return false;
      added={id:-1-stars.length,type,r:STELLAR_PROFILES[type].r,seed:hash(x+':'+y)>>>1,nextPulse:25,pulseAt:null,pulseHits:[]};
    } else if(kind==='zone') {
      if(!s.zones||zones.length>=MODE_SETTINGS.zoneCount.max) return false;
      added={id:zones.length,r:clamp(size*.035,145,290),owner:null,claimant:null,progress:0,contested:false};
    } else if(kind==='field') {
      const limit={portal:2,hole:4,cloud:10};
      if(!Object.hasOwn(limit,type)||fields.filter(f=>f.kind===type).length>=limit[type]) return false;
      added={kind:type,r:type==='portal'?85:type==='hole'?310:390};
    } else return false;
  }
  const r=radius(added||item);
  if(!valid(p,r+35)||bodies.some(v=>v!==item&&dist(v,p)<radius(v)+r+45)) return false;
  if(adding) list.push({...added,...p});
  else Object.assign(item,p);
  return true;
}
function rebuildEditorWalls(s) {
  const a=s.arena;
  a.originalNodes??=a.nodes.length;
  a.nodes.length=a.originalNodes;
  a.edges=a.walls.slice();
  for(const ring of [a.outer,a.hole]) ring.forEach((p,i)=>a.edges.push([p,ring[(i+1)%ring.length]]));
  for(const pair of a.walls) if(pair[0].custom) for(const p of pair) {
    const other=pair[p===pair[0]?1:0];
    const scale=24/dist(p,other);
    const q={x:p.x+(p.x-other.x)*scale,y:p.y+(p.y-other.y)*scale};
    if(arenaContains(a,q,5)) a.nodes.push(q);
  }
}

function generateGalaxy(config, slots) {
  const seed=hash(config.seed) || 732;
  const random=seeded(seed);
  const [,size,low,high]=WORLD[config.size];
  const modes=MAPS.slice(0,-1).map(map=>map[0]);
  const mode=config.map==='random'?choose(random,modes):config.map;
  const alternate=config.map==='random'?choose(random,modes):mode;
  const starts=playerStarts(slots,size,config,mode,random);
  const arena=makeArena(config.shape,size,starts,config);
  const planets=[];
  const placement=new Sectors(430);
  let count=Math.round((low+(high-low)*random())*config.density*(mode==='void'?.70:mode==='rich'?RICH_MAP_DENSITY:1));
  const clusters=[[.21,.21],[.50,.17],[.79,.23],[.27,.51],[.73,.51],[.22,.79],[.51,.83],[.79,.78]]
    .map(([x,y])=>[x+(random()-.5)*.09,y+(random()-.5)*.09]);
  const orientation=random()<.5;
  const names=['Astra','Aurora','Cígnia','Ceres','Dione','Érebo','Fornax','Helion','Ítaca','Kairon','Kepler','Lira','Mérion','Nexora','Nimbo','Orion','Palas','Quíron','Rigel','Sargas','Talassa','Therion','Umbra','Véspera','Vulpis','Xênia','Zênite'];
  const endings=['Prime','II','III','IV','V','Sul','Norte','Epsilon','Ômega'];
  const used=new Set();
  function add(x,y,type,rich,owner=null,guaranteed=[],giant=false,small=false) {
    const def=PLANETS[type];
    const radius=giant?Math.round(175+(MAX_PLANET_RADIUS-175)*random()):Math.round((44+33*random())*def.radius*(small?.6:1));
    const point={x,y};
    const margin=config.victory==='growth'&&owner===null?Math.max(radius,config.growthLegendary?220:170):radius;
    if(arena) {
      if(!arenaContains(arena,point,margin+35)) return false;
      if((arena.shape==='realms'||arena.shape==='maze')&&Math.hypot(x-size/2,y-size/2)<size*.09+margin) return false;
    }
    if (x<margin+28||y<margin+28||x>size-margin-28||y>size-margin-28) return false;
    const spacing=owner===null?(config.victory==='growth'?240:146):112;
    if(owner===null&&config.victory==='growth'&&config.growthLegendary&&
       placement.near(point,460).some(p=>dist(p,point)<460)) return false;
    if (placement.near(point,MAX_PLANET_RADIUS+radius+spacing).some(p=>dist(p,point)<p.r+radius+spacing)) return false;
    if (starts.some(start=>dist(start,point)<radius+(owner===null?425:138))) return false;
    const home=owner!==null&&guaranteed.includes(0);
    const reserves=RES.map((_,resource)=>{
      const probability=def.weights[resource]*(.66+.53*random());
      if(home) return Math.round(HOME_DEPOSITS[resource]*config.deposits*(.9+random()*.2)/10)*10;
      if(!guaranteed.includes(resource)&&random()>probability) return 0;
      const base=PLANET_DEPOSITS[resource]*(guaranteed.includes(resource)?Math.max(1.5,def.rich[resource]):def.rich[resource]);
      return Math.max(80,Math.round(base*rich*config.deposits*(.55+random()*.8)/10)*10);
    });
    if(!reserves.some(Boolean)) {
      const index=def.weights.indexOf(Math.max(...def.weights));
      reserves[index]=Math.round(PLANET_DEPOSITS[index]*(.75+random()*.75)*rich*config.deposits);
    }
    let name=choose(random,names)+'-'+(random()<.38?choose(random,endings):Math.floor(5+random()*995));
    if(used.has(name)) name+=' '+(planets.length+1);
    used.add(name);
    const color=def.air;
    const p={id:planets.length,x,y,r:radius,type,name,color,reserves,original:[...reserves],
      seed:Math.floor(random()*2147483647),rings:random()<(giant?.65:type===5?.52:.11), capacity:clamp(Math.round(radius/20),3,giant?12:7),
      rate:def.rate*(.86+.31*random()),startFor:owner,influence:null,controlled:[],
      orbiters:[],assigned:[],pulse:0,hazard:(mode==='hostile'||alternate==='hostile')&&random()<.22, anomaly:type===8&&random()<.7};
    if(config.victory==='domination') p.controller=null;
    if(giant) p.giant=true;
    if(small) p.small=true;
    planets.push(p);
    placement.add(p);
    return true;
  }
  for (const start of starts) {
    const inward=start.rotation+Math.PI;
    const nearby=[[0,325,-.55,[0,1]],[3,530,.53,[2]],[2,735,-1.07,[3]]];
    for (const [type,radius,offset,resources] of nearby) {
      for(let attempt=0;attempt<(arena?64:16);attempt++) {
        const angle=inward+offset+(attempt===0?0:(attempt%2?1:-1)*Math.ceil(attempt/2)*.32);
        const d=attempt<16?radius+Math.floor(attempt/6)*90:300+(attempt%8)*130;
        if(arena&&attempt<12&&!arenaClear(arena,start,{x:start.x+Math.cos(angle)*d,y:start.y+Math.sin(angle)*d})) continue;
        if(add(start.x+Math.cos(angle)*d,start.y+Math.sin(angle)*d,type,1,start.slot.id,resources)) break;
      }
    }
  }
  if(config.victory==="growth") count=Math.max(count,planets.length+GROWTH_NORMAL_GRADES+(config.growthLegendary?1:0));
  const giantRandom=seeded(hash(config.seed+':giantes'));
  const minimumGiants=config.size===0?1:2;
  let giantCount=0;
  for(let slot=0;slot<Math.max(minimumGiants,config.size+1);slot++) {
    if(slot>=minimumGiants&&giantRandom()>=.32+config.size*.025) continue;
    const type=choose(giantRandom,[0,2,3,4,5,6,7,8]);
    for(let attempt=0;attempt<48;attempt++) {
      const [x,y]=galaxyPlanetSite(mode,giantRandom,clusters,orientation);
      if(add(x*size,y*size,type,3.6,null,[0,1,2,3],true)) {giantCount++;break;}
    }
  }
  for(let y=300;giantCount<minimumGiants&&y<size-267;y+=180) {
    for(let x=300;giantCount<minimumGiants&&x<size-267;x+=180) {
      if(add(x,y,5,3.6,null,[0,1,2,3],true)) giantCount++;
    }
  }
  const smallRandom=seeded(hash(config.seed+':pequenos'));
  const smallLimit=Math.floor(count*.25);
  let smallCount=0;
  for(let tries=0;planets.length<count&&tries<count*95;tries++) {
    const style=tries%3===0?alternate:mode;
    const [px,py]=galaxyPlanetSite(style,random,clusters,orientation);
    const x=px*size,y=py*size;
    let rich=.74+.49*random();
    const type=random()<.028?8:Math.floor(random()*8);
    if(style==='core') rich*=1+Math.max(0,1-Math.hypot(px-.5,py-.5)/.44)*1.85;
    if(style==='rich') rich*=1.45;
    if(type===8) rich*=1.6;
    if(random()<.022) rich*=1.55;
    const small=smallCount<smallLimit&&smallRandom()<.24;
    if(add(x,y,type,rich*(small?.45:1),null,[],false,small)&&small) smallCount++;
  }
  if(config.victory==='growth') growthWorlds(planets,config,seed);
  const stars=config.stars===false||config.victory==='growth'?[]:generateStars(size,seed,starts,planets);
  const sample={size,seed,mode,starts,planets,arena,fields:[],stars:arena?stars.filter(s=>arenaContains(arena,s,s.r+35)):stars};
  sample.stars.forEach((star,i)=>star.id=-1-i);
  if(config.victory==='zones') sample.zones=generateCaptureZones({...config,zoneCount:config.design?.initialZones??config.zoneCount},sample);
  sample.editKey=hash(JSON.stringify([seed,size,mode,arena?.shape,starts.map(p=>[p.slot.id,p.x,p.y]),
    config.density,config.victory==='growth',config.growthLegendary,config.growthSpecial,config.victory==='zones',sample.zones,config.victory!=='growth'&&config.stars,stars.length]));
  if(config.design?.key===sample.editKey) {
    for(const op of config.design.ops) if(!editGalaxy(sample,config,op)) throw Error('Posição inválida no mapa.');
  }
  return sample;
}

function researchCatalog(civ,stage) {
  return [...new Set(Object.keys(BUILD).filter(kind=>kind==='base'||BUILD[kind].stage<=stage).flatMap(kind=>facilityTechnologies(kind,civ)))]
    .filter(key=>key!=='age'&&TECH[key].stage<=stage);
}
function startingResearchCatalog(civ,stage,config) {
  if(config.maxResearch!==true) return [];
  return researchCatalog(civ,stage).filter(key=>config.visibility!=='hidden'||key!=='galactic_vision');
}
function scienceStanding(player) {
  const catalog=researchCatalog(player.civ,game.config.maxStage);
  return {completed:catalog.filter(key=>player.tech[key]).length,required:catalog.length,scans:Math.min(6,game.planets.length)};
}
function economicGoal() {
  const abundance=game.planets.reduce((total,planet)=>total+planet.original.reduce(
    (sum,amount,resource)=>sum+amount*(REFINING[resource]?.yield??1),0),0);
  // Sublinear growth keeps large maps from requiring galaxy-wide extraction.
  const scale=(game.size/WORLD[1][1])**.22*(game.planets.length/55)**.18;
  const target=clamp(18750*scale,10500,48000);
  // On depleted presets, budget at most half of each starting player's share.
  return Math.max(1,Math.min(Math.round(target/100)*100,Math.floor(abundance/(2*game.players.length))));
}
function meetsSupremacyGoal(player,goal) {
  if(goal==='economy') return player.totalDelivered>=game.economicTarget;
  const science=scienceStanding(player);
  return player.stage>=game.config.maxStage&&science.completed===science.required&&player.scanCount>=science.scans;
}
const isAdmiralAI = player => !player.human&&player.difficulty===3;
function newBattleStats(player,config=game.config) {
  const startStage=config.maxResearch?config.maxStage:config.stage;
  return {startStage,startResearch:startingResearchCatalog(player.civ,startStage,config).length,
    stages:[{stage:startStage,time:0}],delivered:EMPTY_RES(),shipsBuilt:0,structuresBuilt:0,shipsLost:0,shipsDestroyed:0,structuresDestroyed:0};
}
// Reuse resolved civilizations (including random slots), never current units or resources.
function restartRoster(match,owner,civ) {
  return match.players.map(p=>({
    id:p.id,name:p.name,team:p.team,civ:p.id===owner?civ:p.civ,color:p.color,
    control:p.human?'human':'ai',difficulty:p.difficulty
  })).sort((a,b)=>a.id-b.id);
}
function createGame(config, slots, mission=null) {
  if(config.victory==='domination') config={...config,dominationRule:'survey'};
  const growth=config.victory==='growth';
  if(growth) config={...DEFAULTS,...config,growthGas:!!(config.growthGas||config.growthSudden),stage:1,maxStage:1,initial:0,maxResearch:false,cheats:false,
    instantProduction:false,locked:true,diplomacy:false,commerce:false,events:false,meteors:config.growthMeteors===true,stars:false,
    noHangars:true,pop:config.growthFleet||Number.MAX_SAFE_INTEGER,peace:config.growthPeace||0};
  const generated=generateGalaxy(config,slots);
  if(generated.zones&&config.design?.key===generated.editKey) {
    config={...config,zoneCount:generated.zones.length,design:{...config.design,initialZones:config.design.initialZones??config.zoneCount}};
  }
  const fogCells=Math.ceil(generated.size/FOG_SIZE);
  const maxResearch=config.maxResearch===true;
  const stage=maxResearch?config.maxStage:config.stage;
  const players=generated.starts.map(({slot,x,y})=>{
    const random=seeded(hash(config.seed+'civilização'+slot.id));
    const startingBonus=isAdmiralAI({human:slot.control==='human',difficulty:Number(slot.difficulty)})?1.3:1;
    const initial=config.initial===UNLIMITED_INITIAL?EMPTY_RES():STARTING_RESOURCES.map(amount=>Math.round(amount*config.initial*startingBonus));
    const civ=slot.civ<0?Math.floor(random()*CIVS.length):slot.civ;
    const color=COLORS[slot.colorId-1]??slot.color??CIVS[civ].theme;
    return {id:slot.id,name:slot.name,civ,color,team:Number(slot.team),
      difficulty:Number(slot.difficulty),human:slot.control==='human',x,y,bank:initial,stage,tech:Object.fromEntries(startingResearchCatalog(civ,stage,config).map(key=>[key,true])),defeated:false,
      knowledge:Array(generated.planets.length).fill(config.visibility==='full'?2:config.visibility==='explored'?1:0),
      explored:new Uint8Array(fogCells*fogCells).fill(config.visibility!=='hidden'?1:0),
      discovered:0, discoveries:[], contacts:[], reports:[], deliveries:[], totalDelivered:0, standingOrders:null, intel:{},
      combatSignal:null, aiNext:2+slot.id*.38, aiGoals:{}, scanCount:0, lastTrade:0, combatScore:0};
  });
  game={arena:generated.arena,version:SAVE_VERSION,config,seed:generated.seed,rng:generated.seed,size:generated.size,mode:generated.mode,
    time:0,nextId:1,planets:generated.planets,stars:generated.stars,units:[],buildings:[],meteors:[],meteorCount:0,nextMeteor:34+(generated.seed%17),players,fogCells,
    relations:{},markers:[],planetSignals:[],logs:[],mission,result:null,nextEvent:46+(generated.seed%31),
    hazard:'',hazardUntil:0,cam:null,groups:{}};
  for(const a of players) for(const b of players) {
    if(a.id<b.id) game.relations[keyFor(a.id,b.id)]=a.team!==0&&a.team===b.team?'ally':'enemy';
  }
  initRuntime();
  for (const p of players) {
    if(growth) {
      game.worldsLeft=game.planets.length;
      if(config.growthTraits){
        p.traitPoints=true;
        p.attributes={...GROWTH_STARTS[p.civ]};
      }
      growthShip(p.id,p.x,p.y);
      continue;
    }
    const base=addBuilding(p.id,'base',p.x,p.y,true);
    if(config.victory==='suddenBase') {
      p.initialBase=base.id;
      applyFortification(base);
    }
    if(config.victory==='horde') p.hordeStation=base.id;
    if(config.victory==='sudden') {
      const point=navigablePoint(p.x-base.r-70,p.y-55);
      p.mothership=addUnit(p.id,'mothership',point.x,point.y).id;
    }
    for (let i=0;i<3;i++) addUnit(p.id,'worker',p.x-44+i*29,p.y+base.r+27);
    addUnit(p.id,'scout',p.x+base.r+28,p.y-36);
    if(isAdmiralAI(p)) addUnit(p.id,'scout',p.x-base.r-28,p.y-36);
    const local=game.planets.filter(planet=>planet.startFor===p.id).sort((a,b)=>dist(base,a)-dist(base,b));
    if(local[0]) {
      p.knowledge[local[0].id]=3;
      p.discoveries.push(local[0].id);
      if(config.victory==='domination') local[0].controller=p.id;
    }
  }
  if(config.victory==='zones') game.zones=generated.zones;
  countFleetUpkeep();
  rebuildSectors();
  initSpace(generated.fields);
  if(growth&&config.growthGas) game.gasZones=planGasZones();
  updateVision();
  updateLogistics();
  return game;
}

function migrateDomination() {
  if(game.config.victory!=='domination'||game.config.dominationRule==='survey') return;
  for(const planet of game.planets) {
    if(!game.result) {
      const surveyed=game.players.filter(p=>!p.defeated&&p.knowledge[planet.id]>=3);
      planet.controller=surveyed.find(p=>p.id===planet.controller)?.id??
        surveyed.find(p=>p.id===planet.startFor)?.id??surveyed[0]?.id??null;
    }
    delete planet.capture;
  }
  game.config.dominationRule='survey';
}
// Keep the array interface for AI, upkeep, warp, trade and production.
// A finite read value survives JSON and LAN snapshots. No transaction can
// deplete the stock, and initRuntime restores these properties after loading.
function unlimitedBank() {
  const bank=EMPTY_RES();
  for(let i=0;i<bank.length;i++) {
    Object.defineProperty(bank,i,{enumerable:true,get:()=>Number.MAX_SAFE_INTEGER,set(){}});
  }
  return bank;
}

function initRuntime() {
  if(game.config.victory==='growth') for(const p of game.players) {
    p.attributePoints??=0;
    p.attributes??={};
    // Legacy saves inherit the best ship's progress once, without granting extra points.
    const legacy=p.growthLevel==null;
    p.growthLevel??=1;
    p.growthXP??=0;
    for(const u of game.units) if(u.owner===p.id&&u.boosts) {
      if(legacy&&alive(u)&&(u.level>p.growthLevel||u.level===p.growthLevel&&u.xp>p.growthXP)) {
        p.growthLevel=u.level;
        p.growthXP=u.xp;
      }
      p.attributePoints+=u.points||0;
      delete u.points;
      delete u.level;
      delete u.xp;
    }
  }
  migrateDomination();
  if(game.config.victory==='economy') game.economicTarget??=economicGoal();
  game.config.meteors??=Boolean(game.config.events);
  game.meteors??=[];
  game.guidedMissiles??=[];
  game.meteorCount??=0;
  game.nextMeteor??=game.time+34+(game.seed%17);
  game.stars??=game.config.stars===false?[]:generateStars(game.size,game.seed,game.players,game.planets,game.time,game.buildings.filter(alive));
  game.marketPrices??=[...MARKET_BASE_PRICES];
  runtime={
    entities:new Map(),players:new Map(game.players.map(p=>[p.id,p])),staticGrid:new Sectors(),dynamicGrid:new Sectors(380),
    structures:new Map(), unitLists:new Map(), shipPoses:new Map(), warpPaths:[], fog:new Map(), planets:new Map(game.planets.map(p=>[p.id,p])),
    effects:[],refineryNetwork:null,fleetUpkeep:new Map(),nextAttackAlert:0,combatAlert:null,scanFlashes:new Map(),
    patrolRadii:new WeakMap(),satelliteRadii:new WeakMap(),nextVision:0,visionVersion:0,knowledgeVersion:0,nextIndex:0,nextLogistics:0,nextVictory:0,layoutVersion:0
  };
  initGameMode();
  for(const planet of game.planets) {
    planet.assigned??=[];
    planet.orbiters??=[];
    planet.controlled??=[];
    runtime.staticGrid.add(planet);
  }
  migrateSatellites();
  // Before 1.4.31 high throughput followed automation directly.
  for(const player of game.players) {
    if(player.tech.refining_high_throughput) player.tech.refining_optimization=true;
  }
  for(const building of game.buildings) {
    if(building.queue?.some(task=>task.type==='tech'&&task.key==='refining_high_throughput'))
      faction(building.owner).tech.refining_optimization=true;
  }
  for(const building of game.buildings) if(building.kind==='base') building.r=BUILD.base.r;
  for(const entity of [...game.units,...game.buildings,...game.meteors]) {
    runtime.entities.set(entity.id,entity);
  }
  for(const p of game.players) {
    if(game.config.initial===UNLIMITED_INITIAL) p.bank=unlimitedBank();
    p.surveys??={};
    p.battle??=newBattleStats(p);
    p.supplyCoverage??=1;
    p.production??={pending:EMPTY_RES(),rates:EMPTY_RES(),sampleAt:game.time};
    runtime.fog.set(p.id,new Uint8Array(game.fogCells*game.fogCells));
    if(!(p.explored instanceof Uint8Array)) p.explored=Uint8Array.from(p.explored);
  }
  for(const unit of game.units) {
    if(unit.boosts&&alive(unit)) growthStats(unit);
    if(unit.kind==='mothership'&&alive(unit)) {
      unit.hp=clamp(unit.hp+UNIT.mothership.hp-unit.maxHp,1,UNIT.mothership.hp);
      unit.shield=clamp(unit.shield+UNIT.mothership.shield-unit.maxShield,0,UNIT.mothership.shield);
      unit.maxHp=UNIT.mothership.hp;
      unit.maxShield=UNIT.mothership.shield;
    }
    if(unit.autoScout===true) unit.autoScout='autoScan';
    if(unit.kind!=='worker'||!['structures','ships'].includes(unit.autoRepair)) unit.autoRepair=false;
    if(unit.kind==='worker') {
      unit.queue=unit.queue.filter(order=>order.type!=='patrol');
      if(unit.current?.type==='patrol') finish(unit);
    }
    if(!UNIT[unit.kind].warpSpeed) {
      if(unit.warp!=='idle') unit.travelSpeed=0;
      unit.autoWarp=false;
      cancelWarp(unit);
    }
    if(UNIT[unit.kind].trade) {
      unit.autoScout=false;
      unit.queue=unit.queue.filter(order=>order.type!=='scan'&&order.type!=='explore');
      if(['scan','explore'].includes(unit.current?.type)) finish(unit);
    }
    const order=unit.current;
    const planet=order?.type==='scan'?runtime.planets.get(order.planet):null;
    if(!alive(unit)||!planet) continue;
    const player=runtime.players.get(unit.owner);
    const prior=order.surveyFraction??(order.progress||0)/(planet.anomaly?11.2:8.4);
    if(canSurveyPlanet(player.id,planet)&&Number.isFinite(prior)&&prior>0) {
      player.surveys[planet.id]=Math.max(player.surveys[planet.id]||0,clamp(prior,0,1));
    }
    delete order.surveyFraction;
    delete order.progress;
  }
  countFleetUpkeep();
}
const faction = id => runtime.players.get(id);
const human = () => game.players.find(p=>game.networkViewer===undefined?p.human:p.id===game.networkViewer);
const at = id => runtime.entities.get(id);
const planetAt = id => runtime.planets.get(id);
const defFor = entity => entity.structure?BUILD[entity.kind]:UNIT[entity.kind];
const ally = (a,b) => a===b||game.relations[keyFor(a,b)]==='ally';
const opposed = (a,b) => a!==b&&game.relations[keyFor(a,b)]==='enemy';
const peaceRemaining = () => game.config.peace===-1?Infinity:Math.max(0,game.config.peace*60-game.time);
const hostile = (a,b) => peaceRemaining()===0&&opposed(a,b);
const relationTo = (viewer,owner) => viewer===owner?'own':ally(viewer,owner)?'ally':opposed(viewer,owner)?'enemy':'neutral';
const alive = entity => Boolean(entity&&entity.hp>0);
const shipOperational = ship => ship.kind==='worker'||ship.kind==='mothership'||faction(ship.owner).supplyCoverage>=.999;
const buildingsOf = id => runtime.structures.get(id)||[];
const unitsOf = id => runtime.unitLists.get(id)||[];

function grantCheatResources(player) {
  if(game?.config.cheats!==true||!player?.human||player.defeated||game.result||game.lanWinners) return false;
  for(let resource=0;resource<RES.length;resource++) player.bank[resource]+=CHEAT_RESOURCE_AMOUNT;
  return true;
}
function borgSupportBonus(unit) {
  if(unit.structure||!civBonus(faction(unit.owner),2)||!shipOperational(unit)) return 0;
  let support=0;
  for(const nearby of runtime.dynamicGrid.candidates(unit,BORG_SUPPORT_RADIUS)) {
    if(nearby.id===unit.id||nearby.structure||!alive(nearby)||!ally(unit.owner,nearby.owner)||
      faction(nearby.owner).civ!==2||!shipOperational(nearby)||dist(unit,nearby)>BORG_SUPPORT_RADIUS) continue;
    if(++support===BORG_SUPPORT_LIMIT) break;
  }
  return support*BORG_SUPPORT_BONUS;
}

function rebuildSectors() {
  runtime.dynamicGrid=new Sectors(380);
  runtime.structures.clear();
  runtime.unitLists.clear();
  for(const entity of game.buildings) {
    if(!alive(entity)) continue;
    if(!runtime.structures.has(entity.owner)) runtime.structures.set(entity.owner,[]);
    runtime.structures.get(entity.owner).push(entity);
    runtime.dynamicGrid.add(entity);
  }
  for(const unit of game.units) {
    if(!alive(unit)) continue;
    if(!runtime.unitLists.has(unit.owner)) runtime.unitLists.set(unit.owner,[]);
    runtime.unitLists.get(unit.owner).push(unit);
    runtime.dynamicGrid.add(unit);
  }
}
const reindex = () => { runtime.nextIndex=0; };
function applyFortification(building) {
  const tech=faction(building.owner).tech,def=BUILD[building.kind];
  const factor=tech.fortification_4?2:tech.fortification_3?1.5:tech.fortification_2?1.30:tech.fortification?1.15:1;
  const hp=Math.round(def.hp*factor*(faction(building.owner).initialBase===building.id?3:1)),shield=Math.round(def.shield*factor*(building.kind==="turret"&&tech.pd03?1.1:1));
  building.hp=building.hp/building.maxHp*hp;
  building.shield=building.shield/building.maxShield*shield;
  building.maxHp=hp;
  building.maxShield=shield;
}
function addBuilding(owner,kind,x,y,complete=false) {
  const def=BUILD[kind];
  const entity={id:game.nextId++,owner,kind,x,y,r:def.r,structure:true,maxHp:def.hp,maxShield:def.shield,
    hp:complete?def.hp:def.hp*.12,shield:complete?def.shield:0,build:complete?1:0,queue:[],rally:null,
    attackAt:0,lastHit:-100,rank:1, energy:100};
  applyFortification(entity);
  game.buildings.push(entity);
  runtime.entities.set(entity.id,entity);
  runtime.layoutVersion++;
  reindex();
  return entity;
}
function civBonus(p,id) {
  return p.civ===id&&(game.config.victory!=='growth'||game.config.growthTraits);
}
function unitState(owner,kind,x,y,id,def=UNIT[kind]) {
  const p=faction(owner);
  const maxHp=Math.round(def.hp*(civBonus(p,1)&&!def.collector&&kind!=='mothership'?1.11:1));
  const maxShield=Math.round(def.shield*(civBonus(p,0)&&!def.collector&&kind!=='mothership'?1.1:1));
  const unit={id,kind,owner,x,y,r:def.r,angle:0,maxHp,maxShield,hp:maxHp,shield:maxShield,
    current:null,queue:[],nav:null,cargo:0,cargoType:null,drop:null,mode:'idle',warp:'idle',warpTime:0,warpReady:0,
    autoWarp:Boolean(def.warpSpeed), autoScout:false,autoRepair:false,wake:0,attackAt:0,lastHit:-100,cloak:false,uncloakAt:0,energy:100,adapt:{},
    orbitAngle:0,orbitBand:0,orbitSlot:0,tripStart:null,tripExpected:0};
  if(def.collector) applySatelliteArmor(unit);
  return unit;
}
function addUnit(owner,kind,x,y) {
  if(game.arena) ({x,y}=arenaProject(game.arena,{x,y}));
  const unit=unitState(owner,kind,x,y,game.nextId++);
  game.units.push(unit);
  runtime.entities.set(unit.id,unit);
  reindex();
  return unit;
}
const known = (owner,p) => {
  if(p.integrity===0) return 0;
  const player=faction(owner);
  let level=Math.max(player.knowledge[p.id]??0,player.sharedKnowledge?.[p.id]??0,player.tech.galactic_vision?2:0);
  if(game.config.vision) for(const other of game.players) {
    if(other.id!==owner&&ally(owner,other.id)) level=Math.max(level,other.knowledge[p.id]??0,other.tech.galactic_vision?2:0);
  }
  return level;
};
const hasOwnSurvey = (owner,planet) => faction(owner).knowledge[planet.id]>=3;
const canSurveyPlanet=(owner,planet)=>Boolean(planet&&!faction(owner).defeated&&
  (game.config.victory==='domination'?planet.controller!==owner:!hasOwnSurvey(owner,planet)));
const reservedByHuman = planet=>game.players.some(player=>player.human&&hasOwnSurvey(player.id,planet));
function canMinePlanet(owner,planet) {
  return Boolean(planet&&hasOwnSurvey(owner,planet)&&(faction(owner).human||!reservedByHuman(planet)));
}

function visionRadius(entity) {
  const p=faction(entity.owner);
  if(entity.kind==='watch') return WATCH_VISION_UPGRADES.findLast(([key])=>p.tech[key])?.[1]??BUILD.watch.vision;
  return defFor(entity).vision*(legacyGrowthTrait(p,0)?1.1:1)*(entity.boosts&&entity.kind==="frigate"?1.15:1)*(1+.10*(entity.boosts?.sight||0))*(civBonus(p,0)?1.15:1)*(p.tech.sensor?1.25:1)
    *(civBonus(p,3)&&UNIT[entity.kind]?.scan?1.12:1)*(entity.warp==='cruise'?.55:1);
}
function hasGalacticVision(owner) {
  return Boolean(faction(owner)?.tech.galactic_vision||game.config.vision&&game.players.some(p=>
    p.tech.galactic_vision&&ally(owner,p.id)));
}
function discoverPlanets(p,entity,radius,end=null) {
  const reach=radius+MAX_PLANET_RADIUS/2;
  const candidates=end?runtime.staticGrid.box(Math.min(entity.x,end.x)-reach,Math.min(entity.y,end.y)-reach,
    Math.max(entity.x,end.x)+reach,Math.max(entity.y,end.y)+reach):runtime.staticGrid.candidates(entity,reach);
  for(const planet of candidates) {
    if(p.knowledge[planet.id]>=2) continue;
    const distance=(end?distanceToWall(entity,end,planet):dist(entity,planet))-planet.r*.5;
    if(distance>radius) continue;
    const previous=p.knowledge[planet.id];
    const level=distance<radius*.69?2:1;
    if(level!==previous) {
      p.knowledge[planet.id]=level;
      runtime.knowledgeVersion++;
    }
    if(!previous) p.discoveries.push(planet.id);
  }
}

// Keep straight runs compact, but never bridge a turn or a jump in position.
function recordWarpPath(unit,pose) {
  const dx=unit.x-pose.x,dy=unit.y-pose.y;
  if(!dx&&!dy) return;
  const radius=visionRadius(unit),last=pose.segment;
  if(last&&last.version===runtime.visionVersion&&last.owner===unit.owner&&last.radius===radius&&
     last.end.x===pose.x&&last.end.y===pose.y&&
     Math.abs((pose.x-last.x)*dy-(pose.y-last.y)*dx)<1e-5&&
     (pose.x-last.x)*dx+(pose.y-last.y)*dy>=0) {
    last.end.x=unit.x;
    last.end.y=unit.y;
    return;
  }
  const segment={version:runtime.visionVersion,owner:unit.owner,radius,x:pose.x,y:pose.y,end:{x:unit.x,y:unit.y}};
  pose.segment=segment;
  (runtime.warpPaths[unit.owner]??=[]).push(segment);
}

// A passed sector is explored, not currently visible.
function exploreWarpPath(p,start,layers) {
  const {end,radius}=start,n=game.fogCells;
  const left=Math.max(0,Math.floor((Math.min(start.x,end.x)-radius)/FOG_SIZE));
  const right=Math.min(n-1,Math.floor((Math.max(start.x,end.x)+radius)/FOG_SIZE));
  const top=Math.max(0,Math.floor((Math.min(start.y,end.y)-radius)/FOG_SIZE));
  const bottom=Math.min(n-1,Math.floor((Math.max(start.y,end.y)+radius)/FOG_SIZE));
  for(let y=top;y<=bottom;y++) for(let x=left;x<=right;x++) {
    const i=y*n+x;
    if(p.explored[i]) continue;
    const center={x:(x+.5)*FOG_SIZE,y:(y+.5)*FOG_SIZE};
    if(distanceToWall(start,end,center)>radius+FOG_SIZE*.40) continue;
    p.explored[i]=1;
    for(const layer of layers) if(!layer.full) layer.dirty.add(i);
  }
  discoverPlanets(p,start,radius,end);
}
// Do not consume the live segments. A moving ship can still extend one before the next scan.
function flushWarpDiscovery() {
  for(const p of game.players) {
    const paths=runtime.warpPaths[p.id];
    if(!paths?.length) continue;
    const layers=Object.values(runtime.fogRasters||{}).filter(layer=>layer.sources.has(p.id));
    for(const segment of paths) exploreWarpPath(p,segment,layers);
  }
}
// Only the local contact snapshot is replicated. Never expose a hidden ship's route or class.
function updateSensors(p) {
  const t=p.tech,now=game.time;
  if(p.human&&(t.ip02||t.ip04)) {
    const scanned=new Set();
    for(const probe of unitsOf(p.id)) {
      if(!UNIT[probe.kind].scan||!alive(probe)||!shipOperational(probe)) continue;
      if(t.ip02) {
        const radius=visionRadius(probe);
        for(const planet of runtime.staticGrid.candidates(probe,radius+MAX_PLANET_RADIUS)) {
          if(dist(probe,planet)>radius+planet.r*.5) continue;
          (p.predominant??={})[planet.id]=planet.original.indexOf(Math.max(...planet.original));
        }
      }
      if(!t.ip04) continue;
      for(const base of runtime.dynamicGrid.candidates(probe,260)) {
        if(base.kind!=='base'||!alive(base)||base.build<1||!opposed(p.id,base.owner)||
          scanned.has(base.id)||dist(probe,base)>260) continue;
        scanned.add(base.id);
        const enemy=faction(base.owner);
        const readings=p.baseReadings??={};
        const reading=readings[base.id]??={seconds:0};
        const gap=now-(reading.last??now);
        if(gap>(t.ip03?120:1)) reading.seconds=0;
        else if(gap<=1) reading.seconds+=gap;
        reading.last=now;
        if(reading.seconds>=5&&reading.stage!==enemy.stage) {
          reading.stage=enemy.stage;
          notifyPlayer(p.id,'Estação escaneada · '+enemy.name+' · Estágio '+enemy.stage,'survey');
        }
      }
    }
  }
  if(!p.human||!t.pv02&&!t.pv04&&!t.pv05) return;
  const tracks=runtime.tracks??=new Map();
  const contacts=tracks.get(p.id)||new Map();
  tracks.set(p.id,contacts);
  const markers=new Map();
  for(const watch of buildingsOf(p.id)) {
    if(watch.kind!=='watch'||!alive(watch)||watch.build<1) continue;
    const radius=visionRadius(watch);
    for(const ship of runtime.dynamicGrid.candidates(watch,radius*1.25)) {
      if(ship.structure||!alive(ship)||!opposed(p.id,ship.owner)||!canDetectEntity(p.id,ship)) continue;
      const gap=dist(watch,ship);
      if(gap>radius&&(!t.pv02||ship.warp!=='cruise'||gap>radius*1.25)) continue;
      const warp=gap>radius;
      const closing=ship.travelSpeed*Math.cos(ship.angle-Math.atan2(watch.y-ship.y,watch.x-ship.x));
      const eta=t.pv05&&closing>10?Math.ceil(gap/closing):0;
      const point={x:ship.x,y:ship.y,warp,eta};
      if(t.pv04) contacts.set(ship.id,{x:ship.x,y:ship.y,until:now+10,seen:now});
      if(warp||eta) markers.set(Math.floor(ship.x/180)+','+Math.floor(ship.y/180),point);
    }
  }
  for(const [id,point] of contacts) {
    if(point.until<=now) {contacts.delete(id);continue;}
    if(point.seen!==now&&(!alive(at(id))||!visibleEntity(p.id,at(id))))
      markers.set(Math.floor(point.x/180)+','+Math.floor(point.y/180),point);
  }
  p.radar=[...markers.values()];
}
function detectsCloak(owner,target) {
  const t=faction(owner).tech;
  if(!t.pv03&&!t.pt04) return false;
  for(const site of buildingsOf(owner)) {
    if(site.build<1||!alive(site)) continue;
    if(t.pv03&&site.kind==='watch'&&dist(site,target)<=visionRadius(site)*.4) return true;
    if(t.pt04&&site.kind==='wallgate'&&game.time%10<3&&dist(site,target)<=100) return true;
  }
  return false;
}

function updateVision() {
  runtime.visionVersion++;
  const reveal=game.config.victory==='growth'?growthReveal():null;
  const wave=reveal?.wave?sectorSweep():null;
  if(wave) {
    if(runtime.sweepStart!==wave.start) {
      runtime.sweepStart=wave.start;
      runtime.sweepWorlds=game.planets.filter(w=>Math.abs(w.x-wave.x)<=wave.half&&Math.abs(w.y-wave.y)<=wave.half);
    }
    runtime.sweepWorlds=runtime.sweepWorlds.filter(w=>{
      if(!sweptPoint(wave,w.x,w.y)) return true;
      for(const p of game.players) if(p.knowledge[w.id]<2) {p.knowledge[w.id]=2;runtime.knowledgeVersion++;}
      return false;
    });
  }
  const cells=game.fogCells;
  for(const p of game.players) {
    const visible=runtime.fog.get(p.id);
    const footprints=runtime.footprints??=new Map();
    const previous=footprints.get(p.id);
    const layers=Object.values(runtime.fogRasters??{}).filter(layer=>layer.sources.has(p.id));
    if(p.tech.galactic_vision) {
      runtime.warpPaths[p.id]=undefined;
      if(previous===null) continue;
      footprints.set(p.id,null);
      for(const layer of layers) layer.full=true;
      visible.fill(1);
      p.explored.fill(1);
      continue;
    }
    const paths=runtime.warpPaths[p.id];
    if(paths) {
      for(const path of paths) exploreWarpPath(p,path,layers);
      paths.length=0;
    }
    if(previous) {
      for(const i of previous) visible[i]=0;
    } else {
      visible.fill(0);
      for(const layer of layers) layer.full=true;
    }
    const current=[];
    const contacts=p.human&&game.time>1&&p.contacts.length<game.players.length-1?new Map():null;
    footprints.set(p.id,current);
    for(const entity of [...unitsOf(p.id),...buildingsOf(p.id)]) {
      if(!alive(entity)||(entity.structure?entity.build<1:!shipOperational(entity))) continue;
      const radius=visionRadius(entity);
      const left=clamp(Math.floor((entity.x-radius)/FOG_SIZE),0,cells-1);
      const right=clamp(Math.floor((entity.x+radius)/FOG_SIZE),0,cells-1);
      const top=clamp(Math.floor((entity.y-radius)/FOG_SIZE),0,cells-1);
      const bottom=clamp(Math.floor((entity.y+radius)/FOG_SIZE),0,cells-1);
      const reachSquared=(radius+FOG_SIZE*.40)**2;
      for(let y=top;y<=bottom;y++) for(let x=left;x<=right;x++) {
        const index=y*cells+x;
        if(visible[index]) continue;
        const dx=(x+.5)*FOG_SIZE-entity.x,dy=(y+.5)*FOG_SIZE-entity.y;
        if(dx*dx+dy*dy>reachSquared) continue;
        current.push(index);
        visible[index]=1;
        p.explored[y*cells+x]=1;
      }
      discoverPlanets(p,entity,radius);
      if(contacts) {
        const nearby=runtime.dynamicGrid.candidates(entity,radius);
        if(!contacts.has(nearby)) contacts.set(nearby,nearby.filter(other=>other.owner!==p.id&&!p.contacts.includes(other.owner)));
        for(const other of contacts.get(nearby)) {
          if(other.owner===p.id||p.contacts.includes(other.owner)||!alive(other)||dist(entity,other)>radius*.9) continue;
          if(!canDetectEntity(p.id,other)) continue;
          p.contacts.push(other.owner);
          notifyPlayer(p.id,'Primeiro contato com '+faction(other.owner).name+' · '+CIVS[faction(other.owner).civ].name,'contact');
        }
      }
    }
    if(reveal) {
      for(const i of previous||[]) if(reveal.mask[i]) visible[i]=1;
      if(reveal.changed) {
        for(let i=0;i<visible.length;i++) if(reveal.mask[i]) visible[i]=p.explored[i]=1;
        for(const w of game.planets) if(p.knowledge[w.id]<2&&reveal.includes(w.x,w.y)) {
          p.knowledge[w.id]=2;
          runtime.knowledgeVersion++;
        }
        for(const layer of layers) layer.full=true;
      }
    }
    // Each canvas may skip multiple simulation updates.
    for(const layer of layers) {
      if(layer.full) continue;
      for(const i of previous) layer.dirty.add(i);
      for(const i of current) layer.dirty.add(i);
    }
  }
  for(const p of game.players) if(!p.defeated) updateSensors(p);
  updateRememberedBuildings();
}
function updateRememberedBuildings() {
  if(game.config.visibility==='full') return;
  for(const player of game.players) {
    if(!player.human||player.defeated) continue;
    if(hasGalacticVision(player.id)) {player.rememberedBuildings=[];continue;}
    const records=new Map((player.rememberedBuildings??[]).filter(building=>
      fogAt(player.id,building.x,building.y)!==2).map(building=>[building.id,building]));
    for(const building of game.buildings) {
      if(!alive(building)||!visibleEntity(player.id,building)) continue;
      records.delete(building.id);
      if(building.owner===player.id) continue;
      const {id,owner,kind,x,y,r,build}=building;
      records.set(id,{id,owner,kind,x,y,r,build});
    }
    player.rememberedBuildings=[...records.values()];
  }
}
function fogAt(owner,x,y) {
  if(game.config.growthSectors) {
    const wave=sectorSweep();
    if(wave&&sweptPoint(wave,x,y)) return 2;
  }
  if(game.config.visibility==='full'||faction(owner)?.tech.galactic_vision) return 2;
  const i=clamp(Math.floor(y/FOG_SIZE),0,game.fogCells-1)*game.fogCells+clamp(Math.floor(x/FOG_SIZE),0,game.fogCells-1);
  return fogCell(owner,i);
}
function fogCell(owner,i) {
  let level=runtime.fog.get(owner)[i]?2:faction(owner).explored[i];
  if(level<2&&game.config.vision) for(const other of game.players) {
    if(other.id===owner||!ally(owner,other.id)) continue;
    if(runtime.fog.get(other.id)[i]) return 2;
    level=Math.max(level,other.explored[i]);
  }
  return level;
}
const canDetectEntity=(owner,target)=>!concealedFrom(owner,target)&&(!target.cloak||ally(owner,target.owner)||detectsCloak(owner,target));
function visibleEntity(owner,target) {
  return target.owner===owner||(game.config.vision&&ally(owner,target.owner))||
    (canDetectEntity(owner,target)&&fogAt(owner,target.x,target.y)===2);
}
function attackAssignments(owner) {
  const targets=new Map();
  function add(order,key) {
    if(order?.type!=='attack') return;
    const target=at(order.target);
    if(!alive(target)||target.meteor||!opposed(owner,target.owner)||!canDetectEntity(owner,target)) return;
    if(!targets.has(target.id)) targets.set(target.id,{active:0,queued:0});
    targets.get(target.id)[key]++;
  }
  const fleet=runtime.nextIndex>0?unitsOf(owner):game.units;
  for(const ship of fleet) {
    if(!alive(ship)||ship.owner!==owner) continue;
    add(ship.current,'active');
    for(const order of ship.queue) add(order,'queued');
  }
  return targets;
}

const LOG_LIMIT=500;
function appendLog(entry) {
  game.logs.push(entry);
  if(game.logs.length>LOG_LIMIT) game.logs.splice(0,game.logs.length-LOG_LIMIT);
  if(typeof refreshLossHistory==='function') refreshLossHistory();
}
function notifyPlayer(owner,message,type='info',sound=type,group) {
  if(!faction(owner)?.human) return;
  if(typeof recordLanNotice==='function') {recordLanNotice(owner,message,type,sound,null,group);return;}
  appendLog({time:game.time,message,type,group});
  if(typeof toast==='function') toast(message,type);
  if(typeof playSound==='function'&&sound!=='attack'&&sound!=='meteor') playSound(sound);
}

function planetDepletion(planet) {
  if(!planet.reserves.some(amount=>amount>0)) return 'Reservas esgotadas';
  return planet.original[1]>0&&planet.reserves[1]===0?'Suprimentos esgotados':'';
}

function nearNavigationBodies(point,radius) {
  return runtime.staticGrid.candidates(point,Math.max(radius,MAX_PLANET_RADIUS+85))
    .concat(game.stars.filter(star=>Math.abs(star.x-point.x)<=radius&&Math.abs(star.y-point.y)<=radius));
}
function blockingBody(from,to,clearance=18,structures=[]) {
  const dx=to.x-from.x, dy=to.y-from.y;
  const length2=dx*dx+dy*dy;
  if(length2<1) return null;
  if(length2>4096*4096&&game.size>=262144) {
    // Walk strips along the dominant axis. Each planet is tested at most
    // once per leg, even for diagonal crossings of the largest maps.
    const grid=runtime.staticGrid;
    if(!grid.coarse) {
      grid.coarse=new Sectors(4096);
      for(const cell of grid.cells.values()) for(const body of cell) grid.coarse.add(body);
    }
    const coarse=grid.coarse,step=coarse.step;
    let hit=null,limit=Infinity;
    function test(body) {
      if(body.integrity===0) return;
      const x=body.x-from.x,y=body.y-from.y;
      const t=(x*dx+y*dy)/length2;
      if(t<.001||t>.999||t>=limit) return;
      if((x-dx*t)**2+(y-dy*t)**2<(body.r+clearance)**2) {
        limit=t;
        hit=body;
      }
    }
    for(const star of game.stars) test(star);
    for(const structure of structures) test(structure);
    const horizontal=Math.abs(dx)>=Math.abs(dy);
    const a=horizontal?from.x:from.y,b=horizontal?from.y:from.x;
    const da=horizontal?dx:dy,db=horizontal?dy:dx;
    const margin=MAX_PLANET_RADIUS+clearance;
    const sign=Math.sign(da),end=Math.floor((a+da+sign*margin)/step);
    for(let i=Math.floor((a-sign*margin)/step);i!==end+sign;i+=sign) {
      const t0=((sign>0?i:i+1)*step-a-sign*margin)/da;
      if(t0>limit) break;
      const t1=t0+(step+2*margin)/Math.abs(da);
      const y0=b+db*Math.max(0,t0),y1=b+db*Math.min(1,t1);
      const last=Math.floor((Math.max(y0,y1)+margin)/step);
      for(let j=Math.floor((Math.min(y0,y1)-margin)/step);j<=last;j++) {
        const cell=coarse.cells.get(horizontal?coarse.key(i,j):coarse.key(j,i));
        if(cell) for(const body of cell) test(body);
      }
    }
    return hit;
  }
  const steps=Math.max(1,Math.ceil(Math.sqrt(length2)/455));
  const checked=new Set();
  let closest=null, first=Infinity;
  for(let i=0;i<=steps;i++) {
    const sample={x:from.x+dx*i/steps,y:from.y+dy*i/steps};
    const search=278+clearance;
    const bodies=nearNavigationBodies(sample,search);
    for(const structure of structures) {
      if(Math.abs(structure.x-sample.x)<=search&&Math.abs(structure.y-sample.y)<=search) bodies.push(structure);
    }
    for(const p of bodies) {
      if(p.integrity===0||checked.has(p.id)) continue;
      checked.add(p.id);
      const t=clamp(((p.x-from.x)*dx+(p.y-from.y)*dy)/length2,0,1);
      if(t>=first || t<.001 || t>.999) continue;
      if(Math.hypot(from.x+t*dx-p.x,from.y+t*dy-p.y)<p.r+clearance) {
        closest=p;
        first=t;
      }
    }
    if(closest&&first<(i-.6)/steps) break;
  }
  return closest;
}
function navigablePoint(x,y) {
  const point={x:clamp(x,12,game.size-12),y:clamp(y,12,game.size-12)};
  for(const p of nearNavigationBodies(point,180)) {
    if(p.integrity===0||dist(point,p)>p.r+21) continue;
    const angle=Math.atan2(point.y-p.y,point.x-p.x);
    point.x=clamp(p.x+Math.cos(angle)*(p.r+35),12,game.size-12);
    point.y=clamp(p.y+Math.sin(angle)*(p.r+35),12,game.size-12);
  }
  return game.arena?arenaProject(game.arena,point):point;
}
function routePath(from,to,clearance=18,structures=[]) {
  const path=[];
  let start=from;
  for(let i=0;i<12;i++) {
    const obstacle=blockingBody(start,to,clearance,structures);
    if(!obstacle) break;
    const direction=Math.atan2(to.y-start.y,to.x-start.x);
    const radius=obstacle.r+clearance+42;
    const options=[1,-1].map(side=>{
      const points=[-.65,.65].map(offset=>navigablePoint(
        obstacle.x+radius*(Math.cos(direction)*offset-Math.sin(direction)*side),
        obstacle.y+radius*(Math.sin(direction)*offset+Math.cos(direction)*side)
      ));
      const extra=(blockingBody(start,points[0],clearance,structures)?220:0)+(blockingBody(points[1],to,clearance,structures)?90:0);
      return {points,cost:dist(start,points[0])+dist(points[1],to)+extra};
    }).sort((a,b)=>a.cost-b.cost);
    path.push(...options[0].points);
    start=options[0].points[1];
  }
  path.push(to);
  return path;
}
function pathDistance(from,to) {
  let length=0;
  for(const point of routePath(from,to)) {
    length+=dist(from,point);
    from=point;
  }
  return length;
}
function unitSpeed(unit) {
  const factionData=faction(unit.owner);
  const def=UNIT[unit.kind];
  const t=factionData.tech;
  const bonus=def.attack&&t.bm03?1.08:unit.kind==='worker'&&unit.cargo>0&&t.pe03?1.12:
    unit.current?.latched&&def.tug&&t.po01?1.15:1;
  return def.speed*(unit.boosts?(1+.005*(factionData.growthLevel-1)+.15*(unit.boosts.drive||0))*(game.time-unit.lastFire<1?.9:1):1)*bonus*(unit.thermalUntil>game.time?.92:1)*(factionData.tech.engine?1.23:1)*(civBonus(factionData,2)&&isHeavyShip(def)?.86:1);
}
function warpPreparation(tech,formation=false) {
  const seconds=formation?(tech.warp_network?.15:.22):(tech.warp_network?.48:.7);
  return seconds*(tech.ip05?.8:1);
}
function warpCapacity(unit) {
  if(game.config.victory==='growth') return warpSpeedForFactor(clamp(unit.boosts?.warp||0,0,GROWTH_RANKS));
  const {tech}=faction(unit.owner),def=UNIT[unit.kind];
  if(def.tug) {
    const towing=unit.current?.type==='tow'&&unit.current.latched;
    return Math.floor(MAX_WARP_SPEED*(tech.tug_warp&&!towing?.2:.1));
  }
  if(tech.combat_warp&&def.attack&&def.index>=3&&def.index<=7) return warpSpeedForFactor(Math.round(warpFactor(def.warpSpeed))+2);
  return def.warpSpeed??0;
}
function warpSpeed(unit) {
  const capacity=warpCapacity(unit);
  return Number.isFinite(unit.warpPreference)?Math.min(capacity,warpSpeedForFactor(clamp(unit.warpPreference,1,10))):capacity;
}
function warpUnlocked(owner) {
  if(game.config.victory==='growth') return (faction(owner).attributes.warp||0)>0;
  const {stage,tech}=faction(owner);
  return stage>=2&&Boolean(tech.warp);
}
const canWarp = unit => Boolean(UNIT[unit.kind]?.warpSpeed&&
  (unit.kind==='mothership'?game.config.victory==='sudden':warpUnlocked(unit.owner)));
const autoWarpReady=unit=>unit.autoWarp&&canWarp(unit)&&
  (game.config.victory!=='growth'||warpSpeed(unit)>unitSpeed(unit));
const warpFactor = speed => clamp(10*speed/MAX_WARP_SPEED,0,10);
function warpCrystalRate(speed,player) {
  if(game?.config?.victory==='growth') return 0;
  const factor=warpFactor(speed);
  return factor*(.30+.02*Math.max(0,factor-1))*(player.tech.warp_efficiency ? .5 : 1);
}
const turnDelta = (from,to) => Math.atan2(Math.sin(to-from),Math.cos(to-from));
function navigate(unit,goal,dt,stop=6,formation=null) {
  if(goal===unit.current&&runtime.deferredRoutes?.has(unit)) {
    unit.travelSpeed=0;
    return false;
  }
  const destination=navigablePoint(goal.x,goal.y);
  const player=faction(unit.owner);
  const links=wallLinks();
  const wallVersion=runtime.wallNetwork.revision;
  const gateAccess=links.some(link=>link.gate)?game.players.filter(other=>ally(unit.owner,other.id)).map(other=>other.id).join(','):'';
  const needed=!unit.nav||dist(unit.nav.destination,destination)>28||
    unit.nav.wallVersion!==wallVersion||unit.nav.gateAccess!==gateAccess;
  if(needed) {
    let from=unit;
    const cached=runtime.preparedRoutes?.get(unit);
    const valid=cached&&cached.x===unit.x&&cached.y===unit.y&&
      cached.to.x===destination.x&&cached.to.y===destination.y;
    if(cached) runtime.preparedRoutes.delete(unit);
    // Wall access is dynamic and always evaluated on the simulation thread.
    let legs;
    if(game.arena) {
      let p=unit;
      legs=arenaRoute(unit,destination).flatMap(q=>{
        const detour=routePath(p,q);
        let cursor=p;
        const clear=detour.every(t=>{const ok=arenaClear(game.arena,cursor,t);cursor=t;return ok;});
        p=q;
        return clear?detour:[q];
      });
    } else legs=valid?cached.path:routePath(unit,destination);
    const path=legs.flatMap(point=>{
      const leg=routeAroundWalls(unit,from,point);
      from=point;
      return leg;
    });
    unit.nav={destination,path,index:0,wallVersion,gateAccess};
  }
  const nav=unit.nav;
  let target=nav.path[nav.index]||destination;
  let distance=dist(unit,target);
  while(nav.index<nav.path.length-1&&distance<=13&&arenaClear(game.arena,unit,nav.path[nav.index+1])&&firstWallHit(unit,unit,nav.path[nav.index+1])===1) {
    target=nav.path[++nav.index];
    distance=dist(unit,target);
  }
  const last=nav.index>=nav.path.length-1;
  const remaining=dist(unit,destination);
  if(last&&distance<=stop) {
    unit.travelSpeed=0;
    if(unit.warp==='decel') return false;
    cancelWarp(unit);
    unit.nav=null;
    return true;
  }
  if(distance===0) {
    unit.travelSpeed=0;
    return false;
  }
  const {tech}=player;
  if(!formation&&unit.warp==='idle'&&autoWarpReady(unit)&&remaining>920&&game.time>=unit.warpReady&&
    player.bank[2]>=warpCrystalRate(warpSpeed(unit),player)*dt) {
    unit.warp='charge';
    unit.warpTime=warpPreparation(tech);
  }
  if(!formation&&unit.warp==='cruise'&&remaining<330) {
    unit.warp='decel';
    unit.warpTime=.58;
  }
  const speedFactor=stellarSpeedFactor(unit);
  const normal=formation?.impulse??unitSpeed(unit)*speedFactor;
  const maneuver=tech.fleet_maneuvers?1.22:1;
  const turning=turnDelta(unit.angle,Math.atan2(target.y-unit.y,target.x-unit.x));
  if(UNIT[unit.kind].tug&&Math.abs(turning)>5.7*maneuver*dt+.08) {
    unit.angle+=Math.sign(turning)*5.7*maneuver*dt;
    unit.travelSpeed=0;
    return false;
  }
  const multiplier={idle:1,charge:.37,cruise:1,decel:1.7}[unit.warp];
  const isWarp=unit.warp==='cruise';
  const warpLimit=isWarp||unit.warp==='decel'?formation?.warpLimit??warpSpeed(unit)*speedFactor:0;
  const trailingGap=formation?.rear===undefined?0:formation.rear-remaining;
  const spacing=formation?.span&&unit.warp==='idle'?clamp(1-(trailingGap-formation.span)/formation.span,0,1):1;
  const speedLimit=isWarp?warpLimit:normal*multiplier*spacing;
  const gap=distance-(last?stop*.56:0);
  const brake=normal*7*maneuver;
  const speedGoal=last&&!isWarp?Math.min(speedLimit,Math.sqrt(2*brake*gap)):speedLimit;
  const turnFactor=isWarp?1:1-.55*Math.abs(turning)/Math.PI;
  const acceleration=(isWarp?warpLimit*3.3:normal*5.8)*maneuver;
  const slowDown=unit.warp==='decel'?warpLimit*3.5:brake;
  const previous=isWarp&&formation?formation.travelSpeed:unit.travelSpeed||0;
  unit.travelSpeed=previous+clamp(speedGoal*turnFactor-previous,-slowDown*dt,acceleration*dt);
  if(isWarp) {
    const fuel=warpCrystalRate(unit.travelSpeed,player)*dt;
    if(player.bank[2]<fuel) {
      cancelWarp(unit);
      unit.travelSpeed=0;
      return false;
    }
    player.bank[2]-=fuel;
  }
  const step=Math.min(gap,unit.travelSpeed*dt);
  unit.angle+=clamp(turning,-5.7*maneuver*dt,5.7*maneuver*dt);
  unit.x+=(target.x-unit.x)*step/distance;
  unit.y+=(target.y-unit.y)*step/distance;
  return false;
}
function cancelWarp(unit) {
  if(unit.warp!=='idle') unit.warpReady=game.time+1.9;
  unit.warp='idle';
  unit.warpTime=0;
}
function updateWarp(unit,dt) {
  if(unit.warp!=='idle'&&!canWarp(unit)) {
    cancelWarp(unit);
    unit.travelSpeed=0;
  }
  if(unit.warp!=='charge'&&unit.warp!=='decel') return;
  unit.warpTime-=dt;
  if(unit.warpTime<=0) {
    if(unit.warp==='charge') unit.warp='cruise';
    else cancelWarp(unit);
  }
}

function formationPathClear(ship,to,walls) {
  if(!arenaClear(game.arena,ship,to)) return false;
  if(to.x<11.99||to.x>game.size-11.99||to.y<11.99||to.y>game.size-11.99||firstWallHit(ship,ship,to,walls)<1) return false;
  const clearance=18;
  return !nearNavigationBodies(ship,dist(ship,to)+278+clearance).some(body=>{
    const radius=body.r+clearance;
    // Allow a ship already inside the clearance margin to depart it.
    if(dist(ship,body)<radius&&dist(to,body)>dist(ship,body)) return false;
    return collisionTime(ship,to,body,body,radius)!==null;
  });
}

function planCombatFormation(ships,dt) {
  const pilot=ships[0],player=faction(pilot.owner);
  const impulse=Math.min(...ships.map(ship=>unitSpeed(ship)*stellarSpeedFactor(ship)));
  const engaged=ships.some(ship=>ship.current.type==='attackMove'&&!ship.cloak&&ship.warp==='idle'&&
    acquire(ship,combatRange(ship)+115));
  const solo={impulse,warpLimit:0};
  const leaveWarp=ship=>{
    if(ship.warp!=='idle') ship.travelSpeed=Math.min(impulse,ship.travelSpeed||0);
    cancelWarp(ship);
  };
  if(engaged||game.arena&&ships.some(ship=>!arenaClear(game.arena,ship,ship.current))) {
    for(const ship of ships) leaveWarp(ship);
    return solo;
  }
  const remaining=fleetCenter(ships.map(ship=>({x:ship.current.x-ship.x,y:ship.current.y-ship.y})));
  const distance=Math.hypot(remaining.x,remaining.y);
  const positions=new Map(ships.map(ship=>[ship.id,{x:ship.current.x-remaining.x,y:ship.current.y-remaining.y}]));
  const assembled=ships.every(ship=>dist(ship,positions.get(ship.id))<=4);
  const ready=ships.every(ship=>autoWarpReady(ship));
  const warpLimit=ready?Math.min(...ships.map(ship=>warpSpeed(ship)*stellarSpeedFactor(ship))):0;
  const mayWarp=!pilot.current.formationAlign&&ready&&player.bank[2]>=warpCrystalRate(warpLimit,player)*dt*ships.length;
  let phase=mayWarp&&ships.every(ship=>ship.warp===pilot.warp)?pilot.warp:'idle';
  let left=phase==='idle'?0:pilot.warpTime;
  if(phase==='charge'||phase==='decel') {
    left=Math.max(0,left-dt);
    if(left===0) phase=phase==='charge'?'cruise':'idle';
  }
  if(phase==='cruise'&&distance<330) {phase='decel';left=.58;}
  if(phase==='idle'&&mayWarp&&distance>920&&ships.every(ship=>game.time>=ship.warpReady)) {
    phase='charge';
    left=warpPreparation(player.tech,true);
  }
  const maneuver=player.tech.fleet_maneuvers?1.22:1;
  const previous=Math.min(!mayWarp&&pilot.warp!=='idle'?impulse:Infinity,...ships.map(ship=>ship.travelSpeed||0));
  const pace=assembled?1:.72;
  const speedGoal=pace*(phase==='cruise'?warpLimit:phase==='charge'?impulse*.37:
    Math.min(impulse,Math.sqrt(14*impulse*maneuver*distance)));
  const acceleration=(phase==='cruise'?warpLimit*3.3:impulse*5.8)*maneuver;
  const brake=phase==='decel'?warpLimit*3.5:impulse*7*maneuver;
  const adjustedSpeed=previous+clamp(speedGoal-previous,-brake*dt,acceleration*dt);
  const speed=phase==='cruise'&&!assembled?Math.min(adjustedSpeed,warpLimit*.75):adjustedSpeed;
  const fraction=distance?Math.min(1,speed*dt/distance):1;
  const x=remaining.x*fraction,y=remaining.y*fraction;
  const correction=(phase==='cruise'?warpLimit*.25:impulse*.55)*dt;
  const walls=wallSegments();
  let settled=true;
  for(const ship of ships) {
    const slot=positions.get(ship.id);
    const error=dist(ship,slot);
    const adjustment=error<=correction?1:correction/error;
    settled&&=adjustment===1;
    const next={x:ship.x+x+(slot.x-ship.x)*adjustment,y:ship.y+y+(slot.y-ship.y)*adjustment};
    // Use normal navigation where the actual next step cannot fit in formation.
    if(!formationPathClear(ship,next,walls)) return null;
    positions.set(ship.id,next);
  }
  if(phase==='cruise') player.bank[2]-=warpCrystalRate(speed,player)*dt*ships.length;
  return {positions,translation:{x,y,phase,left,speed,angle:Math.atan2(y,x),finished:fraction===1&&settled}};
}

function flyInFormation(unit,flight,dt) {
  const position=flight.positions.get(unit.id);
  const {x,y,phase,left,speed,angle,finished}=flight.translation;
  if(phase==='idle') cancelWarp(unit);
  else {unit.warp=phase;unit.warpTime=left;}
  unit.x=position.x;
  unit.y=position.y;
  unit.travelSpeed=speed;
  if(Math.hypot(x,y)>.01) unit.angle+=clamp(turnDelta(unit.angle,angle),-5.7*dt,5.7*dt);
  unit.nav=null;
  return finished;
}

function updateFlightFormations(dt) {
  const groups=new Map();
  for(const unit of game.units) {
    const id=unit.current?.formation;
    if(id===undefined||unit.formUntil>game.time||unit.snaredUntil>game.time||!alive(unit)||!shipOperational(unit)) continue;
    if(!groups.has(id)) groups.set(id,[]);
    groups.get(id).push(unit);
  }
  if(!groups.size) return groups;
  const waiting=new Set();
  for(const unit of game.units) {
    if(!alive(unit)||!shipOperational(unit)||!['move','attackMove'].includes(unit.current?.type)) continue;
    for(const order of unit.queue) {
      if(!['move','attackMove'].includes(order.type)) break;
      if(groups.has(order.formation)) waiting.add(order.formation);
    }
  }
  const flights=new Map();
  for(const [id,ships] of groups) {
    const pending=waiting.has(id);
    if(ships.length===1&&!pending) continue;
    // Only synchronize jumps when the selected cruise speeds match.
    if(!pending&&ships.some(ship=>warpSpeed(ship)!==warpSpeed(ships[0]))&&
      ships.some(ship=>ship.warp!=='idle'||dist(ship,ship.current)>920&&autoWarpReady(ship))) continue;
    if(ships[0].current.formationStyle) {
      if(pending) {
        for(const ship of ships) cancelWarp(ship);
        flights.set(id,{pending});
      } else {
        const flight=planCombatFormation(ships,dt);
        if(flight) flights.set(id,flight);
      }
      continue;
    }
    const distances=ships.map(ship=>dist(ship,ship.current));
    const front=Math.min(...distances),rear=Math.max(...distances);
    const span=140+28*Math.sqrt(ships.length);
    const center=fleetCenter(ships);
    const compact=ships.every(ship=>dist(ship,center)<=span);
    const mayWarp=ships.every(ship=>autoWarpReady(ship));
    const warpLimit=mayWarp?Math.min(...ships.map(ship=>warpSpeed(ship)*stellarSpeedFactor(ship))):0;
    // Ships that cannot make the same jump continue under their individual orders.
    if(!pending&&!compact) continue;
    const impulse=Math.min(...ships.map(ship=>unitSpeed(ship)*stellarSpeedFactor(ship)));
    const owner=faction(ships[0].owner);
    if(!pending&&(!mayWarp||owner.bank[2]<warpCrystalRate(warpLimit,owner)*dt*ships.length)) continue;
    const cruising=ships.every(ship=>ship.warp==='cruise');
    const braking=ships.every(ship=>ship.warp==='decel');
    const charging=ships.every(ship=>ship.warp==='charge');
    if(!pending&&front<=920&&rear>920&&ships.every(ship=>ship.warp==='idle')) continue;
    const obstructed=ships.some(ship=>ship.current.type==='attackMove'&&!ship.cloak&&ship.warp==='idle'&&
      UNIT[ship.kind].attack&&acquire(ship,combatRange(ship)+115));
    if(pending||obstructed) for(const ship of ships) cancelWarp(ship);
    else if(cruising&&front<330) {
      for(const ship of ships) {ship.warp='decel';ship.warpTime=.58;}
    } else if(!cruising&&!braking&&!charging&&front>920&&ships.every(ship=>game.time>=ship.warpReady)) {
      const duration=warpPreparation(faction(ships[0].owner).tech);
      for(const ship of ships) {ship.warp='charge';ship.warpTime=duration;}
    } else if(!cruising&&!braking&&!charging) {
      for(const ship of ships) cancelWarp(ship);
    }
    flights.set(id,{pending,span,rear,impulse,
      warpLimit,
      travelSpeed:Math.min(...ships.map(ship=>ship.travelSpeed||0))});
  }
  return flights;
}

function population(owner) {
  if(runtime.nextIndex>0) return unitsOf(owner).length;
  return game.units.filter(unit=>unit.owner===owner&&alive(unit)).length;
}
const PLANET_ORBIT_ORDERS = {orbit:'gather',scan:'scan',patrol:'patrol'};
function shipUpkeep(unit) {
  if(unit.boosts) return 0;
  if(unit.structure) return unit.kind==='laserTower'&&unit.build>=1?(faction(unit.owner).tech.tl01?12:BUILD.laserTower.upkeep):0;
  const tech=faction(unit.owner).tech;
  const upkeep=UNIT[unit.kind].upkeep*(UNIT[unit.kind].attack?(tech.cb01?.95:1):(tech.ec04?.9:1));
  if(unit.warp==='cruise') return upkeep*WARP_UPKEEP_MULTIPLIER;
  if(!tech.orbital_logistics) return upkeep;
  const order=unit.current;
  const inPlanetOrbit=order&&order.type===PLANET_ORBIT_ORDERS[unit.mode]&&planetAt(order.planet);
  const probeOrbitingFacility=UNIT[unit.kind].scan&&unit.mode==='patrol'&&order?.type==='patrol'&&
    order.planet===undefined&&canOrbit(unit,orbitalBody(order));
  return inPlanetOrbit||probeOrbitingFacility?upkeep*.5:upkeep;
}
function watchUpkeep(building) {
  if(building.kind!=='watch'||building.build<1) return 0;
  const {tech}=faction(building.owner);
  const rate=tech.pv01?32:BUILD.watch.upkeep;
  if(!building.watchOrbit) return rate;
  return rate*(tech.watch_orbit_3?.5:tech.watch_orbit?.75:1);
}
const fleetUpkeep = owner => runtime.fleetUpkeep.get(owner)||0;
function countFleetUpkeep() {
  runtime.fleetUpkeep.clear();
  for(const unit of game.units) {
    if(alive(unit)) runtime.fleetUpkeep.set(unit.owner,fleetUpkeep(unit.owner)+shipUpkeep(unit));
  }
  for(const building of game.buildings) {
    if(alive(building)&&BUILD[building.kind].upkeep) {
      const rate=building.kind==='watch'?watchUpkeep(building):shipUpkeep(building);
      runtime.fleetUpkeep.set(building.owner,fleetUpkeep(building.owner)+rate);
    }
  }
}
const criticalResources=player=>[1,2].filter(index=>player.bank[index]<=0);
const exhaustedResources=indices=>indices.map(index=>RES[index].short.toLowerCase()).join(' e ');
function chargeFleetUpkeep(dt) {
  if(game.config.victory==='growth') return;
  countFleetUpkeep();
  for(const player of game.players) {
    const required=fleetUpkeep(player.id)*dt/60;
    const stock=player.bank[1];
    const coverage=required>0&&stock<required?Math.max(0,stock/required):1;
    if(coverage<1&&player.tech.cb02&&!(player.reserveReady>game.time)) {
      player.reserveUntil=game.time+20;
      player.reserveReady=game.time+300;
      notifyPlayer(player.id,'Reservas emergenciais · 20 s de autonomia.');
    }
    player.supplyCoverage=player.reserveUntil>game.time?1:coverage;
    player.bank[1]=Math.max(0,stock-required);
    if(!player.human||player.defeated) continue;
    const empty=criticalResources(player);
    const newlyEmpty=empty.filter(index=>!player.emptyResources?.includes(index));
    if(newlyEmpty.length) notifyPlayer(player.id,'Alerta azul · '+exhaustedResources(newlyEmpty)+' esgotados.','shortage');
    player.emptyResources=empty;
  }
}
function queuedPopulation(owner) {
  const structures=runtime.nextIndex>0?buildingsOf(owner):game.buildings;
  return sum(structures.filter(building=>building.owner===owner&&alive(building))
    .map(building=>building.queue.filter(task=>task.type==='unit').length));
}
const hangarSlots=p=>HANGAR_CAPACITY+(p.tech.ha02?2:p.tech.ha01?1:0);
function populationCapacity(owner) {
  if(game.config.noHangars) return game.config.pop;
  const structures=runtime.nextIndex>0?buildingsOf(owner):game.buildings;
  let capacity=STARTING_CAPACITY;
  for(const building of structures) {
    if(building.owner===owner&&alive(building)&&building.build>=1) capacity+=building.kind==='hangar'?hangarSlots(faction(owner)):BUILD[building.kind].capacity||0;
  }
  return Math.min(game.config.pop,capacity);
}
const populationCommitted = owner => population(owner)+queuedPopulation(owner);
function costFor(player,type,key) {
  if(type==='unit') {
    const def=UNIT[key];
    const heavy=isHeavyShip(def);
    return def.cost.map((value,index)=>Math.round(value*(key==="worker"&&player.tech.ec01?.92:def.attack&&index===0&&player.tech.bm01?.95:1)*(player.civ===2&&heavy?1.2:1)*(player.civ===3&&heavy&&index===2?1.3:1)));
  }
  if(type==='build') return key==='base'&&player.tech.ec03?BUILD.base.cost.map(v=>Math.round(v*.85)):BUILD[key].cost;
  const cost=key==='age'?TECH.age.costs[player.stage-1]:TECH[key].cost;
  const scale=player.civ===1&&key!=='galactic_vision'?1.15:1;
  return cost.map(value=>Math.round(value*scale));
}
const hasCost = (player,cost) => cost.every((value,index)=>player.bank[index]>=value);
const pay = (player,cost) => cost.forEach((value,index)=>{player.bank[index]-=value;});
const stationCanTrain = (building,key) => key==='apollo'?building.kind==='base':key==='mothership'?false:UNIT[key].tug?building.kind==='spaceport':UNIT[key].collector?building.kind==='bio':UNIT[key].trade?building.kind==='market':
  building.kind==='base'?UNIT[key].index<3:building.kind==='shipyard'&&UNIT[key].index>=3;
const canSetRally=building=>building.structure&&['base','shipyard','market','bio','spaceport'].includes(building.kind);
function availableTech(building,key) {
  if(!alive(building)||building.build<1||!TECH[key]) return false;
  const player=faction(building.owner),tech=TECH[key];
  if(!facilityTechnologies(building.kind,player.civ).includes(key)) return false;
  if(key==='age') return player.stage<game.config.maxStage;
  return !player.tech[key]&&player.stage>=tech.stage&&(!tech.requires||Boolean(player.tech[tech.requires]));
}
function queuedResearch(owner,key) {
  const candidates=runtime.nextIndex>0?buildingsOf(owner):game.buildings;
  return candidates.filter(building=>alive(building)&&building.owner===owner)
    .find(building=>building.queue.some(task=>task.type==='tech'&&task.key===key));
}
function civilianProductionTime(player,def) {
  const seconds=def.collector?satelliteAssemblyTime(player):def.time;
  return seconds*(player.tech.civilian_assembly_2 ? .85 : player.tech.civilian_assembly ? .90 : 1);
}
function enqueue(building,type,key) {
  if(!alive(building)||building.build<1||building.queue.length>=8) return false;
  const p=faction(building.owner);
  const def=type==='unit'?UNIT[key]:TECH[key];
  if(!def) return false;
  if(type==='unit') {
    if(!stationCanTrain(building,key)||p.stage<def.stage||populationCommitted(p.id)>=populationCapacity(p.id)) return false;
  } else {
    if(!availableTech(building,key)||queuedResearch(p.id,key)) return false;
  }
  const cost=costFor(p,type,key);
  if(!hasCost(p,cost)) return false;
  pay(p,cost);
  if(game.config.instantProduction) {
    completeProduction(building,{type,key});
    return true;
  }
  let duration=type==='unit'&&!def.attack?civilianProductionTime(p,def):def.time;
  if(type==='tech'&&key!=='age') duration*=p.tech.ip06?.85:p.tech.ip01?.92:1;
  if(type==='tech'&&p.civ===0) duration/=1.2;
  if(type==='unit'&&def.attack&&p.civ===1) duration/=(p.tech.mobilize?1.35:1.15);
  if(type==='unit'&&isHeavyShip(def)&&p.civ===3) duration*=1.16;
  if(type==='unit'&&building.kind==='shipyard'&&p.tech.production_line) duration*=.88;
  if(key==='age') duration*=1+(p.stage-1)*.28;
  if(isAdmiralAI(p)) duration*=.75;
  building.queue.push({type,key,cost,left:duration,total:duration,...(game.config.lan?{id:game.nextId++}:{})});
  return true;
}
function enqueueFleetProduction(buildings,key,fill=false) {
  let added=0;
  let round;
  do {
    round=0;
    for(const building of buildings) if(enqueue(building,'unit',key)) round++;
    added+=round;
  } while(fill&&round);
  return added;
}
function cancelQueue(building,index) {
  const task=building.queue[index];
  if(!task) return;
  task.cost.forEach((cost,r)=>{faction(building.owner).bank[r]+=cost;});
  building.queue.splice(index,1);
}
function cancelQueueTasks(building,tasks) {
  for(const task of tasks) cancelQueue(building,building.queue.indexOf(task));
  return tasks.length>0;
}
function constructionStage(owner,kind) {
  // A replacement must remain possible before the player can research stage III.
  if(kind==='base'&&!game.buildings.some(b=>b.owner===owner&&b.kind==='base'&&alive(b))) return 1;
  return BUILD[kind].stage;
}
function isHordeStationRestricted(kind) {
  return kind==='base'&&game.config.victory==='horde';
}
function placementAllowed(owner,kind,position) {
  if(game.arena&&!arenaContains(game.arena,position,BUILD[kind].r+12)) return false;
  if(isHordeStationRestricted(kind)) return false;
  const r=BUILD[kind].r;
  if(position.x<r+12||position.y<r+12||position.x>game.size-r-12||position.y>game.size-r-12) return false;
  if(fogAt(owner,position.x,position.y)===0) return false;
  return !nearNavigationBodies(position,r+145).some(p=>dist(position,p)<r+p.r+43)&&
    !game.buildings.some(b=>alive(b)&&dist(position,b)<r+b.r+38);
}
function bioSockets(base) {
  return range(BIO_SOCKETS,index=>{
    const angle=-Math.PI/2+index*TAU/BIO_SOCKETS;
    return {x:base.x+Math.cos(angle)*BIO_SOCKET_RADIUS,y:base.y+Math.sin(angle)*BIO_SOCKET_RADIUS,base:base.id};
  });
}
function availableBioSocket(socket,center) {
  const distance=center?dist(socket,center):0;
  return !game.buildings.some(other=>other!==center&&other.kind==='bio'&&other.bioStation===socket.base&&alive(other)&&
    dist(socket,other)<BIO_SOCKET_SNAP&&(!center||dist(socket,other)<distance||
      dist(socket,other)===distance&&other.id<center.id));
}
function bioConnection(center,base) {
  if(!alive(base)||base.kind!=='base'||base.owner!==center.owner||base.build<1) return null;
  return bioSockets(base).filter(socket=>dist(socket,center)<BIO_SOCKET_SNAP&&availableBioSocket(socket,center))
    .sort((a,b)=>dist(a,center)-dist(b,center))[0]??null;
}
function bioStation(center) {
  const base=at(center.bioStation);
  return bioConnection(center,base)?base:null;
}
function reconnectBio(center) {
  const connected=bioStation(center);
  if(connected||game.time<(center.nextBioCheck||0)) return connected;
  center.nextBioCheck=game.time+1;
  const base=buildingsOf(center.owner).find(candidate=>bioConnection(center,candidate));
  if(base) center.bioStation=base.id;
  return base;
}
function nearestBioSocket(owner,point) {
  let nearest=null,distance=BIO_SOCKET_SNAP;
  for(const base of game.buildings) {
    if(base.owner!==owner||base.kind!=='base'||!alive(base)||base.build<1) continue;
    for(const socket of bioSockets(base)) {
      const gap=dist(socket,point);
      if(gap>=distance||!availableBioSocket(socket)||!placementAllowed(owner,'bio',socket)) continue;
      nearest=socket;
      distance=gap;
    }
  }
  return nearest;
}
function structureFits(building,point) {
  const r=building.r+5;
  return point.x>=r&&point.y>=r&&point.x<=game.size-r&&point.y<=game.size-r&&
    !nearNavigationBodies(point,r+165).some(body=>dist(point,body)<r+body.r)&&
    !game.buildings.some(other=>other!==building&&alive(other)&&dist(point,other)<r+other.r);
}
function relocateStructure(building,point) {
  const origin={x:building.x,y:building.y};
  const distance=dist(origin,point);
  if(!distance) return true;
  const steps=Math.ceil(distance/8);
  for(let step=1;step<=steps;step++) {
    const t=step/steps;
    const next={x:origin.x+(point.x-origin.x)*t,y:origin.y+(point.y-origin.y)*t};
    if(!structureFits(building,next)) break;
    building.x=next.x;
    building.y=next.y;
  }
  if(building.x!==origin.x||building.y!==origin.y) {
    delete building.watchOrbit;
    runtime.layoutVersion++;
    reindex();
  }
  return dist(building,point)<.01;
}
function canTow(unit,target) {
  if(!UNIT[unit.kind].tug||faction(unit.owner).defeated||!alive(target)||!target.structure||target.kind==='base'||target.conversion) return false;
  return ally(unit.owner,target.owner)||peaceRemaining()===0;
}
function tractorRange(unit) {
  const {tech}=faction(unit.owner);
  return TRACTOR_RANGES[tech.tractor_range_4?2:tech.tractor_range_3?1:0];
}
function inTractorRange(unit,target,position=unit) {
  return dist(position,target)<=target.r+tractorRange(unit)+1e-6;
}
function latchTow(unit,target) {
  if(!shipOperational(unit)||!canTow(unit,target)||!inTractorRange(unit,target)) return false;
  if(target.kind==='watch') {
    delete target.watchOrbit;
    target.watchOrbitPending=true;
  }
  delete unit.current.approach;
  delete unit.current.approachWait;
  unit.current.latched=true;
  unit.mode='tow';
  unit.nav=null;
  unit.travelSpeed=0;
  cancelWarp(unit);
  return true;
}
function validSpaceport(port,owner) {
  return alive(port)&&port.kind==='spaceport'&&port.build>=1&&port.owner===owner;
}
function towDock(target,port) {
  const radius=port.r+target.r+32;
  const angle=Math.atan2(target.y-port.y,target.x-port.x);
  return range(12,index=>{
    const heading=angle+index*TAU/12;
    return {x:port.x+Math.cos(heading)*radius,y:port.y+Math.sin(heading)*radius};
  }).filter(point=>structureFits(target,point)).sort((a,b)=>dist(target,a)-dist(target,b))[0];
}
function conversionTime(tech) {
  return tech.reverse_engineering_4?10:tech.reverse_engineering_2?15:tech.reverse_engineering_1?20:30;
}
const conversionRadius = (port,target=null) => port.r+55+(target?.r??0);
function conversionProgress(job) {
  const duration=job.duration??conversionTime(faction(job.owner).tech);
  return clamp(1-(job.ends-game.time)/duration,0,1);
}
function enemyConversionPort(target) {
  if(target.kind==='base') return null;
  const radius=conversionRadius(BUILD.spaceport,target);
  const nearby=runtime.nextIndex>0?runtime.dynamicGrid.near(target,radius):game.buildings;
  let nearest=null,distance=Infinity;
  for(const port of nearby) {
    if(port.kind!=='spaceport'||!alive(port)||port.build<1||!opposed(port.owner,target.owner)) continue;
    const gap=dist(port,target);
    if(gap>conversionRadius(port,target)||gap>distance||gap===distance&&port.id>nearest.id) continue;
    nearest=port;
    distance=gap;
  }
  return nearest;
}
function startConversion(target,port) {
  const duration=conversionTime(faction(port.owner).tech);
  target.conversion={port:port.id,owner:port.owner,duration,ends:game.time+duration};
  notifyPlayer(port.owner,'Conversão iniciada no Porto Espacial · '+duration+' s.','info');
}
function updateConversion(building) {
  const job=building.conversion;
  if(!job) {
    const port=peaceRemaining()===0?enemyConversionPort(building):null;
    if(port) startConversion(building,port);
    return;
  }
  const port=at(job.port);
  if(building.kind==='base'||!opposed(job.owner,building.owner)||peaceRemaining()!==0||!validSpaceport(port,job.owner)||dist(port,building)>conversionRadius(port,building)) {
    building.conversion=null;
    return;
  }
  if(game.time<job.ends) return;
  const former=building.owner;
  cancelQueueTasks(building,[...building.queue]);
  building.owner=job.owner;
  building.converted=true;
  delete building.priority;
  delete building.lockedGate;
  delete building.privateGate;
  delete building.disabledLinks;
  delete building.serviceCheck;
  delete building.serviceIds;
  delete building.capacitorUntil;
  if(faction(job.owner).tech.po04) building.hp=Math.min(building.maxHp,building.hp+.3*building.maxHp);
  runtime.targetGroups=null;
  applyFortification(building);
  building.rally=null;
  building.conversion=null;
  runtime.layoutVersion++;
  reindex();
  notifyPlayer(job.owner,BUILD[building.kind].name+' convertida no Porto Espacial.','info');
  notifyPlayer(former,BUILD[building.kind].name+' foi convertida no Porto Espacial.','warn');
}
// Plan both the approach and the loaded trip. Test the entire swept segment,
// since a free endpoint alone does not guarantee room for the cargo.
function towCourse(unit,target,loaded) {
  const radius=loaded?target.r+5:Math.max(18,unit.r+3);
  const circles=[...(game.planets||[]),...game.stars,...game.buildings.filter(b=>b!==target&&alive(b))];
  const walls=wallSegments().filter(s=>!wallPassable(s,unit)&&s.link.node!==target&&s.link.other!==target&&s.gate!==target);
  const edge=loaded?radius:12;
  function clear(a,b) {
    if(game.arena&&(!arenaContains(game.arena,b,edge)||!arenaClear(game.arena,a,b))) return false;
    if(b.x<edge||b.y<edge||b.x>game.size-edge||b.y>game.size-edge) return false;
    const dx=b.x-a.x,dy=b.y-a.y,length=dx*dx+dy*dy||1;
    for(const c of circles) {
      const r=c.r+radius;
      if(c.x<Math.min(a.x,b.x)-r||c.x>Math.max(a.x,b.x)+r||
         c.y<Math.min(a.y,b.y)-r||c.y>Math.max(a.y,b.y)+r) continue;
      const x=c.x-a.x,y=c.y-a.y,t=clamp((x*dx+y*dy)/length,0,1);
      if((x-t*dx)**2+(y-t*dy)**2<r*r) {
        if(!loaded&&t===0&&dist(b,c)>dist(a,c)) continue;
        return false;
      }
    }
    return walls.every(segment=>wallHitTime(segment,a,b,radius)===null);
  }
  return clear;
}

function planTowPath(start,destination,clear,step=32,reach=0) {
  const goal={x:destination.x,y:destination.y};
  if(clear(start,goal)) return [goal];
  // Bounded A* with a direct shortcut as soon as the destination is visible.
  const open=[{x:start.x,y:start.y,cost:0,score:0}],costs=new Map();
  const key=p=>p.x+':'+p.y;
  costs.set(key(start),0);
  for(let n=0;open.length&&n<3500;n++) {
    const node=open.pop();
    if(node.cost!==costs.get(key(node))) continue;
    const close=reach>0&&dist(node,goal)<=reach;
    if(node.parent&&(close||clear(node,goal))) {
      const path=close?[{x:node.x,y:node.y}]:[goal];
      for(let p=node;p.parent;p=p.parent) {
        if(!clear(p.parent,path[0])) path.unshift({x:p.x,y:p.y});
      }
      return path;
    }
    for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++) {
      if(!i&&!j) continue;
      const next={x:node.x+i*step,y:node.y+j*step};
      const cost=node.cost+step*Math.hypot(i,j),id=key(next);
      if(cost>=(costs.get(id)??Infinity)||!clear(node,next)) continue;
      costs.set(id,cost);
      const score=cost+1.15*dist(next,goal);
      let lo=0,hi=open.length;
      while(lo<hi) {
        const mid=(lo+hi)>>1;
        if(open[mid].score>score) lo=mid+1;
        else hi=mid;
      }
      open.splice(lo,0,{...next,cost,score,parent:node});
    }
  }
  return null;
}

function retryTow(unit,order) {
  delete order.path;
  delete order.tugGoal;
  order.stalled=order.approachWait=0;
  order.retryAt=game.time+(order.retryAt===undefined ? .15 : 2);
  unit.nav=null;
  unit.travelSpeed=0;
  cancelWarp(unit);
}

function towStructure(unit,order,dt) {
  const target=at(order.target),port=at(order.port);
  if(!canTow(unit,target)||order.port!==undefined&&(!validSpaceport(port,unit.owner)||target===port)) {finish(unit);return;}
  if(!order.latched&&!latchTow(unit,target)) {
    if(game.time<order.retryAt) return;
    if(!order.approach||!order.pickup||dist(order.pickup,target)>10||
      order.checkedLayout!==runtime.layoutVersion&&!towCourse(unit,target,false)(unit,order.approach[0])) {
      unit.nav=null;
      order.pickup={x:target.x,y:target.y};
      order.approach=planTowPath(unit,target,towCourse(unit,target,false),32,target.r+tractorRange(unit)-4);
      if(!order.approach) {retryTow(unit,order);return;}
    }
    order.checkedLayout=runtime.layoutVersion;
    const previous={x:unit.x,y:unit.y};
    const arrived=navigate(unit,order.approach[0],dt,3);
    if(arrived&&order.approach.length>1) order.approach.shift();
    order.approachWait=dist(unit,previous)<.001?(order.approachWait||0)+dt:0;
    if(order.approachWait>1) {
      delete order.approach;
      retryTow(unit,order);
    }
    return;
  }
  if(!inTractorRange(unit,target)) {finish(unit);return;}
  unit.mode='tow';
}
// Approach the rear of the load along short chords inside tractor range.
// Preserve the original offset when there is no clear arc near walls or edges.
function towAlignment(unit,target,goal) {
  const start=Math.atan2(unit.y-target.y,unit.x-target.x);
  const delta=turnDelta(start,Math.atan2(target.y-goal.y,target.x-goal.x));
  const radius=clamp(dist(unit,target),target.r+unit.r+18,target.r+tractorRange(unit)-1);
  if(Math.abs(delta)<.14&&dist(unit,target)>=target.r+unit.r+12) return [];
  const clear=towCourse(unit,target,false);
  const count=Math.max(1,Math.ceil(Math.abs(delta)/.55));
  const points=[];
  for(let i=1;i<=count;i++) {
    const angle=start+delta*i/count;
    const point={x:target.x+Math.cos(angle)*radius,y:target.y+Math.sin(angle)*radius};
    if(!clear(points.at(-1)||unit,point)) return [];
    points.push(point);
  }
  return points;
}
function alignTow(unit,target,goal,dt) {
  const order=unit.current;
  if(!order.alignment) {
    order.alignment=towAlignment(unit,target,goal);
    order.alignLayout=runtime.layoutVersion;
  }
  const point=order.alignment[0];
  if(!point) return false;
  if(!inTractorRange(unit,target,point)||order.alignLayout!==runtime.layoutVersion&&!towCourse(unit,target,false)(unit,point)) {
    order.alignment=[];
    return false;
  }
  order.alignLayout=runtime.layoutVersion;
  const heading=Math.atan2(point.y-unit.y,point.x-unit.x);
  const turn=turnDelta(unit.angle,heading),limit=5.7*dt;
  unit.angle+=clamp(turn,-limit,limit);
  if(Math.abs(turn)>limit+.12) {unit.travelSpeed=0;return true;}
  const speed=unitSpeed(unit)*stellarSpeedFactor(unit);
  const gap=dist(unit,point);
  unit.travelSpeed=Math.min(speed,unit.travelSpeed+speed*5.8*dt,gap/dt);
  const fraction=gap?unit.travelSpeed*dt/gap:1;
  unit.x+=(point.x-unit.x)*fraction;
  unit.y+=(point.y-unit.y)*fraction;
  if(gap-unit.travelSpeed*dt<.01) order.alignment.shift();
  return true;
}
function advanceTow(unit,target,partners,dt) {
  const order=unit.current,port=at(order.port);
  if(!port&&order.x===undefined) return;
  if(game.time<order.retryAt) return;
  if(!order.path) {
    const destination=port?towDock(target,port):order;
    if(!destination||!structureFits(target,destination)) {
      if(order.retryAt===undefined) notifyPlayer(unit.owner,'Destino ocupado. Aguardando espaço para o reboque.','warn');
      retryTow(unit,order);return;
    }
    const clear=towCourse(unit,target,true);
    order.path=planTowPath(target,destination,clear,order.retryAt===undefined?32:16);
    if(!order.path) {retryTow(unit,order);return;}
    order.checkedLayout=runtime.layoutVersion;
    order.pathIndex=0;
  }
  const before={x:unit.x,y:unit.y};
  const waypoint=order.path[order.pathIndex];
  // At map edges or near a planet the tug may need to shorten its offset.
  if((!order.tugGoal||order.checkedLayout!==runtime.layoutVersion)&&!towCourse(unit,target,true)(target,waypoint)) {
    retryTow(unit,order);
    return;
  }
  if(!order.tugGoal&&partners.length===1&&order.pathIndex===0&&dist(target,waypoint)>3&&alignTow(unit,target,waypoint,dt)) return;
  if(!order.tugGoal) {
    const offset=navigablePoint(waypoint.x+unit.x-target.x,waypoint.y+unit.y-target.y);
    order.tugGoal=towCourse(unit,target,false)(unit,offset)?offset:waypoint;
  }
  const goal=order.tugGoal;
  const arrived=navigate(unit,goal,dt,3);
  keepShipOutsideWalls(unit,before);
  const origin={x:target.x,y:target.y};
  const distance=dist(target,waypoint);
  const step=Math.min(distance,dist(before,unit));
  const fraction=distance?step/distance:1;
  const next={r:target.r,x:target.x+(waypoint.x-target.x)*fraction,y:target.y+(waypoint.y-target.y)*fraction};
  // The structure follows its own clearance path, not the tug's detours.
  if(!inTractorRange(unit,next)) {
    unit.x=before.x;
    unit.y=before.y;
    unit.travelSpeed=0;
    unit.nav=null;
    order.tugGoal=waypoint;
  }
  const reached=inTractorRange(unit,next)&&relocateStructure(target,next);
  const progress=dist(origin,target);
  if(progress) runtime.shipPoses?.set(target.id,{...origin,time:game.time});
  order.stalled=progress<.001&&dist(before,unit)<.001?(order.stalled||0)+dt:0;
  order.checkedLayout=runtime.layoutVersion;
  if(order.stalled>1) {retryTow(unit,order);return;}
  for(const partner of partners) {
    if(partner===unit) continue;
    const previous={x:partner.x,y:partner.y};
    const x=partner.x+target.x-origin.x,y=partner.y+target.y-origin.y;
    if(x<12||y<12||x>game.size-12||y>game.size-12) {finish(partner);continue;}
    partner.x=x;
    partner.y=y;
    keepShipOutsideWalls(partner,previous);
    partner.travelSpeed=dist(partner,previous)/dt;
  }
  if(!reached) {
    unit.x=before.x+target.x-origin.x;
    unit.y=before.y+target.y-origin.y;
    retryTow(unit,order);
    return;
  }
  if(!port&&target.kind==='watch'&&faction(target.owner).tech.watch_orbit) {
    const planet=nearbyWatchPlanet(target.owner,order);
    if(planet&&!watchOrbitInRange(origin,planet)&&startWatchOrbit(target,planet)) {
      for(const partner of partners) finish(partner);
      return;
    }
  }
  if(dist(target,waypoint)>3) {
    if(arrived) {
      // Reposition the tug before continuing with a shortened beam.
      unit.nav=null;
      order.tugGoal=waypoint;
    }
    return;
  }
  unit.nav=null;
  delete order.tugGoal;
  if(++order.pathIndex<order.path.length) return;
  if(port&&target.owner!==unit.owner&&dist(port,target)<=conversionRadius(port,target)) {
    startConversion(target,port);
    for(const partner of partners) if(partner.current?.type==='tow') finish(partner);
  } else if(!port&&startWatchOrbit(target)) {
    for(const partner of partners) finish(partner);
  } else stopTowDestination(partners,order);
}
function stopTowDestination(ships,order) {
  for(const ship of ships) {
    const other=ship.current;
    if(other?.type!=='tow'||other.target!==order.target||other.port!==order.port||other.x!==order.x||other.y!==order.y) continue;
    if(ship.queue.length) finish(ship);
    else holdTow(ship);
  }
}
function advanceTowing(dt) {
  const targets=new Map();
  for(const ship of game.units) {
    const order=ship.current;
    if(order?.type!=='tow'||!alive(ship)) continue;
    if(faction(ship.owner).defeated) {
      ship.queue=[];
      finish(ship);
      continue;
    }
    if(!order.latched||!shipOperational(ship)) continue;
    const target=at(order.target);
    if(!canTow(ship,target)||!inTractorRange(ship,target)) continue;
    if(!targets.has(target)) targets.set(target,[]);
    targets.get(target).push(ship);
  }
  for(const building of game.buildings) {
    if(!building.watchOrbitPending||targets.has(building)) continue;
    delete building.watchOrbitPending;
    if(alive(building)) startWatchOrbit(building);
  }
  for(const [target,ships] of targets) {
    const groups=[];
    for(const ship of ships) {
      const allies=groups.find(group=>group.every(other=>ally(ship.owner,other.owner)));
      if(allies) allies.push(ship);
      else groups.push([ship]);
    }
    groups.sort((a,b)=>b.length-a.length);
    const winners=groups[0];
    const winner=winners.length>(groups[1]?.length??0)?
      winners.find(ship=>ship.current.port!==undefined||ship.current.x!==undefined):null;
    for(const ship of ships) {
      if(ship===winner) continue;
      ship.travelSpeed=0;
      cancelWarp(ship);
    }
    if(winner) {
      const ready=winners.every(ship=>Math.abs(turnDelta(ship.angle,winner.angle))<=5.7*dt);
      if(ready) advanceTow(winner,target,winners,dt);
      else winner.travelSpeed=0;
      for(const partner of winners) {
        if(partner===winner) continue;
        partner.angle+=clamp(turnDelta(partner.angle,winner.angle),-5.7*dt,5.7*dt);
      }
    }
  }
}
function holdTow(unit) {
  unit.current={type:'tow',target:unit.current.target,latched:true};
  unit.nav=null;
  unit.travelSpeed=0;
  cancelWarp(unit);
}
const canQueueOrder = unit => !unit.current||unit.queue.length<24;
function placeBuilding(owner,kind,position,builders,append=false) {
  if(game.config.victory==='growth') return false;
  if(!Object.hasOwn(BUILD,kind)) return false;
  if(kind==='bio') position=nearestBioSocket(owner,position);
  const gateSlot=kind==='wallgate'?wallGateSlot(owner,position):null;
  if(kind==='wallgate'&&!gateSlot) return false;
  if(gateSlot) position=gateSlot.center;
  if(!position) return false;
  const p=faction(owner);
  const available=append&&!game.config.instantProduction?builders.filter(canQueueOrder):builders;
  if(!available.length||p.stage<constructionStage(owner,kind)||!placementAllowed(owner,kind,position)||!hasCost(p,costFor(p,'build',kind))) return false;
  pay(p,costFor(p,'build',kind));
  const split=kind==='wall'?wallLinkToSplit(owner,position):null;
  const neighbors=kind==='wall'?(split?[split.node,split.other]:wallNeighbors(owner,position)):null;
  const building=addBuilding(owner,kind,position.x,position.y);
  if(neighbors) building.wallLinks=neighbors.map(node=>node.id);
  if(split) building.wallSplit={from:split.node.id,to:split.other.id};
  if(gateSlot) {
    gateSlot.node.wallGates??={};
    gateSlot.node.wallGates[gateSlot.other.id]=building.id;
  }
  if(BUILD[kind].refines!==undefined||kind==='post') refineryNetwork();
  if(kind==='bio') building.bioStation=position.base;
  if(game.config.instantProduction) advanceConstruction(building,1);
  else for(const worker of available) command(worker,{type:'build',target:building.id},append);
  return building;
}
function command(unit,order,append=false) {
  if(!alive(unit)||unit.structure) return;
  if(unit.fusion) cancelFusion(unit);
  if(order.type!=='explore') unit.autoScout=false;
  if(append&&unit.current) {
    if(canQueueOrder(unit)) unit.queue.push({...order});
    return;
  }
  if(!append&&!(order.type==='repair'&&order.automatic)) unit.autoRepair=false;
  const changingPatrol=order.type==='patrol'&&unit.current?.type==='patrol'&&unit.current.planet===order.planet&&
    unit.current.target===order.target&&unit.current.star===order.star&&unit.mode==='patrol';
  delete unit.guard;
  if(unit.posture==='escort'&&order.type!=='escort'||unit.posture==='hold'&&order.type!=='hold') unit.posture='standard';
  const redirectingFlight=order.type!=='hold'&&unit.warp!=='idle';
  if(!append) unit.queue=[];
  const latched=order.type==='tow'&&unit.current?.type==='tow'&&unit.current.target===order.target&&unit.current.latched;
  unit.current=latched?{...order,latched:true}:{...order};
  unit.nav=null;
  unit.mode=changingPatrol?'patrol':order.type==='gather'?'approach':'travel';
  unit.drop=null;
  unit.routeCheck=0;
  unit.orbitIngress=null;
  unit.tripStart=null;
  if(order.type==='tow'&&!latched&&latchTow(unit,at(order.target))) return;
  if(redirectingFlight) {
    const destination=order.type==='circuit'?order.points[order.index]:order.planet!==undefined?planetAt(order.planet):order.star!==undefined?starAt(order.star):
      order.target!==undefined?at(order.target):order;
    if(unit.warp==='decel'&&destination&&dist(unit,destination)>410) {unit.warp='cruise';unit.warpTime=0;}
  } else cancelWarp(unit);
}
function fleetCenter(ships) {
  return {x:sum(ships.map(ship=>ship.x))/ships.length,y:sum(ships.map(ship=>ship.y))/ships.length};
}

function formationSlots(count,style) {
  if(style==='column') {
    const depth=Math.max(12,Math.ceil(Math.sqrt(count*1.5)));
    const columns=Math.ceil(count/depth);
    return range(count,i=>({side:i%columns,forward:-Math.floor(i/columns)}));
  }
  if(style==='wedge') {
    const wingLength=Math.max(4,Math.ceil(Math.sqrt(count/2)));
    const width=2*wingLength+1;
    return range(count,i=>{
      const rank=Math.floor(i/width),slot=i%width;
      const wing=Math.ceil(slot/2);
      return {side:wing*(slot%2?-1:1),forward:-wing*.8-rank*1.4};
    });
  }
  if(style==='box') {
    const side=Math.max(2,Math.ceil(Math.sqrt(count*1.5)));
    const slots=[];
    for(let low=0,high=side-1;low<=high&&slots.length<count;low++,high--) {
      const ring=[];
      for(let col=low;col<=high;col++) ring.push({side:col,forward:-low});
      for(let row=low+1;row<=high;row++) ring.push({side:high,forward:-row});
      for(let col=high-1;col>=low;col--) ring.push({side:col,forward:-high});
      for(let row=high-1;row>low;row--) ring.push({side:low,forward:-row});
      const needed=Math.min(count-slots.length,ring.length);
      for(let i=0;i<needed;i++) slots.push(ring[Math.floor(i*ring.length/needed)]);
    }
    return slots;
  }
  if(style==='flank') {
    const wingWidth=Math.max(1,Math.ceil(Math.sqrt(count/4)));
    return range(count,i=>{
      const rank=Math.floor(i/2);
      return {side:(i%2?1:-1)*(1.45+rank%wingWidth),forward:-Math.floor(rank/wingWidth)};
    });
  }
  const width=style==='line'?Math.ceil(Math.sqrt(count*2)):Math.max(1,Math.floor(Math.sqrt(count)));
  return range(count,i=>{
    const row=Math.floor(i/width),columns=Math.min(width,count-row*width);
    return {side:i%width-(columns-1)/2+(style==='staggered'&&row%2?.5:0),forward:-row*(style==='staggered'?1.25:1)};
  });
}

function moveInFormation(ships,point,style,{type='move',append=false,align=false,reshape=false}={}) {
  const center=fleetCenter(ships);
  const angle=dist(center,point)<1?ships[0].angle:Math.atan2(point.y-center.y,point.x-center.x);
  const forwardX=Math.cos(angle),forwardY=Math.sin(angle);
  const spacing=Math.max(40,2*Math.max(...ships.map(ship=>ship.r))+14);
  const slots=formationSlots(ships.length,style).sort((a,b)=>a.side-b.side||b.forward-a.forward);
  const sideCenter=(Math.max(...slots.map(slot=>slot.side))+Math.min(...slots.map(slot=>slot.side)))/2;
  const frontCenter=(Math.max(...slots.map(slot=>slot.forward))+Math.min(...slots.map(slot=>slot.forward)))/2;
  const offsets=slots.map(slot=>{
    const side=(slot.side-sideCenter)*spacing,forward=(slot.forward-frontCenter)*spacing;
    return {x:forwardX*forward-forwardY*side,y:forwardY*forward+forwardX*side};
  });
  const fit=axis=>clamp(point[axis],12-Math.min(...offsets.map(offset=>offset[axis])),
    game.size-12-Math.max(...offsets.map(offset=>offset[axis])));
  const x=fit('x'),y=fit('y');
  const lateral=ship=>ship.y*forwardX-ship.x*forwardY;
  const along=ship=>ship.x*forwardX+ship.y*forwardY;
  ships.sort((a,b)=>lateral(a)-lateral(b)||along(b)-along(a)||a.id-b.id);
  const formation=game.nextId++;
  for(const [index,ship] of ships.entries()) {
    const offset=offsets[index];
    const goal=navigablePoint(x+offset.x,y+offset.y);
    const flight={...goal,formation,formationStyle:style,formationAlign:align,formationCenter:{x,y}};
    if(reshape) {
      Object.assign(ship.current,flight);
      ship.nav=null;
    } else command(ship,{type,...flight},append);
  }
}

function moveFleet(ships,point,type,append=false,style=null) {
  let fleet=ships.filter(ship=>!append||canQueueOrder(ship));
  const combat=Object.hasOwn(SHIP_FORMATIONS,style)?fleet.filter(ship=>UNIT[ship.kind].attack):[];
  if(combat.length>=2) {
    moveInFormation(combat,point,style,{type,append});
    fleet=fleet.filter(ship=>!UNIT[ship.kind].attack);
  }
  const distances=new Map(fleet.map(ship=>[ship,dist(ship,point)]));
  fleet.sort((a,b)=>distances.get(a)-distances.get(b));
  const formation=fleet.length>1?game.nextId++:undefined;
  for(const [index,ship] of fleet.entries()) {
    const ring=Math.sqrt(index)*24,angle=index*2.39996;
    const goal=navigablePoint(point.x+Math.cos(angle)*ring,point.y+Math.sin(angle)*ring);
    command(ship,{type,...goal,formation},append);
  }
  return combat.length>=2||fleet.length>0;
}

function formFleet(ships,style) {
  if(!Object.hasOwn(SHIP_FORMATIONS,style)||ships.length<2) return false;
  const idle=[];
  const routes=new Map();
  for(const ship of ships) {
    const order=ship.current;
    if(!ship.queue.length&&(!order||order.formationAlign===true)) {
      idle.push(ship);
      continue;
    }
    if(!['move','attackMove'].includes(order?.type)||order.formationAlign) continue;
    const route=order.formation??order.formationRoute;
    if(route===undefined) continue;
    if(!routes.has(route)) routes.set(route,[]);
    routes.get(route).push(ship);
  }
  for(const fleet of routes.values()) {
    if(fleet.length<2) continue;
    const orders=fleet.map(ship=>ship.current);
    const goal=orders[0].formationCenter??fleetCenter(orders);
    moveInFormation(fleet,goal,style,{reshape:true});
  }
  if(idle.length>=2) moveInFormation(idle,fleetCenter(idle),style,{align:true});
  return true;
}
function releaseFleetFormation(ships) {
  for(const ship of ships) {
    const aligning=ship.current?.formationAlign;
    for(const order of [ship.current,...ship.queue]) {
      if(!order?.formationStyle) continue;
      order.formationRoute=order.formation;
      delete order.formation;
      delete order.formationStyle;
      delete order.formationAlign;
    }
    if(aligning) finish(ship);
  }
  return ships.length>0;
}

function finish(unit) {
  const next=unit.queue.shift();
  unit.current=null;
  unit.nav=null;
  unit.mode='idle';
  unit.travelSpeed=0;
  cancelWarp(unit);
  if(next) {
    const automation=unit.autoScout;
    command(unit,next,true);
    unit.autoScout=automation;
  }
}
function miningResourcePriorities(owner,planet) {
  const p=faction(owner);
  const desired=[450,Math.max(280,fleetUpkeep(owner)*2),190,95];
  const assigned=EMPTY_RES();
  for(const id of planet.assigned) {
    const unit=at(id),order=unit?.current;
    if(!alive(unit)||unit.owner!==owner||order?.type!=='gather'||order.planet!==planet.id) continue;
    const resource=order.resource==='auto'?order.preferredResource:order.resource;
    if(resource!==undefined) assigned[resource]++;
  }
  return planet.reserves.flatMap((reserve,resource)=>{
    if(reserve<=0) return [];
    const need=desired[resource]/(p.bank[resource]+desired[resource]*.32);
    const route=bestDrop(owner,resource,planet);
    const score=need*depositGrade(planet,resource)*Math.min(1,reserve/250)*(route?1/(1+route.distance/1200):.15)/(1+assigned[resource]*.5);
    return [{resource,score}];
  }).sort((a,b)=>b.score-a.score).map(item=>item.resource);
}
function nextMiningWorld(unit,oldPlanet,resource) {
  let best=null,score=Infinity;
  for(const planet of game.planets) {
    if(planet.id===oldPlanet.id||!canMinePlanet(unit.owner,planet)||!planet.reserves[resource]) continue;
    const distance=dist(unit,planet);
    if(distance<score) {best=planet;score=distance;}
  }
  return best;
}
function compatibleDock(dock,owner,resource) {
  return alive(dock)&&dock.structure&&dock.build>=1&&(dock.kind==='post'?owner===dock.owner:ally(owner,dock.owner))&&BUILD[dock.kind].accept.includes(resource)&&
    (resource===1||connectedRefiners(dock,resource)>0);
}
const supplyEfficiency = tech => (tech.biology?1.50:1)*(tech.biosynthesis?1.35:1);
function bioSupplyRate(player) {
  return BIO_SUPPLIES_PER_MINUTE*supplyEfficiency(player.tech)*(player.tech.cb05&&player.bank[1]<300?1.1:1);
}
const pipeRange=owner=>faction(owner).tech.pe02?500:REFINERY_PIPE_RANGE;
function freePipePost(posts,connections,owner,point) {
  let best=null,distance=pipeRange(owner);
  for(const post of posts) {
    if(post.owner!==owner||connections.get(post.id).length>=EXTRACTION_PIPE_LIMIT) continue;
    const gap=dist(post,point);
    if(gap<=distance) {best=post;distance=gap;}
  }
  return best;
}
function refineryNetwork() {
  const cached=runtime.refineryNetwork;
  if(cached?.version===runtime.layoutVersion) return cached;
  const posts=game.buildings.filter(post=>post.kind==='post'&&alive(post)&&post.build>=1);
  const connections=new Map(posts.map(post=>[post.id,[]]));
  const links=new Map();
  const pending=[];
  function connect(refinery,post) {
    refinery.pipePost=post.id;
    links.set(refinery.id,post);
    connections.get(post.id).push(refinery);
  }
  // Reserve valid tubes before assigning new or displaced refineries.
  for(const refinery of game.buildings) {
    if(BUILD[refinery.kind].refines===undefined||!alive(refinery)) continue;
    const post=at(refinery.pipePost);
    if(post&&connections.has(post.id)&&post.owner===refinery.owner&&dist(post,refinery)<=pipeRange(refinery.owner)&&
      connections.get(post.id).length<EXTRACTION_PIPE_LIMIT) connect(refinery,post);
    else pending.push(refinery);
  }
  for(const refinery of pending) {
    const post=freePipePost(posts,connections,refinery.owner,refinery);
    if(post) connect(refinery,post);
    else delete refinery.pipePost;
  }
  runtime.refineryNetwork={version:runtime.layoutVersion,posts,connections,links};
  return runtime.refineryNetwork;
}
function nextPipePost(owner,point) {
  const {posts,connections}=refineryNetwork();
  return freePipePost(posts,connections,owner,point);
}
function storedOre(post,resource) {
  return sum((post.ore?.[resource]||[]).map(lot=>lot.remaining));
}
const oreStock=post=>sum(MARKET_RESOURCES.map(resource=>storedOre(post,resource)));
function postOreCapacity(player) {
  const tech=POST_STORAGE_TECHS.findLast(key=>player.tech[key]);
  return tech?TECH[tech].oreCapacity:POST_ORE_CAPACITY;
}
const dockHasSpace=(dock,resource,amount)=>resource===1||postOreCapacity(faction(dock.owner))-oreStock(dock)>=amount-.001;
function refiningRate(player,resource) {
  const tech=REFINING_TECHS.findLast(key=>player.tech[key]);
  const multiplier=1+(tech?TECH[tech].refiningBonus:0)/100;
  return REFINING[resource].rate*multiplier*(player.tech.industry?1.2:1)*(isAdmiralAI(player)?1.3:1);
}
function connectedRefiners(post,resource) {
  return (refineryNetwork().connections.get(post.id)||[]).filter(b=>alive(b)&&b.build>=1&&BUILD[b.kind].refines===resource).length;
}
function creditProduction(player,resource,amount) {
  player.bank[resource]+=amount;
  player.production.pending[resource]+=amount;
}
function updateProductionRates() {
  for(const player of game.players) {
    const {production}=player,elapsed=game.time-production.sampleAt;
    if(elapsed<5) continue;
    for(let i=0;i<RES.length;i++) {
      production.rates[i]=production.rates[i]*.72+production.pending[i]*60/elapsed*.28;
      production.pending[i]=0;
    }
    production.sampleAt=game.time;
  }
}
function recordDelivery(player,delivery,station) {
  const {resource,amount,planet,seconds}=delivery;
  player.deliveries.push({time:game.time,resource,amount,planet,seconds,station:station.id});
  if(player.deliveries.length>3700) player.deliveries.splice(0,100);
}
function refiningYield(player,resource) {
  return REFINING[resource].yield+(player.tech.rf02?.06:player.tech.rf01?.03:0);
}
// Move raw lots into a local reservoir, retaining the original delivery credit.
function fillReservoir(refinery,source,resource) {
  const buffer=(refinery.ore??={})[resource]??=[];
  let free=100-storedOre(refinery,resource);
  while(free>1e-8&&source?.length) {
    const lot=source[0],amount=Math.min(free,lot.remaining);
    // A nearly full tank can pull fractions of a unit per tick. Coalesce those fragments.
    const last=buffer.at(-1);
    if(last&&last.owner===lot.owner&&last.planet===lot.planet&&last.seconds===lot.seconds) {
      last.amount+=amount;
      last.remaining+=amount;
    } else buffer.push({...lot,amount,remaining:amount,credited:0});
    if(amount===lot.remaining) source.shift();
    else {
      lot.amount-=amount;
      lot.remaining-=amount;
    }
    free-=amount;
  }
  return buffer;
}
function refineOre(refinery,dt) {
  const resource=BUILD[refinery.kind].refines;
  const post=refineryNetwork().links.get(refinery.id);
  const source=post?.ore?.[resource];
  const lots=faction(refinery.owner).tech.rf03?fillReservoir(refinery,source,resource):
    refinery.ore?.[resource]?.length?refinery.ore[resource]:source;
  if(!lots?.length) return;
  const efficiency=refiningYield(faction(refinery.owner),resource);
  let capacity=refiningRate(faction(refinery.owner),resource)*dt;
  while(capacity>0&&lots.length) {
    const lot=lots[0];
    const player=faction(lot.owner);
    const amount=Math.min(lot.remaining,capacity);
    const usable=amount*efficiency;
    lot.credited=(lot.credited??lot.amount-lot.remaining)+usable;
    lot.remaining-=amount;
    capacity-=amount;
    creditProduction(player,resource,usable);
    player.totalDelivered+=usable;
    player.battle.delivered[resource]+=usable;
    refinery.refined=(refinery.refined||0)+usable;
    refinery.lastRefinedAt=game.time;
    if(lot.remaining<=0) {
      recordDelivery(player,{...lot,amount:lot.credited},post||refinery);
      lots.shift();
    }
  }
}
// Planets and stars are static. A dock can move when towed.
function dockDistance(from,dock) {
  if(runtime.planets.get(from.id)!==from) return pathDistance(from,dock);
  const routes=runtime.dockRoutes??=new WeakMap();
  let entry=routes.get(dock);
  if(!entry||entry.x!==dock.x||entry.y!==dock.y) {
    entry={x:dock.x,y:dock.y,lengths:new WeakMap()};
    routes.set(dock,entry);
  }
  if(!entry.lengths.has(from)) entry.lengths.set(from,pathDistance(from,dock));
  return entry.lengths.get(from);
}
// Give earlier arrivals first claim on space. Fall back to the usual dock if all are reserved.
function incomingOre(owner,resource,from) {
  if(resource===1||!faction(owner).tech.pe05) return null;
  const reserved=new Map();
  for(const ship of unitsOf(owner)) {
    if(ship===from||!ship.cargo||!alive(ship)||!ship.drop) continue;
    const dock=at(ship.drop);
    if(!dock) continue;
    const delta=dist(ship,dock)-dist(from,dock);
    if(delta<0||delta===0&&ship.id<from.id) reserved.set(ship.drop,(reserved.get(ship.drop)||0)+ship.cargo);
  }
  return reserved;
}
function bestDrop(owner,resource,from) {
  const choices=[];
  const cargo=from.cargoType===resource?from.cargo:0;
  for(const p of game.players) {
    if(!ally(owner,p.id)) continue;
    for(const b of buildingsOf(p.id)) {
      if(!compatibleDock(b,owner,resource)||cargo>0&&!dockHasSpace(b,resource,cargo)) continue;
      choices.push(b);
    }
  }
  const incoming=choices.length>1&&cargo?incomingOre(owner,resource,from):null;
  if(incoming) {
    const free=choices.filter(b=>dockHasSpace(b,resource,cargo+(incoming.get(b.id)||0)));
    if(free.length) choices.splice(0,choices.length,...free);
  }
  choices.sort((a,b)=>dist(a,from)-dist(b,from));
  let best=null, distance=Infinity;
  for(const b of choices) {
    if(dist(b,from)>distance) break;
    const route=dockDistance(from,b);
    if(route<distance) { distance=route; best=b; }
  }
  return best?{building:best,distance}:null;
}
const tradeCenter = center => alive(center)&&center.kind==='market'&&center.build>=1;
function tradeDestination(owner,center) {
  return tradeCenter(center)&&(center.owner===owner||game.config.commerce&&ally(owner,center.owner));
}
function canTradeRoute(owner,from,to) {
  return tradeCenter(from)&&from.owner===owner&&tradeDestination(owner,to)&&dist(from,to)>=TRADE_MIN_DISTANCE;
}
function tradeOrigin(ship,target) {
  return buildingsOf(ship.owner).filter(center=>canTradeRoute(ship.owner,center,target))
    .sort((a,b)=>dist(ship,a)-dist(ship,b))[0];
}
function diversePartners(player) {
  const partners=new Set();
  for(const ship of unitsOf(player.id)) {
    const route=ship.current;
    if(!alive(ship)||route?.type!=='trade') continue;
    const center=at(route.target);
    if(center?.owner!==player.id&&canTradeRoute(player.id,at(route.from),center)) partners.add(center.owner);
    if(partners.size>=3) return true;
  }
  return false;
}
function tradeIncome(player,from,to) {
  const t=player.tech;
  const multiplier=(t.cc01?1.1:1)*(t.cc03?1+.12*clamp((dist(from,to)-5000)/5000,0,1):1)*
    (t.cc04&&diversePartners(player)?1.1:1)*CIVS[player.civ].tradeYield*(player.tech.trade?1.3:1)*(player.tech.trade_contracts?1.2:1);
  return Math.round((8+24*Math.log1p(dist(from,to)/TRADE_DISTANCE_SCALE))*multiplier);
}
function tradeTrip(unit,order,dt) {
  const home=at(order.from), target=at(order.target);
  if(!UNIT[unit.kind].trade||!canTradeRoute(unit.owner,home,target)) {finish(unit);return;}
  const destination=!order.departed||order.back?home:target;
  unit.mode='trade';
  if(order.dockUntil===undefined) {
    if(navigate(unit,destination,dt,destination.r+21)) order.dockUntil=game.time+TRADE_DOCK_TIME*(faction(unit.owner).tech.trade_logistics?.75:1);
    return;
  }
  if(game.time<order.dockUntil) return;
  delete order.dockUntil;
  if(!order.departed) {order.departed=true;return;}
  const player=faction(unit.owner);
  const amount=tradeIncome(player,home,target);
  unit.tradeCollected=(unit.tradeCollected??0)+amount;
  unit.lastTradeAmount=amount;
  creditProduction(player,1,amount);
  player.lastTrade=game.time;
  if(!order.back&&target.owner!==unit.owner) creditProduction(faction(target.owner),1,Math.floor(amount*.10));
  if(order.back&&unit.queue.length) {finish(unit);return;}
  order.back=!order.back;
}
function marketQuote(resource,buy,player) {
  const price=game.marketPrices[resource];
  const fee=player.tech.market_integration?10:player.tech.market_clearance?20:MARKET_FEE;
  return buy?Math.ceil(price*(100+fee)/100):Math.floor(price*(100-fee)/100);
}
function marketExchange(player,center,resource,buy) {
  if(!tradeCenter(center)||center.owner!==player.id||!MARKET_RESOURCES.includes(resource)) return false;
  const quote=marketQuote(resource,buy,player);
  const source=buy?1:resource, dest=buy?resource:1;
  const cost=buy?quote:MARKET_LOT, gain=buy?MARKET_LOT:quote;
  if(player.bank[source]<cost) return false;
  player.bank[source]-=cost;
  player.bank[dest]+=gain;
  notifyPlayer(player.id,(buy?'Compra':'Venda')+' · '+MARKET_LOT+' '+RES[resource].short+' por '+quote+' suprimentos.');
  game.marketPrices[resource]=clamp(game.marketPrices[resource]+(buy?MARKET_PRICE_STEP:-MARKET_PRICE_STEP)*(player.tech.cc05?.85:1),...MARKET_PRICE_LIMITS);
  return true;
}
function cargoCapacity(unit) {
  const {tech,civ}=faction(unit.owner);
  const capacity=CIVS[civ].workerCargo??UNIT.worker.cargo;
  return Math.round(capacity*(tech.bulk_cargo?1.7:tech.cargo?1.35:1));
}
function orbitalBody(order) {
  if(!order) return null;
  if(order.planet!==undefined) return planetAt(order.planet);
  if(order.star!==undefined) return starAt(order.star);
  const target=at(order.target);
  return alive(target)&&target.structure?target:null;
}
const supportsPlanetaryPatrol = ship => Boolean(UNIT[ship.kind]?.attack||UNIT[ship.kind]?.tug);
function canOrbit(ship,body) {
  return Boolean(alive(ship)&&!ship.structure&&ship.kind!=='worker'&&body&&
    (body.structure?body.kind!=='wall'&&body.kind!=='wallgate'&&alive(body)&&ally(ship.owner,body.owner):body.id<0?UNIT[ship.kind].collector:
      supportsPlanetaryPatrol(ship)&&faction(ship.owner).tech.planetary_patrol));
}
function patrolLimits(body) {
  const cached=runtime.patrolRadii.get(body);
  if(cached) return cached;
  const edge=Math.min(body.x,body.y,game.size-body.x,game.size-body.y)-12;
  let limit=Math.min(edge,body.r+320);
  // The whole orbit must clear the outline, inner voids and corridor walls.
  for(const [a,b] of game.arena?.edges??[]) {
    limit=Math.min(limit,distanceToWall(a,b,body)-12);
  }
  for(const neighbor of nearNavigationBodies(body,body.r+460)) {
    if(neighbor!==body) limit=Math.min(limit,dist(body,neighbor)-neighbor.r-24);
  }
  const max=Math.floor(Math.max(body.r+16,limit));
  const min=Math.min(max,body.r+(max-body.r>=68?52:24));
  const bounds={min,max,initial:Math.round(min+Math.min(56,(max-min)*.45))};
  runtime.patrolRadii.set(body,bounds);
  return bounds;
}
function patrolOrbit(unit,order,dt) {
  const body=orbitalBody(order);
  if(!canOrbit(unit,body)) {finish(unit);return;}
  const {min,max,initial}=patrolLimits(body);
  const radius=order.star!==undefined?satelliteOrbitRadius(body):clamp(order.radius??initial,min,max);
  if(radius===null) {finish(unit);return;}
  const speed=unitSpeed(unit);
  if(unit.mode!=='patrol') {
    if(!order.entry) {
      const angle=Math.atan2(unit.y-body.y,unit.x-body.x)+(order.spacing||0);
      order.entry={x:body.x+Math.cos(angle)*radius,y:body.y+Math.sin(angle)*radius};
    }
    if(!navigate(unit,order.entry,dt,8)) return;
    unit.mode='patrol';
    unit.orbitAngle=Math.atan2(unit.y-body.y,unit.x-body.x);
    unit.orbitRadius=dist(unit,body);
  }
  const glide=clamp(radius-unit.orbitRadius,-speed*.48*dt,speed*.48*dt);
  unit.orbitRadius+=glide;
  const tangent=Math.min(order.patrolSpeed??speed*.62,speed*.70)*stellarSpeedFactor(unit);
  const arc=Math.min(.65,tangent/unit.orbitRadius)*dt;
  unit.orbitAngle=(unit.orbitAngle+arc)%TAU;
  const x=body.x+Math.cos(unit.orbitAngle)*unit.orbitRadius;
  const y=body.y+Math.sin(unit.orbitAngle)*unit.orbitRadius;
  const turning=turnDelta(unit.angle,Math.atan2(y-unit.y,x-unit.x));
  unit.angle+=clamp(turning,-5.7*dt,5.7*dt);
  unit.travelSpeed=Math.hypot(x-unit.x,y-unit.y)/dt;
  unit.x=x;unit.y=y;
  if(unit.queue.length) {
    order.arc=(order.arc||0)+arc;
    if(order.arc>=TAU) finish(unit);
  }
}
function extractionEfficiency(planet) {
  return Math.max(.2,1/(1+Math.max(0,planet.orbiters.length-planet.capacity)*.48));
}
const depositGrade=(planet,resource)=>.55+.45*Math.sqrt(clamp(planet.reserves[resource]/(planet.original[resource]||1),0,1));
function updateLogistics() {
  const assigned=runtime.assignedPlanets??=new Set(game.planets.filter(planet=>planet.assigned.length||planet.orbiters.length));
  for(const planet of assigned) {
    planet.orbiters=[];
    planet.assigned=[];
  }
  assigned.clear();
  for(const unit of game.units) {
    if(!alive(unit)||unit.current?.type!=='gather') continue;
    const planet=planetAt(unit.current.planet);
    if(!canMinePlanet(unit.owner,planet)) continue;
    planet.assigned.push(unit.id);
    if(unit.mode==='orbit') planet.orbiters.push(unit.id);
    assigned.add(planet);
  }
  for(const planet of assigned) {
    for(const [index,id] of planet.assigned.entries()) {
      const unit=at(id);
      unit.orbitBand=Math.floor(index/planet.capacity);
      unit.orbitSlot=index%planet.capacity;
    }
  }
  const influenced=runtime.influencedPlanets??=new Set(game.planets.filter(planet=>planet.controlled.length||planet.influence!=null));
  const candidates=new Set(assigned);
  if(game.time%4<=.8) {
    for(const planet of influenced) candidates.add(planet);
    const grid=runtime.staticGrid,visited=new Set();
    for(const entity of [...game.buildings,...game.units]) {
      if(!alive(entity)||(entity.structure?entity.build<1:!UNIT[entity.kind].attack)) continue;
      const x=Math.floor(entity.x/grid.step),y=Math.floor(entity.y/grid.step),key=grid.key(x,y);
      if(visited.has(key)) continue;
      visited.add(key);
      for(const planet of grid.box(x*grid.step-800,y*grid.step-800,(x+1)*grid.step+800,(y+1)*grid.step+800)) {
        candidates.add(planet);
      }
    }
  }
  for(const planet of candidates) {
    updatePlanetInfluence(planet);
    if(planet.controlled.length) influenced.add(planet);
    else influenced.delete(planet);
  }
}
function updatePlanetInfluence(planet) {
  const influence=new Map();
  for(const entity of runtime.dynamicGrid.near(planet,800)) {
    const distance=dist(entity,planet);
    if(!alive(entity)||distance>800) continue;
    let strength=0;
    if(entity.structure&&entity.build>=1) strength=entity.kind==='base'?5:entity.kind==='turret'?3:2.5;
    if(!entity.structure&&UNIT[entity.kind].attack) strength=faction(entity.owner).tech.conquest?2:1.25;
    if(strength) influence.set(entity.owner,(influence.get(entity.owner)||0)+strength*(1-distance/880));
  }
  const scores=[...influence.entries()].sort((a,b)=>b[1]-a[1]);
  planet.controlled=scores.map(([owner])=>owner);
  planet.influence=scores[0]&&scores[0][1]>=.95&&(!scores[1]||scores[0][1]>scores[1][1]*1.14)?scores[0][0]:null;
}
function dominationCounts() {
  if(game.dominationTotals) return new Map(game.dominationTotals);
  const counts=new Map();
  for(const {controller} of game.planets) {
    if(controller!=null&&!faction(controller)?.defeated) counts.set(controller,(counts.get(controller)||0)+1);
  }
  return counts;
}
function dominationStanding(owner,counts=dominationCounts()) {
  const allies=game.players.filter(player=>!player.defeated&&player.id!==owner&&ally(owner,player.id));
  const own=counts.get(owner)||0;
  const allied=sum(allies.map(player=>counts.get(player.id)||0));
  return {own,allied,total:own+allied,hasAllies:allies.length>0,allies};
}
const dominationRequired=()=>Math.ceil((game.planetCount??game.planets.length)*dominationPercent(game.config.domination)/100);
function deliverCargo(unit,dt) {
  if(unit.cargo<=0||unit.cargoType===null) return true;
  const dock=at(unit.drop);
  const invalidDock=unit.drop!==null&&(!compatibleDock(dock,unit.owner,unit.cargoType)||!dockHasSpace(dock,unit.cargoType,unit.cargo));
  const check=game.time>=(unit.routeCheck||0)||unit.routeLayout!==runtime.layoutVersion||invalidDock;
  if(check) {
    const requested=unit.current?.type==='unload'?at(unit.current.target):null;
    const route=compatibleDock(requested,unit.owner,unit.cargoType)&&dockHasSpace(requested,unit.cargoType,unit.cargo)?
      {building:requested,distance:pathDistance(unit,requested)}:bestDrop(unit.owner,unit.cargoType,unit);
    const id=route?.building.id??null;
    if(unit.drop!==id) { unit.nav=null; unit.unloadAt=null; }
    unit.drop=id;
    unit.routeCheck=game.time+2.1+(unit.id%5)*.16;
    unit.routeLayout=runtime.layoutVersion;
    if(route) unit.tripExpected=route.distance;
  }
  const destination=at(unit.drop);
  if(!alive(destination)) {
    if(unit.mode!=='wait') {
      const cargo=RES[unit.cargoType].short.toLowerCase();
      notifyPlayer(unit.owner,unit.cargoType===1?'Cargueiro aguardando uma doca de suprimentos.':
        'Cargueiro com '+cargo+' aguardando um posto com espaço e refinaria compatível em operação.','warn');
    }
    unit.mode='wait';
    cancelWarp(unit);
    return false;
  }
  if(unit.tripStart===null) unit.tripStart=game.time;
  unit.mode='delivery';
  if(!navigate(unit,destination,dt,destination.r+16)) return false;
  const p=faction(unit.owner);
  const resource=unit.cargoType;
  if(resource!==1) {
    if(unit.unloadAt===null||unit.unloadAt===undefined) {
      unit.unloadAt=game.time+(p.tech.pe01?.85:1)/(p.tech.industry?1.4:1);
      return false;
    }
    if(game.time<unit.unloadAt) return false;
  }
  const delivery={resource,amount:unit.cargo,planet:unit.cargoPlanet,seconds:game.time-unit.tripStart};
  if(resource===1) {
    creditProduction(p,1,unit.cargo);
    p.totalDelivered+=unit.cargo;
    p.battle.delivered[resource]+=unit.cargo;
    recordDelivery(p,delivery,destination);
  } else {
    destination.ore??={};
    destination.ore[resource]??=[];
    destination.ore[resource].push({...delivery,owner:unit.owner,remaining:unit.cargo});
  }
  unit.drop=null;
  unit.cargo=0;
  unit.cargoType=null;
  unit.cargoPlanet=null;
  unit.tripStart=null;
  unit.unloadAt=null;
  unit.nav=null;
  unit.orbitIngress=null;
  unit.mode='approach';
  return true;
}
// The HUD reads the same active assignment as the simulation, without
// recalculating priorities or advancing the order during a delivery.
function assignedResource(unit) {
  const order=unit.current;
  if(unit.kind!=='worker'||order?.type!=='gather') return null;
  if(order.resource!=='auto') return order.resource;
  if(unit.cargo>0 && unit.cargoType!=null) return unit.cargoType;
  const preferred=order.preferredResource;
  if(preferred!=null && planetAt(order.planet)?.reserves[preferred]>0) return preferred;
  return order.selected??null;
}

function gather(unit,order,dt) {
  const planet=planetAt(order.planet);
  if(!planet) {finish(unit);return;}
  if(!canMinePlanet(unit.owner,planet)) {
    if(unit.cargo>0&&!deliverCargo(unit,dt)) return;
    finish(unit);return;
  }
  let resource=order.resource;
  if(resource==='auto') {
    const preferred=planet.reserves[order.preferredResource]>0?order.preferredResource:null;
    if(unit.cargo<=0&&!planet.reserves[order.selected]) order.selected=preferred??miningResourcePriorities(unit.owner,planet)[0]??null;
    resource=preferred??unit.cargoType??order.selected;
  }
  const exhausted=resource===null||!planet.reserves[resource];
  if(unit.cargo>0&&(unit.mode==='delivery'||unit.mode==='wait'||exhausted||unit.cargoType!==resource||unit.cargo>=cargoCapacity(unit))) {
    if(deliverCargo(unit,dt)&&unit.queue.length) finish(unit);
    return;
  }
  if(exhausted) {
    if(order.resource==='auto'||order.retarget&&faction(unit.owner).human) {
      const candidate=resource===null?null:nextMiningWorld(unit,planet,resource);
      if(candidate) {
        order.planet=candidate.id;
        unit.mode='approach';
        unit.nav=null;
        unit.orbitIngress=null;
        return;
      }
    }
    finish(unit);
    return;
  }
  const radius=planet.r+32+unit.orbitBand*19;
  const drift=.38/Math.sqrt(1+unit.orbitBand*.24);
  const lane=TAU*unit.orbitSlot/planet.capacity+unit.orbitBand*.8+game.time*drift;
  if(unit.mode!=='orbit') {
    unit.mode='approach';
    if(!unit.orbitIngress) {
      const angle=Math.atan2(unit.y-planet.y,unit.x-planet.x)+(unit.orbitSlot%5-2)*.13;
      unit.orbitIngress={x:planet.x+Math.cos(angle)*(radius+8),y:planet.y+Math.sin(angle)*(radius+8)};
    }
    if(!navigate(unit,unit.orbitIngress,dt,13)) return;
    unit.orbitIngress=null;
    unit.mode='orbit';
    unit.orbitAngle=Math.atan2(unit.y-planet.y,unit.x-planet.x);
    unit.orbitRadius=dist(unit,planet);
    unit.drop=null;
  }
  const difference=Math.atan2(Math.sin(lane-unit.orbitAngle),Math.cos(lane-unit.orbitAngle));
  unit.orbitAngle+=dt*(drift+clamp(difference*1.8,-.30,.65))*stellarSpeedFactor(unit);
  unit.orbitRadius+=(radius-unit.orbitRadius)*Math.min(1,dt*3);
  const x=planet.x+Math.cos(unit.orbitAngle)*unit.orbitRadius;
  const y=planet.y+Math.sin(unit.orbitAngle)*unit.orbitRadius;
  unit.angle=Math.atan2(y-unit.y,x-unit.x);
  unit.x=x;
  unit.y=y;
  const p=faction(unit.owner);
  const hazard=((planet.hazard&&game.hazardUntil>game.time)||planet.type===2)&&
    Math.sin(game.time*.7+planet.seed*.013)>.82;
  const rate=HARVEST_RATES[resource]*planet.rate*extractionEfficiency(planet)*depositGrade(planet,resource)*
    (isAdmiralAI(p)?1.25:1)*(p.civ===2?1.15:1)*(1+borgSupportBonus(unit))*(p.tech.mining?1.25:1)*(p.tech.deep_mining?1.20:1)*
    (resource===1?supplyEfficiency(p.tech):1)*(hazard?.58:1);
  const depletion=p.tech.pe04?.92:1;
  const extracted=Math.min(planet.reserves[resource]/depletion,cargoCapacity(unit)-unit.cargo,rate*dt);
  unit.cargoType=resource;
  unit.cargoPlanet=planet.id;
  unit.cargo+=extracted;
  planet.reserves[resource]-=extracted*depletion;
  if(planet.reserves[resource]<=.001) {
    planet.reserves[resource]=0;
    const owners=new Set(planet.assigned.map(id=>at(id)?.owner).filter(id=>id!==undefined));
    owners.add(unit.owner);
    for(const owner of owners) notifyPlayer(owner,planet.name+' esgotou '+RES[resource].name.toLowerCase()+'.','warn');
  }
}

function scanDuration(owner,planet,orbiters=1) {
  const player=faction(owner),{tech}=player;
  const improvement=Object.keys(SCAN_RESEARCH_TIMES).findLast(key=>tech[key]);
  const soloSeconds=SCAN_RESEARCH_TIMES[improvement]??300;
  const size=planet.giant?'giant':planet.small?'small':'standard';
  // Each extra ship adds 90% of the previous bonus, keeping the fleet bonus below 2×.
  const memory=player.surveyMemory?.[planet.id];
  if(tech.ip03&&memory?.until>game.time) orbiters=Math.max(orbiters,memory.count);
  const speed=2-.9**Math.max(0,orbiters-1);
  return soloSeconds/speed*(isAdmiralAI(player)?.65:1)*SCAN_SIZE_FACTOR[size];
}
const activeScanner = unit => unit.mode==='scan'&&unit.current?.type==='scan'&&alive(unit)&&shipOperational(unit);
function scanProgress(unit,planet) {
  const player=faction(unit.owner);
  return canSurveyPlanet(unit.owner,planet)?player.surveys[planet.id]||0:1;
}
function scanPlanet(unit,order,dt) {
  const planet=planetAt(order.planet);
  if(!UNIT[unit.kind].scan||!canSurveyPlanet(unit.owner,planet)) {finish(unit);return;}
  const p=faction(unit.owner);

  const {min,max,initial}=patrolLimits(planet);
  const radius=clamp(initial+(p.tech.sensor?34:0)+(p.civ===0?10:0)+
    (p.tech.stellar_mapping?24:0)+(unit.id%3)*8,min,max);
  // Reacquire the orbit if a saved order still targets the old, wider circle.
  if(game.arena&&((order.scanEntry&&dist(order.scanEntry,planet)>max+.01)||
      (unit.mode==='scan'&&order.scanRadius>max+8))) {
    delete order.scanEntry;
    delete order.scanAngle;
    unit.mode='move';
    unit.nav=null;
  }
  if(unit.mode!=='scan'||!Number.isFinite(order.scanAngle)) {
    if(!order.scanEntry) {
      const angle=Math.atan2(unit.y-planet.y,unit.x-planet.x);
      order.scanEntry={x:planet.x+Math.cos(angle)*radius,y:planet.y+Math.sin(angle)*radius};
    }
    if(!navigate(unit,order.scanEntry,dt,7)) return;
    unit.mode='scan';
    order.scanAngle=Math.atan2(unit.y-planet.y,unit.x-planet.x);
    order.scanRadius=dist(unit,planet);
    delete order.scanEntry;
  }

  order.scanRadius+=clamp(radius-order.scanRadius,-55*dt,55*dt);
  order.scanAngle=(order.scanAngle+.47*dt*stellarSpeedFactor(unit))%TAU;
  const x=planet.x+Math.cos(order.scanAngle)*order.scanRadius;
  const y=planet.y+Math.sin(order.scanAngle)*order.scanRadius;
  unit.angle+=clamp(turnDelta(unit.angle,order.scanAngle+Math.PI/2),-5.7*dt,5.7*dt);
  unit.travelSpeed=Math.hypot(x-unit.x,y-unit.y)/dt;
  unit.x=x;unit.y=y;

}

function advanceSurveys(dt) {
  const surveys=new Map();
  const domination=game.config.victory==='domination';
  for(const unit of game.units) {
    if(!activeScanner(unit)) continue;
    const planet=planetAt(unit.current.planet);
    const player=faction(unit.owner);
    if(!canSurveyPlanet(player.id,planet)) continue;
    const key=player.id+':'+planet.id;
    if(!surveys.has(key)) surveys.set(key,{player,planet,orbiters:[]});
    surveys.get(key).orbiters.push(unit);
  }
  const completed=[];
  for(const survey of surveys.values()) {
    const {player,planet,orbiters}=survey;
    if(player.tech.ip03) {
      const saved=(player.surveyMemory??={})[planet.id];
      if(!saved||saved.until<=game.time||orbiters.length>=saved.count)
        player.surveyMemory[planet.id]={count:orbiters.length,until:game.time+120};
    }
    const duration=scanDuration(player.id,planet,orbiters.length),prior=player.surveys[planet.id]||0;
    const progress=prior+dt/duration;
    if(progress<1-1e-9) player.surveys[planet.id]=progress;
    else completed.push({...survey,remaining:(1-prior)*duration});
  }
  completed.sort((a,b)=>a.remaining-b.remaining||a.player.id-b.player.id);
  for(const {player,planet,orbiters} of completed) {
    const firstSurvey=!hasOwnSurvey(player.id,planet);
    delete player.surveys[planet.id];
    if(player.surveyMemory) delete player.surveyMemory[planet.id];
    player.knowledge[planet.id]=3;
    if(firstSurvey) {player.scanCount++;runtime.knowledgeVersion++;}
    if(domination) planet.controller=player.id;
    if(player.human) runtime.scanFlashes.set(planet.id,game.time);
    if(firstSurvey&&planet.anomaly) {
      player.bank[3]+=95;
      player.reports.push({planet:planet.id,note:'Anomalia catalogada · 95 minerais raros recuperados'});
    }
    notifyPlayer(player.id,planet.name+(domination?' dominado':' escaneado')+
      (firstSurvey&&planet.anomaly?' · anomalia científica catalogada':'')+'.','survey','survey');
    for(const unit of orbiters) finish(unit);
    if(domination) {
      updateVictory();
      if(game.result||game.lanWinners) break;
    }
  }
}

function explore(unit) {
  const p=faction(unit.owner);
  if(unit.autoScout==='autoScan') {
    const domination=game.config.victory==='domination';
    const reserved=new Set(unitsOf(p.id).filter(s=>s.id!==unit.id&&s.current?.type==='scan').map(s=>s.current.planet));
    const candidates=game.planets.filter(planet=>p.knowledge[planet.id]>0&&canSurveyPlanet(p.id,planet)&&!reserved.has(planet.id)&&
      (domination?planet.controller==null||!ally(p.id,planet.controller):p.human||!reservedByHuman(planet)&&planet.reserves.some(amount=>amount>15)));
    candidates.sort((a,b)=>(domination?Number(a.controller!=null)-Number(b.controller!=null):0)||dist(a,unit)-dist(b,unit));
    if(candidates[0]) {
      unit.current={type:'scan',planet:candidates[0].id,automatic:true};
      unit.mode='travel';
      unit.nav=null;
      return;
    }
  }
  const sectors=game.fogCells;
  const maps=game.config.vision?game.players.filter(other=>ally(p.id,other.id)):[p];
  const explored=index=>maps.some(other=>other.explored[index]);
  let best=null,bestScore=Infinity;
  for(let i=0;i<47;i++) {
    const x=Math.floor(randomState(game)*sectors), y=Math.floor(randomState(game)*sectors);
    if(explored(y*sectors+x)) continue;
    const point={x:(x+.5)*FOG_SIZE,y:(y+.5)*FOG_SIZE};
    const distance=dist(unit,point);
    if(distance<210||distance>bestScore) continue;
    best=point;
    bestScore=distance;
  }
  if(!best) {
    // Native typed-array search skips whole stretches of explored space.
    let index=p.explored.indexOf(0);
    while(index>=0&&maps.length>1&&explored(index)) index=p.explored.indexOf(0,index+1);
    if(index<0) {
      if(unit.autoScout==='explore'||p.human&&unit.autoScout==='autoScan'&&
        !game.planets.some(planet=>canSurveyPlanet(p.id,planet))) unit.autoScout=false;
      unit.wake=game.time+3;
      return;
    }
    best={x:(index%sectors+.5)*FOG_SIZE,y:(Math.floor(index/sectors)+.5)*FOG_SIZE};
  }
  unit.current={type:'move',...best,automatic:true};unit.mode='travel';
}

function defensiveGroup(ship) {
  let count=1;
  for(const other of runtime.dynamicGrid.candidates(ship,200)) {
    if(other!==ship&&other.owner===ship.owner&&!other.structure&&alive(other)&&UNIT[other.kind].attack&&
      dist(ship,other)<=200&&++count===4) return true;
  }
  return false;
}
function emergencyProtocol(base) {
  if(base.kind==='base'&&base.build>=1&&base.hp>0&&base.hp<base.maxHp*.3&&
    !(base.emergencyReady>game.time)&&faction(base.owner).tech.ec02) {
    base.emergencyUntil=game.time+15;
    base.emergencyReady=game.time+180;
    notifyPlayer(base.owner,'Estação · Proteção emergencial ativa por 15 s.','warn');
  }
}
function applyDamage(attacker,target,damage,kind,splash=false) {
  let critical=false;
  if(!alive(target)) return;
  if(attacker?.boosts) {
    if(target.boosts&&attacker.owner!==target.owner) {
      faction(attacker.owner).fleetCombatUntil=faction(target.owner).fleetCombatUntil=game.time+5;
    }
    if(!target.meteor&&growthTrait(faction(target.owner),3)&&randomState(game)<.1) return;
    if(!target.meteor&&legacyGrowthTrait(faction(attacker.owner),1)) damage*=1.15;
    if(target.boosts&&attacker.kind==='tactical'&&target.kind==='frigate') damage*=1.15;
    if(target.boosts) {attacker.lastVictim=target.owner;attacker.lastDamageTime=game.time;}
    const strike=splash?damage:growthStrike(attacker,damage);
    critical=strike>damage;
    damage=strike;
  }
  if(target.meteor) {
    if(attacker?.boosts) growthHitNumber(target,Math.min(target.hp,damage),critical);
    hitMeteor(attacker,target,damage);return;
  }
  if(target.boosts) {
    if(attacker?.kind==='heavy'&&!splash&&hostile(attacker.owner,target.owner)) {
      for(const other of runtime.dynamicGrid.candidates(target,100)) {
        if(other!==target&&other.boosts&&alive(other)&&hostile(attacker.owner,other.owner)&&dist(other,target)<=100)
          applyDamage(attacker,other,damage*.25,kind,true);
      }
    }
    if(runtime.dynamicGrid.candidates(target,400).some(u=>u!==target&&u.kind==='flagship'&&alive(u)&&
        ally(u.owner,target.owner)&&dist(u,target)<=400)) damage*=.9;
  }
  const p=faction(target.owner);
  if(target.kind==='base') {
    emergencyProtocol(target);
    if(target.emergencyUntil>game.time) damage*=.8;
  }
  if(!target.structure&&p.tech.po02&&UNIT[target.kind].tug&&target.current?.latched) damage*=.85;
  if(!target.structure&&p.tech.bm02&&UNIT[target.kind].attack&&defensiveGroup(target)) damage*=.95;
  if(civBonus(p,2)&&!target.structure) {
    const a=target.adapt[kind]||{value:0,time:0};
    if(a.time<game.time) a.value*=Math.exp(-(game.time-a.time)/7);
    damage*=1-a.value;
    a.value=Math.min(p.tech.adapt?.49:.35,a.value+(p.tech.adapt?.055:.035));
    a.time=game.time+4;
    target.adapt[kind]=a;
  }
  const absorbed=Math.min(target.shield,damage);
  const damageToHull=(damage-absorbed)*(p.tech.armor?.82:1);
  if(target.boosts) growthHitNumber(target,absorbed+Math.min(target.hp,damageToHull),critical);
  target.shield-=absorbed;
  if(attacker) {
    const attackerFaction=faction(attacker.owner);
    if(!p.human&&visibleEntity(p.id,attacker)) remember(p,attacker.owner,"raid",target.structure?-3:-1);
    attackerFaction.combatScore=(attackerFaction.combatScore||0)+absorbed+Math.min(target.hp,damageToHull);
    p.combatSignal={x:target.x,y:target.y,time:game.time,attacker:attacker.owner};
    const humanCombat=(p.human||attackerFaction.human)&&hostile(attacker.owner,target.owner);
    if(humanCombat) {
      const alert={x:target.x,y:target.y,until:game.time+8};
      if(game.config.lan) {
        if(p.human) p.combatAlert=alert;
        if(attackerFaction.human) attackerFaction.combatAlert=alert;
      } else runtime.combatAlert=alert;
    }
    const nextAlert=game.config.lan?(p.nextAttackAlert||0):runtime.nextAttackAlert;
    if(humanCombat&&p.human&&game.time>=nextAlert) {
      runtime.nextAttackAlert=game.time+9;
      if(game.config.lan) p.nextAttackAlert=runtime.nextAttackAlert;
      const name=target.structure?BUILD[target.kind].name:unitName(p.civ,target.kind);
      notifyPlayer(p.id,'Ataque inimigo · '+name+' sob fogo · '+sectorName(target),'warn','attack','Militar');
    }
  }
  target.hp-=damageToHull;
  if(target.kind==="base") emergencyProtocol(target);
  target.lastHit=game.time;
  if(target.hp<=0) {
    if(game.config.victory==='growth'&&attacker&&!target.structure&&hostile(attacker.owner,target.owner))
      rewardGrowthKill(faction(attacker.owner),target,attacker);
    if(attacker) faction(attacker.owner).battle[target.structure?'structuresDestroyed':'shipsDestroyed']++;
    destroy(target);
  }
}
function logShipLoss(kind,time,count=1,silent=false) {
  const logs=game.logs;
  const index=logs.findLastIndex(log=>log.type==='ship-loss'&&log.kind===kind&&time-log.time<=5);
  if(index>=0) count+=logs.splice(index,1)[0].count;
  const loss={type:'ship-loss',kind,time,count,message:unitName(human().civ,kind)+' · ↓ '+number(count)};
  appendLog(loss);
  if(!silent&&typeof showShipLoss==='function') showShipLoss(loss);
}
function destroy(target,{announce=true,scuttled=false}={}) {
  target.hp=0;
  const p=faction(target.owner);
  if(!target.structure) {
    const route=target.current;
    if(!scuttled&&p.tech.cc02&&UNIT[target.kind].trade&&route?.type==='trade'&&route.departed&&
      canTradeRoute(p.id,at(route.from),at(route.target))) {
      const payout=Math.floor(tradeIncome(p,at(route.from),at(route.target))*.25);
      creditProduction(p,1,payout);
      notifyPlayer(p.id,'Seguro comercial · +'+payout+' suprimentos.');
    }
    p.battle.shipsLost++;
    if(!p.human&&UNIT[target.kind].attack) {
      const previous=p.aiGoals.loss;
      const count=previous&&game.time-previous.start<30?previous.count+1:1;
      p.aiGoals.loss={start:count===1?game.time:previous.start,count};
      if(count>=3) p.aiGoals.regroupUntil=game.time+22;
    }
    if(p.human) {
      if(typeof recordLanNotice==='function') recordLanNotice(p.id,unitName(p.civ,target.kind),'ship-loss',null,{kind:target.kind,time:game.time});
      else logShipLoss(target.kind,game.time);
    }
  }
  if(target.structure) {
    runtime.layoutVersion++;
    p.battle.structuresLost=(p.battle.structuresLost||0)+1;
  }
  if((game.config.victory==='horde'&&p.hordeStation===target.id)||
    (game.config.victory==='suddenBase'&&p.initialBase===target.id)||
    (game.config.victory==='sudden'&&p.mothership===target.id)) runtime.nextVictory=0;
  runtime.effects.push({type:'explosion',x:target.x,y:target.y,time:game.time,style:CIVS[p.civ].weapon,size:target.r});
  if(p.human&&(target.structure||announce&&target.cargo>1)) {
    const lostCapacity=!game.config.noHangars&&target.structure&&target.build>=1&&BUILD[target.kind].capacity;
    const message=lostCapacity?'Hangar destruído · capacidade de '+populationCapacity(p.id)+' naves.':
      target.structure?BUILD[target.kind].name+' perdida.':'Cargueiro destruído. '+number(target.cargo)+' unidades de carga perdidas.';
    notifyPlayer(p.id,message,'warn','warn','Militar');
  }
  reindex();
}
function canScuttle(owner,target) {
  const player=faction(owner);
  return player&&!player.defeated&&!game.result&&!game.lanWinners&&alive(target)&&target.owner===owner&&
    Object.hasOwn(target.structure?BUILD:UNIT,target.kind);
}
function scuttleEntities(owner,targets) {
  const owned=[...new Set(targets)].filter(target=>canScuttle(owner,target));
  const bulk=owned.length>1;
  for(const target of owned) {
    const p=faction(owner);
    if(target.structure&&target.build>=1) {
      const salvage=target.converted&&p.tech.po03;
      costFor(p,'build',target.kind).forEach((value,i)=>{
        p.bank[i]+=Math.floor(value*(salvage?.35:!target.converted&&i===0&&p.tech.rf04?.08:0));
      });
    }
    destroy(target,{announce:!bulk,scuttled:true});
  }
  if(bulk) notifyPlayer(owner,'Autodestruição concluída · '+number(owned.length)+' unidades.','warn','warn','Militar');
  return owned.length>0;
}
const protectedByConversionArea = target => Boolean(target.structure&&enemyConversionPort(target));
const attackable = (attacker,target,respectTreaty=true) => alive(target)&&
  (target.meteor||canDetectEntity(attacker.owner,target)&&
    (respectTreaty?hostile(attacker.owner,target.owner):opposed(attacker.owner,target.owner))&&!protectedByConversionArea(target));
const weaponsReady=unit=>!(unit.formUntil>game.time)&&!unit.fusion&&!unit.cloak&&game.time>=(unit.uncloakAt||0);
function fireAt(unit,target,dt=SIMULATION_STEP,damageFactor=1) {
  const def=defFor(unit);
  const p=faction(unit.owner);
  if(!def.attack||!unit.structure&&!shipOperational(unit)||unit.attackAt>game.time||!attackable(unit,target)||
    unit.warp&&unit.warp!=='idle'||!weaponsReady(unit)) return;
  const reach=combatRange(unit);
  if(dist(unit,target)>reach+target.r) return;
  unit.lastFire=game.time;
  if(!def.continuous) unit.attackAt=game.time+def.fire/(unit.boosts?growthFireRate(unit):1)/(!unit.structure&&p.tech.fire_control?1.15:1);
  const military=!unit.structure&&def.attack;
  const siege=military&&target.structure&&p.tech.bm06;
  const intercept=military&&def.index<5&&p.tech.bm07&&!target.meteor&&!target.structure&&isHeavyShip(UNIT[target.kind]);
  const damage=(unit.boosts?growthDamage(unit):1)*(siege?1.15:intercept?1.12:1)*def.attack*(civBonus(p,1)?1.1:1)*(p.tech.weapons?1.25:1)*(unit.kind==='turret'&&p.tech.defense_grid?1.25:1)*
    (1+borgSupportBonus(unit));
  if(!unit.structure&&!unit.nav&&unit.mode!=='patrol') unit.angle=Math.atan2(target.y-unit.y,target.x-unit.x);
  if(def.continuous) {
    if(p.tech.tl04&&damageFactor===1&&!target.structure&&!target.meteor) {
      target.thermalUntil=game.time+dt*(faction(target.owner).tech.bm08&&UNIT[target.kind].attack?1.6:2);
    }
    applyDamage(unit,target,damage*dt*damageFactor,def.damage);
    return;
  }
  const guided=unit.kind==='turret'&&p.tech.guided_missiles;
  const kind=guided?'torpedo':def.damage;
  if(guided) {
    const angle=Math.atan2(target.y-unit.y,target.x-unit.x);
    game.guidedMissiles.push({id:game.nextId++,owner:unit.owner,target:target.id,angle,damage:damage*1.20,
      x:unit.x+Math.cos(angle)*unit.r*.7,y:unit.y+Math.sin(angle)*unit.r*.7,left:GUIDED_MISSILE_LIFETIME});
  } else {
    runtime.effects.push({type:'shot',x:unit.x,y:unit.y,toX:target.x,toY:target.y,time:game.time,style:CIVS[p.civ].weapon,kind});
    applyDamage(unit,target,damage,kind);
  }
  if(typeof playCombat==='function'&&visibleEntity(human().id,unit)) playCombat(p.civ,kind);
}
function interceptMissile(missile) {
  for(const b of runtime.dynamicGrid.candidates(missile,650)) {
    if(b.kind!=='turret'||!alive(b)||b.build<1||b.interceptReady>game.time||!faction(b.owner).tech.pd04||
      !hostile(b.owner,missile.owner)||dist(b,missile)>combatRange(b)) continue;
    b.interceptReady=game.time+12;
    runtime.effects.push({type:'shot',x:b.x,y:b.y,toX:missile.x,toY:missile.y,time:game.time,style:CIVS[faction(b.owner).civ].weapon,kind:'feixe'});
    return true;
  }
  return false;
}
function advanceGuidedMissiles(dt) {
  game.guidedMissiles=game.guidedMissiles.filter(missile=>{
    const target=at(missile.target);
    if(attackable(missile,target)&&missile.left>0&&!interceptMissile(missile)) {
      const gap=dist(missile,target),step=Math.min(dt,missile.left)*GUIDED_MISSILE_SPEED*(faction(missile.owner).tech.pd02?1.2:1);
      if(gap<=step+target.r) {
        runtime.effects.push({type:'impact',x:target.x,y:target.y,time:game.time,style:CIVS[faction(missile.owner).civ].weapon,
          size:Math.min(20,target.r),meteor:Boolean(target.meteor)});
        applyDamage(missile,target,missile.damage,'torpedo');
      } else if(missile.left>dt) {
        runtime.shipPoses.set(missile.id,{x:missile.x,y:missile.y,angle:missile.angle});
        missile.angle=Math.atan2(target.y-missile.y,target.x-missile.x);
        missile.x+=Math.cos(missile.angle)*step;
        missile.y+=Math.sin(missile.angle)*step;
        missile.left-=dt;
        return true;
      }
    }
    runtime.shipPoses.delete(missile.id);
    return false;
  });
}
function combatRange(entity) {
  const p=faction(entity.owner);
  return (entity.boosts?1+.1*(entity.boosts.range||0):1)*(entity.kind==='laserTower'&&p.tech.tl02?1.08:1)*(defFor(entity).reach||0)*(civBonus(p,3)?1.13:1)*(entity.kind==='turret'&&p.tech.targeting?1.15:1);
}
function acquire(entity,rangeLimit,excluded=null,sensorsOnly=false) {
  let best=null,distance=rangeLimit,preferred=false;
  const priority=entity.kind==='turret'&&faction(entity.owner).tech.pd01&&entity.priority;
  for(const meteor of game.meteors) {
    if(sensorsOnly||meteor===excluded||!alive(meteor)) continue;
    const approach=dist(entity,meteor)-meteor.r;
    if(approach<distance) {best=meteor;distance=approach;}
  }
  const nearby=runtime.dynamicGrid.candidates(entity,rangeLimit+48);
  const mode=entity.boosts&&faction(entity.owner).growthTarget;
  if(mode&&mode!=='nearest'&&!sensorsOnly) return growthTarget(entity,rangeLimit,nearby,excluded)||best;
  let targets=nearby;
  if(nearby.length>24) {
    const groups=runtime.targetGroups??=new WeakMap();
    if(!groups.has(nearby)) groups.set(nearby,new Map());
    const group=groups.get(nearby);
    if(!group.has(entity.owner)) group.set(entity.owner,nearby.filter(o=>o.owner!==entity.owner));
    targets=group.get(entity.owner);
  }
  for(const other of targets) {
    if(other===excluded||entity.owner===other.owner||sensorsOnly&&!visibleEntity(entity.owner,other)||other.warp==='cruise') continue;
    const dx=entity.x-other.x,dy=entity.y-other.y;
    const def=UNIT[other.kind];
    const match=priority&&def&&priority===(def.attack?(isHeavyShip(def)?'heavy':'light'):'support');
    if(preferred&&!match||dx*dx+dy*dy>=((match&&!preferred?rangeLimit:distance)+other.r)**2||!attackable(entity,other)) continue;
    if(match&&!preferred) {preferred=true;distance=rangeLimit;}
    const d=dist(entity,other)-other.r;
    if(d<distance) { best=other;distance=d; }
  }
  return best;
}
const cloakReady=unit=>shipOperational(unit)&&unit.energy>=15&&game.time>=unit.uncloakAt;
function turnCloak(unit,enabled=!unit.cloak) {
  const p=faction(unit.owner);
  if(!p.tech.cloak||!canUseTacticalSystems(unit)) return false;
  if(unit.cloak===enabled) return true;
  if(enabled&&!cloakReady(unit)) return false;
  unit.cloak=enabled;
  if(!enabled) unit.uncloakAt=game.time+1.6;
  return true;
}
function assimilate(unit,order,dt) {
  const p=faction(unit.owner);
  const target=at(order.target);
  if(p.civ!==2||!p.tech.assimilate||!canUseTacticalSystems(unit)||!alive(target)||target.structure||target.kind==='mothership'||
    !hostile(unit.owner,target.owner)||target.hp>target.maxHp*.30||populationCommitted(p.id)>=populationCapacity(p.id)||
    target.warp==='cruise'||!canDetectEntity(unit.owner,target)) {finish(unit);return;}
  if(!weaponsReady(unit)) return;
  if(dist(unit,target)>118||unit.warp!=='idle') {
    if(order.progress) {finish(unit);return;}
    navigate(unit,target,dt,96);return;
  }
  if(unit.lastHit>game.time-.65&&unit.lastHit>(order.started||0)) {finish(unit);return;}
  if(!order.started) {
    if(unit.energy<42||game.time<(unit.assimilateAt||0)) {finish(unit);return;}
    unit.energy-=42;
    unit.assimilateAt=game.time+31;
    order.started=game.time;
  }
  order.progress=(order.progress||0)+dt;
  unit.mode='assimilate';
  runtime.effects.push({type:'shot',x:unit.x,y:unit.y,toX:target.x,toY:target.y,time:game.time,style:'#b0ff97',kind:'assimilação'});
  if(order.progress<3.4) return;
  delete target.returnLoad;
  target.owner=unit.owner;
  runtime.targetGroups=null;
  if(UNIT[target.kind].collector) applySatelliteArmor(target);
  target.assimilated=true;
  target.hp=Math.max(target.hp,target.maxHp*.36);
  target.cloak=false;
  target.autoScout=false;
  target.autoRepair=false;
  target.cargo=0;
  target.cargoType=null;
  target.queue=[];
  finish(target);
  finish(unit);
  reindex();
  notifyPlayer(p.id,'Nave assimilada pelo Coletivo.','scan');
}

function advanceConstruction(building,amount) {
  const damage=Math.max(0,building.maxHp*(.12+.88*building.build)-building.hp);
  building.build=Math.min(1,building.build+amount);
  building.hp=building.maxHp*(.12+.88*building.build)-damage;
  if(building.build===1&&damage<1e-6) building.hp=building.maxHp;
  if(building.build<1) return false;
  const split=building.wallSplit;
  if(split) {
    const from=at(split.from);
    if(from?.wallGates?.[split.to]!==undefined) building.wallLinks=[];
    else if(from?.wallLinks) from.wallLinks=from.wallLinks.filter(id=>id!==split.to);
    delete building.wallSplit;
  }
  faction(building.owner).battle.structuresBuilt++;
  building.shield=building.maxShield*.45;
  runtime.layoutVersion++;
  if(!building.watchOrbitPending) startWatchOrbit(building);
  const def=BUILD[building.kind];
  const extra=def.capacity&&!game.config.noHangars?' · capacidade de '+populationCapacity(building.owner)+' naves':'';
  notifyPlayer(building.owner,def.name+' operacional'+extra+'.','info');
  return true;
}
function completeProduction(building,task) {
  const p=faction(building.owner);
  if(task.type==='unit') {
    const angle=.5+game.nextId*2.39996;
    const size=building.r+36;
    const spawn=navigablePoint(building.x+Math.cos(angle)*size,building.y+Math.sin(angle)*size);
    const unit=addUnit(p.id,task.key,spawn.x,spawn.y);
    if(building.kind==='base'&&p.civ===0) {
      building.launchDock=((building.launchDock??-1)+1)%3;
      building.lastLaunch=game.time;
    }
    p.battle.shipsBuilt++;
    if(building.rally) {
      const order=building.rally;
      const buildPlanet=order.type==='gather'?planetAt(order.planet):null;
      if(buildPlanet&&unit.kind==='worker') command(unit,{...order});
      else command(unit,buildPlanet?{type:'move',x:buildPlanet.x,y:buildPlanet.y}:order);
    }
  } else if(task.key==='age') {
    p.stage=Math.min(game.config.maxStage,p.stage+1);
    p.battle.stages.push({stage:p.stage,time:game.time});
    notifyPlayer(p.id,'Estágio tecnológico '+p.stage+' alcançado.','scan');
  } else {
    p.tech[task.key]=true;
    if(['pe02','mu01'].includes(task.key)) runtime.layoutVersion++;
    if(task.key==='pd03'||FORTIFICATION_TECHS.includes(task.key)) {
      for(const structure of game.buildings) {
        if(structure.owner===p.id&&alive(structure)) applyFortification(structure);
      }
    }
    if(task.key==='watch_orbit') {
      for(const watch of buildingsOf(p.id)) {
        if(watch.kind==='watch'&&!watch.watchOrbitPending&&alive(watch)) startWatchOrbit(watch);
      }
    }
    if(task.key==='galactic_vision'||WATCH_VISION_UPGRADES.some(([key])=>key===task.key)) {
      updateVision();
    } else if(task.key==='satellite_armor') {
      for(const satellite of game.units) {
        if(satellite.owner===p.id&&UNIT[satellite.kind].collector&&alive(satellite)) applySatelliteArmor(satellite);
      }
    }
    notifyPlayer(p.id,'Pesquisa concluída · '+TECH[task.key].name+'.','scan','scan','Ciência');
  }
}
const watchOrbitLimit = planet => planet.r+320;
function watchOrbitInRange(point,planet) {
  const radius=dist(point,planet);
  return radius>=planet.r+BUILD.watch.r+8&&radius<=watchOrbitLimit(planet);
}
function nearbyWatchPlanet(owner,point) {
  let nearest=null,minGap=Infinity;
  for(const planet of runtime.staticGrid.near(point,MAX_PLANET_RADIUS+320)) {
    if(known(owner,planet)<2||!watchOrbitInRange(point,planet)) continue;
    const gap=dist(point,planet)-planet.r;
    if(gap<minGap) {nearest=planet;minGap=gap;}
  }
  return nearest;
}
function startWatchOrbit(building,planet) {
  if(building.kind!=='watch'||building.build<1||building.conversion||!faction(building.owner).tech.watch_orbit) return false;
  planet??=nearbyWatchPlanet(building.owner,building);
  if(!planet||!watchOrbitInRange(building,planet)) return false;
  building.watchOrbit={planet:planet.id,radius:dist(building,planet)};
  delete building.watchOrbitPending;
  return true;
}
function advanceWatchOrbit(building,dt) {
  const orbit=building.watchOrbit;
  const planet=planetAt(orbit.planet);
  if(!planet||!faction(building.owner).tech.watch_orbit) {
    delete building.watchOrbit;
    return;
  }
  const angle=Math.atan2(building.y-planet.y,building.x-planet.x)+24*dt/orbit.radius;
  const point={x:planet.x+Math.cos(angle)*orbit.radius,y:planet.y+Math.sin(angle)*orbit.radius};
  if(!structureFits(building,point)) return;
  building.x=point.x;
  building.y=point.y;
  runtime.layoutVersion++;
}
function greenhouseFactor(building,p) {
  return building.offlineSince===undefined?1:p.tech.cb04&&game.time-building.offlineSince<60?.3:0;
}
const outOfCombat=ship=>game.time-Math.max(ship.lastHit,ship.lastFire??-100);
function serviceHangar(building,dt) {
  if(!(building.serviceCheck>game.time)) {
    building.serviceCheck=game.time+1;
    building.serviceIds=runtime.dynamicGrid.candidates(building,180).filter(u=>!u.structure&&alive(u)&&
      u.owner===building.owner&&u.hp<u.maxHp&&outOfCombat(u)>=5&&dist(u,building)<=180)
      .sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp).slice(0,3).map(u=>u.id);
  }
  for(const id of building.serviceIds) {
    const ship=at(id);
    if(alive(ship)&&ship.owner===building.owner&&outOfCombat(ship)>=5&&dist(ship,building)<=180&&ship.servicedAt!==game.time) {
      ship.hp=Math.min(ship.maxHp,ship.hp+dt);
      ship.servicedAt=game.time;
    }
  }
}
function updateBuilding(building,dt) {
  if(!alive(building)||faction(building.owner).defeated) return;
  updateConversion(building);
  if(building.build<1) return;
  if(building.watchOrbit&&!building.conversion) advanceWatchOrbit(building,dt);
  const p=faction(building.owner);
  if(building.kind==='bio') {
    if(building.bioStation===undefined||reconnectBio(building)) delete building.offlineSince;
    else building.offlineSince??=game.time;
    creditProduction(p,1,bioSupplyRate(p)*greenhouseFactor(building,p)*dt/60);
  }
  if(building.kind==='hangar'&&p.tech.ha03) serviceHangar(building,dt);
  if(BUILD[building.kind].refines!==undefined) refineOre(building,dt);
  recover(building,dt);
  const task=building.queue[0];
  if(task&&(task.type!=='unit'||population(p.id)<populationCapacity(p.id))) {
    task.left=Math.max(0,task.left-dt);
    if(task.left<=0) {
      building.queue.shift();
      completeProduction(building,task);
    }
  }
  if(building.kind==='laserTower'&&p.supplyCoverage<.999) {
    if(p.tech.tl03&&!(building.capacitorReady>game.time)) {
      building.capacitorUntil=game.time+15;
      building.capacitorReady=game.time+180;
    }
    if(!(building.capacitorUntil>game.time)) {
      building.beamTarget=building.secondBeamTarget=null;
      return;
    }
  }
  if(BUILD[building.kind].attack&&building.attackAt<=game.time) {
    const range=combatRange(building);
    if(!BUILD[building.kind].continuous) {
      const target=acquire(building,range);
      if(target) fireAt(building,target,dt);
      return;
    }
    const locked=id=>{
      const target=id&&at(id);
      return target&&attackable(building,target)&&target.warp!=='cruise'&&dist(building,target)<=range+target.r?target:null;
    };
    const dual=p.tech.dual_beam;
    const previous=dual?locked(building.secondBeamTarget):null;
    const first=locked(building.beamTarget)||previous||acquire(building,range);
    const second=dual&&first?(previous&&previous!==first?previous:acquire(building,range,first)):null;
    if(first) fireAt(building,first,dt);
    if(second) fireAt(building,second,dt,BUILD[building.kind].secondaryFactor);
    building.beamTarget=alive(first)?first.id:null;
    building.secondBeamTarget=alive(second)?second.id:null;
  }
}
function recover(entity,dt) {
  if(entity.boosts) {
    const idle=outOfCombat(entity),delay=15-(entity.boosts.regen||0);
    const owner=faction(entity.owner);
    if(entity.gasHit===game.time) return;
    if(owner.bossBuffs?.[1]>game.time&&idle<delay) entity.hp=Math.min(entity.maxHp,entity.hp+dt*.01*entity.maxHp);
    if(growthTrait(owner,2)){
      // Starting Borg ranks also repair in combat. Idle regen already counts both.
      const repair=owner.traitPoints?(idle<delay?.002*GROWTH_STARTS[2].regen:0):.005;
      entity.hp=Math.min(entity.maxHp,entity.hp+dt*repair*entity.maxHp);
    }
    if(idle>=5) entity.shield=Math.min(entity.maxShield,entity.shield+dt*(5+.015*entity.maxShield)*(entity.kind==='cruiser'?1.25:1));
    if(idle>=delay) entity.hp=Math.min(entity.maxHp,entity.hp+dt*(.01+.002*(entity.boosts?.regen||0))*entity.maxHp);
    return;
  }
  const p=faction(entity.owner);
  const military=!entity.structure&&UNIT[entity.kind].attack;
  if(military&&p.tech.bm04&&outOfCombat(entity)>=20&&entity.hp<entity.maxHp*.5)
    entity.hp=Math.min(entity.maxHp*.5,entity.hp+entity.maxHp*.004*dt);
  if(entity.kind==='wall'&&p.tech.mu02&&game.time-entity.lastHit>=30)
    entity.hp=Math.min(entity.maxHp,entity.hp+entity.maxHp*.0025*dt);
  if(game.time-entity.lastHit>(military&&p.tech.bm05?4.25:5)) {
    entity.shield=Math.min(entity.maxShield,entity.shield+dt*(p.tech.shields?13:5));
    if(p.civ===2&&game.time-entity.lastHit>5) entity.hp=Math.min(entity.maxHp,entity.hp+dt*(entity.structure?3.5:2.2));
  }
}
function canRepair(worker,target) {
  return worker.kind==='worker'&&alive(target)&&target!==worker&&!target.meteor&&
    ally(worker.owner,target.owner)&&target.maxHp-target.hp>(target.structure ? .5 : 0)&&(!target.structure||target.build>=1);
}
function seekRepair(worker,player) {
  worker.wake=game.time+1;
  if(player.bank[0]<.5) return;
  const candidates=worker.autoRepair==='structures'?game.buildings:game.units;
  let closest=null,distance=Infinity;
  for(const target of candidates) {
    if(!canRepair(worker,target)) continue;
    const gap=dist(worker,target)-target.r;
    if(gap>=distance) continue;
    closest=target;distance=gap;
  }
  if(closest) command(worker,{type:'repair',target:closest.id,automatic:true});
}
function tacticalMotion(u,dt) {
  const mode=u.posture;
  if(!mode||mode==='standard'||mode==='hold') return false;
  if(mode==='escort'&&!u.current) {u.posture='standard';return false;}
  if(mode==='retreat'&&u.hp<=u.maxHp*.25&&u.current?.type!=='withdraw') {
    const base=buildingsOf(u.owner).filter(b=>alive(b)&&b.kind==='base'&&b.build>=1)
      .sort((a,b)=>dist(u,a)-dist(u,b))[0];
    if(base) command(u,{type:'withdraw',target:base.id});
  }
  const order=u.current;
  if(order?.type==='withdraw') {
    const base=at(order.target);
    if(!alive(base)||base.owner!==u.owner||u.hp>u.maxHp*.25) finish(u);
    else navigate(u,base,dt,base.r+60);
    return true;
  }
  if(order?.type==='escort') {
    const leader=at(order.target);
    if(!alive(leader)||!ally(u.owner,leader.owner)||!visibleEntity(u.owner,leader)) {
      u.posture='standard';finish(u);
    } else if(dist(u,leader)>120) navigate(u,leader,dt,85);
    else {cancelWarp(u);u.travelSpeed=0;u.nav=null;}
    return true;
  }
  if(order&&order.type!=='circuit') {delete u.guard;return false;}
  if(!['aggressive','defensive','passive'].includes(mode)||u.warp!=='idle') return false;
  const guard=u.guard??={x:u.x,y:u.y};
  const range=combatRange(u),radius=visionRadius(u);
  const foe=acquire(u,radius,null,true);
  if(foe&&!foe.meteor&&visibleEntity(u.owner,foe)) {
    if(mode==='passive') {
      const angle=Math.atan2(u.y-foe.y,u.x-foe.x);
      navigate(u,{x:u.x+400*Math.cos(angle),y:u.y+400*Math.sin(angle)},dt);
      return true;
    }
    if(mode==='aggressive'||dist(guard,foe)<range+180) {
      if(dist(u,foe)>range+foe.r) navigate(u,foe,dt,range*.88);
      else u.travelSpeed=0;
      return true;
    }
  }
  if(mode==='defensive'&&!order&&dist(u,guard)>40) {
    navigate(u,guard,dt,32);
    return true;
  }
  if(order) delete u.guard;
  return false;
}
function updateUnit(unit,dt,formation=null) {
  if(!alive(unit)||faction(unit.owner).defeated) return;
  if(!shipOperational(unit)) {
    cancelWarp(unit);
    if(unit.cloak) turnCloak(unit,false);
    unit.travelSpeed=0;
    return;
  }
  const p=faction(unit.owner);
  const def=UNIT[unit.kind];
  if(unit.formUntil>game.time) return;
  if(unit.snaredUntil>game.time) {
    if(unit.fusion) cancelFusion(unit);
    cancelWarp(unit);unit.travelSpeed=0;
    recover(unit,dt);
    const target=at(unit.snaredBy);
    if(alive(target)) fireAt(unit,target,dt);
    return;
  }
  if(!formation?.translation) updateWarp(unit,dt);
  if(unit.fusion) return advanceFusion(unit,dt);
  recover(unit,dt);
  if(unit.cloak) {
    unit.energy=Math.max(0,unit.energy-dt*(civBonus(p,3)?3.25:5.25));
    if(!unit.energy) turnCloak(unit,false);
  } else unit.energy=Math.min(100,unit.energy+dt*(civBonus(p,2)?2.3:3.7));
  if(unit.returnLoad&&!unit.current) command(unit,{type:'returnRelief'},true);
  if(!unit.current&&unit.autoScout&&game.time>=unit.wake) {
    if(unit.autoScout==='autoPaint') {
      if(game.config.victory==='paint'&&!p.defeated) seekPaintSector(unit);
    } else explore(unit);
  }
  if(!unit.current&&unit.autoRepair&&game.time>=unit.wake) seekRepair(unit,p);
  if(formation?.pending&&!(unit.posture==='retreat'&&unit.hp<=unit.maxHp*.25)) {unit.travelSpeed=0;return;}
  const order=unit.current;
  const automatic=def.attack&&tacticalMotion(unit,dt);
  if(!automatic&&formation?.positions) {
    if(flyInFormation(unit,formation,dt)) finish(unit);
  } else if(!automatic&&order) switch(order.type) {
    case 'bombard':bombard(unit,order,dt);break;
    case 'returnRelief':if(unit.returnLoad) returnReliefCargo(unit,p,dt);else finish(unit);break;
    case 'relief':advanceRelief(unit,order,dt);break;
    case 'move': if(navigate(unit,order,dt,6,formation)) finish(unit); break;
    case 'attackMove': {
      const target=unit.warp==='idle'&&def.attack&&!unit.cloak?acquire(unit,combatRange(unit)+115):null;
      if(target) {
        if(dist(unit,target)>combatRange(unit)+target.r) navigate(unit,target,dt,combatRange(unit)*.88);
        else fireAt(unit,target);
      } else if(navigate(unit,order,dt,6,formation)) finish(unit);
      break;
    }
    case 'tow': towStructure(unit,order,dt);break;
    case 'circuit': {
      const point=order.points[order.index];
      if(navigate(unit,point,dt,22)) {
        if(unit.queue.length) finish(unit);
        else order.index=(order.index+1)%order.points.length;
      }
      break;
    }
    case 'hold': break;
    case 'patrol': patrolOrbit(unit,order,dt);break;
    case 'gather': gather(unit,order,dt); break;
    case 'unload': if(deliverCargo(unit,dt)) finish(unit);break;
    case 'scan': scanPlanet(unit,order,dt); break;
    case 'attack': {
      const target=at(order.target);
      if(!def.attack||!attackable(unit,target,false)) {finish(unit);break;}
      if(dist(unit,target)>combatRange(unit)+target.r||unit.warp!=='idle') {
        navigate(unit,target,dt,combatRange(unit)*.88);
      } else {
        if(unit.cloak) unit.travelSpeed=0;
        fireAt(unit,target);
      }
      break;
    }
    case 'build': {
      const building=at(order.target);
      if(!alive(building)||building.build>=1||!ally(unit.owner,building.owner)) {finish(unit);break;}
      if(!navigate(unit,building,dt,building.r+22)) break;
      unit.mode='build';
      const amount=dt/BUILD[building.kind].time/(building.kind==='hangar'&&p.tech.ha04?.8:1)*(p.tech.industry?1.3:1)*(p.civ===2?1.16:1)*(isAdmiralAI(p)?1.3:1);
      if(advanceConstruction(building,amount)) finish(unit);
      break;
    }
    case 'repair': {
      const target=at(order.target);
      if(!canRepair(unit,target)||p.bank[0]<.5) {finish(unit);break;}
      unit.mode='travel';
      if(!navigate(unit,target,dt,target.r+19)) break;
      unit.mode='repair';
      const rate=p.civ===1?24:17;
      const time=Math.min(dt,(target.maxHp-target.hp)/rate,p.bank[0]/.7);
      target.hp=Math.min(target.maxHp,target.hp+time*rate);
      p.bank[0]=Math.max(0,p.bank[0]-time*.7);
      if(target.hp>=target.maxHp) finish(unit);
      break;
    }
    case 'assimilate': assimilate(unit,order,dt);break;
    case 'intel': {
      const target=at(order.target);
      if(p.civ!==3||!p.tech.intel||!alive(target)||!target.structure||!opposed(unit.owner,target.owner)) {finish(unit);break;}
      if(!navigate(unit,target,dt,target.r+183)) break;
      order.progress=(order.progress||0)+dt;
      if(order.progress>=3.2) {
        const other=faction(target.owner);
        p.intel[other.id]={time:game.time,stage:other.stage,tech:Object.keys(other.tech),ships:unitsOf(other.id).filter(u=>UNIT[u.kind].attack).length,
          stations:buildingsOf(other.id).map(b=>BUILD[b.kind].name)};
        notifyPlayer(p.id,'Relatório de inteligência obtido · '+other.name+'.','scan');finish(unit);
      }
      break;
    }
    case 'trade': tradeTrip(unit,order,dt);break;
  }

  if(def.attack&&unit.posture!=='passive'&&unit.attackAt<=game.time&&unit.warp==='idle'&&weaponsReady(unit)&&order?.type!=='bombard'&&order?.type!=='assimilate'&&order?.type!=='attack') {
    // Growth AI chooses ships and bosses explicitly. Keep meteor defense while traveling.
    const target=unit.boosts&&!p.human
      ?(!unit.recovering&&game.meteors.find(m=>!m.boss&&alive(m)&&dist(unit,m)<=combatRange(unit)+m.r))
      :acquire(unit,combatRange(unit));
    if(target) fireAt(unit,target);
  }
}
function surrenderPlayer(id) {
  const player=faction(id);
  if(!player||game.lanWinners) return;
  if(game.config.victory==='horde') player.surrendered=true;
  if(player.defeated) return;
  player.defeated=true;
  for(const entity of [...game.units,...game.buildings]) if(entity.owner===id&&alive(entity)) destroy(entity);
  if(game.config.victory==='domination') for(const planet of game.planets) {
    if(planet.controller===id) planet.controller=null;
  }
  for(const observer of game.players) if(observer.id!==id) notifyPlayer(observer.id,player.name+' se rendeu.','warn');
  rebuildSectors();
  updateVictory();
}
function updateVictory() {
  if(game.result||game.lanWinners) return;
  const p=human();
  const goal=game.mission?.goal||game.config.victory;
  for(const other of game.players) {
    if(other.defeated) continue;
    const ownsBase=buildingsOf(other.id).some(b=>b.kind==='base'&&alive(b));
    const canRebuild=unitsOf(other.id).some(u=>u.kind==='worker'&&alive(u))&&
      hasCost(other,costFor(other,'build','base'));
    const military=unitsOf(other.id).some(u=>alive(u)&&UNIT[u.kind].attack)||
      buildingsOf(other.id).some(b=>alive(b)&&b.build>=1&&BUILD[b.kind].attack);
    const survives=goal==='suddenBase'?alive(at(other.initialBase)):goal==='sudden'?alive(at(other.mothership)):
      goal==='horde'?hordeCommandStation(other):ownsBase||canRebuild||military;
    if(survives) continue;
    other.defeated=true;
    if(goal==='growth') {
      other.eliminatedAt=game.time;

    }
    if(goal==='sudden'||goal==='suddenBase') {
      for(const entity of [...game.units,...game.buildings]) if(entity.owner===other.id&&alive(entity)) destroy(entity,{announce:false});
      for(const player of game.config.lan?game.players:[p]) notifyPlayer(player.id,other.name+' perdeu a '+(goal==='suddenBase'?'Estação de Comando inicial':'Nave-mãe')+' e foi eliminado.','warn');
      continue;
    }
    if(goal==='domination') for(const planet of game.planets) {
      if(planet.controller===other.id) planet.controller=null;
    }
    for(const player of game.config.lan?game.players:[p]) notifyPlayer(player.id,other.name+(goal==='horde'?' perdeu sua Estação de Comando.':' perdeu a capacidade de combate.'),'warn');
  }
  const remaining=game.players.filter(player=>!player.defeated);
  if(EXTRA_MODES.some(([id])=>id===goal)) {
    const winners=modeWinners(goal,remaining);
    if(goal==='growth') for(const viewer of game.players) {
      if(!viewer.human||!viewer.defeated||viewer.tech.galactic_vision||
        remaining.some(q=>ally(viewer.id,q.id))) continue;
      viewer.tech.galactic_vision=true;
      for(const w of game.planets) viewer.knowledge[w.id]=Math.max(2,viewer.knowledge[w.id]||0);
      runtime.knowledgeVersion++;
      runtime.nextVision=0;
    }
    if(game.config.lan) {
      if(winners) game.lanWinners=winners;
    } else if((p.defeated&&!game.spectating)||winners) {
      if(goal==='growth') game.growthWinners=winners;
      game.result=winners?.includes(p.id)?'win':'defeat';
      if(typeof revealResult==='function') revealResult();
    }
    return;
  }
  let dominationWinner=null;
  if(goal==='domination') {
    const counts=dominationCounts(),required=dominationRequired();
    const ranked=remaining.map(player=>({player,...dominationStanding(player.id,counts)})).filter(standing=>standing.total>=required);
    ranked.sort((a,b)=>b.total-a.total||b.own-a.own||a.player.id-b.player.id);
    dominationWinner=ranked[0]?.player||null;
    if(dominationWinner) game.dominationWinner=dominationWinner.id;
  }
  if(game.config.lan) {
    const winner=goal==='domination'?dominationWinner:goal==='economy'||goal==='science'?
      remaining.find(player=>meetsSupremacyGoal(player,goal)):null;
    if(winner) game.lanWinners=remaining.filter(player=>player===winner||game.config.sharedWin&&ally(winner.id,player.id)).map(player=>player.id);
    else if(!remaining.length&&['domination','economy','science'].includes(goal)) game.lanWinners=[];
    else if(goal==='conquest'&&remaining.every(a=>remaining.every(b=>ally(a.id,b.id)))) {
      game.lanWinners=(game.config.sharedWin?remaining:remaining.sort((a,b)=>b.combatScore-a.combatScore||b.totalDelivered-a.totalDelivered).slice(0,1)).map(player=>player.id);
    }
    return;
  }
  let winner=null;
  if(p.defeated) winner='defeat';
  else if(dominationWinner) winner=dominationWinner.id===p.id||game.config.sharedWin&&ally(dominationWinner.id,p.id)?'win':'defeat';
  else if(goal==='scan'&&p.scanCount>=3) winner='win';
  else if(goal==='supply'&&p.totalDelivered>=1600&&buildingsOf(p.id).some(b=>b.kind==='post'&&b.build>=1)) winner='win';
  else if(goal==='economy'||goal==='science') {
    const first=remaining.find(other=>meetsSupremacyGoal(other,goal));
    if(first) winner=first.id===p.id||(game.config.sharedWin&&ally(first.id,p.id))?'win':'defeat';
  } else if(goal==='conquest') {
    const other=game.players.filter(other=>!other.defeated&&other.id!==p.id);
    if(!other.length) winner='win';
    else if(remaining.every(a=>remaining.every(b=>ally(a.id,b.id)))) {
      const champions=[p,...other].sort((a,b)=>(b.combatScore||0)-(a.combatScore||0)||b.totalDelivered-a.totalDelivered);
      winner=game.config.sharedWin||champions[0].id===p.id?'win':'defeat';
    }
  }
  if(winner) {game.result=winner;if(typeof revealResult==='function') revealResult();}
}
function reliefReward(distance) {
  return 250+Math.round(distance/20);
}
function createRelief(p,evacuation) {
  const home=game.buildings.find(b=>b.owner===p.id&&b.kind==='base'&&alive(b)&&b.build>=1)||p;
  const worlds=game.planets.filter(w=>w.type!==8&&w.startFor==null);
  const nearby=worlds.filter(w=>dist(home,w)<=8000);
  const pick=list=>choose(()=>randomState(game),list);
  const from=pick(nearby.length?nearby:game.planets.filter(w=>w.type!==8&&dist(home,w)<=8000));
  if(!from) return;
  const routes=evacuation?worlds.filter(w=>w!==from&&dist(from,w)<=14000):[];
  if(evacuation&&!routes.length&&p.reliefStreak>=2&&p.lastEvacuation===false) return;
  const to=routes.length?pick(routes):null;
  const ranked=[0,1,2,3].sort((a,b)=>p.bank[a]-p.bank[b]);
  const give=ranked[3],receive=ranked[0];
  const stock=Math.floor(p.bank[give]);
  if(!to&&stock<1) return;
  const cost=to?0:Math.min(stock,300,Math.max(50,Math.floor(stock/200)*50));
  const distance=to?Math.round(dist(from,to)):0;
  // Valores em suprimentos, independentes das oscilações do mercado.
  const price=i=>i===1?1:MARKET_BASE_PRICES[i]/MARKET_LOT;
  const value=to?reliefReward(distance):cost*price(give)*(1.4+.3*randomState(game))+50;
  const reward=Math.round(value/price(receive)*(p.tech.ec05?1.15:1));
  p.reliefStreak=p.lastEvacuation===!!to?p.reliefStreak+1:1;
  p.lastEvacuation=!!to;
  for(const w of [from,to]) if(w&&p.knowledge[w.id]<2) {
    if(!p.knowledge[w.id]) p.discoveries.push(w.id);
    p.knowledge[w.id]=2;
    runtime.knowledgeVersion++;
  }
  p.relief={from:from.id,to:to?.id??null,distance,give,cost,receive,reward,ends:game.time+(to?420:300),ship:null,picked:false};
  notifyPlayer(p.id,'Alerta verde · '+(to?'Evacuação de '+from.name+' para '+to.name:from.name+' solicita '+cost+' '+RES[give].short)+
    ' · Setor '+sectorName(from)+' · Recompensa de '+reward+' '+RES[receive].short+'.','survey','scan');
}
function dispatchRelief(p,ship,ends) {
  const job=p.relief;
  if(!job||job.ends!==ends||game.time>=job.ends||job.ship||!alive(ship)||ship.kind!=='apollo'||
    ship.owner!==p.id||ship.current||ship.returnLoad||p.bank[job.give]<job.cost) return false;
  p.bank[job.give]-=job.cost;
  job.ship=ship.id;
  job.departed=false;
  command(ship,{type:'relief',planet:job.from});
  return true;
}
function updateRelief(p) {
  if(!game.config.events||p.defeated||p.stage<2) return;
  const job=p.relief;
  if(!job) {
    p.nextRelief??=game.time+(p.reliefStreak?420+randomState(game)*240:240+randomState(game)*180);
    if(game.time>=p.nextRelief) {
      const evacuation=p.reliefStreak>=2?!p.lastEvacuation:randomState(game)<.5;
      createRelief(p,evacuation);
      p.nextRelief=p.relief?null:game.time+30;
    }
    return;
  }
  const ship=at(job.ship);
  const active=alive(ship)&&ship.owner===p.id&&ship.current?.type==='relief';
  const expired=game.time>=job.ends;
  if(job.ship&&(!active||expired)) {
    if(job.cost&&alive(ship)&&ship.owner===p.id) {
      if(job.departed===false) p.bank[job.give]+=job.cost;
      else {
        ship.returnLoad={resource:job.give,amount:job.cost};
        notifyPlayer(p.id,'Apollo · Reembolso ao retornar à Estação de Comando.');
      }
    } else if(job.cost) notifyPlayer(p.id,'Apollo · Carga perdida em trânsito.','warn');
    job.ship=null;
    job.picked=false;
    if(active) finish(ship);
  }
  if(expired) {
    p.relief=null;
    notifyPlayer(p.id,'O pedido de ajuda expirou.');
  }
}
function cancelRelief(p,ends) {
  const job=p.relief;
  if(!job||job.ends!==ends||!job.ship) return false;
  const ship=at(job.ship);
  if(!alive(ship)||ship.owner!==p.id||ship.current?.type!=='relief') return false;
  finish(ship);
  updateRelief(p);
  return true;
}
function returnReliefCargo(ship,p,dt) {
  const load=ship.returnLoad;
  let base=at(load.destination);
  if(!alive(base)||base.owner!==p.id||base.kind!=='base') {
    base=buildingsOf(p.id).filter(b=>b.kind==='base'&&alive(b)&&b.build>=1)
      .sort((a,b)=>dist(a,ship)-dist(b,ship))[0];
    if(!base) {ship.mode='wait';cancelWarp(ship);return;}
    load.destination=base.id;
  }
  ship.mode='delivery';
  if(!navigate(ship,base,dt,base.r+18)) return;
  p.bank[load.resource]+=load.amount;
  delete ship.returnLoad;
  finish(ship);
  notifyPlayer(p.id,'Apollo · Carga devolvida · '+number(load.amount)+' '+RES[load.resource].short+'.');
}
function advanceRelief(ship,order,dt) {
  const p=faction(ship.owner),job=p.relief;
  const world=planetAt(order.planet);
  if(!job||job.ship!==ship.id||!world||game.time>=job.ends) {finish(ship);return;}
  if(!job.departed) job.departed=true;
  if(!order.approach) {
    const angle=Math.atan2(ship.y-world.y,ship.x-world.x);
    order.approach={x:world.x+Math.cos(angle)*(world.r+38),y:world.y+Math.sin(angle)*(world.r+38)};
  }
  if(!navigate(ship,order.approach,dt,8)) return;
  if(job.to!==null&&!job.picked) {
    job.picked=true;
    order.planet=job.to;
    order.approach=null;
    notifyPlayer(p.id,'Apollo · Passageiros embarcados. Próxima parada em '+planetAt(job.to).name+'.','survey','scan');
    return;
  }
  p.bank[job.receive]+=job.reward;
  p.relief=null;
  finish(ship);
  notifyPlayer(p.id,'Ajuda concluída · +'+job.reward+' '+RES[job.receive].short+'.','survey','scan');
}
function updateEvent() {
  for(const player of game.players) updateRelief(player);
  if(!game.config.events||game.time<game.nextEvent) return;
  game.nextEvent=game.time+60+randomState(game)*75;
  game.hazardUntil=game.time+21+randomState(game)*18;
  const observer=game.config.lan?choose(()=>randomState(game),game.players.filter(p=>p.human&&!p.defeated)):human();
  const knownAnomalies=observer?game.planets.filter(p=>p.type===8&&known(observer.id,p)>0):[];
  game.hazard='Tempestade iônica';
  if(knownAnomalies.length&&randomState(game)<.42) {
    const p=knownAnomalies[Math.floor(randomState(game)*knownAnomalies.length)];
    const amount=160+Math.floor(randomState(game)*290);
    p.reserves[2]+=amount; p.original[2]+=amount;
    notifyPlayer(observer.id,'Um sinal de '+p.name+' revelou novos cristais.','scan');
    game.hazardUntil=0;
  } else {
    for(const planet of game.planets.filter(p=>p.hazard)) planet.pulse=game.time+1.2;
    for(const player of game.config.lan?game.players:[human()]) notifyPlayer(player.id,'Tempestade iônica · anomalias reduzem temporariamente a extração.','warn','ionStorm');
  }
}
// Share the pathfinding budget between simultaneous fleet orders.
function fleetRouteBudget(flights) {
  const budget=game.size>=262144?32:80;
  if(game.units.length<=budget) return null;
  const pending=new Map();
  let count=0;
  for(const ship of game.units) {
    const order=ship.current;
    if(!order?.formation||!alive(ship)||!shipOperational(ship)||faction(ship.owner).defeated||ship.nav||flights.has(order.formation)||ship.warp!=='idle'||
       !['move','attackMove'].includes(order.type)||dist(ship,order)<3000) continue;
    if(!pending.has(ship.owner)) pending.set(ship.owner,[]);
    pending.get(ship.owner).push(ship);
    count++;
  }
  if(count<=budget) return null;
  const deferred=new Set();
  const quota=Math.ceil(budget/pending.size);
  for(const ships of pending.values()) for(let i=quota;i<ships.length;i++) deferred.add(ships[i]);
  return deferred;
}
function tick(dt) {
  game.time+=dt;
  expireAgreements();
  for(const p of game.players) if(p.offers?.length) {
    p.offers=p.offers.filter(o=>{
      const from=faction(o.from);
      if(!p.defeated&&!from.defeated&&game.time<o.ends) return true;
      for(const member of [p,from]) notifyPlayer(member.id,'Proposta de aliança encerrada · '+from.name+' / '+p.name);
      return false;
    });
  }
  if(game.time>=runtime.nextIndex) {
    runtime.nextIndex=game.time+.34;
    rebuildSectors();
  }
  if(game.config.victory==='growth'&&game.config.growthRenew&&!(runtime.growthCheck>game.time)) {
    runtime.growthCheck=game.time+1;
    for(const w of game.planets) if(w.respawn<=game.time) {
      if(runtime.dynamicGrid.candidates(w,w.r+40).some(u=>alive(u)&&dist(w,u)<w.r+u.r+5)) continue;
      renewGrowthWorld(w);
      delete w.respawn;
      runtime.knowledgeVersion++;
    }
  }
  if(game.time>=runtime.nextVision) {
    runtime.nextVision=game.time+.74;
    const started=runtime.monitor?performance.now():0;
    updateVision();
    if(runtime.monitor) runtime.visionMs=performance.now()-started;
  }
  if(game.time>=runtime.nextLogistics) {
    runtime.nextLogistics=game.time+.38;
    updateLogistics();
  }
  if(game.config.victory==='horde') scheduleHorde();
  else scheduleMeteor();
  for(const building of game.buildings) updateBuilding(building,dt);
  if(!game.suddenStarted&&suddenTime()>=0) {
    game.suddenStarted=true;
    for(const p of game.players) p.tech.galactic_vision=true;
    runtime.nextVision=0;
    spaceNotice('Morte súbita · Frotas reveladas, replicação bloqueada. Vá para o refúgio!');
  }
  const gas=gasZone(),gasLoss=gas?gasDamagePercent()*dt/100:0;
  if(game.config.victory==='growth'&&game.config.growthSpecial) advanceSpecialWorlds(dt);
  const flights=updateFlightFormations(dt);
  runtime.deferredRoutes=fleetRouteBudget(flights);
  for(const unit of game.units) {
    if(gasLoss&&alive(unit)&&!insideGasZone(unit,gas)) {
      unit.lastHit=game.time;
      unit.gasHit=game.time;
      unit.hp-=unit.maxHp*gasLoss;
      if(unit.hp<=0) {destroy(unit);continue;}
    }
    let pose=runtime.shipPoses.get(unit.id);
    if(!pose) {pose={};runtime.shipPoses.set(unit.id,pose);}
    pose.x=unit.x;pose.y=unit.y;pose.angle=unit.angle;
    updateUnit(unit,dt,flights.get(unit.current?.formation));
    keepShipOutsideWalls(unit,pose);
    if((unit.warp==='cruise'||unit.warp==='decel')&&!faction(unit.owner).tech.galactic_vision) recordWarpPath(unit,pose);
    if(game.config.victory==='paint'&&alive(unit)) checkPaintNavigation(unit);
  }
  advanceTowing(dt);
  if(game.space) advanceSpace(dt);
  const painting=game.config.victory==='paint';
  const paintVersion=game.paintVersion;
  if(painting) paintShipTrails();
  const zonesChanged=game.config.victory==='zones'&&advanceCaptureZones(dt);
  if(game.meteors.some(alive)) advanceMeteors(dt,runtime.shipPoses);
  else if(game.meteors.length) game.meteors=[];
  if(game.guidedMissiles.length) advanceGuidedMissiles(dt);
  advanceStellarPulses(dt);
  advanceSurveys(dt);
  updateProductionRates();
  chargeFleetUpkeep(dt);
  // Bound coincident strategic reviews per simulation step, independent of frame rate.
  let reviews=0;
  for(const player of game.players) {
    if(!player.human&&!player.defeated&&game.time>=player.aiNext) {
      if(reviews>=2&&!(player.combatSignal&&game.time-player.combatSignal.time<2)) continue;
      reviews++;
      const start=runtime.monitor?performance.now():0;
      if(game.config.victory==='growth') growthAI(player);
      else updateAI(player);
      if(runtime.monitor) runtime.monitor.ai+=performance.now()-start;
    }
  }
  if(runtime.effects.length) runtime.effects=runtime.effects.filter(effect=>game.time-effect.time<(effect.type==='shot'?.28:.78));
  const deadline=game.config.victory==='timed'?modeSetting('timeLimit',game.config.timeLimit)*60:Infinity;
  if(game.time>=runtime.nextVictory||game.time>=deadline&&game.time-dt<deadline||painting&&paintVersion!==game.paintVersion||zonesChanged) {
    updateVictory();
  }
  if(game.time>=runtime.nextVictory) {
    runtime.nextVictory=game.time+2;
    for(const [planet,finished] of runtime.scanFlashes) if(game.time-finished>1.35) runtime.scanFlashes.delete(planet);
    if(game.config.victory!=='growth') updateEvent();
    game.units=game.units.filter(alive);
    game.buildings=game.buildings.filter(alive);
    for(const [id,entity] of runtime.entities) if(!alive(entity)) {
      runtime.entities.delete(id);
      runtime.shipPoses.delete(id);
      runtime.lastPaintCell?.delete(id);
    }
  }
}
