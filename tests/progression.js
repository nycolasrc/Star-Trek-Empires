// Run with node tests/progression.js from the repository root.
const fs=require('node:fs');
const assert=require('node:assert/strict');
const source=['data','simulation','stellar'].map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);

function check() {
  const p={id:1,civ:0,stage:3,tech:{},bank:Array(4).fill(50000)};
  game={buildings:[],units:[],nextId:1,config:{maxStage:4,pop:100},marketPrices:[100]};
  runtime={players:new Map([[1,p]]),entities:new Map(),layoutVersion:0};
  for(const [key,tech] of Object.entries(TECH)) {
    if(key==='age') assert(tech.costs.every(cost=>cost[3]>0));
    else assert(tech.stage===1?tech.cost[3]===0:tech.cost[3]>0,key);
  }
  for(const civ of CIVS.keys()) {
    assert(researchCatalog(civ,1).includes('planetary_patrol'));
    assert.deepEqual(costFor({civ},'tech','galactic_vision'),[650,1000,800,1000]);
    const post=[...POST_STORAGE_TECHS,'mining','cargo','deep_mining','bulk_cargo','pe01','pe02','pe03','pe04','pe05'];
    const refinery=[...REFINING_TECHS,'industry','rf01','rf02','rf03','rf04'];
    assert.deepEqual(facilityTechnologies('post',civ),post);
    for(const kind of MINERAL_REFINERIES) assert.deepEqual(facilityTechnologies(kind,civ),refinery);
    for(const key of [...post,...refinery]) {
      for(const kind of ['base','lab']) assert(!facilityTechnologies(kind,civ).includes(key));
    }
  }
  const make=kind=>addBuilding(1,kind,0,0,true);
  assert.equal(constructionStage(1,'turret'),2);
  assert.equal(constructionStage(1,'base'),1);
  const base=make('base'),lab=make('lab'),market=make('market'),wall=make('wall');
  assert(!stationCanTrain(base,'frigate'));
  assert.equal(constructionStage(1,'base'),3);
  const gate=make("wallgate");
  assert.deepEqual([wall.hp,wall.shield,gate.hp,gate.shield],[1140,185,1240,230]);
  wall.hp/=2;
  const research=(b,key)=>{
    assert(enqueue(b,'tech',key),key);
    completeProduction(b,b.queue.pop());
  };
  const plants=MINERAL_REFINERIES.map(make);
  for(const [index,bonus] of [18,34,46,58].entries()) {
    const key=REFINING_TECHS[index];
    p.stage=index+1;
    assert.equal(TECH[key].stage,p.stage);
    if(index<3) {
      p.stage++;
      assert(!availableTech(plants[0],REFINING_TECHS[index+1]));
      p.stage--;
    }
    research(plants[index%3],key);
    for(const plant of plants) {
      assert(!availableTech(plant,key));
      if(index<3) assert(!availableTech(plant,REFINING_TECHS[index+1]));
      const r=BUILD[plant.kind].refines;
      assert.equal(refiningRate(p,r),REFINING[r].rate*(1+bonus/100));
    }
  }
  research(plants[0],'industry');
  for(const r of [0,2,3]) assert.equal(refiningRate(p,r),REFINING[r].rate*1.58*1.2);
  p.stage=3;
  assert.equal(marketQuote(0,true,p),130);
  for(const [index,defense] of [1.15,1.30,1.50,2].entries()) {
    const key=FORTIFICATION_TECHS[index];
    p.stage=index+1;
    assert.equal(TECH[key].stage,p.stage);
    if(index<3) {
      p.stage++;
      assert(!availableTech(lab,FORTIFICATION_TECHS[index+1]));
      p.stage--;
    }
    research(lab,key);
    assert(!availableTech(lab,key));
    if(index<3) assert(!availableTech(lab,FORTIFICATION_TECHS[index+1]));
    assert.equal(base.maxShield,Math.round(BUILD.base.shield*defense));
    assert.equal(wall.hp,Math.round(BUILD.wall.hp*defense)/2);
    assert.equal(gate.hp,Math.round(1240*defense));
    for(const kind of Object.keys(BUILD)) {
      const b=make(kind);
      assert.equal(b.maxHp,Math.round(BUILD[kind].hp*defense));
      assert.equal(b.maxShield,Math.round(BUILD[kind].shield*defense));
    }
  }
  for(const [stage,factor,fee] of [[3,.9,20],[4,.85,10]]) {
    p.stage=stage;
    if(stage===3) assert(!availableTech(market,'market_integration'));
    research(market,stage===3?'market_clearance':'market_integration');
    assert.equal(marketQuote(0,true,p),100+fee);
    assert.equal(marketQuote(0,false,p),100-fee);
    research(base,stage===3?'civilian_assembly':'civilian_assembly_2');
    for(const [kind,key] of [['base','worker'],['base','scout'],['market','science'],['bio','satellite'],['spaceport','anchor'],['shipyard','frigate']]) {
      const station=make(kind);
      assert(enqueue(station,'unit',key),key);
      assert.equal(station.queue.pop().total,UNIT[key].time*(key==='frigate'?1:factor));
    }
  }
}
