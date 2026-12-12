import './style.css';
import { Battle, edge } from './battle.ts';
import {
  buy,
  chapters,
  display,
  maxRank,
  price,
  readSave,
  realms,
  saveKey,
  titles,
  unlocked,
  upgrades,
} from './campaign.ts';
import { icon } from './icons.ts';
import { Battlefield } from './scene.ts';
import { Score } from './sound.ts';

function el(id: string) {
  return document.getElementById(id)!;
}
const game = el('game'),
  home = el('home'),
  hud = el('hud');
const panel = el('panel') as HTMLDialogElement;
const canvas = el('world') as HTMLCanvasElement;
const ultimate = el('ultimate') as HTMLButtonElement;
const score = new Score();
let world: Battlefield | undefined;
let battle: Battle | undefined;
let page = 'home';
let selected = 0;
let lastFrame = 0,
  animation = 0;
let pointer: number | undefined;
let startX = 0,
  startAim = 0;
let callUntil = 0;
let volatile = false;
const keys = new Set<string>();

function load() {
  try {
    return readSave(localStorage.getItem(saveKey));
  } catch {
    volatile = true;
    return readSave(null);
  }
}
const save = load();
function persist() {
  try {
    localStorage.setItem(saveKey, JSON.stringify(save));
    volatile = false;
  } catch {
    volatile = true;
  }
}
const wallet = () => '<span class="wallet">' + icon('coin') + save.gold + '</span>';
function soundButton() {
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-do="sound"]')) {
    b.innerHTML =
      icon(save.sound ? 'sound' : 'mute') + (b.classList.contains('round') ? '' : save.sound ? 'Sound' : 'Muted');
    b.setAttribute('aria-pressed', String(save.sound));
  }
}
function round(action: string, label: string, glyph = action) {
  return `<button class="round" data-do="${action}" aria-label="${label}">${icon(glyph)}</button>`;
}
function button(action: string, text: string, primary = false) {
  return `<button class="${primary ? 'hero' : 'flat'}" data-do="${action}">${text}</button>`;
}
function stars(count: number) {
  return (
    '<span class="stars" aria-label="' +
    count +
    ' of 3 stars">' +
    [1, 2, 3].map((i) => '<i class="' + (i <= count ? 'lit' : '') + '">' + icon('star') + '</i>').join('') +
    '</span>'
  );
}
function modal(title: string, body: string, closable = true) {
  const focus = panel.open ? (document.activeElement as HTMLElement)?.dataset.do : null;
  panel.innerHTML = `<div class="scroll">
    <header>${icon('cross')}<h2 id="heading">${title}</h2>${closable ? round('close', 'Back') : icon('cross')}</header>
    ${body}
    ${volatile ? '<p class="error">Storage unavailable. Progress lasts until you close this page.</p>' : ''}
  </div>`;
  if (!panel.open) panel.showModal();
  else if (focus) panel.querySelector<HTMLButtonElement>('[data-do="' + focus + '"]')?.focus({ preventScroll: true });
  soundButton();
}
function titleScreen() {
  page = 'home';
  battle = undefined;
  game.classList.remove('playing');
  panel.close();
  hud.hidden = true;
  home.hidden = false;
  selected = unlocked(save);
  const done = save.stars.every(Boolean);
  el('start').innerHTML =
    (done ? 'Play again' : !selected ? 'Begin march' : 'Continue') +
    '<small>' +
    (selected + 1) +
    ' &nbsp;·&nbsp; ' +
    chapters[selected].name +
    '</small>';
  el('ready').hidden = !upgrades.some((k) => save[k] < maxRank && price(save[k]) <= save.gold);
  soundButton();
}
function map() {
  page = 'map';
  const last = unlocked(save);
  modal(
    'Campaign',
    `<div class="sub">${save.stars.reduce((n, x) => n + x, 0)} / ${chapters.length * 3} ${icon('star')}${wallet()}</div>` +
      realms
        .map(
          (realm, i) =>
            `<h3>${realm}</h3><div class="levels">${chapters
              .slice(i * 4, i * 4 + 4)
              .map((c, j) => {
                const n = i * 4 + j,
                  locked = n > last;
                return `<button data-do="level-${n}" ${locked ? 'disabled' : ''} class="${n === last ? 'current' : ''}">
        <span>${n + 1}. ${c.name}</span>${locked ? icon('lock') : stars(save.stars[n])}</button>`;
              })
              .join('')}</div>`,
        )
        .join('') +
      '<p>Earn a star for victory, one for finishing with 10+ mages and one for losing none.</p>',
  );
}
function forge() {
  page = 'forge';
  modal(
    'The Forge',
    `<div class="sub">Permanent upgrades ${wallet()}</div>` +
      upgrades
        .map((skill) => {
          const rank = save[skill],
            capped = rank === maxRank;
          return `<div class="skill">${icon(skill === 'mages' ? 'party' : skill)}
        <div><b>${titles[skill]}</b><small>Rank ${rank} / ${maxRank}</small>
        <strong>${display(skill, rank)}${capped ? '' : ' → ' + display(skill, rank + 1)}</strong></div>
        <button class="flat" data-do="buy-${skill}" ${capped || price(rank) > save.gold ? 'disabled' : ''}>
          ${capped ? 'Max' : icon('coin') + price(rank)}</button>
        </div>`;
        })
        .join('') +
      '<p>Upgrades apply to every march. Earn gold from enemies, chests and victories.</p>' +
      button('start', battle?.status === 'lost' ? 'Retry' : 'March · ' + chapters[selected].name, true),
  );
}
function help() {
  page = 'help';
  modal(
    'Field Guide',
    [
      [
        'party',
        'Steer your company',
        'Drag left or right anywhere on the bridge. Your mages fire on their own. Use A / D or the arrow keys on a keyboard.',
      ],
      [
        'cross',
        'Choose a gate',
        'The lead mage chooses the reward. Recruit allies or add power and cast speed. Bonuses stack until this march ends.',
      ],
      [
        'coin',
        'Break treasure chests',
        'Line up with a chest to target it. Collect 25 gold and slow the horde for 8 seconds.',
      ],
      [
        'power',
        'Dodge red marks',
        'Move your leader out before the lane fills. Each hit costs mages. Lose them all and the march ends.',
      ],
      [
        'star',
        'Cast Starfall',
        'Defeat enemies to charge the star. Tap it or press Space to strike every enemy and gain 4 seconds of invulnerability and faster, stronger spells.',
      ],
    ]
      .map(([glyph, name, info]) => `<div class="lesson">${icon(glyph)}<div><b>${name}</b><p>${info}</p></div></div>`)
      .join('') + button('close', 'Got it', true),
  );
}

function start(stage: number) {
  if (stage < 0 || stage > unlocked(save)) return;
  game.classList.add('playing');
  try {
    world ??= new Battlefield(canvas);
    world.reset(stage);
    world.resize();
  } catch (err) {
    console.error(err);
    game.classList.remove('playing');
    page = 'error';
    modal(
      'Graphics unavailable',
      '<p>Rune March needs WebGL 2. Enable hardware acceleration or open the game in a recent browser.</p>',
    );
    return;
  }
  selected = stage;
  battle = new Battle(stage, save);
  panel.close();
  page = 'run';
  home.hidden = true;
  hud.hidden = false;
  el('valley').className = 'realm-' + Math.floor(stage / 4);
  el('stage').textContent = stage + 1 + ' · ' + chapters[stage].name;
  el('enemy').textContent = chapters[stage].boss;

  el('callout').textContent = '';
  callUntil = 0;
  lastFrame = 0;
  keys.clear();
  pointer = undefined;
  score.enable(save.sound);
  score.play('gate');
  battle.step(0);
  world.render(battle, 0);
  drawHud(battle);
  animation = requestAnimationFrame(frame);
}
function pause() {
  if (page !== 'run' || !battle || battle.status !== 'playing') return;
  cancelAnimationFrame(animation);
  page = 'pause';
  pointer = undefined;
  keys.clear();
  score.enable(false);
  modal(
    'Paused',
    `<h3>${chapters[selected].name}</h3>
    <p>Bonuses this march<br>+${battle.power}% power &nbsp;·&nbsp; +${battle.haste}% cast speed</p>
    ${button('resume', 'Resume', true)}
    <div class="actions">${button('sound', 'Sound')}${button('quit', 'Retreat')}</div>
    <p>Retreat ends this march and forfeits its gold.</p>`,
    false,
  );
}
function resume() {
  if (page !== 'pause') return;
  panel.close();
  score.enable(save.sound);
  page = 'run';
  lastFrame = 0;
  animation = requestAnimationFrame(frame);
}
function results(b: Battle) {
  page = 'result';
  const won = b.status === 'won',
    final = won && b.stage === chapters.length - 1;
  selected = won && !final ? b.stage + 1 : b.stage;
  const heading = final ? 'The Vale is free' : won ? 'Victory' : 'Defeated';
  modal(
    heading,
    `<div class="outcome">
    ${won ? stars(b.stars) : icon('party')}
    <h3>${chapters[b.stage].name}</h3>
    ${won ? '<p>' + chapters[b.stage].boss + ' has fallen.</p>' : '<p>Evade the red marks and choose gates that add mages to your company.</p>'}
    <div class="sub">${b.party} mages left <span class="wallet">${icon('coin')}+${b.gold}</span></div>
    </div>${button(final ? 'campaign' : 'start', final ? 'View campaign' : won ? 'Next · ' + chapters[selected].name : 'Try again', true)}
    <div class="actions">${button('forge', icon('forge') + 'Forge')}${button('home', 'Home')}</div>`,
    false,
  );
}

function drawHud(b: Battle) {
  el('gold').textContent = String(b.gold);
  el('distance').style.width = (100 * b.travel) / b.length + '%';
  el('boss').hidden = !b.boss;
  if (b.boss) el('hp').style.width = Math.max(0, (100 * b.boss.hp) / b.boss.max) + '%';
  el('party').textContent = String(b.party);
  el('buffs').textContent = '+' + b.power + '% power\n+' + b.haste + '% haste';
  const status = b.starTime
    ? 'Starfall · ' + Math.ceil(b.starTime) + 's'
    : b.frost
      ? 'Frost · ' + Math.ceil(b.frost) + 's'
      : '';
  const ready = b.charge >= 100;
  ultimate.disabled = !ready;
  ultimate.classList.toggle('charged', ready);
  ultimate.style.setProperty('--charge', b.charge * 3.6 + 'deg');
  el('charge').textContent = ready ? 'Cast' : Math.floor(b.charge) + '%';
  if (b.time > callUntil) el('callout').textContent = '';
  const danger = b.strikes.some((s) => s.time > b.starTime);
  el('hint').classList.toggle('danger', danger);
  el('hint').textContent = danger
    ? 'Dodge red!'
    : status ||
      (b.stage === 0 && b.time < 4
        ? 'Drag to choose a gate'
        : ready
          ? 'Tap the star'
          : b.units.some((u) => u.kind === 'chest')
            ? 'Aim at the chest'
            : '');
  for (const event of b.effects) {
    score.play(event.sound);
    if (event.text) {
      el('callout').textContent = event.text;
      el('callout').classList.toggle('damage', event.sound === 'hurt');
      callUntil = b.time + 1.08;
    }
  }
}

function frame(now: number) {
  const b = battle;
  if (page !== 'run' || !b || !world) return;
  const dt = lastFrame ? Math.min(0.077, (now - lastFrame) / 1000) : 0;
  lastFrame = now;
  const left = keys.has('ArrowLeft') || keys.has('KeyA');
  const right = keys.has('ArrowRight') || keys.has('KeyD');
  if (left || right) b.aim = b.x + (Number(right) - Number(left)) * dt * 10;
  const steps = Math.ceil(dt * 60);
  for (let i = 0; i < steps; i++) b.step(dt / steps);
  score.music(!!b.boss);
  world.render(b, dt);
  drawHud(b);
  b.effects.length = 0;
  if (b.status !== 'playing') {
    page = 'ending';
    b.bank(save);
    persist();
    window.setTimeout(() => results(b), 640);
    return;
  }
  animation = requestAnimationFrame(frame);
}

document.addEventListener('click', (e) => {
  const action = (e.target as Element).closest('button')?.dataset.do;
  if (!action) return;
  switch (action) {
    case 'start':
      start(selected);
      break;
    case 'campaign':
      titleScreen();
      map();
      break;
    case 'map':
      map();
      break;
    case 'forge':
      forge();
      break;
    case 'help':
      help();
      break;
    case 'home':
    case 'quit':
      titleScreen();
      break;
    case 'close':
      if (battle && battle.status !== 'playing') results(battle);
      else titleScreen();
      break;
    case 'sound':
      save.sound = !save.sound;
      persist();
      soundButton();
      score.enable(save.sound);
      score.play('gate');
      break;
    case 'spell':
      if (page === 'run') battle?.cast();
      break;
    case 'pause':
      pause();
      break;
    case 'resume':
      resume();
      break;
    default:
      if (action.startsWith('level-')) start(Number(action.slice(6)));
      for (const skill of upgrades)
        if (action === 'buy-' + skill && buy(save, skill)) {
          persist();
          score.enable(save.sound);
          score.play('chest');
          forge();
        }
  }
});
panel.addEventListener('cancel', (e) => {
  e.preventDefault();
  if (page === 'pause') resume();
  else if (page === 'forge' && battle) results(battle);
  else titleScreen();
});
game.addEventListener('pointerdown', (e) => {
  if (page !== 'run' || !battle || pointer != null || (e.target as Element).closest('button')) return;
  pointer = e.pointerId;
  startX = e.clientX;
  startAim = battle.x;
  game.setPointerCapture(pointer);
});
game.addEventListener('pointermove', (e) => {
  if (!battle || page !== 'run' || e.pointerId !== pointer) return;
  battle.aim = startAim + ((e.clientX - startX) / game.clientWidth) * edge * 4;
});
game.addEventListener('lostpointercapture', (e) => {
  if (e.pointerId === pointer) pointer = undefined;
});
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (page === 'run') {
      e.preventDefault();
      pause();
    } else if (page === 'pause' && e.code === 'KeyP') {
      e.preventDefault();
      resume();
    }
    return;
  }
  if (page !== 'run') return;
  keys.add(e.code);
  if (e.code === 'Space') {
    e.preventDefault();
    battle?.cast();
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('resize', () => world?.resize());
window.addEventListener('blur', pause);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
for (const i of document.querySelectorAll<HTMLElement>('[data-icon]')) i.innerHTML = icon(i.dataset.icon!);
for (let i = 0; i < 22; i++) {
  const mote = document.createElement('i');
  mote.style.cssText = `left:${Math.random() * 100}%;animation-delay:-${Math.random() * 9}s;animation-duration:${5 + Math.random() * 4}s`;
  el('embers').append(mote);
}
titleScreen();
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' }).catch(console.warn);
}
