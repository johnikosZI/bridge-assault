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

// Committing a full formation costs firepower immediately. Keep the eight
// in reserve to save one diamond, or cash that insurance in for a flank.
export class Reserve {
  state: 'idle' | 'ready' | 'rescued' | 'flanked' | 'returned' = 'idle';
  size = 0;
  flash = 0;
  percent = 0;
  get ready() {
    return this.state === 'ready';
  }
  available(b: Battle) {
    const j = b.journey;
    if (
      !j ||
      b.stage < 3 ||
      j.glass ||
      b.status !== 'playing' ||
      j.prompt ||
      j.ambushed ||
      j.liveFork ||
      j.sealed ||
      j.lesson.active ||
      j.sky.egg ||
      j.sky.flying ||
      j.pirates.active ||
      j.pirates.canCrew(b) ||
      j.breakout.active ||
      j.company.deployed ||
      j.moth.time ||
      j.eclipse ||
      j.segment === 'rift' ||
      j.channel ||
      j.vanguard.deployed ||
      b.strikes.length
    )
      return false;
    if (this.ready) {
      if (!b.boss || !b.boss.hp) return false;
      const floor = j.phase === 1 ? 0.68 : j.phase === 2 ? 0.34 : 0;
      return b.boss.hp / b.boss.max - floor >= 0.096 || j.phase === 3;
    }
    return this.state === 'idle' && b.party >= 32;
  }
  deploy(b: Battle) {
    if (!this.available(b)) return false;
    if (this.ready) {
      const boss = b.boss!;
      this.state = 'flanked';
      this.flash = 0.96;
      this.percent = b.art.alt.has('head') ? 23 : 16;
      b.cue('swarm', boss.x, boss.d);
      for (const x of [-3.6, 3.6]) b.art.spark(boss, 0xffd54f, { x, d: 3 });
      const hp = boss.hp;
      b.hit(boss, (boss.max * this.percent) / 100);
      this.percent = Math.round((100 * (hp - boss.hp)) / boss.max);
      b.journey!.announce(b, 'Flank · −' + this.percent + '%');
    } else {
      this.state = 'ready';
      this.size = b.art.alt.has('head') ? 4 : 8;
      b.party -= this.size;
      b.cue('shield', b.x, 1);
      b.journey!.announce(b, 'Rescue armed · Or flank boss', 1.9);
    }
    return true;
  }
  defend(b: Battle) {
    if (!this.ready) return false;
    this.state = 'rescued';
    this.flash = 0.85;
    b.cue('shield', b.x, 0);
    b.journey!.announce(b, 'Reserve saved a diamond');
    return true;
  }
  returnHome(b: Battle) {
    if (!this.ready || b.status !== 'won') return;
    this.state = 'returned';
    b.party = Math.min(maxMages, b.party + this.size);
  }
}
