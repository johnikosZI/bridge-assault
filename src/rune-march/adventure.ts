import { Raids } from './raids.ts';
import { guardianTurn } from './encounters.ts';
import type { Battle, Unit } from './battle.ts';
import { Itinerary, squads, type Role, type Segment } from './expedition.ts';

// One clock and one encounter director for every hero. All timelines use
// simulation time. A choice, guide or pause never spends a second of combat.
export class Adventure extends Itinerary {
  readonly raids = new Raids();
  private beat = 0;
  private next = 0;
  phase = 1;
  private sealTime = 0;
  private surge = 0;
  private spider?: Unit;
  private lastCast = -100;
  private taps = 0;
  get castWindow() {
    return this.stage < 4 ? 3.3 : this.stage < 12 ? 2.6 : 2.18;
  }
  readonly sealWindow = 6.25;
  get sealsLeft() {
    return this.sealTime;
  }
  get limit() {
    return this.stage < 4 ? 4 : 3;
  }
  private forced = 0;
  interrupts = 0;

  override enter(segment: Segment) {
    super.enter(segment);
    this.beat = 0;
    this.next = 0;
  }

  pick(b: Battle, index: number) {
    const kind = this.prompt?.kind;
    if (!this.choose(index, b.gold)) return false;
    if (kind === 'detour' && !index) {
      if (this.stop === 'trader') {
        b.gold -= 30;
        b.guard += 5;
        b.charge = 100;
      }
      if (this.cursed) b.power += 65;
    }
    if (kind === 'camp') {
      b.guard += 2;
      b.art.cool = [0, 0];
    }
    b.cue('relic', b.x, 0);
    return true;
  }

  private get atBoss() {
    return this.segment === 'boss';
  }
  get sealed() {
    return this.sealTime > 0;
  }
  get channel() {
    return this.surge;
  }
  get mistakes() {
    return this.forced;
  }
  get target() {
    return this.segment === 'spider' && this.spider && this.spider.hp > 0 ? this.spider : undefined;
  }

  // Calibrated by chapter, independent of the player's purchased ranks.
  spawn(b: Battle, role: Role, x: number, d: number, speed = 0) {
    const u = b.spawn('brute', x, d);
    u.role = role;
    u.speed = speed;
    const strength =
      role === 'spider'
        ? 32
        : role === 'anchor'
          ? 1.1
          : role === 'egg' || role === 'web' || role === 'cage'
            ? 0.55
            : role === 'goblin' || role === 'rare'
              ? 1.65
              : role === 'shield' || role === 'commander'
                ? 1.25
                : 0.85;
    u.hp = u.max = (26 + this.stage * 11 + this.stage * this.stage * 1.14) * strength;
    if (role === 'healer' || role === 'summoner' || role === 'commander') u.channel = 2.5;
    return u;
  }

  private formation(b: Battle, side: number, moving: boolean, role: Role) {
    const leader = this.spawn(b, role, side * 2.16, moving ? 25 : 17, moving ? 0.25 : 2.48);
    const count = 3 + Number(this.stage >= 8) + Number(this.stage >= 20);
    const pack = { remaining: count + 1 };
    leader.pack = pack;
    for (let i = 0; i < count; i++) {
      const escort = b.spawn(
        i === 1 ? 'brute' : 'imp',
        side * (2.24 - (5.18 * i) / (count - 1)),
        leader.d + 2 + (i % 2),
      );
      escort.pack = pack;
      escort.speed = moving ? 0.55 : 3.42;
    }
  }

  // Reuse the local telegraphs with a different rhythm and escape route in each kingdom.
  private chase(b: Battle, beat: number, side: number) {
    const warn = (x: number, w: number, time = 1.48, delay = 0) => b.mark(x, w, time, 'realm', delay);
    const gap = (open: number) => {
      for (const lane of [-2.8, 0, 2.8]) if (lane !== open) warn(lane, 1.44);
    };
    switch (this.realm) {
      case 0:
        gap(beat % 2 === 0 ? 0 : side * 2.8);
        break;
      case 1:
        gap([0, 2.8, 0, -2.8][beat % 4]);
        break;
      case 2:
        warn(side * 2, 2.13);
        warn(-side * 2, 2.13, 1.18, 1.48);
        break;
      case 3:
        warn(b.x, 1.79);
        b.swarm(3, 23, side);
        break;
      case 4:
        b.mark(side * 2.4, 1.9, 1.37, 'wheel');
        b.mark(0, 1.46, 1.07, 'wheel', 1.37);
        break;
      case 5:
        gap(b.x < 0 ? 2.8 : -2.8);
        break;
      case 6:
        warn(b.x, 1.55);
        this.echo = b.time + 1.5;
        break;
      case 7:
        if (beat % 2) gap(0);
        else warn(b.x, 1.83);
        break;
    }
  }
  private echo = 0;

  private encounter(b: Battle) {
    const k = this.beat++;
    const side = (this.variant + k) % 2 ? 1 : -1;
    const role = squads[(k + this.variant + this.stage) % squads.length];
    switch (this.segment) {
      case 'village':
        if (k % 2 === 0) {
          this.spawn(b, 'cage', side * (k === 2 ? -2.6 : 2.6), 24);
          b.swarm(4, 22, -side);
        } else this.formation(b, side, true, k === 1 ? 'healer' : 'commander');
        return 4.25;
      case 'vault':
        if (k === 1 || k === 3) {
          this.spawn(b, k === 3 ? 'goblin' : 'rare', -side * 2.6, 27);
          b.mark(side * 2.15, 1.88, 1.7, 'hex');
        } else {
          this.formation(b, side, true, k === 2 ? 'assassin' : 'mimic');
          if (k === 0) b.spawn('chest', -side * 2.6, 25);
        }
        return 4.25;
      case 'siege':
        if (k % 4 === 0) {
          for (const s of [-1, 1]) this.spawn(b, 'summoner', s * 2.64, 20, 2.45);
          this.spawn(b, 'shield', 0, 16, 2.75);
        } else if (k % 4 === 2) {
          this.spawn(b, 'commander', 0, 19, 2.42);
          b.swarm(6 + Math.floor(this.stage / 6), 13, side);
          b.mark(b.x, 1.5, 1.65, 'hex');
        } else {
          this.formation(b, side, false, role);
          this.chase(b, k, side);
        }
        return 3.35;
      case 'ambush':
        this.formation(b, side, false, k === 0 ? 'summoner' : role);
        if (k % 2 === 1) b.mark(b.x, 1.47, 1.64, 'hex');
        else if (this.stage >= 3) {
          const gap = k % 4 === 0 ? 0 : side * 2.8;
          for (const x of [-2.8, 0, 2.8]) if (x !== gap) b.mark(x, 1.41, 1.54, 'realm');
        }
        if (k % 3 === 2) {
          for (let i = 0; i < 3; i++) {
            const flanker = b.spawn('bat', -side * 3, 11 + i * 2.3);
            flanker.speed = 3.65;
            flanker.flank = side;
          }
        }
        return 3.32;
      case 'hunt':
        this.spawn(b, 'rare', side * 2.55, 23);
        if (k % 2) this.formation(b, -side, true, 'shield');
        return 3.7;
      case 'spider':
        if (!this.spider) this.spider = this.spawn(b, 'spider', 0, 14);
        if (k % 2 === 0) {
          const web = this.spawn(b, 'web', side * 2.7, 9);
          web.captive = Math.min(3, b.party - 1);
          b.party -= web.captive;
          this.spawn(b, 'egg', -side * 2.7, 9.6);
        } else b.mark(b.x, 1.9, 1.54, 'hex');
        return 3.3;
      case 'chase':
      case 'gauntlet':
        if (this.segment === 'gauntlet' && this.elapsed > 43) {
          const plan = guardianTurn(this.realm, k, 1, b.x);
          for (const m of plan.hits) b.mark(m.x, m.width, m.life, m.type, m.delay);
          if (plan.swarm) b.swarm(plan.swarm, 26, side);
          if (plan.ward || !plan.hits.length) this.spawn(b, 'cage', side * 2.5, 25);
          return Math.max(3.1, plan.duration + 0.25);
        }
        if (this.segment === 'gauntlet' && k % 3 === 1) {
          const x = 2.56 * side;
          b.walls.push({ x, d: 25 });
          for (let i = 1; i <= 3; i++) b.coins.push({ x, d: 25 - i * 2 });
          b.cue('wall', x, 25);
          return 4.25;
        }
        this.chase(b, k, side);
        if (k % 3 === 0) b.swarm(4 + Math.floor(this.stage / 10), 25, -side);
        else if (k % 3 === 1) {
          // A commander would mark the gap just as the next sweep arrives.
          this.spawn(b, role === 'commander' ? 'shield' : role, side * 2.3, 26);
          b.spawn('imp', -side * 2.3, 23);
          b.spawn('imp', 0, 25);
        } else {
          const x = this.realm === 1 ? [0, 2.8, 0, -2.8][k % 4] : side * 2.6;
          b.relics.push({ x, d: 16 });
        }
        return this.segment === 'chase' ? 2.95 : 2.85;
      default:
        return 1;
    }
  }

  step(b: Battle, dt: number) {
    if (this.segment === 'road') {
      // Resolve the last road wave before displaying the first choice.
      if (b.strikes.length) return 0;
      // A late reinforcement cannot carry a nearly resolved hit through the fork.
      b.units = [];
      b.bolts = [];
      b.art.fields = [];
      this.fork();
      return 0;
    }
    if (this.segment === 'boss') {
      this.duel(b, dt);
      return 0;
    }
    const moving = ['village', 'vault', 'chase', 'hunt', 'gauntlet'].includes(this.segment);
    this.elapsed += dt;
    if (this.echo && b.time >= this.echo) {
      this.echo = 0;
      b.mark(b.x, 1.35, 1.15, 'realm');
    }
    if (this.elapsed >= this.next && this.duration - this.elapsed > (moving ? 4 : 5)) {
      this.next = this.elapsed + this.encounter(b);
    }
    if (
      !b.walls.length &&
      this.duration - this.elapsed <= 2.8 &&
      this.duration - this.elapsed + dt > 2.8 &&
      this.segment !== 'spider' &&
      !b.strikes.length
    ) {
      b.mark(b.x, 1.6, 1.52, 'realm');
      if (!moving) b.swarm(4, 8, 1);
    }
    const roadSpeed = b.speed * (this.segment === 'chase' || this.segment === 'gauntlet' ? 1.5 : 1.18);
    const scroll = moving ? dt * roadSpeed : 0;
    this.distance += scroll;
    if (this.elapsed >= this.duration || (this.segment === 'spider' && !this.target)) {
      // Clear lingering missiles and marks at scene boundaries. No attack can
      // resolve underneath a card or immediately after the player dismisses it.
      for (const u of b.units) if (u.role === 'web') this.release(b, u);
      b.units = [];
      b.bolts = [];
      b.strikes = [];
      b.relics = [];
      b.art.fields = [];
      b.walls = [];
      b.coins = [];
      this.echo = 0;
      switch (this.segment) {
        case 'village':
        case 'vault':
          this.enter('ambush');
          break;
        case 'ambush':
          this.camp();
          break;
        case 'hunt':
        case 'spider':
          this.enter('chase');
          break;
        case 'chase':
          this.enter(this.finale ? 'siege' : 'boss');
          break;
        case 'siege':
          this.enter('gauntlet');
          break;
        case 'gauntlet':
          this.enter('boss');
          break;
      }
      if (this.atBoss) {
        if (this.rescued) {
          b.guard += this.rescued;
          b.cue('shield', 0, 0, '+' + this.rescued + ' guard', 'guard');
        }
        b.art.cool = [0, 0];
      }
    }
    return scroll;
  }

  private release(b: Battle, u: Unit) {
    b.party = Math.min(36, b.party + (u.captive ?? 0));
    u.captive = 0;
  }
  defeated(b: Battle, u: Unit) {
    if (u.role === 'cage') {
      b.reward({ kind: 'mages', amount: 2 });
      this.rescued += 2;
    }
    if (u.role === 'web') this.release(b, u);
    if (u.role === 'goblin') this.secret = true;
    const gold = u.role === 'rare' ? 25 : u.role === 'goblin' ? 60 : u.role === 'spider' ? 90 : 0;
    if (gold) {
      b.gold += gold;
      b.cue('coin', u.x, u.d, gold + 'g', 'gold');
    }
  }

  updateRole(b: Battle, u: Unit, dt: number) {
    if (u.flank) {
      // Flankers cut across the bridge from alternating rails.
      u.x = Math.max(-3.55, Math.min(3.55, u.origin + u.flank * u.age * 1.82));
    }
    if (u.role === 'assassin') {
      u.hidden = u.age > 0.55 && u.age < 1.84;
      if (u.age >= 1.84 && !u.revealed) {
        u.revealed = true;
        u.x = b.x;
        u.speed += 3.45;
        b.cue('thief', u.x, u.d);
      }
    }
    if (u.role === 'mimic' && u.age >= 1.7 && !u.revealed) {
      u.revealed = true;
      u.speed += 3.75;
      b.cue('thief', u.x, u.d);
    }
    if (u.role === 'goblin' || u.role === 'rare' || u.role === 'spider')
      u.x = 2.54 * Math.sin(u.age * (u.role === 'spider' ? 0.73 : 1.3) + Math.sign(u.origin) * 1.5);
    if (u.channel && (u.channel -= dt) <= 0) {
      if (u.role === 'healer')
        for (const v of b.units) {
          if (v.hp > 0 && Math.abs(v.d - u.d) < 10) v.hp = Math.min(v.max, v.hp + v.max * 0.6);
        }
      if (u.role === 'summoner')
        for (const dx of [-1.25, 0, 1.25]) b.spawn('bat', Math.max(-3, Math.min(3, u.x + dx)), u.d + 4);
      if (u.role === 'commander') {
        u.rally = true;
        b.mark(b.x, 1.5, 1.5, 'hex');
      }
      b.cue('chain', u.x, u.d);
      u.channel = 0;
    }
    if (u.age > 5 && (u.role === 'web' || u.role === 'egg')) {
      if (u.role === 'egg') b.swarm(6, 13, 1);
      else {
        b.losses += u.captive ?? 0;
        b.cue('thief', u.x, u.d);
      }
      u.hp = 0;
    }
  }

  private duel(b: Battle, dt: number) {
    const boss = b.boss;
    if (!boss) return;
    if (this.sealed) {
      const seals = b.units.filter((u) => u.role === 'anchor' && u.hp > 0);
      this.sealTime = Math.max(0, this.sealTime - dt);
      if (!seals.length) {
        this.sealTime = 0;
        b.counterReady = true;
        b.cue('chime', b.x, 0);
      } else if (!this.sealed) {
        for (const s of seals) s.hp = 0;
        this.fail(b);
      }
      return;
    }
    if (this.surge > 0) {
      this.surge = Math.max(0, this.surge - dt);
      if (!this.surge) this.fail(b);
      return;
    }
    if (b.strikes.length) return;
    if (this.phase < 3 && boss.hp <= boss.max * (this.phase === 1 ? 0.68 : 0.34)) {
      this.phase++;
      this.sealTime = this.sealWindow;
      for (const s of [-1, 1]) this.spawn(b, 'anchor', s * 2.64, 9);
      b.cue('shield', 0, 9);
    }
  }
  // The first action cancels a channel only with a target in the aim lane.
  startChannel(b: Battle) {
    if (++this.taps % 2 !== 0 || b.time - this.lastCast < 8) return false;
    this.lastCast = b.time;
    this.surge = this.castWindow;
    b.cue('warning', b.x, 0);
    return true;
  }
  interrupt(b: Battle, u: Unit) {
    if (u.boss && this.surge) this.surge = 0;
    else if (u.channel) u.channel = 0;
    else return false;
    this.interrupts++;
    b.counterReady = true;
    b.cue('chime', u.x, u.d, 'Interrupted');
    return true;
  }
  private fail(b: Battle) {
    this.forced++;
    if (this.forced >= this.limit) {
      b.status = 'lost';
      b.cue('lose', b.x, 0);
      return;
    }
    b.hurt(Math.max(3, Math.ceil(b.party * 0.38)));
    b.cue('hex', b.x, 0);
  }
}
