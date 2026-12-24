const fs=require('node:fs');
const assert=require('node:assert/strict');
const source='data simulation stellar meteors walls game-modes ai lan-actions'.split(' ')
  .map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);
function check(){
  function start(extra={}) {
    createGame({...DEFAULTS,size:1,visibility:'hidden',victory:'growth',seed:'Setores',...extra},
      [0,1].map(id=>({id,team:id+1,civ:id,name:'C'+id,colorId:id+1,difficulty:1,control:'human'})));
  }
  start();
  game.time=2000;
  assert.equal(gasInset(),0);
  assert.equal(growthReveal(),null);
  start({growthEdges:true,growthLimit:100});
  awardGrowth(faction(0),1e7);
  assert.equal(faction(0).growthLevel,100);
  game.time=120;
  updateVision();
  assert.equal(fogAt(0,1,1),2);
  assert.equal(fogAt(1,1,1),2);
  assert.equal(runtime.growthReveal.mask[Math.floor(game.fogCells/2)*(game.fogCells+1)],0);
  const held=runtime.growthReveal.depth;
  game.time=179;
  assert.equal(growthReveal().depth,held);
  game.time=210;
  assert.ok(growthReveal().depth>held);
  game.time=960;
  updateVision();
  assert.ok(runtime.fog.get(0).every(Boolean));
  start({growthSectors:true});
  game.time=59;updateVision();assert.equal(sectorSweep(),null);
  game.time=65;
  updateVision();
  const {order}=runtime.growthReveal;
  assert.equal(new Set(order).size,sectorCount()**2);
  const wave=sectorSweep();
  assert.equal(wave.progress,.5);
  assert.ok(sweptPoint(wave,wave.x,wave.y));
  assert.ok(!sweptPoint(wave,wave.x+wave.half*.8,wave.y));
  assert.equal(runtime.growthReveal.count,0);
  initRuntime();rebuildSectors();updateVision();
  assert.deepEqual(sectorSweep(),wave);
  game.time=70;updateVision();
  assert.equal(sectorSweep(),null);
  assert.equal(runtime.growthReveal.count,1);
  const mask=runtime.growthReveal.mask.slice();
  initRuntime();rebuildSectors();updateVision();
  assert.deepEqual(runtime.growthReveal.mask,mask);
  game.time=order.length*60+10;
  updateVision();
  assert.ok(runtime.fog.get(1).every(Boolean));
  start({growthGas:true,growthPeace:5,growthEdges:true,growthSectors:true});
  game.time=290;
  assert.equal(gasInset(),0);
  for(let i=0;i<8;i++) {
    game.time=300+i*120+30;
    assert.equal(gasInset(),game.size*.45*((i+.5)/8));
    game.time+=30;
    const hold=gasInset();
    assert.equal(hold,game.size*.45*((i+1)/8));
    game.time+=59;
    assert.equal(gasInset(),hold);
  }
  game.time=9000;
  assert.equal(gasInset(),game.size*.45);
  game.time=750;
  const [a,b]=game.units;
  a.x=50;a.y=b.x=b.y=game.size/2;
  for(let i=0;i<20;i++) tick(.05);
  assert.ok(Math.abs(a.hp/a.maxHp-.98)<1e-6);
  assert.equal(b.hp,b.maxHp);
  a.hp=.001;tick(.05);
  assert.equal(a.hp,0);
}
