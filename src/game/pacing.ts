/** Mean of the middle of the pack, or 0 when the intervals are too uneven to call it a cadence. Sorts in place. */
export function steadyPeriod(intervals: Float32Array): number {
  intervals.sort();
  const n = intervals.length;
  const from = Math.floor(n * 0.2), to = Math.ceil(n * 0.8);
  const middle = intervals[n >> 1];
  let sum = 0, core = 0;
  for (let i = 0; i < n; i++) {
    sum += intervals[i];
    if (i >= from && i < to) core += intervals[i];
  }
  // The mean check rejects a fast majority hiding long gaps: no display can average faster than it refreshes
  if (intervals[to - 1] - intervals[from] > middle * 0.24 || sum / n > middle * 1.25) return 0;
  return core / (to - from);
}

const WINDOW = 24;
/** Longer gaps are a hidden tab or a stall, not a refresh rate. */
const MAX_GAP_MS = 100;

/**
 * Holds the game near 60 frames a second on fast displays by drawing on every Nth refresh.
 *
 * N is always whole, so every frame stays on screen equally long: 120 Hz draws at 60, 144 at 72, 165 at 82.5
 * and 240 at 60. 90 Hz stays at 90, because 60 would alternate between one and two refreshes.
 * At 60 Hz and below every refresh draws, with nothing held back.
 */
export class FramePacer {
  /** Measured time between display refreshes in ms. */
  period = 1000 / 60;
  /** Refreshes per drawn frame. */
  every = 1;
  private last = 0;
  private busy = false;
  private count = 0;
  private busyCount = 0;
  private readonly gaps = new Float32Array(WINDOW);
  private readonly busyGaps = new Float32Array(WINDOW);

  /** Call once per animation frame, with the timestamps of this one and of the last one drawn. */
  due(now: number, lastDrawn: number): boolean {
    const gap = now - this.last;
    const busy = this.busy;
    this.last = now;
    this.busy = false;
    if (gap <= 0 || gap > MAX_GAP_MS) this.count = this.busyCount = 0;
    else if (!busy) {
      // Nothing was drawn, so only the display or the browser set this gap: the menu, a pause, a skipped refresh
      this.gaps[this.count++] = gap;
      if (this.count === WINDOW) {
        this.count = 0;
        const period = steadyPeriod(this.gaps);
        if (period) this.setPeriod(period);
      }
    } else {
      // A drawn frame can be late, never early. Its gaps can reveal a faster display but not a slower one.
      this.busyGaps[this.busyCount++] = gap;
      if (this.busyCount === WINDOW) {
        this.busyCount = 0;
        const period = steadyPeriod(this.busyGaps);
        if (period && period < this.period * 0.9) this.setPeriod(period);
      }
    }
    // Half a refresh of slack absorbs timestamp jitter and a missed refresh
    return this.every === 1 || now - lastDrawn >= (this.every - 0.5) * this.period;
  }

  /** This refresh did real work, so the gap after it says little about the display. */
  drew(): void {
    this.busy = true;
  }

  private setPeriod(ms: number): void {
    this.period = ms;
    this.every = Math.max(1, Math.floor(1000 / ms / 60 + 0.1));
  }
}
