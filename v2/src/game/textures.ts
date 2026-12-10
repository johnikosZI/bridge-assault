import { AMMO_COLORS, isAmmo } from './mastery';
import * as THREE from 'three';
import { QUALITY } from './perf';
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
  img.src = `${import.meta.env.BASE_URL}${path}`;
  return img;
}
const DECK_DETAIL = loadDetail('textures/deck-detail.webp');
const ROCK_DETAIL = loadDetail('textures/rock-detail.webp');
const DECK_DETAIL_STRENGTH: Record<BiomeId, number> = {
  canyon: 0.38,
  magma: 0.36,
  frost: 0.16,
  toxic: 0.3,
  crimson: 0.18,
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
}

export const BIOME_ORDER: BiomeId[] = ['canyon', 'magma', 'frost', 'toxic', 'crimson'];

export const BIOME_THEMES: Record<BiomeId, BiomeTheme> = {
  canyon: {
    id: 'canyon',
    label: 'Canyon',
    accentCss: '#e0a85a',
    sky: 0x221f1c,
    fog: 0x25211e,
    fogDensity: 0.0105,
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
    fog: 0x2e120a,
    fogDensity: 0.0112,
    hemiSky: 0xffd0a6,
    hemiGround: 0x8a2f0c,
    hemiIntensity: 0.96,
    sun: 0xffbf8a,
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
    fog: 0x3a5068,
    fogDensity: 0.0118,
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
    fog: 0x14260f,
    fogDensity: 0.0115,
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
    fog: 0x271019,
    fogDensity: 0.0105,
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
      [0, '#6e634f'],
      [0.18, '#978560'],
      [0.5, '#a59268'],
      [0.82, '#8f8065'],
      [1, '#58534d'],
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
      [0, '#1c1614'],
      [0.2, '#3a2c27'],
      [0.5, '#46342d'],
      [0.8, '#3a2c27'],
      [1, '#1c1614'],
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
      [0, '#161b17'],
      [0.2, '#2a322c'],
      [0.5, '#333d35'],
      [0.8, '#2a322c'],
      [1, '#161b17'],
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
  } else if (biome === 'crimson') {
    ctx.fillStyle = '#12080d';
    ctx.fillRect(0, 0, S, S);
    blobs(12, ['rgba(120,14,34,0.7)', 'rgba(70,10,24,0.7)'], 30, 80);
    veins(22, 'rgba(232, 184, 72, 0.85)', 1.6, '#f0c040');
  } else {
    ctx.fillStyle = '#161413';
    ctx.fillRect(0, 0, S, S);
    blobs(14, ['rgba(70,60,50,0.5)', 'rgba(40,36,32,0.6)'], 24, 70);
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
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  if (isMaxed) {
    grad.addColorStop(0, '#4be0ff');
    grad.addColorStop(0.5, '#0b8fff');
    grad.addColorStop(1, '#0056d6');
  } else if (positive) {
    grad.addColorStop(0, '#36b7ff');
    grad.addColorStop(0.5, '#0b7fff');
    grad.addColorStop(1, '#0051cc');
  } else {
    grad.addColorStop(0, '#ff5c5c');
    grad.addColorStop(0.5, '#d91f26');
    grad.addColorStop(1, '#8c0a12');
  }

  // Panel fill
  ctx.fillStyle = grad;
  ctx.fillRect(4, 4, w - 8, h - 8);

  // Inner bright highlight border
  const borderWidth = compact ? 8 : 6;
  ctx.strokeStyle = isMaxed ? '#ffe46b' : positive ? '#9be4ff' : '#ffb0b0';
  ctx.lineWidth = borderWidth;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  // Subtle glossy diagonal sheen
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w * 0.65, 0);
  ctx.lineTo(w * 0.25, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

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
    const start = compact ? 106 : main.length > 3 ? 84 : 96;
    drawLine(main, topY + boxH * 0.5 + 3, start, 28, boxH * 0.86, strokeWidth);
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
    // Shared between gates: disposeObject3D must leave it alone (freed by disposeMysteryFrameTextures)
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

/** Frees the cached reel frames (called between stages, once no gate references them any more). */
export function disposeMysteryFrameTextures(): void {
  for (const frames of mysteryFrameCache.values()) {
    for (const texture of frames.values()) texture.dispose();
  }
  mysteryFrameCache.clear();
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
  const [canvas] = makeCanvas(w, h);
  drawGateCanvas(canvas, op, value, opts);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return { canvas, texture };
}

// ---------------------------------------------------------------------------
// Sprites
// ---------------------------------------------------------------------------

/**
 * Deferred HP-number redraws.
 *
 * Every bullet used to repaint its target's HP canvas (gradient + fitted, stroked text) and flag the
 * texture for re-upload, i.e. up to ~90 canvas repaints and a texture upload EVERY frame per target
 * under fire. Canvas -> WebGL texture uploads are one of the slowest things mobile Safari does, so HP
 * sprites now only record the latest value; the engine calls flushSpriteRedraws() once per frame and
 * each sprite repaints at most once per SPRITE_REDRAW_MS (still reads as a live counter).
 */
const SPRITE_REDRAW_MS = 85;

interface RedrawJob {
  notBefore: number;
  run: (nowMs: number) => void;
}

const pendingRedraws = new Set<RedrawJob>();

/** Repaints the HP sprites whose value changed, once per frame at most (call right before rendering). */
export function flushSpriteRedraws(nowMs: number): void {
  if (pendingRedraws.size === 0) return;
  // Frame budget: with a dozen targets under fire the repaints used to bunch up into the same frame
  // (each one is a canvas repaint + texture upload + mipmap rebuild). Whoever misses out simply goes
  // first next frame, since the Set iterates in the order jobs were queued.
  let budget = QUALITY.spriteRedrawsPerFrame;
  for (const job of pendingRedraws) {
    if (nowMs < job.notBefore) continue;
    pendingRedraws.delete(job);
    job.run(nowMs);
    if (--budget <= 0) break;
  }
}

/** Wraps an immediate `draw(value)` so repeated calls coalesce into throttled, per-frame repaints. */
function deferredDraw(draw: (value: number) => void, initial: number): (value: number) => void {
  let pending = initial;
  let lastDrawAt = Number.NEGATIVE_INFINITY;
  const job: RedrawJob = {
    notBefore: 0,
    run: (nowMs) => {
      lastDrawAt = nowMs;
      draw(pending);
    },
  };
  return (value: number) => {
    pending = value;
    job.notBefore = lastDrawAt + SPRITE_REDRAW_MS;
    pendingRedraws.add(job);
  };
}

export interface HpBarSprite {
  sprite: THREE.Sprite;
  update: (hp: number) => void;
  /** Re-arms a pooled bar for a brand new owner (repaints immediately). */
  reset: (hp: number, maxHp: number) => void;
}

export function createHpBarSprite(initialHp: number, initialMaxHp: number): HpBarSprite {
  let maxHp = initialMaxHp;
  const [canvas, ctx] = makeCanvas(256, 76);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  let lastText = '';
  let lastFill = -1;

  const draw = (hp: number) => {
    const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
    const text = String(Math.max(0, Math.ceil(hp)));
    const fillPx = Math.round(224 * ratio);
    if (text === lastText && fillPx === lastFill) return;
    lastText = text;
    lastFill = fillPx;

    ctx.clearRect(0, 0, 256, 76);

    // Screenshot-style dark crimson background bar
    const bx = 14;
    const by = 28;
    const bw = 228;
    const bh = 30;
    ctx.fillStyle = 'rgba(42, 8, 8, 0.9)';
    ctx.fillRect(bx, by, bw, bh);

    // Bright red active fill
    const fillGrad = ctx.createLinearGradient(bx, by, bx, by + bh);
    fillGrad.addColorStop(0, '#ff3326');
    fillGrad.addColorStop(1, '#c91212');
    ctx.fillStyle = fillGrad;
    ctx.fillRect(bx + 2, by + 2, fillPx, bh - 4);

    // Crisp dark border
    ctx.strokeStyle = '#1d0505';
    ctx.lineWidth = 3;
    ctx.strokeRect(bx, by, bw, bh);

    // Big bold white number straddling the bar (auto-fit so 5-digit boss HP never clips)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    fitFont(ctx, text, 226, 44, 24);
    ctx.lineWidth = 9;
    ctx.strokeStyle = '#140808';
    ctx.lineJoin = 'round';
    ctx.strokeText(text, 128, 30);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, 128, 30);

    texture.needsUpdate = true;
  };

  draw(initialHp);

  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(3.4, 1.0, 1);
  sprite.renderOrder = 20;

  const update = deferredDraw(draw, initialHp);
  const reset = (hp: number, nextMaxHp: number) => {
    maxHp = nextMaxHp;
    lastText = '';
    draw(hp);
    // Overwrite any value still queued by the previous owner so it can never repaint over this one
    update(hp);
  };

  return { sprite, update, reset };
}

export function createBarrelHpSprite(initialHp: number): {
  sprite: THREE.Sprite;
  update: (hp: number) => void;
} {
  const [canvas, ctx] = makeCanvas(220, 96);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  let lastText = '';
  const draw = (hp: number) => {
    const text = String(Math.max(0, Math.ceil(hp)));
    if (text === lastText) return;
    lastText = text;
    ctx.clearRect(0, 0, 220, 96);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    fitFont(ctx, text, 196, 58, 28);
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(0,0,0,0.92)';
    ctx.lineJoin = 'round';
    ctx.strokeText(text, 110, 50);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, 110, 50);
    texture.needsUpdate = true;
  };

  draw(initialHp);

  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.3, 1.0, 1);
  sprite.renderOrder = 22;

  return { sprite, update: deferredDraw(draw, initialHp) };
}

export function createSquadCounterSprite(): {
  sprite: THREE.Sprite;
  update: (count: number) => void;
} {
  const [canvas, ctx] = makeCanvas(200, 74);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  let lastCount = -1;
  const update = (count: number) => {
    const rounded = Math.max(0, Math.floor(count));
    if (rounded === lastCount) return;
    lastCount = rounded;

    ctx.clearRect(0, 0, 200, 74);

    // Pill backdrop
    ctx.fillStyle = 'rgba(9, 25, 58, 0.88)';
    ctx.beginPath();
    ctx.roundRect(22, 12, 156, 50, 25);
    ctx.fill();
    ctx.strokeStyle = '#47c1ff';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    fitFont(ctx, String(rounded), 124, 36, 20);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(rounded), 100, 38);

    texture.needsUpdate = true;
  };

  update(1);

  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.1, 0.78, 1);
  sprite.renderOrder = 25;

  return { sprite, update };
}

export const WEAPON_LABELS: Record<CacheReward, string> = {
  bankshot: 'BANKSHOT AMMO', ember: 'EMBER AMMO', cryoAmmo: 'CRYO AMMO', corrosive: 'CORROSIVE AMMO', piercing: 'PIERCING AMMO',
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

export function createRewardIconSprite(kind: CacheReward): THREE.Sprite {
  const [canvas, ctx] = makeCanvas(256, 160);

  // Golden glow halo for every holographic super-weapon pickup
  ctx.save();
  ctx.shadowColor = '#ffe44d';
  ctx.shadowBlur = 22;
  ctx.strokeStyle = '#ffef6b';
  ctx.fillStyle = '#231f10';
  ctx.lineWidth = 8;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (isAmmo(kind)) {
    ctx.fillStyle = '#' + AMMO_COLORS[kind].toString(16);
    for (const x of [92, 128, 164]) {
      ctx.beginPath(); ctx.moveTo(x, 24); ctx.lineTo(x+11, 48); ctx.lineTo(x+11, 102);
      ctx.lineTo(x-11, 102); ctx.lineTo(x-11, 48); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  } else if (kind === 'helicopter') {
    // Rotor mast & spinning blades
    ctx.beginPath();
    ctx.moveTo(42, 42);
    ctx.lineTo(204, 42);
    ctx.moveTo(124, 42);
    ctx.lineTo(124, 62);
    ctx.stroke();

    // Tail boom & tail rotor
    ctx.beginPath();
    ctx.moveTo(156, 76);
    ctx.lineTo(222, 66);
    ctx.lineTo(232, 46);
    ctx.lineTo(232, 74);
    ctx.stroke();

    // Fuselage body
    ctx.beginPath();
    ctx.moveTo(70, 96);
    ctx.quadraticCurveTo(56, 72, 92, 62);
    ctx.lineTo(152, 62);
    ctx.quadraticCurveTo(176, 68, 162, 96);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Landing skids
    ctx.beginPath();
    ctx.moveTo(78, 114);
    ctx.lineTo(162, 114);
    ctx.moveTo(96, 96);
    ctx.lineTo(96, 114);
    ctx.moveTo(142, 96);
    ctx.lineTo(142, 114);
    ctx.stroke();
  } else if (kind === 'minigun') {
    // Heavy rotary minigun silhouette
    ctx.beginPath();
    ctx.roundRect(44, 62, 78, 38, 8);
    ctx.fill();
    ctx.stroke();
    // Multi-barrel cluster
    for (const y of [68, 80, 92]) {
      ctx.beginPath();
      ctx.moveTo(122, y);
      ctx.lineTo(214, y);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(162, 62);
    ctx.lineTo(162, 98);
    ctx.moveTo(196, 62);
    ctx.lineTo(196, 98);
    ctx.stroke();
  } else if (kind === 'tank') {
    // Armored tank silhouette
    ctx.beginPath();
    ctx.roundRect(52, 86, 152, 34, 16);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(84, 54, 74, 34, 8);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(158, 66);
    ctx.lineTo(222, 58);
    ctx.stroke();
  } else if (kind === 'spread') {
    // Triple Spread Cannon icon
    for (const angle of [-0.36, 0, 0.36]) {
      ctx.save();
      ctx.translate(78, 84);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(116, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(116, 0);
      ctx.lineTo(96, -12);
      ctx.moveTo(116, 0);
      ctx.lineTo(96, 12);
      ctx.stroke();
      ctx.restore();
    }
  } else if (kind === 'laser') {
    // Plasma emitter housing + continuous cyan-gold beam with an impact starburst
    ctx.beginPath();
    ctx.roundRect(34, 62, 62, 40, 9);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(96, 72);
    ctx.lineTo(112, 82);
    ctx.lineTo(96, 92);
    ctx.stroke();
    ctx.save();
    ctx.strokeStyle = '#8ff3ff';
    ctx.shadowColor = '#5ee6ff';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(114, 82);
    ctx.lineTo(206, 82);
    ctx.stroke();
    ctx.restore();
    ctx.lineWidth = 6;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(212 + Math.cos(a) * 8, 82 + Math.sin(a) * 8);
      ctx.lineTo(212 + Math.cos(a) * 24, 82 + Math.sin(a) * 24);
      ctx.stroke();
    }
  } else if (kind === 'airstrike') {
    // Stealth delta-wing jet in profile-from-above + falling carpet bombs
    ctx.beginPath();
    ctx.moveTo(214, 60);
    ctx.lineTo(120, 30);
    ctx.lineTo(136, 54);
    ctx.lineTo(48, 50);
    ctx.lineTo(66, 62);
    ctx.lineTo(48, 74);
    ctx.lineTo(136, 68);
    ctx.lineTo(120, 92);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 7;
    for (const bx of [84, 128, 172]) {
      ctx.beginPath();
      ctx.moveTo(bx, 100);
      ctx.lineTo(bx - 6, 116);
      ctx.stroke();
    }
  } else if (kind === 'sniper') {
    // Long railgun rifle with scope + crosshair reticle
    ctx.beginPath();
    ctx.moveTo(30, 96);
    ctx.lineTo(62, 76);
    ctx.lineTo(112, 76);
    ctx.lineTo(112, 92);
    ctx.lineTo(70, 92);
    ctx.lineTo(44, 108);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(112, 82);
    ctx.lineTo(196, 82);
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(78, 56, 48, 12, 5);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(214, 82, 17, 0, Math.PI * 2);
    ctx.moveTo(214, 58);
    ctx.lineTo(214, 106);
    ctx.moveTo(190, 82);
    ctx.lineTo(238, 82);
    ctx.stroke();
  } else if (kind === 'tesla') {
    // Tesla coil: stacked rings on a pylon + forked electric arcs
    ctx.beginPath();
    ctx.roundRect(64, 104, 62, 16, 5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(95, 104);
    ctx.lineTo(95, 50);
    ctx.stroke();
    for (const [ry, rw] of [
      [92, 26],
      [76, 20],
      [60, 14],
    ]) {
      ctx.beginPath();
      ctx.ellipse(95, ry, rw, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(95, 40, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.strokeStyle = '#9fe8ff';
    ctx.shadowColor = '#5ee6ff';
    ctx.lineWidth = 7;
    for (const arc of [
      [108, 38, 136, 30, 150, 52, 184, 40, 204, 62],
      [108, 46, 140, 66, 158, 58, 182, 86, 214, 92],
    ]) {
      ctx.beginPath();
      ctx.moveTo(arc[0], arc[1]);
      for (let i = 2; i < arc.length; i += 2) ctx.lineTo(arc[i], arc[i + 1]);
      ctx.stroke();
    }
    ctx.restore();
  } else {
    // Twin hovering combat drones
    for (const cx of [84, 172]) {
      ctx.beginPath();
      ctx.roundRect(cx - 26, 72, 52, 24, 9);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 40, 56);
      ctx.lineTo(cx - 8, 56);
      ctx.moveTo(cx + 8, 56);
      ctx.lineTo(cx + 40, 56);
      ctx.moveTo(cx - 24, 56);
      ctx.lineTo(cx - 20, 72);
      ctx.moveTo(cx + 24, 56);
      ctx.lineTo(cx + 20, 72);
      ctx.moveTo(cx, 96);
      ctx.lineTo(cx, 112);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Crisp gold caption underneath (auto-fit so long names never clip)
  const label = WEAPON_LABELS[kind];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  fitFont(ctx, label, 236, 28, 16);
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.strokeText(label, 128, 140);
  ctx.fillStyle = '#fff08a';
  ctx.fillText(label, 128, 140);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(3.2, 2.0, 1);
  return sprite;
}

/** Red-and-black diagonal hazard tape texture for solid indestructible lane blockers. */
export function createHazardStripeTexture(): THREE.CanvasTexture {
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
