const fs=require('node:fs');
const assert=require('node:assert/strict');
const source='data simulation stellar meteors walls game-modes ai lan-actions'.split(' ')
  .map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);

function check() {
  createGame({...DEFAULTS,seed:'Perdas',victory:'sandbox',events:true},
    [0,1].map(id=>({id,civ:id,team:id+1,name:'C'+id,colorId:id+1,difficulty:1,control:id?'ai':'human'})));
  const losses=()=>game.logs.filter(log=>log.type==='ship-loss').map(log=>[log.kind,log.count]);
  const lose=(kind,owner=0)=>destroy(addUnit(owner,kind,100,100));
  lose('worker',1);
  assert.deepEqual(losses(),[]);
  lose('apollo');
  lose('worker');
  game.time+=4;
  lose('apollo');
  assert.deepEqual(losses(),[['worker',1],['apollo',2]]);
  game.time+=6;
  lose('apollo');
  assert.deepEqual(losses(),[['worker',1],['apollo',2],['apollo',1]]);
  assert.equal(human().battle.shipsLost,4);
}
