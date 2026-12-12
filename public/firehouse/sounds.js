import { narrator } from './narration.js';

// Soft toy instruments. All sound starts with a gesture and suspends when play is hidden.
export function makeSounds() {
  let ctx, master, mix, voice, water, playbackElement, muted = false;
  let sprayFallback, engine, engineLevel, steam;
  let hissing=false;
  const recordings = new Map();
  // CC0 field recordings, edited for this game:
  // Truck by wesleywestmusic: https://freesound.org/s/680686/
  // Garden hose by deleted_user_7146007: https://freesound.org/s/383713/
  // Duck by squashy555, excerpt by Mikes-MultiMedia: https://freesound.org/s/418509/
  // Garage door by AlienXXX: https://freesound.org/s/802083/
  // Wooden train whistle by timgormly: https://freesound.org/s/162803/
  // Added sounds and music, all CC0 (see credits.txt):
  // Splashes and bubbles by rubberduck: https://opengameart.org/content/40-cc0-water-splash-slime-sfx
  // Bell chime by PWL: https://opengameart.org/content/bell-dingschimes
  // Sparkle and yay by Kenney: https://opengameart.org/content/interface-sounds
  // Music "Happy Clappy Loop" by OwlishMedia: https://opengameart.org/content/happy-clappy-loop
  let music, musicLevel, parade=false, musicOn=true, voiceOn=true;
  let beat=0, nextBeat=0;
  try{
    musicOn=localStorage.getItem('splash-ding-music')!=='off';
    voiceOn=localStorage.getItem('splash-ding-pip')!=='off';
  }catch{}
  function musicVolume(){
    if(musicLevel)musicLevel.gain.setTargetAtTime(parade && musicOn ? .29 : 0,ctx.currentTime,.24);
  }
  // A quiet, unhurried music box. Leave rests for the hose, Pip and the water organ.
  const tune=[
    [60,64,67,72,76,0,74,0], [57,64,69,72,0,0,67,0],
    [53,60,65,69,72,69,0,0], [55,62,67,71,74,0,0,0],
    [60,67,76,74,72,0,67,0], [57,64,69,0,72,76,0,0],
    [53,60,69,72,71,0,67,0], [55,62,67,0,60,0,0,0]
  ];
  function musicTick(celebrate,busy){
    if(!ctx || muted || ctx.state!=='running')return;
    if(parade!==celebrate){parade=celebrate;musicVolume();}
    if(ctx.currentTime<nextBeat)return;
    nextBeat=ctx.currentTime+.345;
    const step=beat%8,bar=tune[Math.floor(beat/8)%tune.length];
    const note=bar[step];
    beat=(beat+1)%128;
    if(!musicOn || parade || busy || voice.talking() || !note)return;
    const hz=440*2**((note-69)/12);
    tone(hz,hz,.82,0,.074);
    tone(hz*2.01,hz*2,.25,0,.018);
    if(step===0)tone(hz/2,hz/2,1.45,0,.063,'triangle');
    if(step===4 && beat>64)tone(hz*1.5,hz*1.5,.64,.12,.035);
  }
  function preference(key,value){
    if(key==='music'){musicOn=value;musicVolume();}
    else {voiceOn=value;voice?.setEnabled(value);}
    try{localStorage.setItem('splash-ding-'+key,value?'on':'off');}catch{}
  }
  const MUSIC_SECONDS = 17.4406;
  function pick(...names) { return names[Math.floor(Math.random() * names.length)]; }
  async function loadMusic() {
    try {
      const response = await fetch('./music.mp3');
      if (!response.ok) return;
      const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
      music = ctx.createBufferSource();
      music.buffer = buffer;
      music.loop = true;
      // Skip MP3 encoder padding so the loop has no gap where the browser leaves it in.
      const lead = buffer.duration - MUSIC_SECONDS > .02 ? 1105 / 44100 : 0;
      music.loopStart = lead;
      music.loopEnd = Math.min(buffer.duration, lead + MUSIC_SECONDS);
      musicLevel = gain(music, 0, mix);
      music.start(ctx.currentTime + .05, lead);
      musicVolume();
    } catch { /* Play continues without music. */ }
  }
  async function loadRecording(name) {
    try {
      const response = await fetch('./audio/' + name + '.wav');
      if (!response.ok) return;
      const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
      recordings.set(name, buffer);
      if (name === 'hose') {
        const spray = ctx.createBufferSource();
        spray.buffer = buffer;
        spray.loop = true;
        const sprayLevel = gain(spray, 0, water);
        spray.start();
        sprayLevel.gain.setTargetAtTime(1, ctx.currentTime, .025);
        sprayFallback.gain.setTargetAtTime(0, ctx.currentTime, .025);
      }
    } catch { /* The synthesized cues keep working during a slow or offline first visit. */ }
  }
  const appleTouchDevice = /iPad|iPhone|iPod/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function playing() {
    return !muted && ctx?.state === 'running';
  }
  function enablePlayback() {
    if (!appleTouchDevice) return;
    try {
      if (navigator.audioSession) {
        navigator.audioSession.type = 'playback';
        if (navigator.audioSession.type === 'playback') return;
      }
    } catch { /* Older WebKit uses a media element for the playback session. */ }
    if (!playbackElement) {
      playbackElement = new Audio('./quiet.wav');
      playbackElement.loop = true;
      playbackElement.setAttribute('playsinline', '');
    }
    if (playbackElement.paused) void playbackElement.play().catch(() => {});
  }
  function gain(node, level, dest) {
    const g = ctx.createGain();
    g.gain.value = level;
    node.connect(g).connect(dest);
    return g;
  }
  function wake() {
    if (muted || document.hidden) return;
    try {
      enablePlayback();
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = ctx.createGain();
        master.gain.value = 0.24;
        master.connect(ctx.destination);
        mix=ctx.createGain();mix.connect(master);
        voice=narrator(ctx,master,active=>mix.gain.setTargetAtTime(active ? .31 : 1,ctx.currentTime,active ? .025 : .14));
        voice.setEnabled(voiceOn);
        const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i=0; i<data.length; i++) data[i] = Math.random()*2-1;
        const noise=ctx.createBufferSource(), filter=ctx.createBiquadFilter();
        noise.buffer=buffer; noise.loop=true; filter.type='bandpass'; filter.frequency.value=1350; filter.Q.value=0.65;
        water = ctx.createGain();
        water.gain.value = 0;
        water.connect(mix);
        const steamFilter = ctx.createBiquadFilter();
        steamFilter.type = 'highpass';
        steamFilter.frequency.value = 3200;
        noise.connect(steamFilter);
        steam = gain(steamFilter, 0, mix);
        noise.connect(filter);
        sprayFallback = gain(filter, 1, water);
        noise.start();
        for (const name of ['truck', 'duck', 'hose', 'garage', 'whistle',
          'splash1', 'splash2', 'splash3', 'bubble1', 'bubble2', 'chime', 'yay', 'sparkle']) void loadRecording(name);
        void loadMusic();
      }
      if (ctx.state !== 'running') void ctx.resume().catch(() => {});
    } catch { /* Touch play also works on devices with audio disabled. */ }
  }
  function tone(hz, end, duration, delay=0, volume=0.5, type='sine') {
    if (!ctx || muted) return;
    const t=ctx.currentTime+delay, osc=ctx.createOscillator(), g=gain(osc,0,mix);
    osc.type=type; osc.frequency.setValueAtTime(hz,t); osc.frequency.exponentialRampToValueAtTime(end,t+duration);
    g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(volume,t+.014); g.gain.exponentialRampToValueAtTime(.001,t+duration);
    osc.start(t); osc.stop(t+duration+.01);
    osc.onended=()=>{osc.disconnect();g.disconnect();};
  }
  // Speed and distance follow the same normalized trip time as the truck artwork.
  function drive(progress) {
    if (progress === null || muted || !ctx || ctx.state !== 'running') {
      if (engine) {
        engineLevel.gain.setTargetAtTime(0, ctx.currentTime, .025);
        engine.stop(ctx.currentTime + .12);
        engine = null;
      }
      return;
    }
    if (!engine) {
      const truck = recordings.get('truck');
      if (truck) {
        engine = ctx.createBufferSource();
        engine.buffer = truck;
        engine.loop = true;
      } else {
        engine = ctx.createOscillator();
        engine.type = 'triangle';
      }
      engineLevel = gain(engine, 0, mix);
      const source = engine, level = engineLevel;
      source.onended = () => { source.disconnect(); level.disconnect(); };
      source.start();
    }
    const speed = 4 * progress * (1 - progress);
    const rate = .87 + .42 * speed - .07 * progress;
    if (engine.playbackRate) engine.playbackRate.value = rate;
    else engine.frequency.value = 107 * rate;
    const level = (.55 + .25 * speed) * (1 - .55 * progress);
    engineLevel.gain.setTargetAtTime(engine.buffer ? level : level * .24, ctx.currentTime, .045);
  }
  function playRecording(name, volume, rate=1) {
    const buffer = recordings.get(name);
    if (!ctx || muted || !buffer) return false;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    const level = gain(source, volume, mix);
    source.onended = () => { source.disconnect(); level.disconnect(); };
    source.start();
    return true;
  }
  function hiss(active) {
    if (!steam || active===hissing) return;
    hissing=active;
    steam.gain.setTargetAtTime(active ? .17 : 0, ctx.currentTime, active ? .06 : .11);
  }
  return {
    wake, playing, drive, hiss, musicTick, preference,
    get musicOn(){return musicOn;},get voiceOn(){return voiceOn;},get speechOn(){return voiceOn&&!muted;},
    say(...words){if(!muted)voice?.say(...words);},
    speakDino(...words){if(!muted)voice?.dino(...words);},
    dinoEffect(word){
      if(word==='roar'){
        for(const [factor,level] of [[1,.49],[1.025,.26],[2,.18],[3,.13]]){
          tone(139*factor,245*factor,.29,0,level,'triangle');
          tone(237*factor,114*factor,.74,.18,level,'triangle');
        }
      }else if(word==='stomp'||word==='drum'){
        for(const delay of [0,.49,.86]){
          tone(164,59,.31,delay,.76);
          tone(235,142,.1,delay,.28,'triangle');
        }
      }else if(word==='jump'||word==='egg'||word==='ball'){
        tone(282,751,.36,0,.42);tone(752,371,.36,.34,.32);
      }else if(word==='sleep'||word==='nest'||word==='blanket'){
        tone(588,575,.53,0,.21);tone(440,432,.85,.36,.26);
      }else if(word==='splash'||word==='water')this.puddle(1);
      else if(word==='blink'||word==='leaf'||word==='berry')this.pop(0);
      else {tone(435,605,.26,0,.23);tone(669,873,.25,.17,.2);}
    },
    quiet(){voice?.stop();},
    talking(){return !!voice?.talking();},
    success(index){
      const f=[523.25,659.26,784][index];
      tone(f,f,.42,0,.34);tone(f*2.03,f*2,.18,0,.085);
      if(index===2){tone(1046.5,1046.5,.63,.17,.24);tone(1318,1318,.59,.26,.11);}
    },
    roll(){
      // A short, soft two-note fire engine call, only on departure.
      tone(493,661,.34,0,.2,'triangle');tone(661,493,.43,.29,.17,'triangle');
    },
    quack() {
      if (playRecording('duck', .94, .96+Math.random()*.08)) return;
      tone(430,230,.12,0,.42,'triangle');tone(480,250,.14,.16,.32,'triangle');
    },
    pipe(key) {
      const hz=[262,330,392,440,523][key];tone(hz*.93,hz,.55,0,.55);tone(hz*2.04,hz*2,.32,0,.21);tone(hz*3,hz*3,.24,.025,.1);
    },
    sunshine() {if(playRecording('yay',.7))return;tone(523,540,.24,0,.28);tone(659,680,.25,.11,.21);tone(784,800,.33,.23,.19);},
    pop(key) {if(playRecording(pick('bubble1','bubble2'),.75,.9+key*.06))return;tone(620+key*75,250,.09,0,.32);},
    puddle(key) {if(playRecording(pick('splash1','splash2','splash3'),.6,.92+key*.05+Math.random()*.08))return;tone(165+key*64,76,.14,0,.38);tone(790,320,.09,.06,.17);},
    friend(place,index) {
      const rate=[.93,1,1.09][index];
      if(place==='rail' && playRecording('whistle',.4,rate))return;
      if(place==='farm' && playRecording('duck',.55,rate))return;
      const base={farm:410,bakery:800,harbor:208,garden:740,rail:495}[place]*rate;
      tone(base,base*1.02,.30,0,.38,place==='harbor'?'triangle':'sine');
      tone(base*1.5,base*1.49,.28,.10,.21);
    },
    garage() {
      if (!playRecording('garage', .8)) tone(174,100,.32,0,.18,'triangle');
    },
    patter() {
      const pitch=620+Math.random()*250;
      tone(pitch,pitch*.76,.054,0,.22);tone(pitch*1.71,pitch*1.6,.035,.062,.13);
    },
    shine() { if(playRecording('sparkle',.55,.95+Math.random()*.1))return;tone(990,1000,.16,0,.27);tone(1320,1320,.26,.09,.19); },
    oven() { tone(1060,1054,.66,0,.56);tone(2530,2510,.27,0,.16); },
    spray(active) { if(water) water.gain.setTargetAtTime(active ? .5 : 0,ctx.currentTime,.05); },
    horn() { tone(250,234,.2,0,.38,'triangle');tone(320,305,.22,0,.22,'triangle'); },
    bell() { if(playRecording('chime',.7))return;tone(740,737,.7,0,.6);tone(1480,1470,.4,0,.15); },
    clear() { if(playRecording('chime',.60,1.12))return;tone(480,380,.15,0,.26,'triangle');tone(660,665,.3,.15,.36);tone(880,890,.45,.29,.34); },
    mute(value) {
      muted = value;
      if (master) master.gain.setTargetAtTime(value ? 0 : .24, ctx.currentTime, .02);
      if (value) {voice?.stop();playbackElement?.pause();}
    },
    sleep() {
      voice?.stop();
      hiss(false);
      drive(null);
      playbackElement?.pause();
      if (ctx) void ctx.suspend().catch(() => {});
    }
  };
}
