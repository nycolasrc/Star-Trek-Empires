const fs=require('node:fs');
const assert=require('node:assert/strict');
const source='data simulation stellar meteors walls game-modes ai lan-actions'.split(' ')
  .map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);
function check() {
  const slots=[0,1].map(id=>({id,team:id+1,civ:0,name:'P'+id,colorId:id+1,difficulty:1,control:'human'}));
  for(const [n,percent] of [0,0,20,35,35,60,60,60,100,100].entries()) {
    createGame({...DEFAULTS,victory:'growth',visibility:'full',size:1,seed:'MEC03',growthRate:.5},slots);
    const [a,b]=game.units;
    const kill=(ship,target)=>applyDamage(ship,target,1e6,'laser');
    faction(0).growthLevel=game.config.growthLimit;
    for(let i=0;i<n;i++) kill(a,growthShip(1,0,0));
    assert.equal(growthBounty(faction(0)),percent);
    const spare=growthShip(0,a.x,a.y);
    destroy(growthShip(0,0,0),{scuttled:true});
    initRuntime();
    assert.equal(growthBounty(faction(0)),percent);
    a.kind='cruiser';
    kill(b,a);kill(b,a);
    assert.equal(faction(1).totalXP,20*(100+percent)/100);
    assert.equal(faction(0).growthStreak,0);
    kill(b,spare);
    assert.equal(faction(1).totalXP,20*(100+percent)/100+5);
    assert.equal(growthBounty(faction(1)),20);
  }
}
