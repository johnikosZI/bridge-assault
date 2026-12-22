// Estimates how many tries each campaign stage takes, by playing whole careers with clumsy bots:
// fresh save, one Boot Camp upgrade, then upgrades bought only from gold the bot earned.
//
//   node scripts/difficulty.mjs [root] [players] [lastStage]
//
// The bot reacts late, misses some warnings, sometimes takes the worse gate, aims loosely and often forgets
// the Market. Its traits were fitted to player telemetry, so read the results as a comparison between two
// versions of the levels, not as a forecast for real players.
import { fork } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createHeadlessEngine } from './headlessEngine.mjs';

const [root = fileURLToPath(new URL('..', import.meta.url)), players = '60', lastStage = '11'] = process.argv.slice(2);
const workers = Number(process.env.WORKERS ?? 5);

/** [worst, best] for each trait, interpolated by skill. `skill` itself is [mean, spread]. */
const bot = {
  skill: [0.62, 0.24], reaction: [0.62, 0.3], miss: [0.45, 0.08], novelty: [1.2, 0.5], bossEase: [0.25, 0.25], tunnel: [0.6, 0.15],
  wrongGate: [0.42, 0.06], aim: [0.75, 0.25], drift: [0.22, 0.04], settle: [4, 1.6], market: [0, 0.5], ultDelay: [9, 2],
  ...JSON.parse(process.env.BOT ?? '{}'),
};

/** Plays one career and returns every run. */
function career(g, getUpgradeCost, { seed, lastStage, maxTries }) {
  const rng = s => () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const rand = rng(seed * 7919 + 1);
  Math.random = rng(seed * 104729 + 3);
  const normal = () => (rand() + rand() + rand() + rand() - 2) * 1.73;

  // PLAYER: skill 0 is a first-timer who misses a lot, 1 is an attentive regular.
  const skill = Math.min(1, Math.max(0, bot.skill[0] + bot.skill[1] * normal()));
  const player = Object.fromEntries(Object.entries(bot).map(([trait, [worst, best]]) => [trait, worst + (best - worst) * skill]));
  const met = {};                // how often each kind of threat has been seen: new ones are missed more

  localStorage.clear();
  const save = g.save = {
    ...g.save, gold: 0, unlockedStage: 1, selectedStage: 1, squadLevel: 2, damageLevel: 1, fireRateLevel: 1,
    tutorialCompleted: true, keeps: {}, twoStarGoal: undefined, stageStars: {}, claimedStarChests: [],
    unlockedWeapons: ['helicopter', 'minigun'], weaponLevels: {}, unlockedCommanders: [], commanderLevels: {},
    selectedCommander: null, turboMode: false, masteryWins: [], contracts: [], trophies: [], supplyOrder: null,
  };
  const shop = () => {
    for (;;) {
      const options = [['squadLevel', 300], ['damageLevel', 350], ['fireRateLevel', 400]]
        .map(([key, base]) => ({ key, cost: getUpgradeCost(save[key], base) }))
        .filter(o => o.cost <= save.gold).sort((a, b) => a.cost - b.cost);
      if (!options.length) return;
      const pick = rand() < 0.7 ? options[0] : options[Math.floor(rand() * options.length)];
      save.gold -= pick.cost;
      save[pick.key]++;
    }
  };

  function play(stage, attempts) {
    g.loadStage(stage, true);
    const levels = [save.squadLevel, save.damageLevel, save.fireRateLevel];
    const lanes = g.layout.laneXs, half = g.layout.clampX;
    const seen = new Map();      // threat -> time it registers, or Infinity when it is missed
    const choices = new Map();   // gate row -> gate the player decided on
    let aimX = 0, planAt = 0, ultAt = -1, wander = 0, t = 0, plan = 0, peak = g.squadCount;
    const spots = [];
    for (let x = -half; x <= half + 0.01; x += half / 5) spots.push(x);
    const settle = player.settle * 0.8 ** (attempts - 1) * (0.7 + 0.6 * rand());
    const notices = (threat, kind, ease = 1) => {
      if (!seen.has(threat)) {
        const novelty = 1 + player.novelty * Math.exp(-(met[kind] ?? 0) / 5);
        met[kind] = (met[kind] ?? 0) + 1;
        seen.set(threat, rand() < Math.min(0.85, player.miss * ease * novelty) ? Infinity : t + player.reaction * (0.7 + rand() * 0.8));
      }
      return seen.get(threat) <= t;
    };
    // Some targets never get picked: the player is busy with another lane.
    const ignored = new Map();
    const engages = enemy => {
      if (!ignored.has(enemy)) ignored.set(enemy, !enemy.isBoss && rand() < player.tunnel);
      return !ignored.get(enemy);
    };
    const worth = gate => {
      if (gate.op === 'mul') return g.squadCount * (gate.value - 1);
      if (gate.op === 'add') return gate.value;
      if (gate.op === 'mystery') return 7;
      return 1 + g.squadCount * gate.value / 130;
    };
    const decide = () => {
      const danger = [], pull = [];
      for (const o of g.obstacles) if (!o.hit && o.z > -15 && o.z < 1.5 && notices(o, 'barrier', 0.4)) danger.push([o.x, o.width / 2 + 0.7, 9]);
      for (const b of g.barrels) if (!b.broken && !b.collected && b.z > -9 && b.z < 1.5 && notices(b, 'cache', 0.4)) danger.push([b.x, 2.6, 7]);
      for (const k of g.kegs) if (!k.exploded && k.z > -8 && k.z < 1.5 && notices(k, 'keg')) danger.push([k.x, 1.7, 7]);
      for (const h of g.hazards) if (h.state === 'falling' && notices(h, 'mortar')) danger.push([h.x, h.radius + 0.3, 8]);
      for (const z of g.zones) if (z.active && notices(z, 'ground')) danger.push([z.x, z.halfW + 0.4, 5]);
      for (const k of g.knights) {
        if (k.dead || k.z < -62) continue;
        if (k.archetype === 'charger' && !k.isBoss) {
          if (k.chargeState !== 'approach' && k.z < 0 && notices(k, 'charger')) danger.push([k.x, 2.1, 9]);
        } else if (k.archetype === 'sawblade' && !k.isBoss) {
          if (k.sawRevved && k.z > -26 && k.z < 0 && notices(k, 'saw')) danger.push([k.x, 2.2, 9]);
        } else if (k.slamWindup > 0 && (k.isBoss || g.slamThreatens(k) || k.z > -7)) {
          // Every swing is a new warning to notice.
          const swing = k.swing ??= {};
          if (notices(swing, k.isBoss ? 'boss' : 'slam', k.isBoss ? player.bossEase : 1)) danger.push([k.x, k.isBoss ? 2.5 : k.slamRadius + 1.1, 9]);
        } else k.swing = undefined;
        if (!k.isBoss && k.z > -5 && k.z < 1.8 && notices(k.visual, 'contact')) danger.push([k.x, 1.9 * k.scale, 6]);
        if (engages(k)) pull.push([k.x, 1.3, k.isBoss ? 3.4 : k.z > -45 ? 2.2 + 0.05 * (k.z + 45) : 0.6]);
      }
      for (const h of g.hordes) if (!h.dead && h.z > -60 && h.z < 0) {
        if (engages(h)) pull.push([h.x, 1.5, h.z > -45 ? 2.2 + 0.05 * (h.z + 45) : 0.6]);
        if (h.z > -5 && h.count > 6 && notices(h, 'raiders')) danger.push([h.x, 2.2, 2.5]);
      }
      for (const b of g.barrels) if (!b.collected && b.z < 0) {
        if (b.broken) pull.push([b.x, 1.8, 4]);
        else if (b.z > -50 && b.z < -10) pull.push([b.x, 1.4, 1.7]);
      }
      // Pick once per row. A wrong pick is any other lane, read as if it were the good one.
      let row = null;
      for (const gate of g.gates) if (!gate.triggered && gate.z < 0 && gate.z > -24 && (!row || gate.z > row.z)) row = gate;
      if (row?.compact) pull.push([row.x, row.width / 2, 3]);
      else if (row) {
        const same = g.gates.filter(o => !o.triggered && o.rowZ === row.rowZ);
        if (!choices.has(row.rowZ)) {
          same.sort((a, b) => worth(b) - worth(a));
          choices.set(row.rowZ, same.length > 1 && rand() < player.wrongGate ? same[1 + Math.floor(rand() * (same.length - 1))] : same[0]);
        }
        const pick = choices.get(row.rowZ);
        if (worth(pick) > 0) pull.push([pick.x, pick.width / 2, 3.2 + (24 + row.z) * 0.06]);
        for (const o of same) if (worth(o) < 0 && o !== pick && o.z > -7) danger.push([o.x, o.width / 2, 4]);
      }
      let best = -Infinity, bestX = aimX;
      for (const x of spots) {
        let score = -Math.abs(x - g.playerX) * 0.12;
        for (const [px, w, v] of pull) score += v * Math.max(0, 1 - Math.max(0, Math.abs(x - px) - w * 0.5) / w);
        for (const [dx, r, v] of danger) if (Math.abs(x - dx) < r) score -= v;
        if (score > best) { best = score; bestX = x; }
      }
      return bestX;
    };
    for (let i = 0; i < 60 * 330 && g.phase === 'playing'; i++) {
      if (g.perkDraft) g.pickPerk(g.perkDraft[Math.floor(rand() * g.perkDraft.length)].id);
      t += 1 / 60;
      if (t >= planAt && t > settle) {
        planAt = t + 0.14 + rand() * 0.14;
        if (wander <= t) { // otherwise looking away for a moment
          if (rand() < player.drift * 0.12) wander = t + 0.6 + rand() * 0.9;
          const next = decide();
          if (Math.abs(next - plan) > 0.6) aimX = next + normal() * player.aim;
          plan = next;
        }
      }
      g.targetX += Math.max(-0.26, Math.min(0.26, aimX - g.targetX));
      if (g.overdrive >= 100 && !g.ultimateBusy() && g.enemyEngaged()) {
        if (ultAt < 0) ultAt = t + player.ultDelay * (0.3 + rand());
        if (t > ultAt) { g.triggerUltimate(); ultAt = -1; }
      }
      g.stepFrame(1 / 60);
      peak = Math.max(peak, g.squadCount);
    }
    if (g.triumph) g.endTriumph();
    const boss = g.knights.find(k => k.isBoss && !k.dead && k.bossArrived);
    return { stage, won: g.phase === 'victory', progress: Math.min(1, g.distance / g.campaignGoal), at: Math.round(g.distance), levels, squad: g.squadCount, peak,
      seconds: Math.round(t), gold: g.runCoins, skill, boss: boss ? +(boss.hp / boss.maxHp).toFixed(2) : null, losses: Object.fromEntries(g.losses.taken), last: g.losses.last };
  }

  const runs = [];
  for (let stage = 1; stage <= lastStage; stage++) {
    for (let attempt = 1; ; attempt++) {
      const run = play(stage, attempt);
      run.attempt = attempt;
      runs.push(run);
      if (run.won) { if (rand() < Math.max(0.75, player.market)) shop(); break; }
      if (attempt >= maxTries) return runs; // gives up
      if (rand() < player.market) shop();
    }
  }
  return runs;
}

if (process.send) {
  const { engine, load } = await createHeadlessEngine(root);
  const { getUpgradeCost } = await load('/src/game/storage.ts');
  // Combat never reads these, so skip them to fit more runs in.
  const still = () => {};
  engine.prewarmStageAssets = engine.spawnBurst = engine.updateParticles = engine.popText = engine.updateCamera = engine.damageDeck = still;
  engine.battlefield.update = engine.lightning.update = engine.shocks.update = engine.updateTriumph = engine.emitHud = still;
  process.on('message', seed => process.send(career(engine, getUpgradeCost, { seed, lastStage: Number(lastStage), maxTries: Number(process.env.MAX_TRIES ?? 15) })));
  process.send('ready');
  await new Promise(() => {});
}

const careers = [];
let next = 1;
await Promise.all(Array.from({ length: workers }, () => new Promise((done, fail) => {
  const child = fork(fileURLToPath(import.meta.url), process.argv.slice(2));
  child.on('message', result => {
    if (result !== 'ready') careers.push(result);
    if (next <= Number(players)) child.send(next++);
    else { child.kill(); done(); }
  });
  child.on('exit', code => { if (code) fail(new Error('A worker stopped with code ' + code)); });
})));

const runs = careers.flat();
const mean = list => list.length ? list.reduce((a, b) => a + b, 0) / list.length : NaN;
console.log('stage  tried cleared  tries  win%  1st%  lose@  levels(arrive)   gold/win  squad peak->win  boss-loss%  top losses in defeats');
for (let stage = 1; stage <= Number(lastStage); stage++) {
  const here = runs.filter(r => r.stage === stage);
  if (!here.length) break;
  const wins = here.filter(r => r.won), defeats = here.filter(r => !r.won), first = here.filter(r => r.attempt === 1);
  const causes = {};
  for (const run of defeats) for (const [cause, n] of Object.entries(run.losses)) causes[cause] = (causes[cause] ?? 0) + n;
  const total = Object.values(causes).reduce((a, b) => a + b, 0);
  const top = Object.entries(causes).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([c, n]) => `${c} ${Math.round(100 * n / total)}%`).join(', ');
  console.log([String(stage).padStart(5), String(first.length).padStart(6), String(wins.length).padStart(7), mean(wins.map(r => r.attempt)).toFixed(1).padStart(6),
    String(Math.round(100 * wins.length / here.length)).padStart(5), String(Math.round(100 * first.filter(r => r.won).length / first.length)).padStart(5),
    (Math.round(100 * mean(defeats.map(r => r.progress))) + '%').padStart(6), [0, 1, 2].map(i => mean(first.map(r => r.levels[i])).toFixed(1)).join('/').padStart(14),
    String(Math.round(mean(wins.map(r => r.gold)))).padStart(9), `${Math.round(mean(wins.map(r => r.peak)))}->${Math.round(mean(wins.map(r => r.squad)))}`.padStart(12),
    String(Math.round(100 * defeats.filter(r => r.boss !== null).length / Math.max(1, defeats.length))).padStart(9), '   ' + top].join(' '));
}
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(runs));
