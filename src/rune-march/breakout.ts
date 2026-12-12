import type { Battle, Strike } from './battle.ts';
import type { Adventure } from './adventure.ts';
import { swing } from './reversal.ts';

export const breakouts = [
  ['Bramble sling', 'Reach both vines', 'Steer to the glowing vine, then cross to the other side.'],
  ['Avalanche', 'Ride the ice', 'Follow the drifting ice long enough to build a snowball.'],
  ['Fire thief', 'Light the vent', 'Stand on the vent. Dodge the red blast to steal a fireball.'],
  ['Honey runners', 'Wake the hive', 'Wake the hive in the middle, then catch the gold bee.'],
  ['Jailbreak', 'Catch the pendulum', 'Catch the swinging weight in your lane and throw it at the lock.'],
  ['Mirror tide', 'Sail the reflection', 'Your little ship sails the opposite way. Guide it to the pearl.'],
  ['Meteor relay', 'Catch two stars', 'Steer through two falling stars as they reach you.'],
  ['Blind the sun', 'Hold the spotlight', 'Follow the wandering eye. Stop under it to hold it open.'],
] as const;

// A local rescue or heist replaces the ordinary village/vault on alternate
// chapters. The two actions common to every world are steering and firing
// the stolen magic. Enemies keep advancing during the escape.
export class Breakout {
  active = false;
  round = 0;
  hits = 0;
  stars = 0;
  left = 0;
  readonly duration = 6.5;
  x = 0;
  d = 0;
  lock = 0;
  private start = 0;
  private side = 1;
  private beat = 0;
  private blast?: Strike;
  charge = 0;
  held = false;
  flight = 0;
  private rest = 0;
  private from = 0;
  get done() {
    return this.round === 2 && !this.active;
  }
  get cleared() {
    return this.hits === 2;
  }
  get late() {
    return this.held && this.left <= 1.25 && !this.flight;
  }
  get settling() {
    return this.rest > 0 || this.flight > 0;
  }
  get carrying() {
    return this.active && this.held && !this.settling;
  }
  get age() {
    return this.duration - this.left;
  }
  get locked() {
    return !!this.blast;
  }
  get split() {
    return this.beat > 0;
  }
  get flash() {
    return this.rest > 0.52 && this.hits === this.round;
  }
  get starCount() {
    return Math.round(this.charge * 2);
  }
  get spec() {
    return breakouts[this.realm];
  }
  readonly realm: number;
  constructor(realm: number) {
    this.realm = realm;
  }
  planned(j: Adventure) {
    return j.stage % 2 === 1 && j.moth.bounty !== 'ready' && !j.moth.away;
  }
  begin(j: Adventure, b: Battle) {
    this.active = true;
    if (j.special) {
      j.signature.start(b, true);
      this.round = 1;
      this.lock = j.signature.targetX;
      return;
    }
    this.start = j.variant % 2 ? 1 : -1;
    this.next(b);
  }
  open(j: Adventure, b: Battle, won: boolean, bonus: boolean) {
    if (bonus) {
      this.stars++;
      b.gold += 35;
      b.cue('coin', this.lock, 9, '35g', 'gold');
    }
    this.result(j, b, won);
    this.rest = 0;
    this.active = this.round === 1;
    this.round = 2;
  }
  private next(b: Battle) {
    this.side = this.start * (this.round ? -1 : 1);
    this.round++;
    this.left = this.duration;
    this.charge = this.beat = this.rest = 0;
    this.held = false;
    this.blast = undefined;
    this.lock = -this.side * 2.54;
    this.x = this.side * (this.realm === 0 ? 2.95 : 2.7);
    this.d = 6;
    b.cue('chime', this.x, 7);
  }
  aimed(b: Battle) {
    return Math.abs(b.x - this.lock) < 1.31;
  }
  // Public target for the gold floor marker. The mirror ship is controlled
  // from the opposite lane. The forge teaches a bait-and-dodge instead.
  lane() {
    if (this.held) return this.lock;
    if (this.realm === 2 && this.blast) return -this.x;
    return this.realm === 5 ? -this.x : this.x;
  }
  hint(b: Battle) {
    if (this.rest) return this.cleared ? 'Both locks open' : this.hits + ' / 2 locks';
    if (this.flight) return 'Throwing…';
    if (this.held) {
      if (!this.aimed(b)) return this.lock < b.x ? 'Move left to aim' : 'Move right to aim';
      if (b.art.cool[0] > 0) return 'Throw in ' + (Math.ceil(b.art.cool[0] * 10) / 10).toFixed(1) + 's';
      return this.late ? 'Tap Throw · +35g' : 'Tap Throw';
    }
    if (this.realm === 0) return 'Move ' + (this.x < 0 ? 'left' : 'right') + ' · Vine ' + (this.beat + 1) + '/2';
    if (this.blast) return 'Dodge the fire!';
    if (this.realm === 3 && this.beat) return 'Catch the gold bee';
    if (this.realm === 6) return 'Stars · ' + this.starCount + '/2';
    return this.spec[1];
  }
  launch(b: Battle) {
    if (!this.carrying || !this.aimed(b) || b.status !== 'playing' || b.art.cool[0] > 0) return false;
    if (this.late) {
      this.stars++;
      b.gold += 35;
      b.cue('coin', this.lock, 10, '35g', 'gold');
    }
    this.flight = 0.4;
    this.from = b.x;
    b.cue('burst', b.x, 1);
    return true;
  }
  private result(j: Adventure, b: Battle, ok: boolean) {
    this.held = false;
    this.blast = undefined;
    this.rest = 0.88;
    if (ok) {
      this.hits++;
      b.cue('smash', this.lock, 11);
      for (const u of b.units.slice()) if (u.hp > 0 && !u.boss && u.d <= 23) b.hit(u, u.max * 6);
      if (j.route === 'village') {
        j.rescued += 3;
        b.reward({ kind: 'mages', amount: 3 });
      } else {
        b.gold += 30;
        b.cue('coin', this.lock, 8, '30g', 'gold');
        if (this.cleared) j.secret = true;
      }
      b.addCharge(20);
    } else {
      b.swarm(6, 15, this.side);
      b.cue('swarm', this.lock, 12);
      j.announce(b, 'Reinforcements!', 0.9);
    }
  }
  step(j: Adventure, b: Battle, dt: number) {
    if (!this.active) return;
    if (j.special) {
      j.signature.step(j, b, dt);
      this.lock = j.signature.targetX;
      return;
    }
    if (this.rest) {
      this.rest = Math.max(0, this.rest - dt);
      if (!this.rest) {
        if (this.round === 2) this.active = false;
        else this.next(b);
      }
      return;
    }
    if (this.flight) {
      this.flight = Math.max(0, this.flight - dt);
      const pct = 1 - this.flight / 0.4;
      this.d = 1.5 + 10 * pct;
      this.x = this.from + (this.lock - this.from) * pct;
      if (!this.flight) this.result(j, b, true);
      return;
    }
    this.left = Math.max(0, this.left - dt);
    if (!this.left) {
      this.result(j, b, false);
      return;
    }
    if (this.held) {
      this.x = b.x;
      this.d = 1.5;
      return;
    }
    const s = this.side,
      t = this.age;
    const near = (w = 1.18) => Math.abs(this.lane() - b.x) < w;
    switch (this.realm) {
      case 0:
        if (near(0.94)) {
          this.charge += 0.5;
          this.beat++;
          b.cue('chime', this.x, 1.5);
          this.x = -this.x;
        }
        break;
      case 1:
        this.x = 2.76 * s * Math.cos(t * 1.48);
        if (near(1.4)) this.charge += dt / 1.45;
        break;
      case 2:
        if (this.blast) {
          if (!b.strikes.includes(this.blast)) {
            if (Math.abs(b.x - this.x) >= this.blast.width) this.charge = 1;
            else {
              this.blast = undefined;
              this.charge = 0;
            }
          }
        } else {
          this.x = s * 2.38;
          if (near()) this.charge += dt;
          if (this.charge >= 0.44) {
            b.mark(this.x, 1.83, 1.42, 'realm');
            this.blast = b.strikes.at(-1);
          }
        }
        break;
      case 3:
        this.x = this.beat ? 2.63 * s * Math.sin((Math.min(1, (t - this.beat) * 0.77) * Math.PI) / 2) : 0;
        if (!this.beat && near()) {
          this.charge += dt;
          if (this.charge > 0.36) {
            this.beat = t;
            b.cue('swarm', 0, 6);
          }
        } else if (this.beat && t - this.beat > 1 && near()) this.charge += dt * 2.6;
        break;
      case 4:
        this.x = s * swing(t * (this.round === 2 ? 1.14 : 1));
        this.charge = near(1.3) ? this.charge + dt / 0.26 : 0;
        break;
      case 5:
        this.x = s * (2.23 + 0.73 * Math.sin(t * 2.61));
        if (near(1.08)) this.charge += dt / 1.08;
        break;
      case 6: {
        this.x = [s * 2.6, -s * 2.6, 0, s * 2.6][this.beat] ?? 0;
        this.d = 12 * (1.38 * (this.beat + 1) - t);
        if (this.d <= 0) {
          if (near(1.31)) {
            this.charge += 0.5;
            b.cue('chime', this.x, 1);
          }
          this.beat++;
        }
        break;
      }
      case 7:
        if (!this.charge) this.x = 2.64 * s * Math.cos(t * 1.26);
        this.charge = near(0.97) ? this.charge + dt / 0.95 : 0;
        break;
    }
    if (this.charge >= 1) {
      this.held = true;
      this.charge = 1;
      this.x = b.x;
      this.d = 1.5;
      b.cue('relic', b.x, 2);
    }
  }
}
