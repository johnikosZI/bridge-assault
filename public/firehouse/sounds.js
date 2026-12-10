// Soft toy instruments. All sound starts with a gesture and suspends when play is hidden.
export function makeSounds(onPlaybackChange) {
  let ctx, master, water, playbackElement, muted = false;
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
  let music, musicLevel;
  const MUSIC_SECONDS = 17.4406, MUSIC_VOLUME = .34;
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
      musicLevel = gain(music, 0, master);
      music.start(ctx.currentTime + .05, lead);
      musicLevel.gain.setTargetAtTime(MUSIC_VOLUME, ctx.currentTime, .8);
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
        const mix = gain(spray, 0, water);
        spray.start();
        mix.gain.setTargetAtTime(1, ctx.currentTime, .025);
        sprayFallback.gain.setTargetAtTime(0, ctx.currentTime, .025);
      }
    } catch { /* The synthesized cues keep working during a slow or offline first visit. */ }
  }
  const appleTouchDevice = /iPad|iPhone|iPod/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function playing() {
    return !muted && ctx?.state === 'running';
  }
  function updateControl() {
    onPlaybackChange(playing());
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
        ctx.addEventListener('statechange', updateControl);
        master = ctx.createGain();
        master.gain.value = 0.24;
        master.connect(ctx.destination);
        const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i=0; i<data.length; i++) data[i] = Math.random()*2-1;
        const noise=ctx.createBufferSource(), filter=ctx.createBiquadFilter();
        noise.buffer=buffer; noise.loop=true; filter.type='bandpass'; filter.frequency.value=1350; filter.Q.value=0.65;
        water = ctx.createGain();
        water.gain.value = 0;
        water.connect(master);
        const steamFilter = ctx.createBiquadFilter();
        steamFilter.type = 'highpass';
        steamFilter.frequency.value = 3200;
        noise.connect(steamFilter);
        steam = gain(steamFilter, 0, master);
        noise.connect(filter);
        sprayFallback = gain(filter, 1, water);
        noise.start();
        for (const name of ['truck', 'duck', 'hose', 'garage', 'whistle',
          'splash1', 'splash2', 'splash3', 'bubble1', 'bubble2', 'chime', 'yay', 'sparkle']) void loadRecording(name);
        void loadMusic();
      }
      if (ctx.state !== 'running') void ctx.resume().catch(() => {});
      updateControl();
    } catch { /* Touch play also works on devices with audio disabled. */ }
  }
  function tone(hz, end, duration, delay=0, volume=0.5, type='sine') {
    if (!ctx || muted) return;
    const t=ctx.currentTime+delay, osc=ctx.createOscillator(), g=gain(osc,0,master);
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
      engineLevel = gain(engine, 0, master);
      const source = engine, level = engineLevel;
      source.onended = () => { source.disconnect(); level.disconnect(); };
      source.start();
    }
    const speed = 4 * progress * (1 - progress);
    const rate = .87 + .42 * speed - .07 * progress;
    if (engine.playbackRate) engine.playbackRate.value = rate;
    else engine.frequency.value = 107 * rate;
    const level = (.64 + .5 * speed) * (1 - .55 * progress);
    engineLevel.gain.setTargetAtTime(engine.buffer ? level : level * .24, ctx.currentTime, .045);
  }
  function playRecording(name, volume, rate=1) {
    const buffer = recordings.get(name);
    if (!ctx || muted || !buffer) return false;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    const level = gain(source, volume, master);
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
    wake, playing, drive, hiss,
    quack() {
      if (playRecording('duck', .94, .96+Math.random()*.08)) return;
      tone(430,230,.12,0,.42,'triangle');tone(480,250,.14,.16,.32,'triangle');
    },
    pipe(key) {
      const hz=[262,330,392,440,523][key];tone(hz,hz,.43,0,.46,'triangle');tone(hz*2,hz*2,.26,0,.15);
    },
    sunshine() {if(playRecording('yay',.7))return;tone(523,540,.24,0,.28);tone(659,680,.25,.11,.21);tone(784,800,.33,.23,.19);},
    pop(key) {if(playRecording(pick('bubble1','bubble2'),.75,.9+key*.06))return;tone(620+key*75,250,.09,0,.32);},
    puddle(key) {if(playRecording(pick('splash1','splash2','splash3'),.6,.92+key*.05+Math.random()*.08))return;tone(165+key*64,76,.14,0,.38);tone(790,320,.09,.06,.17);},
    friend(place,index) {
      const rate=[.93,1,1.09][index];
      if(place==='rail' && playRecording('whistle',.62,rate))return;
      if(place==='farm' && playRecording('duck',.85,rate))return;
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
    spray(active) { if(water) water.gain.setTargetAtTime(active ? .71 : 0,ctx.currentTime,.05); },
    horn() { tone(250,234,.2,0,.38,'triangle');tone(320,305,.22,0,.22,'triangle'); },
    bell() { if(playRecording('chime',.7))return;tone(740,737,.7,0,.6);tone(1480,1470,.4,0,.15); },
    clear() { if(playRecording('chime',.75,1.12)){playRecording('yay',.5);return;}tone(480,380,.15,0,.26,'triangle');tone(660,665,.3,.15,.36);tone(880,890,.45,.29,.34); },
    mute(value) {
      muted = value;
      if (master) master.gain.setTargetAtTime(value ? 0 : .24, ctx.currentTime, .02);
      if (value) playbackElement?.pause();
      updateControl();
    },
    sleep() {
      hiss(false);
      drive(null);
      playbackElement?.pause();
      if (ctx) void ctx.suspend().catch(() => {});
    }
  };
}
