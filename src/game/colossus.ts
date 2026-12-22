import * as THREE from 'three';
import { ColossusRig, DeckMarks } from './art/colossus';
import { HitFlash } from './hitFlash';
import type { KnightVisual, LaneLayout } from './models';
import type { ColossusSpec, KnightSpec, StageDefinition } from './types';

/**
 * The giant beside the bridge.
 *
 * On the way it climbs along the rail, dives, comes up on the other side, and attacks at the distances its
 * spec lists. A hand can only be shot while it is stuck in the deck or holding troopers: that is when it
 * joins the engine's enemy list, so every weapon can hit it then and nothing aims at it otherwise.
 *
 * If the stage's final boss carries the same title as the giant, that boss IS the giant: it comes up through
 * the deck in front of the castle, already short of whatever its hands lost on the way. On any other stage it
 * is a hazard that can be driven off early, and it is gone before the real boss arrives.
 */
export type AttackKind = ColossusSpec['attacks'][number]['kind'];

/** Seconds between the first warning and the blow. */
export const WARNING: Record<AttackKind, number> = { smash: 1.7, grab: 1.6, sweep: 1.9 };
/** The last phase rushes its warnings, never below 1.2 s. */
const RAGE_WARNING = 0.8;
/** How long a fist stays wedged in the deck, and how long the squad has to free its own. */
export const STUCK_SECONDS = 2.4;
export const HOLD_SECONDS = 3.4;
/** Collapse into the sea, added to the wait before Victory. */
export const COLLAPSE_SECONDS = 2.7;
/** The boss entity stands here, just inside the anchor line that stops the bridge. */
export const FINALE_Z = -13.9;

const EXPOSED = 1.5;
const GUARDED = 0.45;
/** Each hand is worth this much of the finale, and can lose at most this much on the way there. */
const HAND_SHARE = 0.2;
export const MAX_WOUND = 0.15;
const RAGE_AT = 0.3;
/** Most the core can lose per opening (phase 2) and per attack (phase 3), so no single ultimate skips a phase. */
const OPENING = [0, 0, 0.15, 0.1] as const;
/** Share of the giant's health one hand can lose at a time: this much before a finale, or enough for three stuck fists in four to drive it off. */
const FIST_SHARE = 0.08;
const DRIVE_OFF = 0.75;

const LOSS: Record<AttackKind, number> = { smash: 0.22, grab: 0.2, sweep: 0.24 };
const STRIKE_Z = -10;
const SWEEP_FROM = -27;
const SWEEP_SECONDS = 0.95;
const RISE_SECONDS = 1.3;
const SINK_SECONDS = 0.8;
const EMERGE_SECONDS = 2.6;

export const LEFT = 0, RIGHT = 1, CHEST = 2;
export type GiantPart = 0 | 1 | 2;

/** What the engine's enemy record has to offer the giant. */
export interface GiantEntity {
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  scale: number;
  dead: boolean;
  bossTitle: string;
  bossState: 'normal' | 'shielded' | 'vulnerable' | 'special';
  bossArrived: boolean;
  /** Greed gates counted in its health. */
  curse?: number;
}

/** The engine, as far as the giant is concerned. */
export interface ColossusHost {
  readonly layout: LaneLayout;
  readonly playerX: number;
  readonly troops: number;
  readonly dps: number;
  readonly reduced: boolean;
  /** Another boss is on the deck: the giant waits. */
  readonly bossNear: boolean;
  addTroops(n: number): void;
  /** Troops actually lost: shields and the victory lock still apply. */
  loseTroops(n: number): number;
  enlist(part: GiantPart, spec: KnightSpec): GiantEntity;
  /** Puts a hand back on the enemy list, or leaves it there. */
  expose(entity: GiantEntity): void;
  pay(gold: number): number;
  charge(overdrive: number): void;
  crush(x: number): void;
  fellLandmarks(side: number): void;
  closeCall(): void;
  banner(text: string): void;
  pop(text: string, color: string, x: number, y: number, z: number): void;
  burst(x: number, y: number, z: number, color: number, amount: number, speed: number): void;
  debris(x: number, y: number, z: number, color: number, amount: number, speed: number, size: number, life: number): void;
  ring(x: number, z: number, radius: number, color: number, life: number): void;
  deck(x: number, z: number): void;
  shake(strength: number): void;
  play(sound: 'grip' | 'raise' | 'slam' | 'swing' | 'seize' | 'freed' | 'gold' | 'crack' | 'roar'): void;
}

interface Attack {
  kind: AttackKind;
  /** Side the arm comes from: -1 left, 1 right. */
  side: number;
  hand: 0 | 1;
  laneX: number;
  /** Finale: the other fist lands here a beat later. */
  second: number | null;
  warn: number;
  time: number;
  step: 'warn' | 'strike' | 'held' | 'recover';
  /** Seconds left in the current step after the warning. */
  timer: number;
  lastInside: number;
  hit: boolean;
  secondLanded: boolean;
}

interface Hand {
  entity: GiantEntity | null;
  exposed: boolean;
  /** Damage it still takes before it lets go or pulls back. */
  guard: number;
  guardMax: number;
  gripZ: number;
  fromZ: number;
  stepTime: number;
}

export type ColossusStep = 'under' | 'climb' | 'finale' | 'collapse' | 'gone';

/** True when an attack aimed at `laneX` from `side` catches a squad whose centre is at `x`. */
export function catches(kind: AttackKind, x: number, laneX: number, side: number, laneCount: 2 | 3): boolean {
  if (kind === 'sweep') return side * x > (laneCount === 3 ? -2.3 : -1.05);
  return Math.abs(x - laneX) <= (kind === 'grab' ? 2 : laneCount === 3 ? 2.3 : 2.05);
}

/** Stand-in body for the engine's enemy record: the rig draws the giant, so this one is empty. */
function phantom(): KnightVisual {
  const group = () => new THREE.Group();
  const mesh = () => new THREE.Mesh();
  return {
    root: group(), body: group(), torso: group(), rightArm: group(), leftArm: group(), leftLeg: group(), rightLeg: group(),
    slamRing: mesh(), slamFill: mesh(), shieldAura: mesh(), flashMaterials: [], hitFlash: new HitFlash(),
    bodyColor: 0xa8692f, baseEmissive: 0, baseEmissiveIntensity: 0,
    hpBar: { sprite: new THREE.Sprite(), update() {}, reset() {} },
    towerShield: null, rushArrow: null, castOrb: null,
  };
}

const damp = (from: number, to: number, rate: number, dt: number) => from + (to - from) * (1 - Math.exp(-rate * dt));
const smooth = THREE.MathUtils.smoothstep;
const FAMILIAR_KINDS = 2;

export class Colossus {
  readonly rig = new ColossusRig();
  readonly marks = new DeckMarks();
  readonly visuals: readonly KnightVisual[] = [phantom(), phantom(), phantom()];
  /** The boss's death is the collapse below, so the usual world finisher has nothing to draw. */
  readonly downfall = {
    world: 'titan' as const,
    colors: [0x2fb7b4, 0xf0c27a] as [number, number],
    update(_progress: number, _reduced: boolean): void {},
  };

  step: ColossusStep = 'gone';
  attack: Attack | null = null;
  maxHealth = 1;
  /** Harassing giants only: left of `maxHealth` before it is driven off. */
  health = 1;
  /** Share of its whole health each hand has lost on the way to the finale. */
  readonly wounds: [number, number] = [0, 0];
  /** Finale: what is left of each hand's share, in boss hp. */
  readonly shares: [number, number] = [0, 0];
  phase: 0 | 1 | 2 | 3 = 0;
  /** Troopers in the fist: already off the squad's count. */
  held = 0;
  boss: GiantEntity | null = null;

  private spec: ColossusSpec | null = null;
  private finaleSpec: KnightSpec | null = null;
  private plan: ColossusSpec['attacks'] = [];
  private cursor = 0;
  private speed = 11;
  private finaleAt = Infinity;
  private bounty = 0;
  private fist = 1;
  private side = 1;
  private up = 0;
  private wanted = 0;
  private dwell = 0;
  private clock = 0;
  private emerge = 0;
  private gap = 0;
  private allowance = 0;
  /** Without the article, so the boss bar stays on one line on a 375 px phone. */
  private label = '';
  private turnIndex = 0;
  private collapse = 0;
  private announced = 0;
  private swayed = false;
  private readonly seen: Record<AttackKind, number> = { smash: 0, grab: 0, sweep: 0 };
  private readonly hands: readonly [Hand, Hand] = [this.newHand(), this.newHand()];
  private readonly goal = new THREE.Vector3();
  private readonly bar: GiantEntity & { shattered: boolean; isMidBoss: boolean } = {
    x: 0, z: STRIKE_Z, hp: 0, maxHp: 1, scale: 1, dead: false, bossTitle: '', bossState: 'vulnerable', bossArrived: true,
    shattered: false, isMidBoss: false,
  };

  constructor(private readonly host: ColossusHost) {}

  private newHand(): Hand {
    return { entity: null, exposed: false, guard: 0, guardMax: 1, gripZ: -20, fromZ: -20, stepTime: 0 };
  }

  /** Puts the giant back at the start of this stage's plan, or away if the stage has none. */
  load(stage: StageDefinition, hp: (base: number) => number): void {
    this.reset();
    const spec = stage.colossus;
    if (!spec) return;
    const boss = stage.knights.find(k => k.isBoss && !k.isMidBoss) ?? null;
    this.spec = spec;
    this.label = spec.title.replace(/^The /, '');
    this.finaleSpec = boss?.bossTitle === spec.title ? boss : null;
    // Contracts reuse the stage with a boss 55 m in: nothing planned beyond it can happen
    const end = boss ? boss.z - 60 : stage.length;
    this.plan = spec.attacks.filter(a => a.z < end).sort((a, b) => a.z - b.z);
    this.finaleAt = this.finaleSpec ? this.finaleSpec.z + FINALE_Z : Infinity;
    this.speed = stage.scrollSpeed;
    this.maxHealth = this.health = hp(spec.hp);
    const chances = this.plan.filter(a => a.kind === 'smash').length;
    this.fist = this.maxHealth * (this.finaleSpec ? FIST_SHARE : 1 / Math.max(1, chances * DRIVE_OFF));
    this.bounty = Math.round((boss?.coinReward ?? 0) * 0.02);
    this.step = 'under';
    this.side = this.plan[0] ? this.sideFor(this.plan[0].lane) : 1;
    this.dwell = 1.2;
  }

  reset(): void {
    this.spec = this.finaleSpec = null;
    this.plan = [];
    this.cursor = 0;
    this.attack = this.boss = null;
    this.step = 'gone';
    this.phase = 0;
    this.held = this.up = this.wanted = this.clock = this.emerge = this.gap = this.allowance = this.turnIndex = this.collapse = this.announced = 0;
    this.swayed = false;
    this.wounds[0] = this.wounds[1] = this.shares[0] = this.shares[1] = 0;
    this.seen.smash = this.seen.grab = this.seen.sweep = 0;
    for (const hand of this.hands) {
      // The engine drops its enemy list between stages, and these records with it
      hand.entity = null;
      hand.exposed = false;
      hand.stepTime = 0;
    }
    for (const visual of this.visuals) visual.hitFlash.reset();
    const rig = this.rig;
    rig.open = rig.jaw = rig.rubble = rig.lean = rig.roll = rig.glow.core = 0;
    rig.captor = -1;
    rig.body.set(0, -20, -20);
    this.hide();
  }

  hide(): void {
    this.rig.mesh.visible = this.marks.mesh.visible = false;
  }

  get active(): boolean {
    return this.step !== 'gone';
  }

  /** The final boss of this stage is the giant itself. */
  owns(spec: KnightSpec): boolean {
    return spec === this.finaleSpec;
  }

  /** Its boss record only appears once it is standing there: nothing can shoot at it down the bridge. */
  arrives(distance: number): boolean {
    return distance >= this.finaleAt;
  }

  /** What the boss bar shows while a hand can be hurt on the way. Null leaves the bar to ordinary bosses. */
  barTarget(): (GiantEntity & { shattered: boolean; isMidBoss: boolean }) | null {
    if (this.boss || !this.spec || !(this.hands[0].exposed || this.hands[1].exposed)) return null;
    const bar = this.bar;
    if (this.held > 0) {
      const hand = this.hands[this.attack?.hand ?? 0];
      bar.bossTitle = `Free your ${this.held}`;
      bar.hp = hand.guard;
      bar.maxHp = hand.guardMax;
    } else {
      bar.bossTitle = this.label;
      bar.hp = this.remaining;
      bar.maxHp = this.maxHealth;
    }
    return bar;
  }

  private get remaining(): number {
    return this.finaleSpec ? this.maxHealth * (1 - this.wounds[0] - this.wounds[1]) : this.health;
  }

  // -------------------------------------------------------------------------
  // Damage
  // -------------------------------------------------------------------------

  /**
   * Every hit on a part comes through here first. Returns the damage the engine should still apply to that
   * record: 0 for hands, whose losses are booked here.
   */
  strike(part: GiantPart, raw: number): number {
    if (part !== CHEST) {
      const hand = this.hands[part];
      if (!hand.exposed || raw <= 0) return 0;
      this.visuals[part].hitFlash.strike();
      if (this.boss) this.hurtFinaleHand(part, raw * EXPOSED);
      else this.hurtStageHand(part, raw * EXPOSED);
      return 0;
    }
    const boss = this.boss;
    if (!boss || boss.dead || this.emerge < EMERGE_SECONDS) return 0;
    // The engine multiplies by the state's own factor afterwards, so limits are worked out in its terms
    const factor = boss.bossState === 'vulnerable' ? EXPOSED : GUARDED;
    if (this.phase === 1) {
      // The breastplate holds until the hands are broken: a third of the shot rings through to the weaker one
      const weaker: 0 | 1 = this.shares[RIGHT] <= 0 || (this.shares[LEFT] > 0 && this.shares[LEFT] <= this.shares[RIGHT]) ? LEFT : RIGHT;
      this.hurtFinaleHand(weaker, raw * 0.3);
      return 0;
    }
    const floor = this.phase === 2 ? boss.maxHp * RAGE_AT : 0;
    const dealt = Math.min(raw * factor, boss.hp - floor, this.allowance);
    this.allowance -= Math.max(0, dealt);
    if (dealt >= boss.hp) this.release(true);
    return dealt <= 0 ? 0 : dealt / factor;
  }

  private hurtStageHand(part: 0 | 1, damage: number): void {
    const hand = this.hands[part];
    const dealt = Math.min(damage, hand.guard);
    hand.guard -= dealt;
    if (this.finaleSpec) this.wounds[part] = Math.min(MAX_WOUND, this.wounds[part] + dealt / this.maxHealth);
    else this.health = Math.max(0, this.health - dealt);
    this.host.charge((dealt / hand.guardMax) * 8);
    if (!this.finaleSpec && this.health <= 0) this.driveOff();
    else if (hand.guard <= 0) this.stagger(part);
  }

  private hurtFinaleHand(part: 0 | 1, damage: number): void {
    const boss = this.boss!, hand = this.hands[part];
    let dealt = damage;
    if (this.phase === 1) dealt = Math.min(dealt, this.shares[part]);
    else {
      dealt = Math.min(dealt * 0.5, boss.hp - Math.max(1, this.phase === 2 ? boss.maxHp * RAGE_AT : 1), this.allowance);
      this.allowance -= Math.max(0, dealt);
    }
    dealt = Math.max(0, dealt);
    boss.hp -= dealt;
    this.host.charge((dealt / boss.maxHp) * 70);
    if (this.phase === 1) this.shares[part] -= dealt;
    if (this.held > 0 && this.attack?.hand === part) {
      hand.guard -= damage;
      if (hand.guard <= 0) this.stagger(part);
    }
    if (this.phase === 1 && this.shares[part] <= 1e-6) {
      this.shares[part] = 0;
      if (hand.exposed) this.breakHand(part);
    }
  }

  private breakHand(part: 0 | 1): void {
    if (this.held > 0 && this.attack?.hand === part) this.stagger(part);
    this.conceal(part);
    const { x, z } = this.palm(part);
    this.host.debris(x, 1.6, z, 0xa8692f, 26, 11, 2, 1.1);
    this.host.debris(x, 1.8, z, 0xffb13c, 14, 10, 1, 0.9);
    this.host.ring(x, z, 7, 0xffc46a, 0.5);
    this.host.shake(0.4);
    this.host.play('crack');
    if (this.shares[LEFT] > 0 || this.shares[RIGHT] > 0) this.host.banner('ONE HAND BROKEN · FINISH THE OTHER!');
  }

  /** The hand lets go early: it has had enough for this attack. */
  private stagger(part: 0 | 1): void {
    const { x, z } = this.palm(part);
    const freed = this.release(true);
    if (!freed) {
      const gold = this.host.pay(this.bounty);
      this.host.pop(gold > 0 ? `STAGGERED! +${gold.toLocaleString('en-US')}G` : 'STAGGERED!', '#ffd84d', x, 3.4, z);
      if (gold > 0) this.host.play('gold');
    }
    this.host.debris(x, 1.6, z, 0xa8692f, 18, 10, 1.6, 0.9);
    this.host.burst(x, 1.6, z, 0xffc46a, 16, 8);
    this.host.ring(x, z, 5.5, 0xffc46a, 0.4);
    this.host.play('crack');
    this.conceal(part);
    if (this.attack?.hand === part) this.recover();
  }

  private driveOff(): void {
    this.release(true);
    this.conceal(LEFT);
    this.conceal(RIGHT);
    if (this.attack) this.recover();
    this.cursor = this.plan.length;
    this.wanted = 0;
    const gold = this.host.pay(this.bounty * 6);
    this.host.banner(`${this.spec!.title.toUpperCase()} DRIVEN OFF! +${gold}G`);
    this.host.shake(0.45);
    this.host.play('roar');
  }

  /** Empties the fist. Freed troopers rejoin; the others are lost for good. */
  private release(freed: boolean): boolean {
    if (this.held <= 0) return false;
    const troops = this.held;
    this.held = 0;
    this.rig.captor = -1;
    this.host.addTroops(troops);
    const { x, z } = this.palm(this.attack?.hand ?? 0);
    if (freed) {
      this.host.pop(`+${troops} FREED!`, '#86eeff', this.host.playerX, 2.6, 0);
      this.host.burst(x, 2.2, z, 0x3ec8ff, 18, 8);
      this.host.play('freed');
    } else {
      const lost = this.host.loseTroops(troops);
      this.host.pop(lost > 0 ? `-${lost} TAKEN` : 'SHIELD SAVED THEM!', lost > 0 ? '#ff4d4d' : '#86eeff', x, 2.8, z);
    }
    return true;
  }

  private reveal(part: 0 | 1, guard: number): void {
    const hand = this.hands[part];
    hand.exposed = true;
    hand.guard = hand.guardMax = Math.max(1, guard);
    if (!hand.entity) {
      hand.entity = this.host.enlist(part, { z: 0, lane: 'center', hp: 1, archetype: 'knight', coinReward: 0 });
      hand.entity.scale = 1.2;
      hand.entity.bossTitle = this.label;
    }
    hand.entity.hp = hand.entity.maxHp = this.maxHealth;
    hand.entity.dead = false;
    this.host.expose(hand.entity);
    this.placeEntity(part);
  }

  private conceal(part: 0 | 1): void {
    const hand = this.hands[part];
    hand.exposed = false;
    if (hand.entity) hand.entity.dead = true;
  }

  private placeEntity(part: 0 | 1): void {
    const entity = this.hands[part].entity;
    if (!entity) return;
    const { x, z } = this.palm(part);
    entity.x = x;
    entity.z = z;
  }

  private readonly palmAt = { x: 0, z: 0 };
  /** Middle of the hand on the deck, a little ahead of its wrist. */
  private palm(part: 0 | 1): { x: number; z: number } {
    const pose = this.rig.hands[part];
    this.palmAt.x = pose.at.x + Math.sin(pose.yaw) * 1.6;
    this.palmAt.z = pose.at.z + Math.cos(pose.yaw) * 1.6;
    return this.palmAt;
  }

  // -------------------------------------------------------------------------
  // Frame
  // -------------------------------------------------------------------------

  /** `dt` is the enemies' clock (Bullet Time slows it), `scrollDz` how far the bridge moved. */
  update(dt: number, scrollDz: number, distance: number): void {
    if (this.step === 'gone') return;
    this.clock += dt;
    // The last trooper outside the fist fell: the ones inside break free rather than end the run
    if (this.host.troops <= 0 && this.held > 0) {
      this.stagger(this.attack!.hand);
    }
    if (this.step === 'finale') this.fight(dt);
    else if (this.step === 'collapse') this.sink(dt);
    else this.stalk(dt, scrollDz, distance);
    this.marks.begin(this.clock);
    if (this.attack) this.stepAttack(this.attack, dt);
    for (const part of [LEFT, RIGHT] as const) {
      const hand = this.hands[part];
      if (hand.exposed) this.placeEntity(part);
      this.visuals[part].hitFlash.update(dt);
    }
    this.visuals[CHEST].hitFlash.update(dt);
    this.pose(dt);
    this.marks.end();
  }

  private sideFor(lane: ColossusSpec['attacks'][number]['lane']): number {
    return lane === 'left' ? -1 : lane === 'right' ? 1 : this.side;
  }

  private laneX(lane: ColossusSpec['attacks'][number]['lane']): number {
    const { leftX, centerX, rightX } = this.host.layout;
    return lane === 'left' ? leftX : lane === 'right' ? rightX : centerX;
  }

  /** The climb: where to be, when to dive, when to strike. */
  private stalk(dt: number, scrollDz: number, distance: number): void {
    const next = this.plan[this.cursor];
    const finaleNear = distance >= this.finaleAt - 46;
    const eta = next ? (next.z - distance) / this.speed : Infinity;
    const last = this.plan[this.plan.length - 1];
    const leaving = finaleNear || (!next && !this.finaleSpec && (!last || distance > last.z + 25 || this.health <= 0));

    if (this.boss) return;
    if (!this.attack) {
      if (leaving) this.wanted = 0;
      else if (next && eta < WARNING[next.kind] + 3.2) {
        // Be up and on the right side in time
        const side = this.sideFor(next.lane);
        if (side !== this.side) {
          this.wanted = 0;
          if (this.up <= 0) this.surface(side);
        } else this.wanted = 1;
        if (eta <= WARNING[next.kind] && this.up >= 1 && this.side === side && !this.host.bossNear) {
          this.cursor++;
          this.begin(next.kind, this.laneX(next.lane), side, WARNING[next.kind]);
        }
      } else if (this.early(distance)) this.wanted = 0;
      else {
        this.dwell -= dt;
        if (this.dwell <= 0) {
          // Peek, climb a while, go under, come up on the far side
          if (this.wanted) { this.wanted = 0; this.dwell = 1.7; }
          else { this.surface(-this.side); this.dwell = 7.5; }
        }
      }
    }

    const before = this.up;
    this.up = THREE.MathUtils.clamp(this.up + (this.wanted ? dt / RISE_SECONDS : -dt / SINK_SECONDS), 0, 1);
    this.step = this.up > 0 ? 'climb' : 'under';
    if (before < 0.45 && this.up >= 0.45 && this.wanted) this.grab(this.side);
    if (this.up > 0) {
      this.host.fellLandmarks(this.side);
      this.climb(dt, scrollDz);
    }
    if (leaving && this.up <= 0 && !this.finaleSpec && !this.attack) {
      this.step = 'gone';
      this.hide();
    }
  }

  /** A harassing giant keeps out of sight until its first attack is near. */
  private early(distance: number): boolean {
    return !this.finaleSpec && this.cursor === 0 && !!this.plan[0] && distance < this.plan[0].z - 130;
  }

  private surface(side: number): void {
    this.side = side;
    this.wanted = 1;
    const rig = this.rig;
    rig.yaw = -side * 1.05;
    rig.body.set(side * (this.half + 4.2), -17, -22);
    for (const part of [LEFT, RIGHT] as const) {
      const hand = this.hands[part];
      hand.gripZ = this.restZ(part) - 2;
      hand.stepTime = 0;
    }
  }

  private get half(): number {
    return this.host.layout.bridgeWidth / 2;
  }

  /** Hand on the squad's side of the body. */
  private get near(): 0 | 1 {
    return this.side > 0 ? RIGHT : LEFT;
  }

  private restZ(part: 0 | 1): number {
    return -22 + (part === this.near ? 4.5 : -4.5);
  }

  /** Both hands slap over the rail. */
  private grab(side: number): void {
    const x = side * this.half;
    for (const part of [LEFT, RIGHT] as const) this.dust(x, this.hands[part].gripZ, 9);
    this.host.shake(0.22);
    this.host.play('grip');
    if (this.announced) return;
    this.announced = 1;
    this.host.banner(`${this.spec!.title.toUpperCase()} CLIMBS!`);
    this.host.play('roar');
  }

  private dust(x: number, z: number, amount: number): void {
    this.host.burst(x, 0.7, z, 0x9fb3ad, amount, 5);
    this.host.debris(x, 0.8, z, 0x5d6a66, Math.ceil(amount / 3), 6, 0.9, 0.7);
  }

  private climb(dt: number, scrollDz: number): void {
    const busy = this.attack?.hand ?? -1;
    for (const part of [LEFT, RIGHT] as const) {
      const hand = this.hands[part], other = this.hands[part ? 0 : 1];
      if (part === busy) continue;
      if (hand.stepTime > 0) {
        hand.stepTime -= dt;
        hand.gripZ = THREE.MathUtils.lerp(this.restZ(part) - 5, hand.fromZ, smooth(hand.stepTime, 0, 0.55));
        if (hand.stepTime <= 0) {
          this.dust(this.side * this.half, hand.gripZ, 5);
          this.host.play('grip');
          if (this.swayed = !this.swayed) this.host.shake(0.07);
        }
        continue;
      }
      hand.gripZ += scrollDz;
      if (hand.gripZ > this.restZ(part) + 3.2 && other.stepTime <= 0) {
        hand.fromZ = hand.gripZ;
        hand.stepTime = 0.55;
      }
    }
  }

  // -------------------------------------------------------------------------
  // Attacks
  // -------------------------------------------------------------------------

  private begin(kind: AttackKind, laneX: number, side: number, warn: number, second: number | null = null): void {
    const hand: 0 | 1 = this.boss ? (kind === 'sweep' ? side > 0 : laneX > 0 || (laneX === 0 && side > 0)) ? RIGHT : LEFT : this.near;
    this.attack = {
      kind, side, hand, laneX, second, warn, time: 0, step: 'warn', timer: 0, lastInside: Infinity, hit: false, secondLanded: second === null,
    };
    if (!this.boss) this.conceal(hand);
    this.host.play('raise');
    if (kind === 'sweep') this.host.banner(side > 0 ? '← ARM SWEEP! HUG THE LEFT RAIL' : 'ARM SWEEP! HUG THE RIGHT RAIL →');
    else if (this.seen[kind]++ < FAMILIAR_KINDS) {
      this.host.banner(kind === 'smash' && second === null ? 'FIST ABOVE! CHANGE LANES' : kind === 'smash' ? 'BOTH FISTS! ONE LANE IS SAFE' : 'IT REACHES FOR YOU! SLIDE CLEAR');
    } else if (second !== null) this.host.banner('BOTH FISTS! ONE LANE IS SAFE');
  }

  private threatened(a: Attack): boolean {
    const { playerX, layout } = this.host;
    return catches(a.kind, playerX, a.laneX, a.side, layout.laneCount)
      || (a.second !== null && !a.secondLanded && catches(a.kind, playerX, a.second, a.side, layout.laneCount));
  }

  private stepAttack(a: Attack, dt: number): void {
    a.time += dt;
    if (a.step === 'warn') {
      if (this.threatened(a)) a.lastInside = a.time;
      this.paintWarning(a);
      if (a.time < a.warn) return;
      if (a.kind === 'smash') this.landFist(a, a.laneX);
      else if (a.kind === 'grab') this.closeHand(a);
      else {
        a.step = 'strike';
        a.timer = SWEEP_SECONDS;
        this.host.play('swing');
      }
      return;
    }
    a.timer -= dt;
    if (a.step === 'strike') {
      this.paintWarning(a);
      const x = this.host.playerX;
      const pose = this.rig.hands[a.hand].at;
      // The arm is on top of the squad: at the squad's row while climbing, across its column in the finale
      const over = this.boss ? Math.abs(pose.x - x) < 2.4 && a.timer < SWEEP_SECONDS * 0.75 : pose.z > -2.6 && pose.z < 1.6;
      if (over && !a.hit && catches('sweep', x, a.laneX, a.side, this.host.layout.laneCount)) {
        a.hit = true;
        this.wound('sweep', 'SWEPT!');
      }
      if (a.timer <= 0) {
        if (!a.hit) this.dodged(a);
        this.recover();
        // It has dragged itself past the squad: drop out of sight and climb back from below
        if (!this.boss) { this.up = this.wanted = 0; this.dwell = 1.1; }
      }
    } else if (a.step === 'held') {
      if (!a.secondLanded && a.timer < STUCK_SECONDS - 0.35) {
        a.secondLanded = true;
        this.landFist(a, a.second!);
      }
      if (this.held > 0) {
        const { x, z } = this.palm(a.hand);
        this.marks.put('ring', x, z, 2.7, 2.7, Math.max(0, a.timer / HOLD_SECONDS));
      } else if (!this.host.reduced && Math.random() < dt * 14) {
        // Dragged along by the climb, the fist ploughs up the planks
        const { x, z } = this.palm(a.hand);
        this.host.burst(x, 0.4, z + 1.4, 0x9fb3ad, 3, 5);
      }
      if (a.timer <= 0) {
        if (this.release(false)) this.host.shake(0.25);
        else this.payPartial(a.hand);
        if (!this.boss) this.conceal(a.hand);
        this.recover();
      }
    } else if (a.timer <= 0) {
      this.attack = null;
      if (this.boss && this.phase === 2) this.allowance = this.boss.maxHp * OPENING[2];
      const hand = this.hands[a.hand];
      hand.gripZ = this.restZ(a.hand);
      this.dwell = Math.max(this.dwell, 2.4);
    }
  }

  /** A fist that was hurt but not staggered still drops part of its gold. */
  private payPartial(part: 0 | 1): void {
    const hand = this.hands[part];
    const done = 1 - hand.guard / hand.guardMax;
    if (this.boss || !hand.exposed || done < 0.1) return;
    const gold = this.host.pay(Math.round(this.bounty * done));
    const { x, z } = this.palm(part);
    if (gold > 0) this.host.pop(`+${gold.toLocaleString('en-US')}G`, '#ffd84d', x, 3.2, z);
  }

  private recover(): void {
    if (!this.attack) return;
    this.attack.step = 'recover';
    this.attack.timer = 0.7;
  }

  private dodged(a: Attack): void {
    if (a.time - a.lastInside < 0.45) this.host.closeCall();
  }

  private wound(kind: AttackKind, label: string): void {
    const lost = this.host.loseTroops(Math.max(4, Math.round(this.host.troops * LOSS[kind])));
    if (lost <= 0) return;
    this.host.burst(this.host.playerX, 0.9, 0, 0xff3b3b, 16, 8);
    this.host.pop(`${label} -${lost}`, '#ff4d4d', this.host.playerX, 2.3, 0);
    this.host.shake(0.4);
  }

  private landFist(a: Attack, laneX: number): void {
    const first = a.step === 'warn';
    const z = STRIKE_Z;
    this.host.play('slam');
    this.host.shake(0.55);
    this.host.deck(laneX, z);
    this.host.ring(laneX, z, 6.5, 0xffb070, 0.45);
    this.host.debris(laneX, 0.6, z, 0x5d6a66, 20, 11, 1.8, 1);
    for (let i = 0; i < 5; i++) this.host.burst(laneX, 0.3, z + i * 2.4, 0x9fb3ad, 6, 6);
    this.host.crush(laneX);
    if (catches('smash', this.host.playerX, laneX, a.side, this.host.layout.laneCount)) {
      if (!a.hit) this.wound('smash', 'SMASHED!');
      a.hit = true;
    } else if (first && a.second === null) this.dodged(a);
    if (!first) return;
    a.step = 'held';
    a.timer = STUCK_SECONDS;
    if (!this.boss) this.reveal(a.hand, this.fist);
  }

  private closeHand(a: Attack): void {
    this.host.play('seize');
    this.host.deck(a.laneX, -1);
    this.host.shake(0.35);
    this.host.burst(a.laneX, 0.6, -0.5, 0x9fb3ad, 12, 6);
    const { troops } = this.host;
    if (troops < 2 || !catches('grab', this.host.playerX, a.laneX, a.side, this.host.layout.laneCount)) {
      this.dodged(a);
      this.recover();
      return;
    }
    // At least one trooper stays outside to do the shooting
    this.held = Math.min(troops - 1, Math.max(4, Math.round(troops * LOSS.grab)));
    this.host.addTroops(-this.held);
    this.rig.captor = a.hand;
    a.step = 'held';
    a.timer = HOLD_SECONDS;
    // Freeing them asks for about a second of a full squad's fire on the hand
    this.reveal(a.hand, Math.min(this.fist, this.host.dps * 1.6));
    this.host.banner('SHOOT THE HAND! FREE YOUR TROOPS');
    this.host.pop(`${this.held} GRABBED!`, '#ffb04c', this.host.playerX, 2.4, 0);
  }

  private paintWarning(a: Attack): void {
    const p = Math.min(1, a.time / a.warn);
    const { laneCount } = this.host.layout;
    const width = laneCount === 3 ? 1.9 : 2.05;
    if (a.kind === 'sweep') {
      // The band covers everything but the far lane; arrows on that lane show the way out
      const inner = laneCount === 3 ? -1.9 : 0.1;
      this.marks.put('lane', a.side * (this.half + inner) / 2, -12, (this.half - inner) / 2, 16, p);
      this.marks.put('safe', -a.side * (this.half - inner) / 2, -5, (this.half + inner) / 2 - 0.25, 9, p);
      return;
    }
    if (a.kind === 'smash') {
      this.marks.put('lane', a.laneX, -6, width, 11, p);
      this.marks.put('shadow', a.laneX, STRIKE_Z, 1 + p * 1.5, 1 + p * 1.5, 0.4 + p * 0.6);
      if (a.second !== null) {
        this.marks.put('lane', a.second, -6, width, 11, p * 0.9);
        this.marks.put('shadow', a.second, STRIKE_Z, 1 + p * 1.5, 1 + p * 1.5, 0.4 + p * 0.6);
      }
      return;
    }
    this.marks.put('shadow', a.laneX, -0.6, 1.4 + p * 1.2, 1.4 + p * 1.2, 0.35 + p * 0.45);
    this.marks.put('ring', a.laneX, -0.4, 3.1 - p * 0.7, 3.1 - p * 0.7, p);
  }

  // -------------------------------------------------------------------------
  // Finale
  // -------------------------------------------------------------------------

  /** The boss record is on the deck: come up through it. */
  arrive(): void {
    this.release(true);
    this.attack = null;
    this.conceal(LEFT);
    this.conceal(RIGHT);
    const boss = this.host.enlist(CHEST, this.finaleSpec!);
    this.boss = boss;
    boss.x = 0;
    boss.z = FINALE_Z;
    boss.scale = 1.5;
    boss.bossTitle = this.label;
    boss.bossState = 'shielded';
    boss.bossArrived = true;
    // What the hands lost on the way stays lost
    for (const part of [LEFT, RIGHT] as const) this.shares[part] = boss.maxHp * (HAND_SHARE - this.wounds[part]);
    boss.hp = boss.maxHp * (1 - this.wounds[0] - this.wounds[1]);
    this.step = 'finale';
    this.phase = 1;
    this.emerge = 0;
    this.gap = 1.1;
    this.side = 1;
    const rig = this.rig;
    rig.yaw = 0;
    rig.body.set(0, -16, -18.4);
    for (const part of [LEFT, RIGHT] as const) rig.hands[part].at.set(part ? 5 : -5, -8, -15.5);
    this.host.banner(boss.curse ? `BOSS! CURSED ×${2 ** boss.curse} · ${boss.bossTitle.toUpperCase()}` : `BOSS! ${boss.bossTitle.toUpperCase()}`);
    this.host.shake(0.6);
    this.host.play('roar');
  }

  private fight(dt: number): void {
    const boss = this.boss!;
    if (boss.dead) {
      this.fall();
      return;
    }
    if (this.emerge < EMERGE_SECONDS) {
      const before = this.emerge;
      this.emerge += dt;
      if (before < 0.55 && this.emerge >= 0.55) {
        for (let i = 0; i < 7; i++) this.host.burst((i - 3) * 1.6, 0.5, -16, 0x9fb3ad, 10, 10);
        this.host.debris(0, 1, -16.5, 0x5d6a66, 40, 14, 2.4, 1.3);
        this.host.deck(0, -17);
        this.host.ring(0, -16, 12, 0x8ff5ea, 0.7);
        this.host.shake(0.75);
        this.host.play('slam');
      }
      if (before < 1.7 && this.emerge >= 1.7) {
        for (const side of [-1, 1]) this.dust(side * 4.2, -12, 12);
        this.host.shake(0.5);
        this.host.play('slam');
      }
      if (this.emerge >= EMERGE_SECONDS) this.host.banner(this.wounds[0] + this.wounds[1] > 0.02 ? 'ITS HANDS ARE ALREADY CRACKED · FINISH THEM!' : 'BREAK ITS HANDS!');
      return;
    }

    if (this.phase === 1 && this.shares[LEFT] <= 0 && this.shares[RIGHT] <= 0) this.advance(2, 'ITS CHEST IS OPEN! HIT THE CORE');
    else if (this.phase === 2 && boss.hp <= boss.maxHp * RAGE_AT + 1) this.advance(3, 'IT IS GOING UNDER! ONE LAST PUSH');

    if (this.phase === 1) {
      for (const part of [LEFT, RIGHT] as const) {
        const raised = this.attack?.hand === part && this.attack.step !== 'held' || (this.attack?.second != null && !this.attack.secondLanded);
        const holding = this.held > 0 && this.attack?.hand === part;
        const ready = holding || (this.shares[part] > 0 && !raised);
        if (ready && !this.hands[part].exposed) this.reveal(part, this.shares[part]);
        else if (!ready && this.hands[part].exposed) this.conceal(part);
      }
    } else if (!this.held) {
      this.conceal(LEFT);
      this.conceal(RIGHT);
    }
    const handOut = this.hands[0].exposed || this.hands[1].exposed;
    const coreOut = this.allowance > 0 && (this.phase === 3 || (this.phase === 2 && !this.attack));
    boss.bossState = (this.phase === 1 ? handOut : coreOut) ? 'vulnerable' : 'shielded';

    if (this.attack) return;
    if (this.phase === 2 && this.allowance <= 0) this.gap = Math.min(this.gap, 0.5);
    this.gap -= dt;
    if (this.gap <= 0) this.nextMove();
  }

  private advance(phase: 2 | 3, words: string): void {
    this.release(true);
    this.attack = null;
    this.phase = phase;
    this.turnIndex = 0;
    this.gap = phase === 2 ? 4.4 : 2;
    this.allowance = this.boss!.maxHp * OPENING[phase];
    this.conceal(LEFT);
    this.conceal(RIGHT);
    this.host.banner(words);
    this.host.debris(0, 4.5, -15, 0xa8692f, 34, 13, 2.2, 1.2);
    this.host.debris(0, 4.5, -15, 0xffb13c, 20, 12, 1.1, 1);
    this.host.ring(0, FINALE_Z, 12, 0xffc46a, 0.7);
    this.host.shake(0.6);
    this.host.play('roar');
    this.host.play('crack');
  }

  /** One attack at a time, so there is always at least one clear lane. */
  private nextMove(): void {
    const script: readonly (AttackKind | 'double')[] = this.phase === 1 ? ['smash', 'sweep', 'smash', 'grab']
      : this.phase === 2 ? ['double', 'grab', 'sweep'] : ['sweep', 'double', 'smash', 'sweep', 'grab'];
    const move = script[this.turnIndex++ % script.length];
    const { laneXs, laneCount } = this.host.layout;
    const x = this.host.playerX;
    let target = laneXs[0];
    for (const lane of laneXs) if (Math.abs(lane - x) < Math.abs(target - x)) target = lane;
    // Come from the squad's own side, so staying put is never the answer
    const side = x === 0 ? (this.turnIndex % 2 ? 1 : -1) : Math.sign(x);
    const warn = this.phase === 3 ? RAGE_WARNING : 1;
    let second: number | null = null;
    if (move === 'double' && laneCount === 3) second = target === 0 ? laneXs[side > 0 ? 2 : 0] : 0;
    const kind = move === 'double' ? 'smash' : move;
    this.begin(kind, target, side, Math.max(1.2, WARNING[kind] * warn), second);
    if (this.phase === 3) this.allowance = this.boss!.maxHp * OPENING[3];
    this.gap = this.phase === 1 ? 1.3 : this.phase === 2 ? 4.2 : 0.8;
  }

  private fall(): void {
    this.step = 'collapse';
    this.collapse = 0;
    this.attack = null;
    this.conceal(LEFT);
    this.conceal(RIGHT);
    this.host.play('roar');
  }

  private sink(dt: number): void {
    const before = this.collapse;
    this.collapse += dt / COLLAPSE_SECONDS;
    const passed = (at: number) => before < at && this.collapse >= at;
    if (passed(0.3) || passed(0.48) || passed(0.64)) {
      for (const side of [-1, 1]) this.dust(side * (3 + this.collapse * 3), -14, 14);
      this.host.debris(0, 1, -16, 0x5d6a66, 24, 12, 2.2, 1.1);
      this.host.shake(0.5);
      this.host.play('slam');
    }
    if (passed(0.78)) {
      // The sea closes over it: a wall of spray either side of the bridge
      for (let i = 0; i < 9; i++) this.host.burst((i - 4) * 2.4, 1 + (i % 3), -17, i % 2 ? 0xd8fbff : 0x7fd6d8, 12, 13);
      this.host.ring(0, -17, 16, 0xaefcf2, 0.9);
      this.host.shake(0.7);
      this.host.play('slam');
    }
    if (this.collapse < 1) return;
    this.step = 'gone';
    this.hide();
  }

  // -------------------------------------------------------------------------
  // Pose
  // -------------------------------------------------------------------------

  private hand(part: 0 | 1, x: number, y: number, z: number, yaw: number, pitch: number, curl: number, rate: number, dt: number): void {
    const pose = this.rig.hands[part];
    const t = 1 - Math.exp(-rate * dt);
    // Callers name the middle of the hand; the wrist trails behind it
    pose.at.x += (x - Math.sin(yaw) * 1.6 - pose.at.x) * t;
    pose.at.y += (y - pose.at.y) * t;
    pose.at.z += (z - Math.cos(yaw) * 1.6 - pose.at.z) * t;
    pose.yaw += (yaw - pose.yaw) * t;
    pose.pitch += (pitch - pose.pitch) * t;
    pose.curl += (curl - pose.curl) * t;
  }

  private pose(dt: number): void {
    const { rig, goal, attack: a } = this;
    const visible = this.step === 'finale' || this.step === 'collapse' || (this.step === 'climb' && this.up > 0);
    rig.mesh.visible = visible;
    if (!visible) return;
    rig.look.set(this.host.playerX, 0.6, 0);
    const roar = a?.step === 'warn' ? smooth(a.time, 0, 0.35) : 0;
    rig.jaw = damp(rig.jaw, roar, 7, dt);
    const beat = 0.5 + 0.5 * Math.sin(this.clock * (this.phase === 3 ? 9 : 4));
    rig.glow.eyes = 0.75 + 0.25 * beat + roar * 0.35;
    for (const part of [LEFT, RIGHT] as const) {
      const hand = this.hands[part];
      const hurt = this.boss ? 1 - this.shares[part] / (this.boss.maxHp * HAND_SHARE) : this.wounds[part] / MAX_WOUND * 0.7;
      rig.glow.hands[part] = Math.min(1.6, hurt * 0.45 + (hand.exposed ? 0.55 + beat * 0.35 : 0) + this.visuals[part].hitFlash.value * 0.7);
    }

    if (this.step === 'climb') this.poseClimb(dt, a, goal);
    else this.poseFinale(dt, a, goal);
    rig.update(dt);
    if (rig.mesh.visible && this.up > 0.4 && this.step === 'climb') {
      for (const part of [LEFT, RIGHT] as const) if (a?.hand !== part) this.marks.put('shadow', this.side * (this.half - 0.6), rig.hands[part].at.z, 1.5, 2, 0.6);
    }
  }

  private poseClimb(dt: number, a: Attack | null, goal: THREE.Vector3): void {
    const { rig, half, side: s } = this;
    const lifted = smooth(this.up, 0.3, 1), hooked = smooth(this.up, 0, 0.45);
    const pull = (this.hands[0].gripZ + this.hands[1].gripZ) / 2 + 22;
    goal.set(s * (half + 4.2), 0.1 + Math.sin(this.clock * 3.4) * 0.35, -22 + pull * 0.4);
    let yaw = -s * 1.05, lean = 0.12, roll = Math.sin(this.clock * 1.7) * 0.05;
    if (a && a.step !== 'recover') {
      goal.set(s * (half + (a.kind === 'sweep' ? 4 : 2.9)), 2.2, a.kind === 'grab' && a.step === 'warn' ? -13 : a.kind === 'sweep' ? -24 : -15.5);
      lean = a.step === 'warn' ? -0.12 : 0.3;
      yaw = -s * (a.kind === 'sweep' ? 1.3 : 0.75);
    }
    const sweeping = a?.kind === 'sweep' && a.step === 'strike';
    const drag = sweeping ? 1 - Math.max(0, a.timer) / SWEEP_SECONDS : 0;
    const sweepZ = THREE.MathUtils.lerp(SWEEP_FROM, 6, drag * drag * (1.6 - 0.6 * drag));
    if (sweeping) goal.z = Math.min(4, sweepZ + 2);
    const rate = sweeping ? 16 : 4.5;
    rig.body.x = damp(rig.body.x, goal.x, rate, dt);
    rig.body.z = damp(rig.body.z, goal.z, rate, dt);
    rig.body.y = THREE.MathUtils.lerp(-17, goal.y, lifted);
    rig.yaw = damp(rig.yaw, yaw, 6, dt);
    rig.lean = damp(rig.lean, lean, 6, dt);
    rig.roll = damp(rig.roll, roll, 6, dt);

    const inward = -s * Math.PI / 2;
    for (const part of [LEFT, RIGHT] as const) {
      if (a && part === a.hand && a.step !== 'recover') continue;
      const hand = this.hands[part];
      const arc = hand.stepTime > 0 ? Math.sin((1 - hand.stepTime / 0.55) * Math.PI) : 0;
      const y = THREE.MathUtils.lerp(-13, 1.15, hooked) + arc * 3.2;
      const z = sweeping ? rig.body.z - 4 : hand.gripZ;
      this.hand(part, s * (half + 0.15 + arc * 1.2), y, z, inward, 0.12 - arc * 0.4, 0.55 - arc * 0.45, this.up < 1 || arc > 0 ? 18 : 30, dt);
    }
    if (!a || a.step === 'recover') return;
    const h = a.hand, left = a.warn - a.time;
    if (a.kind === 'smash') this.poseFist(h, a.laneX, a.step === 'held' || left < 0.16, -s * 0.9, left, dt);
    else if (a.kind === 'grab') this.poseGrab(a, -s * 0.7, left, dt);
    else {
      const x = -s * (this.host.layout.laneCount === 3 ? 0.6 : -1);
      const shiver = sweeping ? 0 : Math.sin(this.clock * 23) * 0.12;
      this.hand(h, x, 1.3 + shiver, sweeping ? sweepZ : SWEEP_FROM, inward, 0, 0.25, sweeping ? 40 : 6, dt);
      if (sweeping && !this.host.reduced) this.host.burst(x + s * 3, 0.4, sweepZ + 1.5, 0x9fb3ad, 3, 7);
    }
  }

  /** Held high and trembling, then straight down. */
  private poseFist(part: 0 | 1, laneX: number, down: boolean, yaw: number, left: number, dt: number): void {
    const windup = Math.max(0, 0.6 - left) * 3;
    if (down) this.hand(part, laneX, 1, STRIKE_Z, yaw, 0.1, 1, 28, dt);
    else this.hand(part, laneX, 7.4 + windup + Math.sin(this.clock * 26) * 0.1, STRIKE_Z - 1.5, yaw, -0.35, 1, 5.5, dt);
  }

  private poseGrab(a: Attack, yaw: number, left: number, dt: number): void {
    if (a.step === 'held') this.hand(a.hand, a.laneX, 2.9 + Math.sin(this.clock * 7) * 0.15, STRIKE_Z, yaw, 0, 0.62, 7, dt);
    else if (left < 0.17) this.hand(a.hand, a.laneX, 1.5, -1.2, yaw, 0.25, 0.6, 26, dt);
    else this.hand(a.hand, a.laneX, 5.6 + Math.sin(this.clock * 9) * 0.2, -7.2, yaw, -0.25, 0.12 + 0.1 * Math.sin(this.clock * 11), 5, dt);
  }

  private poseFinale(dt: number, a: Attack | null, goal: THREE.Vector3): void {
    const { rig } = this;
    const breath = Math.sin(this.clock * 1.8);
    const fall = this.step === 'collapse' ? this.collapse : 0;
    const rise = smooth(this.emerge, 0.35, 1.9);
    const slumped = this.phase === 2 && !a, raging = this.phase === 3;
    // The chest is only open while it can be hurt
    const core = this.phase >= 2 && this.boss?.bossState === 'vulnerable';
    goal.set(0, 2.5 + breath * 0.25, -18.4);
    let lean = 0.1, roll = breath * 0.02;
    // Reeling back with the chest out: the core has to clear the beard and both fists
    if (slumped) { goal.y = 4 + breath * 0.2; lean = -0.26; roll = Math.sin(this.clock * 2.4) * 0.06; }
    if (raging) { goal.y = 3.7 + breath * 0.3; lean = -0.12; roll = Math.sin(this.clock * 5) * 0.05; }
    if (a?.step === 'warn') { goal.y += 0.9; lean -= 0.24; }
    else if (a?.step === 'held' || a?.step === 'strike') lean += 0.14;
    if (fall) {
      // Head back, a long lurch, then the whole weight goes down through the hole it came up by
      lean = fall < 0.35 ? -0.35 : 0.1 - fall * 0.5;
      const drop = Math.max(0, fall - 0.28) / 0.72;
      roll = smooth(fall, 0.15, 0.8) * 0.5;
      goal.y = 3.2 - drop * drop * 24;
      rig.jaw = 1;
    }
    rig.body.x = damp(rig.body.x, 0, 5, dt);
    rig.body.z = damp(rig.body.z, goal.z, 5, dt);
    rig.body.y = fall ? goal.y : this.emerge < EMERGE_SECONDS ? THREE.MathUtils.lerp(-16, goal.y, rise) : damp(rig.body.y, goal.y, 5, dt);
    rig.yaw = damp(rig.yaw, 0, 5, dt);
    rig.lean = damp(rig.lean, lean, fall ? 4 : 5, dt);
    rig.roll = damp(rig.roll, roll, 4, dt);
    rig.rubble = smooth(this.emerge, 0.5, 0.8);
    rig.open = damp(rig.open, fall || core ? 1 : this.phase >= 2 ? 0.35 : 0, 6, dt);
    const beat = 0.5 + 0.5 * Math.sin(this.clock * (raging ? 9 : 5));
    rig.glow.core = fall ? Math.max(0, 1 - fall * 1.6) : this.phase >= 2 ? (core ? 0.95 + beat * 0.35 : 0.3) + this.visuals[CHEST].hitFlash.value * 0.5 : 0.25;
    if (fall > 0.5) rig.glow.eyes = Math.max(0, 1 - (fall - 0.5) * 3);

    const lanes = this.host.layout.laneXs;
    for (const part of [LEFT, RIGHT] as const) {
      const s = part ? 1 : -1;
      if (a && a.step !== 'recover') {
        const left = a.warn - a.time;
        const isSecond = a.second !== null && part !== a.hand;
        if (part === a.hand || isSecond) {
          if (a.kind === 'smash') {
            const late = isSecond ? 0.35 : 0;
            const down = isSecond ? a.secondLanded || a.time > a.warn + late - 0.16 : a.step === 'held' || left < 0.16;
            this.poseFist(part, isSecond ? a.second! : a.laneX, down, -s * 0.12, left + late, dt);
          } else if (a.kind === 'grab') this.poseGrab(a, -s * 0.15, left, dt);
          else {
            const t = a.step === 'strike' ? 1 - Math.max(0, a.timer) / SWEEP_SECONDS : 0;
            const from = a.side * (this.half + 2.4), to = -a.side * (this.host.layout.laneCount === 3 ? 0.9 : -1);
            this.hand(part, THREE.MathUtils.lerp(from, to, smooth(t, 0.05, 0.75)), 1.3, -1.5, -a.side * 0.9, 0, 0.2, a.step === 'strike' ? 32 : 5, dt);
          }
          continue;
        }
      }
      if (fall) {
        // The fingers drag back over the planks before they go
        this.hand(part, s * (4.4 + fall * 3), 0.9 - Math.max(0, fall - 0.5) ** 2 * 80, -12 - fall * 5, -s * 0.15, -0.1, 0.5, 9, dt);
        continue;
      }
      const planted = smooth(this.emerge, 1.35, 1.7);
      const limp = this.phase >= 2 ? 0.5 : 0;
      this.hand(part, s * Math.max(lanes[lanes.length - 1], 3), THREE.MathUtils.lerp(6, 0.85, planted), -11.6 - limp, -s * 0.08, 0.04, 0.32 + limp * 0.4,
        this.emerge < EMERGE_SECONDS ? 9 : 6, dt);
      if (planted >= 1) this.marks.put('shadow', s * Math.max(lanes[lanes.length - 1], 3), -11.4, 2.2, 2.4, 0.7);
    }
  }

  dispose(): void {
    this.rig.dispose();
    this.marks.dispose();
  }
}
