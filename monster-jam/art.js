// Draw the illustrated parts once. Only the suspension, tread and poses move per frame.
import { expression } from './pranks.js';
import { paints } from './game.js';
export const ink = '#1a1032';
export function art(w, h, draw, scale = 2) {
  const el = document.createElement('canvas');
  el.width = w * scale;
  el.height = h * scale;
  const c = el.getContext('2d');
  c.scale(scale, scale);
  c.lineCap = c.lineJoin = 'round';
  draw(c);
  return el;
}
export function brush(c) {
  function draw(path, color, width = 0, line = ink) {
    if (color) {
      c.fillStyle = color;
      c.fill(path);
    }
    if (width) {
      c.strokeStyle = line;
      c.lineWidth = width;
      c.stroke(path);
    }
  }
  function oval(x, y, w, h, ...style) {
    const p = new Path2D();
    p.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    draw(p, ...style);
  }
  function box(x, y, w, h, r, ...style) {
    const p = new Path2D();
    p.roundRect(x, y, w, h, r);
    draw(p, ...style);
  }
  function grad(y, h, ...colors) {
    const g = c.createLinearGradient(0, y, 0, y + h);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }
  function sides(fn) {
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      fn(side);
      c.restore();
    }
  }
  return { path: (p, ...style) => draw(new Path2D(p), ...style), oval, box, grad, sides };
}

export function tire(type) {
  return art(100, 136, (c) => {
    const { box, path, grad } = brush(c);
    const accent = ['#8d92bc', '#ff583b', '#50edff', '#ff4be4'][type];
    box(5, 5, 90, 126, 24, grad(5, 124, '#6b6590', '#353050', '#151027'), 8);
    box(22, 6, 56, 123, 14, type === 2 ? '#1f7898' : '#211b3b');
    for (let i = 0; i < 6; i++) {
      c.save();
      c.translate(0, i * 20 + 12);
      const d = [
        'M6 0 L40 9 L50 4 L60 9 L94 0',
        'M6 0 L34 0 L50 10 L66 0 L94 0',
        'M6 5 H32 L42 0 H58 L68 5 H94',
        'M6 1 L28 9 L50 1 L72 9 L94 1',
      ][type];
      path(d, null, 13);
      path(d, null, 8, ['#514c70', '#ba3041', '#61bde2', '#63359a'][type]);
      c.translate(0, -3);
      path(d, null, 2, '#ffffff40');
      c.restore();
    }
    for (const x of [14, 86]) box(x - 3, 13, 6, 108, 3, accent);
    if (type === 3) for (let i = 0; i < 5; i++) box(36, 17 + i * 21, 28, 7, 3, paints[i]);
  });
}
export function shell(monster, paint, body) {
  const base = paints[paint];
  return art(400, 250, (c) => {
    c.translate(200, 0);
    const { path, oval, box, grad, sides } = brush(c);
    const steel = grad(164, 58, '#fff', '#aabde2', '#474268', '#8ba4d6');
    const enamel = grad(52, 150, '#ffffff', base, base, base);
    // Stacks, mirrors and suspension
    sides(() => {
      box(115, 79, 29, 108, 8, '#827fa5', 6);
      box(118, 65, 24, 48, 6, '#c3d5f0', 6);
      for (let i = 0; i < 3; i++) box(123, 73 + i * 11, 14, 5, 3, ink);
      path('M100 134 L161 113', null, 13);
      box(146, 95, 35, 32, 9, base, 6);
      box(152, 101, 20, 7, 4, '#ffffff8c');
      path('M44 195 L95 241 M92 187 L52 238', null, 15);
      path('M44 195 L95 241 M92 187 L52 238', null, 6, '#aeb6db');
    });
    box(-127, 183, 254, 33, 12, ink);
    const shape = [
      'M-124 165 L-111 87 Q-107 58 -75 55 L75 55 Q107 58 111 87 L124 165Z',
      'M-131 169 L-131 74 Q-131 37 -94 37 H94 Q131 37 131 74 L131 169Z',
      'M-108 170 L-89 90 Q-84 64 -50 64 H50 Q84 64 89 90 L108 170Z',
    ][body];
    path(shape, enamel, 8);
    path(shape, '#21144b36');
    if (body === 1) {
      box(-140, 30, 280, 35, 15, base, 7);
      for (let i = -3; i <= 3; i++) box(i * 36 - 12, 39, 24, 15, 5, i % 2 ? '#fff3bd' : '#ff8d1a', 4);
      sides(() => box(101, 76, 25, 52, 8, '#352b59', 4));
    }
    if (body === 2)
      sides(() => {
        path('M74 91 L152 54 L177 58 L176 87 L91 118Z', base, 7);
        path('M122 87 L148 75 L168 79', null, 7, '#fff799');
        path('M75 69 L129 151 L163 136', null, 17);
        path('M75 69 L129 151 L163 136', null, 8, '#fff9cf');
      });
    sides(() => {
      path('M72 160 Q81 133 124 132 L153 135 Q177 139 183 163 L186 176 L77 181Z', base, 8);
      path('M116 143 L151 145 Q164 146 169 155', null, 6, '#ffffff99');
      path('M125 163 L179 161 L185 177 L122 180Z', '#33165c55');
      box(113, 167, 55, 33, 11, ink, 4);
      box(120, 172, 40, 18, 8, '#ffab23');
      box(125, 173, 30, 10, 5, '#fffbd0');
    });
    box(-119, 179, 238, 36, 14, steel, 7);
    sides(() => {
      box(80, 186, 22, 26, 5, '#504669', 5);
      oval(91, 195, 4, 4, '#e8f9ff');
    });
    // Creature silhouettes and markings
    if (monster === 0) {
      sides(() => {
        path('M63 78 Q107 67 122 15 Q142 85 85 111Z', '#fff2b0', 7);
        path('M89 76 Q120 60 122 27 Q131 75 98 91Z', '#ffb944');
      });
      path('M-56 77 L-47 35 L-19 58 L0 14 L19 58 L47 35 L56 77Z', base, 7);
    } else if (monster === 1) {
      path('M-26 74 Q-22 30 8 9 Q5 42 34 75Z', '#ffd046', 7);
      sides(() => path('M70 106 Q104 52 137 50 L113 79 L132 79 L92 118Z', base, 6));
    } else if (monster === 2) {
      sides(() => path('M46 74 Q95 17 156 25 Q112 45 136 80 Q102 68 108 109 L65 121Z', '#604289', 8));
      sides(() => path('M70 78 L126 36 L99 81 L114 76 L93 106Z', '#f759ac'));
    } else if (monster === 3) {
      path('M-67 78 Q-23 15 54 10 L30 32 L52 31 L45 82Z', base, 7);
      sides(() => path('M73 100 L146 59 L124 91 L144 93 L115 110 L132 120 L78 139Z', '#40edcf', 6));
    } else if (monster === 4) {
      sides(() => path('M65 79 L104 40 C92 16 123 8 129 26 C158 20 157 61 130 58 L85 101Z', '#fffadc', 7));
    } else {
      path('M-87 105 L-123 41 L-67 56 L-76 26 L-19 49 L8 6 L22 41 L93 20 L78 54 L124 45 L96 109Z', '#f5fbff', 6);
    }
    box(-95, 66, 190, 116, 40, enamel, 7);
    box(-117, 130, 234, 69, 23, base, 7);
    path(
      'M-112 155 Q-92 197 0 177 Q92 197 112 155 L112 179 Q112 196 93 196 H-93 Q-112 196 -112 179Z',
      '#26144a44',
    );
    if (monster === 2)
      path(
        'M-89 111 L-86 66 Q-33 38 0 92 Q30 40 88 65 L92 112 L75 98 Q24 73 0 116 Q-21 80 -89 111Z',
        '#483064',
        5,
      );
    if (monster === 3) {
      sides(() => {
        for (let i = 0; i < 3; i++) path('M96 ' + (145 + i * 12) + ' l-4 9 l13 -9Z', ink);
      });
    }
    if (monster === 4) path('M-80 116 Q-82 60 0 60 Q82 60 80 116 L60 162 H-60Z', '#fffadc', 5);
    if (monster === 1) {
      oval(0, 102, 56, 47, 'white', 8);
      oval(0, 105, 31, 30, '#51dfff', 5);
      oval(0, 107, 20, 21, ink);
      oval(-9, 94, 9, 9, 'white');
    } else
      sides(() => {
        if (monster === 5) path('M61 87 L114 73 L104 109 L125 104 L102 135 L118 138 L79 159Z', '#fff', 5);
        c.translate(43, 108);
        c.rotate(monster === 2 ? -0.38 : -0.23);
        oval(0, 0, 36, 29, monster === 4 ? ink : '#fffce0', 7);
        oval(
          -5,
          1,
          20,
          23,
          monster === 5
            ? '#45cdfc'
            : monster === 2
              ? '#ff4c7e'
              : monster === 4
                ? '#ff6378'
                : monster === 3
                  ? '#ffd82a'
                  : '#ff952a',
          3,
        );
        oval(-6, 2, 12, 17, ink);
        oval(-11, -6, 6, 6, '#fff');
        path('M-36 -15 Q-4 -36 35 -31', null, 10);
      });
    const grin =
      monster === 3
        ? 'M-91 147 Q0 126 91 147 Q73 211 0 203 Q-73 211 -91 147Z'
        : 'M-88 145 Q0 165 88 145 Q72 202 0 201 Q-72 202 -88 145Z';
    path(grin, ink, 5);
    c.save();
    c.clip(new Path2D(grin));
    oval(0, 200, 49, 21, '#ff4070');
    oval(-13, 191, 19, 5, '#ff90ab');
    sides(() => {
      for (let i = 0; i < 4; i++) {
        c.save();
        c.translate(1 + i * 21, monster === 3 ? 134 + i * 1.5 : 154 - i * i);
        const length = monster === 2 && i === 2 ? 41 : monster === 4 ? 23 : 17 + i * 2;
        path(
          'M0 -11 H21 L' + (monster === 4 ? 19 : 10) + ' ' + length + ' L1 ' + (monster === 4 ? length : 0) + 'Z',
          '#fff8dd',
          2,
        );
        c.restore();
      }
      if (monster !== 2) path('M40 199 L51 174 L62 194Z', '#fff', 2);
    });
    c.restore();
    sides(() => {
      if (monster === 5) path('M69 184 L108 170 L89 209 L74 197 L61 222 L44 198Z', '#e7fcff', 4);
      if (monster === 4) path('M3 129 L12 140 H3Z', ink, 2);
      oval(98, 151, 8, 4, '#ffffff9e');
      oval(89, 162, 4, 3, '#35164a64');
    });
  });
}
export function truck(c, parts, x, y, width, time, lean = 0, bounce = 0, spin = 0, face = null, ride = null) {
  c.save();
  c.translate(x, y);
  c.scale(width / 400, width / 400);
  c.fillStyle = ink;
  c.fillRect(-114, -60, 228, 29);
  for (const s of [-1, 1]) {
    c.save();
    const loose = ride?.power === 4 && ride.powerTime > 0 ? Math.sin((ride.powerTime * Math.PI) / 3.4) : 0;
    c.translate(s * (138 + loose * 92), -loose * 86);
    c.rotate(-lean * 0.09);
    c.drawImage(parts.tire, -50, -136, 100, 136);
    if (ride?.joke === 3 && ride.jokeTime > 0) {
      const { oval } = brush(c);
      oval(0, -70, 60, 70, '#ffae43', 6);
      oval(0, -70, 49, 59, '#ff72ab', 5);
      oval(0, -70, 19, 24, ink, 4);
      for (let i = 0; i < 11; i++)
        oval(37 * Math.sin(i * 7), -70 + 39 * Math.cos(i * 7), 5, 6, i % 2 ? '#fffb72' : '#66fce8');
    } else if (spin) {
      c.fillStyle = '#f4eeff4d';
      for (let i = 0; i < 5; i++) c.fillRect(-30, -116 + ((i * 22 + spin * 9) % 110), 60, 3);
    }
    c.restore();
  }
  c.translate(lean * 10, -287 + Math.sin(time * 5) * 3 + bounce * 17);
  c.rotate(lean * 0.055);
  c.drawImage(parts.shell, -200, 0, 400, 250);
  if (face) expression(c, face, parts.monster, time);
  c.restore();
}
