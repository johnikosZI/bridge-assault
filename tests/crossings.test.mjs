import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false,
  appType: 'custom',
  server: { middlewareMode: true, ws: false, watch: null },
});
after(() => server.close());
const { CROSSINGS, CROSSING_BORDER, RALLY_POINT } = await server.ssrLoadModule('/src/game/crossings.ts');
const { FORK, ForkSteering } = await server.ssrLoadModule('/src/game/fork.ts');
const { splitDeck } = await server.ssrLoadModule('/src/game/art/crossing.ts');
const { getEquippedTrooperGeometry } = await server.ssrLoadModule('/src/game/soldiers.ts');

test('both roads are solid, with a real gap and a rejoin before the retreat', () => {
  const end = CROSSINGS[0].length + 108;
  const deck = new Mesh(splitDeck(12.6, CROSSING_BORDER, end), new MeshBasicMaterial());
  deck.position.set(0, -0.6, -(CROSSING_BORDER + end) / 2);
  deck.updateMatrixWorld();
  const overDeck = (x, z) =>
    new Raycaster(new Vector3(x, 2, -z), new Vector3(0, -1, 0)).intersectObject(deck).length > 0;
  assert.ok(FORK.release < RALLY_POINT);
  assert.ok(overDeck(0, FORK.start - 3));
  assert.ok(overDeck(0, FORK.end + 3));
  for (let d = FORK.start + 1; d < FORK.end; d++) {
    assert.ok(!overDeck(0, d));
    for (const side of [-1, 1]) assert.ok(overDeck(side * FORK.track, d));
  }
});

test('neutral steering defaults to safety and dragging across the gap waits until rejoin', () => {
  for (const guarded of [-1, 1]) {
    for (const intent of [-3.7, 0, 3.7]) {
      const choice = new ForkSteering(guarded);
      assert.equal(choice.guide(FORK.commit - 1, intent), intent);
      assert.equal(choice.guide(FORK.commit, intent), intent);
      assert.equal(choice.side, Math.sign(intent) || -guarded);
      for (let z = FORK.start - 2; z <= FORK.end + 2; z++) {
        assert.equal(choice.guide(z, -choice.side * 4), choice.side * FORK.track);
      }
      assert.equal(choice.guide(FORK.release, -3), -3);
      assert.equal(choice.blend, 0);
    }
  }
});

test('each crossing has a clear approach, separated gates and a guarded premium route', () => {
  assert.equal(CROSSINGS.length, 5);
  for (const c of CROSSINGS) {
    const [safe, high] = c.gates.filter((g) => g.z === FORK.reward).sort((a, b) => a.value - b.value);
    assert.equal(high.lane, c.guardedSide > 0 ? 'right' : 'left');
    assert.equal(high.value, 5 * safe.value);
    assert.deepEqual(
      c.guards.filter(([z]) => z >= FORK.commit && z < FORK.release).map(([, lane]) => lane),
      [high.lane],
    );
    for (const o of c.obstacles) {
      assert.ok(o.z < FORK.cue || o.z > FORK.release);
      assert.ok(c.gates.every((g) => Math.abs(o.z - g.z) >= 10));
      // Max 96 soldiers, compressed from the 150-slot field layout on a 110-slot phone.
      const radius = 0.78 * (0.2 + Math.sqrt((96 * 0.46 * 0.35 * 1.12 * 150) / 110 / Math.PI));
      if (o.lane === 'center') assert.ok(6 - radius > o.width / 2 + radius);
      assert.ok(FORK.track - radius * 0.82 > FORK.gapRadius + 0.24);
    }
  }
});

test('the standard mobile marching model saves half the triangles and reuses its buffers', () => {
  const triangles = ({ body, leg, rifle }) => (body.index.count + 2 * leg.index.count + rifle.index.count) / 3;
  const marching = getEquippedTrooperGeometry({}, true);
  assert.equal(getEquippedTrooperGeometry({}, true), marching);
  assert.ok(triangles(marching) < triangles(getEquippedTrooperGeometry({})) * 0.5);
  assert.ok(marching.body.boundingSphere.radius > 0.3);
});
