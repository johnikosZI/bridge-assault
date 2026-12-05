import type { SaveData, SuperWeaponKind } from '../game/types';

export interface WeaponCatalogItem {
  kind: SuperWeaponKind;
  name: string;
  tag: string;
  icon: string;
  starter?: boolean;
  unlockCost: number;
  baseUpgradeCost: number;
  maxLevel: number;
  timed: boolean;
}

export const WEAPON_CATALOG: WeaponCatalogItem[] = [
  {
    kind: 'helicopter',
    name: 'Chopper',
    tag: 'Twin guns + rockets',
    icon: '🚁',
    starter: true,
    unlockCost: 0,
    baseUpgradeCost: 450,
    maxLevel: 5,
    timed: true,
  },
  {
    kind: 'minigun',
    name: 'Minigun',
    tag: 'Rapid gold fire',
    icon: '🔥',
    starter: true,
    unlockCost: 0,
    baseUpgradeCost: 500,
    maxLevel: 5,
    timed: false,
  },
  {
    kind: 'tank',
    name: 'Tank',
    tag: 'Splash shells',
    icon: '🛡️',
    unlockCost: 650,
    baseUpgradeCost: 550,
    maxLevel: 5,
    timed: true,
  },
  {
    kind: 'spread',
    name: 'Triple Shot',
    tag: '3-way volley',
    icon: '⚡',
    unlockCost: 850,
    baseUpgradeCost: 600,
    maxLevel: 5,
    timed: false,
  },
  {
    kind: 'laser',
    name: 'Plasma Beam',
    tag: 'Pierces full lane',
    icon: '🔆',
    unlockCost: 1200,
    baseUpgradeCost: 700,
    maxLevel: 5,
    timed: true,
  },
  {
    kind: 'drone',
    name: 'Orbit Drones',
    tag: 'Auto-aim flankers',
    icon: '🛸',
    unlockCost: 1500,
    baseUpgradeCost: 750,
    maxLevel: 5,
    timed: true,
  },
  {
    kind: 'sniper',
    name: 'Railgun',
    tag: '2.2× boss pierce',
    icon: '🎯',
    unlockCost: 1950,
    baseUpgradeCost: 850,
    maxLevel: 5,
    timed: false,
  },
  {
    kind: 'airstrike',
    name: 'Airstrike',
    tag: '8-bomb carpet jet',
    icon: '✈️',
    unlockCost: 2400,
    baseUpgradeCost: 950,
    maxLevel: 5,
    timed: true,
  },
  {
    kind: 'tesla',
    name: 'Tesla Arc',
    tag: 'Chains 5 targets',
    icon: '🌩️',
    unlockCost: 3000,
    baseUpgradeCost: 1100,
    maxLevel: 5,
    timed: true,
  },
];

export const DEFAULT_UNLOCKED_WEAPONS: SuperWeaponKind[] = ['helicopter', 'minigun'];

export function getUnlockedWeapons(save: SaveData & { unlockedWeapons?: SuperWeaponKind[] }): SuperWeaponKind[] {
  const list = save.unlockedWeapons;
  if (!list || list.length === 0) return [...DEFAULT_UNLOCKED_WEAPONS];
  return list;
}

export function isWeaponUnlocked(
  save: SaveData & { unlockedWeapons?: SuperWeaponKind[] },
  kind: SuperWeaponKind
): boolean {
  return getUnlockedWeapons(save).includes(kind);
}

export function getWeaponLevel(
  save: SaveData & { weaponLevels?: Partial<Record<SuperWeaponKind, number>> },
  kind: SuperWeaponKind
): number {
  return Math.max(1, save.weaponLevels?.[kind] ?? 1);
}

export function getWeaponUpgradeCost(item: WeaponCatalogItem, currentLevel: number): number {
  const raw = item.baseUpgradeCost * Math.pow(1.45, currentLevel - 1);
  return Math.round(raw / 25) * 25;
}

/** Damage multiplier granted by weapon upgrade level (Lv.1 = 1.0x, Lv.5 = 1.88x). */
export function getWeaponDamageMultiplier(
  save: SaveData & { weaponLevels?: Partial<Record<SuperWeaponKind, number>> },
  kind: SuperWeaponKind
): number {
  const lv = getWeaponLevel(save, kind);
  return 1 + (lv - 1) * 0.22;
}

/** Bonus seconds granted to timed vehicles/weapons per upgrade level (+1.5s per level). */
export function getWeaponDurationBonus(
  save: SaveData & { weaponLevels?: Partial<Record<SuperWeaponKind, number>> },
  kind: SuperWeaponKind
): number {
  const lv = getWeaponLevel(save, kind);
  return (lv - 1) * 1.5;
}

/** Human-readable preview of what the next upgrade level grants (or total at MAX). */
export function getWeaponUpgradeSummary(item: WeaponCatalogItem, currentLevel: number): string {
  const hasDuration = item.timed && item.kind !== 'airstrike';
  if (currentLevel >= item.maxLevel) {
    const totalDmg = (item.maxLevel - 1) * 22;
    const totalDur = ((item.maxLevel - 1) * 1.5).toFixed(1).replace(/\.0$/, '');
    return hasDuration ? `Total: +${totalDmg}% DMG · +${totalDur}s` : `Total: +${totalDmg}% DMG`;
  }
  const nextLv = currentLevel + 1;
  return hasDuration ? `Lv.${nextLv}: +22% DMG · +1.5s` : `Lv.${nextLv}: +22% DMG`;
}

/**
 * Resolves a barrel cache's reward against the player's Marketplace unlocks.
 * If the stage asks for a locked weapon, picks deterministically from unlocked weapons
 * (keeping Stage 1's iconic Helicopter cache intact since Helicopter & Minigun start unlocked).
 */
export function resolveUnlockedCacheReward(
  save: SaveData & { unlockedWeapons?: SuperWeaponKind[] },
  preferred: SuperWeaponKind,
  seedIndex: number
): SuperWeaponKind {
  const unlocked = getUnlockedWeapons(save);
  if (unlocked.includes(preferred)) return preferred;
  return unlocked[Math.abs(seedIndex) % unlocked.length] ?? 'helicopter';
}

/** Returns true if the player can afford any stat upgrade OR any weapon unlock/upgrade in the Market. */
export function hasAffordableMarketItem(
  save: SaveData & {
    unlockedWeapons?: SuperWeaponKind[];
    weaponLevels?: Partial<Record<SuperWeaponKind, number>>;
  },
  statCosts: number[]
): boolean {
  if (statCosts.some((c) => save.gold >= c)) return true;
  for (const item of WEAPON_CATALOG) {
    const owned = isWeaponUnlocked(save, item.kind);
    if (!owned) {
      if (save.gold >= item.unlockCost) return true;
    } else {
      const lv = getWeaponLevel(save, item.kind);
      if (lv < item.maxLevel && save.gold >= getWeaponUpgradeCost(item, lv)) return true;
    }
  }
  return false;
}
