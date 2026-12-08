// Neighbourhood pieces for Splash & Ding: harbor, greenhouse garden, and railway.
// Same painted-paper language as art.js and town-art.js; art.finish() lays the grain over everything.
//
// draw(place, x, y, progress, t): place is 'harbor' | 'garden' | 'rail', centred on x with the
// ground at y. Art spans about x±210 and y-260..y+10, and holds up at .48x.
// progress is three numbers 0..1, one per water-reactive prop, in the same order as the targets.
//
// Every target is a stationary spot that looks like it needs water at progress 0, and its
// payoff rises or travels clear of a fingertip resting on it:
//   harbor  0 stranded toy boat in the dry basin -> basin fills, boat floats and sails across
//           1 grimy lighthouse tower             -> stripes come clean, lamp lights, beams sweep
//           2 sandy, sleepy seal                 -> rears up and bounces a ball on its nose
//   garden  0..2 wilted sprouts in dry pots      -> stems climb, flowers open, butterflies visit
//   rail    0..2 soapy carriage windows          -> passenger appears, then pops up over the roof;
//           all three clean                      -> signal lifts to green, wheels turn, whistle
export const NEIGHBORHOOD_TARGETS = {
  harbor: [[-140, -34], [0, -150], [140, -74]],
  garden: [[-115, -46], [0, -46], [115, -46]],
  rail: [[-158, -72], [-58, -72], [42, -72]],
};
// Flame base anchors, two per place: each sits on top of something drawn here that can burn.
//   harbor: fish crates on the quay, tar barrel.  garden: seed crates, hay in the wheelbarrow.
//   rail: middle carriage roof, engine cab roof.
export const NEIGHBORHOOD_FIRES = {
  harbor: [[-160, -146], [182, -134]],
  garden: [[-185, -62], [184, -48]],
  rail: [[-58, -114], [116, -126]],
};

const TAU = Math.PI * 2;
const cream = '#fff0c5', ink = '#294c4b', linen = '#fffaf0', coral = '#ea7a5c', sky = '#7cc4e6';
const wood = '#d39148', woodEdge = '#99724e', iron = '#3b4a4c', gold = '#f0c060';
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const ease = v => { v = clamp(v); return v * v * (3 - 2 * v); };
const lerp = (a, b, k) => a + (b - a) * k;
// Ease-out with a little overshoot, for things that pop into place.
const pop = v => { const u = clamp(v) - 1; return 1 + 2.7 * u * u * u + 1.7 * u * u; };
// Stable pseudo-random in 0..1, so blobs keep their shape from frame to frame.
const hash = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const quad = (a, b, d, s) => [(1 - s) * (1 - s) * a[0] + 2 * (1 - s) * s * b[0] + s * s * d[0], (1 - s) * (1 - s) * a[1] + 2 * (1 - s) * s * b[1] + s * s * d[1]];

export function makeNeighborhoodArt(c, still=false) {
  function shape(fill, draw, stroke, width = 2) {
    c.beginPath(); draw(); c.fillStyle = fill; c.fill();
    if (stroke) { c.lineWidth = width; c.strokeStyle = stroke; c.stroke(); }
  }
  function ellipse(x, y, rx, ry, color, rot = 0) {
    shape(color, () => c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, TAU));
  }
  function ring(x, y, r, color, w = 2) {
    c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.strokeStyle = color; c.lineWidth = w; c.stroke();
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
  // The same finished-job twinkle the truck wash uses.
  function shine(x, y, r, t, i, amount = 1) {
    if (amount <= 0) return;
    const pulse = 1 + Math.sin(t * 5 + i * 2.1) * .2, k = r * pulse;
    c.globalAlpha = amount;
    star(x, y, k * 1.35, t * .6 + i, '#ffe08a'); star(x, y, k, t * .6 + i, '#fffbe6');
    star(x + r * 1.5, y - r * 1.2, k * .4, -t + i, '#fffbe6');
    c.globalAlpha = 1;
  }
  function bubble(x, y, r, a) {
    if (a <= 0 || r <= 0) return;
    c.globalAlpha = a;
    ellipse(x, y, r, r, 'rgba(255,255,255,.55)'); ring(x, y, r, '#bfe3f2', 1.6);
    ellipse(x - r * .35, y - r * .35, r * .24, r * .24, '#ffffff');
    c.globalAlpha = 1;
  }
  function crate(x, y, w, h) {
    box(x, y, w, h, 3, wood, woodEdge);
    for (let k = 1; k < 3; k++) line([[x + 2, y + h * k / 3], [x + w - 2, y + h * k / 3]], woodEdge, 1.6);
    line([[x + 5, y + 2], [x + 5, y + h - 2]], '#e6b06a', 2); line([[x + w - 5, y + 2], [x + w - 5, y + h - 2]], '#e6b06a', 2);
  }

  // Seconds since a condition last became true, so one-off payoffs start from their own zero.
  const since = {};
  function elapsed(key, on, t) {
    if(still && on)return 5;
    if (!on) { delete since[key]; return 0; }
    if (!(since[key] <= t)) since[key] = t;
    return t - since[key];
  }

  // ---------------------------------------------------------------- harbor

  function toyBoat(fill, t) {
    const float = ease((fill - .12) / .3), sail = ease((fill - .4) / .6);
    const tau = elapsed('boat', fill >= 1, t) * .45, u = tau % TAU;
    const bx = lerp(-140, 12, sail) - 120 * (1 - Math.cos(tau)) / 2;
    const facing = u < Math.PI ? Math.max(-1, 1 - u * 5) : Math.min(1, -1 + (u - Math.PI) * 5);
    const by = -24 + (1 - float) * 3 + float * Math.sin(t * 2.2) * 1.6;
    const moving = sail > 0 && sail < 1 || fill >= 1;
    if (moving) {
      c.globalAlpha = .8;
      for (let k = 0; k < 3; k++) {
        const wx = bx - Math.sign(facing || 1) * (40 + k * 11 + (t * 14 + k * 5) % 9);
        line([[wx - 5, by + 5 + k], [wx + 5, by + 5 + k]], '#e6f6f0', 2);
      }
      c.globalAlpha = 1;
    }
    c.save(); c.translate(bx, by); c.rotate(lerp(-.42, 0, float) + float * Math.sin(t * 1.7) * .05);
    c.scale(Math.abs(facing) < .12 ? .12 : facing, 1);
    line([[0, -8], [0, -80]], woodEdge, 3.5);
    poly([[3, -74], [3, -16], [36, -16]], linen, '#c9b184');
    line([[9, -34], [22, -34]], '#e6dcc6', 2); line([[7, -50], [14, -50]], '#e6dcc6', 2);
    poly([[-3, -66], [-3, -18], [-25, -18]], sky, '#4f8fb4');
    const fl = Math.sin(t * 6) * 3;
    poly([[0, -90], [16, -85 + fl], [0, -79]], coral, '#c0604a');
    shape(coral, () => { c.moveTo(-36, -11); c.lineTo(38, -11); c.quadraticCurveTo(33, 7, 17, 7); c.lineTo(-22, 7); c.quadraticCurveTo(-34, 5, -36, -11); }, '#b85a44');
    line([[-33, -5], [35, -5]], cream, 3);
    ellipse(-14, 1, 3, 3, cream); ellipse(2, 1, 3, 3, cream);
    c.restore();
  }

  function beachBall(x, y, r, rot) {
    c.save(); c.translate(x, y); c.rotate(rot);
    c.beginPath(); c.arc(0, 0, r, 0, TAU); c.clip();
    const cols = [coral, cream, sky, cream, '#ffe292', cream];
    for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, r + 2, k * TAU / 6, (k + 1) * TAU / 6); c.closePath(); c.fillStyle = cols[k]; c.fill(); }
    c.restore();
    ring(x, y, r, '#c0604a', 2); ellipse(x - r * .35, y - r * .4, r * .22, r * .14, '#ffffff', -.5);
  }

  // Seal on its rock; local origin is the rock top.
  function seal(wash, t) {
    const r = ease(wash), rem = 1 - wash, done = wash >= 1;
    const bobY = done ? Math.sin(t * 4.2) * 1.5 : 0;
    const T = [36, -13], C = [lerp(0, 12, r), lerp(-12, -6, r)], N = [lerp(-24, -8, r), lerp(-14, -44, r) + bobY];
    const H = [lerp(-37, -13, r), lerp(-16, -62, r) + bobY];
    const a = Math.PI + .95 * r, d = [Math.cos(a), Math.sin(a)], n = [-d[1], d[0]];
    const at = (f, s) => [H[0] + d[0] * f + n[0] * s, H[1] + d[1] * f + n[1] * s];
    const wag = done ? Math.sin(t * 8) * .3 : 0;
    ellipse(T[0] + 10, T[1] - 6, 12, 5, '#6f8496', -.5 + wag); ellipse(T[0] + 11, T[1] + 5, 12, 5, '#6f8496', .45 - wag);
    const body = (dx, dy, w, col) => {
      c.beginPath(); c.moveTo(T[0] + dx, T[1] + dy); c.quadraticCurveTo(C[0] + dx, C[1] + dy, N[0] + dx, N[1] + dy);
      c.lineCap = 'round'; c.strokeStyle = col; c.lineWidth = w; c.stroke(); c.lineCap = 'butt';
    };
    body(0, 0, 31, '#6f8496'); body(0, 0, 27, '#8fa3b3'); body(lerp(0, -5, r), lerp(7, 3, r), 11, '#c9d6dd');
    ellipse(H[0], H[1], 16.5, 15.5, '#6f8496'); ellipse(H[0], H[1], 15, 14, '#8fa3b3');
    if (r > .5) { c.globalAlpha = (r - .5) * 2 * .8; const g = quad(T, C, N, .45); line([[g[0] - 6, g[1] - 10], [g[0] + 7, g[1] - 11]], '#dfe9ee', 3); c.globalAlpha = 1; }
    // Face.
    const sn = at(11, -3), no = at(19, -1), eye = at(4, 6), ck = at(7, -5);
    ellipse(sn[0], sn[1], 9, 7, '#b7c6d0', a);
    for (const s of [-1, 1.5, 4]) { const w0 = at(12, -3), w1 = at(9 - s, -13 - s); line([w0, w1], linen, 1.5); }
    ellipse(no[0], no[1], 3.4, 2.8, ink);
    ellipse(ck[0], ck[1], 3.6, 2.6, '#f19579');
    if (wash < .3) { c.beginPath(); c.arc(eye[0], eye[1] - 1, 3.2, .15 * Math.PI, .85 * Math.PI); c.strokeStyle = ink; c.lineWidth = 2; c.stroke(); }
    else { ellipse(eye[0], eye[1], 2.7, 3.1, ink); ellipse(eye[0] - .8, eye[1] - 1, .9, .9, '#ffffff'); }
    // Front flipper claps once the seal is clean.
    const F = [lerp(-10, 3, r), lerp(-2, -20, r) + bobY];
    ellipse(F[0], F[1], 13, 5.5, '#6f8496', lerp(.25, -.9, r) + (done ? Math.sin(t * 10) * .45 : 0));
    // Dry sand, the reason to spray.
    if (rem > 0) {
      c.globalAlpha = .32 + .68 * rem;
      const k = .5 + .5 * rem;
      for (let i = 0; i < 4; i++) {
        const p = quad(T, C, N, .12 + i * .25);
        ellipse(p[0], p[1] - 6 + (i % 2) * 5, 9 * k, 5.5 * k, '#dcb96f', hash(i + 70) * 2 - 1);
        ellipse(p[0] + 3, p[1] - 5 + (i % 2) * 5, 1.5, 1.2, '#b98f4e');
      }
      const hp = at(-3, 8); ellipse(hp[0], hp[1], 8 * k, 4.5 * k, '#dcb96f', .3);
      c.globalAlpha = 1;
    }
    // Ball: waits by the rock, then rides the nose.
    const k = ease(elapsed('sealBall', done, t)*2.8), top = [no[0], no[1] - 14];
    const bxy = [lerp(-58, top[0], k), lerp(26, top[1], k) - Math.sin(Math.PI * k) * 30 - (done ? Math.abs(Math.sin(t * 4.2)) * 16 : 0)];
    beachBall(bxy[0], bxy[1], 12, t * 2.2 * k);
    if (done) shine(34, -44, 7, t, 2);
  }

  function gull(x, y, s, flap) {
    c.beginPath(); c.moveTo(x - 11 * s, y - flap * 5 * s); c.quadraticCurveTo(x - 5 * s, y - 6 * s, x, y);
    c.quadraticCurveTo(x + 5 * s, y - 6 * s, x + 11 * s, y - flap * 5 * s);
    c.strokeStyle = linen; c.lineWidth = 3; c.lineCap = 'round'; c.stroke(); c.lineCap = 'butt';
  }

  function harbor(p, t) {
    const fill = clamp(p[0]), lit = clamp(p[1]), wash = clamp(p[2]);
    const glow = lit === 1 ? 1 : 0, grime = 1 - lit;
    ellipse(0, 5, 208, 11, '#a8b67d');

    // Light beams sweep behind everything, like a slowly turning bar.
    if (glow > 0) {
      const s = Math.sin(t * .9), L = 150 * s, hw = 10 + 18 * Math.abs(s);
      c.globalAlpha = glow * .5;
      poly([[0, -223], [L, -223 - hw], [L, -223 + hw]], '#ffe9a0'); poly([[0, -223], [-L, -223 - hw], [-L, -223 + hw]], '#ffe9a0');
      c.globalAlpha = glow;
      gull(Math.cos(t * .8) * 74, -246 + Math.sin(t * 1.6) * 7, 1, Math.sin(t * 7));
      gull(Math.cos(t * .8 + 2.4) * 96, -196 + Math.sin(t * 1.3) * 9, .75, Math.sin(t * 8 + 1));
      c.globalAlpha = 1;
    }

    // Quay: deck and block wall.
    box(-202, -92, 404, 44, 3, '#d9c9a3', '#b09d76');
    for (let row = 0; row < 3; row++) {
      line([[-200, -78 + row * 13], [200, -78 + row * 13]], '#c2b189', 2);
      for (let sx = -186 + (row % 2) * 22; sx < 200; sx += 44) line([[sx, -91 + row * 13], [sx, -78 + row * 13]], '#c2b189', 2);
    }
    box(-206, -102, 412, 14, 5, '#efe3c4', '#b9a984');
    // Lifebuoy and mooring ring on the wall.
    ring(-78, -70, 11, coral, 7); for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(-78, -70, 11, k * TAU / 4 - .25, k * TAU / 4 + .25); c.strokeStyle = linen; c.lineWidth = 7; c.stroke(); }
    ring(-78, -70, 14.5, '#c0604a', 1.5);
    ring(72, -66, 7, '#6f8a85', 3); ellipse(72, -73, 3, 3, '#6f8a85');
    // Fish crates (fire anchor) with a net float, and the tar barrel (fire anchor).
    crate(-186, -126, 52, 26); crate(-177, -146, 34, 20);
    ellipse(-128, -108, 6, 6, '#ffe292'); ring(-128, -108, 6, '#c99a57', 1.5); line([[-134, -103], [-140, -101]], woodEdge, 2);
    box(166, -134, 32, 34, 7, '#b9834f', woodEdge); line([[166, -124], [198, -124]], iron, 3); line([[166, -110], [198, -110]], iron, 3);
    ellipse(182, -134, 15, 4, '#99724e');
    // Bollard with a rope down to the basin.
    box(-110, -116, 14, 16, 4, iron); ellipse(-103, -117, 10, 5, iron);
    c.beginPath(); c.moveTo(-103, -106); c.quadraticCurveTo(-120, -70, -150, -52); c.strokeStyle = '#e6d3a3'; c.lineWidth = 3; c.stroke();

    // Lighthouse on its rock.
    shape('#9fb0aa', () => { c.moveTo(-58, -98); c.quadraticCurveTo(-50, -116, -30, -112); c.lineTo(34, -113); c.quadraticCurveTo(54, -114, 60, -98); c.closePath(); }, '#74868a');
    const tower = () => { c.moveTo(-36, -106); c.lineTo(-23, -208); c.lineTo(23, -208); c.lineTo(36, -106); c.closePath(); };
    shape(cream, tower);
    c.save(); c.beginPath(); tower(); c.clip();
    c.fillStyle = coral; c.fillRect(-40, -208, 80, 26); c.fillRect(-40, -157, 80, 26);
    c.fillStyle = 'rgba(41,76,75,.10)'; c.fillRect(8, -210, 40, 110);
    // Salt and seaweed grime washes off.
    if (grime > 0) {
      c.globalAlpha = clamp(grime * 1.6);
      const k = .45 + .55 * grime;
      for (let i = 0; i < 11; i++) {
        const gx = -30 + hash(i + 5) * 60, gy = -200 + hash(i + 25) * 90, gr = (9 + hash(i + 45) * 9) * k;
        ellipse(gx, gy, gr, gr * .8, i % 3 ? '#7d9a7c' : '#8d927a');
        if (i % 3 === 0) box(gx - 2.5, gy, 5, (10 + 12 * grime), 2.5, '#7d9a7c');
      }
      c.globalAlpha = 1;
    }
    c.restore();
    c.beginPath(); tower(); c.strokeStyle = '#c99a57'; c.lineWidth = 2; c.stroke();
    shape('#3f6f78', () => archPath(0, -106, -124, 10), ink); ellipse(5, -116, 1.8, 1.8, gold);
    ellipse(0, -170, 7, 9, '#3f6f78'); ring(0, -170, 8, linen, 2.5);
    // Gallery, lamp room, cap.
    for (const gx of [-26, -13, 0, 13, 26]) line([[gx, -212], [gx, -224]], ink, 2);
    line([[-28, -224], [28, -224]], ink, 2.5);
    box(-31, -214, 62, 8, 3, '#3f6f78', ink);
    box(-17, -238, 34, 26, 3, '#6f8a85', ink);
    c.globalAlpha = glow; box(-17, -238, 34, 26, 3, '#fff3b0', ink);
    const halo = c.createRadialGradient(0, -225, 2, 0, -225, 44 + Math.sin(t * 4) * 4);
    halo.addColorStop(0, 'rgba(255,240,160,.9)'); halo.addColorStop(1, 'rgba(255,240,160,0)');
    c.fillStyle = halo; c.fillRect(-50, -275, 100, 100);
    c.globalAlpha = 1;
    ellipse(0, -224, 6, 8, glow > 0 ? '#fffbe6' : '#8fa5a0');
    line([[-6, -238], [-6, -212]], ink, 2); line([[6, -238], [6, -212]], ink, 2);
    shape(coral, () => { c.moveTo(-23, -238); c.quadraticCurveTo(-20, -256, 0, -256); c.quadraticCurveTo(20, -256, 23, -238); c.closePath(); }, '#b85a44');
    ellipse(0, -258, 3.5, 3.5, gold);
    if (lit >= 1) { shine(-25, -180, 6, t, 0); shine(24, -136, 5, t, 1); }

    // Basin: sandy and dry until the hose fills it.
    shape('#cfc0a0', () => c.ellipse(0, -25, 206, 34, 0, 0, TAU), '#a8966f');
    const floor = () => c.ellipse(0, -25, 194, 26, 0, 0, TAU);
    shape('#ecd9a8', floor);
    c.save(); c.beginPath(); floor(); c.clip();
    for (let i = 0; i < 12; i++) ellipse(-180 + hash(i + 3) * 360, -44 + hash(i + 13) * 38, 3.5, 2.2, i % 2 ? '#d6c08c' : '#c9b17c');
    line([[-60, -22], [-46, -30], [-34, -20]], '#d6c08c', 2); line([[30, -14], [42, -22], [58, -16]], '#d6c08c', 2);
    if (fill > 0) {
      const f = ease(fill / .6), cx = lerp(-140, 0, f), rx = lerp(26, 196, f), ry = lerp(7, 27, f);
      ellipse(cx, -25, rx, ry, '#6fbfd6'); ellipse(cx, -22, rx * .93, ry * .8, '#86cde0');
      c.globalAlpha = .85;
      for (let i = 0; i < 7; i++) {
        const wx = cx + (hash(i + 90) - .5) * rx * 1.5 + Math.sin(t * .8 + i) * 6, wy = -25 + (hash(i + 110) - .5) * ry * 1.3;
        line([[wx - 9, wy], [wx - 3, wy - 2], [wx + 3, wy], [wx + 9, wy - 2]], '#d7f1f6', 2);
      }
      c.globalAlpha = 1;
    }
    c.restore();
    c.beginPath(); floor(); c.strokeStyle = '#b9a67c'; c.lineWidth = 2; c.stroke();
    // Stones along the near rim.
    for (let i = 0; i < 9; i++) { const sx = -176 + i * 44; ellipse(sx, 3 - Math.abs(i - 4) * 1.6, 13, 6, i % 2 ? '#bfb08c' : '#d6c8a6'); }

    toyBoat(fill, t);

    // Seal rock.
    shape('#9aa9a6', () => { c.moveTo(84, -10); c.quadraticCurveTo(88, -42, 108, -52); c.lineTo(170, -52); c.quadraticCurveTo(190, -40, 194, -10); c.closePath(); }, '#74868a');
    line([[100, -36], [112, -44]], '#bcc8c4', 3); line([[168, -30], [180, -26]], '#7f9190', 2);
    if (fill > .7) { c.globalAlpha = (fill - .7) / .3; line([[88, -10], [112, -8], [150, -9], [190, -10]], '#d7f1f6', 3); c.globalAlpha = 1; }
    c.save(); c.translate(140, -52); seal(wash, t); c.restore();
    if (fill >= 1) shine(-176, -40, 6, t, 3);
  }

  // ---------------------------------------------------------------- garden

  function butterfly(x, y, s, flap, upper, lower) {
    c.save(); c.translate(x, y); c.scale(s, s); c.rotate(-.25);
    for (const side of [-1, 1]) {
      c.save(); c.scale(side * Math.max(.14, flap), 1);
      ellipse(10, -6, 11, 9, upper, -.5); ellipse(8, 7, 7.5, 6.5, lower, .5);
      ellipse(11, -6, 4, 3.2, cream, -.5); ellipse(8, 7, 2.4, 2.2, cream);
      c.beginPath(); c.ellipse(10, -6, 11, 9, -.5, 0, TAU); c.strokeStyle = ink; c.lineWidth = 1.5; c.stroke();
      c.restore();
    }
    ellipse(0, 0, 2.4, 9, ink);
    line([[0, -8], [-5, -17]], ink, 1.5); line([[0, -8], [5, -17]], ink, 1.5);
    ellipse(-5, -17, 1.4, 1.4, ink); ellipse(5, -17, 1.4, 1.4, ink);
    c.restore();
  }

  const petals = [
    { n: 6, col: coral, edge: '#c0604a', mid: '#ffe292', len: .56, wid: .36, face: ink },
    { n: 12, col: '#f7c948', edge: '#d39a2c', mid: '#8b5a3c', len: .62, wid: .2, face: cream },
    { n: 5, col: '#8f86d8', edge: '#6a62b3', mid: '#ffe292', len: .54, wid: .42, face: ink },
  ];
  const potPaint = ['#d9825a', '#6f93ad', '#e3a184'];

  // One potted flower; returns where its bloom ended up so the butterflies can find it.
  function flower(i, fx, p, t) {
    const e = ease(p), droop = 1 - ease(p * 1.6), kind = petals[i];
    c.save(); c.translate(fx, 0);
    // Pot.
    poly([[-23, -36], [23, -36], [17, 0], [-17, 0]], potPaint[i], '#a85f44');
    c.save(); c.beginPath(); c.moveTo(-23, -36); c.lineTo(23, -36); c.lineTo(17, 0); c.lineTo(-17, 0); c.closePath(); c.clip();
    if (i === 1) for (let k = -2; k <= 2; k++) ellipse(k * 9, -16 + (k % 2 ? 5 : 0), 2.6, 2.6, cream);
    else line([[-22, -18], [-13, -11], [-4, -18], [5, -11], [14, -18], [23, -11]], cream, 3);
    c.restore();
    box(-26, -44, 52, 11, 4, potPaint[i], '#a85f44');
    ellipse(0, -43, 21, 4.5, '#cfae84');
    c.globalAlpha = e; ellipse(0, -43, 21, 4.5, '#6e4c38'); c.globalAlpha = 1;
    if (e < 1) { c.globalAlpha = 1 - e; line([[-12, -44], [-6, -42], [-9, -40]], '#a98658', 1.5); line([[6, -45], [10, -42], [15, -43]], '#a98658', 1.5); c.globalAlpha = 1; }
    // Stem: limp and folded over when dry, tall and swaying when watered.
    const h = 34 + 84 * e, sway = Math.sin(t * 1.3 + i * 2) * 3 * e;
    const B = [0, -43], K = [sway * .3 - droop * 6, -43 - h * 1.06], Tp = [droop * 22 + sway, -43 - h + droop * h * .5];
    c.beginPath(); c.moveTo(...B); c.quadraticCurveTo(...K, ...Tp);
    c.strokeStyle = e > .5 ? '#5f9d6b' : '#8aa56a'; c.lineWidth = 5; c.lineCap = 'round'; c.stroke(); c.lineCap = 'butt';
    const leafCol = e > .5 ? '#72aa83' : '#9bb075';
    const leaf = (s, side, grow) => {
      if (grow <= 0) return;
      const q = quad(B, K, Tp, s);
      c.save(); c.translate(q[0], q[1]); c.rotate(side * (-.55 + droop * 1.1) + Math.sin(t * 1.6 + s * 9) * .06 * e); c.scale(grow, grow);
      shape(leafCol, () => { c.moveTo(0, 0); c.quadraticCurveTo(side * 12, -13, side * 27, -6); c.quadraticCurveTo(side * 13, 5, 0, 0); }, '#5f9d6b', 1.5);
      line([[side * 3, -1], [side * 21, -6]], '#cee39b', 1.5);
      c.restore();
    };
    leaf(.3, -1, .55 + .45 * pop(p / .4)); leaf(.55, 1, pop((p - .3) / .35));
    // Bud, then bloom.
    const open = p === 1 ? 1 : ease((p - .42) / .58) * .64, R = 27 * open;
    c.save(); c.translate(Tp[0], Tp[1]);
    if (open < .25) {
      c.rotate(droop * 2.1);
      ellipse(0, -5, 6.5, 9.5, kind.edge); ellipse(-1.5, -6, 3, 6, kind.col);
      shape('#5f9d6b', () => { c.moveTo(-6, 0); c.quadraticCurveTo(0, -9, 6, 0); c.quadraticCurveTo(0, 5, -6, 0); });
    } else {
      c.rotate(Math.sin(t * 1.1 + i) * .08);
      for (let k = 0; k < kind.n; k++) {
        const an = k * TAU / kind.n + (i === 1 ? Math.sin(t * .9) * .05 : 0);
        shape(kind.col, () => c.ellipse(Math.cos(an) * R * kind.len, Math.sin(an) * R * kind.len, R * .5, R * kind.wid, an, 0, TAU), kind.edge, 1.5);
      }
      ellipse(0, 0, R * .4, R * .4, kind.mid);
      if (p === 1) {
        ellipse(-R * .14, -R * .06, 1.7, 2.1, kind.face); ellipse(R * .14, -R * .06, 1.7, 2.1, kind.face);
        c.beginPath(); c.arc(0, R * .02, R * .17, .15 * Math.PI, .85 * Math.PI); c.strokeStyle = kind.face; c.lineWidth = 1.8; c.stroke();
      }
    }
    c.restore();
    if (p >= 1) shine(Tp[0] + 30, Tp[1] - 24, 6, t, i);
    c.restore();
    return { x: fx + Tp[0], y: Tp[1], bloom: clamp((p - .5) / .5) };
  }

  function garden(p, t) {
    const avg = (clamp(p[0]) + clamp(p[1]) + clamp(p[2])) / 3;
    const roofY = x => -150 - (1 - Math.abs(x) / 160) * 88;
    ellipse(0, 5, 208, 11, '#a8b67d');

    // Glasshouse interior, seen through the panes.
    const glass = () => { c.moveTo(-146, -30); c.lineTo(-146, -150); c.lineTo(-160, -150); c.lineTo(0, -238); c.lineTo(160, -150); c.lineTo(146, -150); c.lineTo(146, -30); c.closePath(); };
    shape('#cfeee6', glass);
    c.save(); c.beginPath(); glass(); c.clip();
    const warm = c.createRadialGradient(0, -120, 10, 0, -120, 170);
    warm.addColorStop(0, 'rgba(255,236,160,' + (.25 + .5 * avg) + ')'); warm.addColorStop(1, 'rgba(255,236,160,0)');
    c.fillStyle = warm; c.fillRect(-170, -250, 340, 230);
    // Leafy shapes at the back.
    for (const [lx, ly, r, col] of [[-112, -70, 30, '#9fd0ae'], [-78, -58, 22, '#8fc7a2'], [104, -74, 32, '#9fd0ae'], [70, -56, 20, '#8fc7a2'], [-124, -112, 16, '#b4dcb9'], [122, -116, 15, '#b4dcb9']]) ellipse(lx, ly, r, r * 1.1, col);
    for (const side of [-1, 1]) for (let k = 0; k < 5; k++) {
      c.save(); c.translate(side * 92, -40); c.rotate(side * (-.9 + k * .42) + Math.sin(t * .8 + k) * .03);
      ellipse(0, -44, 6, 34, '#7fbf97'); c.restore();
    }
    // Shelf of little pots.
    line([[-140, -92], [-44, -92]], '#c9a37a', 4); line([[44, -92], [140, -92]], '#c9a37a', 4);
    for (const sx of [-124, -96, -66, 66, 96, 124]) { poly([[sx - 8, -106], [sx + 8, -106], [sx + 6, -94], [sx - 6, -94]], '#d9825a'); ellipse(sx, -111, 8, 7, '#72aa83'); }
    // Hanging baskets sway from the rafters.
    for (const [hx, len] of [[-74, 44], [74, 44], [-34, 22], [34, 22]]) {
      const top = roofY(hx), sw = Math.sin(t * 1.2 + hx) * 3;
      line([[hx, top], [hx + sw, top + len]], '#b9a984', 1.5);
      shape('#c9a37a', () => c.arc(hx + sw, top + len, 11, 0, Math.PI)); ellipse(hx + sw, top + len - 2, 12, 7, '#72aa83');
      ellipse(hx + sw - 9, top + len + 7, 3, 5, '#7fbf97'); ellipse(hx + sw + 9, top + len + 6, 3, 4, '#7fbf97');
    }
    // The vine inside flowers as the garden gets its drink.
    c.beginPath(); c.moveTo(-140, -34); c.bezierCurveTo(-150, -110, -100, -150, -60, -168); c.strokeStyle = '#72aa83'; c.lineWidth = 3; c.stroke();
    c.beginPath(); c.moveTo(140, -34); c.bezierCurveTo(150, -110, 100, -150, 60, -168); c.stroke();
    const dots = [[-141, -74], [141, -80], [-128, -122], [126, -126], [-96, -150], [92, -152], [-66, -166], [64, -166]];
    dots.forEach(([dx, dy], k) => {
      const g = pop((avg * 8 - k) / 1.2); if (g <= 0) return;
      for (let q = 0; q < 5; q++) ellipse(dx + Math.cos(q * TAU / 5) * 4.5 * g, dy + Math.sin(q * TAU / 5) * 4.5 * g, 3.4 * g, 3.4 * g, k % 2 ? '#f19579' : '#fff6da');
      ellipse(dx, dy, 2.6 * g, 2.6 * g, '#ffe292');
    });
    c.restore();

    // Frame: glazing bars, eave, ridge.
    for (let gx = -109.5; gx < 146; gx += 36.5) line([[gx, -30], [gx, roofY(gx)]], linen, 3.5);
    line([[-146, -92], [146, -92]], linen, 3.5); line([[-80, -194], [80, -194]], linen, 3.5);
    c.globalAlpha = .55;
    for (const [sx, sy] of [[-130, -118], [-58, -128], [88, -120], [124, -64], [-94, -56]]) { line([[sx, sy], [sx + 12, sy - 16]], '#ffffff', 4); line([[sx + 8, sy + 3], [sx + 15, sy - 7]], '#ffffff', 2.5); }
    c.globalAlpha = 1;
    c.beginPath(); glass(); c.strokeStyle = '#6fae9f'; c.lineWidth = 6; c.stroke();
    c.beginPath(); glass(); c.strokeStyle = linen; c.lineWidth = 3.5; c.stroke();
    line([[-166, -150], [166, -150]], '#6fae9f', 11); line([[-164, -150], [164, -150]], linen, 7);
    for (let k = 1; k < 7; k++) for (const side of [-1, 1]) { const rx = side * k * 23; ellipse(rx, roofY(rx) - 5, 3.6, 3.6, linen); ring(rx, roofY(rx) - 5, 3.6, '#6fae9f', 1.2); }
    line([[0, -238], [0, -256]], '#6fae9f', 3); ellipse(0, -246, 5.5, 5.5, linen); ring(0, -246, 5.5, '#6fae9f', 1.5); ellipse(0, -257, 2.6, 2.6, gold);
    // Double door and a round vent.
    shape('#bfe6dc', () => archPath(0, -30, -98, 31), '#6fae9f', 5);
    c.beginPath(); archPath(0, -30, -98, 31); c.strokeStyle = linen; c.lineWidth = 3; c.stroke();
    line([[0, -129], [0, -30]], linen, 3); line([[-31, -98], [31, -98]], linen, 3);
    ellipse(-6, -66, 2.6, 2.6, gold); ellipse(6, -66, 2.6, 2.6, gold);
    ellipse(0, -164, 13, 13, '#bfe6dc'); ring(0, -164, 13, '#6fae9f', 4.5); ring(0, -164, 13, linen, 2.5);
    line([[-13, -164], [13, -164]], linen, 2); line([[0, -177], [0, -151]], linen, 2);
    // Brick plinth.
    box(-152, -32, 304, 32, 3, '#e3a184', '#a05f48');
    line([[-150, -21], [150, -21]], '#c9785a', 2); line([[-150, -10], [150, -10]], '#c9785a', 2);
    for (let row = 0; row < 3; row++) for (let bx = -136 + (row % 2) * 16; bx < 150; bx += 32) line([[bx, -31 + row * 11], [bx, -21 + row * 11]], '#c9785a', 2);
    box(-34, -34, 68, 8, 3, cream, '#c99a57');

    // Seed crates (fire anchor) with a sack, and hay in the wheelbarrow (fire anchor).
    crate(-208, -36, 46, 36); crate(-202, -62, 34, 26);
    ellipse(-185, -49, 7, 7, cream); ellipse(-185, -49, 3, 3, coral);
    line([[196, -40], [214, -52]], woodEdge, 4); line([[170, -14], [164, 0]], woodEdge, 4); line([[198, -16], [202, 0]], woodEdge, 4);
    ellipse(184, -44, 25, 12, '#e9c46a'); ellipse(176, -50, 12, 7, '#f1d488');
    for (let k = 0; k < 6; k++) line([[166 + k * 7, -46], [163 + k * 8, -56 - (k % 2) * 4]], '#d6ab4c', 2);
    poly([[158, -40], [210, -40], [200, -15], [170, -15]], '#45a3a0', '#2f7d7b');
    ellipse(170, -9, 9.5, 9.5, iron); ellipse(170, -9, 5.5, 5.5, coral); ellipse(170, -9, 2, 2, cream);

    const blooms = [-115, 0, 115].map((fx, i) => flower(i, fx, clamp(p[i]), t));

    // Butterflies: resting on the roof until something flowers, then drifting bloom to bloom.
    const flutter = (phase, rest, s, upper, lower, gate) => {
      if (gate <= 0) return;
      const best = Math.max(...blooms.map(b => b.bloom));
      let wx = (1 - best) * rest[0], wy = (1 - best) * rest[1], ws = 1 - best;
      blooms.forEach((b, i) => {
        const w = b.bloom * Math.pow(.12 + Math.max(0, Math.cos(t * .45 + phase - i * TAU / 3)), 3);
        wx += w * b.x; wy += w * (b.y - 40); ws += w;
      });
      const fly = best > 0 ? 1 : 0;
      const bx = wx / ws + Math.sin(t * 2.3 + phase) * 9 * fly, by = wy / ws + Math.cos(t * 3.1 + phase) * 7 * fly;
      c.globalAlpha = clamp(gate);
      butterfly(bx, by, s, fly ? Math.abs(Math.sin(t * 13 + phase)) : .55 + .4 * Math.sin(t * 2 + phase), upper, lower);
      c.globalAlpha = 1;
    };
    flutter(0, [62, -200], 1, '#f19579', '#ffe292', 1);
    flutter(2.6, [-70, -196], .8, sky, '#b3e0f2', Math.min(...blooms.map(b => b.bloom)) * 2 - 1);
  }

  // ---------------------------------------------------------------- rail

  function wheel(x, y, r, angle, hubCol = coral) {
    ellipse(x, y, r, r, iron); ellipse(x, y, r * .74, r * .74, hubCol);
    for (let k = 0; k < 4; k++) { const a = angle + k * Math.PI / 4; line([[x - Math.cos(a) * r * .7, y - Math.sin(a) * r * .7], [x + Math.cos(a) * r * .7, y + Math.sin(a) * r * .7]], '#b9483a', 2); }
    ellipse(x, y, r * .26, r * .26, cream);
  }

  // Passengers, drawn around the head centre. kind: 0 bear, 1 bunny, 2 cat.
  function passenger(kind, t, wave) {
    const shirt = [coral, sky, '#45a3a0'][kind], fur = ['#b9834f', linen, '#f0a04b'][kind], dark = ['#8f6038', '#d8cbb0', '#c97a2c'][kind];
    ellipse(0, 28, 23, 17, shirt);
    if (wave) {
      c.save(); c.translate(19, 19); c.rotate(.25 + Math.sin(t * 7) * .38);
      line([[0, 0], [0, -19]], shirt, 9); ellipse(0, -24, 6.5, 6.5, fur); ring(0, -24, 6.5, dark, 1.2); c.restore();
    }
    if (kind === 0) {
      for (const s of [-1, 1]) { ellipse(s * 12, -13, 6.5, 6.5, fur); ellipse(s * 12, -13, 3.4, 3.4, '#e2b48a'); }
      ellipse(0, 0, 16.5, 15.5, fur); ellipse(0, 6, 7.5, 6, '#f0d2a6'); ellipse(0, 3.5, 3, 2.2, ink);
      box(-13, 13, 26, 7, 3, '#ffe292', '#d39a2c');
    } else if (kind === 1) {
      for (const s of [-1, 1]) { c.save(); c.translate(s * 7, -12); c.rotate(s * (.16 + (wave ? Math.sin(t * 5) * .08 : 0))); shape(fur, () => c.ellipse(0, -14, 5, 15, 0, 0, TAU), dark, 1.5); ellipse(0, -14, 2.2, 10, '#f6b7a6'); c.restore(); }
      shape(fur, () => c.ellipse(0, 0, 16, 15, 0, 0, TAU), dark, 1.5);
      ellipse(0, 4, 2.4, 1.9, '#ea7a5c'); box(-2.6, 9, 5.2, 5, 1, '#ffffff', dark);
    } else {
      for (const s of [-1, 1]) { poly([[s * 15, -5], [s * 13, -21], [s * 3, -13]], fur, dark); poly([[s * 12.5, -9], [s * 12, -17], [s * 6.5, -12.5]], '#f6b7a6'); }
      ellipse(0, 0, 16.5, 15, fur);
      for (const sx of [-5, 0, 5]) line([[sx, -14], [sx, -9]], dark, 2);
      ellipse(0, 6, 6.5, 5, cream); poly([[-2.4, 3], [2.4, 3], [0, 5.6]], '#ea7a5c');
      for (const s of [-1, 1]) { line([[s * 7, 5], [s * 19, 3]], linen, 1.3); line([[s * 7, 7], [s * 19, 9]], linen, 1.3); }
    }
    ellipse(-6, -3, 2.1, 2.6, ink); ellipse(6, -3, 2.1, 2.6, ink);
    ellipse(-10.5, 4, 3.4, 2.4, '#f19579'); ellipse(10.5, 4, 3.4, 2.4, '#f19579');
    c.beginPath(); c.arc(0, 6.5, 4.6, .12 * Math.PI, .88 * Math.PI); c.strokeStyle = ink; c.lineWidth = 1.8; c.stroke();
  }

  const coach = [['#f6d590', '#c99a57', '#e5ba76'], ['#8fc6dd', '#4f8fb4', '#74b2cc'], ['#f19579', '#c0604a', '#e07f63']];

  function carriage(i, cx, p, roll, t) {
    const [col, edge, band] = coach[i], rem = 1 - p, clean = p >= 1;
    const up = elapsed('coach' + i, clean, t);
    // Passenger pops up over the roof once the window is clean, clear of the spraying hand.
    if (clean) {
      const reveal = pop(up * 2.6);
      c.save(); c.beginPath(); c.rect(cx - 50, -270, 100, 158); c.clip();
      c.translate(cx, lerp(-50, -146, reveal)); c.scale(1.45, 1.45);
      passenger(i, t, true);
      c.restore();
    }
    wheel(cx - 26, -13, 11, roll); wheel(cx + 26, -13, 11, roll + 1);
    box(cx - 44, -31, 88, 9, 3, iron);
    box(cx - 46, -106, 92, 78, 8, col, edge);
    c.save(); c.beginPath(); c.roundRect(cx - 46, -106, 92, 78, 8); c.clip();
    c.fillStyle = band; c.fillRect(cx - 46, -42, 92, 20);
    c.restore();
    line([[cx - 45, -42], [cx + 45, -42]], cream, 3);
    for (let k = 0; k <= i; k++) ellipse(cx - i * 5 + k * 10, -34, 2.8, 2.8, cream);
    box(cx - 51, -115, 102, 13, 6, '#efe3c4', '#b9a984'); line([[cx - 40, -111], [cx + 40, -111]], linen, 2.5);
    // Window.
    box(cx - 33, -100, 66, 55, 9, cream, edge);
    c.save(); c.beginPath(); c.roundRect(cx - 28, -95, 56, 45, 5); c.clip();
    c.fillStyle = '#a9d8d2'; c.fillRect(cx - 28, -95, 56, 45);
    c.fillStyle = '#f3c98d'; c.fillRect(cx - 28, -95, 56, 12);
    box(cx - 20, -62, 40, 20, 5, '#c0604a');
    if (!clean) { c.save(); c.globalAlpha = .4 + .6 * p; c.translate(cx, -72); passenger(i, t, false); c.restore(); }
    c.globalAlpha = .4; line([[cx - 20, -72], [cx - 8, -90]], '#ffffff', 4); line([[cx - 13, -68], [cx - 4, -81]], '#ffffff', 3); c.globalAlpha = 1;
    if (rem > 0) {
      c.globalAlpha = .24 + rem * .54; c.fillStyle = '#f4faf7'; c.fillRect(cx - 28, -95, 56, 45);
      const k = .45 + .55 * rem;
      for (let b = 0; b < 13; b++) bubble(cx - 25 + hash(i * 20 + b) * 50, -92 + hash(i * 20 + b + 40) * 40, (4 + hash(i * 20 + b + 80) * 6.5) * k, clamp(rem * 3));
    }
    c.restore();
    box(cx - 36, -48, 72, 7, 3, cream, edge);
    if (rem > 0) {
      // Suds heaped on the sill, and loose bubbles drifting up while the hose is on it.
      c.globalAlpha = clamp(rem * 2);
      ellipse(cx - 20, -50, 11, 6, '#ffffff'); ellipse(cx - 6, -52, 9, 6, '#ffffff'); ellipse(cx + 14, -50, 12, 5.5, '#ffffff');
      box(cx + 20, -48, 6, 8 + 10 * rem, 3, '#ffffff'); box(cx - 27, -48, 5, 6 + 7 * rem, 2.5, '#ffffff');
      c.globalAlpha = 1;
      const loose = .35 + .65 * Math.sin(Math.PI * p);
      for (let b = 0; b < 4; b++) {
        const k = (t * .42 + b / 4 + i * .13) % 1;
        bubble(cx + Math.sin(t * 1.5 + b * 2 + i) * 20, -100 - k * 78, 4 + (b % 3) * 2.2, loose * Math.min(1, (1 - k) * 2.5) * Math.min(1, k * 6));
      }
    } else shine(cx + 24, -92, 5.5, t, i);
  }

  function loco(avg, speed, roll, go, t) {
    c.save(); c.translate(0, Math.sin(t * 13) * .9 * speed);
    // Smoke: lazy wisps at first, proud puffs when every window sparkles.
    const rate = .22 + .5 * avg + .5 * speed;
    for (let i = 0; i < 5; i++) {
      const k = (t * rate + i / 5) % 1, r = (5 + k * 13) * (.55 + .45 * avg);
      c.globalAlpha = Math.min(1, (1 - k) * 1.6) * .9;
      ellipse(184 - k * (26 + speed * 46) + Math.sin(k * 6 + i) * 5, -134 - k * 96, r, r * .86, '#fff6da');
    }
    c.globalAlpha = 1;
    if (go > 0) {
      const jet = go * (.6 + .4 * Math.sin(t * 9));
      c.globalAlpha = jet * .85;
      for (const s of [-1, 0, 1]) line([[142.5, -108], [142.5 + s * 9, -124 + Math.abs(s) * 4 - jet * 6]], '#fffdf2', 3.5);
      c.globalAlpha = 1;
    }
    poly([[198, -30], [210, -6], [192, -6]], coral, '#99473c');
    box(98, -37, 108, 10, 3, iron);
    ellipse(158, -93, 11, 13, gold); ring(158, -93, 11, '#c99a2e', 1.5);
    box(140, -108, 5, 16, 2, gold);
    box(130, -94, 72, 58, 15, '#3f8f8c', '#2f6f6d');
    line([[150, -93], [150, -37]], gold, 3); line([[174, -93], [174, -37]], gold, 3);
    ellipse(162, -78, 14, 4, '#63aaa5');
    poly([[177, -92], [179, -122], [191, -122], [193, -92]], iron); box(174, -130, 22, 9, 4, iron); line([[178, -112], [192, -112]], gold, 3);
    box(192, -94, 14, 58, [4, 12, 12, 4], iron);
    ellipse(203, -99, 6.5, 6.5, iron); ellipse(203, -99, 4.5, 4.5, go > 0 ? '#fff3b0' : '#e8b85a');
    // Cab.
    box(98, -118, 38, 82, 5, coral, '#b85a44');
    line([[99, -52], [135, -52]], cream, 3);
    box(105, -108, 24, 26, 6, cream, '#b85a44'); box(109, -104, 16, 18, 3, '#a9d8d2');
    c.globalAlpha = .35 + .5 * avg; box(109, -104, 16, 18, 3, '#ffd98a'); c.globalAlpha = 1;
    box(92, -126, 50, 10, 5, iron);
    // Wheels and the rod that joins the drivers.
    const a = roll;
    wheel(120, -18, 17, a); wheel(160, -18, 17, a); wheel(192, -11, 10, a * 1.7);
    const px = Math.cos(a) * 9, py = Math.sin(a) * 9;
    line([[120 + px, -18 + py], [160 + px, -18 + py]], '#f0d2a6', 5); ellipse(120 + px, -18 + py, 3.6, 3.6, iron); ellipse(160 + px, -18 + py, 3.6, 3.6, iron);
    c.restore();
  }

  let railClock = null, railSpeed = 0, railRoll = 0;

  function rail(p, t) {
    const pr = [clamp(p[0]), clamp(p[1]), clamp(p[2])], avg = (pr[0] + pr[1] + pr[2]) / 3;
    const all = pr.every(v => v >= 1), go = ease(elapsed('go', all, t) * 1.6);
    const dt = railClock === null ? 0 : clamp(t - railClock, 0, .1); railClock = t;
    railSpeed += ((all ? 1 : 0) - railSpeed) * Math.min(1, dt * 1.4);
    railRoll = (railRoll + railSpeed * dt * 5.5) % TAU;

    ellipse(0, 7, 210, 9, '#a8b67d');
    // Signal: red and level until the whole train is clean, then green and up.
    line([[92, -2], [92, -214]], '#6f8a85', 5);
    for (let ly = -150; ly < -116; ly += 9) line([[87, ly], [97, ly]], '#8fa5a0', 2);
    c.save(); c.translate(92, -202); c.rotate(-.75 * go);
    box(-4, -7, 44, 14, 3, coral, '#99473c'); c.fillStyle = cream; c.fillRect(24, -7, 6, 14);
    c.restore();
    ellipse(92, -202, 8, 8, iron); ellipse(92, -202, 5.5, 5.5, go > .5 ? '#8fdc8f' : '#e7654a');
    if (go > .5) { c.globalAlpha = (go - .5) * 2 * (.35 + .15 * Math.sin(t * 6)); ellipse(92, -202, 15, 15, '#c8f5c0'); c.globalAlpha = 1; }
    poly([[86, -214], [98, -214], [92, -226]], iron);

    // Track.
    box(-210, -3, 420, 13, 6, '#cdbb95', '#b09d76');
    for (let sx = -198; sx < 206; sx += 29) box(sx, -2, 13, 8, 2, '#99724e');
    line([[-210, -1.5], [210, -1.5]], '#6f8a85', 3.5); line([[-210, -3], [210, -3]], '#c3d2cd', 1.2);

    line([[-112, -27], [96, -27]], iron, 4);
    [-158, -58, 42].forEach((cx, i) => carriage(i, cx, pr[i], railRoll, t));
    loco(avg, railSpeed, railRoll, go, t);
  }

  const places = { harbor, garden, rail };
  return function draw(place, x, y, progress, t = 0) {
    const fn = places[place]; if (!fn) return;
    const p = progress || [0, 0, 0];
    c.save(); c.translate(x, y);
    fn([p[0] || 0, p[1] || 0, p[2] || 0], t);
    c.restore();
  };
}
