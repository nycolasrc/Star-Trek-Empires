const meteorPulse = meteor => prefs.motion?.5+.5*Math.sin(game.time*6.3+(meteor.seed%100)*.11):.62;

function drawMeteorPing(ctx,x,y,step,meteor) {
  const bright=(renderTime+(meteor.seed%100)*.012)%1.2<.52;
  const mark=(meteor.boss?10:3+meteor.type)*step;
  ctx.strokeStyle=bright?'#ff8b67e6':'#ff8b6766';
  ctx.lineWidth=step;
  circle(ctx,x,y,mark+3*step);ctx.stroke();
  ctx.fillStyle=bright?'#ffc395':'#ffc39542';
  ctx.beginPath();ctx.moveTo(x,y-mark);ctx.lineTo(x+mark,y);ctx.lineTo(x,y+mark);ctx.lineTo(x-mark,y);ctx.closePath();ctx.fill();
}

function drawMeteors(ctx,thin,[left,top,right,bottom]) {
  for(const meteor of game.meteors) {
    if(!alive(meteor)||meteor.x<left-285||meteor.y<top-285||meteor.x>right+285||meteor.y>bottom+285) continue;
    if(meteor.boss) {
      const k=1/view.zoom,r=Math.max(meteor.r,10*k);
      ctx.save();ctx.translate(meteor.x,meteor.y);
      ctx.fillStyle='#261636';ctx.strokeStyle='#fa9275';ctx.lineWidth=2*k;
      for(let i=0;i<8;i++) {
        ctx.rotate(TAU/8);
        ctx.beginPath();ctx.moveTo(-r*.27,-r*.3);ctx.lineTo(0,-r);ctx.lineTo(r*.27,-r*.3);
        ctx.closePath();ctx.fill();ctx.stroke();
      }
      ctx.fillStyle='#e65459';circle(ctx,0,0,.42*r);ctx.fill();ctx.stroke();
      ctx.fillStyle='#fff2bd';circle(ctx,0,0,.19*r);ctx.fill();
      ctx.font='bold '+13*k+'px sans-serif';ctx.textAlign='center';
      ctx.fillText('Guardião de Órion',0,-r-12*k);
      ctx.fillStyle='#4a2c43';ctx.fillRect(-53*k,-r-8*k,106*k,4*k);
      ctx.fillStyle='#ff7464';ctx.fillRect(-53*k,-r-8*k,106*k*meteor.hp/meteor.maxHp,4*k);
      ctx.restore();continue;
    }
    if(thin) drawMeteorPing(ctx,meteor.x,meteor.y,1/view.zoom,meteor);
    else drawMeteor(ctx,meteor);
  }
}

function drawMeteor(ctx,meteor) {
  const {x,y,r,angle}=meteor;
  const unit=1/view.zoom;
  const pulse=meteorPulse(meteor);
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  const tail=r*3.8+meteor.speed*.27;
  const wake=ctx.createLinearGradient(-tail,0,r,0);
  wake.addColorStop(0,'#ff9d6700');wake.addColorStop(.45,'#8c4e5744');wake.addColorStop(.82,'#e7915b99');wake.addColorStop(1,'#ffc39bcc');
  ctx.fillStyle=wake;ctx.beginPath();ctx.moveTo(-tail,0);
  ctx.quadraticCurveTo(-tail*.47,-r*.65,-r*.15,-r*.88);
  ctx.quadraticCurveTo(r*1.13,-r*.7,r,0);
  ctx.quadraticCurveTo(r*1.1,r*.68,-r*.15,r*.83);
  ctx.quadraticCurveTo(-tail*.45,r*.59,-tail,0);ctx.fill();
  for(let i=0;i<7;i++) {
    const progress=fract((prefs.motion?game.time:0)*(1.3+i*.11)+i*.147+(meteor.seed%21)*.1);
    const distance=progress*tail;
    const spread=(i%2?1:-1)*Math.sin(i*1.68)*r*(.52+progress*.57);
    const size=unit*(1.1+(1-progress)*1.7);
    ctx.fillStyle='rgba(255,'+(143+i*11)+',102,'+(.22+.38*(1-progress))+')';
    ctx.fillRect(-distance,spread,size,size);
  }
  if(prefs.motion) ctx.rotate(game.time*(.36+meteor.type*.07));
  ctx.imageSmoothingEnabled=false;
  const size=r*2.12;
  ctx.drawImage(meteorSprite(meteor),-size/2,-size/2,size,size);
  ctx.restore();
  const selected=ui.meteor===meteor.id;
  const edge=r+(4+5*pulse)*unit;
  ctx.lineWidth=(selected?1.65:1)*unit;
  ctx.strokeStyle='rgba(255,143,105,'+(.34+(1-pulse)*.41)+')';
  ctx.setLineDash([4*unit,5*unit]);circle(ctx,x,y,edge);ctx.stroke();ctx.setLineDash([]);
  if(selected||game.time-meteor.lastHit<1.8) {
    const bar=Math.max(27*unit,1.15*r);
    const top=y-r-9*unit;
    ctx.fillStyle='#281e29';ctx.fillRect(x-bar/2,top,bar,3*unit);
    ctx.fillStyle='#ffc397';ctx.fillRect(x-bar/2,top,bar*(meteor.hp/meteor.maxHp),3*unit);
  }
}
