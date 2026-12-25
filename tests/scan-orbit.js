const fs=require('node:fs');
const assert=require('node:assert/strict');
const source='data simulation stellar meteors walls game-modes ai lan-actions'.split(' ')
  .map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);
function check() {
  for(const [shape] of MAP_SHAPES) {
    createGame({...DEFAULTS,shape,size:1,seed:'scan-border'},
      [0,1].map(id=>({id,team:id+1,civ:id,name:'C'+id,colorId:id+1,difficulty:1,control:'human'})));
    const edges=game.arena?.edges||[];
    const clearance=p=>Math.min(...edges.map(([a,b])=>distanceToWall(a,b,p)))-p.r;
    const planet=game.planets.filter(p=>canSurveyPlanet(0,p)).sort((a,b)=>clearance(a)-clearance(b))[0];
    if(shape==='hollow') {
      // Planet just below the inner void, as in the reported case.
      planet.x=game.size/2;planet.y=game.size*.775+planet.r+38;
      runtime.patrolRadii.delete(planet);
    }
    const probe=addUnit(0,'scout',planet.x,planet.y+planet.r+60);
    probe.current={type:'scan',planet:planet.id};
    for(let i=0;i<650;i++) {
      const from={x:probe.x,y:probe.y};
      scanPlanet(probe,probe.current,.05);
      keepShipOutsideWalls(probe,from);
      if(i>60) {
        assert.equal(probe.mode,'scan',shape);
        assert.ok(dist(from,probe)>.1&&arenaContains(game.arena,probe,probe.r),shape+' blocked at '+i);
        assert.ok(dist(probe,planet)>planet.r+probe.r,shape);
      }
    }
  }
}
