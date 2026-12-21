const fs=require('node:fs');
const assert=require('node:assert/strict');
const source=['data','simulation','stellar','game-modes'].map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);

function check(){
  for(const count of [1,2,3,4,5,6,7,8]){
    const slots=range(8,id=>({id,team:id+1,control:id>=count?'closed':id?'ai':'human'}));
    for(const centerStarts of [false,true]){
      const config={...DEFAULTS,seed:'Equilíbrio',size:0,map:'rich',density:1.3,centerStarts};
      const {stars,starts,planets}=generateGalaxy(config,slots);
      assert.equal(stars.length,count);
      assert.equal(new Set(stars.map(s=>s.type)).size,1);
      assert.deepEqual(generateGalaxy(config,slots).stars,stars);
      assert.equal(generateGalaxy({...config,stars:false},slots).stars.length,0);
      for(const star of stars){
        const radius=STELLAR_PROFILES[star.type].range;
        assert(starts.every(s=>dist(s,star)>=radius+220));
        assert(stars.every(s=>s===star||dist(s,star)>=2*radius));
        assert(planets.every(p=>dist(p,star)>=p.r+(p.startFor!=null?radius+20:star.r+105)));
      }
    }
    const {stars,starts}=generateGalaxy({...DEFAULTS,size:4,seed:'Distâncias'},slots);
    assert.equal(stars.length,count);
    assert(stars.every((s,i)=>Math.abs(dist(s,starts[i])-STELLAR_PROFILES[s.type].range-1750)<1));
  }
}
