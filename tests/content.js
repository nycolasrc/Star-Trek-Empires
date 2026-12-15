const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const C=require('../desktop/content.cjs');
async function test(dir) {
  const old=path.join(dir,'old'),next=path.join(dir,'new');
  fs.mkdirSync(old);fs.mkdirSync(next);
  const base=C.pack('.','1.3.0','shell','base').manifest;
  for(const file of Object.keys(base.files)) for(const folder of [old,next])
    {
      fs.mkdirSync(path.dirname(path.join(folder,file)),{recursive:true});
      fs.copyFileSync(file,path.join(folder,file));
    }
  fs.appendFileSync(path.join(next,'ai.js'),'\n// revision');
  const {manifest,archive}=C.pack(next,'1.3.1','shell','updated');
  assert.throws(()=>C.verify({manifest,signature:{messageSignature:{}}}));
  // Only this fixture replaces certificate authentication.
  const lib=C.store(path.join(dir,'store'),old,base,x=>x.manifest);
  const current=lib.resolve();
  const job=C.plan(old,manifest);
  assert.equal(job.missing.length,1);
  assert(job.size<archive.length);
  const signal=new AbortController().signal;
  await assert.rejects(C.download(manifest,job,AbortSignal.abort(),()=>{}));
  await assert.rejects(C.download(manifest,job,signal,()=>{},async()=>new Response('broken')));
  assert.equal(lib.resolve().m.version,base.version);
  await C.download(manifest,job,signal,()=>{},async(_,options)=>{
    const [start,end]=options.headers.Range.slice(6).split('-').map(Number);
    return new Response(archive.subarray(start,end+1),{status:206});
  });
  const active=lib.activate({manifest},job,current);
  assert.equal(lib.resolve().m.version,'1.3.1');
  assert.throws(()=>lib.activate({manifest},job,active));
  const v2=C.pack(next,'1.3.2','shell','upgrade').manifest;
  const latest=lib.activate({manifest:v2},job,active);
  fs.appendFileSync(path.join(latest.dir,'ai.js'),'corrupt');
  assert.equal(lib.resolve().m.version,'1.3.1');
  fs.appendFileSync(path.join(active.dir,'simulation.js'),'corrupt');
  assert.equal(lib.resolve().m.version,'1.3.0');
  const fresh=lib.activate({manifest},job,lib.resolve());
  assert(lib.maintain()>0);
  assert(!fs.existsSync(latest.dir));
  assert(fs.existsSync(fresh.dir));
  const upgraded=C.store(path.join(dir,'store'),next,v2,x=>x.manifest);
  assert.equal(upgraded.resolve().recovered,false);
  console.log('Download incremental validado:',job.size,'de',archive.length);
}
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'ste-test-'));
test(temp).finally(()=>fs.rmSync(temp,{recursive:true,force:true})).catch(e=>{console.error(e);process.exitCode=1;});
