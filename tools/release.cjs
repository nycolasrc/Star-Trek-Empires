const fs=require('node:fs'),crypto=require('node:crypto');
const {pack,hash,verify}=require('../desktop/content.cjs');
const pkg=require('../package.json');
async function run() {
  const paths=['lan-server.js',...fs.readdirSync('desktop').filter(n=>!['base.json','smoke.cjs','launcher.html','launcher.js','icon.png'].includes(n)).sort().map(n=>'desktop/'+n)];
  const shell=hash(JSON.stringify([pkg.dependencies,pkg.devDependencies.electron,pkg.build,
    ...paths.map(p=>hash(fs.readFileSync(p)))]));
  const {manifest,archive}=pack('.',pkg.version,shell,fs.readFileSync('release.txt','utf8').trim());
  const history=fs.readFileSync('desktop/launcher.html','utf8');
  manifest.versions=Array.from(history.matchAll(/<li>(\d+\.\d+\.\d+) · /g),match=>match[1]);
  if(!process.argv.includes('--sign')) {
    fs.writeFileSync('desktop/base.json',JSON.stringify(manifest));
    return;
  }
  if(JSON.stringify(require('../desktop/base.json'))!==JSON.stringify(manifest)) throw Error('Build alterado');
  const exe=fs.readFileSync('dist/Star-Trek-Empires-Setup.exe');
  manifest.installer={size:exe.length,sha512:crypto.createHash('sha512').update(exe).digest('base64')};
  const signature=await require('sigstore').sign(Buffer.from(JSON.stringify(manifest)),{timeout:30000});
  const envelope={manifest,signature};
  verify(envelope);
  fs.writeFileSync('dist/game.json',JSON.stringify(envelope));
  fs.writeFileSync('dist/game.pack',archive);
}
run().catch(e=>{console.error(e);process.exitCode=1;});
