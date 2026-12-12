import type { Cue } from './battle.ts';

// Short, synthesized voices. A shared mix and rate limits keep big volleys under control.
export class Score {
  private ctx?: AudioContext;
  private mix?: GainNode;
  private noise?: AudioBuffer;
  private last = new Map<string, number>();
  private beat = 0;
  private next = 0;
  private enabled = false;

  enable(on: boolean) {
    this.enabled = on;
    if (!on) {
      void this.ctx?.suspend().catch(() => {});
      return;
    }
    if (!window.AudioContext) return;
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext());
      this.mix = ctx.createGain();
      this.mix.gain.value = 0.52;
      this.mix.connect(ctx.destination);
      this.noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.6), ctx.sampleRate);
      const a = this.noise.getChannelData(0);
      for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
    }
    void this.ctx.resume().catch(() => {});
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
    if (t - (this.last.get(sound) ?? -1) < (sound === 'hit' ? 0.095 : 0.075)) return;
    this.last.set(sound, t);
    const chord = (tones: number[], step = 0.081) =>
      tones.forEach((n, i) => this.note(n, n * 1.002, 0.76, 0.149, 'triangle', i * step));
    switch (sound) {
      case 'cast':
        this.note(640, 1440, 0.155, 0.072);
        this.note(2800, 640, 0.174, 0.061, 'noise');
        break;
      case 'hit':
        this.note(201, 78, 0.11, 0.086, 'triangle');
        break;
      case 'chime':
        this.note(1260, 640, 0.149, 0.066);
        this.note(2000, 462, 0.12, 0.118, 'noise');
        break;
      case 'gate':
        chord([440, 659, 880]);
        break;
      case 'chest':
        chord([587, 880, 1175, 1760]);
        break;
      case 'star':
        this.note(80, 880, 0.89, 0.18, 'triangle');
        chord([440, 554, 659, 880, 1108, 1318]);
        break;
      case 'warning':
        this.note(311, 261, 0.41, 0.17, 'triangle');
        this.note(311, 261, 0.38, 0.16, 'triangle', 0.25);
        break;
      case 'smash':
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
        chord([294, 370, 440, 587, 740, 880, 1175], 0.135);
        break;
      case 'lose':
        chord([330, 294, 220, 147], 0.21);
        break;
    }
  }
  music(boss: boolean) {
    const t = this.ctx?.currentTime;
    if (!this.enabled || t == null || t < this.next) return;
    this.next = t + (boss ? 0.232 : 0.309);
    const i = this.beat++ % 32;
    const base = [146.83, 116.54, 174.61, 130.81][Math.floor(i / 8)];
    if (!(i % 4)) this.note(base / 2, base / 2, 1.6, 0.135, 'triangle');
    if (!(i % 2) || i % 8 === 7) {
      const f = base * [2, 1, 3, 2, 4, 2, 3, 2.25][i % 8];
      this.note(f, f, 0.85, 0.067, 'triangle');
      this.note(f * 2, f * 2, 0.42, 0.026);
    }
    if (!(i % 4) || (boss && i % 4 === 2)) this.note(109, 51, 0.223, 0.131);
  }
}
