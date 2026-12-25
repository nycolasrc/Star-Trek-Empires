'use strict';

const $ = id => document.getElementById(id);
const TAU = Math.PI * 2;
const SIMULATION_STEP = .073;
const clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const range = (n, fn) => Array.from({length:n}, (_, i) => fn(i));
const sum = values => values.reduce((total, value) => total + value, 0);
const number = value => Math.floor(value).toLocaleString('pt-BR');
const safe = value => String(value ?? '').replace(/[&<>"']/g, character => (
  {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]
));
const keyFor = (a,b) => Math.min(a,b) + '-' + Math.max(a,b);
function hash(value) {
  let result = 2166136261;
  for (const char of String(value)) result = Math.imul(result ^ char.charCodeAt(0), 16777619);
  return result >>> 0;
}
function seeded(seed) {
  let state = seed >>> 0 || 7;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}
const choose = (random, list) => list[Math.floor(random() * list.length)];
const RES = [
  {name:'Ligas metálicas',short:'Ligas',symbol:'◆',color:'#a9c8f5'},
  {name:'Suprimentos',short:'Suprimentos',symbol:'✚',color:'#90e6aa'},
  {name:'Cristais energéticos',short:'Cristais',symbol:'◇',color:'#9beffc'},
  {name:'Minerais raros',short:'Raros',symbol:'✦',color:'#e7a2fc'}
];
const PLANET_SIGNALS = {
  group:{label:'Agrupar',color:'#84ebee',description:'Indica um ponto de encontro para os aliados.'},
  defend:{label:'Defender',color:'#ffd287',description:'Pede aos aliados que protejam o planeta.'},
  attack:{label:'Atacar',color:'#ff929e',description:'Indica um alvo de ataque para os aliados.'}
};
const PLANET_SIGNAL_DURATION = 60;
const WORLD = [
  ['Minúsculo',4096,20,35],['Pequeno',8192,40,70],['Médio',12288,80,130],
  ['Grande',16384,140,220],['Gigante',24576,250,400],['Colossal',32768,450,700],
  ['Titânico',49152,850,1300],['Intergaláctico',65536,1450,2200],
  ['Superaglomerado',98304,2100,3000],['Horizonte Cósmico',131072,2900,4100],['Universo Profundo',196608,4000,5600],
  ['Fronteira do Infinito',262144,5400,7500],['Além do Horizonte',327680,6800,9400]
];
const PLANET_DENSITIES = [[.72,'Baixa'],[1,'Normal'],[1.3,'Alta']];
const RICH_MAP_DENSITY = 1.28;
const MAX_PLANETS = Math.round(WORLD.at(-1)[3]*PLANET_DENSITIES.at(-1)[0]*RICH_MAP_DENSITY);
const MAX_PLANET_RADIUS = 240;
const MAP_SHAPES=[['square','Quadrado'],['round','Redondo'],['triangle','Triangular'],['rectangle','Retangular'],
  ['realms','Reinos por jogador'],['rooms','Quadrantes'],['hollow','Quadrado oco'],['star','Estrela'],['lake','Lago'],['maze','Labirinto']];
const MAPS = [
  ['frontier','Fronteira Galáctica','Mapa padrão, com planetas distribuídos pelo mapa e espaço para expandir.'],
  ['core','Núcleo Galáctico','A maioria dos planetas se concentra no centro, onde também ficam as reservas mais ricas.'],
  ['islands','Arquipélago Estelar','Ilhas de planetas separadas por grandes trechos de espaço aberto.'],
  ['void','Grande Vazio','Um anel externo de planetas cerca um centro quase vazio.'],
  ['rich','Universo Abundante','Uma faixa sinuosa de planetas ricos atravessa o mapa como uma muralha.'],
  ['hostile','Fronteiras Hostis','Dois cinturões diagonais de planetas e anomalias se cruzam.'],
  ['quadrants','Quadrantes Galácticos','Planetas concentrados nos quatro cantos, separados por corredores em cruz.'],
  ['random','Universo Aleatório','A semente combina perfis de galáxia.']
];
const PLANETS = [
  {name:'Terrestre', colors:['#173b62','#306885','#307653','#62a55c','#acb86e','#d9ebcd'],air:'#88dce4', atmosphere:'Nitrogênio, vapor e nuvens', weights:[.65,.99,.29,.09], rich:[.85,2,.65,.42],radius:1,rate:1},
  {name:'Desértico', colors:['#382330','#773d35','#ae6040','#ce8f54','#dfb874','#f3db9a'],air:'#e8a26b', atmosphere:'Poeira ferruginosa', weights:[.97,.13,.29,.38], rich:[2,.45,.75,.93],radius:.89,rate:1.08},
  {name:'Vulcânico', colors:['#24172d','#503044','#83403f','#c85a3d','#f08c47','#ffd878'],air:'#e37666', atmosphere:'Cinzas e gases sulfurosos', weights:[.74,.03,.30,.93], rich:[1.4,.2,.72,2.3],radius:.88,rate:.92},
  {name:'Cristalino', colors:['#172542','#302d65','#654a91','#9676cc','#c3a6f3','#e1e7ff'],air:'#bb9def', atmosphere:'Íons e poeira cristalina', weights:[.22,.06,.99,.54], rich:[.4,.35,2.9,1.25],radius:.84,rate:1.24},
  {name:'Congelado', colors:['#112b4b','#295177','#4d82a0','#84b8cb','#badce6','#e6f6f7'],air:'#a3daff', atmosphere:'Névoa glacial', weights:[.58,.59,.62,.16], rich:[.86,1,.94,.6],radius:.88,rate:.96},
  {name:'Gigante gasoso', colors:['#342640','#57405c','#92686b','#bb8e7a','#d6ad8d','#f3d4a7'],air:'#ddadce', atmosphere:'Hidrogênio e bandas de metano', weights:[.04,.75,.78,.06], rich:[.3,1.9,1.55,.47],radius:1.45,rate:1.22},
  {name:'Oceânico', colors:['#102446','#1b446f','#266c93','#68b3bc','#a4d8d2','#d1eee4'],air:'#79dce9', atmosphere:'Vapor oceânico', weights:[.42,.99,.22,.11], rich:[.65,2.75,.72,.4],radius:1,rate:1.1},
  {name:'Metálico', colors:['#202839','#445267','#6e7b88','#929eaa','#b0bfc6','#e3decb'],air:'#b3c8ea', atmosphere:'Rarefeita, rica em partículas metálicas', weights:[.99,.08,.27,.52], rich:[2.7,.22,.62,1.1],radius:.98,rate:1.15},
  {name:'Exótico', colors:['#292044','#582b69','#8c488d','#ce6cab','#ef9fbe','#f6ddd0'],air:'#ed9efe', atmosphere:'Assinatura anômala', weights:[.58,.47,.73,.88], rich:[1.6,1.4,2.3,2.75],radius:1.17,rate:1.34}
];
const CIVS = [
  {name:'Federação',tradeYield:1.22, people:'Humanos', theme:'#77ddff', hull:['#2f567d','#5988a8','#b6d2df','#dceef7'], engine:'#7bdfff', weapon:'#80dfff', note:'Supera as rivais em exploração, pesquisa, escudos e comércio.',detail:'Pesquisa 20% mais rápida, alcance de sensores 15% maior e escudos 10% mais fortes.',hulls:['Atlantis','Voyager','Mercury','Falcon','Defiant','Galaxy','Constellation','Enterprise','Oracle','Hercules'], tech:['shields','sensor','industry','warp','trade']},
  {name:'Império Klingon',tradeYield:.9,people:'Klingons',theme:'#b9d995',hull:['#394136','#637752','#a0ad71','#d4c998'],engine:'#fd7c72',weapon:'#fb927b',note:'Pressiona postos avançados e rotas com frotas de ataque.',detail:'Produção militar 15% mais rápida, dano 10% maior, cascos resistentes e reparos eficientes. Pesquisa mais cara.',hulls:['Operária do império',"B’rel",'Nova Klingon','D7',"K’t’inga","K’Vort","Vor’cha","Negh’Var"],tech:['cloak','weapons','armor','mobilize','conquest']},
  {name:'Coletivo Borg',tradeYield:.75,people:'Borgs',theme:'#8cfa9b',hull:['#233537','#3f5c51','#6b8b70','#a2b6a0'],engine:'#80fa8a',weapon:'#89fc86',note:'Explora reservas com eficiência, adapta defesas e assimila naves enfraquecidas.',detail:'Extração base 15% maior. Cada nave Borg amiga operacional a até 280 u soma 5% à extração das operárias e ao dano das naves de combate, até 20%. Os cascos regeneram e se adaptam a ataques repetidos. Unidades pesadas mais lentas e caras.',hulls:['Drone de extração','Sonda Borg','Nova Borg','Interceptador Borg','Nave assimiladora','Esfera Borg','Cubo tático','Cubo Borg'],tech:['industry','adapt','assimilate','cargo','armor']},
  {name:'Império Estelar Romulano',tradeYield:1,people:'Romulanos',theme:'#72e8b3',hull:['#143f3c','#297459','#5a9c6d','#a4c995'],engine:'#c6ef84',weapon:'#d9f589',note:'Usa reconhecimento, espionagem e camuflagem para criar emboscadas.',detail:'Camuflagem consome menos energia, sensores científicos maiores e armas de maior alcance. Produção pesada mais demorada.',hulls:['Operária de fronteira','Sonda Romulana','Nova Romulana','Ave de Rapina Romulana','Cruzador de inteligência',"D’deridex",'Valdore','Cruzador imperial'],tech:['cloak','intel','sensor','weapons','warp']},
  {name:'Aliança Ferengi',people:'Ferengis',theme:'#ffa35b',hull:['#542b21','#b2542f','#ef8b43','#ffd192'],
    engine:'#ffd163',weapon:'#ffaf62',tradeYield:1.35,workerCargo:92,
    note:'Fortalece a economia com cargueiros de casco de cobre e rotas comerciais.',
    detail:'Recebe 35% mais suprimentos nas rotas comerciais e transporta 15% mais recursos por operária.',
    hulls:['Mercador de Doca','Sonda de Mercado','Nova Ferengi','Escolta de Câmbio','Patrulha da Guilda',
      'Cruzador da Bolsa','Cruzador de Latínio','Capitânia do Consórcio'],tech:['trade','industry','bulk_cargo','warp']}
];
const FERENGI = 4;
const BORG_SUPPORT_RADIUS = 280;
const BORG_SUPPORT_BONUS = .05;
const BORG_SUPPORT_LIMIT = 4;
const MAX_WARP_SPEED = 1661;
const warpSpeedForFactor = factor => MAX_WARP_SPEED*factor/10;
const UNITS = [
  {key:'worker',role:'Nave operária',description:'Extrai e transporta recursos. Também constrói e repara instalações.',hp:100,shield:40,speed:113,warpSpeed:warpSpeedForFactor(3),vision:385,r:10,time:12,cost:[55,40,0,0],upkeep:4,stage:1, cargo:80},
  {key:'scout',role:'Sonda de exploração',description:'Nave veloz de reconhecimento. Descobre sistemas e escaneia planetas.',hp:80,shield:35,speed:195,warpSpeed:warpSpeedForFactor(4),vision:735,r:9,time:14,cost:[50,65,0,0],upkeep:5,stage:1,scan:1},
  {key:'science',role:'Nave mercante',description:'Recebe suprimentos após atracar nos Centros Comerciais da rota.',hp:115,shield:75,speed:144,warpSpeed:warpSpeedForFactor(1.5),vision:450,r:12,time:21,cost:[135,105,55,0],upkeep:7,stage:2,trade:true},
  {key:'frigate',role:'Escolta leve',description:'Defende cargueiros e instalações próximas com feixes de curto alcance.',hp:165,shield:67,speed:143,warpSpeed:warpSpeedForFactor(8),vision:495,r:12,time:17,cost:[135,80,25,0],upkeep:15,stage:1,attack:18,reach:238,fire:1.08,damage:'feixe'},
  {key:'tactical',role:'Nave tática',description:'Ataca com plasma. Algumas civilizações podem habilitar habilidades especiais nesta classe.',hp:220,shield:90,speed:157,warpSpeed:warpSpeedForFactor(7),vision:520,r:13,time:23,cost:[205,125,75,18],upkeep:23,stage:2,attack:28,reach:276,fire:1.2,damage:'plasma'},
  {key:'cruiser',role:'Cruzador',description:'Nave de combate de médio porte com maior alcance e resistência.',hp:375,shield:150,speed:118,warpSpeed:warpSpeedForFactor(6),vision:535,r:17,time:30,cost:[320,200,145,46],upkeep:35,stage:3,attack:43,reach:315,fire:1.32,damage:'feixe'},
  {key:'heavy',role:'Cruzador pesado',description:'Nave blindada de longo alcance armada com torpedos.',hp:600,shield:245,speed:88,warpSpeed:warpSpeedForFactor(5),vision:555,r:21,time:38,cost:[490,310,220,105],upkeep:52,stage:4,attack:66,reach:350,fire:1.55,damage:'torpedo'},
  {key:'flagship',role:'Nave capitânia',description:'A unidade de combate mais resistente, com torpedos de longo alcance.',hp:845,shield:330,speed:76,warpSpeed:warpSpeedForFactor(4),vision:590,r:26,time:50,cost:[650,460,330,165],upkeep:72,stage:4,attack:91,reach:390,fire:1.75,damage:'torpedo'},
  {key:'satellite',name:'Satélite Coletor',role:'Coleta energia estelar',
    description:'Produzido no Centro Biológico. Leve-o até uma estrela e ordene a órbita para captar ligas, suprimentos, cristais e raros de cada pulso.',
    hp:190,shield:50,speed:120,vision:280,r:18,time:18,cost:[120,85,38,0],upkeep:4,stage:2,collector:true},
  {key:'anchor',name:'Âncora',role:'Nave rebocadora',description:'Usa um raio trator para mover construções e entregá-las ao Porto Espacial. Dobra máxima 1 durante o reboque. Sem carga, chega a 2 com a pesquisa Propulsão de Reboque.',
    hp:245,shield:120,speed:96,warpSpeed:166,vision:505,r:16,time:26,cost:[480,300,185,45],upkeep:8,stage:1,tug:true},
  {key:'mothership',name:'Nave-mãe',role:'Comando da civilização',description:'Nave única do modo Nave-mãe. Se ela for destruída, sua civilização é eliminada.',hp:1000,shield:1000,speed:125,warpSpeed:warpSpeedForFactor(3.5),vision:580,r:24,upkeep:0,stage:1},
  {key:'apollo',name:'Apollo',role:'Nave de transporte',description:'Atende alertas verdes. Entrega cargas e evacua planetas sem precisar escaneá-los.',
    hp:155,shield:85,speed:115,warpSpeed:warpSpeedForFactor(1),vision:415,r:14,time:24,cost:[175,120,55,0],upkeep:6,stage:2}
];
const SHIP_FORMATIONS = {
  line:{name:'Linha',description:'Alinha as naves lado a lado em fileiras.'},
  box:{name:'Caixa',description:'Distribui as naves num perímetro quadrado.'},
  staggered:{name:'Escalonada',description:'Desloca as fileiras alternadas para aumentar o espaçamento.'},
  flank:{name:'Flancos',description:'Divide a frota em duas alas com uma abertura no centro.'},
  wedge:{name:'Cunha',description:'Posiciona uma nave na ponta e as demais em diagonais atrás dela.'},
  column:{name:'Coluna',description:'Organiza as naves uma atrás da outra. Frotas grandes formam colunas paralelas.'}
};
const UNIT = Object.fromEntries(UNITS.map((unit,index)=>[unit.key,{...unit,index}]));
const unitName=(civ,kind)=>CIVS[civ].hulls[UNIT[kind].index]??UNIT[kind].name;
const isHeavyShip=def=>Boolean(def.attack&&def.index>=5);
const canUseTacticalSystems=unit=>Boolean(UNIT[unit.kind].attack&&UNIT[unit.kind].index>=4);
const TRACTOR_RANGES = [90,140,200];
const STARTING_CAPACITY = 10;
const HANGAR_CAPACITY = 5;
const REFINERY_PIPE_RANGE = 420;
const EXTRACTION_PIPE_LIMIT = 3;
const UNLIMITED_INITIAL = -1;
const stockLabel = value => game.config.initial===UNLIMITED_INITIAL?'∞':number(value);
const STARTING_RESOURCES = [430,325,60,0];
const HOME_DEPOSITS = [2600,4500,650,0];
const PLANET_DEPOSITS = [2500,3600,1500,850];
const HARVEST_RATES = [6,7,3.8,2.4];
const POST_ORE_CAPACITY = 480;
const REFINING = {0:{rate:5,yield:.8},2:{rate:3.4,yield:.7},3:{rate:2.2,yield:.6}};
const BIO_SOCKETS = 6;
const BIO_SOCKET_RADIUS = 222;
const BIO_SOCKET_SNAP = 62;
const BIO_SUPPLIES_PER_MINUTE = 60;
const WARP_UPKEEP_MULTIPLIER = 1.5;
const CHEAT_RESOURCE_AMOUNT = 1000;
const MARKET_LOT = 100;
const MARKET_RESOURCES = [0,2,3];
const MARKET_BASE_PRICES = [100,0,150,210];
const MARKET_PRICE_LIMITS = [20,300];
const MARKET_PRICE_STEP = 3;
const MARKET_FEE = 30;
const TRADE_MIN_DISTANCE = 280;
const TRADE_DOCK_TIME = 8;
const TRADE_DISTANCE_SCALE = 1200;
const SCAN_SIZE_FACTOR = {small:.4,standard:1,giant:2};
const SCAN_RESEARCH_TIMES = {scan_calibration:240,scan_automation:180,stellar_mapping:120,deep_space_survey:60};
function scanResearchDescription(key) {
  const sizes=Object.values(SCAN_SIZE_FACTOR).map(factor=>{
    const seconds=Math.round(SCAN_RESEARCH_TIMES[key]*factor);
    return seconds<60?seconds+' s':Math.floor(seconds/60)+' min'+(seconds%60?' '+seconds%60+' s':'');
  });
  return 'Tempo com uma sonda: pequeno '+sizes[0]+', comum '+sizes[1]+', gigante '+sizes[2]+'.';
}
const WATCH_VISION_UPGRADES = [
  ['watch_vision_1',800],['watch_vision_2',1050],['watch_vision_3',1360],['watch_vision_4',1740]
];
const BUILD = {
  base:{role:'Base e doca de suprimentos',description:'Produz operárias, sondas e a Apollo (II). Recebe suprimentos e pesquisa avanços de estágio e produção civil. Estações adicionais exigem estágio III.',name:'Estação de Comando',hp:1700,shield:420,vision:870,r:65,artScale:1.27,meteorRadiusScale:1.34,cost:[520,260,90,0],time:42,stage:3,accept:[1],attack:28,reach:330,fire:1.4,damage:'feixe'},
  post:{shortName:'Posto de Extração',role:'Armazém de minério bruto',description:'Recebe minério bruto quando há uma refinaria operacional do mesmo tipo ligada ao posto. Suprimentos entram direto no estoque.',name:'Posto Avançado de Extração',hp:345,shield:80,vision:415,r:27,cost:[105,45,0,0],time:13,stage:1,accept:[0,1,2,3]},
  refinery:{role:'Processa ligas brutas',name:'Refinaria de Ligas',hp:515,shield:110,vision:475,r:30,cost:[105,35,0,0],time:18,stage:1,accept:[],refines:0},
  refinery_crystal:{role:'Processa cristais brutos',name:'Refinaria de Cristais',hp:515,shield:110,vision:475,r:30,cost:[125,55,0,0],time:18,stage:1,accept:[],refines:2},
  refinery_rare:{role:'Processa minerais raros',name:'Refinaria de Raros',hp:515,shield:110,vision:475,r:30,cost:[145,80,20,0],time:18,stage:1,accept:[],refines:3},
  bio:{shortName:'Centro Biológico',role:'Cultivo de suprimentos',
    description:'Encaixa-se em um dos seis braços de uma Estação de Comando. Cada Centro cultiva '+BIO_SUPPLIES_PER_MINUTE+' suprimentos por minuto. A instalação também recebe entregas de suprimentos.',
    name:'Centro de Processamento Biológico',hp:535,shield:115,vision:460,r:31,meteorRadiusScale:1.03,cost:[175,125,45,0],time:23,stage:2,accept:[1]},
  market:{name:'Centro Comercial',role:'Câmbio e rotas mercantes',description:'Compra e vende ligas, cristais e raros usando suprimentos. Produz naves mercantes e serve de terminal para rotas comerciais.',hp:635,shield:145,vision:540,r:39,meteorRadiusScale:1.15,cost:[190,125,45,0],time:24,stage:2,accept:[]},
  spaceport:{name:'Porto Espacial',role:'Reboque e conversão',description:'Produz a nave de reboque e converte automaticamente construções inimigas que entrarem no seu raio. Pesquise Engenharia Reversa para acelerar a conversão.',
    hp:810,shield:210,vision:515,r:46,cost:[230,145,55,0],time:28,stage:3,accept:[]},
  shipyard:{role:'Produção militar',description:'Produz naves de combate e pesquisa melhorias para a fabricação e os armamentos da frota.',name:'Base Militar',hp:740,shield:175,vision:510,r:37,meteorRadiusScale:1.05,cost:[235,135,55,0],time:25,stage:1,accept:[]},
  hangar:{role:'+'+HANGAR_CAPACITY+' vagas para naves',description:'Amplia em '+HANGAR_CAPACITY+' naves a capacidade da frota assim que a construção fica pronta.',name:'Hangar',hp:360,shield:95,vision:360,r:25,meteorRadiusScale:1.11,cost:[95,30,0,0],time:14,stage:1,accept:[],capacity:HANGAR_CAPACITY},
  lab:{role:'Ciência e tecnologia',description:'Pesquisa escaneamento, sensores, propulsão e tecnologias da civilização. Pode ser construído desde o estágio I.',name:'Instituto de Pesquisa',hp:575,shield:130,vision:590,r:34,cost:[165,110,55,0],time:24,stage:1,accept:[]},
  wall:{name:'Muros Espaciais',role:'Ponto de campo de força',description:'Coloque pontos a até 240 u uns dos outros para ligá-los. O campo bloqueia naves e meteoros. Destruir um ponto abre uma brecha.',
    hp:1140,shield:185,vision:150,r:15,cost:[60,20,12,0],time:10,stage:1,accept:[]},
  wallgate:{name:'Portão Espacial',role:'Passagem de aliados',description:'Encaixe o portão no centro de um trecho de muro. Abre automaticamente para naves aliadas e fecha depois da passagem.',
    hp:1240,shield:230,vision:170,r:19,artScale:1.45,cost:[115,65,38,0],time:17,stage:1,accept:[]},
  laserTower:{role:'Defesa por laser contínuo',description:'Causa 50 de dano base por segundo. Consome 15 suprimentos/min. Feixe duplo permite atingir um segundo alvo.',name:'Torre laser',hp:760,shield:260,vision:570,r:30,meteorRadiusScale:1.2,cost:[650,300,400,250],time:55,stage:4,accept:[],upkeep:15,attack:50,secondaryFactor:.7,reach:450,damage:'feixe',continuous:true},
  turret:{role:'Defesa automática',description:'Defende a região e pesquisa melhorias para o alcance e o dano das plataformas.',name:'Plataforma defensiva',hp:410,shield:115,vision:450,r:24,meteorRadiusScale:1.21,cost:[135,45,20,0],time:16,stage:2,accept:[],attack:30,reach:405,fire:1.35,damage:'plasma'},
  watch:{name:'Posto de Vigia',role:'Vigilância orbital',description:'Consome 40 suprimentos por minuto. Em órbita, as pesquisas reduzem o custo para 30 e depois 20.',hp:245,shield:65,vision:620,upkeep:40,r:22,cost:[85,45,15,0],time:14,stage:1,accept:[]}
};
const MINERAL_REFINERIES = Object.keys(BUILD).filter(kind=>BUILD[kind].refines!==undefined);
for(const kind of MINERAL_REFINERIES) {
  const refinery=BUILD[kind];
  refinery.meteorRadiusScale=1.03;
  const processing=REFINING[refinery.refines];
  refinery.description='Processa '+RES[refinery.refines].name.toLowerCase()+' a '+processing.rate.toLocaleString('pt-BR')+
    ' u brutas/s, com '+Math.round(processing.yield*100)+'% de aproveitamento. Conecta-se a um Posto próprio a até '+REFINERY_PIPE_RANGE+' u com um tubo livre.';
}

const METEORS = [
  {name:'Meteoro pequeno',r:[12,19],speed:[195,255],damage:[75,105],hp:[44,62],planetLoss:.05},
  {name:'Meteoro médio',r:[22,33],speed:[127,173],damage:[145,220],hp:[92,146],planetLoss:.12},
  {name:'Meteoro grande',r:[38,56],speed:[76,105],damage:[270,415],hp:[185,278],planetLoss:.25}
];
const FORTIFICATION_TECHS=['fortification','fortification_2','fortification_3','fortification_4'];
const TECH = {
  civilian_assembly:{name:'Montagem civil I',time:32,cost:[220,160,120,40],stage:3,description:'Reduz em 10% o tempo de produção de unidades sem ataque.'},
  civilian_assembly_2:{name:'Montagem civil II',time:42,cost:[360,280,220,95],stage:4,requires:'civilian_assembly',description:'Eleva de 10% para 15% a redução total do tempo de produção de unidades sem ataque.'},
  fortification:{name:'Reforço estrutural I',time:34,cost:[250,180,150,0],stage:1,description:'Aumenta em 15% o HP e o escudo de todas as construções, incluindo muros e portões.'},
  fortification_2:{name:'Reforço estrutural II',time:45,cost:[420,320,290,120],stage:2,requires:'fortification',description:'Eleva de 15% para 30% o bônus total de HP e escudo das construções, incluindo muros e portões.'},
  fortification_3:{name:'Reforço estrutural III',time:60,cost:[600,450,400,240],stage:3,requires:'fortification_2',description:'Eleva de 30% para 50% o bônus total de HP e escudo das construções, incluindo muros e portões.'},
  fortification_4:{name:'Reforço estrutural IV',time:90,cost:[900,750,650,500],stage:4,requires:'fortification_3',description:'Eleva de 50% para 100% o bônus total de HP e escudo das construções, incluindo muros e portões.'},
  market_integration:{name:'Integração comercial',time:40,cost:[270,320,180,85],stage:4,requires:'market_clearance',description:'Reduz de 20% para 10% a taxa de câmbio do Centro Comercial.'},
  age:{name:'Próximo estágio',time:37,costs:[[320,250,95,15],[560,440,240,45],[950,740,460,130]],description:'Libera unidades, construções e pesquisas do próximo estágio.'},
  mining:{name:'Mineração orbital',time:22,cost:[115,70,40,0],stage:1,description:'Aumenta a extração em 25%.'},
  cargo:{name:'Porões ampliados',time:22,cost:[135,90,30,0],stage:1,description:'Aumenta a capacidade de carga em 35%.'},
  engine:{name:'Impulso aprimorado',time:21,cost:[125,65,25,0],stage:1,description:'Aumenta a velocidade convencional em 23%.'},
  sensor:{name:'Sensores de longo alcance',time:24,cost:[85,80,50,10],stage:2,description:'Amplia em 25% o alcance dos sensores.'},
  warp:{name:'Propulsão de dobra',time:30,cost:[150,100,90,10],stage:2,description:'Libera a viagem em dobra. Níveis mais altos de dobra consomem mais cristais energéticos por segundo.'},
  shields:{name:'Escudos regenerativos',time:28,cost:[135,80,65,5],stage:2,description:'Recupera escudos mais rapidamente após combate.'},
  industry:{name:'Replicação industrial',time:30,cost:[150,90,70,10],stage:2,description:'Acelera construção e descarregamento e aumenta em 20% a velocidade do refino.'},
  refining_calibration:{name:'Calibração de refino',time:22,cost:[85,45,18,0],stage:1,refiningBonus:18,description:'Aumenta em 18% a velocidade de refino de ligas, cristais e raros.'},
  refining_automation:{name:'Processamento automatizado',time:30,cost:[135,90,60,10],stage:2,requires:'refining_calibration',refiningBonus:34,description:'Eleva de 18% para 34% o bônus de velocidade de refino.'},
  refining_optimization:{name:'Refino de precisão',time:36,cost:[180,120,95,30],stage:3,requires:'refining_automation',refiningBonus:46,description:'Eleva de 34% para 46% o bônus de velocidade de refino de ligas, cristais e raros.'},
  refining_high_throughput:{name:'Refino de alta vazão',time:42,cost:[230,155,135,55],stage:4,requires:'refining_optimization',refiningBonus:58,description:'Eleva de 46% para 58% o bônus de velocidade de refino.'},
  warehouse_expansion:{name:'Armazéns ampliados',time:22,cost:[75,40,15,0],stage:1,oreCapacity:600,description:'Amplia de '+POST_ORE_CAPACITY+' para 600 unidades a capacidade de minério bruto de cada Posto de Extração.'},
  warehouse_modules:{name:'Depósitos modulares',time:30,cost:[145,75,50,10],stage:2,requires:'warehouse_expansion',oreCapacity:720,description:'Amplia de 600 para 720 unidades a capacidade de minério bruto de cada Posto de Extração.'},
  warehouse_complex:{name:'Complexo de armazenamento',time:42,cost:[250,150,120,45],stage:4,requires:'warehouse_modules',oreCapacity:960,description:'Amplia de 720 para 960 unidades a capacidade de minério bruto de cada Posto de Extração.'},
  trade_logistics:{name:'Logística portuária',time:24,cost:[90,105,40,10],stage:2,description:'Reduz de 8 para 6 segundos o tempo de atracação das naves mercantes.'},
  market_clearance:{name:'Câmara de compensação',time:29,cost:[125,135,60,12],stage:3,description:'Reduz de 30% para 20% a taxa de câmbio do Centro Comercial.'},
  trade_contracts:{name:'Contratos intersetoriais',time:36,cost:[185,170,100,28],stage:4,requires:'trade_logistics',description:'Aumenta em 20% os suprimentos recebidos por trecho das rotas comerciais.'},
  trade:{name:'Redes diplomáticas',time:27,cost:[105,155,50,10],stage:2,description:'Aumenta o retorno comercial.'},
  cloak:{name:'Camuflagem tática',time:29,cost:[145,75,75,15],stage:2,description:'Permite a naves táticas e maiores passar despercebidas pelos inimigos. As armas voltam a funcionar quando a camuflagem termina.'},
  weapons:{name:'Disruptores aprimorados',time:28,cost:[160,90,80,10],stage:2,description:'Aumenta em 25% o dano das armas.'},
  armor:{name:'Blindagem avançada',time:27,cost:[150,70,70,10],stage:2,description:'Reduz em 18% o dano recebido no casco.'},
  mobilize:{name:'Mobilização imperial',time:30,cost:[190,90,85,10],stage:2,description:'Acelera a produção de naves militares.'},
  conquest:{name:'Doutrina de conquista',time:33,cost:[210,135,110,22],stage:3,description:'Amplia a influência territorial das frotas Klingon.'},
  adapt:{name:'Adaptação distribuída',time:26,cost:[145,75,85,10],stage:2,description:'Acelera a adaptação Borg e aumenta a resistência temporária máxima.'},
  assimilate:{name:'Redes de assimilação',time:28,cost:[175,95,90,20],stage:2,description:'Libera assimilação em naves táticas e unidades maiores.'},
  intel:{name:'Rede de inteligência',time:24,cost:[125,75,65,10],stage:2,description:'Permite reconhecimento de pesquisas, tropas e estruturas.'},
  biology:{name:'Cultivo orbital',time:23,cost:[95,90,40,10],stage:2,description:'Aumenta em 50% a extração de suprimentos e a produção dos Centros Biológicos.'},
  fleet_maneuvers:{name:'Manobras de frota',time:27,cost:[140,85,100,20],stage:3,requires:'engine',description:'As naves aceleram e giram 22% mais rápido.'},
  combat_warp:{name:'Núcleos de dobra avançados',time:55,cost:[600,480,650,320],stage:4,requires:'warp_network',description:'Eleva em dois pontos a dobra máxima das cinco classes de ataque, até 10, 9, 8, 7 e 6, da mais leve à mais pesada.'},
  warp_network:{name:'Rede de dobra profunda',time:40,cost:[240,155,185,60],stage:3,requires:'warp',description:'Reduz o tempo de preparação para entrar em dobra.'},
  deep_mining:{name:'Perfuração profunda',time:28,cost:[145,85,95,20],stage:3,requires:'mining',description:'Eleva a extração orbital em mais 20%.'},
  bulk_cargo:{name:'Cargueiros modulares',time:35,cost:[245,185,160,55],stage:4,requires:'cargo',description:'Eleva a capacidade de carga para 70% acima do valor inicial.'},
  biosynthesis:{name:'Biossíntese em escala',time:29,cost:[100,155,75,28],stage:3,requires:'biology',description:'Eleva em mais 35% a extração de suprimentos e a produção dos Centros Biológicos.'},
  satellite_collectors:{name:'Coletores de banda larga',time:24,cost:[110,80,60,10],stage:2,description:'Aumenta em 25% os recursos que os satélites captam de cada pulso.'},
  satellite_armor:{name:'Blindagem orbital',time:30,cost:[155,105,90,15],stage:3,description:'Aumenta em 30% o casco e em 20% os escudos de todos os seus satélites.'},
  satellite_assembly:{name:'Montagem modular',time:36,cost:[190,140,135,30],stage:4,requires:'satellite_armor',description:'Reduz a produção de cada satélite no Centro Biológico de 18 para 12 segundos.'},
  tractor_range_3:{name:'Amplificação do Raio Trator',time:30,cost:[600,450,310,65],stage:3,description:'Aumenta o alcance do raio trator da nave de reboque de '+TRACTOR_RANGES[0]+' para '+TRACTOR_RANGES[1]+' u.'},
  tractor_range_4:{name:'Focalização de Longo Alcance',time:39,cost:[950,700,500,180],stage:4,requires:'tractor_range_3',description:'Aumenta o alcance do raio trator da nave de reboque de '+TRACTOR_RANGES[1]+' para '+TRACTOR_RANGES[2]+' u.'},
  tug_warp:{name:'Propulsão de Reboque',time:25,cost:[125,90,60,10],stage:2,description:'Aumenta de 1 para 2 a dobra máxima da nave de reboque sem carga. Durante o reboque, o limite é dobra 1.'},
  reverse_engineering_1:{name:'Engenharia Reversa I',time:24,cost:[125,85,45,0],stage:1,description:'Reduz o tempo de conversão no Porto Espacial de 30 para 20 segundos.'},
  reverse_engineering_2:{name:'Engenharia Reversa II',time:32,cost:[170,115,75,12],stage:2,requires:'reverse_engineering_1',description:'Reduz o tempo de conversão de 20 para 15 segundos.'},
  reverse_engineering_4:{name:'Engenharia Reversa IV',time:42,cost:[230,165,120,48],stage:4,requires:'reverse_engineering_2',description:'Reduz o tempo de conversão de 15 para 10 segundos.'},
  planetary_patrol:{name:'Patrulha planetária',time:20,cost:[80,45,20,0],stage:1,description:'Libera a órbita planetária para naves de combate e para a nave de reboque.'},
  orbital_logistics:{name:'Logística orbital',time:26,cost:[105,60,45,10],stage:2,requires:'planetary_patrol',description:'Reduz em 50% a manutenção de suprimentos em órbita planetária. Sondas também recebem o desconto ao orbitar instalações próprias ou aliadas.'},
  production_line:{name:'Linha de montagem militar',time:26,cost:[130,90,85,15],stage:2,description:'Reduz em 12% o tempo de produção de naves na Base Militar.'},
  fire_control:{name:'Ciclo de disparo avançado',time:32,cost:[185,116,105,34],stage:3,requires:'production_line',description:'As naves de combate disparam 15% mais rápido.'},
  warp_efficiency:{name:'Eficiência de dobra',time:60,cost:[450,350,500,250],stage:4,description:'Reduz em 50% o consumo de cristais energéticos de todas as suas naves durante a dobra, inclusive em formação.'},
  targeting:{name:'Mira de longo alcance',time:25,cost:[125,65,75,12],stage:2,description:'Aumenta em 15% o alcance das plataformas defensivas.'},
  guided_missiles:{name:'Mísseis teleguiados',time:30,cost:[145,95,100,24],stage:3,description:'Equipe as plataformas defensivas com mísseis que acompanham o alvo e causam 20% a mais de dano no impacto.'},
  dual_beam:{name:'Feixe duplo',time:120,cost:[1800,1200,1500,1000],stage:4,description:'Todas as Torres Laser podem atingir dois alvos distintos ao mesmo tempo, com 50 de dano base por segundo no primeiro e 35 no segundo (70%).'},
  defense_grid:{name:'Rede de defesa orbital',time:34,cost:[190,95,140,42],stage:4,requires:'targeting',description:'Aumenta em 25% o dano causado pelas plataformas defensivas.'},
  scan_calibration:{name:'Calibração de sondas',time:21,cost:[85,55,40,0],stage:1,description:scanResearchDescription('scan_calibration')},
  scan_automation:{name:'Análise automatizada',time:26,cost:[110,90,75,12],stage:2,requires:'scan_calibration',description:scanResearchDescription('scan_automation')},
  stellar_mapping:{name:'Cartografia estelar',time:32,cost:[300,260,300,90],stage:3,requires:'scan_automation',description:scanResearchDescription('stellar_mapping')+' Amplia a órbita de leitura.'},
  deep_space_survey:{name:'Sondagem de espaço profundo',time:38,cost:[600,500,550,220],stage:4,requires:'stellar_mapping',description:scanResearchDescription('deep_space_survey')},
  watch_orbit:{name:'Vigilância orbital I',time:22,cost:[75,55,35,0],stage:1,description:'Postos construídos ou rebocados para perto de um planeta conhecido entram em órbita automaticamente. Reduz a manutenção do posto em 25% enquanto estiver em órbita.'},
  watch_orbit_3:{name:'Vigilância orbital III',time:36,cost:[145,100,95,20],stage:3,requires:'watch_orbit',description:'Eleva para 50% a redução na manutenção de suprimentos do Posto de Vigia em órbita.'},
  galactic_vision:{name:'Visão Galáctica',time:60,cost:[650,1000,800,1000],stage:4,description:'Revela todo o mapa e mantém a visão atualizada em tempo real. Planetas ainda exigem escaneamento para liberar a extração.'},
  ...Object.fromEntries(WATCH_VISION_UPGRADES.map(([key,radius],index)=>[key,{
    name:'Vigilância '+['I','II','III','IV'][index],stage:index+1,time:20+index*10,
    cost:[[65,45,30,0],[100,70,65,5],[150,100,115,20],[220,140,175,55]][index],
    requires:WATCH_VISION_UPGRADES[index-1]?.[0],
    description:'Amplia o raio de visão dos seus Postos de Vigia de '+(WATCH_VISION_UPGRADES[index-1]?.[1]??BUILD.watch.vision)+' para '+radius+' u.'
  }]))
};
const REFINING_TECHS = ['refining_calibration','refining_automation','refining_optimization','refining_high_throughput'];
const POST_STORAGE_TECHS = ['warehouse_expansion','warehouse_modules','warehouse_complex'];
const REFINERY_UPGRADES = [...REFINING_TECHS,'industry'];
const EXTRACTION_TECHS = [...POST_STORAGE_TECHS,'mining','cargo','deep_mining','bulk_cargo'];
const ECONOMIC_RESEARCH = new Set(['mining','cargo','industry','trade','deep_mining','bulk_cargo','biology','biosynthesis']);
const RESEARCH_FACILITIES = {
  watch:[...WATCH_VISION_UPGRADES.map(([key])=>key),'watch_orbit','watch_orbit_3'],
  base:['age','civilian_assembly','civilian_assembly_2','planetary_patrol','orbital_logistics','galactic_vision'],
  post:[...EXTRACTION_TECHS],
  refinery:REFINERY_UPGRADES,
  bio:['biology','satellite_collectors','biosynthesis','satellite_armor','satellite_assembly'],
  market:['trade_logistics','market_clearance','market_integration','trade_contracts'],
  spaceport:['reverse_engineering_1','tug_warp','reverse_engineering_2','tractor_range_3','tractor_range_4','reverse_engineering_4'],
  shipyard:['production_line','fire_control','warp_efficiency'],
  lab:[...FORTIFICATION_TECHS,'scan_calibration','engine','sensor','warp','scan_automation','fleet_maneuvers','stellar_mapping','deep_space_survey','warp_network','combat_warp'],
  laserTower:['dual_beam'],
  turret:['targeting','guided_missiles','defense_grid']
};
// Cost in alloys, supplies, crystals and rares, followed by research time.
const FACILITY_TIERS=[null,[[85,55,0,0],18],[[145,95,45,8],26],[[230,150,105,20],36],[[340,220,160,55],48]];
const FACILITY_PROJECTS=[
  ['ec01','base',2,'Administração centralizada','Reduz em 8% o custo de produção de operárias.'],
  ['ec02','base',3,'Protocolos de emergência','Abaixo de 30% de HP, a estação recebe 20% menos dano durante 15 segundos. Recarga de 180 segundos.'],
  ['ec03','base',3,'Expansão colonial','Reduz em 15% o custo de novas estações de comando.'],
  ['ec04','base',4,'Comando descentralizado','Reduz em 10% a manutenção das naves civis.'],
  ['ec05','base',3,'Programa humanitário','Aumenta em 15% as recompensas dos eventos de ajuda e evacuação.'],
  ['ha01','hangar',2,'Compartimentos modulares','Aumenta a capacidade de cada hangar de 5 para 6 naves.'],
  ['ha02','hangar',4,'Expansão estrutural','Aumenta a capacidade de 6 para 7 naves.','ha01'],
  ['ha03','hangar',3,'Docas de manutenção','Recupera 1 HP/s de até três naves a 180 u após 5 s fora de combate.'],
  ['ha04','hangar',2,'Construção pré-fabricada','Reduz em 20% o tempo de construção dos hangares.'],
  ['pe01','post',1,'Descarga pressurizada','Reduz em 15% o tempo de descarregamento das operárias.'],
  ['pe02','post',2,'Tubulações extensíveis','Aumenta o alcance das conexões de 420 para 500 unidades.'],
  ['pe03','post',3,'Otimização de rotas','Operárias carregadas recebem 12% de velocidade adicional em impulso normal.'],
  ['pe04','post',4,'Mineração sustentável','Reduz em 8% o consumo das reservas planetárias para a mesma carga extraída.'],
  ['pe05','post',3,'Redistribuição logística','Desvia cargas automaticamente para outro posto compatível antes que as entregas em trânsito lotem o atual.'],
  ['rf01','refinery',2,'Purificação mineral','Aumenta em 3 pontos percentuais o aproveitamento dos três minerais.'],
  ['rf02','refinery',4,'Separação molecular','Eleva o bônus de aproveitamento de 3 para 6 pontos percentuais.','rf01'],
  ['rf03','refinery',3,'Reservatórios auxiliares','Cada refinaria ganha um armazenamento temporário de 100 unidades brutas.'],
  ['rf04','refinery',4,'Reciclagem industrial','Recupera 8% das ligas investidas em construções próprias demolidas.'],
  ['cb01','bio',2,'Rações compactadas','Reduz em 5% o consumo de suprimentos das naves militares.'],
  ['cb02','bio',3,'Reservas emergenciais','Quando os suprimentos acabam, mantém o funcionamento integral da frota por 20 segundos. Recarga de 5 minutos.'],
  ['cb03','bio',3,'Proteção contra radiação','Reduz em 25% os danos recebidos por naves civis provenientes de fenômenos estelares.'],
  ['cb04','bio',4,'Estufas autossuficientes','Centros biológicos desconectados continuam produzindo 30% da capacidade durante 60 segundos.'],
  ['cb05','bio',4,'Recuperação biológica','Aumenta em 10% a produção dos centros biológicos enquanto o estoque de suprimentos estiver abaixo de 300.'],
  ['cc01','market',2,'Compartimentos comerciais','Aumenta em 10% a carga de suprimentos recebida por trecho comercial.'],
  ['cc02','market',3,'Seguro comercial','Recupera 25% da carga de uma mercante destruída em rota comercial.'],
  ['cc03','market',3,'Comércio interestelar','Acima de 5.000 u, o bônus cresce com a distância até atingir 12% em 10.000 u.'],
  ['cc04','market',4,'Diversificação econômica','Com três civilizações parceiras em rotas ativas, o comércio rende 10% a mais.'],
  ['cc05','market',4,'Estabilização de mercado','Reduz em 15% o impacto das próprias transações sobre os preços do mercado.'],
  ['po01','spaceport',3,'Estabilizadores de reboque','Hércules recebe 15% de velocidade adicional enquanto reboca uma estrutura em impulso normal.'],
  ['po02','spaceport',3,'Blindagem de transporte','Hércules recebe 15% menos dano durante o reboque.'],
  ['po03','spaceport',4,'Desmontagem tecnológica','Ao demolir uma construção convertida, recupera 35% dos recursos de construção.'],
  ['po04','spaceport',4,'Restauração estrutural','Construções convertidas recuperam até 30% do HP máximo após a conversão.'],
  ['ip01','lab',2,'Computação avançada','Reduz em 8% o tempo das pesquisas, exceto evolução de estágio.'],
  ['ip02','lab',2,'Sensores de precisão','Sondas identificam o recurso predominante de planetas detectados antes do escaneamento completo.'],
  ['ip03','lab',3,'Recuperação de dados','Preserva por 120 s o bônus de equipe ao retomar uma sondagem interrompida e o progresso da leitura de estações.'],
  ['ip04','lab',3,'Inteligência científica','Revela o estágio tecnológico de um adversário ao escanear sua estação de comando. Mantenha uma sonda a até 260 u por 5 segundos.'],
  ['ip05','lab',4,'Navegação subespacial','Reduz em 20% o tempo de preparação para entrar em dobra.'],
  ['ip06','lab',4,'Computação quântica','Eleva a redução do tempo de pesquisas de 8% para 15%.','ip01'],
  ['bm01','shipyard',2,'Padronização militar','Reduz em 5% o custo de ligas das naves militares.'],
  ['bm02','shipyard',2,'Formação defensiva','Naves militares agrupadas recebem 5% menos dano quando existem pelo menos quatro próximas.'],
  ['bm03','shipyard',3,'Motores de combate','Aumenta em 8% a velocidade de impulso das naves militares.'],
  ['bm04','shipyard',3,'Controle de avarias','Naves militares recuperam 0,4% do HP máximo por segundo após 20 segundos sem combate, até 50% do casco.'],
  ['bm05','shipyard',3,'Focalização de escudos','Reduz em 15% o tempo necessário para iniciar a regeneração dos escudos.'],
  ['bm06','shipyard',4,'Torpedos de cerco','Aumenta em 15% o dano contra construções.'],
  ['bm07','shipyard',4,'Interceptação avançada','Naves leves causam 12% mais dano contra cruzadores e capitânias.'],
  ['bm08','shipyard',4,'Resistência à interferência','Reduz em 20% a duração de efeitos negativos temporários.'],
  ['pd01','turret',2,'Priorização de ameaças','Permite escolher entre priorizar alvos leves, pesados ou naves de suporte.'],
  ['pd02','turret',3,'Rastreamento balístico','Aumenta em 20% a velocidade dos mísseis teleguiados após equipá-los.'],
  ['pd03','turret',3,'Bateria auxiliar','Aumenta em 10% a capacidade dos escudos das plataformas.'],
  ['pd04','turret',4,'Defesa antimísseis','Permite interceptar um míssil inimigo a cada 12 segundos dentro do alcance.'],
  ['tl01','laserTower',4,'Eficiência energética','Reduz a manutenção de 15 para 12 suprimentos/min.'],
  ['tl02','laserTower',4,'Lentes de precisão','Aumenta o alcance em 8%.'],
  ['tl03','laserTower',4,'Capacitores de emergência','Permite continuar operando durante 15 segundos sem suprimentos. Recarga de 180 segundos.'],
  ['tl04','laserTower',4,'Interferência térmica','O alvo principal perde 8% de velocidade enquanto estiver sob o feixe. Não acumula entre torres.'],
  ['pv01','watch',2,'Sensores econômicos','Reduz a manutenção de 40 para 32 suprimentos/min.'],
  ['pv02','watch',2,'Detecção de dobra','Identifica assinaturas de naves em dobra até 25% além do alcance normal, sem revelar a composição da frota.'],
  ['pv03','watch',3,'Sensores anticamuflagem','Detecta naves camufladas dentro de 40% do alcance de vigilância.'],
  ['pv04','watch',3,'Memória de radar','Mantém a última posição conhecida das frotas inimigas durante 10 segundos.'],
  ['pv05','watch',4,'Alerta antecipado','Estima o tempo de chegada de uma frota inimiga detectada em aproximação.'],
  ['mu01','wall',2,'Conduítes ampliados','Aumenta a distância máxima entre pontos de muro de 240 para 280 unidades.'],
  ['mu02','wall',3,'Reparação automatizada','Recupera 0,25% do HP máximo por segundo após 30 segundos sem receber dano.'],
  ['mu03','wall',3,'Barreiras seletivas','Permite desativar e reativar individualmente trechos de campo de força.'],
  ['mu04','wall',4,'Sensores de perímetro','Emite um alerta quando uma nave inimiga tenta atravessar uma barreira.'],
  ['pt01','wallgate',2,'Autenticação avançada','Permite configurar passagem exclusiva para suas naves ou também para aliados.'],
  ['pt02','wallgate',2,'Fechamento emergencial','Reduz pela metade o tempo de fechamento após a passagem de uma nave.'],
  ['pt03','wallgate',3,'Protocolo de bloqueio','Permite bloquear manualmente o portão até nova ordem.'],
  ['pt04','wallgate',4,'Inspeção de perímetro','A cada 10 s, revela por 3 s unidades inimigas camufladas até 100 u do portão.'],
];
for(const [key,kind,stage,name,description,requires] of FACILITY_PROJECTS) {
  const [cost,time]=FACILITY_TIERS[stage];
  TECH[key]={stage,name,description,requires,cost:[...cost],time};
  (RESEARCH_FACILITIES[kind]??=[]).push(key);
}
function facilityTechnologies(kind,civ) {
  const shared=RESEARCH_FACILITIES[BUILD[kind]?.refines===undefined?kind:'refinery']||[];
  if(kind!=='base'&&kind!=='lab') return shared;
  const economic=kind==='base';
  const factionTechnologies=CIVS[civ].tech.filter(key=>!EXTRACTION_TECHS.includes(key)&&!REFINERY_UPGRADES.includes(key)&&ECONOMIC_RESEARCH.has(key)===economic);
  return [...new Set([...shared,...factionTechnologies])];
}
const DIFFICULTIES = ['Recruta','Normal','Veterana','Almirante'];
const TEAMS = [
  {name:'Sem equipe',color:'#8295ab'},
  {name:'Azul',color:'#0000ff'}, {name:'Vermelha',color:'#ff0000'},
  {name:'Verde',color:'#00ff00'}, {name:'Amarela',color:'#ffff00'},
  {name:'Ciano',color:'#00ffff'}, {name:'Roxa',color:'#a000ff'},
  {name:'Cinza',color:'#808080'}, {name:'Laranja',color:'#ff8000'}
];
const COLORS = TEAMS.slice(1).map(team=>team.color);
const START_PLACEMENTS = [['grouped','Agrupadas por equipe'],['random','Aleatórias'],['custom','Personalizável']];
const ZONE_LAYOUTS = [['ring','Anel'],['line','Linha'],['cross','Cruz'],['grid','Grade'],['custom','Personalizável']];
const initialPlacement=config=>config.startPlacement||(config.grouped?'grouped':'random');
const DEFAULTS = {shape:'square',nebulae:false,blackHoles:false,wormholes:false,solarStorms:false,meteorRain:false,supernova:false,
  growthLegendary:false,growthSpecial:false,growthBoss:false,growthCrates:false,growthTraits:false,growthMeteors:false,growthEdges:false,growthSudden:false,growthGas:false,growthSectors:false,growthRenew:0,growthDelay:3,growthLimit:30,growthFleet:25,growthRate:1,growthPeace:0,map:'frontier',size:1,density:1,deposits:1,initial:1,stage:1,maxStage:4,pop:150,speed:1,difficulty:1,victory:'conquest',domination:60,timeLimit:30,hordeInterval:2,hordeSeconds:0,hordeGoal:100,paintGoal:35,zoneCount:5,zoneSeconds:30,zoneLayout:'ring',centerStarts:false,visibility:'hidden',events:true,meteors:true,stars:true,peace:0,seed:'',locked:true,diplomacy:true,vision:true,sharedWin:true,commerce:true,grouped:true,cheats:false,maxResearch:false,noHangars:false,instantProduction:false};
const dominationPercent=value=>Number.isFinite(value)?clamp(Math.round(value),1,100):DEFAULTS.domination;
const CAMPAIGNS = [
  {name:'Primeiro sinal',desc:'Escaneie três planetas fora dos arquivos iniciais.',goal:'scan',size:0,map:'islands',seed:'Primeiro Sinal'},
  {name:'Linha de abastecimento',desc:'Construa um posto avançado e entregue 1.600 unidades de recursos.',goal:'supply',size:1,map:'frontier',seed:'Linha de Abastecimento'},
  {name:'Cerco do Núcleo',desc:'Derrote duas potências rivais em uma galáxia com reservas centrais.',goal:'conquest',size:1,map:'core',seed:'Cerco do Núcleo'}
];

class Sectors {
  constructor(step=512) { this.step=step; this.cells=new Map(); this.queries=new Map(); }
  // Integer keys follow the same x-major order as box(), including negative margins.
  key(x,y) { return x*16777216+y; }
  add(entity) {
    if(this.queries.size) this.queries.clear();
    this.sortedKeys=null;
    if(this.coarse) this.coarse.add(entity);
    const key=this.key(Math.floor(entity.x/this.step),Math.floor(entity.y/this.step));
    if (!this.cells.has(key)) this.cells.set(key,[]);
    this.cells.get(key).push(entity);
  }
  box(x0,y0,x1,y1) {
    const result=[],s=this.step;
    const left=Math.floor(x0/s),right=Math.floor(x1/s),top=Math.floor(y0/s),bottom=Math.floor(y1/s);
    if((right-left+1)*(bottom-top+1)>Math.max(128,this.cells.size*2)) {
      // At strategic zoom, visit occupied cells only, preserving simulation order.
      this.sortedKeys??=Array.from(this.cells.keys()).sort((a,b)=>a-b);
      for(const key of this.sortedKeys) {
        const x=Math.round(key/16777216);
        if(x<left) continue;
        if(x>right) break;
        const y=key-this.key(x,0);
        if(y>=top&&y<=bottom) result.push(...this.cells.get(key));
      }
    } else for(let x=left;x<=right;x++) {
      for(let y=top;y<=bottom;y++) {
        const cell=this.cells.get(this.key(x,y));
        if(cell) result.push(...cell);
      }
    }
    return result;
  }
  // Read-only candidates shared by nearby ships until the index is rebuilt.
  candidates(point,radius) {
    const {x,y}=point,s=this.step;
    const a=Math.floor((x-radius)/s),b=Math.floor((y-radius)/s);
    const c=Math.floor((x+radius)/s),d=Math.floor((y+radius)/s);
    // Pack four 12-bit cell coordinates for common queries without allocating strings.
    const key=a>=-2048&&b>=-2048&&c<2048&&d<2048?
      ((a*4096+b)*4096+c)*4096+d:[a,b,c,d].join(',');
    let list=this.queries.get(key);
    if(!list) {
      list=this.near(point,radius);
      if(this.queries.size>=512) this.queries.clear();
      this.queries.set(key,list);
    }
    return list;
  }
  near(point,radius) { return this.box(point.x-radius,point.y-radius,point.x+radius,point.y+radius); }
}

const POSTURES={
  standard:['Padrão','Mantém o comportamento original.'],
  aggressive:['Agressivo','Persegue hostis detectados dentro dos sensores.'],
  defensive:['Defensivo','Intercepta ameaças próximas e retorna ao ponto protegido.'],
  passive:['Passivo','Evita ameaças quando livre e não dispara automaticamente.'],
  hold:['Manter posição','Interrompe o movimento e dispara apenas em alcance.'],
  escort:['Escolta','Selecione uma nave própria ou aliada para acompanhar.'],
  retreat:['Retirada automática','Com 25% de casco ou menos, abandona a ordem e recua à base.']
};
const SECTOR_NAMES=['Alfa','Bravo','Charlie','Delta','Eco','Foxtrot','Golf','Hotel'];
const sectorCount=()=>game.size>20000?8:game.size>8000?6:4;
function sectorName(point) {
  const n=sectorCount(),index=v=>clamp(Math.floor(v*n/game.size),0,n-1);
  return SECTOR_NAMES[index(point.x)]+' '+(index(point.y)+1);
}
