import { art, brush, ink } from './art.js';

export const gags = {
  pumpkin: ['SPLAT!', '#ff8b25'],
  ghost: ['BOO!', '#edfeff'],
  potty: ['PFFFT!', '#9cef43'],
  cake: ['POOF!', '#ff81bf'],
  jelly: ['WOBBLE!', '#f33485'],
  chicken: ['BAWK!', '#fdf2b3'],
  duck: ['QUACK!', '#ffdc29'],
  fish: ['BLUB!', '#36edff'],
  alien: ['BEEP!', '#79f744'],
  cheese: ['STINKY!', '#ffcc32'],
};
export function prop(kind) {
  return art(150, 150, (c) => {
    const { path, box, oval, sides, grad } = brush(c);
    c.translate(75, 0);
    const white = '#fff9de',
      gold = '#ffd529';
    function eyes(y, x = 18) {
      sides((s) => {
        oval(x, y, 14, 17, 'white', 4);
        oval(x - 3 * s, y, 6, 10, ink);
        oval(x - 5 * s, y - 4, 2, 3, 'white');
      });
    }
    function smile(y) {
      path('M-13 ' + y + ' q15 20 27 -1', null, 5);
    }
    switch (kind) {
      case 'pumpkin':
        path('M-9 68 Q-3 36 -23 16 L9 10 L14 65Z', '#78ce27', 6);
        for (const x of [-29, 29, 0]) oval(x, 93, 34, 46, grad(48, 94, '#ffdd56', '#ff9328', '#ff561c'), 5);
        path('M-48 70 L-6 87 Q-41 108 -48 70 M48 70 L6 87 Q41 108 48 70', ink);
        path('M-37 102 L-18 110 L-13 103 L10 113 L26 102 L37 105 Q-4 150 -37 102', ink);
        break;
      case 'ghost':
        path(
          'M-46 83 C-56 -3 52 -1 44 82 Q75 51 64 95 L51 110 L58 139 L28 126 L2 144 L-25 126 L-50 138 L-47 111 Q-83 58 -46 83',
          grad(30, 100, 'white', '#b1baff'),
          6,
        );
        eyes(68);
        oval(3, 103, 11, 14, ink);
        break;
      case 'potty':
        box(-43, 20, 86, 73, 9, '#b3ddff', 5);
        box(-50, 18, 100, 15, 6, 'white', 5);
        box(-25, 97, 50, 44, 7, '#cff4ff', 6);
        path('M-57 82 Q-52 129 1 125 Q51 124 57 82Z', 'white', 5);
        oval(0, 81, 60, 16, '#efefff', 5);
        oval(0, 82, 44, 9, '#36d6dd', 4);
        eyes(54);
        smile(102);
        break;
      case 'jelly':
        path(
          'M-55 94 Q-53 36 -26 39 H24 Q57 34 55 96 C87 137 33 147 7 135 Q-68 155 -55 94',
          grad(38, 105, '#feadd4', '#ff2e78', '#aa1982'),
          6,
        );
        oval(0, 44, 35, 11, '#ffc1e2', 4);
        oval(-39, 70, 6, 12, '#fff9');
        eyes(88);
        smile(112);
        break;
      case 'cake':
        box(-46, 75, 92, 65, 15, '#e88134', 6);
        for (let x = -27; x < 40; x += 18) box(x - 5, 88, 10, 45, 4, '#ffcd68');
        oval(0, 73, 59, 29, '#ff88bc', 6);
        oval(0, 48, 41, 21, '#fff3df', 5);
        oval(2, 22, 16, 16, '#ff3157', 4);
        eyes(71);
        smile(97);
        break;
      case 'chicken':
        sides(() => {
          oval(28, 133, 20, 8, '#ff9a12', 4);
          oval(50, 99, 20, 27, white, 5);
        });
        oval(0, 83, 51, 48, white, 6);
        for (const x of [-17, 0, 17]) oval(x, 34 - Math.abs(x) * -0.6, 12, 18, '#ff3244', 4);
        eyes(72);
        path('M-23 98 L0 86 L23 98 L0 121Z', gold, 5);
        break;
      case 'duck':
        oval(0, 108, 57, 33, gold, 6);
        oval(0, 63, 43, 43, gold, 5);
        eyes(57);
        oval(1, 87, 32, 14, '#ff691b', 5);
        path('M-25 86 Q1 91 25 86', null, 4);
        break;
      case 'fish':
        path('M-37 90 L-69 52 V127Z M-24 67 L-11 22 L27 54Z', '#fe6343', 5);
        oval(4, 90, 53, 48, '#29e8ff', 6);
        eyes(81);
        oval(19, 112, 18, 11, '#ff6d8f', 5);
        break;
      case 'cheese':
        path('M-56 71 L15 22 L56 65 V137 H-56Z', '#ffb819', 6);
        path('M-56 71 L15 22 L56 65Z', '#ffec75', 5);
        for (const [x, y] of [
          [8, 49],
          [-43, 83],
          [37, 119],
          [-33, 124],
        ])
          oval(x, y, 9, 7, '#ea7e0d');
        eyes(90);
        smile(112);
        break;
      case 'alien':
        sides(() => {
          path('M18 64 L34 18', null, 6);
          oval(34, 18, 11, 11, '#ff50bc', 5);
        });
        oval(0, 79, 46, 46, '#98f725', 6);
        eyes(67);
        smile(86);
        oval(0, 118, 68, 22, '#8c87ff', 6);
        for (let x = -44; x <= 44; x += 22) oval(x, 118, 7, 7, '#ffed20', 3);
    }
  });
}

export function scenery(track) {
  return art(
    160,
    280,
    (c) => {
      const { path, box, oval, sides, grad } = brush(c);
      c.translate(80, 0);
      if (track === 0) {
        path(
          'M-45 271 L-19 234 L-6 175 L-60 138 L-73 74 L-50 115 L-27 116 L-45 41 L-4 9 L-25 49 L7 134 L41 96 L37 57 L53 89 L75 50 L63 111 L18 166 L36 243 L65 271Z',
          grad(5, 260, '#412163', '#271342'),
          5,
        );
        path(
          'M-5 227 L3 184 L9 211 L14 189 L21 232 L8 211Z M-11 152 L5 166 L-9 163Z M13 164 L29 148 L27 161Z',
          '#ffcc46',
        );
        c.drawImage(prop('pumpkin'), -80, 184, 96, 96);
      } else if (track === 1) {
        box(-9, 97, 18, 180, 8, 'white', 5);
        oval(0, 74, 68, 68, '#ff538f', 6);
        c.translate(0, 74);
        c.beginPath();
        for (let i = 0; i < 115; i++) {
          const r = i * 0.5;
          c.lineTo(r * Math.cos(i * 0.14), r * Math.sin(i * 0.14));
        }
        c.strokeStyle = '#fff8ee';
        c.lineWidth = 11;
        c.stroke();
      } else if (track === 2) {
        path('M-23 274 Q23 163 -14 82 L8 75 Q47 153 16 274Z', '#ce6e37', 6);
        for (let i = 0; i < 6; i++) box(2 + Math.sin(i * 0.55) * 11, 128 + i * 24, 16, 7, 4, '#954329');
        sides(() =>
          path(
            'M0 79 Q-73 81 -71 149 Q-51 118 -32 118 L-33 106 L0 91 L-15 136 Q33 127 0 79 Q52 54 71 98 Q77 31 13 55 Q23 4 67 21 Q7 -2 0 42Z',
            '#56d33a',
            5,
          ),
        );
        for (const x of [-14, 15, 0]) oval(x, x ? 83 : 103, 14, 16, '#994525', 4);
      } else {
        path(
          'M-58 270 L-65 192 L-18 143 L-24 84 L13 21 L41 96 L28 189 L71 246 L67 270Z',
          grad(23, 246, '#9265fc', '#44399e'),
          6,
        );
        path('M13 29 L9 177 L-54 258 L-60 194 L-13 142 L-18 86Z', '#c0a2ff');
        for (const y of [90, 122, 154]) oval(0, y, 9, 9, '#42fffa', 4);
        oval(11, 193, 54, 21, '#ff5fc6', 6);
        oval(12, 193, 41, 10, '#ffe1f3');
      }
    },
    1.5,
  );
}
