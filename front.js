const originalHtml='<!doctype html>\n'+document.documentElement.outerHTML;
const storage = {
  get(key) { try {return localStorage.getItem(key);} catch {return null;} },
  set(key,value) { try {localStorage.setItem(key,value);return true;} catch {return false;} }
};
const animateByDefault=!matchMedia('(prefers-reduced-motion: reduce)').matches;
let prefs={adaptive:true,autosave:true,fps:60,planetFrames:14,starFrames:12,particles:100,explosions:100,miniRate:1,sound:true,motion:animateByDefault,stationMotion:true,planetMotion:true,theme:true,mouseBack:true,mouseForward:true};
try {Object.assign(prefs,JSON.parse(storage.get('meridiano-prefs')||'{}'));} catch {}
let lobby={...DEFAULTS};
const newLobbySeed=()=>Math.random().toString(36).slice(2,12).toUpperCase();
let lobbySeed=newLobbySeed();
let slots=defaultSlots();
let currentPage='home';

function defaultSlots() {
  return range(8,i=>({id:i,name:i===0?'Comandante':i===1?'Capitã Vey':i===2?'Almirante Korr':'Comando '+String(i+1).padStart(2,'0'),
    control:i===0?'human':i<=2?'ai':'closed',civ:i===0?0:i===1?3:i===2?1:-1,colorId:i+1,team:i+1,difficulty:1}));
}
function selectOptions(choices,value) {
  return choices.map(([key,label])=>'<option value="'+safe(key)+'"'+(String(key)===String(value)?' selected':'')+'>'+safe(label)+'</option>').join('');
}
const colorOptions=TEAMS.slice(1).map((color,index)=>[index+1,color.name.toUpperCase()]);
const teamOptions=range(8,index=>[index+1,String(index+1)]);
const availableColors=(participant,roster)=>colorOptions.filter(([id])=>
  !roster.some(other=>other!==participant&&other.colorId===id));
const startRoute=/^#(client|preview)-(lobby|network|lan|load|civs|tech|settings|shortcuts|guide|resume)$/.exec(location.hash);
function showPage(page) {
  if(page==='home'&&startRoute&&(window.returnToLauncher||startRoute[1]==='preview')) {
    return backToLauncher();
  }
  currentPage=page;
  $('front').hidden=false;$('operation').hidden=true;
  $('home').hidden=page!=='home';$('lan').hidden=page!=='lan';$('lobby').hidden=page!=='lobby';$('library').hidden=!['shortcuts','guide','civs','tech','settings','campaign','load','exit'].includes(page);
  $('continueGame').disabled=!savedGameAvailable()&&!game;
  if(page==='lobby') {
    renderLobby();
  }
  if(!$('library').hidden) showLibrary(page);
  window.scrollTo(0,0);
}
const civilizationOptions=[[-1,'Aleatória'],...CIVS.map((civ,id)=>[id,civ.people])];
const difficultyOptions=DIFFICULTIES.map((label,id)=>[id,label]);
function participantRow(slot,roster,{editable=true,toggle=true,choices=[['ai','IA'],['closed','Fechada']],difficulties=difficultyOptions}={}) {
  const closed=slot.control==='closed',human=slot.control==='human',data=' data-slot="'+slot.id+'"';
  const off=closed||!editable?' disabled':'';
  const position=' da posição '+(slot.id+1);
  const toggleLabel=(closed?'Ativar':'Fechar')+' posição '+(slot.id+1);
  const cell=(field,label,control)=>'<div class="slot-field slot-'+field+'"><small aria-hidden="true">'+label+'</small>'+control+'</div>';
  const select=(field,label,options,value,disabled)=>'<select aria-label="'+label+position+'"'+data+' data-field="'+field+'"'+disabled+'>'+
    selectOptions(options,value)+'</select>';
  return '<div class="slot'+(closed?' closed':'')+'"><button type="button" class="slot-toggle"'+data+' data-toggle aria-label="'+toggleLabel+
    '" title="'+toggleLabel+'"'+(!toggle?' disabled':'')+'>'+(closed?'+':'−')+'</button>'+
    cell('name','Jogador','<input aria-label="Nome'+position+'"'+data+' data-field="name" maxlength="22" value="'+safe(slot.name)+'"'+off+'>')+
    cell('control','Controlador',select('control','Controlador',choices,slot.control,editable&&!human?'':' disabled'))+
    cell('civ','Civilização',select('civ','Civilização',civilizationOptions,slot.civ,off))+
    cell('colorId','Cor da frota','<label class="team-color" style="--team-color:'+COLORS[slot.colorId-1]+'"><span aria-hidden="true"></span>'+
      select('colorId','Cor da frota',closed?colorOptions:availableColors(slot,roster),slot.colorId,off)+'</label>')+
    cell('team','Equipe',select('team','Equipe',teamOptions,slot.team,off))+
    cell('difficulty','Dificuldade',select('difficulty','Dificuldade',difficulties,slot.difficulty,human?' disabled':off))+'</div>';
}
function renderSlots() {
  const active=slots.filter(slot=>slot.control!=='closed');
  $('slots').innerHTML=slots.map(slot=>participantRow(slot,active,slot.id===0?{toggle:false,choices:[['human','Humano']]}:{})).join('');
  $('playerCount').textContent=active.length+' de '+slots.length+' ativos';
}
function fields(settings=lobby,prefix='opt-') {
  const options=[
    ['map','Tipo de mapa',MAPS.map(([id,name])=>[id,name])],
    ['shape','Formato do mapa',MAP_SHAPES],
    ['size','Tamanho',WORLD.map(([name,size],index)=>[index,name+' · '+number(size)])],
    ['victory','Condição de vitória',[['conquest','Conquista'],['domination','Dominação por planetas'],['economy','Supremacia econômica'],['science','Supremacia científica'],...EXTRA_MODES,['sandbox','Livre']].sort((a,b)=>a[1].localeCompare(b[1],'pt-BR'))],
    ['density','Densidade planetária',PLANET_DENSITIES],
    ['deposits','Reservas planetárias',[[.60,'Escassas'],[1,'Padrão'],[1.65,'Abundantes']]],
    ['initial','Recursos iniciais',[[.55,'Reduzidos'],[1,'Padrão'],[2.35,'Abundantes'],[UNLIMITED_INITIAL,'Recursos infinitos']]],
    ['stage','Estágio inicial',range(4,i=>[i+1,'Estágio '+(i+1)])],
    ['maxStage','Estágio máximo',range(4,i=>[i+1,'Estágio '+(i+1)])],
    ['pop','Teto populacional',[50,100,150,200,300,500,1000].map(n=>[n,number(n)])],
    ['speed','Velocidade',[[.7,'Lenta'],[1,'Normal'],[1.5,'Rápida'],[2,'Muito rápida']]],
    ['difficulty','Dificuldade padrão',DIFFICULTIES.map((d,i)=>[i,d])],
    ['visibility','Névoa de guerra',[['hidden','Mapa oculto'],['explored','Mapa explorado'],['full','Mapa totalmente revelado']]],
    ['peace','Tratado de paz',[[0,'Sem tratado'],[3,'3 minutos'],[8,'8 minutos'],[15,'15 minutos'],[30,'30 minutos'],[60,'60 minutos'],[-1,'Infinito']]],
    ['startPlacement','Posições iniciais',START_PLACEMENTS]
  ];
  if(settings.victory==='growth') {
    const hidden=['initial','deposits','stage','maxStage','pop','peace'];
    for(let i=options.length-1;i>=0;i--) if(hidden.includes(options[i][0])) options.splice(i,1);
    const limits=values=>values.map(v=>[v,v||'Ilimitado']);
    options.push(['growthRenew','Planetas',[[0,'Finitos'],[1,'Fixa · mesmo planeta'],[2,'Variável · nível ±1'],[3,'Aleatória · nova posição'],[4,'Evolutiva · nível +1'],[5,'Dinâmica · requer especiais']]]);
    if(settings.growthRenew) options.push(['growthDelay','Renascimento',[1,3,5,10].map(n=>[n,n+' min'])]);
    options.push(['growthLimit','Nível máximo',limits([20,30,50,100,0])],
      ['growthFleet','Limite de naves',limits([10,25,50,100,0])],
      ['growthRate','Experiência',[[.5,'Lenta · ½×'],[1,'Normal'],[2,'Rápida · 2×'],[3,'Tripla · 3×'],[4,'Quádrupla · 4×'],[5,'Quíntupla · 5×']]],
      ['growthPeace','Proteção inicial',[[0,'Desativada'],[2,'2 min'],[5,'5 min'],[10,'10 min']]]);
  }
  const goalField='<div class="field domination-field" data-victory-field="domination"'+(settings.victory==='domination'?'':' hidden')+'><label for="'+prefix+'domination">Meta de dominação (%)</label>'+
    '<input type="number" id="'+prefix+'domination" data-key="domination" inputmode="numeric" min="1" max="100" step="1" value="'+dominationPercent(settings.domination)+'">'+
    '<small>Conclua o escaneamento para dominar um planeta. Os planetas aliados somam na meta da equipe.</small></div>';
  const modeFields=Object.entries(MODE_SETTINGS).map(([key,{mode,label,min,max,help}])=>
    '<div class="field" data-victory-field="'+mode+'"'+(settings.victory===mode?'':' hidden')+'><label for="'+prefix+key+'">'+label+'</label>'+
    '<input type="number" id="'+prefix+key+'" data-key="'+key+'" inputmode="numeric" min="'+min+'" max="'+max+'" step="1" value="'+
    modeSetting(key,settings[key])+'">'+(help?'<small>'+help+'</small>':'')+'</div>').join('');
  const zoneLayoutField='<div class="field" data-victory-field="zones"'+(settings.victory==='zones'?'':' hidden')+
    '><label for="'+prefix+'zoneLayout">Disposição das zonas</label><select id="'+prefix+'zoneLayout" data-key="zoneLayout">'+
    selectOptions(ZONE_LAYOUTS,settings.zoneLayout)+'</select></div>';
  if(['maze','realms'].includes(settings.shape)) {
    const placement=options.find(([key])=>key==='startPlacement');
    placement[2]=START_PLACEMENTS.filter(([key])=>key!=='custom');
  }
  return options.map(([key,label,items])=>'<div class="field"><label for="'+prefix+key+'">'+label+'</label><select id="'+prefix+key+
    '" data-key="'+key+'">'+selectOptions(items,key==='startPlacement'?initialPlacement(settings):settings[key])+'</select></div>'+(key==='difficulty'?goalField+modeFields+zoneLayoutField:'')).join('')+
    '<div class="field"><label for="'+prefix+'seed">Semente procedural</label><input id="'+prefix+'seed" data-key="seed" maxlength="48" value="'+
    safe(settings.seed)+'" placeholder="Automática"></div>';
}
const VICTORY_HELP={
  growth:'Comece com uma escolta. Ganhe XP destruindo planetas e abatendo naves inimigas. Cada nível dá 1 ponto. Replicar custa de 1 a 5 pontos conforme o tamanho da frota. Duas naves iguais se encontram e se fundem em 2 s. Elimine as frotas adversárias. Com 2, 3, 5 ou 8 abates seguidos, sua frota vale +20%, +35%, +60% ou +100% de XP para quem destruir a próxima nave sua.',
  conquest:'Elimine a capacidade de combate dos seus rivais para conquistar a galáxia.',
  domination:'Escaneie planetas e controle a porcentagem definida na meta. Os rivais podem retomar planetas.',
  economy:'Entregue recursos até alcançar a meta econômica da galáxia.',
  science:'Alcance o estágio máximo, conclua as pesquisas disponíveis e escaneie seis planetas, ou todos se houver menos de seis.',
  timed:'Ao fim do tempo, vence a maior pontuação em combate, economia, pesquisa e exploração.',
  horde:'Proteja a Estação de Comando e sobreviva a todas as hordas de meteoros.',
  paint:'Conduza naves pelo mapa para pintar setores e atingir a meta territorial.',
  zones:'Mantenha naves nas zonas até capturá-las. Controle todas ao mesmo tempo para vencer.',
  suddenBase:'Defenda a Estação de Comando com a bandeira. Ela tem o triplo do casco. Perdê-la elimina você, mesmo com outras estações.',
  sudden:'Proteja sua nave-mãe. Perdê-la elimina sua civilização da partida.',
  sandbox:'Explore e desenvolva sua civilização livremente, sem meta de vitória.'
};
function lobbyRules(settings,prefix='opt-') {
  const rules=[['locked','Equipes bloqueadas'],['diplomacy','Diplomacia em partida'],['vision','Visão compartilhada'],
    ['sharedWin','Vitória compartilhada'],['commerce','Comércio entre aliados'],['events','Eventos aleatórios'],['meteors','Meteoros'],['stars','Estrelas','Uma estrela por jogador ativo na geração automática. Use o editor para personalizar as estrelas.'],
    ['centerStarts','Bases próximas do centro','Todas as Estações de Comando iniciais ficam na região central do mapa.'],
    ['instantProduction','Produção instantânea','Construções, naves e pesquisas são concluídas assim que a ordem é aceita. Os custos e requisitos continuam valendo.'],
    ['noHangars','População sem hangares','Todos começam com o teto populacional configurado, sem precisar construir hangares.'],
    ['cheats','Cheats','Ativa o botão de +'+number(CHEAT_RESOURCE_AMOUNT)+' de cada recurso na barra superior.'],
    ['nebulae','Nebulosas','Ocultam naves dentro da nuvem.'],
    ['blackHoles','Buracos negros','Atraem e danificam naves próximas. O raio cresce 50% em 2 minutos e 30 segundos.'],
    ['wormholes','Buracos de minhoca','Dois portais móveis ligados. Atravesse para viajar. Recarga individual de 12 s.'],
    ['solarStorms','Tempestades solares','Desativam os escudos de naves na área por 18 s.'],
    ['meteorRain','Chuva de meteoros','Cinco meteoros por chuva, independente da regra de meteoros isolados.'],
    ['supernova','Supernova','Evacue o setor marcado em 25 s para evitar dano de 65% do casco máximo.'],
    ['growthBoss','Chefes espaciais','XP adaptativo · 85% pelo dano nos participantes ativos, 10% ao líder e 5% ao golpe final. Após 30 s sem acertar, a contribuição expira. O líder recebe um bônus por 60 s. O minimapa sinaliza a chegada com 15 s de antecedência. Mudam de fase com 70% e 30% de vida. Quanto maior o casco inicial do chefe, maior a recompensa.'],
    ['growthCrates','Caixas de suprimentos','Aproxime-se para obter XP, reparos ou um ponto de atributo.'],
    ['growthLegendary','Planetas lendários','Níveis 16 a 20. Cerca de um a cada 200 planetas, com pelo menos um por mapa. Não recebem propriedades especiais.'],
    ['growthSpecial','Planetas especiais','Cerca de 15% dos planetas recebem uma de nove propriedades. Os planetas iniciais ficam protegidos. Colapsados podem gerar buracos negros temporários.'],
    ['growthTraits','Bônus por civilização','Desligado, todos têm os mesmos atributos básicos. Ativado, concede 2 pontos já aplicados e vantagens raciais. Federação · escudo e visão. Klingons · dano, casco e cadência. Borg · regeneração, adaptação, apoio e menor impulso em naves pesadas. Romulanos · impulso, crítico, alcance, evasão e camuflagem. Ferengi · impulso, visão e XP planetário.'],
    ['growthMeteors','Meteoros','Meteoros passam perto das frotas e podem ser interceptados por naves armadas.'],
    ['growthEdges','Revelar pelas bordas','Após 1 min, a visão avança até o centro em 8 etapas de 60 s, com pausas de 60 s.'],
    ['growthSudden','Morte súbita','Ativa o gás. Após a 8ª etapa, revela as frotas, bloqueia réplicas e reduz a zona por mais 2 min. O dano sobe até 25%/s.'],
    ['growthGas','Gás tóxico','Após 3 min e o fim da proteção, a zona segura acompanha o formato do mapa e encolhe em 8 etapas de 60 s, com pausas de 60 s. Fora da zona, o dano por segundo em cada etapa é de '+GAS_DAMAGE_PERCENT.map(n=>n.toLocaleString('pt-BR')+'%').join(' / ')+' do casco máximo. A taxa continua durante as pausas. O gás suspende a regeneração de casco, inclusive Borg.'],
    ['growthSectors','Revelar setores aleatórios','A cada minuto, um setor aleatório se revela do centro aos cantos em 10 segundos, sem repetir.'],
    ['maxResearch','Pesquisas no máximo','Todos começam no estágio máximo configurado, com as pesquisas disponíveis já concluídas. Com o mapa oculto, a Visão Galáctica ainda precisa ser pesquisada.']].filter(([key])=>key!=='centerStarts'||!['hollow','maze','realms'].includes(settings.shape)).filter(([key])=>settings.victory==='growth'?['vision','nebulae','blackHoles','wormholes','solarStorms','meteorRain','supernova'].includes(key)||key.startsWith('growth'):!key.startsWith('growth'));
  const hacks=['instantProduction','noHangars','cheats','maxResearch'];
  const general=['locked','diplomacy','vision','sharedWin','commerce','centerStarts','growthLegendary','growthSpecial','growthTraits','growthEdges','growthSectors'];
  const group=(title,kind,items)=>items.length?
    '<fieldset class="rule-set '+kind+'"><legend>'+title+'</legend><div class="toggles">'+items.map(([key,label,description])=>
    '<label'+(description?' title="'+safe(description)+'"':'')+'><input type="checkbox" id="'+prefix+key+'" data-key="'+key+'"'+
    (description?' aria-description="'+safe(description)+'"':'')+(settings[key]?' checked':'')+'><span>'+label+'</span></label>').join('')+'</div></fieldset>':'';
  return '<div class="rule-groups"><div>'+
    group('Regras gerais','general',rules.filter(([key])=>general.includes(key)))+
    group('Hacks','hacks',rules.filter(([key])=>hacks.includes(key)))+'</div>'+
    group('Eventos e fenômenos','phenomena',rules.filter(([key])=>!general.includes(key)&&!hacks.includes(key)))+'</div>'+
    '<p class="mode-help" aria-live="polite">'+VICTORY_HELP[settings.victory]+'</p>';
}
function bindRuleButtons(title,fields,apply) {
  const head=$(title).parentElement;
  for(const [all,label,path] of [
    [true,'Selecionar todas as regras','M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z M7 12l3 3 7-7'],
    [false,'Restaurar regras padrão','M3 4v6h6 M3 10a9 9 0 1 1 2 8']
  ]) {
    const button=document.createElement('button');
    button.type='button';
    button.title=label;
    button.setAttribute('aria-label',label);
    button.innerHTML='<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"><path d="'+path+'"/></svg>';
    button.onclick=()=>{
      const changes={};
      for(const input of $(fields).querySelectorAll('input[type=checkbox]:enabled')) {
        const key=input.dataset.key;
        changes[key]=input.checked=all||!!DEFAULTS[key];
      }
      if(Object.keys(changes).length) apply(changes);
    };
    head.append(button);
  }
}
bindRuleButtons('rulesTitle','rules',changes=>{
  Object.assign(lobby,changes);
  drawPreviewMap();
});
function renderLobby() {
  renderSlots();
  $('options').innerHTML='<div class="fields">'+fields()+'</div>'+
    '<div id="popNote" class="population-note" '+(lobby.pop<500?'hidden':'')+'>Limites a partir de 500 podem reduzir o desempenho.</div>';
  $('rules').innerHTML=lobbyRules(lobby);
  drawPreviewMap();
}
function showLibrary(page) {
  const headings={
    shortcuts:['Atalhos','Escolha um atalho e pressione uma tecla ou botão lateral do mouse. As alterações são salvas neste navegador.'],
    guide:['Manual do comandante','O manual mostra as teclas padrão. Consulte Atalhos para ver e alterar seus comandos.'],civs:['Civilizações','Cinco estilos de jogo e frotas com silhuetas próprias.'],
    tech:['Tecnologias','Consulte os efeitos e custos das pesquisas por estágio.'],
    settings:['Configurações','Preferências de movimento, áudio e detalhes da interface.'],
    campaign:['Campanha','Três operações independentes contra a inteligência artificial.'],
    load:['Carregar partida','Retome a partida salva no navegador ou importe um arquivo de salvamento.'],
    exit:['Sessão encerrada','Se você salvou sua partida, pode retomá-la pelo menu principal.']
  };
  const [title,intro]=headings[page];
  $('library').dataset.view=page;
  $('libraryTitle').textContent=title;$('libraryIntro').textContent=intro;
  let contents='';
  if(page==='shortcuts') {renderShortcuts();return;}
  if(page==='guide') {
    const cards=[
      ['Seleção e ordens',['Com uma operária selecionada, Q abre Construções e E abre Construções militares.','Os botões laterais do mouse percorrem as operárias ociosas. Mouse 4 volta uma e Mouse 5 avança uma. Desative cada atalho em Atalhos para usar a navegação do navegador.','Clique nas unidades ou arraste para selecionar um grupo. Shift acrescenta unidades e cria filas de ordens.','Clique direito para mover, atacar, construir ou atribuir coleta conforme o alvo.','Ao posicionar uma construção, segure Shift e clique em vários pontos para criar uma fila. Clique sem Shift para posicionar a última ou pressione Esc para sair.','Ctrl + 1–9 grava um grupo de unidades ou um planeta acima do painel inferior. Se o painel de um planeta estiver aberto, apenas ele será salvo. Atribuir outro número move a seleção para o novo grupo. Clique no grupo ou pressione seu número para selecionar. Duas vezes centraliza a câmera.']],
      ['Alerta verde',['Com Eventos aleatórios ativos, pedidos opcionais aparecem a partir do estágio II. Não é preciso escanear os planetas. Produza a nave de transporte Apollo na Estação de Comando. A dobra máxima é 1.','Clique no alerta verde para localizar o planeta, conferir a oferta e enviar uma Apollo ociosa. Uma nave selecionada tem preferência.','A entrega troca um recurso abundante pelo de menor estoque. A carga é reservada no envio e devolvida se a viagem for interrompida. Na evacuação, a Apollo embarca os habitantes e segue automaticamente ao destino. Quanto mais longa a rota entre planetas, maior a recompensa.']],
      ['Mineração orbital',['Selecione operárias, clique com o botão direito em um planeta escaneado e escolha um recurso.',
        'Com várias operárias, a Extração automática divide os recursos disponíveis entre elas.',
        'Use uma sonda sua para liberar a extração, inclusive em planetas mapeados por aliados ou inimigos. Os planetas que você escanear ficam reservados às suas operárias.',
        'Para extrair depois de construir, segure Shift ao clicar no planeta e escolha o recurso. A extração entra depois das ordens que já estão na fila.',
        'Comece pelo Posto de Extração e pela Refinaria de Ligas. Operárias com minério aguardam um posto com espaço e uma refinaria operacional do tipo certo ligada a ele. Assim que houver uma doca adequada, a entrega é retomada.',
        'Somente suas operárias podem descarregar nos seus postos. Cada Posto começa com espaço para '+POST_ORE_CAPACITY+' unidades brutas e tem '+EXTRACTION_PIPE_LIMIT+' tubos. Pesquisas nos postos ampliam o armazenamento nos estágios I, II e IV em todos os postos da sua civilização.',
        'As refinarias processam ligas, cristais e raros com aproveitamento de 80%, 70% e 60%, respectivamente. Refinarias do mesmo recurso podem operar em paralelo.',
        'Pesquise mineração, carga e armazenamento no Posto de Extração. Pesquise refino e Replicação industrial em qualquer refinaria. O bônus de velocidade vale para toda a rede e passa a 18%, 34%, 46% e 58% nos estágios I a IV. Cada nível substitui o anterior. Replicação industrial multiplica a velocidade por 1,2.',
        'Os depósitos rendem menos à medida que se esgotam. As operárias também perdem eficiência quando passam do número de vagas na órbita. Procure novos planetas antes que sua produção caia.',
        'Suprimentos entram no estoque quando são descarregados. Cada Centro Biológico cultiva '+BIO_SUPPLIES_PER_MINUTE+' suprimentos por minuto.',
        'A barra superior mostra o saldo estimado de suprimentos por minuto. A viagem em dobra aumenta a manutenção em 50%. A pesquisa Logística orbital reduz pela metade o consumo em órbita planetária e o consumo de sondas em órbita de construções próprias ou aliadas.',
        'Sem suprimentos, apenas as operárias continuam em serviço. As demais naves retomam suas ordens após o reabastecimento.',
        'Use Rotas ou L para acompanhar as operárias e Extração ociosa ou I para selecioná-las.']],
      ['Comércio',['A partir do estágio II, construa um Centro Comercial para treinar a nave mercante.',
        'Abra Comprar e vender para trocar suprimentos por ligas, cristais ou raros em lotes de '+MARKET_LOT+'. A cotação é compartilhada. Cada compra aumenta o preço em '+MARKET_PRICE_STEP+' e cada venda reduz em '+MARKET_PRICE_STEP+', com taxa inicial de '+MARKET_FEE+'%. Câmara de compensação reduz a taxa para 20% e Integração comercial para 10%.',
        'Com a nave mercante selecionada, use Definir rota comercial para marcar a origem própria e o destino. O clique direito em um Centro Comercial também usa a origem própria mais próxima.',
        'O destino pode ser próprio ou aliado, a pelo menos '+TRADE_MIN_DISTANCE+' u. A nave mercante passa '+TRADE_DOCK_TIME+' s em cada doca, e rotas mais longas pagam mais por trecho, com ganhos decrescentes.']],
      ['Exploração',['Sondas e naves científicas descobrem planetas. Clique com o botão direito em um planeta para enviar as sondas selecionadas e revelar suas reservas. Sem melhorias, uma sonda em órbita leva 2 min em um planeta pequeno, 5 min em um comum e 10 min em um gigante. A segunda acelera a leitura em 10%, e cada sonda extra dá um bônus menor. O progresso aparece no painel e no planeta.','Use Somente explorar para revelar regiões sem escanear. Escanear automaticamente dá prioridade a planetas já descobertos que ainda não tiveram suas reservas reveladas.','O botão Sondas ociosas seleciona sondas e naves científicas sem ordens e com a automação desligada.','No mapa, o marcador âmbar indica um planeta pendente e o verde indica um planeta escaneado. Acompanhe as descobertas no Registro.']],
      ['Estrelas',['As anãs vermelhas, laranjas e amarelas e as gigantes azuis aparecem na carta galáctica e no minimapa. Selecione uma estrela para ver o alcance e o tempo até o próximo pulso.',
        'A onda se expande da estrela até o círculo tracejado. Quando alcança uma nave, causa dano ao casco e ao escudo e reduz a velocidade por alguns segundos. Contorne a região ou atravesse entre pulsos.',
        'Produza um Satélite Coletor no Centro Biológico e use Orbitar estrela para captar ligas, suprimentos, cristais e raros. Cada satélite capta seu rendimento completo mesmo com outros na mesma estrela. O Centro Biológico pesquisa melhorias de coleta, blindagem e montagem.']],
      ['Câmera',['WASD / setas movem a câmera. Arraste com botão do meio para percorrer o mapa.','Use a roda para ajustar o zoom. Galáctica alterna entre o mapa completo e a visão anterior.','Clique no minimapa para mover a câmera, ou clique direito para enviar a seleção. Espaço centraliza a base.','No celular, arraste o mapa com um dedo e aproxime ou afaste dois dedos para ajustar o zoom. Toque em Selecionar antes de arrastar sobre várias naves. Use Ordenar para indicar um alvo e + Fila para acumular ordens.']],
      ['Combate e manutenção',['F ordena avanço com ataque. X interrompe ordens. M inicia movimento, P pausa.',
        'Selecione suas naves ou construções e use Autodestruir ou pressione Delete (Del).',
        'Construa bases militares para produzir navios pesados. Operárias podem reparar estruturas aliadas.','Selecione naves armadas e clique com o botão direito no meteoro para interceptá-lo. Pequenos, médios e grandes destroem respectivamente 5%, 12% e 25% das reservas restantes de um planeta.','Pesquise Patrulha planetária na Estação de Comando, no estágio I, para enviar naves de combate e Âncoras à órbita de um planeta. Com as naves selecionadas, clique com o botão direito em uma construção própria ou aliada para orbitar, exceto muros e portões. Ajuste o raio e confira a prévia no mapa.','Pesquise Propulsão de dobra a partir do estágio II. Camuflagem, assimilação e espionagem exigem pesquisas próprias.']],
      ['Equipes e vitórias',['Em Diplomacia, use Comunicar para pedir ajuda à IA aliada. Para enviar recursos ou pagar uma aliança com a IA, tenha um Centro Comercial pronto. Desmarque Equipes bloqueadas para alterar relações durante a partida.','Conquista elimina as forças rivais. A meta de entregas da Supremacia econômica varia conforme o mapa e as reservas. A Supremacia científica exige alcançar o estágio máximo, concluir as pesquisas disponíveis e escanear planetas. O painel da partida mostra as metas.','Em Dominação por planetas, conclua o escaneamento para assumir o controle. O planeta inicial já escaneado entra no placar. Para retomar um planeta, escaneie-o novamente. O total soma os seus planetas aos dos aliados atuais. A opção Vitória compartilhada concede o resultado vitorioso aos aliados quando a meta da sala é atingida.','A Estação de Comando pesquisa estágios e economia. Construa o Instituto de Pesquisa a partir do estágio I para pesquisar escaneamento, sensores e propulsão. Clique em um quadrado da fila para cancelar a tarefa.','Esc abre o menu com opções de salvamento local e exportação.']]
    ];
    contents=cards.map(([title,items])=>'<article class="pane"><h3>'+title+'</h3><ul>'+items.map(item=>'<li>'+item+'</li>').join('')+'</ul></article>').join('');
  } else if(page==='civs') {
    contents=CIVS.map((c,i)=>'<article class="pane" style="--accent:'+c.theme+'"><canvas class="civ-icon" data-civ-icon="'+i+'" width="64" height="64"></canvas>'+
      '<div class="overline" style="color:'+c.theme+'">'+c.people+'</div><h3>'+c.name+'</h3><p>'+c.note+'</p><p>'+c.detail+'</p><h4>Frota</h4><ul>'+
      [...c.hulls,UNIT.apollo.name].map(name=>'<li>'+name+'</li>').join('')+'</ul><h4>Pesquisas exclusivas</h4><p>'+c.tech.map(t=>TECH[t].name).join(' · ')+'</p></article>').join('');
  } else if(page==='tech') {
    contents='<div class="stage-picker" role="group" aria-label="Filtrar por estágio">'+
      ['Todos',...ROMAN_STAGES.map(stage=>'Estágio '+stage)].map((label,i)=>
        '<button data-filter-stage="'+i+'" aria-pressed="'+(i===0)+'">'+label+'</button>').join('')+'</div>'+
      Object.entries(TECH).map(([key,tech])=>{
      const costs=tech.costs?tech.costs.map((cost,index)=>'<p>Estágio '+ROMAN_STAGES[index+1]+' '+costSummary(cost)+'</p>').join(''):
        '<p>'+costSummary(tech.cost)+'</p>';
      return '<article class="pane" data-stage-number="'+(tech.stage||0)+'"><header class="library-tech-heading">'+researchIcon(key,tech.stage)+
        '<div><div class="overline">'+(key==='age'?'PROGRESSÃO':'ESTÁGIO '+ROMAN_STAGES[tech.stage-1])+'</div><h3>'+tech.name+
        '</h3></div></header><p>'+tech.description+'</p>'+costs+'</article>';
    }).join('');
  } else if(page==='settings') {
    contents='<article class="pane"><h3>Preferências</h3><div class="toggles">'+[['sound','Efeitos sonoros'],['motion','Animações do fundo e da câmera'],
      ['autosave','Salvamento automático a cada 5 minutos (individual)'],
      ['stationMotion','Animações das bases de comando'],['planetMotion','Rotação de planetas e estrelas'],
      ['adaptive','Qualidade gráfica adaptativa'],['theme','Cores da civilização no painel']].map(([key,label])=>'<label><input type="checkbox" data-pref="'+key+'"'+(prefs[key]?' checked':'')+'>'+label+'</label>').join('')+'</div><button data-page="shortcuts">Configurar atalhos</button></article>'+graphicsSettings()+soundSettingsMarkup();
  } else if(page==='campaign') {
    contents=CAMPAIGNS.map((mission,i)=>'<article class="pane mission-card"><h3>'+mission.name+'</h3><p>'+mission.desc+
      '</p><button class="secondary" data-mission="'+i+'">Jogar operação <span aria-hidden="true">→</span></button></article>').join('');
  } else if(page==='load') {
    const available=savedGameAvailable()||game;
    const icon=path=>'<svg aria-hidden="true" width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="'+path+'"/></svg>';
    contents='<article class="pane">'+icon('M3 3h14l4 4v14H3z M7 3v6h9V3 M7 21v-8h10v8')+
      '<h3>Salvamento local</h3><p>'+(game?'Continue a partida em andamento.':available?'Retome o último salvamento deste navegador.':'Nenhuma partida salva neste navegador.')+
      '</p><button class="secondary continue-game"'+(available?'':' disabled')+'>Retomar partida</button></article>'+
      '<article class="pane">'+icon('M3 14v6h18v-6 M12 3v13 M6 10l6 6 6-6')+
      '<h3>Importar arquivo</h3><p>Escolha uma partida exportada em formato JSON.</p><button class="secondary" data-import>Escolher arquivo</button></article>';
  }
  if(page==='load') contents+='<article class="pane"><h3>Recuperação automática</h3><div id="recoveries">Buscando partidas…</div></article>';
  $('libraryContent').className='library-grid';
  $('libraryContent').innerHTML=contents;
  if(page==='load') listRecoveries();
  const picker=$('libraryContent').querySelector('.stage-picker');
  if(picker) picker.onclick=event=>{
    const choice=event.target.closest('[data-filter-stage]');
    if(!choice) return;
    const stage=choice.dataset.filterStage;
    for(const button of picker.children) button.setAttribute('aria-pressed',button===choice);
    for(const card of $('libraryContent').querySelectorAll('[data-stage-number]')) {
      const level=card.dataset.stageNumber;
      card.hidden=stage!=='0'&&level!==stage;
    }
  };
  for(const icon of $('libraryContent').querySelectorAll('[data-research-icon]')) drawResearchIcon(icon);
  for(const element of $('libraryContent').querySelectorAll('[data-civ-icon]')) {
    const ctx=element.getContext('2d');ctx.imageSmoothingEnabled=false;
    ctx.drawImage(shipSprite(Number(element.dataset.civIcon),'heavy'),0,0,64,64);
  }
}
function launchGame(missionIndex=null) {
  unlockAudio();
  let options={...lobby};
  let roster=slots.map(slot=>({...slot,name:slot.name.trim()||'Comando '+(slot.id+1)}));
  let mission=null;
  if(missionIndex!==null) {
    mission=CAMPAIGNS[missionIndex];
    options={...DEFAULTS,size:mission.size,map:mission.map,seed:mission.seed,
      peace:mission.goal==='conquest'?3:8,victory:mission.goal,visibility:'hidden'};
    roster=defaultSlots().map(slot=>({...slot,team:0}));
    if(mission.goal==='scan') roster[2].control='closed';
  }
  options.seed=options.seed.trim()||lobbySeed;
  if(!mission) lobbySeed=newLobbySeed();
  const active=roster.filter(row=>row.control!=='closed');
  const host=active.find(row=>row.control==='human');
  if(options.victory==='conquest'&&active.every(row=>row===host||host.team>0&&row.team===host.team)) options.victory='sandbox';
  createGame(options,roster,mission);
  if(!mission) game.setup={options:{...lobby,seed:options.seed},slots:slots.map(row=>({...row}))};
  openOperation(false);
}
function downloadBlob(content,mime,name) {
  const blob=new Blob([content],{type:mime});
  const url=URL.createObjectURL(blob);
  const link=Object.assign(document.createElement('a'),{href:url,download:name});
  link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1200);
}
const library=document.querySelector('#library');
document.addEventListener('click',async event=>{
  const button=event.target.closest('button');
  if(!button) return;
  if(button.dataset.page) showPage(button.dataset.page);
  if(button.classList.contains('download-game')) downloadBlob(originalHtml,'text/html;charset=utf-8','star-trek-empires.html');
  if(button.classList.contains('continue-game')) {
    unlockAudio();
    if(game) {openOperation(true);return;}
    const content=await readBrowserSave();
    if(content&&!game) loadSnapshot(content);
  }
  if(button.hasAttribute('data-import')) $('importSave').click();
  if(button.hasAttribute('data-mission')) launchGame(Number(button.dataset.mission));
  if(button.hasAttribute('data-toggle')) {
    const slot=slots[Number(button.dataset.slot)];
    slot.control=slot.control==='closed'?'ai':'closed';
    renderSlots();drawPreviewMap();
  }
});
$('launch').addEventListener('click',()=>launchGame());
$('lobby').addEventListener('change',event=>{
  const el=event.target;
  if(el.dataset.field) {
    const p=slots[Number(el.dataset.slot)],field=el.dataset.field;
    if(field==='colorId') {
      const next=Number(el.value);
      const other=slots.find(slot=>slot!==p&&slot.colorId===next);
      if(other&&other.control!=='closed') {el.value=p.colorId;return;}
      if(other) other.colorId=p.colorId;
      p.colorId=next;
      renderSlots();
      $('slots').querySelector('[data-field="colorId"][data-slot="'+p.id+'"]').focus({preventScroll:true});
      drawPreviewMap();
      return;
    }
    p[field]=typeof p[field]==='number'?Number(el.value):el.value;
    if(field==='control') renderSlots();
    if(['civ','team','control'].includes(field)) drawPreviewMap();
    return;
  }
  if(!el.dataset.key) return;
  const key=el.dataset.key;
  lobby[key]=el.type==='checkbox'?el.checked:typeof lobby[key]==='number'?Number(el.value):el.value;
  if(key==='victory'||key==='growthRenew'||key==='shape') {renderLobby();return;}
  if(Object.hasOwn(MODE_SETTINGS,key)) el.value=lobby[key]=modeSetting(key,el.valueAsNumber);
  if(key==='hordeInterval'||key==='hordeSeconds') {
    normalizeHordeInterval(lobby);
    $('opt-hordeSeconds').value=lobby.hordeSeconds;
  }
  if(key==='domination') el.value=lobby.domination=dominationPercent(el.valueAsNumber);
  if(key==='stage'&&lobby.maxStage<lobby.stage) {
    lobby.maxStage=lobby.stage;$('opt-maxStage').value=lobby.maxStage;
  }
  if(key==='maxStage'&&lobby.stage>lobby.maxStage) {
    lobby.stage=lobby.maxStage;$('opt-stage').value=lobby.stage;
  }
  if(key==='pop') $('popNote').hidden=lobby.pop<500;
  if(key==='difficulty') {for(const p of slots) if(p.id!==0) p.difficulty=lobby.difficulty;renderSlots();}
  if(['map','shape','size','density','seed','deposits','startPlacement','stars','growthLegendary','growthSpecial','centerStarts','victory','zoneCount','zoneLayout'].includes(key)) drawPreviewMap();
});
library.addEventListener('change',event=>{
  const field=event.target.dataset.pref;
  if(event.target.dataset.graphics) {
    prefs[event.target.dataset.graphics]=Number(event.target.value);
    savePrefs();
    return;
  }
  if(field==='sound') setSoundEnabled(event.target.checked);
  else if(field) {prefs[field]=event.target.checked;savePrefs();}
});
$('importSave').addEventListener('change',async event=>{
  const file=event.target.files[0];
  if(file) {
    try {loadSnapshot(await file.text());}
    catch {showNoticeDialog('Falha ao carregar','O navegador não conseguiu ler esse arquivo.');}
  }
  event.target.value='';
});
function savePrefs() {storage.set('meridiano-prefs',JSON.stringify(prefs));}

function graphicsSettings() {
  const options=[
    ['fps','Limite de FPS',[30,60,90,120]],
    ['planetFrames','Rotação dos planetas (quadros/s)',[4,7,14]],
    ['starFrames','Animação estelar (quadros/s)',[3,6,12]],
    ['particles','Partículas de fundo (%)',[0,25,50,100]],
    ['explosions','Intensidade das explosões (%)',[0,25,50,100]],
    ['miniRate','Frequência do minimapa',[.5,1,2]]
  ];
  return '<article class="pane"><h3>Desempenho</h3>'+options.map(([key,label,values])=>
    '<label class="field">'+label+'<select data-graphics="'+key+'">'+selectOptions(values.map(v=>[v,v+(key==='miniRate'?'×':'')]),prefs[key])+'</select></label>').join('')+'</article>';
}
