import { isRaider } from './raids.ts';
import type { Hero } from './heroes.ts';
import type { Foe } from './battle.ts';
import { isFinale } from './worlds.ts';

// Total XP. The first thief and Keeper together teach the first level-up.
const thresholds = [
  0, 38, 1100, 2650, 4350, 6200, 8200, 10300, 12500, 14800, 17200, 19700, 22400, 25300, 28400, 31800,
];

// Keep the hero's level and fraction of the current bar when loading an older XP curve.
export const xpCurve = 2;
export function migrateXP(xp: number) {
  const previous = [0, 38, 180, 430, 790, 1240, 1800, 2460, 3200, 4020, 4950, 5950, 8100, 10600, 13700, 17000];
  const next = previous.findIndex((value) => value > xp);
  if (next < 0) {
    const cap = previous.length - 1;
    return Math.min(Number.MAX_SAFE_INTEGER, xp - previous[cap] + thresholds[cap]);
  }
  const i = next - 1;
  const fraction = (xp - previous[i]) / (previous[next] - previous[i]);
  return thresholds[i] + Math.floor(fraction * (thresholds[next] - thresholds[i]));
}

export const levelCap = thresholds.length;
export const levelOf = (xp: number) => {
  const higher = thresholds.findIndex((value) => value > xp);
  return higher < 0 ? levelCap : higher;
};
export function progress(xp: number) {
  const level = levelOf(xp);
  const start = thresholds[level - 1];
  const needed = (thresholds[level] ?? start) - start;
  return { level, current: xp - start, needed, percent: needed ? ((xp - start) * 100) / needed : 100 };
}
export const xpFor = (kind: Foe, small = false) => {
  if (kind === 'totem' || kind === 'chest') return 0;
  if (kind === 'sovereign') return 50;
  if (kind === 'drake' || kind === 'titan' || kind === 'seer') return 30;
  if (kind === 'brute' || kind === 'thief') return 8;
  return small || isRaider(kind) ? 1 : 3;
};

// Pre-XP profiles only prove these kills. Never estimate missed packs or replays.
export function legacyXP(trained: boolean, stars: number[], trials: number[]) {
  const training = trained ? xpFor('thief') + xpFor('titan') : 0;
  const bosses = stars.reduce((total, n, i) => total + (n ? xpFor(isFinale(i) ? 'sovereign' : 'titan') : 0), 0);
  return training + bosses + trials.filter(Boolean).length * xpFor('sovereign');
}

// Stable IDs survive renames. Each column is one path, in prerequisite order.
export const trees = {
  mage: [
    {
      name: 'Winter',
      color: '#82eaff',
      nodes: [
        { id: 'rime', name: 'Rime', icon: 'snow', text: 'Frost from chests and crystals lasts 3 extra seconds.' },
        {
          id: 'deepChill',
          name: 'Deep Chill',
          icon: 'hour',
          text: 'Icy hits slow enemies for 3 seconds instead of 2.',
        },
        {
          id: 'blizzard',
          name: 'Blizzard',
          icon: 'storm',
          text: 'Casting Starfall also gives your shots 5 seconds of Frost.',
        },
      ],
    },
    {
      name: 'Stars',
      color: '#deb2ff',
      nodes: [
        { id: 'orbit', name: 'Orbit', icon: 'orbit', text: 'Arcane splash reaches 25% farther to either side.' },
        { id: 'starburst', name: 'Starburst', icon: 'star', text: 'Splash deals 65% of bolt damage, up from 52%.' },
        {
          id: 'nova',
          name: 'Supernova',
          icon: 'sun',
          text: 'Starfall’s opening blast deals 15% of a boss’s health, up from 12%.',
        },
      ],
    },
    {
      name: 'Aether',
      color: '#ffc97d',
      nodes: [
        {
          id: 'spark',
          name: 'Spark',
          icon: 'haste',
          text: 'Each enemy kill outside Starfall gives 1 extra star charge.',
        },
        {
          id: 'weave',
          name: 'Spellweave',
          icon: 'cross',
          text: 'Power gates also grant +8% haste for the rest of the march.',
        },
        { id: 'conduit', name: 'Conduit', icon: 'crystal', text: 'Collect a world crystal to gain 20 star charge.' },
      ],
    },
  ],
  ranger: [
    {
      name: 'Tracking',
      color: '#ace97a',
      nodes: [
        {
          id: 'trail',
          name: 'Trailblazer',
          icon: 'leaf',
          text: 'Each trail or blade coin gives 11 star charge, up from 7.',
        },
        { id: 'slip', name: 'Slipstream', icon: 'wind', text: 'Pass through a barricade gap to gain 1 guard.' },
        {
          id: 'evade',
          name: 'Evasion',
          icon: 'wings',
          text: 'Dodging a targeted boss strike without protection grants 12 star charge.',
        },
      ],
    },
    {
      name: 'Archery',
      color: '#ffd284',
      nodes: [
        { id: 'barbs', name: 'Barbs', icon: 'arrow', text: 'Piercing hits deal 95% of arrow damage, up from 80%.' },
        {
          id: 'skewer',
          name: 'Skewer',
          icon: 'arrows',
          text: 'Outside Volley, each shot can pierce two extra foes instead of one.',
        },
        {
          id: 'mark',
          name: 'Deadeye',
          icon: 'target',
          text: 'Countershots deal an extra 2% of the boss’s maximum health.',
        },
      ],
    },
    {
      name: 'Frost',
      color: '#86dcff',
      nodes: [
        { id: 'coldSnap', name: 'Cold Snap', icon: 'snow', text: 'Clear an entire pack to gain 3 seconds of Frost.' },
        {
          id: 'frostbite',
          name: 'Frostbite',
          icon: 'fang',
          text: 'Deal 15% more damage to enemies that are already chilled.',
        },
        {
          id: 'whiteout',
          name: 'Whiteout',
          icon: 'storm',
          text: 'Casting Volley grants Frost for the full 5 seconds.',
        },
      ],
    },
  ],
  paladin: [
    {
      name: 'Bastion',
      color: '#a0deff',
      nodes: [
        { id: 'bulwark', name: 'Bulwark', icon: 'shield', text: 'Each recruit gate also grants 1 guard.' },
        {
          id: 'fortress',
          name: 'Fortress',
          icon: 'tower',
          text: 'After guard blocks a hit, protection lasts an extra 0.25 seconds.',
        },
        {
          id: 'aegis',
          name: 'Aegis',
          icon: 'wings',
          text: 'Sanctuary restores up to 5 guard instead of 3, including its reserve.',
        },
      ],
    },
    {
      name: 'Judgment',
      color: '#ffb288',
      nodes: [
        {
          id: 'sweep',
          name: 'Long Reach',
          icon: 'wind',
          text: 'Hammer cleave reaches 50% farther in front of and behind the target.',
        },
        { id: 'radiance', name: 'Radiance', icon: 'sun', text: 'Cleave deals 90% of hammer damage, up from 75%.' },
        {
          id: 'verdict',
          name: 'Verdict',
          icon: 'forge',
          text: 'Every fourth wave of hammers deals 30% more direct and cleave damage.',
        },
      ],
    },
    {
      name: 'Beacon',
      color: '#ffe494',
      nodes: [
        { id: 'vow', name: 'Vow', icon: 'party', text: 'Defeat a soul thief to recruit 1 knight.' },
        {
          id: 'kindle',
          name: 'Kindling',
          icon: 'power',
          text: 'Each full pack cleared gives 8 star charge, even during Sanctuary.',
        },
        {
          id: 'rally',
          name: 'Rally',
          icon: 'banner',
          text: 'If you lost allies this march, Sanctuary brings back 1 knight per cast.',
        },
      ],
    },
  ],
} as const;

export type Talent = (typeof trees)[Hero][number]['nodes'][number]['id'];
export type Growth = { hero: Hero; xp: number; talents: Talent[] };
export const available = (s: Growth) => Math.floor(levelOf(s.xp) / 2) - s.talents.length;
export function skillState(s: Growth, id: Talent) {
  const path = trees[s.hero].find((branch) => branch.nodes.some((n) => n.id === id));
  if (!path) return 'foreign';
  const tier = path.nodes.findIndex((n) => n.id === id);
  const learned = path.nodes.filter((n) => s.talents.includes(n.id)).length;
  if (tier === learned) return 'open';
  if (tier > learned) return 'locked';
  return tier === learned - 1 ? 'refundable' : 'learned';
}
export function learn(s: Growth, id: Talent) {
  if (available(s) <= 0 || skillState(s, id) !== 'open') return false;
  s.talents.push(id);
  return true;
}
export function unlearn(s: Growth, id: Talent) {
  if (skillState(s, id) !== 'refundable') return false;
  s.talents.splice(s.talents.indexOf(id), 1);
  return true;
}
export function readTalents(hero: Hero, xp: number, raw: unknown) {
  const growth: Growth = { hero, xp, talents: [] };
  if (Array.isArray(raw)) for (const id of raw) learn(growth, id);
  return growth.talents;
}
