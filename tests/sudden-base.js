const fs=require('node:fs');
const assert=require('node:assert/strict');
const source='data simulation stellar meteors walls game-modes ai lan-actions'.split(' ')
  .map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);

function check() {
  const start=victory=>createGame({...DEFAULTS,victory,seed:'Bandeira',visibility:'full',peace:0},
    [0,1,2].map(id=>({id,team:id+1,civ:id,name:'C'+id,colorId:id+1,difficulty:1,control:id?'ai':'human'})));
  start('suddenBase');
  const [p,rival,last]=game.players;
  const initial=at(p.initialBase);
  const second=addBuilding(0,'base',p.x+500,p.y+500,true);
  assert.equal(initial.maxHp,3*BUILD.base.hp);
  assert.equal(second.maxHp,BUILD.base.hp);
  assert.equal(constructionStage(0,'base'),3);
  p.tech.fortification_2=true;
  applyFortification(initial);
  applyFortification(second);
  assert.equal(initial.maxHp,3*second.maxHp);
  destroy(second);
  updateVictory();
  assert(!p.defeated);
  assert.equal(constructionStage(0,'laserTower'),4);
  const tower=addBuilding(0,'laserTower',p.x+155,p.y,true);
  const target=addUnit(1,'worker',p.x+510,p.y);
  tick(SIMULATION_STEP);
  assert.equal(tower.beamTarget,target.id);
  const shield=target.shield;
  updateBuilding(tower,.2);
  assert(Math.abs(shield-target.shield-12)<1e-6);
  target.x+=900;
  updateBuilding(tower,.2);
  assert.equal(tower.beamTarget,null);
  const reserve=addBuilding(rival.id,'base',rival.x+400,rival.y,true);
  destroy(at(rival.initialBase));
  updateVictory();
  assert(rival.defeated&&!alive(reserve));
  assert.equal(game.result,null);
  destroy(at(last.initialBase));
  updateVictory();
  assert.equal(game.result,'win');
  start('conquest');
  assert.equal(game.buildings.find(b=>b.kind==='base').maxHp,BUILD.base.hp);
}
