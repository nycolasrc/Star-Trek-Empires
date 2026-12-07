const stellarSprites=new WeakMap();

function stellarSprite(star) {
  if(stellarSprites.has(star)) return stellarSprites.get(star);
  const dimension=92, radius=30;
  const sprite=canvas(dimension),ctx=sprite.getContext('2d');
  const image=ctx.createImageData(dimension,dimension);
  const base=rgb(STELLAR_PROFILES[star.type].color);
  for(let y=0;y<dimension;y++) for(let x=0;x<dimension;x++) {
    const u=(x+.5-dimension/2)/radius,v=(y+.5-dimension/2)/radius;
    const distance=Math.hypot(u,v), angle=Math.atan2(v,u);
    if(distance>1.49) continue;
    const index=(y*dimension+x)*4;
    const granules=noise(u*13+30,v*13+30,star.seed);
    if(distance<=1) {
      const flow=noise(u*4+granules*.7+20,v*4+20,star.seed+1);
      const veins=(1-Math.abs(.5-flow)*2)**4*.38;
      const light=clamp((1-distance**4)*.68+granules*.39+veins-.19,0,.93);
      const shadow=.61+.39*granules;
      for(let c=0;c<3;c++) image.data[index+c]=base[c]*shadow*(1-light)+255*light;
      image.data[index+3]=255;
    } else {
      const rays=(.5+.5*Math.sin(angle*12+star.seed*.001))**3;
      const length=1.10+.29*rays+.08*granules;
      if(distance>=length) continue;
      image.data.set([...base,Math.round((1-distance/length)**1.45*(420+260*rays))],index);
    }
  }
  ctx.putImageData(image,0,0);
  stellarSprites.set(star,sprite);
  return sprite;
}

function drawStellarMarker(ctx,x,y,radius,color) {
  ctx.beginPath();
  for(let i=0;i<8;i++) {
    const angle=i*Math.PI/4-Math.PI/2;
    const r=i%2?radius*.36:radius;
    const px=x+Math.cos(angle)*r,py=y+Math.sin(angle)*r;
    if(i) ctx.lineTo(px,py);
    else ctx.moveTo(px,py);
  }
  ctx.closePath();
  ctx.fillStyle=color;ctx.fill();
}

function drawStellarBodies(ctx,thin,[left,top,right,bottom]) {
  const screen=1/view.zoom;
  const time=Math.max(0,game.time-(1-shipBlend)*SIMULATION_STEP);
  for(const star of game.stars) {
    const profile=STELLAR_PROFILES[star.type];
    const {x,y,r}=star, reach=profile.range;
    if(x+reach<left||y+reach<top||x-reach>right||y-reach>bottom) continue;
    const selected=ui.star===star;
    const charging=star.nextPulse-time<=STELLAR_WARNING_TIME;
    const active=star.pulseAt!==null;
    ctx.save();
    if(!thin||reach>screen*9) {
      ctx.strokeStyle=profile.color+(selected?'a8':charging?'7a':'3d');
      ctx.lineWidth=(selected?1.5:1)*screen;
      ctx.setLineDash([5*screen,5*screen]);
      circle(ctx,x,y,reach);ctx.stroke();ctx.setLineDash([]);
      if(selected) {ctx.fillStyle=profile.color+'0a';ctx.fill();}
    }
    if(active) {
      const wave=stellarWaveRadius(star,profile,time);
      if(wave>r) {
        const edge=wave/reach;
        ctx.strokeStyle='rgba(125,205,255,'+(.29-.13*edge)+')';ctx.lineWidth=12*screen;
        circle(ctx,x,y,wave);ctx.stroke();
        ctx.strokeStyle='rgba(209,244,255,'+(1-.34*edge)+')';ctx.lineWidth=2*screen;ctx.stroke();
      }
    }
    if(thin) {
      drawStellarMarker(ctx,x,y,7*screen,profile.color);
    } else {
      const glowRadius=r*(charging?2.22:1.94);
      const glow=ctx.createRadialGradient(x,y,r*.62,x,y,glowRadius);
      glow.addColorStop(0,profile.color+(charging?'95':'68'));
      glow.addColorStop(.56,profile.color+(charging?'43':'25'));
      glow.addColorStop(1,profile.color+'00');
      ctx.fillStyle=glow;circle(ctx,x,y,glowRadius);ctx.fill();
      const side=r*92/30;
      ctx.imageSmoothingEnabled=false;
      ctx.drawImage(stellarSprite(star),x-side/2,y-side/2,side,side);
    }
    if(selected) {
      const textY=y+Math.max(r*1.42,12*screen)+10*screen;
      ctx.font='700 '+11*screen+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.strokeStyle='#0a101d';ctx.lineWidth=3*screen;ctx.strokeText(profile.name,x,textY);
      ctx.fillStyle=profile.color;ctx.fillText(profile.name,x,textY);
    }
    ctx.restore();
  }
}
