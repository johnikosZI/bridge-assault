import type { AmmoKind, CacheReward, SaveData, Trophy } from './types';

export interface Mastery {
  world: number;
  ammo: AmmoKind;
  name: string;
  label: string;
  effect: string;
  color: number;
}
export const MASTERIES: Mastery[] = [
  {
    world: 1,
    ammo: 'bankshot',
    name: 'Prospector’s Pass',
    label: 'Bankshot Ammo',
    effect: 'Squad rounds angle out and rebound from a rail.',
    color: 0xffce60,
  },
  {
    world: 2,
    ammo: 'ember',
    name: 'Cinder Lock',
    label: 'Ember Ammo',
    effect: 'Squad rounds burn targets for three seconds.',
    color: 0xff7540,
  },
  {
    world: 3,
    ammo: 'cryoAmmo',
    name: 'Glacier Narrows',
    label: 'Cryo Ammo',
    effect: 'Squad rounds chill enemies. Chilled kills shatter on Frost bridges.',
    color: 0x6ddbff,
  },
  {
    world: 4,
    ammo: 'corrosive',
    name: 'Spore Causeway',
    label: 'Corrosive Ammo',
    effect: 'Acid spreads from the impact to nearby enemies, dealing damage over time.',
    color: 0xa4fb69,
  },
  {
    world: 5,
    ammo: 'piercing',
    name: 'The Last Standard',
    label: 'Piercing Ammo',
    effect: 'Squad rounds pass through the first target and can hit a second.',
    color: 0xff91ba,
  },
  {
    world: 6,
    ammo: 'spectral',
    name: 'Lychgate Row',
    label: 'Spectral Ammo',
    effect: 'Each kill frees a spirit that strikes another enemy.',
    color: 0x9dffd2,
  },
  {
    world: 7,
    ammo: 'quake',
    name: 'Breakwater Run',
    label: 'Quake Ammo',
    effect: 'Every few rounds, a hit sends a shockwave through the enemies around it.',
    color: 0x5fe0d6,
  },
];
export const AMMO_COLORS = Object.fromEntries(MASTERIES.map((m) => [m.ammo, m.color])) as Record<
  AmmoKind,
  number
>;
export const SUPPLY_COST = 100;
export const AMMO_SECONDS = 12;
// Fixed health budgets use the starting squad expected at the source stage, before gates or pickups.
export const CONTRACTS = [
  {
    id: 102,
    stage: 21, hp: 18500,
    trophy: 'horns',
    boss: 'Glacial Sovereign',
    prize: 'Shattered Horns', type: 'Helm',
    twist: 'Two staggered ice discs bank off opposite rails.',
    fee: 750,
  },
  {id: 103, stage: 7, hp: 2200, trophy: 'mesa', boss: 'Canyon Juggernaut', prize: 'Prospector’s Lamp', type: 'Helm',
    twist: 'Bait the rockfall, then cross the marked aftershock to attack during recovery.', fee: 750},
  {id: 104, stage: 14, hp: 4600, trophy: 'forge', boss: 'Inferno Titan', prize: 'Furnace Visor', type: 'Helm',
    twist: 'Break the shield pylons while lava fissures chase your firing position.', fee: 750},
  {id: 105, stage: 28, hp: 36000, trophy: 'spore', boss: 'Blight Overlord', prize: 'Spore Filter', type: 'Helm',
    twist: 'Fire through the amber bloom to break its armor. Dodge the marked slam, then hit the exposed boss.', fee: 750},
  {id: 106, stage: 35, hp: 72000, trophy: 'crown', boss: 'Dread Emperor', prize: 'Imperial Crest', type: 'Helm',
    twist: 'Slip behind the sweeping artillery volley, then punish the Emperor during reload.', fee: 750},
  {id: 107, stage: 42, hp: 110000, trophy: 'lantern', boss: 'The Hollow King', prize: 'Lantern of the Lost', type: 'Helm',
    twist: 'Every soldier the King takes from you comes back on his side.', fee: 750},
  {id: 108, stage: 49, hp: 165000, trophy: 'titanMask', boss: 'The Drowned Colossus', prize: 'Mask of the Deep', type: 'Helm',
    twist: 'Dodge the fists, then break the hand while it is stuck in the deck.', fee: 750},
] as const;
export function isAmmo(kind: CacheReward): kind is AmmoKind {
  return MASTERIES.some((m) => m.ammo === kind);
}
export function hasAmmo(save: SaveData, kind: AmmoKind): boolean {
  return !!save.masteryWins?.includes(kind);
}
export function clearedStage(save: SaveData, id: number): boolean {
  return (save.stageStars[id] ?? 0) > 0 || save.unlockedStage > id;
}
export function canOrder(save: SaveData, kind: CacheReward): boolean {
  return isAmmo(kind) ? hasAmmo(save, kind) : save.unlockedWeapons.includes(kind);
}
export function updateSupplyOrder(save: SaveData, expected: CacheReward | null, next: CacheReward | null): boolean {
  // An order may have already been used by a campaign started in another tab.
  if ((save.supplyOrder ?? null) !== expected || next === expected) return false;
  if (next && !canOrder(save, next)) return false;
  if (!expected) {
    if (save.gold < SUPPLY_COST) return false;
    save.gold -= SUPPLY_COST;
  } else if (!next) {
    save.gold += SUPPLY_COST;
  }
  save.supplyOrder = next;
  return true;
}
export function openContract(save: SaveData, trophy: Trophy): boolean {
  const c = CONTRACTS.find((item) => item.trophy === trophy);
  if (!c) return false;
  if (save.contracts?.includes(trophy)) return true;
  if (!clearedStage(save, c.stage) || save.gold < c.fee) return false;
  save.gold -= c.fee;
  save.contracts = [...(save.contracts ?? []), trophy];
  return true;
}
