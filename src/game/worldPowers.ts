import { WorldPowerArt } from './art/worldPowerArt';
import { getFistPower, getMusterPower, getWardenReturnShare } from './progression';

/**
 * Powers from the two late worlds: the Gravewarden's returning soldiers and Midnight Muster, the
 * Titanbreaker's Titan Fist, and Spectral and Quake Ammo. The engine owns enemies and damage; this
 * decides when and where. Everything runs on the engine's step, so pausing or drafting a perk freezes it.
 */

/** Lost soldiers walk back in this long after they fall. */
export const RETURN_SECONDS = 4;
export const MUSTER_SECONDS = 2.4;
const MUSTER_NEAR_Z = 1.5, MUSTER_FAR_Z = -65;
export const FIST_FALL = 0.55;
const FIST_HOLD = 0.5, FIST_LIFT = 0.6;
/** Full damage under the hand; whatever stands further along the deck takes half. */
export const FIST_NEAR = 9, FIST_FAR = 26;
/** Survivors slide back this far, over this long. Bosses and a charger in full rush hold their ground. */
const SHOVE_METRES = 6, SHOVE_SECONDS = 0.35;

/** A freed spirit carries this share of the round that made the kill. Giants free a far stronger one. */
export const SPIRIT_DAMAGE = 0.75, GIANT_SPIRIT_DAMAGE = 8;
const SPIRIT_RANGE = 24, SPIRIT_SPEED = 34, MAX_SPIRITS = 24;
/** One hit in eight carries 2.8 rounds' worth, so a steady stream adds 35% to everything in reach. */
export const QUAKE_EVERY = 8, QUAKE_DAMAGE = 2.8, QUAKE_RADIUS = 5.5;
const QUAKE_FADE = 0.45, MAX_CRACKS = 8;

const GHOST = 0x9dffd2, BRONZE = 0xffc070, SEA = 0x5fe0d6;

interface Foe {
  x: number;
  z: number;
  dead: boolean;
}
interface Giant extends Foe {
  hp: number;
  isBoss: boolean;
  chargeState: string;
}

/** What the powers need from the engine. */
export interface PowerField {
  giants(): readonly Giant[];
  hordes(): readonly Foe[];
  laneXs(): readonly number[];
  playerX(): number;
  squadDps(): number;
  strikeGiant(giant: Giant, damage: number): void;
  strikeHorde(horde: Foe, damage: number): void;
  /** Hits everything between two depths that is not in `hit` yet. */
  sweep(zMin: number, zMax: number, damage: number, hit: Set<object>): void;
  slam(x: number, z: number, damage: number): void;
  recruit(troops: number): void;
  pop(text: string, color: string, x: number, y: number, z: number, slot?: string): void;
  banner(text: string): void;
  shake(strength: number): void;
  burst(x: number, y: number, z: number, color: number, amount: number, speed: number): void;
  ring(x: number, z: number, radius: number, color: number, seconds: number): void;
  sound(cue: 'muster' | 'fistFall' | 'fistSlam' | 'return' | 'spirit' | 'quake'): void;
}

interface Spirit {
  live: boolean;
  fromX: number;
  fromZ: number;
  age: number;
  seconds: number;
  damage: number;
  target: Foe | null;
  giant: boolean;
}

export class WorldPowers {
  readonly art = new WorldPowerArt();
  private readonly returning = Array.from({ length: 12 }, () => ({ troops: 0, delay: 0 }));
  private owed = 0;
  private musterTime = -1;
  private musterZ = MUSTER_NEAR_Z;
  private musterDamage = 0;
  private readonly mustered = new Set<object>();
  private fistTime = -1;
  private fistX = 0;
  private fistZ = 0;
  private fistDamage = 0;
  private landed = false;
  private quakeHits = 0;
  private readonly spirits: Spirit[] = Array.from({ length: MAX_SPIRITS }, () => (
    { live: false, fromX: 0, fromZ: 0, age: 0, seconds: 1, damage: 0, target: null, giant: false }));
  private readonly cracks = Array.from({ length: MAX_CRACKS }, () => ({ x: 0, z: 0, age: QUAKE_FADE, turn: 0 }));
  private nextCrack = 0;

  constructor(private readonly field: PowerField) {}

  /** True while an ultimate is playing out, which holds the next charge back like every other one. */
  get busy(): boolean {
    return this.musterTime >= 0 || this.fistTime >= 0;
  }

  reset(): void {
    for (const group of this.returning) group.troops = 0;
    this.owed = 0;
    this.musterTime = this.fistTime = -1;
    this.mustered.clear();
    this.quakeHits = 0;
    for (const spirit of this.spirits) {
      spirit.live = false;
      spirit.target = null;
    }
    for (const crack of this.cracks) crack.age = QUAKE_FADE;
    this.art.fist.visible = false;
    this.art.commit();
  }

  // --- Gravewarden ---

  /** Soldiers were lost in combat. Returns how many of them are already on their way back. */
  mourn(lost: number, level: number): number {
    this.owed += lost * getWardenReturnShare(level);
    const troops = Math.floor(this.owed);
    if (!troops) return 0;
    this.owed -= troops;
    // Losses from the same clash come back as one group
    let slot = this.returning[0];
    for (const group of this.returning) {
      if (group.troops && RETURN_SECONDS - group.delay < 0.6) {
        slot = group;
        break;
      }
      if (group.troops < slot.troops) slot = group;
    }
    if (!slot.troops) slot.delay = RETURN_SECONDS;
    slot.troops += troops;
    return troops;
  }

  startMuster(level: number): void {
    this.musterTime = 0;
    this.musterZ = MUSTER_NEAR_Z;
    this.musterDamage = Math.max(400, this.field.squadDps() * getMusterPower(level));
    this.mustered.clear();
    const x = this.field.playerX();
    this.field.sound('muster');
    this.field.shake(0.3);
    this.field.ring(x, 0, 8, GHOST, 0.7);
    this.field.pop('MUSTER!', '#9dffd2', x, 3.4, -1.5);
    this.field.banner('MIDNIGHT MUSTER: THE OLD WATCH CHARGES!');
  }

  private updateMuster(dt: number): void {
    if (this.musterTime < 0) return;
    this.musterTime += dt;
    const p = Math.min(1, this.musterTime / MUSTER_SECONDS);
    const before = this.musterZ;
    this.musterZ = MUSTER_NEAR_Z + (MUSTER_FAR_Z - MUSTER_NEAR_Z) * Math.pow(p, 1.25);
    this.field.sweep(this.musterZ - 1.4, before + 1.4, this.musterDamage, this.mustered);

    // They climb out of the deck behind the squad and thin out at the far end
    const rise = Math.min(1, p * 7) * Math.min(1, (1 - p) * 8);
    const lanes = this.field.laneXs();
    for (let lane = 0; lane < lanes.length; lane++) {
      for (let i = 0; i < 9; i++) {
        const row = Math.floor(i / 3), side = i % 3 - 1;
        // The middle of each front rank leads, half as tall again
        const captain = i === 1;
        const size = captain ? 2.9 : 1.95;
        const gait = this.musterTime * 11 + i * 1.9 + lane;
        this.art.ghosts.add(
          lanes[lane] + side * 1.12 + (row % 2) * 0.4, 0.12 + Math.abs(Math.sin(gait)) * 0.2,
          this.musterZ + row * 1.7 + (captain ? -1.1 : Math.abs(side) * 0.35),
          -0.2, Math.sin(gait) * 0.08, size, size * Math.max(0.01, rise), size, 0.92 + (i % 2) * 0.12);
      }
      if (Math.random() < dt * 24) this.field.burst(lanes[lane] + (Math.random() - 0.5) * 2, 0.4, this.musterZ + 4, GHOST, 2, 3);
    }
    if (p >= 1) {
      this.musterTime = -1;
      this.mustered.clear();
    }
  }

  // --- Titanbreaker ---

  /** Comes down on the boss, else the toughest giant, else the nearest horde. */
  startFist(level: number): void {
    this.fistTime = 0;
    this.landed = false;
    this.fistX = this.field.playerX();
    this.fistZ = -13;
    let toughest = 0;
    for (const g of this.field.giants()) {
      const weight = g.isBoss ? Infinity : g.hp;
      if (g.dead || g.z < -36 || g.z > -3 || weight <= toughest) continue;
      toughest = weight;
      this.fistX = g.x;
      this.fistZ = g.z;
    }
    if (!toughest) {
      let nearest = -36;
      for (const h of this.field.hordes()) {
        if (h.dead || h.z <= nearest || h.z > -3) continue;
        nearest = this.fistZ = h.z;
        this.fistX = h.x;
      }
    }
    this.fistDamage = Math.max(500, this.field.squadDps() * getFistPower(level));
    this.field.sound('fistFall');
    this.field.ring(this.fistX, this.fistZ, 5.5, BRONZE, FIST_FALL);
    this.field.banner('TITAN FIST INCOMING!');
  }

  private updateFist(dt: number, scrollDz: number): void {
    if (this.fistTime < 0) return;
    this.fistTime += dt;
    this.fistZ += scrollDz;
    const { fist } = this.art;
    const lift = (this.fistTime - FIST_FALL - FIST_HOLD) / FIST_LIFT;
    const fall = Math.min(1, this.fistTime / FIST_FALL);
    fist.visible = true;
    fist.position.set(this.fistX, this.landed ? Math.max(0, lift) ** 2 * 44 : 40 * (1 - fall * fall), this.fistZ);
    if (fall >= 1 && !this.landed) {
      this.landed = true;
      fist.position.y = 0;
      const { fistX: x, fistZ: z } = this;
      this.field.sound('fistSlam');
      this.field.shake(0.95);
      this.field.slam(x, z, this.fistDamage);
      this.field.ring(x, z, 17, BRONZE, 0.8);
      this.field.ring(x, z, 10, SEA, 0.5);
      this.crack(x, z);
      this.field.burst(x, 0.5, z, BRONZE, 24, 13);
      this.field.burst(x, 0.6, z, 0xd8fffa, 20, 11);
      for (const lane of this.field.laneXs()) this.field.burst(lane, 0.3, z + 2, 0x8a8478, 6, 7);
      this.field.pop('TITAN FIST!', '#ffc070', x, 5.2, z);
    }
    if (this.landed && this.fistTime < FIST_FALL + SHOVE_SECONDS) {
      const push = SHOVE_METRES * dt / SHOVE_SECONDS;
      for (const g of this.field.giants()) if (!g.dead && !g.isBoss && g.chargeState !== 'rush' && this.inReach(g)) g.z -= push;
      for (const h of this.field.hordes()) if (!h.dead && this.inReach(h)) h.z -= push;
    }
    if (lift >= 1) {
      this.fistTime = -1;
      fist.visible = false;
    }
  }

  private inReach(foe: Foe): boolean {
    return Math.hypot(foe.x - this.fistX, foe.z - this.fistZ) < FIST_FAR;
  }

  // --- Spectral Ammo ---

  /** A round killed something. Its spirit goes for the nearest other enemy, or the rest of the same pack. */
  release(from: Foe, damage: number, giant: boolean): void {
    const spirit = this.spirits.find(s => !s.live);
    if (!spirit) return;
    this.aim(spirit, from);
    if (!spirit.target) return;
    spirit.live = true;
    spirit.fromX = from.x;
    spirit.fromZ = from.z;
    spirit.age = 0;
    spirit.damage = damage * (giant ? GIANT_SPIRIT_DAMAGE : SPIRIT_DAMAGE);
    spirit.seconds = 0.2 + Math.hypot(spirit.target.x - from.x, spirit.target.z - from.z) / SPIRIT_SPEED;
  }

  private aim(spirit: Spirit, from: Foe): void {
    let reach = SPIRIT_RANGE;
    spirit.target = null;
    for (const g of this.field.giants()) {
      const d = Math.hypot(g.x - from.x, g.z - from.z);
      if (g === from || g.dead || g.z > 3 || d >= reach) continue;
      reach = d;
      spirit.target = g;
      spirit.giant = true;
    }
    for (const h of this.field.hordes()) {
      const d = Math.hypot(h.x - from.x, h.z - from.z);
      if (h === from || h.dead || h.z > 3 || d >= reach) continue;
      reach = d;
      spirit.target = h;
      spirit.giant = false;
    }
    if (!spirit.target && !from.dead) {
      spirit.target = from;
      spirit.giant = false;
    }
  }

  private updateSpirits(dt: number, scrollDz: number): void {
    for (const s of this.spirits) {
      const { target } = s;
      if (!s.live || !target) continue;
      s.age += dt;
      s.fromZ += scrollDz;
      const p = Math.min(1, s.age / s.seconds);
      if (p >= 1 || target.dead) {
        s.live = false;
        s.target = null;
        if (target.dead) continue;
        this.field.burst(target.x, 1.2, target.z, GHOST, 5, 5);
        this.field.sound('spirit');
        if (s.giant) this.field.strikeGiant(target as Giant, s.damage);
        else this.field.strikeHorde(target, s.damage);
        continue;
      }
      const dx = target.x - s.fromX, dz = target.z - s.fromZ;
      const arc = 2.6;
      const climb = arc * Math.PI * Math.cos(p * Math.PI);
      const flat = Math.hypot(dx, dz);
      this.art.wisps.add(s.fromX + dx * p, 1 + Math.sin(p * Math.PI) * arc, s.fromZ + dz * p,
        Math.atan2(climb, Math.max(1, flat)), Math.atan2(-dx, -dz), 1.15, 1.15, 0.7 + Math.min(1, p * 4) * 0.5, 1.1);
    }
  }

  // --- Quake Ammo ---

  /** Counts a round that hit an enemy. Every eighth one shakes the deck around it. */
  round(x: number, z: number, damage: number): void {
    if (++this.quakeHits < QUAKE_EVERY) return;
    this.quakeHits = 0;
    this.crack(x, z);
    this.field.sound('quake');
    this.field.burst(x, 0.3, z, 0xd9b98a, 5, 5);
    for (const g of this.field.giants()) {
      if (g.dead || Math.hypot(g.x - x, g.z - z) > QUAKE_RADIUS) continue;
      this.field.strikeGiant(g, damage * QUAKE_DAMAGE);
    }
    for (const h of this.field.hordes()) {
      if (h.dead || Math.hypot(h.x - x, h.z - z) > QUAKE_RADIUS) continue;
      this.field.strikeHorde(h, damage * QUAKE_DAMAGE);
    }
  }

  private crack(x: number, z: number): void {
    const crack = this.cracks[this.nextCrack];
    this.nextCrack = (this.nextCrack + 1) % MAX_CRACKS;
    crack.x = x;
    crack.z = z;
    crack.age = 0;
    crack.turn += 2.4;
  }

  update(dt: number, scrollDz: number): void {
    for (const group of this.returning) {
      if (!group.troops || (group.delay -= dt) > 0) continue;
      const x = this.field.playerX();
      this.field.recruit(group.troops);
      this.field.pop(`+${group.troops} RETURNED`, '#9dffd2', x, 2.8, 0.6, 'returned');
      this.field.burst(x, 0.8, 1, GHOST, Math.min(14, 4 + group.troops), 4);
      this.field.sound('return');
      group.troops = 0;
    }
    this.updateMuster(dt);
    this.updateFist(dt, scrollDz);
    this.updateSpirits(dt, scrollDz);
    for (const c of this.cracks) {
      if (c.age >= QUAKE_FADE) continue;
      c.age += dt;
      c.z += scrollDz;
      const p = Math.min(1, c.age / QUAKE_FADE);
      const r = QUAKE_RADIUS * (1 - (1 - p) ** 3);
      if (p < 1) this.art.cracks.add(c.x, 0.13, c.z, 0, c.turn, r, 1, r, 1.2 * (1 - p));
    }
    this.art.commit();
  }
}
