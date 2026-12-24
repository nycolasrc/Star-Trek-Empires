const fs=require('node:fs');
const assert=require('node:assert/strict');
const source='data simulation stellar meteors walls game-modes ai lan-actions'.split(' ')
  .map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);
function check(){
  const slots=[0,1].map(id=>({id,team:id+1,civ:id,name:'P'+id,colorId:id+1,difficulty:1,control:'human'}));
  const step=t=>{game.time=t;advanceSpace(.05);};
  const boss=()=>game.meteors.find(m=>m.boss&&alive(m));
  createGame({...DEFAULTS,victory:'growth',growthBoss:true,seed:'BOS-06'},slots);
  step(284.99);assert.ok(!game.space.bossWarning);
  step(285);
  const first=game.space.bossWarning;
  assert.equal(first.form,0);
  assert.equal(game.space.nextBoss-game.time,15);
  const notices=game.logs.length;
  game.space=JSON.parse(JSON.stringify(game.space));
  step(299.99);
  assert.deepEqual(game.space.bossWarning,first);
  assert.equal(game.logs.length,notices);
  assert.ok(!boss());
  step(300);
  assert.ok(!game.space.bossWarning);
  assert.equal(dist(first,boss()),0);
  step(680);
  assert.ok(!game.space.bossWarning);
  hitMeteor(game.units[0],boss(),1e8);
  step(681);
  for(const form of [1,2,0]){
    const warning=game.space.bossWarning;
    assert.equal(warning.form,form);
    assert.equal(game.space.nextBoss-game.time,15);
    step(game.space.nextBoss);
    assert.equal(boss().form,form);
    assert.equal(dist(warning,boss()),0);
    hitMeteor(game.units[0],boss(),1e8);
    step(game.space.nextBoss-15);
  }
  createGame({...DEFAULTS,victory:'growth',growthBoss:false,growthCrates:true,seed:'Off'},slots);
  step(300);
  assert.ok(!boss()&&!game.space.bossWarning);
}
