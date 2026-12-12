import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false,
  appType: 'custom',
  server: { middlewareMode: true, ws: false, watch: null },
});
after(() => server.close());
const { Battle, edge, formation } = await server.ssrLoadModule('/src/rune-march/battle.ts');
const { buy, chapters, maxRank, price, readSave, saveKey, unlocked, upgrades } =
  await server.ssrLoadModule('/src/rune-march/campaign.ts');

function play(battle, until, steer = () => {}) {
  for (let step = 0; step < 60 * 130; step++) {
    if (until(battle)) return;
    steer(battle);
    battle.step(1 / 60);
    battle.effects.length = 0;
  }
  assert.fail('Stage ' + (battle.stage + 1) + ' failed to reach the expected state');
}

test('Rune March validates only its own gold, ranks and campaign progress', () => {
  assert.equal(saveKey, 'rune-march:v1');
  const fresh = readSave(null);
  assert.deepEqual(readSave('invalid'), fresh);
  assert.equal(unlocked(fresh), 0);
  const save = readSave('{"gold":-3,"power":102,"haste":"1","stars":[4,1.5,2],"sound":false}');
  assert.equal(save.power, maxRank);
  assert.equal(save.haste, 0);
  assert.equal(save.gold, 0);
  assert.equal(save.sound, false);
  assert.equal(unlocked(save), 1);
  assert.equal(buy(save, 'mages'), false);
  save.gold = price(0);
  assert.equal(buy(save, 'power'), false);
  assert.equal(buy(save, 'mages'), true);
  assert.equal(save.gold, 0);
  assert.equal(new Battle(0, save).party, 6);
});

test('crossing a row picks exactly one rune and it expires at the end of the march', () => {
  const save = readSave(null);
  for (const side of [-1, 1]) {
    const b = new Battle(0, save);
    b.aim = 100 * side;
    play(b, (b) => b.time >= 4);
    assert.equal(b.x, side * edge);
    assert.equal(b.party, side < 0 ? 9 : 5);
    assert.equal(b.power, side > 0 ? 35 : 0);
    assert.equal(b.rows.length, 0);
  }
  const fresh = new Battle(0, save);
  assert.equal(fresh.party, 5);
  assert.equal(fresh.power, 0);
});

test('Starfall requires a full charge and protects against a marked hit for four seconds', () => {
  const b = new Battle(0, readSave(null));
  b.cast();
  assert.equal(b.starTime, 0);
  b.charge = 100;
  b.cast();
  assert.equal(b.charge, 0);
  const mark = () => b.strikes.push({ x: 0, width: 2, time: 0.01, life: 1, type: 'fire' });
  mark();
  b.step(0.016);
  assert.equal(b.losses, 0);
  play(b, (b) => b.time >= 4.02);
  assert.equal(b.starTime, 0);
  mark();
  b.step(0.016);
  assert.ok(b.losses > 0);
});

test('a failed march keeps earned gold exactly once and leaves the next stage locked', () => {
  const save = readSave(null);
  const b = new Battle(0, save);
  play(b, (b) => b.status !== 'playing');
  assert.equal(b.status, 'lost');
  b.bank(save);
  b.bank(save);
  assert.ok(b.gold > 0);
  assert.equal(save.gold, b.gold);
  assert.equal(unlocked(save), 0);
});

test('all twelve stages can be won in order with earned upgrades, gate choices and dodges', () => {
  const save = readSave(null);
  const forms = new Set();
  for (let i = 0; i < chapters.length; i++) {
    assert.equal(unlocked(save), i);
    const b = new Battle(i, save);
    let warned = false;
    play(
      b,
      (b) => b.status !== 'playing',
      (b) => {
        const row = b.rows[0];
        const chest = b.units.find((u) => u.kind === 'chest');
        if (row && row.d < 12) b.aim = row.right.kind === 'mages' ? 2 : -2;
        else if (chest) b.aim = chest.x;
        if (b.charge >= 100 && (b.boss || b.travel < b.length * 0.55)) b.cast();
        if (b.boss && b.strikes.length) warned = true;
        if (b.strikes[0]?.time < 1.2 && b.strikes[0].life - b.strikes[0].time > 0.45) {
          const safe = [-2.8, 0, 2.8].find(
            (x) => !b.strikes.some((s) => s.time < 1.2 && Math.abs(x - s.x) < s.width + 0.2),
          );
          if (safe != null) b.aim = safe;
        }
      },
    );
    assert.equal(b.status, 'won', chapters[i].name);
    assert.ok(warned, 'Boss must get an attack on ' + chapters[i].name);
    forms.add(b.boss.kind);
    b.bank(save);
    const gold = save.gold;
    b.bank(save);
    assert.equal(save.gold, gold);
    assert.ok(save.stars[i] > 0);
    while (buy(save, [...upgrades].sort((a, b) => save[a] - save[b])[0])) {
      /* spend only earned gold */
    }
  }
  assert.equal(forms.size, 3);
  assert.deepEqual(readSave(JSON.stringify(save)), save);
});

test('even the largest formation stays on the bridge at either rail', () => {
  for (const x of [-edge, 0, edge]) {
    for (let i = 0; i < 36; i++) {
      assert.ok(Math.abs(x + formation(i, 36, x).x) < 4);
    }
  }
});
