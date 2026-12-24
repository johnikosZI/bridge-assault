import { HOLIDAY_STAGE_IDS } from './holiday';
import { WORLDS } from './levels';
import type { BiomeId, SaveData, WorldDefinition } from './types';

export interface ArmorPalette {
  suit: number;
  plate: number;
  panel: number;
  shoulder: number;
  trim: number;
  pack: number;
  beacon: number;
  helmet: number;
  visor: number;
}

export const FIELD_ARMOR: ArmorPalette = {
  suit: 0x1b2638, plate: 0x3f7fd0, panel: 0x8dbcf2, shoulder: 0xb9d2ee, trim: 0xf2f7fd,
  pack: 0x2a3344, beacon: 0x4fe3ff, helmet: 0x4a8ee0, visor: 0x070b12,
};

export const UNIFORMS: Record<BiomeId, {name: string; palette: ArmorPalette}> = {
  canyon: {name: 'Mesa Ranger', palette: {suit: 0x443126, plate: 0xcb9760, panel: 0xdfbd87,
    shoulder: 0x995530, trim: 0xffdb9a, pack: 0x72472d, beacon: 0xffbd50, helmet: 0xd5a971, visor: 0x504030}},
  magma: {name: 'Emberguard', palette: {suit: 0x202431, plate: 0x30313d, panel: 0x4a4652,
    shoulder: 0x332e38, trim: 0xff792c, pack: 0x302938, beacon: 0xffb63d, helmet: 0x2d2e38, visor: 0xff8531}},
  frost: {name: 'Glacier Guard', palette: {suit: 0x697f95, plate: 0xe8f2f5, panel: 0xa5b9c7,
    shoulder: 0xf4fbff, trim: 0x8ca7b9, pack: 0xc7d7de, beacon: 0x69eaff, helmet: 0xf3f9fb, visor: 0x56d8ff}},
  toxic: {name: 'Hazmat Recon', palette: {suit: 0x292e25, plate: 0xbaca38, panel: 0x697e31,
    shoulder: 0x344336, trim: 0xe2f065, pack: 0x3c5142, beacon: 0xa5ff77, helmet: 0xb8cb49, visor: 0x214643}},
  crimson: {name: 'Crimson Honor Guard', palette: {suit: 0x342535, plate: 0x923347, panel: 0xbd4958,
    shoulder: 0x832b43, trim: 0xf5c978, pack: 0x53283a, beacon: 0xffdb91, helmet: 0x9f384d, visor: 0xf0bd66}},
  hollow: {name: 'Grave Watch', palette: {suit: 0x22264a, plate: 0x4a5188, panel: 0x8f9ac6,
    shoulder: 0x343a6a, trim: 0xc9d2e4, pack: 0x2b2f52, beacon: 0x9dffd2, helmet: 0x555d96, visor: 0x9dffd2}},
  titan: {name: 'Titan Hunter', palette: {suit: 0x17363f, plate: 0x2f7c82, panel: 0xd19a55,
    shoulder: 0xb87a3c, trim: 0xf0cf95, pack: 0x21474f, beacon: 0x7df5ea, helmet: 0x3a8a8f, visor: 0x0d2329}},
  holiday: {name: 'Sleigh Guard', palette: {suit: 0x17432f, plate: 0xc92a3a, panel: 0xfff1e0,
    shoulder: 0xe0404c, trim: 0xffd56a, pack: 0x7a4a2c, beacon: 0xffe08a, helmet: 0xd12f3f, visor: 0x16241f}},
};

export function worldStars(save: SaveData, world: WorldDefinition): number {
  return world.stageIds.reduce((sum, id) => sum + Math.max(0, Math.min(3, Math.floor(save.stageStars[id] || 0))), 0);
}

/** A campaign world's uniform takes every star in it. The holiday one only takes a clear of each stage, whatever your level. */
export function ownsUniform(save: SaveData, biome: BiomeId): boolean {
  if (biome === 'holiday') return HOLIDAY_STAGE_IDS.every(id => (save.holidayStars?.[id] ?? 0) > 0);
  const world = WORLDS.find(w => w.biome === biome);
  return !!world && worldStars(save, world) === world.stageIds.length * 3;
}
