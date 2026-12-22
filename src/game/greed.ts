import { getEndlessLaneCount, seededRandom, type EndlessChunk } from './levels';
import type { GateSpec, KnightSpec, Lane } from './types';

/**
 * Greed gates: triple the squad now, meet a boss with twice the health later. Two of them make it four times.
 * A cash-out gate further on takes the extra troops back, pays gold and lifts the curse.
 *
 * Firepower and every percentage loss scale with the squad, so an uncapped x3 against a x2 boss would simply be a
 * better run. Two things keep it a gamble: a big squad gains at most `troopCap`, and a cursed boss hits harder,
 * which costs nothing to someone who dodges and finishes someone who does not.
 */
export const GREED = {
  /** Most troops one gate can add. Below half of this the squad really does triple. */
  troopCap: 100,
  /** Endless offers a gate or two every cycle and the troops stay, so each one is worth less there. */
  endlessCap: 40,
  /** Added to each blow of a cursed boss, per gate taken, and the most one blow may ever take. */
  blow: 0.25,
  worstBlow: 0.45,
  /** Jackpot for beating the boss, and the certain payout for cashing out, by gates taken (x the stage's jackpot). */
  jackpot: [0, 1, 2.75, 6],
  cashOut: [0, 0.35, 0.9, 1.8],
  /** A mid-boss pays this much of the jackpot. */
  midBoss: 0.6,
  /** The boss grows by this much per gate, so nobody needs to read the health bar to see it. */
  growth: 0.1,
};

const pick = (list: number[], stacks: number): number => list[Math.min(stacks, list.length - 1)];
const tidy = (gold: number): number => Math.round(gold / 25) * 25;

export class GreedRun {
  /** Greed gates taken since the last boss fell. */
  stacks = 0;
  /** Jackpots won this run. */
  won = 0;
  /** Troops the gates added, and the share of the squad that was there without them. */
  private extra = 0;
  private own = 1;

  reset(): void {
    this.lift();
    this.won = 0;
  }

  private lift(): void {
    this.stacks = 0;
    this.extra = 0;
    this.own = 1;
  }

  /** Health multiplier of the next boss: 1, 2, 4... */
  get multiplier(): number {
    return 2 ** this.stacks;
  }

  /** Crossing a greed gate: returns the troops it adds. */
  take(squad: number, times = 3, cap = GREED.troopCap): number {
    const gained = Math.min(cap, Math.round(squad * (times - 1)));
    this.own *= squad / (squad + gained);
    this.extra += gained;
    this.stacks += 1;
    return gained;
  }

  /** Losses fall on everyone alike, so only the surviving share of the extra troops is still there to sell. */
  surplus(squad: number): number {
    return Math.min(this.extra, Math.floor(squad * (1 - this.own)));
  }

  cashValue(jackpot: number): number {
    return tidy(jackpot * pick(GREED.cashOut, this.stacks));
  }

  /** Crossing a cash-out gate: the troops leave, the gold is paid and the next boss is an ordinary one again. */
  cashOut(squad: number, jackpot: number): { troops: number; gold: number } {
    const deal = { troops: this.surplus(squad), gold: this.cashValue(jackpot) };
    this.lift();
    return deal;
  }

  prize(jackpot: number, midBoss = false): number {
    return tidy(jackpot * pick(GREED.jackpot, this.stacks) * (midBoss ? GREED.midBoss : 1));
  }

  /** The cursed boss fell: pays the jackpot. The troops stay and the curse is over. */
  bossDown(jackpot: number, midBoss = false): number {
    const gold = this.prize(jackpot, midBoss);
    this.won += gold;
    this.lift();
    return gold;
  }
}

/** For bosses built outside the usual enemy list (the colossus): multiply its health by this. */
export function greedBossMultiplier(greed: GreedRun): number {
  return greed.multiplier;
}

/** The part of a boss a curse changes. */
export interface CursedBoss {
  hp: number;
  maxHp: number;
  slamPercent: number;
  /** Greed gates already counted in the numbers above. */
  curse: number;
}

/** What one blow takes under this many greed gates. */
export function cursedBlow(percent: number, stacks: number): number {
  return stacks ? Math.max(percent, Math.min(GREED.worstBlow, percent * (1 + GREED.blow * stacks))) : percent;
}

/** Bosses stream in 150 m ahead, so a gate can change one that is already walking. Keeps its share of health. */
export function curseBoss(boss: CursedBoss, spec: Pick<KnightSpec, 'slamPercent'>, stacks: number): void {
  if (boss.curse === stacks) return;
  const change = 2 ** (stacks - boss.curse);
  boss.hp *= change;
  boss.maxHp *= change;
  boss.slamPercent = cursedBlow(spec.slamPercent ?? 0.24, stacks);
  boss.curse = stacks;
}

export const GREED_FIRST_WAVE = 4;
/** Just past the chunk seam: nothing else in any Endless chunk stands within 7 m before it or 4 m after. */
const GREED_OFFSET = 4;

/**
 * Greed gates for one Endless chunk, on top of what `createEndlessChunk` built. Each boss cycle offers one, often a
 * second on the next wave, and always a way out on the boss wave. Classic and veteran only: the caller leaves the
 * Daily Bridge alone. Its own random stream, so no other roll of the run moves.
 */
export function endlessGreedGates(chunk: Pick<EndlessChunk, 'wave' | 'startZ' | 'gates'>, seed: number): GateSpec[] {
  const { wave, startZ } = chunk;
  // A veteran run opens on a late wave: its first chunk starts under the squad's feet, with no time to choose
  if (wave < GREED_FIRST_WAVE || startZ === 0) return [];
  const step = (wave - 1) % 3;
  const random = seededRandom(seed ^ Math.imul(Math.floor((wave - 1) / 3), 0x47524545));
  const second = random() < 0.65;
  if (step === 1 && !second) return [];
  // Never in the lane of an opening +1 staircase: turning the offer down must cost nothing
  const lanes: Lane[] = getEndlessLaneCount(wave) === 3 ? ['left', 'center', 'right'] : ['left', 'right'];
  const free = lanes.filter(lane => !chunk.gates.some(g => g.compact && g.lane === lane));
  for (let i = 0; i < step; i++) random();
  const spot = { z: startZ + GREED_OFFSET, lane: free[Math.floor(random() * free.length)], width: lanes.length === 3 ? 3.4 : 3.6 };
  return [step === 2 ? { ...spot, op: 'add', value: 0, cashOut: true } : { ...spot, op: 'mul', value: 3, greed: true }];
}
