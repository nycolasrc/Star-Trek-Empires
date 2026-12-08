const ROMAN_STAGES=['I','II','III','IV'];
const taskTokens=new WeakMap();
const visibleTasks=new Map();
let nextTaskToken=1;
let researchFacilityId=null;
let selectedResearchId=null;
const RESEARCH_ICONS={age:'rally',mining:'mine',cargo:'unload',engine:'move',
  scan_calibration:'scan',scan_automation:'research',stellar_mapping:'explore',deep_space_survey:'scan',sensor:'intel',
  warp:'warp',warp_network:'warp',shields:'hold',armor:'hold',adapt:'hold',
  weapons:'attack',targeting:'attack',defense_grid:'hold',industry:'build',production_line:'build',
  refining_calibration:'mine',refining_automation:'build',refining_high_throughput:'research',
  warehouse_expansion:'unload',warehouse_modules:'build',warehouse_complex:'build:post',
  planetary_patrol:'hold',orbital_logistics:'unload',guided_missiles:'missile',
  satellite_collectors:'mine:2',satellite_armor:'hold',satellite_assembly:'train:satellite',
  fire_control:'attack',cloak:'cloak',intel:'intel',assimilate:'assimilate',trade:'trade',
  mobilize:'rally',conquest:'attack',biology:'mine',biosynthesis:'mine',deep_mining:'mine',fleet_maneuvers:'move',bulk_cargo:'unload'};

const TECH_STATES={
  complete:{short:'Concluída',mark:'✓'},
  working:{short:'Em pesquisa',mark:'◐'},
  queued:{short:'Na fila',mark:'↦'},
  available:{short:'Disponível',mark:'+'},
  limited:{short:'Indisponível',mark:'–'},
  locked:{short:'Bloqueada',mark:''}
};

function tokenForTask(task) {
  if(!taskTokens.has(task)) taskTokens.set(task,nextTaskToken++);
  return taskTokens.get(task);
}
function taskName(player,task) {
  if(task.type==='unit') return unitName(player.civ,task.key);
  if(task.key==='age') return 'Estágio '+ROMAN_STAGES[player.stage];
  return TECH[task.key].name;
}
function tokenStatus(player,task,index) {
  if(index>0) return 'Posição '+(index+1)+' na fila';
  if(task.type==='unit'&&population(player.id)>=populationCapacity(player.id)) return 'Produção pausada · sem vagas';
  return 'Em andamento';
}
function progressForTask(task) {
  return clamp((task.total-task.left)/task.total,0,1);
}
function renderProductionQueue(player) {
  const panel=$('productionQueue');
  visibleTasks.clear();
  const markup=game.buildings.filter(b=>alive(b)&&b.owner===player.id&&b.queue.length).map(building=>
    building.queue.map((task,index)=>{
      const token=tokenForTask(task);
      visibleTasks.set(token,{building,task});
      const icon=task.type==='tech'?'research':'train:'+task.key;
      const label='Cancelar '+taskName(player,task)+' · '+BUILD[building.kind].name;
      const status=tokenStatus(player,task,index);
      return '<button class="production-tile '+(index===0?'working':'waiting')+'" data-cancel-job="'+token+'" title="'+
        safe(label+' · '+status)+'" aria-label="'+safe(label)+'"><canvas width="28" height="28" data-command-icon="'+
        icon+'" aria-hidden="true"></canvas><span class="production-progress" aria-hidden="true"></span></button>';
    }).join('')).join('');
  panel.hidden=!markup;
  const focused=panel.contains(document.activeElement)?document.activeElement.dataset.cancelJob:null;
  if(updateMarkup(panel,markup)) {
    for(const canvas of panel.querySelectorAll('[data-command-icon]')) drawCommandIcon(canvas,player.civ);
    if(focused) (panel.querySelector('[data-cancel-job="'+focused+'"]')||$('world')).focus({preventScroll:true});
  }
  for(const tile of panel.children) {
    const item=visibleTasks.get(Number(tile.dataset.cancelJob));
    tile.style.setProperty('--job-progress',Math.round(progressForTask(item.task)*100)+'%');
  }
}
function cancelTaskToken(token) {
  const item=visibleTasks.get(Number(token));
  if(!item||!alive(item.building)||item.building.owner!==human().id) return;
  const index=item.building.queue.indexOf(item.task);
  if(index<0) return;
  const name=taskName(human(),item.task);
  gameAction('cancel',{entity:item.building.id,job:item.task.id},()=>cancelQueue(item.building,index));
  toast(isLanGame()?'Cancelamento enviado.':name+' · tarefa cancelada e recursos reembolsados.');
  refreshHud(true);
  if($('researchPanel').open) refreshResearch();
}
$('productionQueue').addEventListener('click',event=>{
  const button=event.target.closest('[data-cancel-job]');
  if(button) cancelTaskToken(button.dataset.cancelJob);
});

function researchNodes(building,player) {
  const result=[];
  for(const key of facilityTechnologies(building.kind,player.civ)) {
    const tech=TECH[key];
    if(key==='age') {
      for(let stage=2;stage<=4;stage++) {
        result.push({key,id:'age-'+stage,stage,name:'Alcançar estágio '+ROMAN_STAGES[stage-1],
          previous:stage>2?'age-'+(stage-1):null,description:tech.description});
      }
    } else result.push({key,id:key,stage:tech.stage,name:tech.name,previous:tech.requires,description:tech.description});
  }
  return result;
}
function researchLanes(nodes) {
  const lanes=new Map();
  let count=0;
  for(const node of [...nodes].sort((a,b)=>a.stage-b.stage)) {
    lanes.set(node.id,lanes.get(node.previous)??++count);
  }
  return {lanes,count};
}
function technologyState(building,player,node,cost) {
  const advancement=node.key==='age';
  if(advancement?player.stage>=node.stage:player.tech[node.key]) return ['complete','Concluída'];
  if(node.stage>game.config.maxStage) return ['locked','Fora do teto da partida'];
  const prerequisiteStage=node.stage-(advancement?1:0);
  if(player.stage<prerequisiteStage) return ['locked','Requer estágio '+ROMAN_STAGES[prerequisiteStage-1]];
  const prerequisite=TECH[node.key].requires;
  if(prerequisite&&!player.tech[prerequisite]) return ['locked','Requer '+TECH[prerequisite].name];
  const doing=queuedResearch(player.id,node.key);
  if(doing) {
    const task=doing.queue.find(item=>item.type==='tech'&&item.key===node.key);
    const state=task===doing.queue[0]?'working':'queued';
    const label=TECH_STATES[state].short+(doing===building?'':' · '+BUILD[doing.kind].name);
    return [state,label,task];
  }
  if(!alive(building)) return ['locked','Instalação destruída'];
  if(building.queue.length>=8) return ['limited','Fila cheia'];
  if(!hasCost(player,cost)) return ['limited','Recursos insuficientes'];
  return ['available','Disponível'];
}
function technologyCost(player,node) {
  return costFor(node.key==='age'?{...player,stage:node.stage-1}:player,'tech',node.key);
}
function technologyMark(state) {
  return '<span class="tech-mark" aria-hidden="true">'+TECH_STATES[state].mark+'</span>';
}
function technologyProgress(node) {
  return '<progress class="tech-progress" data-tech-progress="'+node.id+'" max="100" value="0" aria-label="Andamento da pesquisa"></progress>';
}
function technologyNode(node,lane) {
  const {state,label}=node;
  const short=TECH_STATES[state].short;
  const selected=selectedResearchId===node.id;
  return '<button type="button" class="tech-node '+state+'" data-tree-node="'+node.id+'" data-select-tech="'+node.id+'" style="grid-column:'+lane+'"'+
    (node.previous?' data-previous="'+node.previous+'"':'')+' aria-pressed="'+selected+'" aria-label="'+
    safe(node.name+' · '+short+(label===short?'':' · '+label))+'">'+
    '<span class="tech-symbol"><span class="tech-diamond"><canvas width="28" height="28" data-command-icon="'+(RESEARCH_ICONS[node.key]||'research')+
    '" aria-hidden="true"></canvas></span>'+technologyMark(state)+'</span><span class="tech-name">'+safe(node.name)+'</span>'+
    '<span class="tech-state">'+short+'</span>'+
    (state==='working'?'<span class="tech-node-progress" aria-hidden="true">'+technologyProgress(node)+'</span>':'')+'</button>';
}
function renderTechnologyDetail(node) {
  const detail=$('researchDetail');
  if(!node) {updateMarkup(detail,'');return;}
  const {state,label,cost}=node;
  const button=state==='available'?
    '<button class="research-buy" data-research-tech="'+node.key+'" data-research-stage="'+node.stage+'" aria-label="Pesquisar '+
      safe(node.name)+'">Pesquisar <span aria-hidden="true">↓</span></button>':'';
  const progress=state==='working'?'<div class="tech-detail-progress">'+technologyProgress(node)+'<span aria-hidden="true"></span></div>':'';
  updateMarkup(detail,'<span class="tech-detail-status '+state+'">'+technologyMark(state)+safe(label)+'</span><h3>'+safe(node.name)+'</h3>'+
    '<p>'+safe(node.description)+'</p>'+progress+(state==='complete'||state==='working'||state==='queued'?'':'<div class="tech-cost">'+costSummary(cost)+'</div>')+button);
}
function renderTechnologyProgress(panel,nodes) {
  const tasks=new Map(nodes.filter(node=>node.state==='working').map(node=>[node.id,node.task]));
  for(const bar of panel.querySelectorAll('[data-tech-progress]')) {
    const task=tasks.get(bar.dataset.techProgress);
    const percent=Math.round(progressForTask(task)*100);
    bar.value=percent;
    if(bar.nextElementSibling) bar.nextElementSibling.textContent=percent+'% · '+Math.ceil(task.left)+' s';
  }
}
function renderResearchQueue(building,player) {
  const footer=$('researchQueue');
  const jobs=building.queue.map((task,index)=>({task,index})).filter(entry=>entry.task.type==='tech');
  footer.hidden=!jobs.length;
  if(!jobs.length) return;
  const content='<h3>Pesquisas na fila desta instalação</h3><div class="research-job-list">'+jobs.map(({task,index})=>{
    return '<article class="research-job '+(index===0?'working':'queued')+'"><div><strong>'+safe(taskName(player,task))+'</strong><span></span></div>'+
      '<progress max="100" value="0" aria-label="Andamento da pesquisa"></progress>'+
      '<button class="quiet" data-cancel-job="'+tokenForTask(task)+'" aria-label="Cancelar '+safe(taskName(player,task))+'">Cancelar</button></article>';
  }).join('')+'</div>';
  const focused=footer.contains(document.activeElement)?document.activeElement.dataset.cancelJob:null;
  if(updateMarkup(footer,content)&&focused) footer.querySelector('[data-cancel-job="'+focused+'"]')?.focus({preventScroll:true});
  for(const [i,card] of [...footer.querySelectorAll('.research-job')].entries()) {
    const {task,index}=jobs[i];
    const progress=Math.round(progressForTask(task)*100);
    card.querySelector('progress').value=progress;
    card.querySelector('span').textContent=index===0?progress+'% · '+Math.ceil(task.left)+' s':tokenStatus(player,task,index);
  }
}
function researchConnector(ctx,origin,to,layout) {
  const start=origin.getBoundingClientRect(),end=to.getBoundingClientRect();
  const x=(start.left+start.right)/2-layout.left,y=start.bottom-layout.top;
  const nextY=end.top-layout.top-2;
  if(nextY<=y) return;
  ctx.beginPath();
  ctx.moveTo(x,y);ctx.lineTo(x,nextY);
  ctx.stroke();
  ctx.beginPath();ctx.moveTo(x-3,nextY-4);ctx.lineTo(x,nextY);ctx.lineTo(x+3,nextY-4);ctx.stroke();
}
function drawResearchLinks() {
  const tree=$('researchGraph'),art=$('researchLinks');
  const bounds=tree.getBoundingClientRect();
  if(!bounds.width||!bounds.height) return;
  const ratio=Math.min(devicePixelRatio||1,2);
  art.width=Math.ceil(bounds.width*ratio);art.height=Math.ceil(bounds.height*ratio);
  const ctx=art.getContext('2d');ctx.scale(ratio,ratio);ctx.lineWidth=1.15;
  const nodes=new Map([...tree.querySelectorAll('[data-tree-node]')].map(el=>[el.dataset.treeNode,el]));
  for(let stage=2;stage<=4;stage++) {
    const header=nodes.get('stage-'+stage);
    ctx.strokeStyle=header.classList.contains('reached')?'#67bfb8ad':'#42617d9a';
    researchConnector(ctx,nodes.get('stage-'+(stage-1)),header,bounds);
  }
  for(const node of tree.querySelectorAll('[data-previous]')) {
    const previous=nodes.get(node.dataset.previous);
    if(!previous) continue;
    const locked=node.classList.contains('locked');
    ctx.strokeStyle=locked?'#627a9b97':node.classList.contains('working')?'#d58a4dcf':'#83bcabd0';
    ctx.setLineDash(locked?[3,4]:[]);
    researchConnector(ctx,previous,node.querySelector('.tech-diamond'),bounds);
  }
}
function refreshResearch() {
  const panel=$('researchPanel');
  if(!panel.open) return;
  const building=at(researchFacilityId),player=human();
  if(!alive(building)||building.owner!==player.id) {
    panel.close();
    toast('A instalação de pesquisa foi perdida.','warn');
    return;
  }
  $('researchSubtitle').textContent=BUILD[building.kind].name+' · Estágio '+ROMAN_STAGES[player.stage-1]+' de '+ROMAN_STAGES[game.config.maxStage-1];
  updateMarkup($('researchStock'),RES.map((resource,index)=>'<span title="'+resource.name+'">'+gem(index)+
    '<b>'+number(player.bank[index])+'</b> <span>'+resource.short+'</span></span>').join(''));
  const nodes=researchNodes(building,player).map(node=>{
    const cost=technologyCost(player,node);
    const [state,label,task]=technologyState(building,player,node,cost);
    return {...node,cost,state,label,task};
  });
  const {lanes,count}=researchLanes(nodes);
  $('researchGraph').style.setProperty('--research-lanes',Math.max(1,count));
  if(!nodes.some(node=>node.id===selectedResearchId)) {
    selectedResearchId=(nodes.find(node=>node.state==='available')||nodes[0])?.id;
  }
  const html=range(4,index=>{
    const stage=index+1,reached=stage<=player.stage;
    const status=stage>game.config.maxStage?'Fora do teto':stage===player.stage?'Estágio atual':reached?'Alcançado':'Bloqueado';
    return '<section class="research-tier" data-stage="'+stage+'"><header class="tech-stage'+(reached?' reached':'')+'" data-tree-node="stage-'+stage+'">'+
      '<strong>Estágio '+ROMAN_STAGES[index]+'</strong><span>'+status+'</span></header><div class="tech-row">'+
      nodes.filter(node=>node.stage===stage).sort((a,b)=>lanes.get(a.id)-lanes.get(b.id))
        .map(node=>technologyNode(node,lanes.get(node.id))).join('')+'</div></section>';
  }).join('');
  const columns=$('researchColumns');
  const focused=columns.contains(document.activeElement)?document.activeElement.closest('[data-tree-node]')?.dataset.treeNode:null;
  const changed=updateMarkup(columns,html);
  if(changed) {
    for(const canvas of columns.querySelectorAll('[data-command-icon]')) drawCommandIcon(canvas,player.civ);
    if(focused) columns.querySelector('[data-select-tech="'+focused+'"]')?.focus({preventScroll:true});
  }
  renderTechnologyDetail(nodes.find(node=>node.id===selectedResearchId));
  renderTechnologyProgress(panel,nodes);
  renderResearchQueue(building,player);
  if(changed) drawResearchLinks();
}
function openResearch(building) {
  if(!alive(building)||building.owner!==human().id||building.build<1||!facilityTechnologies(building.kind,human().civ).length) return;
  researchFacilityId=building.id;
  selectedResearchId=null;
  ui.keys.clear();
  closeOrbitSettings();closeQuick();
  const art=$('researchFacilityIcon'),ctx=art.getContext('2d');
  ctx.clearRect(0,0,art.width,art.height);
  ctx.imageSmoothingEnabled=false;
  ctx.drawImage(shipSprite(human().civ,building.kind,true),0,0,art.width,art.height);
  $('researchPanel').showModal();
  $('researchScroll').scrollTop=0;
  refreshResearch();
  drawResearchLinks();
}
$('researchPanel').addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(!button) return;
  if(button.dataset.cancelJob) {
    cancelTaskToken(button.dataset.cancelJob);
    return;
  }
  if(button.dataset.selectTech) {
    selectedResearchId=button.dataset.selectTech;
    refreshResearch();
    return;
  }
  const key=button.dataset.researchTech;
  if(!key) return;
  const building=at(researchFacilityId),player=human();
  if(!alive(building)||building.owner!==player.id) return;
  if(key==='age'&&Number(button.dataset.researchStage)!==player.stage+1) return;
  if(orderProduction(building,'tech',key)) refreshHud(true);
  refreshResearch();
});
$('researchPanel').addEventListener('close',()=>{
  researchFacilityId=null;
  if(game&&!$('operation').hidden) $('world').focus({preventScroll:true});
});
window.addEventListener('resize',()=>{if($('researchPanel').open) drawResearchLinks();});
