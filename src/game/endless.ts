import { CAMPAIGN_STAGE_COUNT } from './levels';
import type { SaveData } from './types';

export type EndlessMode = 'classic' | 'daily' | 'veteran';
export const VETERAN_WAVE = 22;
export const VETERAN_START_REINFORCEMENTS = 24;
const VETERAN_ENTRY_DIFFICULTY = 7;
const pacificDay = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit',
});

export function veteranUnlocked(save: SaveData): boolean {
  return (save.stageStars[CAMPAIGN_STAGE_COUNT] ?? 0) > 0;
}

export function endlessDay(now = new Date()): string {
  const { year, month, day } = Object.fromEntries(pacificDay.formatToParts(now).map(({ type, value }) => [type, value]));
  return `${year}-${month}-${day}`;
}

export function getEndlessDifficultyWave(wave: number, mode: EndlessMode): number {
  return mode === 'veteran' ? Math.max(1, wave - VETERAN_WAVE + VETERAN_ENTRY_DIFFICULTY) : wave;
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
  // A save from the UTC calendar can contain tomorrow's best during the switch to Pacific days.
  const today = endlessDay();
  if (a.day === today) return a;
  if (b.day === today) return b;
  return a.day > b.day ? a : b;
}
