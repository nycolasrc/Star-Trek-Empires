const fs=require('node:fs');
const assert=require('node:assert/strict');
const source='data simulation stellar meteors walls game-modes ai lan-actions'.split(' ')
  .map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);

function check(){
const size=Number(process.argv[2])||10;
createGame({...DEFAULTS,size,seed:'Profundo',victory:'sandbox'},range(8,id=>({id,civ:id%5,team:id+1,name:'C'+id,colorId:id+1,difficulty:1,control:id?'ai':'human'})));
const stress=process.argv.includes('--fleet');
if(stress) {
  for(const player of game.players) {
    const base=buildingsOf(player.id)[0];
    const ships=range(250,i=>addUnit(player.id,'frigate',base.x+(i%16-8)*28,base.y+(Math.floor(i/16)-8)*28));
    moveFleet(ships,{x:game.size/2,y:game.size/2},'move');
  }
  rebuildSectors();
}
const count=stress?300:16400;
const samples=[],start=performance.now();
for(let i=0;i<count;i++) {
  const t=performance.now();
  tick(SIMULATION_STEP);
  samples.push(performance.now()-t);
}
const elapsed=Math.round(performance.now()-start);
assert(game.units.every(u=>Number.isFinite(u.x)&&Number.isFinite(u.y)));
samples.sort((a,b)=>a-b);
console.log({size,planets:game.planets.length,ships:game.units.length,seconds:Math.round(game.time),elapsed,p99:samples[Math.floor(count*.99)],max:samples.at(-1)});
}
