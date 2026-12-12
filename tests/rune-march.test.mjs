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
const { hostile } = await server.ssrLoadModule('/src/rune-march/combat.ts');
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
const { heroModel, leg } = await server.ssrLoadModule('/src/rune-march/models.ts');
const { worlds, trialLimit, crownLives } = await server.ssrLoadModule('/src/rune-march/worlds.ts');
const { guardianTurn } = await server.ssrLoadModule('/src/rune-march/encounters.ts');
const { classes, heroes } = await server.ssrLoadModule('/src/rune-march/heroes.ts');

const { tactics, techniques, pairs, runes, awakenings } = await server.ssrLoadModule(
  '/src/rune-march/expedition.ts',
);
const { trailModel } = await server.ssrLoadModule('/src/rune-march/trailModels.ts');
const { fieldGuide } = await server.ssrLoadModule('/src/rune-march/guide.ts');
const { legend } = await server.ssrLoadModule('/src/rune-march/gear.ts');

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
        else if (chest) b.aim = chest.x;
        else if (b.boss) b.aim = b.boss.x;
        else if (b.units.length) b.aim = b.units[0].x;
        if (b.charge >= 100 && (b.boss || b.travel < b.length * 0.55)) b.cast();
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

test('each hero wears only equipped items in both the portrait and the marching model', () => {
  for (const hero of classes) {
    const save = readSave(null, hero);
    const starter = portrait(save);
    for (const slot of slots) {
      const model = (battle) => (slot === 'boots' ? leg(battle.gear) : heroModel(true, hero, battle.gear));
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
  const b = new Battle(0, readSave(null, 'ranger'));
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
    for (let frame = 0; frame < 60 * 17; frame++) {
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
    assert.equal(b.journey.segment, 'village');
    b.journey.enter('ambush');
    b.journey.camp();
    assert.ok(b.choose(0));
    const [first, partner] = b.journey.runes;
    assert.equal(pairs.find(([k]) => k === first)[1], partner);
    seen.add(first);
    assert.equal(b.ability, awakenings.mage.name);
    assert.equal(new Battle(0, save).journey.runes.size, 0);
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
  const b = new Battle(0, readSave(null, 'ranger'));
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
  j.enter('ambush');
  j.camp();
  b.choose(0);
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
