import { hostile } from './combat.ts';
import type { Battle } from './battle.ts';

export const counters = {
  mage: ['Afterimage', 'Blink out of red in the last second. Your double rains lightning on the next wave.'],
  ranger: ['Shatter', 'Trap a pack, then Blast the glowing ice to shatter the whole formation.'],
  paladin: ['Retribution', 'Take a red hit just after Heal. The parry sends a holy shockwave back up the road.'],
} as const;

// Counters depend on an actual threat. Ordinary evasions, missed traps,
// arena props, protected hits and shots into a seal never start a chain.
export class Counter {
  count = 0;
  kills = 0;
  life = 0;
  x = 0;
  d = 0;
  private tick = 0;
  private struck = false;
  private room = '';
  private get duration() {
    return 2.4;
  }
  get progress() {
    return 1 - this.life / this.duration;
  }
  ready(b: Battle) {
    const j = b.journey!;
    if (
      this.life ||
      j.company.fighting ||
      j.ambushed ||
      j.riding ||
      j.sky.egg ||
      j.pirates.active ||
      j.breakout.active ||
      j.reversal.active ||
      j.lesson.active ||
      j.sealed ||
      j.moth.time ||
      j.segment === 'rift'
    )
      return false;
    if (b.hero === 'ranger') return !b.art.cool[0] && !!this.trap(b);
    if (b.hero === 'paladin') return b.art.canParry(b);
    return (
      !b.art.cool[1] &&
      !b.starTime &&
      !b.ward &&
      b.strikes.some(
        (s) => !(s.delay && s.delay > 0) && s.time <= 1 && Math.abs(s.x - b.x) < s.width && s !== j.vanguard.line,
      )
    );
  }
  trap(b: Battle) {
    return b.art.fields.find((f) => f.type === 'trap' && f.armed && f.life > 0 && Math.abs(b.x - f.x) < 1.52);
  }
  start(b: Battle, x: number, d: number) {
    this.life = this.duration;
    this.tick = 0;
    this.count++;
    this.x = x;
    this.d = d;
    this.struck = false;
    this.room = b.journey!.segment;
    b.cue(b.hero === 'mage' ? 'chain' : b.hero === 'ranger' ? 'chill' : 'smash', x, d);
    b.journey!.announce(b, counters[b.hero][0], 1.1);
    b.art.prime(b);
    if (b.art.alt.has('hands')) b.charge = 100;
    else b.addCharge(25);
  }
  step(b: Battle, dt: number) {
    if (!this.life) return;
    if (this.room !== b.journey?.segment) {
      this.life = 0;
      return;
    }
    this.life = Math.max(0, this.life - dt);
    this.tick -= dt;
    if (this.tick > 0) return;
    this.tick = 0.12;
    const mage = b.hero === 'mage',
      ice = b.hero === 'ranger';
    const p = this.progress;
    let chain = { x: this.x, d: this.d };
    const before = b.kills;
    // Strike once per guardian, including at the 68/34 percent damage stops.
    for (const u of b.units.slice().sort((a, c) => a.d - c.d)) {
      if (!hostile(u) || u.veil || u.role === 'goblin' || u.role === 'rare') continue;
      const boss = u.boss || u.role === 'spider';
      if (boss && (this.struck || b.journey?.sealed)) continue;
      if (ice ? Math.hypot(this.x - u.x, (this.d - u.d) * 0.44) > p * 17 + 1 : !mage && u.d > p * 38 + 2) continue;
      if (boss) this.struck = true;
      b.art.spark(u, mage ? 0x977fff : ice ? 0x76ffff : 0xffda42, chain, mage);
      chain = u;
      b.hit(u, u.max * (boss ? 0.11 : 1.6), ice, true);
      if (mage || b.status !== 'playing') break;
    }
    this.kills += b.kills - before;
  }
}
