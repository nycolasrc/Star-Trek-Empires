const fs=require('node:fs');
const assert=require('node:assert/strict');
const source='data simulation stellar meteors walls game-modes ai lan-actions'.split(' ')
  .map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);

function check() {
  const near=(x,y)=>assert(Math.abs(x-y)<1e-7,x+' vs '+y);
  assert.equal(FACILITY_PROJECTS.length,67);
  for(const civ of CIVS.keys()) {
    const all=researchCatalog(civ,4);
    for(const [key,kind,stage] of FACILITY_PROJECTS) {
      assert(facilityTechnologies(kind,civ).includes(key),key);
      assert(all.includes(key)&&!researchCatalog(civ,stage-1).includes(key),key);
    }
  }
  createGame({...DEFAULTS,stage:4,maxStage:4,peace:0,victory:'sandbox',seed:'Infraestrutura'},
    [0,1].map(id=>({id,team:id+1,civ:id,name:'C'+id,colorId:id+1,difficulty:1,control:'human'})));
  const p=faction(0),t=p.tech;
  const site=(kind,x=900,y=900)=>addBuilding(0,kind,x,y,true);
  const act=(b,option,owner=0)=>applyLanAction(owner,{type:'defense',entity:b.id,option});
  p.bank.fill(50000);
  const sites=new Map(FACILITY_PROJECTS.map(row=>row[1]).filter((k,i,a)=>a.indexOf(k)===i).map(k=>[k,site(k)]));
  const b=k=>sites.get(k);
  assert(!act(b('turret'),'priority'));
  assert(!availableTech(b('hangar'),'ha02'));
  assert(!availableTech(b('lab'),'ip06'));
  assert(!availableTech(b('refinery'),'rf02'));
  const cap=populationCapacity(0);
  for(const [key,kind] of FACILITY_PROJECTS) {
    const station=b(kind);
    assert(enqueue(station,'tech',key),key);
    const task=station.queue.shift();
    near(task.total,TECH[key].time/1.2*(t.ip06?.85:t.ip01?.92:1));
    completeProduction(station,task);
    assert(!availableTech(station,key));
  }
  assert.equal(populationCapacity(0),cap+2);
  assert.equal(shipUpkeep(b('laserTower')),12);
  assert.equal(watchUpkeep(b('watch')),32);
  assert.equal(pipeRange(0),500);
  assert.equal(wallRange(0),280);
  near(warpPreparation(t),.56);
  near(combatRange(b('laserTower')),486);
  near(refiningYield(p,0),.86);
  near(refiningYield(p,2),.76);
  near(refiningYield(p,3),.66);
  const post=b('post'),plant=b('refinery');
  post.ore={0:[{resource:0,owner:0,remaining:180,amount:180}]};
  const stock=p.bank[0];
  refineOre(plant,1);
  near(storedOre(post,0),80);
  near(storedOre(plant,0),95);
  near(p.bank[0]-stock,4.3);
  const turret=b('turret'),gate=b('wallgate'),wall=b('wall');
  assert.equal(turret.maxShield,Math.round(BUILD.turret.shield*1.1));
  assert(!act(turret,'priority',1));
  assert(act(turret,'priority'));
  assert.equal(turret.priority,'light');
  assert(!act(gate,'priority'));
  assert(act(gate,'lock'));
  assert(!wallPassable({gate},{owner:0}));
  assert(act(gate,'lock'));
  assert(wallPassable({gate},{owner:0}));
  const end=site('wall',1170);
  wall.wallLinks=[end.id];
  assert.equal(wallSegments().length,1);
  assert(act(end,String(wall.id)));
  assert.equal(wallSegments().length,0);
  assert(act(wall,String(end.id)));
  assert.equal(wallSegments().length,1);
  const fleet=Array.from({length:4},()=>addUnit(0,'frigate',920,920));
  const foe=addUnit(1,'heavy',970,970);
  rebuildSectors();
  assert(interceptMissile({owner:1,x:950,y:950}));
  assert(!interceptMissile({owner:1,x:950,y:950}));
  const ship=fleet[0],shield=ship.shield;
  applyDamage(null,ship,20,'impacto');
  near(ship.shield,shield-19);
  near(unitSpeed(ship),UNIT.frigate.speed*1.08);
  near(shipUpkeep(ship),UNIT.frigate.upkeep*.95);
  ship.hp=ship.maxHp*.4;
  game.time=21;
  recover(ship,1);
  near(ship.hp,ship.maxHp*.404);
  foe.cloak=true;
  assert(canDetectEntity(0,foe));
  foe.cloak=false;
  const base=b('base');
  base.hp=base.maxHp*.29;
  const old=base.shield;
  applyDamage(null,base,10,'impacto');
  near(base.shield,old-8);
  p.bank[1]=0;
  chargeFleetUpkeep(1);
  assert.equal(p.supplyCoverage,1);
  game.time+=21;
  chargeFleetUpkeep(1);
  assert.equal(p.supplyCoverage,0);
  assert.equal(greenhouseFactor({offlineSince:game.time-59},p),.3);
  assert.equal(greenhouseFactor({offlineSince:game.time-60},p),0);
  near(bioSupplyRate(p),66);
  p.bank[1]=1000;
  assert(marketExchange(p,b('market'),0,true));
  near(game.marketPrices[0],102.55);
  const before=p.bank[0];
  scuttleEntities(0,[plant]);
  near(p.bank[0]-before,Math.floor(BUILD.refinery.cost[0]*.08));
  for(let i=0;i<80;i++) tick(.05);
}
