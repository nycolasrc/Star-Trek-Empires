const fs=require('node:fs');
const assert=require('node:assert/strict');
const source=['data','simulation','stellar','meteors','walls','lan-actions'].map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);

function check() {
  const p={id:1,civ:0,stage:4,tech:{warp:true,combat_warp:true},bank:[500,500,50000,0],battle:{structuresBuilt:0},supplyCoverage:1,explored:[1,1,1,1]};
  game={players:[p],time:0,fogCells:2,stars:[],units:[],buildings:[],nextId:1,config:{peace:-1},size:16000,relations:{[keyFor(1,2)]:'ally'},rng:31};
  runtime={players:new Map([[1,p]]),entities:new Map(),layoutVersion:0,staticGrid:new Sectors(),unitLists:new Map([[1,game.units]])};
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
  // Detour on approach, then move a wide load through staggered obstacles.
  const cargo=build('shipyard',1100,12000),pilot=addUnit(1,'anchor',400,12000);
  const obstacles=[build('base',760,12000),build('base',1400,12000),
    build('market',1490,11890),build('base',1590,12100)];
  const wall=build('wall',1900,11900),end=build('wall',1900,12100);
  wall.wallLinks=[end.id];
  const goal={x:2700,y:12000};
  command(pilot,{type:'tow',target:cargo.id,...goal});
  let changed=false,detour=false;
  for(let i=0;i<1300&&pilot.current?.x;i++) {
    game.time+=dt;
    if(cargo.x>2000&&!changed) {
      obstacles.push(build('base',2300,12000));
      changed=true;
    }
    towStructure(pilot,pilot.current,dt);
    advanceTowing(dt);
    if(!pilot.current?.latched) assert(dist(pilot,obstacles[0])>obstacles[0].r+pilot.r);
    for(const obstacle of obstacles) assert(dist(cargo,obstacle)>=cargo.r+obstacle.r+5);
    if(Math.abs(cargo.y-goal.y)>100) detour=true;
    assert(distanceToWall(wall,end,cargo)>=cargo.r);
  }
  assert(changed&&detour&&dist(cargo,goal)<=3,JSON.stringify([cargo.x,cargo.y,pilot.current]));
  configureFleetShip(pilot,'releaseTow');
  // A temporary enclosure must not cancel the order or sever the beam.
  const boxed=build('post',4000,12000),rescuer=addUnit(1,'anchor',4010,12000);
  const ring=range(8,i=>build('hangar',boxed.x+105*Math.cos(i*TAU/8),boxed.y+105*Math.sin(i*TAU/8)));
  const exit={x:4800,y:12000};
  command(rescuer,{type:'tow',target:boxed.id,...exit});
  for(let i=0;i<600&&rescuer.current?.x;i++) {
    if(i===55) {
      assert(rescuer.current.latched&&boxed.x===4000);
      ring[0].hp=0;
      runtime.layoutVersion++;
    }
    game.time+=dt;
    towStructure(rescuer,rescuer.current,dt);
    advanceTowing(dt);
  }
  assert(dist(boxed,exit)<=3);
  // Reverse course with a second tug initially facing the opposite way.
  const load=build('post',8000,8000);
  const team=[addUnit(1,'anchor',7910,7970),addUnit(1,'anchor',7910,8030)];
  for(const [i,ship] of team.entries()) {
    ship.angle=i*Math.PI;
    command(ship,{type:'tow',target:load.id,x:7500,y:8000});
  }
  for(let i=0;i<400&&team[0].current?.x;i++) {
    game.time+=dt;
    const angles=team.map(ship=>ship.angle),x=load.x;
    for(const ship of team) towStructure(ship,ship.current,dt);
    advanceTowing(dt);
    for(const [j,ship] of team.entries()) {
      assert(inTractorRange(ship,load));
      assert(Math.abs(turnDelta(angles[j],ship.angle))<=5.7*dt+.0001);
      if(load.x<x) assert(Math.cos(ship.angle)<-.95);
    }
  }
  assert(Math.abs(load.x-7500)<=3);
  for(const ship of team) {
    assert.equal(ship.travelSpeed,0);
    configureFleetShip(ship,'releaseTow');
  }
  const fleet=range(10,i=>addUnit(1,'frigate',500,4000+i*3));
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
