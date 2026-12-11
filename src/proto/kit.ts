import * as THREE from 'three';
import { QUALITY } from '../game/perf';

/**
 * Shared prototype kit: portrait stage, renderer, fixed-step loop, drag input, DOM HUD, juice and
 * synthesized audio. Dev-only (served from /proto/*.html); nothing here touches saves or telemetry.
 */

const STEP = 1 / 60;
const MAX_FRAME = 0.1;
const HINT_SECONDS = 3;
/** The end overlay ignores taps for this long so a drag in progress cannot skip it. */
const RESTART_ARM_MS = 250;

const CSS = `
html,body{margin:0;height:100%;background:#0b0e16;overflow:hidden;overscroll-behavior:none;
  font-family:system-ui,-apple-system,'Segoe UI',sans-serif;color:#fff;-webkit-user-select:none;user-select:none}
.pk-shell{position:fixed;inset:0;margin:auto;height:100dvh;width:min(100vw,calc(100dvh*9/16));
  overflow:hidden;background:#000;touch-action:none}
@media (pointer:coarse){.pk-shell{width:100vw}}
@media (min-width:700px) and (pointer:fine){.pk-shell{border-radius:18px;box-shadow:0 0 0 1px #2a3146,0 24px 80px #000a}}
.pk-shell canvas{display:block;width:100%;height:100%}
.pk-top{position:absolute;left:0;right:0;top:0;display:flex;align-items:center;gap:8px;
  padding:calc(10px + env(safe-area-inset-top)) 12px 10px;pointer-events:none;
  background:linear-gradient(#000a,#0000)}
.pk-top a,.pk-top button{pointer-events:auto;font:600 13px/1 inherit;color:#dfe7ff;text-decoration:none;
  background:#141a2bcc;border:1px solid #33405f;border-radius:999px;padding:8px 11px;cursor:pointer}
.pk-title{flex:1;min-width:0;font-weight:700;font-size:14px;letter-spacing:.04em;text-transform:uppercase;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-shadow:0 1px 3px #000}
.pk-count{position:absolute;left:50%;top:calc(52px + env(safe-area-inset-top));transform:translateX(-50%);
  font-weight:800;font-size:30px;line-height:1;padding:7px 18px;border-radius:999px;pointer-events:none;
  background:#1479e6;border:2px solid #9fd2ff;box-shadow:0 4px 14px #0008;font-variant-numeric:tabular-nums}
.pk-count.pop{animation:pk-pop .22s ease-out}
.pk-count.hurt{animation:pk-hurt .22s ease-out}
@keyframes pk-pop{0%{transform:translateX(-50%) scale(1.45)}100%{transform:translateX(-50%) scale(1)}}
@keyframes pk-hurt{0%{transform:translateX(-50%) scale(.8);background:#d92c2c}100%{transform:translateX(-50%) scale(1)}}
.pk-status{position:absolute;left:0;right:0;top:calc(104px + env(safe-area-inset-top));text-align:center;
  font-weight:600;font-size:13px;pointer-events:none;text-shadow:0 1px 3px #000,0 0 8px #000}
.pk-status b{color:#ffd84d}
.pk-pops{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.pk-popup{position:absolute;font-weight:800;font-size:22px;white-space:nowrap;
  text-shadow:0 2px 0 #000,0 0 6px #000;animation:pk-float .8s ease-out forwards}
@keyframes pk-float{0%{transform:translate(-50%,-50%) scale(.6);opacity:0}15%{transform:translate(-50%,-70%) scale(1.2);opacity:1}
  100%{transform:translate(-50%,-190%) scale(1);opacity:0}}
.pk-hint{position:absolute;left:50%;bottom:16%;width:64px;height:64px;margin-left:-32px;pointer-events:none;
  font-size:52px;line-height:64px;text-align:center;opacity:.9;filter:drop-shadow(0 3px 6px #000);
  animation:pk-hand 1.5s ease-in-out infinite;transition:opacity .3s}
.pk-hint::after{content:'drag to steer';position:absolute;left:50%;top:66px;transform:translateX(-50%);
  font:600 12px/1 system-ui,sans-serif;white-space:nowrap;letter-spacing:.06em;text-transform:uppercase}
@keyframes pk-hand{0%,100%{transform:translateX(-70px)}50%{transform:translateX(70px)}}
.pk-end{position:absolute;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;
  gap:10px;background:#060912b8;cursor:pointer;text-align:center;padding:24px}
.pk-end.show{display:flex;animation:pk-fade .18s ease-out}
@keyframes pk-fade{from{opacity:0}to{opacity:1}}
.pk-end h2{margin:0;font-size:44px;letter-spacing:.04em}
.pk-end.win h2{color:#ffd84d}.pk-end.lose h2{color:#ff5a4a}
.pk-end p{margin:0;font-size:16px;font-weight:600;color:#dfe7ff}
.pk-end small{margin-top:18px;font-size:14px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;
  animation:pk-blink 1s ease-in-out infinite}
@keyframes pk-blink{50%{opacity:.35}}
.pk-debug{position:fixed;right:8px;top:8px;width:250px;max-height:calc(100dvh - 16px);overflow:auto;z-index:5;
  background:#0d1220ee;border:1px solid #33405f;border-radius:10px;padding:10px;font-size:11px;
  -webkit-user-select:text;user-select:text}
.pk-debug h3{margin:0 0 6px;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#9fd2ff;cursor:pointer}
.pk-debug.closed{width:auto}.pk-debug.closed>:not(h3){display:none}.pk-debug.closed h3{margin:0}
.pk-debug label{display:grid;grid-template-columns:1fr 52px;gap:2px 6px;margin-bottom:5px;align-items:center}
.pk-debug input[type=range]{grid-column:1/3;width:100%;margin:0}
.pk-debug output{text-align:right;font-variant-numeric:tabular-nums;color:#ffd84d}
.pk-debug button{width:100%;margin-top:4px;padding:6px;border-radius:6px;border:1px solid #33405f;
  background:#1a2238;color:#fff;font:600 11px inherit;cursor:pointer}
`;

// ---------------------------------------------------------------------------
// Audio: tiny WebAudio synth, created on the first gesture
// ---------------------------------------------------------------------------

export class Sfx {
  muted = false;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private last = new Map<string, number>();

  /** Call from a pointer / key handler: browsers only start audio inside a gesture. */
  unlock(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      const length = Math.floor(this.ctx.sampleRate * 0.6);
      this.noise = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  private ready(key: string, gapMs: number): AudioContext | null {
    if (this.muted || !this.ctx || !this.master || this.ctx.state !== 'running') return null;
    const now = performance.now();
    if (now - (this.last.get(key) ?? -1e9) < gapMs) return null;
    this.last.set(key, now);
    return this.ctx;
  }

  private tone(ctx: AudioContext, type: OscillatorType, f0: number, f1: number, dur: number, gain: number, delay = 0): void {
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(gain, t + 0.006);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp).connect(this.master!);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private burst(ctx: AudioContext, dur: number, gain: number, cutoff: number, delay = 0): void {
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, cutoff * 0.15), t + dur);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(amp).connect(this.master!);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  /** Melee tick; `step` raises the pitch a semitone at a time as a clash goes on. */
  clash(step: number): void {
    const ctx = this.ready('clash', 32);
    if (!ctx) return;
    const f = 380 * Math.pow(2, Math.min(24, step) / 12);
    this.tone(ctx, 'square', f, f * 0.7, 0.05, 0.1);
    this.burst(ctx, 0.03, 0.08, 5000);
  }

  shot(): void {
    const ctx = this.ready('shot', 70);
    if (!ctx) return;
    this.burst(ctx, 0.045, 0.07, 3800);
    this.tone(ctx, 'triangle', 620, 240, 0.05, 0.04);
  }

  thud(): void {
    const ctx = this.ready('thud', 60);
    if (!ctx) return;
    this.tone(ctx, 'sine', 150, 60, 0.1, 0.3);
    this.burst(ctx, 0.06, 0.12, 900);
  }

  chime(): void {
    const ctx = this.ready('chime', 90);
    if (!ctx) return;
    this.tone(ctx, 'sine', 880, 880, 0.16, 0.2);
    this.tone(ctx, 'sine', 1320, 1320, 0.24, 0.2, 0.07);
    this.tone(ctx, 'triangle', 1760, 1760, 0.3, 0.1, 0.14);
  }

  boom(): void {
    const ctx = this.ready('boom', 120);
    if (!ctx) return;
    this.burst(ctx, 0.05, 0.5, 7000);
    this.burst(ctx, 0.5, 0.55, 1400, 0.02);
    this.tone(ctx, 'sine', 130, 36, 0.45, 0.6, 0.01);
  }

  hurt(): void {
    const ctx = this.ready('hurt', 120);
    if (!ctx) return;
    this.tone(ctx, 'sawtooth', 240, 90, 0.18, 0.16);
  }

  win(): void {
    const ctx = this.ready('win', 500);
    if (!ctx) return;
    [523, 659, 784, 1047].forEach((f, i) => this.tone(ctx, 'triangle', f, f, 0.22, 0.22, i * 0.1));
    this.tone(ctx, 'sine', 1568, 1568, 0.5, 0.14, 0.42);
  }

  lose(): void {
    const ctx = this.ready('lose', 500);
    if (!ctx) return;
    [392, 330, 262, 196].forEach((f, i) => this.tone(ctx, 'sawtooth', f, f * 0.94, 0.26, 0.13, i * 0.14));
  }
}

// ---------------------------------------------------------------------------
// World-space text label
// ---------------------------------------------------------------------------

export interface Label {
  sprite: THREE.Sprite;
  set: (text: string, color?: string) => void;
  dispose: () => void;
}

/** Bold outlined text on a camera-facing sprite; repaints only when the text or colour changes. */
export function makeLabel(text: string, color = '#ffffff', height = 1): Label {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(height * (256 / 96), height, 1);
  sprite.renderOrder = 30;
  let key = '';
  const set = (next: string, nextColor = color) => {
    if (next + nextColor === key) return;
    key = next + nextColor;
    ctx.clearRect(0, 0, 256, 96);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    let size = 70;
    do {
      ctx.font = `800 ${size}px system-ui, sans-serif`;
      size -= 4;
    } while (ctx.measureText(next).width > 236 && size > 20);
    ctx.lineJoin = 'round';
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(0,0,0,0.9)';
    ctx.strokeText(next, 128, 50);
    ctx.fillStyle = nextColor;
    ctx.fillText(next, 128, 50);
    texture.needsUpdate = true;
  };
  set(text, color);
  return {
    sprite,
    set,
    dispose: () => {
      texture.dispose();
      material.dispose();
    },
  };
}

// ---------------------------------------------------------------------------
// Stage
// ---------------------------------------------------------------------------

export interface StageOptions {
  title: string;
  background: number;
  fogDensity: number;
  /** Horizontal field of view in degrees; the vertical one follows the shell's aspect. */
  horizontalFov: number;
  sky?: number;
  ground?: number;
  sunIntensity?: number;
}

export interface Game {
  /** One fixed 1/60 s simulation step. */
  update(dt: number): void;
  /** Once per rendered frame: write instance buffers, move the camera. `dt` is real time. */
  frame(dt: number): void;
  /** Rebuild the run from scratch (no page reload). */
  reset(): void;
}

export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly hemi: THREE.HemisphereLight;
  readonly sun: THREE.DirectionalLight;
  readonly sfx = new Sfx();
  readonly debug = new URLSearchParams(location.search).get('debug') === '1';
  /** Simulation speed (slow-mo). */
  timeScale = 1;
  /** -1..1 from A/D or the arrow keys. */
  keyAxis = 0;
  /** Seconds of simulated time since the last reset. */
  time = 0;

  private shell: HTMLDivElement;
  private countEl: HTMLDivElement;
  private statusEl: HTMLDivElement;
  private popsEl: HTMLDivElement;
  private hintEl: HTMLDivElement;
  private endEl: HTMLDivElement;
  private game: Game | null = null;
  private drag = 0;
  private pointerId: number | null = null;
  private lastX = 0;
  private keys = new Set<string>();
  private acc = 0;
  private lastTime = 0;
  private hitstopLeft = 0;
  private shakeAmp = 0;
  private hintLeft = HINT_SECONDS;
  private endShownAt = 0;
  private ended = false;
  private lastCount = -1;
  private camPos = new THREE.Vector3(0, 10, 10);
  private camLook = new THREE.Vector3();
  private hFov: number;
  private projected = new THREE.Vector3();
  private fpsEl: HTMLElement | null = null;
  private fpsFrames = 0;
  private fpsTime = 0;

  constructor(options: StageOptions) {
    document.title = `${options.title} · Bridge Assault prototype`;
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);

    this.shell = el('div', 'pk-shell');
    document.body.appendChild(this.shell);

    this.renderer = new THREE.WebGLRenderer({
      antialias: QUALITY.antialias,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUALITY.pixelRatioSteps[0]));
    this.renderer.shadowMap.enabled = QUALITY.shadows;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.shell.appendChild(this.renderer.domElement);

    this.scene.background = new THREE.Color(options.background);
    this.scene.fog = new THREE.FogExp2(options.background, options.fogDensity);
    this.hFov = options.horizontalFov;
    this.camera = new THREE.PerspectiveCamera(53, 9 / 16, 0.5, 260);

    this.hemi = new THREE.HemisphereLight(options.sky ?? 0xfff1d6, options.ground ?? 0x3b4459, 0.94);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffe9c2, options.sunIntensity ?? 1.55);
    this.sun.castShadow = QUALITY.shadows;
    this.sun.shadow.mapSize.set(QUALITY.shadowMapSize, QUALITY.shadowMapSize);
    this.sun.shadow.camera.near = 4;
    this.sun.shadow.camera.far = 110;
    this.sun.shadow.camera.left = -24;
    this.sun.shadow.camera.right = 24;
    this.sun.shadow.camera.top = 40;
    this.sun.shadow.camera.bottom = -24;
    this.scene.add(this.sun, this.sun.target);

    // HUD
    const top = el('div', 'pk-top');
    const back = document.createElement('a');
    back.href = './';
    back.textContent = '‹ Hub';
    const title = el('div', 'pk-title');
    title.textContent = options.title;
    const mute = document.createElement('button');
    mute.textContent = '🔊';
    mute.addEventListener('click', () => {
      this.sfx.muted = !this.sfx.muted;
      mute.textContent = this.sfx.muted ? '🔇' : '🔊';
    });
    top.append(back, title, mute);
    this.countEl = el('div', 'pk-count');
    this.statusEl = el('div', 'pk-status');
    this.popsEl = el('div', 'pk-pops');
    this.hintEl = el('div', 'pk-hint');
    this.hintEl.textContent = '👆';
    this.endEl = el('div', 'pk-end');
    this.shell.append(this.popsEl, top, this.countEl, this.statusEl, this.hintEl, this.endEl);

    this.bindInput();
    new ResizeObserver(() => this.resize()).observe(this.shell);
    this.resize();
  }

  // -- input ----------------------------------------------------------------

  private bindInput(): void {
    const target = this.shell;
    target.addEventListener('pointerdown', (e) => {
      this.sfx.unlock();
      if ((e.target as HTMLElement).closest('a,button')) return;
      if (this.ended) {
        if (performance.now() - this.endShownAt >= RESTART_ARM_MS) this.restart();
        return;
      }
      this.pointerId = e.pointerId;
      this.lastX = e.clientX;
      target.setPointerCapture(e.pointerId);
    });
    target.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.pointerId) return;
      // Relative drag: the squad moves by how far the finger moved, wherever the finger is
      this.drag += (e.clientX - this.lastX) / Math.max(1, target.clientWidth);
      this.lastX = e.clientX;
      this.hintLeft = Math.min(this.hintLeft, 0.2);
    });
    const release = (e: PointerEvent) => {
      if (e.pointerId === this.pointerId) this.pointerId = null;
    };
    target.addEventListener('pointerup', release);
    target.addEventListener('pointercancel', release);

    window.addEventListener('keydown', (e) => {
      this.sfx.unlock();
      const key = e.key.toLowerCase();
      if (key === 'r' || ((key === ' ' || key === 'enter') && this.ended)) {
        if (!this.ended || performance.now() - this.endShownAt >= RESTART_ARM_MS) this.restart();
        return;
      }
      this.keys.add(key);
      this.readKeys();
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
      this.readKeys();
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.keyAxis = 0;
    });
    document.addEventListener('visibilitychange', () => {
      // Coming back from a hidden tab must not replay the time spent away
      this.lastTime = 0;
      this.acc = 0;
    });
  }

  private readKeys(): void {
    const left = this.keys.has('a') || this.keys.has('arrowleft');
    const right = this.keys.has('d') || this.keys.has('arrowright');
    this.keyAxis = (right ? 1 : 0) - (left ? 1 : 0);
    if (this.keyAxis !== 0) this.hintLeft = Math.min(this.hintLeft, 0.2);
  }

  /** Drag since the last call, as a fraction of the shell's width (positive = right). */
  consumeDrag(): number {
    const d = this.drag;
    this.drag = 0;
    return d;
  }

  // -- layout ---------------------------------------------------------------

  private resize(): void {
    const w = this.shell.clientWidth || 393;
    const h = this.shell.clientHeight || 852;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    const half = THREE.MathUtils.degToRad(this.hFov / 2);
    this.camera.fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(half) / this.camera.aspect)), 30, 82);
    this.camera.updateProjectionMatrix();
  }

  // -- loop -----------------------------------------------------------------

  start(game: Game): void {
    this.game = game;
    const tick = (now: number) => {
      requestAnimationFrame(tick);
      if (document.hidden) return;
      const real = this.lastTime ? Math.min(MAX_FRAME, (now - this.lastTime) / 1000) : STEP;
      this.lastTime = now;

      if (this.hitstopLeft > 0) this.hitstopLeft -= real;
      else {
        this.acc += real * this.timeScale;
        while (this.acc >= STEP) {
          this.acc -= STEP;
          this.time += STEP;
          game.update(STEP);
        }
      }
      game.frame(real);

      if (this.hintLeft > 0) {
        this.hintLeft -= real;
        if (this.hintLeft <= 0) this.hintEl.style.opacity = '0';
      }
      this.shakeAmp *= Math.exp(-real * 9);
      const s = this.shakeAmp < 0.004 ? 0 : this.shakeAmp;
      this.camera.position.set(
        this.camPos.x + (Math.random() - 0.5) * s,
        this.camPos.y + (Math.random() - 0.5) * s,
        this.camPos.z + (Math.random() - 0.5) * s * 0.5
      );
      this.camera.lookAt(this.camLook);
      this.renderer.render(this.scene, this.camera);

      if (this.fpsEl) {
        this.fpsFrames++;
        this.fpsTime += real;
        if (this.fpsTime >= 0.5) {
          this.fpsEl.textContent = `${Math.round(this.fpsFrames / this.fpsTime)} fps · ${this.renderer.info.render.calls} draws`;
          this.fpsFrames = 0;
          this.fpsTime = 0;
        }
      }
    };
    requestAnimationFrame(tick);
  }

  private restart(): void {
    this.ended = false;
    this.endEl.className = 'pk-end';
    this.timeScale = 1;
    this.hitstopLeft = 0;
    this.shakeAmp = 0;
    this.acc = 0;
    this.time = 0;
    this.drag = 0;
    this.lastCount = -1;
    this.popsEl.textContent = '';
    this.game?.reset();
  }

  // -- camera & juice -------------------------------------------------------

  /** Where the camera sits and looks before shake is added. The sun follows the look point. */
  setCamera(x: number, y: number, z: number, lookX: number, lookY: number, lookZ: number): void {
    this.camPos.set(x, y, z);
    this.camLook.set(lookX, lookY, lookZ);
    this.sun.position.set(lookX + 14, 28, lookZ + 16);
    this.sun.target.position.set(lookX, 0, lookZ);
  }

  shake(amount: number): void {
    this.shakeAmp = Math.min(1.6, Math.max(this.shakeAmp, amount));
  }

  /** Freezes the simulation (not the render) for a beat. */
  hitstop(ms = 40): void {
    this.hitstopLeft = Math.max(this.hitstopLeft, ms / 1000);
  }

  // -- HUD ------------------------------------------------------------------

  /** The big squad counter; it pops when the number grows and flinches when it shrinks. */
  setCount(count: number): void {
    if (count === this.lastCount) return;
    const grew = count > this.lastCount;
    const first = this.lastCount < 0;
    this.lastCount = count;
    this.countEl.textContent = String(count);
    if (first) return;
    this.countEl.classList.remove('pop', 'hurt');
    void this.countEl.offsetWidth;
    this.countEl.classList.add(grew ? 'pop' : 'hurt');
  }

  setStatus(html: string): void {
    if (this.statusEl.innerHTML !== html) this.statusEl.innerHTML = html;
  }

  /** Floating text at a world position (DOM, so it stays crisp). */
  popup(x: number, y: number, z: number, text: string, color = '#ffffff'): void {
    if (this.popsEl.childElementCount > 14) return;
    this.projected.set(x, y, z).project(this.camera);
    if (this.projected.z > 1) return;
    const node = el('div', 'pk-popup');
    node.textContent = text;
    node.style.color = color;
    node.style.left = `${(this.projected.x * 0.5 + 0.5) * 100}%`;
    node.style.top = `${(-this.projected.y * 0.5 + 0.5) * 100}%`;
    node.addEventListener('animationend', () => node.remove());
    this.popsEl.appendChild(node);
  }

  get isEnded(): boolean {
    return this.ended;
  }

  end(win: boolean, title: string, detail: string): void {
    if (this.ended) return;
    this.ended = true;
    this.endShownAt = performance.now();
    this.timeScale = 1;
    this.endEl.className = `pk-end show ${win ? 'win' : 'lose'}`;
    this.endEl.innerHTML = `<h2>${title}</h2><p>${detail}</p><small>Tap to play again</small>`;
    if (win) this.sfx.win();
    else this.sfx.lose();
  }

  /**
   * `?debug=1`: a slider for every numeric field of a tuning table. Values are written straight
   * into the table, so the next step of the simulation uses them.
   */
  tune(table: object): void {
    if (!this.debug) return;
    const values = table as Record<string, unknown>;
    const panel = el('div', 'pk-debug');
    panel.innerHTML = '<h3>Tuning ▾</h3>';
    // Starts folded where it would cover the playfield (phones); tap the heading to toggle
    if (window.innerWidth < 760) panel.classList.add('closed');
    panel.querySelector('h3')!.addEventListener('click', () => panel.classList.toggle('closed'));
    this.fpsEl = el('div', '');
    this.fpsEl.style.marginBottom = '6px';
    panel.appendChild(this.fpsEl);
    for (const key of Object.keys(values)) {
      const value = values[key];
      if (typeof value !== 'number') continue;
      const label = document.createElement('label');
      const name = document.createElement('span');
      name.textContent = key;
      const out = document.createElement('output');
      out.textContent = String(value);
      const range = document.createElement('input');
      range.type = 'range';
      range.min = '0';
      range.max = String(value === 0 ? 1 : Math.abs(value) * 3);
      range.step = String(Number.isInteger(value) && value >= 10 ? 1 : Math.abs(value || 1) / 50);
      range.value = String(value);
      range.addEventListener('input', () => {
        values[key] = Number(range.value);
        out.textContent = String(+Number(range.value).toFixed(3));
      });
      label.append(name, out, range);
      panel.appendChild(label);
    }
    const restart = document.createElement('button');
    restart.textContent = 'Restart run (R)';
    restart.addEventListener('click', () => this.restart());
    panel.appendChild(restart);
    document.body.appendChild(panel);
  }
}

function el(tag: 'div', className: string): HTMLDivElement {
  const node = document.createElement(tag);
  node.className = className;
  return node;
}

/** Seeded PRNG so scenery lands in the same place every run. */
export function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
