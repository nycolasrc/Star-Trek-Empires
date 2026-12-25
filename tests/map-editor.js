const fs=require('node:fs');
const assert=require('node:assert/strict');
const source='data simulation stellar meteors walls game-modes ai lan-actions'.split(' ')
  .map(name=>fs.readFileSync(name+'.js','utf8')).join('\n');
new Function('assert',source+'\n('+check.toString()+')();')(assert);
function check(){
  const slots=[0,1].map(id=>({id,team:id+1,civ:id,name:'C'+id,colorId:id+1,difficulty:1,control:'human'}));
  for(const victory of ['conquest','zones','growth']) {
    const config={...DEFAULTS,seed:'map-editor',size:1,shape:'square',victory,growthSpecial:true};
    const world=generateGalaxy(config,slots);
    const ops=[];
    function place(kind,extra={}) {
      for(let x=300;x<world.size-500;x+=250) for(let y=300;y<world.size-500;y+=250) {
        const op={kind,index:-1,x,y,...extra};
        if(kind==='wall') Object.assign(op,{endX:x+400,endY:y});
        if(editGalaxy(world,config,op)) {ops.push(op);return op;}
      }
      assert.fail(kind);
    }
    const wall=place('wall'),base=place('base',{index:0});
    const planet=place('planet',{type:0,radius:68,rich:1,grade:4,special:'golden'});
    place('field',{type:'portal'});
    if(victory==='zones') place('zone');
    assert(!editGalaxy(world,config,{...planet,x:-1}));
    assert(!editGalaxy(world,config,{kind:'base',index:0,remove:true}));
    config.design={key:world.editKey,ops};
    createGame(config,slots);
    assert.equal(game.players[0].x,base.x);
    assert.equal(game.planets.at(-1).y,planet.y);
    assert.equal(game.space.fields.filter(f=>f.kind==='portal').length,2);
    if(victory==='growth') assert.equal(game.planets.at(-1).special,'golden');
    if(victory==='zones') assert.equal(game.zones.length,config.zoneCount+1);
    const from={x:wall.x+200,y:wall.y-100},to={x:wall.x+200,y:wall.y+100};
    assert(!arenaClear(game.arena,from,to));
    let cursor=from;
    for(const point of arenaRoute(from,to)) {
      assert(arenaClear(game.arena,cursor,point));
      cursor=point;
    }
    assert.deepEqual(cursor,to);
    assert.deepEqual(generateGalaxy(game.config,slots).arena.walls,game.arena.walls);
  }
}
