import { composeEventStage, type StageRecipe } from './levels';
import { getBulletDamage, getFireRate, getStartingSquad } from './storage';
import type { SaveData, StageDefinition } from './types';

/**
 * THE MERRY MARCH: a seasonal world outside the campaign. It is open from the first launch, and every stage is
 * built for the player who starts it: enemy toughness, pace, boss length and pay all follow their own upgrades.
 */
export const HOLIDAY_NAME = 'The Merry March';

type HolidayRecipe = Omit<StageRecipe, 'rank' | 'biome' | 'ease'>;

const RECIPES: HolidayRecipe[] = [
  {
    id: 701,
    name: 'Candy Cane Causeway',
    subtitle: 'Gift Caches • Powder Kegs • Nutcracker Captain',
    lanes: 2,
    length: 1060,
    opener: 'vanguard',
    weapons: ['minigun', 'helicopter', 'tank', 'spread', 'airstrike'],
    beats: 'gate cache rush casc kegs duo myst cache turret gate swarm mul rush cache casc duo',
    boss: 'Nutcracker Captain',
  },
  {
    id: 702,
    name: 'Tinsel Trestle',
    subtitle: 'Sliding Gifts • Shieldbearers • Gingerbread Brute',
    lanes: 2,
    length: 1120,
    opener: 'pack',
    weapons: ['helicopter', 'laser', 'spread', 'drone', 'tank'],
    beats: 'cache gate iceBlock slide duo casc kegs myst wall cache rush gate turret mul swarm cache iceBlock',
    boss: 'Gingerbread Brute',
  },
  {
    id: 703,
    name: 'Sleighbell Span',
    subtitle: '3-Lane Bridge • Charger Pincers • Jingle Jotun',
    lanes: 3,
    length: 1180,
    opener: 'vanguard',
    weapons: ['drone', 'spread', 'tesla', 'helicopter', 'sniper', 'tank'],
    beats: 'gate cache pincer casc duo kegs myst swarm cache rush gate slide turret mul wall cache',
    boss: 'Jingle Jotun',
  },
  {
    id: 704,
    name: 'Toyworks Viaduct',
    subtitle: 'Sawblade Toys • Flame Bombardiers • The Toymaker',
    lanes: 3,
    length: 1240,
    opener: 'vanguard',
    weapons: ['laser', 'minigun', 'airstrike', 'tesla', 'drone', 'helicopter'],
    beats: 'gate cache casc duo kegs myst cache saw gate nest swarm mul cache slide pincer gate cache turret',
    midBoss: 'Clockwork Foreman',
    boss: 'The Toymaker',
  },
  {
    id: 705,
    name: 'Midnight Gate',
    subtitle: 'Holiday Finale • Shield Phalanx • Lord Humbug',
    lanes: 3,
    length: 1320,
    opener: 'vanguard',
    weapons: ['airstrike', 'tesla', 'laser', 'minigun', 'drone', 'tank'],
    beats: 'cache gate casc duo kegs myst cache phalanx gate gaunt mul cache slide pincer gate swarm cache wall turret',
    midBoss: 'The Coal Collector',
    boss: 'Lord Humbug',
  },
];

export const HOLIDAY_STAGE_IDS = RECIPES.map(recipe => recipe.id);
export const HOLIDAY_STAGES = RECIPES.map(({ id, name, subtitle, boss, lanes }) => ({ id, name, subtitle, boss, lanes }));

export const isHoliday = (stageId: number): boolean => HOLIDAY_STAGE_IDS.includes(stageId);

/** The next stage of the event, or null after the finale. */
export function nextHolidayStage(stageId: number): number | null {
  const index = HOLIDAY_STAGE_IDS.indexOf(stageId);
  return index < 0 ? null : HOLIDAY_STAGE_IDS[index + 1] ?? null;
}

/** The home screen advertises the event from 25 November to 6 January. The world itself stays open all year in Worlds. */
export function holidaySeason(now = new Date()): boolean {
  const day = (now.getMonth() + 1) * 100 + now.getDate();
  return day >= 1125 || day <= 106;
}

/** Where the advert sends you: the first stage not beaten yet, or the finale once all are. */
export function holidayEntryStage(save: SaveData): number {
  return HOLIDAY_STAGE_IDS.find(id => !save.holidayStars?.[id]) ?? HOLIDAY_STAGE_IDS[HOLIDAY_STAGE_IDS.length - 1];
}

export function holidayStarTotal(save: SaveData): number {
  return HOLIDAY_STAGE_IDS.reduce((sum, id) => sum + Math.min(3, Math.max(0, save.holidayStars?.[id] ?? 0)), 0);
}

/** Opening firepower with the first cascade collected, at one upgrade level on all three tracks. */
function firepower(level: number): number {
  return (22 + 3 * (level - 1)) * 1.5 * (1 + 0.18 * (level - 1)) * 2.9 * (1 + 0.12 * (level - 1));
}

/** The even upgrade level that shoots as hard as this save does, so lopsided upgrades are judged fairly. */
export function squadLevelOf(save: SaveData): number {
  const power = (getStartingSquad(save) + 12) * getBulletDamage(save) * getFireRate(save);
  let low = 1, high = 2;
  while (firepower(high) < power) high *= 2;
  for (let i = 0; i < 40; i++) {
    const mid = (low + high) / 2;
    if (firepower(mid) < power) low = mid;
    else high = mid;
  }
  return Math.round(low * 100) / 100;
}

/**
 * Evens out the recipes, whose later stages already carry harder waves. Tuned with simulated first tries: about
 * three in four win stage 1 and one in four win the finale, at any upgrade level.
 */
const STEP = [0.92, 0.93, 0.91, 0.87, 0.92];

/**
 * The campaign stage a holiday stage is matched to. The campaign expects one level every two stages; this asks
 * for slightly less, so upgraded squads keep a small edge.
 */
export function holidayRank(save: SaveData): number {
  return Math.round((1 + (squadLevelOf(save) - 1) * 2 * 0.94) * 10) / 10;
}

const mix = (from: number, to: number, t: number): number => Math.round((from + (to - from) * t) * 1000) / 1000;
const built = new Map<string, StageDefinition>();

/** The stage as this player will meet it. */
export function holidayStage(stageId: number, save: SaveData): StageDefinition | undefined {
  const index = HOLIDAY_STAGE_IDS.indexOf(stageId);
  if (index < 0) return undefined;
  const rank = holidayRank(save), key = `${stageId}:${rank}`;
  let stage = built.get(key);
  if (!stage) {
    // New squads get World 1's gentle handling. The handling firms up until about level 8.
    const t = Math.min(1, (rank - 1) / 14), step = STEP[index];
    stage = composeEventStage({
      ...RECIPES[index], rank, biome: 'holiday',
      ease: {
        raiders: mix(0.7, 0.95, t),
        pressure: mix(0.68, 1, t) * step,
        midBoss: mix(5.5, 8, t) * step,
        boss: mix(11.5, 16, t) * step,
        mortars: Math.round(mix(1, 3, t)),
        slam: mix(0.16, 0.23, t),
      },
    });
    built.set(key, stage);
  }
  return stage;
}
