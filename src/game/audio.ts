import { ACTION_CUES, type ActionSound } from './actionSounds';
import { GAME_ASSET_BASE } from './assetBase';
import { bakeHollowCue, bakeToll, SCORE_RATE, type HollowCue } from './hollowScore';
import type { BiomeId, SaveData } from './types';

// Minimal valid 1-sample silent PCM WAV data URI (44-byte header + 2 silent bytes).
// Playing a looping silent HTMLAudioElement inside a user gesture switches iOS Safari's
// AVAudioSession from "ambient" (silenced by the physical Silent/Ringer switch) to "playback",
// allowing WebAudio AudioContext SFX to be heard even when Silent Mode is ON.
const SILENT_WAV_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

const SFX_KEYS = [
  'shot_1', 'shot_2', 'shot_3', 'barrel_1', 'barrel_2', 'rotor',
  'minigun', 'stone_1', 'stone_2', 'mace_slam',
  'arc_surge', 'shot_heavy', 'shot_sniper', 'laser_pulse', 'airstrike',
  'drum_low', 'drum_skin', 'drum_rim', 'brass',
  'metal_1', 'metal_2', 'explosion_small', 'explosion_big',
  'latch_small', 'latch_big', 'latch_loss',
  'gate_pos', 'gate_big', 'gate_neg', 'powerup', 'victory', 'defeat',
  'arc', 'orbital_drop', 'ion_charge', 'ion_beam', 'ratchet', 'jackpot', 'servo',
  'summon', 'breach', 'shield_block', 'shatter', 'napalm', 'lava_rumble', 'lava_erupt',
  'close_call', 'ice_chip', 'rubble', 'step_1', 'step_2', 'body_hit', 'mech_step',
  'spread', 'rocket', 'cannon', 'incoming', 'swing', 'ricochet', 'sizzle', 'coins',
  // v2: menu sounds from Kenney's Interface Sounds (CC0)
  'ui_click', 'ui_confirm', 'ui_back', 'ui_toggle',
] as const;
type SfxKey = (typeof SFX_KEYS)[number];
const RIFLE_TAKES = ['shot_1', 'shot_2', 'shot_3'] as const;
const BARREL_TAKES = ['barrel_1', 'barrel_2'] as const;
const OPENING_SFX = new Set<SfxKey>([
  ...RIFLE_TAKES, ...BARREL_TAKES, 'step_1', 'step_2', 'latch_small', 'latch_big', 'gate_pos', 'gate_big',
  'drum_low', 'drum_skin', 'drum_rim', 'brass',
]);
const AUDIO_START_TIMEOUT_MS = 900;
type ShotKind = 'normal' | 'heavy' | 'sniper' | 'spread';
type LoopKey = 'rotor' | 'minigun';
interface CombatLoop {
  active: boolean;
  source: AudioBufferSourceNode | null;
  gain: GainNode | null;
}

const BASE = GAME_ASSET_BASE;
const SAMPLE_LOAD_CONCURRENCY = 6;
const MASTER_VOLUME = 0.80;

// Routine sounds leave room for alarms and set pieces in a busy combat mix.
const VOICE_SOFT_CAP = 10;
const VOICE_HARD_CAP = 20;

export type MusicMode = 'off' | 'march' | 'boss' | 'fever';
export type Ambience = 'storm';

/** Bus level. Deliberately low so gunfire, slams and alarms always sit on top of the score. */
const MUSIC_VOLUME = 0.22;
/** The scheduler wakes this often and queues every step due within the lookahead window. */
const MUSIC_TICK_MS = 60;
const MUSIC_LOOKAHEAD = 0.12;
/** Four bars of sixteen steps. */
const MUSIC_STEPS = 64;

// D minor, with a flat-second turn in the boss cue. The brass sample is rooted at D2.
const BRASS_ROOT = 73.42;
const N_BB1 = 58.27;
const N_C2 = 65.41;
const N_EB2 = 77.78;
const N_AB1 = 51.91;

interface MusicDef {
  bpm: number;
  roots: [number, number, number, number];
  drums: string;
}

// Accented drum (X), skin hit (x), and rest (.).
const MUSIC_DEFS: Record<Exclude<MusicMode, 'off'>, MusicDef> = {
  march: { bpm: 118, roots: [BRASS_ROOT, BRASS_ROOT, N_BB1, N_C2], drums: 'X..xX.x.X..xX.xx' },
  boss: { bpm: 132, roots: [BRASS_ROOT, BRASS_ROOT, N_EB2, BRASS_ROOT], drums: 'Xx..X.xX..X.X.xx' },
  fever: { bpm: 142, roots: [BRASS_ROOT, BRASS_ROOT, N_BB1, N_C2], drums: 'X.x.X.xxX.x.X.xx' },
};

/**
 * v2: recorded score (all CC0, OpenGameArt). Until a track has loaded, the procedural cue plays.
 * `seconds` is the source length, used to cut MP3 encoder padding out of the loop.
 */
const MUSIC_TRACKS: Record<Exclude<MusicMode, 'off'>, { file: string; seconds: number; volume: number }> = {
  march: { file: 'march.mp3', seconds: 236.288, volume: 0.62 }, // "Some Militaristic Tune" by Spring Spring
  boss: { file: 'boss.mp3', seconds: 62.439, volume: 0.66 }, // "Raiders March" (loop) by Bobjt
  fever: { file: 'fever.mp3', seconds: 18.965, volume: 0.62 }, // "Heavy battle music" by Davieplier
};
/** Level of the baked Hollow cues, on the same scale as the recordings. */
const HOLLOW_VOLUME = 0.62;
/** LAME's standard encoder delay at 44.1 kHz, for browsers that don't strip it while decoding. */
const MP3_LEAD_IN = 1105 / 44100;

/** Rain and slow surf, baked once from noise. Every swell completes whole cycles, and the noise is
 * folded over its own start, so the loop has no seam. */
function makeStormBed(ctx: AudioContext): AudioBuffer {
  const rate = 22050, seconds = 9, length = rate * seconds, fold = rate >> 1;
  const buffer = ctx.createBuffer(1, length, rate);
  const out = buffer.getChannelData(0);
  let low = 0, deep = 0, last = 0;
  for (let i = -2000; i < length + fold; i++) {
    const white = Math.random() * 2 - 1;
    low += 0.09 * (white - low);
    deep += 0.012 * (white - deep);
    const hiss = white - last;
    last = white;
    if (i < 0) continue;
    const turn = i / length * Math.PI * 2;
    const surf = 0.5 + 0.5 * Math.sin(turn * 2) * (0.6 + 0.4 * Math.cos(turn));
    const sample = hiss * (0.07 + 0.03 * surf) + low * 0.55 * surf + deep * (1.5 + 1.6 * surf);
    if (i < length) out[i] = sample * (i < fold ? Math.sqrt(i / fold) : 1);
    else out[i - length] += sample * Math.sqrt(1 - (i - length) / fold);
  }
  return buffer;
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private loopBus: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private sfxVolume = 1;
  private iosAudioEl: HTMLAudioElement | null = null;
  private backgrounded = false;
  private runSpeed = 1;

  private buffers = new Map<SfxKey, AudioBuffer>();
  private sampleRequests = new Map<SfxKey, Promise<ArrayBuffer | null>>();
  private openingSounds: Promise<void> | null = null;
  private openingSoundsReady = false;
  private resumePending: Promise<void> | null = null;
  private initialized = false;

  private muted = false;
  private unlocked = false;
  private lastShotAt: Record<ShotKind, number> = { normal: -1, heavy: -1, sniper: -1, spread: -1 };
  private rifleTake = 0;
  private lastBarrelAt = -1;
  private barrelTake = 0;
  private loops: Record<LoopKey, CombatLoop> = {
    rotor: { active: false, source: null, gain: null },
    minigun: { active: false, source: null, gain: null },
  };
  private actionLastAt: Partial<Record<ActionSound, number>> = {};
  private actionTake: Partial<Record<ActionSound, number>> = {};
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
  private shotFallback: AudioBuffer | null = null;
  private barrelFallback: AudioBuffer | null = null;
  private voiceEnds = new Float64Array(VOICE_HARD_CAP);
  private voiceGains: GainNode[] = [];

  // Adaptive battle music (own bus -> compressor, so it never eats SFX polyphony)
  private musicGain: GainNode | null = null;
  private musicMuted = false;
  private musicMode: MusicMode = 'off';
  private musicTimer = 0;
  private musicStep = 0;
  private musicNextTime = 0;
  private lastShatterAt = 0;
  private lastEmberAt = 0;
  private ambience: Ambience | null = null;
  private stormBuffer: AudioBuffer | null = null;
  private weather: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
  private trackBuffers = new Map<Exclude<MusicMode, 'off'>, AudioBuffer>();
  private trackSource: AudioBufferSourceNode | null = null;
  private trackLoading = false;
  /** World 6 replaces the march and boss recordings with a score baked on the device. */
  private musicWorld: BiomeId = 'canyon';
  private worldCues = new Map<HollowCue, AudioBuffer | null>();
  private tollBuffer: AudioBuffer | null = null;

  initialize(settings: Pick<SaveData, 'muted' | 'musicMuted' | 'sfxVolume'>): void {
    this.setMuted(settings.muted);
    this.setMusicMuted(settings.musicMuted ?? false);
    this.setSfxVolume(settings.sfxVolume ?? 1);
    if (this.initialized) return;
    this.initialized = true;

    // Fetch the short opening cues before the first gesture. Decode them once the browser allows audio.
    if (!this.muted) for (const key of OPENING_SFX) void this.fetchSample(key);
    const unlock = () => this.unlock();
    const options = { capture: true, passive: true };
    for (const type of ['touchstart', 'touchend', 'pointerdown', 'click', 'keydown'] as const) {
      window.addEventListener(type, unlock, options);
    }
    const syncVisibility = () => this.setBackgrounded(document.hidden);
    document.addEventListener('visibilitychange', syncVisibility);
    window.addEventListener('pagehide', () => this.setBackgrounded(true));
    window.addEventListener('pageshow', syncVisibility);
    window.addEventListener('focus', syncVisibility);
    syncVisibility();
  }

  /** Invoke from the Play gesture before the run clock starts. */
  prepareRun(): Promise<void> | undefined {
    this.unlock();
    if (this.muted || !this.ctx || (this.sfxVolume === 0 && this.musicMuted)) return;
    if (this.openingSoundsReady && !this.resumePending) return;
    return this.waitForOpening(Promise.all([this.openingSounds, this.resumePending]));
  }

  private waitForOpening(ready: Promise<unknown>): Promise<void> {
    let timeout: number;
    const deadline = new Promise<void>(resolve => { timeout = window.setTimeout(resolve, AUDIO_START_TIMEOUT_MS); });
    return Promise.race([ready, deadline]).then(() => window.clearTimeout(timeout));
  }

  setSfxVolume(volume: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, volume));
    if (this.sfxBus && this.ctx) this.sfxBus.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.015);
  }

  setMuted(muted: boolean): void {
    const wasMuted = this.muted;
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(muted ? 0 : MASTER_VOLUME, this.ctx.currentTime);
    }
    if (muted) this.iosAudioEl?.pause();
    else if (wasMuted) {
      // WebKit may still report "running" while a background suspend is queued.
      // Resume after it even if the page came back while sound was muted.
      this.unlock(true);
    }
    this.refreshLoop('rotor');
    this.refreshLoop('minigun');
    this.refreshAmbience();
    this.refreshMusic(false);
  }

  setRunSpeed(speed: number): void {
    if (this.runSpeed === speed) return;
    this.runSpeed = speed;
    for (const loop of Object.values(this.loops)) {
      if (loop.source) loop.source.playbackRate.value = speed;
    }
  }

  setBackgrounded(hidden: boolean): void {
    const wasHidden = this.backgrounded;
    this.backgrounded = hidden;
    if (hidden) {
      if (wasHidden) return;
      this.iosAudioEl?.pause();
      this.refreshMusic(false);
      this.refreshLoop('rotor');
      this.refreshLoop('minigun');
      this.refreshAmbience();
      if (this.ctx) void this.ctx.suspend().catch(() => {});
    } else if (this.ctx && !this.muted) {
      // Queue resume even if a preceding suspend has not finished yet.
      this.unlock(wasHidden);
      this.refreshMusic(false);
      this.refreshLoop('rotor');
      this.refreshLoop('minigun');
      this.refreshAmbience();
    }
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

  /** The bridge's biome. Only the Hollow has a score of its own. */
  setMusicWorld(world: BiomeId): void {
    if (this.musicWorld === world) return;
    const changed = world === 'hollow' || this.musicWorld === 'hollow';
    this.musicWorld = world;
    // Have the march ready before the run needs it
    if (world === 'hollow' && this.ctx) this.hollowCue(this.ctx, 'march');
    if (changed) this.refreshMusic(true);
  }

  /** The Hollow's cue once baked, or null while a few milliseconds at a time go into baking it. */
  private hollowCue(ctx: AudioContext, cue: HollowCue): AudioBuffer | null {
    const ready = this.worldCues.get(cue);
    if (ready !== undefined) return ready;
    this.worldCues.set(cue, null);
    const bake = bakeHollowCue(cue);
    const work = (): void => {
      const until = performance.now() + 3;
      do {
        const step = bake.next();
        if (!step.done) continue;
        this.worldCues.set(cue, this.toBuffer(ctx, step.value));
        return;
      } while (performance.now() < until);
      window.setTimeout(work, 12);
    };
    work();
    return this.worldCues.get(cue) ?? null;
  }

  private toBuffer(ctx: AudioContext, samples: Float32Array<ArrayBuffer>): AudioBuffer {
    const buffer = ctx.createBuffer(1, samples.length, SCORE_RATE);
    buffer.copyToChannel(samples, 0);
    return buffer;
  }

  /** The Hollow King's bell. */
  playToll(): void {
    const ctx = this.ready();
    if (!ctx) return;
    this.tollBuffer ??= this.toBuffer(ctx, bakeToll());
    this.playEffect(ctx, this.tollBuffer, 0.8, 1, false);
  }

  getMusicMode(): MusicMode {
    return this.musicMode;
  }

  /** Starts or stops the scheduler to match mode + mute state. `restart` begins on a fresh downbeat. */
  private refreshMusic(restart: boolean): void {
    const want = this.musicMode !== 'off' && !this.backgrounded && !this.muted && !this.musicMuted;
    if (!want && this.musicTimer) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = 0;
    }
    if (!want || restart) {
      // Fade queued hits from the old cue even if the new mode starts immediately.
      const oldBus = this.musicGain;
      if (oldBus && this.ctx) {
        oldBus.gain.cancelScheduledValues(this.ctx.currentTime);
        oldBus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.012);
        const oldTrack = this.trackSource;
        window.setTimeout(() => {
          try { oldTrack?.stop(); } catch { /* already stopped */ }
          oldBus.disconnect();
        }, 80);
        this.musicGain = null;
        this.trackSource = null;
      }
      this.musicStep = 0;
      this.musicNextTime = 0;
    }
    if (want && !this.musicTimer) this.musicTimer = window.setInterval(this.musicTick, MUSIC_TICK_MS);
  }

  private musicTick = (): void => {
    const mode = this.musicMode;
    const ctx = this.ctx;
    if (mode === 'off' || this.muted || this.musicMuted || !ctx || !this.compressor) return;
    if ((ctx.state as string) !== 'running') {
      this.musicNextTime = 0;
      return;
    }
    const now = ctx.currentTime;
    if (!this.musicGain) {
      this.musicGain = ctx.createGain();
      this.musicGain.gain.value = 0;
      this.musicGain.gain.setTargetAtTime(MUSIC_VOLUME, now, 0.03);
      this.musicGain.connect(this.compressor);
    }

    // v2: a loaded recording replaces the procedural cue for this mode.
    if (this.trackSource) return;
    if (this.musicWorld === 'hollow' && mode !== 'fever') {
      const cue = this.hollowCue(ctx, mode);
      if (cue) this.startTrack(ctx, this.musicGain, mode, cue, now, true);
      return;
    }
    const track = this.trackBuffers.get(mode);
    if (track) {
      this.startTrack(ctx, this.musicGain, mode, track, now);
      return;
    }

    const def = MUSIC_DEFS[mode];
    const stepDur = 60 / (def.bpm * this.runSpeed) / 4;
    // Resync after a stall instead of playing a backlog of percussion in one frame.
    if (this.musicNextTime === 0 || this.musicNextTime < now - 0.02) this.musicNextTime = now + 0.05;
    let guard = 0;
    while (this.musicNextTime < now + MUSIC_LOOKAHEAD && guard++ < 4) {
      this.scheduleMusicStep(ctx, this.musicGain, mode, def, this.musicStep, this.musicNextTime);
      this.musicNextTime += stepDur;
      this.musicStep = (this.musicStep + 1) % MUSIC_STEPS;
    }
  };

  private startTrack(ctx: AudioContext, bus: GainNode, mode: Exclude<MusicMode, 'off'>, buffer: AudioBuffer, now: number, baked = false): void {
    const info = baked ? { seconds: buffer.duration, volume: HOLLOW_VOLUME } : MUSIC_TRACKS[mode];
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = buffer;
    src.loop = true;
    // The same score, slower and a tone deeper, under a storm.
    if (this.ambience === 'storm') src.playbackRate.value = 0.92;
    const extra = buffer.duration - info.seconds;
    const lead = extra > 0.02 ? MP3_LEAD_IN : 0;
    src.loopStart = lead;
    src.loopEnd = Math.min(buffer.duration, lead + info.seconds);
    // The bus level is tuned for sparse procedural drums; a full mix needs a little more headroom.
    gain.gain.value = info.volume / MUSIC_VOLUME * 0.5;
    src.connect(gain);
    gain.connect(bus);
    // Start just after any procedural hits already queued, so the two never overlap for long.
    src.start(Math.max(now + 0.02, this.musicNextTime || 0), lead);
    this.trackSource = src;
  }

  private loadMusicTracks(ctx: AudioContext): void {
    if (this.trackLoading) return;
    this.trackLoading = true;
    // Load the cue most likely to be needed first; the long march track is the biggest download.
    const order: Exclude<MusicMode, 'off'>[] = ['march', 'boss', 'fever'];
    void (async () => {
      for (const mode of order) {
        try {
          const res = await fetch(`${BASE}music/${MUSIC_TRACKS[mode].file}`);
          if (!res.ok) continue;
          this.trackBuffers.set(mode, await ctx.decodeAudioData(await res.arrayBuffer()));
        } catch {
          // Missing track: that mode keeps its procedural cue.
        }
      }
    })();
  }

  private musicSample(ctx: AudioContext, bus: GainNode, key: SfxKey, when: number, volume: number, rate: number): void {
    const buffer = this.buffers.get(key);
    if (!buffer) return;
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    gain.gain.value = volume;
    src.connect(gain);
    gain.connect(bus);
    src.start(when);
  }

  private scheduleMusicStep(
    ctx: AudioContext,
    bus: GainNode,
    mode: Exclude<MusicMode, 'off'>,
    def: MusicDef,
    step: number,
    when: number
  ): void {
    const bar = step >> 4;
    const beat = step & 15;
    const root = def.roots[bar] / BRASS_ROOT;
    const hit = def.drums[beat];
    if (hit === 'X') {
      this.musicSample(ctx, bus, 'drum_low', when, beat === 0 ? 0.87 : 0.65, mode === 'boss' ? 0.87 : 1);
    } else if (hit === 'x') {
      this.musicSample(ctx, bus, 'drum_skin', when + 0.008, 0.33, 0.95 + Math.random() * 0.14);
    }

    const fill = bar === 3 && beat >= 13;
    if (beat === 4 || beat === 12 || fill || (mode === 'fever' && beat === 10)) {
      this.musicSample(ctx, bus, 'drum_rim', when, fill ? 0.22 + (beat - 13) * 0.055 : 0.38, 1);
    }

    if (beat === 0 || beat === 8) {
      this.musicSample(ctx, bus, 'brass', when, mode === 'march' ? 0.50 : 0.67, root);
    } else if (mode === 'boss' && bar === 3 && beat === 14) {
      this.musicSample(ctx, bus, 'brass', when, 0.52, N_AB1 / BRASS_ROOT);
    } else if (mode === 'fever' && (beat === 6 || beat === 14)) {
      this.musicSample(ctx, bus, 'brass', when, 0.37, root * 1.5);
    }
  }

  private activateIosPlaybackSession(): void {
    if (this.muted || this.backgrounded) return;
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
      if (this.iosAudioEl.paused) void this.iosAudioEl.play().catch(() => {});
    } catch {
      // Ignore audio element errors
    }
  }

  private fetchSample(key: SfxKey): Promise<ArrayBuffer | null> {
    const pending = this.sampleRequests.get(key);
    if (pending) return pending;
    const request = fetch(`${BASE}sfx/${key}.mp3?v=4`)
      .then(response => response.ok ? response.arrayBuffer() : null)
      .catch(() => null);
    this.sampleRequests.set(key, request);
    return request;
  }

  private async decodeSample(ctx: AudioContext, key: SfxKey): Promise<void> {
    try {
      const bytes = await this.fetchSample(key);
      if (!bytes) return;
      this.buffers.set(key, await ctx.decodeAudioData(bytes));
      if (key === 'rotor' || key === 'minigun') this.refreshLoop(key);
    } catch {
      // Keep other effects available when one recording fails to decode.
    } finally {
      this.sampleRequests.delete(key);
    }
  }

  private preloadBuffers(ctx: AudioContext): void {
    this.openingSounds = Promise.all([...OPENING_SFX].map(key => this.decodeSample(ctx, key))).then(() => {
      this.openingSoundsReady = true;
    });
    const remaining = SFX_KEYS.filter(key => !OPENING_SFX.has(key));
    const load = async (start: number): Promise<void> => {
      for (let i = start; i < remaining.length; i += SAMPLE_LOAD_CONCURRENCY) await this.decodeSample(ctx, remaining[i]);
    };
    // Give the first playable cues priority over the long music files and later combat effects.
    void this.waitForOpening(this.openingSounds).then(() => {
      for (let i = 0; i < SAMPLE_LOAD_CONCURRENCY; i++) void load(i);
      this.loadMusicTracks(ctx);
    });
  }

  /**
   * Reliable unlock for iOS Safari, Android Chrome, and Desktop browsers.
   * Must be invoked inside touchstart / touchend / pointerdown / click gestures.
   */
  unlock(forceResume = false): void {
    if (this.backgrounded || document.hidden || this.muted) return;
    try {
      this.activateIosPlaybackSession();

      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.ctx.onstatechange = () => {
          if (this.ctx?.state === 'running') {
            this.unlocked = true;
            this.refreshLoop('rotor');
            this.refreshLoop('minigun');
            this.refreshAmbience();
          } else if ((this.ctx?.state as string) === 'interrupted' && !this.backgrounded && !document.hidden && !this.muted) {
            this.unlock();
          }
        };

        // Dynamics compressor keeps intense combat mixes punchy without clipping phone speakers
        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -10;
        this.compressor.knee.value = 14;
        this.compressor.ratio.value = 6;
        this.compressor.attack.value = 0.004;
        this.compressor.release.value = 0.14;

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : MASTER_VOLUME;

        this.loopBus = this.ctx.createGain();
        this.sfxBus = this.ctx.createGain();
        this.sfxBus.gain.value = this.sfxVolume;
        this.sfxBus.connect(this.compressor);
        this.loopBus.connect(this.sfxBus);
        this.compressor.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        for (let i = 0; i < VOICE_HARD_CAP; i++) {
          const gain = this.ctx.createGain();
          gain.connect(this.sfxBus);
          this.voiceGains.push(gain);
        }
        this.shotFallback = this.makeShotFallback(this.ctx);
        this.barrelFallback = this.makeBarrelFallback(this.ctx);
        this.preloadBuffers(this.ctx);
      }

      const state = this.ctx.state as string;
      if ((forceResume || state === 'suspended' || state === 'interrupted') && !this.resumePending) {
        this.resumePending = this.ctx.resume().catch(() => {}).finally(() => { this.resumePending = null; });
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

  private ready(): AudioContext | null {
    if (this.muted || document.hidden || !this.ctx || !this.compressor) return null;
    if (this.backgrounded || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  // The startup fallback uses a short pressure transient and a decaying report, baked once.
  private makeShotFallback(ctx: AudioContext): AudioBuffer {
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.085), ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    let mid = 0;
    for (let i = 0; i < samples.length; i++) {
      const time = i / ctx.sampleRate;
      const noise = Math.random() * 2 - 1;
      mid += 0.24 * (noise - mid);
      const crack = (noise - mid) * 0.55 * Math.exp(-time / 0.004);
      const body = mid * 0.6 * Math.exp(-time / 0.015);
      const pressure = 0.35 * Math.sin(2 * Math.PI * (72 * time + 2 * (1 - Math.exp(-55 * time))));
      samples[i] = (crack + body + pressure * Math.exp(-time / 0.018)) * Math.min(1, time / 0.0006);
    }
    return buffer;
  }

  private makeBarrelFallback(ctx: AudioContext): AudioBuffer {
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.09), ctx.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) {
      const t = i / ctx.sampleRate;
      const ring = Math.sin(2 * Math.PI * 173 * t) + 0.32 * Math.sin(2 * Math.PI * 428 * t);
      samples[i] = 0.6 * ring * Math.min(1, t / 0.001) * Math.exp(-t / 0.017);
    }
    return buffer;
  }

  private playEffect(ctx: AudioContext, buffer: AudioBuffer, volume: number, rate: number, routine: boolean, delay = 0): void {
    const now = ctx.currentTime;
    rate *= this.runSpeed;
    const when = now + delay / this.runSpeed;
    let slot = -1;
    let live = 0;
    for (let i = 0; i < VOICE_HARD_CAP; i++) {
      if (this.voiceEnds[i] > now) live++;
      else if (slot < 0) slot = i;
    }
    if (slot < 0 || (routine && live >= VOICE_SOFT_CAP)) return;
    this.voiceEnds[slot] = when + buffer.duration / rate;

    // Buffer sources are single-use. The gain nodes and voice bookkeeping are reused.
    const gain = this.voiceGains[slot];
    gain.gain.value = volume;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;
    src.connect(gain);
    src.start(when);
  }

  /** True if the sample was played or the voice budget intentionally suppressed it. */
  private playSample(key: SfxKey, volume: number, rate = 1, routine = false): boolean {
    const buffer = this.buffers.get(key);
    if (!buffer) return false;
    const ctx = this.ready();
    if (!ctx) return false;
    this.playEffect(ctx, buffer, volume, rate, routine);
    return true;
  }

  private playTimedSample(key: SfxKey, volume: number, duration: number, delay = 0): void {
    const ctx = this.ready();
    const buffer = this.buffers.get(key);
    if (!ctx || !buffer || !Number.isFinite(duration) || duration <= 0) return;
    this.playEffect(ctx, buffer, volume, buffer.duration / duration, false, delay);
  }

  playShot(kind: ShotKind | 'minigun' = 'normal'): void {
    if (kind === 'minigun') {
      if (this.loops.minigun.source) return;
      kind = 'heavy'; // Keep firing audible while the loop downloads.
    }
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const cooldown = kind === 'sniper' ? 0.14 : kind === 'heavy' ? 0.085 : 0.072;
    if (now - this.lastShotAt[kind] < cooldown) return;
    this.lastShotAt[kind] = now;

    if (kind === 'spread') {
      if (this.playSample('spread', 0.48, 0.96 + Math.random() * 0.06, true)) return;
    } else if (kind === 'sniper') {
      if (this.playSample('shot_sniper', 0.52, 0.96 + Math.random() * 0.08, true)) return;
    } else if (kind === 'heavy') {
      if (this.playSample('shot_heavy', 0.55, 0.83 + Math.random() * 0.09, true)) return;
    } else {
      this.rifleTake = (this.rifleTake + 1 + Math.floor(Math.random() * 2)) % RIFLE_TAKES.length;
      if (this.playSample(RIFLE_TAKES[this.rifleTake], 0.49, 0.97 + Math.random() * 0.07, true)) return;
    }

    if (this.shotFallback) {
      this.playEffect(ctx, this.shotFallback, kind === 'normal' ? 0.18 : 0.30, kind === 'normal' ? 1.1 : 0.78, true);
    }
  }

  setCombatLoops(rotor: boolean, minigun: boolean): void {
    if (this.loops.rotor.active === rotor && this.loops.minigun.active === minigun) return;
    this.loops.rotor.active = rotor;
    this.loops.minigun.active = minigun;
    this.refreshLoop('rotor');
    this.refreshLoop('minigun');
  }

  /** Weather bed under the whole run, for worlds that have one. Pausing or leaving the run fades it. */
  setAmbience(kind: Ambience | null): void {
    if (this.ambience === kind) return;
    this.ambience = kind;
    this.refreshAmbience();
  }

  private refreshAmbience(): void {
    const ctx = this.ctx;
    if (!ctx || !this.loopBus) return;
    const now = ctx.currentTime;
    if (!this.ambience || this.muted || this.backgrounded) {
      if (this.weather) {
        this.weather.gain.gain.setTargetAtTime(0, now, 0.12);
        this.weather.source.stop(now + 0.6);
        this.weather = null;
      }
      return;
    }
    if (this.weather || ctx.state !== 'running') return;
    this.stormBuffer ??= makeStormBed(ctx);
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = this.stormBuffer;
    source.loop = true;
    gain.gain.setValueAtTime(0, now);
    gain.gain.setTargetAtTime(0.2, now, 0.8);
    source.connect(gain);
    gain.connect(this.loopBus);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
    };
    source.start(now);
    this.weather = { source, gain };
  }

  private refreshLoop(key: LoopKey): void {
    const ctx = this.ctx;
    if (!ctx || !this.loopBus) return;
    const loop = this.loops[key];
    const now = ctx.currentTime;
    if (!loop.active || this.muted || this.backgrounded) {
      if (loop.source && loop.gain) {
        loop.gain.gain.setTargetAtTime(0, now, 0.015);
        loop.source.stop(now + 0.08);
        loop.source = null;
        loop.gain = null;
      }
      return;
    }
    const buffer = this.buffers.get(key);
    if (!buffer || ctx.state !== 'running') return;
    // Keep blade pulses audible when the sustained rotary gun is also firing.
    const level = key === 'rotor' ? .50 : this.loops.rotor.active ? .22 : .30;
    if (loop.gain) {
      loop.gain.gain.setTargetAtTime(level, now, .055);
      return;
    }
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = buffer;
    source.loop = true;
    source.playbackRate.value = this.runSpeed;
    // Both crossfades are baked into the recordings. Stay inside the audio
    // to skip the MP3 padding in WebKit and play the spin-up only once.
    source.loopStart = key === 'rotor' ? .44 : .68;
    source.loopEnd = key === 'rotor' ? 5.8 : 2.64;
    gain.gain.setValueAtTime(0, now);
    gain.gain.setTargetAtTime(level, now, .035);
    source.connect(gain);
    gain.connect(this.loopBus);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
    };
    source.start();
    loop.source = source;
    loop.gain = gain;
  }

  playAction(action: ActionSound): void {
    const ctx = this.ready();
    const cue = ACTION_CUES[action];
    if (!ctx || ctx.currentTime - (this.actionLastAt[action] ?? -10) < cue.cooldown) return;
    const index = this.actionTake[action] ?? 0;
    const rate = cue.rate * (.96 + Math.random() * .08);
    if (this.playSample(cue.takes[index], cue.gain, rate, !('foreground' in cue))) {
      this.actionLastAt[action] = ctx.currentTime;
      this.actionTake[action] = (index + 1) % cue.takes.length;
    }
  }

  playHelicopterCannon(): void {
    this.playSample('cannon', 0.18, 1.25 + Math.random() * 0.07, true);
  }

  playBarrelHit(): void {
    const ctx = this.ready();
    if (!ctx || ctx.currentTime - this.lastBarrelAt < 0.085) return;
    this.lastBarrelAt = ctx.currentTime;
    const take = this.barrelTake;
    this.barrelTake = (take + 1) % BARREL_TAKES.length;
    const buffer = this.buffers.get(BARREL_TAKES[take]) ?? this.buffers.get(BARREL_TAKES[this.barrelTake]);
    if (buffer) this.playEffect(ctx, buffer, 0.39, 0.94 + Math.random() * 0.13, true);
    else if (this.barrelFallback) this.playEffect(ctx, this.barrelFallback, 0.22, 1, true);
  }

  playLaserPulse(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastLaserAt < 0.14) return;
    this.lastLaserAt = now;

    this.playSample('laser_pulse', 0.34, 0.95 + Math.random() * 0.12, true);
  }

  playAirstrikeRoar(): void {
    this.playSample('airstrike', 0.68);
  }

  playGateCue(kind: 'small' | 'big' | 'loss', style: 'tone' | 'latch' = 'tone'): void {
    const latch = style === 'latch';
    if (kind === 'loss') {
      this.playSample(latch ? 'latch_loss' : 'gate_neg', latch ? 0.48 : 0.49);
      return;
    }

    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (kind === 'small' && now - this.lastGateAt < 0.05) return;
    this.lastGateAt = now;

    if (now - this.lastStreakTime < 0.6) {
      this.gateStreak = Math.min(this.gateStreak + 1, 9);
    } else {
      this.gateStreak = 0;
    }
    this.lastStreakTime = now;

    if (kind === 'big') {
      this.playSample(latch ? 'latch_big' : 'gate_big', latch ? 0.52 : 0.51);
    } else {
      const pitch = (latch ? 1 : 0.98) * Math.pow(1.025, this.gateStreak);
      this.playSample(latch ? 'latch_small' : 'gate_pos', latch ? 0.41 : 0.4, pitch, true);
    }
  }

  playMetalHit(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastHitAt < 0.065) return;
    this.lastHitAt = now;

    const key: SfxKey = Math.random() > 0.5 ? 'metal_1' : 'metal_2';
    this.playSample(key, 0.22, 0.92 + Math.random() * 0.2, true);
  }

  playMaceSlam(boss = false): void {
    const ctx = this.ready();
    if (!ctx) return;
    if (this.loopBus) {
      const level = this.loopBus.gain;
      level.cancelScheduledValues(ctx.currentTime);
      level.setTargetAtTime(0.54, ctx.currentTime, 0.008);
      level.setTargetAtTime(1, ctx.currentTime + 0.09, 0.075);
    }
    this.playSample('mace_slam', boss ? 0.8 : 0.68, (boss ? 0.73 : 0.94) + Math.random() * 0.08);
  }

  playExplosion(big = false): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (!big && now - this.lastExplosionAt < 0.09) return;
    this.lastExplosionAt = now;

    if (big) {
      this.playSample('explosion_big', 0.82, 0.95 + Math.random() * 0.1);
    } else {
      this.playSample('explosion_small', 0.54, 0.92 + Math.random() * 0.16, true);
    }
  }

  playZap(kind: 'hit' | 'surge' | 'idle' = 'hit'): void {
    const ctx = this.ready();
    const big = kind === 'surge';
    if (!ctx || (!big && ctx.currentTime - this.lastZapAt < 0.085)) return;
    this.lastZapAt = ctx.currentTime;
    const level = big ? 0.61 : kind === 'idle' ? 0.14 : 0.42;
    this.playSample(big ? 'arc_surge' : 'arc', level, (big ? 0.91 : 0.98) + Math.random() * 0.1, !big);
  }

  playNuke(): void {
    const ctx = this.ready();
    if (!ctx) return;
    this.lastExplosionAt = ctx.currentTime;
    this.playSample('explosion_big', 0.95, 0.68 + Math.random() * 0.06);
    this.playSample('explosion_small', 0.38, 0.78);
  }

  playOrbitalDrop(): void {
    this.playSample('orbital_drop', 0.70);
  }

  playMechSlam(): void {
    const ctx = this.ready();
    if (!ctx) return;
    this.lastExplosionAt = ctx.currentTime;
    this.playMaceSlam(true);
    this.playSample('explosion_big', 0.74, 0.74);
  }

  playIonCannon(duration: number): void {
    this.playSample('ion_charge', 0.53);
    // The beam contains its own attack and release. Match its length to the two sweep passes.
    this.playTimedSample('ion_beam', 0.66, duration, 0.5);
  }

  playRoulette(): void {
    this.playSample('ratchet', 0.56);
  }

  playJackpot(): void {
    this.playSample('jackpot', 0.61);
  }

  playUltReady(): void {
    this.playSample('powerup', 0.51, 0.92);
  }

  playComboUp(fever: boolean): void {
    if (fever) this.playSample('powerup', 0.58, 1.08);
    else this.playSample('gate_pos', 0.54, 1.12);
  }

  playCapture(): void {
    this.playSample('servo', 0.54, 1.14);
    this.playSample('gate_big', 0.53, 0.96);
  }

  playSawRev(): void {
    const ctx = this.ready();
    if (!ctx || ctx.currentTime - this.lastSawAt < 0.5) return;
    this.lastSawAt = ctx.currentTime;
    this.playSample('servo', 0.64, 0.90);
  }

  playSummon(): void {
    this.playSample('summon', 0.61);
  }

  /** Several breaches in one frame share an impact. The klaxon gets its own cooldown. */
  playBreach(): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastBreachImpactAt < 0.12) return;
    this.lastBreachImpactAt = now;
    this.lastExplosionAt = now;

    if (now - this.lastBreachAt >= 0.62 && this.playSample('breach', 0.88)) {
      this.lastBreachAt = now;
    } else {
      this.playSample('mace_slam', 0.78, 0.76);
    }
  }

  /** Distant and round, so it never passes for a blast on the bridge. */
  playThunder(): void {
    this.playSample('explosion_big', 0.3, 0.36 + Math.random() * 0.06, true);
    this.playSample('lava_rumble', 0.26, 0.6, true);
  }

  /** Something the size of a pier, calling from below. */
  playDeepCall(): void {
    this.playSample('brass', 0.24, 0.5, true);
    this.playSample('drum_low', 0.28, 0.55, true);
  }

  /** A breaker closing over stone. */
  playBreaker(): void {
    this.playSample('lava_erupt', 0.6, 0.72);
    this.playSample('shield_block', 0.5, 0.5);
  }

  playSlowBoom(first: boolean): void {
    if (first) this.playSample('explosion_big', 0.91, 0.55);
    else this.playSample('explosion_small', 0.50, 0.58 + Math.random() * 0.14);
  }

  playAegisBlock(): void {
    this.playSample('shield_block', 0.52, 0.93 + Math.random() * 0.16, true);
  }

  playAegisDome(): void {
    this.playSample('shield_block', 0.75, 0.67);
    this.playSample('summon', 0.52, 1.22);
  }

  playNapalm(duration: number): void {
    const ctx = this.ready();
    if (!ctx) return;
    this.lastExplosionAt = ctx.currentTime;
    this.playTimedSample('napalm', 0.82, duration);
  }

  /** Midnight Muster: a low horn over the summoning swell. */
  playMuster(): void {
    this.playSample('summon', 0.72, 0.74);
    this.playSample('brass', 0.46, 0.75);
  }

  playFistSlam(): void {
    const ctx = this.ready();
    if (!ctx) return;
    this.lastExplosionAt = ctx.currentTime;
    this.playMaceSlam(true);
    this.playSample('explosion_big', 0.78, 0.62);
    this.playSample('shield_block', 0.5, 0.48);
  }

  playTimeWarp(slow: boolean): void {
    this.playSample(slow ? 'orbital_drop' : 'close_call', slow ? 0.54 : 0.48, slow ? 0.80 : 0.88);
  }

  playShatter(): void {
    const ctx = this.ready();
    if (!ctx || ctx.currentTime - this.lastShatterAt < 0.11) return;
    this.lastShatterAt = ctx.currentTime;
    this.playSample('shatter', 0.39, 1.18 + Math.random() * 0.19, true);
  }

  playLava(erupt: boolean): void {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (erupt) {
      this.lastExplosionAt = now;
      this.playSample('lava_erupt', 0.72, 0.96 + Math.random() * 0.12);
    } else if (now - this.lastEmberAt >= 0.4) {
      this.lastEmberAt = now;
      this.playSample('lava_rumble', 0.52, 0.92 + Math.random() * 0.12, true);
    }
  }

  playPylons(): void {
    this.playSample('servo', 0.61, 0.72);
    this.playSample('metal_1', 0.37, 0.74);
  }

  playShieldShatter(): void {
    const ctx = this.ready();
    if (!ctx) return;
    this.lastExplosionAt = ctx.currentTime;
    this.playSample('shatter', 0.82, 0.84);
    this.playSample('explosion_small', 0.45, 0.83);
  }

  playCloseCall(): void {
    this.playSample('close_call', 0.51, 0.93 + Math.random() * 0.14, true);
  }

  playPowerup(): void {
    this.playSample('powerup', 0.58);
  }

  /** v2: menu feedback. Skipped while a stage is running so it never clutters the combat mix. */
  playUi(kind: 'click' | 'confirm' | 'back' | 'toggle'): void {
    this.unlock();
    const key = ({ click: 'ui_click', confirm: 'ui_confirm', back: 'ui_back', toggle: 'ui_toggle' } as const)[kind];
    this.playSample(key, kind === 'confirm' ? 0.55 : 0.4, 0.97 + Math.random() * 0.06);
  }

  playVictory(): void {
    this.playSample('victory', 0.85);
  }

  playDefeat(): void {
    this.playSample('defeat', 0.78);
  }
}

export const sound = new SoundEngine();
