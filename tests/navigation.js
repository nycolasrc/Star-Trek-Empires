const fs=require('node:fs');
const assert=require('node:assert/strict');
const source=['data','simulation','stellar','walls','lan-actions'].map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);

function check() {
  const p={id:1,civ:0,stage:4,tech:{warp:true},bank:[500,500,50000,0],battle:{structuresBuilt:0},supplyCoverage:1,explored:[1,1,1,1]};
  game={players:[p],time:0,fogCells:2,stars:[],units:[],buildings:[],nextId:1,config:{peace:-1},size:16000,relations:{[keyFor(1,2)]:'ally'},rng:31};
  runtime={players:new Map([[1,p]]),entities:new Map(),layoutVersion:0,staticGrid:{near:()=>[]},unitLists:new Map([[1,game.units]])};
  const build=(kind,x,y)=>addBuilding(1,kind,x,y,true);
  const worker=addUnit(1,'worker',500,500);
  worker.autoRepair='structures';
  for(const kind of ['post','refinery','shipyard','wallgate','wall']) {
    const site=addBuilding(1,kind,900,1200);
    for(let i=0;i<11;i++) advanceConstruction(site,.095);
    assert.equal(site.hp,site.maxHp);
    if(kind.startsWith('wall')) assert(!canOrbit(addUnit(1,'scout',600,600),site));
  }
  seekRepair(worker,p);
  assert(!worker.current);
  game.buildings[0].hp-=1;
  seekRepair(worker,p);
  assert.equal(worker.current.target,game.buildings[0].id);
  const scout=addUnit(1,'scout',400,400);
  scout.autoScout='explore';
  explore(scout);
  assert(!scout.autoScout&&!scout.current);
  const post=build('post',1000,2000),ref=build('refinery',1300,2000);
  assert.equal(refineryNetwork().links.get(ref.id),post);
  const other=build('post',1400,2000);
  assert.equal(refineryNetwork().links.get(ref.id),post);
  assert(compatibleDock(post,1,0));
  assert(!compatibleDock(post,2,0));
  assert(!compatibleDock(post,2,1));
  const tug=addUnit(1,'anchor',1300,1650);
  command(tug,{type:'tow',target:ref.id,x:1600,y:2000});
  const dt=SIMULATION_STEP;
  for(let i=0;i<500&&tug.current?.x;i++) {
    game.time+=dt;
    towStructure(tug,tug.current,dt);
    advanceTowing(dt);
  }
  assert(dist(ref,{x:1600,y:2000})<=3,JSON.stringify([ref.x,ref.y,tug.current]));
  assert.equal(refineryNetwork().links.get(ref.id),other);
  for(const [i,kind] of ['post',...MINERAL_REFINERIES,'shipyard','bio','wall','wallgate'].entries()) {
    const site=build(kind,350,6000+i*500);
    const anchor=addUnit(1,'anchor',70,site.y);
    const goal={x:75,y:site.y};
    command(anchor,{type:'tow',target:site.id,...goal});
    for(let step=0;step<400&&anchor.current?.x;step++) {
      game.time+=dt;
      towStructure(anchor,anchor.current,dt);
      advanceTowing(dt);
    }
    assert(dist(site,goal)<=3,kind);
    configureFleetShip(anchor,'releaseTow');
  }
  const fleet=range(10,i=>addUnit(1,'flagship',500,4000+i*3));
  fleet.forEach((ship,i)=>setFleetWarpLimit([ship],i+1));
  moveFleet(fleet,{x:14500,y:4000},'move');
  const times=[];
  for(let i=0;i<1600&&times.filter(Boolean).length<10;i++) {
    game.time+=dt;
    const flights=updateFlightFormations(dt);
    fleet.forEach((ship,index)=>{
      if(!ship.current) return;
      updateWarp(ship,dt);
      if(navigate(ship,ship.current,dt,6,flights.get(ship.current.formation))) {
        times[index]=i;
        finish(ship);
      }
    });
  }
  assert.equal(times.filter(Boolean).length,10);
  assert(times.every((time,i)=>!i||time<times[i-1]),JSON.stringify(times));
}
