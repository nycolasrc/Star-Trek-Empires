const fs=require('node:fs');
const assert=require('node:assert/strict');
const source='data simulation stellar meteors walls game-modes ai lan-actions'.split(' ')
  .map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);
function check(){
  const slots=[0,1,2,3,4].map(id=>({id,team:id+1,civ:id,name:'C'+id,colorId:id+1,difficulty:1,control:'human'}));
  const options={...DEFAULTS,size:1,seed:'Orion',visibility:'full',victory:'growth',growthCrates:true,growthBoss:true,
    blackHoles:true,nebulae:true,wormholes:true,solarStorms:true,supernova:true,meteorRain:true};
  createGame(options,slots);
  const hole=game.space.fields.find(f=>f.kind==='hole');
  const probe=game.units[0];
  Object.assign(probe,{x:hole.x+360,y:hole.y});
  const initial=probe.shield;
  advanceSpace(.05);
  assert.equal(hole.r,310);
  assert.equal(probe.shield,initial);
  game.time=75;advanceSpace(.05);
  assert.equal(hole.r,387.5);
  assert.ok(probe.shield<initial&&probe.x<hole.x+360);
  for(const time of [150,300,900]){
    game.time=time;advanceSpace(.05);
    assert.equal(hole.r,465);
    assert.equal(game.space.fields[0].r,85);
  }
  createGame(options,slots);
  const shield=game.units[0].maxShield,sight=visionRadius(game.units[0]);
  createGame({...options,growthTraits:true},slots);
  const s=game.space,[a,b,c,d,e]=game.units;
  const starts=[{shield:1,sight:1},{power:1,rate:1},{regen:2},{drive:1,critical:1},{drive:1,sight:1}];
  for(const ship of game.units){
    assert.deepEqual(ship.boosts,starts[ship.owner]);
    assert.deepEqual(faction(ship.owner).attributes,ship.boosts);
    assert.equal(faction(ship.owner).attributePoints,0);
  }
  assert.equal(a.maxShield,Math.round(Math.round(shield*1.1)*1.25));
  assert.equal(growthDamage(b),1.2);
  assert.equal(growthFireRate(b),1.1);
  assert.ok(Math.abs(visionRadius(a)-sight*1.15*1.1)<.001);
  const move=(u,q)=>{u.x=q.x;u.y=q.y;};
  move(a,s.fields[0]);advanceSpace(.05);assert.equal(dist(a,s.fields[1]),0);
  const landing={x:a.x,y:a.y};
  advanceSpace(.05);assert.equal(dist(a,landing),0);
  move(a,s.fields.find(f=>f.kind==='cloud'));assert.equal(visibleEntity(1,a),false);
  move(a,s.fields.find(f=>f.kind==='hole'));
  const before=a.shield;
  advanceSpace(.05);assert.ok(a.shield<before);
  game.time=285;advanceSpace(.05);
  game.time=300;advanceSpace(.05);
  assert.ok(s.nova&&s.storm&&s.crate);
  assert.equal(game.meteors.length,6);
  const boss=game.meteors.find(m=>m.boss);
  hitMeteor(a,boss,1e6);
  assert.equal(faction(0).totalXP,meteorXP(boss));
  const rock=game.meteors[0];
  hitMeteor(a,rock,1e6);
  assert.equal(faction(0).totalXP,meteorXP(boss)+meteorXP(rock));
  move(e,s.crate);advanceSpace(.05);assert.equal(faction(4).crates,1);
  faction(0).attributePoints=20;
  assert.ok(growthAction(0,{choice:'critical',bulk:true,ships:[a.id]}));
  assert.equal(a.boosts.critical,10);
  for(let i=0;i<100;i++) growthStrike(a,10);
  assert.ok(faction(0).criticals>0);
  c.hp=c.maxHp/2;c.lastHit=game.time;
  recover(c,1);assert.ok(c.hp>c.maxHp/2);
  d.lastHit=game.time-13;d.lastFire=game.time-13;assert.ok(concealedFrom(1,d));
  const w=game.planets[0];
  move(e,w);w.integrity=1;e.attackAt=0;
  const xp=faction(4).totalXP||0;
  bombard(e,{planet:w.id,cycle:0},.05);
  assert.ok(Math.abs(faction(4).totalXP-xp-GROWTH_WORLDS[w.grade][2]*1.15)<.001);
  for(let i=0;i<20;i++) tick(.05);
  createGame({...options,victory:'conquest'},slots);
  game.time=301;tick(.05);
  assert.ok(game.space.nova&&!game.space.crate&&!game.meteors.some(m=>m.boss));

  createGame({...DEFAULTS,size:1,seed:'Trio',victory:'growth',growthBoss:true,growthCrates:true},slots);
  const [pilot,wing]=game.units;
  let total=0;
  for(const form of [0,1,2,0]){
    game.time=game.space.nextBoss-15;advanceSpace(.05);
    game.time=game.space.nextBoss;
    advanceSpace(.05);
    const enemy=game.meteors.find(m=>m.boss&&alive(m));
    assert.equal(enemy.form,form);
    const crate={...game.space.crate};
    advanceSpace(.05);
    assert.ok(dist(crate,game.space.crate)>0);
    const origin={...enemy};
    for(const ship of [pilot,wing]){
      move(ship,enemy);ship.hp=1000;ship.shield=0;
    }
    wing.x+=220;
    enemy.hp-=100;
    game.time+=7;
    bossAttack(enemy,.05);
    assert.ok(dist(origin,enemy)>0);
    assert.equal(pilot.hp,1000-enemy.damage-(form===2?enemy.damage*1.18:0));
    assert.equal(wing.hp,1000-[enemy.damage,0,enemy.damage*1.18][form]);
    assert.equal(enemy.hp>enemy.maxHp-100,form===1);
    hitMeteor(pilot,enemy,1e6);
    total+=meteorXP(enemy);
    assert.equal(faction(0).totalXP,total);
  }
}
