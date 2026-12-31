import type { CommanderId, PairId, PerkChoice, PerkId, SaveData } from './types';

export interface CommanderCatalogItem {
  id: CommanderId;
  name: string;
  icon: string;
  accent: string;
  passive: (level: number) => string;
  describeUltimate: (level: number) => string;
  upgradeStats: { label: string; value: (level: number) => string }[];
  ultName: string;
  bossStage: number;
  baseUpgradeCost: number;
  maxLevel: number;
}

export const COMMANDER_CATALOG: CommanderCatalogItem[] = [
  {
    id: 'vanguard',
    name: 'Vanguard',
    icon: '🤖',
    accent: '#38b6ff',
    passive: (level) => `+${Math.round((getVanguardFireRateMult(level) - 1) * 100)}% squad fire rate`,
    describeUltimate: () => 'Alternates between a mech that fights beside you and an ion beam that sweeps every lane.',
    upgradeStats: [
      { label: 'Squad fire rate', value: level => bonus(getVanguardFireRateMult(level)) },
      { label: 'Mech duration', value: level => seconds(getVanguardMechDuration(level)) },
      { label: 'Ion damage bonus', value: level => bonus(getVanguardUltMult(level)) },
    ],
    ultName: 'Mech / Ion',
    bossStage: 7,
    baseUpgradeCost: 550,
    maxLevel: 5,
  },
  {
    id: 'paladin',
    name: 'Paladin',
    icon: '🛡️',
    accent: '#ffd447',
    passive: (level) => `Gain 1 troop every ${getPaladinRegenSeconds(level)}s`,
    describeUltimate: (level) => `Blocks all hits and defense-line breaches for ${getPaladinDomeDuration(level)}s.`,
    upgradeStats: [
      { label: 'Time to gain 1 troop', value: level => seconds(getPaladinRegenSeconds(level)) },
      { label: 'Dome duration', value: level => seconds(getPaladinDomeDuration(level)) },
    ],
    ultName: 'Aegis Dome',
    bossStage: 21,
    baseUpgradeCost: 700,
    maxLevel: 5,
  },
  {
    id: 'pyromancer',
    name: 'Pyromancer',
    icon: '🔥',
    accent: '#ff6a2b',
    passive: () => 'Your bullets ignite enemies.',
    describeUltimate: () => 'A slow-charging wall of fire sweeps every lane and leaves enemies burning.',
    upgradeStats: [
      { label: 'Burn damage bonus', value: level => bonus(getPyroDamageMult(level)) },
      { label: 'Napalm damage bonus', value: level => bonus(getPyroDamageMult(level)) },
    ],
    ultName: 'Napalm Wall',
    bossStage: 14,
    baseUpgradeCost: 850,
    maxLevel: 5,
  },
  {
    id: 'chrono',
    name: 'Chrono',
    icon: '⏱️',
    accent: '#b47aff',
    passive: (level) => `Every 6th shot deals ${Number(getChronoCritMult(level).toFixed(2))}× damage`,
    describeUltimate: (level) => `Slows enemies and speeds up squad fire for ${getChronoDuration(level)}s.`,
    upgradeStats: [
      { label: 'Sixth-shot damage', value: level => `${Number(getChronoCritMult(level).toFixed(2))}×` },
      { label: 'Bullet Time duration', value: level => seconds(getChronoDuration(level)) },
    ],
    ultName: 'Bullet Time',
    bossStage: 35,
    baseUpgradeCost: 1000,
    maxLevel: 5,
  },
  {
    id: 'blight', name: 'Blight', icon: '🧪', accent: '#b9ec71', bossStage: 28,
    passive: () => 'Squad rounds poison their target.',
    ultName: 'Spore Bloom',
    describeUltimate: () => 'Poison every enemy in sight for three seconds.',
    upgradeStats: [
      { label: 'Poison per hit', value: level => bonus(blightPoison(level)) },
      { label: 'Bloom damage', value: level => level + 2 + '× squad DPS' },
    ],
    baseUpgradeCost: 900, maxLevel: 5,
  },
  {
    id: 'warden', name: 'Gravewarden', icon: '🏮', accent: '#9dffd2', bossStage: 42,
    passive: level => `${Math.round(getWardenReturnShare(level) * 100)}% of soldiers lost in combat march back after four seconds`,
    ultName: 'Midnight Muster',
    describeUltimate: () => 'A ghost platoon charges up every lane and strikes everything in its way.',
    upgradeStats: [
      { label: 'Losses that return after 4s', value: level => Math.round(getWardenReturnShare(level) * 100) + '%' },
      { label: 'Muster damage', value: level => Number(getMusterPower(level).toFixed(1)) + '× squad DPS' },
    ],
    baseUpgradeCost: 1150, maxLevel: 5,
  },
  {
    id: 'breaker', name: 'Titanbreaker', icon: '⚓', accent: '#5fe0d6', bossStage: 49,
    passive: level => `Bosses and armored giants take ${Math.round((getGiantDamageMult(level) - 1) * 100)}% more damage`,
    ultName: 'Titan Fist',
    describeUltimate: () => 'A colossal bronze fist slams down on the toughest enemy. Others nearby take half damage.',
    upgradeStats: [
      { label: 'Damage to bosses and giants', value: level => bonus(getGiantDamageMult(level)) },
      { label: 'Fist damage', value: level => Number(getFistPower(level).toFixed(1)) + '× squad DPS' },
    ],
    baseUpgradeCost: 1300, maxLevel: 5,
  },
];

export function blightPoison(level: number): number { return 0.25 + 0.08 * (level - 1); }

export function commanderAtStage(stage: number) {
  return COMMANDER_CATALOG.find(commander => commander.bossStage === stage);
}

export function grantCommander(save: SaveData, commander: CommanderCatalogItem): boolean {
  if (save.unlockedCommanders.includes(commander.id)) return false;
  save.unlockedCommanders.push(commander.id);
  save.commanderLevels[commander.id] = 1;
  if (!save.selectedCommander) save.selectedCommander = commander.id;
  return true;
}

export function getCommanderLevel(
  save: SaveData & { commanderLevels?: Partial<Record<CommanderId, number>> },
  id: CommanderId
): number {
  return Math.max(1, save.commanderLevels?.[id] ?? 1);
}

export function getCommanderUpgradeCost(item: CommanderCatalogItem, currentLevel: number): number {
  const raw = item.baseUpgradeCost * Math.pow(1.45, currentLevel - 1);
  return Math.round(raw / 25) * 25;
}

export function getVanguardFireRateMult(level: number): number {
  return 1.1 + (level - 1) * 0.04;
}

export function getVanguardUltMult(level: number): number {
  return 1 + (level - 1) * 0.15;
}

export function getVanguardMechDuration(level: number): number {
  return 12 * getVanguardUltMult(level);
}

export function getPaladinRegenSeconds(level: number): number {
  return Math.max(2.5, 4.5 - (level - 1) * 0.5);
}

export function getPaladinDomeDuration(level: number): number {
  return Math.min(5, 3 + Math.max(0, level - 1) * 0.5);
}

export function getPyroDamageMult(level: number): number {
  return 1 + (level - 1) * 0.25;
}

export function getChronoCritMult(level: number): number {
  return 2.0 + (level - 1) * 0.35;
}

export function getChronoDuration(level: number): number {
  return 3.25 + (level - 1) * 0.5;
}

/** Gravewarden: the share of combat losses that walks back into the squad. */
export function getWardenReturnShare(level: number): number {
  return 0.2 + (level - 1) * 0.05;
}

/** Midnight Muster, in seconds of squad fire. */
export function getMusterPower(level: number): number {
  return 4.8 * (1 + (level - 1) * 0.2);
}

/** Titanbreaker: every source of damage against bosses and armored giants. */
export function getGiantDamageMult(level: number): number {
  return 1.2 + (level - 1) * 0.06;
}

/** Titan Fist, in seconds of squad fire, directly under the hand. */
export function getFistPower(level: number): number {
  return 6 * (1 + (level - 1) * 0.15);
}

function bonus(multiplier: number): string {
  return `+${Math.round((multiplier - 1) * 100)}%`;
}

function seconds(duration: number): string {
  return `${Number(duration.toFixed(2))} s`;
}

export function hasAffordableCommanderItem(save: SaveData): boolean {
  for (const cmd of COMMANDER_CATALOG) {
    const owned = save.unlockedCommanders.includes(cmd.id);
    if (owned) {
      const lv = getCommanderLevel(save, cmd.id);
      if (lv < cmd.maxLevel && save.gold >= getCommanderUpgradeCost(cmd, lv)) return true;
    }
  }
  return false;
}

export interface PerkDefinition {
  id: PerkId;
  name: string;
  desc: string;
  icon: string;
}

export const PERK_CATALOG: PerkDefinition[] = [
  { id: 'ricochet', name: 'Ricochet', desc: 'Shots bounce to nearby lanes', icon: '↪️' },
  { id: 'cryo', name: 'Cryo Rounds', desc: 'Cryo Ammo slows 10% more and chills for 0.5s longer', icon: '❄️' },
  { id: 'reinforce', name: 'Reinforce', desc: '+1 troop every 12 kills', icon: '🪖' },
  { id: 'aegis', name: 'Aegis Shield', desc: 'Gain 1 charge. Automatically blocks the next hit or defense-line breach.', icon: '🛡️' },
  { id: 'explosive', name: 'Blast Crits', desc: 'Every 8th shot explodes', icon: '💥' },
  { id: 'siphon', name: 'Overdrive +', desc: '+35% faster ultimate', icon: '⚡' },
  { id: 'crossfire', name: 'Rail Crossfire', desc: 'Hug either rail to fire a diagonal shot for 30% rifle damage per stack.', icon: '↗️' },
  { id: 'precision', name: 'Precision Gates', desc: 'Cross the middle of a full-size blue gate for +8% Overdrive.', icon: '🎯' },
  { id: 'rescue', name: 'Dodge Medics', desc: 'A last-second dodge that earns Close Call recruits 2 troops.', icon: '🚑' },
  { id: 'escort', name: 'Supply Escorts', desc: 'Collect a weapon or ammo pickup to recruit 3 troops.', icon: '📦' },
];

/** What a perk is worth after `n` picks. The engine plays by these numbers and the draft cards print them. */
export const PERK_EFFECTS = {
  ricochetChance: (n: number) => (n > 0 ? Math.min(1, 0.55 + 0.25 * (n - 1)) : 0),
  chillSlow: (n: number) => Math.min(0.55, 0.25 + 0.1 * n),
  chillSeconds: (n: number) => 2.5 + 0.5 * n,
  reinforceEvery: (n: number) => (n > 0 ? Math.max(5, 12 - 3 * (n - 1)) : 0),
  explosiveEvery: (n: number) => (n > 0 ? Math.max(3, 8 - 2 * (n - 1)) : 0),
  siphonRate: (n: number) => 1 + 0.35 * n,
  crossfireDamage: (n: number) => 0.3 * n,
  precisionCharge: (n: number) => 8 * n,
  rescueTroops: (n: number) => 2 * n,
  escortTroops: (n: number) => 3 * n,
};

export interface PerkPair {
  id: PairId;
  perks: readonly [PerkId, PerkId];
  name: string;
  desc: string;
}

/** The numbers behind the pairs. The engine plays by them and the texts below print them. */
export const PAIR_EFFECTS = {
  /** Skip Shot: one bounce in this many explodes. */
  skipshotEvery: 3,
  /** Adrenaline: Overdrive for a Close Call, in points of 100. Without the pair it is 10. */
  adrenalineCharge: 20,
  /** Supply Line: what one kill counts for towards Reinforce while a pickup is running. */
  supplylineKills: 2,
  /** Watchtower: gates crossed through the middle for one shield charge. */
  watchtowerGates: 4,
};

/** Holding one of each perk is enough. Every perk belongs to at least one pair. */
export const PERK_PAIRS: readonly PerkPair[] = [
  { id: 'skipshot', perks: ['ricochet', 'explosive'], name: 'Skip Shot', desc: `Every ${ordinal(PAIR_EFFECTS.skipshotEvery)} bounce explodes.` },
  { id: 'pinball', perks: ['ricochet', 'crossfire'], name: 'Pinball', desc: 'Diagonal rail shots bounce too.' },
  { id: 'deepfreeze', perks: ['cryo', 'explosive'], name: 'Deep Freeze', desc: 'Blasts chill what they hit. Chilled enemies burst into shards that hurt others nearby.' },
  { id: 'adrenaline', perks: ['rescue', 'siphon'], name: 'Adrenaline', desc: `A Close Call charges ${PAIR_EFFECTS.adrenalineCharge}% Overdrive instead of 10%.` },
  { id: 'supplyline', perks: ['reinforce', 'escort'], name: 'Supply Line', desc: 'Kills count double for Reinforce while a pickup is running.' },
  { id: 'watchtower', perks: ['precision', 'aegis'], name: 'Watchtower', desc: `Every ${ordinal(PAIR_EFFECTS.watchtowerGates)} Precision gate adds a Shield charge.` },
];

function ordinal(n: number): string {
  return ['', 'first', 'second', 'third', 'fourth', 'fifth'][n] ?? `${n}th`;
}

export function activePairs(owned: Partial<Record<PerkId, number>>): PerkPair[] {
  return PERK_PAIRS.filter(({ perks }) => perks.every(id => (owned[id] ?? 0) > 0));
}

/** The pairs one more pick of `id` would complete. */
export function pairsCompletedBy(id: PerkId, owned: Partial<Record<PerkId, number>>): PerkPair[] {
  if ((owned[id] ?? 0) > 0) return [];
  return PERK_PAIRS.filter(({ perks }) => perks.includes(id) && perks.every(other => other === id || (owned[other] ?? 0) > 0));
}

/** Perks whose only effect has a ceiling. Cryo is not one: its slow caps, but the chill keeps getting longer. */
const CAPPED_PERKS: Partial<Record<PerkId, (n: number) => number>> = {
  ricochet: PERK_EFFECTS.ricochetChance,
  reinforce: PERK_EFFECTS.reinforceEvery,
  explosive: PERK_EFFECTS.explosiveEvery,
};

/** True once another pick would change nothing. */
export function perkMaxed(id: PerkId, picks: number): boolean {
  const effect = CAPPED_PERKS[id];
  return !!effect && effect(picks) === effect(picks + 1);
}

/** Draft card text: what the perk does on a first pick, then what one more pick changes. */
export function perkCardText(perk: PerkChoice): string {
  const n = perk.stacks;
  if (n === 0) return perk.desc;
  const fx = PERK_EFFECTS;
  const step = (label: string, value: (picks: number) => string): string => {
    const now = value(n);
    const next = value(n + 1);
    return now === next ? `${label} ${now} (max)` : `${label} ${now} → ${next}`;
  };
  const pct = (value: number): string => `${Math.round(value * 100)}%`;
  switch (perk.id) {
    case 'ricochet': return step('Bounce chance', (p) => pct(fx.ricochetChance(p)));
    case 'cryo': return `${step('Slow', (p) => pct(fx.chillSlow(p)))} · ${step('Chill', (p) => `${fx.chillSeconds(p)}s`)}`;
    case 'reinforce': return step('Kills per troop', (p) => `${fx.reinforceEvery(p)}`);
    case 'explosive': return step('Shots per blast', (p) => `${fx.explosiveEvery(p)}`);
    case 'siphon': return step('Overdrive charge', (p) => `+${pct(fx.siphonRate(p) - 1)}`);
    case 'crossfire': return step('Diagonal shot damage', (p) => pct(fx.crossfireDamage(p)));
    case 'precision': return step('Overdrive per gate', (p) => `+${fx.precisionCharge(p)}%`);
    case 'rescue': return step('Troops per close call', (p) => `+${fx.rescueTroops(p)}`);
    case 'escort': return step('Troops per pickup', (p) => `+${fx.escortTroops(p)}`);
    // Shield charges are spent, not levelled: every pick is worth the same.
    case 'aegis': return perk.desc;
  }
}

export interface StarChestMilestone {
  stars: number;
  gold: number;
}

export const STAR_CHEST_MILESTONES: StarChestMilestone[] = [
  { stars: 10, gold: 600 },
  { stars: 25, gold: 1500 },
  { stars: 45, gold: 3500 },
  { stars: 70, gold: 7500 },
  { stars: 100, gold: 15000 },
  // Worlds 6 and 7: same doubling, and like the first set the last chest forgives five missed stars
  { stars: 120, gold: 30000 },
  { stars: 142, gold: 60000 },
];

export const STAR_SQUAD_TARGET = 25;

export function getTotalStars(save: SaveData): number {
  let total = 0;
  for (const v of Object.values(save.stageStars)) {
    if (typeof v === 'number' && v > 0) total += Math.min(3, v);
  }
  return total;
}

export function getNextUnclaimedChest(save: SaveData): StarChestMilestone | null {
  for (const m of STAR_CHEST_MILESTONES) {
    if (!save.claimedStarChests.includes(m.stars)) return m;
  }
  return null;
}

export function rollPerkChoices(
  ownedCounts: Partial<Record<PerkId, number>>,
  previous: readonly PerkChoice[] = [],
  cryoUnlocked = false
): PerkChoice[] {
  const eligible = PERK_CATALOG.filter(perk => (perk.id !== 'cryo' || cryoUnlocked) && !perkMaxed(perk.id, ownedCounts[perk.id] ?? 0));
  const pool = eligible.filter(perk => !previous.some(card => card.id === perk.id));
  if (pool.length < 3) pool.push(...eligible.filter(perk => !pool.includes(perk)).slice(0, 3 - pool.length));
  // Fisher-Yates shuffle
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 3).map((p) => ({
    ...p,
    stacks: ownedCounts[p.id] ?? 0,
    pairs: pairsCompletedBy(p.id, ownedCounts).map(({ id, name, desc }) => ({ id, name, desc })),
  }));
}
