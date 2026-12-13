const fs=require('node:fs');
const assert=require('node:assert/strict');
const source='data simulation stellar meteors walls game-modes ai lan-actions'.split(' ')
  .map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);

function check() {
  createGame({...DEFAULTS,seed:'Apollo',victory:'sandbox',events:true},
    [0,1].map(id=>({id,civ:id,team:id+1,name:'C'+id,colorId:id+1,difficulty:1,control:id?'ai':'human'})));
  const p=human(),base=game.buildings.find(b=>b.owner===0&&b.kind==='base');
  assert(!enqueue(base,'unit','apollo'));
  p.stage=2;
  game.config.events=false;
  updateRelief(p);
  assert(!p.nextRelief);
  game.config.events=true;
  updateRelief(p);
  assert(p.nextRelief>=240&&p.nextRelief<=420);
  game.time=p.nextRelief;
  updateRelief(p);
  assert(p.relief);
  game.time=p.relief.ends;
  updateRelief(p);
  assert(!p.relief);
  p.bank=[2000,3000,0,1500];
  assert(!stationCanTrain({kind:'shipyard'},'apollo'));
  const ship=addUnit(p.id,'apollo',base.x+120,base.y);
  assert.equal(warpFactor(warpCapacity(ship)),1);
  const send=()=>applyLanAction(p.id,{type:'relief',entity:ship.id,ends:p.relief.ends});
  createRelief(p,false);
  const job=p.relief;
  assert.equal(job.ends,game.time+300);
  assert.equal(job.cost,300);
  assert(job.reward>=313&&job.reward<=374);
  assert.equal(job.give,1);
  assert.equal(job.receive,2);
  assert(!hasOwnSurvey(p.id,planetAt(job.from)));
  assert(send());
  assert(!send());
  assert.equal(p.bank[1],3000-job.cost);
  finish(ship);
  updateRelief(p);
  assert.equal(p.bank[1],3000);
  assert(send());
  function fly() {
    const start=ship.current.planet;
    for(let i=0;i<6500&&ship.current?.planet===start;i++) {
      game.time+=SIMULATION_STEP;
      updateUnit(ship,SIMULATION_STEP);
    }
    assert(game.time<deadline);
  }
  let deadline=job.ends;
  fly();
  assert.equal(p.bank[2],job.reward);
  assert(!p.relief);
  assert(reliefReward(6000)>reliefReward(1000));
  createRelief(p,true);
  const evacuation=p.relief;
  assert.equal(evacuation.ends,game.time+420);
  assert.notEqual(evacuation.to,null);
  assert.notEqual(evacuation.from,evacuation.to);
  const before=p.bank[evacuation.receive];
  deadline=evacuation.ends;
  assert(send());
  fly();
  assert(evacuation.picked);
  assert.equal(p.bank[evacuation.receive],before);
  fly();
  assert.equal(p.bank[evacuation.receive],before+Math.round(reliefReward(evacuation.distance)/1.5));
  assert(!p.relief&&!ship.current);
  assert.equal(reliefReward(14000),950);
  p.bank=[40,30,20,0];
  createRelief(p,false);
  assert.equal(p.relief.cost,40);
  assert(p.relief.reward>=50&&p.relief.reward<=56);
  let previous=false,count=1;
  for(let i=0;i<50;i++) {
    game.time=p.relief.ends;
    updateRelief(p);
    updateRelief(p);
    assert(p.nextRelief>=game.time+420&&p.nextRelief<=game.time+660);
    game.time=p.nextRelief;
    updateRelief(p);
    const rescue=p.relief.to!==null;
    count=rescue===previous?count+1:1;
    assert(count<=2);
    previous=rescue;
  }
}
