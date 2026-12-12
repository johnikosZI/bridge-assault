import { expeditionHUD, routeCards, runeList, techniqueList } from './expeditionUI.ts';
import { awakenings, chaseTips, techniques } from './expedition.ts';
import { growthLink, skillTree, xpBar } from './growthUI.ts';
import { available, levelOf, progress, trees, learn, unlearn, type Talent } from './talents.ts';
import { fieldGuide, filterGuide } from './guide.ts';
import { classes, heroes } from './heroes.ts';
import {
  bagPage,
  bagSorts,
  equip,
  unequip,
  itemName,
  refund,
  sell,
  purchase,
  refresh,
  slots,
  type BagFilter,
  type BagSort,
  type BagView,
} from './gear.ts';
import { battleHint, classList, face, reward, character, inventory, vendor, offer, confirmSale } from './menus.ts';
import './style.css';
import { Battle, edge, type Effect } from './battle.ts';
import {
  buy,
  routes,
  display,
  maxRank,
  price,
  loadRoster,
  serialize,
  saveKey,
  titles,
  unlocked,
  upgrades,
} from './campaign.ts';
import { portrait } from './portrait.ts';
import { icon } from './icons.ts';
import { worlds, perWorld, isFinale, trialLimit, crownLives } from './worlds.ts';
import { paintWorld, worldArt } from './worldArt.ts';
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
let drawExpedition: (b: Battle) => void;
let world: Battlefield | undefined;
let battle: Battle | undefined;
let page = 'home';
let skillOrigin = 'home';
const compactBag = matchMedia('(max-height: 700px)');
let bag: BagView;
let bagOrigin: string;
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
    return loadRoster(localStorage.getItem(saveKey));
  } catch {
    volatile = true;
    return loadRoster(null);
  }
}
const roster = load();
let save = roster.profiles[roster.active];
let chapters = routes[save.hero];
let hero = heroes[save.hero];
function showGear() {
  page = 'gear';
  modal('Character', character(save));
}
function showBag(view: BagView, notice = '') {
  const contents = bagPage(save, view, compactBag.matches);
  bag = { filter: contents.filter, sort: contents.sort, page: contents.page, selected: contents.selected };
  page = 'bag';
  modal(hero.hero + '’s Bag', inventory(save, contents, notice));
}
function openBag(filter: BagFilter = 'all', selected?: number) {
  if (page !== 'bag') bagOrigin = page;
  showBag({ filter, sort: 'newest', page: 0, selected });
}
function back() {
  if (page === 'help' && battle?.status === 'playing') showPause();
  else if (page === 'skills' && skillOrigin === 'gear') showGear();
  else if (page === 'sale') showBag(bag);
  else if (page === 'portrait' || (page === 'bag' && bagOrigin === 'gear')) showGear();
  else if (page === 'offer' || (page === 'bag' && bagOrigin === 'vendor')) showVendor();
  else if (battle && battle.status !== 'playing') results(battle);
  else titleScreen();
}
function showVendor() {
  page = 'vendor';
  modal('Vendor', vendor(save));
}
function choose() {
  page = 'classes';
  modal('Choose a hero', classList(roster.profiles, save.hero));
}
function trainingFirst() {
  return !save.trained && !save.stars.some(Boolean);
}
function persist() {
  try {
    localStorage.setItem(saveKey, serialize(roster));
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
  const focus =
    panel.open && panel.dataset.page === page ? (document.activeElement as HTMLElement)?.dataset.do : null;
  panel.dataset.page = page;
  panel.innerHTML = `<div class="scroll">
    <header>${icon(page === 'bag' ? 'bag' : 'cross')}<h2 id="heading">${title}</h2>${closable ? round('close', 'Back') : icon('cross')}</header>
    ${body}
    ${volatile ? '<p class="error">Storage unavailable. Progress lasts until you close this page.</p>' : ''}
  </div>`;
  if (!panel.open) panel.showModal();
  else if (focus)
    panel.querySelector<HTMLButtonElement>('[data-do="' + focus + '"]')?.focus({ preventScroll: true });
  if (!focus || !panel.querySelector('[data-do="' + focus + '"]')) panel.scrollTop = 0;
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
  const points = available(save);
  el('points').hidden = points === 0;
  el('points').textContent = String(points);
  el('choose').innerHTML =
    face(save.hero) +
    '<span><b>' +
    hero.hero +
    ' · Lv. ' +
    levelOf(save.xp) +
    '</b><small>' +
    hero.name +
    '</small></span><em>Switch</em>';
  const done = save.stars.every(Boolean);
  el('start').innerHTML = trainingFirst()
    ? 'Start training<small>First Steps · Learn to play</small>'
    : (done ? 'Play again' : !selected ? 'Begin march' : 'Continue') +
      '<small>' +
      (selected + 1) +
      ' &nbsp;·&nbsp; ' +
      chapters[selected].name +
      '</small>';
  el('ready').hidden = !upgrades.some((k) => save[k] < maxRank && price(save[k]) <= save.gold);
  soundButton();
}
function map(region = Math.floor(unlocked(save) / perWorld)) {
  page = 'map';
  const last = unlocked(save);
  const start = region * perWorld,
    final = start + perWorld - 1;
  const realm = hero.realms[region],
    w = worlds[realm];
  const earned = save.stars.slice(start, final + 1).reduce((n, x) => n + x, 0);
  const best = save.trials[realm];
  const locations = hero.realms
    .map(
      (id, i) =>
        `<button data-do="world-${i}" aria-pressed="${region === i}" aria-label="World ${i + 1} · ${worlds[id].name}" class="${save.stars[(i + 1) * perWorld - 1] ? 'cleared' : i * perWorld > last ? 'locked' : ''}">${i + 1}</button>`,
    )
    .join('');
  const levels = chapters
    .slice(start, final + 1)
    .map((c, j) => {
      const n = start + j,
        locked = n > last;
      return `<button data-do="level-${n}" ${locked ? 'disabled' : ''} class="${n === last ? 'current' : ''}"><span>${n + 1}. ${c.name}</span>${locked ? icon('lock') : stars(save.stars[n])}</button>`;
    })
    .join('');
  modal(
    hero.campaign,
    `<div class="atlas" style="--realm:${w.tint}">
    <nav aria-label="Worlds">${locations}</nav>
    <div class="panorama" style="background-image:linear-gradient(transparent 12%,#0313221f 38%,#041221f5 99%),url('${worldArt[realm]}')">
      <span>World ${region + 1} / ${worlds.length}</span><b>${earned} / ${perWorld * 3} ${icon('star')}</b>
      <h3>${w.name}</h3>
    </div>
    <p class="story">${hero.story[region]}</p>
    <div class="levels">${levels}</div>
    <div class="atlas-notes">
      <p><b>${w.enemy}</b> ${w.field}</p>
      <p><b>${w.rune}</b> ${w.boon}</p>
      <p><b>${w.boss}</b> ${w.duel}</p>
    </div>
    ${
      save.stars[final]
        ? `<button class="flat rematch" data-do="trial-${final}">${icon('star')} Crown Trial · ${best ? 'Best ' + best.toFixed(1) + 's' : trialLimit + 's'}</button>
    <p class="trial-rule">${trialLimit}s to win. Three hits break the crown even with guard.${best ? '' : ' First win +100g.'}</p>`
        : ''
    }
    <div class="sub"><span>${save.stars.reduce((n, x) => n + x, 0)} / ${chapters.length * 3} ${icon('star')}</span>${wallet()}</div>
    <button class="flat learn" data-do="tutorial">${icon('book')} ${save.trained ? 'Replay tutorial' : 'Play tutorial'} · First Steps</button>

    </div>`,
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
        <div><b>${skill === 'mages' ? 'Starting ' + hero.party.toLowerCase() : skill === 'power' ? 'Attack power' : titles[skill]}</b><small>Rank ${rank} / ${maxRank}</small>
        <strong>${display(skill, rank)}${capped ? '' : ' → ' + display(skill, rank + 1)}</strong></div>
        <button class="flat" data-do="buy-${skill}" ${capped || price(rank) > save.gold ? 'disabled' : ''}>
          ${capped ? 'Max' : icon('coin') + price(rank)}</button>
        </div>`;
        })
        .join('') +
      '<p>Upgrades apply to every march. Earn gold from enemies, chests and victories.</p>' +
      button(
        'start',
        trainingFirst()
          ? 'Start training'
          : battle?.status === 'lost'
            ? 'Retry'
            : 'March · ' + chapters[selected].name,
        true,
      ),
  );
}
function help() {
  page = 'help';
  modal('Field Guide', fieldGuide(save.hero, battle?.status === 'playing'));
}
function showSkills(selected?: Talent) {
  const scroll = page === 'skills' ? panel.scrollTop : 0;
  if (page !== 'skills') skillOrigin = page;
  page = 'skills';
  modal('Skill Tree', skillTree(save, selected, !!battle?.tutorial && !!battle.xp));
  panel.scrollTop = scroll;
}

function start(stage: number, trial = false) {
  if (!Number.isInteger(stage) || stage < -1 || stage > unlocked(save)) return;
  score.enable(save.sound);
  const next = new Battle(stage, save, trial);
  game.classList.add('playing');
  try {
    world ??= new Battlefield(canvas);
    world.reset(next);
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
  battle = next;
  panel.close();
  page = 'run';
  home.hidden = true;
  hud.hidden = false;
  paintWorld(el('valley'), battle.realm);
  el('lesson').hidden = !battle.tutorial;
  if (!battle.tutorial) el('lesson').textContent = '';
  drawExpedition = expeditionHUD(next, el('hotbar'), el('stage'), el('enemy'), el('omen'));
  ultimate.setAttribute('aria-label', 'Cast ' + hero.ability);
  ultimate.querySelector('small')!.textContent = hero.ability;
  el('stage').textContent = battle.trial
    ? 'Crown Trial'
    : (battle.tutorial ? 'Tutorial' : stage + 1) + ' · ' + battle.chapter.name;
  el('enemy').textContent = battle.chapter.boss;

  el('callout').textContent = '';
  hud.querySelectorAll('.gain-float').forEach((node) => node.remove());
  callUntil = 0;
  lastFrame = 0;
  keys.clear();
  pointer = undefined;
  score.play('gate');
  battle.step(0);
  world.render(battle, 0);
  drawHud(battle);
  battle.effects.length = 0;
  animation = requestAnimationFrame(frame);
}
function showStop(b: Battle) {
  const choice = b.journey?.prompt;
  if (!choice) return;
  page = 'crossing';
  keys.clear();
  pointer = undefined;
  score.play(choice.kind === 'camp' ? 'chest' : 'gate');
  modal(choice.title, routeCards(b, choice), false);
}

function pause() {
  if (page !== 'run' || !battle || battle.status !== 'playing') return;
  cancelAnimationFrame(animation);
  pointer = undefined;
  keys.clear();
  score.enable(false);
  showPause();
}
function showPause() {
  if (!battle) return;
  page = 'pause';
  modal(
    'Paused',
    `<h3>${battle.chapter.name}</h3>
    ${battle.tutorial ? '' : `<p>${worlds[battle.realm].name} · ${battle.trial ? 'Crown Trial' : battle.chapter.boss}</p><p>${battle.boss && isFinale(battle.stage) ? worlds[battle.realm].duel : worlds[battle.realm].rune + ' · ' + worlds[battle.realm].boon}</p>`}
    ${battle.trial ? '<p>Win in ' + trialLimit + 's. Three hits break the crown even with guard. Class abilities protect it.</p>' : `<p>Bonuses this march<br>+${battle.power}% power &nbsp;·&nbsp; +${battle.haste}% cast speed</p>`}
    ${
      battle.trial
        ? ''
        : `<div class="techniques">${techniqueList(battle.hero)}
      <p>Line up with a caster and use ${techniques[battle.hero][0].short} to stop an amber cast. Break both seals in each boss phase. ${battle.journey?.limit ?? 4} missed interrupts or unbroken pairs in the duel end the march.</p>
      ${runeList(battle) ? '<p>' + runeList(battle) + '</p>' : ''}
      ${battle.journey?.segment === 'chase' || battle.journey?.segment === 'gauntlet' ? '<p>' + chaseTips[battle.realm] + '</p>' : ''}</div>`
    }
    <div class="pause-xp">${xpBar(battle.initialXP + battle.xp)}<span>${battle.kills} ${battle.kills === 1 ? 'kill' : 'kills'} · +${battle.xp} XP</span></div>
    ${button('resume', 'Resume', true)}
    <div class="actions">${button('sound', 'Sound')}${button('help', 'Guide')}${button('quit', 'Retreat')}</div>
    <p>Finish the march to keep XP and gold. Retreat forfeits both.</p>`,
    false,
  );
}
function resume() {
  if (page !== 'pause' && page !== 'crossing') return;
  score.enable(save.sound);
  if (battle?.journey?.prompt) {
    showStop(battle);
    return;
  }
  panel.close();
  page = 'run';
  lastFrame = 0;
  animation = requestAnimationFrame(frame);
}
function results(b: Battle) {
  page = 'result';
  const won = b.status === 'won',
    final = won && b.stage === chapters.length - 1;
  if (b.trial) {
    const best = save.trials[b.realm];
    modal(
      won ? 'Crown claimed' : !b.lives ? 'Crown shattered' : b.party ? 'Time’s up' : 'Defeated',
      `<div class="outcome">${icon('star')}<h3>${b.chapter.boss}</h3>
      <p>${won ? b.time.toFixed(1) + 's' + (b.record ? ' · Personal best' : '') : 'Win in ' + trialLimit + 's. Three hits break the crown, even with guard.'}</p>
      <p>${best && !b.record ? 'Best ' + best.toFixed(1) + 's · ' : ''}${b.gold} gold earned</p>
      ${b.crownBonus ? '<p>Includes ' + b.crownBonus + ' gold for your first clear.</p>' : ''}</div>
      ${growthLink(save, b)}
      ${button('trial-' + b.stage, won ? 'Race again' : 'Try again', true)}
      <div class="actions">${button('atlas-' + Math.floor(b.stage / perWorld), 'Worlds')}${button('home', 'Home')}</div>`,
      false,
    );
    return;
  }
  selected = won && !final ? b.stage + 1 : b.stage;
  const unlockedWorld =
    won && !final && isFinale(b.stage) ? worlds[hero.realms[Math.floor(selected / perWorld)]] : undefined;
  const heading = b.tutorial ? 'Training complete' : final ? 'Campaign complete' : won ? 'Victory' : 'Defeated';
  const drop = b.found ? reward(save, b.found, b.tutorial) : '';
  modal(
    heading,
    `<div class="outcome">
    ${b.tutorial ? face(save.hero) : won ? stars(b.stars) : icon('party')}
    <h3>${b.chapter.name}</h3>
    ${b.tutorial ? '<p>Ready for ' + hero.campaign + '.</p>' : final ? '<p>' + hero.ending + '</p>' : won ? '<p>' + b.chapter.boss + ' has fallen.</p>' : ''}
    ${b.journey?.mistakes === b.journey?.limit && b.journey ? '<p>Ruin shattered the party. Interrupt amber casts and break both seals.</p>' : ''}
    ${runeList(b) ? '<p class="run-recap">' + runeList(b) + ' · ' + b.journey!.interrupts + ' interrupts</p>' : ''}
    <div class="earnings"><strong>${icon('coin')}+${b.gold} gold earned</strong>
    <span>${b.party} ${b.party === 1 ? 'ally' : 'allies'} left · ${save.gold} gold in wallet</span></div>
    </div>${growthLink(save, b)}
    ${b.tutorial ? `<p class="loot-hint">Take a rune at the fork and pair it by the fire. Break both gold seals at the boss. Interrupt Ruin with ${techniques[b.hero][0].short}.</p><p class="loot-hint">Earn a skill point every 2 levels. Tap Skills to ${available(save) ? 'spend it' : 'see your tree'}.</p>` : ''}
    ${unlockedWorld ? `<p class="next-world">Next world · ${unlockedWorld.name}</p>` : ''}${drop}${b.salvage ? '<p>Duplicate sold for ' + b.salvage + ' gold, included above.</p>' : ''}${button(final ? 'campaign' : 'start', final ? 'View campaign' : won ? 'Next · ' + chapters[selected].name : 'Try again', true)}
    ${won && isFinale(b.stage) ? `<div class="actions">${button('atlas-' + Math.floor(b.stage / perWorld), icon('star') + ' View Crown Trial')}</div>` : ''}
    <div class="actions">${button('gear', 'Character')}${button('vendor', 'Vendor')}${button('home', 'Home')}</div>`,
    false,
  );
}

function showGain({ gain, text, x, d }: Effect) {
  if (!gain || !text || !world) return;
  const label = document.createElement('span');
  label.className = 'gain-float';
  label.dataset.gain = gain;
  label.textContent = text;
  const { left, top } = world.screenPosition(x, d);
  const inset = gain === 'gold' ? 6 : text.length > 12 ? 27 : 19;
  label.style.left = 'clamp(' + inset + '%, ' + left + ', ' + (100 - inset) + '%)';
  label.style.top = top;
  hud.append(label);
  const rise = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 36;
  label.animate(
    [
      { transform: 'translateY(0)', opacity: 1 },
      { opacity: 1, offset: 0.6 },
      { transform: 'translateY(-' + rise + 'px)', opacity: 0 },
    ],
    { duration: gain === 'gold' ? 840 : 1050, easing: 'ease-out' },
  ).onfinish = () => label.remove();
  if (gain !== 'gold') {
    el(gain === 'mages' ? 'party' : gain).animate(
      [{ color: '#fff', textShadow: '0 0 8px #ffe16f' }, { color: '#ffda73', offset: 0.6 }, {}],
      850,
    );
  }
}

function drawHud(b: Battle) {
  el('guard').textContent = b.guard ? 'Guard ' + b.guard : '';
  if (b.tutorial) el('lesson').textContent = b.lesson + 1 + ' / ' + b.length + ' · ' + b.instruction;
  if (el('xp-live').dataset.xp !== String(b.initialXP + b.xp)) {
    const xp = b.initialXP + b.xp;
    const { level, percent } = progress(xp);
    const live = el('xp-live');
    live.dataset.xp = String(xp);
    live.style.setProperty('--xp', percent + '%');
    live.setAttribute('aria-label', 'Level ' + level + ' · ' + xp + ' XP');
  }
  el('gold').textContent = b.tutorial ? 'Practice' : String(b.gold);
  el('gold').previousElementSibling?.toggleAttribute('hidden', b.tutorial);
  if (b.trial)
    el('stage').textContent =
      'Crown Trial · ' +
      Math.ceil(trialLimit - b.time) +
      's  ' +
      '◆'.repeat(b.lives) +
      '◇'.repeat(crownLives - b.lives);
  el('distance').style.width = 100 * (b.trial ? 1 - b.progress : b.progress) + '%';
  drawExpedition(b);
  el('boss').hidden = !b.boss;
  if (b.boss) el('hp').style.width = Math.max(0, (100 * b.boss.hp) / b.boss.max) + '%';
  el('party').textContent = String(b.party);
  el('power').textContent = '+' + b.power + '% power';
  el('haste').textContent = '+' + b.haste + '% haste';
  if (b.awakened && ultimate.getAttribute('aria-label') !== 'Cast ' + b.ability) {
    ultimate.setAttribute('aria-label', 'Cast ' + b.ability);
    ultimate.querySelector('small')!.textContent = awakenings[b.hero].short;
  }
  const ready = b.charge >= 100 && (!b.tutorial || b.lesson === 8);
  ultimate.disabled = !ready;
  ultimate.classList.toggle('charged', ready);
  ultimate.style.setProperty('--charge', b.charge * 3.6 + 'deg');
  el('charge').textContent = ready ? 'Cast' : Math.floor(b.charge) + '%';
  if (b.time > callUntil) el('callout').textContent = '';
  const hint = battleHint(b);
  el('hint').classList.toggle('danger', hint.danger);
  el('hint').textContent = hint.text;
  for (const event of b.effects) {
    score.play(event.sound);
    if (event.gain) showGain(event);
    else if (event.text && !b.tutorial) {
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
  if (left || right) b.aim = b.x + (Number(right) - Number(left)) * dt * 10 * b.move;
  const steps = Math.ceil(dt * 60);
  for (let i = 0; i < steps; i++) b.step(dt / steps);
  score.music(!!b.boss, b.realm, !!b.journey);
  world.render(b, dt);
  drawHud(b);
  b.effects.length = 0;
  if (b.journey?.prompt && b.status === 'playing') {
    showStop(b);
    return;
  }
  if (b.status !== 'playing') {
    page = 'ending';
    b.bank(save);
    persist();
    window.setTimeout(() => results(b), 640);
    return;
  }
  animation = requestAnimationFrame(frame);
}

compactBag.addEventListener('change', () => {
  if (page === 'bag') showBag(bag);
});
panel.addEventListener('input', (e) => {
  if ((e.target as HTMLElement).id === 'guide-search') filterGuide(panel);
});

// Keep the picker inside the dialog. Replacing a focused native select can reopen it on iOS.
function activeBagPicker() {
  return page === 'bag' ? panel.querySelector<HTMLDetailsElement>('.bag-tools details[open]') : null;
}
panel.addEventListener('focusin', (e) => {
  const picker = activeBagPicker();
  const target = e.target as Element;
  if (picker && !picker.contains(target) && target.matches(':focus-visible')) picker.open = false;
});
panel.addEventListener('click', (e) => {
  const picker = activeBagPicker();
  const target = e.target as Element;
  if (!picker || target.closest('summary')) return;
  picker.open = false;
  const button = target.closest('button');
  if (button?.dataset.do === 'close') return;
  // A tap away dismisses the picker without activating gear actions underneath it.
  e.stopPropagation();
  const id = picker.querySelector('summary')!.id;
  if (button && picker.contains(button)) {
    const value = button.value;
    if (id === 'bag-filter' && value !== bag.filter) {
      const filter = slots.find((k) => k === value) ?? 'all';
      showBag({ ...bag, filter, page: 0, selected: undefined });
    } else if (id === 'bag-sort' && value !== bag.sort && Object.hasOwn(bagSorts, value)) {
      showBag({ ...bag, sort: value as BagSort, page: 0 });
    }
  }
  el(id).focus({ preventScroll: true });
});

document.addEventListener('click', (e) => {
  const action = (e.target as Element).closest('button')?.dataset.do;
  if (!action) return;
  if (
    !['sound', 'start', 'tutorial'].includes(action) &&
    !action.startsWith('tech-') &&
    !action.startsWith('level-') &&
    page !== 'run' &&
    page !== 'pause' &&
    !(page === 'help' && battle?.status === 'playing')
  ) {
    score.enable(save.sound);
    score.play('menu');
  }
  const i = Number(action.split('-')[1]);
  switch (action) {
    case 'skills':
      showSkills();
      break;
    case 'classes':
      choose();
      break;
    case 'tutorial':
      start(-1);
      break;
    case 'portrait':
      page = 'portrait';
      modal(
        hero.hero,
        `<button class="full-look" data-do="gear" aria-label="Back to Character">${portrait(save)}</button>`,
      );
      break;
    case 'gear':
      showGear();
      break;
    case 'bag':
      openBag();
      break;
    case 'previous':
    case 'next':
      showBag({ ...bag, page: bag.page + (action === 'next' ? 1 : -1), selected: undefined });
      break;
    case 'vendor':
      showVendor();
      break;
    case 'refresh':
      if (refresh(save)) {
        score.play('shop');
        persist();
        showVendor();
      }
      break;
    case 'start':
      start(trainingFirst() && !battle ? -1 : selected);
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
    case 'cancel-sale':
    case 'close':
      back();
      break;
    case 'sound':
      save.sound = !save.sound;
      for (const key of classes) roster.profiles[key].sound = save.sound;
      persist();
      soundButton();
      score.enable(save.sound);
      score.play('gate');
      break;
    case 'rest':
      if (page === 'crossing') {
        score.enable(false);
        showPause();
      }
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
      if (action.startsWith('pick-') && page === 'crossing' && battle?.choose(i)) {
        if (battle.journey?.prompt) showStop(battle);
        else resume();
        return;
      }
      if (action.startsWith('tech-') && page === 'run' && (i === 0 || i === 1)) {
        battle?.use(i);
        return;
      }
      if (action.startsWith('guide-')) {
        filterGuide(panel, i);
        return;
      }
      if (page === 'skills') {
        const [op, key] = action.split('-');
        const node = trees[save.hero].flatMap((p) => [...p.nodes]).find((n) => n.id === key);
        if (!node) return;
        const changed =
          op === 'learnSkill' ? learn(save, node.id) : op === 'refundSkill' && unlearn(save, node.id);
        if (changed) {
          persist();
          score.play(op === 'learnSkill' ? 'relic' : 'equip');
        }
        showSkills(node.id);
        return;
      }
      if (action.startsWith('slot-') || action.startsWith('unequip-')) {
        const slot = slots.find((k) => k === action.split('-')[1]);
        if (!slot) return;
        if (action.startsWith('unequip-')) {
          const removed = save[slot];
          unequip(save, slot);
          score.play('equip');
          persist();
          showBag({ ...bag, selected: removed }, 'Returned to your bag.');
        } else openBag(slot);
      }
      if (action.startsWith('review-') && save.bag[i]) openBag('all', i);
      if (action.startsWith('inspect-') && save.bag[i]) showBag({ ...bag, selected: i });
      if (action.startsWith('confirm-') && save.bag[i]) {
        page = 'sale';
        modal('Sell item?', confirmSale(save, i));
      }
      if (action.startsWith('compare-')) {
        page = 'offer';
        modal('Compare', offer(save, i));
      }
      if (action.startsWith('choose-')) {
        const key = classes.find((h) => 'choose-' + h === action);
        if (key) {
          roster.active = key;
          save = roster.profiles[key];
          chapters = routes[key];
          hero = heroes[key];
          persist();
          score.play('gate');
          titleScreen();
        }
      }
      if (action.startsWith('purchase-') && purchase(save, i)) {
        score.play('shop');
        persist();
        showVendor();
      }
      if (action.startsWith('equip-') && equip(save, i)) {
        score.play('equip');
        persist();
        if (page === 'result' && battle) {
          const scroll = panel.scrollTop;
          results(battle);
          panel.scrollTop = scroll;
          panel.querySelector<HTMLButtonElement>(`[data-do="review-${i}"]`)?.focus({ preventScroll: true });
        } else showBag({ ...bag, selected: i });
      }
      if (action.startsWith('sell-')) {
        const sold = save.bag[i];
        if (sell(save, i)) {
          score.play('shop');
          persist();
          showBag(
            { ...bag, selected: undefined },
            'Sold ' + itemName(save.hero, sold) + ' for ' + refund(sold) + ' gold.',
          );
        }
      }
      if (action.startsWith('world-')) map(i);
      if (action.startsWith('atlas-')) {
        titleScreen();
        map(i);
      }
      if (action.startsWith('trial-') && save.stars[i] && isFinale(i)) start(i, true);
      if (action.startsWith('level-')) start(i);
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
  const picker = activeBagPicker();
  if (picker) {
    picker.open = false;
    picker.querySelector('summary')!.focus({ preventScroll: true });
  } else if (page === 'crossing') {
    score.enable(false);
    showPause();
  } else if (page === 'pause') resume();
  else back();
});
game.addEventListener('pointerdown', (e) => {
  if (page !== 'run' || !battle || pointer != null || (e.target as Element).closest('button')) return;
  score.wake();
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
  if (e.code === 'KeyQ' || e.code === 'KeyE') {
    if (!e.repeat) battle?.use(e.code === 'KeyQ' ? 0 : 1);
    return;
  }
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
  if (document.hidden) {
    pause();
    score.leave();
  }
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
