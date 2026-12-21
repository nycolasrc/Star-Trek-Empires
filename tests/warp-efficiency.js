const fs=require('node:fs');
const assert=require('node:assert/strict');
const source='data simulation stellar meteors walls game-modes ai lan-actions'.split(' ')
  .map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);

function check() {
  createGame({...DEFAULTS,size:3,seed:'Dobra',victory:'sandbox',meteors:false},
    [{id:0,civ:0,team:1,name:'A',colorId:1,difficulty:1,control:'human'}]);
  const p=human(),yard=addBuilding(0,'shipyard',p.x,p.y,true);
  const key='warp_efficiency';
  p.stage=3;
  p.bank.fill(5000);
  assert(!availableTech(yard,key));
  p.stage=4;
  assert(!availableTech(buildingsOf(0)[0],key));
  assert(enqueue(yard,'tech',key));
  completeProduction(yard,yard.queue.pop());
  assert(p.tech[key]&&!availableTech(yard,key));
  for(let i=1;i<=10;i++){
    const speed=warpSpeedForFactor(i);
    assert.equal(warpCrystalRate(speed,p),warpCrystalRate(speed,{tech:{}})/2);
  }
  function spent(count,efficient){
    createGame({...DEFAULTS,size:3,seed:'Dobra',victory:'sandbox',meteors:false,stars:false},
      [{id:0,civ:0,team:1,name:'A',colorId:1,difficulty:1,control:'human'}]);
    const player=human();
    player.stage=4;
    player.tech={warp:true,warp_efficiency:efficient};
    player.bank[2]=1000;
    const ships=range(count,i=>addUnit(0,'frigate',1024,1024+i*60));
    for(const ship of ships) {
      ship.autoWarp=true;
      ship.current={type:'move',x:12500,y:ship.y};
      ship.warp='cruise';
      ship.travelSpeed=warpSpeed(ship);
    }
    if(count===1) navigate(ships[0],ships[0].current,.05);
    else planCombatFormation(ships,.05);
    return 1000-player.bank[2];
  }
  for(const count of [1,3]){
    const normal=spent(count,false);
    assert(normal>0);
    assert(Math.abs(spent(count,true)-normal/2)<1e-9);
  }
}
