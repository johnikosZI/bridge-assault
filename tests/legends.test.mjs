import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { Group } from 'three';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false, appType: 'custom', server: { middlewareMode: true, ws: false, watch: null },
});
after(() => server.close());
const { Ascension } = await server.ssrLoadModule('/src/game/art/ascension.ts');
const { Downfall } = await server.ssrLoadModule('/src/game/art/downfall.ts');

const worlds = ['canyon', 'magma', 'frost', 'toxic', 'crimson'];

function boss(world) {
  const root = new Group(), body = new Group();
  body.scale.setScalar(1.6);
  root.add(body);
  const art = new Downfall(world, root, body, 1.6);
  return { art, body, root };
}

test('defeats reuse two hidden meshes and each world has its own ending', () => {
  for (const world of worlds) {
    const { art, body, root } = boss(world);
    const [, base, crown] = root.children;
    assert.ok(!base.visible && !crown.visible);
    art.update(0.45, false);
    assert.ok(base.visible && body.visible);
    art.update(0.81, false);
    assert.equal(root.children.length, 3);
    assert.equal(root.children[1], base);
    assert.equal(root.children[2], crown);
    assert.ok(crown.visible);
    switch (world) {
      case 'canyon': assert.ok(body.position.y > 2); break;
      case 'magma': assert.ok(body.position.y < -4 && base.position.y === 0); break;
      case 'frost': assert.ok(!body.visible && !base.visible && crown.scale.x > 2); break;
      case 'toxic': assert.ok(body.scale.x < 1 && body.rotation.y > 2); break;
      case 'crimson': assert.ok(base.rotation.x < -0.8 && crown.rotation.z < -1); break;
    }
  }
});

test('reduced motion keeps one stable defeat pose across the whole sequence', () => {
  for (const world of worlds) {
    const { art, root } = boss(world);
    const pose = p => {
      art.update(p, true);
      root.updateMatrixWorld();
      return root.children.map(o => [o.visible, ...o.matrixWorld.toArray()]);
    };
    assert.deepEqual(pose(0.05), pose(0.95));
  }
});

test('the seven forms deploy distinct geometry, retract and reset on replay', () => {
  const shapes = new Set();
  for (const id of ['vanguard', 'paladin', 'pyromancer', 'chrono', 'blight', 'warden', 'breaker']) {
    const torso = new Group();
    const form = new Ascension(torso, id);
    const [mesh] = torso.children;
    assert.equal(torso.children.length, 1);
    assert.equal(mesh.visible, false);
    shapes.add(JSON.stringify(mesh.geometry.attributes.position.array));
    const bloom = id === 'blight';
    form.start(false, bloom ? 3 : 0);
    assert.equal(form.update(0.25, !bloom, 1), 1);
    assert.equal(mesh.visible, true);
    if (bloom) assert.equal(form.update(2.5, false, 3.5), 1);
    assert.equal(form.update(0.5, false, 4), 0);
    assert.equal(mesh.visible, false);
    form.start(true, bloom ? 3 : 0);
    assert.equal(form.update(0.01, !bloom, 5), 1);
    assert.equal(mesh.rotation.z, 0);
    form.reset();
    assert.equal(form.update(0, false, 6), 0);
    assert.equal(mesh.visible, false);
  }
  assert.equal(shapes.size, 7);
});
