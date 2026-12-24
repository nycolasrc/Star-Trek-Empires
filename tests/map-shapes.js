const fs=require('node:fs');
const assert=require('node:assert/strict');
const source='data simulation stellar meteors walls game-modes ai lan-actions'.split(' ')
  .map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);
function check(){
  for(const [shape] of MAP_SHAPES) for(const n of [2,3,4,5,6,7,8]) {
    const slots=Array.from({length:n},(_,id)=>({id,team:id+1,civ:id%5,name:'C'+id,colorId:id+1,difficulty:1,control:'human'}));
    createGame({...DEFAULTS,shape,seed:'Formato',size:0,victory:'growth'},slots);
    const a=game.arena;
    assert.ok(game.players.every(p=>game.planets.some(w=>w.startFor===p.id)),shape);
    for(const p of [...game.players,...game.planets,...game.units]) assert.ok(arenaContains(a,p,p.r||10),shape);
    for(const p of game.players) {
      const target=shape==='hollow'?game.players[(p.id+1)%n]:{x:2048,y:2048};
      let prev=p;
      for(const q of arenaRoute(p,target)) {
        assert.ok(arenaClear(a,prev,q),shape+' '+n+' '+p.id);
        prev=q;
      }
      assert.equal(prev,target);
    }
    if(a&&['maze','realms','rooms','hollow'].includes(shape)) {
      const u=game.units[0];
      const goal=shape==='hollow'?game.players[1]:{x:2048,y:2048};
      let arrived=false;
      for(let i=0;i<3000&&!arrived;i++) {
        const before={x:u.x,y:u.y};
        arrived=navigate(u,goal,.05);
        keepShipOutsideWalls(u,before);
        assert.ok(arenaClear(a,before,u));
      }
      assert.ok(arrived,shape+' '+n);
    }
    tick(.05);
  }
}
