const fs=require('node:fs');
const assert=require('node:assert/strict');
const source='data simulation stellar meteors walls game-modes ai lan-actions'.split(' ')
  .map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);
function check(){
  const slots=[0,1,2,3,4].map(id=>({id,team:id+1,civ:id,name:'C'+id,colorId:id+1,difficulty:1,control:'human'}));
  for(const [shape] of MAP_SHAPES) {
    createGame({...DEFAULTS,shape,seed:'Portais',size:1,victory:'growth',wormholes:true},slots);
    const [a,b]=game.space.fields,starts=[{...a},{...b}];
    for(let i=1;i<=600;i++) {
      game.time=i/10;
      const prev=[{...a},{...b}];
      advanceSpace(.1);
      [a,b].forEach((p,j)=>{
        assert.ok(dist(p,prev[j])<=1.801);
        assert.ok(arenaContains(game.arena,p,0));
      });
      assert.ok(dist(a,b)>a.r+b.r);
    }
    assert.ok(dist(a,starts[0])>1&&dist(b,starts[1])>1);
    const u=game.units[0];
    Object.assign(u,{x:a.x,y:a.y,portalUntil:0});
    advanceSpace(.05);
    assert.equal(dist(u,b),0);
    assert.equal(u.portalUntil,72);
    game.time+=.05;
    advanceSpace(.05);
    assert.ok(dist(u,b)<2);
  }
}
