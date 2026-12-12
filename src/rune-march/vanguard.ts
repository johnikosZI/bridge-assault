import type { Battle, Strike, Unit } from './battle.ts';
import { maxMages } from './campaign.ts';

// One order follows one telegraph, even in an overlapping attack.
// Settling the order also covers a wave cancelled by a freeze or scene change.
export class Vanguard {
  line?: Strike;
  x = 0;
  private next = 0;
  saves = 0;
  spent = 0;
  get deployed() {
    return !!this.line;
  }
  available(b: Battle) {
    const j = b.journey;
    return !!(
      j &&
      b.stage >= 2 &&
      !j.lesson.active &&
      !b.starTime &&
      !b.ward &&
      !b.art.parry &&
      !b.art.shieldReady(b) &&
      !j.prompt &&
      !this.line &&
      b.status === 'playing' &&
      b.party >= 12 &&
      b.time >= this.next &&
      !j.company.deployed &&
      !j.liveFork &&
      !j.ambushed &&
      !j.sky.flying
    );
  }
  getTarget(b: Battle) {
    if (!this.available(b)) return;
    return b.strikes.find((s) => !(s.delay && s.delay > 0) && s.time > 0.18 && Math.abs(b.x - s.x) < s.width);
  }
  post(b: Battle) {
    const s = this.getTarget(b);
    if (!s) return false;
    this.line = s;
    this.x = s.x;
    b.party -= 6;
    this.next = b.time + 10;
    b.cue('shield', s.x, 2);
    return true;
  }
  settle(b: Battle, hit?: Strike) {
    if (!this.line) return false;
    if (!hit && b.strikes.includes(this.line) && b.status === 'playing') return false;
    if (hit && hit !== this.line) return false;
    this.line = undefined;
    if (b.status === 'lost' && b.party === 0) return true;
    if (!hit || Math.abs(b.x - hit.x) >= hit.width || b.starTime || b.ward || b.art.parry) {
      b.party = Math.min(maxMages, b.party + 6);
      if (hit) {
        this.saves++;
        b.counterReady = true;
        b.addCharge(30);
        b.journey!.announce(b, 'Flank · +30 charge');
      }
    } else {
      this.spent += 6;
      b.losses += 6;
      b.firstLoss ||= 'Held the line';
      b.art.lost(6);
      b.cue('shield', this.x, 1, 'Blocked · −6');
      b.ward = 0.6;
    }
    return true;
  }
}

// Spells are still useful on the road. Inside the guardian arena their
// strongest attack depends on the hero and the moment the player casts.
export class HeroStar {
  pierce = 0;
  reflected = false;
  pinned?: Unit;
  get pin() {
    return !!this.pinned;
  }
  get armed() {
    return this.pierce > 0;
  }
  label(b: Battle) {
    if (!b.boss || !b.awakened) return '';
    const j = b.journey!;
    if (b.hero === 'mage') return j.rite.left ? 'Shatter' : '';
    if (b.hero === 'paladin')
      return b.strikes.some((s) => !(s.delay && s.delay > 0) && Math.abs(s.x - b.x) < s.width) ? 'Reflect' : '';
    return b.inLane(b.boss) ? 'Pin' : '';
  }
  cast(b: Battle) {
    this.reflected = false;
    if (!b.boss || !b.awakened) return;
    if (b.hero === 'ranger' && b.inLane(b.boss)) {
      this.pinned = b.boss;
      b.journey!.announce(b, 'Pinned · Volley', 1.1);
      b.cue('chill', b.boss.x, b.boss.d);
    }
    if (b.hero === 'mage' && b.journey!.rite.left) {
      // The aligned seal becomes a comet. Finish the pattern to land it.
      const seal = b.units.find((u) => u.role === 'anchor' && !u.veil && u.hp > 0 && b.inLane(u));
      if (seal) {
        this.pierce = 0.12;
        b.hit(seal, seal.max * 6);
        b.journey!.announce(b, 'Comet stored');
      }
    }
  }
  reflect(b: Battle) {
    if (!b.boss || !b.awakened || b.hero !== 'paladin' || !b.starTime || this.reflected) return;
    this.reflected = true;
    this.pierce = 0.16;
    b.cue('shield', b.x, 1);
    b.journey!.announce(b, 'Reflected · Holy fire');
  }
  step(b: Battle) {
    if (!b.starTime) this.pinned = undefined;
    if (!this.pierce || !b.boss || b.journey?.sealed || !b.boss.hp) return;
    const target = b.boss;
    b.art.spark(target, b.hero === 'mage' ? 0x65fbff : 0xffbf43, { x: b.x, d: 0 });
    b.hit(target, target.max * this.pierce);
    b.cue('smash', target.x, target.d);
    this.pierce = 0;
  }
}
