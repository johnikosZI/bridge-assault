import { legacyXP, migrateXP, xpCurve, readTalents, type Growth } from './talents.ts';
import { heroes, hunts, oaths, type Hero, type Chapter } from './heroes.ts';
import { equipped, kit, type Kit, type Item } from './gear.ts';
import { extendRoute, trialLimit, worlds } from './worlds.ts';
// Each symbol is a bridge encounter. a/b/c/p are pairs of gates, w and s are
// single and sweeping strikes, v is a vault, B bats, g a mixed pack, G a horde,
// h/H a brute with a small/large escort, r a barricade, t a soul thief.
const original = [
  { name: 'Sunward Span', boss: 'Gorr the Gatekeeper', form: 'titan', waves: 'aBrpwgctv' },
  { name: 'Thornwatch', boss: 'Thornwing', form: 'drake', waves: 'bcHarvgwtBp' },
  { name: 'The High Road', boss: 'Mother of Ash', form: 'seer', waves: 'aHwBrvcGptB' },
  { name: 'Crownfall', boss: 'The Hollow King', form: 'titan', waves: 'bgtHpsGarGvBp' },
  { name: 'Icebound Pass', boss: 'Skyrime', form: 'drake', waves: 'ahtBcHvrGaBp' },
  { name: 'Mirror Lake', boss: 'The Pale Oracle', form: 'seer', waves: 'bGHvBrpgcatws' },
  { name: 'Riven Spire', boss: 'Jarl Ironroot', form: 'titan', waves: 'bsaHrgBvapGth' },
  { name: 'Winterhold', boss: 'Frostmaw', form: 'drake', waves: 'bgvGpHcrwGvatH' },
  { name: 'Ashen Crossing', boss: 'Lord Basalt', form: 'titan', waves: 'acvGtshpGrbHHv' },
  { name: 'Scorchwind', boss: 'The Red Tempest', form: 'drake', waves: 'bgvHspGarcwGtBp' },
  { name: 'The Ember Vault', boss: 'The Flamebinder', form: 'seer', waves: 'ahGtrpvHwgBHvcp' },
  { name: 'The Last Citadel', boss: 'Vorr, Sun Eater', form: 'titan', waves: 'bGrwpHvtcaHsgBHv' },
] as const;
export const chapters = extendRoute('mage', original, heroes.mage.realms);
export const routes: Record<Hero, readonly Chapter[]> = {
  mage: chapters,
  ranger: extendRoute('ranger', hunts, heroes.ranger.realms),
  paladin: extendRoute('paladin', oaths, heroes.paladin.realms),
};
export const saveKey = 'rune-march:v1';
export const upgrades = ['mages', 'power', 'haste'] as const;
export type Skill = (typeof upgrades)[number];
export const titles = { mages: 'Starting mages', power: 'Spell power', haste: 'Cast speed' };
export const maxRank = 16;
export const maxMages = 36;
export const price = (rank: number) => 185 + rank * 7 + rank * rank * 2;
export const value = (skill: Skill, rank: number) =>
  skill === 'mages' ? 5 + rank : 100 + rank * (skill === 'power' ? 9 : 6);
export const display = (skill: Skill, rank: number) => value(skill, rank) + (skill === 'mages' ? '' : '%');
export type Save = Kit &
  Growth &
  Record<Skill, number> & {
    xpCurve: number;
    gold: number;
    sound: boolean;
    stars: number[];
    trials: number[];
    times: number[];
    diamondLesson: boolean;
    crests: number[];
  };
// Character previews use the same starting stats as the next march.
export function startingStats(save: Save, preview?: Item) {
  const stats = equipped(save, preview);
  stats.allies += value('mages', save.mages);
  stats.power += value('power', save.power);
  stats.haste += value('haste', save.haste);
  stats.move += 100;
  stats.charge = Math.min(100, stats.charge);
  return stats;
}
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
export function readSave(raw: string | null, hero: Hero = 'mage'): Save {
  let data: Partial<Save> | undefined;
  try {
    data = JSON.parse(raw ?? '{}');
  } catch {
    /* Use defaults for damaged saves. */
  }
  const count = (n = 0, cap = Number.MAX_SAFE_INTEGER) => (Number.isSafeInteger(n) ? clamp(n, 0, cap) : 0);
  const stars = routes[hero].map((_, i) => count(data?.stars?.[i], 3));
  const trials = worlds.map((_, i) => {
    const t = data?.trials?.[i];
    return typeof t === 'number' && t > 0 && t <= trialLimit ? t : 0;
  });
  const xp =
    data?.xp === undefined
      ? legacyXP(data?.trained === true, stars, trials)
      : data.xpCurve === xpCurve
        ? count(data.xp)
        : migrateXP(count(data.xp));
  return {
    ...kit(data, hero),
    gold: count(data?.gold),
    sound: data?.sound !== false,
    stars,
    trials,
    diamondLesson: !!stars[4] || data?.diamondLesson === true,
    times: stars.map((n, i) => (n ? count(data?.times?.[i]) : 0)),
    crests: stars.map((n, i) => (n ? count(data?.crests?.[i], 7) : 0)),
    xp,
    xpCurve,
    talents: readTalents(hero, xp, data?.talents),
    mages: count(data?.mages, maxRank),
    power: count(data?.power, maxRank),
    haste: count(data?.haste, maxRank),
  };
}
// Campaign records are integer tenths of a second, separately per hero.
export function clock(tenths: number) {
  return (
    Math.floor(tenths / 600) + ':' + String(Math.floor(tenths / 10) % 60).padStart(2, '0') + '.' + (tenths % 10)
  );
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

// The original flat save remains the mage profile. Other campaigns share only the sound preference.
export function loadRoster(raw: string | null) {
  let file;
  try {
    file = JSON.parse(raw ?? '{}');
  } catch {
    file = {};
  }
  const profiles = {
    mage: readSave(raw),
    ranger: readSave(JSON.stringify(file?.ranger ?? {}), 'ranger'),
    paladin: readSave(JSON.stringify(file?.paladin ?? {}), 'paladin'),
  };
  const active: Hero = file?.active === 'ranger' ? 'ranger' : file?.active === 'paladin' ? 'paladin' : 'mage';
  profiles.ranger.sound = profiles.paladin.sound = profiles.mage.sound;
  return { profiles, active };
}
export function serialize(roster: ReturnType<typeof loadRoster>) {
  const { profiles, active } = roster;
  return JSON.stringify({
    ...profiles.mage,
    ranger: profiles.ranger,
    paladin: profiles.paladin,
    active,
    sound: profiles[active].sound,
  });
}
