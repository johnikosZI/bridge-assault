import { rarity, slots, type Item, type Kit, type Slot } from './gear.ts';

// Both the painted character and the marching model use this palette. The
// enchantment colors the enamel and light, while rank changes the metalwork.
const dyes = [
  { enamel: 0xc33324, light: 0xff8042 },
  { enamel: 0x009c83, light: 0x44ffcf },
  { enamel: 0x8347d4, light: 0xd28aff },
];
export const traitColor = (item: Item) => '#' + dyes[item.style].enamel.toString(16).padStart(6, '0');
const metals = [0xffce73, 0x8fdaff, 0xe0ceff, 0xffb52b];

function finish(item: Item) {
  const tier = rarity(item);
  const { enamel, light } = dyes[item.style];
  // The higher the level, the more light shows through the enamel.
  const strength = (item.level - 1) / 36;
  const shade = [16, 8, 0].reduce((rgb, shift) => {
    const base = (enamel >> shift) & 255;
    const highlight = (light >> shift) & 255;
    return rgb | (Math.round(base + (highlight - base) * strength) << shift);
  }, 0);
  return { enamel: shade, light, trim: metals[tier], tier, level: item.level };
}
export type Finish = ReturnType<typeof finish>;
export type Outfit = Partial<Record<Slot, Finish>>;

export function outfit(kit: Kit): Outfit {
  const worn: Outfit = {};
  for (const slot of slots) {
    const item = kit.bag[kit[slot]];
    if (item) worn[slot] = finish(item);
  }
  return worn;
}
