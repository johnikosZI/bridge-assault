import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { after, test } from 'node:test';
import { createHeadlessEngine } from '../scripts/headlessEngine.mjs';
import { checkName } from '../telemetry-server/nameFilter.mjs';

const { engine, save, hud, load, close } = await createHeadlessEngine(fileURLToPath(new URL('..', import.meta.url)));
after(close);
const { GhostBook, GhostRecorder, GhostRun, MAX_CODE, RaceReferee, armyOf, challengeUrl, decodeGhost, encodeGhost, ghostBook, readChallenge } =
  await load('/src/game/ghosts.ts');
const { endlessDay } = await load('/src/game/endless.ts');
const today = endlessDay();
const cleanName = name => checkName(name).name ?? null;
const PAGE = 'https://games.example-family-site.com/bridge-assault/';

/** A lively run: constant weaving, a boss stop every 40 seconds, and a squad that jumps and bleeds. */
function run(seconds, { day = today, fell = true, step = 1 / 60 } = {}) {
  const recorder = new GhostRecorder();
  let distance = 0, x = 2, squad = 10, t = 0;
  for (let i = 0; t < seconds; i++) {
    t += step;
    if (t % 40 < 32) distance += (8 + Math.min(5.8, t / 60)) * step;
    x += (Math.sin(t * 1.7) * 3 + Math.sin(t * 0.61) * 2 - x) * 0.1;
    if (i % 400 === 0) squad = Math.min(9999, squad * 2);
    if (i % 37 === 0) squad = Math.max(1, squad - 3);
    recorder.sample(t, distance, x, squad);
  }
  return { track: recorder.finish(day, t, distance, x, squad, fell), distance, t };
}
function valueAt({ t, v }, s) {
  let i = 0;
  while (i < t.length - 2 && t[i + 1] <= s) i++;
  return v[i] + (v[i + 1] - v[i]) * Math.min(1, (s - t[i]) / (t[i + 1] - t[i]));
}

test('a run survives the trip through a link', () => {
  const { track, distance, t } = run(150);
  assert.equal(track.metres, Math.round(distance));
  const back = decodeGhost(encodeGhost(track));
  assert.equal(back.day, today);
  assert.equal(back.metres, track.metres);
  assert.equal(back.fell, true);
  assert.ok(Math.abs(back.seconds - t) < 0.06);
  assert.equal(valueAt(back.distance, 1e9), track.metres);
  assert.equal(valueAt(back.squad, 1e9), 0, 'an overrun squad ends empty');
  for (let s = 0; s < t; s += 0.7) {
    assert.ok(Math.abs(valueAt(back.distance, s) - valueAt(track.distance, s)) < 2.5, `distance at ${s}`);
    assert.ok(Math.abs(valueAt(back.x, s) - valueAt(track.x, s)) < 1.2, `place at ${s}`);
  }
  assert.equal(encodeGhost(back) !== null, true, 'a decoded ghost can be shared again');
});

test('links stay short however long the run, by losing detail instead of failing', () => {
  for (const seconds of [15, 150, 600, 2400, 9000]) {
    const { track } = run(seconds, { step: 1 / 30 });
    const code = encodeGhost(track);
    assert.ok(code.length <= MAX_CODE, `${seconds} s: ${code.length}`);
    const back = decodeGhost(code);
    assert.equal(back.metres, track.metres);
    const url = challengeUrl(PAGE + 'v2/index.html?gfx=mobile#old', code, 'Sixteen Letters.');
    assert.ok(url.length <= 1500, `${seconds} s: ${url.length}`);
    assert.ok(/[a-z]$/.test(url), 'ends on a letter so no app trims it');
  }
  assert.ok(encodeGhost(run(600).track, 80).length <= 80);
});

test('a one hour run fits the recorder and keeps its time', () => {
  const { track, t } = run(3600, { step: 0.05 });
  assert.ok(track.distance.t.length <= 1025);
  assert.ok(Math.abs(track.seconds - t) < 0.06);
  for (let i = 1; i < track.distance.t.length; i++) {
    assert.ok(track.distance.t[i] > track.distance.t[i - 1]);
    assert.ok(track.distance.v[i] >= track.distance.v[i - 1]);
  }
});

test('runs too short to race are not kept', () => {
  assert.equal(run(1).track, null);
});

// Builds text with a correct checksum around any bytes, as someone reading the source could.
const sample = Buffer.from(encodeGhost(run(60).track).slice(0, -1), 'base64url').subarray(0, -2);
function forge(edit) {
  let bytes = [...sample];
  bytes = edit(bytes) ?? bytes;
  let h = 0x811c9dc5;
  for (const b of bytes) h = Math.imul(h ^ b, 0x01000193);
  h = (h ^ (h >>> 16)) & 0xffff;
  return Buffer.from([...bytes, h >> 8, h & 255]).toString('base64url') + 'z';
}

test('hostile ghosts are refused without throwing', () => {
  const good = encodeGhost(run(60).track);
  assert.ok(decodeGhost(good));
  assert.ok(decodeGhost(forge(() => {})), 'the forger itself is sound');
  for (const bad of [undefined, null, 7, {}, [], '', 'z', 'zzzzzzzzzzzzzzzzzzzz', good.slice(0, -1), good.slice(0, 40) + 'z', good + 'z',
    good.replace(/.(?=.{20}$)/, c => c === 'A' ? 'B' : 'A'), ' ' + good, good + '\n', 'A'.repeat(MAX_CODE) + 'z', 'A'.repeat(5e6) + 'z', '<script>alert(1)</script>z']) {
    assert.equal(decodeGhost(bad), null, String(bad).slice(0, 40));
  }
  assert.equal(decodeGhost(forge(b => { b[0] = 2; })), null, 'another version');
  assert.equal(decodeGhost(forge(b => { b.push(0); })), null, 'trailing data');
  assert.equal(decodeGhost(forge(b => b.slice(0, 30))), null, 'cut short');
  assert.equal(decodeGhost(forge(b => { b.splice(1, 4, 255, 255, 255, 255); })), null, 'no such date');

  const varint = n => { const out = []; for (; n > 127; n = Math.floor(n / 128)) out.push(n % 128 | 128); return [...out, n]; };
  const fold = n => n < 0 ? -n * 2 - 1 : n * 2;
  const made = ({ day = 20261222, metres = 100, ticks = 600, fell = 0, distance = [[0, 0], [600, 200]], x = [[0, 0], [600, 0]], squad = [[0, 10], [600, 0]] }) =>
    forge(() => [1, ...[day, metres, ticks, fell].flatMap(varint),
      ...[distance, x, squad].flatMap(c => [...varint(c.length), ...c.flatMap(([t, v]) => [...varint(t), ...varint(fold(v))])])]);
  assert.ok(decodeGhost(made({})), 'the plain one is fine');
  const hostile = {
    'month 13': { day: 20261322 }, '30 February': { day: 20260230 }, 'far future': { day: 21990101 },
    'no distance': { metres: 0 }, 'absurd distance': { metres: 9e6 }, 'absurd time': { ticks: 9e6 }, 'odd flag': { fell: 9 },
    teleport: { distance: [[0, 0], [1, 198], [599, 2]] }, backwards: { distance: [[0, 0], [300, 210], [300, -10]] },
    'wrong end': { distance: [[0, 0], [600, 150]] }, 'starts late': { distance: [[5, 0], [595, 200]] },
    'time stands still': { distance: [[0, 0], [0, 10], [600, 190]] }, 'runs past its end': { distance: [[0, 0], [601, 200]] },
    'off the bridge': { x: [[0, 900], [600, 0]] }, 'negative squad': { squad: [[0, -5], [600, 5]] },
    'giant squad': { squad: [[0, 10_000_000], [600, 0]] }, 'single point': { x: [[600, 0]] },
    'endless points': { x: Array.from({ length: 1200 }, (_, i) => [i ? 1 : 0, 0]) },
  };
  for (const [why, spec] of Object.entries(hostile)) assert.equal(decodeGhost(made(spec)), null, why);

  // Any damaged or random bytes: refused or harmless, never an exception or a value out of range
  let seed = 7;
  const random = n => (seed = Math.imul(seed, 1103515245) + 12345 >>> 0) % n;
  for (let i = 0; i < 4000; i++) {
    const back = decodeGhost(forge(b => { for (let k = 0; k <= random(6); k++) b[1 + random(b.length - 1)] = random(256); }));
    if (!back) continue;
    assert.ok(back.metres <= 150_000 && back.seconds <= 10_800);
    assert.ok([...back.x.v].every(v => Math.abs(v) <= 8) && [...back.squad.v].every(v => v >= 0 && v <= 9999));
  }
});

test('a challenge is found in an address or pasted message, and only safe names are shown', () => {
  const code = encodeGhost(run(60).track);
  assert.equal(readChallenge(new URL(challengeUrl(PAGE, code, 'Mia R.')).hash, cleanName).name, 'Mia R.');
  assert.equal(readChallenge(`Can you beat me? ${challengeUrl(PAGE, code, 'Mia')} bye`, cleanName).name, 'Mia');
  assert.equal(readChallenge('#race=' + code, cleanName).name, null);
  for (const name of ['%3Cimg%20src=x%3E', 'fuck', '%E0%A4%A', 'a'.repeat(17), '%00%00%00']) {
    const found = readChallenge(`#by=${name}&race=${code}`, cleanName);
    assert.ok(!found?.name, name);
  }
  for (const text of ['', '#', '#race=', '#race=zz', '#by=Mia', '#prototypes', 'x'.repeat(3000) + '#race=' + code, code]) {
    assert.equal(readChallenge(text, cleanName), null);
  }
  const link = challengeUrl(PAGE + '?ref=mail#other', code, null);
  assert.equal(link, `${PAGE}#race=${code}`, 'nothing but the race goes into a link');
});

test('ghosts belong to their day: old ones are not kept or raced', () => {
  localStorage.clear();
  const book = new GhostBook();
  assert.equal(book.receive(encodeGhost(run(60, { day: '2025-03-01' }).track), 'Mia'), null);
  assert.equal(book.selected, 'off');
  const code = encodeGhost(run(60).track);
  assert.equal(book.receive(code, 'Mia').name, 'Mia');
  assert.equal(book.rivalFor(today).name, 'Mia');
  assert.equal(book.rivalFor('2025-03-01'), null, 'never on another day’s bridge');

  // As left over from yesterday
  localStorage.setItem('bridge_assault_ghosts', JSON.stringify({ friends: [{ code: encodeGhost(run(60, { day: '2025-03-01' }).track), name: 'Mia' }] }));
  assert.equal(new GhostBook().received.length, 0);
});

test('the best run and two friends are kept, apart from the save, and survive bad or full storage', () => {
  localStorage.clear();
  const book = new GhostBook();
  book.finished(run(90).track);
  book.finished(run(40).track);
  assert.equal(book.ownBest.track.metres, run(90).track.metres, 'a worse run does not replace the best');
  for (const [name, seconds] of [['Ann', 50], ['Bob', 60], ['Cat', 70], ['Bob', 80]]) book.receive(encodeGhost(run(seconds).track), name);
  const kept = new GhostBook();
  assert.deepEqual(kept.received.map(f => f.name), ['Bob', 'Cat']);
  assert.equal(kept.received[0].track.metres, run(80).track.metres, 'a newer link replaces the older one from the same friend');
  assert.equal(kept.selected, 'friend0');
  kept.select('own');
  assert.equal(new GhostBook().rivalFor(today).own, true);
  kept.select('off');
  assert.equal(new GhostBook().rivalFor(today), null);
  assert.equal([...['bridge_assault_save_v1']].some(k => /friends|ghost/.test(localStorage.getItem(k) ?? '')), false);

  for (const junk of ['{', '7', 'null', '[]', '{"friends":7,"own":"x"}', '{"friends":[null,{"code":5}],"own":{"1":[]},"choice":"nope"}']) {
    localStorage.setItem('bridge_assault_ghosts', junk);
    assert.equal(new GhostBook().rivalFor(today), null, junk);
  }
  const setItem = localStorage.setItem;
  localStorage.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); };
  try {
    const full = new GhostBook();
    full.receive(encodeGhost(run(60).track), 'Mia');
    assert.equal(full.rivalFor(today).name, 'Mia', 'still raced this visit');
  } finally { localStorage.setItem = setItem; }
});

test('overtaking is called once, with a clear lead, and winning uses the leaderboard’s rounding', () => {
  const ref = new RaceReferee(100);
  assert.equal(ref.judge(5, 5, false), null);
  assert.equal(ref.state, 'level');
  assert.equal(ref.judge(5, 9, false), null);
  assert.equal(ref.state, 'behind');
  assert.equal(ref.judge(9.4, 9, false), null, 'level is not past');
  assert.equal(ref.judge(12, 9, false), 'pass');
  assert.equal(ref.judge(13, 9, false), null, 'only once');
  assert.equal(ref.judge(13, 14, false), null, 'a metre back and forth is still a lead');
  assert.equal(ref.judge(16.5, 14, false), null);
  assert.equal(ref.judge(16.5, 20, false), null);
  assert.equal(ref.judge(23, 20, false), 'pass', 'a lost lead can be won back');

  assert.equal(ref.judge(80, 100, true), 'fell');
  assert.equal(ref.state, 'mark');
  assert.equal(ref.judge(100.4, 100, true), null, '100 m only draws');
  assert.equal(ref.judge(100.5, 100, true), 'win');
  assert.equal(ref.judge(120, 100, true), null);
  assert.equal(ref.state, 'beaten');

  const early = new RaceReferee(100);
  assert.equal(early.judge(20, 20, false), null);
  assert.equal(early.judge(30, 20, false), null, 'leading from the start is not overtaking');
  assert.equal(early.judge(101, 90, false), 'win', 'past the mark before the ghost gets there');
  assert.equal(early.judge(110, 100, true), 'fell');
  assert.equal(armyOf({ own: false, name: null }), 'your friend’s army');
});

test('an overrun army falls as an army, not as its last soldier', () => {
  const track = {
    day: today, metres: 100, seconds: 10, fell: true,
    distance: { t: [0, 10], v: [0, 100] }, x: { t: [0, 10], v: [0, 0] }, squad: { t: [0, 8, 9.8, 10], v: [40, 40, 4, 0] },
  };
  const sizes = [];
  let falling = 0;
  const race = new GhostRun(
    { show: (x, ahead, squad) => sizes.push(squad), fall: () => falling++, celebrate() {}, hide() {} },
    { rivalFor: () => ({ track, code: '', own: false, name: null }), finished() {} },
  );
  race.start(today);
  for (let i = 0; i < 660; i++) race.step(1 / 60, i / 10, 0, 40, 3);
  assert.ok(sizes.length > 590 && falling > 55);
  assert.ok(Math.min(...sizes) >= 30, `shrank to ${Math.min(...sizes)}`);
});

function playDaily(seed, seconds = 45) {
  const { random } = Math;
  let state = seed;
  Math.random = () => ((state = Math.imul(state ^ state >>> 15, 0x2c1b3c6d) + 0x6d2b79f5 | 0) >>> 0) / 2 ** 32;
  try {
    // Leftovers of the last run that a new stage keeps: walk cycles, camera shake, pool positions, pooled models
    Object.assign(engine, { animTime: 0, shakeStrength: 0, projCursor: 0, particleCursor: 0, hudThrottle: 0 });
    engine.loadStage(99, true); // hands the last run's models back to the pools
    engine.enemyPool.clear();
    engine.obstaclePool.clear();
    state = seed;
    engine.loadStage(99, true);
    const seen = [];
    for (let i = 0; i < seconds * 60 && engine.phase === 'playing'; i++) {
      engine.squadCount = Math.max(60, engine.squadCount);
      engine.targetX = Math.sin(i / 50) * 2.5;
      if (engine.perkDraft) engine.pickPerk(engine.perkDraft[0].id);
      engine.stepFrame(1 / 60);
      if (i % 60 === 0) seen.push([engine.distance, engine.squadCount, engine.playerX, engine.kills].join());
    }
    return { seen, distance: engine.distance, random: state };
  } finally { Math.random = random; }
}

test('a real Daily run is recorded at the leaderboard’s distance, and racing it changes nothing', async () => {
  localStorage.clear();
  ghostBook.forgetOwn();
  save.tutorialCompleted = true;
  await engine.startGame(99, 'daily');
  playDaily(1234);
  const alone = playDaily(1234);
  assert.equal(engine.ghosts.view, null);
  assert.deepEqual(playDaily(1234), alone, 'runs repeat exactly, or the comparison below means nothing');
  engine.recordEndlessDistance();
  const own = ghostBook.ownBest;
  assert.equal(own.track.metres, Math.round(alone.distance));
  assert.equal(own.track.metres, save.dailyEndlessBest.metres);

  ghostBook.receive(own.code, 'Mia');
  const raced = playDaily(1234);
  assert.equal(engine.ghosts.view.rival.name, 'Mia');
  assert.deepEqual(raced, alone, 'same distances, troops, steering, kills and random numbers');
  assert.ok(Math.abs(engine.ghosts.view.gap) <= 1, 'the same run stays level with itself');

  engine.setPaused(true);
  const before = engine.ghosts.seconds;
  for (let i = 0; i < 60; i++) engine.stepFrame(1 / 60);
  assert.equal(engine.ghosts.seconds, before, 'the ghost waits while paused');
  engine.setPaused(false);

  await engine.startGame(99, 'classic');
  engine.stepFrame(1 / 60);
  assert.equal(hud.last.race, null, 'no ghosts outside the Daily bridge');
  engine.returnToTitle();
});
