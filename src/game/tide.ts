// World boss move for Titan's Reach: anchors fall on both rails, then the backwash takes the middle.
// Pure numbers, so a test can prove there is always somewhere to stand.

/** Warning given to each half, in seconds. The second half is not marked until the first has landed. */
export const TIDE_TURN = 1.35;

export function tideRadius(clampX: number): number {
  return Math.min(1.9, clampX * 0.42);
}

export function tideRings(clampX: number, half: 'rails' | 'middle'): number[] {
  const rail = clampX - 0.7;
  return half === 'rails' ? [-rail, rail] : [0];
}
