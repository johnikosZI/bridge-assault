import type { CommanderId, PerkChoice, PerkId, SaveData } from './types';

export interface CommanderCatalogItem {
  id: CommanderId;
  name: string;
  icon: string;
  accent: string;
  passive: string;
  ultName: string;
  unlockCost: number;
}

export const COMMANDER_CATALOG: CommanderCatalogItem[] = [
  {
    id: 'vanguard',
    name: 'Vanguard',
    icon: '🤖',
    accent: '#38b6ff',
    passive: '+10% fire rate',
    ultName: 'Mech / Ion',
    unlockCost: 0,
  },
  {
    id: 'paladin',
    name: 'Paladin',
    icon: '🛡️',
    accent: '#ffd447',
    passive: '+1 troop / 4.5s',
    ultName: 'Aegis Dome',
    unlockCost: 1800,
  },
  {
    id: 'pyromancer',
    name: 'Pyromancer',
    icon: '🔥',
    accent: '#ff6a2b',
    passive: 'Ignites enemies',
    ultName: 'Napalm Wall',
    unlockCost: 2800,
  },
  {
    id: 'chrono',
    name: 'Chrono',
    icon: '⏱️',
    accent: '#b47aff',
    passive: '6th shot 2× crit',
    ultName: 'Bullet Time',
    unlockCost: 4200,
  },
];

export interface PerkDefinition {
  id: PerkId;
  name: string;
  desc: string;
  icon: string;
}

export const PERK_CATALOG: PerkDefinition[] = [
  { id: 'ricochet', name: 'Ricochet', desc: 'Shots bounce to nearby lanes', icon: '↪️' },
  { id: 'cryo', name: 'Cryo Rounds', desc: 'Slows enemies by 25%', icon: '❄️' },
  { id: 'reinforce', name: 'Reinforce', desc: '+1 troop every 12 kills', icon: '🪖' },
  { id: 'aegis', name: 'Aegis Shield', desc: 'Blocks next hit or breach', icon: '🛡️' },
  { id: 'explosive', name: 'Blast Crits', desc: 'Every 8th shot explodes', icon: '💥' },
  { id: 'siphon', name: 'Overdrive +', desc: '+35% faster ultimate', icon: '⚡' },
];

export interface StarChestMilestone {
  stars: number;
  gold: number;
}

export const STAR_CHEST_MILESTONES: StarChestMilestone[] = [
  { stars: 10, gold: 600 },
  { stars: 25, gold: 1500 },
  { stars: 45, gold: 3500 },
  { stars: 70, gold: 7500 },
  { stars: 100, gold: 15000 },
];

export function getTotalStars(save: SaveData): number {
  let total = 0;
  for (const v of Object.values(save.stageStars)) {
    if (typeof v === 'number' && v > 0) total += Math.min(3, v);
  }
  return total;
}

export function getNextUnclaimedChest(save: SaveData): StarChestMilestone | null {
  for (const m of STAR_CHEST_MILESTONES) {
    if (!save.claimedStarChests.includes(m.stars)) return m;
  }
  return null;
}

export function rollPerkChoices(ownedCounts: Partial<Record<PerkId, number>>): PerkChoice[] {
  const pool = [...PERK_CATALOG];
  // Fisher-Yates shuffle
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 3).map((p) => ({
    ...p,
    stacks: ownedCounts[p.id] ?? 0,
  }));
}
