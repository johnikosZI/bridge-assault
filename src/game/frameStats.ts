/** Bounded storage even for Endless. Quantiles use 0.1 ms bins.
 * Average FPS includes every active frame, including runs beyond 20,000 frames. */
export class FrameStats {
  private bins = new Uint32Array(10001);
  private count = 0;
  private total = 0;
  private slow33 = 0;
  private slow50 = 0;
  private windowMs = 0;
  private windowFrames = 0;
  private first = 0;
  private worst = Infinity;
  private latest = 0;

  reset(): void {
    this.bins.fill(0);
    this.count = this.total = this.slow33 = this.slow50 = 0;
    this.windowMs = this.windowFrames = this.first = this.latest = 0;
    this.worst = Infinity;
  }

  add(ms: number): void {
    if (!(ms > 0 && ms <= 1000)) return;
    this.bins[Math.round(ms * 10)]++;
    this.total += ms;
    this.count++;
    if (ms > 34) this.slow33++;
    if (ms > 50) this.slow50++;
    this.windowMs += ms;
    this.windowFrames++;
    if (this.windowMs >= 5000) {
      this.latest = 1000 * this.windowFrames / this.windowMs;
      if (!this.first) this.first = this.latest;
      this.worst = Math.min(this.worst, this.latest);
      this.windowMs = this.windowFrames = 0;
    }
  }

  private percentile(q: number): number {
    let remaining = Math.floor(q * this.count);
    for (let i = 0; i < this.bins.length; i++) {
      remaining -= this.bins[i];
      if (remaining < 0) return i / 10;
    }
    return 0;
  }

  summary() {
    if (!this.count) return null;
    const round = (v: number) => Math.round(v * 10) / 10;
    return {
      frames: this.count, fpsAvg: round(1000 * this.count / this.total),
      msP50: this.percentile(.5), msP95: this.percentile(.95), msP99: this.percentile(.99),
      slow33: round(100 * this.slow33 / this.count), slow50: round(100 * this.slow50 / this.count),
      // First, slowest and most recent complete five-second windows only.
      ...(this.first && { fpsFirst5: round(this.first), fpsWorst5: round(this.worst), fpsLast5: round(this.latest) }),
    };
  }
}
