import type { CommanderId, SaveData, SuperWeaponKind } from './types';

export const SLALOM_REWARD = 500;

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
  slalomBest: undefined,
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
    // A campaign tab opened before a completed slalom must preserve its one-time prize.
    const existing = localStorage.getItem(STORAGE_KEY);
    let best: number | undefined;
    if (existing) {
      try { best = (JSON.parse(existing) as Partial<SaveData>)?.slalomBest; } catch { /* Replace invalid saves. */ }
    }
    if (typeof best === 'number') {
      if (save.slalomBest === undefined) save.gold += SLALOM_REWARD;
      save.slalomBest = Math.max(save.slalomBest ?? 0, best);
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export async function recordSlalomFinish(save: SaveData, cleared: number): Promise<number> {
  const finish = () => {
    let current = save;
    try {
      if (localStorage.getItem(STORAGE_KEY)) current = loadSave();
    } catch { /* Keep the in-memory game playable when storage is unavailable. */ }
    const best = Math.max(current.slalomBest ?? -1, save.slalomBest ?? -1);
    const reward = best < 0 ? SLALOM_REWARD : 0;
    current.slalomBest = Math.max(best, cleared);
    current.gold += reward;
    Object.assign(save, current);
    writeSave(save);
    return reward;
  };
  if (navigator.locks) {
    try {
      return await navigator.locks.request('bridge-assault-slalom-finish', finish);
    } catch { /* Some private or embedded contexts deny origin locks. */ }
  }
  return finish();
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
