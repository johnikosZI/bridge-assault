import { art, brush, ink } from './art.js';
import { clamp } from './game.js';

function dad() {
  return art(220, 210, (c) => {
    const { oval, box, path } = brush(c);
    // Dad on a ridiculously small pink tricycle.
    for (const [x, r] of [
      [39, 19],
      [150, 29],
    ]) {
      oval(x, 174, r, r, '#eefaff', 9);
      oval(x, 174, 6, 6, '#ff4ca6', 3);
    }
    path('M39 174 L104 147 L150 174 L132 108 H113 M104 147 L72 116', null, 14);
    path('M39 174 L104 147 L150 174 L132 108 H113 M104 147 L72 116', null, 8, '#ff4ca6');
    path('M67 120 L124 125 L112 157', null, 20);
    box(98, 149, 37, 16, 7, '#ffcc29', 4);
    box(47, 71, 56, 61, 18, '#28baee', 5);
    path('M75 92 L106 113 L132 106', null, 19);
    path('M75 92 L106 113 L132 106', null, 12, '#ffbc88');
    oval(83, 54, 51, 44, '#ffbb82', 5);
    path('M34 44 Q41 7 89 8 L121 24 L62 39 L56 64 L46 62Z', '#653125', 4);
    for (const x of [87, 115]) {
      oval(x, 53, 13, 16, 'white', 4);
      oval(x + 4, 55, 5, 8, ink);
    }
    oval(103, 82, 14, 11, ink);
    oval(109, 67, 12, 7, '#ff8860', 3);
    path('M22 40 Q39 -14 109 15 L140 34 L93 33Z', '#ffd92e', 5);
    box(59, 15, 20, 21, 7, '#fc525b', 3);
  });
}
let dadImage;
export function overlay(c, w, h, location, ride, clock, getProp) {
  const { x, y, width: size, aim } = location;
  const power = ride.powerTime > 0 ? ride.power : -1;
  const gag = ride.jokeTime > 0 ? ride.joke : -1;
  const { oval, box, path } = brush(c);
  const colors = ['#ff3674', '#ffa523', '#faff3e', '#6afa33', '#3ffff3', '#9a55ff'];
  if (ride.park?.rival && !ride.park.rival.caught) {
    const r = ride.park.rival;
    const spacing = Math.min(w * 0.053, 28);
    const cy = Math.max(34, Math.min(47, h * 0.065));
    for (let j = 0; j < 3; j++) {
      const cx = w * 0.5 + spacing * (j - 1),
        size = spacing * 0.39;
      oval(cx, cy, size, size, ink, 2);
      oval(cx, cy, size * 0.6, size * 0.6, j < r.wheels ? '#cfff27' : '#8365ad');
      if (j < r.wheels) oval(cx, cy, size * 0.27, size * 0.27, ink);
    }
  }
  if (power === 1 || (power === 0 && ride.park?.aim)) {
    const tx = aim?.visible ? aim.x : w * 0.5,
      ty = aim?.visible ? aim.y : h * 0.37;
    if (power === 1) {
      for (let i = 0; i < 6; i++) {
        const a = (i - 2.5) * 3;
        path(
          'M' +
            (x + a) +
            ' ' +
            (y - size * 0.5) +
            ' Q' +
            (x - 55 + a) +
            ' ' +
            (ty - 54) +
            ' ' +
            (tx + a) +
            ' ' +
            ty,
          null,
          4,
          colors[i],
        );
      }
      for (let j = 0; j < 4; j++) {
        const t = (j * 0.27 + clock * 0.84) % 1;
        c.drawImage(
          getProp('chicken'),
          tx + (j % 2 ? 1 : -1) * t * 125 - 32,
          ty - 35 - 120 * Math.sin(t * Math.PI),
          64,
          64,
        );
      }
    } else if (aim?.visible && ride.powerTime > 2.6) {
      const t = (3.4 - ride.powerTime) / 0.8;
      c.drawImage(getProp('cake'), tx + (x - tx) * t - 29, ty + (y - size * 0.4 - ty) * t - 29, 58, 58);
    }
  }
  if (!ride.park) {
    c.save();
    c.translate(x, y);
    c.scale(size / 400, size / 400);
    if (power === 2)
      for (const s of [-1, 1]) {
        c.save();
        c.scale(s, 1);
        c.translate(135, -155);
        c.rotate(0.42 * Math.sin(clock * 10));
        path('M0 0 Q70 -109 185 -78 Q146 -52 163 -1 Q87 -30 84 27 Q36 17 20 57Z', '#b02ae7', 10);
        c.restore();
      }
    if (power === 0) {
      oval(0, -108, 99, 57, ink);
      oval(0, -80, 54, 21, '#ff5393');
    }
    if (gag === 4) c.drawImage(getProp('chicken'), -175, -330, 350, 350);
    if (gag === 5) {
      box(-143, -221, 286, 63, 20, 'white', 8);
      box(-64, -195, 128, 80, 24, '#fff', 6);
      box(-142, -210, 284, 16, 7, '#fc5299');
    }
    if (gag === 0)
      for (let j = 0; j < 10; j++)
        oval(140 * Math.sin(j * 3.7), -40 + ((j * 53 + clock * 180) % 170), 36, 34, '#beff56ac');
    c.restore();
    if (power === 3) {
      c.fillStyle = '#17cbe89e';
      c.fillRect(0, h * 0.54, w, h);
      for (let j = 0; j < 12; j++)
        oval((j * w) / 11, h * 0.54 + Math.sin(clock * 7 + j) * 12, w / 12, 19, '#48f4ff');
    }
  }
  if (gag === 1) {
    for (let j = 0; j < 34; j++) {
      const f = (clock * 0.63 + j * 0.217) % 1,
        d = 25 + ((j * 13) % 56);
      c.drawImage(getProp('duck'), ((j * 173) % w) + Math.sin(clock * 4 + j) * 16 - 22, f * (h + 130) - 95, d, d);
    }
  }
  if (gag === 2) {
    dadImage ??= dad();
    const f = 3.8 - ride.jokeTime,
      k = Math.min(w * 0.42, h * 0.48, 230);
    const px = w * 0.58,
      py = h * 0.42;
    const move = clamp(f / 1.1, 0, 1);
    c.save();
    c.translate(px - (1 - move) * w * 0.8, py - k * 0.59 * Math.sin(move * Math.PI));
    c.rotate(-Math.sin(move * Math.PI) * 0.65);
    c.drawImage(dadImage, -k * 0.59, -k * 0.64, k, k);
    c.restore();
    c.drawImage(getProp('cake'), px - k * 0.29, py - k * 0.26, k, k);
    if (f > 1.08) {
      for (let j = 0; j < 20; j++) {
        const a = j * 2.4,
          b = Math.min(0.72, (f - 1.08) * 2) * ((j % 3) + 1) * k * 0.41;
        oval(px + b * Math.sin(a), py + b * Math.cos(a), k * 0.095, k * 0.08, j % 2 ? '#ffc5ed' : '#fffde5');
      }
      oval(px - k * 0.27, py - k * 0.55, k * 0.3, k * 0.1, '#fffdf4', 3);
      oval(px - k * 0.31, py - k * 0.65, k * 0.087, k * 0.087, '#ff2154', 3);
    }
  }
}

// Body-local hit regions follow the moving and jumping truck, in either layout.
export function poke(pos, x, y) {
  if (!pos) return;
  if (pos.nose && Math.hypot(x - pos.nose.x, y - pos.nose.y) < Math.max(22, pos.width * 0.13)) return 'sneeze';
  const u = (x - pos.x) / pos.width,
    v = (pos.y - y) / pos.width;
  if (Math.abs(u) > 0.48 || v < 0 || v > 0.73) return;
  if (!pos.nose && Math.abs(u) < 0.19 && v > 0.29 && v < 0.48) return 'sneeze';
  return v < 0.31 ? 'laugh' : 'roar';
}

export function expression(c, face, m, time) {
  const { oval, path, box } = brush(c);
  const asleep = face.mood === 'sleep',
    sneeze = face.mood === 'sneeze';
  const look = face.mood === 'scared';
  for (const s of m === 1 ? [0] : [-1, 1]) {
    const cx = s * 43,
      r = s ? 29 : 44,
      cy = 106;
    if (asleep || sneeze || face.mood === 'laugh') {
      oval(cx, cy, r + 4, r * 0.83, '#e2f6ff', 5);
      path(
        'M' + (cx - r * 0.74) + ' ' + cy + ' q' + r * 0.74 + ' ' + (asleep ? 22 : -26) + ' ' + r * 1.48 + ' 0',
        null,
        7,
      );
    } else if (look || face.dx || face.dy) {
      oval(cx, cy, r, r * 0.91, '#fffce1', 6);
      const px = cx + face.dx * r * 0.35,
        py = cy + face.dy * r * 0.28;
      oval(px, py, r * 0.54, r * 0.59, m === 1 ? '#62e4ff' : '#ffa425', 3);
      oval(px, py, look ? 6 : r * 0.34, look ? 8 : r * 0.44, ink);
      oval(px - 5, py - 6, 4, 4, 'white');
    }
  }
  if (face.mood === 'roar' || face.mood === 'laugh' || look) {
    oval(0, 175, look ? 42 : 90, look ? 36 : 42, ink);
    oval(0, 189, 30, 13, '#ff5287');
  }
  if (face.air) box(-28, 177, 56, 58 + Math.sin(time * 15) * 12, 22, '#ff539a', 5);
  if (asleep) {
    c.fillStyle = 'white';
    c.font = '36px Russo';
    c.fillText('Z z z', 71, 30 + Math.sin(time * 4) * 8);
  }
  if (sneeze)
    for (let i = 0; i < 8; i++) {
      const f = (time * 2 + i * 0.18) % 1;
      oval(Math.sin(i * 4) * f * 156, 143 + f * 108, 14 * f, 16 * f, '#adff29', 3);
    }
}
