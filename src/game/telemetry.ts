import { QUALITY } from './perf';

/**
 * Anonymous diagnostics: how the game runs on real devices. Nothing here identifies a player: a random
 * install id, device/GPU class, frame times, run outcomes and error messages. Players can switch it off
 * in Settings ("Share anonymous diagnostics"); it is also off when the endpoint is unset.
 *
 * Batches go out with sendBeacon as text/plain (no CORS preflight) when a run ends and when the page
 * is hidden, so it never competes with gameplay.
 */
const ENDPOINT: string = import.meta.env.VITE_TELEMETRY_URL || '';
const ID_KEY = 'bridge_assault_diag_id';
const MAX_ERRORS = 15;
const MAX_QUEUE = 40;

export interface RunInfo {
  stageId: number;
  endless: boolean;
  tutorial: boolean;
}

export interface RunLoadout {
  squadLevel: number;
  damageLevel: number;
  fireRateLevel: number;
  unlockedStage: number;
  gold: number;
  commander: string | null;
  commanderLevel: number;
  unlockedWeapons: string[];
  weaponLevels: Record<string, number>;
  supplyOrder: string | null;
  perks: string[];
}

export interface RunResult {
  result: 'victory' | 'defeat' | 'quit';
  squad: number;
  distance: number;
  progress?: number;
  kills?: number;
  stars?: number;
  loadout?: RunLoadout;
}

export interface RenderStats {
  calls: number;
  triangles: number;
  pixelRatio: number;
}

type Event = {kind: string; t: number; [key: string]: unknown};

function installId(): string {
  try {
    let id = localStorage.getItem(ID_KEY);
    if (!id) {
      id = crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem(ID_KEY, id);
    }
    return id;
  } catch {
    return 'no-storage';
  }
}

function gpuName(gl: WebGLRenderingContext | WebGL2RenderingContext | null): string {
  if (!gl) return 'unknown';
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).slice(0, 120);
  } catch {
    return 'unknown';
  }
}

/** Frame-time histogram for one run: cheap enough to update every frame. */
class FrameStats {
  private times: number[] = [];
  private total = 0;
  reset(): void { this.times = []; this.total = 0; }
  add(ms: number): void {
    if (ms <= 0 || ms > 1000) return; // tab switches and breakpoints
    this.total += ms;
    if (this.times.length < 20000) this.times.push(ms);
  }
  summary() {
    const n = this.times.length;
    if (!n) return null;
    const sorted = [...this.times].sort((a, b) => a - b);
    const at = (q: number) => sorted[Math.min(n - 1, Math.floor(q * n))];
    const round = (v: number) => Math.round(v * 10) / 10;
    return {
      frames: n,
      fpsAvg: round(1000 * n / this.total),
      msP50: round(at(0.5)),
      msP95: round(at(0.95)),
      msP99: round(at(0.99)),
      slow33: round(100 * this.times.filter(t => t > 34).length / n), // % of frames under 30 fps
      slow50: round(100 * this.times.filter(t => t > 50).length / n), // % visible hitches
    };
  }
}

class Telemetry {
  private readonly install = installId();
  private readonly session = Math.random().toString(36).slice(2, 10);
  private readonly build: string = import.meta.env.VITE_GAME_BUILD || 'local';
  private readonly variant = location.pathname.includes('/v2') ? 'v2' : 'main';
  private queue: Event[] = [];
  private enabled = true;
  private errors = 0;
  private seenErrors = new Set<string>();
  private frames = new FrameStats();
  private run: (RunInfo & {start: number}) | null = null;
  private last = 0;
  private playing = false;
  private started = performance.now();
  private playSeconds = 0;
  private stats: (() => RenderStats) | null = null;

  constructor() {
    if (!ENDPOINT) this.enabled = false;
    addEventListener('error', e => this.error(e.message, e.filename ? `${e.filename.split('/').pop()}:${e.lineno}:${e.colno}` : '', e.error?.stack));
    addEventListener('unhandledrejection', e => {
      const reason = e.reason as {message?: string; stack?: string} | string;
      this.error(typeof reason === 'string' ? reason : reason?.message ?? 'unhandled rejection', 'promise', typeof reason === 'string' ? undefined : reason?.stack);
    });
    addEventListener('pagehide', () => this.endSession());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') this.flush();
    });
    const loop = (now: number) => {
      if (this.playing && this.last) this.frames.add(now - this.last);
      this.last = now;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  setEnabled(on: boolean): void {
    this.enabled = on && !!ENDPOINT;
    if (!this.enabled) this.queue = [];
  }

  /** Call once the renderer exists: device profile and how long the game took to become playable. */
  sessionStart(gl: WebGLRenderingContext | WebGL2RenderingContext | null, stats: () => RenderStats): void {
    this.stats = stats;
    const nav = navigator as Navigator & {deviceMemory?: number; connection?: {effectiveType?: string}; standalone?: boolean};
    const entry = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    this.push('session_start', {
      ua: navigator.userAgent.slice(0, 200),
      lang: navigator.language,
      screen: `${screen.width}x${screen.height}`,
      viewport: `${innerWidth}x${innerHeight}`,
      dpr: devicePixelRatio,
      cores: navigator.hardwareConcurrency ?? null,
      memoryGb: nav.deviceMemory ?? null,
      net: nav.connection?.effectiveType ?? null,
      installed: matchMedia('(display-mode: standalone)').matches || !!nav.standalone,
      gpu: gpuName(gl),
      profile: QUALITY.mobile ? 'mobile' : 'desktop',
      readyMs: Math.round(performance.now()),
      htmlMs: entry ? Math.round(entry.responseEnd) : null,
    });
    this.flush();
  }

  runStart(info: RunInfo): void {
    this.run = {...info, start: performance.now()};
    this.frames.reset();
    this.playing = true;
  }

  /** The run is paused or a menu is open: stop counting frames without ending the run. */
  setPlaying(on: boolean): void {
    this.playing = on && !!this.run;
    this.last = 0;
  }

  runEnd(result: RunResult): void {
    if (!this.run) return;
    const seconds = (performance.now() - this.run.start) / 1000;
    this.playSeconds += seconds;
    this.push('run_end', {
      stage: this.run.stageId, endless: this.run.endless, tutorial: this.run.tutorial,
      seconds: Math.round(seconds), ...result,
      perf: this.frames.summary(), render: this.stats?.() ?? null,
    });
    this.run = null;
    this.playing = false;
    this.flush();
  }

  /** Something worth knowing that isn't a run or an error (asset fallbacks, slow loads). */
  note(kind: string, data: Record<string, unknown>): void {
    this.push(kind, data);
  }

  private error(message: string, where: string, stack?: string): void {
    const key = message + where;
    if (this.errors >= MAX_ERRORS || this.seenErrors.has(key)) return;
    this.seenErrors.add(key);
    this.errors++;
    this.push('error', {message: String(message).slice(0, 300), where, stack: stack?.slice(0, 800), stage: this.run?.stageId ?? null});
  }

  private endSession(): void {
    if (this.run) this.runEnd({result: 'quit', squad: 0, distance: 0});
    this.push('session_end', {minutes: Math.round((performance.now() - this.started) / 6000) / 10, playMinutes: Math.round(this.playSeconds / 6) / 10});
    this.flush();
  }

  private push(kind: string, data: Record<string, unknown>): void {
    if (!this.enabled) return;
    if (this.queue.length >= MAX_QUEUE) this.queue.shift();
    this.queue.push({kind, t: Date.now(), ...data});
  }

  flush(): void {
    if (!this.enabled || !this.queue.length) return;
    const body = JSON.stringify({install: this.install, session: this.session, build: this.build, variant: this.variant, events: this.queue});
    this.queue = [];
    const blob = new Blob([body], {type: 'text/plain'});
    try {
      if (navigator.sendBeacon?.(ENDPOINT, blob)) return;
    } catch { /* fall through */ }
    fetch(ENDPOINT, {method: 'POST', body, keepalive: true, headers: {'Content-Type': 'text/plain'}}).catch(() => {});
  }
}

export const telemetry = new Telemetry();
