import { narrator } from '../dino-ride/narrator.js';
import { soundtrack } from './music.js';

const roars = [
  new URL('./roars/chomp.wav', import.meta.url),
  new URL('./roars/cyclops.wav', import.meta.url),
  new URL('./roars/vamp.wav', import.meta.url),
  new URL('./roars/sea-beast.wav', import.meta.url),
  new URL('./roars/bones.wav', import.meta.url),
  new URL('./roars/yeti.wav', import.meta.url),
];

// Local synth: cartoon glissandos, a little engine and reward arpeggios.
const voices = {
  burp: [158, 41, 0.53, 'sawtooth'],
  laugh: [463, 876, 0.14, 'triangle'],
  sneeze: [840, 185, 0.21, 'sawtooth'],
  snore: [68, 148, 0.65, 'triangle'],
  bones: [788, 176, 0.09, 'triangle'],
  crash: [198, 46, 0.2, 'sawtooth'],
  pumpkin: [175, 42, 0.21, 'sawtooth'],
  ghost: [480, 1200, 0.38],
  potty: [122, 38, 0.41, 'sawtooth'],
  cake: [330, 70, 0.18],
  jelly: [158, 620, 0.28],
  chicken: [750, 490, 0.12, 'triangle'],
  duck: [410, 255, 0.18, 'square'],
  fish: [300, 990, 0.11],
  alien: [900, 430, 0.18, 'square'],
  cheese: [200, 57, 0.34, 'sawtooth'],
  hop: [170, 620, 0.32],
  land: [105, 35, 0.18, 'triangle'],
  ramp: [110, 1030, 0.6],
  tap: [470, 780, 0.09],
};
export function sound(playback, bank) {
  const level = 0.68;
  let ctx, master, engine, motor, music, dadVoice;
  let muted = false,
    driving = false,
    track = null;
  const clips = new Map();
  let growl,
    request = 0;
  function stopRoar() {
    request++;
    growl?.stop();
    growl = null;
  }
  function prepare(monster) {
    if (muted || clips.has(monster)) return;
    const clip = fetch(roars[monster])
      .then((response) => {
        if (!response.ok) throw new Error('Roar unavailable');
        return response.arrayBuffer();
      })
      .catch(() => {
        clips.delete(monster);
        return null;
      });
    clips.set(monster, clip);
  }
  async function roar(monster) {
    if (!ctx || muted || document.hidden) return;
    stopRoar();
    const current = request;
    prepare(monster);
    try {
      const clip = await clips.get(monster);
      if (!clip) return;
      const buffer = clip instanceof ArrayBuffer ? await ctx.decodeAudioData(clip.slice(0)) : clip;
      clips.set(monster, buffer);
      if (request !== current) return;
      growl = ctx.createBufferSource();
      growl.buffer = buffer;
      growl.playbackRate.value = 0.94 + Math.random() * 0.12;
      growl.connect(master);
      music.duck(buffer.duration * 0.63);
      growl.start();
    } catch {
      clips.delete(monster);
    }
  }
  function sync() {
    music?.update(track, driving && !muted && !document.hidden);
  }
  function start() {
    if (muted || document.hidden) return;
    playback.start();
    try {
      if (!ctx || ctx.state === 'closed') {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = ctx.createGain();
        master.gain.value = level;
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -7;
        limiter.ratio.value = 12;
        master.connect(limiter).connect(ctx.destination);
        music = soundtrack(ctx, master);
        dadVoice = narrator(ctx, master, bank, window.speechSynthesis);
        engine = ctx.createOscillator();
        engine.type = 'triangle';
        motor = ctx.createGain();
        motor.gain.value = 0;
        engine.connect(motor).connect(master);
        engine.start();
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
      sync();
    } catch {
      // A disabled audio device must not prevent the player from driving.
    }
  }
  function sleep() {
    stopRoar();
    playback.stop();
    sync();
    if (ctx && ctx.state !== 'closed') ctx.suspend().catch(() => {});
  }
  function tone(a, b, length, type = 'sine', delay = 0, volume = 0.32) {
    if (!ctx || muted || document.hidden || ctx.state === 'closed') return;
    const o = ctx.createOscillator(),
      gain = ctx.createGain(),
      t = ctx.currentTime + delay;
    o.type = type;
    o.frequency.setValueAtTime(a, t);
    o.frequency.exponentialRampToValueAtTime(b, t + length);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(type === 'square' ? 0.13 : volume, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t + length + 0.055);
    o.connect(gain).connect(master);
    o.start(t);
    o.stop(t + length + 0.07);
  }
  function play(name) {
    if (muted || !ctx || document.hidden) return;
    if (
      name === 'laugh' ||
      name === 'bones' ||
      name === 'burp' ||
      name === 'snore' ||
      name === 'crash' ||
      name === 'sneeze'
    ) {
      const [low, high, d, type] = voices[name];
      for (let j = 0; j < 4; j++)
        tone(low * (1 + 0.24 * Math.sin(j * 2)), high, d, type, j * d * (name === 'laugh' ? 1.13 : 0.38), 0.23);
      return;
    }
    if (name === 'win') {
      [523, 659, 784, 1047, 1318].forEach((n, i) => tone(n, n, 0.37, 'triangle', i * 0.092, 0.44));
    } else {
      tone(...voices[name]);
      if (['duck', 'chicken', 'fish', 'alien'].includes(name)) {
        const [a, b, length, type] = voices[name];
        tone(a * 1.23, b * 0.95, length * 1.6, type, length * 0.84);
      }
      if (name === 'potty' || name === 'cheese')
        for (let i = 0; i < 7; i++) tone(110 - i * 6, 48, 0.065, 'square', i * 0.054);
      if (name === 'jelly' || name === 'ghost') tone(voices[name][1], 155, 0.32, 'sine', 0.13);
    }
  }
  function rev(speed) {
    if (!engine || (muted && speed)) return;
    engine.frequency.setTargetAtTime(48 + speed * 3.8, ctx.currentTime, 0.06);
    motor.gain.setTargetAtTime(speed > 1 ? 0.063 : 0, ctx.currentTime, 0.06);
  }
  return {
    start,
    play,
    rev,
    sleep,
    prepare,
    roar,
    quietDad() {
      dadVoice?.clear();
    },
    dad() {
      if (!muted && dadVoice) {
        music.duck(3.6);
        dadVoice.say(['sundae'], 'Hey! Who covered me in ice cream?', 'prank', 1.03);
      }
    },
    race(course, running) {
      track = course;
      driving = running;
      if (!running) {
        dadVoice?.clear();
        stopRoar();
        rev(0);
      }
      sync();
    },
    mute(value) {
      muted = value;
      if (master) master.gain.value = value ? 0 : level;
      if (muted) {
        dadVoice?.clear();
        stopRoar();
        rev(0);
        playback.stop();
        sync();
      }
    },
  };
}
