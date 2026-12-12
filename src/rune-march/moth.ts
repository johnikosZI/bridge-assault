import type { Adventure } from './adventure.ts';
import type { Battle } from './battle.ts';
import { techniques, type Echo } from './expedition.ts';

// The path to the courier is an actual movement-triggered echo, never a
// passive proc, a camp demonstration, a dodge or an interrupt.
export const keysToFlight: Record<Echo, string> = {
  storm: 'Touch both rails',
  venom: 'Stand still for 1.5s',
  bounce: 'Fire from a rail',
  blast: 'Fire 3 volleys at centre',
  souls: 'Raise three shades',
};
export class Moth {
  x = 0;
  time = 0;
  shades = 0;
  caught = false;
  perfect = false;
  missed = false;
  readonly span = 4.8;
  get late() {
    return this.time > 0 && this.time <= 1.35;
  }
  available(j: Adventure) {
    return j.stage >= 4 && !!j.echo && j.segment === j.route && !j.shortcut && !this.caught && !this.missed;
  }
  aimed(b: Battle) {
    return Math.abs(b.x - this.x) < 1.27;
  }
  wake(b: Battle) {
    const j = b.journey!;
    if (this.time || !this.available(j) || j.elapsed > 6.7) return;
    this.time = this.span;
    this.x = (j.variant % 2 ? -1 : 1) * 2.69;
    b.cue('chime', this.x, 8);
  }
  hint(b: Battle) {
    const j = b.journey!;
    if (!this.time) return j.echo === 'souls' ? 'Shades ' + this.shades + '/3' : keysToFlight[j.echo!];
    const skill = techniques[b.hero][1].short;
    if (b.art.cool[1] > this.time) return skill + ' cooling down';
    return (
      (this.late ? '★ ' : '') +
      (this.aimed(b) ? skill + (this.late ? ' now' : ' or wait for ★') : 'Aim + ' + skill)
    );
  }
  step(j: Adventure, dt: number) {
    if (!this.available(j)) return;
    if (!this.time) {
      if (j.elapsed > 6.7) this.missed = true;
      return;
    }
    this.time = Math.max(0, this.time - dt);
    // The thief circles the marching party. Its last escape path turns
    // back towards the rail it came from.
    const a = (this.span - this.time) / this.span;
    const turn = j.variant % 2 ? -1 : 1;
    this.x = 2.69 * turn * Math.cos(a * 2 * Math.PI);
    if (!this.time) this.missed = true;
  }
  catch(b: Battle) {
    const j = b.journey!;
    if (!this.time || !this.available(j) || !this.aimed(b)) return;
    this.caught = true;
    this.perfect = this.late;
    this.time = 0;
    if (j.route === 'vault') {
      j.secret = true;
      b.gold += 60;
      b.cue('coin', this.x, 8, '60g', 'gold');
    } else {
      // The courier carries the master key. Do not award the same cage twice.
      for (const u of b.units) if (u.role === 'cage') u.hp = 0;
      if (j.rescued < 6) b.reward({ kind: 'mages', amount: 6 - j.rescued });
      j.rescued = 6;
    }
    if (this.perfect) {
      b.gold += 60;
      b.cue('coin', b.x, 1, '60g', 'gold');
    }
    j.announce(
      b,
      this.perfect ? '★ Moth · +1 Finesse' : j.route === 'vault' ? 'Vault key · Shortcut' : 'Rescued · Shortcut',
      1.3,
    );
    b.cue('relic', this.x, 8);
  }
}
