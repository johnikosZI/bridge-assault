import type { Battle } from './battle.ts';
import type { Adventure } from './adventure.ts';

// A heist and a defence share one beat. Fetch a prize or block a torch,
// then suffer (or exploit) the resulting change to the formation.
export class Crossing {
  drop?: { x: number; d: number; vault: boolean };
  readonly catchWidth = 1.16;
  aligned(x: number) {
    return !!this.drop && Math.abs(x - this.drop.x) < this.catchWidth;
  }
  hint(x: number) {
    if (!this.drop) return '';
    const item = this.drop.vault ? 'idol' : 'lantern';
    if (this.aligned(x))
      return this.drop.vault
        ? 'Stay for idol · +' + 10 * (this.collected + 1) + 'g'
        : 'Stay for lantern · +1 guard';
    return 'Move ' + (x < this.drop.x ? 'right' : 'left') + ' for the ' + item;
  }
  collected = 0;
  lift = 0;
  wind(j: Adventure, ahead = 0) {
    return 2.65 * Math.sin(j.elapsed * 1.15 + j.variant + ahead * 0.136);
  }
  private fly(j: Adventure, b: Battle, dt: number) {
    if (this.collected < 3 && Math.abs(b.x - this.wind(j)) < 1.26) {
      this.lift += dt * (j.pirates.crew === 'away' ? 1.75 : 1);
      if (this.lift >= 3) {
        this.lift = 0;
        this.collected++;
        b.art.prime(b);
        b.charge = Math.min(100, b.charge + 24);
        b.cue('relic', b.x, 1);
        j.announce(b, 'Tailwind · ' + this.collected + '/3');
        b.power += 8;
      }
    }
    if (j.elapsed >= this.next && j.elapsed < 20) {
      const lane = this.wind(j, 12);
      this.next = j.elapsed + 3.7;
      if (this.turn++ % 2 === 0) {
        j.spawn(b, 'summoner', lane, 24);
        b.swarm(4, 23, lane < 0 ? 1 : -1);
      } else b.mark(lane, 1.42, 1.62, 'realm');
    }
  }
  private turn = 0;
  private next = 0;
  private ward = 0;
  private lane = 0;

  step(j: Adventure, b: Battle, dt: number) {
    if (j.sailing) return this.fly(j, b, dt);
    const vault = j.route === 'vault';
    if (this.drop) {
      const p = this.drop;
      p.d -= dt * 7.6;
      if (p.d <= 0) {
        const caught = this.aligned(b.x);
        this.drop = undefined;
        if (caught) {
          this.collected++;
          if (vault) {
            const gold = 10 * this.collected;
            b.gold += gold;
            b.cue('coin', b.x, 0, gold + 'g', 'gold');
          } else {
            // Ignite a beacon. It sweeps the whole formation and restores guard.
            b.guard++;
            b.cue('shield', b.x, 0, '+1 guard', 'guard');
            for (const u of b.units.slice()) if (u.hp > 0 && !u.hidden) b.hit(u, u.max);
            b.art.prime(b);
            j.announce(b, 'Beacon lit');
          }
        }
        this.lane = p.x;
        this.ward = j.elapsed + 0.36;
        if (vault || !caught) this.reprisal(j, b, vault);
      }
    }
    if (this.ward && j.elapsed > this.ward) {
      this.ward = 0;
      const side = this.lane < 0 ? -1 : 1;
      const kind = vault ? 'assassin' : 'summoner';
      j.spawn(b, kind, side * 2.7, 19, vault ? 0.8 : 2.7);
      if (vault && this.collected === 3) j.spawn(b, 'rare', -side * 2.7, 24);
      if (!vault) j.spawn(b, 'shield', -side * 2.55, 14, 3.9);
    }
    if (this.turn >= 3 || j.elapsed < this.next || j.elapsed > 19) return;
    const seq = (j.variant + this.turn * 2) % 3;
    const x = [-2.75, 2.75, 0][seq];
    this.drop = { x, d: 22, vault };
    this.turn++;
    this.next = j.elapsed + 7.2;
    const side = x < 0 ? 1 : -1;
    if (vault) {
      j.spawn(b, 'mimic', side * 2.6, 23);
      b.spawn('native', 0, 25);
    } else {
      // An incoming torch is the choice between an intercept and attacking a caster.
      j.spawn(b, 'commander', 2.56 * side, 15, 3.24);
      b.swarm(5, 16, -side);
    }
  }
  private reprisal(j: Adventure, b: Battle, vault: boolean) {
    const side = this.lane < 0 ? -1 : 1;
    const gap = this.lane === 0 ? -2.8 : 0;
    if (vault && this.collected >= 2) {
      for (const x of [-2.8, 0, 2.8]) if (x !== gap) b.mark(x, 1.45, 1.65, 'wheel');
      if (this.collected === 3) b.mark(gap, 1.6, 1.45, 'wheel', 1.75);
    } else b.mark(vault ? this.lane : b.x, vault ? 1.46 : 2.2, 1.79, vault ? 'wheel' : 'fire');
    if (!vault) j.spawn(b, 'assassin', -side * 2.7, 18, 3.1);
  }
}
