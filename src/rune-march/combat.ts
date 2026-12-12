import { techniques } from './expedition.ts';
import type { Battle, Unit, Bolt } from './battle.ts';
import { legend, slots, type Slot, type Kit } from './gear.ts';

type State = { time: number; party: number; guard: number; x: number };
export type Sight = { x: number; d: number };
type Field = Sight & { life: number; type: 'trap' | 'trail' | 'cloud'; tick: number };
type Spirit = { life: number; kind: 'shade' | 'skeleton' | 'archer' };
type Flash = Sight & { life: number; color: number; from?: Sight };
export const alive = (u: Unit) => u.hp > 0 && !u.hidden && u.d > 0 && u.d <= 30;
const object = (u: Unit) =>
  u.kind === 'chest' ||
  u.kind === 'totem' ||
  u.role === 'cage' ||
  u.role === 'anchor' ||
  u.role === 'web' ||
  u.role === 'egg';
export const hostile = (u: Unit) => alive(u) && !object(u);
const inReach = (a: Sight, v: Unit, w: number, d: number) => Math.abs(a.x - v.x) < w && Math.abs(a.d - v.d) < d;

const starPulsesLeft = (seconds: number) => Math.ceil(seconds * 2 - 1e-9);

export class Arts {
  cool = [0, 0];
  fields: Field[] = [];
  spirits: Spirit[] = [];
  flashes: Flash[] = [];
  private history: State[] = [];
  private trailX = 0;
  private echo = 0;
  private lastRune = -1;
  private shot = 0;
  private lastFire = 0;
  private lastSpirit = 0;
  private rain = 0;
  private pulse = 0;
  starfall(b: Battle, remaining: number) {
    // Count half-second boundaries crossed, including the last star at expiry.
    const hits = starPulsesLeft(b.starTime) - starPulsesLeft(remaining);
    for (let i = 0; i < hits; i++) {
      // Reacquire on each pulse. Spore children wait for the next pulse.
      for (const u of b.units.slice()) {
        if (!hostile(u)) continue;
        const hp = u.hp;
        const fraction = u.boss || u.role === 'spider' ? 0.01 : u.role ? 0.08 : 0.25;
        b.hit(u, u.max * fraction, false, true);
        if (u.hp < hp) this.spark(u, 0xffcf67);
      }
    }
  }
  awaken(b: Battle) {
    if (b.hero === 'paladin') {
      b.restore(2);
      this.spark({ x: b.x, d: 0 }, 0xffdb85);
    } else {
      this.rain = b.hero === 'mage' ? 3 : 5;
      this.pulse = 0.55;
    }
  }
  readonly legendary = new Set<Slot>();
  rewound = false;
  trained = [false, false];
  constructor(save?: Kit) {
    if (save) for (const k of slots) if (legend(save.bag[save[k]])) this.legendary.add(k);
  }
  private spark(u: Sight, color: number, from?: Sight) {
    if (this.flashes.length < 26)
      this.flashes.push({ x: u.x, d: u.d, color, life: 0.26, from: from ? { x: from.x, d: from.d } : undefined });
  }
  private spirit(kind: Spirit['kind']) {
    if (this.spirits.length >= 5) this.spirits.shift();
    this.spirits.push({ kind, life: kind === 'archer' ? 10 : 9 });
  }
  private field(type: Field['type'], x: number, d: number, life: number) {
    if (this.fields.length >= 10) this.fields.shift();
    this.fields.push({ x, d, type, life, tick: 0 });
  }
  private power(b: Battle) {
    return (b.basePower + b.power) * (0.065 + 0.011 * b.party) * (1 + b.stage * 0.018);
  }
  private chain(b: Battle, start: Unit, power: number, count: number, ice: boolean) {
    const seen = new Set([start]);
    let prev = start;
    for (let i = 0; i < count; i++) {
      const t = b.units.find(
        (v) => !seen.has(v) && alive(v) && !object(v) && inReach(prev, v, ice ? 7 : 3.5, ice ? 14 : 7),
      );
      if (!t) return;
      seen.add(t);
      this.spark(t, 0x72eaff, prev);
      b.hit(t, power * (ice ? 2 : 1), ice);
      prev = t;
    }
  }
  private burst(b: Battle, target: Unit, power: number, fire: boolean) {
    const venom = fire && !!target.poison;
    this.spark(target, venom ? 0xaaff43 : 0xff8831);
    if (venom) {
      target.poison = 0;
      this.field('cloud', target.x, target.d, 3);
    }
    for (const u of b.units.slice())
      if (alive(u) && inReach(target, u, venom ? 3.4 : 1.9, 4.5)) b.hit(u, power * (venom ? 1.6 : 1));
  }
  use(b: Battle, slot: 0 | 1) {
    if (b.status !== 'playing' || b.journey?.prompt || this.cool[slot] > 0 || b.trial) return false;
    if (b.tutorial && b.lesson !== 6 + slot) return false;
    const spec = techniques[b.hero][slot];
    const enemies = b.units.filter((u) => alive(u) && b.inLane(u)).sort((a, c) => a.d - c.d);
    const foe = enemies.find((u) => u.channel || (u.boss && b.journey?.channel)) ?? enemies[0];
    if (slot === 0 && !foe) return false;
    this.cool[slot] = spec.seconds;
    this.trained[slot] = true;
    const power = this.power(b);
    if (slot === 0) {
      const interrupted = b.journey?.interrupt(b, foe);
      if (interrupted && this.legendary.has('hands')) this.recover(2);
      this.spark(foe, 0xffce73, { x: b.x, d: 0 });
      if (b.hero === 'mage') {
        const ice = foe.chill > 0;
        this.chain(b, foe, power * 2.3, 3, ice);
        b.hit(foe, power * (ice ? 6 : 3));
        b.cue('chain', foe.x, foe.d);
      } else if (b.hero === 'ranger') {
        this.burst(b, foe, power * 3.6, true);
        b.cue('burst', foe.x, foe.d);
      } else {
        for (const u of b.units.slice())
          if (alive(u) && Math.abs(u.x - b.x) < 2) {
            if (!u.boss && !object(u)) {
              u.stun = 1.7;
              u.d = Math.min(28, u.d + 3);
            }
            b.hit(u, power * 2.7);
          }
        if (b.guard < 6) b.guard++;
        b.cue('smash', b.x, 0);
      }
    } else if (b.hero === 'mage') {
      const safe = [-3, -1.5, 0, 1.5, 3].filter(
        (x) =>
          Math.abs(x - b.x) > 1.25 &&
          !b.strikes.some((s) => !((s.delay ?? 0) > 0) && Math.abs(x - s.x) < s.width + 0.15),
      );
      safe.sort((x, y) => Math.abs(x - b.x) - Math.abs(y - b.x));
      this.spark({ x: b.x, d: 0 }, 0x9f8dff);
      b.x = b.aim = safe[0] ?? (b.x > 0 ? -2.7 : 2.7);
      b.ward = Math.max(1.3, b.ward);
      this.spark({ x: b.x, d: 0 }, 0xbb88ff);
      b.cue('blink', b.x, 0);
    } else if (b.hero === 'ranger') {
      this.field('trap', b.x, 7, 4);
      b.cue('chill', b.x, 7);
    } else {
      b.restore(3);
      b.guard += 2;
      this.spark({ x: b.x, d: 0 }, 0x7bffbb);
      b.cue('shield', b.x, 0);
    }
    return true;
  }

  recover(seconds: number) {
    for (let i = 0; i < this.cool.length; i++) this.cool[i] = Math.max(0, this.cool[i] - seconds);
  }

  rewind(b: Battle) {
    if (this.rewound || !this.legendary.has('neck') || !this.history.length) return false;
    const old = this.history[0];
    this.rewound = true;
    b.guard = old.guard;
    b.party = old.party;
    b.x = b.aim = old.x;
    b.ward = 1.75;
    this.spark({ x: b.x, d: 0 }, 0xffde77);
    b.cue('blink', b.x, 0, 'Hourglass');
    return true;
  }
  lost(amount: number) {
    if (this.legendary.has('head')) for (let i = 0; i < Math.min(5, amount); i++) this.spirit('skeleton');
  }
  killed(b: Battle) {
    if (this.legendary.has('weapon') && b.kills % 5 === 0) this.spirit('archer');
    if (b.journey?.runes.has('souls') && b.kills % 3 === 0) this.spirit('shade');
  }
  dodge(b: Battle) {
    if (this.legendary.has('shoulders') && b.boss) {
      this.spark(b.boss, 0x57ecff, { x: b.x, d: 0 });
      b.hit(b.boss, b.boss.max * 0.012);
    }
  }
  armed(b: Battle, bolt: Bolt) {
    const runes = b.journey?.runes;
    if (!runes?.size) return;
    this.shot++;
    const burst = this.shot % 4 === 0 && (runes.has('blast') || runes.has('flame'));
    bolt.burst = burst;
    bolt.trigger = true;
    if (!runes.has('split')) return;
    const sides = b.units.filter((v) => v !== bolt.target && alive(v) && Math.abs(v.x - b.x) < 3.45);
    for (let i = 0; i < 2; i++) {
      const target = sides[i] ?? bolt.target;
      b.bolts.push({
        ...bolt,
        target,
        x: bolt.x + (i ? -0.6 : 0.6),
        power: bolt.power * 0.55,
        counter: false,
        echo: true,
      });
    }
  }
  ricochet(b: Battle, u: Unit, power: number) {
    const next = b.units.find((v) => v !== u && alive(v) && inReach(u, v, 3.4, 6));
    if (!next) return;
    this.spark(next, 0xfdd673, u);
    b.hit(next, power * 0.6);
  }
  proc(b: Battle, bolt: Bolt) {
    const runes = b.journey?.runes;
    if (!runes?.size) return;
    const t = bolt.target;
    if (runes.has('venom') && !object(t)) t.poison = 2.5;
    if (!bolt.trigger) return;
    const power = bolt.power * 2.2;
    if (bolt.burst) {
      this.burst(b, t, power, runes.has('flame'));
      if (b.time - this.lastFire > 0.35) {
        b.cue('burst', t.x, t.d);
        this.lastFire = b.time;
      }
    }
    if (b.time === this.lastRune) return;
    this.lastRune = b.time;
    if (runes.has('bounce')) this.ricochet(b, t, power);
    if (runes.has('storm') && b.time >= this.echo) {
      this.echo = b.time + 0.57;
      const ice = bolt.frost || t.chill > 0;
      this.chain(b, t, power, ice ? 4 : 2, ice);
      this.spark(t, 0x65deff, { x: b.x, d: 0 });
      b.hit(t, power * (ice ? 2 : 1));
    }
  }

  step(b: Battle, dt: number) {
    if (this.rain && (this.pulse -= dt) <= 0) {
      this.rain--;
      this.pulse = 0.86;
      const target = b.units.find((u) => alive(u) && b.inLane(u));
      if (b.hero === 'mage' && target) {
        this.spark(target, 0xffb339, { x: target.x - 1.3, d: target.d + 6 });
        this.burst(b, target, this.power(b) * 1.25, true);
      } else if (b.hero === 'ranger') {
        for (const sign of [-1, 1]) {
          const flank = b.units.find((u) => alive(u) && (u.x - b.x) * sign > 0 && Math.abs(u.x - b.x) < 3.4);
          if (flank)
            b.bolts.push({
              x: b.x + sign,
              d: 0,
              target: flank,
              power: this.power(b) * 0.81,
              counter: false,
              frost: !!b.frost || !!b.journey?.runes.has('ice'),
              echo: true,
            });
        }
      }
    }
    this.recover(dt);
    if (this.legendary.has('neck') && !this.rewound) {
      const last = this.history.at(-1);
      if (!last || last.time + 0.1 <= b.time)
        this.history.push({ time: b.time, party: b.party, guard: b.guard, x: b.x });
      while (this.history.length > 1 && this.history[1].time <= b.time - 3) this.history.shift();
    }
    if (this.legendary.has('boots') && Math.abs(b.x - this.trailX) > 0.76) {
      this.field('trail', this.trailX, 1.6, 2.35);
      this.trailX = b.x;
    }
    for (const u of b.units)
      if (u.poison && u.hp > 0) {
        u.poison = Math.max(0, u.poison - dt);
        b.hit(u, this.power(b) * dt * 0.26, false, true);
      }
    for (const f of this.fields) {
      f.life -= dt;
      if ((f.tick -= dt) > 0) continue;
      f.tick = 0.22;
      for (const u of b.units)
        if (alive(u) && inReach(f, u, f.type === 'trail' ? 0.85 : 1.82, f.type === 'trap' ? 6.9 : 3.3)) {
          if (f.type === 'trap') {
            u.chill = 2;
            if (!u.boss && !object(u)) u.stun = 0.35;
          } else if (!object(u)) b.hit(u, this.power(b) * 0.25, false, true);
        }
    }
    if (this.fields.length) this.fields = this.fields.filter((f) => f.life > 0);
    if (this.flashes.length) this.flashes = this.flashes.filter((f) => (f.life -= dt) > 0);
    if (this.spirits.length) {
      this.spirits = this.spirits.filter((s) => (s.life -= dt) > 0);
      if (this.lastSpirit <= b.time) {
        this.lastSpirit = b.time + 0.78;
        const targets = b.units.filter(hostile);
        if (targets.length)
          this.spirits.forEach((s, i) => {
            const target = targets[i % targets.length];
            b.bolts.push({
              target,
              x: b.x + (i - 2) * 0.45,
              d: 0,
              power: this.power(b) * (s.kind === 'archer' ? 0.82 : 0.49),
              counter: false,
              frost: false,
              echo: true,
            });
          });
      }
    }
  }
}
