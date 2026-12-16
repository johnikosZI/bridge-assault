import { overlay } from './pranks.js';
import { art, brush, ink, shell, tire, truck } from './art.js';
import { tracks, obstacle, spacing, lap } from './game.js';
import { scenery, prop, gags } from './props.js';

function skyline(w, h, index, scale) {
  const t = tracks[index];
  return art(
    w,
    h,
    (c) => {
      const { grad, oval, box, path } = brush(c);
      c.fillStyle = grad(0, h, ...t.sky);
      c.fillRect(0, 0, w, h);
      let seed = 19;
      function random() {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
      }
      const night = index === 0 || index === 3;
      if (night) {
        for (let i = 0; i < 125; i++) {
          const x = random() * w,
            y = random() * h * 0.8,
            r = random() * 1.7;
          oval(x, y, r, r, '#fff9');
          if (i % 9 === 0) {
            box(x - 0.8, y - 5, 1.6, 10, 1, 'white');
            box(x - 4, y - 0.9, 8, 1.8, 1, 'white');
          }
        }
      }
      c.save();
      c.translate(w * 0.77, h * 0.46);
      const r = Math.min(h * 0.22, w * 0.115);
      for (const n of [1.7, 1.38, 1.16]) oval(0, 0, r * n, r * n, '#fffbc616');
      oval(0, 0, r, r, grad(-r, r * 2, '#ffffdc', index === 3 ? '#fd648c' : '#ffdd75'));
      if (index === 0) {
        for (const [x, y, s] of [
          [-0.3, -0.45, 0.2],
          [0.39, 0.12, 0.29],
          [-0.11, 0.55, 0.11],
        ])
          oval(x * r, y * r, r * s, r * s, '#f9c65599');
        for (let i = 0; i < 5; i++) {
          c.save();
          c.translate((random() * 3 - 1.9) * r, (random() * 1.5 - 0.65) * r);
          c.scale(0.38 + random() * 0.48, 0.56);
          path(
            'M-24 -8 Q-9 -9 -3 0 L-2 -6 L1 -3 L5 -6 L5 0 Q13 -9 25 -6 Q17 -2 18 7 Q4 3 0 14 Q-4 4 -16 7 Q-15 -1 -24 -8',
            ink,
          );
          c.restore();
        }
      }
      if (index === 3) {
        c.rotate(-0.37);
        c.beginPath();
        c.ellipse(0, 0, r * 1.65, r * 0.26, 0, -0.55, Math.PI + 0.55);
        c.strokeStyle = '#ffdb73';
        c.lineWidth = r * 0.14;
        c.stroke();
      }
      c.restore();
      if (!night)
        for (let i = 0; i < 10; i++) {
          const x = random() * w,
            y = (0.2 + random() * 0.57) * h;
          for (let j = 0; j < 3; j++)
            oval(x + (j - 1) * h * 0.1, y - (j % 2) * h * 0.05, h * 0.11, h * 0.07, '#ffffff9c');
        }
      for (let layer = 0; layer < 2; layer++) {
        const col = t.hills[layer],
          unit = Math.min(h, w * 0.7);
        for (let x = -unit * 0.1; x < w + unit * 0.23; x += unit * 0.19) {
          const height = unit * (0.21 + random() * 0.19 - layer * 0.11);
          oval(x, h, unit * 0.29, height, col);
          if (index === 0) {
            for (let j = 0; j < 6; j++) {
              const px = x + random() * unit * 0.21,
                py = h - height * 0.8;
              path(
                'M' + (px - 12) + ' ' + py + ' l12 -' + (random() * 45 + 22) + ' L' + (px + 13) + ' ' + py + 'Z',
                col,
              );
            }
          }
        }
        if (index === 0 && !layer) {
          c.save();
          c.translate(w * 0.2, h * 0.82);
          c.scale(unit / 280, unit / 280);
          for (let j = -1; j <= 1; j++) {
            const y = j === 0 ? -95 : -60;
            c.save();
            c.translate(j * 29, y);
            c.rotate(j * 0.09);
            c.fillStyle = '#351455';
            c.fillRect(-15, 0, 30, 125);
            path('M-21 0 L5 -49 L21 0Z', '#351455');
            for (let i = 0; i < 2; i++) box(-6 + i * 9, 10, 5, 14, 2, '#ffba41');
            c.restore();
          }
          c.restore();
        }
      }
    },
    scale,
  );
}

const props = new Map();
export function getProp(kind) {
  if (!props.has(kind)) props.set(kind, prop(kind));
  return props.get(kind);
}
export function scene(canvas) {
  const c = canvas.getContext('2d');
  let w,
    h,
    scale,
    sky,
    tree,
    track,
    skyHeight,
    bodyKey,
    parts,
    clock = 0,
    wiggle = 0;
  const particles = [],
    flying = [];
  function resize() {
    w = innerWidth;
    h = innerHeight;
    scale = Math.min(2, devicePixelRatio, Math.sqrt(1100000 / (w * h)));
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    c.setTransform(scale, 0, 0, scale, 0, 0);
    sky = null;
  }
  resize();
  function burst(kind, side = 0) {
    if (kind) {
      const direction = side || (Math.random() > 0.5 ? 1 : -1);
      flying.push({ kind, age: 0, side: direction, mini: false });
      // Three tiny ducklings, ghost twins or a flock of startled chickens.
      const babies = kind === 'duck' ? 3 : kind === 'chicken' ? 4 : kind === 'ghost' ? 2 : 0;
      for (let n = 0; n < babies; n++)
        flying.push({ kind, age: -0.07 * n, side: -direction * (0.48 + n * 0.27), mini: true });
    }
    for (let i = 0; i < 24; i++)
      particles.push({
        age: 0,
        dx: Math.random() * 2 - 1,
        dy: Math.random() + 0.35,
        color: i % 3 === 0 && kind ? gags[kind][1] : ['#fc45a3', '#ffe044', '#5cffda', '#fff'][i % 4],
      });
    if (particles.length > 120) particles.splice(0, particles.length - 120);
  }
  let location;
  function draw(dt, ride, look, screen, face, parkPosition) {
    clock += dt;
    const garage = screen === 'garage',
      home = screen === 'home',
      menu = garage || home || screen === 'tracks';
    if (parkPosition) {
      location = parkPosition;
      c.clearRect(0, 0, w, h);
      overlay(c, w, h, location, ride, clock, getProp);
      effects(dt, location.width, location.x, location.y, ride);
      return;
    }
    const wide = w > h * 1.22;
    const horizon = Math.round(h * (garage && !wide ? 0.37 : menu ? 0.51 : wide ? 0.3 : 0.345));
    if (!sky || track !== look.track || skyHeight !== horizon) {
      if (track !== look.track || !tree) tree = scenery(look.track);
      track = look.track;
      skyHeight = horizon;
      sky = skyline(w, horizon, track, scale);
    }
    const key = [look.monster, look.paint, look.body, look.wheel].join();
    if (bodyKey !== key) {
      parts = { monster: look.monster, shell: shell(look.monster, look.paint, look.body), tire: tire(look.wheel) };
      bodyKey = key;
    }
    const power = ride.powerTime > 0 ? ride.power : -1;
    const spec = tracks[track],
      road = Math.min(w * 0.68, h * 0.85);
    const distance = menu ? 0 : ride.distance;
    const base = h * (wide ? 0.826 : 0.765),
      depth = base - horizon;
    const center = w / 2;
    const xPos = menu ? 0 : ride.x;
    const segment = distance / 96,
      t = segment % 1,
      offset = Math.floor(segment) % 8;
    const curve =
      (spec.turns[offset] + (spec.turns[(offset + 1) % 8] - spec.turns[offset]) * t * t * (3 - 2 * t)) *
      Math.min(road * 0.68, w * 0.38);
    const mid = (p) => center + curve * Math.max(0, 1 - p) ** 2 - road * p * xPos;
    const project = (z) => 10 / (10 + z);
    c.drawImage(sky, 0, 0, w, horizon);
    c.fillStyle = spec.ground;
    c.fillRect(0, horizon, w, h - horizon);
    function strip(a, b, inner, outer, color) {
      const y = horizon + depth * a,
        bottom = horizon + depth * b + 0.8;
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(mid(a) + inner * road * a, y);
      c.lineTo(mid(a) + outer * road * a, y);
      c.lineTo(mid(b) + outer * road * b, bottom);
      c.lineTo(mid(b) + inner * road * b, bottom);
      c.fill();
    }
    for (let i = 46; i >= -4; i--) {
      const z = 3 * i - (distance % 3);
      const p = project(z + 3),
        q = project(Math.max(-7, z));
      if (p < 0 || horizon + p * depth > h) continue;
      const odd = (i + Math.floor(distance / 3)) % 2;
      if (odd) {
        c.fillStyle = '#370e4c13';
        c.fillRect(0, horizon + p * depth, w, (q - p) * depth + 1);
      }
      strip(p, q, -1.12, 1.12, odd ? spec.stripe : '#fff2d8');
      strip(p, q, -1.025, 1.025, spec.edge);
      strip(p, q, -0.98, 0.98, spec.road);
      if (odd) {
        strip(p, q, -0.98, 0.98, '#ffffff07');
        for (const s of [-1, 1]) strip(p, q, s * 0.34, s * 0.36, '#fff4ce66');
      }
      for (const s of [-1, 1]) strip(p, q, s * 0.87, s * 0.98, '#140d342b');
    }
    function shadow(x, y, size) {
      c.fillStyle = '#180a35a3';
      c.beginPath();
      c.ellipse(x, y, size, size * 0.19, 0, 0, Math.PI * 2);
      c.fill();
    }
    const finish = lap - (distance % lap);
    if (!menu && finish < 120) {
      for (let j = 0; j < 3; j++) {
        for (let col = 0; col < 16; col++) {
          strip(
            project(finish + j + 1),
            project(finish + j),
            col / 8 - 1,
            (col + 1) / 8 - 1,
            (j + col) % 2 ? ink : '#fff',
          );
        }
      }
    }
    // Paint from the horizon toward the camera.
    for (let i = 14; i >= 0; i--) {
      const z = 10 * i + 4 - (distance % 10);
      const p = project(z),
        x = mid(p),
        y = horizon + depth * p;
      const size = road * p * 0.54;
      for (const s of [-1, 1]) {
        const tx = x + s * road * p * 1.43;
        if (tx + size / 2 < 0 || tx - size / 2 > w) continue;
        shadow(tx, y, size * 0.35);
        c.drawImage(tree, tx - size / 2, y - size * 1.75, size, size * 1.75);
      }
      if (menu) continue;
      const n = Math.floor((distance + z - 24) / spacing);
      const dz = 24 + n * spacing - distance;
      if (n < ride.next || dz <= z - 10 || dz > z) continue;
      const item = obstacle(track, n),
        k = project(dz),
        r = road * k;
      const ox = mid(k) + item.x * r,
        oy = horizon + depth * k;
      if (item.kind === 'ramp') {
        const top = project(dz + 5),
          end = mid(top) + road * item.x * top,
          width = road * top * 0.52;
        const ty = horizon + depth * top - r * 0.235;
        c.save();
        c.translate(ox, oy);
        c.scale(r, r);
        c.fillStyle = '#ff642a';
        c.strokeStyle = ink;
        c.lineWidth = 0.018;
        c.beginPath();
        c.moveTo(-0.52, 0);
        c.lineTo((end - ox - width) / r, (ty - oy) / r);
        c.lineTo((end - ox + width) / r, (ty - oy) / r);
        c.lineTo(0.52, 0);
        c.closePath();
        c.fill();
        c.stroke();
        for (let j = 0; j < 3; j++) {
          const f = 0.12 + j * 0.29;
          c.save();
          c.translate(((end - ox) / r) * f, ((ty - oy) / r) * f);
          c.scale(1 - 0.35 * f, 1);
          c.strokeStyle = '#ffed55';
          c.lineWidth = 0.043;
          c.beginPath();
          c.moveTo(-0.34, 0);
          c.lineTo(0, -0.07);
          c.lineTo(0.34, 0);
          c.stroke();
          c.restore();
        }
        c.restore();
      } else {
        const size = r * 0.51;
        shadow(ox, oy, size * 0.39);
        c.drawImage(
          getProp(power === 1 ? 'chicken' : item.kind),
          ox - size / 2,
          oy - size * (1.04 + 0.045 * Math.sin(clock * 6 + n)),
          size,
          size,
        );
      }
    }
    if (screen === 'tracks') {
      c.fillStyle = '#180c3380';
      c.fillRect(0, 0, w, h);
      return;
    }
    if (menu) {
      const x = wide ? w * (garage ? 0.26 : 0.72) : center;
      const y = h * (garage ? (wide ? 0.81 : 0.505) : wide ? 0.8 : 0.654);
      const size = Math.min(
        w * (wide ? 0.46 : 0.89),
        h * (garage ? (wide ? 0.84 : 0.48) : wide ? 0.85 : 0.49),
        680,
      );
      location = { x, y, width: size };
      wiggle = Math.max(0, wiggle - dt * 2);
      shadow(x, y, size * 0.52);
      truck(
        c,
        parts,
        x,
        y - size * 0.12 * Math.sin(wiggle * Math.PI),
        size,
        clock,
        Math.sin(clock * 2) * 0.28 + wiggle * Math.sin(clock * 30),
        0,
        0,
        face,
      );
      return;
    }
    const width = Math.min(road * 0.69, h * 0.425) * (power === 5 ? 1.62 : 1);
    shadow(center, base, width * (0.49 - ride.height * 0.037));
    const lift = ride.height * Math.min(road * 0.111, h * 0.061);
    if (ride.speed > 4) {
      for (let i = 0; i < 16; i++) {
        const f = (distance * 0.048 + i * 0.137) % 1;
        c.fillStyle = i % 3 ? '#ffdfbf70' : '#fff8';
        c.beginPath();
        c.arc(
          center + (i % 2 ? 1 : -1) * width * (0.32 + 0.25 * f),
          base + width * (f * 0.2 - 0.04),
          width * 0.052 * (1 - f),
          0,
          Math.PI * 2,
        );
        c.fill();
      }
    }
    location = { x: center, y: base - lift, width };
    truck(c, parts, center, base - lift, width, clock, ride.vx * 0.57, ride.bounce, distance, face, ride);
    overlay(c, w, h, location, ride, clock, getProp);
    effects(dt, width, center, base, ride);
  }
  function effects(dt, width, center, base, ride) {
    for (let i = flying.length - 1; i >= 0; i--) {
      const obj = flying[i],
        f = (obj.age += dt);
      if (f > 1.1) {
        flying.splice(i, 1);
        continue;
      }
      if (f < 0) continue;
      const size = width * (0.64 - f * 0.27) * (obj.mini ? 0.55 : 1);
      const stretch =
        obj.kind === 'jelly' ? 1 + 0.4 * Math.sin(24 * f) : obj.kind === 'cake' ? 1 + Math.max(0, 1 - 6 * f) : 1;
      c.save();
      c.translate(
        center + obj.side * width * f * 1.25,
        base - width * 0.31 - h * (obj.mini ? 1.4 * f - 1.62 * f * f : 1.9 * f - 1.92 * f * f),
      );
      c.rotate(obj.side * f * 10);
      c.scale(stretch, 1 / stretch);
      c.drawImage(getProp(obj.kind), -size / 2, -size / 2, size, size);
      c.restore();
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const b = particles[i],
        f = (b.age += dt);
      if (f > 1) {
        particles.splice(i, 1);
        continue;
      }
      c.fillStyle = b.color;
      const x = center + b.dx * width * f * 1.6,
        y = base - h * (f * b.dy - f * f) - width * 0.31;
      c.fillRect(x, y, 6 + 4 * Math.cos(f * 18), 9);
    }
  }
  return {
    resize,
    position: () => location,
    draw,
    burst,
    wiggle() {
      wiggle = 1;
    },
    clear() {
      particles.length = flying.length = 0;
    },
  };
}
