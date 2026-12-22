import type { SaveData } from './types';
import { clearedStage } from './mastery';

/**
 * Squad gear bought with gold in Customize squad > Gear. Purely cosmetic: every trooper wears it, and
 * it is merged into the trooper geometry so the whole army still draws in four calls.
 */
export type HatId = 'hardhat' | 'beret' | 'knight' | 'viking' | 'wizard' | 'sunCrown' | 'pumpkin' | 'diver';
export type PackId = 'radio' | 'medic' | 'crate' | 'rocket' | 'sunWings' | 'coffin' | 'anchor';
export type GunId = 'smg' | 'shotgun' | 'assault' | 'sniper' | 'starLance' | 'reaper' | 'harpoon';
export type GearSlot = 'hat' | 'pack' | 'gun';
export type GearId = HatId | PackId | GunId;

export interface Loadout {
  hat: HatId | null;
  pack: PackId | null;
  gun: GunId | null;
}

export interface GearItem<T extends GearId = GearId> {
  id: T;
  slot: GearSlot;
  name: string;
  price: number;
  detail: string;
  clearStage?: number;
}

// Gear from the last two worlds opens as its stage is cleared and costs about one payout of that stage.
export const HATS: GearItem<HatId>[] = [
  {id: 'hardhat', slot: 'hat', name: 'Bridge Crew Hard Hat', price: 1200, detail: 'Safety first on every crossing.'},
  {id: 'beret', slot: 'hat', name: 'Commando Beret', price: 1800, detail: 'A sharp beret with a gold badge.'},
  {id: 'viking', slot: 'hat', name: 'Raider Horns', price: 3200, detail: 'Steel cap with curved horns.'},
  {id: 'knight', slot: 'hat', name: 'Knight Great Helm', price: 4500, detail: 'Full steel helm with a red plume.'},
  {id: 'wizard', slot: 'hat', name: 'Battle Mage Hat', price: 6000, detail: 'Tall pointed hat for spell-slinging squads.'},
  {id: 'pumpkin', slot: 'hat', name: 'Jack-o’-Lantern', clearStage: 36, price: 120000, detail: 'A carved pumpkin with a candle still burning inside.'},
  {id: 'diver', slot: 'hat', name: 'Diver’s Helmet', clearStage: 43, price: 400000, detail: 'A bronze dome with a brass-ringed window.'},
];

export const PACKS: GearItem<PackId>[] = [
  {id: 'radio', slot: 'pack', name: 'Radio Pack', price: 1500, detail: 'Field radio with a whip antenna.'},
  {id: 'medic', slot: 'pack', name: 'Medic Pack', price: 2200, detail: 'White pack with a red cross.'},
  {id: 'crate', slot: 'pack', name: 'Ammo Crate', price: 3000, detail: 'A wooden crate strapped to every back.'},
  {id: 'rocket', slot: 'pack', name: 'Rocket Pack', price: 6500, detail: 'Twin thrusters with glowing nozzles.'},
  {id: 'coffin', slot: 'pack', name: 'Coffin Pack', clearStage: 38, price: 160000, detail: 'Iron-bound and nailed shut. Something inside is knocking.'},
  {id: 'anchor', slot: 'pack', name: 'Anchor Pack', clearStage: 45, price: 550000, detail: 'A ship’s anchor on a loop of chain.'},
];

export const GUNS: GearItem<GunId>[] = [
  {id: 'smg', slot: 'gun', name: 'Compact SMG', price: 1600, detail: 'Short and boxy. Same stats, new look.'},
  {id: 'shotgun', slot: 'gun', name: 'Pump Shotgun', price: 2600, detail: 'Wooden stock and pump grip. Same stats, new look.'},
  {id: 'assault', slot: 'gun', name: 'Assault Rifle', price: 3800, detail: 'Carry handle and curved magazine. Same stats, new look.'},
  {id: 'sniper', slot: 'gun', name: 'Long Rifle', price: 5500, detail: 'Long barrel, scope and bipod. Same stats, new look.'},
  {id: 'reaper', slot: 'gun', name: 'Reaper Rifle', clearStage: 40, price: 250000, detail: 'A scythe blade hooked under the barrel. Same stats, new look.'},
  {id: 'harpoon', slot: 'gun', name: 'Harpoon Gun', clearStage: 47, price: 750000, detail: 'A barbed bronze bolt and a coil of line. Same stats, new look.'},
];

// Roughly two and a half full stage payouts at each late-campaign boss.
export const PRESTIGE: GearItem[] = [
  {id: 'sunCrown', slot: 'hat', name: 'Sun Crown', clearStage: 21, price: 35000, detail: 'A gold diadem with a turquoise star.'},
  {id: 'starLance', slot: 'gun', name: 'Star Lance', clearStage: 28, price: 100000, detail: 'A floating crystal between gilded fins.'},
  {id: 'sunWings', slot: 'pack', name: 'Sun Wings', clearStage: 35, price: 300000, detail: 'A fan of golden feathers around a sapphire.'},
];

export const GEAR: GearItem[] = [...HATS, ...PACKS, ...GUNS, ...PRESTIGE];

export function gearUnlocked(save: SaveData, item: GearItem): boolean {
  return !item.clearStage || clearedStage(save, item.clearStage);
}

export const NO_GEAR: Loadout = {hat: null, pack: null, gun: null};

export function gearItem(id: GearId): GearItem | undefined {
  return GEAR.find(item => item.id === id);
}

export function ownsGear(save: SaveData, id: GearId): boolean {
  return !!save.ownedGear?.includes(id);
}

/** What the squad is wearing, ignoring anything not owned, no longer sold or saved under the wrong slot. */
export function equippedLoadout(save: SaveData): Loadout {
  const owned = (slot: GearSlot, id: GearId | null | undefined) => (id && ownsGear(save, id) && gearItem(id)?.slot === slot ? id : null);
  return {
    hat: owned('hat', save.equippedHat) as HatId | null,
    pack: owned('pack', save.equippedPack) as PackId | null,
    gun: owned('gun', save.equippedGun) as GunId | null,
  };
}

export function loadoutKey(gear: Loadout): string {
  return (gear.hat ?? '-') + '.' + (gear.pack ?? '-') + '.' + (gear.gun ?? '-');
}

/** Only unlocked gear may be purchased, including when the shop is open in another tab. */
export function buyGear(save: SaveData, id: GearId): boolean {
  const item = gearItem(id);
  if (!item || !gearUnlocked(save, item) || ownsGear(save, id) || save.gold < item.price) return false;
  save.gold -= item.price;
  save.ownedGear = [...(save.ownedGear ?? []), id];
  return true;
}

export function equipGear(save: SaveData, slot: GearSlot, id: GearId | null): void {
  if (id && (!ownsGear(save, id) || gearItem(id)?.slot !== slot)) return;
  if (slot === 'hat') save.equippedHat = id as HatId | null;
  else if (slot === 'pack') save.equippedPack = id as PackId | null;
  else save.equippedGun = id as GunId | null;
}
