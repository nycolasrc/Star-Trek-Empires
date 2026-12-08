const stellarSprites=new WeakMap();
const STELLAR_DISK_SIZE=92,STELLAR_DISK_RADIUS=30,STELLAR_SURFACE_WIDTH=144,STELLAR_SURFACE_HEIGHT=64;
const STELLAR_ROTATION_PERIODS=[36,44,51,56];

function makeStellarSprite(star) {
  const dimension=STELLAR_DISK_SIZE,radius=STELLAR_DISK_RADIUS;
  const sprite=canvas(dimension),ctx=sprite.getContext('2d');
  const image=ctx.createImageData(dimension,dimension);
  const base=rgb(STELLAR_PROFILES[star.type].color);
  const texture=new Float32Array(STELLAR_SURFACE_WIDTH*STELLAR_SURFACE_HEIGHT);
  for(let y=0;y<STELLAR_SURFACE_HEIGHT;y++) for(let x=0;x<STELLAR_SURFACE_WIDTH;x++) {
    const lon=x/STELLAR_SURFACE_WIDTH,lat=y/STELLAR_SURFACE_HEIGHT;
    const bands=noise(lon*7,lat*5,star.seed,7);
    const granules=noise(lon*42,lat*22+bands*.8,star.seed+1,42);
    const currents=noise(lon*13,lat*9+bands,star.seed+2,13);
    const spots=Math.max(0,.51-bands)*1.05;
    const flares=(1-Math.abs(.5-currents)*2)**5*.28;
    texture[y*STELLAR_SURFACE_WIDTH+x]=clamp(.23+bands*.33+granules*.32+flares-spots,0,.91);
  }
  const surface=[];
  const tilt=(star.seed%17-8)*.035;
  const cos=Math.cos(tilt),sin=Math.sin(tilt);
  for(let y=0;y<dimension;y++) for(let x=0;x<dimension;x++) {
    const u=(x+.5-dimension/2)/radius,v=(y+.5-dimension/2)/radius;
    const distance=Math.hypot(u,v);
    if(distance>1.49) continue;
    const index=(y*dimension+x)*4;
    if(distance<=1) {
      const depth=Math.sqrt(1-distance*distance);
      const longitude=(Math.atan2(u*cos+v*sin,depth)/TAU+1)*STELLAR_SURFACE_WIDTH;
      const latitude=clamp(Math.floor((.5+Math.asin(v*cos-u*sin)/Math.PI)*STELLAR_SURFACE_HEIGHT),0,STELLAR_SURFACE_HEIGHT-1);
      surface.push({index,longitude,row:latitude*STELLAR_SURFACE_WIDTH,limb:.58+.42*depth});
      image.data[index+3]=255;
    } else {
      const angle=Math.atan2(v,u);
      const granules=noise(u*13+30,v*13+30,star.seed);
      const rays=(.5+.5*Math.sin(angle*12+star.seed*.001))**3;
      const length=1.10+.29*rays+.08*granules;
      if(distance>=length) continue;
      image.data.set([...base,Math.round((1-distance/length)**1.45*(420+260*rays))],index);
    }
  }
  return {sprite,ctx,image,base,texture,surface,frame:-1};
}
function stellarSprite(star,time=renderTime) {
  if(!stellarSprites.has(star)) stellarSprites.set(star,makeStellarSprite(star));
  const entry=stellarSprites.get(star);
  const frame=prefs.planetMotion?Math.floor(time*12):0;
  if(entry.frame===frame) return entry.sprite;
  entry.frame=frame;
  const period=STELLAR_ROTATION_PERIODS[star.type]+(star.seed%13)*.7;
  const offset=fract(star.seed*.0031+frame/12/period*(star.seed%2===0?1:-1))*STELLAR_SURFACE_WIDTH;
  const pixels=entry.image.data;
  for(const {index,longitude,row,limb} of entry.surface) {
    const column=longitude+offset,left=Math.floor(column),blend=column-left;
    const a=entry.texture[row+left%STELLAR_SURFACE_WIDTH];
    const b=entry.texture[row+(left+1)%STELLAR_SURFACE_WIDTH];
    const field=a+(b-a)*blend;
    const light=field*limb*.88,shadow=(.56+.44*limb)*(.64+.36*field);
    for(let channel=0;channel<3;channel++) pixels[index+channel]=entry.base[channel]*shadow*(1-light)+255*light;
  }
  entry.ctx.putImageData(entry.image,0,0);
  return entry.sprite;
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
  const satellite=at(ui.inspectedEntity??ui.selected.values().next().value);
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
    if(thin&&(view.mode==='galaxy'||r*view.zoom<10)) {
      drawStellarMarker(ctx,x,y,7*screen,profile.color);
    } else {
      const breathing=prefs.planetMotion?1+.035*Math.sin(renderTime*.92+star.seed%29):1;
      const glowRadius=r*(charging?2.22:1.94)*breathing;
      const glow=ctx.createRadialGradient(x,y,r*.62,x,y,glowRadius);
      glow.addColorStop(0,profile.color+(charging?'95':'68'));
      glow.addColorStop(.56,profile.color+(charging?'43':'25'));
      glow.addColorStop(1,profile.color+'00');
      ctx.fillStyle=glow;circle(ctx,x,y,glowRadius);ctx.fill();
      const side=r*STELLAR_DISK_SIZE/STELLAR_DISK_RADIUS;
      ctx.imageSmoothingEnabled=false;
      ctx.drawImage(stellarSprite(star),x-side/2,y-side/2,side,side);
    }
    const orbit=satellite?.stellarOrbit?.star===star.id?satellite.stellarOrbit.radius:
      ui.mode?.order==='deploySatellite'?satelliteOrbitRadius(star):null;
    if(orbit!==null) {
      ctx.strokeStyle='#8fefff9e';ctx.lineWidth=1.25*screen;ctx.setLineDash([4*screen,3*screen]);
      circle(ctx,x,y,orbit);ctx.stroke();ctx.setLineDash([]);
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
