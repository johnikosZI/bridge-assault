import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { categories, englishRules } from '../aigaio/language.js';

test('Aigaio offers English instructions and category labels while retaining Greek-only puzzles', async () => {
  const puzzles = JSON.parse(await readFile(new URL('../aigaio/puzzles.json', import.meta.url), 'utf8'));
  assert.deepEqual(Object.keys(categories).sort(), Object.keys(puzzles).sort());
  for (const label of Object.values(categories)) assert.match(label, /^[a-z ]+$/i);
  for (const phrase of Object.values(puzzles).flat()) assert.match(phrase, /^[\p{Script=Greek} ]+$/u);
  assert.match(englishRules, /All answers are in Greek/);
});

test('Aigaio requests iPhone playback on touch release, after interruptions and on reopen', async (t) => {
  const { createServer } = await import('vite');
  const server = await createServer({
    configFile: false, appType: 'custom', server: { middlewareMode: true, ws: false, watch: null },
  });
  t.after(() => server.close());
  const { createAudio } = await server.ssrLoadModule('/aigaio/audio.js');
  const device = { userAgent: 'iPhone', audioSession: { type: 'auto' } };
  const doc = new EventTarget();
  const win = new EventTarget();
  for (const [name, value] of Object.entries({ navigator: device, document: doc, window: win })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => original ? Object.defineProperty(globalThis, name, original) : delete globalThis[name]);
  }
  let ctx, primers = 0, contexts = 0;
  win.webkitAudioContext = class {
    constructor() {
      assert.equal(device.audioSession.type, 'playback');
      contexts++;
      ctx = this;
    }
    state = 'suspended';
    sampleRate = 48000;
    createGain() { return { connect() { return this; }, gain: { setTargetAtTime() {} } }; }
    createBuffer() { return {}; }
    createBufferSource() { return { connect() {}, start() { primers++; } }; }
    async resume() { this.state = 'running'; }
    async suspend() { this.state = 'suspended'; }
  };
  const prefs = { sound: false, music: 0, effects: 0 };
  const audio = createAudio(prefs);
  doc.dispatchEvent(new Event('pointerup'));
  assert.equal(contexts, 0);
  prefs.sound = true;
  doc.dispatchEvent(new Event('pointerup'));
  assert.equal(ctx.state, 'running');
  assert.equal(primers, 1);
  device.audioSession.type = 'ambient';
  ctx.state = 'interrupted';
  ctx.onstatechange();
  assert.equal(device.audioSession.type, 'playback');
  assert.equal(ctx.state, 'running');
  win.dispatchEvent(new Event('pagehide'));
  assert.equal(ctx.state, 'suspended');
  win.dispatchEvent(new Event('pageshow'));
  assert.equal(ctx.state, 'running');
  assert.equal(contexts, 1);
  ctx.state = 'closed';
  doc.dispatchEvent(new Event('touchend'));
  assert.equal(contexts, 2);
  prefs.sound = false;
  audio.sync();
  device.audioSession.type = 'auto';
  doc.dispatchEvent(new Event('click'));
  assert.equal(device.audioSession.type, 'auto');
});
