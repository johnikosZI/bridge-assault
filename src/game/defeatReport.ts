/**
 * Works out what ended a run. The engine logs every lost troop against a cause, and the defeat
 * screen turns the log into one plain sentence and one tip.
 */
const COPY = {
  slam: ['Knight slams', 'Step out of the red ring before the mace lands.'],
  boss: ['Boss attacks', 'Hit the boss, then slide clear when a red ring appears.'],
  breach: ['Giants crossing your line', 'Line up with the closest giant and finish it first.'],
  raiders: ['Raiders', 'Shoot raider packs early, before they reach your squad.'],
  charger: ['Chargers', 'Change lanes when a red arrow points at you.'],
  saw: ['Sawblades', 'Leave the lane as soon as a sawblade appears.'],
  mortar: ['Mortar shells', 'Keep moving when a red circle lands under you.'],
  idle: ['Artillery', 'Artillery finds squads that stand still, so keep moving.'],
  contact: ['Running into giants', 'Shoot giants from range and steer around them.'],
  barrier: ['Barriers', 'Bullets cannot break barriers. Steer around them.'],
  cache: ['Barrel walls', 'Break the barrels in time or steer around them.'],
  keg: ['Powder kegs', 'Shoot kegs from far away, never up close.'],
  gate: ['Red gates', 'Shoot a red gate until it turns blue, or take the other lane.'],
  ground: ['Lava and acid', 'Leave glowing ground right away.'],
  turncoats: ['Your own fallen', 'Lose fewer troops on the way and fewer will rise.'],
  clash: ['The red army', 'Collect more troops before you meet the red army.'],
  colossus: ['The colossus', 'Leave the marked lane, then shoot the hand while it is stuck.'],
  bridge: ['The bridge', 'When the stones crack, move to the side the arrows point to.'],
} as const;

export type LossCause = keyof typeof COPY;

export interface DefeatReport {
  cause: LossCause;
  /** Troops this cause took over the run. */
  lost: number;
  headline: string;
  tip: string;
}

export class LossLog {
  private readonly taken = new Map<LossCause, number>();
  private total = 0;
  private last: LossCause | null = null;

  reset(): void {
    this.taken.clear();
    this.total = 0;
    this.last = null;
  }

  add(cause: LossCause, troops: number): void {
    if (troops <= 0) return;
    this.taken.set(cause, (this.taken.get(cause) ?? 0) + troops);
    this.total += troops;
    this.last = cause;
  }

  lostTo(cause: LossCause): number {
    return this.taken.get(cause) ?? 0;
  }

  /** The cause that took a clear share of the squad, or the final blow when the losses were spread out. */
  report(): DefeatReport | null {
    if (!this.last) return null;
    let cause = this.last;
    for (const [other, troops] of this.taken) if (troops > this.lostTo(cause)) cause = other;
    if (this.lostTo(cause) < this.total * 0.35) cause = this.last;
    const lost = this.lostTo(cause);
    const [name, tip] = COPY[cause];
    return { cause, lost, headline: `${name} took ${lost} ${lost === 1 ? 'troop' : 'troops'}.`, tip };
  }
}

type StatKey = 'squadLevel' | 'damageLevel' | 'fireRateLevel';

/** Enemies that got through call for firepower. Everything else hits the squad itself, so bring more troops. */
const FIREPOWER: ReadonlySet<LossCause> = new Set<LossCause>(['raiders', 'breach', 'charger', 'cache', 'contact']);

/**
 * The affordable upgrade that would have helped most: the kind that answers this defeat, unless that track is
 * already well ahead of the others (levels cost more and add less as they climb).
 */
export function nextUpgrade<T extends { key: StatKey; level: number; cost: number }>(
  cause: LossCause | undefined, upgrades: readonly T[], gold: number
): T | null {
  let best: T | null = null;
  let bestScore = Infinity;
  for (const upgrade of upgrades) {
    if (upgrade.cost > gold) continue;
    const firepower = upgrade.key !== 'squadLevel';
    const score = upgrade.level - (cause && FIREPOWER.has(cause) === firepower ? 1.5 : 0) + upgrade.cost / 1e6;
    if (score < bestScore) { best = upgrade; bestScore = score; }
  }
  return best;
}
