import * as T from 'three';
import { paints, clamp } from './game.js';
import { radius } from './park.js';
import { art } from './art.js';

const black = 0x211632,
  white = 0xfffbe0,
  yellow = 0xffd132,
  pink = 0xff3892,
  aqua = 0x3ff9ed;
const rainbow = [0xff465c, 0xff8b21, yellow, 0x95f42f, aqua, 0x9750ef, pink];
const tau = Math.PI * 2;
const { sin, cos } = Math;

// Batch the toys by geometry. A whole pile of flying bricks costs one draw call.
function shapes(scene, staticBatch = false) {
  const groups = new Map(),
    temp = new T.Object3D(),
    color = new T.Color();
  const material = new T.MeshLambertMaterial({ flatShading: true });
  function batch(geometry, count, mat = material) {
    const mesh = new T.InstancedMesh(geometry, mat, count);
    mesh.count = 0;
    mesh.frustumCulled = false;
    if (!staticBatch) mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    groups.set(mesh, count);
    scene.add(mesh);
    return mesh;
  }
  const cube = batch(new T.BoxGeometry(), staticBatch ? 1100 : 1050);
  const sphere = batch(new T.SphereGeometry(1, 10, 7), staticBatch ? 370 : 460);
  const cylinder = batch(new T.CylinderGeometry(1, 1, 1, 14), staticBatch ? 100 : 440);
  const cone = batch(new T.ConeGeometry(1, 1, 10), staticBatch ? 150 : 80);
  const ring = batch(new T.TorusGeometry(1, 0.23, 7, 18), staticBatch ? 10 : 55);
  const decal = batch(
    new T.CircleGeometry(1, 20),
    120,
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.35, depthWrite: false }),
  );
  const transform = new T.Matrix4(),
    stack = Array.from({ length: 8 }, () => new T.Matrix4());
  let depth = 0;
  function matrix(x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    temp.position.set(x, y, z);
    temp.rotation.set(rx, ry, rz, 'YXZ');
    temp.scale.set(w, h, d);
    temp.updateMatrix();
    return temp.matrix;
  }
  function push(x, y, z, rx = 0, ry = 0, rz = 0, size = 1) {
    stack[depth++].copy(transform);
    transform.multiply(matrix(x, y, z, size, size, size, rx, ry, rz));
  }
  function pop() {
    transform.copy(stack[--depth]);
  }
  function form(mesh, tint, x, y, z, w, h, d, rx, ry, rz) {
    if (mesh.count >= groups.get(mesh)) return;
    mesh.setMatrixAt(mesh.count, matrix(x, y, z, w, h, d, rx, ry, rz).premultiply(transform));
    mesh.setColorAt(mesh.count++, color.set(tint));
  }
  function box(tint, x, y, z, w, h, d, rx, ry, rz) {
    form(cube, tint, x, y, z, w, h, d, rx, ry, rz);
  }
  function ball(tint, x, y, z, w, h = w, d = w) {
    form(sphere, tint, x, y, z, w, h, d);
  }
  function tube(tint, x, y, z, r, h, rx, ry, rz) {
    form(cylinder, tint, x, y, z, r, h, r, rx, ry, rz);
  }
  function spike(tint, x, y, z, r, h, rx, ry, rz) {
    form(cone, tint, x, y, z, r, h, r, rx, ry, rz);
  }
  function hoop(tint, x, y, z, r, rx, ry, rz) {
    form(ring, tint, x, y, z, r, r, r, rx, ry, rz);
  }
  function shadow(x, z, w, h, y = 0.035) {
    form(decal, 0x1d0b43, x, y, z, w, h, 1, -Math.PI / 2);
  }
  function reset() {
    for (const mesh of groups.keys()) mesh.count = 0;
  }
  function finish() {
    for (const mesh of groups.keys()) {
      mesh.visible = mesh.count > 0;
      if (mesh.visible) {
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor.needsUpdate = true;
      }
    }
  }
  return { box, ball, tube, hoop, spike, push, pop, shadow, finish, reset };
}

function backdrop(w, h) {
  const ratio = w / h;
  const sky = art(
    1024,
    512,
    (c) => {
      const g = c.createLinearGradient(0, 0, 0, 512);
      for (const [n, col] of [
        [0, '#30195e'],
        [0.36, '#9e51e8'],
        [0.64, '#ff87af'],
        [1, '#ffd47f'],
      ])
        g.addColorStop(n, col);
      c.fillStyle = g;
      c.fillRect(0, 0, 1024, 512);
      c.translate(714, 82);
      c.scale(Math.min(1, 2 / ratio), Math.min(1, ratio / 2));
      c.translate(-688, -107);
      for (let i = 0; i < 196; i++) {
        const x = (i * 277) % 1024,
          y = ((i * i * 61) % 420) - 200,
          r = i % 4 === 0 ? 2.4 : 1.2;
        c.fillStyle = '#fff9de';
        c.fillRect(x - r, y - r, r * 2, r * 2);
        if (i % 4 === 0) {
          c.fillRect(x - 7, y - 0.75, 14, 1.5);
          c.fillRect(x - 1, y - 4, 2, 8);
        }
      }
      const moon = c.createRadialGradient(688, 107, 38, 688, 107, 83);
      moon.addColorStop(0, '#fff59d');
      moon.addColorStop(1, '#ffd56800');
      c.fillStyle = moon;
      c.fillRect(598, 16, 185, 178);
      c.fillStyle = '#fff9bf';
      c.beginPath();
      c.arc(688, 107, 48, 0, tau);
      c.fill();
      c.fillStyle = '#482370';
      for (let i = 0; i < 5; i++) {
        c.save();
        c.translate(562 + i * 44, 134 - 15 * Math.sin(i * 5));
        c.scale(0.85 + i * 0.11, 1);
        c.fill(new Path2D('M-21 -6Q-5 -6 0 1Q5 -6 21 -6Q14 -2 14 5Q4 3 0 10Q-5 3 -14 5Q-14 -3 -21 -6'));
        c.restore();
      }
    },
    1,
  );
  const texture = new T.CanvasTexture(sky);
  texture.colorSpace = T.SRGBColorSpace;
  return texture;
}
function grounds(scene) {
  const { box, ball, tube, spike, push, pop, finish } = shapes(scene, true);
  scene.fog = new T.FogExp2(0xd883ef, 0.011);
  scene.add(new T.HemisphereLight(0xfff2ff, 0xa879ec, 1.92));
  const sun = new T.DirectionalLight(0xffebc0, 2.16);
  sun.position.set(-22, 38, 16);
  scene.add(sun);
  tube(0x654294, 0, -0.17, 0, 85, 0.33);
  // Painted concentric race lanes and checkered start line.
  const floor = art(
    1024,
    1024,
    (c) => {
      c.translate(512, 512);
      c.fillStyle = '#7352a3';
      c.fillRect(-512, -512, 1024, 1024);
      for (const [r, width, col] of [
        [433, 54, '#503c80'],
        [385, 4, '#ffca4c'],
        [285, 83, '#593c85'],
        [242, 4, '#b285df'],
        [328, 4, '#b285df'],
        [130, 12, '#f55e9c'],
        [118, 4, '#ffd87f'],
      ]) {
        c.beginPath();
        c.arc(0, 0, r, 0, tau);
        c.lineWidth = width;
        c.strokeStyle = col;
        c.stroke();
      }
      for (let n = 0; n < 64; n++) {
        c.rotate(tau / 64);
        c.fillStyle = n % 2 ? '#fff3cf' : '#c472dc';
        c.fillRect(-8, 284, 16, 3);
        c.fillStyle = n % 2 ? '#fe6395' : '#ffefc3';
        c.fillRect(-21, 444, 42, 6);
      }
      for (let i = 0; i < 2400; i++) {
        c.fillStyle = i % 2 ? '#eebcff28' : '#37165340';
        c.fillRect(((i * 4537) % 1013) - 500, ((i * i * 73) % 1009) - 500, 2 + (i % 5), 2);
      }
      for (let i = 0; i < 14; i++)
        for (let j = 0; j < 3; j++) {
          c.fillStyle = (i + j) % 2 ? '#39254d' : '#fff2da';
          c.fillRect((i - 7) * 9, 233 + j * 9, 9, 9);
        }
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i * tau) / 10;
        c.lineTo(sin(a) * (i % 2 ? 47 : 97), -cos(a) * (i % 2 ? 47 : 97));
      }
      c.fillStyle = '#ffc041';
      c.fill();
    },
    2,
  );
  const map = new T.CanvasTexture(floor);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const ground = new T.Mesh(new T.PlaneGeometry(104, 104), new T.MeshBasicMaterial({ map }));
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  for (let i = 0; i < 56; i++) {
    const a = (i * tau) / 56;
    push(0, 0, 0, 0, -a);
    box(i % 2 ? 0x31ccd7 : 0xff5686, 0, 0.85, -radius - 4, 5.4, 1.7, 1.1);
    box(white, 0, 1.77, -47, 5.38, 0.16, 1.15);
    for (let j = 0; j < 3; j++) box(j % 2 ? 0x7840b7 : 0x482977, 0, 1 + j * 1.5, -50 - j * 2.6, 6.3, 2, 3);
    if (i % 4 === 0) {
      tube(black, 0, 5, -52, 0.19, 11);
      box(black, 0, 10, -52, 5.6, 2.4, 0.45);
      for (const x of [-1.8, 0, 1.8]) for (const y of [9.5, 10.5]) ball(white, x, y, -51.69, 0.64, 0.44, 0.3);
      spike(0x542583, 0, 7, -70, 13, 25 + (i % 17));
    } else {
      const tint = rainbow[i % 7];
      tube(black, 0, 4.7, -51, 0.1, 8.6);
      box(tint, 1, 8, -51, 2.2, 1.35, 0.16, 0, 0, -0.07);
      // Little glowing-eyed ghosts cheering in the stands.
      for (let j = 0; j < 2; j++) {
        const y = 3.2 + j * 1.6,
          z = -50 - j * 2.6;
        ball(j ? white : tint, 0, y, z, 1.5, 1.55, 1.16);
        for (const side of [-1, 1]) ball(black, side * 0.47, y + 0.23, z + 1.07, 0.2, 0.37, 0.16);
      }
      spike(i % 2 ? 0x683294 : 0x963caa, 0, 2, -66, 8, 14 + ((i * 7) % 18));
    }
    pop();
  }
  finish();
}

function toy(g, t, time) {
  const { box, ball, tube, hoop, push, pop, shadow } = g;
  const { kind: k, index: i, cooldown: cd } = t;
  const crush = k === 'car' || k === 'blocks' || k === 'cake';
  if (crush && cd > 0.4 && (k !== 'car' || cd < 4 || t.style === 'bite')) return;
  const col = rainbow[i % 7];
  push(t.x, 0, t.z, 0, -t.angle, 0, crush && cd > 0 && cd <= 0.4 ? 1 - cd / 0.4 : 1);
  shadow(0, 0, 3.2, 2.1);
  if (k === 'car') {
    if (cd > 0.4) box(col, 0, 0.13, 0, 5.4, 0.24, 2.4);
    else {
      box(col, 0, 0.76, 0, 4.65, 0.84, 2.07);
      box(0x25244a, 0, 1.42, 0, 2.61, 0.9, 1.87);
      box(aqua, 0, 1.52, 0.947, 2.41, 0.52, 0.05);
      box(col, 0, 1.93, 0, 2.93, 0.2, 2.03);
      box(col, 0, 1.52, 0.99, 0.15, 0.77, 0.14);
      for (const side of [-1, 1]) {
        box(yellow, side * 2.33, 0.77, 0, 0.08, 0.33, 1.6);
        for (const end of [-1, 1]) {
          tube(black, side * 1.5, 0.49, end, 0.52, 0.29, Math.PI / 2);
          tube(white, side * 1.5, 0.49, end * 1.17, 0.24, 0.06, Math.PI / 2);
        }
      }
    }
  } else if (k === 'blocks') {
    for (let row = 0; row < 4; row++)
      for (let x = 0; x < 4 - row; x++) {
        const px = (x - (3 - row) / 2) * 1.42;
        box(rainbow[(row + x + i) % 7], px, 0.68 + row * 1.39, 0, 1.37, 1.34, 1.7);
        tube(white, px, 0.68 + row * 1.39, 0.88, 0.34, 0.08, Math.PI / 2);
      }
  } else if (k === 'ramp') {
    box(0xff4825, 0, 1, 0, 6.4, 0.52, 6.6, 0.37);
    for (const side of [-1, 1]) {
      box(yellow, side * 3, 1.3, 0, 0.3, 0.2, 6.6, 0.37);
      for (let j = -1; j <= 1; j++)
        box(white, side, 1.44 - 0.62 * j, j * 1.6, 2.51, 0.13, 0.46, 0.37, side * -0.46);
    }
  } else if (k === 'spring') {
    tube(black, 0, 0.43, 0, 3.3, 0.75);
    tube(0x7430bb, 0, 0.83, 0, 2.8, 0.1);
    hoop(pink, 0, 0.68, 0, 2.81, Math.PI / 2);
    hoop(aqua, 0, 0.91, 0, 1.6 + 0.18 * sin(time * 5), Math.PI / 2);
    for (const x of [-1, 1]) ball(white, x * 0.43, 1, 0, 0.21, 0.1, 0.32);
  } else if (k === 'wash') {
    for (const x of [-1, 1]) {
      tube(0x1c7fbe, x * 3.7, 2.4, 0, 0.48, 5.1);
      for (let j = 0; j < 8; j++)
        box(j % 2 ? pink : aqua, x * 3.3, 0.57 + j * 0.58, 0, 1.9, 0.53, 1.95, 0, j + time * 5);
    }
    box(0x238bfb, 0, 5.3, 0, 8.7, 1.4, 2);
    for (let j = -3; j <= 3; j++) {
      ball(white, j, 5.33, 1.05, 0.34, 0.34, 0.13);
      const y = (time * 4.2 + j * 7 + 26) % 4.5;
      ball(aqua, j, 4.48 - y, 0, 0.18, 0.4, 0.18);
    }
  } else if (k === 'mud') {
    ball(0x76382d, 0, 0.035, 0, 4.7, 0.11, 3.8);
    for (let j = 0; j < 8; j++)
      ball(0xb45d39, 3.5 * sin(j * 5), 0.11, 2.8 * cos(j * 5), 0.72, 0.15 + 0.08 * sin(time * 4 + j), 0.6);
  } else if (k === 'cake') {
    for (let j = 0; j < 3; j++) {
      tube(j % 2 ? pink : 0xffaf59, 0, 0.72 + j * 1.36, 0, 3 - j * 0.67, 1.4);
      tube(white, 0, 1.32 + j * 1.36, 0, 3.1 - j * 0.67, 0.32);
      for (let b = 0; b < 8; b++)
        ball(
          j % 2 ? 0xff5729 : pink,
          (2.85 - j * 0.67) * sin((b * tau) / 8),
          1.38 + j * 1.36,
          (2.85 - j * 0.67) * cos((b * tau) / 8),
          0.36,
        );
    }
    ball(0xff203a, 0, 4.55, 0, 0.7);
  }
  pop();
}

function rig(g, ride, look, face) {
  const { box, ball, tube, hoop, spike, push, pop, shadow } = g;
  const p = ride.park,
    time = p.clock;
  const power = ride.powerTime > 0 ? ride.power : -1,
    joke = ride.jokeTime > 0 ? ride.joke : -1;
  const large = power === 5 ? 1.68 : 1;
  const flyApart = power === 4 ? sin(Math.PI * (ride.powerTime / 3.4)) ** 2 : 0;
  const phase = clamp(p.airtime / p.flightLength || 0, 0, 1);
  const flip = tau * (phase * phase * (3 - 2 * phase));
  const color = paints[look.paint],
    m = look.monster;
  const stomp = ride.bounce * 0.27;
  push(p.x, 0, p.z, 0, -p.yaw);
  shadow(0, 0, large * 2.9, large * 3.1, 0.18);
  if (p.wave > 0) hoop(power === 3 ? aqua : yellow, 0, 0.22, 0, (1 - p.wave) * 6 + 0.5, Math.PI / 2);
  push(
    0,
    ride.height + 1.65 * large,
    0,
    p.trick === 1 ? flip : 0,
    0,
    p.trick === 2 ? flip : p.turn * 0.074,
    large,
  );
  for (const s of [-1, 1])
    for (const end of [-1, 1]) {
      push(
        s * (1.77 + flyApart * 1.38),
        -0.57 + flyApart * (1 + end),
        end * (1.48 + flyApart),
        -ride.distance,
        flyApart * 4,
        0,
      );
      const accent = [0xffad27, 0xff483e, aqua, pink][look.wheel];
      if (joke === 3) {
        for (const side of [-1, 1]) hoop(0xffa435, side * 0.38, 0, 0, 0.91, 0, Math.PI / 2);
        hoop(0xff9f43, 0, 0, 0, 0.93, 0, Math.PI / 2);
        hoop(pink, s * 0.55, 0, 0, 0.91, 0, Math.PI / 2);
        for (let j = 0; j < 9; j++)
          box(rainbow[j % 7], s * 0.25, 1.11 * sin(j * 0.7), 1.11 * cos(j * 0.7), 0.68, 0.14, 0.18, j);
      } else {
        tube(black, 0, 0, 0, 1, 1.14, 0, 0, Math.PI / 2);
        for (let j = 0; j < 12; j++) {
          const a = (tau * j) / 12;
          box(j % 2 && look.wheel === 3 ? rainbow[j % 7] : 0x38304b, 0, cos(a), sin(a), 1.26, 0.18, 0.35, a, 0, 0);
        }
        for (const d of [-1, 1]) hoop(accent, d * 0.42, 0, 0, 0.84, 0, Math.PI / 2);
        tube(accent, s * 0.59, 0, 0, 0.62, 0.08, 0, 0, Math.PI / 2);
        tube(black, s * 0.65, 0, 0, 0.32, 0.07, 0, 0, Math.PI / 2);
        ball(white, s * 0.71, 0, 0, 0.13, 0.21, 0.21);
      }
      pop();
    }
  const hop = face.mood === 'laugh' || face.mood === 'sneeze' ? Math.abs(sin(time * 19)) * 0.36 : 0;
  push(0, -stomp + 0.05 * sin(time * 11) + hop + flyApart * 0.6, 0, 0, 0, -p.turn * 0.065);
  box(black, 0, -0.28, 0, 3.5, 0.46, 3.84);
  box(color, 0, 0.44, 0, 3.63, 1.19, 4.55);
  box(0x342947, 0, 1.32, look.body === 1 ? 0 : -0.41, 3.08, 1.05, [2.42, 4.12, 1.65][look.body]);
  box(color, 0, 1.91, look.body === 1 ? 0 : -0.41, 3.44, 0.27, [2.64, 4.39, 1.95][look.body]);
  for (const side of [-1, 1]) {
    box(color, side * 1.73, 0.57, 0, 0.85, 0.42, 4.7);
    tube(0x675c8c, side * 1.66, 1.48, 0.84, 0.22, 1.93);
    tube(white, side * 1.66, 2.45, 0.84, 0.27, 0.2);
    box(yellow, side * 1.6, 0.33, 2.34, 0.41, 0.31, 0.22);
    box(white, side * 1.21, 1.99, -0.27, 0.28, 0.1, 2.2);
    box(black, side * 1.5, -0.03, 2.31, 0.98, 0.17, 0.33);
    if (look.body === 2) box(0xffb42b, side * 1.36, 1.65, 0.48, 0.17, 1.4, 2.8, 0.44);
    if (power === 2) {
      push(side * 1.55, 1.21, 0.3, 0, 0, side * sin(time * 8) * 0.52);
      for (let j = 0; j < 4; j++) {
        box(0x552475, side * (0.51 + j * 0.87), 0.5 + j * 0.31, 0, 1.05, 1.3, 0.24, 0, 0, 0.28 * side);
        spike(pink, side * (0.51 + j * 0.87), -0.16 + j * 0.31, 0, 0.53, 1.25, Math.PI);
      }
      pop();
    }
  }
  const chicken = joke === 4;
  const mask = chicken ? white : color;
  push(0, 1.31 + flyApart * 1.7, 1.68, 0, flyApart * tau);
  ball(mask, 0, 0, 0, 1.74, 1.26, 0.88);
  if (chicken) for (let i = -1; i <= 1; i++) ball(0xfb243b, i * 0.44, 1.21, 0, 0.31, 0.56, 0.3);
  else
    for (const s of [-1, 1]) {
      if (m === 2 || m === 3) spike(m === 2 ? 0x65209e : aqua, s * 1.45, 0.69, 0, 0.73, 2.27, 0, 0, -s * 1.01);
      else if (m === 4) {
        box(white, s * 1.32, 0.73, 0, 0.35, 1.6, 0.35, 0, 0, -s * 0.69);
        ball(white, s * 1.8, 1.33, 0, 0.4);
      } else if (m !== 1) spike(white, s * 1.17, 1, 0, 0.42, 1.34, 0, 0, -s * 0.47);
    }
  if (!chicken && (m === 0 || m === 1 || m === 3 || m === 5))
    spike(m === 1 ? yellow : m === 5 ? white : mask, 0, 1.24, 0, 0.49, 1.05);
  for (const s of m === 1 && !chicken ? [0] : [-1, 1]) {
    const size = s === 0 ? 0.68 : 0.46;
    if (face.mood === 'sleep' || face.mood === 'laugh' || face.mood === 'sneeze') {
      box(black, s * 0.61, 0.31, 0.94, size * 1.68, 0.11, 0.15, 0, 0, s * 0.19);
      continue;
    }
    ball(black, s * 0.61, 0.31, 0.71, size + 0.078, size + 0.08, 0.24);
    ball(white, s * 0.61, 0.32, 0.82, size, size, 0.25);
    const scared = face.mood === 'scared' || p.scared;
    ball(
      0x362247,
      s * 0.58 + face.dx * 0.2,
      0.3 - face.dy * 0.17,
      1.04,
      scared ? 0.115 : 0.23,
      scared ? 0.15 : 0.28,
      0.13,
    );
    ball(white, s * 0.58 + face.dx * 0.2 + 0.09, 0.4 - face.dy * 0.17, 1.15, 0.083);
    if (s && !face.mood && !p.scared) box(black, s * 0.66, 0.74, 1.01, 1, 0.14, 0.18, 0, 0, s * 0.29);
  }
  const open = power === 0 || face.mood === 'roar' || face.mood === 'laugh';
  if (chicken) spike(0xff8125, 0, -0.31, 0.98, 0.45, 0.9, Math.PI / 2);
  else {
    ball(black, 0, -0.51, 0.76, 1.13, open ? 0.61 : 0.37, 0.31);
    for (let i = -3; i < 4; i++)
      spike(
        white,
        i * 0.28,
        -0.36,
        0.995 - 0.011 * i * i,
        0.16,
        m === 2 && Math.abs(i) === 2 ? 0.74 : 0.34,
        Math.PI,
      );
    if (open || ride.height > 1)
      ball(pink, 0, ride.height > 1 ? -1 : -0.78, 1.12, 0.47, ride.height > 1 ? 0.43 : 0.2, 0.51);
    ball(mask, 0, -0.04, 1.05, 0.23, 0.14, 0.17);
  }
  if (joke === 5) {
    box(white, 0, 0.81, 1.17, 3.05, 0.43, 0.32);
    box(white, 0, 0.42, 1.17, 1.56, 0.6, 0.32);
    box(pink, 0, 1.06, 1.18, 3.11, 0.14, 0.35);
    ball(0xff4455, 0, 0.54, 1.38, 0.26);
  }
  if (p.dirt)
    for (let j = 0; j < 22; j++)
      ball(0x813b25, 1.34 * sin(j * 7), 0.77 * cos(j * 3), 1.01, 0.13 + (j % 4) * 0.045);
  pop();
  pop();
  pop();
  if (joke === 0 || p.wash > 0 || face.mood === 'sneeze') {
    for (let j = 0; j < 19; j++) {
      const f = (time * 1.5 + j * 0.173) % 1;
      ball(
        p.wash ? aqua : joke === 0 ? 0xb2ec22 : white,
        sin(j * 4.6) * (1 + f * 2),
        0.6 + 3 * f,
        1.5 + 2 * f,
        0.1 + f * 0.34,
      );
    }
  }
  pop();
}

export function stadium(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: false,
    antialias: true,
    powerPreference: 'high-performance',
  });
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(56, 1, 0.1, 180);
  const vector = new T.Vector3();
  grounds(scene);
  const g = shapes(scene),
    { push, pop, ball, box, tube, hoop, shadow } = g;
  let w,
    h,
    yaw = 0,
    park;
  function resize() {
    w = innerWidth;
    h = innerHeight;
    scene.background?.dispose();
    scene.background = backdrop(w, h);
    const scale = Math.min(devicePixelRatio, 2, Math.sqrt(850000 / (w * h)));
    renderer.setSize(Math.round(w * scale), Math.round(h * scale), false);
    camera.aspect = w / h;
    camera.fov = w < h ? 65 : 55;
    camera.updateProjectionMatrix();
  }
  resize();
  function project(x, y, z) {
    vector.set(x, y, z).project(camera);
    return { x: (vector.x + 1) * w * 0.5, y: (1 - vector.y) * h * 0.5, visible: vector.z < 1 && vector.z > 0 };
  }
  function tap(x, y) {
    const r = park.rival;
    if (r && !r.caught) {
      const at = project(r.x, 2.6, r.z);
      if (at.visible && Math.hypot(x - at.x, y - at.y) < Math.max(62, Math.min(w, h) * 0.18)) return 'thief';
    }
    let nearest = null,
      score = Math.min(72, Math.min(w, h) * 0.14);
    for (const t of park.toys) {
      if (t.cooldown) continue;
      const center = project(t.x, ['cake', 'wash', 'blocks'].includes(t.kind) ? 2.35 : 0.92, t.z);
      const d = Math.hypot(x - center.x, y - center.y);
      if (center.visible && d < score) {
        nearest = t;
        score = d;
      }
    }
    park.targetUntil = park.clock + 6;
    if (nearest) {
      park.target = nearest;
      return;
    }
    const v = vector
      .set((x / w) * 2 - 1, 1 - (y / h) * 2, 0.5)
      .unproject(camera)
      .sub(camera.position);
    if (v.y >= 0) return;
    v.multiplyScalar(-camera.position.y / v.y).add(camera.position);
    let best = 5,
      target = { x: v.x, z: v.z };
    for (const t of park.toys) {
      const score = Math.hypot(t.x - v.x, t.z - v.z);
      if (score < best && !t.cooldown) {
        best = score;
        target = t;
      }
    }
    if (Math.hypot(target.x, target.z) < radius + 2) park.target = target;
  }
  function draw(dt, ride, look, face) {
    if (w !== innerWidth || h !== innerHeight) resize();
    const p = ride.park,
      t = p.clock;
    if (park !== p) {
      park = p;
      yaw = p.yaw;
    }
    yaw += (p.yaw - yaw) * Math.min(1, dt * 7);
    const large = ride.powerTime > 0 && ride.power === 5;
    const back = Math.max(11.8, 7.45 / camera.aspect) + (large ? 4 : 0);
    const up = 8.1 + (back - 10) * 0.4 + ride.height * 0.47;
    camera.position.set(p.x - back * sin(yaw), up, p.z + back * cos(yaw));
    camera.lookAt(p.x + 6 * sin(yaw), 2.6 + ride.height * 0.52, p.z - 6 * cos(yaw));
    g.reset();
    for (const item of p.toys) {
      // Keep tall rebuilt toys between the camera and the truck out of the way.
      const ahead = (item.x - p.x) * sin(yaw) - (item.z - p.z) * cos(yaw);
      if (ahead < -2.6) continue;
      toy(g, item, t);
    }
    for (const b of p.debris) {
      if (b.style === 'chicken') {
        ball(white, b.x, b.y, b.z, 0.59);
        ball(0xff4232, b.x, b.y + 0.55, b.z, 0.23);
        ball(yellow, b.x, b.y, b.z + 0.48, 0.22);
      } else box(rainbow[b.i % 7], b.x, b.y, b.z, 0.69, 0.68, 0.73, b.age * 7, b.i, b.age * 5);
    }
    if (ride.powerTime > 0 && ride.power === 3) {
      tube(0x19cfea, 0, -0.28, 0, 54, 1.66);
      for (let n = 0; n < 25; n++)
        ball(0x8cfcff, 26 * sin(4.7 * n + t * 0.28), 0.52, 34 * cos(n * 4), 2, 0.15, 0.5);
    }
    if (p.target) hoop(yellow, p.target.x, 0.31, p.target.z, 2.8 + 0.46 * sin(t * 6), Math.PI / 2);
    const r = p.rival;
    if (r) {
      const tint = r.tagged ? yellow : rainbow[r.monster];
      shadow(r.x, r.z, 1.82, 1.55);
      push(r.x, 3.25 + 0.35 * sin(t * 5) + (t < 1.3 ? 1 : 0), r.z, 0, -yaw, 0, r.caught ? 0.69 : 1.12);
      ball(tint, 0, 0.06, 0, 1.65, 1.37, 1.35);
      for (const s of [-1, 1]) {
        ball(tint, s * 1.46, 0.97, 0, 0.48, 0.84, 0.53);
        if (r.monster === 1) continue;
        ball(white, s * 0.55, 0.33, 1.16, 0.51, 0.54, 0.34);
        ball(black, s * 0.54, 0.35, 1.47, 0.24);
        ball(tint, s * 1.33, -0.59, 1.16, 0.47);
      }
      if (r.monster === 1) {
        ball(white, 0, 0.48, 1.15, 0.73);
        ball(black, 0, 0.47, 1.78, 0.31);
      }
      if (r.monster === 2) for (const s of [-1, 1]) g.spike(white, s * 0.39, -0.49, 1.36, 0.22, 0.63, Math.PI);
      if (r.monster === 3) g.spike(aqua, 0, 1.48, 0, 0.64, 1.72);
      if (r.monster === 4) for (const s of [-1, 1]) ball(white, s * 0.69, 1.49, 0, 0.47);
      if (r.monster === 5) for (let j = -2; j <= 2; j++) g.spike(white, j * 0.45, 1.34, 0, 0.37, 1.28);
      ball(black, 0, -0.41, 1.27, 0.63, 0.26, 0.13);
      ball(pink, 0, -0.65, 1.41, 0.26, 0.38, 0.19);
      if (!r.caught) {
        tube(black, 0, -1.48, 1.03, 0.94, 0.58, Math.PI / 2);
        hoop(yellow, 0, -1.48, 1.34, 0.58);
        if (r.tagged) hoop(yellow, 0, 2.03, 0, 0.68, Math.PI / 2);
      } else ball(yellow, 0, 1.77, 0, 0.33);
      pop();
    }
    rig(g, ride, look, face);
    g.finish();
    renderer.render(scene, camera);
    const pos = project(p.x, ride.height + 2.5 * (large ? 1.68 : 1), p.z);
    const edge = project(p.x + 2.5 * cos(yaw), ride.height + 2, p.z + 2.5 * sin(yaw));
    const width = (edge.x - pos.x) * 2 * (large ? 1.68 : 1);
    const aim = p.aim ? project(p.aim.x, 1, p.aim.z) : null;
    const nose = project(
      p.x - 2.78 * sin(p.yaw) * (large ? 1.68 : 1),
      ride.height + 2.93 * (large ? 1.68 : 1),
      p.z + 2.78 * cos(p.yaw) * (large ? 1.68 : 1),
    );
    return { x: pos.x, y: pos.y + width * 0.33, width, aim, nose };
  }
  return { draw, tap };
}
