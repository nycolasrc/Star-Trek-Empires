const fs=require('node:fs');
const assert=require('node:assert/strict');
const source='data simulation stellar meteors walls game-modes ai lan-actions'.split(' ')
  .map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);

function check() {
  const unit={kind:'worker',queue:[{type:'gather',resource:3}]};
  assert.equal(assignedResource(unit),null);
  unit.current={type:'gather',resource:0};
  for(const mode of ['approach','orbit','delivery','wait']) {
    unit.mode=mode;
    assert.equal(assignedResource(unit),0);
  }
  runtime={planets:new Map([[7,{reserves:[10,10,0,10]}]])};
  unit.current={type:'gather',planet:7,resource:'auto',selected:1,preferredResource:0};
  assert.equal(assignedResource(unit),0);
  runtime.planets.get(7).reserves[0]=0;
  assert.equal(assignedResource(unit),1);
  unit.cargo=20;
  unit.cargoType=3;
  assert.equal(assignedResource(unit),3);
  unit.current={type:'move'};
  assert.equal(assignedResource(unit),null);
  unit.kind='science';
  unit.current={type:'gather',resource:1};
  assert.equal(assignedResource(unit),null);
}
