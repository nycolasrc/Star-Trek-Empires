const assert=require('node:assert/strict');
const fs=require('node:fs');
const src=fs.readFileSync('render.js','utf8');
const periods=fs.readFileSync('pixel-art.js','utf8').match(/const commandPeriods = .*;/)[0];
const body=periods+src.slice(src.indexOf('function commandStationSprite('),src.indexOf('function drawEntities('));
const runtime={},game={time:10},prefs={motion:false,stationMotion:true},calls=[];
const sprite=new Function('runtime','game','prefs','canvas','paintCommandBase','shipSprite','clamp',
  body+';return commandStationSprite;')(runtime,game,prefs,()=>({getContext:()=>({clearRect(){},drawImage(){}})}),
  (_,civ,t,door=-1,opening=0)=>calls.push([civ,door,opening]),()=>null,(x,lo,hi)=>Math.max(lo,Math.min(hi,x)));
const base={build:1,queue:[{type:'unit',left:.5}]};
assert.equal(sprite(base,0,183),sprite(base,0,183));
assert.deepEqual(calls,[[0,-1,0],[0,0,.5]]);
base.queue=[];
base.lastLaunch=game.time;
base.launchDock=0;
sprite(base,0,183);
assert.deepEqual(calls.at(-1),[0,0,1]);
game.time+=2;
sprite(base,0,183);
assert.deepEqual(calls.at(-1),[0,-1,0]);
base.queue.push({type:'unit',left:.5});
sprite(base,0,183);
assert.deepEqual(calls.at(-1),[0,1,.5]);
for(let civ=0;civ<5;civ++) {
  assert.ok(sprite(base,civ,60));
  assert.equal(sprite({...base,build:.3},civ,183),null);
}
// The second pass must not reconstruct any geometry, even at different detail levels.
for(let pass=0;pass<2;pass++) {
  const before=calls.length;
  for(let frame=0;frame<960;frame++) {
    game.time=frame/60;
    for(let civ=0;civ<5;civ++) sprite({build:1},civ,183);
  }
  if(pass) assert.equal(calls.length,before);
}
for(let civ=0;civ<5;civ++) assert.equal(runtime.commandFrames.get(civ*4).images.length,48);
assert(runtime.commandFrames.size<=8);
prefs.motion=true;
prefs.stationMotion=false;
assert.equal(sprite(base,0,183),null);
