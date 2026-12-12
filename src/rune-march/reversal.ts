import type { Adventure } from './adventure.ts';
import type { Battle } from './battle.ts';

export const swing = (t: number) => 2.85 * Math.tanh(2 * Math.cos(t * 2.1));

const relics = ['vine', 'shard', 'ember', 'bloom', 'pendulum', 'pearl', 'star', 'sun'];

// A guardian repelled on the road leaves its own magic vulnerable.
// Catch it in the aim lane, then fire back using the same thumb control.
export class Reversal {
  readonly duration = 5.6;
  left = 0;
  flight = 0;
  held = false;
  perfect = false;
  x = 0;
  private startX = 0;
  opening = false;
  returned = false;
  target(b: Battle) {
    return (b.boss ?? b.journey?.ambush.actor)!;
  }

  charge = 0;
  get active() {
    return this.left > 0 || this.flight > 0;
  }
  get late() {
    return this.left > 0 && this.left <= 1.15;
  }
  hint(b: Battle) {
    if (this.flight) return 'Return to sender';
    if (!this.held) return 'Catch the ' + relics[b.realm] + ' in your lane';
    return (this.late ? '★ ' : '') + (b.inLane(this.target(b)) ? 'Tap Throw' : 'Aim at boss + Throw');
  }
  start(b: Battle) {
    this.opening = !b.boss;
    this.charge = 0;
    this.held = this.returned = this.perfect = false;
    this.left = this.duration;
    this.x = 2.65;
    b.cue('shield', this.x, 9);
  }
  throw(b: Battle) {
    if (!this.held || !this.target(b) || !b.inLane(this.target(b)) || !this.left || b.status !== 'playing')
      return false;
    this.perfect = this.late;
    this.startX = b.x;
    this.left = 0;
    this.flight = 0.42;
    b.cue('burst', b.x, 0);
    return true;
  }
  step(j: Adventure, b: Battle, dt: number) {
    const boss = this.target(b);
    if (this.flight) {
      this.flight = Math.max(0, this.flight - dt);
      this.x = boss.x + ((this.startX - boss.x) * this.flight) / 0.42;
      if (this.flight) return;
      this.returned = true;
      if (this.opening) {
        if (this.perfect) b.charge = 100;
        b.cue('smash', boss.x, boss.d);
        return;
      }
      b.hit(boss, boss.max * (this.perfect ? 0.18 : 0.08));
      b.cue('smash', boss.x, boss.d);
      j.announce(b, this.perfect ? '★ Reversal · +1 Finesse' : 'Reversal · 8% damage');
      if (this.perfect) j.mend(b, true);
      return;
    }
    if (!j.bond.freeze) this.left = Math.max(0, this.left - dt);
    if (!this.left) {
      if (!this.opening) j.fail(b, false, 'Missed throw');
      return;
    }
    if (this.held) {
      this.x = b.x;
      return;
    }
    const t = this.duration - this.left;
    switch (j.realm) {
      case 0:
        this.x = 2.6 * (Math.floor(t / 1.46) % 2 ? -1 : 1);
        break;
      case 1:
        this.x = 2.6 * Math.cos(1.61 * t);
        break;
      case 2:
        this.x = 2.5 * Math.sin(t * 1.88 + 1);
        break;
      case 3:
        this.x = 2.5 * Math.sin(t * 1.3);
        break;
      case 4:
        this.x = swing(t);
        break;
      case 5:
        this.x = 2.8 * Math.cos(t * 1.14);
        break;
      case 6:
        this.x = [2.7, -2.7, 0][Math.floor(t / 1.6) % 3];
        break;
      case 7:
        this.x = -2.5 * Math.cos(t * 1.34);
        break;
    }
    this.charge = Math.abs(this.x - b.x) < 1.2 ? Math.min(1, this.charge + dt / 0.26) : 0;
    if (this.charge === 1) {
      this.held = true;
      b.cue('chime', this.x, 1);
    }
  }
}
