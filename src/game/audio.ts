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

// ---------------------------------------------------------------------------
// Adaptive battle music: a tiny 16th-note step sequencer, synthesised live
// ---------------------------------------------------------------------------

export type MusicMode = 'off' | 'march' | 'boss' | 'fever';

/** Bus level. Deliberately low so gunfire, slams and alarms always sit on top of the score. */
const MUSIC_VOLUME = 0.22;
/** The scheduler wakes this often and queues every step due within the lookahead window. */
const MUSIC_TICK_MS = 60;
const MUSIC_LOOKAHEAD = 0.12;
/** Four bars of sixteen steps. */
const MUSIC_STEPS = 64;

// D minor, kept in the octaves a phone speaker can actually reproduce
const N_BB1 = 58.27;
const N_C2 = 65.41;
const N_D2 = 73.42;
const N_EB2 = 77.78;
const N_AB3 = 207.65;

interface MusicDef {
  bpm: number;
  /** Bass root of each of the four bars. */
  roots: [number, number, number, number];
  /** Lowpass the bass voice runs through. */
  cutoff: number;
}

const MUSIC_DEFS: Record<Exclude<MusicMode, 'off'>, MusicDef> = {
  march: { bpm: 118, roots: [N_D2, N_D2, N_BB1, N_C2], cutoff: 420 },
  boss: { bpm: 132, roots: [N_D2, N_D2, N_EB2, N_D2], cutoff: 640 },
  fever: { bpm: 142, roots: [N_D2, N_D2, N_BB1, N_C2], cutoff: 900 },
};

// 16-step drum grids ('X' accent, 'x' ghost, '.' rest)
const MARCH_DRUMS = 'X..xX.x.X..xX.xx';
const BOSS_KICKS = 'XX..X.XX..X.X.XX';
/** Fever arpeggio: index into the bar's four chord tones, one per sixteenth. */
const FEVER_ARP = [0, 1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 3, 2, 3, 2, 1];
const FEVER_CHORDS: number[][] = [
  [293.66, 349.23, 440.0, 587.33], // Dm
  [293.66, 349.23, 440.0, 587.33],
  [293.66, 349.23, 466.16, 587.33], // Bb
  [329.63, 392.0, 523.25, 659.25], // C
];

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

  // Adaptive battle music (own bus -> compressor, so it never eats SFX polyphony)
  private musicGain: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private musicMuted = false;
  private musicMode: MusicMode = 'off';
  private musicTimer = 0;
  private musicStep = 0;
  private musicNextTime = 0;
  /** True until the bus has been faded back up after a (re)start. */
  private musicFadeIn = false;
  private lastShatterAt = 0;
  private lastEmberAt = 0;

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
    this.refreshMusic(false);
  }

  isMuted(): boolean {
    return this.muted;
  }

  // -------------------------------------------------------------------------
  // Adaptive procedural battle music
  // -------------------------------------------------------------------------

  /** Music-only mute (the master mute silences it too). */
  setMusicMuted(muted: boolean): void {
    if (this.musicMuted === muted) return;
    this.musicMuted = muted;
    this.refreshMusic(false);
  }

  isMusicMuted(): boolean {
    return this.musicMuted;
  }

  /**
   * Picks the score for the moment: `march` while pushing down the bridge, `boss` for a boss fight,
   * `fever` during FEVER MODE and `off` (cut within ~50ms) on the title, pause, results and a hidden tab.
   */
  setMusicMode(mode: MusicMode): void {
    if (this.musicMode === mode) return;
    this.musicMode = mode;
    this.refreshMusic(true);
  }

  getMusicMode(): MusicMode {
    return this.musicMode;
  }

  /** Starts or stops the scheduler to match mode + mute state. `restart` begins on a fresh downbeat. */
  private refreshMusic(restart: boolean): void {
    const want = this.musicMode !== 'off' && !this.muted && !this.musicMuted;
    if (!want) {
      if (this.musicTimer) {
        window.clearInterval(this.musicTimer);
        this.musicTimer = 0;
      }
      // Steps already queued inside the lookahead window are ducked out with the bus
      if (this.musicGain && this.ctx) {
        const now = this.ctx.currentTime;
        this.musicGain.gain.cancelScheduledValues(now);
        this.musicGain.gain.setTargetAtTime(0, now, 0.012);
      }
      this.musicNextTime = 0;
      return;
    }
    if (restart || !this.musicTimer) {
      this.musicStep = 0;
      this.musicNextTime = 0;
    }
    this.musicFadeIn = true;
    if (!this.musicTimer) this.musicTimer = window.setInterval(this.musicTick, MUSIC_TICK_MS);
  }

  private musicTick = (): void => {
    const mode = this.musicMode;
    if (mode === 'off') return;
    // Nothing is queued while the context is locked or suspended; the beat picks up once it runs
    if (this.muted || !this.ctx || !this.compressor || (this.ctx.state as string) !== 'running') {
      this.musicNextTime = 0;
      return;
    }
    const ctx = this.ctx;
    const now = ctx.currentTime;

    if (!this.musicGain || !this.musicFilter) {
      this.musicGain = ctx.createGain();
      this.musicGain.gain.value = 0;
      this.musicGain.connect(this.compressor);
      // One lowpass shared by every bass note (instead of a filter node per note)
      this.musicFilter = ctx.createBiquadFilter();
      this.musicFilter.type = 'lowpass';
      this.musicFilter.Q.value = 2.4;
      this.musicFilter.connect(this.musicGain);
      this.musicFadeIn = true;
    }
    const def = MUSIC_DEFS[mode];
    if (this.musicFadeIn) {
      this.musicFadeIn = false;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(MUSIC_VOLUME, now, 0.03);
      this.musicFilter.frequency.setTargetAtTime(def.cutoff, now, 0.05);
    }

    const stepDur = 60 / def.bpm / 4;
    // First tick, or the timer stalled (busy frame, throttled tab): re-sync instead of machine-gunning
    if (this.musicNextTime < now - 0.02) this.musicNextTime = now + 0.05;
    let guard = 0;
    while (this.musicNextTime < now + MUSIC_LOOKAHEAD && guard++ < 4) {
      this.scheduleMusicStep(ctx, mode, def, this.musicStep, this.musicNextTime, stepDur);
      this.musicNextTime += stepDur;
      this.musicStep = (this.musicStep + 1) % MUSIC_STEPS;
    }
  };

  /** Pitched drum: a sine that drops from `f0` to `f1` (war drum, tom, kick). */
  private musicDrum(ctx: AudioContext, t: number, f0: number, f1: number, dur: number, vol: number): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.45);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(this.musicGain!);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  /** Filtered noise tick (snare, rim, hat, drum skin). */
  private musicNoise(
    ctx: AudioContext,
    t: number,
    type: BiquadFilterType,
    freq: number,
    dur: number,
    vol: number
  ): void {
    const src = ctx.createBufferSource();
    src.buffer = this.getNoise(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = 0.9;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain!);
    src.start(t, Math.random() * 0.4, dur + 0.03);
  }

  /** One note: bass voices go through the shared lowpass, leads straight to the bus. */
  private musicNote(
    ctx: AudioContext,
    t: number,
    type: OscillatorType,
    freq: number,
    dur: number,
    vol: number,
    bass: boolean
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(bass ? this.musicFilter! : this.musicGain!);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private scheduleMusicStep(
    ctx: AudioContext,
    mode: Exclude<MusicMode, 'off'>,
    def: MusicDef,
    step: number,
    t: number,
    stepDur: number
  ): void {
    const bar = step >> 4;
    const s = step & 15;
    const root = def.roots[bar];

    if (mode === 'march') {
      // Steady war drums: deep skins on the accents, lighter toms between them
      const hit = MARCH_DRUMS[s];
      if (hit === 'X') {
        this.musicDrum(ctx, t, 118, 46, 0.3, 0.95);
        this.musicNoise(ctx, t, 'lowpass', 520, 0.07, 0.3);
      } else if (hit === 'x') {
        this.musicDrum(ctx, t, 168, 82, 0.15, 0.42);
      }
      // Marching rim on the backbeat, and a short roll into the next four bars
      if (s === 4 || s === 12) this.musicNoise(ctx, t, 'bandpass', 1900, 0.06, 0.2);
      if (bar === 3 && s >= 12) this.musicNoise(ctx, t, 'bandpass', 1500, 0.05, 0.1 + (s - 12) * 0.055);
      // Dark eighth-note pulse (two octaves layered so small speakers still carry the root)
      if ((s & 1) === 0) {
        const accent = s === 0 || s === 8 ? 0.5 : 0.32;
        this.musicNote(ctx, t, 'sawtooth', root * 2, stepDur * 1.5, accent, true);
        if (s === 0) this.musicNote(ctx, t, 'triangle', root * 4, stepDur * 6, 0.11, false);
      }
      return;
    }

    if (mode === 'boss') {
      // Double-kick tension
      const kick = BOSS_KICKS[s] === 'X';
      if (kick) this.musicDrum(ctx, t, 165, 42, 0.17, s === 0 || s === 8 ? 1.0 : 0.8);
      if (s === 4 || s === 12) this.musicNoise(ctx, t, 'bandpass', 1450, 0.13, 0.36);
      // Ominous synth octave: low root, then the octave above it, with a flat-second bar for menace
      if ((s & 1) === 0) {
        const up = (s & 2) !== 0;
        this.musicNote(ctx, t, 'sawtooth', root * (up ? 4 : 2), stepDur * 1.7, up ? 0.3 : 0.48, true);
      }
      if (s === 0) this.musicNote(ctx, t, 'square', root * 2, stepDur * 14, 0.1, true);
      // Tritone stab that turns the loop around
      if (bar === 3 && s === 14) this.musicNote(ctx, t, 'sawtooth', N_AB3, stepDur * 2, 0.2, false);
      return;
    }

    // FEVER: four-on-the-floor, off-beat hats and bass, bright pulsing arpeggio
    if ((s & 3) === 0) this.musicDrum(ctx, t, 172, 48, 0.16, 0.95);
    if (s === 4 || s === 12) this.musicNoise(ctx, t, 'bandpass', 1800, 0.1, 0.3);
    if ((s & 3) === 2) {
      this.musicNoise(ctx, t, 'highpass', 7200, 0.035, 0.16);
      this.musicNote(ctx, t, 'sawtooth', root * 2, stepDur * 1.6, 0.42, true);
    }
    const tone = FEVER_CHORDS[bar][FEVER_ARP[s]];
    this.musicNote(ctx, t, 'square', tone, stepDur * 0.85, (s & 3) === 0 ? 0.13 : 0.095, false);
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

  // -------------------------------------------------------------------------
  // GRAND EXPANSION accents: commanders, perks, biome hazards, pylons, close calls
  // -------------------------------------------------------------------------

  /** Aegis charge (or the Golden Dome) swallowing a hit: bright shield "ting". */
  playAegisBlock(): void {
    const audio = this.ready();
    if (!audio) return;
    this.playSample('metal_2', 0.5, 1.5);
    this.tone(audio, 'triangle', 1318, 1760, 0.22, 0.16);
    this.tone(audio, 'sine', 660, 880, 0.3, 0.12);
  }

  /** Paladin ultimate: radiant swell as the Golden Aegis Dome snaps shut around the squad. */
  playAegisDome(): void {
    const audio = this.ready();
    if (!audio) return;
    this.playSample('gate_big', 0.75, 0.82);
    this.playSample('powerup', 0.5, 0.8);
    for (const [i, f] of [293.66, 440, 587.33, 880].entries()) {
      this.tone(audio, 'triangle', f, f * 1.005, 0.55, 0.12, i * 0.05);
    }
    this.tone(audio, 'sine', 110, 55, 0.6, 0.45);
  }

  /** Pyromancer ultimate: a wall of fire roaring away down the bridge. */
  playNapalm(duration: number): void {
    const audio = this.ready();
    if (!audio) return;
    this.lastExplosionAt = audio.ctx.currentTime;
    this.playSample('explosion_big', 0.85, 0.74);
    this.playSample('airstrike', 0.55, 0.85);
    this.noiseBurst(audio, 'lowpass', 2600, 300, duration, 0.26, 0.6);
    this.noiseBurst(audio, 'bandpass', 900, 2400, duration * 0.8, 0.1, 1.4, 0.1);
    this.tone(audio, 'sine', 90, 34, duration * 0.7, 0.45);
  }

  /** Chrono ultimate: time winds down (`slow`) or snaps back up to speed. */
  playTimeWarp(slow: boolean): void {
    const audio = this.ready();
    if (!audio) return;
    if (slow) {
      this.playSample('laser_pulse', 0.5, 0.45);
      this.tone(audio, 'sawtooth', 1500, 120, 0.7, 0.1);
      this.tone(audio, 'sine', 620, 62, 0.8, 0.3);
      this.noiseBurst(audio, 'bandpass', 4200, 500, 0.7, 0.08, 1.6);
    } else {
      this.tone(audio, 'sawtooth', 160, 1300, 0.35, 0.08);
      this.tone(audio, 'sine', 90, 520, 0.35, 0.2);
    }
  }

  /** Frozen enemy bursting apart. */
  playShatter(): void {
    const audio = this.ready();
    if (!audio) return;
    const now = audio.ctx.currentTime;
    if (now - this.lastShatterAt < 0.11 || this.voiceEnds.length >= VOICE_SOFT_CAP) return;
    this.lastShatterAt = now;
    this.noiseBurst(audio, 'highpass', 5200, 2600, 0.14, 0.13, 0.8);
    this.tone(audio, 'triangle', 2600 + Math.random() * 500, 980, 0.12, 0.08);
  }

  /** Lava fissure opening under a lane (telegraph) / erupting. */
  playLava(erupt: boolean): void {
    const audio = this.ready();
    if (!audio) return;
    if (!erupt) {
      const now = audio.ctx.currentTime;
      if (now - this.lastEmberAt < 0.4) return;
      this.lastEmberAt = now;
      this.noiseBurst(audio, 'lowpass', 260, 900, 0.9, 0.16, 1.2);
      this.tone(audio, 'sine', 52, 96, 0.9, 0.3);
      return;
    }
    this.lastExplosionAt = audio.ctx.currentTime;
    this.playSample('explosion_small', 0.7, 0.66);
    this.noiseBurst(audio, 'lowpass', 2200, 240, 0.5, 0.2, 0.7);
    this.tone(audio, 'sine', 130, 36, 0.45, 0.45);
  }

  /** Boss shield pylons rising out of the curbs. */
  playPylons(): void {
    const audio = this.ready();
    if (!audio) return;
    this.tone(audio, 'square', 220, 880, 0.28, 0.07);
    this.tone(audio, 'triangle', 440, 1320, 0.3, 0.1, 0.06);
    this.playSample('metal_1', 0.4, 0.7);
  }

  /** Both pylons down: the boss shield bursts like glass. */
  playShieldShatter(): void {
    const audio = this.ready();
    if (!audio) return;
    this.lastExplosionAt = audio.ctx.currentTime;
    this.playSample('explosion_small', 0.7, 1.1);
    this.playSample('gate_big', 0.6, 1.3);
    this.noiseBurst(audio, 'highpass', 6500, 1800, 0.4, 0.2, 0.7);
    for (const [i, f] of [2093, 1568, 1175, 784].entries()) {
      this.tone(audio, 'triangle', f, f * 0.9, 0.16, 0.11, i * 0.045);
    }
    this.tone(audio, 'sine', 180, 44, 0.5, 0.4);
  }

  /** Last-instant dodge. */
  playCloseCall(): void {
    const audio = this.ready();
    if (!audio) return;
    this.tone(audio, 'triangle', 1568, 1568, 0.09, 0.13);
    this.tone(audio, 'triangle', 2349, 2349, 0.16, 0.13, 0.07);
    this.noiseBurst(audio, 'bandpass', 3000, 6000, 0.14, 0.05, 2);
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
