import * as T from 'three';
import { painted, type Paint } from './bridge.ts';
import type { Landmark } from './trailModels.ts';
export type Room = Landmark | 'rift' | 'sky' | 'moon';

// These canvases are painted once, at a room boundary, never in the frame loop.
const skies = new Map<Room, HTMLCanvasElement>();
const planks = new Map<Room, T.CanvasTexture>();

function tools(c: Paint) {
  let seed = 13243;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const polygon = (shade: string, ...p: number[]) => {
    c.beginPath();
    c.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    c.closePath();
    c.fillStyle = shade;
    c.fill();
  };
  const ring = (x: number, y: number, r: number, color: string, w = 3) => {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.stroke();
  };
  const light = (x: number, y: number, r: number, color: string) => {
    const gradient = c.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, color.slice(0, 7) + '00');
    c.fillStyle = gradient;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  };
  return { rnd, polygon, ring, light };
}

function sky(room: Room) {
  const el = document.createElement('canvas');
  el.width = 768;
  el.height = 1440;
  const c = el.getContext('2d')!;
  const { rnd, polygon, ring, light } = tools(c);
  const town = room === 'village',
    web = room === 'spider';
  const gradient = c.createLinearGradient(0, 0, 0, 1120);
  const colors = town
    ? ['#31205d', '#fe813e', '#843046', '#2c1624']
    : web
      ? ['#0d031d', '#661761', '#271040', '#0e0719']
      : ['#100f39', '#3252b6', '#2a1251', '#140e28'];
  colors.forEach((col, i) => gradient.addColorStop([0, 0.31, 0.54, 1][i], col));
  c.fillStyle = gradient;
  c.fillRect(0, 0, 768, 1440);
  if (room === 'moon') {
    const night = c.createLinearGradient(0, 0, 0, 1350);
    for (const [i, color] of ['#200b37', '#ee453b', '#661137', '#1d0a24'].entries())
      night.addColorStop(i / 3, color);
    c.fillStyle = night;
    c.fillRect(0, 0, 768, 1440);
    for (let i = 0; i < 440; i++) light(rnd() * 768, rnd() * 990, 2 + rnd() * 5, '#ffcb84');
    light(384, 326, 342, '#ff3316');
    for (const r of [136, 152, 221]) ring(384, 326, r, '#ffb16a', r === 136 ? 10 : 2);
    c.fillStyle = '#530d25';
    c.beginPath();
    c.arc(384, 326, 131, 0, Math.PI * 2);
    c.fill();
    light(346, 371, 120, '#fb3426');
    for (const side of [-1, 1])
      for (let n = 0; n < 10; n++) {
        const x = 384 + side * (170 + 22 * n);
        const y = 590 - 18 * n - rnd() * 190;
        polygon('#260f2a', x - 39, 1190, x - 22, y, x, y - 110, x + 24, y, x + 41, 1190);
        for (let i = 0; i < 6; i++) {
          c.fillStyle = '#ee5431';
          c.fillRect(x - 2, y + 12 + 43 * i, 5, 28);
        }
      }
    el.className = 'room-sky';
    return el;
  }
  if (room === 'sky' || room === 'rift') {
    const wind = room === 'sky';
    const backdrop = c.createLinearGradient(0, 0, 0, 1440);
    backdrop.addColorStop(0, wind ? '#1e416e' : '#130f33');
    backdrop.addColorStop(0.33, wind ? '#f8ae80' : '#912593');
    backdrop.addColorStop(0.6, wind ? '#9971ad' : '#1f1544');
    backdrop.addColorStop(1, wind ? '#18395b' : '#0c0828');
    c.fillStyle = backdrop;
    c.fillRect(0, 0, 768, 1440);
    if (wind) {
      light(480, 286, 248, '#ffffb8fb');
      for (let k = 0; k < 230; k++) {
        const x = rnd() * 790,
          y = 175 + rnd() * 1120,
          r = 18 + rnd() * 90;
        const tint = c.createLinearGradient(0, y - r, 0, y + r);
        tint.addColorStop(0, '#fffadfa1');
        tint.addColorStop(1, '#bb83ad24');
        c.fillStyle = tint;
        c.beginPath();
        c.ellipse(x, y, 1.73 * r, r * 0.69, 0, 0, 7);
        c.fill();
      }
      for (let k = 0; k < 9; k++) {
        const x = rnd() * 738,
          y = 170 + rnd() * 863;
        polygon('#432751', x - 57, y, x + 61, y, x + 28, y + 36, x - 19, y + 36);
        polygon('#842641', x, y - 118, x - 41, y - 13, x, y - 13);
        polygon('#fff3cf', x + 6, y - 109, x + 58, y - 19, x + 7, y - 19);
        c.fillStyle = '#3b2445';
        c.fillRect(x, y - 131, 5, 143);
      }
    } else {
      light(384, 274, 383, '#ff91d4d6');
      c.save();
      c.translate(384, 272);
      for (let k = 0; k < 64; k++) {
        c.rotate(Math.PI / 32);
        const r = 178 + rnd() * 144;
        polygon('#c77dff8a', -2, 116, 12, r, 2, r * 1.45);
      }
      for (const r of [95, 102, 108, 171, 176]) ring(0, 0, r, '#fdd079af', 2.7);
      c.fillStyle = '#1c092e';
      c.beginPath();
      c.arc(0, 0, 93, 0, 7);
      c.fill();
      c.restore();
      for (let k = 0; k < 255; k++) light(rnd() * 768, rnd() * 1440, 1 + rnd() * 6, '#ffe4ccfa');
      for (const s of [-1, 1])
        for (let k = 0; k < 13; k++) {
          const x = 384 + s * (168 + rnd() * 265),
            y = 130 + rnd() * 1047;
          polygon('#311564', x - 54, y, x + 3, y - 126, x + 52, y, x, y + 142);
          polygon('#b291f3', x - 54, y, x + 3, y - 126, x - 20, y, x, y + 142);
          polygon('#efbcff', x - 54, y, x + 3, y - 126, x + 52, y, x + 4, y - 82);
        }
    }
    el.className = 'room-sky';
    return el;
  }
  if (town) {
    light(368, 255, 245, '#fff39bea');
    c.fillStyle = '#fff3ba';
    c.beginPath();
    c.arc(368, 255, 69, 0, 7);
    c.fill();
    for (let layer = 0; layer < 4; layer++) {
      for (let x = -80; x < 800; x += 36 + rnd() * 39) {
        const y = 310 + layer * 126 - rnd() * 123 + Math.sin(x / 70) * 44;
        const h = 26 + rnd() * 75,
          w = 22 + rnd() * 36;
        const col = ['#c36350', '#83404d', '#58203c', '#33162b'][layer];
        c.fillStyle = col;
        c.fillRect(x - w, y, 2 * w, 960);
        polygon(col, x - w - 10, y + 2, x, y - h, x + w + 10, y + 2);
        polygon('#180f2f49', x - w - 10, y + 2, x, y - h, x + 12, y + 2);
        c.fillRect(x - 4, y - h - 18, 6, 30);
        polygon('#a32739', x, y - h - 21, x + 30, y - h - 13, x, y - h - 8);
        c.fillStyle = '#ffcc6d';
        for (let yy = y + 12; yy < y + 212; yy += 37) {
          for (let k = 0; k < 3; k++) if (rnd() < 0.59) c.fillRect(x - w + 9 + (2 * k * w) / 3, yy, 7, 15);
        }
      }
    }
    for (let k = 0; k < 38; k++) {
      const x = rnd() * 768,
        y = 40 + rnd() * 450;
      light(x, y, 43, '#ffa73788');
      polygon('#ffd77c', x - 6, y - 7, x, y - 11, x + 6, y - 7, x + 4, y + 9, x - 4, y + 9);
    }
  } else {
    const glow = web ? '#fd49cb' : '#48f9ff';
    light(384, 310, 374, glow + '4d');
    for (let j = 0; j < 3; j++) {
      for (let x = 0; x < 800; x += 21 + rnd() * 22) {
        const edge = Math.abs(x - 384) / 384;
        const n = (0.4 + edge) * rnd() * 340 + 25 - j * 45;
        const shade = ['#20133490', '#180d31c0', '#0c0623'][j];
        polygon(shade, x - 106, -60, x + 60, -60, x + 21, n * 0.46, x, n, x - 19, n * 0.44);
        polygon(
          shade,
          x - 120,
          1300,
          x - 29,
          634 + 92 * j,
          x,
          562 - edge * rnd() * 298 + j * 95,
          x + 38,
          657 + j * 100,
          x + 110,
          1300,
        );
      }
    }
    if (web) {
      // A suspended queen's nest and distant eyes.
      for (const side of [-1, 1]) {
        for (let k = 0; k < 14; k++) {
          const x = 384 + side * (121 + rnd() * 255),
            y = 136 + rnd() * 602;
          c.strokeStyle = '#caa3f05e';
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(x, 0);
          c.lineTo(x, y);
          c.stroke();
          c.fillStyle = '#784181';
          c.beginPath();
          c.ellipse(x, y, 14, 26, 0, 0, 7);
          c.fill();
          light(x - 5, y - 6, 22, '#fff0ffe3');
        }
        for (let k = 0; k < 3; k++) {
          const x = 384 + side * (33 + k * 48),
            y = 233 - k * 24;
          light(x, y, 50 - k * 5, '#ff1168bd');
          polygon(
            '#ff85c4',
            x - 19,
            y - 11 * side,
            x + 12,
            y + 2 * side,
            x + 18,
            y + 12 * side,
            x - 9,
            y + 7 * side,
          );
        }
      }
    } else {
      // A huge dial behind the treasure train.
      for (const r of [172, 163, 127, 90]) ring(384, 335, r, '#ffd25a92', r === 163 ? 11 : 3);
      c.save();
      c.translate(384, 335);
      for (let i = 0; i < 32; i++) {
        c.rotate(Math.PI / 16);
        polygon(i % 4 ? '#edb547' : '#fff69b', -4, 130, 4, 130, 0, 157);
      }
      c.restore();
      for (let j = 0; j < 38; j++) {
        const x = rnd() < 0.5 ? rnd() * 167 : 768 - rnd() * 167;
        const y = 240 + rnd() * 809,
          w = 13 + rnd() * 34,
          h = w * (2 + rnd() * 3);
        const ox = x + (384 - x) * 0.15;
        polygon('#6c5ee6', x - w, y, ox, y - h, x + w, y, x, y + w);
        polygon('#849dfc', x - w, y, ox, y - h, x, y - w, x, y + w);
        polygon('#5df1ff', ox, y - h, x + w, y, x, y - w);
        light(ox, y - h, w * 2.8, glow + '59');
      }
    }
    for (let i = 0; i < 230; i++) {
      const x = rnd() * 768,
        y = rnd() * 970;
      light(x, y, 5 + rnd() * 9, glow + 'af');
      c.fillStyle = '#ffedca';
      c.fillRect(x, y, 2, 3);
    }
  }
  el.className = 'room-sky';
  return el;
}

export function roomSky(room: Room) {
  if (!skies.has(room)) skies.set(room, sky(room));
  return skies.get(room)!;
}

export function roomFloor(room: Room) {
  if (planks.has(room)) return planks.get(room)!;
  const texture = painted(768, 768, (c) => {
    const { rnd, polygon, light, ring } = tools(c);
    if (room === 'village' || room === 'sky') {
      c.fillStyle = '#2e1420';
      c.fillRect(0, 0, 768, 768);
      for (let y = 0; y < 768; y += 64) {
        const x0 = 152 + Math.floor(rnd() * 460);
        for (const [x, w] of [
          [0, x0],
          [x0, 768 - x0],
        ]) {
          c.fillStyle = 'hsl(' + (16 + rnd() * 9) + ' 35% ' + (26 + rnd() * 10) + '%)';
          c.fillRect(x + 2, y + 1, w - 4, 60);
          c.fillStyle = '#ffd78d54';
          c.fillRect(x + 4, y + 2, w - 9, 3);
          for (let i = 0; i < 28; i++)
            c.fillRect(x + rnd() * w * 0.72, y + 6 + rnd() * 52, rnd() * w * 0.28, 0.56);
          for (const xx of [x + 16, x + w - 16]) for (const yy of [y + 12, y + 48]) ring(xx, yy, 3, '#331f25');
        }
      }
      for (const x of [18, 730]) {
        c.fillStyle = '#913326';
        c.fillRect(x, 0, 20, 768);
        for (let i = 0; i < 768; i += 28) polygon('#faad53', x, i, x + 10, i + 14, x + 20, i, x + 10, i + 7);
      }
    } else if (room === 'moon') {
      c.fillStyle = '#301429';
      c.fillRect(0, 0, 768, 768);
      for (let n = 0; n < 4; n++)
        for (let k = 0; k < 4; k++) {
          const x = 192 * n + 96,
            y = k * 192 + 96;
          polygon('#58203a', x - 92, y - 94, x + 92, y - 94, x + 93, y + 92, x - 94, y + 92);
          ring(x, y, 64, '#952742', 3);
          ring(x, y, 38, '#762644', 5);
        }
      for (const x of [12, 756]) {
        c.fillStyle = '#f54f21';
        c.fillRect(x - 5, 0, 10, 768);
      }
    } else if (room === 'rift') {
      c.fillStyle = '#27173d';
      c.fillRect(0, 0, 768, 768);
      for (let x = 0; x < 768; x += 256) {
        const a = x + 128;
        polygon('#472753', x + 7, 0, x + 249, 0, x + 249, 768, x + 7, 768);
        for (let i = 0; i < 36; i++) light(x + rnd() * 245, rnd() * 768, 2 + rnd() * 7, '#d6aeffb7');
        for (let y = 128; y < 768; y += 256) {
          ring(a, y, 108, '#99648e', 3);
          ring(a, y, 95, '#805079', 2);
          polygon('#945c83', a - 38, y, a, y - 78, a + 38, y, a, y + 78);
          polygon('#422040', a - 30, y, a, y - 66, a + 30, y, a, y + 66);
        }
      }
    } else if (room === 'vault') {
      c.fillStyle = '#171632';
      c.fillRect(0, 0, 768, 768);
      for (let x = 0; x < 768; x += 256)
        for (let y = 0; y < 768; y += 192) {
          polygon(
            '#644671',
            x + 4,
            y + 19,
            x + 19,
            y + 3,
            x + 237,
            y + 3,
            x + 252,
            y + 19,
            x + 252,
            y + 175,
            x + 237,
            y + 189,
            x + 19,
            y + 189,
            x + 4,
            y + 175,
          );
          polygon(
            '#2e2650',
            x + 6,
            y + 21,
            x + 21,
            y + 7,
            x + 235,
            y + 7,
            x + 250,
            y + 21,
            x + 250,
            y + 173,
            x + 235,
            y + 186,
            x + 21,
            y + 186,
            x + 6,
            y + 173,
          );
          light(x + 128, y + 90, 109, '#7c9cff39');
          polygon('#c5986055', x + 92, y + 98, x + 128, y + 44, x + 164, y + 98, x + 128, y + 146);
          polygon('#26274a', x + 100, y + 98, x + 128, y + 56, x + 156, y + 98, x + 128, y + 133);
        }
      for (const x of [12, 36, 730, 754]) {
        c.fillStyle = '#d39542';
        c.fillRect(x, 0, 5, 768);
      }
      for (const x of [24, 742]) {
        c.fillStyle = '#8dcbff';
        c.fillRect(x, 0, 4, 768);
      }
    } else {
      c.fillStyle = '#261334';
      c.fillRect(0, 0, 768, 768);
      light(384, 384, 488, '#88356968');
      c.translate(384, 384);
      for (let i = 0; i < 14; i++) {
        c.rotate(Math.PI / 7);
        polygon('#b891bc87', -2, 0, 2, 0, 1, 540, -3, 540);
        for (let d = 41; d < 580; d += 60) {
          c.strokeStyle = '#b78ad184';
          c.lineWidth = 3;
          c.beginPath();
          c.moveTo(0, d);
          c.quadraticCurveTo(-d * 0.16, d * 0.8, -d * Math.sin(Math.PI / 7), d * Math.cos(Math.PI / 7));
          c.stroke();
        }
      }
    }
  });
  texture.wrapT = T.RepeatWrapping;
  texture.repeat.y = 6;
  texture.anisotropy = 4;
  planks.set(room, texture);
  return texture;
}
