const fs=require('node:fs');
const assert=require('node:assert/strict');
const source='data simulation stellar meteors walls game-modes ai lan-actions'.split(' ')
  .map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);
function check(){
  function start(civ=0) {
    createGame({...DEFAULTS,victory:'growth',growthBoss:true,visibility:'full',seed:'IA-42',size:1},
      [0,1].map(id=>({id,team:id+1,civ:id?civ:0,name:'P'+id,colorId:id+1,difficulty:1,control:id?'ai':'human'})));
    const [e,u]=game.units;
    Object.assign(u,{x:4000,y:4000});
    Object.assign(e,{x:7000,y:7000});
    return {p:faction(1),u,e,s:game.space};
  }
  for(const [civ,key] of ['shield','power','hull','drive','clone'].entries()){
    const {p}=start(civ);
    p.attributePoints=1;p.growthLevel=2;
    growComputerFleet(p);
    if(key==='clone') assert.equal(growthFleet(1).length,2);
    else assert.equal(p.attributes[key],1);
  }
  assert.deepEqual([2,1.3,1,.65,.4].map(growthDecision),['pursue','attack','regroup','avoid','flee']);
  {
    const {p,u,s}=start();
    for(let i=0;i<3;i++) growthShip(1,u.x+i,u.y);
    reindex();
    s.crate={x:4300,y:4000,r:40};
    for(const w of game.planets) w.integrity=0;
    const w=game.planets[0];
    Object.assign(w,{x:4400,y:4100,grade:0,integrity:100});
    growthAI(p);
    const orders=growthFleet(1).map(q=>q.current);
    assert.equal(orders.filter(o=>o.intent==='collect').length,1);
    assert.equal(orders.filter(o=>o.type==='bombard').length,1);
  }
  {
    const {p,u,e,s}=start();
    const wing=growthShip(1,u.x,u.y);reindex();
    Object.assign(e,{x:4200,y:4000,hp:10,shield:0});
    s.fields=[{kind:'cloud',x:3100,y:4000,r:390}];
    wing.hp=wing.maxHp*.2;
    growthAI(p);
    assert.equal(u.current.type,'attack');
    assert.equal(wing.current.intent,'hide');
    wing.hp=wing.maxHp*.4;growthAI(p);assert.ok(wing.recovering);
    wing.hp=wing.maxHp*.7;growthAI(p);assert.ok(!wing.recovering);
  }
  {
    const {p,u,e}=start();
    p.attributes.warp=u.boosts.warp=4;
    Object.assign(e,{x:4200,y:4000,hp:20000});
    growthAI(p);
    assert.equal(u.current.intent,'flee');
    updateUnit(u,.05);
    assert.equal(u.warp,'charge');
  }
  {
    const {p,u,s}=start();
    const goal={x:6600,y:4000};
    s.fields=[{kind:'hole',x:5100,y:4000,r:310}];
    growthRoute(u,goal,growthThreats(),'test');
    assert.equal(u.current.intent,'detour');
    assert.ok(distanceToWall(u,u.current,s.fields[0])>310);
    s.fields=[{kind:'portal',x:4200,y:4000,r:85},{kind:'portal',x:6200,y:4000,r:85}];
    growthRoute(u,goal,growthThreats(),'test');
    assert.equal(u.current.intent,'portal');
    assert.equal(u.current.x,4200);
    s.nova={x:3900,y:4000,r:500,end:25};
    growthAI(p);
    assert.equal(u.current.intent,'evacuate');
    assert.ok(growthSafe(u.current,growthThreats()));
    delete s.nova;
    game.config.growthGas=true;game.time=179;u.x=30;
    assert.equal(gasInset(),0);
    growthAI(p);assert.equal(u.current.intent,'escapeGas');
  }
  {
    const {p,u}=start();
    const m=Object.assign(addMeteor(2,{x:4500,y:4000},0,5000),{boss:true,hp:10000,maxHp:10000,damage:80,form:0});
    growthAI(p);assert.equal(u.current.intent,'avoidBoss');
    m.hp=1;growthAI(p);assert.equal(u.current.target,m.id);
  }
  {
    const {p,u,e}=start();
    const env=growthThreats(),enemyGrid=new Sectors(800);
    const ctx={p,env,enemyGrid,reserved:new Map(),dps:new Map([[u,growthDps(u)]])};
    const w={id:0,x:4500,y:4000,r:40,grade:1,integrity:200};
    const base=growthYield(u,w,ctx);
    assert.ok(base>0);
    assert.ok(growthYield(u,{...w,special:'crystal'},ctx)>base);
    assert.ok(growthYield(u,{...w,barrier:100},ctx)<base);
    assert.ok(growthYield(u,{...w,x:6200},ctx)<base);
    assert.ok(growthYield(u,{...w,grade:14,integrity:60000},ctx)<base);
    Object.assign(e,{x:4700,y:4000});enemyGrid.add(e);
    assert.ok(growthYield(u,w,ctx)<base);
    env.danger.push({x:w.x,y:w.y,r:400});
    assert.equal(growthYield(u,w,ctx),0);
  }
  {
    const {p,u,e,s}=start(3);
    Object.assign(e,{x:4500,y:4000});
    s.fields=[{kind:'cloud',x:3650,y:4000,r:390}];
    growthAI(p);
    assert.equal(u.current.intent,'ambush');
    game.time+=7;growthAI(p);
    assert.equal(u.current.type,'attack');
  }
  {
    const {p,u}=start(2);
    for(let i=0;i<3;i++) growthShip(1,u.x+i,u.y);
    reindex();growComputerFleet(p);
    assert.equal(growthFleet(1).filter(q=>q.fusion).length,2);
    game.time+=2;advanceFusion(u,.05);
    assert.equal(growthFleet(1).length,3);
    assert.ok(growthFleet(1).some(q=>q.kind==='tactical'));
  }
}
