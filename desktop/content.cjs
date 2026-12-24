'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {gzipSync,gunzipSync}=require('node:zlib');
const repo='nycolasrc/Star-Trek-Empires';
const origin='https://github.com/'+repo+'/releases/';
const files=['desktop/launcher.html','desktop/launcher.js','desktop/icon.png','assets/menu-cover.jpg','assets/barlow-condensed-semibold.woff2','meridiano-estelar.html','data.js','simulation.js','stellar.js','meteors.js','walls.js','game-modes.js','ai.js','lan-actions.js'];
const hash=data=>crypto.createHash('sha256').update(data).digest('hex');
const versionOK=v=>typeof v==='string'&&/^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(v);
function newer(a,b) {
  const x=a.split('.').map(Number),y=b.split('.').map(Number);
  return (x[0]-y[0]||x[1]-y[1]||x[2]-y[2])>0;
}
function updateCount(installed,latest) {
  const versions=new Set([latest.version,...(latest.versions||[])]);
  return [...versions].filter(v=>versionOK(v)&&newer(v,installed)&&!newer(v,latest.version)).length;
}
function verify(envelope) {
  const {Verifier,toSignedEntity,toTrustMaterial}=require('@sigstore/verify');
  const {bundleFromJSON}=require('@sigstore/bundle');
  const {TrustedRoot}=require('@sigstore/protobuf-specs');
  const {manifest:m,signature}=envelope;
  if(!versionOK(m.version)||!signature.messageSignature) throw Error('Manifesto inválido');
  const root=TrustedRoot.fromJSON(require('./trusted_root.json'));
  const entity=toSignedEntity(bundleFromJSON(signature),Buffer.from(JSON.stringify(m)));
  const signer=new Verifier(toTrustMaterial(root),{tlogThreshold:1,ctlogThreshold:1}).verify(entity,{
    subjectAlternativeName:'https://github.com/'+repo+'/.github/workflows/windows.yml@refs/tags/v'+m.version,
    extensions:{issuer:'https://token.actions.githubusercontent.com'}
  });
  if(signer.identity?.subjectAlternativeName!=='https://github.com/'+repo+'/.github/workflows/windows.yml@refs/tags/v'+m.version)
    throw Error('Publicador inválido');
  return m;
}
// Isolate large embedded images, fonts and audio so an edit to game logic
// does not invalidate their hashes. The LAN sources are independent blocks.
function blocks(data) {
  if(!require('node:buffer').isUtf8(data)) return [data];
  return data.toString('utf8').split(/(data:[^,\s]{1,80};base64,[A-Za-z0-9+/=]{4096,})/g)
    .filter(Boolean).map(s=>Buffer.from(s));
}
function pack(dir,version,shell,notes) {
  const manifest={version,shell,notes,files:{},chunks:{},size:0};
  const buffers=[];
  for(const file of files) {
    const data=fs.readFileSync(path.join(dir,file));
    const ids=blocks(data).map(buf=>{
      const id=hash(buf);
      if(!manifest.chunks[id]) {
        const zipped=gzipSync(buf);
        manifest.chunks[id]={start:manifest.size,size:zipped.length};
        manifest.size+=zipped.length;
        buffers.push(zipped);
      }
      return id;
    });
    manifest.files[file]={digest:hash(data),ids};
  }
  return {manifest,archive:Buffer.concat(buffers)};
}
function validate(dir,m) {
  for(const file of files) if(hash(fs.readFileSync(path.join(dir,file)))!==m.files[file].digest)
    throw Error('Arquivo inválido · '+file);
}
function plan(dir,m) {
  const cache=new Map(),missing=[];
  for(const file of files) for(const part of blocks(fs.readFileSync(path.join(dir,file)))) cache.set(hash(part),part);
  let size=0;
  for(const [id,chunk] of Object.entries(m.chunks)) if(!cache.has(id)) {
    size+=chunk.size;missing.push({...chunk,id});
  }
  return {cache,missing,size};
}
async function download(m,job,signal,progress,request=fetch) {
  let transferred=0,full;
  const start=Date.now();
  for(const chunk of job.missing) {
    signal.throwIfAborted();
    const end=chunk.start+chunk.size-1;
    if(!full) {
      const res=await request(origin+'download/v'+m.version+'/game.pack',{
        headers:{Range:'bytes='+chunk.start+'-'+end},signal:AbortSignal.any([signal,AbortSignal.timeout(90000)])});
      if(![200,206].includes(res.status)) throw Error('Download indisponível');
      const pieces=[],limit=res.status===206?chunk.size:m.size;
      let bytes=0;
      for await(const buf of res.body) {
        bytes+=buf.length;
        if(bytes>limit) throw Error('Tamanho inválido');
        pieces.push(buf);transferred+=buf.length;
        progress({transferred,total:res.status===206?job.size:transferred-bytes+limit,
          bytesPerSecond:transferred*1000/Math.max(1,Date.now()-start)});
      }
      if(bytes!==limit) throw Error('Download incompleto');
      const data=Buffer.concat(pieces);
      if(res.status===200) full=data;
      else job.cache.set(chunk.id,gunzipSync(data,{maxOutputLength:128*1024*1024}));
    }
    if(full) job.cache.set(chunk.id,gunzipSync(full.subarray(chunk.start,end+1),{maxOutputLength:128*1024*1024}));
    if(hash(job.cache.get(chunk.id))!==chunk.id) throw Error('Bloco inválido');
  }
  signal.throwIfAborted();
}
function store(root,builtin,base,authenticate=verify) {
  fs.mkdirSync(root,{recursive:true});
  const state=path.join(root,'active.json');
  const fallback={dir:builtin,m:base};
  function read() {
    try {return JSON.parse(fs.readFileSync(state,'utf8'));} catch {return {};}
  }
  function write(next) {
    fs.writeFileSync(state+'.tmp',JSON.stringify(next));
    fs.renameSync(state+'.tmp',state);
  }
  function resolve(skip) {
    const saved=read();
    let superseded=false;
    for(const id of [saved.active,saved.previous]) {
      if(!id||id===skip||!/^[a-f0-9-]{36}$/.test(id)) continue;
      try {
        const dir=path.join(root,id);
        const m=authenticate(JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8')));
        if(!newer(m.version,base.version)) {
          if(id===saved.active) superseded=true;
          continue;
        }
        if(m.shell!==base.shell) continue;
        validate(dir,m);
        if(id!==saved.active) write({active:id});
        return {dir,m,id,recovered:id!==saved.active};
      } catch { /* Try the last known good revision. */ }
    }
    validate(builtin,base);
    if(saved.active) write({});
    return {...fallback,recovered:!!saved.active&&!superseded};
  }
  function activate(envelope,job,current) {
    const m=authenticate(envelope);
    if(m.shell!==base.shell||!newer(m.version,current.m.version)) throw Error('Versão inválida');
    const id=crypto.randomUUID(),dir=path.join(root,id);
    fs.mkdirSync(dir);
    for(const file of files) {
      fs.mkdirSync(path.dirname(path.join(dir,file)),{recursive:true});
      const data=Buffer.concat(m.files[file].ids.map(k=>job.cache.get(k)));
      fs.writeFileSync(path.join(dir,file),data);
    }
    validate(dir,m);
    fs.writeFileSync(path.join(dir,'manifest.json'),JSON.stringify(envelope));
    write({active:id,previous:current.id});
    return {dir,m,id};
  }
  function maintain() {
    const saved=read();
    let bytes=0;
    for(const item of fs.readdirSync(root,{withFileTypes:true})) {
      if(!item.isDirectory()||!/^[a-f0-9-]{36}$/.test(item.name)) continue;
      const dir=path.join(root,item.name);
      try {
        const manifest=path.join(dir,'manifest.json');
        authenticate(JSON.parse(fs.readFileSync(manifest,'utf8')));
        if(item.name!==saved.active&&item.name!==saved.previous) {
          fs.rmSync(dir,{recursive:true});
          continue;
        }
        for(const file of files) bytes+=fs.statSync(path.join(dir,file)).size;
      } catch {}
    }
    return bytes;
  }
  return {resolve,activate,maintain};
}
module.exports={pack,hash,verify,store,validate,plan,download,origin,newer,updateCount};
