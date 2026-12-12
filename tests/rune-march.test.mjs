import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PLYLoader } from 'three/examples/jsm/loaders/PLYLoader.js';
import { after, test } from 'node:test';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false,
  appType: 'custom',
  server: { middlewareMode: true, ws: false, watch: null },
});
after(() => server.close());
const { Battle, edge, formation } = await server.ssrLoadModule('/src/rune-march/battle.ts');
const { hostile, castTime, interruptCue, techniqueTarget } =
  await server.ssrLoadModule('/src/rune-march/combat.ts');
const { isRaider, advanceRaider, leapTime } = await server.ssrLoadModule('/src/rune-march/raids.ts');
const { buy, chapters, maxRank, price, readSave, saveKey, unlocked, upgrades } = await server.ssrLoadModule(
  '/src/rune-march/campaign.ts',
);

const { loadRoster, serialize, routes, startingStats } = await server.ssrLoadModule('/src/rune-march/campaign.ts');
const {
  slots,
  bagPage,
  bagPageSize,
  dropSlot,
  receive,
  equip,
  unequip,
  stock,
  purchase,
  refresh,
  refreshPrice,
  sell,
  cost,
  refund,
} = await server.ssrLoadModule('/src/rune-march/gear.ts');
const { battleHint, inventory, reward, character, offer } = await server.ssrLoadModule('/src/rune-march/menus.ts');
const { portrait } = await server.ssrLoadModule('/src/rune-march/portrait.ts');
const { Captain } = await server.ssrLoadModule('/src/rune-march/captain.ts');
const { Motion, stride } = await server.ssrLoadModule('/src/rune-march/motion.ts');
const { heroModel } = await server.ssrLoadModule('/src/rune-march/models.ts');
const { worlds, trialLimit, crownLives } = await server.ssrLoadModule('/src/rune-march/worlds.ts');
const { guardianTurn } = await server.ssrLoadModule('/src/rune-march/encounters.ts');
const { classes, heroes } = await server.ssrLoadModule('/src/rune-march/heroes.ts');

const { tactics, techniques, pairs, runes, awakenings } = await server.ssrLoadModule(
  '/src/rune-march/expedition.ts',
);
const { trailModel } = await server.ssrLoadModule('/src/rune-march/trailModels.ts');
const { armyOrder, explain, preferences, takeMainRoad } = await server.ssrLoadModule(
  '/src/rune-march/guidance.ts',
);
const { fieldGuide } = await server.ssrLoadModule('/src/rune-march/guide.ts');
const { legend, bonus } = await server.ssrLoadModule('/src/rune-march/gear.ts');

const { available, learn, unlearn, progress, trees, skillState, readTalents } =
  await server.ssrLoadModule('/src/rune-march/talents.ts');
const { skillTree } = await server.ssrLoadModule('/src/rune-march/growthUI.ts');

function play(battle, until, steer = () => {}) {
  for (let step = 0; step < 60 * 420; step++) {
    if (until(battle)) return;
    if (battle.journey?.prompt) battle.choose(battle.journey.prompt.kind === 'detour' ? 1 : 0);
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

test('only the selected perk is announced at the crossing, including the recruit cap', () => {
  const s = readSave(null, 'ranger');
  for (const [side, gain, text] of [
    [-1, 'haste', '+30% haste'],
    [1, 'mages', '+5 scouts'],
  ]) {
    const b = new Battle(0, s);
    b.aim = side * 2;
    b.step(0);
    b.rows[0].d = 1;
    b.step(0.18);
    assert.ok(!b.effects.some((e) => e.sound === 'gate'));
    b.step(0.03);
    const gates = b.effects.filter((e) => e.sound === 'gate');
    assert.equal(gates.length, 1);
    assert.equal(gates[0].gain, gain);
    assert.equal(gates[0].text, text);
    assert.equal(b.party, side > 0 ? 10 : 5);
    assert.equal(b.haste, side < 0 ? 30 : 0);
  }
  const capped = new Battle(0, s);
  capped.party = 36;
  capped.reward({ kind: 'mages', amount: 5 });
  assert.equal(capped.gold, 25);
  assert.equal(capped.effects[0].text, '25g');
});

test('every campaign opens with five raiders in front of the first gate and immediate fire', () => {
  for (const hero of classes) {
    const save = readSave(null, hero);
    for (const stage of routes[hero].keys()) {
      const b = new Battle(stage, save);
      b.step(0);
      for (let frame = 0; frame < 20; frame++) b.step(1 / 60);
      assert.equal(b.units.length, 5, hero + ' ' + stage);
      assert.ok(b.units.every((u) => isRaider(u.kind) && u.d < b.rows[0].d));
      assert.ok(b.bolts.some((bolt) => bolt.target.origin === 0));
    }
  }
});

test('raid clears pay once, shorten both techniques and leave star protection earned separately', () => {
  const b = new Battle(0, readSave(null, 'ranger'));
  play(b, (b) => b.units.length > 0);
  b.art.cool = [3, 0.5];
  const squad = b.units.slice();
  const last = squad.pop();
  for (const u of squad) b.hit(u, u.hp);
  assert.equal(b.xp, 4);
  assert.equal(b.gold, 0);
  assert.deepEqual(b.art.cool, [3, 0.5]);
  b.hit(last, last.hp);
  b.hit(last, 100);
  assert.equal(b.kills, 5);
  assert.equal(b.xp, 5);
  assert.equal(b.gold, 1);
  assert.equal(b.charge, 0);
  assert.deepEqual(b.art.cool, [2.25, 0]);
  assert.deepEqual(
    b.effects.filter((e) => e.gain).map((e) => e.text),
    ['1g'],
  );
});

test('reinforcements respect an existing horde, a fragile party and protected encounters', () => {
  const b = new Battle(3, readSave(null));
  b.time = 10;
  b.party = 16;
  const j = b.journey;
  const step = () => j.raids.step(b, 1 / 60);
  b.swarm(12, 20, 1);
  step();
  assert.equal(b.units.length, 12);
  b.units.length = 1;
  b.party = 4;
  step();
  assert.equal(b.units.length, 1);
  b.units = [];
  b.walls.push({ d: 5, x: 2.64 });
  step();
  assert.equal(b.units.length, 0);
  b.walls = [];
  for (const segment of ['spider', 'boss']) {
    j.enter(segment);
    step();
    assert.equal(b.units.length, 0);
  }
  j.enter('gauntlet');
  j.fork();
  step();
  assert.equal(b.units.length, 0);
  assert.equal(new Battle(-1, readSave(null)).journey, undefined);
  assert.equal(rematch().journey, undefined);
});

test('Skimmers cross once, Redcaps land on their lane and a trapped Ironback cannot sprint', () => {
  const b = new Battle(0, readSave(null));
  const skimmer = b.spawn('skimmer', 3, 20);
  const redcap = b.spawn('redcap', -1.5, 18);
  redcap.flank = -1;
  advanceRaider(redcap, 0);
  assert.ok(redcap.x < -3.35);
  redcap.age = leapTime;
  advanceRaider(redcap, leapTime);
  assert.equal(redcap.x, redcap.origin);
  skimmer.age = 0.9;
  advanceRaider(skimmer, 0.9);
  assert.ok(Math.abs(skimmer.x) < 0.001);
  skimmer.age = 3;
  advanceRaider(skimmer, 2.1);
  assert.equal(skimmer.x, -3);
  const heavy = b.spawn('ironback', 2, 8);
  heavy.stun = 0.3;
  b.step(0.2);
  assert.equal(heavy.d, 8);
  heavy.stun = 0;
  b.step(0.05);
  assert.ok(heavy.d < 8 - 0.05 * b.speed);
});

test('only the last enemy in a pack pays and floats the 5g bonus', () => {
  const b = new Battle(0, readSave(null));
  b.wave('B', 15, 1);
  const last = b.units.at(-1);
  for (const enemy of b.units.slice(0, -1)) b.hit(enemy, 99);
  assert.equal(b.gold, 5);
  assert.ok(!b.effects.some((e) => e.gain));
  b.hit(last, 99);
  b.hit(last, 99);
  assert.equal(b.gold, 11);
  assert.deepEqual(
    b.effects.filter((e) => e.gain),
    [{ sound: 'chime', x: last.x, d: last.d, text: '5g', gain: 'gold' }],
  );
});

test('Frost travels with each shot, chills direct and secondary targets and leaves other lanes alone', () => {
  for (const hero of classes) {
    const b = new Battle(0, readSave(null, hero));
    b.party = 1;
    const target = b.spawn('brute', 0, 23);
    const secondary = b.spawn('brute', 0.15, 24);
    const untouched = b.spawn('brute', 3, 23);
    b.fire();
    const plain = b.bolts.pop();
    b.hit(b.spawn('chest', 2, 25), 20);
    b.impact(plain);
    assert.equal(target.chill, 0);
    b.frost = 0.1;
    b.fire();
    assert.ok(b.bolts[0].frost);
    b.cooldown = 10;
    b.step(0.15);
    assert.equal(b.frost, 0);
    assert.equal(target.d, untouched.d);
    b.step(0.45);
    assert.equal(target.chill, 2);
    assert.equal(secondary.chill, 2);
    assert.equal(untouched.chill, 0);
    b.step(0.5);
    assert.ok(target.d > untouched.d);
    assert.equal(target.chill, 1.5);
    b.hit(target, 0.01, true);
    assert.equal(target.chill, 2);
    b.step(2);
    assert.equal(target.chill, 0);
    const gap = target.d - untouched.d;
    b.step(0.05);
    assert.ok(Math.abs(target.d - untouched.d - gap) < 0.00001);
  }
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
  assert.ok(!b.effects.some((e) => e.sound === 'fire' || e.sound === 'hurt'));
  play(b, (b) => b.time >= 4.02);
  assert.equal(b.starTime, 0);
  mark();
  b.step(0.016);
  assert.ok(b.losses > 0);
});

test('Starfall pulses eight times across lanes, including new arrivals, without auto-fire or repeated loot', () => {
  for (const dt of [1 / 60, 1 / 16, 0.5]) {
    const b = rematch();
    b.cooldown = b.attack = 100;
    b.bolts = [];
    const boss = b.boss;
    b.charge = 100;
    b.cast();
    assert.ok(Math.abs(boss.hp / boss.max - 0.88) < 1e-8);
    for (let pulse = 1; pulse <= 8; pulse++) {
      for (let step = 0; step < Math.round(0.5 / dt); step++) b.step(dt);
      assert.ok(Math.abs(boss.hp / boss.max - (0.88 - 0.01 * pulse)) < 1e-8);
      if (pulse === 2) {
        const reinforcement = b.spawn('imp', -3, 20);
        reinforcement.hp = reinforcement.max = 100;
        b.spawn('chest', 3, 12);
      }
      if (pulse === 3) assert.equal(b.units.find((u) => u.kind === 'imp').hp, 75);
    }
    assert.equal(b.starTime, 0);
    assert.equal(b.kills, 1);
    assert.equal(b.xp, 3);
    assert.equal(b.gold, 1);
    const chest = b.units.find((u) => u.kind === 'chest');
    assert.equal(chest.hp, chest.max);
    const hp = boss.hp;
    const late = b.spawn('imp', 3, 14);
    b.step(0.6);
    assert.equal(boss.hp, hp);
    assert.equal(late.hp, late.max);
  }
});

test('a choice freezes Starfall and other class abilities never grant its damage', () => {
  for (const hero of classes) {
    const b = new Battle(0, readSave(null, hero));
    b.cooldown = 100;
    b.charge = 100;
    b.cast();
    const foe = b.spawn('brute', -3, 19);
    const duration = b.starTime;
    b.journey.fork();
    b.step(1);
    assert.equal(b.starTime, duration);
    assert.equal(foe.hp, foe.max);
    b.choose(0);
    b.step(0.5);
    assert.equal(foe.hp, hero === 'mage' ? foe.max * 0.75 : foe.max);
  }
});

test('dodged strikes resolve silently and a fire impact requires actual damage', () => {
  function resolve(b, x, type = 'fire') {
    b.effects.length = 0;
    b.strikes.push({ x, width: 2, time: 0.01, life: 1, type });
    b.step(0.016);
    return b.effects.map((e) => e.sound);
  }
  const b = new Battle(0, readSave(null));
  b.step(0.016); // Consume the first footstep.
  for (const type of ['fire', 'slam', 'hex', 'wheel']) assert.deepEqual(resolve(b, 2, type), []);
  assert.equal(b.losses, 0);
  b.guard = 2;
  assert.deepEqual(resolve(b, 0), ['block']);
  assert.equal(b.guard, 0);
  assert.equal(b.losses, 0);
  assert.deepEqual(resolve(b, 0), []); // Brief immunity after a block.
  b.ward = 0;
  b.guard = 1;
  assert.deepEqual(resolve(b, 0), ['block', 'fire', 'hurt']);
  assert.equal(b.losses, 1);
  b.ward = 0;
  assert.deepEqual(resolve(b, 0), ['fire', 'hurt']);
  assert.equal(b.losses, 2);
  const training = new Battle(-1, readSave(null));
  training.lesson = 2;
  assert.deepEqual(resolve(training, -3), []);
  training.step(0.016);
  assert.equal(training.lesson, 3);
  assert.ok(!training.effects.some((e) => e.sound === 'wall'));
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

test('the first twelve stages can still be won with the first drop per slot, earned upgrades, gate choices and dodges', () => {
  const save = readSave(null);
  const forms = new Set();
  for (let i = 0; i < 12; i++) {
    assert.equal(unlocked(save), i);
    const b = new Battle(i, save);
    let warned = false;
    play(
      b,
      (b) => b.status !== 'playing',
      (b) => {
        const objective = b.units.find((u) => u.role === 'anchor' || u.channel);
        if (b.journey?.channel || objective?.channel) b.use(0);
        const row = b.rows[0];
        const chest = b.units.find((u) => u.kind === 'chest');
        if (b.walls[0]?.d < 12) b.aim = b.walls[0].x;
        else if (row && row.d < 12) b.aim = row.right.kind === 'mages' ? 2 : -2;
        else if (objective) b.aim = objective.x;
        else if (b.journey?.crossing.drop?.d < 9) b.aim = b.journey.crossing.drop.x;
        else if (chest) b.aim = chest.x;
        else if (b.boss) b.aim = b.boss.x;
        else if (b.units.length) b.aim = b.units[0].x;
        if (b.charge >= 100 && (b.boss || b.travel < b.length * 0.55 || b.party < 14 || b.units.length >= 6))
          b.cast();
        if (b.boss && b.strikes.length) warned = true;
        const incoming = b.strikes.filter((h) => !(h.delay > 0) && h.time < 0.94);
        if (incoming.some((h) => Math.abs(b.aim - h.x) < h.width + 0.06)) {
          const safe = [-3, -1.5, 0, 1.5, 3].filter((x) =>
            incoming.every((h) => Math.abs(x - h.x) > h.width + 0.06),
          );
          if (safe.length) b.aim = safe.sort((a, c) => Math.abs(a - b.aim) - Math.abs(c - b.aim))[0];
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
    save.bag.forEach((it, j) => {
      if (save[it.slot] < 0) equip(save, j);
    });
    while (buy(save, [...upgrades].sort((a, b) => save[a] - save[b])[0])) {
      /* spend only earned gold */
    }
  }
  assert.deepEqual(forms, new Set(['drake', 'titan', 'seer', 'sovereign']));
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

test('an opening wallet buys one piece or a few Forge ranks and cannot clear the shop', () => {
  const save = readSave('{"gold":892,"stars":[1],"rotation":1}');
  const items = stock(save);
  assert.ok(items.every((item) => cost(item) <= 550));
  assert.ok(purchase(save, 0));
  assert.equal(purchase(save, 1), false);
  assert.equal(purchase(save, 2), false);
  assert.equal(save.gold, 892 - cost(items[0]));
  assert.ok(equip(save, 0));
  assert.equal(save.gold, 892 - cost(items[0]));
  assert.ok(price(0) * 2 <= 550 && price(0) * 4 > 550);
});

test('stock covers eight slots, rotates, scales with wins and charges once without equipping', () => {
  const s = readSave(null, 'paladin');
  const first = stock(s);
  assert.equal(purchase(s, 0), false);
  assert.equal(refresh(s), false);
  const budget = first.reduce((sum, item) => sum + cost(item), 2 * refreshPrice);
  s.gold = budget;
  assert.equal(purchase(s, 0), true);
  assert.equal(purchase(s, 0), false);
  assert.equal(s.gold, budget - cost(first[0]));
  assert.equal(purchase(s, 1), true);
  assert.equal(purchase(s, 2), true);
  for (const slot of slots) assert.equal(s[slot], -1);
  assert.equal(new Battle(0, s).guard, 2);
  const seen = new Set(first.map((it) => it.slot));
  for (let i = 0; i < 2; i++) {
    const gold = s.gold;
    assert.equal(refresh(s), true);
    assert.equal(s.gold, gold - refreshPrice);
    stock(s).forEach((it) => seen.add(it.slot));
  }
  assert.equal(s.gold, 0);
  assert.deepEqual(seen, new Set(slots));
  s.stars[0] = 1;
  assert.ok(stock(s)[0].level > first[0].level);
  assert.deepEqual(readSave(JSON.stringify(s), s.hero), s);
});

test('old gear survives loading and Snowtracks rewards are separate from hypothetical equipment changes', () => {
  const s = readSave(
    JSON.stringify({
      gold: 9,
      weapon: 0,
      armor: 1,
      bag: [
        { slot: 'weapon', level: 1, style: 0 },
        { slot: 'armor', level: 1, style: 1 },
      ],
    }),
    'ranger',
  );
  const before = startingStats(s);
  const b = new Battle(0, s);
  const bow = { slot: 'weapon', level: 1, style: 1 };
  receive(s, bow);
  b.status = 'won';
  b.party = 8;
  b.losses = 2;
  b.gold = 71;
  b.bank(s);
  assert.equal(b.gold, 156);
  assert.equal(s.gold, 165);
  assert.equal(s.bag.length, 4);
  assert.deepEqual(b.found, { slot: 'armor', level: 2, style: 2 });
  assert.deepEqual(startingStats(s), before);
  assert.equal(s.weapon, 0);
  assert.equal(s.armor, 1);
  const card = reward(s, bow);
  assert.match(card, /In bag.*Weapon/s);
  assert.match(card, /\+4% power · \+3% haste/);
  assert.match(card, /Equipped · Weapon · Lv. 1 Fine.*Dawn Longbow of Might.*\+7% power/s);
  assert.match(card, /If equipped.*class="loss">−3% power.*class="gain">\+3% haste/s);
  const chest = reward(s, b.found);
  assert.match(chest, /Dawn Leathers of Balance.*Equipped · Chest.*Dawn Leathers of Wind/s);
  assert.match(chest, /If equipped.*−2% haste.*\+3 guard/s);
  const screen = inventory(s, bagPage(s, { filter: 'weapon', sort: 'newest', page: 0, selected: 2 }));
  assert.match(screen, /Now.*If equipped.*107%.*104%.*102%.*105%/s);
  const next = startingStats(s, s.bag[2]);
  assert.equal(equip(s, 2), true);
  assert.deepEqual(startingStats(s), next);
  assert.equal(equip(s, 3), true);
  const march = new Battle(1, s);
  assert.equal(march.guard, 4);
  assert.equal(march.baseHaste, 103);
  assert.equal(march.basePower, 104);
  assert.equal(s.gold, 165);
  const worn = reward(s, bow);
  assert.match(worn, /Equipped · Weapon.*Dawn Longbow of Wind/s);
  assert.doesNotMatch(worn, /equip-|If equipped|Longbow of Might/);
  b.bank(s);
  assert.equal(s.gold, 165);
});

test('reward comparisons track empty slots, swaps, sale reindexing and sold items without changing the save', () => {
  const s = readSave(null, 'ranger');
  const drop = { slot: 'shoulders', level: 4, style: 0 };
  receive(s, { slot: 'head', level: 1, style: 1 });
  receive(s, drop);
  const empty = reward(s, drop);
  assert.match(empty, /data-do="review-1".*<\/button>.*data-do="equip-1">Equip<\/button>/s);
  assert.match(empty, /Nothing equipped.*If equipped.*\+2% power.*\+1 guard/s);
  receive(s, { ...drop, level: 3 });
  equip(s, 2);
  assert.match(reward(s, drop), /Same starting stats/);
  receive(s, { ...drop, level: 9, style: 1 });
  equip(s, 3);
  assert.ok(sell(s, 0));
  const before = JSON.stringify(s);
  const card = reward(s, drop);
  assert.match(card, /data-do="equip-0">Equip<\/button>/);
  assert.match(card, /review-0.*Equipped · Shoulders · Lv. 9 Epic.*Frost Leafguards of Wind/s);
  assert.match(card, /If equipped.*\+2% power.*−6% haste.*−1 guard/s);
  assert.equal(JSON.stringify(s), before);
  assert.ok(sell(s, 0));
  const sold = reward(s, drop);
  assert.match(sold, /Sold/);
  assert.doesNotMatch(sold, /review-|equip-|If equipped|Equipped/);
});

const allGear = { filter: 'all', sort: 'newest', page: 0 };

test('the bow preview shows signed changes between totals and equipping has no price', () => {
  const s = readSave(null, 'ranger');
  receive(s, { slot: 'weapon', level: 1, style: 2 });
  receive(s, { slot: 'armor', level: 1, style: 1 });
  equip(s, 0);
  equip(s, 1);
  const checkPreview = (markup) => {
    const table = markup
      .match(/<table[^>]*>(.*?)<\/table>/s)[1]
      .replace(/<[^>]*>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    assert.equal(table, 'Stat Now Change If equipped Power 106% +1% 107% Haste 103% −1% 102%');
  };
  checkPreview(offer(s, 0)); // An unaffordable vendor item can still be inspected.
  receive(s, { slot: 'weapon', level: 1, style: 0 });
  const screen = inventory(s, bagPage(s, allGear));
  checkPreview(screen);
  assert.match(screen, /data-do="equip-2">Equip<\/button>/);
  assert.doesNotMatch(screen, /free/i);
  assert.equal(s.weapon, 0);
  assert.equal(s.gold, 0);
  assert.ok(equip(s, 2));
  assert.equal(s.gold, 0);
  assert.equal(s.weapon, 2);
});

test('bag pickers start closed and keep the equipped slot selectable with no spares', () => {
  const s = readSave(null, 'ranger');
  receive(s, { slot: 'weapon', level: 12, style: 0 });
  equip(s, 0);
  const view = { ...allGear, filter: 'weapon', sort: 'level' };
  const screen = inventory(s, bagPage(s, view));
  assert.doesNotMatch(screen, /<select|<details[^>]*\bopen\b/);
  assert.match(screen, /<summary id="bag-filter"[^>]*>Weapon \(0\)<\/summary>/);
  assert.match(screen, /<summary id="bag-sort"[^>]*>Level<\/summary>/);
  for (const key of ['all', ...slots, 'newest', 'level', 'slot']) {
    const active = key === view.filter || key === view.sort;
    assert.ok(screen.includes(`<button value="${key}" aria-pressed="${active}">`), key);
  }
  assert.match(screen, /data-do="unequip-weapon"/);
});

test('every slot can be filtered and inspected with percentage and flat changes', () => {
  const s = readSave(null);
  slots.forEach((slot, i) => {
    const it = { slot, level: 2, style: 0 };
    receive(s, it);
    const b = bagPage(s, { ...allGear, filter: slot });
    assert.deepEqual(b.items, [i]);
    assert.equal(b.counts[slot], 1);
    const card = inventory(s, b);
    assert.match(card, new RegExp('data-do="inspect-' + i + '"'));
    assert.equal((card.match(/class="bag-tile /g) ?? []).length, 1);
    if (slot === 'head') assert.match(card, /Allies<\/th><td>5<\/td>\s*<td class="gain">\+1<\/td><td>6<\/td>/);
    if (slot === 'boots') assert.match(card, /Move speed.*\+8%/s);
    equip(s, i);
    const equipped = bagPage(s, { ...allGear, filter: slot });
    assert.deepEqual(equipped.items, []);
    assert.match(inventory(s, equipped), new RegExp('data-do="unequip-' + slot + '"'));
  });
  assert.equal(bagPage(s, allGear).counts.all, 0);
  assert.match(inventory(s, bagPage(s, allGear)), /No spare gear/);
  receive(s, { slot: 'armor', level: 1, style: 1 });
  assert.match(inventory(s, bagPage(s, allGear)), /Guard.*class="loss">−1<\/td>/s);
});

test('sorting, paging and inspecting spares preserve indices, equipped gear and gold', () => {
  const s = readSave(null, 'paladin');
  s.gold = 323;
  for (let i = 0; i < bagPageSize + 2; i++) {
    receive(s, { slot: slots[i % slots.length], level: (i % 14) + 1, style: i % 3 });
  }
  equip(s, 0);
  const snapshot = structuredClone(s);
  const first = bagPage(s, allGear);
  assert.equal(first.pages, 2);
  assert.equal(first.items.length, bagPageSize);
  assert.equal(first.selected, s.bag.length - 1);
  const second = bagPage(s, { ...allGear, page: 1 });
  assert.deepEqual(second.items, [1]);
  assert.equal(second.selected, 1);
  const inspect = bagPage(s, { ...allGear, selected: 1 });
  assert.equal(inspect.page, 1);
  const compact = bagPage(s, { ...allGear, selected: 4 }, true);
  assert.equal(compact.capacity, 10);
  assert.equal(compact.page, 1);
  assert.ok(compact.items.includes(4));
  assert.match(inventory(s, inspect), /data-do="equip-1"/);
  for (const sort of ['level', 'slot']) {
    const view = bagPage(s, { ...allGear, sort });
    const indices = [...view.items, ...bagPage(s, { ...allGear, sort, page: 1 }).items];
    const key = (i) => (sort === 'slot' ? slots.indexOf(s.bag[i].slot) : -s.bag[i].level);
    assert.ok(indices.every((v, i) => i === 0 || key(v) >= key(indices[i - 1])));
    assert.equal(new Set(indices).size, s.bag.length - 1);
    assert.ok(!indices.includes(0));
  }
  assert.deepEqual(s, snapshot);
  assert.ok(sell(s, 1));
  const after = bagPage(s, { ...allGear, page: 1 });
  assert.equal(after.page, 0);
  assert.equal(after.pages, 1);
  assert.equal(after.items.length, bagPageSize);
  assert.deepEqual(s.bag[s.head], snapshot.bag[0]);
  const oldHead = s.head;
  const newHead = s.bag.findLastIndex((it) => it.slot === 'head');
  equip(s, newHead);
  const swapped = bagPage(s, { ...allGear, selected: newHead });
  assert.ok(swapped.items.includes(oldHead));
  assert.ok(!swapped.items.includes(newHead));
  assert.equal(swapped.selected, newHead);
  assert.doesNotMatch(inventory(s, swapped), /data-do="confirm-/);
});

test('all eight slots give real bonuses, swap for free and stay correctly indexed after a sale', () => {
  for (const hero of classes) {
    const s = readSave(null, hero);
    receive(s, { slot: 'weapon', level: 1, style: 1 });
    for (const slot of slots) {
      const before = startingStats(s);
      const item = { slot, level: 7, style: 0 };
      assert.ok(receive(s, item));
      assert.deepEqual(startingStats(s), before);
      assert.ok(equip(s, s.bag.length - 1));
      assert.notDeepEqual(startingStats(s), before);
      assert.equal(sell(s, s[slot]), false);
    }
    assert.equal(s.gold, 0);
    const price = refund(s.bag[0]);
    assert.equal(sell(s, 0), true);
    assert.equal(s.gold, price);
    for (const slot of slots) assert.equal(s.bag[s[slot]].slot, slot);
    const stats = startingStats(s);
    const b = new Battle(0, s);
    assert.ok(b.charge > 0 && b.move > 1 && b.party > 5);
    assert.equal(b.charge, stats.charge);
    assert.equal(b.party, stats.allies);
    assert.equal(b.baseHaste, stats.haste);
    assert.equal(b.basePower, stats.power);
    assert.equal(b.guard, stats.guard);
    assert.equal(b.move, stats.move / 100);
    assert.equal(character(s).match(/data-do="slot-/g).length, 8);
    assert.deepEqual(readSave(JSON.stringify(s), hero), s);
    unequip(s, 'boots');
    assert.equal(new Battle(0, s).move, 1);
    assert.equal(s.gold, price);
  }
  assert.deepEqual(new Set(slots.map((_, i) => dropSlot(i))), new Set(slots));
});

test('the bundled dungeon props have indexed, painted geometry and do not need external textures', async () => {
  const loader = new PLYLoader();
  for (const name of ['treasure', 'hoard', 'sentinel', 'barrel', 'banner']) {
    const file = await readFile(new URL('../public/rune-march/models/' + name + '.ply', import.meta.url));
    const mesh = loader.parse(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));
    const { position, normal, color } = mesh.attributes;
    assert.ok(mesh.index.count > 0 && mesh.index.count % 3 === 0, name);
    assert.ok(
      mesh.index.array.every((i) => i < position.count),
      name,
    );
    assert.equal(normal.count, position.count, name);
    assert.equal(color.count, position.count, name);
    for (const attr of [position, normal, color]) assert.ok(attr.array.every(Number.isFinite), name);
    mesh.computeBoundingBox();
    assert.ok(Math.abs(mesh.boundingBox.min.y) < 0.01, name + ' rests on the ground');
    mesh.dispose();
  }
});

test('each hero wears only equipped items in both the portrait and the marching model', () => {
  for (const hero of classes) {
    const save = readSave(null, hero);
    const starter = portrait(save);
    for (const slot of slots) {
      const model = (battle) => heroModel(true, hero, battle.gear);
      const plain = model(new Battle(0, save));
      const item = { slot, level: 1, style: 0 };
      receive(save, item);
      assert.equal(portrait(save), starter);
      assert.deepEqual(new Battle(0, save).gear, {});
      equip(save, save.bag.length - 1);
      const first = new Battle(0, save);
      const firstLook = portrait(save);
      assert.deepEqual(Object.keys(first.gear), [slot]);
      assert.match(firstLook, new RegExp('data-slot="' + slot + '"'));
      const dressed = model(first);
      assert.notDeepEqual(dressed.attributes.position.array, plain.attributes.position.array, hero + ' ' + slot);
      receive(save, { ...item, style: 1 });
      equip(save, save.bag.length - 1);
      const next = new Battle(0, save);
      assert.notEqual(portrait(save), firstLook);
      assert.notEqual(next.gear[slot].enamel, first.gear[slot].enamel);
      const swapped = model(next);
      assert.notDeepEqual(swapped.attributes.color.array, dressed.attributes.color.array);
      for (const mesh of [plain, dressed, swapped]) mesh.dispose();
      unequip(save, slot);
      assert.equal(portrait(save), starter);
      assert.equal(save.gold, 0);
    }
  }
});

test('the bag preview and the next march retain the saved outfit through sales and reloads', () => {
  const save = readSave(null, 'ranger');
  receive(save, { slot: 'weapon', level: 1, style: 0 });
  slots.forEach((slot, i) => {
    receive(save, { slot, level: 7 + i, style: i % 3 });
    equip(save, i + 1);
  });
  const look = portrait(save);
  const before = new Battle(0, save).gear;
  assert.equal(before.head.tier, 1);
  assert.equal(before.weapon.tier, 3);
  assert.equal((look.match(/data-slot=/g) ?? []).length, slots.length);
  assert.ok(sell(save, 0));
  const restored = readSave(JSON.stringify(save), save.hero);
  assert.ok(character(restored).includes(look));
  assert.ok(inventory(restored, bagPage(restored, { ...allGear, selected: restored.weapon })).includes(look));
  assert.deepEqual(new Battle(0, restored).gear, before);
});

test('treasure grants Frost and pays gold without a second gear roll, even on defeat', () => {
  for (const status of ['won', 'lost']) {
    const s = readSave(null, 'ranger');
    const b = new Battle(0, s);
    b.hit(b.spawn('chest', 0, 15), 100);
    assert.equal(b.frost, 8);
    assert.equal(b.gold, 25);
    assert.doesNotMatch(b.effects.find((e) => e.sound === 'chest').text, /gear/i);
    b.status = status;
    b.bank(s);
    b.bank(s);
    assert.equal(s.bag.length, status === 'won' ? 1 : 0);
    if (status === 'lost') assert.equal(s.gold, 25);
  }
});

test('spinning blades lock the lane, leave a safe path and skip First Steps', () => {
  assert.deepEqual(new Battle(-1, readSave(null)).rolls, []);
  for (const hero of classes) {
    for (let n = 0; n < routes[hero].length; n++) {
      const b = new Battle(n, readSave(null, hero));
      assert.ok(b.rolls.length >= 5);
      assert.ok(b.rolls.some((r) => r.pattern === 'split'));
      // Check the full approach including the start and end of every coin trail.
      for (const { at } of b.rolls) {
        for (const [i, wave] of [...b.chapter.waves].entries()) {
          const start = b.offsets[i] / b.speed;
          const arrival = start + (i ? 28 : 19) / b.speed;
          if ('abcp'.includes(wave)) assert.ok(Math.abs(at - arrival) >= 1);
          if (wave === 'r') assert.ok(at < arrival - 8 / b.speed - 1 || at > arrival + 1.8);
          if ('ws'.includes(wave)) assert.ok(at < start + 0.7 || at > start + (wave === 's' ? 5 : 3.8));
        }
      }
    }
  }
  // Sunward Span opens with a solo blade. Snowtracks now opens on the crystal pincer.
  const b = new Battle(0, readSave(null, 'mage'));
  b.aim = 2;
  play(b, (b) => !!b.strikes.length);
  const first = b.strikes[0];
  assert.equal(first.type, 'wheel');
  assert.equal(first.x, 2);
  assert.ok(first.time > 1.7);
  b.aim = -2;
  play(b, (b) => first.time <= 0);
  assert.equal(first.x, 2);
  assert.equal(b.losses, 0);
  play(b, (b) => b.strikes.length === 2);
  assert.ok(b.strikes.every((s) => s.type === 'wheel' && Math.abs(s.x) - s.width > 1));
  const gapCoin = b.coins.find((c) => c.x === 0);
  assert.ok(Math.abs(gapCoin.d / b.speed - b.strikes[0].time) < 0.001);
});

test('later pairs leave a reachable outer gap and only warn once, with a follow-up after the pair', () => {
  for (const side of [-1, 1]) {
    const b = new Battle(8, readSave(null, 'ranger'));
    assert.ok(b.rolls.some((r) => r.pattern === 'flank'));
    assert.ok(b.rolls.some((r) => r.pattern === 'return'));
    b.x = edge * side;
    b.roll('flank', 1.28);
    const gap = b.coins[0].x;
    assert.equal(Math.sign(gap), -side);
    assert.ok(b.strikes.every((s) => Math.abs(s.x - gap) > s.width + 1));
    assert.equal(b.effects.filter((e) => e.sound === 'roll').length, 1);
    assert.ok(!b.effects.some((e) => e.sound === 'warning'));
    play(
      b,
      (b) => b.time > 0.5,
      (b) => (b.aim = b.x),
    );
    b.aim = gap;
    play(b, (b) => !b.strikes.length);
    assert.equal(b.gold, 3);
    assert.equal(b.losses, 0);
  }
});

test('a boss counter needs an active dodge and only empowers the next aimed shot', () => {
  for (const hero of classes) {
    const b = new Battle(4, readSave(null, hero));
    b.boss = b.spawn('titan', 0, 20);
    b.cooldown = 2;
    b.mark(3, 1.2, 0.25, 'slam');
    b.step(0.26);
    assert.equal(b.counterReady, false); // already outside
    b.mark(0, 1.2, 0.35, 'fire');
    b.step(0.08);
    b.aim = 3;
    b.step(0.28);
    assert.equal(b.counterReady, true);
    const boss = b.boss;
    assert.equal(boss.hp, boss.max);
    assert.ok(!b.effects.some((e) => e.sound === 'fire' || e.sound === 'hurt'));
    b.fire();
    assert.equal(b.bolts.length, 0); // out of lane
    b.x = 0;
    b.fire();
    assert.equal(b.counterReady, false);
    assert.equal(b.bolts.filter((bolt) => bolt.counter).length, 1);
    const shot = b.bolts[0];
    b.impact(shot);
    assert.ok(Math.abs(boss.hp - (boss.max * 0.93 - shot.power)) < 0.001);
    b.starTime = 2;
    b.aim = 0;
    b.mark(0, 1.2, 0.3, 'hex');
    b.step(0.05);
    b.aim = -3;
    b.step(0.26);
    assert.equal(b.counterReady, false);
  }
});

test('training scenery follows the gate, chest and spikes continuously and waits at a stopped lesson', () => {
  const b = new Battle(-1, readSave(null));
  const advance = (frames) => {
    for (let i = 0; i < frames; i++) {
      const before = b.distance;
      b.step(1 / 60);
      assert.ok(b.distance >= before && b.distance - before <= 5 / 60 + 1e-9);
    }
  };
  advance(60);
  assert.ok(Math.abs(b.distance - 5) < 1e-9);
  assert.equal(b.progress, 0);
  assert.ok(Math.abs(b.rows[0].d + b.distance - 14) < 1e-9);
  advance(180);
  const hold = b.distance;
  b.effects.length = 0;
  advance(60);
  assert.equal(b.distance, hold);
  assert.ok(b.motion.run < 0.001);
  assert.ok(!b.effects.some((e) => e.sound === 'step'));
  b.aim = -2.6;
  advance(90);
  assert.equal(b.lesson, 1);
  assert.ok(Math.abs(b.distance + b.units[0].d - 30) < 1e-9);
  advance(150);
  assert.ok(Math.abs(b.distance - 22) < 1e-9);
  b.aim = 2.6;
  play(b, (b) => b.lesson === 2);
  b.aim = -2.6;
  play(b, (b) => b.lesson === 3);
  const wall = b.distance + b.walls[0].d;
  advance(60);
  assert.ok(Math.abs(b.distance + b.walls[0].d - wall) < 1e-9);
  b.aim = 2.6;
  play(b, (b) => b.lesson === 4);
  b.aim = -2.6;
  play(b, (b) => b.lesson === 5);
  advance(180);
  assert.equal(b.relics[0].d, 3);
  const crystal = b.distance;
  advance(90);
  assert.equal(b.distance, crystal);
  assert.equal(b.lesson, 5);
});

test('stance tracks the paving, alternating knees bend and the hero plants both feet at rest', () => {
  const b = new Battle(0, readSave(null));
  const captain = new Captain();
  const sample = (phase, joint) => {
    b.motion.phase = phase;
    captain.pose(b, 0, 0xffffff);
    const foot = captain.joints[joint];
    return foot.localToWorld(foot.position.clone().set(0, -0.105, 0));
  };
  b.motion.run = 1;
  for (const [start, foot, other] of [
    [0, 'rightAnkle', 'leftAnkle'],
    [0.5, 'leftAnkle', 'rightAnkle'],
  ]) {
    const a = sample(start + 0.035, foot);
    const c = sample(start + 0.235, foot);
    assert.ok(Math.abs(c.z - a.z - stride * 0.2) < 0.01);
    assert.ok(Math.abs(a.y) < 0.01 && Math.abs(c.y) < 0.01);
    assert.ok(sample(start + 0.1, other).y > 0.24);
  }
  b.motion.run = 0;
  assert.ok(sample(0, 'rightAnkle').distanceTo(sample(0.78, 'rightAnkle')) < 1e-8);
  assert.ok(Math.abs(sample(0, 'leftAnkle').y) < 0.01);
  captain.mesh.geometry.dispose();
  captain.mesh.skeleton.dispose();
  captain.mesh.material.dispose();
});

test('all three equipped heroes attack on a real volley, with grounded feet and a recoverable pose', () => {
  const captain = new Captain();
  for (const hero of classes) {
    const s = readSave(null, hero);
    slots.forEach((slot, i) => {
      receive(s, { slot, level: 21, style: i % 3 });
      equip(s, i);
    });
    const b = new Battle(0, s);
    captain.dress(b);
    const mesh = captain.mesh;
    const { skinIndex, skinWeight, position } = mesh.geometry.attributes;
    assert.equal(skinIndex.count, position.count);
    assert.ok(skinIndex.array.every((j) => j < mesh.skeleton.bones.length));
    assert.equal(skinWeight.count, position.count);
    b.spawn('chest', 0, 20);
    b.step(1 / 60);
    assert.ok(b.bolts.length);
    const tip = () => {
      captain.pose(b, 0, 0xffffff);
      return captain.tip(b).clone();
    };
    const idle = tip();
    b.units = [];
    b.time += 0.078;
    const strike = tip();
    assert.ok(idle.distanceTo(strike) > 0.12, hero);
    b.time += 0.6;
    assert.ok(idle.distanceTo(tip()) < 0.001, hero);
  }
  captain.mesh.geometry.dispose();
  captain.mesh.skeleton.dispose();
  captain.mesh.material.dispose();
});

test('armor, parry and Sanctuary animate contact while misses and immunity stay quiet', () => {
  const b = new Battle(0, readSave(null, 'paladin'));
  const captain = new Captain();
  captain.dress(b);
  const pose = () => captain.pose(b, 0, 0xffffff);
  const { left, body } = captain.joints;
  b.mark(3, 1, 0.01, 'fire');
  b.step(0.02);
  assert.equal(b.motion.blockedAt, -Infinity);
  assert.equal(b.motion.injuredAt, -Infinity);
  b.hurt(1);
  assert.equal(b.motion.blockedAt, b.time);
  b.time += 0.05;
  pose();
  assert.ok(left.rotation.z < -0.48);
  const lastBlock = b.motion.blockedAt;
  b.hurt(2);
  assert.equal(b.motion.blockedAt, lastBlock);
  assert.equal(b.motion.injuredAt, -Infinity);
  b.ward = 0;
  b.guard = 0;
  b.time += 0.5;
  b.hurt(1);
  b.time += 0.05;
  pose();
  assert.ok(body.rotation.x > 0.18);
  assert.equal(b.motion.reaction(b.time, 'block'), 0);
  b.time += 0.5;
  b.starTime = 2;
  b.hurt(1);
  assert.equal(b.motion.blockedAt, b.time);
  assert.equal(b.motion.reaction(b.time, 'injury'), 0);
  captain.mesh.geometry.dispose();
  captain.mesh.skeleton.dispose();
  captain.mesh.material.dispose();
});

test('a chain cast keeps its discharge at each original point of contact', () => {
  const b = new Battle(0, readSave(null, 'mage'));
  b.spawn('redcap', 0, 8);
  b.spawn('redcap', 1, 10);
  assert.ok(b.use(0));
  const links = b.art.flashes.filter((f) => f.lightning);
  assert.equal(links.length, 2);
  assert.deepEqual(links[1].from, { x: 0, d: 8 });
  b.units[0].x = 3;
  assert.equal(links[0].x, 0);
  assert.equal(links[1].from.x, 0);
  for (let i = 0; i < 18; i++) b.step(1 / 60);
  assert.ok(!b.art.flashes.some((f) => f.lightning));
});

test('rapid volleys finish one attack gesture without lowering the bow between shots', () => {
  const motion = new Motion();
  motion.strike('ranger', 0);
  motion.strike('ranger', 0.07);
  assert.ok(motion.attack('ranger', 0.07) > 0.8);
  motion.strike('ranger', 0.245);
  assert.equal(motion.aiming(0.245), 1);
  assert.equal(motion.aiming(0.8), 0);
});

test('the Ranger bow animates in sync with a shot and recovers before the next one', () => {
  const b = new Battle(0, readSave(null, 'ranger'));
  const model = heroModel(true, b.hero, b.gear);
  const release = model.morphAttributes.position[0];
  assert.equal(release.count, model.attributes.position.count);
  assert.notDeepEqual(release.array, model.attributes.position.array);
  assert.ok(release.array.every(Number.isFinite));
  model.dispose();
  b.spawn('chest', 0, 22);
  b.step(1 / 60);
  assert.ok(b.effects.some((e) => e.sound === 'bow'));
  assert.equal(b.recoil, 1);
  assert.ok(b.bolts[0].d > 1.5 && b.bolts[0].x < 0);
  b.step(0.12);
  assert.ok(b.recoil > 0 && b.recoil < 0.4);
  b.units = [];
  b.step(0.13);
  assert.equal(b.recoil, 0);
});

test('duplicate drops pay once and never appear as new items', () => {
  const s = readSave(null);
  const b = new Battle(0, s);
  const it = { slot: 'armor', level: 2, style: 2 };
  receive(s, it);
  b.status = 'won';
  b.bank(s);
  b.bank(s);
  assert.equal(b.found, undefined);
  assert.equal(b.salvage, refund(it));
  assert.equal(s.gold, 40 + 35 + b.stars * 10 + refund(it));
  assert.equal(s.bag.length, 1);
  assert.equal(s.armor, -1);
});

test('Snowtracks leaves time for the coins, gap and full bat pack with human reaction delay and no Volley', () => {
  for (const delay of [21, 24, 27, 30]) {
    const b = new Battle(0, readSave(null, 'ranger'));
    const queued = new Map();
    let coins = 0,
      cleared = false,
      batReward = false,
      bats = 0;
    for (let frame = 0; b.time < 17 && frame < 60 * 22; frame++) {
      if (b.journey.prompt) assert.ok(b.choose(0));
      if (frame % 6 === 0) {
        const wall = b.walls[0],
          row = b.rows[0];
        const target = [...b.units].sort((a, c) => a.d - c.d || Math.abs(a.x - b.x) - Math.abs(c.x - b.x))[0];
        let aim = target?.x ?? b.x;
        if (row && row.d / b.speed < 1.25) aim = row.right.kind === 'mages' ? 2 : -2;
        if (wall && wall.d / b.speed < 2.7) aim = wall.x;
        const blades = b.strikes.filter((s) => s.type === 'wheel' && s.time < 1.15);
        if (blades.length) aim = blades.length === 2 ? 0 : -Math.sign(blades[0].x || 1) * 2.8;
        queued.set(frame + delay, aim);
      }
      if (queued.has(frame)) b.aim = queued.get(frame);
      const chasingBats = cleared ? b.units.filter((u) => u.kind === 'bat') : [];
      b.step(1 / 60);
      bats += chasingBats.filter((u) => u.hp <= 0 && u.d > 0).length;
      for (const e of b.effects) {
        if (e.sound === 'coin') coins++;
        if (e.text === 'Clear!') cleared = true;
        if (cleared && e.gain === 'gold' && e.text === '5g') batReward = true;
      }
      b.effects.length = 0;
    }
    assert.equal(coins, 5); // The pincer coin plus all four on the approach to the gap.
    assert.equal(cleared, true);
    assert.equal(bats, 6);
    assert.equal(batReward, true);
    assert.equal(b.losses, 0);
  }
});

test('only First Steps coaches the player, while active effect timers remain visible on campaign stages', () => {
  const scenarios = [
    [{ strikes: [{ x: 0, width: 1, time: 2 }] }, 'Move out of red!'],
    [{ walls: [{ x: 2, d: 12 }] }, 'Follow the coins'],
    [{ units: [{ kind: 'thief' }] }, 'Stop the thief!'],
    [{ units: [{ kind: 'chest' }] }, 'Aim at the chest'],
    [{ boss: { x: 3, boss: true } }, 'Line up with the Keeper'],
    [{ charge: 100 }, 'Tap the star'],
  ];
  for (const hero of classes) {
    const save = readSave(null, hero);
    for (const [state, prompt] of scenarios) {
      assert.equal(battleHint(Object.assign(new Battle(-1, save), state)).text, prompt);
      const campaign = Object.assign(new Battle(0, save), state);
      assert.deepEqual(battleHint(campaign), { text: '', danger: false });
    }
    save.trained = true;
    const stage = new Battle(1, save);
    assert.equal(battleHint(stage).text, '');
    stage.frost = 1.5;
    assert.equal(battleHint(stage).text, 'Frost · 2s');
    stage.charge = 100;
    stage.cast();
    assert.match(battleHint(stage).text, /^(Starfall|Volley|Sanctuary) · [45]s$/);
  }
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
      assert.ok(b.instruction.includes('crystal'));
      play(b, (b) => b.relics[0]?.d === 3);
      b.aim = 2.55;
      play(b, (b) => b.lesson === 6);
      assert.equal(b.use(0), false);
      b.aim = 0;
      play(b, (b) => Math.abs(b.x) < 0.15);
      assert.equal(b.use(0), true);
      play(b, (b) => b.lesson === 7);
      assert.equal(b.use(1), true);
      play(b, (b) => b.lesson === 8);
      assert.equal(b.charge, 100);
      b.aim = 0;
      b.cast();
      play(b, (b) => b.status === 'won');
      b.bank(save);
      assert.equal(save.weapon, -1);
      assert.equal(save.trained, true);
      assert.equal(b.xp, replay ? 0 : 38);
      assert.equal(save.xp, 38);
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

test('each campaign has 32 distinct maps and can finish with earned gold and found equipment', () => {
  const uniqueStages = new Set();
  const uniqueWaves = new Set();
  for (const key of classes) {
    const s = readSave(null, key);
    assert.equal(routes[key].length, 32);
    for (let n = 0; n < routes[key].length; n++) {
      const b = new Battle(n, s);
      assert.equal(unlocked(s), n);
      uniqueStages.add(b.chapter.name);
      uniqueWaves.add(b.chapter.waves);
      assert.equal(b.chapter, routes[key][n]);
      let time = 0,
        samples = 0,
        threatened = 0,
        gap = 0,
        longest = 0;
      play(
        b,
        (b) => b.status !== 'playing',
        (b) => {
          if (b.time < time) return;
          time = b.time + 0.19;
          if (!b.boss) {
            samples++;
            if (b.units.some(hostile)) {
              threatened++;
              gap = 0;
            } else longest = Math.max(longest, ++gap);
          }
          const row = b.rows[0],
            wall = b.walls[0],
            objective =
              b.units.find((u) => u.role === 'anchor' || u.channel) ??
              b.units.find((u) => ['chest', 'thief', 'totem'].includes(u.kind));
          if (b.journey?.channel || objective?.channel) b.use(0);
          if (wall && wall.d < 14) b.aim = wall.x;
          else if (row && row.d < 5) b.aim = row.right.kind === 'mages' ? 2.3 : -2.3;
          else if (b.relics[0]?.d < 6) b.aim = b.relics[0].x;
          else if (objective) b.aim = objective.x;
          else if (b.boss) b.aim = b.boss.x;
          else if (b.units.length) b.aim = b.units.reduce((a, u) => (u.d < a.d ? u : a)).x;
          if (b.journey?.signature.active) {
            answerSignature(b);
            return;
          }
          const reversal = b.journey?.reversal;
          if (reversal?.active) {
            b.aim = reversal.held ? reversal.target(b).x : reversal.x;
            if (reversal.held) b.use(0);
            return;
          }
          const moth = b.journey?.moth;
          if (moth?.time) {
            b.aim = moth.x;
            if (moth.aimed(b)) b.use(1);
          }
          if (b.journey?.sky.ready(b)) b.use(0);
          if (b.journey?.sky.ring?.d < 6) b.aim = b.journey.sky.ring.x;
          if (b.charge === 100 && (b.boss || b.travel < b.length * 0.55 || b.party < 15 || b.units.length >= 6))
            b.cast();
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
      // Sampled every 12 simulation frames. Gates and pickup trails alone
      // must not pass as combat, even on a perfect clear.
      assert.ok(threatened / samples >= 0.6, b.chapter.name + ' has too few enemies');
      assert.ok(longest / 5 <= 5, b.chapter.name + ' has a long enemy gap');
      b.bank(s);
      assert.equal(s.rotation, n + 1);
      assert.equal(s.bag.length, n + 1);
      assert.equal(b.found.slot, dropSlot(n));
      assert.equal(b.found.level, n + 2);
      s.bag.forEach((item, i) => {
        if (item.level > (s.bag[s[item.slot]]?.level ?? 0)) equip(s, i);
      });
      while (buy(s, [...upgrades].sort((a, b) => s[a] - s[b])[0])) {
        /* use the cheapest rank */
      }
    }
    assert.equal(stock(s)[0].level, 33);
    assert.equal(stock(s)[2].level, 34);
    assert.deepEqual(readSave(JSON.stringify(s), key), s);
  }
  assert.equal(uniqueStages.size, 96);
  assert.equal(uniqueWaves.size, 96);
});

test('legacy twelve-stage profiles unlock the garden and keep per-class progress, gear and trial times', () => {
  const old = {
    stars: Array(12).fill(3),
    gold: 782,
    power: 12,
    trained: true,
    weapon: 0,
    bag: [{ slot: 'weapon', level: 14, style: 2 }],
  };
  const roster = loadRoster(
    JSON.stringify({ ...old, active: 'ranger', ranger: { ...old, gold: 111 }, paladin: { stars: [1] } }),
  );
  for (const key of ['mage', 'ranger']) {
    const s = roster.profiles[key];
    assert.equal(unlocked(s), 12);
    assert.equal(new Battle(12, s).realm, 3);
    assert.deepEqual(s.stars, [...old.stars, ...Array(20).fill(0)]);
    assert.deepEqual(s.bag, old.bag);
    assert.equal(s.weapon, 0);
    assert.equal(s.power, 12);
    assert.deepEqual(s.trials, Array(8).fill(0));
  }
  assert.equal(roster.profiles.ranger.gold, 111);
  assert.equal(roster.profiles.mage.gold, 782);
  assert.equal(unlocked(roster.profiles.paladin), 1);
  roster.profiles.ranger.trials[1] = 19.71;
  assert.deepEqual(loadRoster(serialize(roster)), roster);
  const invalid = readSave(
    JSON.stringify({ trials: [0, -2, 41, '21', 20], bag: [{ slot: 'weapon', level: 35, style: 1 }] }),
  );
  assert.deepEqual(invalid.trials, [0, 0, 0, 0, 20, 0, 0, 0]);
  assert.equal(invalid.bag.length, 0);
});

test('every class visits eight worlds, with a native pack, reachable crystal and the right guardian', () => {
  assert.equal(worlds.length, 8);
  for (const key of classes) {
    assert.equal(new Set(heroes[key].realms).size, 8);
    for (const [stage, chapter] of routes[key].entries()) {
      const b = new Battle(stage, readSave(null, key));
      assert.equal(b.realm, heroes[key].realms[Math.floor(stage / 4)]);
      assert.equal(chapter.form === 'sovereign', stage % 4 === 3);
      if (stage % 4 === 3) assert.equal(chapter.boss, worlds[b.realm].boss);
      let pickups = 0;
      for (const [i, wave] of [...chapter.waves].entries()) {
        if (!'nNk'.includes(wave)) continue;
        b.wave(wave, 28, i);
        assert.ok(b.units.some((u) => u.kind === 'native'));
        const crystal = b.relics.pop();
        if (!crystal) continue;
        pickups++;
        const arrival = (b.offsets[i] + 28) / b.speed;
        for (const roll of b.rolls) {
          if (Math.abs(roll.at - arrival) > 1.05) continue;
          assert.equal(roll.pattern, 'split');
          assert.equal(crystal.x, 0);
        }
      }
      assert.ok(pickups >= 1, chapter.name);
    }
  }
});

test('guardian sequences leave reachable gaps for every beat, including enraged and delayed sweeps', () => {
  const signatures = new Set();
  for (let realm = 0; realm < worlds.length; realm++) {
    const signature = [];
    for (const hp of [1, 0.42, 0.2])
      for (const player of [-edge, 0, edge])
        for (let t = 0; t < 6; t++) {
          const turn = guardianTurn(realm, t, hp, player);
          signature.push(turn);
          assert.ok(turn.ward || turn.swarm || turn.hits.length);
          const beats = Object.groupBy(turn.hits, (h) => h.delay);
          let previous = 0;
          for (const hits of Object.values(beats).sort((a, b) => a[0].delay - b[0].delay)) {
            const { life, delay } = hits[0];
            assert.ok(life >= 1 && delay >= previous);
            assert.ok([-2.95, 0, 2.95].some((x) => hits.every((h) => Math.abs(x - h.x) > h.width + 0.1)));
            previous = life + delay;
          }
          assert.ok(turn.duration > previous);
        }
    signatures.add(JSON.stringify(signature));
  }
  assert.equal(signatures.size, 8);
});

test('all eight crystal powers apply on contact, expire on time and never change the stored loadout', () => {
  const s = readSave(null);
  const take = (realm) => {
    const b = new Battle(realm * 4, s);
    b.relics.push({ x: 0, d: 1 });
    b.relicStep(0.1, 1);
    assert.equal(b.relics.length, 0);
    assert.ok(b.effects.some((e) => e.sound === 'relic'));
    return b;
  };
  assert.equal(take(0).party, 8);
  const frost = take(1);
  assert.equal(frost.frost, 8);
  assert.equal(frost.guard, 2);
  const blaze = take(2);
  assert.equal(blaze.guard, 4);
  blaze.spawn('brute', 0, 18);
  blaze.fire();
  assert.equal(blaze.bolts[0].power, 2 * heroes.mage.damage);
  for (const dt of [1 / 60, 0.077, 0.8]) {
    const bloom = take(3);
    while (bloom.blessing > 0) bloom.relicStep(dt, 0);
    assert.equal(bloom.party, 10);
  }
  const clock = take(4);
  const toy = clock.spawn('native', 0, 20);
  clock.step(1 / 60);
  assert.equal(toy.age, 0);
  clock.relicStep(4, 0);
  clock.step(1 / 60);
  assert.ok(toy.age > 0);
  assert.equal(take(5).guard, 6);
  const moon = take(6);
  assert.equal(moon.charge, 100);
  moon.spawn('brute', 0, 18);
  moon.fire();
  assert.equal(moon.cooldown, heroes.mage.interval / 2);
  const eclipse = take(7);
  eclipse.spawn('brute', 0, 18);
  eclipse.fire();
  assert.equal(eclipse.bolts[0].power, 2 * heroes.mage.damage);
  assert.equal(eclipse.bolts[0].frost, true);
  assert.deepEqual(s, readSave(null));
});

test('puffcaps split once, and only the last spore pays the swarm bonus', () => {
  const b = new Battle(12, readSave(null));
  b.swarm(14, 18, 1);
  for (const u of [...b.units]) b.hit(u, u.hp);
  const children = b.units.filter((u) => u.small);
  assert.equal(children.length, 28);
  assert.ok(!b.effects.some((e) => e.gain === 'gold'));
  for (const u of children) b.hit(u, u.hp);
  assert.equal(b.units.length, 42);
  assert.equal(b.effects.filter((e) => e.text === '5g').length, 1);
});

function rematch(stage = 3, save = readSave(null)) {
  save.stars.fill(1, 0, stage + 1);
  const b = new Battle(stage, save, true);
  b.step(0);
  return b;
}

test('a ward shields the guardian until broken, while an unbroken garden bud heals the Duchess', () => {
  const b = rematch(19);
  b.bossTurn(b.boss);
  b.bossTurn(b.boss);
  assert.ok(b.shielded);
  const hp = b.boss.hp;
  b.hit(b.boss, 100);
  assert.equal(b.boss.hp, hp - 22);
  b.hit(b.totem, b.totem.hp);
  assert.equal(b.shielded, false);
  assert.ok(b.counterReady);
  b.hit(b.boss, 100);
  assert.equal(b.boss.hp, hp - 122);
  const garden = rematch(15);
  garden.bossTurn(garden.boss);
  garden.boss.hp *= 0.5;
  assert.ok(!garden.shielded);
  garden.totem.age = 3.35;
  garden.step(1 / 60);
  assert.equal(garden.totem, undefined);
  assert.ok(garden.boss.hp > garden.boss.max * 0.54);
});

test('trials require a cleared guardian, run from the portal and protect the crown only during immunity', () => {
  const s = readSave(null);
  assert.equal(new Battle(3, s, true).trial, false);
  s.stars[0] = 3;
  assert.equal(new Battle(0, s, true).trial, false);
  const b = rematch();
  assert.equal(b.boss.kind, 'sovereign');
  assert.equal(b.trial, true);
  assert.equal(b.rolls.length, 0);
  b.guard = 50;
  b.starTime = 1;
  b.hurt(5);
  assert.equal(b.lives, crownLives);
  b.starTime = 0;
  b.hurt(5);
  b.hurt(5);
  assert.equal(b.lives, crownLives - 1);
  assert.equal(b.guard, 45);
  for (let i = 1; i < crownLives; i++) {
    b.ward = 0;
    b.hurt(5);
  }
  assert.equal(b.status, 'lost');
  assert.equal(b.lives, 0);
  const slow = rematch();
  slow.time = trialLimit;
  slow.step(1 / 60);
  assert.equal(slow.status, 'lost');
  assert.equal(slow.time, trialLimit);
});

test('Crown Trials keep the fastest record, pay 100g once, and never reroll loot, stars or the vendor', () => {
  const s = readSave(null, 'ranger');
  for (const [time, expected, bonus] of [
    [25, 25, 100],
    [29, 25, 0],
    [21, 21, 0],
  ]) {
    const b = rematch(3, s);
    const before = structuredClone(s);
    b.time = time;
    b.hit(b.boss, b.boss.hp);
    b.bank(s);
    b.bank(s);
    before.gold += 20 + bonus;
    before.xp += 50;
    before.trials[1] = expected;
    assert.deepEqual(s, before);
    assert.equal(b.record, time === expected);
    assert.equal(b.stars, 0);
  }
});

test('only defeated enemies earn XP, including casts, and defeat banks it once', () => {
  const s = readSave(null);
  const b = new Battle(0, s);
  const missed = b.spawn('imp', 3, 0.01);
  b.step(1 / 60);
  assert.equal(missed.hp, 0);
  for (const kind of ['chest', 'totem']) {
    const u = b.spawn(kind, 0, 7);
    b.hit(u, u.hp);
  }
  assert.equal(b.xp, 0);
  assert.equal(b.kills, 0);
  const first = b.spawn('imp', 0, 8);
  b.hit(first, 1);
  assert.equal(b.xp, 0);
  b.hit(first, 100);
  b.hit(first, 100);
  assert.equal(b.xp, 3);
  b.spawn('thief', 0, 8);
  b.spawn('brute', 0, 8);
  b.charge = 100;
  b.cast();
  assert.equal(b.kills, 3);
  assert.equal(b.xp, 19);
  b.bank(s);
  assert.equal(s.xp, 0);
  b.status = 'lost';
  b.bank(s);
  b.bank(s);
  assert.equal(s.xp, 19);
  assert.equal(available(s), 0);
});

test('old profiles only receive credit for known kills once, and XP stays with its hero', () => {
  const roster = loadRoster(
    JSON.stringify({
      trained: true,
      stars: [1, 2, 3, 2],
      trials: [8.3],
      ranger: { trained: true },
      paladin: { stars: [3] },
    }),
  );
  const { mage, ranger, paladin } = roster.profiles;
  assert.equal(mage.xp, 38 + 3 * 30 + 50 + 50);
  assert.equal(ranger.xp, 38);
  assert.equal(paladin.xp, 30);
  assert.ok(learn(ranger, 'trail'));
  assert.equal(learn(mage, 'trail'), false);
  assert.deepEqual(loadRoster(serialize(roster)), roster);
  assert.deepEqual(readSave('{"xp":-30,"talents":["rime"]}').talents, []);
  assert.deepEqual(readTalents('mage', 38, ['mark', 'nova', 'rime', 'rime', 'orbit']), ['rime']);
});

test('training and a 685 XP win leave a fresh hero at level two with a single point', () => {
  const hero = readSave('{"trained":true}');
  const b = new Battle(0, hero);
  b.xp = 685;
  b.status = 'won';
  b.bank(hero);
  assert.equal(progress(hero.xp).level, 2);
  assert.equal(available(hero), 1);
  assert.equal(progress(3800).level, 4);
  assert.ok(progress(18000).level < 16);
  assert.equal(progress(33000).level, 16);
});

test('changing the XP curve keeps levels, progress, overflow, skills and wallets once per hero', () => {
  const roster = loadRoster(
    JSON.stringify({
      gold: 892,
      xp: 723,
      talents: ['orbit', 'starburst'],
      ranger: { xp: 429, talents: ['trail'] },
      paladin: { xp: 17025 },
    }),
  );
  const { mage, ranger, paladin } = roster.profiles;
  assert.equal(mage.gold, 892);
  assert.equal(progress(mage.xp).level, 4);
  assert.ok(Math.abs(progress(mage.xp).percent - (293 / 360) * 100) < 0.1);
  assert.deepEqual(mage.talents, ['orbit', 'starburst']);
  assert.equal(available(mage), 0);
  assert.equal(progress(ranger.xp).level, 3);
  assert.deepEqual(ranger.talents, ['trail']);
  assert.equal(progress(paladin.xp).level, 16);
  assert.equal(progress(paladin.xp).current, 25);
  assert.deepEqual(loadRoster(serialize(roster)), roster);
});

test('each even level earns exactly one point and every path can be learned and refunded for free', () => {
  const s = readSave(null);
  for (let level = 1; level <= 16; level++) {
    const bar = progress(s.xp);
    assert.equal(bar.level, level);
    assert.equal(available(s), Math.floor(level / 2));
    if (level === 16) break;
    s.xp += bar.needed - 1;
    assert.equal(progress(s.xp).level, level);
    s.xp++;
  }
  assert.equal(progress(s.xp + 100000).level, 16);
  const ids = new Set();
  for (const hero of classes) {
    for (const path of trees[hero]) {
      const save = readSave(JSON.stringify({ xp: s.xp, gold: 234 }), hero);
      const [first, second, third] = path.nodes.map((n) => n.id);
      assert.equal(skillState(save, second), 'locked');
      assert.equal(learn(save, third), false);
      for (const node of path.nodes) {
        assert.ok(learn(save, node.id));
        ids.add(node.id);
        assert.equal(learn(save, node.id), false);
        assert.ok(skillTree(save, node.id).includes(node.text));
      }
      assert.equal(unlearn(save, first), false);
      assert.equal(unlearn(save, second), false);
      assert.equal(available(save), 5);
      assert.deepEqual(readSave(JSON.stringify(save), hero), save);
      for (const id of [third, second, first]) assert.ok(unlearn(save, id));
      assert.equal(save.gold, 234);
      assert.equal(available(save), 8);
      assert.equal(unlearn(save, first), false);
    }
  }
  assert.equal(ids.size, 27);
});

function build(hero, ...branches) {
  const s = readSave('{"xp":6000}', hero);
  for (const branch of branches) for (const node of trees[hero][branch].nodes) assert.ok(learn(s, node.id));
  return new Battle(0, s);
}

function hitGate(b, kind) {
  b.step(0);
  b.rows[0].left = { kind, amount: 5 };
  b.rows[0].d = 0;
  b.step(1 / 60);
}

test('Battlemage paths extend chill, boost splash and Starfall, and channel gate and crystal energy', () => {
  const b = build('mage', 0, 1);
  const chest = b.spawn('chest', 0, 8);
  b.hit(chest, chest.hp);
  assert.equal(b.frost, 11);
  const target = b.spawn('brute', 0, 9),
    splash = b.spawn('brute', 1.8, 9);
  b.impact({ target, power: 10, frost: true, counter: false });
  assert.equal(splash.hp, splash.max - 6.5);
  assert.equal(splash.chill, 3);
  const boss = b.spawn('titan', 0, 12);
  b.frost = 0;
  b.charge = 100;
  b.cast();
  assert.equal(b.frost, 5);
  assert.equal(boss.hp, boss.max * 0.85);
  const mage = build('mage', 2);
  hitGate(mage, 'power');
  assert.equal(mage.haste, 8);
  mage.hit(mage.spawn('imp', 0, 15), 200);
  assert.equal(mage.charge, 10);
  mage.collectRune(0);
  assert.equal(mage.charge, 30);
});

test('Ranger paths reward gap coins and dodges, pierce extra targets, and imbue shots on a pack clear', () => {
  const b = build('ranger', 0, 1);
  b.coins.push({ x: 0, d: 0 });
  b.walls.push({ x: 0, d: 0 });
  b.step(1 / 60);
  assert.equal(b.charge, 11);
  assert.equal(b.guard, 1);
  b.strikes.push({ x: 3, time: 0.01, life: 1, width: 1, type: 'hex', targeted: true });
  b.step(1 / 60);
  assert.equal(b.charge, 23);
  const line = [9, 10, 11, 12].map((d) => b.spawn('brute', 0, d));
  b.impact({ target: line[0], power: 10, counter: false, frost: false });
  assert.deepEqual(
    line.map((u) => u.max - u.hp),
    [10, 9.5, 9.5, 0],
  );
  const boss = b.spawn('titan', 0, 15);
  b.impact({ target: boss, power: 1, counter: true, frost: false });
  assert.equal(boss.hp, boss.max - 1 - boss.max * 0.09);
  const cold = build('ranger', 2);
  cold.swarm(1, 12, 1);
  cold.hit(cold.units[0], 200);
  assert.equal(cold.frost, 3);
  const brute = cold.spawn('brute', 0, 8);
  cold.hit(brute, 1, true);
  cold.hit(brute, 10);
  assert.equal(brute.hp, brute.max - 12.5);
  cold.charge = 100;
  cold.cast();
  assert.equal(cold.frost, 5);
});

test('Paladin paths reward blocking and rescues, lengthen cleave and empower every fourth wave', () => {
  const b = build('paladin', 0, 2);
  hitGate(b, 'mages');
  assert.equal(b.guard, 3);
  b.hurt(3);
  assert.equal(b.ward, 0.85);
  b.hit(b.spawn('thief', 0, 10), 300);
  assert.equal(b.party, 11);
  b.ward = 0;
  b.hurt(2);
  b.charge = 100;
  b.cast();
  assert.equal(b.guard, 5);
  assert.equal(b.party, 10);
  b.swarm(1, 15, 1);
  b.hit(b.units.at(-1), 200);
  assert.equal(b.charge, 8);
  const heavy = build('paladin', 1);
  const target = heavy.spawn('brute', 0, 10);
  const other = heavy.spawn('brute', 0, 13);
  heavy.impact({ target, power: 10, frost: false, counter: false });
  assert.equal(other.hp, other.max - 9);
  for (let wave = 1; wave <= 4; wave++) {
    heavy.bolts = [];
    heavy.fire();
    assert.equal(heavy.bolts[0].power, heroes.paladin.damage * (wave === 4 ? 1.3 : 1));
  }
});

test('all four rune pairs are reachable, choices freeze combat and travel stays monotonic', () => {
  const seen = new Set();
  for (let rotation = 0; rotation < 4; rotation++) {
    const save = readSave(null);
    save.stars[0] = 1; // A replay includes the full detour menu.
    save.rotation = rotation;
    const b = new Battle(0, save);
    b.journey.fork();
    b.charge = 100;
    b.step(1 / 60);
    b.cast();
    assert.equal(b.time, 0);
    assert.equal(b.charge, 100);
    assert.equal(b.use(1), false);
    assert.equal(b.choose(99), false);
    assert.ok(b.choose(0));
    assert.equal(b.journey.segment, 'road');
    assert.equal(b.journey.route, 'village');
    b.journey.camp();
    assert.ok(b.choose(0));
    const [first, partner] = b.journey.runes;
    assert.equal(pairs.find(([k]) => k === first)[1], partner);
    seen.add(first);
    assert.equal(b.ability, awakenings.mage.name);
    assert.equal(new Battle(0, save).journey.runes.size, 0);
    assert.equal(b.journey.segment, 'village');
    assert.equal(b.journey.prompt, undefined);
    b.journey.step(b, b.journey.duration);
    assert.equal(b.journey.segment, 'ambush');
    b.journey.step(b, b.journey.duration);
    assert.equal(b.journey.prompt.kind, 'detour');
    const before = b.progress;
    if (b.journey.stop === 'trader') {
      assert.equal(b.choose(0), false);
      assert.ok(b.choose(1));
    } else assert.ok(b.choose(0));
    assert.ok(b.progress >= before);
    assert.equal(b.choose(0), false);
  }
  assert.equal(seen.size, 4);
});

test('interrupt flares follow live casters and the first technique targets the nearest one in lane', () => {
  for (const hero of classes) {
    const b = new Battle(1, readSave(null, hero));
    const j = b.journey;
    const caster = j.spawn(b, 'healer', 2.6, 16);
    const near = j.spawn(b, 'summoner', 2.6, 13);
    b.spawn('imp', 2.6, 6);
    assert.equal(castTime(b, near), 2.5);
    assert.equal(interruptCue(b), undefined);
    b.x = b.aim = 2.6;
    near.channel = 0.85;
    assert.equal(interruptCue(b), 'late');
    near.hidden = true;
    assert.equal(castTime(b, near), 0);
    assert.equal(interruptCue(b), 'casting');
    near.hidden = false;
    assert.equal(techniqueTarget(b), near);
    assert.ok(b.use(0));
    assert.equal(castTime(b, near), 0);
    assert.equal(interruptCue(b), undefined);
    assert.equal(j.precision, 1);
    caster.hp = 0;
    assert.equal(castTime(b, caster), 0);
  }
});

test('techniques need aim, interrupt a real cast once and honor their cooldowns', () => {
  for (const hero of classes) {
    const b = new Battle(1, readSave(null, hero));
    const caster = b.journey.spawn(b, 'summoner', 2.6, 15);
    assert.equal(b.use(0), false);
    assert.equal(b.art.cool[0], 0);
    b.aim = b.x = 2.6;
    assert.ok(b.use(0));
    assert.equal(b.art.cool[0], techniques[hero][0].seconds);
    assert.equal(b.use(0), false);
    assert.equal(caster.channel, 0);
    assert.equal(b.journey.interrupts, 1);
    assert.ok(b.counterReady);
    b.losses = 2;
    const party = b.party;
    assert.ok(b.use(1));
    assert.equal(b.use(1), false);
    if (hero === 'mage') assert.ok(b.ward > 1 && b.x !== 2.6);
    if (hero === 'ranger') assert.equal(b.art.fields[0].type, 'trap');
    if (hero === 'paladin') assert.equal(b.party, party + 2);
    b.art.step(b, 16);
    assert.deepEqual(b.art.cool, [0, 0]);
  }
});

test('a cage saves villagers, a goblin reveals the spider and a dead spider cannot follow the party', () => {
  const b = new Battle(0, readSave('{"stars":[1]}', 'ranger'));
  const j = b.journey;
  j.fork();
  b.choose(1);
  const cage = j.spawn(b, 'cage', 0, 9);
  const count = b.party;
  b.hit(cage, cage.max);
  assert.equal(b.party, count + 2);
  assert.equal(b.kills, 0);
  const goblin = j.spawn(b, 'goblin', 0, 15);
  b.hit(goblin, goblin.max);
  assert.equal(b.gold, 60);
  j.camp();
  b.choose(0);
  assert.equal(j.segment, 'vault');
  j.step(b, j.duration);
  j.step(b, j.duration);
  assert.equal(j.stop, 'spider');
  b.choose(0);
  j.step(b, 1 / 60);
  assert.equal(j.target.role, 'spider');
  const web = b.units.find((u) => u.role === 'web');
  assert.equal(b.party, count - 1);
  b.hit(web, web.max);
  assert.equal(b.party, count + 2);
  const spider = j.target;
  b.hit(spider, spider.max + 100);
  assert.equal(j.target, undefined);
  j.step(b, 1 / 60);
  assert.equal(j.segment, 'chase');
  assert.equal(b.gold, 150);
  assert.ok(!b.units.length && !b.strikes.length);
});

test('shrine and trader affect only the current expedition and the caravan never spends the saved wallet', () => {
  for (const rotation of [0, 1]) {
    const save = readSave('{"gold":120}');
    save.rotation = rotation;
    const b = new Battle(0, save);
    b.gold = 37;
    b.journey.offer(b.gold);
    assert.equal(b.journey.stop, rotation ? 'shrine' : 'trader');
    assert.ok(b.choose(0));
    assert.equal(save.gold, 120);
    assert.equal(b.gold, rotation ? 37 : 7);
    assert.equal(b.guard, rotation ? 0 : 5);
    assert.equal(b.charge, rotation ? 0 : 100);
    assert.equal(b.journey.cursed, !!rotation);
    assert.equal(b.power, rotation ? 65 : 0);
    assert.ok(!b.choose(0));
  }
});

test('seals stop burst skips, Ruin can be interrupted and missed casts exhaust real diamonds', () => {
  const b = new Battle(5, readSave(null));
  const j = b.journey;
  j.enter('boss');
  b.boss = b.spawn('drake', 0, 13);
  const boss = b.boss;
  for (const phase of [2, 3]) {
    b.hit(boss, 2 * boss.max);
    j.step(b, 0.01);
    assert.ok(j.sealed);
    assert.equal(j.phase, phase);
    const hp = boss.hp;
    b.hit(boss, 100);
    assert.equal(boss.hp, hp);
    const seals = b.units.filter((u) => u.hp > 0 && u.role === 'anchor');
    assert.equal(seals.length, 2);
    for (const seal of seals) b.hit(seal, seal.hp);
    j.step(b, 0.01);
    assert.ok(!j.sealed && b.counterReady);
    assert.equal(b.kills, 0);
  }
  assert.equal(j.startChannel(b), false);
  assert.equal(j.startChannel(b), true);
  assert.ok(b.use(0));
  assert.equal(j.channel, 0);
  b.starTime = 8;
  for (let n = 0; n < j.limit; n++) {
    b.time += 10;
    j.startChannel(b);
    j.startChannel(b);
    j.step(b, 4);
    assert.equal(j.mistakes, n + 1);
  }
  assert.equal(b.status, 'lost');
});

test('elemental runes interact on impact and summons expire', () => {
  const b = new Battle(1, readSave(null, 'ranger'));
  const a = b.spawn('brute', -2.7, 10);
  const other = b.spawn('brute', 2.7, 10);
  b.journey.runes.add('ice');
  b.journey.runes.add('storm');
  const bolt = { target: a, power: 1, trigger: true, frost: true, counter: false };
  b.impact(bolt);
  assert.ok(other.chill > 0 && other.hp < other.max);
  b.journey.runes.clear();
  b.journey.runes.add('venom');
  b.journey.runes.add('flame');
  b.impact({ ...bolt, frost: false, burst: true });
  assert.ok(b.art.fields.some((f) => f.type === 'cloud'));
  b.journey.runes.clear();
  b.journey.runes.add('souls');
  b.kills = 3;
  b.art.killed(b);
  assert.equal(b.art.spirits[0].kind, 'shade');
  b.art.step(b, 10);
  assert.equal(b.art.spirits.length, 0);
  b.journey.runes.clear();
  b.journey.runes.add('split');
  b.journey.runes.add('blast');
  for (let i = 0; i < 4; i++) b.art.armed(b, { ...bolt });
  assert.equal(b.bolts.filter((x) => x.echo).length, 8);
  assert.ok(b.bolts.slice(-2).every((x) => x.burst));
});

test('old legendary items gain powers only when equipped, including a single non-duplicating rewind', () => {
  const s = readSave(null, 'ranger');
  for (const slot of slots) {
    receive(s, { slot, style: 1, level: 12 });
    assert.ok(legend(s.bag.at(-1)));
  }
  assert.equal(new Battle(0, s).art.legendary.size, 0);
  for (let i = 0; i < 8; i++) equip(s, i);
  const b = new Battle(0, readSave(JSON.stringify(s), 'ranger'));
  assert.equal(b.art.legendary.size, 8);
  const before = b.party;
  b.art.step(b, 0.01);
  b.time = 3.1;
  b.x = 2.3;
  b.art.step(b, 0.01);
  b.gold = 125;
  b.xp = 99;
  b.guard = 0;
  b.hurt(100);
  assert.equal(b.x, 0);
  assert.equal(b.party, before);
  assert.equal(b.status, 'playing');
  assert.equal(b.gold, 125);
  assert.equal(b.xp, 99);
  assert.ok(b.art.fields.some((f) => f.type === 'trail'));
  b.kills = 5;
  b.art.killed(b);
  assert.equal(b.art.spirits[0].kind, 'archer');
  b.guard = 0;
  b.ward = 0;
  b.hurt(2);
  assert.ok(b.art.spirits.some((s) => s.kind === 'skeleton'));
  b.ward = 0;
  b.hurt(100);
  assert.equal(b.status, 'lost');
});

test('elite roles have their own art and the offline guide includes all builds and encounter tactics', () => {
  const guide = fieldGuide('mage', false);
  for (const [role, [name]] of Object.entries(tactics)) {
    const mesh = trailModel(role);
    assert.ok(mesh.getAttribute('position').count > 20);
    mesh.dispose();
    assert.ok(guide.includes(name), name);
  }
  for (const item of [
    ...Object.values(runes),
    ...Object.values(techniques).flat(),
    ...Object.values(awakenings),
  ]) {
    assert.ok(guide.includes(item.name), item.name);
  }
});

test('every hero takes a live rune early, combines at camp and fights before the detour', () => {
  for (const hero of classes) {
    for (let stage = 0; stage < chapters.length; stage++) {
      const b = new Battle(stage, readSave(null, hero));
      const j = b.journey;
      b.ward = 100; // Ignore red strikes while independently exercising the encounter.
      play(b, () => j.liveFork);
      if (stage >= 5 && stage % 4 === 1) {
        assert.ok(j.ambush.outcome && !j.ambushed);
        assert.ok(b.time >= 4 && b.time < 15);
      } else if (stage >= 6 && stage % 4 === 2) {
        assert.ok(j.sky.offered && !j.sky.egg && !j.sky.flying);
        assert.ok(b.time >= 4.7 && b.time < 5);
      } else assert.ok(b.time >= 4 && b.time < 5);
      const before = b.travel;
      b.step(1 / 60);
      assert.ok(b.travel > before);
      assert.ok(j.lockRoute(b, stage % 2));
      assert.equal(j.prompt, undefined);
      assert.equal(j.segment, 'road');
      assert.equal(j.runes.size, 1);
      play(b, () => !!j.prompt);
      assert.equal(j.prompt.kind, 'camp');
      assert.ok(b.choose(stage % 3));
      assert.equal(j.runes.size, 2);
      assert.ok(j.runes.has(j.echo));
      assert.equal(j.segment, stage % 2 ? 'vault' : 'village');
      assert.equal(j.prompt, undefined);
      play(b, () => b.art.echoCount || j.elapsed > 1);
      assert.equal(b.art.echoCount, 1);
    }
  }
});

test('a late exit earns one perfect dodge and primes the paired spell, immunity and camping do not', () => {
  const b = new Battle(0, readSave(null));
  b.journey.echo = 'storm';
  b.art.cool = [4, 3];
  b.mark(0, 1, 0.41, 'fire');
  b.step(0.01);
  b.x = b.aim = 2.5;
  for (let i = 0; i < 26; i++) b.step(1 / 60);
  assert.equal(b.perfects, 1);
  assert.ok(b.art.cool[0] < 2.6);
  b.spawn('brute', 0, 12);
  for (let i = 0; i < 36; i++) b.step(1 / 60);
  assert.equal(b.art.echoCount, 1);
  b.mark(0, 1, 0.1, 'fire');
  b.step(0.12);
  b.starTime = 1;
  b.mark(b.x, 1, 0.1, 'fire');
  b.step(0.02);
  b.x = b.aim = 0;
  b.step(0.1);
  assert.equal(b.perfects, 1);
});

test('each kingdom has a solvable seal challenge, with no boss burst skip or kill credit', () => {
  const challenges = new Set();
  for (let stage = 0; stage < chapters.length; stage += 4) {
    const b = new Battle(stage, readSave(null));
    const j = b.journey;
    challenges.add(j.rite.spec.name);
    j.enter('boss');
    const boss = (b.boss = b.spawn('titan', 0, 13));
    b.hit(boss, 2 * boss.max);
    j.step(b, 0.01);
    assert.ok(j.sealed);
    const hp = boss.hp;
    let broken = 0;
    while (j.sealed && broken < 4) {
      const target = b.units.find((u) => u.hp > 0 && u.role === 'anchor');
      assert.ok(target);
      b.x = target.x;
      if (target.veil) {
        b.hit(target, 1e6);
        assert.equal(target.hp, target.max);
        j.step(b, 0.44);
      }
      b.hit(target, 1e6);
      assert.ok(target.hp <= 0);
      broken++;
      j.step(b, 0.02);
    }
    assert.equal(broken, [2, 2, 2, 3, 1, 3, 3, 2][b.realm]);
    assert.ok(!j.sealed && b.counterReady && j.mistakes === 0);
    assert.equal(b.kills, 0);
    assert.equal(boss.hp, hp);
    assert.ok(!b.strikes.some((s) => s.vent));
  }
  assert.equal(challenges.size, 8);
});

test('vault cache requires a continuous hold and pays once, a village lantern protects one diamond', () => {
  const b = new Battle(0, readSave(null));
  const j = b.journey;
  j.enter('boss');
  j.secret = true;
  b.boss = b.spawn('titan', 0, 13);
  b.hit(b.boss, 2 * b.boss.max);
  j.step(b, 0.01);
  const gold = b.gold;
  b.x = j.rite.cache;
  j.step(b, 0.63);
  b.x = -3;
  j.step(b, 0.1);
  b.x = j.rite.cache;
  j.step(b, 0.3);
  assert.equal(b.gold, gold);
  j.step(b, 0.55);
  j.step(b, 1);
  assert.equal(b.gold, gold + 35);
  assert.equal(j.rite.cache, undefined);
  const v = new Battle(0, readSave(null));
  const a = v.journey;
  a.route = 'village';
  a.enter('chase');
  a.rescued = 2;
  a.elapsed = a.duration - 0.01;
  a.step(v, 0.1);
  assert.ok(a.lantern);
  v.boss = v.spawn('titan', 0, 13);
  for (const expected of [0, 1]) {
    v.time += 10;
    a.startChannel(v);
    a.startChannel(v);
    a.step(v, 4);
    assert.equal(a.mistakes, expected);
    assert.ok(!a.lantern);
  }
});

test('a vow only pays on a win, once per hero, stage and crest, and preserves legacy saves', () => {
  const s = readSave('{"stars":[2]}');
  assert.equal(new Battle(1, s, false, 2).mastery, undefined);
  for (const [vow, expected] of [
    [0, 80],
    [0, 0],
    [1, 80],
    [2, 80],
  ]) {
    const b = new Battle(0, s, false, vow);
    const m = b.mastery;
    if (vow === 0) b.perfects = 2;
    if (vow === 1) assert.equal(b.journey.limit, 1);
    if (vow === 2) {
      b.journey.enter('ambush');
      for (const elapsed of [2, 5, 15]) {
        b.journey.elapsed = elapsed;
        m.step(b, 0.01);
        b.x = m.star.x;
        m.step(b, 2.9);
      }
      assert.equal(m.caught, 3);
    }
    b.status = 'won';
    b.bank(s);
    assert.equal(m.earned, expected);
    const gold = s.gold;
    b.bank(s);
    assert.equal(s.gold, gold);
  }
  assert.equal(readSave(JSON.stringify(s)).crests[0], 7);
  assert.equal(readSave('{"stars":[1,0],"crests":[0,7]}').crests[1], 0);
  const fresh = readSave('{"stars":[2]}', 'ranger');
  const loss = new Battle(0, fresh, false, 0);
  loss.perfects = 2;
  loss.status = 'lost';
  loss.bank(fresh);
  assert.equal(fresh.crests[0], 0);
});

test('the three vault idols stack risk and treasure, while beacon catches remove the threat', () => {
  for (const route of ['vault', 'village']) {
    const b = new Battle(5, readSave(null));
    const j = b.journey;
    j.route = route;
    j.enter('ambush');
    assert.equal(j.room, route);
    const x = j.crossing;
    const guard = b.guard;
    for (let k = 0; k < 3; k++) {
      b.strikes = [];
      b.units = [];
      j.elapsed = 0.1 + 7.3 * k;
      x.step(j, b, 0.01);
      assert.ok(x.drop && x.drop.vault === (route === 'vault'));
      b.x = x.drop.x;
      j.elapsed += 3;
      const gold = b.gold;
      x.step(j, b, 3);
      assert.equal(x.drop, undefined);
      assert.equal(x.collected, k + 1);
      assert.equal(j.goal.met, k >= 1);
      if (route === 'vault') {
        assert.equal(b.gold - gold, (k + 1) * 10);
        assert.equal(b.strikes.length, k + 1);
        // Even the last double sweep leaves a free lane at each impact.
        assert.ok(b.strikes.filter((s) => !s.delay).length <= 2);
      } else {
        assert.ok(!b.units.some((u) => u.hp > 0));
        assert.equal(b.guard, guard + k + 1);
      }
    }
  }
});

test('a rail bank stuns the row and recharges, and shades only attack near the aim lane', () => {
  const b = new Battle(0, readSave(null));
  const j = b.journey;
  j.runes.add('bounce');
  j.echo = 'bounce';
  const t = b.spawn('brute', 2.72, 11);
  const other = b.spawn('imp', -2.64, 12);
  const shot = { target: t, power: 1, counter: false, frost: false };
  b.art.armed(b, shot);
  assert.ok(!t.stun && !other.stun);
  b.x = 2.72;
  b.art.armed(b, shot);
  assert.ok(other.stun > 0);
  const f = new Battle(0, readSave(null));
  const enemy = f.spawn('brute', -2.5, 11);
  f.journey.runes.add('souls');
  f.kills = 3;
  f.art.killed(f);
  f.art.step(f, 0.1);
  assert.equal(f.bolts.length, 0);
  f.x = enemy.x;
  f.time = 1;
  f.art.step(f, 1);
  assert.equal(f.bolts[0].target, enemy);
});

test('chapter goals reward specific play and completing a world unlocks wings only for that world', () => {
  const save = readSave(null);
  for (let stage = 0; stage < 4; stage++) {
    const b = new Battle(stage, save);
    const j = b.journey;
    b.status = 'won';
    b.party = 10;
    b.losses = 1;
    j.route = 'vault';
    assert.equal(b.stars, 2);
    b.perfects = 2;
    assert.equal(b.stars, stage === 3 ? 3 : 2);
    j.secret = true;
    j.crossing.collected = 2;
    j.interrupts = 1;
    if (stage === 0 || stage === 2) assert.equal(b.stars, 2, 'a stray interrupt no longer earns the third star');
    if (stage === 0) j.sky.rings = 2;
    if (stage === 1) {
      assert.equal(j.goal.name, 'Break both locks');
      j.breakout.hits = 1;
      assert.equal(b.stars, 2);
      j.breakout.hits = 2;
    }
    if (stage === 2) j.crossing.collected = 3;
    assert.equal(b.stars, 3);
    b.bank(save);
  }
  assert.ok(new Battle(3, save, true).winged);
  assert.ok(new Battle(0, save).winged);
  assert.ok(!new Battle(4, save).winged);
});

test('mirror shortcut ignores ordinary damage, punishes decoys and gives a single higher-level drop for perfect play', () => {
  for (const interrupts of [0, 1, 2, 3]) {
    const s = readSave(null);
    const b = new Battle(3, s);
    const j = b.journey;
    j.route = 'vault';
    j.enter('ambush');
    j.offer(0);
    assert.ok(b.choose(2));
    assert.equal(j.segment, 'rift');
    const r = j.rift;
    for (let step = 0; step < 3; step++) {
      j.step(b, 0.03);
      assert.ok(r.ready && !r.gold);
      b.x = r.lane;
      assert.equal(interruptCue(b), undefined);
      if (step >= interrupts) {
        assert.ok(b.use(0));
        assert.ok(!r.ready && !b.use(0));
      }
      j.step(b, 3.27);
      if (step < interrupts) {
        assert.ok(r.gold);
        b.x = r.lane < 0 ? 3 : -3;
        assert.equal(b.use(0), false);
        assert.equal(interruptCue(b), undefined);
        b.x = r.lane;
        assert.equal(interruptCue(b), r.shining(j) ? 'late' : 'casting');
        assert.ok(b.use(0));
        assert.equal(interruptCue(b), undefined);
        assert.ok(!b.use(0));
      }
      j.step(b, 1.905);
    }
    assert.equal(r.score, interrupts);
    assert.equal(r.outcome, interrupts >= 2 ? 'opened' : 'closed');
    assert.equal(j.segment, interrupts >= 2 ? 'boss' : 'chase');
    assert.equal(j.mistakes, Number(interrupts < 2));
    if (interrupts === 3) assert.equal(b.charge, 100);
    assert.ok(!b.strikes.length && !b.units.length);
    b.status = 'won';
    b.bank(s);
    assert.equal(s.bag.length, 1);
    assert.equal(b.found.level, interrupts === 3 ? 6 : 5);
  }
});

test('guardian routes use one final defence and steering through cloud rings rewards three boosts', () => {
  const finales = new Set();
  for (const route of ['vault', 'village']) {
    const b = new Battle(3, readSave(null));
    const j = b.journey;
    j.route = route;
    j.enter('chase');
    j.step(b, j.duration);
    finales.add(j.segment);
    j.step(b, j.duration);
    assert.equal(j.segment, 'boss');
  }
  assert.deepEqual(finales, new Set(['siege', 'gauntlet']));
  const b = new Battle(2, readSave(null));
  const j = b.journey;
  j.route = 'village';
  j.enter('ambush');
  assert.ok(j.sailing);
  const strength = b.power;
  for (let tick = 0; tick < 670; tick++) {
    b.x = j.crossing.wind(j);
    j.step(b, 1 / 60);
  }
  assert.equal(j.crossing.collected, 3);
  assert.equal(b.power - strength, 24);
});

test('steering on the full road binds one familiar with a distinct boss ability', () => {
  for (const side of [-1, 1]) {
    const b = new Battle(3, readSave(null));
    const j = b.journey;
    j.route = 'village';
    j.enter('chase');
    b.x = side * 2;
    j.step(b, 3.6);
    assert.equal(j.bond.ally, undefined);
    j.step(b, 0.2);
    j.step(b, 0.1);
    b.x = -b.x;
    j.step(b, 0.1);
    assert.equal(j.bond.ally, side < 0 ? 'phoenix' : 'hart');
    j.enter('boss');
    b.units = [];
    b.boss = b.spawn('titan', 0, 13);
    j.startChannel(b);
    j.startChannel(b);
    assert.ok(j.channel);
    assert.equal(b.use(1), true);
    j.step(b, 1.2);
    assert.equal(j.channel, j.castWindow - (side < 0 ? 1.2 : 0));
    j.step(b, 1);
    j.step(b, j.channel - 0.6);
    const before = b.boss.hp;
    assert.ok(j.interrupt(b, b.boss));
    assert.equal(b.feats, 1);
    assert.equal(b.boss.hp, before - (side < 0 ? 0.05 * b.boss.max : 0));
    assert.equal(j.interrupt(b, b.boss), false);
  }
});

test('hitting every mirror early earns a shortcut and charge, but no precision loot', () => {
  const b = new Battle(3, readSave(null));
  const j = b.journey;
  j.route = 'vault';
  j.enter('ambush');
  j.offer(0);
  assert.ok(b.choose(2));
  for (let round = 0; round < 3; round++) {
    j.step(b, 2.4);
    assert.ok(j.rift.gold);
    b.x = j.rift.lane;
    assert.ok(b.use(0));
    j.step(b, 2.81);
  }
  assert.equal(j.rift.score, 3);
  assert.equal(j.rift.prize, false);
  assert.equal(b.charge, 100);
  assert.equal(j.segment, 'boss');
  assert.equal(j.bond.ally, undefined);
  assert.equal(b.feats, 0);
});

test('Blood Moon requires both the lure and the escape, pays once and round-trips the final loot cap', () => {
  for (const stage of [1, 31]) {
    const save = readSave(null);
    save.stars[stage] = 1;
    const b = new Battle(stage, save);
    const j = b.journey;
    j.route = 'village';
    j.moon.active = true;
    j.enter('ambush');
    const power = b.power;
    let clock = 0;
    while (!j.prompt && clock < 24) {
      const m = j.moon;
      b.x = m.locked ? (m.aim > 0 ? -3 : 3) : m.target;
      j.step(b, 0.05);
      clock += 0.05;
    }
    assert.ok(clock < 20);
    assert.ok(j.moon.prize && j.goal.met);
    assert.equal(j.mistakes, 0);
    assert.equal(b.power, power + 30);
    assert.equal(j.crossing.collected, 3);
    j.rift.score = 3;
    j.rift.brilliant = 1;
    b.status = 'won';
    b.bank(save);
    b.bank(save);
    assert.equal(save.bag.length, 1);
    assert.equal(save.bag[0].level, Math.min(34, stage + 4));
    assert.deepEqual(readSave(JSON.stringify(save)).bag, save.bag);
  }
  for (const misplay of ['miss', 'stay']) {
    const b = new Battle(7, readSave(null));
    const j = b.journey;
    j.route = 'vault';
    j.moon.active = true;
    j.enter('ambush');
    b.starTime = 20;
    for (let tick = 0; tick < 400 && b.status === 'playing'; tick++) {
      b.x = misplay === 'stay' ? j.moon.target : j.moon.target > 0 ? -3 : 3;
      j.step(b, 0.05);
    }
    assert.equal(b.status, 'lost');
    assert.equal(j.moon.cleared, 0);
    assert.equal(j.mistakes, 3);
  }
});

test('a replay can lock a moving road once by touch or steering and keeps its matching runes', () => {
  for (const manual of [true, false]) {
    const save = readSave(null);
    save.stars[0] = 2;
    const b = new Battle(0, save);
    const j = b.journey;
    b.time = 5;
    j.crossroads(b);
    assert.ok(j.liveFork);
    assert.equal(j.prompt, undefined);
    b.x = -2;
    if (manual) assert.ok(j.lockRoute(b, 1));
    b.time = 10;
    j.crossroads(b);
    assert.equal(j.route, manual ? 'vault' : 'village');
    assert.equal(j.lockRoute(b, 0), false);
    assert.deepEqual([...j.runes], [j.roads[Number(manual)].rune]);
    j.camp();
    assert.ok(b.choose(0));
    assert.equal(j.runes.size, 2);
  }
});

test('rescuing the whole village or catching the goblin opens a real early exit', () => {
  for (const route of ['village', 'vault']) {
    const b = new Battle(4, readSave(null));
    const j = b.journey;
    j.route = route;
    j.enter(route);
    j.elapsed = 14;
    for (const role of route === 'village' ? ['cage', 'cage', 'cage'] : ['rare', 'goblin']) {
      const u = j.spawn(b, role, 1, 7);
      b.hit(u, u.max);
    }
    assert.ok(j.raidBonus);
    b.perfects = 12;
    assert.equal(b.feats, 3);
    j.step(b, 0.01);
    assert.ok(j.shortcut);
    j.step(b, 1);
    assert.equal(j.segment, 'ambush');
    assert.equal(j.shortcut, false);
    assert.equal(b.units.length, 0);
  }
});

test('stat gates empower one aimed cast each and two surges earn the company star without recruits', () => {
  for (const hero of classes) {
    const b = new Battle(0, readSave(null, hero));
    b.art.cool[0] = 6;
    hitGate(b, 'power');
    assert.equal(b.art.cool[0], 0);
    b.units = [];
    assert.equal(b.use(0), false);
    assert.equal(b.art.surges, 0);
    const guard = b.guard;
    b.spawn('brute', 0, 13);
    const other = b.spawn('brute', 3, 15);
    assert.equal(b.use(0), true);
    assert.ok(other.hp < other.max);
    assert.equal(b.art.surges, 1);
    assert.ok(b.guard >= guard + 2);
    assert.equal(b.companyStar, false);
    b.rows.push({ left: { kind: 'haste', amount: 35 }, right: { kind: 'mages', amount: 4 }, d: 0 });
    b.step(1 / 60);
    b.spawn('brute', 0, 13);
    assert.ok(b.use(0));
    assert.equal(b.art.spirits.length, 3);
    assert.equal(b.art.cool[0], 0);
    assert.equal(b.companyStar, true);
    b.status = 'won';
    assert.equal(b.stars, 2);
  }
});

test('Moonhart freezes boss time while cache holds still count and shatters threats on thaw', () => {
  const b = new Battle(0, readSave(null));
  const j = b.journey;
  j.enter('boss');
  j.bond.ally = 'hart';
  j.secret = true;
  b.boss = b.spawn('titan', 0, 13);
  b.hit(b.boss, 2 * b.boss.max);
  j.step(b, 0.04);
  assert.ok(j.sealed);
  const seconds = j.sealsLeft;
  b.mark(0, 1.5, 1.2, 'hex');
  assert.ok(b.use(1));
  b.x = b.aim = j.rite.cache;
  j.step(b, 0.86);
  assert.equal(j.sealsLeft, seconds);
  assert.equal(j.caches, 1);
  assert.equal(b.strikes.length, 1);
  j.step(b, 1.15);
  assert.equal(b.strikes.length, 0);
  assert.equal(j.bond.shattered, 1);
  assert.ok(b.counterReady);
});

test('each squad order has a distinct solution, costs four allies and enchants only the earned item', () => {
  for (const hero of classes) {
    const s = readSave(null, hero);
    const b = new Battle(7, s);
    const j = b.journey;
    b.party = 20;
    j.enter('chase');
    assert.equal(j.send(b), false);
    j.elapsed = 5;
    const team = j.company;
    assert.ok(j.send(b));
    assert.equal(j.send(b), false);
    assert.equal(b.party, 16);
    const key = hero === 'paladin' ? 1 : 0;
    b.art.cool[key] = 4;
    for (let round = 0; round < 2; round++) {
      team.step(b, 0.04);
      if (hero === 'paladin') {
        b.x = team.target;
        assert.equal(team.ready(b), false);
        team.step(b, team.remaining - 0.9);
      } else if (hero === 'ranger') {
        const at = team.target;
        b.time += 0.7;
        team.step(b, 0.7);
        assert.notEqual(team.target, at);
      }
      b.x = hero === 'mage' ? -team.target : team.target;
      assert.ok(team.ready(b));
      assert.ok(b.use(key));
      assert.equal(b.art.cool[key], 4);
      if (!round) team.step(b, 0.6);
    }
    assert.ok(team.won);
    assert.equal(b.party, 20);
    b.status = 'won';
    b.bank(s);
    assert.ok(b.found.enchanted);
    const { enchanted, ...plain } = b.found;
    assert.ok(receive(s, plain));
    equip(s, 0);
    const back = readSave(JSON.stringify(s), hero);
    assert.equal(back.bag.length, 2);
    assert.equal(startingStats(back).move - startingStats(back, plain).move, 2);
    assert.equal(startingStats(back).haste - startingStats(back, plain).haste, 2);
    assert.match(reward(back, b.found), /Starforged/);
  }
});

test('declining the squad is safe, failed orders never grant extra loot or deduct the same troops twice', () => {
  const b = new Battle(4, readSave(null));
  const j = b.journey;
  j.enter('chase');
  j.elapsed = 6;
  b.party = 7;
  assert.ok(!j.send(b));
  b.party = 9;
  assert.ok(j.send(b));
  const team = j.company;
  team.step(b, 0.06);
  b.x = team.target;
  b.use(0);
  team.step(b, 0.7);
  team.step(b, 4);
  assert.equal(team.state, 'lost');
  assert.equal(b.losses, 4);
  assert.equal(b.party, 5);
  assert.ok(!j.send(b));
  assert.equal(b.feats, 0);
});

test('an early breach in each realm opens the boss encounter and leaves the real seal available', () => {
  for (let stage = 3; stage < 32; stage += 4) {
    const b = new Battle(stage, readSave(null));
    const j = b.journey;
    j.route = 'vault';
    j.secret = true;
    j.enter(j.finaleRoad);
    j.elapsed = 5.85;
    j.step(b, 0.01);
    assert.ok(j.previewing);
    assert.equal(j.rite.cache, undefined);
    for (let i = 0; i < 4 && j.previewing; i++) {
      for (const u of b.units.filter((x) => x.role === 'anchor')) u.hp = 0;
      j.step(b, 0.02);
    }
    assert.equal(j.herald, 'broken');
    j.step(b, 1);
    assert.equal(j.segment, 'boss');
    assert.equal(j.phase, 1);
    assert.equal(j.mistakes, 0);
    b.boss = b.spawn('sovereign', 0, 13);
    b.hit(b.boss, b.boss.max);
    j.step(b, 0.1);
    assert.ok(j.sealed);
    assert.notEqual(j.rite.cache, undefined);
  }
});

test('a near miss shows the actual Finesse sources, the dodge cap and the next interrupt to try', async () => {
  const { finesseReport } = await server.ssrLoadModule('/src/rune-march/mastery.ts');
  const b = new Battle(11, readSave(null));
  const j = b.journey;
  b.perfects = 5;
  j.moon.active = true;
  j.moon.cleared = j.crossing.collected = 3;
  j.interrupts = 2;
  j.sweep = true;
  assert.match(
    finesseReport(b),
    /Finesse 4\/5.*Dodge \+2 \(cap\).*Sweep \+1.*Full set \+1.*2\/3 enemy casts interrupted/,
  );
  j.interrupts++;
  assert.equal(finesseReport(b), '');
});

test('Skywing takes off with a targeted technique on each flight chapter, with two rings and a real charged gate', () => {
  for (const hero of classes)
    for (let stage = 0; stage < chapters.length; stage += 2) {
      const b = new Battle(stage, readSave(null, hero));
      const j = b.journey,
        sky = j.sky;
      b.ward = 100; // Ignore red strikes while independently exercising the encounter.
      play(b, () => sky.egg);
      assert.equal(b.use(1) && sky.hatched, false);
      b.x = b.aim = sky.x;
      const count = b.art.charges.length;
      assert.equal(b.use(0), true);
      assert.equal(sky.hatched, true);
      assert.equal(b.art.charges.length, count);
      play(
        b,
        () => !sky.flying && !!sky.gate,
        () => {
          if (sky.ring) b.aim = sky.ring.x;
        },
      );
      assert.equal(sky.rings, 2);
      assert.ok(b.feats >= 1);
      assert.ok(sky.gate.d > 0 || b.rows.indexOf(sky.gate) < 0);
      assert.equal(j.segment, 'road');
    }
});
test('Skywing doubles one gate for this march only and its breath stays inside the cone', () => {
  const b = new Battle(0, readSave(null, 'mage'));
  b.guard = 999;
  const sky = b.journey.sky;
  play(b, () => sky.egg);
  b.x = b.aim = sky.x;
  assert.ok(b.use(0));
  const left = { kind: 'power', amount: 25 },
    right = { kind: 'haste', amount: 15 };
  const gate = { d: 9, left, right };
  b.rows = [gate, { d: 18, left, right }];
  const front = b.spawn('brute', b.x, 7),
    outside = b.spawn('brute', -b.x, 7);
  sky.step(b.journey, b, 1 / 60);
  assert.deepEqual([gate.left.amount, gate.right.amount, left.amount, right.amount], [50, 30, 25, 15]);
  assert.ok(front.hp < front.max && front.chill);
  assert.equal(outside.hp, outside.max);
  b.rows.shift();
  sky.step(b.journey, b, 1 / 60);
  assert.equal(b.rows[0].left.amount, 25);
  assert.equal(b.rows[0].right.amount, 15);
});
test('The first fork slows until chosen and Skywing can be passed without changing the reward', () => {
  for (const rotation of [0, 1]) {
    const save = readSave(null, 'mage');
    save.rotation = rotation;
    const b = new Battle(0, save);
    b.guard = 999;
    play(b, () => b.journey.liveFork);
    let t = b.time;
    b.step(1 / 60);
    assert.ok(Math.abs(b.time - t - (rotation ? 1 : 0.52) / 60) < 1e-6);
    b.journey.lockRoute(b, 0);
    t = b.time;
    b.step(1 / 60);
    assert.ok(Math.abs(b.time - t - 1 / 60) < 1e-6);
    play(b, () => b.time > 16);
    assert.equal(b.journey.sky.egg, false);
    assert.equal(b.journey.sky.gate, undefined);
    assert.equal(b.journey.sky.hatched, false);
  }
});

test('all 48 guardian openings pause the road, teach the local seal or signature move, and allow one counter without a boss kill', () => {
  for (const hero of classes)
    for (let stage = 1; stage < chapters.length; stage += 2) {
      const b = new Battle(stage, readSave(null, hero));
      b.ward = 100; // Ignore red strikes while independently exercising the encounter.
      const j = b.journey;
      play(b, () => j.ambushed || b.travel >= b.length);
      assert.equal(j.ambushed, true, hero + ' chapter ' + (stage + 1));
      assert.equal(j.ambush.casting, j.finale);
      assert.equal(j.sky.offered, false);
      const road = b.travel;
      const actor = j.ambush.actor;
      assert.ok(actor.boss);
      b.hit(actor, actor.max * 10);
      assert.equal(actor.hp, actor.max);
      play(
        b,
        () => !j.ambushed,
        () => {
          if (j.signature.active) answerSignature(b);
          else if (j.reversal.active) {
            b.x = b.aim = j.reversal.held ? actor.x : j.reversal.x;
            if (j.reversal.held && !j.reversal.flight) assert.ok(b.use(0));
          } else if (j.ambush.casting) {
            b.x = b.aim = actor.x;
            assert.equal(castTime(b, actor), j.ambush.left);
            const late = j.ambush.left <= 0.85;
            assert.equal(interruptCue(b), late ? 'late' : 'casting');
            if (stage === 3 && !late) return;
            const previous = j.precision;
            assert.ok(b.use(0));
            assert.equal(j.precision, previous + Number(late));
            assert.equal(castTime(b, actor), 0);
          } else
            for (const u of b.units)
              if (u.role === 'anchor') {
                b.x = b.aim = u.x;
                if (!u.veil) b.hit(u, u.max * 2);
              }
        },
      );
      assert.equal(j.ambush.outcome, 'repelled', hero + ' chapter ' + (stage + 1));
      assert.equal(j.mistakes, 0);
      assert.ok(b.travel - road <= b.speed * 0.02);
      assert.ok(!b.boss && !j.sealed && b.status === 'playing');
      assert.ok(!b.units.includes(actor));
    }
});

test('missing both parts of an ambush costs one diamond and releases the bridge exactly once', () => {
  const b = new Battle(3, readSave(null, 'mage'));
  b.guard = 99;
  const j = b.journey;
  play(b, () => j.ambushed);
  const before = b.travel;
  play(b, () => b.travel > before + 1);
  assert.equal(j.mistakes, 1);
  assert.equal(j.ambush.outcome, 'escaped');
  assert.equal(j.ambush.actor, undefined);
  assert.equal(j.channel, 0);
  assert.equal(j.sealed, false);
});
test('a full party cannot farm guard from healing, and a timed parry converts one strike to a counter', () => {
  const b = new Battle(0, readSave(null, 'paladin'));
  assert.equal(b.use(1), true);
  assert.equal(b.guard, b.baseGuard);
  b.art.cool[1] = 0;
  b.art.parry = 0;
  b.mark(b.x, 1, 0.48, 'fire');
  assert.ok(b.art.canParry(b));
  assert.ok(b.use(1));
  play(b, () => !b.strikes.length);
  assert.equal(b.guard, b.baseGuard);
  assert.ok(b.counterReady);
  assert.equal(b.art.parry, 0);
  assert.equal(b.motion.blockedAt, b.time);
  b.losses = 2;
  b.party -= 2;
  b.guard = b.baseGuard + 1;
  b.art.cool[1] = 0;
  b.use(1);
  assert.equal(b.guard, b.baseGuard + 2);
  assert.equal(b.restored, 2);
});

test('first wins pace the story, while replays restore every detour', () => {
  for (const stage of [0, 1, 2])
    for (const replay of [false, true]) {
      const save = readSave(null);
      if (replay) save.stars[stage] = 2;
      const b = new Battle(stage, save);
      const j = b.journey;
      j.route = 'village';
      j.enter('village');
      j.step(b, j.duration);
      if (!replay && stage === 0) assert.equal(j.segment, 'boss');
      else {
        assert.equal(j.segment, 'ambush');
        j.step(b, j.duration);
        if (!replay && stage === 1) assert.equal(j.segment, 'boss');
        else assert.equal(j.prompt.kind, 'detour');
      }
    }
});
test('each mark improves power at all 96 level/style combinations, stacks and survives reload at the cap', async () => {
  const { bonus } = await server.ssrLoadModule('/src/rune-march/gear.ts');
  for (let stage = 0; stage < 32; stage++)
    for (let rotation = 0; rotation < 3; rotation++) {
      const save = readSave(null);
      save.rotation = rotation;
      let previous;
      for (let marks = 0; marks < 3; marks++) {
        save.rotation = rotation;
        const b = new Battle(stage, save),
          j = b.journey;
        if (marks > 0) {
          j.rift.score = 3;
          j.rift.brilliant = 1;
        }
        if (marks === 2) j.moon.cleared = 3;
        b.status = 'won';
        b.bank(save);
        assert.ok(b.found);
        const stats = bonus(b.found);
        if (previous) assert.ok(stats.power >= previous.power + 3);
        previous = stats;
      }
      assert.equal(save.bag.length, 3);
      assert.deepEqual(readSave(JSON.stringify(save)).bag, save.bag);
    }
});

test('later red hits crack diamonds through guard, while immunity and parries still protect the march', () => {
  for (const stage of [0, 4]) {
    const b = new Battle(stage, readSave(null, 'paladin'));
    const j = b.journey;
    const strike = { x: 0, width: 1, time: 0, type: 'wheel' };
    b.guard = 100;
    b.hurt(2, strike);
    assert.equal(j.cracked, !!stage);
    b.hurt(2, strike);
    assert.equal(j.mistakes, 0);
    b.ward = 0;
    b.use(1);
    b.hurt(2, strike);
    assert.equal(j.mistakes, 0);
    b.ward = 0;
    b.hurt(2, strike);
    assert.equal(j.mistakes, Number(!!stage));
    assert.equal(b.losses, 0);
    assert.equal(j.cracked, false);
  }
});

test('Skywing returns for the final shield, rewarding steering with a wing strike', () => {
  const b = new Battle(0, readSave(null)),
    j = b.journey;
  b.guard = 400;
  play(b, () => j.sky.egg);
  b.x = b.aim = j.sky.x;
  assert.ok(b.use(0));
  play(b, () => !!b.boss);
  b.boss.hp = b.boss.max * 0.34;
  j.phase = 2;
  b.strikes = [];
  j.step(b, 0.01);
  assert.ok(j.sky.dueling && j.sealed);
  play(
    b,
    () => !j.sky.dueling,
    () => {
      if (j.sky.ring) b.aim = j.sky.ring.x;
    },
  );
  assert.equal(j.sky.breaks, 2);
  assert.ok(!j.sealed && b.boss.hp < b.boss.max * 0.26);
});

test('one last stand saves a party at the diamond limit, never after settlement or on Glass Crown', () => {
  for (const state of ['eligible', 'settled', 'small', 'glass']) {
    const save = readSave(null);
    const b = new Battle(15, save),
      j = b.journey;
    j.glass = state === 'glass';
    b.guard = 99;
    b.party = state === 'small' ? 7 : 21;
    for (let n = 0; n < j.limit; n++) j.fail(b);
    assert.equal(b.status, 'lost');
    if (state === 'settled') b.bank(save);
    assert.equal(b.rally(), state === 'eligible');
    if (state !== 'eligible') continue;
    assert.equal(b.party, 10);
    assert.equal(j.limit - j.mistakes, 1);
    assert.equal(b.status, 'playing');
    assert.equal(b.ward, 2);
    j.fail(b);
    assert.equal(b.rally(), false);
    assert.equal(b.status, 'lost');
  }
});
test('practice keeps the same duel state and every controller without mutating the checkpoint or banking anything', async () => {
  const { practiceCopy } = await server.ssrLoadModule('/src/rune-march/practice.ts');
  const save = readSave(null);
  const b = new Battle(3, save),
    j = b.journey;
  b.travel = b.length;
  b.beat = b.offsets.length;
  b.rolls = [];
  j.route = 'village';
  j.runes.add('storm');
  j.echo = 'storm';
  j.enter('boss');
  b.party = 28;
  b.gold = 550;
  b.xp = 782;
  b.guard = 9;
  b.step(0);
  const before = JSON.stringify(save);
  const c = practiceCopy(b);
  assert.equal(
    c.boss,
    c.units.find((u) => u.boss),
  );
  assert.notEqual(c.boss, b.boss);
  assert.equal(c.journey.echo, j.echo);
  assert.equal(c.party, b.party);
  assert.equal(c.guard, b.guard);
  play(c, () => c.status !== 'playing');
  c.bank(save);
  assert.equal(JSON.stringify(save), before);
  const retry = practiceCopy(b);
  assert.equal(retry.time, 0);
  assert.equal(retry.boss.hp, b.boss.max);
  assert.equal(retry.journey.rite.left, 0);
  retry.status = 'won';
  retry.bank(save);
  assert.equal(retry.stars, 0);
  assert.equal(JSON.stringify(save), before);
});
test('the moth uses the second technique, rewards a late catch once and opens either route', () => {
  for (const hero of classes)
    for (const route of ['village', 'vault'])
      for (const late of [false, true]) {
        const b = new Battle(11, readSave(null, hero)),
          j = b.journey;
        j.route = route;
        j.echo = 'storm';
        j.enter(route);
        b.x = b.aim = 3;
        b.art.step(b, 0.016);
        b.x = b.aim = -3;
        b.art.step(b, 0.016);
        assert.ok(j.moth.time);
        if (late) j.moth.step(j, 3.72);
        b.x = b.aim = j.moth.x;
        assert.ok(b.use(1));
        assert.equal(j.moth.caught, true);
        assert.equal(j.moth.perfect, late);
        assert.equal(b.gold, Number(route === 'vault') * 60 + Number(late) * 60);
        assert.equal(j.secret, route === 'vault');
        assert.equal(j.rescued, route === 'vault' ? 0 : 6);
        j.step(b, 0.05);
        assert.ok(j.shortcut);
        assert.equal(b.use(1), false);
      }
});

test('paired gates teach moves for this march, independent of other rewards and upgrades', () => {
  const b = new Battle(0, readSave(null));
  const gates = b.journey.gates;
  b.reward({ kind: 'mages', amount: 20 });
  assert.equal(gates.progress('mages'), 'Pincer 0/2');
  const gift = { kind: 'mages', amount: 4 };
  const row = () => ({ left: gift, right: gift, d: 0.001 });
  b.x = b.aim = 2.8;
  b.rows.push(row());
  b.step(1 / 60);
  assert.equal(gates.progress('mages'), 'Pincer 1/2');
  assert.ok(!gates.split(b));
  b.rows.push(row());
  b.step(1 / 60);
  assert.equal(gates.progress('mages'), 'Pincer ✓');
  assert.ok(gates.split(b));
  const far = b.spawn('brute', -2.6, 18);
  b.cooldown = 0;
  b.step(1 / 60);
  assert.ok(b.bolts.some((bolt) => bolt.target === far && bolt.x < 0 && bolt.echo));
  assert.ok(!b.inLane(far));
  b.party = 7;
  assert.ok(!gates.split(b));
  assert.equal(new Battle(0, readSave(null)).journey.gates.picks.mages, 0);
});

test('Siege breaks exposed seals and Rush requires a full crossing with a recovery window', () => {
  const b = new Battle(0, readSave(null)),
    j = b.journey;
  j.gates.take(b, 'power');
  j.gates.take(b, 'power');
  j.rite.start(j, b);
  const seals = b.units.filter((u) => u.role === 'anchor');
  assert.equal(seals.length, 2);
  b.x = seals[0].x;
  assert.ok(b.use(0));
  assert.ok(seals.every((u) => u.hp <= 0));
  assert.equal(b.art.cool[0], 0);
  j.gates.take(b, 'haste');
  j.gates.take(b, 'haste');
  b.x = -2.6;
  j.gates.step(b, 0.01);
  assert.ok(!j.gates.rush);
  b.x = 2.6;
  j.gates.step(b, 0.01);
  assert.ok(j.gates.rush && b.ward);
  b.time += 2;
  b.x = -2.6;
  j.gates.step(b, 2);
  assert.ok(!j.gates.rush);
  b.time += 2;
  b.x = 2.6;
  j.gates.step(b, 0.01);
  assert.ok(j.gates.rush);
});

test('a repelled guardian can be hit with its own relic in every world, once per duel', () => {
  const realms = new Set();
  for (let n = 1; n < 32; n += 4)
    for (const late of [false, true]) {
      const b = new Battle(n, readSave(null)),
        j = b.journey,
        r = j.reversal;
      realms.add(b.realm);
      j.segment = 'boss';
      j.phase = 2;
      j.ambush.outcome = 'repelled';
      b.boss = b.spawn(b.chapter.form, -2, 13);
      b.boss.hp = b.boss.max * 0.34;
      j.step(b, 1 / 60);
      assert.ok(r.active && j.sealed);
      assert.ok(!b.use(0));
      for (let i = 0; i < 60 && !r.held; i++) {
        b.x = r.x;
        j.step(b, 1 / 60);
      }
      assert.ok(r.held);
      b.x = 2.4;
      assert.ok(!b.use(0));
      b.x = b.boss.x;
      if (late) r.left = 1;
      b.art.cool[0] = 3;
      assert.ok(b.use(0));
      assert.ok(!b.use(0));
      const hp = b.boss.hp;
      b.hit(b.boss, hp);
      assert.equal(b.boss.hp, hp);
      j.step(b, 0.45);
      assert.ok(!j.sealed);
      assert.equal(r.perfect, late);
      assert.ok(Math.abs(hp - b.boss.hp - b.boss.max * (late ? 0.18 : 0.08)) < 1e-6);
    }
  assert.equal(realms.size, 8);
});

test('a missed star names both impacts and a precise interrupt can recover one diamond per run', async () => {
  const { starGoals } = await server.ssrLoadModule('/src/rune-march/mastery.ts');
  const b = new Battle(19, readSave(null, 'ranger')),
    j = b.journey;
  b.time = 12;
  j.strike(b);
  b.time = 69;
  j.segment = 'chase';
  j.strike(b);
  assert.equal(j.goal.met, false);
  assert.match(starGoals(b), /Finish with all diamonds.*Red hits · Bridge 0:12.*1:09/);
  const caster = j.spawn(b, 'healer', 0, 9);
  caster.channel = 1;
  j.interrupt(b, caster);
  assert.equal(j.mistakes, 1);
  caster.channel = 0.8;
  j.interrupt(b, caster);
  assert.ok(j.restored && j.goal.met);
  assert.equal(j.breaks.length, 0);
  j.strike(b);
  b.mark(2.6, 1, 0.005, 'fire');
  b.strikes[0].late = true;
  b.step(1 / 60);
  assert.equal(j.mended, 1);
  assert.ok(!j.cracked);
  j.strike(b);
  j.strike(b);
  caster.channel = 0.4;
  j.interrupt(b, caster);
  assert.equal(j.mistakes, 1);
  assert.equal(j.breaks.length, 1);
});

test('each later chapter has a distinct earned shortcut with an immediate duel and one payout', () => {
  for (let stage = 4; stage < 32; stage++) {
    const b = new Battle(stage, readSave(null)),
      j = b.journey;
    j.route = 'village';
    j.rescued = 2;
    j.offer(b.gold);
    assert.ok(!b.choose(3));
    if (stage % 4 === 0) j.moth.perfect = true;
    if (stage % 4 === 1 || stage % 4 === 3) j.ambush.outcome = 'repelled';
    if (stage % 4 === 2) j.sky.rings = 2;
    if (stage % 4 === 3) j.moth.caught = true;
    j.offer(b.gold);
    assert.equal(j.prompt.options.length, 4);
    assert.ok(b.choose(3));
    assert.equal(j.segment, 'boss');
    assert.ok(j.pursued && j.lantern && !j.prompt);
    assert.ok(!b.choose(3));
    assert.equal(b.gold, 80);
  }
});

test('chapter time records stay with their hero, improve only on wins and ignore practice', () => {
  const save = readSave(null, 'paladin');
  for (const [seconds, status, expected, better] of [
    [89.61, 'won', 896, false],
    [98.8, 'won', 896, false],
    [65.4, 'lost', 896, false],
    [73.91, 'won', 739, true],
  ]) {
    const b = new Battle(0, save);
    b.status = status;
    b.time = seconds;
    b.bank(save);
    assert.equal(b.record, better);
    assert.equal(readSave(JSON.stringify(save), 'paladin').times[0], expected);
  }
  const b = new Battle(0, save);
  b.drill = true;
  b.time = 3;
  b.status = 'won';
  b.bank(save);
  assert.equal(save.times[0], 739);
  assert.equal(
    readSave('{"stars":[0,1,1],"times":[52,-10,1.5]}').times.reduce((a, v) => a + v),
    0,
  );
});

test('world two teaches diamond loss safely in the same strike window as live play', () => {
  for (const hero of classes)
    for (const dodge of [true, false]) {
      const s = readSave(null, hero);
      s.stars[3] = 2;
      const b = new Battle(4, s),
        j = b.journey;
      const guard = b.guard,
        party = b.party;
      b.charge = 100;
      b.step(0);
      assert.ok(j.lesson.active && j.cracked);
      b.cast();
      assert.equal(b.charge, 100);
      assert.ok(!b.use(0) && !b.use(1));
      play(b, () => b.danger?.time <= 0.44);
      assert.match(j.lesson.label, /Slide out/);
      if (dodge) b.aim = 3;
      play(b, () => b.strikes.length === 0);
      assert.equal(j.lesson.label.includes('Mended'), dodge);
      play(b, () => !j.lesson.active);
      assert.deepEqual(
        [b.guard, b.party, b.time, b.kills, b.xp, b.gold, b.feats, j.mistakes, j.cracked],
        [guard, party, 0, 0, 0, 0, 0, 0, false],
      );
      b.status = 'lost';
      b.bank(s);
      assert.ok(!new Battle(4, readSave(JSON.stringify(s), hero)).journey.lesson.active);
    }
});
test('unpaired Stormcaller buys time once per seal and three shades shield exactly one impact', () => {
  const b = new Battle(19, readSave(null, 'ranger')),
    j = b.journey;
  j.runes.add('pierce');
  j.runes.add('storm');
  j.echo = 'storm';
  j.rite.start(j, b);
  for (let i = 0; i < 2; i++) {
    b.time += 10;
    b.x = 2.8;
    b.art.step(b, 0.1);
    b.x = -2.8;
    b.art.step(b, 0.1);
    assert.equal(j.rite.left, j.rite.duration + 1.5);
  }
  j.runes.delete('storm');
  j.runes.add('souls');
  j.echo = 'souls';
  const hit = { x: 0, width: 1, type: 'fire', life: 1, time: 0.4 };
  for (let i = 0; i < 3; i++) {
    b.kills += 3;
    b.art.killed(b);
  }
  assert.ok(b.art.shieldReady(b));
  b.hurt(2, hit);
  assert.equal(b.losses, 0);
  assert.equal(j.cracked, false);
  assert.ok(!b.art.shieldReady(b));
  b.ward = 0;
  b.hurt(2, hit);
  assert.ok(j.cracked);
});

test('interception returns one squad on escape or cancellation and takes six on a sacrifice', () => {
  for (const move of ['dodge', 'stay', 'cancel']) {
    const b = new Battle(6, readSave(null));
    const j = b.journey,
      v = j.vanguard;
    b.party = 11;
    b.mark(0, 1.4, 0.48, 'fire');
    assert.ok(!v.post(b));
    b.party = 20;
    assert.ok(v.post(b));
    assert.ok(!v.post(b));
    assert.equal(b.party, 14);
    if (move === 'dodge') b.aim = 3;
    if (move === 'cancel') b.strikes = [];
    play(b, () => !v.deployed);
    assert.ok(!j.cracked && !j.mistakes && !v.available(b));
    assert.equal(v.spent, move === 'stay' ? 6 : 0);
    assert.equal(b.party, 20 - v.spent);
    assert.equal(v.saves, Number(move === 'dodge'));
    if (move === 'dodge') assert.ok(b.counterReady && b.charge >= 30);
    assert.equal(v.settle(b), false);
  }
});

test('the awakened star resolves a different guardian mechanic for each hero', () => {
  for (const hero of classes) {
    const b = new Battle(15, readSave(null, hero)),
      j = b.journey;
    b.travel = b.length;
    b.beat = b.chapter.waves.length;
    j.enter('boss');
    j.runes.add('pierce');
    j.runes.add('bounce');
    const boss = (b.boss = b.spawn('sovereign', 0, 13));
    boss.age = 2.5;
    b.charge = 100;
    const star = j.heroStar;
    if (hero === 'ranger') {
      assert.equal(star.label(b), 'Pin');
      b.cast();
      b.step(0.02);
      assert.ok(star.pin);
      assert.equal(boss.age, 2.5);
      b.starTime = 0.01;
      b.step(0.02);
      assert.ok(!star.pin && boss.age > 2.5);
    } else if (hero === 'paladin') {
      b.mark(b.x, 1, 0.01, 'fire');
      assert.equal(star.label(b), 'Reflect');
      b.cast();
      b.step(0.02);
      assert.ok(star.reflected);
      assert.ok(Math.abs(boss.hp / boss.max - 0.84) < 1e-6);
      b.mark(b.x, 1, 0.01, 'fire');
      b.step(0.02);
      assert.ok(Math.abs(boss.hp / boss.max - 0.84) < 1e-6);
    } else {
      j.rite.start(j, b);
      const target = b.units.find((u) => u.role === 'anchor');
      b.x = b.aim = target.x;
      assert.equal(star.label(b), 'Shatter');
      b.cast();
      assert.ok(star.armed && target.hp <= 0);
      assert.equal(boss.hp, boss.max);
      j.rite.left = 0;
      star.step(b);
      assert.ok(!star.armed && Math.abs(boss.hp / boss.max - 0.88) < 1e-6);
    }
  }
});

test('first Skywing leaves the road, fights two flocks, then returns to the same approach', () => {
  for (const hero of classes) {
    const b = new Battle(0, readSave(null, hero)),
      j = b.journey;
    b.guard = 999;
    play(b, () => j.sky.egg);
    const ground = b.units,
      travel = b.travel,
      kills = b.kills;
    b.x = b.aim = j.sky.x;
    b.mark(b.x, 1.9, 0.38, 'fire');
    assert.ok(b.use(0));
    assert.equal(j.room, 'sky');
    assert.equal(b.strikes.length, 0);
    b.charge = 100;
    b.cast();
    assert.equal(b.charge, 100);
    const lanes = new Set();
    play(
      b,
      () => !j.riding,
      () => {
        if (j.sky.ring) {
          lanes.add(j.sky.ring.x);
          b.aim = j.sky.ring.x;
        }
        assert.equal(b.travel, travel);
        assert.equal(b.strikes.length, 0);
        assert.ok(!b.use(1));
      },
    );
    assert.equal(lanes.size, 2);
    assert.equal(j.sky.rings, 2);
    assert.equal(b.units, ground);
    assert.ok(b.kills - kills >= 8);
    assert.ok(b.ward > 1);
    assert.equal(j.room, undefined);
  }
});
test('first three stars crown a single drop and only a winning shortcut grants XP', () => {
  for (const route of ['duel', 'rift', 'long']) {
    const s = readSave(null, 'mage');
    const prize = route === 'duel' ? 200 : route === 'rift' ? 120 : 0;
    for (const [status, stars, crowned] of [
      ['lost', 0, false],
      ['won', 2, false],
      ['won', 3, true],
      ['won', 3, false],
    ]) {
      const b = new Battle(4, s),
        j = b.journey;
      b.party = 12;
      j.route = 'village';
      j.rescued = 6;
      if (stars === 3) j.precision = j.required;
      j.pursued = route === 'duel';
      if (route === 'rift') j.rift.outcome = 'opened';
      b.xp = 22;
      const xp = s.xp,
        n = s.bag.length;
      b.status = status;
      assert.equal(b.stars, stars);
      b.bank(s);
      b.bank(s);
      assert.equal(b.shortcutXP, stars ? prize : 0);
      assert.equal(s.xp, xp + 22 + (stars ? prize : 0));
      assert.equal(s.bag.length, n + (stars ? 1 : 0));
      assert.equal(!!b.found?.crowned, crowned);
      if (crowned) {
        const plain = { ...b.found, crowned: false };
        for (const key of ['haste', 'charge']) assert.equal(bonus(b.found)[key], bonus(plain)[key] + 3);
        assert.equal(readSave(JSON.stringify(s), 'mage').bag.at(-1).crowned, true);
      }
    }
  }
});
test('moth scouts change the catch for every class and settle six allies once', () => {
  for (const hero of classes)
    for (const win of [true, false]) {
      const b = new Battle(7, readSave(null, hero)),
        j = b.journey,
        m = j.moth;
      j.fork();
      assert.ok(b.choose(1));
      j.camp();
      b.party = 17;
      assert.equal(m.offer(b), false);
      b.party = 20;
      assert.ok(m.offer(b));
      m.bounty = 'ready';
      b.choose(0);
      assert.equal(b.party, 14);
      m.wake(b);
      if (win) {
        b.x = b.aim = m.target(b);
        if (hero === 'paladin') {
          assert.equal(m.aimed(b), false);
          for (let i = 0; i < 34; i++) {
            b.x = b.aim = m.target(b);
            m.step(j, 1 / 60, b);
          }
        } else assert.notEqual(m.target(b), m.x);
        assert.ok(m.aimed(b));
        assert.ok(b.use(1));
        if (hero === 'mage') assert.equal(b.x, m.x);
        if (hero === 'ranger') {
          assert.equal(m.caught, false);
          assert.ok(m.waiting);
          m.step(j, 0.86, b);
        }
      } else {
        m.step(j, m.span, b);
        j.step(b, 1 / 60);
      }
      m.settle(b);
      assert.equal(m.bounty, win ? 'won' : 'lost');
      assert.equal(b.party, win ? 20 : 14);
      assert.equal(b.losses, win ? 0 : 6);
      assert.equal(b.gold, win ? 180 : 0);
    }
});

test('all eight breakouts use local movement to open locks on both routes and award a return throw', async () => {
  const { relicModel } = await server.ssrLoadModule('/src/rune-march/trailModels.ts');
  const art = new Set();
  for (let realm = 0; realm < 8; realm++) {
    const model = relicModel(realm);
    const positions = model.getAttribute('position').array;
    assert.ok(positions.every(Number.isFinite));
    art.add(positions.join(','));
    model.dispose();
    for (const road of [0, 1])
      for (const late of [false, true]) {
        const b = new Battle(realm * 4 + 1, readSave(null, 'mage')),
          j = b.journey,
          r = j.breakout;
        b.travel = b.length;
        b.beat = b.chapter.waves.length;
        b.rolls = [];
        b.guard = 999;
        j.fork();
        b.choose(road);
        j.camp();
        b.choose(0);
        assert.ok(r.active);
        assert.equal(j.moth.available(j), false);
        play(
          b,
          () => j.segment === 'ambush',
          () => {
            b.aim = r.lane();
            if (r.carrying && r.aimed(b) && (!late || r.late)) {
              assert.ok(b.use(0));
              assert.equal(r.carrying, false);
            }
          },
        );
        assert.equal(r.hits, 2, 'world ' + realm);
        assert.equal(r.stars, late ? 2 : 0);
        assert.equal(j.raidBonus, true);
        assert.equal(j.secret, !!road);
        assert.equal(j.rescued, road ? 0 : 6);
        assert.ok(!j.moth.time);
        assert.ok(!b.strikes.length && b.units.every((u) => u.age <= 1 / 60) && r.done);
        j.enter('boss');
        b.boss = b.spawn('sovereign', 1, 13);
        b.boss.hp = b.boss.max * 0.34;
        j.phase = 2;
        j.ambush.outcome = 'escaped';
        j.step(b, 0.01);
        assert.ok(j.reversal.active);
      }
  }
  assert.equal(art.size, 8);
});
test('a spent technique cannot throw early and missing both locks leaves a playable crossing', () => {
  const b = new Battle(19, readSave(null)),
    j = b.journey,
    r = j.breakout;
  b.travel = b.length;
  b.beat = b.chapter.waves.length;
  b.rolls = [];
  b.guard = 999;
  j.fork();
  b.choose(1);
  j.camp();
  b.choose(2);
  play(
    b,
    () => r.carrying,
    () => {
      b.aim = r.x;
    },
  );
  b.x = r.lock;
  b.art.cool[0] = 1;
  assert.equal(b.use(0), false);
  play(b, () => j.segment === 'ambush');
  assert.equal(r.hits, 0);
  assert.equal(j.secret, false);
  assert.equal(j.raidBonus, false);
  assert.equal(b.status, 'playing');
});

test('a timed opening return fills star power once and the final throw still needs a new catch', () => {
  const b = new Battle(19, readSave(null, 'ranger'));
  b.ward = 100;
  const j = b.journey,
    r = j.reversal;
  play(b, () => j.ambushed);
  b.x = b.aim = j.ambush.actor.x;
  assert.ok(b.use(0));
  play(
    b,
    () => r.held,
    () => {
      b.x = b.aim = r.x;
    },
  );
  b.x = b.aim = j.ambush.actor.x;
  play(b, () => r.late);
  b.charge = 0;
  assert.ok(b.use(0));
  play(b, () => !!j.ambush.outcome);
  assert.equal(j.ambush.outcome, 'repelled');
  assert.ok(j.ambush.charged && !r.perfect);
  assert.equal(b.charge, 100);
  play(b, () => !j.ambushed);
  j.enter('boss');
  j.phase = 2;
  b.boss = b.spawn(b.chapter.form, -2, 13);
  b.boss.hp = b.boss.max * 0.34;
  j.step(b, 1 / 60);
  assert.ok(r.active && !r.opening && !r.held && !r.returned);
  assert.ok(!b.use(0));
});

test('both locks and the class mission together skip the final siege', () => {
  for (const locks of [1, 2])
    for (const won of [false, true]) {
      const b = new Battle(23, readSave(null, 'ranger'));
      const j = b.journey;
      j.route = 'vault';
      j.enter('chase');
      j.breakout.hits = locks;
      j.company.state = won ? 'won' : 'lost';
      j.elapsed = 8;
      j.step(b, 0.01);
      assert.equal(!!j.exitAt, won);
      if (!won) {
        j.elapsed = 17.5;
        b.strikes = [];
        j.step(b, 0.01);
      }
      assert.equal(j.breachRun, locks === 2 && won);
      j.step(b, 1.4);
      assert.equal(j.segment, j.breachRun ? 'boss' : j.finaleRoad);
    }
});

test('a late Blink, charged trap shot and timed parry each turn a wave, exactly once per cast', () => {
  for (const hero of classes) {
    const b = new Battle(8, readSave(null, hero));
    const j = b.journey;
    const c = j.counter;
    const pack = [-2, 0, 2].map((x) => b.spawn('imp', x, 7));
    if (hero === 'ranger') {
      assert.ok(b.use(1));
      assert.ok(!c.ready(b));
      b.art.step(b, 0.23);
      assert.ok(c.ready(b));
      b.x = 3;
      assert.ok(!c.ready(b));
      b.x = 0;
      b.units = []; // A fallen foe leaves the ice primed.
      assert.ok(b.use(0));
      b.units = pack;
    } else {
      b.mark(b.x, 1, 1.4, 'fire');
      assert.ok(!c.ready(b));
      b.strikes[0].time = 0.56;
      assert.ok(c.ready(b));
      assert.ok(b.use(1));
      if (hero === 'paladin') {
        assert.equal(c.count, 0);
        b.hurt(5, b.strikes[0]);
      }
    }
    assert.equal(c.count, 1);
    assert.ok(!c.ready(b));
    for (let i = 0; i < 150; i++) c.step(b, 1 / 60);
    assert.ok(pack.every((u) => u.hp <= 0));
    assert.equal(c.kills, 3);
    assert.equal(c.life, 0);
  }
});

test('each class can reclaim its captives, take the skyship and bring the crew home only with three tailwinds', () => {
  for (const hero of classes)
    for (const success of [false, true])
      for (const route of [0, 1]) {
        const b = new Battle(6, readSave(null, hero));
        const j = b.journey,
          r = j.pirates;
        b.party = 30;
        j.fork();
        b.choose(route);
        j.camp();
        b.choose(0);
        assert.ok(r.active && !j.moth.available(j));
        b.x = r.aim(b);
        assert.ok(!r.ready(b));
        b.use(1);
        r.step(b, r.duration);
        assert.equal(r.lost, 6);
        assert.equal(b.party, 24);
        r.step(b, 1.3);
        r.step(b, r.duration - 1);
        b.x = -r.aim(b);
        assert.ok(!r.ready(b));
        b.x = r.aim(b);
        assert.ok(r.ready(b));
        assert.ok(b.use(1));
        assert.ok(r.won && !r.ready(b) && !r.lost && j.goal.met);
        assert.equal(b.party, route ? 30 : 36);
        assert.equal(j.secret, !!route);
        assert.equal(j.rescued, route ? 0 : 6);
        j.step(b, 1.55);
        assert.ok(j.sailing && !r.active);
        const full = b.party,
          gold = b.gold;
        assert.ok(j.deploy(b));
        assert.ok(!j.deploy(b));
        assert.equal(b.party, full - 6);
        j.crossing.collected = success ? 3 : 2;
        r.dock(b);
        r.dock(b);
        assert.equal(r.crew, success ? 'home' : 'lost');
        assert.equal(b.party, full - (success ? 0 : 6));
        assert.equal(b.gold, gold + (success ? 90 : 0));
        assert.equal(b.losses, success ? 0 : 6);
      }
});

test('raiders never take the last ally, and declining a bounty preserves both passes', () => {
  for (const n of [1, 3, 9, 36]) {
    const b = new Battle(10, readSave(null));
    const j = b.journey,
      r = j.pirates;
    j.fork();
    b.choose(0);
    j.camp();
    j.moth.bounty = 'ready';
    assert.ok(!r.planned(j));
    j.moth.bounty = 'off';
    b.party = n;
    b.choose(1);
    assert.ok(r.active);
    for (let i = 0; i < 2; i++) {
      r.step(b, r.duration);
      r.step(b, 1.3);
    }
    assert.ok(!r.active && r.finished && !r.won);
    assert.ok(b.party >= 1 && b.party + b.losses === n);
    assert.equal(r.lost, b.losses);
  }
});

test('a camp rune rewards its own movement, once per exposed phase, without skipping either shield', () => {
  for (const echo of ['storm', 'venom', 'bounce', 'blast', 'souls']) {
    const b = new Battle(7, readSave(null));
    const j = b.journey;
    j.enter('boss');
    j.echo = echo;
    j.runes.add(echo);
    const enemy = (b.boss = b.spawn(b.chapter.form, 2.5, 13));
    function move() {
      b.art.resetMove(b);
      b.x = 2.7;
      if (echo === 'storm') {
        b.art.step(b, 0.01);
        b.x = -2.7;
        b.art.step(b, 0.01);
      } else if (echo === 'venom') {
        b.art.step(b, 0.01);
        b.art.step(b, 1.51);
      } else if (echo === 'souls') {
        j.surge = 1.8;
        j.interrupt(b, enemy);
      } else {
        if (echo === 'blast') b.x = 0;
        for (let i = 0; i < 3; i++) b.art.armed(b, { target: enemy, power: 1 });
      }
    }
    move();
    move();
    assert.equal(j.runeHits, 1, echo);
    assert.ok(Math.abs(enemy.hp / enemy.max - 0.88) < 1e-6, echo);
    enemy.hp = enemy.max * 0.68;
    j.step(b, 0.01);
    assert.ok(j.sealed);
    move();
    assert.equal(j.runeHits, 1);
    j.rite.left = 0;
    move();
    assert.equal(j.runeHits, 2);
    assert.ok(Math.abs(enemy.hp / enemy.max - 0.56) < 1e-6, echo);
  }
});

test('the opening relic in every kingdom can defuse a full wave, shorten it or reflect it once', () => {
  for (let realm = 0; realm < 8; realm++) {
    const hazards = {};
    for (const timing of ['early', 'gold', 'miss']) {
      const b = new Battle(realm * 4 + 2, readSave(null)),
        j = b.journey,
        f = j.fury;
      j.enter('boss');
      const boss = (b.boss = b.spawn(b.chapter.form, 1, 13));
      assert.equal(b.realm, realm);
      assert.ok(f.begin(b));
      b.x = f.x > 0 ? -3 : 3;
      assert.ok(!b.use(0));
      b.hit(boss, boss.max);
      assert.equal(boss.hp, boss.max);
      b.art.cool[0] = 6;
      if (timing === 'miss') f.step(b, f.duration);
      else {
        if (timing === 'gold') f.step(b, f.duration - 0.85);
        b.x = f.x;
        assert.ok(b.use(0));
        assert.equal(b.art.cool[0], 6);
        if (timing === 'gold') {
          assert.ok(!b.use(0));
          assert.ok(f.cancelled && f.returnTime > 0);
          assert.equal(boss.hp, boss.max);
          f.step(b, 0.6);
          assert.ok(Math.abs(boss.hp / boss.max - 0.82) < 1e-6);
          assert.ok(b.feats === 1);
        } else assert.equal(f.outcome, 'clipped');
      }
      assert.ok(!f.active && !f.begin(b));
      assert.equal(
        b.strikes.every((s) => s.fury),
        true,
      );
      hazards[timing] = b.strikes.length;
      for (const wave of Object.values(Object.groupBy(b.strikes, (s) => s.delay))) {
        assert.ok(
          [-3, 0, 3].some((x) => wave.every((s) => Math.abs(s.x - x) >= s.width)),
          'each beat has an escape',
        );
      }
    }
    assert.ok(hazards.gold === 0 && hazards.early > 0 && hazards.early < hazards.miss);
  }
});
test('the squad leaves room for a dodge, awards its prize once and returns for stars on future marches', () => {
  const s = readSave(null),
    b = new Battle(7, s),
    j = b.journey;
  b.party = 20;
  j.enter('chase');
  j.elapsed = 6;
  b.mark(0, 1.5, 1, 'realm');
  assert.equal(j.send(b), false);
  b.strikes = [];
  j.bond.flare = 0.55;
  assert.equal(j.send(b), false);
  j.bond.flare = 0;
  assert.ok(j.send(b));
  j.company.state = 'won';
  b.status = 'won';
  b.party = 20;
  const control = new Battle(7, readSave(null));
  control.status = 'won';
  control.party = b.party;
  control.bank(readSave(null));
  b.bank(s);
  b.bank(s);
  assert.equal(b.stars, control.stars);
  assert.equal(b.gold, control.gold + 60);
  assert.equal(b.xp, control.xp + 120);
  assert.match(reward(s, b.found), /summon 4 flankers/);
  assert.ok(!new Battle(0, s).art.starforged);
  equip(s, 0);
  const next = new Battle(8, readSave(JSON.stringify(s)));
  const enemy = next.spawn('brute', 1, 16);
  assert.ok(next.art.starforged && !next.art.escort(next));
  next.starTime = 3;
  next.art.step(next, 0.1);
  assert.equal(next.bolts.filter((p) => p.target === enemy && Math.abs(p.x) > 3.5).length, 4);
  next.starTime = 0;
  assert.ok(!next.art.escort(next));
});

test('Hatch reserves the first button even over a charged trap and respects the underlying cooldown', () => {
  for (const hero of classes) {
    const b = new Battle(0, readSave(null, hero)),
      j = b.journey;
    b.ward = 100;
    play(b, () => j.sky.egg);
    b.aim = b.x = -j.sky.x;
    b.art.fields.push({ type: 'trap', x: b.x, d: 4, armed: true, life: 4 });
    b.art.cool[0] = 0;
    assert.equal(j.counter.ready(b), false);
    assert.equal(b.use(0), false);
    assert.equal(j.counter.count, 0);
    assert.equal(b.art.cool[0], 0);
    b.art.cool[0] = 5;
    b.x = j.sky.x;
    assert.ok(b.use(0));
    assert.ok(j.sky.hatched);
    assert.equal(b.art.cool[0], 5);
  }
});
function answerSignature(b) {
  const m = b.journey.signature;
  b.aim = m.escape ? (m.x > 0 ? -2.7 : 2.7) : m.x;
  if (m.canAct(b)) assert.ok(b.use(0));
}
test('the seven new finales teach, change sides and repay mastery with 22%, independent of weapon and cooldown', () => {
  const visited = new Set();
  for (const hero of classes)
    for (let n = 3; n < 32; n += 4) {
      const b = new Battle(n, readSave(null, hero)),
        j = b.journey,
        m = j.signature;
      if (!j.special) continue;
      visited.add(m.name);
      j.segment = 'boss';
      j.phase = 2;
      b.boss = b.spawn(b.chapter.form, 0, 13);
      b.boss.hp = b.boss.max * 0.34;
      b.art.cool[0] = 50;
      b.ward = 100;
      b.travel = b.length;
      b.beat = b.chapter.waves.length;
      b.rolls = [];
      j.step(b, 1 / 60);
      assert.ok(j.sealed && m.active);
      play(
        b,
        () => m.done,
        () => answerSignature(b),
      );
      assert.equal(m.hits, 2, m.name);
      assert.ok(m.perfect && !j.mistakes && !j.sealed);
      assert.ok(Math.abs(b.boss.hp / b.boss.max - 0.12) < 0.01);
      assert.ok(b.art.cool[0] > 0);
    }
  assert.equal(visited.size, 7);
});

test('the reserve can rescue, flank or return but cannot pay twice, and never replaces a strike order', () => {
  for (const tactic of ['rescue', 'flank', 'return']) {
    const b = new Battle(19, readSave(null)),
      j = b.journey,
      r = j.reserve;
    b.party = 31;
    assert.ok(!j.reserve.deploy(b));
    b.party = 32;
    assert.ok(j.reserve.deploy(b));
    assert.ok(r.ready && b.party === 24);
    assert.ok(!j.reserve.deploy(b));
    j.segment = 'boss';
    b.boss = b.spawn('sovereign', 1, 13);
    const hp = b.boss.max;
    if (tactic === 'rescue') {
      j.fail(b);
      assert.equal(j.mistakes, 0);
      assert.equal(r.state, 'rescued');
      assert.equal(b.party, 24); // The next failure still costs ceil(24 × .38) allies.
      j.fail(b);
      assert.equal(j.mistakes, 1);
    } else if (tactic === 'flank') {
      assert.ok(j.reserve.deploy(b));
      assert.equal(r.state, 'flanked');
      assert.ok(Math.abs(b.boss.hp / hp - 0.84) < 0.001);
      assert.ok(!j.reserve.deploy(b));
    }
    j.phase = 3;
    b.hit(b.boss, hp * 3);
    assert.equal(b.status, 'won');
    assert.equal(b.party, tactic === 'return' ? 32 : tactic === 'rescue' ? 14 : 24);
  }
});
test('both legendary powers survive a save with one item per slot and the same equipment indices', async () => {
  const { changePower } = await server.ssrLoadModule('/src/rune-march/gear.ts');
  const s = readSave(null);
  for (const slot of slots) {
    const g = { slot, level: 19, style: 0 };
    receive(s, g);
    equip(s, s.bag.length - 1);
    const old = legend(g);
    assert.ok(changePower(g));
    assert.notEqual(legend(g).name, old.name);
    assert.equal(receive(s, { slot, level: 19, style: 0 }), false);
  }
  const saved = readSave(JSON.stringify(s));
  const b = new Battle(22, saved);
  assert.equal(b.art.alt.size, 8);
  assert.equal(b.art.legendary.size, 0);
  assert.equal(saved.bag.length, 8);
  b.party = 36;
  assert.ok(b.journey.reserve.deploy(b));
  assert.equal(b.party, 32);
  b.x = 2.6;
  b.art.step(b, 0.1);
  b.x = -2.6;
  b.art.step(b, 0.1);
  assert.equal(b.art.volley(b), 1.6);
  b.art.step(b, 1.1);
  assert.equal(b.art.volley(b), 2);
  b.boss = b.spawn('seer', 1, 13);
  b.journey.segment = 'boss';
  assert.ok(b.journey.reserve.deploy(b));
  assert.equal(b.journey.reserve.percent, 23);
  for (const slot of slots) assert.ok(changePower(saved.bag[saved[slot]]));
  assert.equal(new Battle(22, saved).art.legendary.size, 8);
  assert.equal(changePower({ level: 1, slot: 'head', style: 2 }), false);
});
test('an echo from a perfect ambush protects one missed meteor without awarding a perfect duel', () => {
  const b = new Battle(27, readSave(null)),
    j = b.journey,
    m = j.signature;
  j.segment = 'boss';
  j.phase = 3;
  j.ambush.charged = true;
  b.boss = b.spawn('sovereign', 2, 13);
  m.start(b);
  for (let i = 0; i < 800 && !m.done; i++) {
    b.x = 0;
    m.step(j, b, 1 / 60);
  }
  assert.ok(m.done && m.rescued && !m.perfect);
  assert.equal(m.hits, 1);
  assert.equal(j.mistakes, 1);
});
test('every non-clockwork guardian can free both cages or both vault seals with the same learned move', () => {
  for (const hero of classes)
    for (const route of ['village', 'vault'])
      for (let stage = 3; stage < 32; stage += 4) {
        const b = new Battle(stage, readSave(null, hero)),
          j = b.journey,
          m = j.signature;
        if (!j.special) continue;
        j.route = route;
        j.segment = route;
        j.breakout.begin(j, b);
        for (let i = 0; i < 800 && j.breakout.active; i++) {
          b.x = m.escape ? (m.x > 0 ? -2.7 : 2.7) : m.x;
          if (m.canAct(b)) assert.ok(b.use(0));
          j.breakout.step(j, b, 1 / 60);
        }
        assert.equal(j.breakout.hits, 2, m.name);
        assert.equal(j.rescued, route === 'village' ? 6 : 0);
        assert.equal(j.secret, route === 'vault');
        assert.ok(!m.active && !m.perfect && m.raid);
        j.segment = 'boss';
        b.boss = b.spawn('sovereign', 0, 13);
        assert.ok(j.fury.begin(b) && j.fury.escort);
        assert.ok(!b.use(0) && !b.use(1));
        j.fury.step(b, 2);
        assert.ok(!j.sealed && Math.abs(b.boss.hp / b.boss.max - 0.82) < 0.001);
        assert.ok(!j.fury.begin(b));
      }
});
test('the Duchess and Owl can be beaten by blinking out, parrying late or laying a trap and escaping', async () => {
  const { highPoint } = await server.ssrLoadModule('/src/rune-march/mastery.ts');
  for (const hero of classes)
    for (const stage of [15, 27]) {
      const b = new Battle(stage, readSave(null, hero)),
        j = b.journey,
        m = j.signature;
      j.segment = 'boss';
      j.phase = 3;
      b.boss = b.spawn('sovereign', 0, 13);
      b.boss.hp = b.boss.max * 0.34;
      m.start(b);
      for (let i = 0; i < 800 && m.active; i++) {
        b.x = hero === 'ranger' && m.escape ? -m.anchor : m.anchor;
        if (m.opportunity(b)) {
          assert.equal(m.escape, hero !== 'ranger');
          assert.ok(b.use(1));
          assert.ok(!b.use(1));
        }
        m.step(j, b, 1 / 60);
      }
      assert.equal(m.turns, 2);
      assert.equal(b.status, 'won');
      assert.match(highPoint(b), /34%/);
    }
});
test('Glass crown rejects reserve insurance even with a full army', () => {
  const s = readSave(null);
  s.stars[19] = 3;
  const b = new Battle(19, s, false, 1);
  b.party = 36;
  assert.equal(b.journey.reserve.deploy(b), false);
  b.journey.fail(b);
  assert.equal(b.status, 'lost');
});

test('simple display defaults survive missing or invalid preferences', () => {
  for (const raw of [null, 'null', '{', '{"orders":1,"detours":"yes"}']) {
    assert.deepEqual(preferences(raw), { orders: false, detours: false });
  }
  assert.deepEqual(preferences('{"orders":true,"detours":true}'), { orders: true, detours: true });
});

test('only optional detours are skipped, without buying anything or choosing a rune', () => {
  const b = new Battle(9, readSave(null));
  const j = b.journey;
  const defaults = preferences(null);
  j.fork();
  assert.equal(takeMainRoad(b, defaults), false);
  assert.ok(b.choose(0));
  j.camp();
  assert.equal(takeMainRoad(b, defaults), false);
  assert.equal(j.runes.size, 1);
  assert.match(explain(b), /second power/);
  assert.ok(b.choose(0));
  j.enter('ambush');
  b.gold = 60;
  j.offer(b.gold);
  assert.equal(takeMainRoad(b, { detours: true, orders: false }), false);
  assert.equal(j.prompt.kind, 'detour');
  assert.equal(takeMainRoad(b, defaults), true);
  assert.equal(j.prompt, undefined);
  assert.equal(j.segment, 'chase');
  assert.equal(b.gold, 60);
  assert.equal(takeMainRoad(b, defaults), false);
});

test('pause advice follows the active encounter and names the right interrupt for each hero', () => {
  for (const hero of classes) {
    const b = new Battle(0, readSave(null, hero));
    assert.match(explain(b), /Drag to aim/);
    b.journey.surge = 2;
    const advice = explain(b);
    assert.ok(advice.includes(techniques[hero][0].short));
    assert.ok(advice.includes(b.chapter.boss));
    assert.equal(b.journey.channel, 2);
    assert.equal(b.time, 0);
  }
});

test('timed squad orders have priority over Reserve, and both hide by default', () => {
  const b = new Battle(19, readSave(null, 'paladin'));
  const j = b.journey;
  j.enter('chase');
  b.party = 36;
  j.elapsed = 6;
  const prefs = { orders: true, detours: false };
  assert.ok(j.reserve.available(b));
  assert.ok(j.company.available(j, b));
  assert.equal(armyOrder(b, preferences(null)), undefined);
  assert.equal(armyOrder(b, prefs), 'send');
  j.elapsed = 14;
  assert.equal(armyOrder(b, prefs), 'reserve');
});

test('hero mantles have distinct crests and blend the moving hem into the back', async () => {
  const { jointNames } = await server.ssrLoadModule('/src/rune-march/models.ts');
  const crests = new Set();
  for (const hero of classes) {
    const g = heroModel(true, hero);
    const { skinIndex, skinWeight, pigment } = g.attributes;
    let blended = 0;
    for (let i = 0; i < skinWeight.count; i++) {
      assert.ok(Math.abs(skinWeight.getX(i) + skinWeight.getY(i) - 1) < 1e-5);
      if (skinWeight.getY(i) > 0 && skinWeight.getX(i) > 0 && pigment.getZ(i) > 0) {
        assert.equal(jointNames[skinIndex.getY(i)], 'hem');
        assert.equal(jointNames[skinIndex.getX(i)], 'cape');
        assert.equal(Math.floor(pigment.getY(i) * 3), 2);
        crests.add(Math.floor(pigment.getX(i) * 3));
        blended++;
      }
    }
    assert.ok(blended > 0);
    g.dispose();
  }
  assert.equal(crests.size, 3);
});

test('every world has textured, articulated natives and guardians with valid joint pivots', async () => {
  const { realmCreature } = await server.ssrLoadModule('/src/rune-march/bestiary.ts');
  const { monster } = await server.ssrLoadModule('/src/rune-march/models.ts');
  function verify(g) {
    const { position, hinge, pigment } = g.attributes;
    assert.equal(hinge.count, position.count);
    assert.equal(pigment.count, position.count);
    assert.ok(pigment.array.every((x) => x >= 0 && x <= 1));
    assert.ok(hinge.array.every(Number.isFinite));
    assert.ok(hinge.array.some((v, i) => i % 4 === 3 && v !== 0));
    assert.ok(pigment.array.some((v, i) => i % 3 === 2 && v > 0));
    g.dispose();
  }
  for (let realm = 0; realm < 8; realm++) {
    verify(realmCreature(realm, false));
    verify(realmCreature(realm, true));
  }
  for (const kind of ['imp', 'skimmer', 'redcap', 'ironback', 'bat', 'brute', 'seer', 'drake', 'thief', 'titan'])
    verify(monster(kind));
});

test('Bramble Sling points to the next vine immediately, then offers Throw before the bonus window', () => {
  const b = new Battle(1, readSave(null, 'mage'));
  const j = b.journey,
    r = j.breakout;
  j.route = 'village';
  r.begin(j, b);
  b.x = 0;
  const start = r.lane();
  assert.match(r.hint(b), start > 0 ? /right.*1\/2/ : /left.*1\/2/);
  b.x = start;
  r.step(j, b, 1 / 60);
  assert.equal(r.lane(), -start);
  assert.match(r.hint(b), start > 0 ? /left.*2\/2/ : /right.*2\/2/);
  b.x = -start;
  r.step(j, b, 1 / 60);
  assert.equal(r.hint(b), 'Tap Throw');
  b.art.cool[0] = 0.03;
  assert.match(r.hint(b), /Throw in/);
  b.art.cool[0] = 0;
  assert.ok(r.launch(b));
  assert.equal(r.stars, 0);
});

test('lantern and idol cues follow the actual catch boundary, reward and current position', () => {
  const b = new Battle(1, readSave(null, 'mage'));
  const j = b.journey,
    c = j.crossing;
  j.route = 'village';
  c.drop = { x: 0, d: 1, vault: false };
  b.x = -c.catchWidth;
  assert.match(c.hint(b.x), /right.*lantern/);
  b.x = 2;
  assert.match(c.hint(b.x), /left.*lantern/);
  b.x = 1;
  assert.match(c.hint(b.x), /Stay.*\+1 guard/);
  const guard = b.guard;
  c.step(j, b, 0.15);
  assert.equal(b.guard, guard + 1);
  j.route = 'vault';
  c.drop = { x: 0, d: 1, vault: true };
  const gold = b.gold;
  assert.match(c.hint(b.x), /Stay.*\+20g/);
  c.step(j, b, 0.15);
  assert.equal(b.gold, gold + 20);
});
