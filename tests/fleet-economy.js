const fs=require('node:fs');
const assert=require('node:assert/strict');
const source='data simulation stellar meteors walls game-modes ai lan-actions'.split(' ')
  .map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);

function check() {
  createGame({...DEFAULTS,victory:'sandbox',seed:'Diplomacia',locked:false,visibility:'full'},
    [0,1,2].map(id=>({id,team:id+1,civ:id,name:'C'+id,colorId:id+1,difficulty:1,control:id?'ai':'human'})));
  const [p,friend,enemy]=game.players;
  p.bank.fill(1000);
  const act=action=>applyLanAction(p.id,action);
  assert.deepEqual(UNITS.slice(0,10).map(def=>unitName(0,def.key)),
    ['Atlantis','Voyager','Mercury','Falcon','Defiant','Galaxy','Constellation','Enterprise','Oracle','Hercules']);
  const ships=UNITS.slice(3,8).map(def=>addUnit(0,def.key,p.x,p.y));
  const speeds=()=>ships.map(ship=>Math.round(warpFactor(warpCapacity(ship))));
  assert.deepEqual(speeds(),[8,7,6,5,4]);
  const lab=addBuilding(0,'lab',p.x,p.y,true);
  for(const [stage,key] of [[2,'warp'],[3,'warp_network'],[4,'combat_warp']]) {
    p.stage=stage-1;
    assert(!availableTech(lab,key));
    p.stage=stage;
    assert(availableTech(lab,key));
    p.tech[key]=true;
  }
  assert.deepEqual(speeds(),[10,9,8,7,6]);
  assert.equal(bioSupplyRate(p),60);
  p.tech.biology=true;
  assert.equal(bioSupplyRate(p),90);
  p.tech.biosynthesis=true;
  assert(Math.abs(bioSupplyRate(p)-121.5)<1e-6);
  const supplies=p.bank[1];
  for(let i=0;i<3;i++) updateBuilding(addBuilding(0,'bio',p.x,p.y,true),60);
  assert(Math.abs(p.bank[1]-supplies-364.5)<1e-6);
  const watch=addBuilding(0,'watch',p.x,p.y,true);
  p.tech.watch_orbit=true;
  assert.equal(watchUpkeep(watch),40);
  watch.watchOrbit={};
  assert.equal(watchUpkeep(watch),30);
  p.tech.watch_orbit_3=true;
  assert.equal(watchUpkeep(watch),20);
  const worker=unitsOf(0).find(u=>u.kind==='worker');
  Object.assign(worker,{cargo:50,cargoType:0,current:{type:'unload'}});
  assert(act({type:'discard',ships:[worker.id]}));
  assert(!worker.cargo&&!worker.current&&p.bank[0]===1000);
  const offer={type:'relation',relation:'ally',to:1,pay:true};
  assert(!act(offer));
  const market=addBuilding(0,'market',p.x,p.y,true);
  assert(!act({...offer,pay:false}));
  p.bank[0]=0;
  assert(!act(offer)&&!ally(0,1));
  p.bank[0]=1000;
  const previous=[...friend.bank];
  assert(act(offer)&&ally(0,1)&&!act(offer));
  assert.deepEqual(friend.bank,previous.map((v,i)=>v+ALLIANCE_PRICE[i]));
  const transfer={type:'tribute',deliveries:[{to:1,amounts:[100,200,0,0]}]};
  assert(act(transfer));
  const before=[...p.bank];
  for(const n of [-100,50,NaN,999900]) assert(!act({type:'tribute',deliveries:[{to:1,amounts:[n,0,0,0]}]}));
  const batch={type:'tribute',deliveries:[...transfer.deliveries,{to:2,amounts:[0,0,100,100]}]};
  assert(!act(batch));
  assert.deepEqual(p.bank,before);
  game.relations[keyFor(0,2)]='ally';
  assert(!act({...batch,deliveries:[...transfer.deliveries,{to:2,amounts:[600,0,0,0]}]}));
  assert.deepEqual(p.bank,before);
  assert(act(batch));
  assert.deepEqual(p.bank,before.map((v,i)=>v-[100,200,100,100][i]));
  game.relations[keyFor(0,2)]='enemy';
  market.hp=0;
  assert(!act(transfer));
  const escort=addUnit(1,'frigate',friend.x,friend.y);
  const scout=unitsOf(1).find(u=>u.kind==='scout');
  const target=buildingsOf(enemy.id)[0];
  addBuilding(1,'market',friend.x,friend.y,true);
  friend.bank.fill(1000);
  for(const order of ['attack','defend','base','reinforce','rally','joint','explore','send']) {
    const balance=sum(p.bank);
    assert(act({type:'coordinate',to:1,order,point:{x:p.x,y:p.y},target:target.id}),order);
    game.time+=9;
    aiCooperation(friend,[escort],[scout]);
    if(order==='send') assert(sum(p.bank)>balance);
    else if(order==='explore') assert.equal(scout.current.type,'move');
    else assert.equal(escort.current.type,order==='attack'?'attack':order==='rally'?'move':'attackMove',order);
  }
}
