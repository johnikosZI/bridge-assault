import * as T from 'three';
import { painted, type Paint } from './bridge.ts';

// Two instanced layers per climate. Make the textures once on entering a world,
// then place the motes and larger silhouettes at different depths in the scene.
export function weatherMaterial() {
  return new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, fog: false });
}

function draw(c: Paint, d: string, fill: string, stroke = '', width = 2) {
  const path = new Path2D(d);
  if (fill) {
    c.fillStyle = fill;
    c.fill(path);
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke(path);
  }
}

function shine(c: Paint, center: string, edge: string, r = 64, x = 64, y = 64) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, center);
  g.addColorStop(0.28, edge);
  g.addColorStop(1, 'transparent');
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
}

function mote(c: Paint, realm: number) {
  switch (realm) {
    case 0: // A folded maple leaf.
      draw(
        c,
        'M64 117L58 91 23 99 30 85 3 59 21 57 13 34 45 50 43 22 54 28 65 3 75 28 88 22 85 50 117 34 108 57 125 59 97 84 103 99 68 91Z',
        '#ffac37',
        '#fef38e',
        4,
      );
      draw(c, 'M64 115L65 26 70 73 102 54 69 87Z', '#b94b15');
      break;
    case 1:
      shine(c, '#f9ffff', '#9fefff90');
      c.translate(64, 64);
      for (let i = 0; i < 6; i++) {
        draw(c, 'M0 0V-60M-15 -48L0 -32 15 -48M-17 -28L0 -16 17 -28', '', '#efffff', 7);
        c.rotate(Math.PI / 3);
      }
      break;
    case 2:
      shine(c, '#fffde2', '#ff610aee');
      draw(c, 'M59 95Q36 63 60 7Q58 42 83 65L69 91Z', '#ffb11c');
      draw(c, 'M60 84L56 56 72 70Z', '#fffede');
      break;
    case 3:
      shine(c, '#fff9ef', '#ff8cd3b0');
      draw(c, 'M37 64Q38 38 64 38Q92 39 91 64Q87 88 64 88Q39 88 37 64Z', '#f3bcff88', '#ffe3ff', 4);
      draw(c, 'M49 62Q47 47 65 47Q55 54 49 62Z', '#ffffff');
      break;
    case 4:
      draw(c, 'M38 9L91 22 83 110 25 92Z', '#fff1c3');
      draw(c, 'M38 9L91 22 29 63Z', '#ffffff');
      draw(c, 'M83 110L25 92 87 62Z', '#be9b84');
      break;
    case 5:
      c.beginPath();
      c.arc(64, 64, 52, 0, 2 * Math.PI);
      c.strokeStyle = '#a4faffd6';
      c.lineWidth = 4;
      c.stroke();
      const bubble = c.createRadialGradient(71, 56, 12, 64, 64, 52);
      bubble.addColorStop(0, '#349eff08');
      bubble.addColorStop(0.68, '#6dfff820');
      bubble.addColorStop(1, '#86faff84');
      c.fillStyle = bubble;
      c.fill();
      draw(c, 'M24 56Q25 27 61 22Q43 27 35 50ZM70 103Q90 98 104 78Q102 101 70 103Z', '#f6ffff');
      break;
    case 6:
      shine(c, '#ffffff', '#8fc1ff9f');
      draw(c, 'M63 0Q68 59 120 64Q69 69 64 128Q58 68 8 64Q59 60 63 0Z', '#fff9dc');
      break;
    default:
      shine(c, '#efd0ff', '#a94df296');
      draw(c, 'M64 4 96 64 64 124 32 64Z', '#210e37', '#ffcc83', 6);
      draw(c, 'M64 33 74 65 64 94 53 65Z', '#ff8a64');
  }
}

function silhouette(c: Paint, realm: number) {
  switch (realm) {
    case 0: { // Swallowtail butterflies.
      shine(c, '#ffffd4', '#ffce6499');
      for (let side = 0; side < 2; side++) {
        c.save();
        if (side) {
          c.translate(128, 0);
          c.scale(-1, 1);
        }
        draw(c, 'M63 60Q33 8 5 17Q0 42 29 64Q12 95 40 91L41 114Q65 91 63 60Z', '#ffbd34', '#372049', 5);
        draw(c, 'M12 22Q33 28 55 57L23 45ZM33 72L51 64 45 82Z', '#fffed7');
        draw(c, 'M64 47L64 85M64 52Q61 35 51 32', '', '#2c1731', 4);
        c.restore();
      }
      break;
    }
    case 1:
      draw(
        c,
        'M1 65Q46 82 84 43C110 15 127 50 109 58Q95 63 96 50C102 64 119 44 105 40Q95 36 77 56Q44 88 1 65Z',
        '#d8ffffc4',
      );
      draw(c, 'M21 81Q53 94 95 65Q62 97 21 81Z', '#a5f4ffd9');
      break;
    case 2: // Rolling flares from the gorge.
      shine(c, '#fff7a9', '#ff610566', 62, 63, 72);
      draw(
        c,
        'M72 119Q12 105 37 41Q38 68 51 66C65 55 42 37 77 3Q65 31 90 55Q107 64 87 90L102 76Q107 112 72 119Z',
        '#ff4e0bcc',
      );
      draw(c, 'M68 114Q43 104 56 76L64 87 75 53Q95 100 68 114Z', '#ffdf6b');
      break;
    case 3: // Luminous seeds hang beneath a spinning crown of filaments.
      shine(c, '#ffc4ff', '#a171ff8f');
      draw(
        c,
        'M65 88Q69 48 42 24M65 64Q60 32 78 13M65 73Q86 31 105 38M63 67Q48 42 22 52M63 59Q62 31 57 20',
        '',
        '#a0fff1',
        3,
      );
      for (const [x, y] of [
        [41, 25],
        [78, 14],
        [105, 38],
        [22, 52],
        [56, 20],
      ])
        shine(c, '#ffffff', '#71ffefb9', 19, x, y);
      draw(c, 'M65 77Q89 86 63 113Q45 87 65 77Z', '#fbeaff', '#e68dff', 3);
      break;
    case 4:
      draw(c, 'M65 76Q48 96 69 105Q82 112 63 128', '', '#fff2ba', 2);
      draw(c, 'M55 89L63 76C-20 -18 150 -15 68 76L77 89Z', '#ff5266', '#4c1744', 3);
      draw(c, 'M63 76Q21 19 65 7Q106 27 63 76Z', '#ffd04a');
      draw(c, 'M37 37Q35 21 53 14L44 32Z', '#ffffdb');
      break;
    case 5: // A shoal of striped reef fish.
      draw(c, 'M28 64Q47 29 84 41Q116 49 123 67Q89 105 29 74L4 99 9 67 4 33Z', '#ffd059', '#1a3b53', 4);
      draw(c, 'M48 46L56 30 86 40 70 46ZM65 78L40 90 53 71Z', '#ff7c30');
      draw(c, 'M49 45Q36 58 46 80M77 40Q63 58 74 87', '', '#fffae5', 9);
      draw(c, 'M90 60A7 7 0 1 0 104 60A7 7 0 1 0 90 60', '#0a2342');
      break;
    case 6:
      const streak = c.createLinearGradient(0, 0, 108, 0);
      streak.addColorStop(0, '#a987ff00');
      streak.addColorStop(1, '#deefffff');
      c.fillStyle = streak;
      c.fill(new Path2D('M0 63L108 44 113 75Z'));
      c.fill(new Path2D('M19 84L104 72 95 79Z'));
      shine(c, '#ffffff', '#aac8ffff', 22, 106, 60);
      break;
    case 7:
      draw(
        c,
        'M64 53Q32 6 1 25L19 36 7 41 27 48 17 53Q34 75 55 71L44 91 65 106 82 88 74 72Q100 68 113 51L102 48 122 39 108 35 126 24Q94 8 70 52L66 38 56 47Z',
        '#140e2c',
        '#e081644d',
        3,
      );
  }
}

export function setWeather(material: T.MeshBasicMaterial, realm: number, large: boolean) {
  material.map?.dispose();
  material.map = painted(128, 128, (c) => (large ? silhouette : mote)(c, realm));
  material.needsUpdate = true;
}

interface Layer {
  put(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    rx: number,
    ry: number,
    rz: number,
  ): void;
}

const confetti = [0xff5280, 0xffe445, 0x62fded, 0xaa91ff];
const fract = (n: number) => n - Math.floor(n);
// World coordinates keep the near layer in front of the rails. The camera
// tilt faces the sprites towards the player as the viewport changes shape.
export function weather(realm: number, t: number, travel: number, angle: number, fine: Layer, large: Layer) {
  const gust = Math.sin(t * 0.84);
  const falling = realm === 0 || realm === 1 || realm === 4;
  const count = [68, 122, 86, 62, 82, 69, 56, 48][realm];
  for (let i = 0; i < count; i++) {
    const phase = i * 5.781;
    const distance = fract(0.61803 * i - travel / 58);
    const z = 3 - 37 * distance;
    const wind = Math.sin(phase + 0.9 * t);
    const age = fract(i * 0.4213 + t * (0.7 + fract(i * 0.382)) * (realm === 1 ? 0.21 : realm === 2 ? 0.31 : 0.118));
    let x = 8.1 * Math.sin(i * 2.275) + 0.5 * wind;
    let y = 0.36 + 8 * (falling ? 1 - age : age);
    // Leave the steering lane clear of large, close particles.
    if (distance < 0.4 && i % 4 !== 0) x = (x < 0 ? -1 : 1) * (3.9 + Math.abs(x) * 0.39);
    const fade = Math.min(1, age * 10, (1 - age) * 8, distance * 19, (1 - distance) * 12);
    let w = (0.24 + 0.21 * fract(i * 0.354)) * fade;
    let h = w,
      rotation = phase + t,
      color = 0xffffff;
    switch (realm) {
      case 0:
        x += gust + wind * 0.44;
        w *= 0.52 + 0.48 * Math.abs(wind);
        rotation += wind;
        break;
      case 1:
        x += gust * 1.76;
        w *= i % 4 ? 0.46 : 1.04;
        h = w;
        break;
      case 2:
        w *= 0.91;
        h *= 1.52;
        rotation = 3.14 + wind * 0.37;
        break;
      case 3:
        x += Math.sin(t + phase * 0.7);
        h = w *= 1 + 0.25 * wind;
        if (i % 3 === 0) color = 0x8dfbff;
        break;
      case 4:
        color = confetti[i % 4];
        rotation = t * 3 + phase;
        w *= 0.2 + 0.8 * Math.abs(Math.sin(rotation));
        h *= 0.75;
        break;
      case 5:
        w *= 0.46 + age * 0.8;
        h = w;
        break;
      case 6:
        w *= 0.65 + 0.36 * wind;
        h = w;
        rotation = 0.16 * wind;
        y = 1 + 6 * fract(i * 0.547) + 0.35 * wind;
        break;
      case 7:
        x += Math.sin(t * 1.6 + phase) * 0.7;
        rotation = 0.48 * wind;
        w *= 0.66;
    }
    fine.put(x, y, z, w, h, 1, color, -angle, 0, rotation);
  }
  const groups = [8, 5, 10, 10, 7, 12, 5, 12][realm];
  for (let i = 0; i < groups; i++) {
    const dir = i % 2 ? 1 : -1,
      phase = i * 4.259;
    let age = fract(t * 0.106 + i * 0.618);
    let z = -3 - 24 * fract(i * 0.318 - travel / 82);
    let x = dir * (5 + 1.26 * Math.sin(t + phase)),
      y = 1.9 + 4 * fract(i * 0.573);
    let w = 0.91,
      h = w,
      rotation = 0,
      color = 0xffffff;
    const pulse = Math.sin(t * 1.7 + phase);
    if (realm === 0 || realm === 3) {
      y += 0.63 * pulse;
      rotation = pulse * 0.37;
      if (realm === 3) {
        w *= 1.12;
        h *= 1.37;
      } else w *= 0.28 + 0.72 * Math.abs(Math.cos(t * 8 + phase));
    } else if (realm === 1) {
      age = fract(t * 0.27 + i * 0.201);
      x = 21 * age - 10.5;
      y += pulse * 0.34;
      w = 3.7;
      h = 1.87;
      rotation = 0.22 * gust;
    } else if (realm === 2) {
      age = fract(t * 0.43 + i * 0.625);
      x = dir * (5.6 + Math.sin(phase) * 0.75 + age);
      y = 0.7 + 4.5 * age;
      w = 1.8 * (1 - age);
      h = w * (1.65 + 0.26 * Math.sin(24 * t + i));
      rotation = dir * 0.32;
    } else if (realm === 4) {
      y = -0.6 + 10 * age;
      rotation = pulse * 0.23;
      w = 1.53;
      h = 2.04;
      if (i % 3 === 0) color = 0x84bdff;
    } else if (realm === 5 || realm === 7) {
      // Schools and flocks fly together across the far end of the bridge.
      const flock = Math.floor(i / 4),
        k = i % 4;
      const heading = flock === 1 ? -1 : 1;
      age = fract(t * (realm === 5 ? 0.105 : 0.153) + flock / 3 - 0.036 * k);
      x = heading * (25 * age - 12.5);
      z = -16 - 4.4 * flock + 0.8 * k;
      y = 4 + Math.sin(t + flock) * 0.95 + 0.45 * (k % 2 ? 1 : -1) * k;
      w = 1.42;
      rotation = heading < 0 ? Math.PI : 0;
      if (realm === 7) {
        h = 0.64 + 0.6 * Math.abs(Math.sin(t * 6 + k));
        rotation = 0.15 * pulse;
      } else if (flock === 1) color = 0x90cfff;
    } else {
      age = fract(t * 0.32 + i * 0.205);
      x = 13 - 26 * age;
      y = 9 - 8 * age;
      z = -16 - 3 * i;
      w = 5.2;
      h = 0.72;
      rotation = 2.79;
    }
    const scale = Math.min(1, age * 9, (1 - age) * 10);
    large.put(x, y, z, w * scale, h * scale, 1, color, -angle, 0, rotation);
  }
}
