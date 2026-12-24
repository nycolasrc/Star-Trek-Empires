const fs=require('node:fs');
const assert=require('node:assert/strict');
const source='data simulation stellar meteors walls game-modes ai lan-actions'.split(' ')
  .map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);
function check() {
  const slots=[0,1].map(id=>({id,team:id+1,civ:0,name:'P'+id,colorId:id+1,difficulty:1,control:'human'}));
  createGame({...DEFAULTS,victory:'growth',visibility:'full',size:1,seed:'QDV'},slots);
  const [a,b]=game.units;
  const numbers=()=>runtime.effects.filter(fx=>fx.type==='damage');
  applyDamage(a,b,10,'laser');
  applyDamage(a,b,4,'laser');
  assert.equal(numbers().length,1);
  assert.equal(numbers()[0].amount,14);
  assert.equal(numbers()[0].critical,false);
  a.boosts.critical=50; // force the critical branch
  applyDamage(a,b,12,'laser');
  assert.equal(numbers()[1].amount,24);
  assert.equal(numbers()[1].critical,true);
  game.time+=1;
  b.shield=5;b.hp=4;
  applyDamage(a,b,10,'laser');
  assert.equal(numbers().at(-1).amount,9);
  assert.ok(numbers().at(-1).critical);
  const w=game.planets[0];
  a.x=w.x+80;a.y=w.y;w.integrity=3;w.barrier=2;w.special='fortified';
  bombard(a,{planet:w.id,cycle:0},.05);
  assert.equal(numbers().at(-1).amount,5);
  assert.ok(numbers().at(-1).critical);
  const rock=addMeteor(2,a,0,1000);
  rock.hp=7;
  applyDamage(a,rock,12,'laser');
  assert.equal(numbers().at(-1).amount,7);
  createGame({...DEFAULTS,victory:'growth',visibility:'hidden',size:1,seed:'QDV'},slots);
  growthHitNumber(game.units[1],20);
  assert.equal(numbers()[0].viewers,2);
  createGame({...DEFAULTS,victory:'conquest',size:1,seed:'QDV'},slots);
  growthHitNumber(game.units[0],20);
  assert.equal(numbers().length,0);
}
