import assert from 'node:assert/strict';
import { after, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createHeadlessEngine } from '../scripts/headlessEngine.mjs';

const { engine: g, hud, load, close } = await createHeadlessEngine(fileURLToPath(new URL('..', import.meta.url)));
after(close);
const { ROAD_SHARE, reachPercent, stageReach } = await load('/src/game/reach.ts');
const { reachLine, reachNote } = await load('/src/ui/reachBar.ts');
const { writeSave } = await load('/src/game/storage.ts');

const boss = (left, isMidBoss = false) => ({ isBoss: true, isMidBoss, dead: false, z: -14, hp: left * 1000, maxHp: 1000, bossTitle: 'Iron Juggernaut' });
function lose(road, knights = []) {
  g.loadStage(3, true);
  g.distance = g.campaignGoal * road;
  g.knights = knights;
  g.handleDefeat();
  g.knights = [];
  return hud.last.reach;
}
beforeEach(() => { delete g.save.furthest; g.save.stageStars = {}; });

test('the road fills the first part and the last boss the rest', () => {
  assert.equal(stageReach(0, null), 0);
  assert.equal(stageReach(0.5, null), ROAD_SHARE / 2);
  assert.equal(stageReach(1, null), stageReach(1, 1));
  assert.ok(stageReach(1, 0.12) > stageReach(1, 0.5));
  assert.equal(reachPercent(stageReach(1, 0.001)), 99);
});

test('a loss remembers the best try and shows the one before it', () => {
  assert.equal(lose(0.5).best, null);
  const second = lose(1, [boss(0.12)]);
  assert.equal(second.best, ROAD_SHARE / 2);
  assert.equal(reachLine(second), 'Iron Juggernaut had 12% health left.');
  assert.equal(reachNote(second), 'New best · was 40%');
  const third = lose(0.25);
  assert.equal(third.best, second.now);
  assert.equal(reachLine(third), 'How close you came');
  assert.equal(reachNote(third), 'Your best 98%');
});

test('a mid-boss is named but does not count as the finish', () => {
  const reach = lose(0.5, [boss(0.3, true)]);
  assert.equal(reach.now, ROAD_SHARE / 2);
  assert.equal(reach.boss.left, 0.3);
});

test('a stage already won has no best line, and Endless has no bar', () => {
  g.save.stageStars = { 3: 2 };
  lose(0.5);
  assert.equal(lose(0.3).best, null);
  g.startGame(99, 'classic');
  g.handleDefeat();
  assert.equal(hud.last.reach, null);
});

test('an older tab cannot lower the saved best', () => {
  lose(0.9);
  const best = g.save.furthest[3];
  g.save.furthest = { 3: 0.1 };
  writeSave(g.save);
  assert.equal(g.save.furthest[3], best);
});
