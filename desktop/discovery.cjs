'use strict';
const dgram=require('node:dgram');
const os=require('node:os');
const {randomBytes}=require('node:crypto');
const PORT=39335;
const bytes=ip=>ip.split('.').map(Number);
function networks() {
  return Object.values(os.networkInterfaces()).flat().filter(n=>{
    if(!n||n.internal||n.family!=='IPv4') return false;
    const [a,b]=bytes(n.address);
    return a===10||a===192&&b===168||a===172&&b>=16&&b<=31;
  });
}
function local(ip) {
  if(ip==='127.0.0.1') return true;
  const parts=bytes(ip);
  return networks().some(n=>{
    const mask=bytes(n.netmask);
    return bytes(n.address).every((v,i)=>(v&mask[i])===(parts[i]&mask[i]));
  });
}
function advertise(server,version,list) {
  const socket=dgram.createSocket('udp4');
  const stop=()=>{try {socket.close();} catch {}};
  server.once('close',stop);
  socket.on('error',stop);
  socket.on('message',(packet,peer)=>{
    if(packet.length>96) return;
    const query=packet.toString();
    if(!/^STE1 [a-f0-9]{24}$/.test(query)||!local(peer.address)) return;
    const rooms=list();
    if(rooms.length&&server.listening) socket.send(JSON.stringify({query,version,port:server.address().port,rooms}),peer.port,peer.address);
  });
  socket.bind(PORT);
  return socket;
}
function discover(version,targets) {
  return new Promise((resolve,reject)=>{
    const socket=dgram.createSocket('udp4'),found=new Map();
    const query='STE1 '+randomBytes(12).toString('hex');
    let done=false;
    const finish=error=>{
      if(done) return;
      done=true;
      clearTimeout(timer);
      try {socket.close();} catch {}
      if(error) reject(error);
      else resolve([...found.values()].sort((a,b)=>a.invite.localeCompare(b.invite)));
    };
    const timer=setTimeout(()=>finish(),750);
    socket.on('error',finish);
    socket.on('message',(packet,peer)=>{
      if(packet.length>4096||found.size>=64) return;
      try {
        const data=JSON.parse(packet.toString());
        if(data.query!==query||data.version!==version||!Number.isInteger(data.port)||
          data.port<1||data.port>65535||!Array.isArray(data.rooms)||!local(peer.address)) return;
        for(const r of data.rooms.slice(0,8)) {
          if(typeof r.code!=='string'||!/^[A-F0-9]{8}$/.test(r.code)||typeof r.name!=='string'||
            !Number.isInteger(r.count)||r.count<1||r.count>=8) continue;
          const invite='http://'+peer.address+':'+data.port+'/?lan='+r.code;
          if(!found.has(r.code)) found.set(r.code,{invite,name:r.name.slice(0,22),count:r.count,address:peer.address});
        }
      } catch {}
    });
    socket.bind(0,()=>{
      if(done) return;
      try {
        socket.setBroadcast(true);
        const addresses=targets||networks().map(n=>{
          const mask=bytes(n.netmask);
          return bytes(n.address).map((v,i)=>v|(255-mask[i])).join('.');
        });
        for(const address of new Set(addresses)) socket.send(query,PORT,address,()=>{});
      } catch(error) {finish(error);}
    });
  });
}
module.exports={advertise,discover};
