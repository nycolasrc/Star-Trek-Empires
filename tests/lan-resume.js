const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const create=require('../lan-server');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ste-lan-'));
const version=require('../package.json').version;
let server;
async function open(){
  server=create(process.cwd(),version,dir);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
}
async function request(op,session={},extra={},status=200) {
  const res=await fetch('http://127.0.0.1:'+server.address().port+'/api/lan',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({version,op,token:session.token,code:session.room?.code,...extra})
  });
  const result=await res.json();
  assert.equal(res.status,status,result.error);
  return result;
}
async function run(special) {
  await open();
  const host=await request('create');
  const guest=await request('join',host);
  for(const growthRate of [3,4,5]){
    await request('settings',host,{settings:{victory:'growth',growthRate}});
    assert.equal((await request('room',guest)).settings.growthRate,growthRate);
  }
  for(const growthRenew of [2,3,4,5]) {
    await request('settings',host,{settings:{victory:'growth',growthRenew,growthSudden:true}});
    const {settings}=await request('room',guest);
    assert.equal(settings.growthRenew,growthRenew);
    assert.equal(settings.growthSudden,true);
  }
  await request('settings',host,{settings:{reconnect:5,seed:'resume',...(special?{victory:'growth',growthGas:true,growthSpecial:true,growthLegendary:true,visibility:'full'}:{})}});
  await request('start',host);
  assert.deepEqual(await request('list'),[]);
  await request('checkpoint',guest,{},403);
  await new Promise(resolve=>setTimeout(resolve,350));
  await request('checkpoint',host);
  const before=await request('state',host);
  assert(before.summary.time>0);
  const legends=frame=>frame.records.planets.filter(([,w])=>w.grade>=15).map(([id,w])=>[id,w.grade,w.integrity]).sort();
  if(special) assert.equal(legends(before).length,1);
  const properties=frame=>frame.records.planets.filter(([,w])=>w.special).map(([id,w])=>[id,w.special,w.barrier]).sort();
  if(special) assert.ok(properties(before).length>0);
  await new Promise(resolve=>server.close(resolve));
  await open();
  await request('room',host,{token:'invalid'},401);
  const after=await request('state',guest,{since:before.version,epoch:before.epoch});
  assert(after.meta&&after.paused);
  assert.notEqual(after.epoch,before.epoch);
  assert(after.summary.time>0);
  if(special) {
    assert.equal(before.summary.gasView.side,before.meta.size);
    assert.deepEqual(after.summary.gasView,before.summary.gasView);
  }
  assert.deepEqual(legends(after),legends(before));
  assert.deepEqual(properties(after),properties(before));
  assert.equal(after.records.fog[0][0],guest.id);
  assert((await request('checkpoint',host)).resumed);
  assert(!(await request('state',guest)).paused);
  const change={epoch:after.epoch,civ:3};
  await request('restart',guest,change,403);
  await request('restart',host,{...change,civ:99},400);
  await request('restart',host,change);
  const fresh=await request('state',guest,{since:after.version,epoch:after.epoch});
  assert.notEqual(fresh.epoch,after.epoch);
  assert.equal(fresh.records.players.find(([id])=>id===host.id)[1].civ,3);
  assert.equal(fresh.records.players.find(([id])=>id===guest.id)[1].civ,
    after.records.players.find(([id])=>id===guest.id)[1].civ);
  await request('restart',host,change,409);
  await request('orders',guest,{epoch:after.epoch,batch:1,actions:[]},409);
  await request('orders',guest,{epoch:fresh.epoch,batch:1,actions:[]});
}
run(false).then(async()=>{
  await new Promise(resolve=>server.close(resolve));
  await run(true);
}).catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{
  server?.close();fs.rmSync(dir,{recursive:true,force:true});
});
