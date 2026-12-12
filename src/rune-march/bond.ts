import type { Battle } from './battle.ts';
import type { Adventure } from './adventure.ts';
import { hostile } from './combat.ts';

export const familiars = {
  phoenix: {
    name: 'Phoenix',
    icon: 'wings',
    text: 'Interrupt to burn the pack and strike the boss for 5% health.',
  },
  hart: {
    name: 'Moonhart',
    icon: 'leaf',
    text: 'Your second technique freezes time for 2s. Incoming strikes shatter and ready a counter.',
  },
};

// A moving choice on the long road. The player can keep steering and casting.
export class Bond {
  ally?: keyof typeof familiars;
  flare = 0;
  activations = 0;
  shattered = 0;
  get ready() {
    return this.ally === 'hart' && !this.freeze;
  }
  freeze = 0;
  get companion() {
    return this.ally && familiars[this.ally];
  }
  approach(j: Adventure) {
    return j.segment === 'chase' && !this.ally ? Math.max(0, 1 - j.elapsed / 3.75) : 0;
  }
  step(j: Adventure, b: Battle, dt: number) {
    this.flare = Math.max(0, this.flare - dt);
    if (this.freeze > 0) {
      this.freeze = Math.max(0, this.freeze - dt);
      if (!this.freeze && b.strikes.length && b.boss) {
        this.shattered += b.strikes.length;
        for (const s of b.strikes) b.cue('chill', s.x, 3);
        b.strikes = [];
        b.counterReady = true;
        j.announce(b, 'Ice shattered · Counter');
      }
    }
    if (this.ally || j.segment !== 'chase' || this.approach(j) > 0) return;
    this.ally = b.x < 0 ? 'phoenix' : 'hart';
    this.flare = 0.88;
    b.cue('relic', b.x, 0);
    // The companion lands beside the hero. Leave the lane clear for the first dodge.
  }
  onInterrupt(b: Battle) {
    if (this.ally !== 'phoenix') return;
    this.flare = 0.88;
    this.activations++;
    b.cue('burst', b.x, 10);
    for (const u of b.units.slice()) if (hostile(u)) b.hit(u, u.max * (u.boss ? 0.05 : 0.7), false, true);
  }
  onSecond(b: Battle) {
    if (this.ally !== 'hart' || !b.boss) return;
    this.freeze = 2;
    this.activations++;
    this.flare = 0.88;
    b.cue('chill', b.x, 10);
    b.journey?.announce(b, 'Time frozen');
  }
}
