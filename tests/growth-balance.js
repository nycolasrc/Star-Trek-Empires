const fs=require('node:fs');
const assert=require('node:assert/strict');
const source='data simulation stellar meteors walls game-modes ai lan-actions'.split(' ')
  .map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);
function check(){
  const start=()=>{
    createGame({...DEFAULTS,victory:'growth',visibility:'full',size:1,seed:'balance',growthFleet:0},
      [0,1,2,3,4].map(id=>({id,team:id+1,civ:id,name:'P'+id,colorId:id+1,difficulty:1,control:'human'})));
    return game.units;
  };
  const act=(choice,...ships)=>applyLanAction(0,{type:'growth',choice,ships:ships.map(u=>u.id)});
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);
  const [a,b,c,d,e]=start();
  for(const u of [a,b,c,d,e]) {
    assert.deepEqual([u.maxHp,u.maxShield,unitSpeed(u),combatRange(u)],[165,67,143,238]);
    near(visionRadius(u),495*1.15);
    near(growthDps(u),18/1.08);
  }
  faction(0).growthLevel=11;
  growthStats(a);
  near(growthDamage(a),1.25);near(unitSpeed(a),143*1.05);
  a.lastFire=game.time;near(unitSpeed(a),143*1.05*.9);
  a.boosts.regen=10;a.hp=1;a.shield=0;
  game.time=5;recover(a,1);
  near(a.hp,1+.03*a.maxHp);near(a.shield,5+.015*a.maxShield);
  assert.deepEqual([1,4,5,9,10,19,20,39,40].map(growthCloneCost),[1,1,2,2,3,3,4,4,5]);
  faction(0).attributePoints=5;
  assert.ok(growthAction(0,{choice:'clone',ships:[a.id],bulk:true}));
  assert.equal(growthFleet(0).length,5);assert.equal(faction(0).attributePoints,1);
  assert.ok(growthReady(game.units.at(-1)));
  assert.ok(!act('clone',a));
  faction(0).attributePoints=5;
  faction(0).fleetCombatUntil=game.time+5;
  assert.ok(act('clone',a));
  const child=game.units.at(-1);
  assert.equal(child.formUntil,game.time+5);
  assert.ok(!act('merge',child,a)&&!act('clone',child)&&!weaponsReady(child));
  game.time+=5;
  assert.ok(growthReady(child)&&weaponsReady(child));
  game.config.growthGas=true;game.time=1300;child.x=20;child.y=20;
  assert.ok(act('clone',child));assert.equal(game.units.at(-1).formUntil,game.time+7);
  for(const reverse of [true,false]){
    const [u]=start(),v=growthShip(0,u.x+30,u.y);
    v.hp*=.1;u.shield*=.2;
    const pair=reverse?[v,u]:[u,v];
    assert.ok(act('merge',...pair));
    assert.ok(!act('merge',...pair));
    game.time=1.99;advanceFusion(u,.05);
    assert.equal(growthFleet(0).length,2);
    game.time=2;advanceFusion(v,.05);
    assert.equal(growthFleet(0).length,1);
    near(pair[0].hp/pair[0].maxHp,.55);near(pair[0].shield/pair[0].maxShield,.6);
  }
  const [u]=start(),v=growthShip(0,u.x<4000?u.x+900:u.x-900,u.y);
  assert.ok(act('merge',u,v));
  assert.ok(!u.fuseEnd);
  command(u,{type:'hold'});
  assert.ok(!u.fusion&&!v.fusion);
  assert.ok(act('merge',u,v));
  for(let i=0;i<300&&alive(v);i++) tick(.05);
  assert.equal(u.kind,'tactical');
  const [x,y,z]=start();
  Object.assign(x,{x:4000,y:4000,kind:'tactical'});
  Object.assign(y,{x:4100,y:4000});
  Object.assign(z,{x:4150,y:4000});
  rebuildSectors();
  applyDamage(x,y,10,'laser');near(y.shield,55.5);
  x.kind='heavy';
  applyDamage(x,y,20,'laser');near(z.shield,62);
  z.kind='flagship';game.relations[keyFor(1,2)]='ally';
  applyDamage(x,y,10,'laser');near(y.shield,26.5);
  assert.equal(acquire(x,300),y);
  assert.ok(!applyLanAction(0,{type:'growth',choice:'priority',priority:'invalid'}));
  for(const priority of Object.keys(GROWTH_TARGETS)){
    assert.ok(applyLanAction(0,{type:'growth',choice:'priority',priority}));
    if(priority==='defend') applyDamage(z,x,1,'laser');
    assert.equal(acquire(x,300).id,['dps','strong','flagship','defend'].includes(priority)?z.id:y.id);
  }
}
