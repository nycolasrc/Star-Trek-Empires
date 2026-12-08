const FACILITY_ART = {
  post:{color:'#ffc477',rows:[
    '....######....','...#oo++oo#...','..#+o++++o+#..',
    '###+o++++o+###','#*++......++*#','#@o+......+o@#',
    '#*++......++*#','###+o++++o+###','..#+******+#..',
    '...#o@@@@o#...','....######....'
  ]},
  refinery:{color:'#e7a7fb',rows:[
    '...####...####...','..#o**o#.#o**o#..','..#+**o#.#o**+#..',
    '###+o++###++o+###','#o++o++ooo++o++o#',
    '#o*++*+oo+*++*o#','#o*++*+@@+*++*o#','#o*++*+oo+*++*o#',
    '###++.+**+..++###','..#++.+**+..++#..','...#############...'
  ]},
  bio:{color:'#87eea2',rows:[
    '......#####......','....##o*o*o##....','...#o*******o#...',
    '..#o**+***+**o#..','.#+***+***+***+#.',
    '##+*++*+*+*++*+##','#o+***+***+***+o#',
    '#o+o**+***+**o+o#','####o*******o####',
    '...##o+++++o##...','.....#######.....'
  ]},
  market:{color:'#ffd689',rows:[
    '..####.......####..','.#o++o#.....#o++o#.','#o**+o+#####+o+**o#',
    '#o@*o+ooooooo+o*@o#','##o*+o+*****+o+*o##','..#o+o+*@@@*+o+o#..',
    '..#o+o+*****+o+o#..','##o*+ooooooooo+*o##','#o@*o++ooooo++o*@o#',
    '#o**+o+#####+o+**o#','.#o++o#.....#o++o#.','..####.......####..'
  ]},
  hangar:{color:'#bed28b',rows:[
    '...############....','..#oooooooooooo#...','.#o+++oooo+++oo+#..',
    '#o++++oooo++++oo+#.','#oo************oo#.',
    '#o**#..#..#..#**o#.','#o**#..#..#..#**o#.',
    '#o**#..#..#..#**o#.','#oo@@@@++@@@@@oo#.',
    '.#o++++++++++++o#..','..##o********o##...','....##########.....'
  ]},
  lab:{color:'#b1ecff',rows:[
    '......#@@#......','.....#o*o*#.....','...##o***o##...',
    '..#o*******o#..','.#o**@@@**o#.',
    '.#+**o@o**+#.','..#o*****o#..','...##o*o##...',
    '....#o+o#....','...#+ooo+#...','..###@@@###..','..#########..'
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
  base:['...ooo...','..ooooo..','.oo...oo.','ooo...ooo','oo..@..oo','ooo...ooo','.oo...oo.','..ooooo..','...ooo...'],
  post:['oo.....oo','ooooooooo','oo.....oo','.oo...oo.','..o.@.o..','...ooo...','....o....','...ooo...','...ooo...'],
  refinery:['.oo......','.oo......','.oo..oo..','.oo..oo..','ooooooo..','oo@ooooo.','oo@oo@oo.','ooooooooo','ooooooooo'],
  refinery_crystal:['..@......','.o@o..@..','.o@o.o@o.','oo@ooo@o.','oo@ooo@oo','.ooooooo.','..ooooo..','ooooooooo','..ooooo..'],
  refinery_rare:['....o....','...o@o...','..o@@@o..','....@....','o.......o','oo.....oo','.ooooooo.','..oo.oo..','...ooo...'],
  bio:['...ooo...','...o@o...','...o@o...','oooo@oooo','o@@@@@@@o','oooo@oooo','...o@o...','...o@o...','...ooo...'],
  satellite:['....@....','...o@o...','....o....','oo..o..oo','o@oo@oo@o','oo..o..oo','....o....','...ooo...','.........'],
  market:['.....o...','......o..','oooooooo.','......o..','.........','..o......','.oooooooo','..o......','...o.....'],
  shipyard:['....o....','...o@o...','...ooo...','oo.o@o.oo','o@ooooo@o','o..ooo..o','o..ooo..o','oo.ooo.oo','.oo.o.oo.'],
  hangar:['..ooooo..','.ooooooo.','ooooooooo','o..o.o..o','o..o.o..o','o..o.o..o','o..o.o..o','ooooooooo','.ooooooo.'],
  lab:['...ooo...','....o....','....o....','...o.o...','...o.o...','..o@@@o..','.oo@@@oo.','.ooooooo.','..ooooo..'],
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
  const resource=BUILD[kind]?.refines;
  paintPixelRows(ctx,rows,{o:color,'@':RES[resource]?.color||'#e2f2fa'},1);
  structureMarkerCache.set(key,sprite);
  return sprite;
}

const HULL_ART = {
  satellite:{color:'#8fefff',rows:[
    '.......#@#.......','......#o*o#......','......#***#......',
    '#####..#+#..#####','#o*o#####o#####o#','#@++o+o@@@o+o++@#',
    '#o*o#####o#####o#','#####..#+#..#####','......#ooo#......','.......###.......'
  ]},
  worker:{color:'#ffc07b',rows:[
    '..#########....','..#o+***+o##...','###o+***+o++##.',
    '#*o+oooo++o#..#','#@+oo**oooo+#+#','#@+oo**oooo+#+#',
    '#*o+oooo++o#..#','###o+***+o++##.','..#o+***+o##...','..#########....'
  ]},
  scout:{color:'#9effeb',rows:[
    '...###..........','....#o##........','.....#o+###.....',
    '##....#o++o##...','#*#####o@*+o###.','#@+++*+o@**oo+o#',
    '#*#####o@*+o###.','##....#o++o##...','.....#o+###.....',
    '....#o##........','...###..........'
  ]},
  science:{color:'#ffd98d',rows:[
    '..##########.......','.#o*oo*oo*oo###....','#o**o**o**o++oo##..',
    '#@++o++o++o+++++o#.','#@oooooo+++o@@o+oo#',
    '#@++o++o++o+++++o#.','#o**o**o**o++oo##..','.#o*oo*oo*oo###....','..##########.......'
  ]}
};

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
  if(art===HULL_ART.worker||art===HULL_ART.scout||art===HULL_ART.science) {
    ctx.fillStyle=CIVS[civ].engine;
    ctx.fillRect(5,19,3,2);
  }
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
function paintDefenseYard(ctx,civ) {
  const {accent,rows}=DEFENSE_YARD_ART[civ];
  const [shadow,mid,light,edge]=CIVS[civ].hull;
  const width=Math.max(...rows.map(row=>row.length));
  const mirrored=rows.map(row=>row.padStart(width,'.')+[...row.slice(0,-1)].reverse().join('').padEnd(width-1,'.'));
  paintPixelRows(ctx,mirrored,{'#':'#131c28','-':'#0a1421',s:shadow,'+':mid,o:light,'@':edge,'*':accent},2);
}

const FERENGI_SUPPORT_ART = {
  worker:{color:'#ffb562',rows:[
    '....######.###.....','...#o++++###o+##...','..#o+***++#o+*+#...',
    '.##o++++++#o++##...','#o+o@@oooooo+oooo#.',
    '#!+++ooooo++++o@@o#','#!+++ooooo++++o@@o#',
    '#o+o@@oooooo+oooo#.','.##o++++++#o++##...',
    '..#o+***++#o+*+#...','...#o++++###o+##...','....######.###.....'
  ]},
  scout:{color:'#ffe099',rows:[
    '....###............','...#o+o#...........','....#++o##.........',
    '.....#++oo##.......','..#####o+oo+###....',
    '.#!!+o++o*o+++o##..','#o++oo++o@@oo+o+o##',
    '.#!!+o++o*o+++o##..','..#####o+oo+###....',
    '.....#++oo##.......','....#++o##.........','...#o+o#...........','....###............'
  ]},
  science:{color:'#ffcb71',rows:[
    '........####.......','.....###oooo###....','....#oo*++++*oo#...',
    '...#o**+####+**o#..','..#o++##....##++o#.',
    '###o++#......#++o##','#!oo+o#......#o+oo#','#!o*+o+@@@@@@+o+o##',
    '###o++#......#++o##','..#o++##....##++o#.',
    '...#o**+####+**o#..','....#oo*++++*oo#...',
    '.....###oooo###....','........####.......'
  ]}
};
const FERENGI_WARSHIPS = {
  frigate:{wing:5,wingStart:7,wingTip:15,nose:19,rails:1},
  tactical:{wing:7,wingStart:6,wingTip:18,nose:17,rails:2},
  cruiser:{wing:8,wingStart:4,wingTip:17,nose:20,rails:2},
  heavy:{wing:9,wingStart:3,wingTip:16,nose:18,rails:3},
  flagship:{wing:9,wingStart:3,wingTip:20,nose:18,rails:3}
};
function paintFerengiShip(ctx,kind) {
  if(FERENGI_SUPPORT_ART[kind]) {
    paintRoleSprite(ctx,FERENGI_SUPPORT_ART[kind],FERENGI);
    return;
  }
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
  move:['......o...','......oo..','.ooooooo*.','.*******oo','.ooooooo*.','......oo..','......o...'],
  stop:['.******.','********','**oooo**','**oooo**','**oooo**','**oooo**','********','.******.'],
  attack:['.......oo','......oo.','.....oo..','..o.oo...','..ooo....','...oo....','..o..o...','.o....o..'],
  missile:['......***.','.....oo**.','....ooo*..','..ooooo...','.o.ooo....','..ooo.....','.*.o......','*.........'],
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
    if(category==='build'&&(key==='base'||key==='turret')) {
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

const COMMAND_STATION_PLANS = [
  {hull:[[18,22],[24,16],[40,16],[47,22],[48,39],[42,46],[23,46],[16,39]],
    decks:[[10,16,'post',19],[51,13,'lab',18],[53,41,'shipyard',19],[13,51,'refinery',20],[35,54,'hangar',16]], accent:'#89eaff'},
  {hull:[[16,33],[22,16],[32,21],[42,16],[48,27],[45,44],[33,50],[21,44]],
    decks:[[11,12,'turret',18],[52,13,'turret',18],[54,43,'shipyard',19],[13,49,'hangar',20],[33,54,'post',16]], accent:'#ff9578'},
  {hull:[[19,19],[43,19],[46,22],[46,44],[43,47],[19,47],[16,44],[16,22]],
    decks:[[10,12,'refinery',18],[53,12,'lab',18],[54,52,'hangar',19],[11,53,'refinery',18],[32,8,'post',14]], accent:'#99ff92'},
  {hull:[[14,31],[25,19],[32,14],[41,20],[50,31],[43,41],[32,50],[21,41]],
    decks:[[12,13,'lab',18],[53,14,'bio',18],[56,39,'turret',16],[46,53,'hangar',18],[14,47,'post',18]], accent:'#b4f6aa'},
  {hull:[[13,30],[22,24],[24,13],[40,13],[42,24],[51,30],[50,41],[40,48],[24,48],[14,41]],
    decks:[[10,19,'hangar',18],[54,19,'hangar',18],[9,42,'post',18],[55,42,'post',18],[32,54,'shipyard',21]], accent:'#ffbd68'}
];
function paintCommandStation(ctx,civ) {
  const {hull,decks,accent}=COMMAND_STATION_PLANS[civ];
  const [shadow,mid,light,edge]=CIVS[civ].hull;
  const mark=(x,y,width,height,color)=>{
    ctx.fillStyle=color;
    ctx.fillRect(Math.round(x),Math.round(y),width,height);
  };
  const connector=(x0,y0,x1,y1,width,color)=>{
    const distance=Math.max(Math.abs(x1-x0),Math.abs(y1-y0));
    for(let step=0;step<=distance;step++) {
      const phase=distance?step/distance:0;
      mark(x0+(x1-x0)*phase-width/2,y0+(y1-y0)*phase-width/2,width,width,color);
    }
  };
  function deckHull(scale,color) {
    ctx.fillStyle=color;ctx.beginPath();
    for(const [x,y] of hull) ctx.lineTo(Math.round(32+(x-32)*scale),Math.round(32+(y-32)*scale));
    ctx.closePath();ctx.fill();
  }
  for(const [x,y] of decks) {
    const bendX=Math.round(x+(32-x)*.39),bendY=Math.round(y+(32-y)*.60);
    connector(32,32,bendX,bendY,7,shadow);
    connector(bendX,bendY,x,y,6,shadow);
    connector(32,32,bendX,bendY,3,mid);
    connector(bendX,bendY,x,y,3,light);
    mark(bendX-1,bendY-1,2,2,accent);
  }
  deckHull(1.1,shadow);deckHull(.96,light);deckHull(.78,mid);deckHull(.53,shadow);
  for(let y=23;y<=40;y+=4) {
    for(let x=23;x<=40;x+=4) {
      if(civ!==2&&Math.hypot(x-32,y-32)>10) continue;
      mark(x,y,3,2,(x+y)%3===0?edge:mid);
      if((x+y)%4===3) mark(x,y,1,1,accent);
    }
  }
  mark(27,28,10,9,shadow);
  mark(28,29,8,7,accent);
  mark(30,30,4,4,edge);
  for(const [x,y,facility,size] of decks) {
    mark(x-4,y-4,8,8,mid);
    const pod=shipSprite(civ,facility,true);
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(pod,Math.round(x-size/2),Math.round(y-size/2),size,size);
    mark(x+3,y-3,2,2,accent);
  }
}
