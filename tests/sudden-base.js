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
  countFleetUpkeep();
  const baseline=fleetUpkeep(0);
  const unfinished=addBuilding(0,'laserTower',p.x-155,p.y);
  countFleetUpkeep();
  assert.equal(fleetUpkeep(0),baseline);
  destroy(unfinished);
  const tower=addBuilding(0,'laserTower',p.x+155,p.y,true);
  const stock=p.bank[1];
  chargeFleetUpkeep(60);
  assert.equal(p.bank[1],stock-(baseline+15));
  const target=addUnit(1,'worker',p.x+510,p.y);
  tick(SIMULATION_STEP);
  assert.equal(tower.beamTarget,target.id);
  const shield=target.shield;
  updateBuilding(tower,.2);
  assert(Math.abs(shield-target.shield-10)<1e-6);
  target.x+=900;
  updateBuilding(tower,.2);
  assert.equal(tower.beamTarget,null);
  p.bank.fill(10000);
  p.stage=3;
  assert(!enqueue(tower,'tech','dual_beam'));
  p.stage=4;
  assert(!availableTech(initial,'dual_beam'));
  assert(enqueue(tower,'tech','dual_beam'));
  assert(!enqueue(tower,'tech','dual_beam'));
  const a=addUnit(1,'worker',tower.x+300,tower.y);
  const b=addUnit(1,'worker',tower.x+340,tower.y);
  tick(SIMULATION_STEP);
  assert.equal(tower.secondBeamTarget,null);
  completeProduction(tower,tower.queue.shift());
  const fresh=addBuilding(0,'laserTower',tower.x,tower.y+80,true);
  for(const site of [tower,fresh]) {
    const before=[a.shield,b.shield];
    updateBuilding(site,.1);
    assert.deepEqual([site.beamTarget,site.secondBeamTarget],[a.id,b.id]);
    assert.deepEqual([a.shield,b.shield],[before[0]-5,before[1]-3.5]);
  }
  a.x+=1000;
  const hp=b.shield;
  updateBuilding(tower,.1);
  assert.equal(tower.beamTarget,b.id);
  assert.equal(tower.secondBeamTarget,null);
  assert.equal(b.shield,hp-5);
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
