import type { SaveData } from './types';

/**
 * How close a lost run came, as one number the defeat screen can draw and the save can keep.
 *
 * The road alone would call every loss to the last boss 100%, because the bridge stops when it lands. So the road
 * fills the first part of the bar and the last boss's lost health fills the rest.
 */
export const ROAD_SHARE = 0.8;

export interface Reach {
  /** How far this run got, 0..1. Never 1: that is a win. */
  now: number;
  /** The best try before this one, or null on a first try and once the stage has been won. */
  best: number | null;
  /** The boss that was still standing nearby, and the share of its health that was left. */
  boss: { name: string; left: number } | null;
  /** Where the last boss waits on the bar, or null when there is none to mark. */
  bossAt: number | null;
}

const clamp = (n: number): number => Math.min(1, Math.max(0, n));

/** `lastBoss` is the share of health left on the final boss once the squad has met it. */
export function stageReach(road: number, lastBoss: number | null): number {
  return lastBoss === null ? clamp(road) * ROAD_SHARE : ROAD_SHARE + (1 - ROAD_SHARE) * (1 - clamp(lastBoss));
}

/** What the bar prints. A loss never rounds up to 100%. */
export function reachPercent(reach: number): number {
  return Math.min(99, Math.round(clamp(reach) * 100));
}

export function furthestBefore(save: SaveData, stage: number): number | null {
  const won = (save.stageStars[stage] ?? 0) > 0 || (save.holidayStars?.[stage] ?? 0) > 0;
  const best = save.furthest?.[stage];
  return won || best === undefined || best >= 1 ? null : best;
}

export function recordReach(save: SaveData, stage: number, reach: number): void {
  save.furthest = { ...save.furthest, [stage]: Math.max(save.furthest?.[stage] ?? 0, clamp(reach)) };
}
