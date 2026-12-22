import { MathUtils } from 'three';

/** Head height of the ranks (and the commander in front of them), and how much more Titans or a front banner need. */
const HEADROOM = 1.45;
const TALL_HEADROOM = 0.95;
/** Metres ahead of the front rank where a gate starts and finishes rising, early enough to clear its banners. */
const RISE_FROM = 9;
const RISE_TO = 2.8;
/** Staircase cards are lower and stacked close, so they rise less and slowly to keep the next number clear. */
const COMPACT_HEADROOM = 0.8;
const COMPACT_RISE_TO = 0;

/**
 * Gates rise over the squad's heads like a portcullis, so the number stays readable until the squad walks
 * under it. The camera looks down at the squad, so clearing the heads clears the whole card.
 * `tall` runs from 0 for plain ranks to 1 for Titans or a squad carrying a banner in front.
 */
export function gateLift(z: number, frontZ: number, tall: number, compact: boolean): number {
  const rise = MathUtils.smoothstep(z, frontZ - RISE_FROM, frontZ - (compact ? COMPACT_RISE_TO : RISE_TO));
  return (compact ? COMPACT_HEADROOM : HEADROOM + TALL_HEADROOM * tall) * rise;
}
