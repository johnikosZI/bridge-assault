import { wearDeck } from './art/deck';
import { regimentRank } from './art/regiment';
import { paintGraveDeck } from './art/hollow';
import { drawFoam, drawTitanDeck } from './art/titanSurfaces';
import { AMMO_COLORS, isAmmo } from './mastery';
import * as THREE from 'three';
import { GAME_ASSET_BASE } from './assetBase';
import type { BiomeId, GateOp, CacheReward } from './types';

const FONT_STACK = '"Inter", "Segoe UI", system-ui, sans-serif';

// ---------------------------------------------------------------------------
// v2: photo detail (ambientCG Asphalt026B and Rock030, CC0), pre-converted to grey around 50%
// so an "overlay" blend adds real grit and cracks without changing each biome's palette.
// Loaded at startup; a stage built before they arrive falls back to the procedural noise.
// ---------------------------------------------------------------------------

function loadDetail(path: string): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  const img = new Image();
  img.decoding = 'async';
  img.src = `${GAME_ASSET_BASE}${path}`;
  return img;
}
const DECK_DETAIL = loadDetail('textures/deck-detail.webp');
const ROCK_DETAIL = loadDetail('textures/rock-detail.webp');
const DECK_DETAIL_STRENGTH: Record<BiomeId, number> = {
  canyon: 0.13,
  magma: 0.19,
  frost: 0.16,
  toxic: 0.14,
  crimson: 0.18,
  hollow: 0.17,
  titan: 0.17,
  holiday: 0.12,
};

/** Resolves once both detail photos have loaded (or failed), or after `timeoutMs`. */
export function detailTexturesReady(timeoutMs = 1500): Promise<void> {
  const waits = [DECK_DETAIL, ROCK_DETAIL].map(img =>
    !img || img.complete ? Promise.resolve() : img.decode().catch(() => {})
  );
  return Promise.race([
    Promise.all(waits).then(() => {}),
    new Promise<void>(resolve => setTimeout(resolve, timeoutMs)),
  ]);
}

function detailReady(img: HTMLImageElement | null): img is HTMLImageElement {
  return !!img && img.complete && img.naturalWidth > 0;
}

/** Overlays a grey detail photo across the whole canvas. Returns false if it hasn't loaded yet. */
function drawDetail(ctx: CanvasRenderingContext2D, img: HTMLImageElement | null, size: number, alpha: number): boolean {
  if (!detailReady(img)) return false;
  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, 0, 0, size, size);
  ctx.restore();
  return true;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

/** Shrinks the font until `text` fits inside `maxWidth`, leaves ctx.font set, returns the px size used. */
function fitFont(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  startPx: number,
  minPx: number
): number {
  let size = startPx;
  ctx.font = `900 ${size}px ${FONT_STACK}`;
  while (size > minPx && ctx.measureText(text).width > maxWidth) {
    size -= 2;
    ctx.font = `900 ${size}px ${FONT_STACK}`;
  }
  return size;
}

// ---------------------------------------------------------------------------
// Biome themes
// ---------------------------------------------------------------------------

export interface BiomeTheme {
  id: BiomeId;
  label: string;
  accentCss: string;
  sky: number;
  fog: number;
  fogDensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  sun: number;
  sunIntensity: number;
  rim: number;
  rimIntensity: number;
  curb: number;
  rockTint: number;
  pillar: number;
  glowA: number;
  glowB: number;
  haze: number | null;
  hazeOpacity: number;
  /** Tint per bridge of the world, where the shared dawn-to-dusk cycle would not fit. */
  hours?: number[];
}

export const BIOME_ORDER: BiomeId[] = ['canyon', 'magma', 'frost', 'toxic', 'crimson', 'hollow', 'titan'];

export const BIOME_THEMES: Record<BiomeId, BiomeTheme> = {
  canyon: {
    id: 'canyon',
    label: 'Canyon',
    accentCss: '#e0a85a',
    sky: 0x221f1c,
    fog: 0xffb16c,
    fogDensity: 0.010,
    hemiSky: 0xfff1d6,
    hemiGround: 0x3b4459,
    hemiIntensity: 0.94,
    sun: 0xffe9c2,
    sunIntensity: 1.55,
    rim: 0x52a8ff,
    rimIntensity: 0.55,
    curb: 0x7d7466,
    rockTint: 0x6b6359,
    pillar: 0x5c554c,
    glowA: 0x4ef0e0,
    glowB: 0xffaa33,
    haze: null,
    hazeOpacity: 0,
  },
  magma: {
    id: 'magma',
    label: 'Magma',
    accentCss: '#ff6a2a',
    sky: 0x1c0b06,
    fog: 0xbf4939,
    fogDensity: 0.0102,
    hemiSky: 0xffece4,
    hemiGround: 0x8a2f0c,
    hemiIntensity: 0.96,
    sun: 0xffd5aa,
    sunIntensity: 1.5,
    rim: 0xff5a1e,
    rimIntensity: 0.75,
    curb: 0x3d312d,
    rockTint: 0x43332d,
    pillar: 0x241c1b,
    glowA: 0xff6a1e,
    glowB: 0xffc23a,
    haze: 0xff5a14,
    hazeOpacity: 0.2,
  },
  frost: {
    id: 'frost',
    label: 'Frost',
    accentCss: '#7fd8ff',
    sky: 0x1b2c3f,
    fog: 0x96e2ff,
    fogDensity: 0.0108,
    hemiSky: 0xeaf8ff,
    hemiGround: 0x4f7396,
    hemiIntensity: 1.05,
    sun: 0xe6f5ff,
    sunIntensity: 1.5,
    rim: 0x7fd0ff,
    rimIntensity: 0.75,
    curb: 0xa9c6d8,
    rockTint: 0xa8c4d8,
    pillar: 0x7f9cb3,
    glowA: 0x7fe9ff,
    glowB: 0xc9f6ff,
    haze: 0xdff4ff,
    hazeOpacity: 0.3,
  },
  toxic: {
    id: 'toxic',
    label: 'Toxic',
    accentCss: '#7dff4a',
    sky: 0x0b130c,
    fog: 0x86cd78,
    fogDensity: 0.0105,
    hemiSky: 0xdfffd6,
    hemiGround: 0x23661f,
    hemiIntensity: 0.95,
    sun: 0xeaffd6,
    sunIntensity: 1.4,
    rim: 0x58ff5a,
    rimIntensity: 0.7,
    curb: 0x3e463c,
    rockTint: 0x36443a,
    pillar: 0x2a302c,
    glowA: 0x7dff4a,
    glowB: 0xc8ff3a,
    haze: 0x58ff3a,
    hazeOpacity: 0.18,
  },
  crimson: {
    id: 'crimson',
    label: 'Crimson',
    accentCss: '#ffcc4d',
    sky: 0x170a10,
    fog: 0xed6b79,
    fogDensity: 0.010,
    hemiSky: 0xffe6cc,
    hemiGround: 0x54192a,
    hemiIntensity: 0.96,
    sun: 0xffdca8,
    sunIntensity: 1.52,
    rim: 0xff3a5a,
    rimIntensity: 0.62,
    curb: 0x2e2026,
    rockTint: 0x3a2830,
    pillar: 0x21171c,
    glowA: 0xffcc4d,
    glowB: 0xff3a4a,
    haze: 0x7a0c22,
    hazeOpacity: 0.16,
  },
  hollow: {
    id: 'hollow',
    label: 'Hollow',
    accentCss: '#9dffd2',
    sky: 0x0b0d2c,
    fog: 0x5a5fa8,
    fogDensity: 0.010,
    hemiSky: 0xe3e9ff,
    hemiGround: 0x3a3a6c,
    hemiIntensity: 1.05,
    sun: 0xe9eeff,
    sunIntensity: 1.5,
    rim: 0x8dffd0,
    rimIntensity: 0.62,
    curb: 0x2a2d48,
    rockTint: 0x34375a,
    pillar: 0x1d1f38,
    glowA: 0x9dffd2,
    glowB: 0x8a7dff,
    haze: 0xa3aae6,
    hazeOpacity: 0.62,
    // Always night: moonrise, violet, clear blue, teal, mist, deep blue, witching hour.
    hours: [0, 0x6a4f9e, 0x4a64a8, 0x3f7f96, 0x7f86b8, 0x2f3f8c, 0x5a3590],
  },
  titan: {
    id: 'titan',
    label: 'Titan',
    accentCss: '#4fdcc6',
    sky: 0x0b2a30,
    fog: 0x6ba59f,
    fogDensity: 0.0098,
    hemiSky: 0xe6f7f0,
    hemiGround: 0x2a4a4c,
    hemiIntensity: 0.98,
    sun: 0xffe6b8,
    sunIntensity: 1.5,
    rim: 0x5fe6d0,
    rimIntensity: 0.6,
    curb: 0x45686b,
    rockTint: 0x4a6a6a,
    pillar: 0x22393e,
    glowA: 0x5fe0cc,
    glowB: 0xffb85a,
    haze: null,
    hazeOpacity: 0,
  },
  holiday: {
    id: 'holiday',
    label: 'Holiday',
    accentCss: '#ffe08a',
    sky: 0x0a1238,
    fog: 0x5673b8,
    fogDensity: 0.0098,
    hemiSky: 0xeaf1ff,
    hemiGround: 0x4a4668,
    hemiIntensity: 1.05,
    sun: 0xfff2d6,
    sunIntensity: 1.5,
    rim: 0xffc27a,
    rimIntensity: 0.6,
    curb: 0x35457c,
    rockTint: 0x6b83b8,
    pillar: 0x24305c,
    glowA: 0xffd977,
    glowB: 0xff6a5e,
    haze: null,
    hazeOpacity: 0,
    // Always a clear night: blue, violet, teal, rose, midnight.
    hours: [0, 0x5b4aa6, 0x2f6f96, 0x7d5590, 0x27327c, 0, 0],
  },
};

/** Lane divider positions as a 0..1 fraction across the deck texture. */
function laneDividerFractions(laneCount: 2 | 3): number[] {
  if (laneCount === 2) return [0.5];
  // 12.6m deck, lanes at -3.8 / 0 / +3.8 -> boundaries at +-1.9m
  return [(6.3 - 1.9) / 12.6, (6.3 + 1.9) / 12.6];
}

function laneCenterFractions(laneCount: 2 | 3): number[] {
  if (laneCount === 2) return [(4.5 - 2.15) / 9, (4.5 + 2.15) / 9];
  return [(6.3 - 3.8) / 12.6, 0.5, (6.3 + 3.8) / 12.6];
}

interface DeckStyle {
  stops: Array<[number, string]>;
  noiseLight: string;
  noiseDark: string;
  groove: string;
  seam: string;
  seamHighlight: string;
  crack: string;
  crackGlow: string | null;
}

const DECK_STYLES: Record<BiomeId, DeckStyle> = {
  canyon: {
    stops: [
      [0, '#795044'],
      [0.18, '#c38a69'],
      [0.5, '#e3ae7b'],
      [0.82, '#c88c64'],
      [1, '#734339'],
    ],
    noiseLight: 'rgba(255,244,210,0.06)',
    noiseDark: 'rgba(25,20,14,0.09)',
    groove: 'rgba(35, 30, 24, 0.24)',
    seam: 'rgba(40, 36, 32, 0.5)',
    seamHighlight: 'rgba(235, 220, 185, 0.16)',
    crack: 'rgba(32, 26, 20, 0.35)',
    crackGlow: null,
  },
  magma: {
    stops: [
      [0, '#231927'],
      [0.2, '#4f3b4d'],
      [0.5, '#614854'],
      [0.8, '#4f3b4d'],
      [1, '#231927'],
    ],
    noiseLight: 'rgba(255,170,110,0.05)',
    noiseDark: 'rgba(0,0,0,0.16)',
    groove: 'rgba(10, 6, 5, 0.5)',
    seam: 'rgba(255, 96, 20, 0.85)',
    seamHighlight: 'rgba(255, 210, 110, 0.55)',
    crack: 'rgba(255, 110, 24, 0.9)',
    crackGlow: '#ff8a1e',
  },
  frost: {
    stops: [
      [0, '#6f93ad'],
      [0.2, '#a9cbe0'],
      [0.5, '#c5e0ee'],
      [0.8, '#a9cbe0'],
      [1, '#6f93ad'],
    ],
    noiseLight: 'rgba(255,255,255,0.12)',
    noiseDark: 'rgba(40,80,120,0.07)',
    groove: 'rgba(60, 100, 140, 0.26)',
    seam: 'rgba(40, 150, 220, 0.75)',
    seamHighlight: 'rgba(225, 250, 255, 0.7)',
    crack: 'rgba(240, 252, 255, 0.6)',
    crackGlow: null,
  },
  toxic: {
    stops: [
      [0, '#122029'],
      [0.2, '#28414c'],
      [0.5, '#48616a'],
      [0.8, '#28414c'],
      [1, '#122029'],
    ],
    noiseLight: 'rgba(170,255,150,0.04)',
    noiseDark: 'rgba(0,0,0,0.14)',
    groove: 'rgba(8, 12, 8, 0.55)',
    seam: 'rgba(120, 255, 74, 0.9)',
    seamHighlight: 'rgba(210, 255, 170, 0.5)',
    crack: 'rgba(110, 255, 80, 0.5)',
    crackGlow: '#6dff4a',
  },
  crimson: {
    stops: [
      [0, '#120b0f'],
      [0.2, '#231920'],
      [0.5, '#2b1f27'],
      [0.8, '#231920'],
      [1, '#120b0f'],
    ],
    noiseLight: 'rgba(255,220,170,0.035)',
    noiseDark: 'rgba(0,0,0,0.14)',
    groove: 'rgba(214, 168, 62, 0.42)',
    seam: 'rgba(240, 192, 64, 0.95)',
    seamHighlight: 'rgba(255, 240, 180, 0.6)',
    crack: 'rgba(214, 168, 62, 0.28)',
    crackGlow: null,
  },
  hollow: {
    stops: [
      [0, '#2a2c4a'],
      [0.2, '#4a5074'],
      [0.5, '#5b6288'],
      [0.8, '#4a5074'],
      [1, '#2a2c4a'],
    ],
    noiseLight: 'rgba(214,224,255,0.06)',
    noiseDark: 'rgba(10,8,34,0.13)',
    groove: 'rgba(22, 20, 54, 0.4)',
    seam: 'rgba(150, 240, 206, 0.7)',
    seamHighlight: 'rgba(225, 255, 242, 0.55)',
    crack: 'rgba(20, 18, 50, 0.45)',
    crackGlow: null,
  },
  titan: {
    stops: [
      [0, '#26383a'],
      [0.18, '#465c5a'],
      [0.5, '#5d726c'],
      [0.82, '#465c5a'],
      [1, '#26383a'],
    ],
    noiseLight: 'rgba(225,245,225,0.06)',
    noiseDark: 'rgba(4,16,18,0.13)',
    groove: 'rgba(10, 26, 30, 0.42)',
    seam: 'rgba(196, 128, 54, 0.95)',
    seamHighlight: 'rgba(255, 216, 146, 0.6)',
    crack: 'rgba(8, 24, 28, 0.55)',
    crackGlow: null,
  },
  holiday: {
    stops: [
      [0, '#5c3524'],
      [0.18, '#8d5a3a'],
      [0.5, '#a56c46'],
      [0.82, '#8d5a3a'],
      [1, '#5c3524'],
    ],
    noiseLight: 'rgba(255,236,206,0.07)',
    noiseDark: 'rgba(48,20,10,0.12)',
    groove: 'rgba(255, 242, 224, 0.2)',
    seam: 'rgba(255, 244, 228, 0.9)',
    seamHighlight: 'rgba(255, 255, 255, 0.72)',
    crack: 'rgba(58, 26, 14, 0.3)',
    crackGlow: null,
  },
};

export function createBridgeTexture(biome: BiomeId = 'canyon', laneCount: 2 | 3 = 2): THREE.CanvasTexture {
  const S = 512;
  const [canvas, ctx] = makeCanvas(S, S);
  const style = DECK_STYLES[biome];

  const grad = ctx.createLinearGradient(0, 0, S, 0);
  for (const [stop, color] of style.stops) grad.addColorStop(stop, color);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  // Biome-specific surface pattern underneath the shared noise / grooves
  if (biome === 'toxic') {
    // Dark iron grating: glowing acid visible through the perforations
    for (let y = 4; y < S; y += 16) {
      for (let x = 4; x < S; x += 16) {
        if (x > 60 && x < S - 60) continue;
        ctx.fillStyle = (x + y) % 32 === 8 ? 'rgba(96, 255, 70, 0.3)' : 'rgba(70, 220, 60, 0.17)';
        ctx.fillRect(x, y, 8, 8);
      }
    }
    // Riveted plate seams
    ctx.fillStyle = 'rgba(12, 16, 12, 0.55)';
    for (let y = 0; y < S; y += 128) ctx.fillRect(0, y, S, 6);
  } else if (biome === 'crimson') {
    // Polished obsidian marble tiles + a royal crimson runner down every lane
    for (let ty = 0; ty < 8; ty++) {
      for (let tx = 0; tx < 8; tx++) {
        ctx.fillStyle = (tx + ty) % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.16)';
        ctx.fillRect(tx * 64, ty * 64, 64, 64);
      }
    }
    const runnerHalf = laneCount === 3 ? 34 : 46;
    for (const f of laneCenterFractions(laneCount)) {
      const cx = f * S;
      ctx.fillStyle = 'rgba(150, 16, 34, 0.55)';
      ctx.fillRect(cx - runnerHalf, 0, runnerHalf * 2, S);
      ctx.fillStyle = 'rgba(240, 192, 64, 0.8)';
      ctx.fillRect(cx - runnerHalf, 0, 3, S);
      ctx.fillRect(cx + runnerHalf - 3, 0, 3, S);
    }
  } else if (biome === 'titan') {
    drawTitanDeck(ctx, S, laneCenterFractions(laneCount));
  } else if (biome === 'frost') {
    // Frosted ice sheets with pale rime patches
    for (let i = 0; i < 26; i++) {
      const x = Math.random() * S;
      const y = Math.random() * S;
      const r = 26 + Math.random() * 60;
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,0.2)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  } else if (biome === 'hollow') {
    paintGraveDeck(ctx, S);
  } else if (biome === 'magma') {
    // Scorched basalt plates with ember flecks
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255, 120, 30, 0.55)' : 'rgba(255, 200, 80, 0.5)';
      ctx.fillRect(Math.random() * S, Math.random() * S, 2 + Math.random() * 2, 2 + Math.random() * 2);
    }
  }

  // Surface texture: photo grit when available, with lighter procedural speckle on top
  const hasDeckDetail = drawDetail(ctx, DECK_DETAIL, S, DECK_DETAIL_STRENGTH[biome]);
  for (let i = 0; i < (hasDeckDetail ? 1100 : 1800); i++) {
    const x = Math.random() * S;
    const y = Math.random() * S;
    const r = 1 + Math.random() * 3.5;
    ctx.fillStyle = Math.random() > 0.5 ? style.noiseLight : style.noiseDark;
    ctx.fillRect(x, y, r, r);
  }

  wearDeck(ctx, S, biome, laneCenterFractions(laneCount));

  if (biome === 'frost') {
    // Long skate marks run across the continuous sheet of ice.
    ctx.strokeStyle = 'rgba(240, 252, 255, 0.55)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 38; i++) {
      const x = Math.random() * S;
      const y = Math.random() * S;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 8 + Math.random() * 16, y + 22 + Math.random() * 36);
      ctx.stroke();
    }
  } else {
    // Horizontal mortar grooves / tile seams
    ctx.strokeStyle = style.groove;
    ctx.lineWidth = 2;
    for (let y = 0; y < S; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(S, y);
      ctx.stroke();
    }
  }

  // Cracks (glowing lava / acid veins on magma & toxic)
  ctx.save();
  ctx.strokeStyle = style.crack;
  ctx.lineWidth = style.crackGlow ? 2.2 : 1.5;
  if (style.crackGlow) {
    ctx.shadowColor = style.crackGlow;
    ctx.shadowBlur = 9;
  }
  const crackCount = style.crackGlow ? 11 : 14;
  for (let c = 0; c < crackCount; c++) {
    let cx = 24 + Math.random() * (S - 48);
    let cy = Math.random() * S;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 4; s++) {
      cx += (Math.random() - 0.5) * 34;
      cy += (Math.random() - 0.5) * 34;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Lane dividing lines: 1 seam for 2-lane bridges, 2 seams for 3-lane bridges
  for (const f of laneDividerFractions(laneCount)) {
    const x = Math.round(f * S);
    ctx.fillStyle = style.seam;
    ctx.fillRect(x - 4, 0, 8, S);
    ctx.fillStyle = style.seamHighlight;
    ctx.fillRect(x + 4, 0, 3, S);
    // Dashed bright lane paint so the lanes read instantly on phones
    ctx.fillStyle = style.seamHighlight;
    for (let y = 10; y < S; y += 64) {
      ctx.fillRect(x - 2, y, 4, 30);
    }
  }

  // Staggered paving blocks, chamfer highlights and inlaid brass lane studs.
  for (let y = 0; y < S; y += 64) {
    for (let x = y % 128 ? -64 : 0; x < S; x += 128) {
      ctx.fillStyle = 'rgba(21,10,29,0.24)';
      ctx.fillRect(x, y, 2, 64);
      ctx.fillRect(x, y, 128, 2);
      ctx.fillStyle = 'rgba(255,240,205,0.23)';
      ctx.fillRect(x+2, y+2, 126, 2);
      ctx.fillRect(x+2, y+2, 2, 62);
    }
    for (const f of laneDividerFractions(laneCount)) {
      ctx.save();
      ctx.translate(S*f, y+32);
      ctx.scale(1, 0.8);
      ctx.rotate(Math.PI/4);
      ctx.fillStyle = '#392a39';
      ctx.fillRect(-7,-7,14,14);
      ctx.fillStyle = biome === 'frost' ? '#caffff' : biome === 'hollow' ? '#e6fff4' : biome === 'holiday' ? '#8ff0b4' : '#ffcf69';
      ctx.fillRect(-4,-4,8,8);
      ctx.restore();
    }
  }
  for (const side of [1,-1]) {
    ctx.save();
    if (side === -1) { ctx.translate(S,0); ctx.scale(-1,1); }
    const shade = ctx.createLinearGradient(0,0,68,0);
    shade.addColorStop(0,'rgba(20,8,30,0.68)');
    shade.addColorStop(1,'rgba(20,8,30,0)');
    ctx.fillStyle = shade;
    ctx.fillRect(0,0,68,S);
    ctx.fillStyle = '#281d32aa';
    ctx.fillRect(12,0,18,S);
    ctx.fillStyle = biome === 'frost' ? '#9aedff' : biome === 'hollow' ? '#a9b2dc' : biome === 'holiday' ? '#fff2e0' : '#eda950';
    ctx.fillRect(14,0,2,S);
    ctx.fillRect(26,0,2,S);
    for (let y = 0; y < S; y += 16) ctx.fillRect(18,y+2,6,4);
    ctx.restore();
  }

  // Edge gutters beside each curb
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(0, 0, 10, S);
  ctx.fillRect(S - 10, 0, 10, S);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.repeat.set(1, 14);
  tex.anisotropy = 4;
  return tex;
}

export function createRockTexture(biome: BiomeId = 'canyon'): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const base: Record<BiomeId, [number, number, number]> = {
    canyon: [71, 67, 63],
    magma: [44, 32, 28],
    frost: [150, 178, 200],
    toxic: [38, 48, 40],
    crimson: [42, 28, 34],
    hollow: [40, 43, 66],
    titan: [44, 66, 70],
    holiday: [128, 146, 186],
  };
  const [r, g, b] = base[biome];
  ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
  ctx.fillRect(0, 0, 256, 256);

  const hasRockDetail = drawDetail(ctx, ROCK_DETAIL, 256, biome === 'frost' ? 0.35 : 0.6);
  for (let i = 0; i < (hasRockDetail ? 380 : 600); i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const w = 6 + Math.random() * 26;
    const h = 4 + Math.random() * 14;
    const d = Math.floor(Math.random() * 38) - 12;
    ctx.fillStyle = `rgb(${r + d}, ${g + d}, ${b + d})`;
    ctx.fillRect(x, y, w, h);
  }

  // Accent veins: lava seams, frost streaks, acid drips, gold filigree
  const vein: Record<BiomeId, string | null> = {
    canyon: null,
    magma: 'rgba(255, 110, 30, 0.75)',
    frost: 'rgba(245, 252, 255, 0.7)',
    toxic: 'rgba(120, 255, 80, 0.55)',
    crimson: 'rgba(230, 180, 70, 0.55)',
    hollow: 'rgba(150, 255, 208, 0.4)',
    titan: 'rgba(72, 170, 152, 0.5)',
    holiday: 'rgba(248, 252, 255, 0.7)',
  };
  const veinColor = vein[biome];
  if (veinColor) {
    ctx.strokeStyle = veinColor;
    ctx.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      let x = Math.random() * 256;
      let y = Math.random() * 256;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < 4; s++) {
        x += (Math.random() - 0.5) * 50;
        y += 14 + Math.random() * 30;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Glowing chasm floor far below the bridge: lava, icy mist, acid, marble & gold, or dark canyon rock. */
export function createChasmTexture(biome: BiomeId): THREE.CanvasTexture {
  const S = 256;
  const [canvas, ctx] = makeCanvas(S, S);

  const blobs = (count: number, colors: string[], minR: number, maxR: number) => {
    for (let i = 0; i < count; i++) {
      const x = Math.random() * S;
      const y = Math.random() * S;
      const r = minR + Math.random() * (maxR - minR);
      const g = ctx.createRadialGradient(x, y, 1, x, y, r);
      g.addColorStop(0, colors[i % colors.length]);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  };
  const veins = (count: number, color: string, width: number, glow: string | null) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    if (glow) {
      ctx.shadowColor = glow;
      ctx.shadowBlur = 12;
    }
    for (let i = 0; i < count; i++) {
      let x = Math.random() * S;
      let y = Math.random() * S;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < 5; s++) {
        x += (Math.random() - 0.5) * 70;
        y += (Math.random() - 0.5) * 70;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  };

  if (biome === 'magma') {
    ctx.fillStyle = '#2a0d05';
    ctx.fillRect(0, 0, S, S);
    blobs(16, ['rgba(255,120,20,0.85)', 'rgba(255,70,10,0.8)', 'rgba(255,190,60,0.7)'], 22, 64);
    veins(26, 'rgba(255, 150, 40, 0.95)', 4, '#ffb347');
    blobs(14, ['rgba(20,8,4,0.85)'], 14, 34);
  } else if (biome === 'frost') {
    ctx.fillStyle = '#7fa8c6';
    ctx.fillRect(0, 0, S, S);
    blobs(26, ['rgba(255,255,255,0.75)', 'rgba(215,240,255,0.7)', 'rgba(170,215,245,0.6)'], 26, 80);
    veins(8, 'rgba(255,255,255,0.5)', 2, null);
  } else if (biome === 'toxic') {
    ctx.fillStyle = '#0f4a12';
    ctx.fillRect(0, 0, S, S);
    blobs(20, ['rgba(120,255,60,0.85)', 'rgba(60,220,40,0.8)', 'rgba(200,255,90,0.7)'], 20, 62);
    veins(14, 'rgba(190, 255, 110, 0.8)', 3, '#8dff4a');
    // Bubbles
    ctx.strokeStyle = 'rgba(220,255,180,0.7)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 30; i++) {
      ctx.beginPath();
      ctx.arc(Math.random() * S, Math.random() * S, 2 + Math.random() * 5, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (biome === 'titan') {
    // Foam lace only: the sea's own colour, swell and light come from its shader (art/titanSea.ts).
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, S, S);
    drawFoam(ctx, S);
  } else if (biome === 'crimson') {
    ctx.fillStyle = '#12080d';
    ctx.fillRect(0, 0, S, S);
    blobs(12, ['rgba(120,14,34,0.7)', 'rgba(70,10,24,0.7)'], 30, 80);
    veins(22, 'rgba(232, 184, 72, 0.85)', 1.6, '#f0c040');
  } else if (biome === 'holiday') {
    // A snowed-in valley under the moon, with a few lit windows
    ctx.fillStyle = '#33509a';
    ctx.fillRect(0, 0, S, S);
    blobs(24, ['rgba(214,228,255,0.55)', 'rgba(120,152,220,0.55)', 'rgba(38,56,122,0.6)'], 24, 74);
    blobs(9, ['rgba(255,222,140,0.7)'], 4, 9);
  } else if (biome === 'hollow') {
    // Moonlit fog pooled in the ravine
    ctx.fillStyle = '#23265c';
    ctx.fillRect(0, 0, S, S);
    blobs(22, ['rgba(128,138,214,0.5)', 'rgba(74,66,150,0.6)', 'rgba(150,232,214,0.26)'], 26, 78);
  } else {
    ctx.fillStyle = '#217b89';
    ctx.fillRect(0, 0, S, S);
    blobs(14, ['rgba(95,226,224,0.55)', 'rgba(27,57,81,0.6)'], 24, 70);
    veins(8, 'rgba(90, 80, 68, 0.35)', 2, null);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.repeat.set(5, 9);
  return tex;
}

/** Repeating ground chevrons ("^" pointing toward +v) used for charger rush arrows and obstacle danger decals. */
export function createChevronTexture(color: string, glow: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.clearRect(0, 0, 128, 128);
  ctx.strokeStyle = color;
  ctx.lineWidth = 16;
  ctx.lineJoin = 'miter';
  ctx.lineCap = 'butt';
  ctx.shadowColor = glow;
  ctx.shadowBlur = 10;
  for (const baseY of [58, 122]) {
    ctx.beginPath();
    ctx.moveTo(12, baseY);
    ctx.lineTo(64, baseY - 46);
    ctx.lineTo(116, baseY);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------------------------------------------------------------------------
// Math gates
// ---------------------------------------------------------------------------

/** Single-line label used for floating popups. */
export function formatGateLabel(op: GateOp, value: number): string {
  if (op === 'mystery') return '?';
  if (op === 'mul') {
    return Number.isInteger(value) ? `×${value}` : `×${value.toFixed(1)}`;
  }
  if (op === 'firerate') {
    return `FIRE RATE +${value}%`;
  }
  if (op === 'damage') {
    return `DAMAGE +${value}%`;
  }
  if (value >= 0) return `+${value}`;
  return `${value}`;
}

/** Card layout: optional small title line + big value line (FIRE RATE / +25%). */
export function gateLabelLines(op: GateOp, value: number): { title: string | null; main: string } {
  if (op === 'firerate') return { title: 'FIRE RATE', main: `+${value}%` };
  if (op === 'damage') return { title: 'DAMAGE', main: `+${value}%` };
  return { title: null, main: formatGateLabel(op, value) };
}

export function isGatePositive(op: GateOp, value: number): boolean {
  if (op === 'mystery') return true;
  if (op === 'mul') return value > 1;
  return value >= 0;
}

export interface GateDrawOptions {
  compact?: boolean;
  shootable?: boolean;
  isMaxed?: boolean;
  moving?: boolean;
  noNumber?: boolean;
}

export function drawGateCanvas(
  canvas: HTMLCanvasElement,
  op: GateOp,
  value: number,
  opts: GateDrawOptions = {}
): void {
  const compact = Boolean(opts.compact);
  const shootable = Boolean(opts.shootable);
  const isMaxed = Boolean(opts.isMaxed);
  const moving = Boolean(opts.moving);

  if (op === 'mystery') {
    drawMysteryCanvas(canvas, value, moving);
    return;
  }

  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const positive = isGatePositive(op, value);
  const rim = isMaxed ? '#ffe978' : positive ? '#77fcff' : '#ffad66';
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, positive ? '#18c9ff' : '#ff5745');
  grad.addColorStop(0.42, positive ? '#086bee' : '#dc1744');
  grad.addColorStop(1, positive ? '#04237a' : '#670d33');
  const borderWidth = compact ? 6 : 5;
  ctx.fillStyle = '#081431';
  ctx.fillRect(0,0,w,h);
  ctx.beginPath();
  ctx.moveTo(6,24);
  ctx.lineTo(24,6);
  ctx.lineTo(w-24,6);
  ctx.lineTo(w-6,24);
  ctx.lineTo(w-6,h-24);
  ctx.lineTo(w-24,h-6);
  ctx.lineTo(24,h-6);
  ctx.lineTo(6,h-24);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = rim;
  ctx.lineWidth = borderWidth;
  ctx.stroke();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#ffffff12';
  for (let x = -h; x < w; x += 45) {
    ctx.beginPath();
    ctx.moveTo(x,h);
    ctx.lineTo(x+h*0.56,0);
    ctx.lineTo(x+h*0.56+14,0);
    ctx.lineTo(x+14,h);
    ctx.fill();
  }
  ctx.restore();
  if (compact && !moving && op === 'add' && Math.abs(value) < 10) {
    // Wing stripes leave the number clear even in a dense staircase.
    for (const side of [-1,1]) {
      ctx.save();
      ctx.translate(side === 1 ? 0 : w,h/2);
      ctx.scale(side,1);
      ctx.fillStyle = rim;
      for (const x of [24,48]) {
        ctx.beginPath();
        ctx.moveTo(x,-26);
        ctx.lineTo(x+12,-26);
        ctx.lineTo(x+32,0);
        ctx.lineTo(x+12,26);
        ctx.lineTo(x,26);
        ctx.lineTo(x+20,0);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // Side arrows marking a moving (oscillating) gate
  const arrowReserve = moving && !compact ? 26 : 0;
  if (arrowReserve > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    const ay = h / 2;
    ctx.beginPath();
    ctx.moveTo(18, ay);
    ctx.lineTo(36, ay - 13);
    ctx.lineTo(36, ay + 13);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w - 18, ay);
    ctx.lineTo(w - 36, ay - 13);
    ctx.lineTo(w - 36, ay + 13);
    ctx.closePath();
    ctx.fill();
  }

  const { title, main } = gateLabelLines(op, value);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';

  const strokeWidth = compact ? 13 : 11;
  // Safe text box: inside the highlight border, clear of the outline stroke and any moving arrows
  const innerPad = 8 + borderWidth + 6;
  const maxTextWidth = w - (innerPad + arrowReserve) * 2 - strokeWidth;
  const captionH = shootable && !compact ? 34 : 0;
  const topY = innerPad;
  const bottomY = h - innerPad - captionH;
  const boxH = bottomY - topY;

  if (opts.noNumber) {
    if (captionH > 0) {
      const caption = isMaxed ? '★ MAXED' : '▲ SHOOT TO CHARGE';
      fitFont(ctx, caption, w - innerPad * 2 - 6, 22, 12);
      ctx.fillStyle = isMaxed ? '#ffea75' : positive ? '#d8f6ff' : '#ffe2b8';
      ctx.fillText(caption, w / 2, h - innerPad - captionH * 0.42);
    }
    return;
  }

  const drawLine = (text: string, cy: number, startPx: number, minPx: number, maxPx: number, stroke: number) => {
    fitFont(ctx, text, maxTextWidth, Math.min(startPx, maxPx), minPx);
    ctx.lineWidth = stroke;
    ctx.strokeStyle = 'rgba(7, 17, 36, 0.88)';
    ctx.strokeText(text, w / 2, cy);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, w / 2, cy);
  };

  if (title) {
    // 2-line layout: small bold title on top, big bold value underneath
    const titleH = boxH * 0.3;
    const mainH = boxH - titleH;
    drawLine(title, topY + titleH * 0.58, 34, 16, titleH * 0.95, 7);
    drawLine(main, topY + titleH + mainH * 0.5, 96, 30, mainH * 0.92, strokeWidth);
  } else {
    const start = compact ? 83 : main.length > 3 ? 84 : 96;
    drawLine(main, compact ? h / 2 + 2 : topY + boxH * 0.5 + 3, start, 28, boxH * 0.86, strokeWidth);
  }

  if (captionH > 0) {
    const caption = isMaxed ? '★ MAXED' : '▲ SHOOT TO CHARGE';
    fitFont(ctx, caption, w - innerPad * 2 - 6, 22, 12);
    ctx.fillStyle = isMaxed ? '#ffea75' : positive ? '#d8f6ff' : '#ffe2b8';
    ctx.fillText(caption, w / 2, h - innerPad - captionH * 0.42);
  }
}

/** `?` gate cards: frame 0 is a bare `?`, frames 1-6 are the prizes in roulette order. */
export const MYSTERY_REEL: Array<{ icon: string; word: string }> = [
  { icon: '?', word: 'MYSTERY' },
  { icon: '\u{1F9BE}', word: 'TITAN SQUAD' },
  { icon: '\u2604\uFE0F', word: 'METEOR STRIKE' },
  { icon: '\u26A1', word: 'TESLA STORM' },
  { icon: '\u{1F4B0}', word: 'JACKPOT' },
  { icon: '\u{1F480}', word: 'AMBUSH SURGE' },
  { icon: '\u{1F680}', word: 'OVERDRIVE +60%' },
];

/**
 * Add this to a frame number for the LOCKED look of the same prize: a gate that cannot be re-rolled
 * (Boot Camp, full-deck freebies) and says so instead of inviting the squad to shoot it.
 */
export const MYSTERY_LOCKED_FRAME = 100;

function splitMysteryFrame(frame: number): { index: number; locked: boolean } {
  const rounded = Math.round(frame);
  const locked = rounded >= MYSTERY_LOCKED_FRAME;
  const raw = locked ? rounded - MYSTERY_LOCKED_FRAME : rounded;
  return { index: ((raw % MYSTERY_REEL.length) + MYSTERY_REEL.length) % MYSTERY_REEL.length, locked };
}

/**
 * Purple & gold `?` gate card showing the prize it currently pays, with "SHOOT TO ROLL" along the
 * bottom (or "GUARANTEED" on a locked gate).
 */
export function drawMysteryCanvas(canvas: HTMLCanvasElement, frame: number, moving = false, jackpotGold?: number): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const { index, locked } = splitMysteryFrame(frame);
  const reel = MYSTERY_REEL[index];
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#7a2cff');
  grad.addColorStop(0.5, '#4a12b8');
  grad.addColorStop(1, '#b0257f');
  ctx.fillStyle = grad;
  ctx.fillRect(4, 4, w - 8, h - 8);

  // Marquee bulbs: alternate ones light up from prize to prize, so every roll visibly ticks
  ctx.strokeStyle = '#ffd447';
  ctx.lineWidth = 7;
  ctx.strokeRect(8, 8, w - 16, h - 16);
  const bulbs = 14;
  for (let i = 0; i < bulbs; i++) {
    const lit = (i + index) % 2 === 0;
    ctx.fillStyle = lit ? '#fff6b0' : '#a8791a';
    const t = i / bulbs;
    const bx = 14 + t * (w - 28);
    ctx.beginPath();
    ctx.arc(bx, 14, 4.5, 0, Math.PI * 2);
    ctx.arc(w - bx, h - 14, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w * 0.6, 0);
  ctx.lineTo(w * 0.22, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const pad = moving ? 46 : 26;

  // Big prize icon, flanked by gold question marks
  const iconY = h * 0.34;
  const iconPx = Math.min(h * 0.42, 82);
  ctx.font = `900 ${iconPx}px ${FONT_STACK}`;
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(20, 4, 46, 0.9)';
  ctx.strokeText(reel.icon, w / 2, iconY);
  ctx.fillStyle = '#ffe46b';
  ctx.fillText(reel.icon, w / 2, iconY);

  if (w > 250) {
    ctx.font = `900 ${Math.round(iconPx * 0.55)}px ${FONT_STACK}`;
    ctx.lineWidth = 8;
    for (const side of [-1, 1]) {
      const qx = w / 2 + side * (w / 2 - pad - 16);
      ctx.strokeText('?', qx, iconY);
      ctx.fillStyle = '#ffd447';
      ctx.fillText('?', qx, iconY);
    }
  }

  // Prize name
  const label = jackpotGold === undefined ? reel.word : `${reel.word} +${jackpotGold.toLocaleString()}G`;
  fitFont(ctx, label, w - pad * 2, 30, 13);
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(20, 4, 46, 0.9)';
  ctx.strokeText(label, w / 2, h * 0.66);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(label, w / 2, h * 0.66);

  // Caption strip (the bare `?` frame has none)
  if (index === 0) return;
  const caption = locked ? '\u2605 GUARANTEED' : '\u25B2 SHOOT TO ROLL';
  fitFont(ctx, caption, w - pad * 2, 21, 11);
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(20, 4, 46, 0.9)';
  ctx.strokeText(caption, w / 2, h * 0.855);
  ctx.fillStyle = locked ? '#8dffb0' : '#ffe46b';
  ctx.fillText(caption, w / 2, h * 0.855);
}

/**
 * Gates of the same size share reel textures. Only a changed jackpot payout repaints a cached card.
 * Frames 1–6 are prizes. Adding MYSTERY_LOCKED_FRAME selects the guaranteed variant.
 */
const mysteryFrameCache = new Map<string, Map<number, THREE.CanvasTexture>>();
// Chargeable gates repaint their own card. Ordinary repeated gates share an
// immutable texture for the stage. Bound the pool even in an endless run.
const gateCards = new Map<string, THREE.CanvasTexture>();
const shootableBackdrops = new Map<string, THREE.CanvasTexture>();
let gateGlyphStrip: THREE.CanvasTexture | undefined;

/** Immutable 12-cell glyph strip ("0"-"9", "+", "−") for shader-drawn shootable gate numbers. */
export function getGateGlyphStrip(): THREE.CanvasTexture {
  if (gateGlyphStrip) return gateGlyphStrip;
  const glyphs = '0123456789+\u2212';
  const cellW = 84;
  const cellH = 108;
  const [canvas, ctx] = makeCanvas(cellW * glyphs.length, cellH);
  ctx.font = `900 92px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(7, 17, 36, 0.88)';
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < glyphs.length; i++) {
    const cx = cellW * (i + 0.5);
    ctx.strokeText(glyphs[i], cx, cellH * 0.5);
    ctx.fillText(glyphs[i], cx, cellH * 0.5);
  }
  gateGlyphStrip = new THREE.CanvasTexture(canvas);
  gateGlyphStrip.colorSpace = THREE.SRGBColorSpace;
  gateGlyphStrip.generateMipmaps = false;
  gateGlyphStrip.minFilter = THREE.LinearFilter;
  gateGlyphStrip.magFilter = THREE.LinearFilter;
  gateGlyphStrip.userData.shared = true;
  return gateGlyphStrip;
}

/** Cached backdrop texture (frame, gradient, arrows, caption — no digits) for shootable gates. */
export function getShootableGateBackdrop(
  w: number,
  h: number,
  compact: boolean,
  moving: boolean,
  positive: boolean,
  isMaxed: boolean
): THREE.CanvasTexture {
  const key = `${w}x${h}/${compact ? 1 : 0}/${moving ? 1 : 0}/${positive ? 1 : 0}/${isMaxed ? 1 : 0}`;
  let tex = shootableBackdrops.get(key);
  if (tex) return tex;
  const [canvas] = makeCanvas(w, h);
  drawGateCanvas(canvas, 'add', positive ? 1 : -1, { compact, shootable: true, moving, isMaxed, noNumber: true });
  tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  shootableBackdrops.set(key, tex);
  return tex;
}

export interface GateDigitUniforms {
  uGlyphMap: { value: THREE.CanvasTexture };
  uGateGlyphs: { value: THREE.Vector4 };
  uGateGlyphCount: { value: number };
  uGateBox: { value: THREE.Vector4 };
}

/** Encodes a signed integer (+N or -N) into the 4-slot shader glyph vector (0-9, 10='+', 11='−'). */
export function encodeGateNumber(value: number, out: THREE.Vector4): number {
  const signGlyph = value < 0 ? 11 : 10;
  const abs = Math.min(999, Math.abs(Math.round(value)));
  const str = String(abs);
  const count = Math.min(4, 1 + str.length);
  const g0 = signGlyph;
  const g1 = str.charCodeAt(0) - 48;
  const g2 = str.length > 1 ? str.charCodeAt(1) - 48 : 0;
  const g3 = str.length > 2 ? str.charCodeAt(2) - 48 : 0;
  out.set(g0, g1, g2, g3);
  return count;
}

/** Composites crisp signed numbers from the shared glyph strip directly over the gate backdrop. */
export function applyShootableGateShader(
  material: THREE.MeshBasicMaterial,
  w: number,
  h: number,
  compact: boolean,
  moving: boolean,
  initialValue: number
): { update: (value: number) => void } {
  const glyphVec = new THREE.Vector4();
  const count = encodeGateNumber(initialValue, glyphVec);
  const borderWidth = compact ? 6 : 5;
  const strokeWidth = compact ? 13 : 11;
  const innerPad = 8 + borderWidth + 6;
  const arrowReserve = moving && !compact ? 26 : 0;
  const captionH = !compact ? 34 : 0;
  const boxH = h - innerPad * 2 - captionH;
  const canvasCenterY = compact ? h / 2 + 2 : innerPad + boxH * 0.5 + 3;
  const centerY = 1 - canvasCenterY / h;
  const safeW = (w - (innerPad + arrowReserve) * 2 - strokeWidth) / w;
  // Match drawGateCanvas font sizing (92px glyph drawn inside a 108px atlas cell)
  const cellHeightForCount = (n: number): number => {
    const startPx = compact ? 83 : n > 3 ? 84 : 96;
    const fontPx = Math.min(startPx, boxH * 0.86);
    return (fontPx * (108 / 92)) / h;
  };

  const uniforms: GateDigitUniforms = {
    uGlyphMap: { value: getGateGlyphStrip() },
    uGateGlyphs: { value: glyphVec },
    uGateGlyphCount: { value: count },
    uGateBox: { value: new THREE.Vector4(centerY, safeW, cellHeightForCount(count), w / h) },
  };
  material.customProgramCacheKey = () => 'shootable-gate-digits';
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader =
      /* glsl */ `
uniform sampler2D uGlyphMap;
uniform vec4 uGateGlyphs;
uniform float uGateGlyphCount;
uniform vec4 uGateBox;
` +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        /* glsl */ `
#include <map_fragment>
{
  float gCount = uGateGlyphCount;
  float cy = uGateBox.x;
  float safeW = uGateBox.y;
  float maxCellH = uGateBox.z;
  float aspect = uGateBox.w;
  float glyphAspect = 84.0 / 108.0;
  float strideFrac = 0.68;
  float spanCells = (gCount - 1.0) * strideFrac + 0.86;
  float cellW = min(safeW / spanCells, (maxCellH * glyphAspect) / aspect);
  float cellH = (cellW * aspect) / glyphAspect;
  float relY = (vMapUv.y - cy) / cellH + 0.5;
  if (relY > 0.01 && relY < 0.99) {
    float advW = cellW * strideFrac;
    float slotX = (vMapUv.x - 0.5) / advW + 0.5 * (gCount - 1.0);
    float i0 = floor(slotX);
    float i1 = i0 + 1.0;
    vec4 ink0 = vec4(0.0);
    vec4 ink1 = vec4(0.0);
    float u0 = (slotX - i0) * strideFrac + 0.5;
    if (i0 >= 0.0 && i0 < gCount && u0 > 0.01 && u0 < 0.99) {
      float g0 = i0 < 0.5 ? uGateGlyphs.x : i0 < 1.5 ? uGateGlyphs.y : i0 < 2.5 ? uGateGlyphs.z : uGateGlyphs.w;
      ink0 = texture2D(uGlyphMap, vec2((g0 + u0) / 12.0, relY));
    }
    float u1 = (slotX - i1) * strideFrac + 0.5;
    if (i1 >= 0.0 && i1 < gCount && u1 > 0.01 && u1 < 0.99) {
      float g1 = i1 < 0.5 ? uGateGlyphs.x : i1 < 1.5 ? uGateGlyphs.y : i1 < 2.5 ? uGateGlyphs.z : uGateGlyphs.w;
      ink1 = texture2D(uGlyphMap, vec2((g1 + u1) / 12.0, relY));
    }
    float p0 = ink0.r * ink0.a;
    float p1 = ink1.r * ink1.a;
    vec4 top = p0 >= p1 ? ink0 : ink1;
    vec4 bot = p0 >= p1 ? ink1 : ink0;
    float outA = top.a + bot.a * (1.0 - top.a);
    if (outA > 0.005) {
      vec3 outRgb = (top.rgb * top.a + bot.rgb * bot.a * (1.0 - top.a)) / outA;
      diffuseColor.rgb = mix(diffuseColor.rgb, outRgb, outA);
      diffuseColor.a = max(diffuseColor.a, outA);
    }
  }
}
`
      );
  };
  return {
    update(value: number) {
      const nextCount = encodeGateNumber(value, uniforms.uGateGlyphs.value);
      uniforms.uGateGlyphCount.value = nextCount;
      uniforms.uGateBox.value.z = cellHeightForCount(nextCount);
    },
  };
}

export function getMysteryFrameTexture(w: number, h: number, moving: boolean, frame: number, jackpotGold?: number): THREE.CanvasTexture {
  const key = `${w}x${h}${moving ? 'm' : ''}`;
  let frames = mysteryFrameCache.get(key);
  if (!frames) {
    frames = new Map<number, THREE.CanvasTexture>();
    mysteryFrameCache.set(key, frames);
  }
  const { index, locked } = splitMysteryFrame(frame);
  const slot = index + (locked ? MYSTERY_LOCKED_FRAME : 0);
  let texture = frames.get(slot);
  if (!texture) {
    const [canvas] = makeCanvas(w, h);
    drawMysteryCanvas(canvas, slot, moving, jackpotGold);
    texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    // Shared between gates: disposeObject3D must leave it alone (freed by disposeGateTextures)
    texture.userData.shared = true;
    texture.userData.jackpotGold = jackpotGold;
    frames.set(slot, texture);
  } else if (jackpotGold !== undefined && texture.userData.jackpotGold !== jackpotGold) {
    // All live gates share the wave payout. Reuse this canvas as Endless advances.
    drawMysteryCanvas(texture.image, slot, moving, jackpotGold);
    texture.userData.jackpotGold = jackpotGold;
    texture.needsUpdate = true;
  }
  return texture;
}

export function prewarmMysteryTextures(
  w: number,
  h: number,
  moving: boolean,
  initTexture: (tex: THREE.Texture) => void,
  jackpotGold?: number
): void {
  // Pre-draw & upload all 6 reel prizes (normal + locked) before gameplay starts so mid-run
  // mystery gates and rolls never stall WebKit with 2D-canvas -> WebGL texSubImage2D syncs.
  for (let i = 1; i < MYSTERY_REEL.length; i++) {
    initTexture(getMysteryFrameTexture(w, h, moving, i, jackpotGold));
    initTexture(getMysteryFrameTexture(w, h, moving, i + MYSTERY_LOCKED_FRAME, jackpotGold));
  }
}

export function prewarmShootableBackdrops(
  w: number,
  h: number,
  compact: boolean,
  moving: boolean,
  initTexture: (tex: THREE.Texture) => void
): void {
  initTexture(getGateGlyphStrip());
  initTexture(getShootableGateBackdrop(w, h, compact, moving, false, false));
  initTexture(getShootableGateBackdrop(w, h, compact, moving, true, false));
  initTexture(getShootableGateBackdrop(w, h, compact, moving, true, true));
}

export function getDigitStripTexture(): THREE.CanvasTexture {
  return getDigitStrip();
}

/** Frees the cached cards and reel frames when explicitly cleared or over budget. */
export function disposeGateTextures(force = true): void {
  if (!force && gateCards.size < 96) return;
  for (const frames of mysteryFrameCache.values()) {
    for (const texture of frames.values()) texture.dispose();
  }
  mysteryFrameCache.clear();
  for (const texture of gateCards.values()) texture.dispose();
  gateCards.clear();
  for (const texture of shootableBackdrops.values()) texture.dispose();
  shootableBackdrops.clear();
}

/** Canvas size for a gate card: the aspect matches the 3D card so text is never stretched or squeezed. */
export function gateCanvasSize(compact: boolean, aspect?: number): { w: number; h: number } {
  const h = compact ? 156 : 192;
  const a = aspect ?? (compact ? 256 / 156 : 256 / 192);
  return { w: Math.max(200, Math.min(420, Math.round(h * a))), h };
}

export function createGateTexture(
  op: GateOp,
  value: number,
  opts: GateDrawOptions & { aspect?: number } = {}
): { canvas: HTMLCanvasElement; texture: THREE.CanvasTexture } {
  const { w, h } = gateCanvasSize(Boolean(opts.compact), opts.aspect);
  if (op === 'mystery') {
    const shared = getMysteryFrameTexture(w, h, Boolean(opts.moving), value);
    return { canvas: shared.image as HTMLCanvasElement, texture: shared };
  }
  const key = opts.shootable ? null : [w, h, op, value, !!opts.compact, !!opts.moving, !!opts.isMaxed].join('/');
  const cached = key && gateCards.get(key);
  if (cached) return { canvas: cached.image as HTMLCanvasElement, texture: cached };
  const [canvas] = makeCanvas(w, h);
  drawGateCanvas(canvas, op, value, opts);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  if (key && gateCards.size < 128) {
    texture.userData.shared = true;
    gateCards.set(key, texture);
  }
  return { canvas, texture };
}

/** Greed cards name the deal: what the squad gains and what it wakes. Cash-out cards show the gold on offer. */
export type GreedCard = { kind: 'greed'; times: number; cap: number } | { kind: 'cashOut'; gold: number };

function drawGreedCanvas(canvas: HTMLCanvasElement, card: GreedCard): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width, h = canvas.height;
  const greed = card.kind === 'greed';
  const back = ctx.createLinearGradient(0, 0, 0, h);
  back.addColorStop(0, greed ? '#0c080f' : '#063b2b');
  back.addColorStop(0.55, greed ? '#2b1a10' : '#0a6b4a');
  back.addColorStop(1, greed ? '#120a12' : '#04291f');
  ctx.fillStyle = back;
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const line = (text: string, y: number, px: number, fill: string, stroke = 9) => {
    fitFont(ctx, text, w - 34, px, 14);
    ctx.lineWidth = stroke;
    ctx.strokeStyle = greed ? '#070408' : '#02180f';
    ctx.strokeText(text, w / 2, y);
    ctx.fillStyle = fill;
    ctx.fillText(text, w / 2, y);
  };
  // Bottom band carries the price of the deal
  const band = h * 0.7;
  ctx.fillStyle = greed ? '#b3101f' : '#ffc23a';
  ctx.fillRect(0, band, w, h - band);
  ctx.fillStyle = greed ? '#ffcf5a' : '#fff0b0';
  ctx.fillRect(0, band - 4, w, 5);
  if (card.kind === 'greed') {
    line(`×${card.times}`, h * 0.36, 88, '#ffd35c', 13);
    line(`UP TO +${card.cap}`, h * 0.61, 21, '#ffeec2', 6);
    line('BOSS ×2', band + (h - band) / 2 + 1, 46, '#ffffff', 9);
  } else {
    line('CASH OUT', h * 0.17, 40, '#ffffff', 9);
    line(`+${card.gold.toLocaleString('en-US')} G`, h * 0.47, 62, '#ffd84d', 12);
    ctx.fillStyle = '#063b2b';
    fitFont(ctx, 'LIFT THE CURSE', w - 30, 32, 14);
    ctx.fillText('LIFT THE CURSE', w / 2, band + (h - band) / 2 + 2);
  }
  ctx.strokeStyle = greed ? '#ffb52e' : '#54e6a4';
  ctx.lineWidth = 7;
  ctx.strokeRect(3.5, 3.5, w - 7, h - 7);
}

export function createGreedTexture(card: GreedCard, w: number, h: number): { canvas: HTMLCanvasElement; texture: THREE.CanvasTexture; draw: (card: GreedCard) => void } {
  // Every greed card of one size says the same thing. A cash-out card follows the curse, so each owns its canvas.
  const key = card.kind === 'greed' ? `greed/${w}/${h}/${card.times}/${card.cap}` : null;
  let texture = key ? gateCards.get(key) : undefined;
  if (!texture) {
    const [canvas] = makeCanvas(w, h);
    drawGreedCanvas(canvas, card);
    texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    if (key) {
      texture.userData.shared = true;
      gateCards.set(key, texture);
    }
  }
  const canvas = texture.image as HTMLCanvasElement;
  return { canvas, texture, draw: next => drawGreedCanvas(canvas, next) };
}

// ---------------------------------------------------------------------------
// Sprites
// ---------------------------------------------------------------------------

// One immutable digit strip for every target. Keep the standard Sprite vertex
// shader (billboarding, scaling and sorting), changing only how it reads the map.
// A hit updates a few numbers instead of repainting and uploading a canvas.
let digitStrip: THREE.CanvasTexture | undefined;

function getDigitStrip(): THREE.CanvasTexture {
  if (digitStrip) return digitStrip;
  const [canvas, ctx] = makeCanvas(640, 96);
  ctx.font = `900 58px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 11;
  ctx.strokeStyle = '#100808';
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 10; i++) {
    ctx.strokeText(String(i), 32 + i * 64, 48);
    ctx.fillText(String(i), 32 + i * 64, 48);
  }
  digitStrip = new THREE.CanvasTexture(canvas);
  digitStrip.colorSpace = THREE.SRGBColorSpace;
  digitStrip.userData.shared = true;
  return digitStrip;
}

const counterSample = /* glsl */ `
  // Local coordinates in the original artwork.
  bool bar = fillRatio >= 0.0;
  bool squad = fillRatio < -1.5;
  vec2 p = (vMapUv - 0.5) * (squad ? vec2(200., 74.) : bar ? vec2(256., 76.) : vec2(220., 96.));
  float stepX = squad ? min(26., 124./digitCount) : min(bar ? 32. : 42., (bar ? 220. : 196.) / digitCount);
  vec2 cell = vec2(p.x, p.y - (bar ? 8. : -2.)) / stepX;
  float slot = cell.x + 0.5 * digitCount;
  float index = clamp(floor(slot), 0., digitCount - 1.);
  vec2 local = (cell - vec2(index + 0.5 - digitCount * 0.5, 0.)) * vec2(42./64., 42./96.);
  vec2 uv = vec2(digits[int(index)] * 0.1, 0.) + (local + 0.5) * vec2(0.1, 1.);
  // Use continuous derivatives across digit boundaries for mip selection.
  vec2 scale = vec2(42./640., 42./96.);
  vec4 ink = textureGrad(map, uv, dFdx(cell) * scale, dFdy(cell) * scale);
  if (max(abs(local.x), abs(local.y)) >= 0.5) ink = vec4(0.);
  vec4 base = vec4(0.);
  if (squad) {
    float radius = length(vec2(max(abs(p.x)-53., 0.), p.y));
    base = mix(vec4(.003,.009,.042,.88), vec4(rankColor, 1.), smoothstep(22., 24., radius));
    base.a *= 1. - smoothstep(26., 28., radius);
  } else if (bar && abs(p.x) <= 115.5 && abs(p.y + 5.) <= 16.5) {
    base = vec4(0.012, 0.0015, 0.0015, 1.);
    if (abs(p.x) < 112. && abs(p.y + 5.) < 13.) {
      vec3 red = mix(vec3(.58,.006,.006), vec3(1.,.033,.02), (p.y+18.)/26.);
      base = p.x + 112. < 224. * fillRatio ? vec4(red, 1.) : vec4(.023,.002,.002,.9);
    }
  }
  diffuseColor *= vec4(mix(base.rgb, ink.rgb, ink.a), ink.a + base.a * (1. - ink.a));
`;

export interface HpBarSprite {
  sprite: THREE.Sprite;
  update: (hp: number) => void;
  reset: (hp: number, maxHp: number) => void;
}

const rankColors = [0x47c1ff, 0xa6efff, 0x45ffe7, 0xffb04c, 0xffef75];

interface BatchedCounterEntry {
  sprite: THREE.Sprite;
  digits: Float32Array;
  digitCount: number;
  fillRatio: number;
  rankIndex: number;
  isSquad: boolean;
}

let activeCounterBatch: CounterBatch | null = null;
let sharedBatchedSpriteMat: THREE.SpriteMaterial | null = null;

function getSharedBatchedSpriteMaterial(): THREE.SpriteMaterial {
  if (!sharedBatchedSpriteMat) {
    sharedBatchedSpriteMat = new THREE.SpriteMaterial({ visible: false });
    sharedBatchedSpriteMat.userData.shared = true;
  }
  return sharedBatchedSpriteMat;
}

export function setActiveCounterBatch(batch: CounterBatch | null): void {
  activeCounterBatch = batch;
}

export function detachBatchedCounter(entry: unknown): void {
  if (activeCounterBatch && entry) activeCounterBatch.remove(entry as BatchedCounterEntry);
}

/**
 * Renders every active HP bar, barrel/keg/turret counter, and squad counter in a single
 * instanced billboard draw call, sharing the immutable digit strip texture.
 */
export class CounterBatch {
  readonly mesh: THREE.InstancedMesh;
  private readonly entries = new Set<BatchedCounterEntry>();
  private readonly posScale: THREE.InstancedBufferAttribute;
  private readonly meta: THREE.InstancedBufferAttribute;
  private readonly d0: THREE.InstancedBufferAttribute;
  private readonly d1: THREE.InstancedBufferAttribute;
  private readonly d2: THREE.InstancedBufferAttribute;
  private readonly max: number;

  constructor(max = 96) {
    this.max = max;
    const geo = new THREE.PlaneGeometry(1, 1);
    this.posScale = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.meta = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.d0 = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.d1 = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.d2 = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
    for (const attr of [this.posScale, this.meta, this.d0, this.d1, this.d2]) {
      attr.setUsage(THREE.DynamicDrawUsage);
    }
    geo.setAttribute('aPosScale', this.posScale);
    geo.setAttribute('aMeta', this.meta);
    geo.setAttribute('aD0', this.d0);
    geo.setAttribute('aD1', this.d1);
    geo.setAttribute('aD2', this.d2);

    const rankLinear = rankColors.map((hex) => new THREE.Color(hex));
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        map: { value: getDigitStrip() },
        uRankColors: { value: rankLinear },
      },
      vertexShader: /* glsl */ `
        attribute vec4 aPosScale;
        attribute vec4 aMeta;
        attribute vec4 aD0;
        attribute vec4 aD1;
        attribute vec4 aD2;
        varying vec2 vUv;
        // Flat: blending these across the label can turn 2 into 1.9999999, and the last digit then repeats the one before
        flat varying vec4 vMeta;
        flat varying vec4 vD0;
        flat varying vec4 vD1;
        flat varying vec4 vD2;
        void main() {
          vUv = uv;
          vMeta = aMeta;
          vD0 = aD0;
          vD1 = aD1;
          vD2 = aD2;
          vec4 mvPosition = modelViewMatrix * vec4(aPosScale.xyz, 1.0);
          mvPosition.xy += position.xy * vec2(aPosScale.w, aMeta.x);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D map;
        uniform vec3 uRankColors[5];
        varying vec2 vUv;
        flat varying vec4 vMeta;
        flat varying vec4 vD0;
        flat varying vec4 vD1;
        flat varying vec4 vD2;

        float pickDigit(int idx) {
          if (idx < 4) {
            if (idx == 0) return vD0.x;
            if (idx == 1) return vD0.y;
            if (idx == 2) return vD0.z;
            return vD0.w;
          }
          if (idx < 8) {
            if (idx == 4) return vD1.x;
            if (idx == 5) return vD1.y;
            if (idx == 6) return vD1.z;
            return vD1.w;
          }
          if (idx == 8) return vD2.x;
          if (idx == 9) return vD2.y;
          if (idx == 10) return vD2.z;
          return vD2.w;
        }

        void main() {
          float digitCount = vMeta.y;
          float fillRatio = vMeta.z;
          int rankIdx = int(clamp(floor(vMeta.w + 0.5), 0.0, 4.0));
          bool bar = fillRatio >= 0.0;
          bool squad = fillRatio < -1.5;
          vec2 p = (vUv - 0.5) * (squad ? vec2(200., 74.) : bar ? vec2(256., 76.) : vec2(220., 96.));
          float stepX = squad ? min(26., 124. / digitCount) : min(bar ? 32. : 42., (bar ? 220. : 196.) / digitCount);
          vec2 cell = vec2(p.x, p.y - (bar ? 8. : -2.)) / stepX;
          float slot = cell.x + 0.5 * digitCount;
          float index = clamp(floor(slot), 0., digitCount - 1.);
          vec2 local = (cell - vec2(index + 0.5 - digitCount * 0.5, 0.)) * vec2(42. / 64., 42. / 96.);
          vec2 uv = vec2(pickDigit(int(index)) * 0.1, 0.) + (local + 0.5) * vec2(0.1, 1.);
          vec2 scale = vec2(42. / 640., 42. / 96.);
          vec4 ink = textureGrad(map, uv, dFdx(cell) * scale, dFdy(cell) * scale);
          if (max(abs(local.x), abs(local.y)) >= 0.5) ink = vec4(0.);
          vec4 base = vec4(0.);
          if (squad) {
            float radius = length(vec2(max(abs(p.x) - 53., 0.), p.y));
            vec3 rc = uRankColors[0];
            if (rankIdx == 1) rc = uRankColors[1];
            else if (rankIdx == 2) rc = uRankColors[2];
            else if (rankIdx == 3) rc = uRankColors[3];
            else if (rankIdx == 4) rc = uRankColors[4];
            base = mix(vec4(.003, .009, .042, .88), vec4(rc, 1.), smoothstep(22., 24., radius));
            base.a *= 1. - smoothstep(26., 28., radius);
          } else if (bar && abs(p.x) <= 115.5 && abs(p.y + 5.) <= 16.5) {
            base = vec4(0.012, 0.0015, 0.0015, 1.);
            if (abs(p.x) < 112. && abs(p.y + 5.) < 13.) {
              vec3 red = mix(vec3(.58, .006, .006), vec3(1., .033, .02), (p.y + 18.) / 26.);
              base = p.x + 112. < 224. * fillRatio ? vec4(red, 1.) : vec4(.023, .002, .002, .9);
            }
          }
          float outA = ink.a + base.a * (1. - ink.a);
          if (outA < 0.01) discard;
          gl_FragColor = vec4(mix(base.rgb, ink.rgb, ink.a), outA);
          #include <colorspace_fragment>
        }
      `,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    });

    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 25;
    this.mesh.count = 0;
  }

  add(entry: BatchedCounterEntry): void {
    this.entries.add(entry);
  }

  remove(entry: BatchedCounterEntry): void {
    this.entries.delete(entry);
  }

  sync(sceneRoot: THREE.Object3D): void {
    const posArr = this.posScale.array as Float32Array;
    const metaArr = this.meta.array as Float32Array;
    const d0Arr = this.d0.array as Float32Array;
    const d1Arr = this.d1.array as Float32Array;
    const d2Arr = this.d2.array as Float32Array;
    let drawn = 0;
    let squadEntry: BatchedCounterEntry | null = null;

    const write = (entry: BatchedCounterEntry): void => {
      if (drawn >= this.max) return;
      const s = entry.sprite;
      if (!s.visible) return;
      // Walk up the short parent chain (1-3 hops) to verify visibility and compute world transform
      let wx = s.position.x;
      let wy = s.position.y;
      let wz = s.position.z;
      let sx = s.scale.x;
      let sy = s.scale.y;
      let cur = s.parent;
      let inScene = false;
      while (cur) {
        if (!cur.visible) return;
        wx = cur.position.x + wx * cur.scale.x;
        wy = cur.position.y + wy * cur.scale.y;
        wz = cur.position.z + wz * cur.scale.z;
        sx *= cur.scale.x;
        sy *= cur.scale.y;
        if (cur === sceneRoot) {
          inScene = true;
          break;
        }
        cur = cur.parent;
      }
      if (!inScene || sx <= 0.002 || sy <= 0.002) return;

      const o = drawn * 4;
      posArr[o] = wx;
      posArr[o + 1] = wy;
      posArr[o + 2] = wz;
      posArr[o + 3] = sx;
      metaArr[o] = sy;
      metaArr[o + 1] = entry.digitCount;
      metaArr[o + 2] = entry.fillRatio;
      metaArr[o + 3] = entry.rankIndex;
      const dig = entry.digits;
      d0Arr[o] = dig[0]; d0Arr[o + 1] = dig[1]; d0Arr[o + 2] = dig[2]; d0Arr[o + 3] = dig[3];
      d1Arr[o] = dig[4]; d1Arr[o + 1] = dig[5]; d1Arr[o + 2] = dig[6]; d1Arr[o + 3] = dig[7];
      d2Arr[o] = dig[8]; d2Arr[o + 1] = dig[9]; d2Arr[o + 2] = dig[10]; d2Arr[o + 3] = dig[11];
      drawn++;
    };

    for (const entry of this.entries) {
      if (entry.isSquad) {
        squadEntry = entry;
        continue;
      }
      write(entry);
    }
    // Always draw the squad counter last so it renders on top of enemy HP bars
    if (squadEntry) write(squadEntry);

    this.mesh.count = drawn;
    if (drawn === 0) return;
    const floats = drawn * 4;
    for (const attr of [this.posScale, this.meta, this.d0, this.d1, this.d2]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, floats);
      attr.needsUpdate = true;
    }
  }
}

function targetCounter(initial: number, maximum: number | null, squad = false): HpBarSprite {
  const bar = maximum !== null;
  const digits = new Float32Array(12);

  if (activeCounterBatch) {
    const sprite = new THREE.Sprite(getSharedBatchedSpriteMaterial());
    sprite.layers.set(1);
    sprite.scale.set(bar ? 3.4 : 2.3, 1, 1);
    sprite.renderOrder = bar ? 20 : 22;
    const entry: BatchedCounterEntry = {
      sprite,
      digits,
      digitCount: 1,
      fillRatio: squad ? -2 : -1,
      rankIndex: 0,
      isSquad: squad,
    };
    sprite.userData.counterEntry = entry;
    activeCounterBatch.add(entry);

    let last = -1;
    const update = (hp: number) => {
      if (maximum !== null) entry.fillRatio = THREE.MathUtils.clamp(hp / Math.max(1, maximum), 0, 1);
      const rounded = Math.min(999_999_999_999, Math.max(0, squad ? Math.floor(hp) : Math.ceil(hp)));
      if (rounded === last) return;
      last = rounded;
      if (squad) entry.rankIndex = regimentRank(rounded);
      const text = String(rounded);
      entry.digitCount = text.length;
      for (let i = 0; i < text.length; i++) digits[i] = text.charCodeAt(i) - 48;
    };
    update(initial);
    return { sprite, update, reset(hp, maxHp) { maximum = maxHp; update(hp); } };
  }

  const digitCount = { value: 1 };
  const fillRatio = { value: squad ? -2 : -1 };
  const rankColor = { value: new THREE.Color() };
  const material = new THREE.SpriteMaterial({
    map: getDigitStrip(), depthTest: false, toneMapped: false, fog: false,
  });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { digits: { value: digits }, digitCount, fillRatio, rankColor });
    shader.fragmentShader = `uniform vec3 rankColor; uniform float digits[12], digitCount, fillRatio;\n` +
      shader.fragmentShader.replace('#include <map_fragment>', counterSample);
  };
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(bar ? 3.4 : 2.3, 1, 1);
  sprite.renderOrder = bar ? 20 : 22;

  let last = -1;
  const update = (hp: number) => {
    if (maximum !== null) fillRatio.value = THREE.MathUtils.clamp(hp / Math.max(1, maximum), 0, 1);
    const rounded = Math.min(999_999_999_999, Math.max(0, squad ? Math.floor(hp) : Math.ceil(hp)));
    if (rounded === last) return;
    last = rounded;
    if (squad) rankColor.value.setHex(rankColors[regimentRank(rounded)]);
    const text = String(rounded);
    digitCount.value = text.length;
    for (let i = 0; i < text.length; i++) digits[i] = text.charCodeAt(i) - 48;
  };
  update(initial);
  return { sprite, update, reset(hp, maxHp) { maximum = maxHp; update(hp); } };
}

export function createHpBarSprite(initialHp: number, initialMaxHp: number): HpBarSprite {
  return targetCounter(initialHp, initialMaxHp);
}

export function createBarrelHpSprite(initialHp: number) {
  return targetCounter(initialHp, null);
}

export function createSquadCounterSprite() {
  const { sprite, update } = targetCounter(1, null, true);
  sprite.scale.set(2.1, 0.78, 1);
  sprite.renderOrder = 25;
  return { sprite, update };
}

export const WEAPON_LABELS: Record<CacheReward, string> = {
  bankshot: 'BANKSHOT AMMO', ember: 'EMBER AMMO', cryoAmmo: 'CRYO AMMO', corrosive: 'CORROSIVE AMMO', piercing: 'PIERCING AMMO',
  spectral: 'SPECTRAL AMMO', quake: 'QUAKE AMMO',
  helicopter: 'CHOPPER',
  minigun: 'MINIGUN',
  tank: 'TANK',
  spread: 'TRIPLE SHOT',
  laser: 'PLASMA LASER',
  airstrike: 'AIRSTRIKE',
  sniper: 'RAILGUN',
  drone: 'TWIN DRONES',
  tesla: 'TESLA CANNON',
};

const rewardLabelMaterials = new Map<string, THREE.SpriteMaterial>();

export function createRewardLabelSprite(kind: CacheReward, label = WEAPON_LABELS[kind]): THREE.Sprite {
  const key = `${kind}|${label}`;
  let mat = rewardLabelMaterials.get(key);
  if (!mat) {
    const [canvas, ctx] = makeCanvas(256, 68);
    const accent = isAmmo(kind) ? `#${AMMO_COLORS[kind].toString(16).padStart(6, '0')}` : '#ffef6b';

    // Compact dark pill with subtle accent rim so the weapon name stays legible on any deck
    ctx.save();
    ctx.fillStyle = 'rgba(14, 16, 22, 0.82)';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3.5;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.roundRect(10, 12, 236, 44, 14);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    fitFont(ctx, label, 214, 26, 15);
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.strokeText(label, 128, 35);
    ctx.fillStyle = isAmmo(kind) ? '#ffffff' : '#fff08a';
    ctx.fillText(label, 128, 35);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.userData.shared = true;
    mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.02,
      depthWrite: false,
    });
    mat.userData.shared = true;
    rewardLabelMaterials.set(key, mat);
  }
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.8, 0.74, 1);
  return sprite;
}

export function prewarmRewardLabelTextures(initTexture: (tex: THREE.Texture) => void): void {
  for (const kind of Object.keys(WEAPON_LABELS) as CacheReward[]) {
    const sprite = createRewardLabelSprite(kind);
    const map = sprite.material.map;
    if (map) initTexture(map);
  }
}

let hazardStripeTexCache: THREE.CanvasTexture | null = null;

/** Red-and-black diagonal hazard tape texture for solid indestructible lane blockers. */
export function createHazardStripeTexture(): THREE.CanvasTexture {
  if (hazardStripeTexCache) return hazardStripeTexCache;
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = 'rgba(20, 6, 8, 0.85)';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#ff362e';
  ctx.lineWidth = 26;
  for (let i = -256; i < 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 256, 256);
    ctx.stroke();
  }

  // Side red boundary rails
  ctx.fillStyle = '#ff362e';
  ctx.fillRect(0, 0, 12, 256);
  ctx.fillRect(244, 0, 12, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  hazardStripeTexCache = tex;
  return tex;
}

/** Crisp floating "✕ DODGE" warning sign above indestructible lane blockers so players never waste fire on them. */
export function createObstacleWarningSprite(): THREE.Sprite {
  const [canvas, ctx] = makeCanvas(220, 84);

  ctx.fillStyle = 'rgba(32, 6, 8, 0.92)';
  ctx.beginPath();
  ctx.roundRect(14, 14, 192, 56, 14);
  ctx.fill();

  ctx.strokeStyle = '#ff3c33';
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.font = `900 32px ${FONT_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffdfda';
  ctx.fillText('✕ DODGE', 110, 44);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.4, 0.92, 1);
  sprite.renderOrder = 21;
  return sprite;
}
