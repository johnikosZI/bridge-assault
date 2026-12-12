import * as THREE from 'three';
import type { BiomeId } from '../types';
import { noise } from './facets';

const skies = {
  canyon: ['#584673', '#f88056', '#ffce82', '#ad4f50', '#582f45', '#fff4ae'],
  magma: ['#240e35', '#a02c3b', '#ff8335', '#792039', '#37152d', '#ffcd55'],
  frost: ['#25205a', '#368ec7', '#94fff6', '#4c89c2', '#274579', '#edffff'],
  toxic: ['#161b3c', '#176058', '#b1ec68', '#297068', '#163746', '#efffa3'],
  crimson: ['#260f42', '#b02356', '#ffad71', '#872252', '#411838', '#fff9bd'],
};

/** A painted backdrop behind the furthest span. Perspective keeps it aligned
 * with the horizon on narrow phones and during the finishing camera move. */
export function paintSky(biome: BiomeId) {
  const [zenith, mid, mist, far, near, sun] = skies[biome];
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const rand = noise(758);
  const sky = ctx.createLinearGradient(0, 0, 0, 512);
  for (const [stop, color] of [zenith, mid, mist, far, near].entries()) sky.addColorStop(stop / 4, color);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1024, 512);
  const disc = (x: number, y: number, r: number) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
  };
  const sx = 559,
    sy = 242;
  const glow = ctx.createRadialGradient(sx, sy, 25, sx, sy, 165);
  glow.addColorStop(0, sun + 'ed');
  glow.addColorStop(0.43, sun + '55');
  glow.addColorStop(1, sun + '00');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 1024, 512);
  ctx.fillStyle = sun;
  disc(sx, sy, 32);
  ctx.fill();
  if (biome === 'magma' || biome === 'crimson') {
    ctx.fillStyle = near;
    disc(sx - 3, sy - 5, 28);
    ctx.fill();
  }
  ctx.strokeStyle = sun + '99';
  for (const r of [48, 51, 74]) {
    disc(sx, sy, r);
    ctx.stroke();
  }
  for (let i = 0; i < 190; i++) {
    const x = rand() * 1024,
      y = rand() * 248;
    ctx.fillStyle = sun + 'aa';
    ctx.fillRect(x, y, 1.6, 1.6);
    if (i % 4) continue;
    ctx.fillStyle = sun + '35';
    ctx.beginPath();
    ctx.moveTo(x - 100, y);
    ctx.lineTo(x, y - 2 - rand() * 5);
    ctx.lineTo(x + 48, y);
    ctx.fill();
  }
  // Staggered silhouettes with broken ridgelines and a half-buried citadel.
  for (let layer = 0; layer < 3; layer++) {
    ctx.fillStyle = [far + '65', far + 'bc', near][layer];
    ctx.beginPath();
    ctx.moveTo(0, 512);
    for (let x = 0; x <= 1060; x += 14) {
      const y = 253 + layer * 34 - Math.min(105, Math.abs(x - 512) * 0.33) * (0.38 + rand() * 0.62);
      ctx.lineTo(x, y);
      if (biome === 'canyon') ctx.lineTo(x + 10, y);
    }
    ctx.lineTo(1080, 512);
    ctx.fill();
    if (layer !== 1) continue;
    for (let i = -5; i <= 5; i++) {
      const x = 449 + i * 11,
        y = 205 + Math.abs(i) * 12 + rand() * 25;
      ctx.fillRect(x - 6, y, 12, 150);
      ctx.beginPath();
      ctx.moveTo(x - 9, y);
      ctx.lineTo(x, y - (i === 0 ? 64 : 24));
      ctx.lineTo(x + 9, y);
      ctx.fill();
      ctx.fillStyle = sun;
      ctx.fillRect(x - 1, y + 4, 2, 7);
      ctx.fillStyle = far;
    }
  }
  // A distant gatehouse straddles the deck vanishing point.
  ctx.globalAlpha = 0.68;
  ctx.fillStyle = far;
  ctx.fillRect(481, 240, 62, 42);
  for (const x of [486, 538]) {
    ctx.fillRect(x - 7, 218, 14, 70);
    ctx.beginPath();
    ctx.moveTo(x - 10, 218);
    ctx.lineTo(x, 189);
    ctx.lineTo(x + 10, 218);
    ctx.fill();
    ctx.fillStyle = sun;
    ctx.fillRect(x - 1, 223, 2, 9);
    ctx.fillStyle = far;
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = mist;
  ctx.beginPath();
  ctx.arc(512, 257, 15, Math.PI, 2 * Math.PI);
  ctx.fill();
  ctx.fillRect(497, 256, 30, 19);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const skyMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(320, 160),
    new THREE.MeshBasicMaterial({ map, fog: false, toneMapped: false }),
  );
  skyMesh.position.z = -190;
  return skyMesh;
}
