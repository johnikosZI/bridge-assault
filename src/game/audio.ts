// Minimal valid 1-sample silent PCM WAV data URI (44-byte header + 2 silent bytes).
// Playing a looping silent HTMLAudioElement inside a user gesture switches iOS Safari's
// AVAudioSession from "ambient" (silenced by the physical Silent/Ringer switch) to "playback",
// allowing WebAudio AudioContext SFX to be heard even when Silent Mode is ON.
const SILENT_WAV_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

type SfxKey =
  | 'shot_1'
  | 'shot_2'
  | 'shot_heavy'
  | 'shot_sniper'
  | 'laser_pulse'
  | 'airstrike'
  | 'metal_1'
  | 'metal_2'
  | 'mace_slam'
  | 'explosion_small'
  | 'explosion_big'
  | 'gate_pos'
  | 'gate_big'
  | 'gate_neg'
  | 'powerup'
  | 'victory'
  | 'defeat';

const BASE = import.meta.env.BASE_URL;

const SFX_FILES: Record<SfxKey, string> = {
  shot_1: `${BASE}sfx/shot_1.mp3`,
  shot_2: `${BASE}sfx/shot_2.mp3`,
  shot_heavy: `${BASE}sfx/shot_heavy.mp3`,
  shot_sniper: `${BASE}sfx/shot_sniper.mp3`,
  laser_pulse: `${BASE}sfx/laser_pulse.mp3`,
  airstrike: `${BASE}sfx/airstrike.mp3`,
  metal_1: `${BASE}sfx/metal_1.mp3`,
  metal_2: `${BASE}sfx/metal_2.mp3`,
  mace_slam: `${BASE}sfx/mace_slam.mp3`,
  explosion_small: `${BASE}sfx/explosion_small.mp3`,
  explosion_big: `${BASE}sfx/explosion_big.mp3`,
  gate_pos: `${BASE}sfx/gate_pos.mp3`,
  gate_big: `${BASE}sfx/gate_big.mp3`,
  gate_neg: `${BASE}sfx/gate_neg.mp3`,
  powerup: `${BASE}sfx/powerup.mp3`,
  victory: `${BASE}sfx/victory.mp3`,
  defeat: `${BASE}sfx/defeat.mp3`,
};

/**
 * Polyphony cap. A multi-kill used to start a fresh voice for every shot, hit, zap and blast on top of
 * the ones still ringing: 30-40 WebAudio sources mixing at once on a phone, each one two or three
 * nodes built on the main thread mid-frame. Routine sounds (gunfire, metal hits, zaps, small blasts)
 * stop stacking at the soft cap, where one more is inaudible anyway; set-piece sounds may use the
 * rest of the headroom up to the hard cap.
 */
const VOICE_SOFT_CAP = 10;
const VOICE_HARD_CAP = 20;

class SoundEngine {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private iosAudioEl: HTMLAudioElement | null = null;
  private iosPlaybackActive = false;

  private buffers = new Map<SfxKey, AudioBuffer>();
  private loadingStarted = false;

  private muted = false;
  private unlocked = false;
  private lastShotAt = 0;
  private lastHitAt = 0;
  private lastGateAt = 0;
  private lastLaserAt = 0;
  private lastExplosionAt = 0;
  private gateStreak = 0;
  private lastStreakTime = 0;
  private lastZapAt = 0;
  private lastSawAt = 0;
  private lastBreachAt = -10;
  private lastBreachImpactAt = -10;
  private noiseBuffer: AudioBuffer | null = null;
  /** AudioContext end times of the voices currently sounding (pruned in place, never reallocated). */
  private voiceEnds: number[] = [];

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(muted ? 0 : 0.95, this.ctx.currentTime);
    }
    if (this.iosAudioEl) {
      if (muted) {
        this.iosAudioEl.pause();
        this.iosPlaybackActive = false;
      } else {
        this.activateIosPlaybackSession();
      }
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  private activateIosPlaybackSession(): void {
    if (this.muted) return;
    try {
      const nav = navigator as unknown as { audioSession?: { type?: string } };
      if (nav.audioSession && nav.audioSession.type !== 'playback') {
        nav.audioSession.type = 'playback';
      }
    } catch {
      // Ignore if AudioSession API is unavailable
    }

    try {
      if (!this.iosAudioEl) {
        const el = document.createElement('audio');
        el.src = SILENT_WAV_URI;
        el.loop = true;
        el.preload = 'auto';
        el.setAttribute('playsinline', '');
        el.setAttribute('webkit-playsinline', '');
        el.volume = 0.01;
        this.iosAudioEl = el;
      }
      if (!this.iosPlaybackActive || this.iosAudioEl.paused) {
        const playPromise = this.iosAudioEl.play();
        if (playPromise && typeof playPromise.then === 'function') {
          playPromise
            .then(() => {
              this.iosPlaybackActive = true;
            })
            .catch(() => {
              // Retry on next gesture
            });
        } else {
          this.iosPlaybackActive = true;
        }
      }
    } catch {
      // Ignore audio element errors
    }
  }

  private preloadBuffers(): void {
    if (this.loadingStarted || !this.ctx) return;
    this.loadingStarted = true;
    const ctx = this.ctx;

    for (const [key, url] of Object.entries(SFX_FILES) as Array<[SfxKey, string]>) {
      fetch(url)
        .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(`HTTP ${res.status}`))))
        .then((arr) => ctx.decodeAudioData(arr))
        .then((buf) => {
          this.buffers.set(key, buf);
        })
        .catch(() => {
          // Graceful fallback if an individual sample fails to load
        });
    }
  }

  /**
   * Reliable unlock for iOS Safari, Android Chrome, and Desktop browsers.
   * Must be invoked inside touchstart / touchend / pointerdown / click gestures.
   */
  unlock(): void {
    try {
      this.activateIosPlaybackSession();

      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();

        // Dynamics compressor keeps intense combat mixes punchy without clipping phone speakers
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -10;
        this.compressor.knee.value = 14;
        this.compressor.ratio.value = 6;
        this.compressor.attack.value = 0.004;
        this.compressor.release.value = 0.14;

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.95;

        this.compressor.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
        this.preloadBuffers();
      }

      const state = this.ctx.state as string;
      if (state === 'suspended' || state === 'interrupted') {
        void this.ctx.resume();
      }

      if (this.ctx && (!this.unlocked || state !== 'running')) {
        const buffer = this.ctx.createBuffer(1, 1, 22050);
        const src = this.ctx.createBufferSource();
        src.buffer = buffer;
        src.connect(this.compressor ?? this.ctx.destination);
        src.start(0);
        this.unlocked = (this.ctx.state as string) === 'running';
      }
    } catch {
      // Ignore audio errors on restricted environments
    }
  }

  private ready(): { ctx: AudioContext; out: AudioNode } | null {
    if (this.muted || !this.ctx || !this.compressor) return null;
    const state = this.ctx.state as string;
    if (state !== 'running') {
      void this.ctx.resume();
      return null;
    }
    return { ctx: this.ctx, out: this.compressor };
  }

  /**
   * Reserves a voice lasting `duration` seconds from `startAt`. Returns false when the mix is already
   * full (`routine` sounds give up at the soft cap). Time-based, so no `onended` callbacks to miss.
   */
  private claimVoice(now: number, startAt: number, duration: number, routine: boolean): boolean {
    const ends = this.voiceEnds;
    let live = 0;
    for (let i = 0; i < ends.length; i++) {
      if (ends[i] > now) ends[live++] = ends[i];
    }
    ends.length = live;
    if (live >= (routine ? VOICE_SOFT_CAP : VOICE_HARD_CAP)) return false;
    ends.push(startAt + duration);
    return true;
  }

  /** Returns true when the sound is handled (played, or deliberately dropped by the polyphony cap). */
  private playSample(key: SfxKey, volume = 0.7, playbackRate = 1.0, routine = false): boolean {
    const audio = this.ready();
    if (!audio) return false;
    const buf = this.buffers.get(key);
    if (!buf) return false;

    const { ctx, out } = audio;
    const now = ctx.currentTime;
    if (!this.claimVoice(now, now, buf.duration / playbackRate, routine)) return true;
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = buf;
    src.playbackRate.value = playbackRate;
    gain.gain.value = volume;

    src.connect(gain);
    gain.connect(out);
    src.start(0);
    return true;
  }

  playShot(kind: 'normal' | 'heavy' | 'sniper' = 'normal'): void {
    const audio = this.ready();
    if (!audio) return;
    const now = audio.ctx.currentTime;
    const cooldown = kind === 'sniper' ? 0.14 : kind === 'heavy' ? 0.085 : 0.072;
    if (now - this.lastShotAt < cooldown) return;
    this.lastShotAt = now;

    if (kind === 'sniper') {
      const rate = 0.96 + Math.random() * 0.08;
      if (this.playSample('shot_sniper', 0.52, rate, true)) return;
    } else if (kind === 'heavy') {
      const rate = 0.95 + Math.random() * 0.12;
      if (this.playSample('shot_heavy', 0.42, rate, true)) return;
    } else {
      const key: SfxKey = Math.random() > 0.5 ? 'shot_1' : 'shot_2';
      const rate = 0.94 + Math.random() * 0.14;
      if (this.playSample(key, 0.24, rate, true)) return;
    }

    // Fallback synth while samples finish decoding
    const { ctx, out } = audio;
    if (!this.claimVoice(now, now, 0.06, true)) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = kind === 'normal' ? 'triangle' : 'sawtooth';
    osc.frequency.setValueAtTime(kind === 'sniper' ? 920 : 320, now);
    osc.frequency.exponentialRampToValueAtTime(70, now + 0.05);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playLaserPulse(): void {
    const audio = this.ready();
    if (!audio) return;
    const now = audio.ctx.currentTime;
    if (now - this.lastLaserAt < 0.14) return;
    this.lastLaserAt = now;

    this.playSample('laser_pulse', 0.34, 0.95 + Math.random() * 0.12, true);
  }

  playAirstrikeRoar(): void {
    if (this.playSample('airstrike', 0.68, 1.0)) return;
  }

  playGatePositive(big = false): void {
    const audio = this.ready();
    if (!audio) return;
    const now = audio.ctx.currentTime;
    if (!big && now - this.lastGateAt < 0.05) return;
    this.lastGateAt = now;

    if (now - this.lastStreakTime < 0.6) {
      this.gateStreak = Math.min(this.gateStreak + 1, 16);
    } else {
      this.gateStreak = 0;
    }
    this.lastStreakTime = now;

    if (big) {
      this.playSample('gate_big', 0.65, 1.0);
    } else {
      const pitch = 0.96 * Math.pow(1.04, this.gateStreak);
      this.playSample('gate_pos', 0.44, pitch, true);
    }
  }

  playGateNegative(): void {
    this.playSample('gate_neg', 0.58, 1.0);
  }

  playMetalHit(): void {
    const audio = this.ready();
    if (!audio) return;
    const now = audio.ctx.currentTime;
    if (now - this.lastHitAt < 0.065) return;
    this.lastHitAt = now;

    const key: SfxKey = Math.random() > 0.5 ? 'metal_1' : 'metal_2';
    this.playSample(key, 0.22, 0.92 + Math.random() * 0.2, true);
  }

  playMaceSlam(): void {
    this.playSample('mace_slam', 0.85, 0.9 + Math.random() * 0.14);
  }

  playExplosion(big = false): void {
    const audio = this.ready();
    if (!audio) return;
    const now = audio.ctx.currentTime;
    if (!big && now - this.lastExplosionAt < 0.09) return;
    this.lastExplosionAt = now;

    if (big) {
      this.playSample('explosion_big', 0.82, 0.95 + Math.random() * 0.1);
    } else {
      this.playSample('explosion_small', 0.54, 0.92 + Math.random() * 0.16, true);
    }
  }

  // -------------------------------------------------------------------------
  // CRAZY EXPANSION accents: lightweight WebAudio synth layered over the HD samples.
  // Everything is routed through the same compressor -> master gain chain.
  // -------------------------------------------------------------------------

  private getNoise(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer;
    const len = Math.floor(ctx.sampleRate * 0.6);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buf;
    return buf;
  }

  /** Filtered noise burst (crackle / whoosh / rumble). */
  private noiseBurst(
    audio: { ctx: AudioContext; out: AudioNode },
    type: BiquadFilterType,
    freqFrom: number,
    freqTo: number,
    duration: number,
    volume: number,
    q = 1.2,
    delay = 0
  ): void {
    const { ctx, out } = audio;
    const t0 = ctx.currentTime + delay;
    if (!this.claimVoice(ctx.currentTime, t0, duration + 0.03, false)) return;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoise(ctx);
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(freqFrom, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), t0 + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume, t0 + Math.min(0.02, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(t0, Math.random() * 0.3);
    src.stop(t0 + duration + 0.03);
  }

  /** Pitch-swept oscillator (sub drops, zaps, chimes). */
  private tone(
    audio: { ctx: AudioContext; out: AudioNode },
    type: OscillatorType,
    freqFrom: number,
    freqTo: number,
    duration: number,
    volume: number,
    delay = 0
  ): void {
    const { ctx, out } = audio;
    const t0 = ctx.currentTime + delay;
    if (!this.claimVoice(ctx.currentTime, t0, duration + 0.03, false)) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(18, freqTo), t0 + duration);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume, t0 + Math.min(0.015, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t0);
    osc.stop(t0 + duration + 0.03);
  }

  /** Crackling electric zap (Tesla cannon, captured turrets). */
  playZap(big = false): void {
    const audio = this.ready();
    if (!audio) return;
    const now = audio.ctx.currentTime;
    if (!big && now - this.lastZapAt < 0.085) return;
    // Routine crackle: skip it when the mix is already busy (it is two voices on its own)
    if (!big && this.voiceEnds.length >= VOICE_SOFT_CAP) return;
    this.lastZapAt = now;
    const v = big ? 0.2 : 0.11;
    this.noiseBurst(audio, 'bandpass', 5200 + Math.random() * 1800, 1500, big ? 0.2 : 0.1, v, 2.2);
    this.tone(audio, 'square', 1500 + Math.random() * 700, 240, big ? 0.16 : 0.08, v * 0.4);
    if (big) this.tone(audio, 'sawtooth', 190, 55, 0.24, 0.16);
  }

  /** Volatile keg detonation: slowed HD explosion + sub-bass thump + debris hiss. */
  playNuke(): void {
    const audio = this.ready();
    if (!audio) return;
    this.lastExplosionAt = audio.ctx.currentTime;
    this.playSample('explosion_big', 0.95, 0.62 + Math.random() * 0.06);
    this.playSample('explosion_small', 0.5, 0.78);
    this.tone(audio, 'sine', 96, 26, 0.75, 0.6);
    this.noiseBurst(audio, 'lowpass', 2400, 180, 0.7, 0.26, 0.7);
  }

  /** Something huge falling from orbit: descending whistle + rising rumble. */
  playOrbitalDrop(): void {
    const audio = this.ready();
    if (!audio) return;
    this.tone(audio, 'sawtooth', 1900, 150, 0.6, 0.11);
    this.tone(audio, 'sine', 240, 46, 0.62, 0.3);
    this.noiseBurst(audio, 'bandpass', 3200, 420, 0.6, 0.16, 0.9);
  }

  /** Titan mech landing: layered slam, big explosion and a long sub drop. */
  playMechSlam(): void {
    const audio = this.ready();
    if (!audio) return;
    this.lastExplosionAt = audio.ctx.currentTime;
    this.playSample('explosion_big', 1.0, 0.7);
    this.playSample('mace_slam', 0.9, 0.62);
    this.playSample('metal_2', 0.5, 0.5);
    this.tone(audio, 'sine', 120, 24, 0.95, 0.7);
    this.noiseBurst(audio, 'lowpass', 1800, 120, 0.8, 0.24, 0.7);
  }

  playMechStomp(): void {
    const audio = this.ready();
    if (!audio) return;
    this.tone(audio, 'sine', 82, 34, 0.16, 0.2);
    this.noiseBurst(audio, 'lowpass', 600, 140, 0.12, 0.07, 0.8);
  }

  /** Orbital ion cannon: charge whine, then a sustained roaring beam with a bass floor. */
  playIonCannon(duration: number): void {
    const audio = this.ready();
    if (!audio) return;
    this.tone(audio, 'sawtooth', 160, 1500, 0.5, 0.12);
    this.playSample('laser_pulse', 0.6, 0.5);
    this.playSample('airstrike', 0.5, 0.72);
    const { ctx, out } = audio;
    const t0 = ctx.currentTime + 0.45;
    // Beam body: two detuned saws through a slowly opening lowpass
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 4;
    filter.frequency.setValueAtTime(500, t0);
    filter.frequency.linearRampToValueAtTime(2600, t0 + duration * 0.5);
    filter.frequency.linearRampToValueAtTime(380, t0 + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.2, t0 + 0.08);
    gain.gain.setValueAtTime(0.2, t0 + duration - 0.35);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    filter.connect(gain);
    gain.connect(out);
    for (const f of [58, 87.5, 116.6]) {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, t0);
      osc.frequency.linearRampToValueAtTime(f * 1.12, t0 + duration);
      osc.connect(filter);
      osc.start(t0);
      osc.stop(t0 + duration + 0.05);
    }
    this.tone(audio, 'sine', 62, 30, duration, 0.5, 0.45);
    this.noiseBurst(audio, 'bandpass', 2600, 900, duration, 0.1, 0.6, 0.45);
  }

  /** Mystery gate: quick rising roulette ticks, then a jackpot sting. */
  playRoulette(): void {
    const audio = this.ready();
    if (!audio) return;
    for (let i = 0; i < 6; i++) {
      this.tone(audio, 'triangle', 520 * Math.pow(1.122, i), 520 * Math.pow(1.122, i), 0.055, 0.12, i * 0.055);
    }
    this.playSample('gate_big', 0.6, 1.18);
    this.playSample('powerup', 0.55, 1.12);
  }

  /** Coin shower for JACKPOT. */
  playJackpot(): void {
    const audio = this.ready();
    if (!audio) return;
    for (let i = 0; i < 7; i++) {
      const f = 1250 + Math.random() * 1300;
      this.tone(audio, 'triangle', f, f * 1.01, 0.09, 0.09, 0.05 + i * 0.07);
    }
  }

  /** OVERDRIVE meter filled. */
  playUltReady(): void {
    const audio = this.ready();
    if (!audio) return;
    this.playSample('powerup', 0.5, 1.42);
    for (const [i, f] of [392, 523.25, 659.25, 1046.5].entries()) {
      this.tone(audio, 'triangle', f, f, 0.18, 0.13, i * 0.07);
    }
  }

  /** Combo tier-up / FEVER MODE sting. */
  playComboUp(fever: boolean): void {
    const audio = this.ready();
    if (!audio) return;
    if (fever) {
      this.playSample('gate_big', 0.7, 1.3);
      this.playSample('powerup', 0.6, 1.26);
      for (const [i, f] of [523.25, 659.25, 783.99, 1046.5, 1318.5].entries()) {
        this.tone(audio, 'sawtooth', f, f, 0.14, 0.07, i * 0.055);
      }
    } else {
      this.playSample('gate_pos', 0.5, 1.4);
      this.tone(audio, 'triangle', 880, 1320, 0.14, 0.1);
    }
  }

  /** Turret flips to your side. */
  playCapture(): void {
    const audio = this.ready();
    if (!audio) return;
    this.playSample('gate_big', 0.55, 1.36);
    this.tone(audio, 'square', 300, 1400, 0.22, 0.07);
    this.playZap(true);
  }

  /** Grinding sawblade warning. */
  playSawRev(): void {
    const audio = this.ready();
    if (!audio) return;
    const now = audio.ctx.currentTime;
    if (now - this.lastSawAt < 0.5) return;
    this.lastSawAt = now;
    this.tone(audio, 'sawtooth', 120, 520, 0.5, 0.11);
    this.noiseBurst(audio, 'bandpass', 2200, 5200, 0.5, 0.09, 3);
    this.playSample('metal_1', 0.35, 0.55);
  }

  /** Necromancer raising the dead. */
  playSummon(): void {
    const audio = this.ready();
    if (!audio) return;
    this.tone(audio, 'sine', 140, 420, 0.5, 0.16);
    this.tone(audio, 'triangle', 211, 633, 0.5, 0.08);
    this.noiseBurst(audio, 'bandpass', 700, 2400, 0.45, 0.07, 2);
  }

  /**
   * One klaxon pulse: a square wave (plus a quieter detuned saw for bite) squeezed through a bandpass
   * centred on the 1-3 kHz band phone speakers reproduce loudest, with a hard gated envelope.
   */
  private alarmPulse(
    audio: { ctx: AudioContext; out: AudioNode },
    freq: number,
    delay: number,
    duration: number,
    volume: number
  ): void {
    const { ctx, out } = audio;
    const t0 = ctx.currentTime + delay;
    const t1 = t0 + duration;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq * 1.5, t0);
    filter.Q.value = 1.1;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.008);
    gain.gain.setValueAtTime(volume, t1 - 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t1);

    filter.connect(gain);
    gain.connect(out);

    const square = ctx.createOscillator();
    square.type = 'square';
    square.frequency.setValueAtTime(freq, t0);
    // Tiny downward bend gives each pulse the "whoop" of a real klaxon
    square.frequency.exponentialRampToValueAtTime(freq * 0.94, t1);
    square.connect(filter);
    square.start(t0);
    square.stop(t1 + 0.02);

    const saw = ctx.createOscillator();
    const sawGain = ctx.createGain();
    saw.type = 'sawtooth';
    saw.frequency.setValueAtTime(freq * 2.005, t0);
    sawGain.gain.value = 0.35;
    saw.connect(sawGain);
    sawGain.connect(filter);
    saw.start(t0);
    saw.stop(t1 + 0.02);
  }

  /**
   * DEFENSE LINE BREACHED. Deliberately unlike every other combat sound: a slowed, heavy impact with a
   * sub-bass drop, then an urgent two-tone HI-LO-HI-LO klaxon. Everything runs through the shared
   * compressor -> master chain, so it obeys mute and the iOS `playback` session exactly like the HD samples.
   */
  playBreach(): void {
    const audio = this.ready();
    if (!audio) return;
    const now = audio.ctx.currentTime;
    // Several enemies crossing in the same instant share ONE impact + alarm (no stacked, clipping klaxons)
    if (now - this.lastBreachImpactAt < 0.12) return;
    this.lastBreachImpactAt = now;
    const sinceLast = now - this.lastBreachAt;

    // Punchy low end: slowed mace slam + small explosion + a sine drop the samples cannot give
    this.lastExplosionAt = now;
    this.playSample('mace_slam', 0.95, 0.7);
    this.playSample('explosion_small', 0.6, 0.72);
    this.tone(audio, 'sine', 150, 38, 0.34, 0.6);
    this.noiseBurst(audio, 'lowpass', 1500, 160, 0.22, 0.2, 0.8);

    // A breach landing while the previous alarm is still sounding only adds the impact
    if (sinceLast < 0.62) return;
    this.lastBreachAt = now;

    // Two-tone alarm: 1245 Hz / 932 Hz (a falling fourth, the classic HI-LO siren interval)
    const pulse = 0.105;
    const gap = 0.028;
    const tones = [1245, 932, 1245, 932];
    for (let i = 0; i < tones.length; i++) {
      this.alarmPulse(audio, tones[i], 0.05 + i * (pulse + gap), pulse, i < 2 ? 0.34 : 0.26);
    }
  }

  /** Slow-motion boss finisher: deep, stretched detonations. */
  playSlowBoom(first: boolean): void {
    const audio = this.ready();
    if (!audio) return;
    if (first) {
      this.playSample('explosion_big', 1.0, 0.5);
      this.tone(audio, 'sine', 150, 22, 1.1, 0.65);
      this.noiseBurst(audio, 'lowpass', 1400, 90, 1.0, 0.2, 0.7);
    } else {
      this.playSample('explosion_small', 0.5, 0.52 + Math.random() * 0.14);
    }
  }

  playPowerup(): void {
    this.playSample('powerup', 0.72, 1.0);
  }

  playVictory(): void {
    this.playSample('victory', 0.85, 1.0);
  }

  playDefeat(): void {
    this.playSample('defeat', 0.78, 1.0);
  }
}

export const sound = new SoundEngine();
