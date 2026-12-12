export const realms = ['Amber Vale', 'Frostwild', 'The Cinderlands'];
// Each symbol is one 18-metre section. a/b/c/p are pairs of gates, w and s are
// single and sweeping strikes, v is a vault, B bats, g a mixed pack, G a horde,
// and h/H a brute with a small/large escort.
export const chapters = [
  { name: 'Sunward Span', boss: 'Gorr the Gatekeeper', form: 'titan', waves: 'aBwpacBvw' },
  { name: 'Thornwatch', boss: 'Thornwing', form: 'drake', waves: 'bcHavgwhBp' },
  { name: 'The High Road', boss: 'Mother of Ash', form: 'seer', waves: 'aHwBsvcGpwB' },
  { name: 'Crownfall', boss: 'The Hollow King', form: 'titan', waves: 'cgpBhsawGvBp' },
  { name: 'Icebound Pass', boss: 'Skyrime', form: 'drake', waves: 'ahwBcHvsGaBp' },
  { name: 'Mirror Lake', boss: 'The Pale Oracle', form: 'seer', waves: 'bGHvBspgcaHwv' },
  { name: 'Riven Spire', boss: 'Jarl Ironroot', form: 'titan', waves: 'csaHwgBvapGsh' },
  { name: 'Winterhold', boss: 'Frostmaw', form: 'drake', waves: 'bgvGpHcswGvaBH' },
  { name: 'Ashen Crossing', boss: 'Lord Basalt', form: 'titan', waves: 'acvGBshpGwbHHv' },
  { name: 'Scorchwind', boss: 'The Red Tempest', form: 'drake', waves: 'bgvHspGaHwcGsBp' },
  { name: 'The Ember Vault', boss: 'The Flamebinder', form: 'seer', waves: 'chGaspvHwgBHvcp' },
  { name: 'The Last Citadel', boss: 'Vorr, Sun Eater', form: 'titan', waves: 'bGswpHvGcaHsgBHv' },
] as const;
export const saveKey = 'rune-march:v1';
export const upgrades = ['mages', 'power', 'haste'] as const;
export type Skill = (typeof upgrades)[number];
export const titles = { mages: 'Starting mages', power: 'Spell power', haste: 'Cast speed' };
export const maxRank = 12;
export const maxMages = 36;
export const price = (rank: number) => 45 + rank * 18 + rank * rank * 3;
export const value = (skill: Skill, rank: number) =>
  skill === 'mages' ? 5 + rank : 100 + rank * (skill === 'power' ? 9 : 6);
export const display = (skill: Skill, rank: number) => value(skill, rank) + (skill === 'mages' ? '' : '%');
export type Save = Record<Skill, number> & { gold: number; sound: boolean; stars: number[] };
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
export function readSave(raw: string | null): Save {
  let data: Partial<Save> | undefined;
  try {
    data = JSON.parse(raw ?? '{}');
  } catch {
    /* Use defaults for damaged saves. */
  }
  const count = (n = 0, cap = Number.MAX_SAFE_INTEGER) => (Number.isSafeInteger(n) ? clamp(n, 0, cap) : 0);
  return {
    gold: count(data?.gold),
    sound: data?.sound !== false,
    stars: chapters.map((_, i) => count(data?.stars?.[i], 3)),
    mages: count(data?.mages, maxRank),
    power: count(data?.power, maxRank),
    haste: count(data?.haste, maxRank),
  };
}
export function unlocked(save: Save) {
  const i = save.stars.indexOf(0);
  return i < 0 ? chapters.length - 1 : i;
}
export function buy(save: Save, skill: Skill) {
  const cost = price(save[skill]);
  if (save[skill] === maxRank || save.gold < cost) return false;
  save.gold -= cost;
  save[skill]++;
  return true;
}
