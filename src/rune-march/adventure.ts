import { casterWindow, castTime, lateInterrupt } from './combat.ts';
import { clock } from './campaign.ts';
import { GateArts } from './gateArts.ts';
import { DiamondLesson } from './diamondLesson.ts';
import { Vanguard, HeroStar, Reserve } from './vanguard.ts';
import { Signature } from './signature.ts';
import { Reversal } from './reversal.ts';
import { Breakout } from './breakout.ts';
import { Moth } from './moth.ts';
import { Ambush } from './ambush.ts';
import { Fury } from './fury.ts';
import { Counter } from './counters.ts';
import { SkyRaid } from './skyRaid.ts';
import { Skywing } from './skywing.ts';
import { Company } from './company.ts';
import { Eclipse } from './eclipse.ts';
import { Bond } from './bond.ts';
import { Rift } from './rift.ts';
import { Crossing } from './crossing.ts';
import { Rite } from './rites.ts';
import { Raids } from './raids.ts';
import { guardianTurn } from './encounters.ts';
import type { Battle, Unit } from './battle.ts';
import { Itinerary, echoes, pairs, squads, type Role, type Segment } from './expedition.ts';

// One clock and one encounter director for every hero. All timelines use
// simulation time. A choice, guide or pause never spends a second of combat.
export class Adventure extends Itinerary {
  readonly raids = new Raids();
  readonly crossing = new Crossing();
  readonly rift = new Rift();
  readonly bond = new Bond();
  readonly moon = new Eclipse();
  readonly company = new Company();
  readonly sky = new Skywing();
  readonly pirates = new SkyRaid();
  readonly counter = new Counter();
  readonly fury = new Fury();
  readonly reserve = new Reserve();
  deploy(b: Battle) {
    return this.pirates.board(b) || this.vanguard.post(b);
  }
  readonly reversal = new Reversal();
  readonly signature = new Signature(this.realm);
  get special() {
    return this.finale && this.realm !== 4;
  }
  readonly ambush = new Ambush();
  readonly moth = new Moth();
  readonly breakout = new Breakout(this.realm);
  readonly vanguard = new Vanguard();
  readonly heroStar = new HeroStar();
  readonly lesson = new DiamondLesson();
  get visits() {
    return this.stage % 2 === 1;
  }
  get ambushed() {
    return this.ambush.atGate;
  }
  intro = false;
  get enemyCasts() {
    return this.interrupts - this.rift.score;
  }
  // The guardian tests the party on the final crossing. Breaking its seal
  // there earns a breach straight through the remaining defence.
  herald: 'ready' | 'testing' | 'broken' | 'failed' = 'ready';
  get crossingFinal() {
    return this.segment === 'gauntlet' || this.segment === 'siege';
  }
  get previewing() {
    return this.herald === 'testing';
  }
  send(b: Battle) {
    return this.company.send(this, b);
  }
  private exitAt = 0;
  private gilded = false;
  sweep = false;
  get raidBonus() {
    return (
      this.pirates.won ||
      this.breakout.cleared ||
      (this.route === 'vault' ? this.gilded && this.secret : this.rescued >= 6)
    );
  }
  get eclipse() {
    return this.segment === 'ambush' && this.moon.active;
  }
  get wild() {
    return this.echo && this.echo !== pairs.find(([r]) => this.runes.has(r))?.[1] ? this.echo : undefined;
  }
  pursued = false;
  breachRun = false;
  get pursuit() {
    if (this.stage < 4) return '';
    if (this.finale)
      return this.ambush.outcome === 'repelled' && (this.moth.caught || this.breakout.cleared)
        ? 'Guardian trapped'
        : '';
    if (this.stage % 4 === 1) return this.ambush.outcome === 'repelled' ? 'Guardian exposed' : '';
    if (this.stage % 4 === 2) return this.sky.rings === 2 ? 'Skywing dive' : '';
    return this.moth.perfect ? 'Golden path' : '';
  }
  override offer(gold: number) {
    super.offer(gold);
    if (this.pursuit)
      this.prompt!.options.push({
        name: 'Duel now · +80g',
        icon: 'wings',
        text: this.pursuit + '. Skip to the boss without a companion. Win for +200 XP.',
      });
  }
  get shortcut() {
    return this.exitAt > 0;
  }
  get liveFork() {
    return !this.route && this.segment === 'road' && this.forkAt > 0;
  }
  private forkAt = 0;
  get forkProgress() {
    return this.forkAt ? Math.max(0, 1 - (this.elapsedRoad - this.forkAt) / 3.65) : 0;
  }
  private elapsedRoad = 0;
  lockRoute(b: Battle, index: number) {
    if (!this.liveFork || (index !== 0 && index !== 1)) return false;
    this.fork();
    this.pick(b, index);
    this.announce(b, index ? 'Hollow Vault · Gold' : 'Lantern Village · Allies');
    return true;
  }
  precision = 0;
  get required() {
    return [2, 4, 5, 6, 6, 7, 7, 8][Math.floor(this.stage / 4)];
  }
  get feats() {
    return (
      Number(this.fury.cancelled) +
      Number(this.signature.dueling && this.signature.turns > 0) +
      Number(this.company.won) +
      Number(this.ambush.charged) +
      Number(this.herald === 'broken') +
      Number(this.raidBonus) +
      Number(this.sweep) +
      Number(this.enemyCasts >= 3) +
      Number(this.sky.rings === 2) +
      Number(this.sky.breaks === 2) +
      Number(this.reversal.perfect || (this.signature.perfect && !this.signature.opening)) +
      Number(this.moth.perfect || this.breakout.stars > 0) +
      Number(this.vanguard.saves > 0) +
      Number(this.ambush.outcome === 'repelled') +
      this.precision +
      this.caches +
      Number(this.crossing.collected === 3) +
      Number(this.rift.prize)
    );
  }
  get sailing() {
    return (
      !this.eclipse && this.segment === 'ambush' && (this.stage % 4 === 2 || (this.finale && this.realm % 2 === 1))
    );
  }
  get goal() {
    if (this.stage === 0)
      return { name: 'Fly through both rings', met: this.sky.rings === 2 || this.sky.breaks === 2 };
    if (this.stage === 1 && !this.moon.active) return { name: 'Break both locks', met: this.breakout.cleared };
    if (this.stage === 2)
      return this.moon.active
        ? { name: 'Break 3 chains', met: this.moon.cleared === 3 }
        : { name: 'Ride 3 tailwinds', met: this.crossing.collected === 3 };
    const vault = this.route === 'vault';
    if (this.stage % 4 === 1 && this.moon.active) return { name: 'Break two chains', met: this.moon.cleared >= 2 };
    switch (this.stage % 4) {
      case 0:
        return {
          name: vault ? 'Catch the goblin' : 'Open two cages',
          met: vault ? this.secret : this.rescued >= 4,
        };
      case 1:
        return { name: vault ? 'Steal two idols' : 'Light two beacons', met: this.crossing.collected >= 2 };
      case 2:
        return this.moth.bounty !== 'off'
          ? { name: 'Catch the golden moth', met: this.moth.caught }
          : { name: 'Capture the skyship', met: this.pirates.won };
      default:
        return { name: 'Finish with all diamonds', met: this.mistakes === 0 };
    }
  }
  get riding() {
    return this.stage === 0 && this.segment === 'road' && this.sky.flying;
  }
  get room() {
    if (this.breakout.active) return undefined;
    if (this.riding || this.pirates.active) return 'sky';
    if (this.segment === 'rift') return 'rift';
    if (this.eclipse) return 'moon';
    // Let the home realm show through as the moth opens the crossing.
    if (this.segment === this.route && this.moth.caught) return undefined;
    if (this.sailing) return 'sky';
    if (this.segment === 'ambush') return this.route;
    if (this.segment === 'hunt') return 'vault';
    if (this.segment === 'spider' || this.segment === 'vault' || this.segment === 'village') return this.segment;
    return undefined;
  }
  override get title() {
    if (this.pirates.active) return 'Sky raiders';
    if (this.breakout.active)
      return this.special
        ? (this.route === 'village' ? 'Free the knights' : 'Break the vault') + ' · ' + this.breakout.hits + '/2'
        : this.realm === 0
          ? this.route === 'village'
            ? 'Free the captives'
            : 'Open the chests'
          : this.breakout.spec[0];
    if (this.segment === 'rift') return 'Mirrors · ' + this.rift.score + '/3';
    if (this.eclipse) return 'Blood Moon';
    if (this.sailing) return 'Cloud regatta';
    if (this.segment === 'ambush') return this.route === 'vault' ? 'Vault escape' : 'Beacon watch';
    return super.title;
  }
  message = '';
  messageEnd = 0;
  broodmother?: 'escaped' | 'defeated';
  lantern = false;
  caches = 0;
  announce(b: Battle, message: string, seconds = 1.6) {
    this.message = message;
    this.messageEnd = b.time + seconds;
  }

  private beat = 0;
  private next = 0;
  phase = 1;
  readonly gates = new GateArts();
  readonly rite = new Rite(this.realm);
  private surge = 0;
  private spider?: Unit;
  private lastCast = -100;
  private taps = 0;
  get castWindow() {
    return this.stage < 4 ? 3.3 : this.stage < 12 ? 2.6 : 2.18;
  }
  get sealWindow() {
    return this.rite.duration;
  }
  get sealsLeft() {
    return this.rite.left;
  }
  glass = false;
  get limit() {
    if (this.glass) return 1;
    return this.stage < 4 ? 4 : 3;
  }
  private forced = 0;
  cracked = false;
  lastDiamondFromStrike = false;
  private crackAt = '';
  readonly breaks: string[] = [];
  mended = 0;
  restored = false;
  private location(b: Battle) {
    const place = this.ambushed
      ? 'Ambush'
      : b.boss
        ? b.chapter.boss
        : this.segment === 'road'
          ? 'Bridge'
          : this.title;
    return place + ' ' + clock(Math.round(b.time * 10)).split('.')[0];
  }
  mend(b: Battle, late = false) {
    if (this.cracked) {
      this.cracked = false;
      this.crackAt = '';
      this.mended++;
      this.announce(b, '◆ Crack mended', 1.3);
    } else if (late && this.forced > 0 && !this.restored && !this.glass) {
      this.forced--;
      this.breaks.pop();
      this.restored = true;
      this.announce(b, '★ Diamond restored', 1.5);
    } else return;
    b.cue('chime', b.x, 1);
  }
  get diamonds() {
    const remaining = this.limit - this.mistakes;
    return (
      '◆'.repeat(Math.max(0, remaining - Number(this.cracked))) +
      (this.cracked && remaining > 0 ? '◈' : '') +
      '◇'.repeat(this.mistakes)
    );
  }
  // Guard protects allies. Dodging, wards, star powers and parries also
  // protect the expedition diamonds. Give new players one realm to learn.
  strike(b: Battle) {
    if (this.stage < 4) return;
    this.cracked = !this.cracked;
    if (this.cracked) {
      this.crackAt = this.location(b);
      this.announce(b, '◈ Cracked · Perfect dodge to mend', 1.8);
    } else this.fail(b, true);
  }
  interrupts = 0;

  override enter(segment: Segment) {
    super.enter(segment);
    this.exitAt = 0;
    this.beat = 0;
    this.next = segment === 'chase' ? 4.15 : 0;
  }

  pick(b: Battle, index: number) {
    const kind = this.prompt?.kind;
    if (!this.choose(index)) return false;
    if (kind === 'detour' && index === 3) {
      this.pursued = true;
      b.gold += 80;
      this.prepareDuel(b);
      this.announce(b, this.pursuit + ' · +80g');
    }
    if (kind === 'detour' && index === 2) b.art.cool[0] = 0;
    if (kind === 'detour' && !index) {
      if (this.stop === 'trader') {
        b.gold -= 30;
        b.guard += 5;
        b.charge = 100;
      }
      if (this.cursed) b.power += 65;
    }
    if (kind === 'camp') {
      if (this.breakout.planned(this)) this.breakout.begin(this, b);
      else if (this.pirates.planned(this)) this.pirates.begin(this, b);
      else this.moth.send(b);
      b.guard += 2;
      b.art.cool = [0, 0];
      // A fresh formation showcases the combination before the next encounter.
      for (let i = 0; i < 7; i++) {
        const u = b.spawn('imp', (i - 3) * 1.02, 15 + Math.abs(i - 3) * 1.1);
        u.speed = 1.2;
        if (this.echo === 'storm' && this.runes.has('ice')) u.chill = 2;
        if (this.echo === 'venom' && this.runes.has('flame')) u.poison = 2;
      }
      b.art.prime(b);
      this.next = 2.1;
    }
    b.cue('relic', b.x, 0);
    return true;
  }

  // The lane previews the choice. A tap commits early so the player can
  // dodge or line up a gate independently of their destination.
  crossroads(b: Battle) {
    if (this.route || this.prompt || this.segment !== 'road') return;
    this.elapsedRoad = b.time;
    if (!this.forkAt && b.time >= 4.1 && !this.ambushed && !this.sky.flying && !this.sky.egg) this.forkAt = b.time;
    if (this.liveFork && !this.forkProgress) this.lockRoute(b, Number(b.x >= 0));
  }

  private get atBoss() {
    return this.segment === 'boss';
  }
  get sealed() {
    return (
      this.signature.active || this.fury.active || this.sky.dueling || this.reversal.active || this.rite.left > 0
    );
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
    if (role === 'healer' || role === 'summoner' || role === 'commander') u.channel = casterWindow;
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
        warn(-side * 2, 2.13, 1.4, 1.48);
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
        this.meteorAt = b.time + 1.5;
        break;
      case 7:
        if (beat % 2) gap(0);
        else warn(b.x, 1.83);
        break;
    }
  }
  private meteorAt = 0;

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
        // The crossing director schedules pickups, pursuit and lane closures.
        return this.duration;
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
          // Cut a web to stun her, or race the hatchlings and strike at full speed.
          b.mark(0, 1.18, 2.3, 'hex');
        } else b.mark(b.x, 1.9, 1.54, 'hex');
        return 3.3;
      case 'chase':
      case 'gauntlet':
        if (this.segment === 'gauntlet' && this.elapsed > 16) {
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
        return this.segment === 'chase' ? (k === 0 ? 4.7 : 2.95) : 2.85;
      default:
        return 1;
    }
  }

  step(b: Battle, dt: number) {
    this.bond.step(this, b, dt);
    if (this.segment === 'road') {
      // Resolve the last road wave before displaying camp.
      if (b.strikes.length) return 0;
      // A late reinforcement cannot carry a nearly resolved hit through the fork.
      b.units = [];
      b.bolts = [];
      b.art.fields = [];
      if (this.route) this.camp();
      else this.fork();
      return 0;
    }
    if (this.segment === 'boss') {
      if (!this.bond.freeze || this.sealed) this.duel(b, dt);
      return 0;
    }
    const moving =
      ['village', 'vault', 'chase', 'hunt', 'gauntlet'].includes(this.segment) ||
      (this.segment === 'ambush' && !this.eclipse && (this.route === 'vault' || this.sailing));
    this.elapsed += dt;
    if (this.segment === 'chase' && this.elapsed <= dt) b.swarm(6, 24, this.variant % 2 ? 1 : -1);
    if (this.company.deployed) this.company.step(b, dt);
    // A successful sortie opens the road as soon as its defenders retreat.
    // A final chapter with both locks broken no longer needs a second siege.
    if (
      this.segment === 'chase' &&
      !this.company.deployed &&
      !this.exitAt &&
      (this.company.won || this.elapsed >= 17.5) &&
      !b.strikes.length
    ) {
      this.breachRun = this.finale && this.company.won && this.breakout.cleared;
      this.exitAt = this.elapsed + 1.3;
      if (this.breachRun) this.announce(b, 'Gate open · Straight to the duel', 1.2);
    }
    if (this.crossingFinal) {
      if (
        this.herald === 'ready' &&
        this.elapsed >= 5.8 &&
        this.elapsed < 11 &&
        !b.strikes.length &&
        !b.walls.length
      ) {
        this.herald = 'testing';
        this.rite.start(this, b);
        this.announce(b, 'Break through to the boss', 1.33);
      }
      if (this.previewing) {
        const result = this.rite.update(this, b, dt);
        if (result === 'broken') {
          this.herald = 'broken';
          this.exitAt = this.elapsed + 0.87;
          b.cue('chime', b.x, 1);
          this.announce(b, 'Breach · +1 Finesse', 0.85);
        } else if (result === 'failed') {
          this.herald = 'failed';
          this.next = this.elapsed + 0.26;
          this.announce(b, 'Gate closed · Survive the ambush');
        }
      }
    }
    if (this.pirates.active) {
      this.pirates.step(b, dt);
      if (this.pirates.finished) this.exitAt = this.elapsed;
    } else if (this.breakout.active) {
      this.breakout.step(this, b, dt);
      if (this.breakout.done) this.exitAt = this.elapsed + 0.15;
    } else this.moth.step(this, dt, b);
    if (this.moth.missed) this.moth.settle(b);
    if (this.segment === 'rift') this.rift.step(this, b);
    if (this.eclipse) this.moon.step(this, b);
    else if (this.segment === 'ambush') this.crossing.step(this, b, dt);
    if (b.status !== 'playing') return 0;
    // A clean route opens the door as soon as the last threat clears.
    if (!this.exitAt && !this.breakout.active && !this.pirates.active && !this.moth.away) {
      if ((this.segment === 'village' && this.rescued >= 6) || (this.segment === 'vault' && this.secret))
        this.exitAt = this.elapsed + 0.92;
      if (
        this.segment === 'ambush' &&
        (this.eclipse ? this.moon.round === 2 && this.moon.resolved : this.crossing.collected === 3)
      )
        this.exitAt = this.elapsed + (this.route === 'vault' && !this.eclipse && !this.sailing ? 3.48 : 1.15);
    }
    if (this.company.deployed || this.previewing || this.shortcut) this.meteorAt = 0;
    if (this.meteorAt && b.time >= this.meteorAt) {
      this.meteorAt = 0;
      b.mark(b.x, 1.35, 1.15, 'realm');
    }
    if (
      !this.company.deployed &&
      !this.previewing &&
      !(this.crossingFinal && this.herald === 'ready' && this.elapsed >= 5.5 && this.elapsed < 11) &&
      !this.shortcut &&
      !this.breakout.active &&
      !this.pirates.active &&
      this.elapsed >= this.next &&
      this.duration - this.elapsed > (moving ? 4 : 5)
    ) {
      this.next = this.elapsed + this.encounter(b) * (this.segment === this.route && this.stage >= 4 ? 0.8 : 1);
    }
    if (
      !b.walls.length &&
      !this.shortcut &&
      !this.company.deployed &&
      this.duration - this.elapsed <= 2.8 &&
      this.duration - this.elapsed + dt > 2.8 &&
      this.segment !== 'spider' &&
      this.segment !== 'rift' &&
      !b.strikes.length
    ) {
      b.mark(b.x, 1.6, 1.52, 'realm');
      if (!moving) b.swarm(4, 8, 1);
    }
    const roadSpeed = b.speed * (this.segment === 'chase' || this.segment === 'gauntlet' ? 1.5 : 1.18);
    const scroll = moving && !this.previewing ? dt * roadSpeed : 0;
    this.distance += scroll;
    if (
      this.elapsed >= this.duration ||
      (this.shortcut && this.elapsed >= this.exitAt) ||
      (this.segment === 'spider' && !this.target)
    ) {
      // Clear lingering missiles and marks at scene boundaries. No attack can
      // resolve underneath a card or immediately after the player dismisses it.
      if (this.segment === 'spider') {
        this.broodmother = this.target ? 'escaped' : 'defeated';
        this.announce(b, this.target ? 'Broodmother escaped' : 'Broodmother · +90g', 2.25);
      }
      for (const u of b.units) if (u.role === 'web') this.release(b, u);
      b.units = [];
      b.bolts = [];
      b.strikes = [];
      b.relics = [];
      b.art.fields = [];
      b.walls = [];
      b.coins = [];
      this.meteorAt = 0;
      switch (this.segment) {
        case 'village':
        case 'vault':
          if (this.prologue && !this.stage) {
            this.enter('boss');
            break;
          }
          this.enter('ambush');
          this.announce(
            b,
            this.eclipse
              ? 'Lure · Lock · Dodge'
              : this.sailing
                ? 'Ride the slipstream'
                : this.route === 'vault'
                  ? 'Idols close lanes'
                  : 'Catch the lanterns',
            2.4,
          );
          break;
        case 'ambush':
          this.pirates.dock(b);
          this.crossing.drop = undefined;
          if (this.prologue) this.enter('boss');
          else this.offer(b.gold);
          break;
        case 'hunt':
        case 'spider':
          this.enter('chase');
          break;
        case 'rift':
          if (this.rift.score >= 2) {
            this.rift.outcome = 'opened';
            if (this.rift.score === 3) b.charge = 100;
            this.enter('boss');
            this.announce(b, this.rift.prize ? 'Rift · +1 level · +3% power' : 'Rift opened');
          } else {
            this.rift.outcome = 'closed';
            this.enter('chase');
            this.announce(b, 'Rift closed · −1 diamond');
            this.fail(b, false, 'Missed mirrors');
          }
          break;
        case 'chase':
          this.enter(this.finale && !this.breachRun ? this.finaleRoad : 'boss');
          break;
        case 'siege':
        case 'gauntlet':
          this.enter('boss');
          break;
      }
      if (this.atBoss) this.prepareDuel(b);
    }
    return scroll;
  }

  // Let the same motion practised on the road carry through to the duel.
  // A player's first move after each shield breaks lands a single heavy hit.
  private runePhase = 0;
  runeHits = 0;
  canStrike(b: Battle) {
    return (
      !!b.boss &&
      this.segment === 'boss' &&
      !this.sealed &&
      this.runePhase !== this.phase &&
      b.boss.hp > b.boss.max * (this.phase === 1 ? 0.68 : this.phase === 2 ? 0.34 : 0)
    );
  }
  strikeRune(b: Battle) {
    if (!this.echo || !this.canStrike(b) || b.status !== 'playing') return;
    this.runePhase = this.phase;
    this.runeHits++;
    const boss = b.boss!;
    const old = boss.hp;
    const spell = echoes[this.echo];
    // Link the point of origin to the build. A bank shot comes off the
    // wall, meteors fall from behind the boss and lightning spans both rails.
    for (const side of [-1, 1]) {
      const origin = {
        storm: { x: side * 4, d: 8 },
        blast: { x: side * 2.8, d: boss.d + 12 },
        bounce: { x: Math.sign(b.x) * 4, d: boss.d * 0.45 + side },
        venom: { x: boss.x + side * 2.8, d: boss.d - 2 },
        souls: { x: side * 3, d: 1 },
      }[this.echo];
      b.art.spark(boss, spell.color, origin, this.echo === 'storm');
    }
    b.hit(boss, boss.max * 0.12);
    b.cue('smash', boss.x, boss.d);
    this.announce(
      b,
      spell.name + ' · −' + Math.ceil(((old - Math.max(0, boss.hp)) * 100) / boss.max - 1e-6) + '%',
      1.33,
    );
  }
  private prepareDuel(b: Battle) {
    if (!this.glass && this.route === 'village' && this.rescued) {
      this.lantern = true;
      if (!this.rift.outcome) this.announce(b, 'Lantern · one rescue');
    } else if (this.secret && !this.rift.outcome) this.announce(b, 'Stand on gold for 35g');
    if (this.rescued) {
      b.guard += this.rescued;
      b.cue('shield', 0, 0, '+' + this.rescued + ' guard', 'guard');
    }
    b.art.cool = [0, 0];
    b.art.resetMove(b);
  }

  private release(b: Battle, u: Unit) {
    b.party = Math.min(36, b.party + (u.captive ?? 0));
    u.captive = 0;
  }
  defeated(b: Battle, u: Unit) {
    if (u.role === 'cage') {
      b.reward({ kind: 'mages', amount: 2 });
      if (this.segment === 'village') {
        this.rescued += 2;
        if (this.rescued === 6) this.announce(b, 'Village saved · Exit open', 0.9);
      }
    }
    if (u.role === 'web') {
      this.release(b, u);
      if (this.target) {
        this.target.stun = 1.5;
        this.announce(b, 'Web cut · Stunned', 0.95);
      }
    }
    if (u.role === 'rare' && this.segment === 'vault') this.gilded = true;
    if (u.role === 'goblin') {
      this.secret = true;
      this.announce(b, 'Goblin caught · Exit open', 0.9);
    }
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
    if (!boss || this.sky.dueling) return;
    if (this.signature.active) return this.signature.step(this, b, dt);
    if (this.fury.active) return this.fury.step(b, dt);
    if (this.reversal.active) return this.reversal.step(this, b, dt);
    if (this.sealed) {
      const result = this.rite.update(this, b, dt);
      if (result === 'broken') {
        b.counterReady = true;
        b.cue('chime', b.x, 0);
      } else if (result === 'failed') this.fail(b, false, this.rite.spec.name + ' expired');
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
      if (this.phase === 3 && this.sky.hatched && this.stage % 4 === 0) this.sky.returnFlight(b);
      else if (this.phase === 3 && this.special) this.signature.start(b);
      else if (this.phase === 3 && (this.ambush.outcome === 'repelled' || this.breakout.cleared))
        this.reversal.start(b);
      else this.rite.start(this, b);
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
    const seconds = castTime(b, u);
    if (u.boss && this.surge) this.surge = 0;
    else if (u.channel) u.channel = 0;
    else return false;
    this.interrupts++;
    const late = seconds && seconds <= lateInterrupt;
    if (late) {
      this.precision++;
      this.announce(b, '★ Late interrupt · +1 Finesse');
      this.mend(b, true);
    }
    this.bond.onInterrupt(b);
    if (u.boss && this.echo === 'souls') this.strikeRune(b);
    b.art.prime(b);
    if (u !== this.ambush.actor) b.counterReady = true;
    b.cue(
      'chime',
      u.x,
      u.d,
      late ? '★ +1 Finesse' : this.enemyCasts === 3 ? '3 casts · +1 Finesse' : 'Interrupted',
    );
    return true;
  }
  rallied = false;
  canRally(b: Battle) {
    return this.forced === this.limit && !this.glass && !this.rallied && b.party >= 8;
  }
  rally(b: Battle) {
    this.rallied = true;
    this.breaks.pop();
    this.crackAt = '';
    this.forced--;
    this.cracked = false;
    b.party = Math.floor(b.party / 2);
    this.announce(b, 'Last stand · 1 diamond');
    b.cue('shield', b.x, 1);
  }
  fail(b: Battle, strike = false, cause = 'Ruin') {
    if (this.lantern) {
      this.lantern = false;
      this.announce(b, 'Lantern saved a diamond');
      b.cue('shield', b.x, 0);
      return;
    }
    if (this.reserve.defend(b)) return;
    this.lastDiamondFromStrike = strike;
    this.breaks.push(
      strike ? 'Red hits · ' + this.crackAt + ' + ' + this.location(b) : cause + ' · ' + this.location(b),
    );
    this.forced++;
    b.cue('hex', b.x, 2, '−1 ◆', 'diamonds');
    if (this.forced >= this.limit) {
      b.status = 'lost';
      if (!this.canRally(b)) b.cue('lose', b.x, 0);
      return;
    }
    if (!strike) b.hurt(Math.max(3, Math.ceil(b.party * 0.38)), undefined, 'Broken diamond');
    else this.announce(b, 'Late interrupt can restore ◆');
  }
}
