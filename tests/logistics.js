const fs=require('node:fs');
const assert=require('node:assert/strict');
const source='data simulation stellar meteors walls game-modes ai lan-actions'.split(' ')
  .map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);

function check() {
  createGame({...DEFAULTS,seed:'Apollo',victory:'sandbox',events:true},
    [0,1].map(id=>({id,civ:id,team:id+1,name:'C'+id,colorId:id+1,difficulty:1,control:id?'ai':'human'})));
  const player=human(),ai=faction(1);
  player.stage=ai.stage=2;
  const base=buildingsOf(0).find(b=>b.kind==='base');
  const ship=addUnit(0,'apollo',base.x+120,base.y);
  player.bank=[2000,3000,0,1500];
  createRelief(player,false);
  const job=player.relief;
  assert(dispatchRelief(player,ship,job.ends));
  for(let i=0;i<25;i++) {game.time+=SIMULATION_STEP;updateUnit(ship,SIMULATION_STEP);}
  assert(job.departed);
  assert(cancelRelief(player,job.ends));
  assert.equal(player.bank[1],2700);
  assert(!dispatchRelief(player,ship,job.ends));
  for(let i=0;i<6000&&ship.returnLoad;i++) {game.time+=SIMULATION_STEP;updateUnit(ship,SIMULATION_STEP);}
  assert.equal(player.bank[1],3000);
  assert(!ship.returnLoad);
  assert(dispatchRelief(player,ship,job.ends));
  destroy(ship);
  updateRelief(player);
  assert.equal(player.bank[1],2700);
  assert(!job.ship);
  ai.bank=[4000,6000,4000,2500];
  const home=buildingsOf(1).find(b=>b.kind==='base');
  updateRelief(ai);
  assert(ai.nextRelief>game.time);
  createRelief(ai,true);
  const plan=()=>aiRelief(ai,home,unitsOf(1),buildingsOf(1),BUILD.base.cost,false,[]);
  plan();plan();
  assert.equal(home.queue.filter(t=>t.key==='apollo').length,1);
  completeProduction(home,home.queue.shift());
  rebuildSectors();
  plan();
  assert(ai.relief.ship);
  const transport=at(ai.relief.ship);
  const {reward,receive}=ai.relief,amount=ai.bank[receive];
  for(let i=0;i<5500&&ai.relief;i++){game.time+=SIMULATION_STEP;updateUnit(transport,SIMULATION_STEP);}
  assert.equal(ai.bank[receive],amount+reward);
  for(let i=0;i<550;i++) notifyPlayer(0,'Registro '+i);
  assert.equal(game.logs.length,500);
  assert.equal(game.logs[0].message,'Registro 50');
}
