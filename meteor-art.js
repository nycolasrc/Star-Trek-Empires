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

// Visual size and world picking are independent of combat reach.
const bossDisplayRadius=meteor=>Math.max(meteor.r*2.4,10/view.zoom);

function drawMeteors(ctx,thin,[left,top,right,bottom]) {
  for(const meteor of game.meteors) {
    if(!alive(meteor)||meteor.x<left-285||meteor.y<top-285||meteor.x>right+285||meteor.y>bottom+285) continue;
    if(meteor.boss) {
      const k=1/view.zoom,r=bossDisplayRadius(meteor),bar=clamp(r*1.2,106*k,240*k);
      ctx.save();ctx.translate(meteor.x,meteor.y);
      const profile=bossProfile(meteor),age=game.time-meteor.pulseAt;
      if(age>=0&&age<.7){
        ctx.save();ctx.globalAlpha=1-age/.7;
        ctx.lineWidth=5*k;ctx.strokeStyle=profile.color;
        circle(ctx,0,0,480*age/.7);ctx.stroke();ctx.restore();
      }
      if(!cosmicSprite(ctx,3+BOSS_FORMS.indexOf(profile),r)){
        ctx.fillStyle=profile.color;circle(ctx,0,0,r*.75);ctx.fill();
      }
      ctx.fillStyle=profile.color;
      ctx.font='bold '+13*k+'px sans-serif';ctx.textAlign='center';
      ctx.fillText(profile.name,0,-r-12*k);
      ctx.fillStyle='#4a2c43';ctx.fillRect(-bar/2,-r-8*k,bar,4*k);
      ctx.fillStyle='#ff7464';ctx.fillRect(-bar/2,-r-8*k,bar*meteor.hp/meteor.maxHp,4*k);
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

// Source rectangles preserve the transparent gutters between sprites.
const cosmicFrames=[[8,36,412,344],[427,18,400,368],[830,20,419,370],
  [6,405,415,376],[425,392,383,400],[811,410,443,362],
  [43,842,359,342],[409,817,420,370],[836,817,404,370]];
let cosmicSheet;
function cosmicSprite(ctx,index,r){
  if(!cosmicSheet){
    cosmicSheet=new Image();
    cosmicSheet.src='/*COSMOS*/';
  }
  if(!cosmicSheet.naturalWidth) return false;
  const [x,y,w,h]=cosmicFrames[index],a=r/Math.max(w,h);
  ctx.drawImage(cosmicSheet,x,y,w,h,-w*a,-h*a,2*w*a,2*h*a);
  return true;
}
function cosmicField(ctx,kind,r,k){
  const frame={hole:0,portal:1,cloud:2,crate:6}[kind];
  if(frame===undefined) return false;
  const t=prefs.motion?game.time:0;
  ctx.save();
  if(kind==='crate') ctx.rotate(.13*Math.sin(t*.8));
  if(kind==='cloud') ctx.globalAlpha=.57;
  const ready=cosmicSprite(ctx,frame,r);
  ctx.restore();
  if(!ready) return false;
  ctx.save();
  ctx.globalAlpha=.48;
  ctx.setLineDash([4*k,6*k]);circle(ctx,0,0,r);ctx.stroke();
  ctx.restore();
  if(frame>1) return true;
  ctx.save();
  ctx.rotate(frame?-.74:.26);
  ctx.scale(1,frame?.68:.23);
  ctx.globalCompositeOperation='lighter';
  for(let i=0;i<24;i++){
    const phase=(i/24+t*(frame?.27:.12))%1;
    const angle=i*2.4+t*(frame?1.5:.85)+phase*2;
    const radius=r*(frame?.96-.87*phase:.87-.48*phase);
    if(!frame&&Math.sin(angle)<0&&Math.abs(Math.cos(angle)*radius)<.33*r) continue;
    ctx.strokeStyle=frame?'#71cfff':'#ffb969';
    ctx.globalAlpha=.78*Math.sin(phase*Math.PI);
    ctx.lineWidth=Math.max(k,r*.014);
    ctx.beginPath();ctx.arc(0,0,radius,angle-.31,angle);ctx.stroke();
    ctx.fillStyle='#fff';
    circle(ctx,Math.cos(angle)*radius,Math.sin(angle)*radius,Math.max(k,.012*r));ctx.fill();
  }
  ctx.restore();
  return true;
}

function cosmicSmoke(ctx,inset,safe){
  const [l,t,r,b]=viewBounds(),time=prefs.motion?game.time:0;
  const step=Math.max(120,128/view.zoom),top=inset*(1-gasOffset());
  ctx.save();ctx.clip('evenodd');
  for(let i=Math.floor(l/step)-1;i<=r/step+1;i++){
    for(let j=Math.floor(t/step)-1;j<=b/step+1;j++){
      const x=i*step,y=j*step;
      if(x>inset+step&&x<inset+safe-step&&y>top+step&&y<top+safe-step) continue;
      const a=i*19+j*37;
      ctx.save();
      ctx.translate(x+step*.18*Math.cos(a+time*.19),y+step*.17*Math.sin(a+time*.15));
      ctx.rotate(a+.08*time);
      ctx.globalAlpha=.27+.07*Math.cos(a+time*.4);
      cosmicSprite(ctx,8,step*.96);
      ctx.restore();
    }
  }
  ctx.restore();
}
