import { COURSE_METERS, VENT_HALF_METERS, RaceRun, RACES, SWITCHES, RACE_MARKS, bubbleHeight, mineHeight } from '../game/races';

const H = 220,
  RIDER = 74,
  FLOOR = 163,
  SCALE = 3.4;
export function drawRace(ctx: CanvasRenderingContext2D, run: RaceRun, trail?: HTMLCanvasElement) {
  const W = ctx.canvas.width / 2;
  const { biome, distance, elapsed } = run;
  const race = RACES[biome];
  function rect(x: number, y: number, w: number, h: number, color: string) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function disc(x: number, y: number, r: number, color: string) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  function poly(points: number[][], color: string) {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (const [i, p] of points.entries()) i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]);
    ctx.closePath();
    ctx.fill();
  }
  const waterY = (d: number) => 65 + d * 111;
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, race.sky);
  sky.addColorStop(1, race.ground);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  disc(W * 0.8, 44, 24, biome === 'toxic' ? '#83ae87' : race.color);
  const offset = distance * 0.34;
  for (let i = Math.floor(offset / 80) - 1; i <= Math.ceil((W + offset) / 80); i++) {
    const x = i * 80 - offset;
    const peak = 50 + 16 * Math.sin(i * 2.4);
    if (biome === 'canyon') {
      poly(
        [
          [x - 20, 140],
          [x + 3, peak + 18],
          [x + 14, peak + 18],
          [x + 22, peak],
          [x + 54, peak],
          [x + 69, peak + 40],
          [x + 95, 140],
        ],
        '#70494a'
      );
    } else if (biome === 'magma') {
      rect(x, peak + 17, 62, 80, '#493443');
      rect(x + 7, peak - 8, 10, 68, '#382b3a');
      rect(x + 23, peak + 2, 9, 57, '#382b3a');
      for (let j = 0; j < 4; j++) rect(x + 8 + j * 13, peak + 32, 6, 5, '#ed9353');
    } else if (biome === 'crimson') {
      rect(x, 85, 80, 54, '#603744');
      rect(x + 11, peak, 21, 73, '#562e3d');
      for (let j = 0; j < 3; j++) rect(x + 10 + j * 9, peak - 4, 6, 8, '#562e3d');
      poly(
        [
          [x + 21, peak],
          [x + 21, peak - 21],
          [x + 42, peak - 17],
          [x + 21, peak - 10],
        ],
        '#d36566'
      );
    } else {
      for (let j = 0; j < 3; j++) {
        const px = x + j * 27;
        rect(px, peak + 27, 4, 72, '#245555');
        disc(px + 2, peak + 27, 13 + j * 2, '#326967');
      }
    }
  }
  rect(0, FLOOR, W, H - FLOOR, biome === 'toxic' ? '#31584d' : '#302b36');
  if (biome === 'toxic') {
    const water = ctx.createLinearGradient(0, 57, 0, H);
    water.addColorStop(0, '#386c70');
    water.addColorStop(1, '#123849');
    ctx.fillStyle = water;
    ctx.fillRect(0, 58, W, H - 58);
    rect(0, 57, W, 2, '#97c6ad');
    for (let i = 0; i < 22; i++) {
      const x = (((i * 79 - distance * 0.72) % W) + W) % W;
      disc(x, 76 + ((i * 19) % 118), 1 + (i % 2), '#619c99');
    }
  } else {
    rect(0, FLOOR, W, 5, biome === 'magma' ? '#ff793a' : race.color);
    for (let x = -((distance * SCALE) % 24); x < W; x += 24)
      rect(x, FLOOR + 7, 10, 5, biome === 'canyon' ? '#9d765a' : '#60505a');
  }
  if (biome === 'canyon') {
    for (const y of [120, FLOOR]) {
      rect(0, y + 2, W, 7, '#4d3634');
      for (let x = -((distance * SCALE) % 25); x < W; x += 25) rect(x, y + 4, 5, 12, '#94664e');
      rect(0, y, W, 3, '#e5c594');
    }
    for (const [m, oreTrack] of SWITCHES) {
      const x = RIDER + (m - distance) * SCALE;
      if (x < -25 || x > W + 25) continue;
      for (const track of [0, 1]) {
        const y = track === 0 ? 120 : FLOOR;
        if (track === oreTrack) {
          for (const dx of [-7, 1, 7]) poly([[x+dx-5,y-9],[x+dx-2,y-20],[x+dx+4,y-22],[x+dx+5,y-10]], '#ffd566');
          rect(x-13,y-11,26,8,'#b9793d');
          rect(x-14,y-13,28,3,'#fff0b5');
        } else {
          poly([[x-17,y],[x-13,y-14],[x-4,y-21],[x+8,y-18],[x+16,y-4],[x+16,y]],'#6d4847');
          poly([[x-13,y-14],[x-4,y-21],[x+8,y-18],[x+1,y-12]],'#d59078');
          rect(x-12,y-6,24,4,'#ff8068');
        }
      }
    }
  }
  for (const [i, m] of RACE_MARKS.entries()) {
    const x = RIDER + (m - distance) * SCALE;
    if (x < -40 || x > W + 40) continue;
    if (biome === 'magma') {
      const ventHalfWidth = VENT_HALF_METERS * SCALE;
      rect(x - ventHalfWidth, FLOOR - 3, 2 * ventHalfWidth, 7, '#87f4ee');
      for (let j = 0; j < 3; j++) {
        const lift = (elapsed * 28 + j * 8) % 22;
        rect(x - 10 + j * 8, FLOOR - 6 - lift, 4, 6, '#a6e9ef');
      }
    } else if (biome === 'toxic') {
      const y = waterY(bubbleHeight(i));
      disc(x, y, 10, '#92f7ee');
      disc(x, y, 7, '#2b7b91');
      disc(x - 2, y - 3, 2, '#e4fffc');
      const my = waterY(mineHeight(i));
      for (let j = 0; j < 8; j++) {
        const a = (j * Math.PI) / 4;
        disc(x + Math.cos(a) * 9, my + Math.sin(a) * 9, 3, '#e285a9');
      }
      disc(x, my, 8, '#9d456f');
      disc(x - 1, my, 3, '#ffb79a');
    }
  }
  const finishX = RIDER + (COURSE_METERS - distance) * SCALE;
  if (finishX < W) {
    for (let j = 0; j < 12; j++)
      for (let k = 0; k < 2; k++)
        rect(finishX + k * 6, 72 + j * 8, 6, 8, (j + k) % 2 ? '#1b2230' : '#faf4e8');
  }
  ctx.save();
  const riderY = biome === 'toxic' ? waterY(run.depth) : biome === 'canyon' ? 120 + (FLOOR - 120) * run.railPosition : FLOOR;
  ctx.translate(RIDER, riderY);
  if (trail) {
    ctx.save();
    ctx.translate(-12, biome === 'toxic' ? 0 : -6);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(trail, -11, 0, 22, 58);
    ctx.restore();
  }
  const wheel = (x: number, y: number) => {
    disc(x, y, 5, '#1a2230');
    disc(x, y, 2, '#b7c4c9');
  };
  if (biome === 'canyon') {
    wheel(-11, -4);
    wheel(11, -4);
    poly(
      [
        [-21, -22],
        [20, -22],
        [15, -7],
        [-14, -7],
      ],
      '#bc763c'
    );
    rect(-21, -24, 42, 5, '#edc37b');
    rect(-5, -32, 10, 9, '#e2c1a1');
    rect(-8, -35, 16, 5, '#233546');
    rect(-4, -34, 6, 3, '#fff3a5');
  } else if (biome === 'magma') {
    if (run.held && !run.stall)
      poly(
        [
          [-20, -9],
          [-30 - 5 * Math.sin(elapsed * 34), -15],
          [-20, -17],
        ],
        '#ffbf67'
      );
    wheel(-13, -4);
    wheel(16, -4);
    poly(
      [
        [-22, -18],
        [1, -19],
        [9, -13],
        [23, -10],
        [24, -6],
        [-20, -6],
      ],
      '#fa8446'
    );
    poly(
      [
        [-10, -20],
        [-2, -29],
        [6, -18],
      ],
      '#a9eaf1'
    );
    rect(-20, -19, 6, -7, '#4d4b63');
  } else if (biome === 'toxic') {
    poly(
      [
        [-22, -3],
        [-30, -13],
        [-30, 10],
        [-20, 6],
      ],
      '#e39e48'
    );
    disc(0, 0, 13, '#f9c560');
    rect(-18, -9, 22, 18, '#df9d46');
    disc(7, -2, 6, '#163d56');
    disc(7, -3, 3, '#8ee5ed');
    rect(-4, -19, 5, 9, '#f3d28c');
  } else {
    const stride = Math.sin(elapsed * 13) * 6;
    for (const s of [-1, 1])
      poly(
        [
          [s * 10, -15],
          [s * 10 + 4, -15],
          [s * (10 + stride), -2],
          [s * (10 + stride) - 4, -2],
        ],
        '#d2a36f'
      );
    poly(
      [
        [-19, -23],
        [8, -22],
        [17, -33],
        [24, -29],
        [19, -21],
        [13, -18],
        [9, -10],
        [-14, -12],
      ],
      '#daa571'
    );
    poly(
      [
        [-16, -22],
        [-26, -26],
        [-23, -13],
      ],
      '#63373e'
    );
    rect(-6, -33, 10, 15, '#ce4f5b');
    disc(0, -36, 5, '#f1cb89');
  }
  ctx.restore();
  if (biome === 'crimson' || biome === 'magma') {
    const x = 42,
      y = 190,
      w = W - 2 * x;
    rect(x, y, w, 11, '#142433');
    if (biome === 'crimson') {
      rect(x + w * 0.54, y, w * 0.32, 11, '#d9ab59');
      rect(x + w * run.rhythm - 2, y - 4, 4, 19, '#fff9ed');
    } else {
      rect(x, y, w * Math.min(1, run.heat), 11, run.heat > 0.8 ? '#ff645d' : '#ffbd65');
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fff0db';
      ctx.font = 'bold 13px system-ui';
      ctx.fillText('HEAT ' + Math.round(run.heat * 100) + '%', x, y - 3);
    }
  }
  if (run.feedbackTime > 0) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 14px system-ui';
    const width = ctx.measureText(run.feedback).width + 18;
    rect(W / 2 - width / 2, 12, width, 24, '#142433');
    ctx.fillStyle = '#fff7df';
    ctx.fillText(run.feedback, W / 2, 29);
  }
}
