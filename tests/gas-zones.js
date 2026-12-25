const fs=require('node:fs');
const assert=require('node:assert/strict');
const source='data simulation stellar meteors walls game-modes ai lan-actions'.split(' ')
  .map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);
function check() {
  const start=(shape,seed,n=2,size=0)=>createGame({...DEFAULTS,victory:'growth',growthGas:true,blackHoles:true,wormholes:true,shape,seed,size},
    Array.from({length:n},(_,id)=>({id,team:id+1,civ:id%5,name:'P'+id,colorId:id+1,difficulty:1,control:'human'})));
  const ends=new Set();
  for(const [shape] of MAP_SHAPES) for(const n of [2,5,8]) {
    start(shape,'BR-'+n,n);
    const zones=game.gasZones;
    assert.equal(zones.length,9);
    assert.equal(gasZone(119).next,null);
    for(let i=1;i<=8;i++) {
      const a=zones[i-1],b=zones[i],t=180+120*(i-1);
      assert.ok(b.x>=a.x-1e-6&&b.y>=a.y-1e-6&&b.x+b.side<=a.x+a.side+1e-6&&b.y+b.side<=a.y+a.side+1e-6);
      assert.ok(insideGasZone(b.refuge,b)&&gasRefugeClear(b.refuge,30)&&gasReachable(b.refuge),shape+' '+n+' '+i);
      const mid=gasZone(t+30);
      assert.equal(mid.next.x,b.x);
      assert.ok(Math.abs(mid.x-(a.x+b.x)/2)<1e-6);
      assert.deepEqual(gasZone(t+60),gasZone(t+119));
    }
    const last=gasZone(2000);
    assert.ok(Math.abs(last.side/game.size-.1)<1e-8);
    assert.equal(last.next,null);
    if(shape==='round'||shape==='triangle'||shape==='rectangle') {
      assert(!insideGasZone({x:last.x+last.side*.05,y:last.y+last.side*.05},last));
      assert(insideGasZone({x:last.x+last.side*.5,y:last.y+last.side*.6},last));
    }
    if(['maze','realms','rooms'].includes(shape)) {
      assert(dist(last.refuge,{x:game.size/2,y:game.size/2})<game.size*.06);
    }
    for(let row=1;row<20;row++) for(let col=1;col<20;col++) {
      const q={x:game.size*col/20,y:game.size*row/20};
      let outside=false;
      for(const zone of zones) {
        const safe=insideGasZone(q,zone);
        assert(!(outside&&safe),shape+' reopened');
        outside=!safe;
      }
    }
    ends.add(last.x+' '+last.y);
  }
  assert.ok(ends.size>=3);
  start('hollow','repeat',4,1);
  const saved=JSON.stringify(game.gasZones);
  start('hollow','repeat',4,1);
  assert.equal(JSON.stringify(game.gasZones),saved);
  start('hollow','different',4,1);
  assert.notEqual(JSON.stringify(game.gasZones),saved);
  game.time=1500;
  const [u,v]=game.units,zone=gasZone();
  Object.assign(u,zone.refuge);
  Object.assign(v,{x:game.size/2,y:game.size/2});
  assert.ok(!insideGasZone(v,zone));
  tick(.05);
  assert.equal(u.hp,u.maxHp);
  assert.ok(v.hp<v.maxHp);
  delete game.gasZones;
  assert.ok(Math.abs(gasZone().y-game.size*.45*.14)<1e-6);
}
