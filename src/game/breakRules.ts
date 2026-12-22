import { crownRoute } from './campaign';
import { getLaneLayout, laneToX } from './models';
import type { BarrelCacheSpec, BridgeBreakSpec, GateSpec, KnightSpec, Lane, StageDefinition } from './types';

/**
 * The rules of a breaking bridge, with nothing drawn: where the ground is, when it goes and what it
 * costs to stand in the wrong place. A break is measured in metres the squad has walked into the
 * section (`u`, negative while it is still ahead), so whatever stops the bridge also stops the break.
 */

/** Seconds of warning at normal speed. Turbo runs the game 1.3 times faster, which still leaves 1.5. */
export const BREAK_WARNING = 2;
/** How far a broken section travels past the squad before the camera can no longer see it. */
const OUT_OF_VIEW = 22;
/** The ranks reach a little ahead of and behind the squad's centre. */
const RANKS = 2;
const SHOVE = 5;
const TOLL_EVERY = 0.3;
const SPARED_SECONDS = 1.5;
/** Metres into a splitting section where the prizes stand, one on each half. */
export const PRIZE_AT = 24;
const SPLIT_AT = 8;

export type Side = -1 | 1;

export interface BreakPlan {
  spec: BridgeBreakSpec;
  kind: BridgeBreakSpec['kind'];
  side: Side;
  lanes: 2 | 3;
  /** Half the deck, and how far the squad's centre may steer. */
  half: number;
  clampX: number;
  length: number;
  speed: number;
  /** Collapse: the lip of the hole. Swing: half the width of what still hangs together. */
  edge: number;
  warnAt: number;
  openAt: number;
  endAt: number;
  clearAt: number;
}

export interface Footing {
  active: boolean;
  /** Where the squad's centre loses nobody. */
  min: number;
  max: number;
  /** Solid ground the ranks have to fit on. */
  left: number;
  right: number;
  /** Metres past the safe line at which the toll is at its worst. */
  soft: number;
  /** Share of the squad lost each second at worst, and the most one event may take. */
  rate: number;
  cap: number;
}

export const newFooting = (): Footing => ({ active: false, min: 0, max: 0, left: 0, right: 0, soft: 1, rate: 0, cap: 0 });

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smooth = (v: number) => { const t = clamp(v, 0, 1); return t * t * (3 - 2 * t); };

export function planBreak(spec: BridgeBreakSpec, lanes: 2 | 3, speed: number): BreakPlan {
  const { bridgeWidth, clampX } = getLaneLayout(lanes);
  const side: Side = spec.side === 'left' ? -1 : 1;
  const long = spec.kind === 'collapse' || spec.kind === 'split';
  // `seconds` stretches the warning of a fall, or limits how long a lean or a sway lasts
  const warning = speed * (long ? Math.max(BREAK_WARNING, spec.seconds ?? 0) : BREAK_WARNING);
  const openAt = spec.kind === 'collapse' ? -6 : spec.kind === 'split' ? SPLIT_AT : 0;
  const endAt = long ? spec.length + RANKS : Math.min(spec.length, (spec.seconds ?? Infinity) * speed);
  return {
    spec, kind: spec.kind, side, lanes, half: bridgeWidth / 2, clampX, length: spec.length, speed,
    edge: spec.kind === 'swing' ? (lanes === 3 ? 3.9 : 2.7) : lanes === 3 && spec.kind === 'collapse' ? -side * 1.95 : 0,
    warnAt: openAt - warning, openAt, endAt, clearAt: spec.length + OUT_OF_VIEW,
  };
}

/** Both ends of a section stay tied to the bridge. */
const tied = (plan: BreakPlan, s: number) => smooth(s / 6) * smooth((plan.length - s) / 6);

/** How far the deck has leaned over, from 0 to 1. It creaks a little before it goes. */
export function lean(plan: BreakPlan, u: number): number {
  if (plan.kind !== 'tilt') return 0;
  return (0.22 * smooth((u - plan.warnAt) / 8) + 0.78 * smooth((u - plan.openAt + 3) / 8)) * (1 - smooth((u - plan.endAt + 5) / 7));
}

/** Rise per metre across the deck. The high rail stays put and everything else sinks from it. */
export const slope = (plan: BreakPlan, u: number, s: number) =>
  -plan.side * lean(plan, u) * tied(plan, s) * (plan.lanes === 3 ? 0.115 : 0.14);

/** Sideways swing of the span `s` metres in. */
export function sway(plan: BreakPlan, u: number, s: number): number {
  if (plan.kind !== 'swing') return 0;
  const grow = (0.3 * smooth((u - plan.warnAt) / 10) + 0.7 * smooth((u - plan.openAt + 4) / 8)) * (1 - smooth((u - plan.endAt + 4) / 7));
  const beat = (Math.PI * 2) / (3.5 * plan.speed);
  return plan.side * (plan.lanes === 3 ? 3.2 : 2.2) * grow * tied(plan, s) * Math.sin(beat * u + 0.035 * (s - u));
}

/** Where the squad can stand with its centre `u` metres into the section. `loser` is the half a split drops. */
export function footing(plan: BreakPlan, u: number, loser: number, out: Footing): Footing {
  const { clampX, half } = plan;
  out.active = false;
  out.min = -clampX;
  out.max = clampX;
  out.left = -half;
  out.right = half;
  // A swinging span stays narrow after it has settled
  if (u < -RANKS || u > (plan.kind === 'swing' ? plan.length : plan.endAt)) return out;
  if (plan.kind === 'tilt') {
    if (u < 0) return out;
    out.active = true;
    if (plan.side < 0) out.min = -clampX + 1.1;
    else out.max = clampX - 1.1;
    out.soft = 0.8;
    out.rate = 0.1 * lean(plan, u);
    out.cap = 0.3;
  } else if (plan.kind === 'swing') {
    out.active = true;
    const c = sway(plan, u, u);
    const room = plan.edge - (plan.lanes === 3 ? 1.2 : 1);
    out.left = c - plan.edge;
    out.right = c + plan.edge;
    out.min = Math.max(-clampX, c - room);
    out.max = Math.min(clampX, c + room);
    out.soft = 1.3;
    out.rate = 0.2;
    out.cap = 0.35;
  } else {
    const gone = plan.kind === 'collapse' ? plan.side : loser;
    if (!gone || u < plan.openAt) return out;
    out.active = true;
    const lip = plan.kind === 'collapse' ? plan.edge : -gone * 0.3;
    if (gone < 0) { out.left = lip; out.min = lip + (plan.kind === 'collapse' ? 0.9 : 0.6); }
    else { out.right = lip; out.max = lip - (plan.kind === 'collapse' ? 0.9 : 0.6); }
    out.soft = 1.6;
    out.rate = 0.45;
    out.cap = 0.5;
  }
  return out;
}

/** Metres a point is outside the safe line. Negative is to the left of it. */
export const strayed = (f: Footing, x: number) => (!f.active ? 0 : x < f.min ? x - f.min : x > f.max ? x - f.max : 0);

/** True where stone at `x`, `s` metres in, belongs to a part that falls. */
export function doomed(plan: BreakPlan, x: number, s: number, loser: number, slack = 0): boolean {
  if (s < 0 || s > plan.length) return false;
  if (plan.kind === 'collapse') return plan.side * (x - plan.edge) > slack;
  if (plan.kind === 'split') return loser !== 0 && loser * x > slack;
  return plan.kind === 'swing' && Math.abs(x) > plan.edge + slack;
}

/** One break from its first crack to the moment it is out of sight. */
export class BreakRun {
  u: number;
  opened = false;
  loser = 0;
  /** Seconds since the ground went. */
  since = 0;
  taken = 0;
  readonly footing = newFooting();
  private entry = 0;
  private owed = 0;
  private wait = 0;
  private spared = 0;
  private stray = Infinity;

  constructor(readonly plan: BreakPlan, distance: number) {
    this.u = distance - plan.spec.z;
  }

  get done(): boolean {
    return this.u >= this.plan.clearAt;
  }

  /** The bridge moved. Returns true on the step the ground gives way. */
  advance(dt: number, moved: number, x: number, targetX: number, squad: number): boolean {
    this.u += moved;
    if (this.opened) this.since += dt;
    let broke = false;
    if (!this.opened && this.u >= this.plan.openAt) {
      this.opened = broke = true;
      this.entry = squad;
      if (this.plan.kind === 'split') {
        // The half with fewer soldiers on it is the half that goes
        const lead = Math.abs(x) > 0.05 ? x : Math.abs(targetX) > 0.05 ? targetX : this.plan.side;
        this.loser = lead > 0 ? -1 : 1;
        this.owed = squad * 0.3 * Math.max(0, 1 - Math.abs(x) / 0.9);
      }
    }
    footing(this.plan, this.u, this.loser, this.footing);
    return broke;
  }

  /** What the bridge does to the player's steering. */
  steer(dt: number, targetX: number, moving: boolean): number {
    const { plan, footing: f } = this;
    if (!f.active) return targetX;
    if (plan.kind === 'tilt') {
      const slide = moving ? plan.side * (plan.lanes === 3 ? 2.8 : 2.2) * lean(plan, this.u) : 0;
      return clamp(targetX + slide * dt, -plan.clampX, plan.clampX);
    }
    const out = strayed(f, targetX);
    if (plan.kind === 'swing') return targetX - Math.sign(out) * Math.min(Math.abs(out), 2.5 * dt);
    // Nobody walks into an open hole, and whoever is over one scrambles for the lip
    this.stray = Math.max(0, Math.min(this.stray, Math.abs(out)) - SHOVE * dt);
    return targetX - Math.sign(out) * Math.max(0, Math.abs(out) - this.stray);
  }

  /** Soldiers to lose this step. Report what the squad really lost through `paid`. */
  toll(dt: number, moving: boolean, x: number, squad: number): number {
    // Nothing is charged while a boss or a finisher holds the bridge still
    if (!moving || !this.opened) return 0;
    this.spared -= dt;
    if (this.spared > 0) return 0;
    const f = this.footing;
    this.owed += Math.min(1, Math.abs(strayed(f, x)) / f.soft) * f.rate * this.entry * dt;
    this.wait -= dt;
    if (this.wait > 0 || this.owed < 1) return 0;
    this.wait = TOLL_EVERY;
    const troops = Math.min(Math.floor(this.owed), Math.floor(this.entry * f.cap) - this.taken, squad - 1);
    this.owed -= Math.floor(this.owed);
    return Math.max(0, troops);
  }

  /** A shield that takes the blow buys a moment, so one fall cannot burn through every charge. */
  paid(lost: number): void {
    this.taken += lost;
    if (!lost) {
      this.spared = SPARED_SECONDS;
      this.owed = 0;
    }
  }
}

// ---------------------------------------------------------------------------
// Placement
// ---------------------------------------------------------------------------

/** A boss is in view from here on, and holds the squad until it dies. */
const BOSS_IN_VIEW = 62;
const BREAK_SPACING = 40;
const LENGTHS = { collapse: [14, 44], tilt: [22, 52], swing: [30, 60], split: [34, 48] };

/** Metres of the stage during which a break is on screen. */
export function breakWindow(spec: BridgeBreakSpec, stage: Pick<StageDefinition, 'laneCount' | 'scrollSpeed'>): [number, number] {
  const plan = planBreak(spec, stage.laneCount, stage.scrollSpeed);
  return [spec.z + plan.warnAt, spec.z + plan.clearAt];
}

/** Anything here would be unsafe to play. The game leaves such a break out. */
function unsafe(spec: BridgeBreakSpec, stage: StageDefinition, before: BridgeBreakSpec | undefined): string[] {
  const found: string[] = [];
  const at = `${spec.kind} at ${spec.z}`;
  const [from, to] = breakWindow(spec, stage);
  const [short, long] = LENGTHS[spec.kind];
  if (spec.length < short || spec.length > long) found.push(`${at}: length must be ${short} to ${long}`);
  if (from < 45) found.push(`${at}: starts before the opening run is over`);
  if (to > stage.length) found.push(`${at}: runs past the end of the stage`);
  for (const k of stage.knights) {
    if (!k.isBoss) continue;
    // A mid-boss dies on its spot, so ground behind that spot is free again. The last boss ends the run.
    if (to > k.z - BOSS_IN_VIEW && (!k.isMidBoss || from < k.z - 12 || spec.z < k.z + 4)) {
      found.push(`${at}: overlaps the ${k.isMidBoss ? 'mid-boss' : 'boss arena'} at ${k.z}`);
    }
  }
  if (before && from < breakWindow(before, stage)[1] + BREAK_SPACING) found.push(`${at}: too close to the break at ${before.z}`);
  return found;
}

const inOrder = (stage: StageDefinition) => [...(stage.breaks ?? [])].sort((a, b) => a.z - b.z);

/**
 * Every reason a stage's breaks should not ship as placed, or an empty list. The first group is
 * enforced in play as well. The rest is about fairness, and only a person can fix it.
 */
export function checkBreaks(stage: StageDefinition): string[] {
  const found: string[] = [];
  const crowns = crownRoute(stage);
  let before: BridgeBreakSpec | undefined;
  for (const spec of inOrder(stage)) {
    found.push(...unsafe(spec, stage, before));
    before = spec;
    const plan = planBreak(spec, stage.laneCount, stage.scrollSpeed);
    const at = `${spec.kind} at ${spec.z}`;
    const falls = (lane: Lane, z: number) => doomed(plan, laneToX(lane, stage.laneCount), z - spec.z, 0, 0.2);
    const within = (z: number, slack = 0) => z >= spec.z - slack && z <= spec.z + spec.length + slack;
    for (const g of stage.gates) {
      if (!within(g.z)) continue;
      if (spec.kind === 'split') found.push(`${at}: the gate at ${g.z} stands where the prizes go`);
      else if (g.moving) found.push(`${at}: the moving gate at ${g.z} would slide over broken ground`);
      else if (falls(g.lane, g.z) && crowns.has(g)) found.push(`${at}: the crown gate at ${g.z} would fall`);
      else if (spec.kind === 'collapse' && !falls(g.lane, g.z) && g.op === 'add' && g.value < 0) found.push(`${at}: the red gate at ${g.z} blocks the only way past`);
    }
    for (const b of stage.barrels) {
      if (within(b.z, 4) && (spec.kind === 'split' || spec.kind === 'swing' || (spec.kind === 'collapse' && !falls(b.lane, b.z)))) {
        found.push(`${at}: the weapon cache at ${b.z} blocks the way past`);
      }
    }
    for (const a of stage.colossus?.attacks ?? []) {
      if (a.z > spec.z + plan.warnAt - 20 && a.z < spec.z + spec.length + 20) found.push(`${at}: the colossus strikes at ${a.z}`);
    }
  }
  return found;
}

const middle = (values: number[]) => values.sort((a, b) => a - b)[Math.floor(values.length / 2)];

/** What waits on each half of a split: more soldiers on `side`, the stage's next weapon on the other. */
export function splitPrizes(spec: BridgeBreakSpec, stage: StageDefinition): { troops: GateSpec; weapon: BarrelCacheSpec } {
  const gains = stage.gates.filter(g => g.op === 'add' && g.value > 1 && !g.compact).map(g => g.value);
  const next = stage.barrels.find(b => b.z > spec.z) ?? stage.barrels[stage.barrels.length - 1];
  const z = spec.z + PRIZE_AT;
  return {
    troops: { z, lane: spec.side, op: 'add', value: Math.max(10, Math.round((gains.length ? middle(gains) : 10) * 1.6)) },
    weapon: { z, lane: spec.side === 'left' ? 'right' : 'left', hp: next?.hp ?? 400, reward: next?.reward ?? 'minigun', coinReward: 0 },
  };
}

/**
 * The stage as it is played: breaks that are safe to run, prizes on splitting ground, and no
 * barrier, keg or mortar on the only ground left. Authored stages are never changed.
 */
export function prepareBreaks(stage: StageDefinition): { stage: StageDefinition; plans: BreakPlan[] } {
  if (!stage.breaks?.length) return { stage, plans: [] };
  const plans: BreakPlan[] = [];
  let { gates, barrels, obstacles, kegs, hazards } = stage;
  let before: BridgeBreakSpec | undefined;
  for (const spec of inOrder(stage)) {
    if (unsafe(spec, stage, before).length) continue;
    before = spec;
    const plan = planBreak(spec, stage.laneCount, stage.scrollSpeed);
    plans.push(plan);
    const clear = <T extends { z: number; lane: Lane }>(list: T[], slack: number) => list.filter(o =>
      o.z < spec.z - slack || o.z > spec.z + spec.length + slack
      || (spec.kind === 'collapse' && doomed(plan, laneToX(o.lane, stage.laneCount), o.z - spec.z, 0, 0.2)));
    obstacles = clear(obstacles, 7);
    kegs = clear(kegs, 5);
    hazards = hazards.filter(h => h.z < spec.z + plan.warnAt || h.z > spec.z + spec.length + 2);
    if (spec.kind === 'split') {
      const prize = splitPrizes(spec, stage);
      gates = [...gates, prize.troops].sort((a, b) => a.z - b.z);
      barrels = [...barrels, prize.weapon].sort((a, b) => a.z - b.z);
    }
  }
  return { stage: plans.length ? { ...stage, gates, barrels, obstacles, kegs, hazards } : stage, plans };
}

/** Distance at which a boss brings the squad to a stop, for tests and level tools. */
export function bossStop(boss: KnightSpec, scrollSpeed: number): number {
  return boss.z - BOSS_IN_VIEW + (48 * scrollSpeed) / (scrollSpeed + (boss.speed ?? 1.5));
}
