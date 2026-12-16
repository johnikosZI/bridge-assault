import {
  bodies,
  colors,
  costs,
  jump,
  monsters,
  newRide,
  paints,
  readSave,
  roll,
  steering,
  step,
  tracks,
  wheels,
  lap,
} from './game.js';
import { art, shell, tire, truck } from './art.js';
import { gags } from './props.js';
import { getProp, scene } from './world.js';
import { icon } from './icons.js';
import { sound } from './audio.js';
import { mobilePlayback } from '../dino-ride/playback.js';
import quiet from '../dino-ride/quiet.wav?inline';

const $ = (id) => document.getElementById(id);
const key = 'monster-ruckus-v1';
let raw;
try {
  raw = localStorage.getItem(key);
} catch {}
const save = readSave(raw);
function persist() {
  try {
    localStorage.setItem(key, JSON.stringify(save));
  } catch {}
}
const world = scene($('world')),
  audio = sound(mobilePlayback(quiet));
let page = 'home',
  ride = newRide(save.track),
  tab = 'monster',
  preview = save.monster;
let messageTimer, popTimer;
const holds = new Map();
const input = { turn: 0, auto: true, gas: false, brake: false };
function pressed(id) {
  for (const button of holds.values()) if (button === id) return true;
  return false;
}
const toggle = (id, active) => $(id).setAttribute('aria-pressed', String(active));
function note(text) {
  clearTimeout(messageTimer);
  $('note').textContent = text;
  messageTimer = setTimeout(() => ($('note').textContent = ''), 2600);
}
function pop(text, color = '#fff') {
  const el = $('pop');
  el.textContent = text;
  el.style.color = color;
  el.animate([{ scale: '.5' }, { scale: '1.17', offset: 0.22 }, { scale: '1' }], { duration: 380 });
  clearTimeout(popTimer);
  popTimer = setTimeout(() => (el.textContent = ''), 880);
}
function show(id) {
  holds.clear();
  document.querySelectorAll('.held').forEach((b) => b.classList.remove('held'));
  page = id;
  for (const section of document.querySelectorAll('section')) section.hidden = section.id !== id;
  $('back').hidden = !['tracks', 'garage'].includes(id);
  $('pause').hidden = id !== 'drive';
  $('note').textContent = '';
  $('pop').textContent = '';
  if (id === 'drive') {
    last = since = performance.now();
    frames = 0;
    remaining = 0;
  }
  audio.race(id === 'drive' || id === 'pause-screen' ? save.track : null, id === 'drive');
  if (id === 'home') {
    world.clear();
    disableTilt();
  }
  if (id === 'tracks') showRoutes();
  if (id === 'garage') {
    preview = save.monster;
    tab = 'monster';
    showGarage();
  }
  if (id === 'pause-screen') updateMode();
}
function start() {
  ride = newRide(save.track);
  show('drive');
  updateMode();
  if (save.mode === 'pedals') note('Hold ⇈ to drive');
  else pop('GO!', '#cefc39');
}
function updateSound() {
  $('sound').innerHTML = icon(save.muted ? 'off' : 'on');
  toggle('sound', !save.muted);
  audio.mute(save.muted);
  audio.prepare(save.monster);
}
for (const el of document.querySelectorAll('[data-icon]'))
  el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon));
$('stars').textContent = save.stars;
updateSound();
// Touch browsers can defer user activation until the finger lifts.
for (const gesture of ['pointerdown', 'pointerup', 'touchend', 'click']) {
  addEventListener(gesture, audio.start, { capture: true, passive: true });
}
$('sound').onclick = () => {
  save.muted = !save.muted;
  updateSound();
  persist();
  audio.start();
  audio.play('tap');
};
$('play').onclick = start;
$('garage-open').onclick = () => show('garage');
$('tracks-open').onclick = () => show('tracks');
$('done').onclick = start;
$('back').onclick = $('exit').onclick = () => show('home');
$('pause').onclick = () => show('pause-screen');
$('resume').onclick = () => show('drive');
$('counter').onclick = () => {
  save.fps = !save.fps;
  persist();
  updateMode();
};
$('roar').onclick = horn;
document.addEventListener('click', (e) => {
  if (e.target.closest('button') && !e.target.closest('#roar,#sound,.pad')) audio.play('tap');
});

function choice(parent, name, action, active) {
  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('aria-label', name);
  button.setAttribute('aria-pressed', String(active));
  button.onclick = action;
  $(parent).append(button);
  return button;
}
function showRoutes() {
  $('routes').replaceChildren();
  tracks.forEach(({ name, sky, props }, i) => {
    const button = choice(
      'routes',
      name,
      () => {
        save.track = i;
        persist();
        start();
      },
      save.track === i,
    );
    button.style.setProperty('--sky', sky[0]);
    button.style.setProperty('--floor', sky[2]);
    button.innerHTML = icon('play') + '<span>' + name + '</span>';
    button.prepend(
      art(200, 145, (c) => {
        c.drawImage(getProp(props[1]), 84, 15, 105, 105);
        c.drawImage(getProp(props[0]), 6, -6, 140, 140);
      }),
    );
  });
}
const categories = {
  monster: ['Monster', monsters],
  paint: ['Paint', colors],
  wheel: ['Wheels', wheels],
  body: ['Body', bodies],
};
function showGarage() {
  $('tabs').replaceChildren();
  $('picks').replaceChildren();
  for (const [name, [title]] of Object.entries(categories)) {
    const button = choice(
      'tabs',
      title,
      () => {
        preview = save.monster;
        tab = name;
        showGarage();
      },
      tab === name,
    );
    button.innerHTML = icon(name) + title;
  }
  const selected = tab === 'monster' ? preview : save[tab];
  const locked = save.stars < costs[preview];
  $('part').textContent =
    categories[tab][1][selected] + (locked ? ' · ' + (costs[preview] - save.stars) + ' ★ to go' : '');
  $('done').hidden = locked;
  categories[tab][1].forEach((label, i) => {
    const needsStars = tab === 'monster' && costs[i] > save.stars;
    const b = choice(
      'picks',
      label + (needsStars ? ' · ' + costs[i] + ' stars' : ''),
      () => {
        if (tab === 'monster') preview = i;
        if (!needsStars) {
          save[tab] = i;
          if (tab === 'monster') audio.prepare(i);
          persist();
        }
        showGarage();
      },
      i === selected,
    );
    b.className = tab;
    if (tab === 'paint') b.style.setProperty('--face', paints[i]);
    else if (tab === 'wheel') b.append(tire(i));
    else if (tab === 'body')
      b.append(
        art(
          400,
          300,
          (c) => truck(c, { shell: shell(save.monster, save.paint, i), tire: tire(save.wheel) }, 200, 294, 400, 0),
          1,
        ),
      );
    else {
      b.append(shell(i, save.paint, save.body));
      if (needsStars) {
        b.classList.add('locked');
        b.insertAdjacentHTML('beforeend', '<small>★ ' + costs[i] + '</small>');
      }
    }
  });
}

let tilt = false,
  neutral = null,
  steer = 0,
  orientation,
  timeout,
  request = 0;
function updateMode() {
  toggle('counter', save.fps);
  $('fps').hidden = !save.fps;
  toggle('motion', tilt);
  toggle('tilt', tilt);
  toggle('manual', save.mode === 'pedals');
  toggle('auto', save.mode === 'auto' && !tilt);
  $('pedals').hidden = save.mode !== 'pedals';
  $('drive').classList.toggle('manual', save.mode === 'pedals');
  $('hint').textContent = tilt
    ? 'Tilt to steer. Tap Tilt again to center.'
    : save.mode === 'auto'
      ? 'Drive automatically. Hold the arrows to steer.'
      : 'Hold the green pedal to drive. Red stops.';
}
function disableTilt() {
  request++;
  clearTimeout(timeout);
  tilt = false;
  steer = 0;
  neutral = null;
  removeEventListener('deviceorientation', motion);
  updateMode();
}
function motion(e) {
  if (!Number.isFinite(e.beta) || !Number.isFinite(e.gamma)) return;
  const angle = window.orientation ?? screen.orientation?.angle ?? 0;
  const value = roll(e.beta, e.gamma, angle);
  if (neutral === null || angle !== orientation) {
    neutral = value;
    orientation = angle;
    clearTimeout(timeout);
    note('Tilt to steer!');
  }
  steer = steering(value - neutral);
}
function fallback() {
  save.mode = 'auto';
  persist();
  disableTilt();
  note('Tilt unavailable. Use the arrows.');
}
async function enableTilt() {
  disableTilt();
  const token = request;
  const sensor = window.DeviceOrientationEvent;
  if (!sensor) return fallback();
  try {
    const ok = !sensor.requestPermission || (await sensor.requestPermission()) === 'granted';
    if (token !== request) return;
    if (!ok) return fallback();
    tilt = true;
    save.mode = 'auto';
    persist();
    updateMode();
    addEventListener('deviceorientation', motion);
    timeout = setTimeout(fallback, 2500);
  } catch {
    if (token === request) fallback();
  }
}
$('motion').onclick = enableTilt;
$('tilt').onclick = () => (tilt ? disableTilt() : enableTilt());
$('auto').onclick = () => {
  save.mode = 'auto';
  disableTilt();
  persist();
};
$('manual').onclick = () => {
  save.mode = 'pedals';
  disableTilt();
  persist();
};

function horn() {
  audio.roar(save.monster);
  if (page === 'drive') pop('ROOOAR!', '#ffafde');
  else world.wiggle();
}
function hop() {
  if (jump(ride)) audio.play('hop');
}
function release(pointer) {
  const id = holds.get(pointer);
  holds.delete(pointer);
  if (id && !pressed(id)) $(id).classList.remove('held');
}
for (const button of document.querySelectorAll('.pad')) {
  button.onpointerdown = (e) => {
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    holds.set(e.pointerId, button.id);
    button.classList.add('held');
    if (button.id === 'hop') hop();
    if (button.id === 'horn') horn();
  };
  button.onlostpointercapture = button.onpointercancel = button.onpointerup = (e) => release(e.pointerId);
}
$('drive').onpointerdown = (e) => {
  if (e.target === $('drive')) hop();
};
const keys = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'gas', ArrowDown: 'brake' };
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  audio.start();
  if (e.key === 'Escape' && page === 'pause-screen') return show('drive');
  if (page !== 'drive') return;
  if (keys[e.code]) holds.set(e.code, keys[e.code]);
  if (e.code === 'Space') {
    e.preventDefault();
    hop();
  }
  if (e.code === 'KeyH') horn();
  if (e.key === 'Escape') show('pause-screen');
});
addEventListener('keyup', (e) => release(e.code));
function pause() {
  if (page === 'drive') show('pause-screen');
}
addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    pause();
    audio.sleep();
  }
});
addEventListener('resize', world.resize);
addEventListener('orientationchange', () => {
  neutral = null;
  steer = 0;
});
function reward(n) {
  const previous = save.stars;
  save.stars += n;
  $('stars').textContent = save.stars;
  persist();
  const unlock = costs.findIndex((cost) => previous < cost && save.stars >= cost);
  if (unlock >= 0) {
    note(monsters[unlock] + ' unlocked!');
    $('note').prepend(shell(unlock, save.paint, save.body));
    audio.play('win');
    world.burst();
  }
}
function event(name, item) {
  if (name === 'smash') {
    world.burst(item.kind, Math.sign(item.x - ride.x));
    pop(...gags[item.kind]);
    audio.play(item.kind);
    reward(1);
  } else if (name === 'lap') {
    world.burst();
    pop('LAP ' + (1 + Math.floor(ride.distance / lap)) + '!', '#ffde34');
    audio.play('win');
    reward(3);
  } else {
    audio.play(name);
    if (name === 'ramp') pop('WHEEE!', '#fffd64');
    else {
      world.burst();
      reward(1);
    }
  }
}
let last = 0,
  frames = 0,
  since = 0,
  remaining = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.max(0, Math.min((now - last) / 1000, 0.08));
  last = now;
  if (page === 'drive') {
    input.turn = Number(pressed('right')) - Number(pressed('left')) || steer;
    input.auto = save.mode === 'auto';
    input.gas = pressed('gas');
    input.brake = pressed('brake');
    remaining += dt;
    while (remaining >= 1 / 120) {
      step(ride, 1 / 120, input, event);
      remaining -= 1 / 120;
    }
    if (frames % 6 === 0) audio.rev(ride.speed);
  }
  world.draw(
    page === 'pause-screen' ? 0 : dt,
    ride,
    page === 'garage' ? { ...save, monster: preview } : save,
    page,
  );
  frames++;
  if (now - since >= 1000) {
    if (save.fps) $('fps').textContent = Math.round((frames * 1000) / (now - since)) + ' FPS';
    since = now;
    frames = 0;
  }
}
show('home');
requestAnimationFrame(frame);
if (import.meta.env.PROD && 'serviceWorker' in navigator)
  navigator.serviceWorker.register('./sw.js').catch(() => {});
