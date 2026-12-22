import type { Group } from 'three';
import type { CommanderId } from '../types';
import { Facets, painted } from './facets';
import { breakerRegalia, wardenRegalia } from './worldCommanders';

/** The camera looks down onto the commander's back. Keep the centre open so the
 * original helm, armour and staff remain visible through the regalia. */
function regalia(id: CommanderId) {
  const b = new Facets();
  for (const s of [-1, 1]) {
    if (id === 'vanguard') {
      // Armoured flight pack with swept stabilisers and paired blue exhausts.
      b.loft(s * 0.32, 0.12, 6, [
        [-0.57, 0, 0, 0x37caff, 0, 0.3],
        [-0.23, 0.12, 0.14, 0xf1ffff, 0, 0.1],
        [-0.13, 0.14, 0.17, 0x122542],
        [0.05, 0.2, 0.2, 0x2663c5],
        [0.35, 0.18, 0.16, 0xffba44],
        [0.4, 0.15, 0.12, 0xaff7ff],
      ]);
      b.loft(0.56 * s, 0, 4, [
        [-0.12, 0.22, 0.18, 0x163367],
        [0.23, 0.24, 0.15, 0x2c94ff],
        [0.72, 0.08, 0.1, 0xe0ffff, 0.27 * s],
        [0.86, 0, 0, 0x85ffff, 0.35 * s],
      ]);
      b.block(0.54 * s, 0.11, 0.15, 0.28, 0.085, 0.08, 0x8bfaff);
    } else if (id === 'paladin') {
      // Ivory flight feathers and a gilt leading edge.
      for (let i = 0; i < 5; i++) {
        const tip: [number, number, number] = [s * (1.26 - i * 0.13), 0.97 - i * 0.31, 0.06 + i * 0.08];
        const ridge: [number, number, number] = [0.66 * s, 0.65 - i * 0.195, 0.29];
        b.triangle([s * 0.08, -0.15, 0.12], ridge, tip, 0xffc139);
        b.triangle([s * 0.39, -0.09 - i * 0.09, 0.28], ridge, tip, 0xfffee4);
      }
      b.gem(0.32 * s, 0.12, 0.32, 0.16, 0.68, 0xffae1f, s * 0.17);
      b.gem(0.32 * s, 0.12, 0.4, 0.09, 0.43, 0xffffff);
    } else if (id === 'pyromancer') {
      // A curved, layered mantle of flame. White cores read against the firewall.
      for (let i = 0; i < 3; i++) {
        const x = (0.22 + i * 0.22) * s;
        b.loft(x, 0.14 - i * 0.1, 5, [
          [-0.47, 0, 0, 0x8e141c, -0.12 * s, 0.32],
          [0, 0.26, 0.19, 0xff4816],
          [0.48 - i * 0.16, 0.2, 0.14, 0xffb318, s * 0.22],
          [1.09 - i * 0.26, 0, 0, 0xffdc3d, s * 0.14],
        ]);
        b.gem(x, 0.09 - i * 0.08, 0.31 - i * 0.09, 0.12, 0.64, 0xfff494, 0.23 * s);
      }
    } else if (id === 'chrono') {
      // Split clock face and twelve inset hour marks. Rotate around the shoulders.
      for (let i = 0; i < 12; i++) {
        const angle = i * Math.PI / 12;
        const point = (a: number, r: number, z = -0.12): [number, number, number] =>
          [s * r * Math.sin(a), s * r * Math.cos(a), z];
        const a = point(angle, 0.71), c = point(angle + 0.234, 0.85);
        b.triangle(a, point(angle, 0.85), c, 0x8853ff);
        b.triangle(a, c, point(angle + 0.234, 0.71), 0xdbaaff);
        if (i % 2 === 0) b.triangle(point(angle - 0.11, 0.65, -0.09), point(angle + 0.11, 0.65, -0.09),
          point(angle, i % 6 ? 0.81 : 1.12, -0.09), 0x86ffff);
      }
    } else if (id === 'warden') {
      wardenRegalia(b, s);
    } else if (id === 'breaker') {
      breakerRegalia(b, s);
    } else {
      id satisfies 'blight';
      // A carapace with luminous spore pods on hooked tendrils.
      for (let i = 0; i < 3; i++) {
        const x = s * (0.55 + 0.19 * i), y = 0.8 - i * 0.39;
        b.triangle([0, -0.16, 0.24], [x, y - 0.34, 0.09], [x * 0.65, y, 0.18], 0x183729);
        b.triangle([x, y - 0.34, 0.09], [x * 0.62, y - 0.23, 0.27], [x * 0.9, y + 0.23, 0.05], 0x5ed848);
        b.gem(x * 0.74, y - 0.16, 0.24, 0.15, 0.4, 0xbaff43, 0.04 * s);
      }
    }
  }
  if (id === 'paladin') b.gem(0, 0.67, 0, 0.1, 0.48, 0xffef8c);
  if (id === 'blight') b.gem(0, 0, 0.33, 0.23, 0.67, 0x58dd62);
  if (id === 'warden') b.gem(0, 0.86, 0, 0.11, 0.4, 0x9dffd2);
  return painted(b);
}

export class Ascension {
  private readonly mesh;
  private bloom = 0;
  private blend = 0;
  private reduced = false;

  constructor(torso: Group, private readonly id: CommanderId) {
    this.mesh = regalia(id);
    this.mesh.position.y = 0.83;
    this.mesh.visible = false;
    torso.add(this.mesh);
  }

  start(reduced: boolean, bloomSeconds: number) {
    this.reduced = reduced;
    this.bloom = bloomSeconds;
  }

  reset() {
    this.mesh.visible = false;
    this.bloom = this.blend = 0;
  }

  update(dt: number, active: boolean, time: number) {
    this.bloom = Math.max(0, this.bloom - dt);
    const on = active || this.bloom > 0;
    if (!on && !this.blend) return 0;
    this.blend = this.reduced ? Number(on) : Math.max(0, Math.min(1, this.blend + (on ? 6 : -5) * dt));
    this.mesh.visible = this.blend > 0;
    const wave = this.reduced ? 0 : Math.sin(time * (this.id === 'pyromancer' ? 12 : 5));
    this.mesh.scale.set(this.blend, this.blend * (1 + 0.08 * wave), this.blend);
    if (this.id === 'chrono') this.mesh.rotation.z = this.reduced ? 0 : -time * 1.9;
    return this.blend;
  }
}
