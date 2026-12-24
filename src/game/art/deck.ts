import type { BiomeId } from '../types';
import { noise } from './facets';
import { iceSlab } from './holiday';

/**
 * Light and dark tint that ages a paving block, then the colour drifted against each curb.
 * The Hollow and Titan's Reach paint their own worn decks (hollow.ts, titanSurfaces.ts).
 */
const WEAR: Partial<Record<BiomeId, { pale: string; deep: string; polish: string; drift: string }>> = {
  canyon: { pale: '255,226,176', deep: '96,48,36', polish: '255,236,200', drift: '244,206,146' },
  magma: { pale: '206,150,150', deep: '14,8,14', polish: '214,170,170', drift: '20,12,18' },
  frost: { pale: '255,255,255', deep: '58,118,166', polish: '236,252,255', drift: '255,255,255' },
  toxic: { pale: '168,200,196', deep: '6,14,16', polish: '176,214,206', drift: '58,96,44' },
  crimson: { pale: '255,206,190', deep: '6,2,6', polish: '255,196,176', drift: '8,2,8' },
  holiday: { pale: '255,232,196', deep: '58,24,14', polish: '255,234,204', drift: '244,249,255' },
};

/**
 * Age and inlay for the bridge deck: uneven blocks, chipped corners, a path polished by marching
 * feet and one small detail that belongs to each world. It goes under the lane paint and stays low
 * in contrast, because gates, rings and arrows have to win. Plain fills only: Endless paints the
 * next world's deck during play.
 */
export function wearDeck(ctx: CanvasRenderingContext2D, S: number, biome: BiomeId, lanes: number[]): void {
  const wear = WEAR[biome];
  if (!wear) return;
  // Its own seed, so decoration never moves the gameplay rolls
  const rand = noise(0x51de + biome.length * 977);
  const { pale, deep, polish, drift } = wear;
  // Pale stone shows on a dark deck far sooner than on sand or ice
  const lift = biome === 'canyon' || biome === 'frost' ? 0.34 : 0.13;
  const W = 128,
    H = 64;

  for (let y = 0; y < S; y += H) {
    for (let x = y % W ? -H : 0; x < S; x += W) {
      const tone = rand() - 0.5;
      ctx.fillStyle = tone > 0 ? `rgba(${pale},${(tone * lift).toFixed(3)})` : `rgba(${deep},${(-tone * 0.34).toFixed(3)})`;
      ctx.fillRect(x, y, W, H);
      const roll = rand();
      if (roll < 0.4) {
        // Chipped corner with a lit lower lip
        const size = 7 + rand() * 9,
          right = rand() < 0.5,
          cx = right ? x + W : x,
          s = right ? -1 : 1;
        ctx.fillStyle = `rgba(${deep},0.42)`;
        ctx.beginPath();
        ctx.moveTo(cx, y);
        ctx.lineTo(cx + s * size * 1.5, y);
        ctx.lineTo(cx + s * size * 0.6, y + size * 0.5);
        ctx.lineTo(cx, y + size);
        ctx.fill();
        ctx.fillStyle = `rgba(${pale},0.2)`;
        ctx.fillRect(Math.min(cx, cx + s * size), y + size, size, 1.5);
      }
      if (roll > 0.62) inlay(ctx, biome, x, y, W, H, pale, deep);
    }
  }

  // The middle of every lane is worn smooth
  for (const f of lanes) {
    const half = S * 0.09;
    const worn = ctx.createLinearGradient(f * S - half, 0, f * S + half, 0);
    worn.addColorStop(0, `rgba(${polish},0)`);
    worn.addColorStop(0.5, `rgba(${polish},0.09)`);
    worn.addColorStop(1, `rgba(${polish},0)`);
    ctx.fillStyle = worn;
    ctx.fillRect(f * S - half, 0, half * 2, S);
  }

  // Sand, soot, snow or moss banked against the curbs. Whole waves, so the tile repeats cleanly.
  for (const right of [false, true]) {
    for (const [reach, alpha] of biome === 'holiday' ? [[60, 0.5], [46, 0.85]] : [[58, 0.16], [44, 0.2]]) {
      ctx.fillStyle = `rgba(${drift},${alpha})`;
      ctx.beginPath();
      ctx.moveTo(right ? S : 0, 0);
      for (let y = 0; y <= S; y += 32) {
        const a = (y / S) * Math.PI * 2;
        const d = reach + Math.sin(a * 2 + (right ? 2 : 0)) * 11 + Math.sin(a * 5) * 5;
        ctx.lineTo(right ? S - d : d, y);
      }
      ctx.lineTo(right ? S : 0, S);
      ctx.fill();
    }
  }
}

function inlay(ctx: CanvasRenderingContext2D, biome: BiomeId, x: number, y: number, W: number, H: number, pale: string, deep: string): void {
  if (biome === 'canyon') {
    // A carved border, half rubbed away
    ctx.strokeStyle = `rgba(${deep},0.2)`;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 11, y + 11, W - 22, H - 22);
    ctx.strokeStyle = `rgba(${pale},0.2)`;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 12.5, y + 12.5, W - 22, H - 22);
  } else if (biome === 'magma') {
    // Iron staples holding a split slab together
    for (const dx of [34, 86]) {
      ctx.fillStyle = 'rgba(12,8,14,0.6)';
      ctx.fillRect(x + dx, y - 9, 8, 18);
      ctx.fillRect(x + dx - 4, y - 10, 16, 5);
      ctx.fillRect(x + dx - 4, y + 5, 16, 5);
      ctx.fillStyle = `rgba(${pale},0.22)`;
      ctx.fillRect(x + dx - 4, y - 10, 16, 1.5);
    }
  } else if (biome === 'frost') {
    // Air trapped under clear ice
    for (let i = 0; i < 5; i++) {
      const bx = x + 14 + ((i * 41 + y) % 100),
        by = y + 12 + ((i * 23 + x) % 40),
        r = 1.4 + ((i + y / H) % 3);
      ctx.fillStyle = `rgba(${deep},0.13)`;
      ctx.beginPath();
      ctx.arc(bx, by, r + 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(${pale},0.45)`;
      ctx.fillRect(bx - r * 0.5, by - r * 0.6, r, 1.5);
    }
  } else if (biome === 'toxic') {
    // Riveted tread plate
    ctx.fillStyle = `rgba(${pale},0.12)`;
    for (let ty = 0; ty < 3; ty++) {
      for (let tx = 0; tx < 7; tx++) {
        if ((tx + ty) % 2) ctx.fillRect(x + 19 + tx * 14, y + 16 + ty * 15, 9, 3);
        else ctx.fillRect(x + 22 + tx * 14, y + 13 + ty * 15, 3, 9);
      }
    }
    for (const [dx, dy] of [[7, 8], [W - 11, 8], [7, H - 11], [W - 11, H - 11]]) {
      ctx.fillStyle = `rgba(${deep},0.6)`;
      ctx.fillRect(x + dx, y + dy + 1, 5, 5);
      ctx.fillStyle = `rgba(${pale},0.36)`;
      ctx.fillRect(x + dx, y + dy, 4, 3);
    }
  } else if (biome === 'holiday') {
    iceSlab(ctx, x, y, W, H);
  } else {
    // Gilt corners let into the marble
    ctx.fillStyle = 'rgba(224,170,72,0.3)';
    for (const [cx, cy, sx, sy] of [[x + 9, y + 9, 1, 1], [x + W - 7, y + 9, -1, 1], [x + 9, y + H - 7, 1, -1], [x + W - 7, y + H - 7, -1, -1]]) {
      ctx.fillRect(sx > 0 ? cx : cx - 15, sy > 0 ? cy : cy - 2, 15, 2);
      ctx.fillRect(sx > 0 ? cx : cx - 2, sy > 0 ? cy : cy - 11, 2, 11);
    }
  }
}
