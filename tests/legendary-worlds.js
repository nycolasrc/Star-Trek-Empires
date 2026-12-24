const fs=require('node:fs');
const assert=require('node:assert/strict');
const source='data simulation stellar meteors walls game-modes ai lan-actions'.split(' ')
  .map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);
function check(){
  const slots=[0,1].map(id=>({id,team:id+1,civ:id,name:'P'+id,colorId:id+1,difficulty:1,control:'human'}));
  const config={...DEFAULTS,victory:'growth',growthLegendary:true,growthSpecial:true,growthLimit:0,growthRenew:1,seed:'PLA-02'};
  const generate=extra=>generateGalaxy({...config,...extra},slots).planets;
  const legends=worlds=>worlds.filter(w=>w.grade>=15);
  assert.equal(legends(generate({growthLegendary:false})).length,0);
  assert.equal(legends(generate({victory:'conquest'})).length,0);
  for(const size of [0,1,3,5,7]){
    const worlds=generate({size}),rare=legends(worlds);
    assert.equal(rare.length,Math.max(1,Math.round(worlds.length/200)));
    assert.deepEqual(rare.map(w=>[w.id,w.grade]),legends(generate({size,growthSpecial:false})).map(w=>[w.id,w.grade]));
    for(const w of rare){
      assert.ok(w.startFor==null&&!w.special&&w.r<=MAX_PLANET_RADIUS);
      assert.ok(worlds.every(p=>p===w||dist(p,w)>p.r+w.r));
    }
  }
  const expected=[[90000,14000],[130000,21000],[190000,32000],[280000,48000],[400000,75000]];
  const seen=new Set();
  for(let i=0;i<250&&seen.size<5;i++){
    const [w]=legends(generate({seed:'rare'+i}));
    seen.add(w.grade);
  }
  assert.equal(seen.size,5);
  for(const [index,[hp,xp]] of expected.entries()){
    createGame({...config},slots);
    const w=legends(game.planets)[0],u=game.units[0];
    w.grade=15+index;
    resetGrowthWorld(w);
    assert.equal(w.integrity,hp);
    u.x=w.x+w.r+50;u.y=w.y;
    w.integrity=1;
    bombard(u,{planet:w.id,cycle:0},.05);
    assert.equal(faction(0).totalXP,xp);
    assert.ok(w.respawn>game.time);
    resetGrowthWorld(w);
    assert.equal(w.integrity,hp);
  }
}
