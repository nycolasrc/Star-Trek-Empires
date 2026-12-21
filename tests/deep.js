const fs=require('node:fs');
const assert=require('node:assert/strict');
const source='data simulation stellar meteors walls game-modes ai lan-actions'.split(' ')
  .map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);

function check(){
  for(const size of [10,11,12]) checkMap(size);
  function checkMap(size){
    createGame({...DEFAULTS,size,seed:'Profundo',victory:'sandbox'},range(8,id=>({id,civ:id%5,team:id+1,name:'C'+id,colorId:id+1,difficulty:1,control:id?'ai':'human'})));
    assert.equal(game.size,[196608,262144,327680][size-10]);
    assert.equal(game.stars.length,8);
    assert.equal(game.fogCells,game.size/FOG_SIZE);
    assert(game.planets.length>=WORLD[size][2] && game.planets.length<=WORLD[size][3]);
    const base=buildingsOf(0)[0];
    const fleet=range(100,i=>addUnit(0,'frigate',base.x+i,base.y));
    moveFleet(fleet,{x:game.size/2,y:game.size/2},'move');
    tick(SIMULATION_STEP);
    assert.equal(runtime.deferredRoutes.size,size===10?20:68);
    for(let i=0;i<(size===10?1:3);i++) tick(SIMULATION_STEP);
    assert(fleet.every(ship=>ship.nav));
    if(size>10) {
      // Compare the accelerated search against every planet and star.
      const random=seeded(42),point=()=>({x:random()*game.size,y:random()*game.size});
      const bodies=game.planets.concat(game.stars);
      for(let i=0;i<80;i++) {
        const a=point(),b=point(),dx=b.x-a.x,dy=b.y-a.y;
        if(dist(a,b)<=4096) continue;
        let first=null,limit=1;
        for(const body of bodies) {
          const t=((body.x-a.x)*dx+(body.y-a.y)*dy)/(dx*dx+dy*dy);
          if(t<.001||t>.999||t>=limit) continue;
          if(dist(body,{x:a.x+t*dx,y:a.y+t*dy})<body.r+18) {first=body;limit=t;}
        }
        assert.equal(blockingBody(a,b),first);
      }
    }
    const ship=fleet[0];
    ship.x=game.size/2;
    updateVision();
    const visible=runtime.fog.get(0);
    const before=visible.slice();
    runtime.footprints.delete(0);
    updateVision();
    assert.deepEqual(visible,before);
    const planet=game.planets[0];
    assert.equal(dockDistance(planet,base),pathDistance(planet,base));
    base.x+=200;
    assert.equal(dockDistance(planet,base),pathDistance(planet,base));
  }
}

// Sparse queries must preserve x/y and insertion order across grid updates.
new Function('assert',source+`
  const grid=new Sectors(512);
  for(const x of [90000,2048,-100,0]) for(const y of [1024,-1,2000]) grid.add({x,y});
  const all=grid.box(-512,-512,327680,327680);
  assert.deepEqual(all.map(o=>o.x),[-100,0,2048,90000].flatMap(x=>[x,x,x]));
  assert.deepEqual(all.slice(0,3).map(o=>o.y),[-1,1024,2000]);
  grid.add({x:0,y:0});
  assert.equal(grid.box(-512,-512,327680,327680).length,13);
  assert.deepEqual(grid.candidates({x:0,y:0},100),grid.box(-100,-100,100,100));
`)(assert);
