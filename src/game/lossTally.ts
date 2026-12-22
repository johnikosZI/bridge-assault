/** Real milliseconds: a little less than a popup lives, so the label being updated is still readable. */
const WINDOW_MS = 600;

/**
 * Adds up troop losses that land close together, for one popup with the total. The window runs from
 * the first loss, so a long mauling reads as a few separate totals instead of one that never stops.
 */
export class LossTally {
  private total = 0;
  private start = -Infinity;

  add(loss: number, now = performance.now()): number {
    if (now - this.start > WINDOW_MS) {
      this.total = 0;
      this.start = now;
    }
    this.total += loss;
    return this.total;
  }
}
