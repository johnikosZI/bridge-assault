import { Facets, painted } from './facets';

// The Merry March. A clear winter night: gingerbread underfoot, snow on everything else, and small warm
// lights along the road. Candy stripes stay beside the deck, so on it red still only means the enemy.

const SNOW = 0xf1f7ff, CREAM = 0xfff4e4, RED = 0xd3243a, GOLD = 0xffc94f, LAMP = 0xffe7a0;
const PINE = 0x1f7550, PINE_DARK = 0x124636, BARK = 0x5a3524, GINGER = 0xa9643a, GINGER_DARK = 0x71402a;
const BULBS = [0xff5548, 0xffd24a, 0x66e48e, 0x72c4ff];

/** Shadow, middle, light, metal, lamp, fabric (same order as the span palettes). */
export const HOLIDAY_COLORS = [0x18244f, 0x5272b4, SNOW, GOLD, LAMP, RED];
/** Bosses wear evergreen and red, trimmed with holly. */
export const HOLIDAY_BOSS = [0x0f3a2b, 0x1d7048, 0x45b06c, CREAM, 0xffd65c, RED];

// ---------------------------------------------------------------------------
// Pieces
// ---------------------------------------------------------------------------

/** Snow-laden fir. `lit` strings bulbs round every tier and puts a star on top. */
function fir(b: Facets, x: number, y: number, z: number, tall: number, lit = false) {
  const wide = tall * 0.3;
  b.block(x, y + tall * 0.02, z, tall * 0.09, tall * 0.3, tall * 0.09, BARK);
  for (let i = 0; i < 3; i++) {
    const foot = y + tall * (0.12 + i * 0.25), r = wide * (1 - i * 0.27);
    b.loft(x, z, 7, [
      [foot, r, r, PINE_DARK],
      [foot + tall * 0.05, r * 0.95, r * 0.95, PINE],
      [foot + tall * 0.21, r * 0.52, r * 0.52, SNOW],
      [foot + tall * 0.36, i === 2 ? 0 : r * 0.2, i === 2 ? 0 : r * 0.2, SNOW],
    ], i * 0.4);
    if (!lit) continue;
    for (let k = 0; k < 7; k++) {
      const a = (k * Math.PI * 2) / 7 + i * 0.4;
      b.gem(x + Math.sin(a) * r * 0.97, foot + tall * 0.045, z + Math.cos(a) * r * 0.97, tall * 0.028, tall * 0.085, BULBS[(k + i) % 4]);
    }
  }
  if (!lit) return;
  const top = y + tall * 1.03;
  b.gem(x, top, z, tall * 0.045, tall * 0.2, LAMP);
  for (const s of [-1, 1]) {
    b.triangle([x, top + tall * 0.035, z + 0.05], [x, top - tall * 0.03, z + 0.05], [x + s * tall * 0.09, top + tall * 0.025, z], GOLD, 1.1, true);
  }
}

/** Striped crook that always leans away from the road. */
function candyCane(b: Facets, x: number, y: number, z: number, s: number, tall: number, r: number) {
  const bands = 8;
  b.loft(x, z, 6, Array.from({ length: bands + 1 }, (_, i): [number, number, number, number] =>
    [y + (tall * i) / bands, r, r, i % 2 ? RED : CREAM]));
  const bend = tall * 0.2;
  for (let i = 0; i <= 7; i++) {
    const a = (i * Math.PI) / 7;
    b.block(x + s * bend * (1 - Math.cos(a)), y + tall + bend * Math.sin(a), z, r * 1.75, r * 1.6, r * 1.65, i % 2 ? RED : CREAM);
  }
  b.block(x + s * bend * 2, y + tall - r * 1.1, z, r * 1.6, r * 1.5, r * 1.6, CREAM);
}

/** Wrapped box standing on `y`, with a ribbon each way and a bow. */
function gift(b: Facets, x: number, y: number, z: number, w: number, h: number, wrap: number, ribbon: number) {
  b.block(x, y + h * 0.42, z, w * 0.95, h * 0.84, w * 0.95, wrap);
  b.block(x, y + h * 0.87, z, w * 1.05, h * 0.22, w * 1.05, wrap);
  b.block(x, y + h * 0.5, z, w * 1.09, h * 1.0, w * 0.2, ribbon);
  b.block(x, y + h * 0.5, z, w * 0.2, h * 1.0, w * 1.09, ribbon);
  for (const s of [-1, 1]) b.gem(x + s * w * 0.17, y + h + w * 0.12, z, w * 0.16, w * 0.34, ribbon, s * w * 0.16);
  b.gem(x, y + h + w * 0.05, z, w * 0.1, w * 0.2, CREAM);
}

function gingerHouse(b: Facets, x: number, y: number, z: number, w: number) {
  const h = w * 0.72, deep = w * 0.8, front = z + deep / 2;
  b.block(x, y + h / 2, z, w, h, deep, GINGER);
  for (const s of [-1, 1]) b.block(x + (s * w) / 2, y + h / 2, front, w * 0.09, h, w * 0.09, CREAM);
  const eave = y + h * 0.92, ridge = y + h * 1.95, over = w * 0.64;
  for (const s of [-1, 1]) {
    const far = z - deep * 0.6, near = z + deep * 0.6;
    const light = s < 0 ? 1.05 : 0.7;
    b.triangle([x + s * over, eave, near], [x + s * over, eave, far], [x, ridge, far], SNOW, light, true);
    b.triangle([x + s * over, eave, near], [x, ridge, far], [x, ridge, near], SNOW, light, true);
  }
  b.triangle([x - w / 2, y + h, front + 0.02], [x + w / 2, y + h, front + 0.02], [x, ridge - w * 0.1, front + 0.02], GINGER_DARK, 1.1, true);
  b.block(x, y + h * 0.3, front, w * 0.24, h * 0.6, w * 0.06, RED);
  for (const s of [-1, 1]) b.block(x + s * w * 0.3, y + h * 0.52, front, w * 0.17, h * 0.3, w * 0.06, LAMP);
  b.gem(x, y + h * 1.25, front + 0.06, w * 0.08, w * 0.2, LAMP);
  b.block(x + w * 0.3, ridge - w * 0.12, z, w * 0.15, w * 0.42, w * 0.15, GINGER_DARK);
  b.block(x + w * 0.3, ridge + w * 0.1, z, w * 0.19, w * 0.07, w * 0.19, SNOW);
}

// ---------------------------------------------------------------------------
// Bridge scenery
// ---------------------------------------------------------------------------

/** The two roadside set pieces. `variant` is the one that topples as the squad arrives. */
export function holidayLandmark(b: Facets, x: number, z: number, s: number, variant: number) {
  const [dark, stone] = HOLIDAY_COLORS;
  b.loft(x, z, 7, [[-18, 2.6, 2.9, dark], [-2.4, 2.4, 2.6, stone], [-1.4, 2.3, 2.5, SNOW], [-0.8, 1.5, 1.7, SNOW]]);
  if (variant) {
    candyCane(b, x - s * 0.5, -1, z, s, 5.2, 0.34);
    candyCane(b, x + s * 1, -1, z - 1.1, s, 3.7, 0.27);
    gift(b, x - s * 0.6, -0.9, z + 1.6, 1.15, 0.95, 0x2f8f63, GOLD);
    gift(b, x + s * 0.8, -0.9, z + 1.3, 0.85, 1.25, 0x3f74d8, CREAM);
    return;
  }
  fir(b, x, -0.9, z, 7.6, true);
  gift(b, x - s * 1.3, -1, z + 1.7, 0.95, 0.8, RED, CREAM);
  gift(b, x + s * 0.6, -1, z + 2, 0.8, 0.95, 0x3f74d8, GOLD);
}

/** One tall shape per side of a span: a gingerbread house on its hill, or a striped workshop tower. */
export function holidaySkyline(b: Facets, x: number, z: number, s: number, h: number) {
  const [dark, stone] = HOLIDAY_COLORS;
  if (h < 14) {
    b.loft(x, z, 8, [[-19, 7.5, 7, dark], [h * 0.2, 5.8, 5.4, stone], [h * 0.42, 5, 4.8, SNOW], [h * 0.56, 3.6, 3.6, SNOW]], h);
    gingerHouse(b, x, h * 0.55, z + 0.6, 4.4);
    fir(b, x - s * 4, h * 0.4, z + 1.5, 5.4);
    fir(b, x + s * 3.9, h * 0.4, z + 0.6, 4.4);
    return;
  }
  const rings: [number, number, number, number][] = [[-19, 3.2, 3.2, dark], [h * 0.1, 2.5, 2.5, stone]];
  for (let i = 0; i < 8; i++) rings.push([h * (0.16 + i * 0.075), 2.25 - i * 0.05, 2.25 - i * 0.05, i % 2 ? RED : CREAM]);
  rings.push([h * 0.78, 2.7, 2.7, GOLD], [h * 0.81, 2.1, 2.1, LAMP], [h * 0.9, 2.1, 2.1, GOLD], [h * 0.92, 3, 3, SNOW],
    [h * 1.12, 1.5, 1.5, RED], [h * 1.38, 0, 0, RED]);
  b.loft(x, z, 9, rings, h);
  b.gem(x, h * 1.4, z, 0.5, 1.7, LAMP);
  fir(b, x - s * 4.2, h * 0.12, z + 1.6, 6.2);
}

/** Firs on the cliff tops. */
export function holidayCliffTop(b: Facets, x: number, h: number, z: number, r: number, i: number, rand: () => number) {
  for (let j = 0; j < i % 4; j++) fir(b, x + (rand() - 0.5) * r, h - 0.3, z + (rand() - 0.5) * r, 2.4 + rand() * 2.6, i % 5 === 1);
}

/** Candy-cane lamp post on every fourth parapet stone. */
export function holidayPost(b: Facets, x: number, z: number, s: number) {
  candyCane(b, x, 1.1, z, s, 1.7, 0.12);
  b.block(x + s * 0.68, 2.36, z, 0.3, 0.08, 0.3, GOLD);
  b.gem(x + s * 0.68, 2.08, z, 0.19, 0.5, LAMP);
}

/** Fairy lights between the posts. */
export function holidayLights(b: Facets, x: number, z: number, size: number, index: number) {
  for (let i = 0; i < 3; i++) b.gem(x, 0.74, z + (i - 1) * size * 0.3, 0.1, 0.27, BULBS[(index * 3 + i) % 4]);
}

/** Lane blocker: a delivery nobody signed for. */
export function giftWall(width: number) {
  const b = new Facets();
  b.block(0, 0.18, 0, width, 0.36, 1.9, SNOW, 0.93);
  const wraps = [[RED, CREAM], [0x2f8f63, GOLD], [0x3f74d8, CREAM]];
  const count = Math.max(3, Math.round(width / 1.25)), w = (width * 0.86) / count;
  for (let i = 0; i < count; i++) {
    const x = ((i + 0.5) / count - 0.5) * width * 0.88, [wrap, ribbon] = wraps[i % 3], tall = i % 2 ? 1.05 : 1.5;
    gift(b, x, 0.34, i % 2 ? 0.2 : -0.05, w * 0.92, tall, wrap, ribbon);
    if (i % 2) gift(b, x, 0.34 + tall, 0.1, w * 0.62, 0.72, wraps[(i + 1) % 3][0], wraps[(i + 1) % 3][1]);
  }
  for (const s of [-1, 1]) candyCane(b, s * width * 0.47, 0.3, -0.3, -s, 2.3, 0.15);
  return painted(b);
}

/** Rolling blocker: one big present on sleigh runners. */
export function sleighGift(width: number) {
  const b = new Facets();
  for (const s of [-1, 1]) {
    b.block(s * width * 0.36, 0.12, 0, 0.16, 0.16, 2.1, GOLD);
    b.block(s * width * 0.36, 0.34, 1.02, 0.16, 0.5, 0.16, GOLD);
  }
  const w = width * 0.92;
  b.block(0, 0.98, 0, w, 1.4, 1.6, 0x2f8f63);
  b.block(0, 1.62, 0, w * 1.05, 0.26, 1.74, 0x37a873);
  b.block(0, 1, 0, w * 0.2, 1.56, 1.8, CREAM);
  b.block(0, 1, 0, w * 1.08, 1.56, 0.36, CREAM);
  for (const s of [-1, 1]) b.gem(s * 0.36, 2.02, 0, 0.3, 0.72, RED, s * 0.3);
  b.gem(0, 1.9, 0, 0.2, 0.4, GOLD);
  return painted(b);
}

/** What falls into a red ring when the boss makes a delivery. Centred, so it can tumble. */
export function giftGeometry() {
  const b = new Facets();
  gift(b, 0, -0.6, 0, 1.25, 1.15, RED, CREAM);
  return b.geometry();
}

// ---------------------------------------------------------------------------
// Sky
// ---------------------------------------------------------------------------

/** Low enough to stand clear of the HUD on a phone. */
export const SLEIGH_MOON = { x: 17, y: 20, r: 9.5 };

/** Northern lights: soft curtains, each drawn as a fan of upright strokes. */
export function paintAurora(ctx: CanvasRenderingContext2D) {
  const curtains: [number, number, string][] = [[34, 15, '92,240,190'], [45, 19, '120,190,255'], [27, 9, '196,140,255']];
  for (const [base, tall, tint] of curtains) {
    for (let x = -120; x < 120; x += 1.5) {
      const y = base + Math.sin(x * 0.045 + tall) * 6 + Math.sin(x * 0.11) * 1.8;
      const up = tall * (0.6 + 0.4 * Math.sin(x * 0.21 + base));
      const glow = ctx.createLinearGradient(0, y, 0, y + up);
      glow.addColorStop(0, `rgba(${tint},0)`);
      glow.addColorStop(0.18, `rgba(${tint},0.3)`);
      glow.addColorStop(1, `rgba(${tint},0)`);
      ctx.fillStyle = glow;
      ctx.fillRect(x, y, 1.6, up);
    }
  }
}

/** A sleigh and four reindeer crossing the moon. */
export function paintSleigh(ctx: CanvasRenderingContext2D, color: string) {
  const { x, y } = SLEIGH_MOON;
  ctx.save();
  ctx.translate(x - 1.5, y - 1);
  ctx.rotate(0.2);
  ctx.fillStyle = ctx.strokeStyle = color;
  ctx.lineWidth = 0.22;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-6.6, 1.5);
  ctx.lineTo(-6.1, -0.4);
  ctx.lineTo(-3.4, -0.4);
  ctx.lineTo(-2.8, 1);
  ctx.lineTo(-3.7, 0.7);
  ctx.lineTo(-5.4, 0.8);
  ctx.fill();
  // Rider, hat and the sack behind
  ctx.beginPath();
  ctx.arc(-4.3, 1.2, 0.72, 0, 7);
  ctx.arc(-5.7, 1.5, 0.95, 0, 7);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-4.8, 1.8);
  ctx.lineTo(-4.7, 2.8);
  ctx.lineTo(-3.8, 1.8);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-6.6, -1);
  ctx.lineTo(-3, -1);
  ctx.quadraticCurveTo(-2.2, -0.9, -2.3, -0.2);
  ctx.moveTo(-3, 0.6);
  ctx.lineTo(7, 1);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const dx = -0.8 + i * 2.2, dy = 0.15 + (i % 2) * 0.25;
    ctx.beginPath();
    ctx.ellipse(dx, dy, 0.75, 0.36, 0, 0, 7);
    ctx.ellipse(dx + 1, dy + 0.85, 0.34, 0.24, -0.3, 0, 7);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(dx + 0.55, dy + 0.1);
    ctx.lineTo(dx + 0.9, dy + 0.8);
    for (const [from, to] of [[-0.5, -1.15], [-0.35, -0.65], [0.45, 0.95], [0.6, 1.35]]) {
      ctx.moveTo(dx + from, dy - 0.2);
      ctx.lineTo(dx + to, dy - 1.05);
    }
    ctx.moveTo(dx + 0.85, dy + 1);
    ctx.lineTo(dx + 0.6, dy + 1.75);
    ctx.moveTo(dx + 0.75, dy + 1.35);
    ctx.lineTo(dx + 1.1, dy + 1.7);
    ctx.stroke();
  }
  ctx.restore();
}

/** A dark line of firs along the foot of the painted hills. */
export function paintFirs(ctx: CanvasRenderingContext2D, color: string, rand: () => number) {
  ctx.fillStyle = color;
  for (let x = -90; x < 90; x += 2.2) {
    const foot = -6 + Math.min(20, Math.abs(x) * 0.16), tall = 5 + rand() * 6;
    for (let i = 0; i < 3; i++) {
      const y = foot + (tall * i) / 3.4, w = 1.9 - i * 0.45;
      ctx.beginPath();
      ctx.moveTo(x - w, y);
      ctx.lineTo(x, y + tall * 0.45);
      ctx.lineTo(x + w, y);
      ctx.fill();
    }
    ctx.fillRect(x - 1.9, -30, 3.8, foot + 30.2);
  }
}

// ---------------------------------------------------------------------------
// Bosses
// ---------------------------------------------------------------------------

/** A glass bauble the size of a wrecking ball, on a candy-cane haft. */
export function baubleMace(b: Facets) {
  for (let i = 0; i < 4; i++) b.block(0, -1.12 - i * 0.16, 0.42, 0.24, 0.17, 0.24, i % 2 ? RED : CREAM);
  b.loft(0, 0.42, 8, [
    [-3.12, 0, 0, RED], [-2.98, 0.36, 0.36, RED], [-2.68, 0.66, 0.66, CREAM], [-2.5, 0.71, 0.71, GOLD],
    [-2.42, 0.71, 0.71, RED], [-2.12, 0.58, 0.58, RED], [-1.9, 0.24, 0.24, GOLD], [-1.7, 0.24, 0.24, GOLD],
  ]);
  b.gem(0, -2.46, 1.08, 0.2, 0.5, LAMP);
}

/** A wrapped present strapped to each shoulder. */
export function giftPauldron(b: Facets, s: number) {
  gift(b, s * 1.26, 1.82, -0.05, 0.86, 0.72, s < 0 ? 0x2f8f63 : 0x3f74d8, s < 0 ? GOLD : CREAM);
}

/** Fur band, floppy point and bobble, worn over the great helm. */
export function bossHat(b: Facets) {
  b.loft(0, 0.1, 8, [[2.48, 0.68, 0.64, CREAM], [2.6, 0.75, 0.71, CREAM], [2.8, 0.7, 0.66, CREAM]]);
  b.loft(0, 0.1, 8, [
    [2.78, 0.6, 0.56, RED], [3.12, 0.5, 0.46, RED, 0.05], [3.5, 0.32, 0.3, RED, 0.24], [3.74, 0.18, 0.18, RED, 0.56], [3.76, 0.1, 0.1, RED, 0.8],
  ]);
  b.gem(0.92, 3.6, 0.1, 0.24, 0.48, CREAM);
}

/** Defeat: a present rises around the boss and the lid comes down on it. */
export function sculptGiftBox(box: Facets, lid: Facets) {
  const half = 2.1, tall = 5.2;
  for (const s of [-1, 1]) {
    box.block(s * half, tall / 2, 0, 0.22, tall, half * 2.1, RED);
    box.block(0, tall / 2, s * half, half * 2.1, tall, 0.22, RED);
    box.block(s * (half + 0.06), tall / 2, 0, 0.2, tall, 0.8, CREAM);
    box.block(0, tall / 2, s * (half + 0.06), 0.8, tall, 0.2, CREAM);
  }
  lid.block(0, 0.3, 0, half * 2.35, 0.62, half * 2.35, 0xe8364b);
  lid.block(0, 0.32, 0, half * 2.4, 0.66, 0.84, CREAM);
  lid.block(0, 0.32, 0, 0.84, 0.66, half * 2.4, CREAM);
  for (const s of [-1, 1]) {
    lid.gem(s * 0.85, 1.35, 0, 0.62, 1.7, GOLD, s * 0.7);
    lid.triangle([0, 0.7, 0.5], [s * 1.5, 0.7, 1.7], [s * 0.8, 0.7, 1.9], GOLD, 1, true);
  }
  lid.gem(0, 0.95, 0, 0.42, 0.8, LAMP);
}

// ---------------------------------------------------------------------------
// Deck
// ---------------------------------------------------------------------------

/** One gingerbread slab: a piped border on some, gumdrops on others. Sits under the lane paint. */
export function iceSlab(ctx: CanvasRenderingContext2D, x: number, y: number, W: number, H: number) {
  if ((x + y * 3) % 256 === 0) {
    ctx.strokeStyle = 'rgba(255,246,232,0.42)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i <= 13; i++) ctx.lineTo(x + 12 + i * 8, y + H / 2 + (i % 2 ? 7 : -7));
    ctx.stroke();
    return;
  }
  const drops = ['rgba(226,84,84,0.5)', 'rgba(255,214,110,0.5)', 'rgba(120,214,150,0.5)'];
  for (let i = 0; i < 3; i++) {
    const cx = x + W / 2 + (i - 1) * 24, cy = y + H / 2;
    ctx.fillStyle = drops[i];
    ctx.beginPath();
    ctx.arc(cx, cy, 6, 0, 7);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillRect(cx - 3, cy - 4, 3, 2);
  }
}
