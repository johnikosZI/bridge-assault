import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false, appType: 'custom', server: { middlewareMode: true, ws: false, watch: null },
});
after(() => server.close());

const { atmosphere } = await server.ssrLoadModule('/src/game/art/atmosphere.ts');
const { GateWave } = await server.ssrLoadModule('/src/game/art/gateWave.ts');

test('all five storm fronts move, alternate lightning and retain one static buffer', () => {
  const colors = new Set();
  for (const biome of ['canyon', 'magma', 'frost', 'toxic', 'crimson']) {
    const sky = atmosphere(biome, 5);
    const { geometry, material } = sky;
    const { front, strike, mist, strength, travel } = material.uniforms;
    colors.add(mist.value.getHex());
    const buffer = geometry.getAttribute('position');
    strength.value = 0.25; // In the middle of a biome transition.
    sky.advance(0, 0, 800);
    const calm = geometry.drawRange.count;
    assert.equal(strike.value, 0);
    sky.advance(3.2, 10, 800);
    assert.ok(strike.value > 0);
    assert.ok(geometry.drawRange.count > calm);
    const far = front.value;
    sky.advance(8, 25, 800);
    assert.ok(front.value > far);
    assert.equal(geometry.drawRange.count, calm);
    sky.advance(17.2, 0, 800);
    assert.ok(strike.value < 0);
    assert.equal(travel.value, 0);
    assert.equal(strength.value, 0.25);
    assert.equal(sky.children.length, 0);
    assert.equal(sky.geometry.getAttribute('position'), buffer);
    assert.equal(buffer.version, 0);
  }
  assert.equal(colors.size, 5);
});

test('a long gap lets a pulse fade without breaking its streak, losses and reloads reset it', () => {
  const wave = new GateWave();
  const { mesh } = wave;
  const { power, radius } = mesh.material.uniforms;
  assert.equal(mesh.visible, false);
  wave.collect(true, 1);
  wave.update(1, 1.2);
  assert.equal(mesh.visible, true);
  const first = power.value;
  wave.update(12, 1.2);
  assert.equal(mesh.visible, false);
  wave.collect(true, 13);
  wave.update(13.3, 3.2);
  assert.ok(power.value > first);
  assert.ok(radius.value > 3.2);
  wave.collect(false, 14);
  assert.equal(mesh.visible, false);
  wave.collect(true, 15);
  assert.equal(power.value, first);
  for (let i = 0; i < 30; i++) wave.collect(true, 16 + i / 10);
  wave.update(19, 2);
  assert.equal(power.value, 1);
  assert.equal(mesh.visible, true);
  assert.equal(wave.mesh, mesh);
  wave.reset();
  wave.collect(true, 0);
  assert.equal(power.value, first);
});
