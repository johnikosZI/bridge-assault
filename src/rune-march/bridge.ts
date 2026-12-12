import * as T from 'three';
import { Sculpt } from './models.ts';
import type { Reward } from './battle.ts';

export type Paint = CanvasRenderingContext2D;
export function painted(w: number, h: number, draw: (ctx: Paint) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!);
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

export const palettes = [
  { stone: 0xfff1d9, trim: 0xd09143, flag: 0xb52d28, lamp: 0xff9924, mist: 0xadadc6, light: 0xffe1b5 },
  { stone: 0xc3ebff, trim: 0x90c5ed, flag: 0x4840b2, lamp: 0x60eafe, mist: 0xa7d5ff, light: 0xbceaff },
  { stone: 0xffac88, trim: 0xeb842c, flag: 0x8f1643, lamp: 0xff5b19, mist: 0xd07363, light: 0xffc49a },
  { stone: 0x91ffdf, trim: 0x5beab5, flag: 0xb33292, lamp: 0xff73bc, mist: 0x419d9a, light: 0xb8ffde },
  { stone: 0xffcf95, trim: 0xffbe53, flag: 0xd62669, lamp: 0xffd463, mist: 0xb67578, light: 0xffd59e },
  { stone: 0x89ece9, trim: 0xff9b86, flag: 0x137097, lamp: 0x50ffef, mist: 0x4ec7cd, light: 0xa1edff },
  { stone: 0xcebbff, trim: 0xb5acff, flag: 0x7028af, lamp: 0xd892ff, mist: 0x9663e2, light: 0xeacafa },
  { stone: 0xffd59c, trim: 0xffc156, flag: 0x292240, lamp: 0xffbc29, mist: 0x946345, light: 0xffdfb1 },
];

// Reuse the same baked rail draw call for all scenery. Keep the centre
// of the bridge open and the beacon at x = ±4.65 clear for its flame.
function landmark(m: Sculpt, realm: number, s: number) {
  const { trim, flag, lamp } = palettes[realm];
  const x = s * 5.43;
  const z = -2.35;
  const dark = 0x1b1935;
  const ivory = 0xffedbf;

  if (realm === 1) {
    // A pale cluster of glacial spears with a dark core.
    for (const side of [-1, 0, 1]) {
      const k = x + side * 0.47;
      const h = side ? 2.12 + side * s * 0.36 : 3.27;
      m.gem(side ? trim : 0x5390d6, k, h * 0.49, z, 0.86, h * 1.85, 0.96, -side * 0.31);
      m.gem(0xbeffff, k, h * 0.91, z + 0.22, 0.34, h * 0.72, 0.47, -side * 0.31);
    }
    m.rock(0xd6faff, x, 0.45, z + 0.31, 1.83, 0.84, 1.08);
  } else if (realm === 2) {
    // Cloven basalt chimneys, visibly molten in the cracks.
    for (const side of [-1, 0, 1]) {
      const h = side ? 2.27 - side * s * 0.38 : 3.74;
      const k = x + side * 0.49;
      const a = -side * 0.26;
      m.cone(0x372034, k, h * 0.42, z, 0.86, 0.41, h, a, 0, 5);
      m.gem(lamp, k, h * 0.66, z + 0.26, 0.125, h * 0.56, 0.13, a);
      m.cone(lamp, k - Math.sin(a) * h * 0.47, h * 0.89, z, 0.423, 0.392, 0.143, a, 0, 5);
      m.gem(dark, k - Math.sin(a) * h * 0.53, h * 0.98, z, 0.67, 0.84, 0.51, a);
    }
  } else if (realm === 3) {
    // Bell-shaped lantern mushrooms with bright gills.
    for (const side of [1, -1]) {
      const k = x + s * side * 0.32;
      const h = side === 1 ? 2.95 : 1.62;
      const radius = h * 0.32;
      const a = side * s * 0.13;
      m.cone(0x478d82, k, h / 2, z, 0.5, 0.19, h, a);
      m.cone(0xffdfae, k, h, z, radius * 1.8, radius * 2, 0.153, a);
      m.cone(flag, k, h + 0.257, z, radius * 2, radius * 0.57, 0.48, a);
      m.rock(lamp, k, h + 0.44, z, radius * 0.95, 0.41, radius * 0.95);
      for (const t of [-0.72, 0, 0.72])
        m.gem(ivory, k + t * radius * 0.7, h + 0.27 + a * t, z + radius * (t ? 0.53 : 0.73), 0.16, 0.16, 0.17);
    }
    for (const side of [-1, 1]) m.gem(trim, x + side * 0.59, 0.75, z + 0.35, 0.63, 1.96, 0.31, -side * 0.6);
  } else if (realm === 4) {
    // A clock face set into an enamel and brass cog.
    m.cone(flag, x, 1.37, z, 0.81, 0.29, 2.48);
    m.cone(trim, x, 2.74, z, 1.91, 1.91, 0.313, 0, Math.PI / 2, 14);
    m.cone(dark, x, 2.74, z + 0.176, 1.52, 1.52, 0.14, 0, Math.PI / 2, 14);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      const dx = Math.cos(a),
        dy = Math.sin(a);
      m.box(trim, x + dx * 0.99, 2.74 + dy * 0.99, z, 0.382, 0.324, 0.286, a);
      if (!(i % 3)) m.gem(lamp, x + 0.62 * dx, 2.74 + 0.62 * dy, z + 0.27, 0.23, 0.129, 0.11, a);
    }
    m.link(ivory, [x, 2.74, z + 0.281], [x + s * 0.163, 3.29, z + 0.281], 0.12, 0.069);
    m.link(ivory, [x, 2.74, z + 0.281], [x - s * 0.44, 2.86, z + 0.281], 0.12, 0.069);
    m.rock(flag, x, 2.74, z + 0.291, 0.31, 0.31, 0.159);
  } else if (realm === 5) {
    // Forked coral, an open shell and a floating pearl.
    for (const side of [-1, 1]) {
      const branch = x + side * 0.7;
      m.link(0xd7516e, [x, 0, z], [branch, 1.69, z], 0.43, 0.28);
      m.link(trim, [branch, 1.69, z], [branch + side * 0.15, 3.24, z], 0.29, 0.12);
      m.link(trim, [branch, 1.44, z], [branch + side * 0.52, 2.36, z + 0.33], 0.27, 0.12);
      m.gem(0xa6e1bc, x + side * 0.25, 1.44, z + 0.17, 0.55, 1.38, 0.79, -side * 0.86);
    }
    m.rock(0xd1ffff, x, 2.36, z, 1.03, 1.03, 1.03);
    m.rock(lamp, x - 0.145, 2.65, z + 0.28, 0.28, 0.28, 0.23);
  } else if (realm === 6) {
    // A tiny ringed planet carried over a cluster of amethyst.
    for (const side of [-1, 0, 1])
      m.gem(side ? flag : trim, x + side * 0.35, 0.65, z, 0.86, side ? 2.12 : 2.81, 0.86, -side * 0.42);
    m.rock(0x9375ff, x, 2.93, z, 1.61, 1.61, 1.61);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      const dx = Math.cos(a);
      m.box(trim, x + dx, 2.93 + s * dx * 0.33, z + Math.sin(a), 0.321, 0.095, 0.62, 0, 0, -a);
    }
    m.rock(lamp, x + s * 0.88, 3.81, z + 0.12, 0.32, 0.32, 0.32);
  } else if (realm === 7) {
    // Dark solar disc ringed in gilt rays.
    m.cone(dark, x, 1.23, z, 1.1, 0.44, 2.4, 0, 0, 4);
    m.gem(trim, x, 1.29, z + 0.382, 0.18, 1.87, 0.23);
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5;
      m.gem(
        lamp,
        x + 0.89 * Math.cos(a),
        2.95 + 0.89 * Math.sin(a),
        z,
        0.29,
        i % 2 ? 0.71 : 1.18,
        0.18,
        a - Math.PI / 2,
      );
    }
    m.cone(trim, x, 2.95, z, 1.69, 1.69, 0.257, 0, Math.PI / 2, 16);
    m.cone(0x090b1c, x, 2.95, z + 0.159, 1.39, 1.39, 0.14, 0, Math.PI / 2, 16);
    m.gem(ivory, x + 0.51, 3.52, z + 0.26, 0.28, 0.494, 0.28);
  }
}

export function battlements(realm: number) {
  const { trim, flag } = palettes[realm];
  const m = new Sculpt();
  const cap = realm === 1 ? 0xd2f8ff : new T.Color(0x7c8096).lerp(new T.Color(trim), 0.28).getHex();
  const base = 0x242135;
  const shade = new T.Color(0x494965).lerp(new T.Color(flag), 0.18).getHex();
  for (const s of [-1, 1]) {
    const x = s * 4.65;
    m.box(base, x, -1.68, 0, 0.81, 3.7, 9.32);
    m.box(trim, x, 0.19, 0, 0.68, 0.07, 9.36);
    for (let i = -4; i <= 4; i++) {
      m.box(shade, x, 0.37, i * 1.04, 0.62, 0.35, 1.024);
      m.box(cap, x, 0.594, i * 1.04, 0.69, 0.111, 1.017);
      if (i % 2 === 0 && i) {
        m.box(base, x, 0.75, i * 1.04, 0.63, 0.3, 0.76);
        m.box(cap, x, 0.927, i * 1.04, 0.71, 0.101, 0.79);
      }
    }
    m.box(base, x, 0.85, 0, 1, 1.67, 1);
    m.box(shade, x, 1.13, 0, 0.847, 1.6, 0.88);
    for (const y of [0.63, 1.67, 1.91]) m.box(trim, x, y, 0, 1.03, 0.112, 1.03);
    m.cone(base, x, 2.09, 0, 0.62, 1.1, 0.32);
    m.cone(trim, x, 2.263, 0, 1.14, 1.139, 0.099);
    m.gem(trim, x, 1.26, 0.499, 0.47, 0.706, 0.143);
    if (realm !== 0) {
      landmark(m, realm, s);
      continue;
    }
    const pole = s * 5.26;
    m.cone(trim, pole, 1.43, -2, 0.09, 0.09, 4.74);
    m.gem(trim, pole, 3.89, -2, 0.29, 0.6, 0.291);
    m.box(trim, pole + s * 0.51, 3.46, -2, 1.39, 0.079, 0.092);
  }
  return m.finish();
}

const colors = { mages: '#38fff0', power: '#ffbe48', haste: '#d59aff' };
export function gateFrame() {
  const image = new Image();
  image.src = new URL('../../rune-march/art/inlay.webp', import.meta.url).href;
  return image;
}

export function gateArt(gift: Reward, party: string, frame: HTMLImageElement) {
  const { kind, amount } = gift;
  const color = colors[kind];
  // Draw the numbers immediately, even before a first-time download.
  const draw = (c: Paint) => {
    c.save();
    c.fillStyle = '#081024';
    c.fillRect(0, 0, 512, 512);
    if (frame.naturalWidth) c.drawImage(frame, 0, 0, 512, 512);
    c.globalCompositeOperation = 'color';
    c.fillStyle = color;
    c.fillRect(0, 0, 512, 512);
    c.globalCompositeOperation = 'source-over';
    const light = c.createLinearGradient(0, 200, 0, 489);
    light.addColorStop(0, color + '00');
    light.addColorStop(1, color + '38');
    c.fillStyle = light;
    c.fillRect(36, 200, 440, 259);
    c.shadowColor = '#050410';
    c.shadowBlur = 8;
    c.shadowOffsetY = 5;
    c.textAlign = 'center';
    // Compensate for the perspective of the bridge camera.
    c.scale(1, 1.85);
    c.font = '800 102px system-ui, sans-serif';
    c.fillStyle = '#fffbea';
    c.fillText('+' + amount + (kind === 'mages' ? '' : '%'), 256, 133, 380);
    c.font = '750 61px system-ui, sans-serif';
    c.fillStyle = color;
    const label = kind === 'mages' ? party : kind;
    c.fillText(label[0].toUpperCase() + label.slice(1), 256, 202, 364);
    c.restore();
  };
  const texture = painted(512, 512, draw);
  if (!frame.complete)
    frame.addEventListener(
      'load',
      () => {
        draw(texture.image.getContext('2d')!);
        texture.needsUpdate = true;
      },
      { once: true },
    );
  texture.anisotropy = 4;
  return texture;
}
