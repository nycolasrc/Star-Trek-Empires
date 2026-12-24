const fs=require('node:fs');
const assert=require('node:assert/strict');
const source='data simulation stellar meteors walls game-modes ai lan-actions'.split(' ')
  .map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);
function check() {
  const slots=[0,1,2].map(id=>({id,team:id+1,civ:0,name:'P'+id,colorId:id+1,difficulty:1,control:'human'}));
  for(const form of [0,1,2]) {
    createGame({...DEFAULTS,victory:'growth',growthBoss:true,size:1,seed:'Patrulha'},slots);
    game.space.nextForm=form;
    game.time=285;advanceSpace(.05);
    game.time=300;advanceSpace(.05);
    const m=game.meteors.find(b=>b.boss);
    const [a,b,c]=game.units;
    Object.assign(m,{x:3000,y:3000});
    Object.assign(a,{x:3300,y:3000});
    Object.assign(b,{x:3350,y:3000});
    Object.assign(c,{x:2200,y:3000});
    growthShip(a.owner,3310,3000);
    growthShip(b.owner,3360,3000);
    if(form===0) {
      const original=game.planets;
      game.planets=[3100,2100,2150,2200,2250].map((x,id)=>({id,x,y:3100,integrity:1}));
      assert.ok(guardianSite(m).x<3000);
      for(const w of game.planets.slice(1)) w.integrity=0;
      assert.equal(guardianSite(m).id,0);
      game.planets=original;
    }
    if(form===1) assert.equal(isolatedPrey(m),c);
    if(form===2) {
      const anchor=helioAnchor(m);
      for(let i=0;i<600;i++) {game.time+=.05;bossPatrol(m,.05);}
      assert.ok(dist(anchor,m)>250&&dist(anchor,m)<500);
      game.stars=[{x:250,y:250},{x:4100,y:4200}];
      assert.equal(helioAnchor(m),game.stars[1]);
    }
    hitMeteor(a,m,1);
    assert.equal(faction(0).combatBoss,m.id);
    assert.equal(faction(1).combatBoss,undefined);
    const before=dist(a,m);
    bossPatrol(m,.05);
    assert.ok(runtime.bossPatrol.chasing&&dist(a,m)<before);
    bossShot(m,b,1);
    assert.equal(faction(1).combatBoss,m.id);
    game.time+=8;
    bossPatrol(m,.05);
    assert.ok(!runtime.bossPatrol.chasing);
    assert.ok(faction(0).bossCombatUntil<=game.time);
  }
}
