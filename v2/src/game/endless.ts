import { CAMPAIGN_STAGE_COUNT } from './levels';
import type { SaveData } from './types';

export type EndlessMode = 'classic' | 'daily' | 'veteran';
export const VETERAN_WAVE = 22;

export function veteranUnlocked(save: SaveData): boolean {
  return (save.stageStars[CAMPAIGN_STAGE_COUNT] ?? 0) > 0;
}

export function endlessDay(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function createEndlessRun(mode: EndlessMode) {
  const day = mode === 'daily' ? endlessDay() : null;
  const seed = day ? Number(day.replaceAll('-', '')) : Math.floor(Math.random() * 0x100000000);
  return { mode, seed, day, firstWave: mode === 'veteran' ? VETERAN_WAVE : 1 };
}

export function betterDailyBest(a: SaveData['dailyEndlessBest'], b: SaveData['dailyEndlessBest']) {
  if (!a) return b;
  if (!b) return a;
  if (a.day === b.day) return a.metres >= b.metres ? a : b;
  return a.day > b.day ? a : b;
}
