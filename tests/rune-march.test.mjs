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

const { loadRoster, serialize, routes } = await server.ssrLoadModule('/src/rune-march/campaign.ts');
const { receive, equip, stock, purchase, refresh, sell, cost, refund } =
  await server.ssrLoadModule('/src/rune-march/gear.ts');
const { classes } = await server.ssrLoadModule('/src/rune-march/heroes.ts');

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

test('legacy progress belongs to the mage and switching classes preserves separate wallets, gear and stars', () => {
  const roster = loadRoster(JSON.stringify({ gold: 355, stars: [2, 1], power: 3, sound: false }));
  const mage = roster.profiles.mage;
  assert.equal(unlocked(mage), 2);
  assert.equal(mage.power, 3);
  assert.equal(mage.gold, 355);
  roster.active = 'ranger';
  const ranger = roster.profiles.ranger;
  assert.equal(unlocked(ranger), 0);
  assert.equal(ranger.gold, 0);
  assert.equal(ranger.sound, false);
  receive(ranger, { slot: 'weapon', level: 5, style: 1 });
  ranger.stars[0] = 3;
  assert.deepEqual(loadRoster(serialize(roster)), roster);
  assert.equal(mage.bag.length, 0);
  assert.equal(roster.profiles.paladin.stars[0], 0);
});

test('vendor rotates, scales with wins, rejects repeat buys and equips only empty slots', () => {
  const s = readSave(null, 'paladin');
  const first = stock(s);
  assert.equal(purchase(s, 0), false);
  assert.equal(refresh(s), false);
  s.gold = 500;
  assert.equal(purchase(s, 0), true);
  assert.equal(purchase(s, 0), false);
  assert.equal(s.gold, 500 - cost(first[0]));
  assert.equal(s.weapon, 0);
  assert.equal(purchase(s, 1), true);
  assert.equal(purchase(s, 2), true);
  assert.equal(s.weapon, 0);
  assert.equal(s.armor, 1);
  const before = new Battle(0, s);
  assert.ok(before.guard > 2);
  assert.equal(sell(s, 0), false);
  assert.equal(equip(s, 2), true);
  const after = new Battle(0, s);
  assert.ok(after.basePower > before.basePower && after.baseHaste > before.baseHaste);
  const gold = s.gold;
  assert.equal(sell(s, 0), true);
  assert.equal(s.gold, gold + refund(first[0]));
  assert.equal(s.weapon, 1);
  assert.equal(s.armor, 0);
  assert.deepEqual(s.bag[s.weapon], first[2]);
  assert.equal(refresh(s), true);
  assert.notDeepEqual(stock(s), first);
  s.stars[0] = 1;
  assert.ok(stock(s)[0].level > first[0].level);
  assert.deepEqual(readSave(JSON.stringify(s), s.hero), s);
});

test('practice waits for aim, retries mistakes and gives a starter item and gold only once per hero', () => {
  for (const key of classes) {
    const save = readSave(null, key);
    for (let replay = 0; replay < 2; replay++) {
      const b = new Battle(-1, save);
      play(b, (b) => b.time > 6);
      assert.equal(b.lesson, 0);
      b.aim = -2.6;
      play(b, (b) => b.lesson === 1);
      play(b, (b) => b.time > 8);
      assert.equal(b.units[0].hp, b.units[0].max);
      assert.equal(b.bolts.length, 0);
      b.aim = 2.6;
      play(b, (b) => b.lesson === 2);
      play(b, (b) => b.losses > 0);
      assert.equal(b.lesson, 2);
      b.aim = -2.6;
      play(b, (b) => b.lesson === 3);
      const lost = b.losses;
      play(b, (b) => b.losses > lost);
      assert.equal(b.lesson, 3);
      b.aim = 2.6;
      play(b, (b) => b.lesson === 4);
      b.aim = -2.7;
      play(b, (b) => b.lesson === 5);
      assert.equal(b.charge, 100);
      b.aim = 0;
      b.cast();
      play(b, (b) => b.status === 'won');
      b.bank(save);
      assert.equal(save.weapon, 0);
      assert.equal(save.trained, true);
      assert.equal(save.bag.length, 1);
      assert.equal(save.gold, 60);
      assert.equal(unlocked(save), 0);
    }
  }
});

test('camping in a single lane fails and out-of-lane enemies are not ordinary targets', () => {
  for (const hero of classes)
    for (const x of [-3, 0, 3]) {
      const b = new Battle(0, readSave(null, hero));
      b.aim = x;
      assert.equal(b.inLane({ x: 3, boss: true }), false);
      assert.equal(b.inLane({ x: -3, boss: false }), false);
      assert.equal(b.inLane({ x: 0, boss: false }), true);
      play(b, (b) => b.status !== 'playing');
      assert.equal(b.status, 'lost', hero + ' at ' + x);
    }
});

test('each campaign has 12 distinct maps and can finish with earned gold and found equipment', () => {
  const uniqueStages = new Set();
  const uniqueWaves = new Set();
  for (const key of classes) {
    const s = readSave(null, key);
    for (let n = 0; n < 12; n++) {
      const b = new Battle(n, s);
      assert.equal(unlocked(s), n);
      uniqueStages.add(b.chapter.name);
      uniqueWaves.add(b.chapter.waves);
      assert.equal(b.chapter, routes[key][n]);
      let time = 0;
      play(
        b,
        (b) => b.status !== 'playing',
        (b) => {
          if (b.time < time) return;
          time = b.time + 0.19;
          const row = b.rows[0],
            wall = b.walls[0],
            objective = b.units.find((u) => u.kind === 'chest' || u.kind === 'thief');
          if (wall && wall.d < 14) b.aim = wall.x;
          else if (row && row.d < 5) b.aim = row.right.kind === 'mages' ? 2.3 : -2.3;
          else if (objective) b.aim = objective.x;
          else if (b.boss) b.aim = b.boss.x;
          else if (b.units.length) b.aim = b.units.reduce((a, u) => (u.d < a.d ? u : a)).x;
          if (b.charge === 100 && (b.boss || b.travel < b.length * 0.55)) b.cast();
          const hazards = b.strikes.filter((h) => !(h.delay > 0) && h.time < 0.89);
          if (!b.starTime && hazards.some((h) => Math.abs(b.aim - h.x) < h.width + 0.06)) {
            const safe = [-2.9, 0, 2.9]
              .filter((x) => !hazards.some((h) => Math.abs(x - h.x) < h.width + 0.05))
              .sort((a, c) => Math.abs(a - b.aim) - Math.abs(c - b.aim));
            b.aim = safe[0] ?? 0;
          }
        },
      );
      assert.equal(b.status, 'won', b.chapter.name);
      b.bank(s);
      assert.equal(s.rotation, n + 1);
      assert.ok(b.loot.length > 0);
      s.bag.forEach((item, i) => {
        if (item.level > (s.bag[s[item.slot]]?.level ?? 0)) equip(s, i);
      });
      while (buy(s, [...upgrades].sort((a, b) => s[a] - s[b])[0])) {
        /* use the cheapest rank */
      }
    }
    assert.equal(stock(s)[0].level, 13);
  }
  assert.equal(uniqueStages.size, 36);
  assert.equal(uniqueWaves.size, 36);
});
