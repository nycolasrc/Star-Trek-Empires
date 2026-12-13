const fs=require('node:fs');
const assert=require('node:assert/strict');
const source='data simulation stellar meteors walls game-modes ai lan-actions'.split(' ')
  .map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);

function check() {
  const start=(locked=false)=>createGame({...DEFAULTS,locked,seed:'Bravo',victory:'sandbox',meteors:false},
    range(3,id=>({id,civ:id,team:id+1,name:'C'+id,colorId:id+1,difficulty:1,control:id?'ai':'human'})));
  start();
  const p=human(),base=buildingsOf(0)[0];
  const ship=addUnit(0,'frigate',base.x+155,base.y);
  const leader=unitsOf(0)[0];
  const action=(mode,data={})=>applyLanAction(0,{type:'doctrine',mode,ships:[ship.id],...data});
  assert(!action('circuit',{points:[base]}));
  assert(!action('circuit',{points:[base,{x:NaN,y:100}]}));
  assert(!action('hold',{ships:[unitsOf(1)[0].id]}));
  assert(!action('escort',{target:unitsOf(1)[0].id}));
  assert(action('escort',{target:leader.id}));
  assert.equal(ship.current.type,'escort');
  assert(action('retreat'));
  ship.hp=10;updateUnit(ship,SIMULATION_STEP);
  assert.equal(ship.current.type,'withdraw');
  ship.hp=ship.maxHp;
  const enemy=addUnit(1,'frigate',ship.x+60,ship.y);
  rebuildSectors();updateVision();game.time=20;
  assert(action('passive'));
  updateUnit(ship,SIMULATION_STEP);
  assert(ship.attackAt<=game.time);
  assert(action('hold'));
  updateUnit(ship,SIMULATION_STEP);
  assert(ship.attackAt>game.time);
  enemy.x=ship.x+combatRange(ship)+enemy.r+12;
  rebuildSectors();updateVision();
  for(const mode of ['defensive','aggressive']){
    assert(action(mode));updateUnit(ship,SIMULATION_STEP);
    assert(ship.nav);
  }
  assert(action('standard'));
  assert(action('circuit',{points:[ship,leader]}));
  for(const expected of [1,0,1]) {
    const order=ship.current;
    Object.assign(ship,order.points[order.index]);
    updateUnit(ship,SIMULATION_STEP);
    assert.equal(order.index,expected);
  }
  assert.equal(sectorName({x:0,y:0}),'Alfa 1');
  assert.equal(sectorName({x:game.size,y:game.size}),SECTOR_NAMES[sectorCount()-1]+' '+sectorCount());
  for(const locked of [true,false]) {
    start(locked);game.time=185;
    for(const id of [1,2]) {
      const ai=faction(id),b=buildingsOf(id)[0];
      for(let i=0;i<6;i++) addUnit(0,'frigate',b.x+100+i*12,b.y);
      rebuildSectors();updateVision();
      assessFront(ai,[],b,aiTargets(ai,[],b));
      assert(ai.aiGoals.reinforce);
    }
    assert.equal(opposed(1,2),locked);
    assert(!ally(1,2));
    game.time+=121;expireAgreements();
    assert(opposed(1,2));
  }
  for(const answer of ['decline','peace','truce','yield','ally']) {
    start();game.time=200;
    const b=buildingsOf(1)[0],ai=faction(1);
    b.hp=10;
    remember(ai,0,'aid',3);
    for(let i=0;i<4;i++) addUnit(0,'frigate',b.x+i*16,b.y+140);
    rebuildSectors();updateVision();
    assessFront(ai,[],b,aiTargets(ai,[],b));
    assert(human().terms);
    const request={type:'terms',...human().terms,answer};
    assert(!applyLanAction(0,{...request,ends:0}));
    assert(applyLanAction(0,request));
    assert(!applyLanAction(0,request));
    if(answer==='yield') assert(ai.defeated);
    if(answer==='ally') assert(ally(0,1));
    if(answer==='peace') assert(!opposed(0,1));
    if(answer==='truce') {
      assert(!opposed(0,1));game.time+=121;expireAgreements();assert(opposed(0,1));
    }
  }
}
