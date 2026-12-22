import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false, appType: 'custom', server: { middlewareMode: true, ws: false, watch: null },
});
after(() => server.close());
const run = await server.ssrLoadModule('/src/proto/graveyardRun.ts');
const { play } = await server.ssrLoadModule('/tests/graveyardBots.mjs');

const SEEDS = Array.from({ length: Number(process.env.GRAVEYARD_SEEDS || 12) }, (_, i) => 101 + i * 37);
const games = Object.fromEntries(['decent', 'novice', 'careless', 'idle'].map(bot => [bot, SEEDS.map(seed => play(run, bot, seed))]));
const wins = bot => games[bot].filter(game => game.state === 'won').length;
if (process.env.GRAVEYARD_TABLE) for (const bot in games) console.log(bot, wins(bot) + '/' + SEEDS.length, JSON.stringify(games[bot].map(g => [g.state, g.seconds, g.troops, g.candles, g.stolen, g.cause])));

// Shares of the seeds played, so GRAVEYARD_SEEDS can change without touching the limits
const share = bot => wins(bot) / SEEDS.length;

test('Graveyard Shift: a decent player nearly always wins, a first-timer sometimes, a careless one never', () => {
  assert.ok(share('decent') >= 0.83, 'decent ' + wins('decent'));
  assert.ok(share('novice') >= 0.29 && share('novice') <= 0.75, 'novice ' + wins('novice'));
  assert.ok(share('careless') <= 0.05, 'careless ' + wins('careless'));
  assert.equal(wins('idle'), 0);
});

test('Graveyard Shift: a win takes 90 to 150 seconds and nobody is stuck in an endless run', () => {
  for (const game of [...games.decent, ...games.novice]) {
    if (game.state === 'won') assert.ok(game.seconds >= 90 && game.seconds <= 150, JSON.stringify(game));
  }
  for (const list of Object.values(games)) for (const game of list) assert.notEqual(game.state, 'night', JSON.stringify(game));
});
