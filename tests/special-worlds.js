const fs=require('node:fs');
const assert=require('node:assert/strict');
const source='data simulation stellar meteors walls game-modes ai lan-actions'.split(' ')
  .map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);
function check(){
  function start(special=true,victory='growth'){
    createGame({...DEFAULTS,growthSpecial:special,victory,size:1,visibility:'full',seed:'PLA-01'},
      [0,1].map(id=>({id,team:id+1,civ:id,name:'P'+id,colorId:id+1,difficulty:1,control:'human'})));
  }
  start(false);
  assert.ok(!game.planets.some(w=>w.special));
  start(true,'conquest');
  assert.ok(!game.planets.some(w=>w.special));
  start();
  const types=()=>game.planets.map(w=>w.special);
  const first=types();
  assert.equal(first.filter(Boolean).length,Math.round(first.length*.15));
  assert.ok(game.planets.every(w=>!w.special||w.startFor==null));
  start();
  assert.deepEqual(types(),first);
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b);
  for(const combat of [false,true]) for(const many of [false,true]){
    start();
    const [u,v]=game.units;
    if(combat) applyDamage(u,v,1,'feixe');
    u.hp=u.maxHp*.2;
    const p=faction(0);
    awardGrowth(p,many?10000:growthCost(1));
    near(u.hp/u.maxHp,.2+(many?.30:.10)*(combat?.5:1));
    if(combat) assert.equal(faction(1).fleetCombatUntil,game.time+5);
  }
  for(const kind of Object.keys(GROWTH_SPECIAL)){
    start();
    const w=game.planets.find(w=>w.startFor===0),u=game.units[0],p=faction(0);
    w.special=kind;w.grade=0;resetGrowthWorld(w);
    u.x=w.x+100;u.y=w.y;u.hp=u.maxHp*.5;
    const shoot=()=>{u.attackAt=0;bombard(u,{planet:w.id,cycle:w.cycle||0},.05);};
    if(kind==='fortified'){
      shoot();near(w.barrier,7);near(w.integrity,100);
      game.time+=6;advanceSpecialWorlds(1);near(w.barrier,8.25);
      resetGrowthWorld(w);near(w.barrier,25);
      continue;
    }
    if(kind==='frozen') near(growthFireRate(u),.75);
    w.integrity=1;
    shoot();
    assert.equal(w.integrity,0);
    near(p.totalXP,kind==='crystal'?15:10);
    if(kind==='golden') assert.equal(p.attributePoints,1);
    if(kind==='volcanic') near(u.shield,u.maxShield-u.maxHp*.25);
    if(kind==='radioactive') near(u.shield,u.maxShield-u.maxHp*.001);
    if(kind==='habitable') near(u.hp/u.maxHp,.7);
    if(kind==='frozen') near(growthFireRate(u),1);
    if(kind==='exotic'){
      near(growthDamage(u),1.25);game.time+=30;near(growthDamage(u),1);
    }
    if(kind==='collapsed'){
      for(let i=0;i<100;i++) specialWorldAftermath(w);
      assert.equal(game.space.fields.length,4);
      game.time+=45;advanceSpecialWorlds(.05);assert.equal(game.space.fields.length,0);
    }
  }
}
