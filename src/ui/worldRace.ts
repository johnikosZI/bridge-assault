import { canRace, earnedRaceBonus, COURSE_METERS, RACES, RaceRun, type RaceBiome } from '../game/races';
import { courseBest, recordRaceFinish, RACE_REPLAY_REWARD, SLALOM_REWARD } from '../game/storage';
import type { SaveData } from '../game/types';
import { sound } from '../game/audio';
import { ownedTrail, trailSwatch } from '../game/trails';
import { drawRace } from './raceArt';

export function playWorldRace(biome: RaceBiome, save: SaveData, onSaved: () => void) {
  if (!canRace(save, biome)) return;
  const dialog = document.querySelector<HTMLDialogElement>('#world-race')!;
  const canvas = dialog.querySelector('canvas')!;
  canvas.width = matchMedia('(max-width: 500px) and (orientation: portrait)').matches ? 640 : 840;
  const ctx = canvas.getContext('2d')!;
  const race = RACES[biome];
  const equipped = ownedTrail(save, save.equippedTrail);
  const trail = equipped && trailSwatch(equipped.id);
  const action = dialog.querySelector<HTMLButtonElement>('[data-action]')!;
  const start = dialog.querySelector<HTMLButtonElement>('[data-start]')!;
  const replay = dialog.querySelector<HTMLButtonElement>('[data-replay]')!;
  const clock = dialog.querySelector<HTMLElement>('[data-clock]')!;
  const progress = dialog.querySelector<HTMLProgressElement>('progress')!;
  const result = dialog.querySelector<HTMLElement>('[role=status]')!;
  const controller = new AbortController();
  const options = { signal: controller.signal };
  let run = new RaceRun(biome),
    playing = false,
    raf = 0,
    last = 0;
  dialog.querySelector('h2')!.textContent = race.name;
  dialog.querySelector('p')!.textContent = race.instruction + (matchMedia('(pointer: fine)').matches ? ' Space also works.' : '');
  dialog.style.setProperty('--race-color', race.color);
  const par = 'Pace to beat ' + race.par.toFixed(1) + 's';
  const best = courseBest(save, biome);
  const bonus = dialog.querySelector<HTMLElement>('[data-bonus]')!;
  function showBonus() {
    const earned = earnedRaceBonus(save, biome);
    bonus.dataset.state = earned ? 'earned' : 'available';
    bonus.textContent = earned ? 'Beat ' + race.par.toFixed(1) + 's to earn ' + RACE_REPLAY_REWARD + ' G' : 'First finish · ' + SLALOM_REWARD + ' G';
  }
  showBonus();
  bonus.hidden = false;
  result.textContent = par + (best === undefined ? '' : ' · Best ' + best.toFixed(1) + 's');
  progress.max = COURSE_METERS;
  action.textContent = race.control;
  function paint() {
    // Layout stays in course coordinates; the canvas backing store resolves fine art on phones.
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    drawRace(ctx, run, trail);
    clock.textContent =
      run.elapsed.toFixed(1) + 's · ' + Math.floor(run.distance) + ' / ' + COURSE_METERS + ' m';
    if (biome === 'canyon') clock.textContent += ' · ' + run.ore + ' ore';
    progress.value = run.distance;
  }
  async function finish() {
    playing = false;
    run.held = false;
    action.hidden = true;
    const record = await recordRaceFinish(save, biome, run.elapsed);
    onSaved();
    if (controller.signal.aborted) return;
    if (!record) {
      dialog.close();
      return;
    }
    const { best, reward } = record;
    showBonus();
    bonus.hidden = false;
    result.textContent =
      (run.elapsed <= race.par ? 'Beat the pace! ' : 'Finish! ') +
      run.elapsed.toFixed(1) +
      's · Best ' +
      best.toFixed(1) +
      's' +
      (reward ? ' · +' + reward + ' G' : '');
    replay.hidden = false;
    result.focus({ preventScroll: true });
  }
  function tick(now: number) {
    if (!playing) return;
    const previousOre = run.ore, previousStall = run.stall;
    let remaining = Math.max(0, Math.min((now - last) / 1000, 0.25));
    last = now;
    while (remaining > 0 && run.distance < COURSE_METERS) {
      const step = Math.min(remaining, 1 / 60);
      run.step(step);
      remaining -= step;
    }
    if (biome === 'canyon') {
      if (run.ore > previousOre) sound.playAction('coins');
      else if (run.stall > previousStall) sound.playAction('rubbleFall');
    }
    paint();
    if (run.distance >= COURSE_METERS) {
      void finish();
      return;
    }
    raf = requestAnimationFrame(tick);
  }
  function startRace() {
    sound.unlock();
    run = new RaceRun(biome);
    playing = true;
    bonus.hidden = true;
    last = performance.now();
    start.hidden = true;
    replay.hidden = true;
    action.hidden = false;
    action.focus();
    result.textContent = par;
    raf = requestAnimationFrame(tick);
  }
  start.addEventListener('click', startRace, options);
  replay.addEventListener('click', startRace, options);
  const press = (e: PointerEvent) => {
    if (!playing) return;
    e.preventDefault();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    run.press();
  };
  const release = () => {
    run.held = false;
  };
  for (const target of [action as HTMLElement, canvas]) {
    target.addEventListener('pointerdown', press, options);
    target.addEventListener('pointerup', release, options);
    target.addEventListener('pointercancel', release, options);
    target.addEventListener('lostpointercapture', release, options);
  }
  dialog.addEventListener(
    'keydown',
    (e) => {
      if (playing && e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) run.press();
      }
    },
    options
  );
  dialog.addEventListener(
    'keyup',
    (e) => {
      if (playing && e.code === 'Space') {
        e.preventDefault();
        release();
      }
    },
    options
  );
  document.addEventListener(
    'visibilitychange',
    () => {
      release();
      last = performance.now();
    },
    options
  );
  window.addEventListener('blur', release, options);
  dialog.onclose = () => {
    playing = false;
    cancelAnimationFrame(raf);
    controller.abort();
  };
  action.hidden = true;
  start.hidden = false;
  replay.hidden = true;
  paint();
  dialog.showModal();
  start.focus();
}
