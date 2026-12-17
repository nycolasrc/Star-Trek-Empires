const assert=require('node:assert/strict');
const fs=require('node:fs');
const src=fs.readFileSync('render.js','utf8');
const body=src.slice(src.indexOf('function commandStationSprite('),src.indexOf('function drawEntities('));
const runtime={},game={time:10},prefs={motion:false,stationMotion:true},calls=[];
const sprite=new Function('runtime','game','prefs','canvas','paintCommandBase','shipSprite','clamp',
  body+';return commandStationSprite;')(runtime,game,prefs,()=>({getContext:()=>null}),
  (_,civ,t,door,opening)=>calls.push([civ,door,opening]),()=>null,(x,lo,hi)=>Math.max(lo,Math.min(hi,x)));
const base={build:1,queue:[{type:'unit',left:.5}]};
assert.equal(sprite(base,0,183),sprite(base,0,183));
assert.deepEqual(calls,[[0,0,.5]]);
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
prefs.motion=true;
prefs.stationMotion=false;
assert.equal(sprite(base,0,183),null);
