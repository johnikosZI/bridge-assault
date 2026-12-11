import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false, appType: 'custom', server: { middlewareMode: true, ws: false, watch: null },
});
after(() => server.close());

const { betterDailyBest, endlessDay, getEndlessDifficultyWave } = await server.ssrLoadModule('/src/game/endless.ts');
const { createEndlessChunk } = await server.ssrLoadModule('/src/game/levels.ts');
const { COMMANDER_CATALOG, getPaladinDomeDuration } = await server.ssrLoadModule('/src/game/progression.ts');

test('Paladin’s Aegis Dome scales up to five seconds at max level', () => {
  const paladin = COMMANDER_CATALOG.find(commander => commander.id === 'paladin');
  assert.deepEqual(Array.from({ length: paladin.maxLevel }, (_, i) => getPaladinDomeDuration(i + 1)), [3, 3.5, 4, 4.5, 5]);
  assert.equal(getPaladinDomeDuration(paladin.maxLevel + 1), 5);
  assert.equal(paladin.upgradeStats.find(stat => stat.label === 'Dome duration').value(paladin.maxLevel), '5 s');
});

test('daily runs change date at Pacific midnight in winter and summer', () => {
  assert.equal(endlessDay(new Date('2026-12-12T07:59:59Z')), '2026-12-11');
  assert.equal(endlessDay(new Date('2026-12-12T08:00:00Z')), '2026-12-12');
  assert.equal(endlessDay(new Date('2026-07-12T06:59:59Z')), '2026-07-11');
  assert.equal(endlessDay(new Date('2026-07-12T07:00:00Z')), '2026-07-12');
});

test('a legacy UTC score dated tomorrow does not override today’s Pacific score', () => {
  const day = endlessDay();
  const tomorrow = new Date(Date.parse(day) + 86_400_000).toISOString().slice(0, 10);
  const todayBest = { day, metres: 145 };
  assert.equal(betterDailyBest({ day: tomorrow, metres: 280 }, todayBest), todayBest);
  assert.equal(betterDailyBest(todayBest, { day, metres: 110 }), todayBest);
});

test('Veteran keeps the Wave 22 layout and eases enemy, barrel, and boss health', () => {
  const veteranChunk = wave => createEndlessChunk(wave, 0, 17, getEndlessDifficultyWave(wave, 'veteran'));
  const normal = createEndlessChunk(22, 0, 17);
  const veteran = veteranChunk(22);
  assert.equal(veteran.wave, 22);
  assert.equal(veteran.laneCount, 3);
  assert.equal(veteran.biome, normal.biome);
  assert.deepEqual(veteran.barrels.map(barrel => barrel.lane), normal.barrels.map(barrel => barrel.lane));
  assert.ok(veteran.barrels[0].hp < normal.barrels[0].hp);
  assert.ok(veteran.hordes[0].count < normal.hordes[0].count);
  assert.ok(veteran.knights[0].hp < normal.knights[0].hp);
  assert.ok(veteranChunk(24).knights.find(knight => knight.isBoss).hp < createEndlessChunk(24, 0, 17).knights.find(knight => knight.isBoss).hp);
  assert.ok(veteranChunk(23).knights[0].hp > veteran.knights[0].hp);
  for (const mode of ['classic', 'daily']) assert.equal(getEndlessDifficultyWave(22, mode), 22);
});

test('opening sounds fetch once and a barrel hit plays while its recordings load', async (t) => {
  const requested = [];
  const played = [];
  let releaseRecordings;
  const recordingsAvailable = new Promise(resolve => { releaseRecordings = resolve; });
  const node = () => ({ connect() {}, gain: { value: 0, setTargetAtTime() {} } });
  let context;
  class AudioContext {
    state = 'running';
    sampleRate = 44100;
    currentTime = 0;
    destination = node();
    constructor() { context = this; }
    createDynamicsCompressor() {
      return { ...node(), threshold: {}, knee: {}, ratio: {}, attack: {}, release: {} };
    }
    createGain() { return node(); }
    createBuffer(channels, size) {
      return { duration: size / this.sampleRate, getChannelData: () => new Float32Array(size) };
    }
    createBufferSource() {
      return { ...node(), playbackRate: {}, start() { played.push(this.buffer); } };
    }
    async decodeAudioData(bytes) {
      return { duration: 0.1, sample: new TextDecoder().decode(bytes) };
    }
  }
  const window = Object.assign(new EventTarget(), { AudioContext, setTimeout, clearTimeout });
  const document = Object.assign(new EventTarget(), { hidden: false });
  Object.assign(globalThis, { window, document });
  t.after(async () => {
    releaseRecordings();
    await new Promise(resolve => setImmediate(resolve));
    delete globalThis.window;
    delete globalThis.document;
  });
  t.mock.method(globalThis, 'fetch', async path => {
    const key = String(path).split('/').pop().split('.')[0];
    requested.push(key);
    if (key.startsWith('barrel_')) await recordingsAvailable;
    return { ok: true, arrayBuffer: async () => new TextEncoder().encode(key).buffer };
  });

  const { sound } = await server.ssrLoadModule('/src/game/audio.ts');
  sound.initialize({ muted: false, musicMuted: true, sfxVolume: 1 });
  assert.equal(context, undefined);
  assert.ok(requested.includes('barrel_1') && requested.includes('shot_1'));
  const ready = sound.prepareRun();
  assert.ok(ready);
  const beforeHit = played.length;
  sound.playBarrelHit();
  assert.equal(played.length, beforeHit + 1);
  assert.equal(played.at(-1)?.duration, 0.09);

  releaseRecordings();
  await ready;
  context.currentTime = 1;
  sound.playBarrelHit();
  assert.equal(played.at(-1)?.sample, 'barrel_2');
  assert.equal(requested.filter(key => key === 'barrel_1').length, 1);
  assert.equal(requested.filter(key => key === 'shot_1').length, 1);
  assert.equal(sound.prepareRun(), undefined);
});

test('all bridge spans fit in one opaque draw and keep the lane clear', async () => {
  const { buildSpan, SPAN_LENGTH } = await server.ssrLoadModule('/src/game/art/spans.ts');
  for (const biome of ['canyon', 'magma', 'frost', 'toxic', 'crimson']) {
    for (const edge of [4.5, 6.3]) {
      const span = buildSpan(biome, edge, 2, SPAN_LENGTH, false);
      assert.equal(span.children.length, 1);
      const [mesh] = span.children;
      assert.equal(mesh.material.transparent, false);
      const { position, color } = mesh.geometry.attributes;
      assert.equal(position.count, color.count);
      assert.ok(position.count / 3 < 6000, biome);
      for (let i = 0; i < position.count; i++) {
        assert.ok(Math.abs(position.getX(i)) >= edge - 0.27, biome);
      }
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
});

test('sculpted guards have separate joints and a common flash material', async () => {
  const { sculptGuard } = await server.ssrLoadModule('/src/game/art/guard.ts');
  const palette = { main: 0xaa0000, dark: 0x330000, trim: 0xffee00, visor: 0xffffff, emissive: 0, emissiveIntensity: 0 };
  for (const kind of ['knight', 'charger', 'shieldbearer']) {
    const guard = sculptGuard(kind, palette);
    assert.equal(!!guard.towerShield, kind === 'shieldbearer');
    assert.equal(guard.rightArm.parent, guard.torso);
    assert.equal(guard.leftLeg.parent, guard.body);
    assert.notEqual(guard.rightArm, guard.leftArm);
    assert.equal(guard.rightArm.children[0].material, guard.flashMaterials[0]);
    guard.body.traverse(mesh => {
      if (!mesh.isMesh) return;
      const { position, normal, color } = mesh.geometry.attributes;
      assert.equal(position.count, color.count);
      assert.ok(normal.array.every(Number.isFinite));
      mesh.geometry.dispose();
      mesh.material.dispose();
    });
  }
});
