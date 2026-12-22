import type * as THREE from 'three';
import { steadyPeriod } from './pacing';
import { QUALITY } from './perf';

const SLOW_FRAME = 1 / 58;
const LATE_FRAME = 0.024;
/** A main thread busy this long explains a late frame by itself: fewer pixels would not have saved it. */
const BUSY_FRAME = 0.013;
/** Frames ignored after a change, while the new canvas is allocated. */
const SETTLE_FRAMES = 10;
/** Seconds of play before a failed resolution gets another chance. Each further failure waits 4x longer. */
const RETRY_SECONDS = 45;
const MAX_FAILURES = 5;
/** Holding a resolution this long clears its record. */
const FORGIVE_SECONDS = 180;
/** Every change gets at least this long before the next climb. */
const MIN_HOLD = 10;
/** Smooth play needed to climb during a break, and in the middle of a fight. */
const SMOOTH_FOR_BREAK = 20;
const SMOOTH_FOR_FIGHT = 60;

type Canvas = Pick<THREE.WebGLRenderer, 'getPixelRatio' | 'setPixelRatio'>;

/**
 * Adaptive resolution: steps the canvas down through QUALITY.pixelRatioSteps when a device cannot hold
 * ~58 fps, and back up once it has been smooth.
 *
 * Climbs wait for a break in play (run start, pause, perk draft) and back off after each failure, so a device
 * that cannot hold a level retries it ever more rarely.
 *
 * A browser can also cap the frame rate (iOS Low Power Mode, a throttled tab). That looks like a slow GPU, but
 * fewer pixels gain nothing. A cap already visible on idle frames is simply accepted. One that starts mid-run is
 * found by trial: if neither the next step nor the lowest one changes a steady cadence, the resolution is restored.
 */
export class ResolutionGovernor {
  step = 0;
  private frames = 0;
  private time = 0;
  private late = 0;
  private busyLate = 0;
  private busyExcess = 0;
  private settle = 0;
  private slowWindows = 0;
  private labelFrames = 0;
  private labelTime = 0;
  /** Main-thread seconds of the previous frame, which is what delayed this one. */
  private busy = 0;
  /** Seconds of play sampled so far, and since the last slow window or change. */
  private clock = 0;
  private smooth = 0;
  private changedAt = 0;
  /** Frame time the browser imposes, or 0. */
  private cap = 0;
  private display = 0;
  private trial: { from: number; average: number } | null = null;
  private readonly window: Float32Array;
  private readonly failures: number[];
  private readonly retryAt: number[];

  constructor(
    private readonly steps: readonly number[] = QUALITY.pixelRatioSteps,
    private readonly mobile: boolean = QUALITY.mobile,
  ) {
    // Phones react within two 45-frame windows
    this.window = new Float32Array(mobile ? 45 : 90);
    this.failures = steps.map(() => 0);
    this.retryAt = steps.map(() => 0);
  }

  /** A new run starts. With a renderer it is also a fresh chance at the next resolution up. */
  reset(renderer?: Canvas): void {
    this.clearWindow();
    this.slowWindows = this.labelFrames = this.labelTime = this.busy = 0;
    if (renderer) this.climb(renderer, 0);
  }

  /** The picture is holding still, so a reallocated canvas goes unnoticed. */
  breather(renderer: Canvas): void {
    this.climb(renderer, SMOOTH_FOR_BREAK);
  }

  /**
   * @param busy main-thread seconds spent on this frame
   * @param display measured seconds between display refreshes
   */
  sample(rawDt: number, renderer: Canvas, label: HTMLElement | null, busy = 0, display = 1 / 60): void {
    const cause = this.busy;
    this.busy = busy;
    if (rawDt > 0.25 || rawDt <= 0) return;
    this.readDisplay(display);
    this.showFps(rawDt, label);
    this.clock += rawDt;
    if (this.settle > 0) {
      this.settle--;
      return;
    }

    this.window[this.frames++] = rawDt;
    this.time += rawDt;
    if (cause > BUSY_FRAME && rawDt > SLOW_FRAME) {
      this.busyLate++;
      this.busyExcess += rawDt - 1 / 60;
    } else if (rawDt > LATE_FRAME) this.late++;
    if (this.frames < this.window.length) return;

    const n = this.frames;
    const elapsed = this.time;
    const average = elapsed / n;
    // A few script hitches shouldn't blur a run. A main thread that is always late still gets less to draw.
    const overloaded = this.busyLate > n / 8;
    const paced = overloaded ? average : (elapsed - this.busyExcess) / n;
    const late = this.late + (overloaded ? this.busyLate : 0);
    const steady = steadyPeriod(this.window) > 0;
    this.clearWindow();

    if (average < this.cap * 0.94) this.cap = 0;
    const next = this.steps[this.step + 1];
    // Reserve sub-1x rendering for sustained misses even at 1x. The HUD stays at native resolution.
    const fallback = next !== undefined && next < 1;
    const slow = !(this.cap && average < this.cap * 1.06) &&
      (paced > (fallback ? 1 / 55 : SLOW_FRAME) || (this.mobile && late >= (fallback ? 5 : 3)));

    if (this.trial) {
      const { from, average: before } = this.trial;
      if (!slow || !steady || average < before * 0.9) this.trial = null;
      else if (next !== undefined) {
        // Still the same beat. Go straight to the lowest step to tell a cap from a very slow GPU.
        this.fail(this.step);
        this.setStep(this.steps.length - 1, renderer);
        return;
      } else {
        this.trial = null;
        this.cap = average;
        for (let i = from; i < this.steps.length; i++) {
          this.failures[i] = Math.max(0, this.failures[i] - 1);
          this.retryAt[i] = 0;
        }
        this.setStep(from, renderer);
        return;
      }
    }

    if (!slow) {
      this.slowWindows = 0;
      this.smooth += elapsed;
      if (this.clock - this.changedAt > FORGIVE_SECONDS) this.failures[this.step] = 0;
      this.climb(renderer, SMOOTH_FOR_FIGHT);
      return;
    }
    this.smooth = 0;
    if (++this.slowWindows < (fallback ? 3 : 2) || next === undefined) return;
    if (steady) this.trial = { from: this.step, average };
    this.fail(this.step);
    this.setStep(this.step + 1, renderer);
  }

  private climb(renderer: Canvas, smooth: number): void {
    const up = this.step - 1;
    if (up < 0 || this.trial || this.slowWindows || this.smooth < smooth) return;
    if (this.clock < this.retryAt[up] || this.clock - this.changedAt < MIN_HOLD) return;
    this.setStep(up, renderer);
  }

  private fail(step: number): void {
    const failures = this.failures[step] = Math.min(MAX_FAILURES, this.failures[step] + 1);
    this.retryAt[step] = this.clock + RETRY_SECONDS * 4 ** (failures - 1);
  }

  private setStep(step: number, renderer: Canvas): void {
    this.step = step;
    this.changedAt = this.clock;
    this.smooth = this.slowWindows = 0;
    this.settle = SETTLE_FRAMES;
    this.clearWindow();
    // Never above what the screen can show (a 1x laptop panel gains nothing from the upper steps)
    const ratio = Math.min(globalThis.devicePixelRatio || 1, this.steps[step]);
    if (ratio !== renderer.getPixelRatio()) renderer.setPixelRatio(ratio);
  }

  private readDisplay(display: number): void {
    if (Math.abs(display - this.display) < this.display * 0.1) return;
    this.display = display;
    this.cap = display > 1 / 55 ? display : 0;
  }

  private showFps(rawDt: number, label: HTMLElement | null): void {
    this.labelFrames++;
    this.labelTime += rawDt;
    if (this.labelFrames < this.window.length) return;
    if (label) label.textContent = (this.labelFrames / this.labelTime).toFixed(1) + ' FPS';
    this.labelFrames = this.labelTime = 0;
  }

  private clearWindow(): void {
    this.frames = this.time = this.late = this.busyLate = this.busyExcess = 0;
  }
}
