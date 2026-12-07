// Town pieces for Splash & Ding: bakery, mud overlay, and wash bay.
// Same painted-paper language as art.js; art.finish() lays the grain over everything.
const TAU = Math.PI * 2;
const cream = '#fff0c5', ink = '#294c4b', skin = '#f2c7a0', linen = '#fffaf0';
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
// Stable pseudo-random in 0..1, so blobs keep their shape from frame to frame.
const hash = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

export function makeTownArt(c) {
  function shape(fill, draw, stroke, width = 2) {
    c.beginPath(); draw(); c.fillStyle = fill; c.fill();
    if (stroke) { c.lineWidth = width; c.strokeStyle = stroke; c.stroke(); }
  }
  function ellipse(x, y, rx, ry, color, rot = 0) {
    shape(color, () => c.ellipse(x, y, rx, ry, rot, 0, TAU));
  }
  function box(x, y, w, h, r, color, edge) {
    shape(color, () => c.roundRect(x, y, w, h, r), edge);
  }
  function poly(points, color, edge) {
    shape(color, () => { c.moveTo(...points[0]); for (const p of points.slice(1)) c.lineTo(...p); c.closePath(); }, edge);
  }
  function line(points, color, w = 2) {
    c.beginPath(); c.moveTo(...points[0]); for (const p of points.slice(1)) c.lineTo(...p);
    c.strokeStyle = color; c.lineWidth = w; c.stroke();
  }
  function archPath(cx, baseY, springY, r) {
    c.moveTo(cx - r, baseY); c.lineTo(cx - r, springY); c.arc(cx, springY, r, Math.PI, 0);
    c.lineTo(cx + r, baseY); c.closePath();
  }
  function star(x, y, r, rot, color) {
    shape(color, () => {
      for (let k = 0; k < 8; k++) {
        const a = rot + k * TAU / 8, d = k % 2 ? r * .34 : r;
        c[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * d, y + Math.sin(a) * d);
      }
      c.closePath();
    });
  }
  function bun(x, y, r) {
    ellipse(x, y + r * .28, r * 1.04, r * .62, '#c98a45');
    ellipse(x, y, r, r * .8, '#e6a653');
    ellipse(x - r * .3, y - r * .36, r * .36, r * .19, '#f8d48e', -.3);
    line([[x - r * .42, y - r * .02], [x, y - r * .26], [x + r * .42, y - r * .02]], '#b8763a', 2);
  }

  function baker(t) {
    ellipse(80, -60, 28, 21, linen);
    poly([[72, -79], [88, -79], [80, -68]], '#ea7a5c');
    c.save(); c.translate(98, -70); c.rotate(.22 + Math.sin(t * 7) * .36);
    line([[0, 0], [0, -22]], linen, 9); ellipse(0, -28, 6.5, 7, skin); c.restore();
    ellipse(80, -95, 15, 16, skin);
    box(68, -119, 24, 12, 3, linen);
    ellipse(70, -121, 9, 8, linen); ellipse(80, -125, 10, 9, linen); ellipse(90, -121, 9, 8, linen);
    line([[69, -108], [91, -108]], '#e6dcc6', 2);
    ellipse(74, -97, 2, 2.5, ink); ellipse(86, -97, 2, 2.5, ink);
    ellipse(70, -90, 3.6, 2.6, '#f19579'); ellipse(90, -90, 3.6, 2.6, '#f19579');
    c.beginPath(); c.arc(80, -92, 6, .15 * Math.PI, .85 * Math.PI); c.strokeStyle = ink; c.lineWidth = 2; c.stroke();
  }

  // Bakery: centered on x, ground at y, about 330 wide.
  // Oven fire centre (x-58, y-84); baker's window centre (x+80, y-100).
  function bakery(x, y, bunProgress = 0, flourRemaining = 1, waveTime = 0) {
    const bp = clamp(bunProgress), fl = clamp(flourRemaining), wt = waveTime;
    const greeting = fl === 0;
    c.save(); c.translate(x, y);
    ellipse(4, 3, 176, 15, '#a8b67d');

    // Chimney over the oven, with slow smoke.
    for (let i = 0; i < 3; i++) {
      const k = (wt * .22 + i / 3) % 1;
      c.globalAlpha = (1 - k) * .75;
      ellipse(-64 + Math.sin(k * 5 + i) * 7, -272 - k * 26, 8 + k * 8, 7 + k * 6, '#fff6da');
    }
    c.globalAlpha = 1;
    box(-84, -258, 40, 60, 4, '#c9785a', '#a05f48'); box(-89, -262, 50, 12, 5, '#e3a184');

    // Blue scalloped roof: flat-topped, so it never reads as the barn.
    const roof = () => { c.moveTo(-166, -160); c.lineTo(-138, -214); c.lineTo(138, -214); c.lineTo(166, -160); c.closePath(); };
    shape('#6f93ad', roof, '#4f7088');
    c.save(); c.beginPath(); roof(); c.clip();
    for (let row = 0; row < 4; row++) for (let sx = -168 + (row % 2) * 13; sx < 180; sx += 26) {
      c.beginPath(); c.arc(sx, -212 + row * 14, 13, 0, Math.PI); c.strokeStyle = '#5a7d97'; c.lineWidth = 2.5; c.stroke();
    }
    c.restore();
    line([[-138, -216], [138, -216]], '#4f7088', 8);

    // Butter-yellow plaster walls.
    box(-152, -160, 304, 158, 4, '#f6d590', '#c99a57');
    box(-152, -36, 304, 34, 2, '#e5ba76');
    for (let i = 0; i < 9; i++) { const px = -140 + hash(i) * 270, py = -150 + hash(i + 20) * 100; line([[px, py], [px + 7, py - 1]], '#ecc67c', 2); }
    box(-150, -158, 10, 154, 1, cream); box(140, -158, 10, 154, 1, cream);
    line([[-170, -160], [170, -160]], cream, 9);

    // Bun sign on the roof.
    ellipse(0, -222, 31, 31, '#ffebbc'); c.beginPath(); c.arc(0, -222, 31, 0, TAU); c.strokeStyle = '#c99a57'; c.lineWidth = 3; c.stroke();
    c.beginPath(); c.arc(0, -222, 25, 0, TAU); c.strokeStyle = '#ea7a5c'; c.lineWidth = 2; c.stroke();
    bun(0, -222, 17);

    // Brick oven with a dark mouth; the glow settles to embers as the buns come out.
    shape('#cf7a58', () => archPath(-58, -40, -100, 58), '#a05f48');
    for (let k = 1; k < 8; k++) { const a = Math.PI + k * Math.PI / 8; line([[-58 + Math.cos(a) * 48, -100 + Math.sin(a) * 48], [-58 + Math.cos(a) * 57, -100 + Math.sin(a) * 57]], '#a05f48', 2); }
    for (const yy of [-88, -72, -56]) { line([[-115, yy], [-105, yy]], '#a05f48', 2); line([[-11, yy], [-1, yy]], '#a05f48', 2); }
    shape('#3f2b2b', () => archPath(-58, -44, -100, 46));
    c.save(); c.beginPath(); archPath(-58, -44, -100, 46); c.clip();
    const glow = c.createRadialGradient(-58, -72, 4, -58, -84, 58), heat = .8 * (1 - bp * .75);
    glow.addColorStop(0, 'rgba(255,196,96,' + heat + ')'); glow.addColorStop(1, 'rgba(240,110,60,0)');
    c.fillStyle = glow; c.fillRect(-110, -150, 104, 110);
    box(-96, -52, 76, 8, 4, '#5a3a33');
    c.restore();
    box(-118, -40, 120, 38, 3, '#b96a50', '#a05f48');
    line([[-116, -27], [0, -27]], '#a05f48', 2); line([[-116, -14], [0, -14]], '#a05f48', 2);
    for (let row = 0; row < 3; row++) for (let bx = -104 + (row % 2) * 14; bx < -4; bx += 28) line([[bx, -38 + row * 13], [bx, -29 + row * 13]], '#a05f48', 2);

    // Bun tray slides out from under the hearth lip with a little overshoot.
    if (bp > 0) {
      const u = bp - 1, pop = 1 + 2.7 * u * u * u + 1.7 * u * u;
      c.save(); c.beginPath(); c.rect(-130, -40, 144, 60); c.clip();
      c.translate(-58, -40 - (1 - pop) * 38);
      box(-52, 20, 104, 9, 4, '#a9bcb5', '#6f8a85'); line([[-44, 23], [44, 23]], '#d5e2dc', 2);
      for (let i = -1; i <= 1; i++) bun(i * 31, 12, 13 * (.7 + .3 * bp));
      c.restore();
      const steam = clamp((bp - .8) / .2);
      if (steam > 0) for (let i = -1; i <= 1; i++) {
        const sx = -58 + i * 31, ph = wt * 3 + i * 2;
        c.globalAlpha = steam * .7;
        const sw = 4 + Math.sin(ph) * 1.5;
        c.beginPath(); c.moveTo(sx, -43); c.bezierCurveTo(sx + sw, -49, sx - sw, -55, sx, -62);
        c.strokeStyle = '#fffdf2'; c.lineWidth = 3; c.stroke();
      }
      c.globalAlpha = 1;
    }
    box(-123, -50, 130, 12, 5, '#f0d2a6', '#c99a57');

    // Window with the baker behind a floury pane.
    box(38, -142, 84, 88, 6, cream, '#c99a57');
    c.save(); c.beginPath(); c.roundRect(44, -136, 72, 72, 3); c.clip();
    c.fillStyle = '#9ccdc4'; c.fillRect(44, -136, 72, 72);
    c.fillStyle = '#f3c98d'; c.fillRect(44, -136, 72, 26);
    c.globalAlpha = .5 + .5 * (1 - fl);
    if (!greeting) baker(wt);
    c.globalAlpha = .35;
    line([[52, -112], [66, -130]], '#ffffff', 4); line([[60, -108], [70, -121]], '#ffffff', 3);
    if (fl > 0) {
      c.globalAlpha = fl * .62; c.fillStyle = '#fff8e6'; c.fillRect(44, -136, 72, 72);
      c.globalAlpha = fl;
      for (let i = 0; i < 14; i++) ellipse(46 + hash(i + 40) * 68, -134 + hash(i + 60) * 68, 2.2, 1.8, '#fffdf5');
      // The handprint: palm, four fingers, thumb.
      c.save(); c.translate(72, -94); c.rotate(-.18);
      const print = () => {
        c.ellipse(0, 5, 12, 12.5, 0, 0, TAU);
        for (let k = 0; k < 4; k++) { const a = -.48 + k * .32; c.moveTo(0, 0); c.ellipse(Math.sin(a) * 21, 5 - Math.cos(a) * 21, 3.9, 8.5, a, 0, TAU); }
        c.moveTo(0, 0); c.ellipse(-15, -1, 4.2, 7.5, -1.05, 0, TAU);
      };
      c.beginPath(); print(); c.lineWidth = 3; c.strokeStyle = '#e3c58f'; c.stroke(); c.fillStyle = '#fffdf5'; c.fill();
      c.restore();
    }
    c.restore();
    box(34, -58, 92, 9, 4, '#ffebbc', '#c99a57');
    if (fl > 0) {
      c.globalAlpha = fl * .95;
      ellipse(52, -60, 12, 5, '#fffdf5'); ellipse(105, -61, 10, 4, '#fffdf5'); ellipse(127, -68, 6, 5, '#fffdf5'); ellipse(36, -100, 5, 7, '#fffdf5');
      c.globalAlpha = 1;
    }

    // Striped awning.
    const awning = () => { c.moveTo(34, -160); c.lineTo(126, -160); c.lineTo(137, -141); c.lineTo(23, -141); c.closePath(); };
    for (let i = 0; i < 7; i++) ellipse(31.2 + i * 16.3, -141, 8.1, 7, i % 2 ? cream : '#ea7a5c');
    c.save(); c.beginPath(); awning(); c.clip();
    for (let i = 0; i < 7; i++) { c.fillStyle = i % 2 ? cream : '#ea7a5c'; c.fillRect(23 + i * 16.3, -162, 16.4, 23); }
    c.restore();
    c.beginPath(); awning(); c.strokeStyle = '#c0604a'; c.lineWidth = 2; c.stroke();

    // Pop up above the clean window so the wave is visible over the spraying hand.
    if (greeting) {
      const reveal = Math.min(1, wt * 3);
      c.save();
      c.beginPath(); c.rect(13, -280, 145, 120); c.clip();
      c.translate(80, -154 - reveal * 33);
      c.scale(1.65, 1.65); c.translate(-80, 88);
      baker(wt);
      c.restore();
    }
    // Flour sack by the wall.
    shape('#f4e6c2', () => { c.moveTo(108, -2); c.quadraticCurveTo(101, -24, 111, -40); c.lineTo(139, -40); c.quadraticCurveTo(149, -22, 142, -2); c.closePath(); }, '#c9b184');
    poly([[112, -40], [108, -50], [142, -50], [138, -40]], '#f4e6c2', '#c9b184'); line([[111, -40], [139, -40]], '#b98a55', 3);
    line([[125, -12], [125, -30]], '#d39148', 2);
    for (const dy of [-27, -21, -15]) { ellipse(121, dy, 4, 2, '#d39148', .6); ellipse(129, dy, 4, 2, '#d39148', -.6); }
    c.restore();
  }

  // Mud overlay: call right after art.truck with the same x, y, scale.
  // spots: [{x, y, remaining}] in truck-local coords; remaining runs 1 (caked) to 0 (clean).
  function mud(x, y, truckScale = 1, spots = [], t = 0) {
    c.save(); c.translate(x, y); c.scale(truckScale, truckScale);
    spots.forEach((sp, i) => {
      const m = clamp(sp.remaining), big = sp.y < -40 ? 31 : 27, shine = clamp(1 - m / .3);
      if (shine > 0) {
        const pulse = 1 + Math.sin(t * 5 + i * 2.1) * .2, r = big * .5 * pulse * (.6 + .4 * shine);
        c.globalAlpha = shine;
        star(sp.x, sp.y, r * 1.35, t * .6 + i, '#ffe08a'); star(sp.x, sp.y, r, t * .6 + i, '#fffbe6');
        star(sp.x + big * .62, sp.y - big * .55, r * .38, -t + i, '#fffbe6');
        star(sp.x - big * .66, sp.y + big * .42, r * .3, t * 1.3 + i, '#fffbe6');
        c.globalAlpha = 1;
      }
      if (m > 0) {
        c.save(); c.translate(sp.x, sp.y); c.globalAlpha = clamp(m * 5);
        const k = .45 + .55 * m; c.scale(k, k);
        // Shorter drips on the wheels keep the mud above the ground line.
        const drip = big > 28 ? 1 : .45;
        if (m > .35) { box(-big * .46, big * .3, 8, (12 + 14 * m) * drip, 4, '#6b4a34'); box(big * .22, big * .34, 7, (8 + 12 * m) * drip, 3.5, '#6b4a34'); }
        for (let j = 0; j < 7; j++) {
          const a = j * TAU / 7 + i * 1.3, d = big * (.44 + .2 * hash(i * 9 + j)), r = big * (.42 + .2 * hash(i * 9 + j + 50));
          ellipse(Math.cos(a) * d, Math.sin(a) * d * .9, r, r * .86, '#6b4a34');
        }
        ellipse(0, 0, big * .8, big * .72, '#6b4a34');
        ellipse(-big * .28, -big * .3, big * .3, big * .17, '#8b6648', -.4);
        ellipse(big * .3, big * .12, big * .2, big * .11, '#8b6648', .3);
        for (let j = 0; j < 4; j++) ellipse((hash(i * 7 + j) - .5) * big, (hash(i * 7 + j + 30) - .5) * big, 3, 2.4, '#513625');
        c.restore();
      }
    });
    c.restore();
  }

  // Wash bay: a turquoise arch about 440 wide with the floor at y; draw it before the truck.
  // The opening is 344 wide and 205 tall.
  function washBay(x, y, t = 0) {
    c.save(); c.translate(x, y);
    // Tiled back wall.
    const opening = () => c.roundRect(-172, -205, 344, 205, [58, 58, 0, 0]);
    shape('#d9f0e8', opening);
    c.save(); c.beginPath(); opening(); c.clip();
    for (let gx = -168; gx < 172; gx += 28) line([[gx, -205], [gx, 0]], '#c3e3da', 2);
    for (let gy = -196; gy < 0; gy += 28) line([[-172, gy], [172, gy]], '#c3e3da', 2);
    // Bubbles drift up behind the truck.
    for (let i = 0; i < 10; i++) {
      const k = (t * .11 + i * .137) % 1, bx = -138 + (i * 67) % 277 + Math.sin(t * 1.4 + i) * 8, by = -14 - k * 180, r = 6 + (i % 4) * 2.6;
      c.globalAlpha = Math.min(1, (1 - k) * 2.2) * .9;
      ellipse(bx, by, r, r, 'rgba(255,255,255,.45)');
      c.beginPath(); c.arc(bx, by, r, 0, TAU); c.strokeStyle = '#ffffff'; c.lineWidth = 2; c.stroke();
      ellipse(bx - r * .35, by - r * .35, r * .22, r * .22, '#ffffff');
    }
    c.globalAlpha = 1;
    // Fluffy side brushes.
    for (const side of [-1, 1]) for (let j = 0; j < 8; j++)
      ellipse(side * 164 + Math.sin(t * 6 + j * 1.7) * 2.5, -160 + j * 21, 17, 13, j % 2 ? '#7cc4e6' : '#b3e0f2');
    // Felt strips sway under the beam.
    const felt = ['#f19579', '#ffe292', '#7cc4e6', cream];
    for (let i = 0; i < 13; i++) {
      c.save(); c.translate(-132 + i * 22, -207); c.rotate(Math.sin(t * 2.4 + i * .9) * .13);
      box(-7, 0, 14, 30 + (i % 3) * 7, 7, felt[i % 4]); c.restore();
    }
    c.restore();
    // Arch frame.
    c.beginPath(); c.roundRect(-218, -250, 436, 250, [82, 82, 0, 0]); opening();
    c.fillStyle = '#45a3a0'; c.fill('evenodd');
    c.beginPath(); c.roundRect(-218, -250, 436, 250, [82, 82, 0, 0]); c.strokeStyle = '#2f7d7b'; c.lineWidth = 3; c.stroke();
    c.beginPath(); opening(); c.strokeStyle = '#2f7d7b'; c.lineWidth = 3; c.stroke();
    c.beginPath(); c.roundRect(-207, -239, 414, 250, [72, 72, 0, 0]); c.strokeStyle = '#7fc7c0'; c.lineWidth = 4; c.stroke();
    // Candy-striped pillars.
    for (const side of [-1, 1]) {
      const px = side < 0 ? -210 : 180;
      c.save(); c.beginPath(); c.roundRect(px, -150, 30, 136, 6); c.clip();
      c.fillStyle = cream; c.fillRect(px, -150, 30, 136);
      for (let sy = -170; sy < 0; sy += 26) poly([[px, sy + 30], [px + 30, sy], [px + 30, sy + 13], [px, sy + 43]], '#ea7a5c');
      c.restore();
    }
    // Twinkling bulbs along the beam.
    for (let i = 0; i < 9; i++) {
      if (i === 4) continue;
      const lx = -160 + i * 40, ly = -228 + Math.abs(i - 4) * (i === 0 || i === 8 ? 5.5 : 1), on = Math.floor(t * 2 + i) % 2 === 0;
      ellipse(lx, ly, 7.5, 7.5, '#2f7d7b'); ellipse(lx, ly, 5.5, 5.5, on ? '#fff3b0' : '#e8b85a');
    }
    // Water-drop sign.
    ellipse(0, -250, 40, 40, '#ffebbc'); c.beginPath(); c.arc(0, -250, 40, 0, TAU); c.strokeStyle = '#2f7d7b'; c.lineWidth = 4; c.stroke();
    shape('#4aa3d8', () => { c.moveTo(0, -278); c.bezierCurveTo(4, -266, 18, -256, 18, -243); c.arc(0, -243, 18, 0, Math.PI); c.bezierCurveTo(-18, -256, -4, -266, 0, -278); }, '#2f7fb4');
    ellipse(-7, -244, 4, 7, '#c9ecfa', .35);
    for (const [bx, by, r] of [[24, -268, 6], [29, -254, 4], [-26, -262, 5]]) { ellipse(bx, by, r, r, '#ffffff'); c.beginPath(); c.arc(bx, by, r, 0, TAU); c.strokeStyle = '#7cc4e6'; c.lineWidth = 2; c.stroke(); }
    // Wet floor.
    box(-222, -8, 444, 22, 10, '#bcd6d0', '#8fb0aa');
    for (let dx = -150; dx < 150; dx += 30) line([[dx, 3], [dx + 14, 3]], '#9dbdb6', 3);
    ellipse(-70, -1, 46, 4, '#e6f6f0'); ellipse(96, 8, 30, 3, '#e6f6f0');
    box(-225, -18, 52, 16, 5, '#e7654a', '#99473c'); box(173, -18, 52, 16, 5, '#e7654a', '#99473c');
    c.restore();
  }

  return { bakery, mud, washBay };
}
