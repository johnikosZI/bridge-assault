// Seeded campaign playtests, Node 22.18+
// node scripts/play-rune-march.mjs --seeds 10
// Pass --no-camp or --no-trials to skip the separate control runs.
// node scripts/play-rune-march.mjs --profile slower --hero ranger --seed 3 --seeds 1 --json
import { parseArgs } from 'node:util';
import { takeMainRoad } from '../src/rune-march/guidance.ts';
import { hostile } from '../src/rune-march/combat.ts';
import { Battle, edge, reach } from '../src/rune-march/battle.ts';
import {
  buy,
  maxRank,
  price,
  readSave,
  routes,
  startingStats,
  unlocked,
  upgrades,
} from '../src/rune-march/campaign.ts';
import { available, learn, trees, levelOf } from '../src/rune-march/talents.ts';
import { cost, equip, purchase, stock } from '../src/rune-march/gear.ts';

const profiles = {
  // Frames between observations, motor delay, steering spread, chance of missing a cue.
  typical: { scan: 10, delay: 12, spread: 0.36, miss: 0.08 },
  slower: { scan: 15, delay: 18, spread: 0.58, miss: 0.18 },
};
const { values: args } = parseArgs({
  options: {
    seeds: { type: 'string', default: '5' },
    seed: { type: 'string', default: '1' },
    profile: { type: 'string' },
    hero: { type: 'string' },
    json: { type: 'boolean' },
    compare: { type: 'boolean' },
    cycle: { type: 'boolean' },
    reserve: { type: 'boolean' },
    flank: { type: 'boolean' },
    techniques: { type: 'boolean', default: true },
    dodge: { type: 'boolean', default: true },
    late: { type: 'boolean', default: false },
    pursue: { type: 'boolean', default: false },
    block: { type: 'boolean', default: false },
    rift: { type: 'boolean', default: false },
    detours: { type: 'boolean', default: false },
    squad: { type: 'boolean', default: false },
    bounty: { type: 'boolean', default: false },
    moon: { type: 'boolean', default: false },
    camp: { type: 'boolean', default: true },
    trials: { type: 'boolean', default: true },
  },
  allowNegative: true,
});
const showDetours = args.detours || args.rift || args.pursue;
for (const k of ['seed', 'seeds']) {
  args[k] = Number(args[k]);
  if (!Number.isSafeInteger(args[k]) || args[k] < 1) throw Error('Expected a positive integer for --' + k);
}
if (!Number.isSafeInteger(args.seed + args.seeds)) throw Error('Seed range exceeds the integer limit');
function select(options, key) {
  if (!key) return Object.keys(options);
  if (!Object.hasOwn(options, key)) throw Error('Choose from ' + Object.keys(options).join(', '));
  return [key];
}

function generator(seed) {
  let state = seed;
  return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32;
}

// Compare the same preview stats as the in-game bag and forge. No free upgrades,
// assumed drops, or resets after a loss. Keep spares and skip paid stock rerolls.
function utility({ allies, power, haste, guard, move, charge }) {
  return Math.log(allies + 6) + Math.log(power) + Math.log(haste) + guard * 0.028 + move * 0.002 + charge * 0.0015;
}
function shop(save, seed) {
  // Vary the first path across campaigns, spending only earned points.
  for (let i = 0; i < 3 && available(save) > 0; i++) {
    const path = trees[save.hero][(seed + i) % 3];
    for (const node of path.nodes) learn(save, node.id);
  }
  for (const [i, item] of save.bag.entries()) {
    if (utility(startingStats(save, item)) > utility(startingStats(save))) equip(save, i);
  }
  while (true) {
    const now = utility(startingStats(save));
    const choices = [];
    for (const skill of upgrades) {
      const rank = save[skill];
      if (rank < maxRank && price(rank) <= save.gold) {
        const better = utility(startingStats({ ...save, [skill]: rank + 1 }));
        choices.push({ value: (better - now) / price(rank), skill });
      }
    }
    for (const [index, item] of stock(save).entries()) {
      const better = utility(startingStats(save, item));
      if (cost(item) <= save.gold && better > now) choices.push({ value: (better - now) / cost(item), index });
    }
    const best = choices.sort((a, b) => b.value - a.value)[0];
    if (!best) break;
    if (best.skill) {
      if (!buy(save, best.skill)) throw Error('Forge preview disagrees with purchase');
    } else {
      if (!purchase(save, best.index)) break;
      equip(save, save.bag.length - 1);
    }
  }
  const reload = readSave(JSON.stringify(save), save.hero);
  if (
    JSON.stringify(startingStats(reload)) !== JSON.stringify(startingStats(save)) ||
    reload.bag.length !== save.bag.length ||
    reload.xp !== save.xp ||
    reload.talents.join() !== save.talents.join()
  )
    throw Error(
      'Equipment changed on reload for ' + save.hero + ' after stage ' + save.stars.filter(Boolean).length,
    );
  return reload;
}

const visible = (mark) => !(mark.delay > 0);
const priority = { totem: 23, thief: 16, chest: 9 };
function decide(b, player, rand) {
  // Only use present screen information. Never peek at queued attacks or wave scripts.
  const focus = { anchor: 35, web: 32, egg: 25, cage: 20, goblin: 24, spider: 4, summoner: 8, commander: 6 };
  const score = (u) =>
    u.d -
    (focus[u.role] ?? 0) -
    (u.channel || (u.boss && b.journey?.channel) ? 26 : 0) +
    Math.abs(u.x - b.x) * 1.2 -
    (priority[u.kind] ?? 0);
  const foes = b.units.filter((u) => u.d < reach && !u.hidden && u.hp > 0).sort((a, c) => score(a) - score(c));
  const target = foes.length > 1 && rand() < player.miss ? foes[1] : foes[0];
  let aim = target?.x ?? b.aim;
  const mirror = b.journey?.segment === 'rift' ? b.journey.rift : undefined;
  const row = b.rows[0],
    wall = b.walls[0],
    relic = b.relics?.[0];
  const coin = b.coins.find((c) => c.d < b.speed * 1.1);
  if (coin && !target) aim = coin.x;
  if (relic && relic.d < b.speed * 1.2) aim = relic.x;
  if (row && row.d < b.speed * 1.1) {
    const recruit = b.party < 22 && (row.left.kind === 'mages' || row.right.kind === 'mages');
    const left = b.tutorial || (recruit && rand() > player.miss ? row.left.kind === 'mages' : rand() < 0.5);
    aim = left ? -2 : 2;
  }
  const drop = b.journey?.crossing.drop;
  // Pick up visible idols and lanterns when there's time to get back to safety.
  if (drop && drop.d < 8.9 && rand() >= player.miss) aim = drop.x;
  if (b.journey?.sailing && b.journey.crossing.collected < 3 && rand() >= player.miss)
    aim = b.journey.crossing.wind(b.journey, 2);
  if (mirror?.gold && rand() >= player.miss) aim = mirror.lane;
  if (b.journey?.eclipse && !b.journey.moon.resolved && rand() >= player.miss) {
    const m = b.journey.moon;
    aim = m.locked ? (m.aim > 0 ? -2.9 : 2.9) : m.target;
  }
  const sky = b.journey?.sky;
  if (args.techniques && sky?.egg && rand() >= player.miss) aim = sky.x;
  if (sky?.ring && sky.ring.d / b.speed < 1.12 && rand() >= player.miss) aim = sky.ring.x;
  if (wall && wall.d < b.speed * 1.6) aim = wall.x;
  const marks = b.strikes.filter((s) => visible(s) && s.time < 1 && s.time > b.starTime);
  const risky = (x) => marks.some((s) => Math.abs(s.x - x) < s.width + 0.18);
  if ((b.tutorial || args.dodge) && risky(aim) && rand() >= player.miss) {
    const safe = [-3, -1.5, 0, 1.5, 3].filter((x) => !risky(x));
    aim = safe.sort((a, c) => Math.abs(a - aim) - Math.abs(c - aim))[0] ?? aim;
  }
  const ship = b.journey?.pirates;
  if (ship?.active) {
    return {
      aim: ship.aim(b) + (rand() * 2 - 1) * player.spread,
      first: args.techniques && !!target,
      second: args.techniques && ship.ready(b) && rand() > player.miss,
      cast: false,
    };
  }
  const breakout = b.journey?.breakout;
  if (breakout?.active && !b.journey.special && !breakout.settling) {
    return {
      aim: breakout.lane() + (rand() * 2 - 1) * player.spread,
      first:
        args.techniques &&
        breakout.carrying &&
        breakout.aimed(b) &&
        (!args.late || breakout.late) &&
        rand() > player.miss,
      second: false,
      cast: false,
    };
  }
  const fury = b.journey?.fury;
  if (fury?.active)
    return {
      aim: fury.x + (rand() * 2 - 1) * player.spread,
      first:
        args.techniques &&
        fury.aimed(b) &&
        (fury.gold ? rand() > player.miss : !args.late && rand() < player.miss * 0.19),
      second: false,
      cast: false,
    };
  const move = b.journey?.signature;
  if (move?.active)
    return {
      aim:
        (move.escape && !(args.late && args.techniques && !move.opening && b.hero !== 'ranger')
          ? move.x > 0
            ? -2.65
            : 2.65
          : move.x) + (move.realm === 3 ? 0 : (rand() * 2 - 1) * player.spread),
      first: args.techniques && move.canAct(b) && rand() > player.miss,
      second: args.late && args.techniques && move.opportunity(b) && rand() > player.miss,
      cast: false,
    };
  const reversal = b.journey?.reversal;
  if (reversal?.active) {
    return {
      aim: (reversal.held ? reversal.target(b).x : reversal.x) + (rand() * 2 - 1) * player.spread,
      cast: false,
      first:
        args.techniques &&
        reversal.held &&
        b.inLane(reversal.target(b)) &&
        (!args.late || reversal.late) &&
        rand() >= player.miss,
      second: false,
    };
  }
  const moth = b.journey?.moth;
  if (moth?.away && !moth.time && args.techniques) {
    const move = b.journey.echo;
    if (move === 'blast') aim = 0;
    if (move === 'storm') aim = b.art.rail > 0 ? -2.98 : 2.98;
    if (move === 'bounce') aim = b.x < 0 ? -2.92 : 2.92;
    if (move === 'venom') aim = b.x;
    return { aim, first: !!target?.channel, cast: false, second: false };
  }
  if (moth?.time && args.techniques) {
    return {
      aim: moth.target(b) + (rand() * 2 - 1) * player.spread,
      cast: false,
      first: !!target?.channel,
      second: moth.aimed(b) && (!args.late || moth.late) && rand() >= player.miss,
    };
  }
  const team = b.journey?.company;
  if (team?.fighting) {
    const commit = team.ready(b) && rand() >= player.miss;
    return {
      aim: (b.hero === 'mage' ? -1 : 1) * team.target + (rand() * 2 - 1) * player.spread,
      cast: false,
      first: commit && team.button(b) === 0,
      second: commit && team.button(b) === 1,
    };
  }
  if (args.techniques && b.journey?.counter.ready(b) && rand() > player.miss)
    return { aim: b.x, first: b.hero === 'ranger', second: b.hero !== 'ranger', cast: false };
  const cast = b.charge >= 100 && (b.boss || marks.length || foes.length >= 4) && rand() > 0.25;
  const first = sky?.egg
    ? args.techniques && sky.ready(b) && rand() >= player.miss
    : mirror
      ? args.techniques &&
        (mirror.gold
          ? (!args.late || mirror.shining(b.journey)) && rand() >= player.miss
          : rand() < player.miss / 6)
      : b.tutorial
        ? b.lesson === 6
        : args.techniques &&
          target &&
          (target.channel ||
            (target.boss && b.journey?.channel) ||
            (!b.boss && foes.length >= 3) ||
            (b.journey?.gates.siege && (target.role === 'anchor' || (target.boss && !b.journey.sealed))));
  const second = b.tutorial
    ? b.lesson === 7
    : args.techniques &&
      (b.hero === 'paladin'
        ? b.losses - b.restored > 1 || b.art.canParry(b)
        : b.hero === 'mage'
          ? marks.length && risky(b.x)
          : foes.some((u) => u.d < 11 && !u.boss));
  return {
    aim: aim + (rand() * 2 - 1) * player.spread,
    cast,
    first,
    second,
    block: args.block && !!b.journey?.vanguard.getTarget(b) && rand() > player.miss,
  };
}

const dt = 1 / 60;
const round = (n) => Math.round(10 * n) / 10;
function play(b, player, rand, repeat, cycle = false) {
  let next = 0,
    boss = 0,
    casts = 0,
    quiet = 0,
    idle = 0,
    noTarget = 0,
    longest = 0,
    peakUnits = 0,
    relics = 0,
    blocks = 0;
  const queue = [],
    hits = {};
  const limit = b.trial ? 41 : 420;
  const moments = [],
    choices = [],
    picks = [];
  let used = 0;
  // Count real enemies separately from gates, walls, chests and other objectives.
  // A long coin trail can feel empty even when the stage has no idle frames.
  let combat = 0,
    firstShot,
    longestBreak = 0,
    breakFrames = 0;
  const segments = {};
  for (let i = 0; i < limit * 60 && b.status === 'playing'; i++) {
    if (
      (args.reserve || args.flank) &&
      b.journey?.reserve.available(b) &&
      (!b.journey.reserve.ready || args.flank)
    )
      b.journey.reserve.deploy(b);
    if (args.squad && b.journey?.pirates.canCrew(b)) b.journey.deploy(b);
    if (args.squad && b.journey?.company.available(b.journey, b) && b.journey.elapsed > 5.1) {
      b.journey.send(b);
      queue.length = 0;
      next = i;
    }
    if (b.journey?.liveFork && b.journey.forkProgress < 0.63) {
      const pick = repeat?.[0] ?? Number(rand() < 0.5);
      const road = b.journey.roads[pick];
      if (!b.journey.lockRoute(b, pick)) throw Error('Could not choose a route');
      picks.push(pick);
      choices.push(road.name);
      moments.push(round(b.time));
    }
    if (b.journey?.prompt && !takeMainRoad(b, { detours: showDetours })) {
      const { kind, options } = b.journey.prompt;
      if (args.bounty && b.journey.moth.offer(b)) b.journey.moth.bounty = 'ready';
      if (args.moon && !b.journey.prologue && kind === 'camp') b.journey.moon.active = true;
      const pick =
        kind === 'fork'
          ? Number(rand() < 0.5)
          : kind === 'camp'
            ? rand() < 0.55
              ? 0
              : rand() < 0.5
                ? 1
                : 2
            : Number(options[0].disabled || rand() < 0.5);
      const choice =
        repeat?.[picks.length] ??
        (args.pursue && kind === 'detour' && options.length > 3 ? 3 : args.rift && kind === 'detour' ? 2 : pick);
      const index = !options[choice] || options[choice].disabled ? 1 : choice;
      picks.push(index);
      if (!b.choose(index)) throw Error('Invalid choice');
      choices.push(options[index].name);
      moments.push(round(b.time));
      queue.length = 0;
      next = i;
      continue;
    }
    if (i >= next) {
      next = i + player.scan + Math.floor(rand() * 6);
      queue.push({ ...decide(b, player, rand), at: i + player.delay + Math.floor(rand() * 4) });
    }
    if (queue[0]?.at === i) {
      const command = queue.shift();
      b.aim = command.aim;
      if (command.block) b.journey?.vanguard.post(b);
      if (!cycle) {
        if ((repeat || command.first) && b.use(0)) used++;
        if (command.second && b.use(1)) used++;
        if (command.cast && !b.starTime) {
          b.cast();
          if (b.starTime) casts++;
        }
      }
    }
    if (cycle && i % 30 === 0) {
      b.use(0);
      b.use(1);
      b.cast();
    }
    peakUnits = Math.max(peakUnits, b.units.length);
    if (b.boss) boss++;
    else {
      const target = b.units.some((u) => u.d < reach && !u.hidden && u.hp > 0);
      const segment = b.journey?.segment ?? 'training';
      const metrics = (segments[segment] ??= { frames: 0, combat: 0, crowded: 0, enemies: 0, protected: 0 });
      let count = 0;
      for (const u of b.units) if (hostile(u)) count++;
      metrics.frames++;
      metrics.enemies += count;
      if (count >= 3) metrics.crowded++;
      if (b.starTime) metrics.protected++;
      if (count) {
        metrics.combat++;
        combat++;
        breakFrames = 0;
      } else longestBreak = Math.max(longestBreak, ++breakFrames);
      noTarget = target ? 0 : noTarget + 1;
      longest = Math.max(longest, noTarget);
      // Empty lanes still demand input when a gate, collectible or strike is present.
      const active =
        target ||
        b.strikes.some(visible) ||
        b.coins.length ||
        b.relics?.length ||
        !!b.journey?.crossing.drop ||
        b.journey?.segment === 'rift' ||
        b.walls.length ||
        b.rows.some((row) => row.d < b.speed * 2);
      quiet = active ? 0 : quiet + 1;
      idle = Math.max(idle, quiet);
    }
    const losses = b.losses;
    const marks = b.strikes;
    const walls = b.walls;
    const units = b.units;
    b.step(dt);
    if (b.losses > losses) {
      const strike = marks.find((s) => s.time <= 0 && Math.abs(s.x - b.x) < s.width);
      const cause =
        strike?.type ??
        (walls.some((w) => w.d <= 0)
          ? 'wall'
          : (units.find((u) => u.d <= 0 && u.kind !== 'chest')?.kind ?? 'contact'));
      hits[cause] = (hits[cause] ?? 0) + b.losses - losses;
    }
    for (const e of b.effects) {
      if (e.sound === 'cast' || e.sound === 'bow' || e.sound === 'hammer') firstShot ??= b.time;
      if (e.sound === 'block') blocks++;
      if (e.sound === 'relic') relics++;
    }
    b.effects.length = 0;
  }
  return {
    status: b.status === 'playing' ? 'timeout' : b.status,
    stars: b.stars,
    kills: b.kills,
    xp: b.xp,
    level: levelOf(b.initialXP + b.xp),
    losses: b.losses,
    party: b.party,
    guard: b.guard,
    casts,
    used,
    choices,
    picks,
    interrupts: b.journey?.interrupts,
    missed: b.journey?.mistakes,
    breaks: b.journey?.breaks,
    mended: b.journey?.mended,
    restored: b.journey?.restored,
    gates: b.journey?.gates.picks,
    flanks: b.journey?.vanguard.saves,
    sacrifices: b.journey?.vanguard.spent,
    reserve: b.journey?.reserve.state,
    breached: b.journey?.breachRun,
    locks: b.journey?.breakout.round ? b.journey.breakout.hits : undefined,
    throw: b.journey?.reversal.held,
    riposte: b.journey?.reversal.perfect,
    signature: b.journey?.signature.hits,
    turnabout: b.journey?.signature.turns,
    pursued: b.journey?.pursued,
    moments,
    route: b.journey?.route,
    cargo: b.journey?.crossing.collected,
    goal: b.journey?.goal.met,
    echo: b.art.echoCount,
    mirrors: b.journey?.rift.score,
    perfectMirrors: b.journey?.rift.brilliant,
    prize: b.journey?.rift.prize,
    chains: b.journey?.moon.active ? b.journey.moon.cleared : undefined,
    sideGoal: b.journey?.raidBonus,
    sweep: b.journey?.sweep,
    squad: b.journey?.company.state,
    bounty: b.journey?.moth.bounty,
    runeHits: b.journey?.runeHits,
    fury: b.journey?.fury.outcome,
    counters: b.journey?.counter.count,
    countersKills: b.journey?.counter.kills,
    boarded: b.journey?.pirates.won,
    crew: b.journey?.pirates.crew,
    abducted: b.journey?.pirates.lost,
    moth: b.journey?.moth.caught,
    golden: b.journey?.moth.perfect,
    ambush: b.journey?.ambush.outcome,
    flight: b.journey?.sky.hatched,
    rings: b.journey?.sky.rings,
    air: b.journey?.sky.breaks,
    breach: b.journey?.herald,
    finesse: b.feats,
    target: b.journey?.required,
    companion: b.journey?.bond.ally,
    activations: b.journey?.bond.activations,
    surges: b.art.surges,
    rift: b.journey?.rift.outcome,
    perfect: b.perfects,
    lair: b.journey?.broodmother,
    caches: b.journey?.caches,
    firstLoss: b.firstLoss,
    blocks,
    peakUnits,
    relics,
    hits,
    seconds: round(b.time),
    boss: round(boss * dt),
    idle: round(idle * dt),
    noTarget: round(longest * dt),
    firstShot: firstShot == null ? null : round(firstShot),
    enemyGap: round(longestBreak * dt),
    combatPct: round((100 * combat * dt) / Math.max(dt, b.time - boss * dt)),
    segments,
  };
}

function stationary(stage, save, x) {
  const b = new Battle(stage, save);
  b.aim = x;
  for (let i = 0; i < 420 * 60 && b.status === 'playing'; i++) {
    if (b.journey?.prompt) b.choose(b.journey.prompt.kind === 'detour' ? 1 : 0);
    b.step(dt);
    b.effects.length = 0;
  }
  return b.status;
}

const results = [],
  trials = [],
  blocked = [],
  campWins = [],
  campTimeouts = [];
let camps = 0;
// Run each unlocked guardian twice with the same input seed. Neither copy
// banks rewards, so retries, upgrades and gold in the real campaign are untouched.
function trial(save, stage, profile, seed, phase) {
  if (!args.trials || routes[save.hero][stage]?.form !== 'sovereign' || !save.stars[stage]) return;
  const b = new Battle(stage, structuredClone(save), true);
  if (!b.trial) return;
  const rand = generator(seed * 100003 + (stage + 1) * 101 + 7);
  trials.push({
    profile,
    seed,
    phase,
    hero: save.hero,
    stage: stage + 1,
    realm: b.realm,
    name: b.chapter.boss,
    ranks: upgrades.map((skill) => save[skill]),
    ...play(b, profiles[profile], rand),
  });
}

function campaign(profile, hero, seed) {
  let save = readSave(null, hero);
  for (let stage = -1; stage < routes[hero].length; stage++) {
    if (stage > unlocked(save)) throw Error('Tried to skip locked stage');
    const where = { profile, hero, seed, stage: stage + 1 };
    if (args.camp && seed === args.seed && stage >= 0) {
      for (const x of [-edge, 0, edge]) {
        camps++;
        const outcome = stationary(stage, save, x);
        if (outcome === 'won') campWins.push({ ...where, x });
        if (outcome === 'playing') campTimeouts.push({ ...where, x });
      }
    }
    for (let attempt = 1; ; attempt++) {
      // A fresh deterministic stream per stage avoids changing every subsequent
      // input when one boss's duration changes.
      const rand = generator(seed * 100003 + (stage + 1) * 101 + attempt * 19);
      const b = new Battle(stage, save);
      const run = play(b, profiles[profile], rand);
      // Compare interrupt timing without spending the result or changing the next save.
      if (args.compare && attempt === 1 && stage >= 0) {
        const copy = new Battle(stage, save);
        run.instant = play(
          copy,
          profiles[profile],
          generator(seed * 100003 + (stage + 1) * 101 + attempt * 19),
          run.picks,
        ).status;
      }
      if (args.cycle && attempt === 1 && stage >= 0) {
        // Same earned loadout, steering policy and menu picks. Only this
        // shadow run presses both techniques and the star twice a second.
        const shadow = play(
          new Battle(stage, structuredClone(save)),
          profiles[profile],
          generator(seed * 100003 + (stage + 1) * 101 + attempt * 19),
          run.picks,
          true,
        );
        const { status, stars, seconds, losses, counters, runeHits, boarded, fury } = shadow;
        run.cycle = { status, stars, seconds, losses, counters, runeHits, boarded, fury };
      }
      const gold = save.gold;
      b.bank(save);
      run.xp = b.xp;
      run.level = levelOf(save.xp);
      run.shortcutXP = b.shortcutXP;
      if (stage >= 0)
        results.push({
          ...where,
          name: b.chapter.name,
          realm: b.realm,
          attempt,
          ranks: upgrades.map((skill) => save[skill]),
          talents: save.talents.slice(),
          gear: Object.keys(b.gear).length,
          gold,
          earnedGold: save.gold - gold,
          ...run,
        });
      if (run.status === 'timeout' || (attempt === 6 && run.status !== 'won')) {
        blocked.push({ ...where, attempt, reason: run.status });
        return;
      }
      save = shop(save, seed);
      if (run.status === 'won') break;
    }
    trial(save, stage, profile, seed, 'unlock');
  }
  for (let stage = 0; stage < routes[hero].length; stage++) trial(save, stage, profile, seed, 'complete');
}

for (const profile of select(profiles, args.profile))
  for (const hero of select(routes, args.hero))
    for (let seed = args.seed; seed < args.seed + args.seeds; seed++) campaign(profile, hero, seed);

if (args.json) console.log(JSON.stringify({ results, trials, blocked, camps, campWins, campTimeouts }));
else {
  for (const [profile, runs] of Object.entries(Object.groupBy(results, (r) => r.profile))) {
    const first = runs.filter((r) => r.attempt === 1);
    const rows = Object.entries(Object.groupBy(first, (r) => r.hero + ' ' + r.stage + ' ' + r.name)).map(
      ([level, group]) => {
        const avg = (key) => round(group.reduce((s, r) => s + r[key], 0) / group.length);
        return {
          level,
          failed: group.filter((r) => r.status !== 'won').length,
          losses: avg('losses'),
          idle: avg('idle'),
          enemyGap: avg('enemyGap'),
          combatPct: avg('combatPct'),
          boss: avg('boss'),
          seconds: avg('seconds'),
        };
      },
    );
    console.log(
      profile,
      'first clears',
      first.filter((r) => r.status === 'won').length,
      '/',
      first.length,
      'perfect runs',
      first.filter((r) => r.stars === 3).length,
      'retries',
      runs.length - first.length,
    );
    if (args.cycle)
      console.log(
        '  ability cycling',
        first.filter((r) => r.cycle.status === 'won').length,
        'clears,',
        first.filter((r) => r.cycle.stars === 3).length,
        'perfect runs',
      );
    if (args.compare)
      console.log(
        '  first clears with Q on cooldown',
        first.filter((r) => r.instant === 'won').length,
        '/',
        first.length,
      );
    for (const k of ['failed', 'losses', 'idle', 'enemyGap', 'combatPct', 'boss', 'seconds']) {
      const worst = rows
        .filter((r) => r[k] > 0)
        .sort((a, b) => (k === 'combatPct' ? a[k] - b[k] : b[k] - a[k]))
        .slice(0, 3);
      console.log(' ', k, worst.map((r) => r.level + ' (' + r[k] + ')').join(', ') || 'none');
    }
    const hard = runs.filter((r) => r.attempt >= 3 && r.status === 'won');
    if (hard.length)
      console.log(
        '  Three or more attempts',
        hard.map((r) => [r.hero, r.stage, r.seed, r.attempt]),
      );
  }
  for (const [mode, runs] of Object.entries(Object.groupBy(trials, (r) => r.profile + ' ' + r.phase))) {
    const wins = runs.filter((r) => r.status === 'won');
    const meanTime = wins.length ? round(wins.reduce((sum, r) => sum + r.seconds, 0) / wins.length) + 's' : '—';
    const defeats = Object.groupBy(
      runs.filter((r) => r.status !== 'won'),
      (r) => r.name,
    );
    const hardest = Object.entries(defeats).sort((a, b) => b[1].length - a[1].length)[0];
    console.log(
      'Crown Trials',
      mode,
      'clears',
      wins.length,
      '/',
      runs.length,
      'mean clear',
      meanTime,
      'most losses',
      hardest ? hardest[0] + ' (' + hardest[1].length + ')' : 'none',
    );
  }
  console.log('Stationary wins', campWins.length, '/', camps, campWins.slice(0, 5));
  if (campTimeouts.length) console.log('Stationary timeouts', campTimeouts.length, campTimeouts.slice(0, 5));
  console.log('Unfinished campaigns', blocked.length, blocked.slice(0, 5));
}
if (blocked.length || trials.some((r) => r.status === 'timeout')) process.exitCode = 1;
