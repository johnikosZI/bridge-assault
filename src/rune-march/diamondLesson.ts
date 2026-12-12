import type { Battle } from './battle.ts';

export const perfectWindow = 0.44;

export class DiamondLesson {
  active = false;
  private elapsed = 0;
  private done = 0;
  private dodged = false;
  private gold = false;
  get hold() {
    return this.elapsed < 2;
  }
  get label() {
    if (this.done) return this.dodged ? '◆ Mended · Perfect dodge' : '◆ Practice over · Diamonds full';
    if (this.hold) return '2 red hits break a diamond, even with guard';
    return this.gold ? 'Slide out of red now' : 'Wait for gold…';
  }
  step(b: Battle, dt: number) {
    const j = b.journey!;
    if (this.done) {
      this.done = Math.max(0, this.done - dt);
      if (!this.done) this.active = false;
      return;
    }
    this.elapsed += dt;
    if (this.hold) {
      if (!j.cracked) {
        j.cracked = true;
        b.cue('hex', b.x, 1);
      }
      return;
    }
    if (!b.strikes.length) b.mark(b.x, 1.46, 1.76, 'fire');
    const s = b.strikes[0];
    // Stretch the gold window here. No damage, XP or chapter credit.
    s.time = Math.max(0, s.time - dt * (s.time <= perfectWindow ? 0.2 : 1));
    this.gold = s.time <= perfectWindow;
    if (!this.gold) s.x = b.x;
    else if (Math.abs(b.x - s.x) >= s.width) this.dodged = true;
    if (s.time && !this.dodged) return;
    b.strikes = [];
    j.cracked = false;
    this.done = 1.3;
    b.cue('chime', b.x, 1);
  }
}
