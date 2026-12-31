import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, test } from 'node:test';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false, appType: 'custom', server: { middlewareMode: true, ws: false, watch: null },
});
after(() => server.close());

const { betterDailyBest, endlessDay, getEndlessDifficultyWave } = await server.ssrLoadModule('/src/game/endless.ts');
const { createEndlessChunk, TUTORIAL_STAGE } = await server.ssrLoadModule('/src/game/levels.ts');
const { COMMANDER_CATALOG, getPaladinDomeDuration } = await server.ssrLoadModule('/src/game/progression.ts');

const { ForestRun } = await server.ssrLoadModule('/src/proto/forestRun.ts');

test('each Forest layout balances the lanes and a crown absorbs exactly one boulder', () => {
  const course = new ForestRun();
  for (let layout = 0; layout < 8; layout++) {
    let bit = 0;
    course.reset(() => (layout >> bit++) & 1);
    const lanes = { crown: 0, rock: 0 };
    const events = [];
    while (course.next) {
      const { at, x, kind } = course.next;
      lanes[kind] += Math.sign(x);
      assert.equal(course.contact(at - 0.01, x), undefined);
      events.push(course.contact(at, x));
      assert.equal(course.contact(at, x), undefined);
    }
    assert.deepEqual(lanes, { crown: 0, rock: 0 });
    assert.deepEqual(events.slice(0, 3), ['crown', 'smash', 'hit']);
    assert.deepEqual([course.crowns, course.smashes, course.hits], [4, 4, 4]);
  }
});

test('a Forest dodge preserves the charge and a restart clears it', () => {
  const course = new ForestRun();
  course.reset();
  const crown = course.next;
  assert.equal(course.contact(crown.at, crown.x), 'crown');
  const rock = course.next;
  assert.equal(course.contact(rock.at, -rock.x), undefined);
  assert.equal(course.charged, true);
  course.reset();
  assert.equal(course.charged, false);
  assert.equal(course.crowns, 0);
  assert.equal(course.contact(course.next.at, -course.next.x), undefined);
  assert.equal(course.contact(course.next.at, course.next.x), 'hit');
});

test('Boot Camp offers both run boosts during the upgrade lesson and a fixed Titan gate after the turret', () => {
  const { tutorial, gates, turrets } = TUTORIAL_STAGE;
  const lesson = tutorial.find(l => l.focus.includes('upgrade'));
  const pair = gates.filter(g => g.z > lesson.from && g.z < lesson.to);
  assert.deepEqual(pair.map(g => [g.lane, g.op]), [['left', 'firerate'], ['right', 'damage']]);
  assert.equal(pair[0].z, pair[1].z);
  assert.ok(pair[0].z - lesson.from >= TUTORIAL_STAGE.scrollSpeed * 3);
  assert.ok(lesson.to - pair[0].z >= TUTORIAL_STAGE.scrollSpeed * 3);
  const titan = gates.find(g => g.op === 'mystery');
  assert.equal(titan.mystery, 'titan');
  assert.ok(titan.z > turrets[0].z && titan.z < tutorial.at(-1).from);
});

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

test('combat audio starts before all recordings load and reuses decoded sounds', async (t) => {
  const requested = [];
  const played = [];
  let releaseRecordings;
  const recordingsAvailable = new Promise(resolve => { releaseRecordings = resolve; });
  const node = () => ({ connect() {}, gain: { value: 0, setTargetAtTime() {}, setValueAtTime() {} } });
  let context;
  class AudioContext {
    state = 'running';
    sampleRate = 44100;
    currentTime = 0;
    destination = node();
    constructor() { context = this; }
    async suspend() { await Promise.resolve(); this.state = 'suspended'; }
    async resume() { await Promise.resolve(); this.state = 'running'; }
    createDynamicsCompressor() {
      return { ...node(), threshold: {}, knee: {}, ratio: {}, attack: {}, release: {} };
    }
    createGain() { return node(); }
    createBuffer(channels, size) {
      return { duration: size / this.sampleRate, getChannelData: () => new Float32Array(size) };
    }
    createBufferSource() {
      return { ...node(), playbackRate: {}, start() { played.push(this.buffer); }, stop() {} };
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
  await new Promise(resolve => setImmediate(resolve));

  await t.test('surface hits alternate and repeated hits in the same volley share a voice', () => {
    const start = played.length;
    for (const action of ['stoneChip', 'stoneChip', 'mechStep', 'bodyImpact', 'shieldHit']) {
      sound.playAction(action);
    }
    context.currentTime += 0.15;
    sound.playAction('stoneChip');
    assert.deepEqual(played.slice(start).map(buffer => buffer.sample),
      ['stone_1', 'mech_step', 'body_hit', 'shield_block', 'stone_2']);
  });

  await t.test('sustained fire and helicopter use one source each through speed changes', () => {
    const start = played.length;
    sound.setCombatLoops(true, true);
    sound.setRunSpeed(1.3);
    sound.setCombatLoops(true, true);
    sound.playShot('minigun');
    assert.deepEqual(played.slice(start).map(buffer => buffer.sample), ['rotor', 'minigun']);
    sound.setCombatLoops(false, false);
    sound.setRunSpeed(1);
  });

  await t.test('unmuting while a WebKit suspend is pending queues a resume', async () => {
    sound.setMuted(true);
    sound.setBackgrounded(true);
    sound.setBackgrounded(false);
    sound.setMuted(false);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(context.state, 'running');
  });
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

test('regiment ranks use the full count, even past the visible cap and after losses', async () => {
  const { Regiment, regimentRank } = await server.ssrLoadModule('/src/game/art/regiment.ts');
  const { InstancedMesh, Matrix4 } = await import('three');
  const bodies = new InstancedMesh(undefined, undefined, 64);
  const regiment = new Regiment(bodies);
  for (const [count, rank] of [[24, 0], [25, 1], [50, 2], [100, 3], [200, 4], [199, 3], [49, 1], [0, 0]]) {
    bodies.count = Math.min(count, 64);
    for (let i = 0; i < bodies.count; i++) bodies.setMatrixAt(i, new Matrix4().makeTranslation(i % 8, 0, -(i >> 3)));
    regiment.update(count, 0.5);
    assert.equal(regimentRank(count), rank);
    const active = regiment.root.children.filter(mesh => mesh.visible);
    assert.equal(active.length, rank);
    for (const mesh of active.filter(mesh => mesh.isInstancedMesh)) {
      assert.equal(mesh.instanceMatrix, bodies.instanceMatrix);
      assert.equal(mesh.count, bodies.count);
    }
  }
});

test('both armor plates detach once and stay gone across boss phases', async () => {
  const { Group } = await import('three');
  const { Legend } = await server.ssrLoadModule('/src/game/art/legend.ts');
  for (const biome of ['canyon', 'magma', 'frost', 'toxic', 'crimson']) {
    for (const recruit of [true, false]) {
      const torso = new Group();
      const legend = new Legend(torso, biome, recruit);
      const parts = torso.children[0].children;
      const [left, right, core] = parts.slice(-3);
      assert.deepEqual([left.visible, right.visible, core.visible], [true, true, false]);
      for (const hp of [2 / 3, 1 / 3, 0.1]) {
        for (let frame = 0; frame < 65; frame++) legend.update(1 / 60, hp, frame / 60);
        assert.deepEqual([left.visible, right.visible, core.visible], [false, hp > 1 / 3, true]);
      }
    }
  }
});

test('damaged spans restore every vertex on recycle and effects stay within their pools', async () => {
  const { buildSpan, SPAN_LENGTH } = await server.ssrLoadModule('/src/game/art/spans.ts');
  const { Battlefield } = await server.ssrLoadModule('/src/game/art/battlefield.ts');
  const field = new Battlefield();
  for (const biome of ['canyon', 'magma', 'frost', 'toxic', 'crimson']) {
    const span = buildSpan(biome, 4.5, 1, SPAN_LENGTH, false);
    span.position.z = -23;
    const positions = span.children[0].geometry.attributes.position.array;
    const original = positions.slice();
    for (let i = 0; i < 24; i++) field.strike([span], 4.5, 0, -25, true);
    for (let i = 0; i < 125; i++) {
      field.update(1 / 60, 0, biome, [span]);
      for (const mesh of field.root.children) assert.ok(mesh.count <= mesh.instanceMatrix.count);
    }
    assert.ok(positions.every(Number.isFinite));
    assert.ok(positions.some((v, i) => v !== original[i]));
    assert.equal(span.children.length, 1);
    span.reset();
    field.reset();
    assert.deepEqual(positions, original);
    assert.ok(field.root.children.every(mesh => mesh.count === 0));
  }
});

test('the keep opens before the march passes its threshold at different frame rates', async () => {
  const { Group } = await import('three');
  const { Triumph } = await server.ssrLoadModule('/src/game/art/triumph.ts');
  for (const fps of [25, 60, 120]) {
    const castle = new Group();
    castle.position.z = -36;
    const shot = new Triumph(castle, 4.5, 3.5, 5.52);
    assert.ok((4.5 - 1.9) * castle.scale.x >= 3.5);
    assert.ok(4.85 * castle.scale.y >= 5.52);
    let travel = 0;
    for (let i = 0; i < fps * 3; i++) {
      travel += shot.advance(1 / fps);
      if (shot.squadZ - 3.45 <= castle.position.z) {
        assert.ok(castle.children[0].rotation.y > 1.5);
        assert.ok(castle.children[1].rotation.y < -1.5);
      }
    }
    assert.ok(shot.done);
    assert.ok(Math.abs(travel - 26) < 1e-6);
    assert.equal(shot.march, 1);
    assert.ok(shot.squadZ + 3.2 < castle.position.z);
    assert.ok(castle.children.slice(2).every(flag => flag.visible));
  }
});

test('paired leg poses match the original hip transforms at every scale and stride direction', async () => {
  const { InstancedMesh, Matrix4, Object3D } = await import('three');
  const { poseLegs, SOLDIER_LEG_X } = await server.ssrLoadModule('/src/game/soldiers.ts');
  const legs = new InstancedMesh(undefined, undefined, 6);
  const joint = new Object3D();
  const actual = new Matrix4();
  for (const scale of [1, 1.06, 1.6]) {
    for (const swing of [-0.78, 0, 0.72]) {
      poseLegs(legs, 1, 1.2, 0.65, -2.7, swing, scale);
      for (const side of [-1, 1]) {
        joint.position.set(1.2 + side * SOLDIER_LEG_X * scale, 0.65, -2.7);
        joint.rotation.set(-side * swing, 0, 0);
        joint.scale.setScalar(scale);
        joint.updateMatrix();
        legs.getMatrixAt(side === -1 ? 2 : 3, actual);
        assert.ok(actual.elements.every((v, i) => Math.abs(v - joint.matrix.elements[i]) < 1e-6));
      }
    }
  }
  legs.getMatrixAt(4, actual);
  assert.ok(actual.equals(new Matrix4()));
});

test('distant raiders retain their silhouette with a smaller shared mesh', async () => {
  const { getDistantRaider, getRaiderGeometry } = await server.ssrLoadModule('/src/game/soldiers.ts');
  const proxy = getDistantRaider();
  const { body, leg } = getRaiderGeometry();
  assert.equal(getDistantRaider(), proxy);
  assert.ok(proxy.userData.shared);
  assert.ok(proxy.index.count < (body.index.count + leg.index.count * 2) / 3);
  for (const geo of [proxy, body, leg]) geo.computeBoundingBox();
  assert.ok(Math.abs(proxy.boundingBox.min.y - leg.boundingBox.min.y) < 0.04);
  assert.ok(Math.abs(proxy.boundingBox.max.y - body.boundingBox.max.y) < 0.06);
});

test('Fever flybys stay on the opposite flank and pickup shards expire and reuse the same buffer', async () => {
  const { Phoenix, GateShards } = await server.ssrLoadModule('/src/game/art/phoenix.ts');
  const phoenix = new Phoenix();
  const shards = new GateShards();
  const buffer = shards.mesh.instanceMatrix;
  for (const side of [-1, 1]) {
    phoenix.launch(side * 1.5);
    shards.open(side * 1.5, 4, side > 0);
    assert.equal(shards.mesh.instanceMatrix, buffer);
    for (let i = 0; i < 180; i++) {
      phoenix.update(1 / 60, 4.5);
      shards.update(1 / 60);
      if (phoenix.root.visible) assert.ok(phoenix.root.position.x * side < 0);
      if (shards.mesh.visible) assert.ok(buffer.array.every(Number.isFinite));
      if (i === 20) assert.ok(shards.mesh.visible && phoenix.root.visible);
      if (i === 45) assert.ok(!shards.mesh.visible && phoenix.root.visible);
    }
    assert.equal(phoenix.root.visible, false);
  }
});

test('each crown route offers three distinct choices on the existing campaign bridge', async () => {
  const { STAGES, TUTORIAL_STAGE, createEndlessBaseStage } = await server.ssrLoadModule('/src/game/levels.ts');
  const { crownRoute, crownGold } = await server.ssrLoadModule('/src/game/campaign.ts');
  for (const stage of [TUTORIAL_STAGE, STAGES[0], createEndlessBaseStage()]) assert.equal(crownRoute(stage).size, 0);
  for (const stage of STAGES.slice(1)) {
    const gates = [...crownRoute(stage)];
    assert.equal(gates.length, 3);
    assert.ok(new Set(gates.map(g => g.lane)).size > 1, 'All crowns share a lane in ' + stage.id);
    assert.equal(new Set(gates.map(g => g.z)).size, 3);
    assert.deepEqual([...crownRoute(stage)], gates);
    for (const gate of gates) {
      assert.ok(stage.gates.includes(gate) && !gate.compact);
      assert.ok(gate.shootable || gate.value > 0);
      assert.ok(stage.gates.some(g => g !== gate && g.z === gate.z && !g.compact));
    }
  }
  assert.deepEqual([0, 1, 2, 3].map(crownGold), [0, 15, 30, 100]);
});

test('keeps remember independent bests and only send veterans to the next campaign stage', async () => {
  const { recordKeep, veteranGuard } = await server.ssrLoadModule('/src/game/campaign.ts');
  const save = { stageStars: { 1: 1 } };
  assert.equal(veteranGuard(save, 2), 1);
  assert.equal(veteranGuard(save, 5), 0);
  for (const [count, veterans] of [[1, 1], [24, 1], [25, 2], [49, 2], [50, 3], [210, 3]]) {
    recordKeep(save, 4, count, 1);
    assert.equal(veteranGuard(save, 5), veterans);
  }
  recordKeep(save, 4, 8, 3);
  recordKeep(save, 4, 12, 0);
  assert.deepEqual(save.keeps[4], { survivors: 210, crowns: 3 });
  for (const id of [0, 1, 4, 6, 36, 99, 101, 201]) assert.equal(veteranGuard(save, id), 0);
});

test('body transforms match the full animation in close combat, retreat and Titan mode', async () => {
  const { InstancedMesh, Matrix4, Object3D } = await import('three');
  const { poseBody } = await server.ssrLoadModule('/src/game/soldiers.ts');
  const bodies = new InstancedMesh(undefined, undefined, 3);
  const joint = new Object3D();
  const actual = new Matrix4();
  for (const scale of [1, 1.06, 1.6]) {
    for (const [tilt, turn, roll] of [[-.14, .06, 0], [.09, -.06, 0], [.15, -.086, .04], [0, 0, 0]]) {
      poseBody(bodies, 1, 1.2, .65, -2.7, tilt, turn, roll, scale);
      joint.position.set(1.2, .65, -2.7);
      joint.rotation.set(tilt, turn, roll);
      joint.scale.setScalar(scale);
      joint.updateMatrix();
      bodies.getMatrixAt(1, actual);
      assert.ok(actual.elements.every((v, i) => Math.abs(v - joint.matrix.elements[i]) < 1e-6));
    }
  }
  bodies.getMatrixAt(2, actual);
  assert.ok(actual.equals(new Matrix4()));
});

test('pooled actors skip hidden transforms and rejoin at the correct world position', async () => {
  const { Group } = await import('three');
  const { BattleScene } = await server.ssrLoadModule('/src/game/perf.ts');
  const scene = new BattleScene();
  const parent = new Group(), actor = new Group(), hand = new Group();
  scene.add(parent.add(actor.add(hand)));
  parent.position.x = 10;
  actor.position.x = 3;
  hand.position.x = 2;
  actor.visible = false;
  scene.updateMatrixWorld();
  assert.equal(hand.matrixWorld.elements[12], 0);
  actor.visible = true;
  scene.updateMatrixWorld();
  assert.equal(hand.matrixWorld.elements[12], 15);
});

test('diagnostics include every frame of long runs and isolate five-second slowdowns', async () => {
  const { FrameStats } = await server.ssrLoadModule('/src/game/frameStats.ts');
  const stats = new FrameStats();
  for (let i = 0; i < 30000; i++) stats.add(1000 / 60);
  assert.equal(stats.summary().fpsAvg, 60);
  assert.equal(stats.summary().frames, 30000);
  stats.reset();
  assert.equal(stats.summary(), null);
  for (const ms of [10, 40, 20]) for (let i = 0; i < 5000 / ms; i++) stats.add(ms);
  stats.add(2000);
  const summary = stats.summary();
  assert.equal(summary.fpsFirst5, 100);
  assert.equal(summary.fpsWorst5, 25);
  assert.equal(summary.fpsLast5, 50);
  assert.equal(summary.msP95, 40);
});

test('shared digits keep independent health and squad values without canvas uploads', async (t) => {
  const { createHpBarSprite, createBarrelHpSprite, createSquadCounterSprite } =
    await server.ssrLoadModule('/src/game/textures.ts');
  const ctx = { strokeText() {}, fillText() {} };
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  t.after(() => { delete globalThis.document; });
  const enemy = createHpBarSprite(37, 100);
  const barrel = createBarrelHpSprite(132);
  const squad = createSquadCounterSprite();
  const map = enemy.sprite.material.map;
  const version = map.version;
  const uniforms = counter => {
    assert.equal(counter.sprite.material.map, map);
    const shader = { uniforms: {}, fragmentShader: '#include <map_fragment>' };
    counter.sprite.material.onBeforeCompile(shader);
    return shader.uniforms;
  };
  const digits = u => Array.from(u.digits.value.slice(0, u.digitCount.value)).join('');
  const a = uniforms(enemy), b = uniforms(barrel), c = uniforms(squad);
  assert.equal(a.fillRatio.value, .37);
  enemy.update(9.2);
  assert.equal(digits(a), '10');
  enemy.reset(10, 10);
  assert.equal(a.fillRatio.value, 1);
  for (let i = 1000; i > 0; i--) squad.update(i + 20);
  assert.equal(digits(a), '10');
  assert.equal(digits(b), '132');
  assert.equal(digits(c), '21');
  assert.equal(map.version, version);
});

test('Barrel Ramp covers both rails and leaves no raider-sized gaps as the formation grows', async () => {
  const { buildFormationSlots } = await server.ssrLoadModule('/src/game/soldiers.ts');
  const { rampShooters } = await server.ssrLoadModule('/src/proto/rampFormation.ts');
  for (const cap of [36, 54]) {
    const slots = buildFormationSlots(cap, 0.46, 0.44, 1);
    for (let squad = 1; squad <= 84; squad++) {
      const visible = Math.min(squad, cap);
      const { left, right, selected } = rampShooters(slots, visible, 12);
      assert.equal(new Set(selected).size, Math.min(12, visible));
      const offsets = selected.map((i) => slots[i].ox).sort((a, b) => a - b);
      assert.equal(offsets[0], left);
      assert.equal(offsets.at(-1), right);
      // At full left, the most distant spawn is 4.06 from centre.
      const centre = -4.5 + 0.15 + 0.3 - left * 1.15;
      assert.ok(offsets.some((x) => Math.abs(centre + x * 1.15 + 4.06) <= 0.36));
      for (let i = 1; i < offsets.length; i++) {
        assert.ok((offsets[i] - offsets[i - 1]) * 1.15 <= 2 * 0.36, 'squad ' + squad);
      }
    }
  }
});

test('the Compactor commits to its warning, rewards a dodge once and resets both arms', async () => {
  const { Compactor } = await server.ssrLoadModule('/src/proto/compactor.ts');
  const boss = new Compactor();
  const step = (x) => boss.update(1 / 60, x, 0.045, 4);
  const strikes = (x, frames) => Array.from({ length: frames }, () => step(x)).filter((lane) => lane !== undefined);
  const hp = boss.health[0];
  boss.start();
  assert.deepEqual(strikes(-2, 100), []);
  assert.equal(boss.target, 0);
  assert.deepEqual(strikes(2, 140), [0]);
  assert.equal(boss.counterDamage, hp / 5);
  assert.equal(boss.hit(0, hp), true);
  assert.equal(boss.hit(0, hp), false);
  assert.deepEqual(strikes(-2, 135), [1]);
  assert.equal(boss.counterDamage, 0, 'camping on the safe side is not a dodge');
  assert.equal(boss.hit(1, hp), true);
  assert.deepEqual(strikes(2, 100), []);
  assert.ok(boss.finished);
  boss.reset();
  assert.equal(boss.active, false);
  assert.equal(boss.finished, false);
  assert.equal(boss.target, null);
  assert.equal(boss.progress, 0);
  assert.deepEqual(boss.health, [hp, hp]);
});

test('HordeBatch packs multiple hordes into one instanced batch with mobile distant LOD', async () => {
  const { HordeBatch, buildFormationSlots } = await server.ssrLoadModule('/src/game/soldiers.ts');
  const batch = new HordeBatch(true, 160);
  assert.equal(batch.root.children.length, 4);
  const offsetsA = buildFormationSlots(18, 0.5, 0.4, 1.2);
  const offsetsB = buildFormationSlots(12, 0.5, 0.4, 1.2);
  const offsetsFar = buildFormationSlots(15, 0.5, 0.4, 1.2);
  batch.sync([
    { x: -2, z: -12, count: 18, dead: false, drawn: true, appearScale: 1, marching: true, offsets: offsetsA },
    { x: 2, z: -20, count: 10, dead: false, drawn: true, appearScale: 1, marching: true, offsets: offsetsB },
    { x: 0, z: -45, count: 15, dead: false, drawn: true, appearScale: 1, marching: false, offsets: offsetsFar },
    { x: 0, z: -10, count: 12, dead: true, drawn: false, appearScale: 1, marching: false, offsets: offsetsB },
  ], 1.5, -36, 0.045);
  const [nearBodies, nearLegs, nearShadows, distantBodies] = batch.root.children;
  assert.equal(nearBodies.count, 28);
  assert.equal(nearLegs.count, 56);
  assert.equal(nearShadows.count, 28);
  assert.equal(distantBodies.count, 15);
  batch.reset();
  assert.equal(nearBodies.count, 0);
  assert.equal(distantBodies.count, 0);
});

test('CounterBatch draws all active HP bars and squad counter in one instanced mesh and detaches on dispose', async (t) => {
  const { Group } = await import('three');
  const {
    CounterBatch,
    setActiveCounterBatch,
    createHpBarSprite,
    createBarrelHpSprite,
    createSquadCounterSprite,
  } = await server.ssrLoadModule('/src/game/textures.ts');
  const { disposeObject3D } = await server.ssrLoadModule('/src/game/models.ts');
  const ctx = { strokeText() {}, fillText() {} };
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  const batch = new CounterBatch(32);
  setActiveCounterBatch(batch);
  t.after(() => {
    setActiveCounterBatch(null);
    delete globalThis.document;
  });

  const scene = new Group();
  const enemyRoot = new Group();
  enemyRoot.position.set(2, 0, -15);
  const enemy = createHpBarSprite(45, 100);
  enemy.sprite.position.set(0, 4.7, 0);
  enemyRoot.add(enemy.sprite);

  const barrelRoot = new Group();
  barrelRoot.position.set(-2, 0, -22);
  const barrel = createBarrelHpSprite(88);
  barrelRoot.add(barrel.sprite);

  const squadRoot = new Group();
  const squad = createSquadCounterSprite();
  squad.update(75);
  squadRoot.add(squad.sprite);

  scene.add(enemyRoot, barrelRoot, squadRoot);
  batch.sync(scene);
  assert.equal(batch.mesh.count, 3);
  // Squad counter is written last so it always renders above enemy bars
  const meta = batch.mesh.geometry.getAttribute('aMeta').array;
  assert.equal(meta[2 * 4 + 2], -2);

  // Hiding an enemy removes it from the active draw range
  enemyRoot.visible = false;
  batch.sync(scene);
  assert.equal(batch.mesh.count, 2);

  // Disposing detaches the entry permanently
  scene.remove(barrelRoot);
  disposeObject3D(barrelRoot);
  enemyRoot.visible = true;
  batch.sync(scene);
  assert.equal(batch.mesh.count, 2);
});

test('counter digits reach the label unblended, so the last one never repeats its neighbour', async (t) => {
  const { CounterBatch } = await server.ssrLoadModule('/src/game/textures.ts');
  globalThis.document = { createElement: () => ({ getContext: () => ({ strokeText() {}, fillText() {} }) }) };
  t.after(() => { delete globalThis.document; });
  const { vertexShader, fragmentShader } = new CounterBatch(1).mesh.material;
  // Desktop cards blended a digit count of 2 into 1.9999999 and drew 45 as 44 on some frames
  for (const shader of [vertexShader, fragmentShader]) {
    for (const name of ['vMeta', 'vD0', 'vD1', 'vD2']) assert.match(shader, new RegExp(`flat varying vec4 ${name};`));
  }
});

test('shootable add gates refresh digits via shader uniforms without canvas texture re-uploads', async (t) => {
  let drawCalls = 0;
  const ctx = {
    clearRect() {}, fillRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {},
    fill() {}, stroke() {}, save() {}, restore() {}, clip() {}, translate() {}, scale() {},
    createLinearGradient: () => ({ addColorStop() {} }),
    measureText: (s) => ({ width: s.length * 10 }),
    strokeText() { drawCalls++; },
    fillText() { drawCalls++; },
  };
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
  const { buildGateModel } = await server.ssrLoadModule('/src/game/models.ts');
  const { disposeGateTextures } = await server.ssrLoadModule('/src/game/textures.ts');
  t.after(() => {
    disposeGateTextures();
    delete globalThis.document;
  });

  const gate = buildGateModel('add', -4, 3.9, false, true, false);
  const initialDraws = drawCalls;
  // Pre-warm both positive and maxed backdrops, then charge repeatedly
  gate.refresh('add', -3, false);
  gate.refresh('add', -2, false);
  gate.refresh('add', -1, false);
  assert.equal(drawCalls, initialDraws, 'charging within negative state must not redraw any canvas');
  gate.refresh('add', 1, false);
  const afterPosDraws = drawCalls;
  gate.refresh('add', 2, false);
  gate.refresh('add', 5, false);
  assert.equal(drawCalls, afterPosDraws, 'charging within positive state must not redraw any canvas');
  gate.refresh('add', 10, true);
  const afterMaxDraws = drawCalls;
  gate.refresh('add', 32, true);
  gate.refresh('add', 100, true);
  assert.equal(drawCalls, afterMaxDraws, 'maxed state reuses cached backdrop across 2/3/4-char values');
});

test('retiring Endless via Save & go home and opening leaderboard both sync local Endless bests', async () => {
  const mainSrc = await readFile(new URL('../src/main.ts', import.meta.url), 'utf8');
  const boardUiSrc = await readFile(new URL('../src/ui/leaderboard.ts', import.meta.url), 'utf8');
  assert.match(mainSrc, /engine\.retireEndlessRun\(\);\s*void leaderboard\.syncBests\(\);/);
  assert.match(boardUiSrc, /function open\([\s\S]*?void syncBests\(\);\s*void render\(\);/);
  assert.match(boardUiSrc, /if \(pendingSync\) await pendingSync;\s*const view = await fetchBoard\(board\);/);
});
