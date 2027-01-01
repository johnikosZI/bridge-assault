import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false, appType: 'custom', server: { middlewareMode: true, ws: false, watch: null },
});
after(() => server.close());
const { ResolutionGovernor } = await server.ssrLoadModule('/src/game/governor.ts');
const { FramePacer } = await server.ssrLoadModule('/src/game/pacing.ts');

const STEPS = [1.35, 1.15, 1, 0.88];
globalThis.devicePixelRatio = 3;

function rig() {
  const canvas = { ratio: STEPS[0], changes: 0, getPixelRatio() { return this.ratio; }, setPixelRatio(r) { this.ratio = r; this.changes++; } };
  const governor = new ResolutionGovernor(STEPS, true);
  // `frame` maps the current pixel ratio to a frame time in seconds
  const play = (seconds, frame, busy = 0, display) => {
    for (let t = 0; t < seconds;) {
      const dt = frame(canvas.ratio);
      governor.sample(dt, canvas, null, busy, display);
      t += dt;
    }
  };
  return { canvas, governor, play };
}

test('resolution recovers at a run start after a temporary slowdown', () => {
  const { canvas, governor, play } = rig();
  let uneven = 0;
  play(3, () => (uneven++ % 2 ? 1 / 60 : 1 / 30));
  assert.ok(canvas.ratio < 1.35);
  for (let run = 0; run < 4; run++) {
    play(60, () => 1 / 60);
    governor.reset(canvas);
  }
  assert.equal(canvas.ratio, 1.35);
});

test('a device that cannot hold the top step retries it ever more rarely', () => {
  const { canvas, governor, play } = rig();
  let frame = 0;
  const gpu = ratio => (ratio > 1.2 && frame++ % 2 ? 1 / 30 : 1 / 60);
  for (let run = 0; run < 40; run++) {
    governor.reset(canvas);
    play(90, gpu);
    assert.equal(canvas.ratio, 1.15);
  }
  // An hour of play: one first drop, then a climb and a drop per retry
  const retries = (canvas.changes - 1) / 2;
  assert.ok(retries >= 1 && retries <= 5, String(retries));
});

test('a 30 fps cap that starts mid-run ends at full resolution and stays there', () => {
  const { canvas, play } = rig();
  play(5, () => 1 / 60);
  play(15, () => 1 / 30);
  assert.equal(canvas.ratio, 1.35);
  const { changes } = canvas;
  play(120, () => 1 / 30);
  assert.equal(canvas.changes, changes);
});

test('a cap already measured on idle frames never touches the resolution', () => {
  const { canvas, play } = rig();
  play(60, () => 1 / 30, 0, 1 / 30);
  assert.equal(canvas.changes, 0);
});

test('a slow GPU steps down, even when display sync hides the first step', () => {
  const uneven = rig();
  let frame = 0;
  uneven.play(10, ratio => (ratio > 1.1 && frame++ % 2 ? 1 / 30 : 1 / 60));
  assert.equal(uneven.canvas.ratio, 1);
  const synced = rig();
  synced.play(10, ratio => (ratio > 0.9 ? 1 / 30 : 1 / 60));
  assert.equal(synced.canvas.ratio, 0.88);
});

test('isolated script hitches do not lower the resolution', () => {
  const { canvas, governor } = rig();
  let previous = 0;
  for (let i = 0; i < 1200; i++) {
    const busy = i % 12 === 0 ? 0.03 : 0.005;
    governor.sample(previous > 0.02 ? 2 / 60 : 1 / 60, canvas, null, busy);
    previous = busy;
  }
  assert.equal(canvas.changes, 0);
});

test('pacing draws whole numbers of refreshes and never holds back 60 Hz', () => {
  for (const [hz, every] of [[30, 1], [60, 1], [90, 1], [120, 2], [144, 2], [165, 2], [240, 4]]) {
    const pacer = new FramePacer();
    let now = 1000, last = now;
    for (let i = 0; i < 60; i++) pacer.due(now += 1000 / hz, last);
    const gaps = new Set();
    last = now;
    for (let i = 0, drawn = 0; i < 600; i++) {
      now += 1000 / hz;
      if (!pacer.due(now, last)) continue;
      if (drawn++) gaps.add(Math.round((now - last) * hz / 1000));
      last = now;
      pacer.drew();
    }
    assert.equal(pacer.every, every, hz + ' Hz');
    assert.deepEqual([...gaps], [every], hz + ' Hz');
  }
});

test('a computer can drop below its own screen resolution, without steps that change nothing', async () => {
  const { desktopPixelRatios } = await server.ssrLoadModule('/src/game/perf.ts');
  assert.deepEqual(desktopPixelRatios(1), [1, 0.8, 0.65]);
  assert.deepEqual(desktopPixelRatios(1.5), [1.5, 1.25, 1, 0.8, 0.65]);
  assert.equal(desktopPixelRatios(3)[0], 2);
});
