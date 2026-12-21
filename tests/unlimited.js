const fs=require('node:fs');
const assert=require('node:assert/strict');
const source='data simulation stellar meteors walls game-modes ai lan-actions'.split(' ')
  .map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);

function check() {
  const slots=range(2,id=>({id,civ:0,team:id+1,name:'P'+id,colorId:id+1,difficulty:1,control:id?'ai':'human'}));
  const config={...DEFAULTS,seed:'Infinito',victory:'sandbox'};
  createGame({...config,initial:UNLIMITED_INITIAL},slots);
  function verify() {
    for(const p of game.players) {
      const before=p.bank.slice();
      assert(before.every(Number.isFinite));
      assert(hasCost(p,[100000,100000,100000,100000]));
      pay(p,[100000,100000,100000,100000]);
      p.bank[2]-=100;
      p.bank[1]+=500;
      assert.deepEqual(p.bank,before);
      assert.equal(stockLabel(p.bank[0]),'∞');
    }
  }
  verify();
  tick(SIMULATION_STEP);
  game=JSON.parse(JSON.stringify(game,(_,v)=>v instanceof Uint8Array?Array.from(v):v));
  initRuntime();
  verify();
  createGame(config,slots);
  assert.deepEqual(human().bank,STARTING_RESOURCES);
  pay(human(),[10,0,0,0]);
  assert.equal(human().bank[0],STARTING_RESOURCES[0]-10);
}
