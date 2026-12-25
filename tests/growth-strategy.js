const fs=require('node:fs');
const assert=require('node:assert/strict');
const source='data simulation stellar meteors walls game-modes ai lan-actions'.split(' ')
  .map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);
function check(){
  function start(options={}) {
    createGame({...DEFAULTS,victory:'growth',size:1,visibility:'full',growthBoss:true,seed:'strategy',...options},
      [0,1].map(id=>({id,team:id+1,civ:id?1:2,name:'P'+id,colorId:id+1,difficulty:1,control:'human'})));
    return game.units;
  }
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);
  for(const gap of [29,30]){
    const [a,b]=start();
    const boss=Object.assign(addMeteor(2,a,0,game.size),{boss:true,form:0,hp:18000,maxHp:18000});
    const pool=meteorXP(boss);
    assert.equal(pool,Math.round(1200*Math.sqrt(2)));
    hitMeteor(a,boss,16200);game.time=gap;hitMeteor(b,boss,1e6);
    near(faction(0).totalXP||0,gap===30?0:pool*.865);
    near(faction(1).totalXP,gap===30?pool:pool*.135);
    const best=gap===30?b:a;
    near(growthFireRate(best),1.15);
    game.time+=60;near(growthFireRate(best),1);
  }
  start({growthSpecial:true,growthRenew:1});
  const w=game.planets.find(w=>w.startFor==null&&w.grade===2);
  const pos={x:w.x,y:w.y};
  renewGrowthWorld(w);assert.equal(w.grade,2);
  game.config.growthRenew=2;renewGrowthWorld(w);assert.equal(Math.abs(w.grade-2),1);
  game.config.growthRenew=3;renewGrowthWorld(w);
  assert.ok(dist(w,pos)>0&&runtime.staticGrid.near(w,30).includes(w));
  const grade=w.grade;
  game.config.growthRenew=4;renewGrowthWorld(w);assert.equal(w.grade,grade+1);
  game.config.growthRenew=5;w.special='fortified';w.barrier=45;
  for(let i=0;i<10&&w.special==='fortified';i++) renewGrowthWorld(w);
  assert.equal(w.barrier,undefined);
  const [e,u]=start({growthSpecial:true});
  const p=faction(1);p.growthLevel=30;
  for(const world of game.planets) world.integrity=0;
  const gold=game.planets[0];
  Object.assign(gold,{special:'golden',x:4200,y:4000,integrity:100});
  Object.assign(u,{x:4000,y:4000});Object.assign(e,{x:7000,y:7000});
  growthAI(p);assert.equal(u.current.planet,gold.id);
  const plan=p.growthPlan;game.time+=3;growthAI(p);assert.equal(plan,p.growthPlan);
  game.time+=25;Object.assign(e,{x:4800,y:4000});e.boosts.drive=6;
  growthAI(p);assert.ok(p.growthPlan.counter.drive>=4);
  const [a,b]=start({growthSudden:true,growthTraits:true,shape:'hollow'});
  assert.equal(game.config.growthGas,true);
  game.time=1080;
  Object.assign(a,{x:20,y:20});a.hp=a.maxHp*.8;
  const before=a.hp;
  Object.assign(b,gasZone().refuge);
  tick(.05);
  near(a.hp,before-a.maxHp*.1*.05);
  assert.ok(game.players.every(p=>p.tech.galactic_vision));
  faction(0).attributePoints=8;
  assert.ok(!growthAction(0,{choice:'clone',ships:[a.id]}));
  near(gasZone(1200).side,120);
  assert.equal(gasDamagePercent(1200),25);
  assert.ok(insideGasZone(b,gasZone(1200)));
  const core={x:2000,y:3100},arena=makeArena('rooms',8000,[],{});
  const field=gasField(arena,core);
  const across={x:3000,y:3100};
  assert.ok(field.depth[field.cell(across)]>1000/field.step);
}
