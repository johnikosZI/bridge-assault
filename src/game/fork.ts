/** Metres along the incoming bridge. Both the deck and the squad use these limits. */
export const FORK = {
  cue: 164,
  commit: 179,
  start: 187,
  taper: 5,
  guard: 198,
  reward: 212,
  end: 220,
  release: 227,
  gapRadius: 1.5,
  track: 3.8,
} as const;

export type Side = -1 | 1;

function ease(t: number) {
  return t * t * (3 - 2 * t);
}

/** Lock before the nose of the split, release after the rearmost rank has cleared it. */
export class ForkSteering {
  side: Side | 0 = 0;
  blend = 0;

  constructor(readonly guarded: Side) {}

  guide(distance: number, x: number) {
    if (distance < FORK.commit || distance >= FORK.release) {
      this.blend = 0;
      return x;
    }
    if (!this.side) this.side = Math.abs(x) < 0.6 ? (this.guarded === 1 ? -1 : 1) : x > 0 ? 1 : -1;
    this.blend = ease(Math.min(1, (distance - FORK.commit) / 5, (FORK.release - distance) / 4));
    return x + (this.side * FORK.track - x) * this.blend;
  }
}
