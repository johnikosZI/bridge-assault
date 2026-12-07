// Soft toy instruments. All sound starts with a gesture and suspends when play is hidden.
export function makeSounds(onPlaybackChange) {
  let ctx, master, water, playbackElement, muted = false;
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
        noise.connect(filter); water=gain(filter,0,master); noise.start();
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
  return {
    wake, playing,
    spray(active) { if(water) water.gain.setTargetAtTime(active && !muted ? 0.48 : 0,ctx.currentTime,.05); },
    quack() { tone(430,230,.12,0,.42,'triangle');tone(480,250,.14,.16,.32,'triangle'); },
    horn() { tone(250,234,.2,0,.38,'triangle');tone(320,305,.22,0,.22,'triangle'); },
    bell() { tone(740,737,.7,0,.6);tone(1480,1470,.4,0,.15); },
    clear() { tone(480,380,.15,0,.26,'triangle');tone(660,665,.3,.15,.36);tone(880,890,.45,.29,.34); },
    mute(value) {
      muted = value;
      if (master) master.gain.setTargetAtTime(value ? 0 : .24, ctx.currentTime, .02);
      if (value) playbackElement?.pause();
      updateControl();
    },
    sleep() {
      playbackElement?.pause();
      if (ctx) void ctx.suspend().catch(() => {});
    }
  };
}
