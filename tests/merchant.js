const fs=require('node:fs');
const assert=require('node:assert/strict');
const source='data simulation stellar meteors walls game-modes ai lan-actions'.split(' ')
  .map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);

function check() {
  createGame({...DEFAULTS,seed:'Mercury',victory:'sandbox',meteors:false},
    [{id:0,civ:0,team:1,name:'A',colorId:1,difficulty:1,control:'human'}]);
  const a=addBuilding(0,'market',500,500,true),b=addBuilding(0,'market',1200,500,true);
  const ship=addUnit(0,'science',500,500),other=addUnit(0,'science',500,510);
  const order={type:'trade',from:a.id,target:b.id};
  const dock=()=>{order.dockUntil=game.time;tradeTrip(ship,order,.1);};
  const initial=human().bank[1];
  dock();
  assert.equal(ship.tradeCollected??0,0);
  dock();
  assert.equal(ship.lastTradeAmount,tradeIncome(human(),a,b));
  human().tech.trade=true;
  dock();
  assert.equal(ship.lastTradeAmount,tradeIncome(human(),a,b));
  assert.equal(ship.tradeCollected,human().bank[1]-initial);
  assert.equal(other.tradeCollected??0,0);
}
