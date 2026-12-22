import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { Group } from 'three';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false, appType: 'custom', server: { middlewareMode: true, ws: false, watch: null },
});
after(() => server.close());
const { TIDE_TURN, tideRadius, tideRings } = await server.ssrLoadModule('/src/game/tide.ts');
const { buildSpan, SPAN_LENGTH } = await server.ssrLoadModule('/src/game/art/spans.ts');
const { atmosphere } = await server.ssrLoadModule('/src/game/art/atmosphere.ts');
const { Downfall } = await server.ssrLoadModule('/src/game/art/downfall.ts');

test('the anchor drop always leaves room to stand and to cross', () => {
  assert.ok(TIDE_TURN >= 1.2);
  for (const clampX of [3.05, 4.85]) {
    const r = tideRadius(clampX);
    const safe = (x, half) => tideRings(clampX, half).every(ring => Math.abs(x - ring) > r + 0.25);
    assert.ok(safe(0, 'rails'), 'middle is open while the rails are hit');
    for (const side of [-1, 1]) {
      assert.ok(safe(side * clampX, 'middle'), 'both rails are open during the backwash');
      // Rail to safety and back again, at an unhurried 3 m/s.
      const inward = [...Array(200)].map((_, i) => clampX * (1 - i / 199)).find(x => safe(side * x, 'rails'));
      assert.ok((clampX - inward) / 3 < TIDE_TURN);
      assert.ok((r + 0.25) / 3 < TIDE_TURN);
    }
  }
});

test('Titan spans are one opaque draw, keep the lane clear and leave the water beside it open', () => {
  for (const edge of [4.5, 6.3]) for (let index = 0; index < 7; index++) {
    const span = buildSpan('titan', edge, index, SPAN_LENGTH, false);
    assert.equal(span.children.length, 1);
    const [mesh] = span.children;
    assert.equal(mesh.material.transparent, false);
    const p = mesh.geometry.attributes.position;
    assert.ok(p.count / 3 < 6000);
    for (let i = 0; i < p.count; i++) {
      const x = Math.abs(p.getX(i));
      assert.ok(x >= edge - 0.27);
      // The colossus climbs here: nothing may stand above the deck between 6 and 25 m out.
      if (x > edge + 6 && x < edge + 25) assert.ok(p.getY(i) < 0, `span ${index}: ${x}, ${p.getY(i)}`);
    }
  }
});

test('lightning is one soft swell every half minute and rain adds a single draw', () => {
  const air = atmosphere('titan', 6.3);
  assert.equal(air.children.length, 1);
  const strike = air.material.uniforms.strike;
  let flashes = 0, lit = false, last = 0;
  for (let t = 0; t < 120; t += 1 / 60) {
    air.advance(t, t * 5, 844);
    const v = Math.abs(strike.value);
    assert.ok(v < 0.601 && Math.abs(v - last) < 0.06, 'never a hard flash');
    if (v > 0 && !lit) flashes++;
    lit = v > 0;
    last = v;
  }
  assert.equal(flashes, 4);
  assert.equal(atmosphere('canyon', 6.3).children.length, 0);
});

test('a Titan boss has its own ending and one still pose under reduced motion', () => {
  const root = new Group(), body = new Group();
  root.add(body);
  const art = new Downfall('titan', root, body, 1.6);
  const pose = (p, still) => {
    art.update(p, still);
    root.updateMatrixWorld();
    return root.children.map(o => [o.visible, ...o.matrixWorld.toArray()]);
  };
  assert.deepEqual(pose(0.05, true), pose(0.95, true));
  assert.notDeepEqual(pose(0.45, false), pose(0.85, false));
});
