const fs=require('node:fs');
const assert=require('node:assert/strict');
const source='data simulation stellar meteors walls game-modes ai lan-actions'.split(' ')
  .map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);

function check() {
  createGame({...DEFAULTS,size:3,stage:4,seed:'Dobra',visibility:'hidden',victory:'sandbox',meteors:false},
    [{id:0,civ:0,team:1,name:'A',colorId:1,difficulty:1,control:'human'}]);
  const p=human(),ship=addUnit(0,'frigate',1024,1024);
  p.tech.warp=p.tech.combat_warp=true;
  p.bank[2]=100000;
  ship.autoWarp=true;
  command(ship,{type:'move',x:12500,y:9500});
  const path=[];
  for(let i=0;i<150;i++) {
    tick(.05);
    if(ship.warp==='cruise') path.push({x:ship.x,y:ship.y});
  }
  updateVision();
  const index=({x,y})=>Math.floor(y/FOG_SIZE)*game.fogCells+Math.floor(x/FOG_SIZE);
  assert(path.length>80&&dist(path[0],path.at(-1))>8500);
  const missed=path.filter(point=>!p.explored[index(point)]);
  assert.equal(missed.length,0,'Amostras sem exploração: '+missed.length);
  assert.equal(runtime.fog.get(0)[index(path[10])],0);

  // A turn between updates must not reveal the diagonal shortcut.
  const pose={x:1024,y:12000};
  const corner={x:2500,y:12000},end={x:2500,y:13500};
  const detour=addUnit(0,'frigate',corner.x,corner.y);
  detour.warp='cruise';
  const shortcut=index({x:1536,y:13056});
  assert.equal(p.explored[shortcut],0);
  const trail=index({x:1792,y:12000});
  const layer={sources:new Set([0]),dirty:new Set()};
  runtime.fogRasters={mini:layer};
  const planet={id:game.planets.length+500,x:1792,y:12000,r:80};
  runtime.staticGrid.add(planet);
  recordWarpPath(detour,pose);
  Object.assign(pose,corner);
  Object.assign(detour,end);
  recordWarpPath(detour,pose);
  flushWarpDiscovery();
  assert.equal(p.explored[trail],1);
  assert.equal(p.explored[shortcut],0);
  assert.equal(runtime.fog.get(0)[trail],0);
  updateVision();
  assert.equal(p.explored[shortcut],0);
  assert.equal(p.explored[trail],1);
  assert(layer.dirty.has(trail));
  assert.equal(p.knowledge[planet.id],2);
  assert.equal(p.discoveries.filter(id=>id===planet.id).length,1);
  assert.equal(runtime.fog.get(0)[trail],0);

  const fleet=[0,1].map(i=>addUnit(0,'frigate',1000,9000+i*50));
  for(const unit of fleet) unit.autoWarp=true;
  moveInFormation(fleet,{x:12000,y:9000},'line');
  const route=[];
  for(let i=0;i<120;i++) {
    tick(.05);
    for(const unit of fleet) if(unit.warp==='cruise') route.push(index(unit));
  }
  updateVision();
  assert(route.length>100);
  assert(route.every(i=>p.explored[i]));
}
