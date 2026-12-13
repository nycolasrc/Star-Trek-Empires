const PLANET_VISUALS = [
  [['Grandes continentes','132e58 367da9 b6b27a 447b4f 8fb75c dbebd0'],
   ['Arquipélagos','163e58 258fa4 a9d6b0 3b9560 92bd77 dcf4df'],
   ['Florestas sazonais','20304f 406888 bb936a 8a603f c3a156 e9cec2']],
  [['Mares de dunas','42213a 784046 a86542 d28a52 eeba81 ffdaa3'],
   ['Cânions de cobre','471f35 6f2d37 ab4d45 ca765c e69f81 f8ccb0'],
   ['Salinas','4a394b 775761 a37e83 cba2a2 e4c2b7 f6e0ca']],
  [['Fissuras de lava','251a31 563044 8f403f c8583f ef8f42 ffe67b'],
   ['Arcos vulcânicos','221b37 422a45 784055 a34d63 ec6681 ffad9e'],
   ['Mares de magma','302331 573243 975048 cd683d ff9a39 ffe9a0']],
  [['Campos de ametista','192747 30316a 59438a 9175c7 b897ec e6d4ff'],
   ['Cristais de quartzo','1c2d45 365a72 507f95 6aa8af 95d4cf d8fff0'],
   ['Florestas de citrino','2a2b44 504054 855360 bd7a75 e5ac85 ffe6ab']],
  [['Bacias glaciais','142d4e 254f71 497f9f 8ab9cf bddce5 e6f6f7'],
   ['Cordilheiras nevadas','252c4e 395173 607593 97aeca c5d8e9 f1f1f7'],
   ['Gelo turquesa','123b4a 136576 3b8d97 72c3c0 b3e8dc eaffef']],
  [['Bandas de amônia','3a2947 6b4566 97696b bf8e74 e1ad7e f2d4a4'],
   ['Vórtices de metano','272747 3e466b 55758d 83a5af add0d4 e0edeb'],
   ['Tempestades de poeira','453146 715264 9d6776 c18086 df9a8c f4c8a7']],
  [['Recifes rasos','142b54 2c73a3 66cac2 86bda7 b7e4c9 e6fae6'],
   ['Oceanos de safira','16214c 365ba0 637eaa 6f9db6 b2c5d5 e8f3f3'],
   ['Mares de jade','142c45 2a817b 64ae93 8fcaa4 bedbb4 e1f2cc']],
  [['Crateras de ferro','22283a 43536a 687f8d 8f9eac b9c6c7 e2dfd0'],
   ['Bacias de níquel','292839 4f4b58 7b7278 a29498 cbbcc0 e9e0df'],
   ['Planícies de basalto','262334 423b50 5b566c 867485 a79299 cbb7b4']],
  [['Biomas fluorescentes','272047 54296d 864690 cb65a3 ef9db9 f6ddd1'],
   ['Cinturões prismáticos','1b234a 3c3f73 594d93 7d6ab9 a589d3 e7bcdc'],
   ['Superfície iridescente','233d43 37545d 557e84 9ba58d cab18d ffe4ad']]
];
const APPEARANCE = new WeakMap();
const PLANET_FRAMES = new Map();
const PROJECTIONS = new Map();
const AXIAL_TILTS = [-.37,-.26,-.13,0,.14,.27,.40];
const SURFACE_WIDTH=192,SURFACE_HEIGHT=96,DISK_SIZE=84,DISK_RADIUS=35;

function planetAppearance(p) {
  if(APPEARANCE.has(p)) return APPEARANCE.get(p);
  const random=seeded(hash(p.seed+':superfície'));
  const variant=Math.floor(random()*PLANET_VISUALS[p.type].length);
  const [name,hex]=PLANET_VISUALS[p.type][variant];
  const tilt=Math.floor(random()*AXIAL_TILTS.length);
  const ridges=choose(random,[5,7,9,12])+(variant===1?4:0);
  const phase=random();
  const spin=(60+random()*52)*(p.moon?1.65:p.type===5?.77:1);
  const direction=random()<.21?-1:1;
  const cloudiness=p.moon?0:[.71,.31,.41,.08,.51,.41,.92,.015,.51][p.type]*(.44+random()*.85);
  const atmosphere=p.moon?.11:[.83,.54,.52,.62,.67,.88,.75,.27,.86][p.type];
  const cloudColor=rgb(p.type===2?'#c98575':p.type===8?'#f5d9ff':p.type===5?'#ffe9d5':'#e9f5fa');
  const disposition=seeded(hash(p.seed+':satélites'));
  const likelihood=[.53,.30,.26,.28,.48,.88,.58,.34,.63][p.type];
  const count=p.moon?0:
    (p.type===0&&p.startFor!=null||disposition()<likelihood?1+(disposition()< (p.type===5?.80:.23)?1:0):0);
  const moons=range(count,index=>{
    const type=choose(disposition,[7,7,4,1]);
    const size=p.r*(.145+disposition()*.105);
    return {
      type,r:clamp(size,7,24),seed:Math.floor(disposition()*2147483647),moon:true,
      orbit:Math.max(p.r*(1.9+disposition()*.30),p.r+59)+index*42,
      lean:(disposition()-.5)*.92,inclination:.39+disposition()*.40,
      longitude:disposition()*TAU,period:78+disposition()*42+index*23,direction:disposition()<.14?-1:1
    };
  });
  const look={variant,name,palette:hex.split(' ').map(color=>rgb('#'+color)),tilt,ridges,phase,spin,direction,
    cloudiness,atmosphere,cloudColor,air:rgb(p.moon?PLANETS[p.type].colors[2]:PLANETS[p.type].air),moons};
  APPEARANCE.set(p,look);
  return look;
}

function surfaceSample(u,v,seed,count,aspect=1) {
  return noise(u*count,v*count*aspect,seed,count);
}
function paintSurface(p,appearance) {
  const {ridges,variant,palette,cloudiness}=appearance;
  const {seed,type}=p;
  const texture=new Uint8ClampedArray(SURFACE_WIDTH*SURFACE_HEIGHT*3);
  const clouds=cloudiness>.03?new Uint8Array(SURFACE_WIDTH*SURFACE_HEIGHT):null;
  const local=seeded(hash(seed+':relevo'));
  const craters=p.moon||type===1||type===7?range(p.moon?24:14,()=>({
    u:local(),v:.14+local()*.72,r:.017+local()*.072,depth:.50+local()*.50
  })):[];
  for(let y=0;y<SURFACE_HEIGHT;y++) {
    const v=(y+.5)/SURFACE_HEIGHT;
    const latitude=Math.abs(v-.5)*2;
    for(let x=0;x<SURFACE_WIDTH;x++) {
      const u=(x+.5)/SURFACE_WIDTH;
      const flat=y*SURFACE_WIDTH+x;
      const bend=surfaceSample(u,v,seed+92,6)-.5;
      const longitude=u+bend*(variant===1?.19:.12);
      const large=surfaceSample(longitude,v,seed,ridges,.72);
      const medium=surfaceSample(longitude,v,seed+11,ridges*3,1.06);
      const small=surfaceSample(u,v,seed+71,63,.80);
      const grain=cellNoise(x,y,seed)-.5;
      const elevation=.65*large+.25*medium+.10*small;
      let band=clamp(Math.floor(elevation*6.9-.40),0,5);
      let detail=grain*10+(small-.5)*14;
      switch(type) {
        case 0: case 6: {
          const sea=(type===6?.64:[.445,.528,.475][variant])-Math.max(0,latitude-.75)*.25;
          const coast=elevation-sea;
          band=coast<-.095?0:coast<-.027?1:coast<.011?2:coast<.124?3:coast<.263?4:5;
          if(type===0&&latitude>.88+bend*.17) band=5;
          if(type===6&&coast<-.12) detail-=9;
          if(coast<-.015) detail+=Math.sin(v*186+medium*6)*3.2;
          break;
        }
        case 1: {
          const dunes=.5+.5*Math.sin(v*(variant===1?76:150)+large*8.1+medium*3.1);
          band=clamp(Math.floor((elevation*.71+dunes*.29)*7.1-.73),0,5);
          break;
        }
        case 2: {
          const fold=Math.abs(surfaceSample(longitude,v,seed+22,variant===2?11:17,1.4)-.5);
          band=fold<.021?5:fold<.045?4:fold<.076?3:Math.min(2,band);
          if(variant===2&&large>.74) band=Math.max(band,3);
          break;
        }
        case 3: {
          const crystals=Math.max(surfaceSample(longitude,v,seed+576,29,1.8),
            surfaceSample(u+v*.014,v,seed+21,47,.54));
          band=crystals>.818?5:crystals>.70?4:Math.min(3,band);
          detail+=Math.sin((v+u*.24)*200)*4;
          break;
        }
        case 4: {
          const fissure=Math.abs(surfaceSample(longitude,v,seed+61,21,1.29)-.51);
          band=fissure<.028?1:latitude>.79+bend*.25?5:clamp(band+1,1,5);
          if(variant===2&&large>.63) band=3;
          break;
        }
        case 5: {
          const short=variant===1?61:92;
          const storm=surfaceSample(u,v,seed+13,8,.8);
          const vortex=Math.max(0,storm-.72)*3.0;
          const bulge=bend*6+vortex*3.4;
          const belts=.5+.26*Math.sin(v*short+bulge)+.14*Math.sin(v*170+medium*5)+.08*Math.sin(v*215+large*4);
          band=clamp(Math.floor(belts*6.5),0,5);
          if(vortex>.47) band=Math.min(5,band+1);
          detail+=(storm-.5)*11;
          break;
        }
        case 8: {
          const ribbons=.5+.5*Math.sin(v*(variant===1?113:57)+large*8+bend*5);
          band=clamp(Math.floor((elevation*.59+ribbons*.41)*6.8-.26),0,5);
          break;
        }
      }
      for(const rock of craters) {
        const dx=Math.abs(u-rock.u);
        const w=Math.min(dx,1-dx)*Math.max(.54,Math.cos((v-.5)*Math.PI))*1.75;
        const d=Math.hypot(w,v-rock.v);
        if(d>rock.r) continue;
        detail+=(d<rock.r*.70?-40:26)*rock.depth;
      }
      for(let c=0;c<3;c++) texture[flat*3+c]=palette[band][c]+detail;
      if(clouds) {
        const bank=surfaceSample(u+bend*.105,v,seed+566,14,.81)*.65+surfaceSample(u,v,seed+196,41,.70)*.35;
        clouds[flat]=Math.round(clamp((bank-.61)*480*cloudiness,0,130));
      }
    }
  }
  return {texture,clouds};
}

function planetProjection(tilt) {
  if(PROJECTIONS.has(tilt)) return PROJECTIONS.get(tilt);
  const angle=AXIAL_TILTS[tilt];
  const cosine=Math.cos(angle),sine=Math.sin(angle);
  const disk=[];
  const atmosphere=[];
  for(let y=0;y<DISK_SIZE;y++) for(let x=0;x<DISK_SIZE;x++) {
    const dx=(x+.5-DISK_SIZE/2)/DISK_RADIUS,dy=(y+.5-DISK_SIZE/2)/DISK_RADIUS;
    const d2=dx*dx+dy*dy;
    const index=(y*DISK_SIZE+x)*4;
    if(d2>1.16) continue;
    if(d2>1) {
      atmosphere.push({index,alpha:(1.16-d2)*522});
      continue;
    }
    const depth=Math.sqrt(1-d2);
    const longitudinal=dx*cosine+dy*sine;
    const latitude=dy*cosine-dx*sine;
    const u=(Math.atan2(longitudinal,depth)/TAU+.5)*SURFACE_WIDTH;
    const row=clamp(Math.floor((Math.asin(clamp(latitude,-1,1))/Math.PI+.5)*SURFACE_HEIGHT),0,SURFACE_HEIGHT-1)*SURFACE_WIDTH;
    const light=clamp(Math.round((.31+depth*.56-dx*.48-dy*.52)*23)/23,.17,1.13);
    const rim=(1-depth)**2*(.15+.24*clamp((-dx-dy)*.7,0,1));
    disk.push({index,u,row,light,rim});
  }
  const projection={disk,atmosphere};
  PROJECTIONS.set(tilt,projection);
  return projection;
}
function planetSprite(p,time) {
  const appearance=planetAppearance(p);
  const frame=prefs.planetMotion?Math.floor(time*prefs.planetFrames)*14/prefs.planetFrames:0;
  let entry=PLANET_FRAMES.get(p);
  if(!entry) {
    const art=canvas(DISK_SIZE);
    const ctx=art.getContext('2d');
    entry={art,ctx,frame:-1, ...paintSurface(p,appearance),image:ctx.createImageData(DISK_SIZE,DISK_SIZE)};
    if(PLANET_FRAMES.size>=100) PLANET_FRAMES.delete(PLANET_FRAMES.keys().next().value);
    PLANET_FRAMES.set(p,entry);
    for(const {index,alpha} of planetProjection(appearance.tilt).atmosphere) {
      entry.image.data.set([...appearance.air,alpha*appearance.atmosphere],index);
    }
  }
  if(entry.frame===frame) return entry.art;
  entry.frame=frame;
  const offset=fract(appearance.phase+appearance.direction*frame/14/appearance.spin)*SURFACE_WIDTH;
  const cloudOffset=fract(appearance.phase+appearance.direction*frame/14/appearance.spin*1.18)*SURFACE_WIDTH;
  const {texture,clouds,image}=entry, pixels=image.data;
  const {air,cloudColor}=appearance;
  for(const {index,u,row,light,rim} of planetProjection(appearance.tilt).disk) {
    const column=u+offset;
    const left=Math.floor(column);
    const a=(row+left%SURFACE_WIDTH)*3, b=(row+(left+1)%SURFACE_WIDTH)*3;
    const blend=column-left;
    const cloud=clouds?clouds[row+Math.floor(u+cloudOffset)%SURFACE_WIDTH]/277:0;
    for(let c=0;c<3;c++) {
      const surface=texture[a+c]+(texture[b+c]-texture[a+c])*blend;
      pixels[index+c]=(surface+(cloudColor[c]-surface)*cloud)*light+air[c]*rim*appearance.atmosphere;
    }
    pixels[index+3]=255;
  }
  entry.ctx.putImageData(image,0,0);
  return entry.art;
}

function moonPosition(planet,moon,time) {
  const angle=moon.longitude+time*TAU/moon.period*moon.direction;
  const axisX=Math.cos(angle)*moon.orbit;
  const axisY=Math.sin(angle)*moon.orbit*moon.inclination;
  const cos=Math.cos(moon.lean),sin=Math.sin(moon.lean);
  return {x:planet.x+axisX*cos-axisY*sin,y:planet.y+axisX*sin+axisY*cos,inFront:Math.sin(angle)>=0};
}
function drawPlanetoid(ctx,body,x,y) {
  const sprite=planetSprite(body,renderTime);
  const side=body.r*DISK_SIZE/DISK_RADIUS;
  ctx.imageSmoothingEnabled=false;
  ctx.drawImage(sprite,x-side/2,y-side/2,side,side);
}
function drawMoonOrbit(ctx,planet,moon) {
  ctx.beginPath();ctx.ellipse(planet.x,planet.y,moon.orbit,moon.orbit*moon.inclination,moon.lean,0,TAU);
  ctx.lineWidth=.85/view.zoom;ctx.strokeStyle='#9fb8d64a';ctx.stroke();
}
