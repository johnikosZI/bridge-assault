import { maxMages } from './campaign.ts';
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
  bounty: 'off' | 'ready' | 'away' | 'won' | 'lost' = 'off';
  private cover = 0;
  private grace = 0;
  private trap = 0;
  private trapX = 0;
  get away() {
    return this.bounty === 'away';
  }
  get waiting() {
    return this.trap > 0;
  }
  offer(b: Battle) {
    return b.stage >= 4 && b.party >= 18 && b.journey?.prompt?.kind === 'camp';
  }
  send(b: Battle) {
    if (this.bounty !== 'ready' || b.party < 18 || b.stage < 4) return;
    this.bounty = 'away';
    b.party -= 6;
  }
  order(b: Battle) {
    return {
      mage: 'Blink from the mirror lane',
      ranger: 'Trap the path ahead',
      paladin: 'Follow for ½s, then Heal',
    }[b.hero];
  }
  private lane(j: Adventure, time: number) {
    return 2.69 * (j.variant % 2 ? -1 : 1) * Math.cos((2 * Math.PI * time) / this.span);
  }
  target(b: Battle) {
    if (!this.away) return this.x;
    if (b.hero === 'mage') return -this.x;
    if (b.hero === 'ranger')
      return this.waiting ? this.trapX : this.lane(b.journey!, Math.max(0, this.time - 0.48));
    return this.x;
  }
  settle(b: Battle) {
    if (!this.away) return;
    if (!this.caught) {
      this.bounty = 'lost';
      b.losses += 6;
      b.firstLoss ||= 'Moth bounty';
      b.art.lost(6);
      b.journey!.announce(b, 'Moth escaped · −6 allies', 1.55);
    } else {
      this.bounty = 'won';
      b.party = Math.min(b.party + 6, maxMages);
      b.gold += 120;
      b.cue('coin', b.x, 3, '120g', 'gold');
    }
  }
  get late() {
    return this.time > 0 && this.time <= 1.35;
  }
  available(j: Adventure) {
    return (
      !j.pirates.active &&
      !j.breakout.active &&
      !j.breakout.done &&
      j.stage >= 4 &&
      !!j.echo &&
      j.segment === j.route &&
      !j.shortcut &&
      !this.caught &&
      !this.missed
    );
  }
  aimed(b: Battle) {
    // Keep a lit catch valid through a short input delay on the moving marker.
    return this.aligned(b) || (this.away && !this.waiting && this.grace > 0);
  }
  private aligned(b: Battle) {
    if (this.away && (this.waiting || (b.hero === 'paladin' && this.cover < 0.5))) return false;
    return Math.abs(b.x - this.target(b)) < (this.away ? 1.56 : 1.27);
  }
  wake(b: Battle) {
    const j = b.journey!;
    if (this.time || !this.available(j) || j.elapsed > 6.7) return;
    // On a contracted hunt the six scouts carry a spare technique.
    if (this.away) b.art.cool[1] = 0;
    this.time = this.span;
    this.x = (j.variant % 2 ? -1 : 1) * 2.69;
    b.cue('chime', this.x, 8);
  }
  hint(b: Battle) {
    const j = b.journey!;
    if (!this.time) return j.echo === 'souls' ? 'Shades ' + this.shades + '/3' : keysToFlight[j.echo!];
    if (this.waiting) return 'Trap set';
    if (this.away && !this.aimed(b) && !b.art.cool[1]) return this.order(b);
    const skill = techniques[b.hero][1].short;
    if (b.art.cool[1] > this.time) return skill + ' cooling down';
    return (
      (this.late ? '★ ' : '') +
      (this.aimed(b) ? skill + (this.late ? ' now' : ' or wait for ★') : 'Aim + ' + skill)
    );
  }
  step(j: Adventure, dt: number, b: Battle) {
    if (!this.available(j)) return;
    if (!this.time) {
      if (j.elapsed > 6.7) this.missed = true;
      return;
    }
    this.time = Math.max(0, this.time - dt);
    // The thief circles the marching party. Its last escape path turns
    // back towards the rail it came from.
    this.x = this.lane(j, this.time);
    if (this.away && b.hero === 'paladin')
      this.cover = Math.abs(b.x - this.x) < 1.56 ? this.cover + dt : Math.max(0, this.cover - dt * 1.5);
    this.grace = this.away && this.aligned(b) ? 0.125 : Math.max(0, this.grace - dt);
    if (this.waiting) {
      this.trap = Math.max(0, this.trap - dt);
      if (!this.waiting || !this.time) {
        this.capture(b);
        return;
      }
    }
    if (!this.time) this.missed = true;
  }
  catch(b: Battle) {
    const j = b.journey!;
    if (!this.time || !this.available(j) || !this.aimed(b)) return;
    if (this.away && b.hero === 'ranger') {
      this.trapX = this.target(b);
      this.trap = Math.min(0.48, this.time);
      this.perfect = this.late;
      return;
    }
    this.perfect = this.late;
    this.capture(b);
    return b.hero === 'mage' && this.bounty === 'won' ? this.x : undefined;
  }
  private capture(b: Battle) {
    const j = b.journey!;
    this.caught = true;
    this.trap = 0;
    this.settle(b);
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
      this.bounty === 'won'
        ? this.perfect
          ? '★ Bounty · +1 Finesse'
          : 'Bounty · Six returned'
        : this.perfect
          ? '★ Moth · +1 Finesse'
          : j.route === 'vault'
            ? 'Vault key · Shortcut'
            : 'Rescued · Shortcut',
      1.3,
    );
    b.cue('relic', this.x, 8);
  }
}
