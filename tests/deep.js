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
    assert.equal(runtime.deferredRoutes.size,20);
    tick(SIMULATION_STEP);
    assert(fleet.every(ship=>ship.nav));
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
