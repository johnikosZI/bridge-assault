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
  { stone: 224, trim: 0xd09143, flag: 0xb52d28, lamp: 0xff9924, mist: 0xadadc6, light: 0xffe1b5 },
  { stone: 207, trim: 0x90c5ed, flag: 0x4840b2, lamp: 0x60eafe, mist: 0xa7d5ff, light: 0xbceaff },
  { stone: 15, trim: 0xeb842c, flag: 0x8f1643, lamp: 0xff5b19, mist: 0xd07363, light: 0xffc49a },
  { stone: 162, trim: 0x5beab5, flag: 0xb33292, lamp: 0xff73bc, mist: 0x419d9a, light: 0xb8ffde },
  { stone: 25, trim: 0xffbe53, flag: 0xd62669, lamp: 0xffd463, mist: 0xb67578, light: 0xffd59e },
  { stone: 190, trim: 0xff9b86, flag: 0x137097, lamp: 0x50ffef, mist: 0x4ec7cd, light: 0xa1edff },
  { stone: 258, trim: 0xb5acff, flag: 0x7028af, lamp: 0xd892ff, mist: 0x9663e2, light: 0xeacafa },
  { stone: 227, trim: 0xffc156, flag: 0x292240, lamp: 0xffbc29, mist: 0x946345, light: 0xffdfb1 },
];

// One radial carving per world. Low contrast keeps the play lanes readable.
const seals: [number, string][] = [
  [4, 'M-36 -33 L0 -143 L36 -33 L0 0 Z'],
  [6, 'M0 0 V-138 M-26 -120 L0 -95 L26 -120 M-31 -77 L0 -48 L31 -77'],
  [3, 'M-64 -52 L0 -134 L58 -42 L18 -69 L0 -23 L-29 -86 Z'],
  [6, 'M0 -19 Q-53 -74 0 -138 Q53 -74 0 -19 Z M0 -56 V-93'],
  [12, 'M-16 -84 L-12 -128 H12 L16 -84 M0 -71 V-42'],
  [3, 'M-68 -4 Q-64 -92 0 -92 T72 -40 Q42 -76 5 -48 Q-29 -25 -5 -3'],
  [5, 'M-19 -43 L0 -132 L19 -43 L0 -61 Z M0 -29 L9 -15 L0 0 L-9 -15Z'],
  [12, 'M-19 -67 L0 -134 L19 -67 L0 -79Z'],
];

export function paving(realm: number) {
  const { stone, trim } = palettes[realm];
  const inlay = '#' + trim.toString(16).padStart(6, '0');
  const tone = realm === 7 ? 26 : realm === 2 ? 30 : 36;
  let seed = 371;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const texture = painted(1024, 1024, (c) => {
    c.fillStyle = '#262339';
    c.fillRect(0, 0, 1024, 1024);
    for (let j = 0; j < 12; j++) {
      const y = (j * 1024) / 12;
      for (let i = -1; i < 7; i++) {
        const x = (i * 1024) / 7 + (j % 2) * 73;
        const l = tone + random() * 9;
        const w = 143,
          h = 82;
        c.save();
        c.translate(x + 2, y + 2);
        c.beginPath();
        c.moveTo(8, 0);
        c.lineTo(w - 6, 0);
        c.lineTo(w, 7);
        c.lineTo(w - 2, h - 7);
        c.lineTo(w - 9, h);
        c.lineTo(10, h);
        c.lineTo(0, h - 6);
        c.lineTo(0, 6);
        c.closePath();
        c.clip();
        const grad = c.createLinearGradient(0, 0, 0, h);
        for (const [s, f] of [
          [0, 21],
          [0.048, 13],
          [0.059, 3],
          [0.92, -3],
          [0.935, -12],
          [1, -18],
        ])
          grad.addColorStop(s, `hsl(${stone + random() * 9},20%,${l + f}%)`);
        c.fillStyle = grad;
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#f5e8cb33';
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(8, 0);
        c.lineTo(3, h);
        c.lineTo(0, h);
        c.fill();
        for (let k = 0; k < 20; k++) {
          c.fillStyle = random() > 0.5 ? '#d4edf009' : '#13102510';
          const u = random() * w,
            v = random() * h;
          c.beginPath();
          c.moveTo(u, v);
          c.lineTo(u + random() * 34, v - 9);
          c.lineTo(u + random() * 42, v + random() * 24);
          c.fill();
        }
        if (random() > 0.81) {
          c.strokeStyle = '#1a18365e';
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(60, 0);
          c.lineTo(45, 20);
          c.lineTo(51, 23);
          c.lineTo(37, 40);
          c.stroke();
        }
        c.restore();
      }
    }
    // Chiselled centre seal, worn grout, brass boundary inlay.
    c.save();
    c.translate(512, 512);
    c.lineWidth = 6;
    c.strokeStyle = inlay + '42';
    for (const radius of [104, 116]) {
      c.beginPath();
      c.arc(0, 0, radius, 0, Math.PI * 2);
      c.stroke();
    }
    const [count, pattern] = seals[realm];
    const track = new Path2D(pattern);
    for (let n = 0; n < count; n++) {
      c.stroke(track);
      c.rotate((Math.PI * 2) / count);
    }
    c.restore();
    for (let n = 0; n < 52000; n++) {
      c.fillStyle = random() > 0.5 ? '#ffffff12' : '#1111231c';
      c.fillRect(random() * 1024, random() * 1024, random() * 4, random() * 2);
    }
    for (let s = 0; s < 2; s++) {
      c.fillStyle = '#16132cd1';
      c.fillRect(0, 0, 65, 1024);
      c.fillStyle = inlay;
      c.fillRect(45, 0, 5, 1024);
      c.fillRect(60, 0, 2, 1024);
      for (let y = 0; y < 1024; y += 128) {
        c.beginPath();
        c.moveTo(23, y + 25);
        c.lineTo(38, y + 64);
        c.lineTo(23, y + 103);
        c.lineTo(9, y + 64);
        c.fill();
      }
      const shade = c.createLinearGradient(0, 0, 193, 0);
      shade.addColorStop(0, '#111327aa');
      shade.addColorStop(1, '#13132b00');
      c.fillStyle = shade;
      c.fillRect(0, 0, 193, 1024);
      c.translate(1024, 0);
      c.scale(-1, 1);
    }
  });
  texture.wrapT = T.RepeatWrapping;
  texture.repeat.y = 6;
  texture.anisotropy = 4;
  return texture;
}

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
    const b = pole + s * 0.55;
    m.box(flag, b, 2.42, -2, 1, 1.98, 0.075);
    m.facet(flag, b - 0.5, 1.45, -2, b + 0.5, 1.45, -2, b, 0.72, -2);
    m.gem(trim, b, 2.346, -1.953, 0.654, 1.41, 0.086);
    m.gem(flag, b, 2.346, -1.898, 0.412, 0.906, 0.068);
    m.gem(0xffdb88, b, 2.346, -1.844, 0.169, 0.497, 0.068);
    m.box(trim, b, 3.23, -1.946, 1, 0.059, 0.046);
  }
  return m.finish();
}

const colors = { mages: '#38fff0', power: '#ffbe48', haste: '#d59aff' };
export function gateArt(gift: Reward, party: string, move?: string) {
  const { kind, amount } = gift;
  const color = colors[kind];
  return painted(512, 258, (c) => {
    const edge = new Path2D(
      'M 16 48 L 65 48 L 84 28 L 200 28 L 256 4 L 312 28 L 428 28 L 447 48 L 496 48 L 496 220 L 458 250 L 54 250 L 16 220 Z',
    );
    const grad = c.createLinearGradient(0, 0, 0, 250);
    grad.addColorStop(0, color);
    grad.addColorStop(0.18, '#182238');
    grad.addColorStop(0.75, '#10182bf9');
    grad.addColorStop(1, color);
    c.fillStyle = grad;
    c.fill(edge);
    c.strokeStyle = '#22111e';
    c.lineWidth = 16;
    c.stroke(edge);
    c.strokeStyle = '#eab967';
    c.lineWidth = 8;
    c.stroke(edge);
    c.strokeStyle = color;
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(31, 207);
    c.lineTo(31, 60);
    c.lineTo(128, 60);
    c.moveTo(481, 207);
    c.lineTo(481, 60);
    c.lineTo(384, 60);
    c.stroke();
    c.fillStyle = color;
    for (const x of [61, 451, 256]) {
      const y = x === 256 ? 30 : 139;
      c.beginPath();
      c.moveTo(x - 14, y);
      c.lineTo(x, y - 22);
      c.lineTo(x + 14, y);
      c.lineTo(x, y + 22);
      c.fill();
    }
    c.textAlign = 'center';
    c.shadowColor = 'black';
    c.shadowBlur = 8;
    if (move) {
      c.font = '900 37px Georgia,serif';
      c.fillText(move.toUpperCase(), 256, 76, 246);
    }
    c.font = move ? '900 86px Georgia,serif' : '900 109px Georgia,serif';
    c.fillStyle = '#fffbea';
    c.fillText('+' + amount + (kind === 'mages' ? '' : '%'), 256, move ? 153 : 146);
    c.font = '900 53px Georgia,serif';
    c.fillStyle = color;
    c.fillText((kind === 'mages' ? party : kind).toUpperCase(), 256, 209, 374);
  });
}

// The masonry behind the portal hides the seam between the moving road and the valley.
export function arch() {
  const m = new Sculpt();
  const dark = 0x242039,
    slate = 0x454365,
    trim = 0xb58852;
  m.box(dark, 0, 2.06, -0.357, 9.8, 4.5, 1);
  m.box(0x110e29, 0, 1.42, 0.27, 6.2, 3.3, 0.46);
  for (let i = 0; i <= 14; i++) {
    const a = (i * Math.PI) / 14;
    m.box(i % 2 ? slate : dark, 3.66 * Math.cos(a), 1.5 + 3.66 * Math.sin(a), 0.23, 0.87, 0.79, 0.87, a);
    m.box(trim, 3.19 * Math.cos(a), 1.5 + 3.19 * Math.sin(a), 0.29, 0.14, 0.745, 0.88, a);
  }
  for (const s of [-1, 1]) {
    const x = s * 4.55;
    m.cone(dark, x, 2.1, 0, 2.57, 2.3, 5.8);
    m.cone(slate, x, 5, 0, 2.66, 2.69, 0.95);
    m.cone(trim, x, 5.43, 0, 2.72, 2.72, 0.176);
    m.cone(0x1d2751, x, 6.78, 0, 3.08, 0.21, 2.78);
    m.gem(trim, x, 8.37, 0, 0.48, 1, 0.48);
    m.box(trim, x, 4.24, 1.17, 0.245, 1.1, 0.175);
    m.box(0xffe889, x, 4.24, 1.25, 0.135, 0.94, 0.1);
  }
  m.gem(trim, 0, 5.29, 0.73, 1.43, 2.06, 0.34);
  m.gem(0x81fff6, 0, 5.29, 0.92, 0.83, 1.32, 0.28);
  return m.finish();
}
