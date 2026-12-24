const fs=require('node:fs');
const assert=require('node:assert/strict');
const source='data simulation stellar meteors walls game-modes ai lan-actions'.split(' ')
  .map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);
function check() {
  function start(form) {
    createGame({...DEFAULTS,victory:'growth',growthBoss:true,visibility:'full',seed:'BOS',size:1},
      [0,1].map(id=>({id,team:id+1,civ:0,name:'P'+id,colorId:id+1,difficulty:1,control:'human'})));
    game.space.nextForm=form;
    const [u,v]=game.units;
    for(const ship of [u,v]) Object.assign(ship,{x:3500,y:3000,hp:5000,maxHp:5000,shield:0,maxShield:0});
    game.time=285;advanceSpace(.05);
    game.time=300;advanceSpace(.05);
    const m=game.meteors.find(u=>u.boss);
    Object.assign(m,{x:3000,y:3000,turnAt:500,angle:0});
    return {m,u,v};
  }
  const phase=(m,ratio)=>{m.hp=m.maxHp*ratio;bossAttack(m,.05);};
  {
    const {m,u,v}=start(0),profile=bossProfile(m);
    const base=bossStats(profile);
    assert.equal(m.maxHp,base.hp);
    game.config.growthRate=5;
    assert.ok(bossStats(profile).hp>base.hp);
    game.config.growthRate=1;
    faction(1).defeated=true;
    assert.ok(bossStats(profile).hp<base.hp);
    faction(1).defeated=false;
    faction(0).growthLevel=80;
    const harder=bossStats(profile);
    assert.ok(harder.damage>base.damage);
    growthShip(0,500,500);
    assert.ok(bossStats(profile).hp>harder.hp);
    assert.equal(m.maxHp,base.hp);
    assert.equal(m.damage,base.damage);
    phase(m,.70);
    assert.equal(m.phase,2);
    assert.ok(m.dronesUntil>game.time);
    assert.ok(u.hp+v.hp<10000-2*m.damage);
    phase(m,.30);
    assert.equal(m.phase,3);
    assert.ok(m.attackAt-game.time<1);
    assert.equal(m.volley.points.length,3);
    const hp=u.hp,escaped=v.hp;
    v.x=5500;game.time=m.volley.end;m.attackAt=500;
    bossAttack(m,.05);
    assert.ok(u.hp<hp);assert.equal(v.hp,escaped);
    assert.ok(!m.volley);
  }
  {
    const {m,u}=start(1);
    phase(m,.70);
    assert.ok(m.rush&&m.hp>m.maxHp*.7);
    const hp=u.hp;
    for(let i=0;i<39;i++){game.time+=.05;m.attackAt=500;bossAttack(m,.05);}
    assert.ok(m.x>3400&&u.hp<hp&&!m.rush);
    assert.equal(m.phase,2);
    phase(m,.3);
    assert.ok(u.snaredUntil>game.time);
    command(u,{type:'move',x:5000,y:3000});
    const x=u.x;
    updateUnit(u,.05);assert.equal(u.x,x);
    game.time+=3;updateUnit(u,.05);assert.ok(u.x>x);
  }
  {
    const {m,u,v}=start(2);
    phase(m,.7);
    assert.equal(m.rayStart,game.time);
    const hp=u.hp;
    bossAttack(m,.05);assert.ok(u.hp<hp);
    game.time+=1;
    assert.ok(solarAngle(m)>0);
    phase(m,.3);
    const s=game.space;
    s.nova={x:100,y:100,r:30,end:500};
    hitMeteor(u,m,1e9);
    assert.equal(s.helioNova.end,game.time+10);
    const before=v.hp;
    u.x=5500;
    const safe=u.hp;
    game.time+=9;advanceSpace(.05);assert.equal(v.hp,before);
    game.time++;advanceSpace(.05);
    assert.ok(v.hp<before&&s.nova&&!s.helioNova);
    assert.equal(u.hp,safe);
    assert.equal(faction(0).bossKills,1);
  }
}
