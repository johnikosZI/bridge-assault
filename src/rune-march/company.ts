import type { Adventure } from './adventure.ts';
import type { Battle } from './battle.ts';

export const orders = {
  mage: {
    name: 'Mirror raid',
    verb: 'Link',
    hint: 'Mirror squad onto gold',
    detail: 'Your squad moves opposite you. Line them up with the gold beacon and tap Link.',
  },
  ranger: {
    name: 'Falcon hunt',
    verb: 'Snipe',
    hint: 'Track the falcon',
    detail: 'Track the flying target. Tap Snipe as it crosses your aim lines.',
  },
  paladin: {
    name: 'Shield wall',
    verb: 'Parry',
    hint: 'Hold gold · Wait to parry',
    detail: 'Stand in the gold lane. When the hammer falls, tap Parry in the last second.',
  },
};

// Four troops leave the formation. Their order replaces one hotkey while
// the raid is underway, without spending that technique or its gate charge.
export class Company {
  state: 'idle' | 'forming' | 'fighting' | 'won' | 'lost' = 'idle';
  hits = 0;
  round = 0;
  target = 0;
  private turn = 0;
  private start = 0;
  private rest = 0;
  private tracking = 0;
  private duration = 1;
  remaining = 0;
  get fraction() {
    return this.remaining / this.duration;
  }
  get won() {
    return this.state === 'won';
  }
  get deployed() {
    return this.state === 'forming' || this.state === 'fighting';
  }
  get fighting() {
    return this.state === 'fighting';
  }
  get waiting() {
    return this.rest > 0;
  }
  available(j: Adventure, b: Battle) {
    return (
      this.state === 'idle' &&
      j.segment === 'chase' &&
      j.elapsed >= 5 &&
      j.elapsed < 14 &&
      !b.strikes.length &&
      !b.walls.length &&
      !j.bond.flare &&
      !j.vanguard.deployed &&
      b.party >= 8
    );
  }
  send(j: Adventure, b: Battle) {
    if (!this.available(j, b) || b.status !== 'playing' || j.prompt) return false;
    b.party -= 4;
    this.state = 'forming';
    j.announce(b, 'Win 2 of 3', 1.06);
    b.cue('relic', b.x, 1);
    return true;
  }
  lane(b: Battle) {
    return b.hero === 'mage' ? -b.x : b.x;
  }
  button(b: Battle) {
    return b.hero === 'paladin' ? 1 : 0;
  }
  ready(b: Battle) {
    return (
      this.fighting &&
      !this.waiting &&
      this.remaining > 0 &&
      (this.tracking > 0 || Math.abs(this.lane(b) - this.target) < (b.hero === 'ranger' ? 1.22 : 1.08)) &&
      (b.hero !== 'paladin' || this.remaining <= 1.1)
    );
  }
  step(b: Battle, dt: number) {
    if (!this.deployed) return;
    if (this.state === 'forming') {
      if (b.strikes.length) return;
      this.state = 'fighting';
      this.next(b);
    }
    if (this.waiting) {
      this.rest = Math.max(0, this.rest - dt);
      if (!this.rest) this.next(b);
      return;
    }
    this.remaining = Math.max(0, this.remaining - dt);
    const age = b.time - this.start;
    if (b.hero === 'ranger') {
      this.target = this.turn * 2.78 * Math.cos(age * (1.01 + this.round * 0.14));
      this.tracking = Math.abs(b.x - this.target) < 1.22 ? 0.2 : Math.max(0, this.tracking - dt);
    }
    if (!this.remaining) this.finish(b, false);
  }
  private next(b: Battle) {
    this.turn = (b.journey!.variant + this.round) % 2 ? 1 : -1;
    this.target = 2.65 * this.turn;
    this.start = b.time;
    this.tracking = 0;
    this.remaining = this.duration = 3.34 - this.round * 0.24 - b.stage * 0.014;
    b.swarm(4, 18, -this.turn);
    b.cue('warning', this.target, 10);
  }
  use(b: Battle) {
    if (!this.fighting || this.waiting || b.status !== 'playing' || b.journey?.prompt) return false;
    this.finish(b, this.ready(b));
    return true;
  }
  private finish(b: Battle, hit: boolean) {
    if (hit) this.hits++;
    this.round++;
    b.cue(hit ? 'chime' : 'hex', this.target, 6);
    if (this.hits >= 2) {
      this.state = 'won';
      b.party = Math.min(36, b.party + 4);
      b.journey!.announce(b, 'Squad returned · Starforged', 1.6);
      b.cue('chest', this.target, 5);
      b.art.prime(b);
    } else if (this.round - this.hits >= 2) {
      this.state = 'lost';
      b.losses += 4;
      b.firstLoss ||= 'Failed squad mission';
      b.journey!.announce(b, 'Squad lost · −4 allies');
    } else {
      this.rest = 0.54;
      b.journey!.announce(b, hit ? 'Hit · 1/2' : 'Miss', 0.49);
    }
  }
}
