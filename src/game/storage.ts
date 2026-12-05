import type { CommanderId, SaveData, SuperWeaponKind } from './types';

const STORAGE_KEY = 'bridge_assault_save_v1';

const DEFAULT_UNLOCKED_WEAPONS: SuperWeaponKind[] = ['helicopter', 'minigun'];
const DEFAULT_UNLOCKED_COMMANDERS: CommanderId[] = [];

const DEFAULT_SAVE: SaveData = {
  gold: 0,
  unlockedStage: 1,
  selectedStage: 1,
  squadLevel: 1,
  damageLevel: 1,
  fireRateLevel: 1,
  muted: false,
  musicMuted: false,
  bestEndlessDistance: 0,
  tutorialCompleted: false,
  unlockedWeapons: [...DEFAULT_UNLOCKED_WEAPONS],
  weaponLevels: {},
  unlockedCommanders: [...DEFAULT_UNLOCKED_COMMANDERS],
  commanderLevels: {},
  selectedCommander: null,
  stageStars: {},
  claimedStarChests: [],
};

/** One-time gold reward for graduating from Boot Camp. */
export const TUTORIAL_GRADUATION_BONUS = 250;

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_SAVE,
        unlockedWeapons: [...DEFAULT_UNLOCKED_WEAPONS],
        weaponLevels: {},
        unlockedCommanders: [...DEFAULT_UNLOCKED_COMMANDERS],
        commanderLevels: {},
        selectedCommander: null,
        stageStars: {},
        claimedStarChests: [],
      };
    }
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const unlocked =
      Array.isArray(parsed.unlockedWeapons) && parsed.unlockedWeapons.length > 0
        ? parsed.unlockedWeapons
        : [...DEFAULT_UNLOCKED_WEAPONS];
    const commanders = Array.isArray(parsed.unlockedCommanders) ? [...parsed.unlockedCommanders] : [];
    const selectedCommander: CommanderId | null =
      parsed.selectedCommander && commanders.includes(parsed.selectedCommander)
        ? parsed.selectedCommander
        : null;
    return {
      ...DEFAULT_SAVE,
      ...parsed,
      unlockedWeapons: [...unlocked],
      weaponLevels: { ...(parsed.weaponLevels ?? {}) },
      unlockedCommanders: commanders,
      commanderLevels: { ...(parsed.commanderLevels ?? {}) },
      selectedCommander,
      stageStars: { ...(parsed.stageStars ?? {}) },
      claimedStarChests: Array.isArray(parsed.claimedStarChests) ? [...parsed.claimedStarChests] : [],
    };
  } catch {
    return {
      ...DEFAULT_SAVE,
      unlockedWeapons: [...DEFAULT_UNLOCKED_WEAPONS],
      weaponLevels: {},
      unlockedCommanders: [...DEFAULT_UNLOCKED_COMMANDERS],
      commanderLevels: {},
      selectedCommander: null,
      stageStars: {},
      claimedStarChests: [],
    };
  }
}

export function writeSave(save: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function resetSave(preserveMuted = false): SaveData {
  const fresh: SaveData = {
    ...DEFAULT_SAVE,
    muted: preserveMuted,
    unlockedWeapons: [...DEFAULT_UNLOCKED_WEAPONS],
    weaponLevels: {},
    unlockedCommanders: [...DEFAULT_UNLOCKED_COMMANDERS],
    commanderLevels: {},
    selectedCommander: null,
    stageStars: {},
    claimedStarChests: [],
  };
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
  } catch {
    // Ignore storage errors
  }
  return fresh;
}

export function getUpgradeCost(level: number, baseCost: number): number {
  const raw = baseCost * Math.pow(1.38, level - 1);
  return Math.round(raw / 25) * 25;
}

// Tougher starting stats (~44 DPS: 10 troops * 2.9/s * 1.5 dmg) so every stage demands active steering & upgrades
export function getStartingSquad(save: SaveData): number {
  return 10 + (save.squadLevel - 1) * 3;
}

export function getBulletDamage(save: SaveData): number {
  return 1.5 * (1 + (save.damageLevel - 1) * 0.18);
}

export function getFireRate(save: SaveData): number {
  return 2.9 * (1 + (save.fireRateLevel - 1) * 0.12);
}
