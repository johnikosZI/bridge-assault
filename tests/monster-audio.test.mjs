import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import { soundtrack } from '../monster-jam/music.js';

function mixer(t) {
  const requests = [], starts = [];
  const ctx = {
    currentTime: 0,
    createGain: () => ({ gain: {}, connect() {} }),
    createBufferSource: () => ({
      connect() {},
      start(time, offset) { starts.push({ node: this, offset }); },
      stop() { this.stopped = true; },
      disconnect() {},
    }),
    decodeAudioData: async (audio) => audio,
  };
  t.mock.method(globalThis, 'fetch', async (url, { signal }) => {
    const { promise, resolve } = Promise.withResolvers();
    requests.push({ file: url.pathname.split('/').at(-1), signal, resolve });
    return { ok: true, arrayBuffer: () => promise };
  });
  return { ctx, requests, starts, ...soundtrack(ctx, {}) };
}

test('music waits for play, resumes in time and does not stack after repeated taps', async (t) => {
  const { ctx, requests, starts, update } = mixer(t);
  update(0, true);
  update(0, true);
  update(0, false);
  requests[0].resolve({ duration: 38.4 });
  await setImmediate();
  assert.equal(starts.length, 0);
  update(0, true);
  update(0, true);
  assert.equal(starts.length, 1);
  assert.ok(starts[0].node.loop);
  ctx.currentTime = 40;
  update(0, false);
  assert.ok(starts[0].node.stopped);
  ctx.currentTime = 90;
  update(0, true);
  assert.equal(requests.length, 1);
  assert.ok(Math.abs(starts[1].offset - 1.6) < 0.001);
});

test('late decodes cannot replace another course or restart music back at home', async (t) => {
  const { requests, starts, update } = mixer(t);
  for (let i = 0; i < 4; i++) update(i, true);
  assert.deepEqual(requests.map(r => r.file), [
    'midnight-motor.mp3', 'candy-carnival.mp3', 'black-lagoon.mp3', 'orbital-ooze.mp3',
  ]);
  assert.ok(requests.slice(0, 3).every(r => r.signal.aborted));
  for (const request of requests.toReversed()) request.resolve({ duration: 40.05, file: request.file });
  await setImmediate();
  assert.equal(starts.length, 1);
  const { node } = starts[0];
  assert.equal(node.buffer.file, 'orbital-ooze.mp3');
  assert.equal(node.loopEnd - node.loopStart, 40);
  update(0, true);
  assert.ok(node.stopped);
  update(null, false);
  requests.at(-1).resolve({ duration: 38.4 });
  await setImmediate();
  assert.equal(starts.length, 1);
});
