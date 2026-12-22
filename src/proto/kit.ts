import * as THREE from 'three';
import { sound } from '../game/audio';
import { ResolutionGovernor } from '../game/governor';
import { FramePacer } from '../game/pacing';
import { BattleScene, createGameRenderer, QUALITY } from '../game/perf';
import { loadSave } from '../game/storage';
import { BIOME_THEMES } from '../game/textures';
import type { BiomeId } from '../game/types';
import { SVG } from '../ui/icons';
import '../styles.css';
import '../ui/shell.css';
import './stage.css';

/**
 * Shared portrait stage, fixed-step loop, drag controls and HUD for the standalone prototypes.
 */

const STEP = 1 / 60;
const MAX_FRAME = 0.1;
const HINT_SECONDS = 3;
/** The end overlay ignores taps for this long so a drag in progress cannot skip it. */
const RESTART_ARM_MS = 250;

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
  objective: string;
  mission: string;
  biome: BiomeId;
  background?: number;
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
  readonly scene = new BattleScene();
  readonly camera: THREE.PerspectiveCamera;
  readonly hemi: THREE.HemisphereLight;
  readonly sun: THREE.DirectionalLight;
  readonly sfx = sound;
  readonly settings = loadSave();
  readonly debug = new URLSearchParams(location.search).get('debug') === '1';
  /** Simulation speed (slow-mo). */
  timeScale = 1;
  /** -1..1 from A/D or the arrow keys. */
  keyAxis = 0;
  /** Seconds of simulated time since the last reset. */
  time = 0;

  private shell: HTMLDivElement;
  private countEl: HTMLDivElement;
  private statusEl = el('div', 'pk-status');
  private countTag = el('div', 'pk-count-tag');
  private anchor = new THREE.Vector3();
  private anchored = false;
  private tagX = -1;
  private tagY = -1;
  private width = 0;
  private height = 0;
  private loadout = el('div', 'pk-loadout');
  private progress = el('div', 'progress-fill');
  private counter = el('div', 'fps-label');
  private pauseButton = document.createElement('button');
  private resolution = new ResolutionGovernor();
  private pacer = new FramePacer();
  private active = false;
  private dirty = true;
  private lastStatus = '';
  private lastProgress = -1;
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

  constructor(private options: StageOptions) {
    document.title = `${options.title} · Bridge Assault`;
    const app = el('div', '');
    app.id = 'app';
    this.shell = el('div', 'pk-shell');
    this.shell.id = 'game-shell';
    app.appendChild(this.shell);
    document.body.appendChild(app);

    sound.initialize(this.settings);
    this.renderer = createGameRenderer();
    this.shell.appendChild(this.renderer.domElement);

    const theme = BIOME_THEMES[options.biome];
    this.scene.background = new THREE.Color(options.background ?? theme.sky);
    this.scene.fog = new THREE.FogExp2(options.background ?? theme.fog, theme.fogDensity);
    this.hFov = options.horizontalFov;
    this.camera = new THREE.PerspectiveCamera(53, 9 / 16, 0.5, 260);

    this.hemi = new THREE.HemisphereLight(options.sky ?? theme.hemiSky, options.ground ?? theme.hemiGround, theme.hemiIntensity);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(theme.sun, options.sunIntensity ?? theme.sunIntensity);
    this.sun.castShadow = QUALITY.shadows;
    this.sun.shadow.mapSize.set(QUALITY.shadowMapSize, QUALITY.shadowMapSize);
    this.sun.shadow.camera.near = 4;
    this.sun.shadow.camera.far = 110;
    this.sun.shadow.camera.left = -24;
    this.sun.shadow.camera.right = 24;
    this.sun.shadow.camera.top = 40;
    this.sun.shadow.camera.bottom = -24;
    this.scene.add(this.sun, this.sun.target);
    const rim = new THREE.DirectionalLight(theme.rim, theme.rimIntensity);
    rim.position.set(-16, 12, -20);
    this.scene.add(rim);

    // HUD
    const top = el('div', 'pk-top');
    const bar = el('div', 'hud-row');
    const back = document.createElement('a');
    back.className = 'icon-btn';
    back.href = '../?prototypes=1';
    back.setAttribute('aria-label', 'Back to extra levels');
    back.innerHTML = SVG.chevronLeft;
    const hud = el('div', 'stage-progress-wrap');
    const hudRow = el('div', 'stage-progress-label');
    const title = el('div', 'pk-title');
    title.textContent = options.mission;
    this.countEl = el('div', 'pk-count');
    hudRow.append(title, this.countEl);
    const track = el('div', 'progress-track');
    track.appendChild(this.progress);
    hud.append(hudRow, track);
    const mute = document.createElement('button');
    mute.className = 'icon-btn';
    mute.type = 'button';
    mute.setAttribute('aria-label', 'Mute sound');
    function refreshMute() {
      mute.innerHTML = sound.isMuted() ? SVG.soundOff : SVG.soundOn;
      mute.setAttribute('aria-pressed', String(sound.isMuted()));
    }
    refreshMute();
    mute.addEventListener('click', () => {
      sound.setMuted(!sound.isMuted());
      refreshMute();
    });
    this.pauseButton.className = 'icon-btn';
    this.pauseButton.innerHTML = SVG.pause;
    this.pauseButton.setAttribute('aria-label', 'Pause');
    this.pauseButton.onclick = () => this.pause();
    const actions = el('div', 'hud-actions');
    actions.append(mute, this.pauseButton);
    bar.append(back, hud, actions);
    const info = el('div', 'pk-info');
    info.append(this.statusEl, this.counter);
    top.append(bar, info, this.loadout);
    this.popsEl = el('div', 'pk-pops');
    this.hintEl = el('div', 'pk-hint');
    this.hintEl.innerHTML = SVG.chevronLeft + 'Drag to steer' + SVG.chevronRight;
    this.endEl = el('div', 'pk-end');
    this.endEl.setAttribute('role', 'dialog');
    this.endEl.setAttribute('aria-labelledby', 'mission-title');
    this.shell.append(this.countTag, this.popsEl, top, this.hintEl, this.endEl);

    this.bindInput();
    new ResizeObserver(() => this.resize()).observe(this.shell);
    this.resize();
  }

  // -- input ----------------------------------------------------------------

  private bindInput(): void {
    const target = this.shell;
    target.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('a,button')) return;
      if (this.ended) {
        if (performance.now() - this.endShownAt >= RESTART_ARM_MS) this.restart();
        return;
      }
      if (!this.active) return;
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
      const key = e.key.toLowerCase();
      if (key === 'escape') {
        if (this.active) this.pause();
        else if (this.shell.dataset.state === 'paused') this.resume();
        return;
      }
      if (key === 'r' && this.shell.dataset.state === 'brief') return;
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
      if (document.hidden) this.pause();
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
    this.dirty = true;
    const w = this.shell.clientWidth || 393;
    const h = this.shell.clientHeight || 852;
    this.width = w;
    this.height = h;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    const half = THREE.MathUtils.degToRad(this.hFov / 2);
    this.camera.fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(half) / this.camera.aspect)), 30, 82);
    this.camera.updateProjectionMatrix();
  }

  // -- loop -----------------------------------------------------------------

  private sheet(state: 'brief' | 'paused' | 'won' | 'lost', title: string, detail: string, action: string) {
    this.active = false;
    this.pointerId = null;
    this.drag = 0;
    this.pauseButton.disabled = true;
    this.shell.dataset.state = state;
    this.counter.hidden = true;
    const card = el('div', 'modal-card');
    const tag = state === 'brief' ? 'Bonus mission' : this.options.title;
    card.innerHTML = `<small>${tag}</small><h2 id="mission-title">${title}</h2><p>${detail}</p>`;
    const button = document.createElement('button');
    button.className = 'btn-primary';
    button.textContent = action;
    card.appendChild(button);
    if (state === 'paused') {
      const retry = document.createElement('button');
      retry.className = 'btn-secondary';
      retry.textContent = 'Restart';
      retry.onclick = () => this.restart();
      card.appendChild(retry);
    }
    this.endEl.replaceChildren(card);
    this.endEl.className = 'pk-end show';
    return button;
  }

  private pause() {
    if (!this.active) return;
    sound.setMusicMode('off');
    const effects = Array.from(this.loadout.children, item => item.getAttribute('aria-label'));
    const detail = [this.options.objective, ...effects].join('<br>');
    this.sheet('paused', 'Paused', detail, 'Resume').onclick = () => this.resume();
  }

  private resume() {
    this.active = true;
    this.endEl.className = 'pk-end';
    this.pauseButton.disabled = false;
    this.shell.dataset.state = 'playing';
    this.lastTime = this.acc = 0;
    this.counter.hidden = !this.settings.showFps;
    sound.setMusicMode('march');
  }

  start(game: Game): void {
    this.game = game;
    const play = this.sheet('brief', this.options.title, this.options.objective, 'Play');
    play.onclick = async () => {
      play.disabled = true;
      await sound.prepareRun();
      this.resume();
    };

    const tick = (now: number) => {
      requestAnimationFrame(tick);
      if (!this.pacer.due(now, this.lastTime) || document.hidden || (!this.active && !this.dirty)) return;
      const started = performance.now();
      this.pacer.drew();
      this.dirty = false;
      const elapsed = this.lastTime ? (now - this.lastTime) / 1000 : STEP;
      const real = Math.min(MAX_FRAME, elapsed);
      this.lastTime = now;

      if (this.hitstopLeft > 0) this.hitstopLeft -= real;
      else if (this.active) {
        this.acc += real * this.timeScale;
        while (this.active && this.acc >= STEP) {
          this.acc -= STEP;
          this.time += STEP;
          game.update(STEP);
        }
      }
      game.frame(real);

      if (this.active && this.hintLeft > 0) {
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
      if (this.anchored) {
        this.anchor.project(this.camera);
        const x = Math.round((this.anchor.x * .5 + .5) * this.width);
        const y = Math.round((.5 - this.anchor.y * .5) * this.height);
        if (x !== this.tagX || y !== this.tagY) {
          this.tagX = x;
          this.tagY = y;
          this.countTag.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%)`;
        }
      }

      if (this.active) {
        this.resolution.sample(elapsed, this.renderer, this.counter.hidden ? null : this.counter,
          (performance.now() - started) / 1000, this.pacer.period / 1000);
      }
      if (this.fpsEl && this.active) {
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
    this.resolution.reset(this.renderer);
    this.counter.textContent = '';
    this.timeScale = 1;
    this.hitstopLeft = 0;
    this.shakeAmp = 0;
    this.acc = 0;
    this.time = 0;
    this.drag = 0;
    this.lastCount = -1;
    this.popsEl.textContent = '';
    this.game?.reset();
    this.resume();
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

  // Draw the moving count at screen resolution, even when the 3D canvas scales down.
  followCount(x: number, y: number, z: number): void {
    this.anchored = true;
    this.anchor.set(x, y, z);
  }

  setCount(count: number): void {
    if (count === this.lastCount) return;
    this.lastCount = count;
    this.countEl.textContent = count + (count === 1 ? ' troop' : ' troops');
    if (this.anchored) this.countTag.textContent = count ? String(count) : '';
  }

  setProgress(ratio: number): void {
    const percent = Math.min(100, Math.round(100 * ratio));
    if (percent === this.lastProgress) return;
    this.lastProgress = percent;
    this.progress.style.transform = `scaleX(${percent / 100})`;
  }

  setLoadout(items: { icon: string; value: string; label: string }[]) {
    this.loadout.replaceChildren(...items.map(({ icon, value, label }) => {
      const badge = el('div', 'pk-badge');
      badge.innerHTML = icon + value;
      badge.setAttribute('aria-label', label);
      badge.title = label;
      return badge;
    }));
  }

  setStatus(html: string): void {
    if (this.lastStatus === html) return;
    this.lastStatus = html;
    this.statusEl.innerHTML = html;
  }

  /** Floating text at a world position (DOM, so it stays crisp). */
  popup(x: number, y: number, z: number, text: string, color = '#ffffff'): void {
    if (this.popsEl.childElementCount > 14) return;
    this.projected.set(x, y, z).project(this.camera);
    if (this.projected.z > 1) return;
    const node = el('div', 'pk-popup');
    node.textContent = text;
    node.style.color = color;
    const margin = Math.min(this.width / 2, 10 + text.length * 7);
    node.style.left = THREE.MathUtils.clamp((this.projected.x * .5 + .5) * this.width, margin, this.width - margin) + 'px';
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
    const play = this.sheet(win ? 'won' : 'lost', title, detail, 'Play again');
    play.onclick = () => {
      if (performance.now() - this.endShownAt >= RESTART_ARM_MS) this.restart();
    };
    sound.setMusicMode('off');
    if (win) sound.playVictory();
    else sound.playDefeat();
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
