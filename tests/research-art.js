const fs=require('node:fs');
const assert=require('node:assert/strict');
const art=fs.readFileSync('pixel-art.js','utf8');
const source=fs.readFileSync('data.js','utf8')+'\n'+art.slice(art.indexOf('const COMMAND_ART'),art.indexOf('function drawCommandIcon'));
new Function('assert',source+'\n('+verify.toString()+')();')(assert);

function verify(){
  const seen=new Map();
  for(const [key,tech] of Object.entries(TECH)){
    for(const stage of key==='age'?[2,3,4]:[tech.stage]){
      const html=researchIcon(key,stage);
      const shape=html.match(/data-research-icon="([^"]+)"/)[1];
      const rows=shape.startsWith('project-')?PROJECT_ART[shape.slice(8)]:RESEARCH_ICON_ART[shape]??COMMAND_ART[shape];
      assert(rows,key);
      const mask=rows.join('').replace(/[^.]/g,'#');
      assert(mask.includes('#'),key);
      assert(!seen.has(mask),key+' repeats '+seen.get(mask));
      seen.set(mask,key);
    }
  }
  console.log(seen.size+' unique research silhouettes');
}
