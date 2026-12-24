const assert=require('node:assert/strict');
const create=require('../lan-server');
const {discover}=require('../desktop/discovery.cjs');
const {version}=require('../package.json');
const {once}=require('node:events');

async function check() {
  const server=create();
  server.listen(0,'0.0.0.0');
  await once(server,'listening');
  try {
    const base='http://127.0.0.1:'+server.address().port;
    async function request(op,fields={}) {
      const response=await fetch(base+'/api/lan',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({version,op,...fields})});
      assert.equal(response.status,200);
      return response.json();
    }
    assert.deepEqual(await request('list'),[]);
    const host=await request('create',{name:'Orion'});
    const code=host.room.code;
    const [rooms,old]=await Promise.all([version,'0.0.0'].map(v=>discover(v,['127.0.0.1'])));
    assert.deepEqual(old,[]);
    assert.deepEqual(rooms,[{name:'Orion',count:1,address:'127.0.0.1',invite:base+'/?lan='+code}]);
    for(let i=1;i<8;i++) await request('join',{code:new URL(rooms[0].invite).searchParams.get('lan')});
    assert.deepEqual(await request('list'),[]);
  } finally {server.close();}
}
check().catch(error=>{console.error(error);process.exitCode=1;});
