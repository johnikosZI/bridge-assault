import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false, appType: 'custom', server: { middlewareMode: true, ws: false, watch: null },
});
after(() => server.close());

const { PRESTIGE, buyGear, equipGear, equippedLoadout, gearUnlocked } = await server.ssrLoadModule('/src/game/gear.ts');
const { getTrooperGeometry } = await server.ssrLoadModule('/src/game/soldiers.ts');
const { loadSave, writeSave, resetSave, updateWallet } = await server.ssrLoadModule('/src/game/storage.ts');

test('each prestige piece requires its boss clear and exact price, and is charged only once', () => {
  for (const item of PRESTIGE) {
    const save = { gold: item.price, unlockedStage: item.clearStage, stageStars: {} };
    assert.equal(buyGear(save, item.id), false);
    assert.equal(save.gold, item.price);
    save.stageStars[item.clearStage] = 1;
    save.gold--;
    assert.equal(buyGear(save, item.id), false);
    save.gold++;
    assert.equal(buyGear(save, item.id), true);
    assert.equal(save.gold, 0);
    save.gold = item.price;
    assert.equal(buyGear(save, item.id), false);
    assert.equal(save.gold, item.price);
    assert.deepEqual(save.ownedGear, [item.id]);
  }
});

test('a legacy save keeps its gear alongside purchases when a stale tab saves a run', async () => {
  const store = new Map();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    setItem: (key, value) => store.set(key, value), getItem: key => store.get(key), removeItem: key => store.delete(key),
  } });
  try {
    const save = loadSave();
    save.gold = 500000;
    save.unlockedStage = 35;
    save.stageStars[35] = 1;
    save.ownedGear = ['beret'];
    save.equippedHat = 'beret';
    writeSave(save);
    const stale = loadSave();
    for (const item of PRESTIGE) {
      assert.ok(gearUnlocked(save, item));
      await updateWallet(save, current => {
        assert.equal(buyGear(current, item.id), true);
        equipGear(current, item.slot, item.id);
      });
    }
    stale.gold += 16;
    writeSave(stale);
    const loaded = loadSave();
    assert.equal(loaded.gold, 65016);
    assert.deepEqual(loaded.ownedGear, ['beret', 'sunCrown', 'starLance', 'sunWings']);
    assert.deepEqual(equippedLoadout(loaded), {hat: 'sunCrown', pack: 'sunWings', gun: 'starLance'});
    equipGear(loaded, 'hat', 'starLance');
    assert.equal(loaded.equippedHat, 'sunCrown');
    resetSave(false, loaded);
    assert.deepEqual(loaded.ownedGear, []);
    assert.equal(loaded.equippedHat, null);
  } finally {
    delete globalThis.localStorage;
  }
});

test('the complete prestige set stays within the default in-game triangle budget', () => {
  const set = Object.fromEntries(PRESTIGE.map(item => [item.slot, item.id]));
  const triangles = geometry => (geometry.index?.count ?? geometry.attributes.position.count) / 3;
  const total = ({body, leg, rifle}) => triangles(body) + 2 * triangles(leg) + triangles(rifle);
  const prestige = getTrooperGeometry(null, false, set);
  assert.ok(total(prestige) <= total(getTrooperGeometry()));
  assert.equal(getTrooperGeometry(null, false, set), prestige);
});
