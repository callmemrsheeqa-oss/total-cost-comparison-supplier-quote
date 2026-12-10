const assert=require('node:assert/strict');
const q=require('./dist/core.js');
assert.deepEqual(q.total(100,12,1200,500),{packs:9,received:108,cents:1130000});
assert.equal(q.total(100,10,1100,0).cents,1100000);
assert.equal(q.total(100,10,90,null),null);
assert.equal(q.total(3,1,1.11,0.01).cents,334);
assert.equal(q.total(100,0,90,0),null);
assert.equal(q.total(100,10,90,-1),null);
console.log('Direct-entry total checks passed.');
