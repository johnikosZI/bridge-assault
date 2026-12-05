import type { CommanderId, PerkChoice, PerkId, SaveData } from './types';

export interface CommanderCatalogItem {
  id: CommanderId;
  name: string;
  icon: string;
  accent: string;
  passive: (level: number) => string;
  describeUltimate: (level: number) => string;
  ultName: string;
  unlockCost: number;
  baseUpgradeCost: number;
  maxLevel: number;
}

export const COMMANDER_CATALOG: CommanderCatalogItem[] = [
  {
    id: 'vanguard',
    name: 'Vanguard',
    icon: '🤖',
    accent: '#38b6ff',
    passive: (level) => `+${Math.round((getVanguardFireRateMult(level) - 1) * 100)}% squad fire rate`,
    describeUltimate: () => 'Alternates between a mech that fights beside you and an ion beam that sweeps every lane.',
    ultName: 'Mech / Ion',
    unlockCost: 900,
    baseUpgradeCost: 550,
    maxLevel: 5,
  },
  {
    id: 'paladin',
    name: 'Paladin',
    icon: '🛡️',
    accent: '#ffd447',
    passive: (level) => `Gain 1 troop every ${getPaladinRegenSeconds(level)}s`,
    describeUltimate: (level) => `Blocks all hits and defense-line breaches for ${getPaladinDomeDuration(level)}s.`,
    ultName: 'Aegis Dome',
    unlockCost: 1800,
    baseUpgradeCost: 700,
    maxLevel: 5,
  },
  {
    id: 'pyromancer',
    name: 'Pyromancer',
    icon: '🔥',
    accent: '#ff6a2b',
    passive: () => 'Your bullets ignite enemies',
    describeUltimate: () => 'A wall of fire sweeps every lane. Enemies keep burning after it passes.',
    ultName: 'Napalm Wall',
    unlockCost: 2800,
    baseUpgradeCost: 850,
    maxLevel: 5,
  },
  {
    id: 'chrono',
    name: 'Chrono',
    icon: '⏱️',
    accent: '#b47aff',
    passive: (level) => `Every 6th shot deals ${Number(getChronoCritMult(level).toFixed(2))}× damage`,
    describeUltimate: (level) => `Slows enemies and speeds up squad fire for ${getChronoDuration(level)}s.`,
    ultName: 'Bullet Time',
    unlockCost: 4200,
    baseUpgradeCost: 1000,
    maxLevel: 5,
  },
];

export function getCommanderLevel(
  save: SaveData & { commanderLevels?: Partial<Record<CommanderId, number>> },
  id: CommanderId
): number {
  return Math.max(1, save.commanderLevels?.[id] ?? 1);
}

export function getCommanderUpgradeCost(item: CommanderCatalogItem, currentLevel: number): number {
  const raw = item.baseUpgradeCost * Math.pow(1.45, currentLevel - 1);
  return Math.round(raw / 25) * 25;
}

export function getVanguardFireRateMult(level: number): number {
  return 1.1 + (level - 1) * 0.04;
}

export function getVanguardUltMult(level: number): number {
  return 1 + (level - 1) * 0.15;
}

export function getPaladinRegenSeconds(level: number): number {
  return Math.max(2.5, 4.5 - (level - 1) * 0.5);
}

export function getPaladinDomeDuration(level: number): number {
  return 8.0 + (level - 1) * 1.2;
}

export function getPyroDamageMult(level: number): number {
  return 1 + (level - 1) * 0.25;
}

export function getChronoCritMult(level: number): number {
  return 2.0 + (level - 1) * 0.35;
}

export function getChronoDuration(level: number): number {
  return 6.5 + (level - 1) * 1.0;
}

export function getCommanderUpgradeSummary(id: CommanderId, currentLevel: number, maxLevel: number): string {
  const lv = currentLevel >= maxLevel ? maxLevel : currentLevel + 1;
  const prefix = currentLevel >= maxLevel ? 'Total:' : `Lv.${lv}:`;
  switch (id) {
    case 'vanguard': {
      const ratePct = Math.round((getVanguardFireRateMult(lv) - 1) * 100);
      const ultPct = Math.round((getVanguardUltMult(lv) - 1) * 100);
      return `${prefix} +${ratePct}% rate · +${ultPct}% ult`;
    }
    case 'paladin': {
      const sec = getPaladinRegenSeconds(lv).toFixed(1).replace(/\.0$/, '');
      const dome = getPaladinDomeDuration(lv).toFixed(1).replace(/\.0$/, '');
      return `${prefix} +1/${sec}s · ${dome}s dome`;
    }
    case 'pyromancer': {
      const pct = Math.round((getPyroDamageMult(lv) - 1) * 100);
      return `${prefix} +${pct}% burn & napalm`;
    }
    case 'chrono': {
      const crit = getChronoCritMult(lv).toFixed(2).replace(/0$/, '');
      const dur = getChronoDuration(lv).toFixed(1).replace(/\.0$/, '');
      return `${prefix} ${crit}× crit · ${dur}s ult`;
    }
  }
}

export function hasAffordableCommanderItem(save: SaveData): boolean {
  for (const cmd of COMMANDER_CATALOG) {
    const owned = save.unlockedCommanders.includes(cmd.id);
    if (!owned) {
      if (save.gold >= cmd.unlockCost) return true;
    } else {
      const lv = getCommanderLevel(save, cmd.id);
      if (lv < cmd.maxLevel && save.gold >= getCommanderUpgradeCost(cmd, lv)) return true;
    }
  }
  return false;
}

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
  { id: 'aegis', name: 'Aegis Shield', desc: 'Gain 1 charge. Automatically blocks the next hit or defense-line breach.', icon: '🛡️' },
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

export function rollPerkChoices(
  ownedCounts: Partial<Record<PerkId, number>>,
  previous: readonly PerkChoice[] = []
): PerkChoice[] {
  const pool = PERK_CATALOG.filter(perk => !previous.some(card => card.id === perk.id));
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
