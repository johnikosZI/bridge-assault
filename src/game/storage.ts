import { recordKeep } from './campaign';
import { betterDailyBest } from './endless';
import { BASE_CAMPAIGN, WORLDS } from './levels';
import { CONTRACTS } from './mastery';
import { COMMANDER_CATALOG, grantCommander } from './progression';
import { recordReach } from './reach';
import { TRAILS } from './trails';
import type { CommanderId, SaveData, SuperWeaponKind } from './types';

// Three save slots. Slot 1 keeps the original key, so existing saves become Slot 1 untouched.
export const SAVE_SLOTS = [1, 2, 3] as const;
export type SaveSlot = typeof SAVE_SLOTS[number];
const ACTIVE_SLOT_KEY = 'bridge_assault_active_slot';
const slotKey = (slot: SaveSlot) => slot === 1 ? 'bridge_assault_save_v1' : `bridge_assault_save_v1_slot${slot}`;
function readActiveSlot(): SaveSlot {
  try {
    const n = Number(localStorage.getItem(ACTIVE_SLOT_KEY));
    if (n === 2 || n === 3) return n;
  } catch { /* Storage unavailable: play in Slot 1. */ }
  return 1;
}
// Read once per page load: a tab keeps writing to the slot it opened with.
const ACTIVE_SLOT: SaveSlot = readActiveSlot();
const STORAGE_KEY = slotKey(ACTIVE_SLOT);
export function activeSlot(): SaveSlot { return ACTIVE_SLOT; }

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
  turboMode: false,
  showFps: undefined,
  keeps: undefined,
  sfxVolume: 1,
  steeringSensitivity: 1,
  haptics: false,
  twoStarGoal: undefined,
  bestEndlessDistance: 0,
  dailyEndlessBest: undefined,
  tutorialCompleted: false,
  slalomBest: undefined,
  masteryWins: [], contracts: [], trophies: [], equippedTrophy: null, equippedTrail: null, equippedUniform: null, supplyOrder: null,
  ownedGear: [], equippedHat: null, equippedPack: null, equippedGun: null,
  unlockedWeapons: [...DEFAULT_UNLOCKED_WEAPONS],
  weaponLevels: {},
  commanderRefundGold: undefined,
  unlockedCommanders: [...DEFAULT_UNLOCKED_COMMANDERS],
  commanderLevels: {},
  selectedCommander: null,
  stageStars: {},
  holidayStars: undefined,
  holidayHeat: undefined,
  claimedStarChests: [],
};

/** One-time gold reward for graduating from Boot Camp. */
export const TUTORIAL_GRADUATION_BONUS = 250;

// A tab may finish a run while another spends gold or collects a trophy.
type Wallet = Pick<SaveData, 'gold' | 'supplyOrder' | 'equippedTrophy' | 'equippedTrail' | 'equippedUniform'
  | 'equippedHat' | 'equippedPack' | 'equippedGun'>;
const lastSaved = new WeakMap<SaveData, Wallet>();
function remember(save: SaveData): SaveData {
  const { gold, supplyOrder, equippedTrophy, equippedTrail, equippedUniform, equippedHat, equippedPack, equippedGun } = save;
  lastSaved.set(save, { gold, supplyOrder, equippedTrophy, equippedTrail, equippedUniform, equippedHat, equippedPack, equippedGun });
  return save;
}
export function loadSave(): SaveData {
  const save = readSave();
  for (const commander of [...COMMANDER_CATALOG].sort((a, b) => a.bossStage - b.bossStage)) {
    if (save.unlockedStage > commander.bossStage || save.stageStars[commander.bossStage] > 0) grantCommander(save, commander);
  }
  // Everyone who finished the original campaign walks straight into the worlds added after it.
  if (save.stageStars[BASE_CAMPAIGN] > 0 && save.unlockedStage <= BASE_CAMPAIGN) {
    save.unlockedStage = BASE_CAMPAIGN + 1;
    if (save.selectedStage === BASE_CAMPAIGN) save.selectedStage = BASE_CAMPAIGN + 1;
  }
  return remember(save);
}
const OWNED_LISTS = ['masteryWins', 'contracts', 'trophies', 'ownedGear', 'unlockedCommanders'] as const;
/**
 * A damaged field costs the player that field, never the whole save. Ids this version does not know stay
 * in the owned lists, because another version may have written them, but nothing unknown is ever worn.
 */
function heal(save: Partial<SaveData>): void {
  for (const list of OWNED_LISTS) {
    if (save[list] !== undefined && !Array.isArray(save[list])) save[list] = [];
  }
  if (save.equippedTrophy && save.equippedTrophy !== 'wake' && !CONTRACTS.some(c => c.trophy === save.equippedTrophy)) save.equippedTrophy = null;
  if (save.equippedTrail && !TRAILS.some(t => t.id === save.equippedTrail)) save.equippedTrail = null;
  if (save.equippedUniform && save.equippedUniform !== 'holiday' && !WORLDS.some(w => w.biome === save.equippedUniform)) save.equippedUniform = null;
  if (save.holidayStars !== undefined && (typeof save.holidayStars !== 'object' || !save.holidayStars || Array.isArray(save.holidayStars))) save.holidayStars = undefined;
  if (save.selectedCommander && !COMMANDER_CATALOG.some(c => c.id === save.selectedCommander)) save.selectedCommander = null;
}

function migrateFrostRewards(save: Partial<SaveData>): void {
  if ((save.slalomBest ?? 0) >= 16 && !save.masteryWins?.includes('cryoAmmo')) {
    save.masteryWins = [...(save.masteryWins ?? []), 'cryoAmmo'];
  }
  if (save.equippedTrophy === 'wake') {
    if (save.equippedTrail === undefined) save.equippedTrail = 'wake';
    save.equippedTrophy = null;
  }
  // Either retired Frost win owns the pair. Either signature keeps the rematch paid.
  if (save.trophies?.includes('wake')) {
    save.trophies = [...new Set(save.trophies.map(t => t === 'wake' ? 'horns' : t))];
  }
  if (save.contracts?.includes('wake') || save.trophies?.includes('horns')) {
    save.contracts = [...new Set([...(save.contracts ?? []).filter(t => t !== 'wake'), 'horns' as const])];
  }
}

function readSave(): SaveData {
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
    heal(parsed);
    migrateFrostRewards(parsed);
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
    const raw = localStorage.getItem(STORAGE_KEY);
    let stored: Partial<SaveData> | undefined;
    try { if (raw) stored = JSON.parse(raw); } catch { /* Replace invalid saves. */ }
    if (stored) {
      heal(stored);
      migrateFrostRewards(stored);
      const previous = lastSaved.get(save);
      if (previous && typeof stored.gold === 'number') {
        save.gold = stored.gold + (save.gold - previous.gold);
        if (previous.supplyOrder === save.supplyOrder) save.supplyOrder = stored.supplyOrder ?? null;
        if (previous.equippedUniform === save.equippedUniform) save.equippedUniform = stored.equippedUniform ?? null;
        if (previous.equippedTrail === save.equippedTrail) save.equippedTrail = stored.equippedTrail ?? null;
        if (previous.equippedTrophy === save.equippedTrophy) save.equippedTrophy = stored.equippedTrophy ?? null;
        if (previous.equippedHat === save.equippedHat) save.equippedHat = stored.equippedHat ?? null;
        if (previous.equippedPack === save.equippedPack) save.equippedPack = stored.equippedPack ?? null;
        if (previous.equippedGun === save.equippedGun) save.equippedGun = stored.equippedGun ?? null;
      }
      // An open tab can finish a run after another tab refunds the retired purchases.
      if (stored.commanderRefundGold !== undefined && save.commanderRefundGold === undefined) {
        save.commanderRefundGold = stored.commanderRefundGold;
        save.unlockedCommanders = [...stored.unlockedCommanders ?? []];
        save.commanderLevels = {...stored.commanderLevels};
        save.selectedCommander = stored.selectedCommander ?? null;
      } else if (stored.commanderRefundGold === save.commanderRefundGold) {
        save.unlockedCommanders = [...new Set([...(stored.unlockedCommanders ?? []), ...save.unlockedCommanders])];
        for (const id of save.unlockedCommanders) {
          save.commanderLevels[id] = Math.max(stored.commanderLevels?.[id] ?? 1, save.commanderLevels[id] ?? 1);
        }
      }
      save.unlockedStage = Math.max(save.unlockedStage, stored.unlockedStage ?? 1);
      for (const [stage, keep] of Object.entries(stored.keeps ?? {})) {
        recordKeep(save, Number(stage), keep.survivors, keep.crowns);
      }
      for (const [stage, reach] of Object.entries(stored.furthest ?? {})) recordReach(save, Number(stage), reach);
      save.twoStarGoal = { ...stored.twoStarGoal, ...save.twoStarGoal };
      for (const [stage, stars] of Object.entries(stored.stageStars ?? {})) {
        save.stageStars[Number(stage)] = Math.max(stars, save.stageStars[Number(stage)] ?? 0);
      }
      for (const [stage, stars] of Object.entries(stored.holidayStars ?? {})) {
        save.holidayStars = { ...save.holidayStars, [stage]: Math.max(stars, save.holidayStars?.[Number(stage)] ?? 0) };
      }
      if (save.commanderRefundGold !== undefined) {
        for (const cmd of COMMANDER_CATALOG) {
          if (save.unlockedStage > cmd.bossStage || save.stageStars[cmd.bossStage] > 0) grantCommander(save, cmd);
        }
      }
      save.bestEndlessDistance = Math.max(stored.bestEndlessDistance ?? 0, save.bestEndlessDistance);
      save.dailyEndlessBest = betterDailyBest(stored.dailyEndlessBest, save.dailyEndlessBest);
      save.masteryWins = [...new Set([...(stored.masteryWins ?? []), ...(save.masteryWins ?? [])])];
      save.contracts = [...new Set([...(stored.contracts ?? []), ...(save.contracts ?? [])])];
      save.trophies = [...new Set([...(stored.trophies ?? []), ...(save.trophies ?? [])])];
      save.ownedGear = [...new Set([...(stored.ownedGear ?? []), ...(save.ownedGear ?? [])])];
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    remember(save);
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function watchSave(save: SaveData, onChange: () => void): void {
  window.addEventListener('storage', event => {
    if (event.key !== STORAGE_KEY) return;
    remember(Object.assign(save, loadSave()));
    onChange();
  });
}

export async function updateWallet<T>(save: SaveData, change: (current: SaveData) => T): Promise<T> {
  const commit = () => {
    try {
      if (localStorage.getItem(STORAGE_KEY)) remember(Object.assign(save, loadSave()));
    } catch { /* Keep the in-memory game playable when storage is unavailable. */ }
    const result = change(save);
    writeSave(save);
    return result;
  };
  if (navigator.locks) {
    let entered = false;
    try {
      return await navigator.locks.request('bridge-assault-wallet', () => {
        entered = true;
        return commit();
      });
    } catch (error) {
      if (entered) throw error;
      // Some embedded browsers deny origin locks.
    }
  }
  return commit();
}

export function resetSave(preserveMuted = false, target?: SaveData): SaveData {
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
  return remember(target ? Object.assign(target, fresh) : fresh);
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

export interface SlotSummary {
  slot: SaveSlot;
  empty: boolean;
  stage: number;
  gold: number;
  stars: number;
}

export function slotSummaries(): SlotSummary[] {
  return SAVE_SLOTS.map(slot => {
    let parsed: Partial<SaveData> | undefined;
    try {
      const raw = localStorage.getItem(slotKey(slot));
      if (raw) parsed = JSON.parse(raw);
    } catch { /* Unreadable slots show as empty. */ }
    if (!parsed) return { slot, empty: true, stage: 1, gold: 0, stars: 0 };
    const stars = Object.values(parsed.stageStars ?? {}).reduce((sum, n) => sum + (Number(n) || 0), 0);
    return { slot, empty: false, stage: parsed.unlockedStage ?? 1, gold: parsed.gold ?? 0, stars };
  });
}

// Sound, steering and haptics belong to the device, so they follow the player into any slot.
type DeviceSettings = Pick<SaveData, 'muted' | 'musicMuted' | 'sfxVolume' | 'steeringSensitivity' | 'haptics'>;

/** Makes `slot` the active save. The caller reloads the page so every system picks it up. */
export function switchSlot(slot: SaveSlot, current: SaveData): boolean {
  const device: DeviceSettings = {
    muted: current.muted, musicMuted: current.musicMuted, sfxVolume: current.sfxVolume,
    steeringSensitivity: current.steeringSensitivity, haptics: current.haptics,
  };
  try {
    const raw = localStorage.getItem(slotKey(slot));
    let target: Partial<SaveData> = {};
    try { if (raw) target = JSON.parse(raw); } catch { /* Replace an unreadable slot. */ }
    localStorage.setItem(slotKey(slot), JSON.stringify({ ...(raw ? target : DEFAULT_SAVE), ...device }));
    localStorage.setItem(ACTIVE_SLOT_KEY, String(slot));
    return true;
  } catch {
    return false;
  }
}
