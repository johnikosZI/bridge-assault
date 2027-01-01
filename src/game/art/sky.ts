import * as THREE from 'three';
import { QUALITY } from '../perf';
import type { BiomeId } from '../types';
import { Facets, noise, painted } from './facets';
import { SLEIGH_MOON, paintAurora, paintFirs, paintSleigh } from './holiday';
import { MOON, paintGraveRidge, paintMoon } from './hollow';
import { colors } from './spans';
import { paintStormscape } from './titan';

const skies = {
  canyon: ['#584673', '#f88056', '#ffce82', '#ad4f50', '#582f45', '#fff4ae'],
  magma: ['#240e35', '#a02c3b', '#ff8335', '#792039', '#37152d', '#ffcd55'],
  frost: ['#25205a', '#368ec7', '#94fff6', '#4c89c2', '#274579', '#edffff'],
  toxic: ['#161b3c', '#176058', '#b1ec68', '#297068', '#163746', '#efffa3'],
  crimson: ['#260f42', '#b02356', '#ffad71', '#872252', '#411838', '#fff9bd'],
  hollow: ['#0b0d2c', '#3a3a86', '#9fa6e8', '#4a4c92', '#23244f', '#f2f6ff'],
  titan: ['#0a2229', '#286a6e', '#d9b27c', '#24565a', '#0f2d33', '#ffe2a6'],
  holiday: ['#0a1238', '#25408c', '#8fa9e6', '#3c5597', '#1c2a5e', '#fff3cf'],
};

/** Where the painted world stands. The deck stops five metres short of it, at y = 0. */
const HORIZON_Z = -190;
const LOW = -20,
  HIGH = 80,
  W = 1024,
  H = 512;
// World x and the texture column it lands on. Portrait screens only ever see the
// middle of the plane, so most of the texels go there.
const COLUMNS = [
  [-160, 0],
  [-64, 150],
  [64, 874],
  [160, W],
];
/**
 * A full window on a computer sees past the painted panels, and past the sides of the canyon floor to what
 * is below them. The edge colours carry on out to here, and the fog colour down to here.
 */
const WIDE_EDGE = 480;
const WIDE_FOOT = -400;

function mixed(a: string, b: string, t: number) {
  return '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
}

/** Painted in metres with y up, so the gatehouse can be set out around the real deck. */
function paintPanel(ctx: CanvasRenderingContext2D, biome: BiomeId, edge: number) {
  const [zenith, mid, mist, far, near, sun] = skies[biome];
  const rand = noise(758);
  const sky = ctx.createLinearGradient(0, HIGH, 0, 0);
  for (const [stop, color] of [zenith, mid, mist].entries()) sky.addColorStop(stop / 2, color);
  ctx.fillStyle = sky;
  ctx.fillRect(-160, LOW, 320, HIGH - LOW);
  if (biome === 'titan') {
    paintStormscape(ctx, skies.titan, LOW, mixed);
    paintGatehouse(ctx, biome, edge);
    return;
  }
  const disc = (x: number, y: number, r: number) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
  };
  const spire = (x: number, w: number, y: number, tip: number) => {
    ctx.beginPath();
    ctx.moveTo(x - w, y);
    ctx.lineTo(x, tip);
    ctx.lineTo(x + w, y);
    ctx.fill();
  };
  const moonlit = biome === 'hollow', festive = biome === 'holiday';
  const sx = moonlit ? MOON.x : festive ? SLEIGH_MOON.x : 16,
    sy = moonlit ? MOON.y : festive ? SLEIGH_MOON.y : 24;
  if (festive) paintAurora(ctx);
  const glow = ctx.createRadialGradient(sx, sy, 7, sx, sy, 48);
  glow.addColorStop(0, sun + 'ed');
  glow.addColorStop(0.43, sun + '55');
  glow.addColorStop(1, sun + '00');
  ctx.fillStyle = glow;
  ctx.fillRect(-160, LOW, 320, HIGH - LOW);
  ctx.fillStyle = sun;
  if (!moonlit) {
    disc(sx, sy, 9.5);
    ctx.fill();
  }
  if (biome === 'magma' || biome === 'crimson') {
    ctx.fillStyle = near;
    disc(sx - 0.9, sy + 1.5, 8.4);
    ctx.fill();
  }
  ctx.strokeStyle = sun + '99';
  ctx.lineWidth = 0.3;
  for (const r of moonlit || festive ? [] : [15, 16, 23]) {
    disc(sx, sy, r);
    ctx.stroke();
  }
  for (let i = 0; i < 190; i++) {
    const x = rand() * 320 - 160,
      y = 3 + rand() * 77;
    ctx.fillStyle = sun + 'aa';
    ctx.fillRect(x, y, 0.4, 0.4);
    if (i % 4 || festive) continue;
    ctx.fillStyle = sun + '35';
    ctx.beginPath();
    ctx.moveTo(x - 31, y);
    ctx.lineTo(x, y + 0.6 + rand() * 1.6);
    ctx.lineTo(x + 15, y);
    ctx.fill();
  }
  if (moonlit) paintMoon(ctx, sun);
  if (festive) paintSleigh(ctx, near);
  // Broken ridgelines and a half-buried citadel. The further the paler, so the
  // backdrop always sits behind the hazy end of the modelled scenery.
  const tones = [mixed(mist, far, 0.34), mixed(mist, far, 0.62), mixed(mist, far, 0.86)];
  for (let layer = 0; layer < 3; layer++) {
    ctx.fillStyle = tones[layer];
    ctx.beginPath();
    ctx.moveTo(-160, LOW);
    for (let x = -160; x <= 166; x += 4.4) {
      const y = 3 - layer * 7 + Math.min(36, Math.abs(x) * (moonlit ? 0.13 : 0.33)) * (0.38 + rand() * 0.62);
      ctx.lineTo(x, y);
      if (biome === 'canyon') ctx.lineTo(x + 3.1, y);
    }
    ctx.lineTo(170, LOW);
    ctx.fill();
    if (layer !== 1) continue;
    const keep = mixed(mist, far, 0.8);
    for (let i = -5; i <= 5; i++) {
      const x = -edge - 17 + i * 3.4,
        y = 18 - Math.abs(i) * 3.4 - rand() * 7;
      ctx.fillStyle = keep;
      ctx.fillRect(x - 1.8, -30, 3.6, y + 30);
      spire(x, 2.7, y, y + (i === 0 ? 20 : 8));
      ctx.fillStyle = sun;
      ctx.fillRect(x - 0.3, y - 3.4, 0.6, 2.2);
    }
  }
  if (moonlit) paintGraveRidge(ctx, mixed(mist, far, 0.9));
  if (festive) paintFirs(ctx, mixed(mist, far, 0.92), rand);
  paintGatehouse(ctx, biome, edge);
}

function paintGatehouse(ctx: CanvasRenderingContext2D, biome: BiomeId, edge: number) {
  const [, , mist, far, , sun] = skies[biome];
  const spire = (x: number, w: number, y: number, tip: number) => {
    ctx.beginPath();
    ctx.moveTo(x - w, y);
    ctx.lineTo(x, tip);
    ctx.lineTo(x + w, y);
    ctx.fill();
  };
  // The gatehouse the bridge runs into. Its mouth clears both curbs of this deck
  // and its threshold is the deck's own height, y = 0, which is also the centre
  // the sky grows around in the victory shot, so the two cannot drift apart.
  const mouth = edge + 1.15,
    tower = edge + 4,
    stone = mixed(mist, far, 0.93),
    lit = mixed(mist, far, 0.7);
  ctx.fillStyle = stone;
  ctx.fillRect(-tower, LOW, tower * 2, 14.4 - LOW);
  for (let x = -tower; x < tower; x += 1.9) ctx.fillRect(x, 14.3, 1.1, 1.2);
  ctx.fillStyle = lit;
  ctx.fillRect(-tower, 13, tower * 2, 0.5);
  for (const s of [-1, 1]) {
    const x = s * tower;
    ctx.fillStyle = stone;
    ctx.fillRect(x - 2.4, LOW, 4.8, 19 - LOW);
    spire(x, 3.3, 18.8, 29);
    ctx.fillStyle = lit;
    ctx.fillRect(x + 0.7, LOW, 1.7, 19 - LOW);
    ctx.fillRect(x - 3, 18.3, 6, 0.7);
    ctx.fillStyle = sun;
    ctx.fillRect(x - 0.45, 13.6, 0.9, 3);
  }
  const dawn = ctx.createRadialGradient(0, 1, 0.5, 0, 1, 11);
  dawn.addColorStop(0, sun);
  dawn.addColorStop(1, mist);
  ctx.beginPath();
  ctx.moveTo(-mouth, LOW);
  ctx.lineTo(-mouth, 5.4);
  ctx.ellipse(0, 5.4, mouth, 5.8, 0, Math.PI, 0, true);
  ctx.lineTo(mouth, LOW);
  ctx.closePath();
  ctx.fillStyle = dawn;
  ctx.fill();
  ctx.strokeStyle = lit;
  ctx.lineWidth = 0.7;
  ctx.stroke();
}

/** The last stretch before the gatehouse: deck, curbs and headlands. Spans stop short
 * of the horizon and a crossing's deck runs out well before it, so this closes the gap.
 * Pinned to the world: a crossing scrolls its scenery and the finale enlarges its sky. */
class Reach extends THREE.Mesh {
  override updateWorldMatrix() {
    this.matrixWorld.makeTranslation(0, 0, HORIZON_Z);
  }
}

function reach(biome: BiomeId, edge: number) {
  const b = new Facets();
  const [dark, stone, light, , fire] = colors[biome];
  // Under the real deck and curbs, which cover it whenever they reach this far.
  b.block(0, -0.75, 42, edge * 2, 0.9, 78, stone);
  // Every world shares these outlines, so two can overlap at a border without a seam.
  const rand = noise(4021);
  for (const s of [-1, 1]) {
    b.block(s * (edge + 0.24), 0, 32, 0.6, 0.7, 60, dark);
    b.block(s * (edge + 0.24), 0.36, 32, 0.4, 0.05, 60, light);
    for (let i = 0; i < 5; i++) b.gem(s * (edge + 0.24), 0.9, 5 + i * 13, 0.3, 0.8, fire);
    for (let i = 0; i < 9; i++) {
      const x = s * (edge + 7 + i * 7 + rand() * 4),
        r = 5 + rand() * 4,
        h = -3 + i * 0.9 + rand() * 7;
      b.loft(x, 5 + rand() * 6, 5, [
        [-19, r * 1.2, 4, dark],
        [h - 3, r, 3, stone],
        [h, r * 0.7, 2, light],
      ], rand());
    }
  }
  const { geometry, material } = painted(b, false);
  return new Reach(geometry, material);
}

/** A painted backdrop behind the furthest span. Perspective keeps it aligned
 * with the horizon on narrow phones and during the finishing camera move. May pause at any `yield`. */
export function* skySteps(biome: BiomeId, edge: number) {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const columns = QUALITY.mobile ? COLUMNS : [[-WIDE_EDGE, 0], ...COLUMNS, [WIDE_EDGE, W]];
  const geometry = new THREE.PlaneGeometry(320, 160, columns.length - 1, 1);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, u] = columns[i % columns.length];
    position.setX(i, x);
    if (!QUALITY.mobile && position.getY(i) < 0) position.setY(i, WIDE_FOOT);
    // Rows below LOW clamp to the bottom texel. The abyss covers them.
    uv.setXY(i, u / W, (position.getY(i) - LOW) / (HIGH - LOW));
  }
  for (let i = 1; i < COLUMNS.length; i++) {
    const [x0, u0] = COLUMNS[i - 1],
      [x1, u1] = COLUMNS[i];
    const scale = (u1 - u0) / (x1 - x0),
      rise = H / (HIGH - LOW);
    ctx.save();
    ctx.beginPath();
    ctx.rect(u0, 0, u1 - u0, H);
    ctx.clip();
    ctx.setTransform(scale, 0, 0, -rise, u0 - x0 * scale, HIGH * rise);
    paintPanel(ctx, biome, edge);
    ctx.restore();
    yield;
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map, toneMapped: false });
  // Depth fog would swallow the whole backdrop. Bank the same live fog colour along
  // its foot instead: whatever the hour or the world, the deck and the abyss fade
  // into exactly what is painted behind them.
  // The Hollow's moon sits on the horizon, so its bank stays low.
  // Titan's Reach keeps its fog low, so the drowned host stands clear of it, and its cloud base
  // warms while the far lightning does. Every other world holds both at rest.
  const bank = { value: biome === 'hollow' || biome === 'holiday' ? 5 : biome === 'titan' ? 8 : 15 }, strike = { value: 0 };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.bank = bank;
    shader.uniforms.strike = skyMesh.userData.strike ?? strike;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float rise;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nrise = position.y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float rise;\nuniform float bank, strike;')
      .replace('#include <fog_fragment>', `gl_FragColor.rgb *= 1. + .55 * abs(strike) * smoothstep(4., 22., rise);
      #ifdef USE_FOG
        gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, 1. - smoothstep(-1., bank, rise));
      #endif`);
  };
  const skyMesh = new THREE.Mesh(geometry, material);
  skyMesh.position.z = HORIZON_Z;
  skyMesh.add(reach(biome, edge));
  return skyMesh;
}
