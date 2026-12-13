const fs=require('node:fs');
const assert=require('node:assert/strict');
const source='data simulation stellar meteors walls game-modes ai lan-actions'.split(' ')
  .map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);

function check(){
  const start=lan=>createGame({...DEFAULTS,seed:'audit',stage:2,locked:false,lan},
    range(3,id=>({id,civ:id,team:id+1,name:'C'+id,colorId:id+1,difficulty:1,control:!id||lan?'human':'ai'})));
  start(true);
  const offer=()=>applyLanAction(1,{type:'relation',to:0,relation:'ally'});
  const reply=accept=>applyLanAction(0,{type:'allianceReply',from:1,ends:game.time+60,accept});
  assert(offer()&&!ally(0,1)&&reply(false)&&!ally(0,1));
  assert(offer()&&reply(true)&&ally(0,1));
  start(true);
  assert(offer());
  game.time=60;
  tick(SIMULATION_STEP);
  assert(!human().offers.length);
  for(const lan of [true,false]){
    start(lan);
    game.relations[keyFor(0,1)]=game.relations[keyFor(0,2)]='ally';
    updateVictory();
    assert(!game.result&&!game.lanWinners);
  }
  start(false);
  const p=faction(1),base=buildingsOf(1).find(b=>b.kind==='base');
  p.bank=[0,0,0,0];
  const ship=addUnit(1,'tactical',base.x+120,base.y);
  destroy(base);rebuildSectors();updateAI(p);
  assert(ship.current);
}
