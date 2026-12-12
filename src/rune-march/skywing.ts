import type { Adventure } from './adventure.ts';
import type { Battle, Row, Unit } from './battle.ts';

const duration = 8;

// The rider and the captain share one steering target. The first technique
// hits the egg even when there isn't a normal auto-attack target behind it.
export class Skywing {
  offered = false;
  egg = false;
  x = 0;
  d = 0;
  left = 0;
  rings = 0;
  ring?: { x: number; d: number };
  private passed = 0;
  private road?: Unit[];
  // Two flocks sweep in behind the rings. Flight and breath share
  // their steering line, so a player learning to fly is also attacking.
  private flock(b: Battle) {
    const ring = this.ring!;
    for (let i = 0; i < 8; i++) {
      const u = b.spawn('bat', ring.x, ring.d + 2 + i * 0.8);
      u.hp = u.max = 24;
      u.origin = ring.x + (i % 2 ? 0.54 : -0.54);
    }
  }
  dueling = false;
  breaks = 0;
  returnFlight(b: Battle) {
    this.dueling = true;
    this.left = duration;
    this.passed = 0;
    this.ring = undefined;
    this.x = b.x < 0 ? -2.47 : 2.47;
    b.cue('relic', b.x, 0);
  }
  private pulse = 0;
  private charged = false;
  gate?: Row;
  get flying() {
    return this.left > 0;
  }
  get hatched() {
    return this.offered && !this.egg && (this.left > 0 || this.passed > 0);
  }
  get fraction() {
    return this.egg ? (this.d - 4) / 12 : this.left / duration;
  }
  get bank() {
    return Math.min(1, (duration - this.left) * 2.8, this.left * 2);
  }
  ready(b: Battle) {
    return this.egg && Math.abs(this.x - b.x) < 1.14;
  }

  hatch(b: Battle) {
    if (!this.ready(b) || b.status !== 'playing' || b.journey?.prompt) return false;
    b.art.spark(this, 0xffce73, { x: b.x, d: 0 });
    this.egg = false;
    this.left = duration;
    this.charged = true;
    if (b.journey?.riding) {
      // Lift off above the current volley. Don't resume a half-spent
      // telegraph or a barricade too close to steer around on landing.
      b.strikes.length = 0;
      this.road = b.units;
      b.units = [];
      b.walls = b.walls.filter((w) => w.d > 2 * b.speed);
      b.coins = b.coins.filter((c) => c.d > 2 * b.speed);
    }
    b.cue('relic', this.x, this.d, 'Skywing!');
    return true;
  }

  step(j: Adventure, b: Battle, dt: number) {
    if (j.segment !== 'road' && !this.dueling) return;
    const opens = j.stage >= 6 && j.stage % 4 === 2 ? 0.38 : 10.35;
    const closes = opens + 4.4;
    if (!this.offered && b.time >= opens) {
      this.offered = true;
      if (b.time >= closes) return;
      this.egg = true;
      this.x = b.walls[0]?.x ?? (j.variant % 2 ? 2.46 : -2.46);

      b.cue('chime', this.x, 16);
    }
    if (this.egg) {
      // In the sky opening the first plaque is already in view. Let the
      // egg trail it instead of covering its numbers as the gates approach.
      this.d = opens < 1 ? 6 + (closes - b.time) * 4.8 : 4 + (12 * (closes - b.time)) / (closes - opens);
      if (b.time >= closes) this.egg = false;
    }
    // Clone the gifts. The ordinary rows share immutable chapter templates.
    if (this.charged && b.rows.length) {
      const row = (this.gate = b.rows[0]);
      row.left = { ...row.left, amount: 2 * row.left.amount };
      row.right = { ...row.right, amount: 2 * row.right.amount };
      this.charged = false;
    }
    if (!this.flying) return;
    this.left = Math.max(0, this.left - dt);
    const age = duration - this.left;
    if (this.passed < 2) {
      const remaining = (this.passed ? 6.9 : 3.5) - age;
      if (!this.ring) {
        const wall = j.riding ? undefined : b.walls.find((w) => Math.abs(w.d / b.speed - remaining) < 1.1);
        this.ring = { x: wall?.x ?? (this.passed ? this.x : -this.x), d: remaining * b.speed };
        if (j.riding) this.flock(b);
      }
      this.ring.d = remaining * b.speed;
      if (remaining <= 0) {
        const hit = Math.abs(b.x - this.ring.x) < 1.23;
        this.passed++;
        this.ring = undefined;
        if (this.dueling) {
          if (hit) {
            this.breaks++;
            b.cue('chime', b.x, 1, 'Shield cracked');
          }
          if (this.passed === 1) b.mark(b.x, 1.65, 1.62, 'realm');
        } else if (hit) {
          this.rings++;
          b.addCharge(15);
          b.cue('chime', b.x, 1, this.rings === 2 ? '★ +1 Finesse' : '+15 charge');
        }
      }
    }
    if (this.road) {
      if (!this.flying) {
        b.units = this.road;
        this.road = undefined;
        return;
      }
      for (const u of b.units)
        if (u.kind === 'bat') {
          u.d -= dt * b.speed;
          u.age += dt;
          u.hit = Math.max(0, u.hit - dt);
          u.x = u.origin + 0.32 * Math.sin(u.d + u.age * 4);
        }
      b.units = b.units.filter((u) => u.d > 0 && u.hp > 0);
    }
    if (this.dueling && !this.flying) {
      this.dueling = false;
      if (!this.breaks) j.fail(b, false, 'Missed rings');
      else {
        b.counterReady = true;
        if (this.breaks === 2) {
          b.hit(b.boss!, b.boss!.max * 0.09);
          j.announce(b, 'Wing strike · +1 Finesse');
        }
      }
      return;
    }
    if ((this.pulse -= dt) > 0) return;
    this.pulse += 0.19;
    for (const u of b.units.slice()) {
      if (u.hp <= 0 || u.d > 16 || u.hidden || Math.abs(u.x - b.x) > 0.87 + u.d * 0.065) continue;
      b.hit(u, (b.basePower + b.power) * 0.105 * (1 + b.stage * 0.07), b.hero === 'mage', true);
    }
  }
}
