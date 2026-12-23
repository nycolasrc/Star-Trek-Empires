let audioContext=null;
let audioOutput=null;
const builtInSounds={
  attack:{url:'/*RED_ALERT*/'},
  meteor:{url:'/*YELLOW_ALERT*/'},
  ionStorm:{url:'/*ION_STORM*/'},
  survey:{url:'/*SURVEY_COMPLETE*/'},
  shortage:{url:'/*BLUE_ALERT*/'}
};
let planetSoundUntil=0;
let lastCombatSound=-Infinity;
let soundDatabase;
const resultMusicUrl='/*RESULT_MUSIC*/';
let resultMusicBuffer=null;
let resultMusic=null;
const customSounds=new Map();
const editingSounds=new Set();
const CUSTOM_SOUND_LABELS={attack:'Alerta vermelho',meteor:'Alerta amarelo',survey:'Escaneamento concluído',contact:'Primeiro contato'};
const SOUND_EFFECTS={
  info:{tones:[395,565]},
  warn:{tones:[265,185],wave:'triangle'},
  scan:{tones:[485,650,965]},
  contact:{tones:[330,493,659,990]},
  meteor:{tones:[670,510,370],spacing:.18,length:.29,sweep:.74,volume:.16},
  attack:{tones:[880,545,880,545],wave:'triangle',spacing:.11,length:.14,volume:.15}
};

function getSoundContext() {
  const AudioEngine=window.AudioContext||window.webkitAudioContext;
  if(AudioEngine&&(!audioContext||audioContext.state==='closed')) {
    audioContext=new AudioEngine();
    planetSoundUntil=0;
    audioOutput=audioContext.createGain();
    audioOutput.gain.value=prefs.sound?1:0;
    audioOutput.connect(audioContext.destination);
  }
  return audioContext;
}
function setSoundEnabled(enabled) {
  prefs.sound=enabled;
  savePrefs();
  if(audioOutput) audioOutput.gain.value=enabled?1:0;
  if(enabled) return unlockAudio();
}
function prepareBuiltInSound(effect,context) {
  effect.decoding??=fetch(effect.url).then(response=>response.arrayBuffer())
    .then(bytes=>context.decodeAudioData(bytes)).then(buffer=>effect.buffer=buffer).catch(()=>null);
  return effect.decoding;
}
function prepareSound(effect,context) {
  if(!effect.decoding) effect.decoding=effect.file.arrayBuffer().then(bytes=>context.decodeAudioData(bytes))
    .then(buffer=>effect.buffer=buffer).catch(()=>null);
  return effect.decoding;
}
async function unlockAudio() {
  if(!prefs.sound) return false;
  try {
    const context=getSoundContext();
    if(!context) return false;
    for(const effect of Object.values(builtInSounds)) prepareBuiltInSound(effect,context);
    for(const effect of customSounds.values()) prepareSound(effect,context);
    if(context.state!=='running') await context.resume();
    if(context.state!=='running') return false;
    startResultMusic(context);
    return true;
  } catch {return false;}
}
function startResultMusic(context) {
  const track=resultMusic;
  if(!track||track.source||track.loading) return;
  track.loading=true;
  resultMusicBuffer??=fetch(resultMusicUrl).then(response=>response.arrayBuffer())
    .then(bytes=>context.decodeAudioData(bytes)).catch(()=>{
      resultMusicBuffer=null;
      return null;
    });
  resultMusicBuffer.then(buffer=>{
    track.loading=false;
    if(!buffer||resultMusic!==track||!prefs.sound||context.state!=='running') return;
    const source=context.createBufferSource();
    const gain=context.createGain();
    source.buffer=buffer;
    gain.gain.value=.65;
    source.connect(gain).connect(audioOutput);
    source.addEventListener('ended',()=>{
      track.finished=true;
      source.disconnect();gain.disconnect();
    },{once:true});
    source.start();
    track.source=source;
  }).catch(()=>{});
}
function playResultMusic() {
  if(resultMusic) return;
  resultMusic={source:null,loading:false,finished:false};
  unlockAudio();
}
function stopResultMusic() {
  const track=resultMusic;
  resultMusic=null;
  if(track?.source&&!track.finished) track.source.stop();
}
document.addEventListener('pointerdown',()=>{if(!$('operation').hidden) unlockAudio();},{passive:true});

async function useSoundStore(mode,operation) {
  soundDatabase??=new Promise((resolve,reject)=>{
    const open=indexedDB.open('star-trek-empires-audio',1);
    open.onupgradeneeded=()=>open.result.createObjectStore('effects',{keyPath:'kind'});
    open.onsuccess=()=>resolve(open.result);
    open.onerror=()=>reject(open.error);
  });
  const database=await soundDatabase;
  return new Promise((resolve,reject)=>{
    const transaction=database.transaction('effects',mode);
    const request=operation(transaction.objectStore('effects'));
    transaction.oncomplete=()=>resolve(request.result);
    transaction.onabort=()=>reject(transaction.error);
  });
}
const savedSounds=useSoundStore('readonly',store=>store.getAll()).then(records=>{
  for(const effect of records) {
    if(!Object.hasOwn(CUSTOM_SOUND_LABELS,effect.kind)) continue;
    customSounds.set(effect.kind,effect);
    if(audioContext) prepareSound(effect,audioContext);
  }
  refreshSoundSettings();
}).catch(()=>{});

// Use one audio clock for local play and bursts of notices received over LAN.
function playSound(type) {
  if(type===null||!prefs.sound||!audioContext||audioContext.state!=='running') return false;
  const time=audioContext.currentTime;
  const planet=type==='planetDestroyed';
  if(planet) {
    if(time<planetSoundUntil) return false;
    type='survey';
    const effect=customSounds.get(type)??builtInSounds[type];
    if(!effect.buffer&&effect.decoding&&!effect.failed) {
      const context=audioContext;
      planetSoundUntil=Infinity;
      effect.decoding.catch(()=>null).then(()=>{
        if(context!==audioContext) return;
        effect.failed=!effect.buffer;
        planetSoundUntil=0;
        playSound('planetDestroyed');
      });
      return true;
    }
  }
  const buffer=customSounds.get(type)?.buffer??builtInSounds[type]?.buffer;
  if(buffer) {
    const source=audioContext.createBufferSource(),gain=audioContext.createGain();
    source.buffer=buffer;
    gain.gain.value=type==='survey' ? .4 : .55;
    source.connect(gain).connect(audioOutput);
    const duration=Math.min(buffer.duration,6);
    source.start(time,0,duration);
    if(planet) planetSoundUntil=time+duration;
    return true;
  }
  const {tones,wave='sine',spacing=.095,length=.18,sweep=1,volume=.055}=SOUND_EFFECTS[type==='survey'?'scan':type]||SOUND_EFFECTS.info;
  for(const [i,pitch] of tones.entries()) {
    const oscillator=audioContext.createOscillator(), gain=audioContext.createGain();
    const start=time+i*spacing,stop=start+length+i*.013;
    oscillator.type=wave;
    oscillator.frequency.setValueAtTime(pitch,start);
    if(sweep!==1) oscillator.frequency.exponentialRampToValueAtTime(pitch*sweep,stop);
    gain.gain.setValueAtTime(.001,start);gain.gain.linearRampToValueAtTime(type==='survey' ? volume*.73 : volume,start+.028);
    gain.gain.exponentialRampToValueAtTime(.001,stop);
    oscillator.connect(gain);gain.connect(audioOutput);
    oscillator.start(start);oscillator.stop(stop);
    if(planet) planetSoundUntil=stop;
  }
  return true;
}
function playCombat(civ,kind) {
  if(!prefs.sound||!audioContext||audioContext.state!=='running'||$('operation').hidden) return;
  const start=audioContext.currentTime;
  if(start-lastCombatSound<.19) return;
  lastCombatSound=start;
  const duration=kind==='torpedo'?.21:.115;
  const oscillator=audioContext.createOscillator(),gain=audioContext.createGain();
  oscillator.type=['sine','triangle','sawtooth','sine','triangle'][civ];
  const pitch=[670,210,128,915,515][civ];
  oscillator.frequency.setValueAtTime(pitch,start);
  oscillator.frequency.exponentialRampToValueAtTime(pitch*[.87,.45,1.75,.67,.72][civ],start+duration);
  gain.gain.setValueAtTime(.017,start);
  gain.gain.exponentialRampToValueAtTime(.001,start+duration);
  oscillator.connect(gain);gain.connect(audioOutput);
  oscillator.start(start);oscillator.stop(start+duration);
}

function soundSettingsMarkup() {
  const rows=Object.entries(CUSTOM_SOUND_LABELS).map(([kind,label])=>{
    const effect=customSounds.get(kind),busy=editingSounds.has(kind);
    return '<div class="sound-row" data-sound-row="'+kind+'"><div><strong>'+label+'</strong><small data-sound-name>'+
      safe(effect?.file.name||'Som padrão')+'</small></div><div class="sound-actions">'+
      '<input id="sound-file-'+kind+'" type="file" accept="audio/*,.mp3,.wav,.ogg" data-sound-file="'+kind+'" hidden>'+
      '<button type="button" data-sound-choice="'+kind+'" aria-label="Escolher arquivo para '+label+'"'+(busy?' disabled':'')+'>Escolher arquivo</button>'+
      '<button type="button" data-sound-preview="'+kind+'" aria-label="Ouvir '+label+'"'+(busy?' disabled':'')+'>Ouvir</button>'+
      '<button type="button" data-sound-reset="'+kind+'" aria-label="Restaurar som padrão de '+label+'"'+(!effect||busy?' disabled':'')+'>Restaurar</button></div></div>';
  }).join('');
  return '<article class="pane sound-settings"><h3>Efeitos personalizados</h3><p>Escolha arquivos MP3, WAV ou OGG de até 5 MB. Os efeitos ficam salvos neste navegador.</p>'+
    rows+'<p id="soundSettingsStatus" role="status"></p></article>';
}
function refreshSoundSettings() {
  for(const row of library.querySelectorAll('[data-sound-row]')) {
    const kind=row.dataset.soundRow,effect=customSounds.get(kind),busy=editingSounds.has(kind);
    row.querySelector('[data-sound-name]').textContent=effect?.file.name||'Som padrão';
    row.querySelector('[data-sound-choice]').disabled=busy;
    row.querySelector('[data-sound-preview]').disabled=busy;
    row.querySelector('[data-sound-reset]').disabled=busy||!effect;
  }
}
function soundSettingsStatus(text) {
  const status=$('soundSettingsStatus');
  if(status) status.textContent=text;
}
async function changeSound(kind,file) {
  if(editingSounds.has(kind)) return;
  editingSounds.add(kind);
  refreshSoundSettings();
  try {
    await savedSounds;
    if(file) {
      if(file.size>5*1024*1024) throw Error('Escolha um arquivo de até 5 MB.');
      const context=getSoundContext();
      const effect={kind,file};
      if(!context||!await prepareSound(effect,context)) throw Error('O navegador não conseguiu ler esse áudio. Experimente MP3, WAV ou OGG.');
      await useSoundStore('readwrite',store=>store.put({kind,file}));
      customSounds.set(kind,effect);
    } else {
      await useSoundStore('readwrite',store=>store.delete(kind));
      customSounds.delete(kind);
    }
    soundSettingsStatus(CUSTOM_SOUND_LABELS[kind]+(file?' · áudio salvo.':' · som padrão restaurado.'));
  } catch(error) {
    soundSettingsStatus(error instanceof Error&&error.name==='Error'?error.message:'O navegador não conseguiu salvar a mudança.');
  } finally {
    editingSounds.delete(kind);
    refreshSoundSettings();
  }
}
library.addEventListener('change',event=>{
  const input=event.target,kind=input.dataset.soundFile;
  if(!kind||!input.files.length) return;
  const [file]=input.files;
  input.value='';
  changeSound(kind,file);
});
library.addEventListener('click',async event=>{
  const button=event.target.closest('button');
  if(!button) return;
  const {soundChoice,soundPreview,soundReset}=button.dataset;
  if(soundChoice) $('sound-file-'+soundChoice).click();
  if(soundReset) changeSound(soundReset,null);
  if(soundPreview) {
    if(!prefs.sound) {soundSettingsStatus('Ative Efeitos sonoros para ouvir.');return;}
    if(!await unlockAudio()) {soundSettingsStatus('O navegador não iniciou o áudio.');return;}
    await savedSounds;
    const effect=customSounds.get(soundPreview);
    if(effect) await prepareSound(effect,audioContext);
    else if(builtInSounds[soundPreview]) await prepareBuiltInSound(builtInSounds[soundPreview],audioContext);
    playSound(soundPreview);
  }
});
