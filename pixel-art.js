const FACILITY_ART = {
  watch:{color:'#8feeff',rows:[
    '......###......','.....#ooo#.....','..###oo+oo###..','.#o+o+o@o+o+o#.','.#o++oo@oo++o#.','##o+o**+**o+o##',
    '#o++*o###o*++o#','#@oo*o#@#o*oo@#','#o++*o###o*++o#','##o+o**+**o+o##','.#o++oo@oo++o#.',
    '.#o+o+o@o+o+o#.','..###oo+oo###..','.....#ooo#.....','......###......'
  ]},
  wall:{color:'#80effc',rows:[
    '#########','#ooooooo#','#o++*++o#','#o+@*@+o#','#o*****o#',
    '#o+@*@+o#','#o++*++o#','#ooooooo#','#########'
  ]},
  wallgate:{color:'#94f9cb',rows:[
    '#####...#####','#oo*#...#*oo#','#o@*#####*@o#','#o*@+++++@*o#',
    '#o@*#####*@o#','#oo*#...#*oo#','#####...#####'
  ]},
  laserTower:{color:'#ff4666',rows:[
    '.........##.........','........#@@#........','.......#o!!o#.......','..###..#o!!o#..###..',
    '..#@o###+**+###o@#..','..#o++oo####oo++o#..','..##+o##oooo##o+##..','...#o#oo+**+oo#o#...',
    '...#o#o+*!!*+o#o#...','..##o#o*!@@!*o#o##..','..##o#o*!@@!*o#o##..','...#o#o+*!!*+o#o#...',
    '...#o#oo+**+oo#o#...','..##+o##oooo##o+##..','..#o++oo####oo++o#..','..#@o###+**+###o@#..',
    '..###..#o!!o#..###..','.......#o!!o#.......','........#@@#........','.........##.........'
  ]},
  turret:{color:'#ffb16f',rows:[
    '.......#o##o#.......','.......#!##!#.......',
    '...##..#o##o#..##...','..#o+###@##@###+o#..',
    '.#o+o++oo++oo++o+o#.','.#+o+oo++++++oo+o+#.',
    '###+o+o######o+o+###','#o###o#oooooo#o###o#',
    '#@oooo#o+**+o#oooo@#','#@!!!!#o*!@*o#!!!!@#',
    '#@!!!!#o*@!*o#!!!!@#','#@oooo#o+**+o#oooo@#',
    '#o###o#oooooo#o###o#','###+o+o######o+o+###',
    '.#+o+oo++++++oo+o+#.','.#o+o++oo++oo++o+o#.',
    '..#o+###@##@###+o#..','...##..#o##o#..##...',
    '.......#!##!#.......','.......#o##o#.......'
  ]}
};
const STRUCTURE_MARKER_ART = {
  watch:['....o....','..ooooo..','.oo...oo.','.o..@..o.','oo.@@@.oo','.o..@..o.','.oo...oo.','..ooooo..','....o....'],
  wall:['ooooo','o@@@o','o@@@o','o@@@o','ooooo'],
  wallgate:['oo...oo','o@...@o','oo...oo','ooooooo','oo...oo','o@...@o','oo...oo'],
  anchor:['.....ooo.','...ooo...','..oo.....','.oo.@@...','.oo.@@...','..oo.....','...ooo...','.....ooo.'],
  spaceport:['..ooooo..','.o@@@@@o.','ooooooooo','o@ooooo@o','o@.....@o','o@.....@o','o@.....@o','oo.....oo','...ooo...'],
  base:['o...o...o','oo..o..oo','.ooooooo.','..oo@oo..','ooo@@@ooo','..oo@oo..','.ooooooo.','oo..o..oo','o...o...o'],
  post:['...ooo...','...o@o...','...o@o...','..oo@oo..','.o@@@@@o.','oo@o@o@oo','o@@o.o@@o','ooo...ooo','.........'],
  refinery:['.ooo.ooo.','.o@o.o@o.','.o@o.o@o.','.o@ooo@o.','oo@o@o@oo','oo@o@o@oo','.ooooooo.','...ooo...','...o@o...'],
  refinery_crystal:['....o....','...o@o...','...@@@...','..o@@@o..','.oo@@@oo.','.o@@@@@o.','..o@@@o..','...o@o...','....o....'],
  refinery_rare:['oo.....oo','o@o...o@o','.ooooooo.','..o@@@o..','..o@o@o..','..o@@@o..','.ooooooo.','o@o...o@o','oo.....oo'],
  bio:['...ooo...','..oo@oo..','..ooooo..','...ooo...','.oo.o.oo.','oo@ooo@oo','oo@o.o@oo','.oo...oo.','.........'],
  satellite:['....@....','...o@o...','....o....','oo..o..oo','o@oo@oo@o','oo..o..oo','....o....','...ooo...','.........'],
  market:['ooo...ooo','o@o...o@o','o.o...o.o','ooooooooo','..o@@@o..','ooooooooo','o.o...o.o','o@o...o@o','ooo...ooo'],
  shipyard:['....o....','...o@o...','...ooo...','oo.o@o.oo','o@ooooo@o','o..ooo..o','o..ooo..o','oo.ooo.oo','.oo.o.oo.'],
  hangar:['..ooooo..','.ooooooo.','ooooooooo','o..o.o..o','o..o.o..o','o..o.o..o','o..o.o..o','ooooooooo','.ooooooo.'],
  lab:['..o...@..','.oo..o...','oo.o.o...','ooo.o....','.ooooo...','..oo.....','...o.....','..ooo....','.ooooo...'],
  laserTower:['....@....','.o..o..o.','..ooooo..','..o@@@o..','.oo@@@oo.','..o@@@o..','..ooooo..','.o..o..o.','....@....'],
  turret:['.oo...oo.','.oo...oo.','.oo...oo.','.oo...oo.','..ooooo..','.oo@@@oo.','ooo@@@ooo','.ooooooo.','..ooooo..']
};
const structureMarkerCache=new Map();
function structureMarkerSprite(kind,color) {
  const key=kind+':'+color;
  if(structureMarkerCache.has(key)) return structureMarkerCache.get(key);
  const rows=STRUCTURE_MARKER_ART[kind];
  const sprite=canvas(11),ctx=sprite.getContext('2d');
  ctx.fillStyle='#091423';
  for(const [y,row] of rows.entries()) for(let x=0;x<row.length;x++) {
    if(row[x]!=='.') ctx.fillRect(x,y,3,3);
  }
  paintPixelRows(ctx,rows,{o:color,'@':STATION_LIGHTS[kind]?.[2]||'#e2f2fa'},1);
  structureMarkerCache.set(key,sprite);
  return sprite;
}

function paintApollo(ctx,civ) {
  const {hull:[dark,mid,light,edge],engine}=CIVS[civ];
  const ink='#060f20',navy='#123050',amber='#ffa93e';
  const white=civ===0?'#e4f6ff':edge;
  const cyan=civ===0?'#66e4ff':engine;
  function box(x,y,w,h,color) {
    ctx.fillStyle=color;
    ctx.fillRect(x+2,y+12,w,h);
  }
  function plate(x,y,w,h,cut,color) {
    for(let row=0;row<h;row++) {
      const inset=Math.max(0,cut-Math.min(row,h-1-row));
      box(x+inset,y+row,w-2*inset,1,color);
    }
  }
  function hull(x,y,w,h,cut) {
    [ink,dark,mid,light].forEach((color,i)=>plate(x+i,y+i,w-2*i,h-2*i,Math.max(0,cut-i),color));
    box(x+cut,y+2,w-2*cut,1,white);
    box(x+cut,y+h-4,w-2*cut,2,mid);
  }
  function windows(x,y,count) {
    for(let i=0;i<count;i++) {
      box(x+4*i,y,2,2,navy);
      box(x+4*i,y,1,1,white);
    }
  }
  hull(9,16,57,32,6);
  hull(7,25,68,14,4);
  for(const y of [11,37]) for(const x of [13,29,45]) {
    hull(x,y,17,16,3);
    box(x+4,y+4,9,7,dark);
    box(x+5,y+4,7,6,amber);
    box(x+5,y+4,7,1,'#ffebad');
    box(x+8,y+4,1,7,dark);
  }
  for(const y of [15,40]) {
    hull(2,y,13,9,3);
    box(6,y+3,5,3,dark);
    box(6,y+3,4,1,cyan);
    box(3,y+2,3,5,cyan);
    box(2,y+3,2,3,white);
    box(11,y+3,3,3,amber);
  }
  // Panoramic bridge and relief insignia.
  hull(60,15,22,34,6);
  plate(65,19,14,26,5,dark);
  plate(67,20,11,24,4,navy);
  for(let j=0;j<20;j++) box(74-Math.max(0,Math.abs(j-9.5)-5.5),22+j,2,1,cyan);
  box(69,31,9,2,dark);
  box(66,26,2,12,mid);
  windows(64,18,2);
  windows(64,44,2);
  box(8,29,50,6,navy);
  box(10,31,9,2,cyan);
  windows(22,31,8);
  box(53,28,9,9,navy);
  box(56,29,3,7,'#69ffc9');
  box(54,31,7,3,'#69ffc9');
}

function paintPixelRows(ctx,rows,palette,scale) {
  const y0=Math.floor((ctx.canvas.height-rows.length*scale)/2);
  for(const [y,row] of rows.entries()) {
    const x0=Math.floor((ctx.canvas.width-row.length*scale)/2);
    for(let x=0;x<row.length;x++) {
      const color=palette[row[x]];
      if(!color) continue;
      ctx.fillStyle=color;
      ctx.fillRect(x0+x*scale,y0+y*scale,scale,scale);
    }
  }
}
const CIV_BADGE_ART = [
  ['.....+.....','....+*+....','....+*+....','...+***+...','...+***+...','..+**.**+..','..+**.**+..','.+**...**+.','.+*+...+*+.','+*+.....+*+','++.......++'],
  ['+.........+','+*.......*+','.+*.....*+.','..+*...*+..','...+***+...','....***....','...+***+...','..+..*..+..','.+...*...+.','....+*+....','.....+.....'],
  ['.....+.....','...++*++...','.++..*..++.','+....*....+','+**..*..**+','+..*****..+','+.*..*..*.+','++.**.**.++','.++..*..++.','...++*++...','.....+.....'],
  ['+.........+','+*.......*+','+**..+..**+','.+**+*+**+.','..+*****+..','...+***+...','....+*+....','...+***+...','...+...+...'],
  ['...+++++...','..+*****+..','.+*.....*+.','+**.+++..*+','+*.++..+.*+','+*.+...+.*+','+*.+..++.*+','+*..+++..*+','.+*.....*+.','..+*****+..','...+++++...']
];
const RANDOM_BADGE_ART = ['......+....','......*....','..+...*..+.','..*..***...','...*******+','..+..***...','......*..+.','.+....*....','......+....'];
function paintCivilizationBadge(icon,id) {
  paintPixelRows(icon.getContext('2d'),CIV_BADGE_ART[id]||RANDOM_BADGE_ART,{
    '+':CIVS[id]?.theme||'#c8a6f5','*':'#faf3e8'
  },2);
}
const HUD_ICON_ART = {
  0:{rows:['.....####.','...##**+#.','..#*****+#','.#*****+o#','#*****+oo#','#o++++ooo#','.#oooooo#.','..######..'],
    palette:{'#':'#293e60','*':'#dfecfd','+':'#9bbde0',o:'#6487b5'}},
  2:{rows:['....#.....','...#*#....','..#**o#...','..#**o#...','.#***oo#..','.#*++oo#..','.#*++o+#..','..#+++#...','...###....'],
    palette:{'#':'#235062','*':'#d1ffff','+':'#78e8fa',o:'#3cacd1'}},
  3:{rows:['....#.....','...#*#.#..','..#*o##+#.','..#o+#++#.', '.#+++#+o##','#*#oooo+o#','#++o+++oo#','.#ooooo##.','..#####...'],
    palette:{'#':'#523257','*':'#fff0fc','+':'#f1aae6',o:'#a862b9'}},
  population:{rows:['.....*.....','....***....','...#***#...','...#+o+#...','....#.#....',
    '.*.......*.','***.....***','#*#.....#*#','#o#.....#o#','.+.......+.'],
    palette:{'#':'#a8784c','*':'#fce3b0','+':'#e6ae69',o:'#ffcf88'}}
};
for(const [key,{rows,palette}] of Object.entries(HUD_ICON_ART)) {
  const sprite=canvas(11);
  paintPixelRows(sprite.getContext('2d'),rows,palette,1);
  document.documentElement.style.setProperty('--hud-icon-'+key,'url('+sprite.toDataURL()+')');
}
function paintRoleSprite(ctx,art,civ,accent=art.color) {
  const [shadow,mid,light,edge]=CIVS[civ].hull;
  paintPixelRows(ctx,art.rows,{'#':shadow,'+':mid,o:light,'*':accent,'@':edge,'!':CIVS[civ].weapon},2);
}

function paintSatellite(ctx,civ,compact=false) {
  const {hull:[shadow,mid,light,edge],engine}=CIVS[civ];
  const outline='#111b2a';
  const fill=(color,x,y,w,h)=>{
    ctx.fillStyle=color;
    ctx.fillRect(x,y,w,h);
  };
  fill(shadow,15,30,34,4);
  for(const x of [2,9,16,41,48,55]) {
    fill(outline,x,25,7,14);
    fill('#3a5a7b',x+1,26,5,12);
    if(!compact) {
      fill('#7798ba',x+1,26,5,1);
      fill('#5c7c9b',x+3,27,1,11);
      for(const y of [29,32,35]) fill('#293f5c',x+1,y,5,1);
    }
  }
  fill(outline,25,15,14,34);
  fill(mid,26,16,12,32);
  fill(light,27,18,3,28);
  fill(outline,23,23,18,18);
  fill(mid,24,24,16,16);
  fill(light,26,26,12,12);
  fill(CIVS[civ].theme,24,24,2,16);
  fill(CIVS[civ].theme,38,24,2,16);
  fill(engine,30,29,4,6);
  if(compact) return;

  fill(edge,27,27,2,9);
  fill(shadow,35,27,2,9);
  for(const y of [19,44]) {
    fill(edge,27,y,10,1);
    fill(shadow,26,y+2,12,1);
  }
  fill(light,31,9,1,7);
  fill(engine,31,8,1,2);
  fill(light,32,48,1,5);
  for(const [x,y] of [[21,17],[42,15],[21,47],[42,48]]) {
    fill(shadow,Math.min(x,31),y,Math.abs(x-31)+1,2);
    for(let row=-3;row<=3;row++) {
      const half=Math.floor(Math.sqrt(16-row*row));
      fill(outline,x-half,y+row,2*half+1,1);
      fill(row<0?edge:light,x-half+1,y+row,2*half-1,1);
    }
    fill(shadow,x-1,y-1,3,3);
    fill(engine,x,y,1,1);
  }
}

// Sonda orbital · uma silhueta para todas as civilizações, com a pintura original da Voyager.
function paintScout(ctx,civ,compact=false) {
  const {hull,engine,theme}=CIVS[civ];
  const [ink,steel,silver,white,band,core,accent]=civ===0
    ? ['#0b1831','#486497','#a9bfde','#eef7ff','#008dc8','#57faff','#ffc663']
    : [...hull,hull[1],engine,theme];
  const rect=(color,x,y,w,h)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
  const disc=(color,r)=>{
    for(let y=-r;y<r;y++) {
      const w=Math.round(Math.sqrt(r*r-(y+.5)**2));
      rect(color,41-w,32+y,2*w,1);
    }
  };
  // Radial struts and the aft fork sit behind the ring.
  rect(ink,13,28,47,8);
  rect(steel,14,30,46,4);
  rect(silver,15,30,44,2);
  rect(ink,38,13,6,38);
  rect(steel,39,13,4,38);
  for(const side of [-1,1]) {
    for(let i=0;i<10;i++) {
      rect(ink,13+i,29+side*i,6,6);
      rect(steel,14+i,30+side*i,5,4);
    }
    const y=32+side*9;
    rect(ink,5,y-5,16,10);
    rect(steel,6,y-4,14,8);
    rect(silver,8,y-3,12,5);
    rect(white,9,y-3,10,2);
    rect(band,2,y-3,6,6);
    rect(core,1,y-2,5,4);
    rect(white,4,y-2,2,3);
  }
  for(let y=-22;y<22;y++) for(let x=-22;x<22;x++) {
    const d=Math.hypot(x+.5,y+.5);
    if(d>22||d<(compact?13:14)) continue;
    const seam=!compact&&Math.abs(Math.abs(x+.5)-Math.abs(y+.5))<1;
    const color=d>21||d<15?ink:seam||d<17?steel:
      y<0&&d>19||y>=0&&d<19?white:silver;
    rect(color,41+x,32+y,1,1);
  }
  for(const y of [13,51]) {
    rect(ink,35,y-2,12,5);
    rect(band,36,y-1,10,3);
    rect(core,37,y-1,8,2);
  }
  for(const x of [21,59]) {
    rect(ink,x-4,26,8,12);
    rect(steel,x-3,27,6,10);
    rect(silver,x-3,27,6,2);
    rect(accent,x-2,30,4,compact?4:2);
    if(!compact) rect(accent,x-2,33,4,1);
  }
  disc(ink,9);disc(steel,8);disc(silver,7);disc(ink,5);
  disc(band,compact?5:4);disc(core,3);
  rect(white,39,30,2,2);
  if(!compact) rect(accent,39,25,4,2);
}

// Hércules · coordenadas na grade de 64 px, com a proa à direita.
function paintTug(ctx,civ,compact) {
  const {hull:[dark,mid,light,edge],engine}=CIVS[civ];
  const ink='#0a1122',yellow='#ffc333';
  const box=(color,x,y,w,h)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
  function plate(color,x,y,w,h,cut=2) {
    for(let i=0;i<h;i++) {
      const inset=Math.max(0,cut-Math.min(i,h-1-i));
      box(color,x+inset,y+i,w-inset*2,1);
    }
  }
  plate(ink,3,18,41,28,5);
  plate(dark,5,19,38,26,4);
  plate(light,4,26,17,12);
  plate(mid,7,27,11,10);
  for(let i=0;i<2;i++) {
    ctx.save();
    if(i) {ctx.translate(0,64);ctx.scale(1,-1);}
    // Travessa e placas de segurança.
    plate(ink,17,9,27,19,4);
    plate(mid,18,10,25,17,3);
    plate(ink,28,8,17,19,4);
    plate(light,29,9,15,17,4);
    for(let y=0;y<11;y++) for(let x=0;x<12;x++) {
      if(x+y<2||x+y>19||x-y>7) continue;
      box((x+y)%6<3?yellow:ink,30+x,12+y,1,1);
    }
    // Carenagem do motor.
    plate(ink,3,7,22,19,4);
    plate(dark,4,8,20,17,3);
    plate(light,5,9,18,15,3);
    plate(mid,5,12,16,10,2);
    box(edge,8,10,13,2);
    box(dark,7,21,12,2);
    box(ink,2,11,4,12);
    box(mid,3,12,2,10);
    box(engine,1,13,2,8);
    if(!compact) {
      for(const x of [9,12,15,18]) box(ink,x,15,1,4);
      for(const x of [8,17]) box(dark,x,8,3,2);
      for(const y of [27,30]) box(ink,9,y,7,1);
    }
    // Garra, articulação e sapata magnética.
    plate(ink,41,11,21,12,4);
    plate(ink,39,15,10,14,2);
    plate(dark,40,16,8,12);
    plate(light,42,12,19,10,3);
    for(let k=0;k<6;k++) {
      box(light,41+k,19-k,5,7);
      box(edge,41+k,19-k,3,1);
    }
    box(edge,47,13,10,2);
    box(mid,48,20,10,2);
    if(!compact) for(const x of [49,51,53]) box(dark,x,16,1,3);
    plate(ink,56,17,7,10);
    plate(dark,57,18,5,8,1);
    box(engine,58,19,4,6);
    box('#ffffff',59,20,1,4);
    plate(ink,19,17,18,10,3);
    plate(light,20,18,16,8,2);
    box(edge,23,18,9,2);
    if(!compact) for(const x of [25,28,31]) box(dark,x,21,1,3);
    ctx.restore();
  }
  // Cabine blindada e projetor central.
  plate(ink,14,25,19,14,4);
  plate(light,15,26,17,12,3);
  box(edge,18,27,10,2);
  plate(ink,19,28,13,8,2);
  plate(engine,20,29,11,6,1);
  box('#f1ffff',21,30,4,1);
  box(dark,25,29,1,6);
  plate(ink,32,25,14,14,4);
  plate(light,33,26,12,12,4);
  plate(dark,34,27,10,10,3);
  plate(ink,35,28,8,8,2);
  plate(engine,36,29,6,6,2);
  box('#f4ffff',38,31,2,2);
}

function paintMerchant(ctx,civ,compact=false) {
  const {hull:[shadow,mid,light,edge],engine}=CIVS[civ];
  const outline='#131b27';
  const fill=(color,x,y,w,h)=>{
    ctx.fillStyle=color;
    ctx.fillRect(x,y,w,h);
  };

  // The cargo deck joins the engine block and the stepped bridge in one silhouette.
  fill(outline,4,22,52,20);
  fill(outline,8,17,43,30);
  fill(outline,12,14,32,36);
  fill(outline,47,19,12,26);
  fill(outline,58,25,4,14);
  fill(mid,10,19,40,26);
  fill(shadow,13,15,31,34);
  fill(light,13,16,31,1);
  fill(light,13,47,31,1);

  for(const y of [22,36]) {
    fill(shadow,4,y,12,7);
    fill(engine,4,y+1,4,5);
    fill(mid,8,y,8,7);
    fill(light,10,y+1,4,1);
  }
  fill(mid,45,21,13,22);
  fill(light,47,22,10,2);
  fill('#255467',53,27,8,10);
  fill('#9be7ee',57,28,3,8);

  const cargo=[['#a75946','#ec9a73'],['#967032','#ecc176'],['#457985','#8cc4cd']];
  for(const y of [19,35]) {
    for(const [index,[body,highlight]] of cargo.entries()) {
      const x=16+index*9;
      fill(body,x,y,8,10);
      fill(highlight,x,y,8,2);
      if(!compact) {
        for(const rib of [2,4,6]) fill(highlight,x+rib,y+3,1,5);
      }
    }
  }
  fill(mid,15,30,29,4);
  if(compact) return;

  fill(edge,16,31,26,1);
  for(const x of [18,27,36]) {
    fill('#eeb972',x,17,3,1);
    fill('#eeb972',x,46,3,1);
  }
  fill(shadow,48,26,3,12);
  fill(edge,48,28,1,7);
  fill(light,57,24,1,2);
  fill(light,57,38,1,2);
}

function paintWorker(ctx,civ,fleetColor,compact=false) {
  const {hull:[shadow,mid,light,edge],engine}=CIVS[civ];
  const accent=fleetColor??CIVS[civ].theme;
  const outline='#111a25',metal='#263446';
  const fill=(color,x,y,w,h)=>{
    ctx.fillStyle=color;
    ctx.fillRect(x,y,w,h);
  };
  if(compact) {
    fill(outline,8,22,44,20);
    fill(mid,10,25,38,14);
    fill('#69b6cc',40,28,8,8);
    for(const y of [14,41]) {
      fill(outline,6,y,54,10);
      fill(light,9,y+2,44,6);
      fill(accent,53,y+1,5,8);
    }
    return;
  }
  for(const y of [13,30,47]) {
    fill(outline,4,y-3,19,10);
    fill(shadow,5,y-2,17,8);
    for(const x of [8,11,14]) fill(x===8?engine:mid,x,y-1,2,6);
    fill(metal,6,y,2,4);
    fill(light,17,y-1,4,5);
  }
  for(const y of [14,42]) {
    // Work booms and clamp faces.
    fill(outline,14,y-3,44,13);
    fill(mid,16,y-2,39,11);
    fill(light,17,y-1,37,1);
    fill(shadow,16,y-6,9,4);
    fill(mid,17,y-5,7,4);
    fill(light,18,y-5,5,1);
    fill(shadow,19,y+7,5,4);
    fill(metal,24,y+1,18,6);
    fill(mid,25,y+2,16,4);
    fill(shadow,43,y,9,8);
    fill('#edc069',45,y+2,5,4);
    fill(outline,55,y-3,6,14);
    fill(accent,57,y-2,3,12);
    fill(light,57,y-2,2,1);
  }
  // Central cockpit and machinery, facing the same way as the other ships.
  fill(outline,12,23,33,18);
  fill(outline,43,26,8,12);
  fill(mid,14,24,30,16);
  fill(light,17,25,25,2);
  fill(shadow,19,27,13,11);
  fill(mid,20,28,11,9);

  fill(light,34,26,10,12);
  fill(mid,44,28,5,8);
  fill('#23475c',39,27,7,10);
  fill('#69b6cc',40,28,5,3);
  fill('#478ca9',40,32,5,4);
  fill(edge,41,31,6,1);
  fill(accent,32,25,2,14);
  for(const y of [22,38]) {
    fill(outline,14,y,8,4);
    fill(edge,16,y+1,5,1);
    fill(light,20,y-2,2,3);
    fill(engine,49,y-1,2,2);
  }
  fill(shadow,34,8,2,5);
  fill(light,32,6,5,2);
  fill(edge,33,6,2,1);
}

// Each row ends at the center of the station. Mirror the decks and launch bays.
const DEFENSE_YARD_ART = [
  {accent:'#80eaff',rows:[
    '*','o','+','##o','#o@@*','#o***@','#o++o+','##o##o',
    '##*...#o++o','#o++o##o@o+','#o+o*oooo++','#o--o##o+o+','#*---o#o@@o',
    '#o---o#o**@','#o-s-o#o+++','#o-s-o#o+o+','#*---o##o+o','#o---o.#o@+',
    '#o***o.#ooo','#ooooo..###','#####....##'
  ]},
  {accent:'#ff856d',rows:[
    'o','*','##o','#o+*','#o**+','##o+o','#........#oo+','#o.......#o@@',
    '#*#.....#o+++','#o+#...#o**o+','#o++###o##o+o','#o+*oo+o#+o@o','#o-s-o#o@o*+o',
    '#*---o#o**o++','.#---o##o+o+o','.#---o..#oo@o','..#*-o...#o+o','...#oo...#o+o',
    '....##....#*o','...........#o'
  ]},
  {accent:'#8cfd85',rows:[
    '*','##+','#o**','#o**','#o++','####o', '##*....#o+o+', '#o+#####o@@*',
    '#o+o+o###o+o','#*o---o#o*+o','#o+---o#o++o','#o+--so#o@o@','#*o---o#o+o+',
    '#o+---o#o+**','#o+---o#o***','#*o---o#o++o','#oooooo#o@o+','#o+o+o#o***+',
    '##*###.#o+o+', '.......#####'
  ]},
  {accent:'#a5f9b1',rows:[
    '*','#o','#o+','#o@*','#o**@','#o++o','##o#o','...#o+o',
    '#*......#o++o','#o##...#o@@+o','#o++###o+*o+o','.#*o++o###o+o','..#o---o#o*o+',
    '...#o--o#o@@o','....#o-o#o+*o','.....#*o#o+oo','......#o#oo+o','.......#o+o#o',
    '.........#o+o','..........#*o','...........#o'
  ]},
  {accent:'#ffca75',rows:[
    '*','o','###o','#o@*','#o**@','#o++@','##o+o','###....#o+o',
    '#ooo...#o@@*','#o+oo##o++o+','#*+*o+ooooo+','#o---o##o+o+','#o---o#o@o*o',
    '#*---o#o*+*+','#o---o#o++o+','#o-s-o#o+ooo','.#*--o#o+o+o','..#ooo#o@@*o',
    '...#oooo+++o','....#o+o*+o+','.....##ooooo','.......#####'
  ]}
];
function paintDefenseYard(ctx,civ,fleetColor) {
  const {accent,rows}=DEFENSE_YARD_ART[civ];
  const [shadow,mid,light,edge]=CIVS[civ].hull;
  const width=Math.max(...rows.map(row=>row.length));
  const mirrored=rows.map(row=>row.padStart(width,'.')+[...row.slice(0,-1)].reverse().join('').padEnd(width-1,'.'));
  paintPixelRows(ctx,mirrored,{'#':'#131c28','-':'#0a1421',s:shadow,'+':mid,o:light,'@':edge,'*':fleetColor??accent},2);
}

const FERENGI_WARSHIPS = {
  frigate:{wing:5,wingStart:7,wingTip:15,nose:19,rails:1},
  tactical:{wing:7,wingStart:6,wingTip:18,nose:17,rails:2},
  cruiser:{wing:8,wingStart:4,wingTip:17,nose:20,rails:2},
  heavy:{wing:9,wingStart:3,wingTip:16,nose:18,rails:3},
  flagship:{wing:9,wingStart:3,wingTip:20,nose:18,rails:3}
};
function paintFerengiShip(ctx,kind,fleetColor) {
  const {wing,wingStart,wingTip,nose,rails}=FERENGI_WARSHIPS[kind];
  const {hull,engine}=CIVS[FERENGI], [shadow,mid,light,edge]=hull;
  const pixel=canvas(20),art=pixel.getContext('2d');
  const panel=(x,y,w,h,color)=>{art.fillStyle=color;art.fillRect(x,y,w,h);};
  function shell(points,color) {
    art.fillStyle=color;art.beginPath();
    for(const [x,y] of points) art.lineTo(x,y);
    art.closePath();art.fill();
  }
  for(const side of [-1,1]) {
    const y=distance=>10+side*distance;
    shell([[1,y(2)],[wingStart,y(wing-1)],[wingStart+3,y(wing)],[wingTip,y(wing)],
      [wingTip-2,y(wing-2)],[9,y(wing-3)],[7,y(2)]],shadow);
    shell([[3,y(2)],[wingStart+1,y(wing-2)],[wingStart+4,y(wing-1)],[wingTip-1,y(wing-1)],
      [wingTip-3,y(wing-2)],[9,y(wing-4)],[7,y(2)]],mid);
    const railY=Math.min(y(wing-2),y(wing-1));
    panel(wingTip-4,railY,3,1,edge);
    for(let i=0;i<rails;i++) panel(wingStart+2+i,railY+(side>0?-1:1),1,1,light);
    panel(3,Math.min(y(2),y(3)),2,1,engine);
  }
  shell([[1,8],[6,6],[nose-5,6],[nose,9],[nose,11],[nose-5,14],[6,14],[1,12]],shadow);
  shell([[3,8],[7,7],[nose-6,7],[nose-1,9],[nose-1,11],[nose-6,13],[7,13],[3,12]],mid);
  panel(5,8,nose-9,1,light);panel(5,11,nose-9,1,light);
  panel(nose-5,9,3,2,'#98d7ce');panel(nose-4,9,1,1,'#d5f0df');
  panel(1,9,2,2,engine);
  ctx.imageSmoothingEnabled=false;
  ctx.drawImage(pixel,0,0,40,40);
}

const COMMAND_ART = {
  hammer:[
    '..oooooooo..',
    '.o********o.',
    '.o*******oo.',
    '..oooooooo..',
    '.....o*o....',
    '.....o*o....',
    '.....o*o....',
    '.....o*o....',
    '....oo*o....',
    '....oo*o....',
    '....oooo....'
  ],
  move:['......o...','......oo..','.ooooooo*.','.*******oo','.ooooooo*.','......oo..','......o...'],
  paint:['.......oo.','......oo..','.....oo...','..oooo....','.o***o....','.o***o....','.oooo.....','..*****...','..*******.' ],
  stop:['.******.','********','**oooo**','**oooo**','**oooo**','**oooo**','********','.******.'],
  attack:['.......oo','......oo.','.....oo..','..o.oo...','..ooo....','...oo....','..o..o...','.o....o..'],
  missile:['......***.','.....oo**.','....ooo*..','..ooooo...','.o.ooo....','..ooo.....','.*.o......','*.........'],
  'formation-line':['.....**.....','....****....','............','.oo.oo.oo.oo','.oo.oo.oo.oo','............','.oo.oo.oo.oo','.oo.oo.oo.oo'],
  'formation-box':['.....**.....','....****....','............','oo...oo...oo','oo...oo...oo','............','oo........oo','oo........oo','............','oo...oo...oo','oo...oo...oo'],
  'formation-staggered':['.....**.....','....****....','............','.oo..oo..oo.','.oo..oo..oo.','............','...oo..oo...','...oo..oo...','............','.oo..oo..oo.','.oo..oo..oo.'],
  'formation-flank':['.....**.....','....****....','............','.oo......oo.','.oo......oo.','............','...oo..oo...','...oo..oo...','............','.oo......oo.','.oo......oo.'],
  'formation-wedge':['.....**.....','....****....','............','.....oo.....','.....oo.....','............','...oo..oo...','...oo..oo...','............','.oo......oo.','.oo......oo.'],
  'formation-column':['.....**.....','....****....','............','.....oo.....','.....oo.....','............','.....oo.....','.....oo.....','............','.....oo.....','.....oo.....'],
  hold:['.oooooo.','oo****oo','o******o','o**oo**o','.o*oo*o.','..o**o..','...oo...'],
  warp:['o........','oo.**....','.oo.**...','..oo.**..','...oo.**.','....oo.**','....o...*'],
  explore:['...****...','..*....*..','.*...o..*.','*...o....*','*..oo.*..*','.*......*.','..*....*..','...****...'],
  scan:['..o....o..','.oo....oo.','oo..**..oo','o..****..o','o..****..o','oo..**..oo','.oo....oo.','..o....o..'],
  build:['.oooo.....','oooooo....','..oo......','...oo.***.','....oo*.*.','.....o***.','..*******.', '..*******.' ],
  unload:['....oo....','....oo....','..o.oo.o..','...oooo...','....oo....','.o......o.','.oooooooo.'],
  repair:['....o..o..','....o..o..','....oooo..','.....oo...','....oo....','...oo.....','..oo......','...o......'],
  repairShip:['..o...*...','..oo..*...','..o..***..','..oo..*...','..oooo*o..','...oooooo.','..oooooo..','..o.......'],
  trade:['......o...','.oooooooo.','......o...','..........','...*......','.********.','...*......'],
  cloak:['.o......o.','..o....o..','...o**o...','...****...','...o**o...','..o....o..','.o......o.'],
  assimilate:['..o....o..','...o..o...','..******..','..*oooo*..','..*o**o*..','..*oooo*..','..******..'],
  intel:['..oooooo..','.oo****oo.','oo*oooo*oo','o****o***o','oo*oooo*oo','.oo****oo.','..oooooo..'],
  rally:['..o.......','..oooooo..','..o****oo.','..o******o','..oooooooo','..o.......','..o.......'],
  research:['...oooo...','....oo....','....oo....','...o**o...','..o****o..','.o**oo**o.','.oooooooo.'],
  cancel:['..........','.oo....oo.','..oo..oo..','...oooo...','...oooo...','..oo..oo..','.oo....oo.'],
  redirect:['.***......','.o....oo..','.o...ooo..','.o..oooo..','.oooo.oo..','......oo..'],
  back:['...o......','..oo......','.oo*******','oo********','.oo*******','..oo......','...o......'],
  mine:['...oo...','..oooo..','.oo**oo.','oo****oo','.oo**oo.','..oooo..','...oo...']
};

const PLANET_SIGNAL_ART = {
  group:['.o.......','.o*****..','.o******.','.o**ooo..','.o*****..','.o.......','.o.......','ooo......'],
  defend:['.ooooooo.','o*******o','o**ooo**o','o**ooo**o','.o**o**o.','.o*****o.','..o***o..','...ooo...','....o....'],
  attack:['.......oo','......o*o','.....o*o.','....o*o..','.o.o*o...','..o*o....','..oo.o...','.oo.o....','oo.......']
};
const planetSignalSprites=new Map();
function planetSignalSprite(kind) {
  if(!planetSignalSprites.has(kind)) {
    const sprite=canvas(20);
    paintPixelRows(sprite.getContext('2d'),PLANET_SIGNAL_ART[kind],{o:PLANET_SIGNALS[kind].color,'*':'#f5f8ff'},2);
    planetSignalSprites.set(kind,sprite);
  }
  return planetSignalSprites.get(kind);
}

const RESEARCH_ICON_ART = {
  eye:['............','....oooo....','..oo....oo..','.o...**...o.','o...****...o','o...****...o','.o...**...o.','..oo....oo..','....oooo....','............'],
  watch:['.....oo.....','...oo..oo...','..o......o..','.o...oo...o.','o...o**o...o','o...o**o...o','.o...oo...o.','..o......o..','...oo..oo...','.....oo.....'],
  advance:['.....**.....','....****....','...**oo**...','..**o..o**..','.oo......oo.','.....**.....','....****....','...**oo**...','..**o..o**..','.oo......oo.'],
  mining:['..ooooo.....','.oo***ooo...','oo...oo**o..','.....oo..oo.','....oo....o.','...oo.......','..oo........','.oo.........','.o..........'],
  cargo:['....oooo....','..oo****oo..','.oo***o**oo.','.o**o***o*o.','.oooo**oooo.','.o..oooo..o.','.o...oo...o.','.o...oo...o.','..oo.oo.oo..','....oooo....'],
  warehouse:['....oooo....','..oo****oo..','.oo******oo.','.o........o.','.o.oo..oo.o.','.o.**..**.o.','.oooooooooo.','.o.oo..oo.o.','.o.**..**.o.','.oooooooooo.'],
  engine:['......oooo..','.....oo**oo.','...ooo****o.','.***.o....o.','.....o....o.','***..o....o.','.....o....o.','.***.o....o.','...ooo****o.','.....oo**oo.','......oooo..'],
  warp:['..oo........','..ooo..**...','....oo.***..','.....oo..**.','......oo..**','......oo..**','.....oo..**.','....oo.***..','..ooo..**...','..oo........'],
  sensor:['....oooo....','..oo....oo..','.o..o.....o.','.o...o....o.','o.....o....o','o.....*....o','o..*.......o','.o........o.','.o......*.o.','..oo....oo..','....oooo....'],
  scan:['.ooo....ooo.','.o........o.','.o..oooo..o.','...o....o...','...o.**.o...','.**********.','...o.**.o...','...o....o...','.o..oooo..o.','.o........o.','.ooo....ooo.'],
  armor:['..oooooooo..','.oo******oo.','.o**oo**o*o.','.o**oo**o*o.','.o**oo**o*o.','.o**oo**o*o.','..o**oo**o..','...o****o...','....o**o....','.....oo.....'],
  shield:['..oooooooo..','.oo......oo.','.o...**...o.','.o...**...o.','.o.******.o.','.o.******.o.','..o..**..o..','...o.**.o...','....o..o....','.....oo.....'],
  factory:['..oo........','..oo........','..oo...oo...','..oo..ooo...','..oo.o*oo.o.','.ooo**ooo*o.','.o********o.','.o.oo.oo..o.','.o.oo.oo..o.','.oooooooooo.'],
  refining:['.oooooooooo.','..o**oo**o..','...o*oo*o...','....o**o....','.....oo.....','.....oo.....','............','.....**.....','....****....','.....**.....'],
  contract:['.oooooooooo.','.o********o.','.o........o.','.o.oooooo.o.','.o........o.','.o.oooo...o.','.o......**o.','.o.....****.','.oooooo****.','.......o**o.','.......o..o.'],
  exchange:['.....**.....','....****....','...**..**...','..**....**..','.**********.','.....oo.....','..o..oo..o..','..o..oo..o..','..o..oo..o..','.oooooooooo.','************'],
  trade:['........*...','........**..','.**********.','.*********..','........*...','............','...o........','..ooooooooo.','.oooooooooo.','..oo........','...o........'],
  orbit:['........o...','......oo*o..','....oo..oo..','...o.***.o..','..o.****.o..','..o.****.o..','..o.***.o...','..oo..oo....','...ooo......'],
  biology:['........oo..','......oo*o..','.....o***o..','.....o**o...','..oo.o*o....','.o**oo*.....','.o***oo.....','..ooo.o.....','......o.....','....ooooo...'],
  satellite:['.oo.........','.o*o.....*..','..o*o....**.','..o**o..*...','...o**o*....','....oo**o...','.....o..oo..','....o....o..','...ooooooo..'],
  tractor:['..ooo..ooo..','.oo*oooo*oo.','.o..oooo..o.','...o....o...','...*....*...','..*......*..','..*......*..','.*........*.','.....oo.....','....o**o....','.....oo.....'],
  reverse:['....oooo....','..ooo.ooo...','.oo.....oo..','.o..****.o..','....*..*.oo.','....*..*ooo.','.ooo****.o..','..oo.....o..','...oo..oo...','....oooo....'],
  weapons:['........**..','.......**...','......***...','.....oo*....','....ooo.....','...ooo......','..ooo.......','.ooo........','.oo.........','...oo.......'],
  targeting:['.....oo.....','...oooooo...','..oo.oo.oo..','.oo......oo.','.o....*...o.','ooo..***.ooo','ooo...*..ooo','.o........o.','.oo......oo.','..oo.oo.oo..','...oooooo...','.....oo.....'],
  cloak:['........*...','.......*....','..oooo*ooo..','.o...*....o.','o...*......o','o..*......oo','.o*...ooooo.','.*ooooo.....','*...........']
};

// Each effect has one silhouette. Related upgrades use successive palette entries.
const RESEARCH_ICON_FAMILIES = {
  eye:['galactic_vision'],
  mining:['mining','deep_mining'],
  cargo:['cargo','bulk_cargo'],
  engine:['engine','fleet_maneuvers'],
  sensor:['sensor'],
  targeting:['targeting'],
  watch:WATCH_VISION_UPGRADES.map(([key])=>key),
  warp:['warp','tug_warp','warp_network','combat_warp'],
  shield:['fortification','fortification_2','shields'],
  factory:['civilian_assembly','civilian_assembly_2','industry','production_line','mobilize','satellite_assembly'],
  refining:['refining_calibration','refining_automation','refining_high_throughput'],
  warehouse:['warehouse_expansion','warehouse_modules','warehouse_complex'],
  trade:['trade_logistics','trade'],
  exchange:['market_clearance','market_integration'],
  contract:['trade_contracts'],
  cloak:['cloak'],
  weapons:['weapons','fire_control','defense_grid','dual_beam'],
  armor:['armor','adapt','satellite_armor'],
  rally:['conquest'],
  assimilate:['assimilate'],
  intel:['intel'],
  biology:['biology','biosynthesis'],
  satellite:['satellite_collectors'],
  tractor:['tractor_range_3','tractor_range_4'],
  reverse:['reverse_engineering_1','reverse_engineering_2','reverse_engineering_4'],
  orbit:['planetary_patrol','orbital_logistics','watch_orbit','watch_orbit_3'],
  missile:['guided_missiles'],
  scan:['scan_calibration','scan_automation','stellar_mapping','deep_space_survey']
};
const RESEARCH_ICON_PALETTES = [
  {o:'#65bedf','*':'#baf3ff'},
  {o:'#7dd4a2','*':'#d2ffd6'},
  {o:'#df9d57','*':'#ffdf9a'},
  {o:'#b89ae8','*':'#f0d8ff'}
];
const researchIconStyles = new Map(Object.entries(RESEARCH_ICON_FAMILIES).flatMap(([shape,keys])=>
  keys.map((key,index)=>[key,{shape,palette:index%RESEARCH_ICON_PALETTES.length}])));

function researchIcon(key,stage) {
  const {shape,palette}=key==='age'?{shape:'advance',palette:Math.max(0,(stage??2)-2)}:
    researchIconStyles.get(key)??{shape:'research',palette:0};
  return '<canvas class="research-icon" width="32" height="32" data-research-icon="'+shape+
    '" data-research-palette="'+palette+'" aria-hidden="true"></canvas>';
}
function drawResearchIcon(icon) {
  const shape=icon.dataset.researchIcon;
  const rows=RESEARCH_ICON_ART[shape]??COMMAND_ART[shape];
  paintPixelRows(icon.getContext('2d'),rows,RESEARCH_ICON_PALETTES[Number(icon.dataset.researchPalette)],2);
}

function drawCommandIcon(icon,civ) {
  const ctx=icon.getContext('2d');
  ctx.imageSmoothingEnabled=false;
  const [category,key]=icon.dataset.commandIcon.split(':');
  if(category==='planetSignal') {
    ctx.drawImage(planetSignalSprite(key),3,3,22,22);
    return;
  }
  if(category==='build'||category==='train') {
    const sprite=shipSprite(civ,key,category==='build');
    if(category==='build'&&(hasStationArt(key)||key==='turret'||key==='laserTower')) {
      ctx.drawImage(sprite,1,1,26,26);
    } else {
      ctx.drawImage(sprite,-2,-2,32,32);
    }
    return;
  }
  const mineral=category==='mine'?HUD_ICON_ART[key]:null;
  if(mineral) {
    paintPixelRows(ctx,mineral.rows,mineral.palette,2);
    return;
  }
  const rows=COMMAND_ART[category];
  if(rows) paintPixelRows(ctx,rows,{o:key===undefined?'#a5bfd8':RES[Number(key)].color,
    '*':key===undefined?'#79e4dd':RES[Number(key)].color},2);
}

const meteorSprites=new WeakMap();
function meteorSprite(meteor) {
  if(meteorSprites.has(meteor)) return meteorSprites.get(meteor);
  const art=canvas(44),ctx=art.getContext('2d');
  const image=ctx.createImageData(art.width,art.height);
  const random=seeded(meteor.seed);
  const edges=range(16,()=>.78+random()*.24);
  const stretch=.80+random()*.16;
  const palette=choose(random,[
    ['#221d28','#46383e','#78554c','#a47257','#dca175','#f7c29d'],
    ['#281e2e','#4d3d51','#6c5660','#a27871','#caa094','#f6c39e'],
    ['#232231','#40434c','#665a5f','#956f60','#c59573','#edb697']
  ]).map(rgb);
  const craters=range(5,()=>({x:(random()-.5)*1.15,y:(random()-.5),r:.08+random()*.22}));
  for(let y=0;y<art.height;y++) for(let x=0;x<art.width;x++) {
    const u=(x-21.5)/20.5,v=(y-21.5)/(20.5*stretch);
    const scale=Math.hypot(u,v);
    const sector=fract(Math.atan2(v,u)/TAU+1)*edges.length;
    const edge=edges[Math.floor(sector)]*(1-fract(sector))+edges[(Math.floor(sector)+1)%edges.length]*fract(sector);
    if(scale>edge) continue;
    const light=.54+u*.30-v*.25;
    const relief=noise(u*6.1,v*6.1,meteor.seed)*.63+cellNoise(x,y,meteor.seed)*.37;
    let shade=light+(relief-.51)*.63;
    for(const crater of craters) {
      const d=Math.hypot(u-crater.x,v-crater.y);
      if(d<crater.r) shade+=d<crater.r*.70?-.23:.10;
    }
    if(edge-scale<.075&&u>.45) shade+=.15;
    const index=(y*art.width+x)*4;
    const color=palette[clamp(Math.floor(shade*palette.length),0,palette.length-1)];
    image.data.set([...color,255],index);
  }
  ctx.putImageData(image,0,0);
  meteorSprites.set(meteor,art);
  return art;
}

// Hull contours use a normalized grid. The plan for each civilization sets the
// silhouette, while the equipment inside each deck identifies the facility.
const STATION_HULLS = {
  round:[[-1,-4],[1,-4],[2.8,-3],[4,-1],[4,1],[2.8,3],[1,4],[-1,4],[-2.8,3],[-4,1],[-4,-1],[-2.8,-3]],
  ring:[[-2,-4],[2,-4],[4,-2],[4,2],[2,4],[-2,4],[-4,2],[-4,-2]],
  block:[[-4,-4],[3,-4],[4,-3],[4,4],[-3,4],[-4,3]],
  keel:[[0,-4],[2,-3],[4,0],[3,3],[1,4],[-1,4],[-3,3],[-4,0],[-2,-3]],
  wing:[[-4,-4],[-2,-4],[1,-2],[4,-1],[4,2],[2,2],[-2,4],[-4,4],[-3,1],[-3,-1]],
  swept:[[-4,-1],[-1,-2],[2,-4],[4,-4],[3,-1],[3,1],[4,4],[2,4],[-1,2],[-4,2]],
  bar:[[-3,-4],[3,-4],[4,-2],[4,2],[3,4],[-3,4],[-4,2],[-4,-2]]
};

const STATION_LIGHTS = {
  lab:['#173a68','#4c89ce','#b4eaff'],
  bio:['#19473f','#3e9365','#bcf998'],
  market:['#603a25','#bf7839','#ffe2a1'],
  post:['#56361e','#b57832','#ffce83'],
  refinery:['#243b59','#658db4',RES[0].color],
  refinery_crystal:['#114957','#359aa7',RES[2].color],
  refinery_rare:['#472a5d','#a465ba',RES[3].color]
};

const STATION_EQUIPMENT = {
  dish:['..@..','..o..','aoooa','a@@@a','.aaa.'],
  sensors:['o.o.o','a@a@a','a@a@a','o.o.o'],
  garden:['.ooo.','oao@o','oaoao','o@oao','.ooo.'],
  cells:['oo.oo','o@.o@','aa.aa','oo.oo'],
  dock:['@...@','a.o.a','a.o.a','a...a','o@@@o'],
  freight:['ao.oa','a@.oa','ao.@a','ao.oa'],
  core:['.ooo.','oa@ao','o@@@o','oa@ao','.ooo.'],
  beacon:['.@.','oao','.o.'],
  ore:['aa.aa','a@.a@','oo.oo','a@.a@','aa.aa'],
  intake:['oo...oo','aao.oaa','.o@.@o.','..@.@..','...o...','..ooo..'],
  furnace:['.ooo.','oaoao','oa@ao','oaoao','oa@ao','oaoao','.ooo.'],
  separator:['.aaa.','ao.oa','a.@.a','ao.oa','.aaa.']
};
// Decks are [center X, center Y, width, height, hull, equipment].
const STATION_ART = {
  lab:[
    {rails:[[[6,6],[14,14],[24,24]],[[7,24],[16,16],[26,8]]],
      decks:[[7,24,7,7,'block','beacon'],[26,8,9,7,'bar','sensors'],[24,24,10,11,'ring','dish'],
        [16,15,13,11,'bar','sensors'],[8,8,13,14,'ring','dish']]},
    {rails:[[[5,15],[16,18],[27,15]],[[16,6],[16,25]]],
      decks:[[5,15,8,16,'wing','sensors'],[27,15,8,16,'swept','sensors'],[16,24,13,10,'block','cells'],
        [16,13,15,21,'keel','dish']]},
    {rails:[[[8,7],[23,7],[23,25],[8,25],[8,7]],[[8,25],[23,7]]],
      decks:[[9,8,13,11,'block','sensors'],[24,7,10,9,'block','beacon'],[8,25,10,10,'block','cells'],
        [13,16,11,12,'block','sensors'],[22,21,16,15,'block','dish']]},
    {rails:[[[5,22],[16,13],[27,22]],[[16,5],[16,25]]],
      decks:[[6,22,10,10,'swept','sensors'],[26,22,10,10,'wing','sensors'],[16,24,10,11,'keel','beacon'],
        [16,10,16,18,'keel','dish']]},
    {rails:[[[6,18],[10,25],[21,26],[27,20],[27,9]],[[8,10],[22,23]]],
      decks:[[6,18,8,9,'ring','beacon'],[11,26,10,8,'bar','sensors'],[25,9,10,10,'ring','cells'],
        [24,22,12,14,'ring','core'],[12,11,18,19,'ring','dish']]}
  ],
  bio:[
    {rails:[[[7,21],[16,9],[25,21],[7,21]],[[16,21],[16,27]]],
      decks:[[16,26,10,7,'bar','beacon'],[7,21,12,13,'ring','garden'],[25,21,12,13,'ring','garden'],
        [16,10,15,15,'ring','garden']]},
    {rails:[[[6,10],[8,21],[16,25],[24,21],[26,10]],[[6,10],[16,15],[26,10]]],
      decks:[[16,23,15,11,'keel','garden'],[7,13,11,17,'wing','garden'],[25,13,11,17,'swept','garden'],
        [16,12,8,8,'keel','beacon']]},
    {rails:[[[8,7],[23,7],[23,24],[8,24],[8,7]],[[8,7],[23,24]]],
      decks:[[8,8,13,13,'block','cells'],[23,8,12,10,'block','garden'],[9,24,13,10,'block','garden'],
        [23,22,16,17,'block','cells']]},
    {rails:[[[4,17],[9,10],[16,9],[23,10],[28,17]],[[6,19],[16,25],[26,19]]],
      decks:[[7,14,11,15,'swept','garden'],[25,14,11,15,'wing','garden'],[16,23,15,14,'keel','garden'],
        [16,9,8,9,'keel','beacon']]},
    {rails:[[[8,10],[24,22]],[[24,10],[8,22]]],
      decks:[[8,10,13,13,'ring','garden'],[24,10,13,13,'ring','garden'],[8,22,13,13,'ring','garden'],
        [24,22,13,13,'ring','garden'],[16,16,8,8,'ring','beacon']]}
  ],
  market:[
    {rails:[[[5,8],[5,24],[27,24],[27,8],[5,8]],[[5,16],[27,16]]],
      decks:[[6,8,9,10,'bar','dock'],[26,8,9,10,'bar','dock'],[6,24,9,10,'bar','dock'],[26,24,9,10,'bar','dock'],
        [16,16,22,10,'bar','freight']]},
    {rails:[[[6,8],[16,12],[26,8]],[[6,24],[16,20],[26,24]],[[6,16],[26,16]]],
      decks:[[16,8,10,9,'keel','sensors'],[16,24,10,9,'keel','freight'],
        [16,16,15,9,'block','freight'],[7,16,12,24,'wing','dock'],[25,16,12,24,'swept','dock']]},
    {rails:[[[7,7],[24,7],[24,24],[7,24],[7,7]],[[7,15],[24,15]]],
      decks:[[10,7,18,9,'block','freight'],[24,8,12,13,'block','dock'],[8,23,13,13,'block','dock'],
        [23,25,15,9,'block','freight'],[8,15,10,10,'block','beacon']]},
    {rails:[[[5,22],[11,22],[21,10],[27,10]],[[7,9],[25,24]]],
      decks:[[6,22,11,16,'swept','dock'],[26,10,11,16,'wing','dock'],[7,8,9,10,'keel','freight'],
        [25,25,10,9,'keel','freight'],[16,16,15,16,'keel','freight']]},
    {rails:[[[4,16],[8,7],[16,4],[24,7],[28,16],[24,25],[16,28],[8,25],[4,16]],[[4,16],[28,16]]],
      decks:[[7,11,9,11,'ring','dock'],[25,11,9,11,'ring','dock'],[8,24,10,9,'ring','freight'],
        [24,24,10,9,'ring','freight'],[16,6,11,8,'ring','freight'],[16,17,17,15,'ring','freight']]}
  ]
};

// Socket centers in the same 32-unit coordinate system as industrialPort.
const INDUSTRIAL_ART = Object.fromEntries(['post',...MINERAL_REFINERIES].map(kind=>
  [kind,{ports:[[16,29],[30,22],[2,22]]}]));

function paintIndustrial(ctx,civ,kind) {
  const [dark,mid,light,edge]=CIVS[civ].hull;
  const ink='#091323',gold='#ffb426',led=CIVS[civ].engine;
  const metal=[edge,light,mid,dark,ink];
  function shade(x,y,w,h,colors) {
    const g=ctx.createLinearGradient(x,y,x+w,y+h);
    colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
    return g;
  }
  function box(x,y,w,h,color,r=1) {
    ctx.fillStyle=color;
    ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();
  }
  function oval(x,y,w,h,color) {
    ctx.fillStyle=color;
    ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,Math.PI*2);ctx.fill();
  }
  function panel(x,y,w,h,r) {
    box(x-1,y-1,w+2,h+2,ink,r);
    box(x,y,w,h,shade(x,y,w,0,[mid,edge,light,mid,dark]),r);
    box(x+1,y+h-5,w-2,5,dark,2);
    box(x+2,y+1,w-4,1,edge);
  }
  panel(12,37,72,47,12);
  box(15,49,66,28,ink,6);
  for(const x of [21,65]) {
    panel(x,72,10,11,2);
    box(x+2,75,6,4,ink);box(x+3,76,4,2,led);
  }
  if(kind==='post') {
    panel(10,23,76,40,12);
    box(15,26,66,27,ink,9);
    box(18,29,60,21,dark,7);
    for(let i=0;i<24;i++) {
      const x=22+i%8*7+(i%3),y=37+Math.floor(i/8)*6+Math.sin(i*4)*2;
      oval(x,y,5,5,shade(x-2,y-4,3,8,['#c7d1df','#596278','#151c30']));
      box(x-2,y-3,2,1,edge);
    }
    panel(15,51,66,13,3);
    box(33,52,30,7,ink);
    for(let i=0;i<3;i++) for(let j=0;j<5;j++) box(38+i*9-j,53+j,5,1,gold);
    // Crane, cable and grab.
    box(68,14,9,25,ink);box(69,15,7,22,shade(69,15,7,0,[gold,'#af530a']));
    box(42,8,2,20,ink);box(43,9,1,19,light);
    ctx.save();ctx.translate(38,4);ctx.rotate(.27);
    box(0,0,39,8,ink);box(1,1,37,6,gold);box(2,1,34,1,'#fff19a');
    for(let x=10;x<35;x+=6) box(x,3,4,2,dark);
    ctx.restore();
    box(66,13,12,9,gold);box(68,14,7,5,ink);box(69,15,4,2,led);
    oval(43,27,4,3,gold);
    for(const x of [36,47]) box(x,28,3,6,gold);
  } else {
    const resource=BUILD[kind].refines;
    const [low,hot]=({0:['#911e05','#ff9209'],2:['#04418f','#00dcff'],3:['#520d88','#c942ff']})[resource];
    panel(41,4,14,58,4);
    for(const x of [26,70]) {
      const steel=shade(x-16,0,32,0,[dark,light,edge,light,mid,dark]);
      box(x-17,31,34,31,ink,6);
      oval(x,58,17,9,ink);oval(x,57,16,8,steel);
      box(x-14,32,28,26,shade(x,32,0,26,[ink,low,hot]),5);
      oval(x,55,13,5,hot);oval(x,55,9,3,RES[resource].color);
      oval(x,54,6,2,'#fff');
      box(x-11,39,2,13,'#ffffff70');
      for(const dx of [-15,12]) box(x+dx,33,3,24,steel);
      box(x-16,29,32,9,steel,3);oval(x,29,16,7,edge);
      oval(x,28,12,5,mid);oval(x,27,9,4,ink);
      box(x-6,21,12,7,hot);
      for(const [width,color] of [[10,ink],[8,mid],[5,light],[2,edge]]) {
        ctx.beginPath();ctx.moveTo(x,24);ctx.arcTo(x,12,48,12,10);
        ctx.lineTo(48,12);ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
      }
      box(x-6,20,12,3,dark);
    }
    panel(43,4,10,49,3);box(45,8,6,39,ink);
    for(const y of [11,24,37]) box(47,y,2,6,led);
    panel(32,51,32,28,6);box(34,53,28,23,ink,5);
    const {rows,palette}=HUD_ICON_ART[resource];
    ctx.save();ctx.translate(0,17);paintPixelRows(ctx,rows,palette,2);ctx.restore();
  }
  for(const [x,y] of INDUSTRIAL_ART[kind].ports) {
    ctx.save();ctx.translate(x*3,y*3);
    if(x!==16) ctx.rotate(x<16?Math.PI/2:-Math.PI/2);
    box(-9,-14,18,15,ink);
    box(-8,-13,16,13,shade(-8,0,16,0,[dark,light,edge,mid,dark]));
    box(-8,-9,16,4,ink);
    for(const dx of [-7,-1,5]) box(dx,-9,3,4,gold);
    oval(0,0,9,6,shade(0,-6,0,12,metal));oval(0,0,6,4,ink);
    ctx.restore();
  }
}
const hasStationArt=kind=>(kind==='spaceport'||kind==='base')||Object.hasOwn(STATION_ART,kind)||Object.hasOwn(INDUSTRIAL_ART,kind);

function paintSpaceport(mark,[shadow,mid,light,edge],engine,accent) {
  // A stepped roof over one recessed bay, with an open approach at the bottom.
  mark(2,10,28,18,'#101925');
  mark(4,9,24,17,shadow);
  mark(7,14,18,13,'#091221');
  mark(9,18,14,9,'#182639');
  mark(11,18,10,1,mid);
  mark(5,5,22,8,shadow);
  mark(8,3,16,2,shadow);
  mark(6,5,20,3,light);
  mark(5,8,22,4,mid);
  mark(3,12,26,3,light);
  mark(4,14,24,1,accent);
  for(const x of [8,13,18,23]) mark(x,8,1,4,shadow);

  for(const x of [4,25]) {
    mark(x,15,3,12,mid);
    mark(x,16,1,9,light);
    mark(x+1,18,1,2,engine);
    mark(x,26,3,1,edge);
  }
  mark(7,15,18,1,shadow);
  mark(8,24,16,1,'#304458');
  for(const x of [8,22]) for(const y of [20,23,26]) mark(x,y,2,1,'#ffca78');
  mark(12,28,8,1,shadow);
  mark(14,28,4,1,engine);
}

// The 160px command art is shared by static portraits and tactical animation.
const commandPeriods = [3, 4, 8, 6, 5];
const commandPalettes = [
  ['#7fdfff', '#afcce4'],
  ['#ff7967', '#a1a472'],
  ['#70ff92', '#718f86'],
  ['#61ffce', '#54b595'],
  ['#ffb359', '#e38643'],
];
function paintCommandBase(g, id, t = 0, door = -1, opening = 0) {
  const tau = 2 * Math.PI,
    cos = Math.cos,
    sin = Math.sin;
  const [neon, metal] = commandPalettes[id],
    ink = '#050b16',
    white = '#e8fbff',
    gold = '#ffe4a0';
  g.save();
  let seed = 1155639034, // Fixed Borg panel layout across frames.
    rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.setTransform(1, 0, 0, 1, 80, 86);
  if (door < 0) g.clearRect(-80, -86, 160, 160);
  const phaseAngle = tau * t / commandPeriods[id];
  const shade = (f, c = metal) =>
    'rgb(' +
    [1, 3, 5]
      .map((j) => Math.min(255, Math.round(parseInt(c.slice(j, j + 2), 16) * f + Math.max(0, f - 1) * 55)))
      .join(',') +
    ')';
  function box(x, y, w, h, c) {
    g.fillStyle = c;
    g.fillRect(Math.round(x), Math.round(y), w, h);
  }
  function light(x, y, r, c = neon, p = 1) {
    if (p < 0.004) return;
    let grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, c);
    grad.addColorStop(1, c + '00');
    g.globalAlpha = p;
    g.globalCompositeOperation = 'lighter';
    box(x - r, y - r, 2 * r, 2 * r, grad);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
  }
  function poly(v, c) {
    g.beginPath();
    v.forEach(([x, y]) => g.lineTo(Math.round(x), Math.round(y)));
    g.closePath();
    g.fillStyle = c;
    g.fill();
  }
  function line(x, y, X, Y, c, w = 1) {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(X, Y);
    g.stroke();
  }
  const point = (a, r, z = 0) => [r * cos(a), r * sin(a) * 0.77 - z];
  function slab(v, h, f = 1) {
    poly(
      v.map(([x, y]) => [x + 1, y + h + 2]),
      ink,
    );
    for (let i = 0; i < v.length; i++) {
      let [x, y] = v[i],
        [X, Y] = v[(i + 1) % v.length];
      poly(
        [
          [x, y],
          [X, Y],
          [X, Y + h],
          [x, y + h],
        ],
        shade(f * (X < x ? 0.36 : 0.21)),
      );
    }
    poly(v, shade(f));
    v.forEach(([x, y], j) => {
      let [X, Y] = v[(j + 1) % v.length];
      line(x, y, X, Y, shade(f * (X > x ? 1.36 : 0.62)), 0.9);
    });
  }
  function arc(a, b, r, R, z, h, f = 1) {
    let count = Math.ceil((b - a) * 16),
      v = [];
    for (let j = 0; j <= count; j++) v.push(point(a + (j * (b - a)) / count, R, z));
    for (let j = count; j >= 0; j--) v.push(point(a + (j * (b - a)) / count, r, z));
    slab(v, h, f);
  }
  function deck(x, y, r, h, f = 1, n = 16, ang = 0, lit = true) {
    const v = Array.from({ length: n }, (_, j) => [
      x + cos(ang + (tau * j) / n) * r,
      y + sin(ang + (tau * j) / n) * r * 0.77,
    ]);
    slab(v, h, f);
    if (lit && h >= 4)
      for (let j = 1; j < r * 0.62; j++) {
        let a = (Math.PI * j) / (r * 0.62);
        box(x + r * cos(a) - 1, y + r * 0.77 * sin(a) + 2, 2, 1, j % 3 ? neon : gold);
      }
  }
  function beam(a, r, R, w, z, f) {
    let p = (d, s) => [d * cos(a) - s * sin(a), 0.77 * (d * sin(a) + s * cos(a)) - z];
    slab([p(r, -w), p(R, -w), p(R, w), p(r, w)], 6, f);
    line(...p(r, 0), ...p(R, 0), ink, 3);
    line(...p(r, 0), ...p(R, 0), neon, 1);
  }
  function hub(r, n) {
    for (let [z, k, f, h] of [
      [-5, 1, 0.45, 9],
      [0, 0.94, 0.92, 6],
      [4, 0.76, 0.42, 5],
      [9, 0.66, 1.08, 7],
      [12, 0.5, 0.59, 5],
      [17, 0.39, 1.24, 5],
      [19, 0.26, 0.2, 3],
    ])
      deck(0, -z, k * r, h, f, n, Math.PI / n);
    let p = 0.65 + 0.25 * sin(phaseAngle);
    light(0, -20, 17, neon, p);
    box(-4, -22, 8, 4, neon);
    box(-2, -22, 4, 2, white);
  }
  if (id === 0) {
    function dome(x, y, r) {
      deck(x, y, r, 5, 0.36, 24);
      deck(x, y - 2, r * 0.83, 3, 1.28, 24);
      for (let j = 0; j < 6; j++) {
        let a = r * (0.64 - j * 0.085);
        g.fillStyle = ['#103d68', '#185787', '#247caa', '#40b5d6', '#8feaff', '#f6ffff'][j];
        g.beginPath();
        g.ellipse(x - j * r * 0.04, y - 3 - j * r * 0.068, a, a * 0.78, 0, 0, tau);
        g.fill();
      }
      light(x - 2, y - 5, r * 0.92, neon, 0.24 + 0.1 * sin(phaseAngle));
    }
    function airlock(x, y, index) {
      x = Math.round(x);
      y = Math.round(y);
      let u = index === door ? opening : 0,
        gap = Math.round(9 * u * u * (3 - 2 * u)),
        signal = gap === 9 ? neon : gap ? '#ffae46' : '#61788b';
      g.save();
      g.translate(x, y);
      function rim(w, top, bottom, col) {
        poly(
          [
            [-w, top + 3],
            [3 - w, top],
            [w - 3, top],
            [w, top + 3],
            [w, bottom - 1],
            [w - 1, bottom],
            [1 - w, bottom],
            [-w, bottom - 1],
          ],
          col,
        );
      }
      rim(14, -5, 10, ink);
      rim(13, -5, 8, shade(0.68));
      rim(12, -4, 7, shade(1.17));
      rim(11, -3, 7, shade(0.32));
      rim(10, -2, 7, ink);
      box(-7, 0, 14, 5, '#123456');
      box(-6, 0, 12, 1, neon);
      poly(
        [
          [-6, 3],
          [6, 3],
          [11, 8],
          [-11, 8],
        ],
        '#38536a',
      );
      for (let s of [-1, 1]) {
        line(s * 4, 3, s * 8, 7, neon);
        box(s * 12 - 1, 0, 2, 4, signal);
        light(s * 12, 2, 4, signal, 0.42);
        g.save();
        g.scale(s, 1);
        g.beginPath();
        g.rect(0, -2, 10, 9);
        g.clip();
        box(gap, -2, 10, 9, '#20364e');
        box(gap + 1, -2, 9, 8, '#789bb6');
        box(gap + 1, -2, 9, 1, white);
        box(gap + 2, 0, 7, 4, '#3d5d7a');
        box(gap + 3, 1, 6, 2, '#6288a4');
        box(gap + 1, 0, 1, 4, neon);
        g.restore();
      }
      box(-10, 7, 20, 1, shade(0.44));
      box(-7, 8, 14, 1, shade(0.8));
      for (let j = -1; j <= 1; j++) box(j * 5 - 1, 7, 2, 1, signal);
      light(0, 2, 8, neon, (0.48 * gap) / 9);
      g.restore();
    }
    {
      let angles = [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6];
      if (door >= 0) {
        const [x, y] = point(angles[door], 54, 2);
        airlock(x, y + 13, door);
        g.restore();
        return;
      }
      for (let a of angles) {
        beam(a, 5, 55, 10, -3, 0.75);
        arc(a + 0.28, a + tau / 3 - 0.28, 40, 44, -4, 5, 0.57);
        // Running lights stay visible between launches, even with the docks closed.
        for (let j = 0; j < 4; j++) {
          const phase = ((t / 3 - j * 0.036) % 1 + 1) % 1;
          const [x, y] = point(a + 0.28 + (tau / 3 - 0.56) * phase, 42, -4);
          box(x - 1, y - 1, 3, 2, j === 0 ? white : neon);
          if (!j) light(x, y, 6, neon, 0.8);
        }
      }
      for (let [i, a] of angles.entries()) {
        let [x, y] = point(a, 54, 2);
        deck(x, y + 3, 23, 9, 0.46, 32);
        deck(x, y, 23, 5, 1.14, 32);
        deck(x, y - 2, 19, 4, 0.68, 28);
        deck(x, y - 4, 16, 3, 1.18, 28);
        for (let j = 0; j < 12; j++) {
          let b = (j * tau) / 12;
          line(x + 9 * cos(b), y - 4 + 7 * sin(b), x + 15 * cos(b), y - 4 + 11 * sin(b), shade(0.67));
        }
        dome(x, y - 6, 9);
        airlock(x, y + 13, i);
        let p = 0.5 + 0.48 * sin(phaseAngle - i * 2.1);
        light(x, y - 18, 9, neon, p);
        box(x - 1, y - 19, 3, 2, white);
      }
      deck(0, 0, 21, 8, 0.6, 6, Math.PI / 6);
      deck(0, -4, 18, 5, 1.22, 6, Math.PI / 6);
      dome(0, -7, 12);
    }
  }
  if (id === 1) {
    for (let j = 0; j < 6; j++) {
      let a = (j * tau) / 6;
      arc(a, a + tau / 6, 47, 53, -4, 6, 0.52);
      beam(a, 16, 56, 8, 0, 0.8);
    }
    for (let j = 0; j < 6; j++) {
      let a = (j * tau) / 6,
        [x, y] = point(a, 61, 0);
      deck(x, y, 14, 10, 0.58, 6, a);
      let lift = 2 * (1 + sin(phaseAngle - a));
      deck(x, y - 4, 10, 6, 0.34, 6, a);
      y -= lift;
      deck(x, y - 5, 11, 8 + lift, 0.94, 6, a);
      deck(x, y - 9, 9, 5, 0.38, 6, a);
      for (let k = -1; k <= 1; k++) box(x + k * 4 - 1, y - 12, 2, 6, neon);
      light(x, y - 9, 12, neon, 0.55 + 0.45 * cos(phaseAngle * 2 - a));
      line(x - 7, y - 9, x - 7, y - 16, shade(1.4));
      box(x - 8, y - 17, 2, 2, neon);
    }
    hub(21, 6);
  }
  if (id === 2) {
    let P = (x, y, z) => [(x - y) * 5.6, (x + y - 10) * 2.8 - z * 5.4 + 20];
    for (let i = 0; i < 10; i++)
      for (let j = 0; j < 10; j++) {
        let h =
            5 +
            0.33 * (0.5 + 0.5 * cos(0.57 * (i + j) - phaseAngle)) +
            Math.floor(rand() * 3) +
            (i > 2 && i < 7 && j > 2 && j < 7 ? 2 : 0),
          f = 0.4 + rand() * 0.55;
        let A = P(i, j, h),
          B = P(i + 1, j, h),
          C = P(i + 1, j + 1, h),
          D = P(i, j + 1, h);
        poly([D, C, P(i + 1, j + 1, -3), P(i, j + 1, -3)], shade(f * 0.5));
        poly([B, C, P(i + 1, j + 1, -3), P(i + 1, j, -3)], shade(f * 0.25));
        if (i === 9 || j === 9)
          for (let z = -2; z < Math.floor(h); z++) {
            let [x, y] = P(i === 9 ? 10 : i + 0.5, j === 9 ? 10 : j + 0.5, z);
            box(x - 2, y, 4, 4, shade(rand() * 0.38));
            if (rand() < 0.32) box(x - 1, y, 2, 2, neon);
            light(x, y, 5, neon, 0.42 * Math.pow(0.5 + 0.5 * cos(0.64 * (i + j + z) + phaseAngle), 6));
          }
        poly([A, B, C, D], shade(f));
        line(...A, ...B, shade(1.2));
        let [x, y] = P(i + 0.5, j + 0.5, h);
        box(x - 3, y - 1, 6, 3, ink);
        if (rand() < 0.35) box(x - 1, y, 2, 1, neon);
        light(x, y, 7, neon, 0.56 * Math.pow(0.5 + 0.5 * cos(0.57 * (i + j) - phaseAngle), 5));
      }
  }
  if (id === 3) {
    for (let j = 0; j < 8; j++) {
      let a = ((j + 0.5) * tau) / 8,
        b = a + tau / 8;
      slab([point(a, 50), point(a, 70), point(b, 70), point(b, 50)], 9, 0.68 + 0.23 * cos(a + 2));
      slab([point(a, 55, 2), point(a, 62, 2), point(b, 62, 2), point(b, 55, 2)], 3, 0.34);
      line(...point(a, 59, 2), ...point(b, 59, 2), neon);
      if (j % 2 === 0) beam((a + b) / 2, 18, 56, 7, 1, 0.78);
    }
    for (let j = 0; j < 4; j++) {
      let a = (tau * j) / 4,
        [x, y] = point(a, 61, j === 1 ? -5 : 2);
      deck(x, y, 16, 9, 0.65, 8, Math.PI / 8);
      deck(x, y - 4, 13, 6, 1.16, 8, Math.PI / 8);
      deck(x, y - 8, 8, 6, 0.36, 4);
      deck(x, y - 10, 5, 3, 1.1, 4);
      light(x, y - 11, 9, neon, 0.6 + 0.35 * sin(phaseAngle + j));
      box(x - 1, y - 12, 3, 3, white);
    }
    deck(0, 0, 31, 7, 0.58, 8, Math.PI / 8);
    deck(0, -4, 27, 6, 0.97, 8, Math.PI / 8);
    deck(0, -6, 24, 4, 0.16, 24);
    for (let j = 0; j < 4; j++) {
      let a = phaseAngle / 4 + (j * tau) / 4;
      arc(a, a + 1.27, 15, 21, 10, 5, 1.13);
      let [x, y] = point(a + 0.6, 18, 11);
      light(x, y, 6);
    }
    light(0, -10, 19, neon, 0.85 + 0.13 * sin(phaseAngle * 2));
    deck(0, -11, 9, 2, 0.11, 20, 0, false);
    line(-10, -11, 10, -11, neon);
  }
  if (id === 4) {
    for (let s of [0, Math.PI]) {
      beam(s, 14, 57, 8, 0, 0.75);
      for (let j = 0; j < 9; j++) {
        let a = s - 1.12 + j * 0.25;
        arc(a, a + 0.24, 43, 65, 2, 10, 0.75 + 0.22 * cos(j));
      }
      for (let j = 0; j < 9; j++) {
        let a = s - 1.12 + j * 0.25;
        arc(a + 0.015, a + 0.22, 49, 59, 5, 4, 1.15);
        let [x, y] = point(a + 0.12, 54, 6);
        box(x - 2, y - 1, 4, 2, ink);
        box(x - 1, y - 1, 2, 1, gold);
      }
      let dir = cos(s),
        reach = 5 * (1 + cos(3 * (phaseAngle / 3 - s)));
      for (let dy of [-10, 10]) {
        line(dir * 55, dy, dir * (46 - reach), dy, ink, 6);
        line(dir * 55, dy, dir * (46 - reach), dy, shade(1.23), 3);
        box(dir * (46 - reach) - 1, dy - 2, 3, 5, gold);
      }
      let [x, y] = point(s, 54, 4);
      deck(x, y, 13, 7, 0.7, 8);
      deck(x, y - 5, 9, 5, 0.38, 8);
      light(x, y - 6, 9);
    }
    hub(28, 12);
    for (let j = 0; j < 3; j++) {
      let a = phaseAngle / 3 + (j * tau) / 3,
        [x, y] = point(a, 36, 2);
      g.save();
      g.translate(x, y);
      g.rotate(Math.atan2(0.77 * cos(a), -sin(a)));
      box(-5, -2, 10, 5, ink);
      box(-4, -1, 8, 3, gold);
      box(-6, -1, 3, 3, '#86f6ff');
      light(-6, 0, 5, '#77eaff');
      g.restore();
    }
  }
  g.restore();
}

// Static 96px art shared by the map, build preview and selection portrait.
function paintHangar(ctx,civ) {
  const {hull:[shadow,metal,hull,edge],engine}=CIVS[civ];
  const [deep,mid,silver,white,glow]=civ===0
    ?['#1d364f','#517699','#aecde0','#e0f5ff','#64e4ff']
    :[shadow,metal,hull,edge,engine];
  const ink='#050e1e';
  function box(x,y,w,h,color) {
    ctx.fillStyle=color;
    ctx.fillRect(x,y,w,h);
  }
  function face(color,...points) {
    ctx.fillStyle=color;
    ctx.beginPath();
    for(const [x,y] of points) ctx.lineTo(x,y);
    ctx.closePath();
    ctx.fill();
  }
  function slab(x,y,w,h,d,color=silver,b=5) {
    face(ink,[x,y+b],[x+w,y+b],[x+w,y+h+d-b],[x+w-b,y+h+d+1],[x+b,y+h+d+1],[x,y+h+d-b]);
    box(x+b,y+h,w-2*b,d-1,deep);
    face(mid,[x,y+h-b],[x+b,y+h],[x+b,y+h+d],[x,y+h+d-b]);
    face(color,[x+b,y],[x+w-b,y],[x+w,y+b],[x+w,y+h-b],[x+w-b,y+h],[x+b,y+h],[x,y+h-b],[x,y+b]);
    box(x+b,y,w-2*b,1,white);
    box(x+b,y+h-2,w-2*b,2,mid);
  }
  slab(12,26,72,29,16,mid);
  slab(19,17,58,34,19);
  for(const x of [9,72]) {
    slab(x,29,15,33,11,silver,4);
    box(x+4,35,7,20,deep);
    box(x+6,37,3,16,glow);
    box(x+5,64,5,2,'#ffb858');
  }
  slab(25,24,46,19,5,mid);
  slab(30,22,36,15,5);
  for(const [radius,offset,color] of [[10,5,ink],[10,3,mid],[10,1,silver],[8,0,white],[7,-1,deep],
    [5,-2,civ===0?'#168dba':mid],[4,-3,glow],[2,-4,white]]) {
    ctx.fillStyle=color;
    ctx.beginPath();
    ctx.ellipse(48,23+offset,radius,radius*.62,0,0,Math.PI*2);
    ctx.fill();
  }
  for(let j=0;j<8;j++) box(33+4*j,39,2,1,glow);

  // Recessed bay and fixed runway lights.
  face(mid,[31,68],[65,68],[69,78],[27,78]);
  face(deep,[33,68],[63,68],[66,77],[30,77]);
  for(let j=0;j<3;j++) for(const x of [31-j,63+j]) box(x,69+3*j,2,1,j?glow:white);
  box(27,49,42,20,mid);
  box(28,50,40,18,ink);
  box(32,53,32,12,deep);
  box(33,53,30,1,glow);
  face(civ===0?'#3a617d':mid,[34,62],[62,62],[67,67],[29,67]);
  for(const x of [29,66]) {
    box(x,51,1,15,mid);
    box(x,51,1,2,silver);
    for(let j=4;j<14;j+=3) box(x,51+j,1,1,deep);
  }
  for(const x of [27,68]) box(x,53,1,11,glow);
  box(31,67,34,1,glow);
}

function paintStation(ctx,civ,kind,fleetColor) {
  if(INDUSTRIAL_ART[kind]) return paintIndustrial(ctx,civ,kind);
  const {hull,engine}=CIVS[civ], [shadow,mid,light,edge]=hull;
  const cell=canvas(32),art=cell.getContext('2d');
  const mark=(x,y,w,h,color)=>{
    art.fillStyle=color;
    art.fillRect(Math.round(x),Math.round(y),w,h);
  };
  ctx.imageSmoothingEnabled=false;
  if(kind==='spaceport') {
    paintSpaceport(mark,hull,engine,fleetColor??engine);
    ctx.drawImage(cell,0,0,ctx.canvas.width,ctx.canvas.height);
    return;
  }
  const {rails,decks,ports}=STATION_ART[kind][civ];
  const [well,display,signal]=STATION_LIGHTS[kind];
  function paintRail(points,width,color) {
    for(const [index,[x,y]] of points.slice(1).entries()) {
      const [fromX,fromY]=points[index];
      const distance=Math.max(Math.abs(x-fromX),Math.abs(y-fromY));
      for(let step=0;step<=distance;step++) {
        mark(fromX+(x-fromX)*step/distance-(width-1)/2,fromY+(y-fromY)*step/distance-(width-1)/2,width,width,color);
      }
    }
  }
  // Fill whole pixels sampled inside the contour so diagonal metal stays crisp.
  function face(x,y,w,h,shape,color) {
    art.beginPath();
    for(const [dx,dy] of STATION_HULLS[shape]) art.lineTo(x+dx*w/8,y+dy*h/8);
    art.closePath();
    art.fillStyle=color;
    for(let py=Math.floor(y-h/2);py<y+h/2;py++) {
      for(let px=Math.floor(x-w/2);px<x+w/2;px++) {
        if(art.isPointInPath(px+.5,py+.5)) art.fillRect(px,py,1,1);
      }
    }
  }
  for(const points of rails) paintRail(points,4,shadow);
  for(const points of rails) {
    paintRail(points,2,ports?signal:light);
    paintRail(points,1,ports?display:mid);
    for(const [x,y] of points) mark(x,y,1,1,engine);
  }
  for(const [x,y,w,h,shape,equipment] of decks) {
    face(x,y,w,h,shape,'#101925');
    face(x,y,w-1,h-1,shape,shadow);
    face(x,y-.55,w-2,h-2,shape,light);
    face(x,y+.5,w-3,h-4,shape,ports?display:mid);
    face(x,y,w-5,h-5,shape,well);

    const rows=STATION_EQUIPMENT[equipment];
    const scale=w>=15&&h>=15?2:1;
    const left=Math.floor(x-rows[0].length*scale/2),top=Math.floor(y-rows.length*scale/2);
    const palette={o:display,a:fleetColor??signal,'@':'#f4fff0'};
    for(const [dy,row] of rows.entries()) {
      for(const [dx,pixel] of [...row].entries()) {
        if(pixel!=='.') mark(left+dx*scale,top+dy*scale,scale,scale,palette[pixel]);
      }
    }
    if(w>=13&&h>=12) {
      mark(x-3,y+h/2-3,6,1,shadow);
      mark(x-2,y+h/2-2,2,1,edge);
      mark(x+1,y+h/2-2,1,1,engine);
      mark(x-2,y-h/2+2,4,1,edge);
    }
  }
  for(const [x,y] of ports||[]) {
    mark(x-3,y-3,6,6,shadow);
    mark(x-2,y-2,4,4,light);
    mark(x-2,y-2,3,3,well);
    mark(x-1,y-1,2,2,signal);
  }
  ctx.drawImage(cell,0,0,ctx.canvas.width,ctx.canvas.height);
}
