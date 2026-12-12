import type { Cue } from './battle.ts';

const recordings = [
  'arc',
  'coins',
  'metal_1',
  'shield_block',
  'step_1',
  'step_2',
  'shatter',
  'mace_slam',
  'swing',
  'rubble',
  'ice_chip',
  'sizzle',
  'archers',
  'quiver',
  'clasp',
  'rush',
  'ring',
] as const;
type Recording = (typeof recordings)[number];

// The synth voices respond immediately while the short recordings decode.
export class Score {
  private ctx?: AudioContext;
  private mix?: GainNode;
  private noise?: AudioBuffer;
  private last = new Map<string, number>();
  private beat = 0;
  private next = 0;
  private enabled = false;
  private playback?: HTMLAudioElement;
  private samples = new Map<Recording, AudioBuffer>();
  private foot = false;

  private mobilePlayback() {
    if (
      !/iPhone|iPad|iPod/.test(navigator.userAgent) &&
      !(navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    )
      return;
    try {
      const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
      if (session) {
        session.type = 'playback';
        if (session.type === 'playback') return;
      }
    } catch {
      /* Older WebKit can use the media element below. */
    }
    if (!this.playback) {
      this.playback = new Audio('./audio/quiet.wav');
      this.playback.loop = true;
      this.playback.setAttribute('playsinline', '');
    }
    if (this.playback.paused) void this.playback.play().catch(() => {});
  }
  private async load(ctx: AudioContext, name: Recording) {
    try {
      const file = await fetch('./audio/' + name + '.mp3');
      if (file.ok) this.samples.set(name, await ctx.decodeAudioData(await file.arrayBuffer()));
    } catch {
      /* The procedural voice still plays. */
    }
  }
  private sample(name: Recording, volume: number, rate = 1) {
    const buf = this.samples.get(name);
    if (!buf) return;
    const ctx = this.ctx!;
    const node = ctx.createBufferSource();
    node.buffer = buf;
    node.playbackRate.value = rate;
    const level = ctx.createGain();
    level.gain.value = volume;
    node.connect(level).connect(this.mix!);
    node.start();
  }

  enable(on: boolean) {
    this.enabled = on;
    if (!on) {
      this.playback?.pause();
      if (this.mix) this.mix.gain.value = 0;
      void this.ctx?.suspend().catch(() => {});
      return;
    }
    if (!window.AudioContext || document.hidden) return;
    try {
      this.mobilePlayback();
      if (!this.ctx) {
        const ctx = (this.ctx = new AudioContext());
        this.mix = ctx.createGain();
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -14;
        limiter.ratio.value = 5;
        limiter.attack.value = 0.003;
        limiter.release.value = 0.16;
        this.mix.connect(limiter).connect(ctx.destination);
        for (const name of recordings) void this.load(ctx, name);
        this.noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.6), ctx.sampleRate);
        const a = this.noise.getChannelData(0);
        for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
      }
      this.mix!.gain.value = 0.89;
      this.last.clear();
      void this.ctx.resume().catch(() => {});
    } catch {
      this.enabled = false;
    }
  }
  wake() {
    if (this.enabled && this.ctx?.state !== 'running') this.enable(true);
  }
  leave() {
    this.playback?.pause();
  }
  private note(
    hz: number,
    to: number,
    len: number,
    volume: number,
    wave: OscillatorType | 'noise' = 'sine',
    delay = 0,
  ) {
    const ctx = this.ctx!;
    const now = ctx.currentTime + delay;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + len);
    gain.connect(this.mix!);
    if (wave === 'noise') {
      const src = ctx.createBufferSource();
      src.buffer = this.noise!;
      const filter = ctx.createBiquadFilter();
      filter.frequency.setValueAtTime(hz, now);
      filter.frequency.exponentialRampToValueAtTime(to, now + len);
      src.connect(filter).connect(gain);
      src.start(now);
      src.stop(now + len);
    } else {
      const src = ctx.createOscillator();
      src.type = wave;
      src.frequency.setValueAtTime(hz, now);
      src.frequency.exponentialRampToValueAtTime(to, now + len);
      src.connect(gain);
      src.start(now);
      src.stop(now + len);
    }
  }
  play(sound: Cue) {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    const spacing = sound === 'bow' ? 0.158 : sound === 'hit' ? 0.095 : 0.075;
    if (t - (this.last.get(sound) ?? -1) < spacing) return;
    this.last.set(sound, t);
    const chord = (tones: number[], step = 0.081) =>
      tones.forEach((n, i) => this.note(n, n * 1.002, 0.76, 0.149, 'triangle', i * step));
    switch (sound) {
      case 'burst':
        this.sample('rubble', 0.46, 1.24);
        this.sample('sizzle', 0.27);
        this.note(202, 39, 0.31, 0.25);
        break;
      case 'blink':
        this.sample('rush', 0.46, 1.35);
        chord([780, 1046, 1318], 0.048);
        break;
      case 'chain':
        this.sample('arc', 0.5, 1.65);
        this.sample('ice_chip', 0.34);
        this.note(1310, 132, 0.18, 0.085, 'triangle');
        break;
      case 'menu':
        this.note(518, 640, 0.143, 0.17, 'triangle');
        this.note(1030, 1040, 0.22, 0.078, 'sine', 0.055);
        break;
      case 'shop':
        this.sample('coins', 0.57);
        chord([523, 784, 1046]);
        break;
      case 'equip':
        this.sample('clasp', 0.68);
        this.note(740, 1046, 0.45, 0.18, 'triangle');
        break;
      case 'bow':
        // A single recording already contains a group of archers. Rapid
        // Volley shots share the tail so they don't drown out incoming hazards.
        this.sample('archers', 0.33, 1.18 + Math.random() * 0.17);
        this.note(305, 102, 0.108, 0.096, 'triangle');
        break;
      case 'hammer':
        this.sample('rush', 0.4, 0.7);
        this.sample('metal_1', 0.174, 0.73);
        this.note(169, 66, 0.25, 0.195);
        break;
      case 'coin':
        this.note(987, 987, 0.13, 0.196);
        this.note(1480, 1480, 0.35, 0.112, 'sine', 0.06);
        break;
      case 'march':
        this.sample('metal_1', 0.27, 0.65);
        this.note(140, 55, 0.18, 0.13, 'triangle');
        this.note(117, 49, 0.21, 0.12, 'triangle', 0.13);
        break;
      case 'step':
        this.foot = !this.foot;
        this.sample(this.foot ? 'step_1' : 'step_2', 0.18);
        this.note(132, 65, 0.095, 0.084, 'triangle');
        break;
      case 'flap':
        this.sample('swing', 0.32, 0.85);
        this.note(1587, 635, 0.26, 0.081);
        break;
      case 'wall':
        this.sample('rubble', 0.42);
        this.note(126, 80, 0.42, 0.15);
        break;
      case 'thief':
        this.note(831, 345, 0.45, 0.14, 'triangle');
        this.note(623, 189, 0.61, 0.155, 'triangle', 0.165);
        break;
      case 'fire':
        this.sample('sizzle', 0.54, 0.8);
        this.note(3150, 117, 0.55, 0.45, 'noise');
        this.note(184, 58, 0.27, 0.31);
        break;
      case 'hex':
        this.sample('shatter', 0.42);
        this.note(1100, 87, 0.41, 0.171, 'triangle');
        break;
      case 'block':
        this.sample('shield_block', 0.59);
        this.note(730, 359, 0.5, 0.145);
        break;
      case 'dodge':
        this.sample('swing', 0.28, 1.2);
        chord([660, 988]);
        break;
      case 'volley':
        this.sample('quiver', 0.54);
        chord([587, 740, 880, 1175, 1480], 0.056);
        break;
      case 'shield':
        this.sample('shield_block', 0.5);
        chord([196, 294, 392, 494, 587], 0.105);
        break;
      case 'cast':
        this.sample('arc', 0.143, 1.16);
        this.note(640, 1440, 0.155, 0.072);
        this.note(2800, 640, 0.174, 0.061, 'noise');
        break;
      case 'swarm':
        this.sample('rush', 0.31, 0.79);
        this.note(200, 470, 0.19, 0.09, 'triangle');
        this.note(160, 390, 0.26, 0.066, 'triangle', 0.14);
        break;
      case 'relic':
        chord([659, 988, 1318, 1976], 0.058);
        break;
      case 'chill':
        this.sample('shatter', 0.22, 1.54);
        break;
      case 'hit':
        this.sample('ice_chip', 0.161, 1.2 + Math.random() * 0.38);
        this.note(201, 78, 0.11, 0.086, 'triangle');
        break;
      case 'scatter':
        this.sample('ice_chip', 0.11, 0.72 + Math.random() * 0.23);
        this.note(205, 48, 0.13, 0.094, 'triangle');
        break;
      case 'chime':
        this.note(1260, 640, 0.149, 0.066);
        this.note(2000, 462, 0.12, 0.118, 'noise');
        break;
      case 'gate':
        chord([440, 659, 880]);
        break;
      case 'chest':
        this.sample('coins', 0.63);
        chord([587, 880, 1175, 1760]);
        break;
      case 'star':
        this.note(80, 880, 0.89, 0.18, 'triangle');
        chord([440, 554, 659, 880, 1108, 1318]);
        break;
      case 'roll':
        this.sample('ring', 0.57, 0.79);
        this.sample('rush', 0.33, 0.72);
        this.note(420, 1750, 0.47, 0.08, 'noise', 0.09);
        break;
      case 'warning':
        this.note(311, 261, 0.41, 0.17, 'triangle');
        this.note(311, 261, 0.38, 0.16, 'triangle', 0.25);
        break;
      case 'smash':
        this.sample('mace_slam', 0.69);
        this.note(148, 34, 0.54, 0.42);
        this.note(2100, 135, 0.58, 0.39, 'noise');
        break;
      case 'hurt':
        this.note(370, 78, 0.46, 0.21, 'sawtooth');
        break;
      case 'boss':
        this.note(113, 73, 0.92, 0.29, 'sawtooth');
        this.note(921, 211, 0.59, 0.21, 'noise');
        break;
      case 'win':
        this.sample('coins', 0.53);
        chord([294, 370, 440, 587, 740, 880, 1175], 0.135);
        break;
      case 'lose':
        chord([330, 294, 220, 147], 0.21);
        break;
    }
  }
  music(boss: boolean, realm: number, expedition: boolean, room?: string) {
    const t = this.ctx?.currentTime;
    if (!this.enabled || t == null || t < this.next) return;
    if (room) {
      const i = this.beat++ % 16;
      const web = room === 'spider';
      const safe = room === 'village';
      this.next = t + (web ? 0.166 : safe ? 0.29 : 0.221);
      const root = (
        safe ? [164.81, 196, 220, 146.83] : web ? [98, 92.5, 82.41, 77.78] : [130.81, 110, 103.83, 98]
      )[Math.floor(i / 4)];
      if (!(i % 4)) this.note(root, root * 0.996, 1.15, 0.135, 'triangle');
      if (web) {
        if (i % 3 === 0) this.note(73.42, 40, 0.19, 0.13);
        if (i % 4 === 1) this.note(root * 4, root * 3, 0.55, 0.044, 'triangle');
      } else {
        const f = root * (safe ? [2, 3, 5, 4, 3, 2, 4, 3] : [2, 1.5, 2, 3, 4, 3, 2, 1.5])[i % 8];
        this.note(f, f * 1.002, 0.45, 0.06, 'triangle');
        if (i % 2 === 0) this.note(f * 2, f * 2.001, 0.83, 0.03, 'sine', 0.07);
      }
      return;
    }
    const pace = [1, 1.06, 0.94, 1.09, 0.86, 1.12, 1.04, 0.91][realm];
    this.next = t + (boss ? 0.232 : expedition ? 0.265 : 0.309) * pace;
    const i = this.beat++ % 32;
    const key = [1, 1.125, 0.75, 1.333, 1.25, 0.889, 1.5, 0.667][realm];
    const base =
      key * (boss ? [146.83, 155.56, 116.54, 110] : [146.83, 116.54, 174.61, 130.81])[Math.floor(i / 8)];
    if (!(i % 8)) {
      for (const harmonic of [1, 1.5, 2, 2.99]) {
        this.note(base * harmonic, base * harmonic * 1.003, 3.25, 0.052, 'triangle');
      }
    }
    if (i % 4 === 1 || i % 4 === 3) {
      const melody = [3, 4, 4.5, 4, 5, 4, 3, 2.25, 2, 3, 4, 5, 4, 3, 2.25, 3][Math.floor(i / 2)] * base;
      this.note(melody * 0.991, melody, realm === 4 ? 0.21 : 0.84, 0.056);
      if (realm === 1 || realm === 6) this.note(melody * 2, melody * 2.008, 1.2, 0.025, 'sine', 0.104);
      if (realm === 3 || realm === 5) this.note(melody * 0.51, melody * 0.75, 0.63, 0.045, 'triangle', 0.165);
      if (realm === 2 || realm === 7) this.note(base, base / 2, 0.38, 0.072, 'triangle', 0.115);
    }
    if (!(i % 4)) this.note(base / 2, base / 2, 1.6, 0.135, 'triangle');
    if (!(i % 2) || i % 8 === 7) {
      const f = base * [2, 1, 3, 2, 4, 2, 3, 2.25][i % 8];
      this.note(f, f, 0.85, 0.067, 'triangle');
      this.note(f * 2, f * 2, 0.42, 0.026);
    }
    if (!(i % 4) || ((boss || expedition) && i % 4 === 2)) this.note(109, 51, 0.223, 0.131);
  }
}
