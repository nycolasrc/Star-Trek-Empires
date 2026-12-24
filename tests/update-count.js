const assert=require('node:assert/strict');
const {updateCount}=require('../desktop/content.cjs');
const release={version:'1.6.0',versions:['1.6.0','1.5.49','1.5.49','1.5.47','1.5.46']};
assert.equal(updateCount('1.5.46',release),3);
assert.equal(updateCount('1.5.49',release),1);
assert.equal(updateCount('1.6.0',release),0);
assert.equal(updateCount('1.6.1',release),0);
assert.equal(updateCount('1.5.49',{version:'1.6.0'}),1);
