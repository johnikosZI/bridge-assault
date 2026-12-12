import { armyOrder, explain, options, preferences, runeInfo, takeMainRoad } from './guidance.ts';
import { furies } from './fury.ts';
import { counters } from './counters.ts';
import { expeditionHUD, routeCards, runeList, techniqueList } from './expeditionUI.ts';
import { orders } from './company.ts';
import { awakenings, echoes } from './expedition.ts';
import { growthLink, skillTree, xpBar } from './growthUI.ts';
import { available, levelOf, progress, trees, learn, unlearn, type Talent } from './talents.ts';
import { fieldGuide, filterGuide } from './guide.ts';
import { classes, heroes } from './heroes.ts';
import {
  changePower,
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
import { classList, face, reward, character, inventory, vendor, offer, confirmSale } from './menus.ts';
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
import { clock as marchTime } from './campaign.ts';
import { highPoint, finesseReport, masteryCards, starGoals, vows } from './mastery.ts';
import { paintWorld, worldArt } from './worldArt.ts';
import { Battlefield } from './scene.ts';
import { practiceCopy } from './practice.ts';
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
let checkpoint: Battle | undefined;
let page = 'home';
let skillOrigin = 'home';
const compactBag = matchMedia('(max-height: 700px)');
let bag: BagView;
let bagOrigin: string;
let selected = 0;
let masteryOrigin = 0;
let lastFrame = 0,
  animation = 0;
let pointer: number | undefined;
let startX = 0,
  startAim = 0;
const preferenceKey = 'rune-march:display';
const prefs = preferences(
  (() => {
    try {
      return localStorage.getItem(preferenceKey);
    } catch {
      return null;
    }
  })(),
);
panel.addEventListener('change', (event) => {
  const box = event.target;
  if (!(box instanceof HTMLInputElement)) return;
  const key = box.dataset.pref;
  if (key !== 'orders' && key !== 'detours') return;
  prefs[key] = box.checked;
  try {
    localStorage.setItem(preferenceKey, JSON.stringify(prefs));
  } catch {
    /* Use the choice for this session. */
  }
});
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
  if (page === 'mastery') map(Math.floor(masteryOrigin / perWorld));
  else if (page === 'help' && battle?.status === 'playing') showPause();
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
function modal(title: string, body: string, closable = true, footer = '') {
  const focus =
    panel.open && panel.dataset.page === page ? (document.activeElement as HTMLElement)?.dataset.do : null;
  panel.dataset.page = page;
  panel.innerHTML = `<div class="scroll">
    <header>${icon(page === 'bag' ? 'bag' : 'cross')}<h2 id="heading">${title}</h2>${closable ? round('close', 'Back') : icon('cross')}</header>
    ${body}
    ${volatile ? '<p class="error">Storage unavailable. Progress lasts until you close this page.</p>' : ''}
  </div>${footer ? '<div class="next-actions">' + footer + '</div>' : ''}`;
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
      const count = vows.filter((_, i) => save.crests[n] & (1 << i)).length;
      const replay = save.stars[n]
        ? `<button class="crest-button" data-do="mastery-${n}" aria-label="Mastery for ${c.name}, ${count} of 3 crests">${icon('banner')} ${count}/3</button>`
        : '';
      return `<div class="chapter-row"><button data-do="level-${n}" ${locked ? 'disabled' : ''} class="${n === last ? 'current' : ''}"><span>${n + 1}. ${c.name}${save.times[n] ? '<small class="best-time">' + marchTime(save.times[n]) + '</small>' : ''}</span>${locked ? icon('lock') : stars(save.stars[n])}</button>${replay}</div>`;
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
    ${save.stars[start] ? '<small class="crest-key">' + icon('banner') + ' Tap a flag for Mastery · ' + (earned === 12 ? 'Wings earned' : '12 stars unlock wings') + '</small>' : ''}
    <details class="fold"><summary>World tips</summary><div class="atlas-notes">
      <p><b>${w.enemy}</b> ${w.field}</p>
      <p><b>${w.rune}</b> ${w.boon}</p>
      <p><b>${w.boss}</b> ${w.duel}</p>
    </div></details>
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

function start(stage: number, trial = false, vow = -1, drill = false) {
  if (!Number.isInteger(stage) || stage < -1 || stage > unlocked(save)) return;
  score.enable(save.sound);
  const next = drill && checkpoint ? practiceCopy(checkpoint) : new Battle(stage, save, trial, vow);
  if (!drill) checkpoint = undefined;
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

  for (const gain of gains) gain.node.remove();
  gains.length = 0;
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
  modal(choice.title, routeCards(b, choice, prefs), false);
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
  const b = battle,
    j = b.journey;
  const stats = j
    ? `<details class="fold"><summary>This march</summary>
    <p>${b.party} allies · ${b.guard} guard · ${b.gold}g</p>
    <p>+${b.power}% power · +${b.haste}% haste</p>
    <p>${j.limit - j.mistakes} of ${j.limit} diamonds. Failed challenges cost one.${b.stage >= 4 ? ' Two red hits also cost one.' : ''}</p>
    ${j.cracked ? '<p>One diamond is cracked. Dodge at the last instant to repair it.</p>' : ''}
    ${j.bond.companion ? '<p><b>' + j.bond.companion.name + '</b> ' + j.bond.companion.text + '</p>' : ''}
    <p>Pair gates for a bonus this march.</p>
    <p>${j.gates.progress('mages')} · Recruits split fire at the edge.<br>
    ${j.gates.progress('power')} · Power breaks seals.<br>
    ${j.gates.progress('haste')} · Haste doubles fire when you cross.</p>
    ${runeInfo(b)}
    <div class="pause-xp">${xpBar(b.initialXP + b.xp)}<span>${b.kills} kills · +${b.xp} XP</span></div>
    </details>
    <details class="fold"><summary>Star goals</summary>
      <p>★ Win the march.</p><p>★ Finish with 10 allies or use two gate surges.</p>
      <p>★ ${j.goal.name} and earn ${j.required} Finesse.</p>
      <p>Finesse ${Math.min(b.feats, j.required)}/${j.required} · Dodge at the last instant or interrupt a spell on gold.</p>
      ${b.mastery ? '<p>' + b.mastery.vow.text + '</p>' : ''}
    </details>`
    : '';
  modal(
    'Paused',
    `<section class="now-playing">
       <b>${b.boss ? b.chapter.boss : b.chapter.name}</b><p>${explain(b)}</p>
    </section>
    ${button('resume', 'Resume', true)}
    ${stats}
    ${
      !b.trial
        ? `<details class="fold"><summary>Abilities</summary>
      ${techniqueList(b.hero)}<p>${counters[b.hero].join(' · ')}</p>
      <p>${hero.ability} · ${hero.spell}</p>
    </details>`
        : ''
    }
    ${
      j
        ? `<details class="fold"><summary>Play options</summary>${options(prefs)}
       <details class="fold"><summary>How army orders work</summary>
       <p>Block sends six allies into danger. Dodge to save them and charge your star.</p>
       <p>Reserve protects one diamond. Use Flank to spend it on a boss attack instead.</p>
       <p>On the skyship, Crew sends six allies to help. Catch three tailwinds to bring them home.</p>
       <p>Send four allies on the road to play ${orders[b.hero].name}. ${orders[b.hero].detail} Win twice to earn Starforged gear.</p>
       </details></details>`
        : ''
    }
    <div class="actions">${button('sound', 'Sound')}${button('help', 'Guide')}${button('quit', 'Retreat')}</div>
    <p class="leave-note">Retreating forfeits this march’s gold and XP.</p>`,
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
  if (b.drill) {
    modal(
      b.status === 'won' ? 'Practice complete' : 'Practice defeat',
      `<div class="outcome"><h3>${b.chapter.boss}</h3>
      <p>${b.status === 'won' ? 'Duel won' : b.journey!.rite.spec.text} · Practice awards no XP, gold, stars or gear.</p></div>
      ${button('practice', 'Practice again', true)}${button('retry', 'Retry chapter')}${button('home', 'Home')}`,
      false,
    );
    return;
  }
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
    ${b.tutorial ? '' : won ? stars(b.stars) : icon('party')}
    ${b.tutorial ? '' : '<h3>' + b.chapter.name + '</h3>'}
    ${b.tutorial ? '' : final ? '<p>' + hero.ending + '</p>' : won ? '<p class="march-clock">' + b.chapter.boss + ' · <b>' + marchTime(b.clearTime) + '</b>' + (b.record ? ' · New best' : b.previousTime ? ' · Best ' + marchTime(b.previousTime) : '') + '</p>' : ''}
    ${b.journey?.mistakes === b.journey?.limit && b.journey ? '<p>Out of diamonds. ' + (b.journey.lastDiamondFromStrike ? 'Two red hits cost one diamond, even through guard. Dodge or use a shield.' : b.journey.eclipse ? 'Wait for the meteor to lock on gold, then dodge.' : 'Interrupt Ruin and finish each seal challenge.') + '</p>' : ''}
    ${b.journey ? '<details class="battle-recap"><summary>' + (won ? 'March recap' : 'What happened?') + '</summary>' : ''}
    ${won && !b.tutorial ? highPoint(b) + starGoals(b) + finesseReport(b) : ''}
    ${b.found?.crowned ? '<p class="run-recap">♛ Crowned · +3% haste &amp; +3 star charge</p>' : ''}
    ${b.journey?.breachRun ? '<p class="run-recap">Gate breached · Skipped the siege</p>' : ''}
    ${b.shortcutXP ? '<p class="run-recap">Shortcut · +' + b.shortcutXP + ' XP included</p>' : ''}
    ${b.journey?.pursued ? '<p class="run-recap">✦ ' + b.journey.pursuit + ' · +80g</p>' : ''}
    ${b.journey?.company.won && won ? '<p class="run-recap">✦ Squad · +60g · +120 XP · Starforged gear</p>' : ''}
    ${b.journey?.breaks.map((reason) => '<p class="run-recap">−1 ◆ · ' + reason + '</p>').join('') ?? ''}
    ${b.journey && b.journey.reserve.state !== 'idle' ? '<p class="run-recap">Reserve · ' + (b.journey.reserve.state === 'flanked' ? 'Flanked for ' + b.journey.reserve.percent + '%' : b.journey.reserve.state === 'rescued' ? 'Saved one diamond' : b.journey.reserve.state === 'returned' ? 'Returned home' : 'Standing by') + '</p>' : ''}
    ${b.journey && (b.journey.vanguard.saves || b.journey.vanguard.spent) ? '<p class="run-recap">Flanks · ' + b.journey.vanguard.saves + ' won · ' + b.journey.vanguard.spent + ' allies lost</p>' : ''}
    ${b.journey?.restored ? '<p class="run-recap">★ Restored a diamond</p>' : ''}
    ${b.journey?.mended ? '<p class="run-recap">Cracks mended · ' + b.journey.mended + '</p>' : ''}
    ${b.journey?.bond.ally ? '<p class="run-recap">' + b.journey.bond.companion!.name + (b.journey.company.won ? ' · Squad won' : b.journey.company.state === 'lost' ? ' · Squad lost' : '') + (!won || b.feats >= b.journey.required ? ' · Finesse ' + Math.min(b.feats, b.journey.required) + '/' + b.journey.required : '') + '</p>' : ''}
    ${won && b.party < 10 && b.companyStar ? '<p class="run-recap">★ Surge star · Two empowered casts</p>' : ''}
    ${b.firstLoss && !b.tutorial && (!won || !b.companyStar) ? '<p class="run-recap">First loss · ' + b.firstLoss + '</p>' : ''}
    ${b.mastery ? `<p class="mastery-result">${b.mastery.vow.name} · ${b.mastery.earned ? 'Crest earned · +' + b.mastery.earned + 'g' : b.mastery.met(b) ? 'Vow fulfilled' : 'Vow missed · ' + b.mastery.label(b)}</p>` : ''}
    ${runeList(b) ? `<p class="run-recap">${runeList(b)} · ${b.journey!.enemyCasts} enemy cast${b.journey!.enemyCasts === 1 ? '' : 's'} stopped</p>` : ''}
    ${b.journey?.moon.active && b.journey.moon.round >= 0 ? '<p class="run-recap">Blood Moon · ' + b.journey.moon.cleared + '/3 chains' + (b.journey.moon.prize ? ' · +1 level · +3% power' : '') + '</p>' : ''}
    ${b.journey?.rift.outcome ? '<p class="run-recap">Rift ' + b.journey.rift.outcome + ' · ' + b.journey.rift.score + '/3 mirrors' + (b.journey.rift.prize ? (b.journey.moon.prize && final ? ' · Lv. 34 cap · +3% power' : ' · +1 level · +3% power') : '') + '</p>' : ''}
    ${b.journey?.broodmother ? '<p class="run-recap">Broodmother ' + (b.journey.broodmother === 'escaped' ? 'escaped · No bounty' : 'defeated · +90g') + '</p>' : ''}
    ${b.journey?.echo ? '<p class="run-recap">Boss · ' + echoes[b.journey.echo].name + ' ×' + b.journey.runeHits + '</p>' : ''}
    ${b.journey?.signature.done && !b.journey.signature.opening ? '<p class="run-recap">' + b.journey.signature.name + ' · ' + b.journey.signature.hits + '/2' + (b.journey.signature.rescued ? ' · Echo rescue' : b.journey.signature.perfect ? ' · +1 Finesse' : '') + '</p>' : ''}
    ${b.journey?.fury.escort ? '<p class="run-recap">Escort · Stopped the opening attack</p>' : b.journey?.fury.outcome ? '<p class="run-recap">' + furies[b.realm][0] + ' · ' + (b.journey.fury.cancelled ? '★ Reflected · +1 Finesse' : b.journey.fury.outcome === 'clipped' ? 'First wave stopped' : 'All waves released') + '</p>' : ''}
    ${b.journey?.counter.count ? '<p class="run-recap">Class counters · ' + b.journey.counter.count + ' · ' + b.journey.counter.kills + ' kills</p>' : ''}
    ${b.journey?.pirates.finished ? '<p class="run-recap">' + (b.journey.pirates.won ? 'Skyship taken' : 'Raiders took ' + b.journey.pirates.lost) + (b.journey.pirates.crew === 'home' ? ' · Crew +90g' : b.journey.pirates.crew === 'lost' ? ' · Crew lost' : '') + '</p>' : ''}
    ${b.journey?.breakout.round ? '<p class="run-recap">' + (b.journey.special ? b.journey.signature.name : b.journey.breakout.spec[0]) + ' · ' + b.journey.breakout.hits + '/2 locks' + (b.journey.breakout.stars ? ' · ★ +' + 35 * b.journey.breakout.stars + 'g' : '') + '</p>' : ''}
    ${b.journey?.moth.bounty === 'won' ? '<p class="run-recap">Bounty · All six returned · +120g</p>' : b.journey?.moth.bounty === 'lost' ? '<p class="run-recap">Bounty lost · −6 allies</p>' : ''}
    ${b.journey?.moth.caught ? '<p class="run-recap">Moth shortcut' + (b.journey.moth.perfect ? ' · ★ +60g' : '') + '</p>' : ''}
    ${b.journey?.sky.hatched ? '<p class="run-recap">Skywing · ' + b.journey.sky.rings + '/2 rings</p>' : ''}
    ${b.journey ? '<p class="run-recap">' + b.kills + ' kills · ' + b.party + (b.party === 1 ? ' ally' : ' allies') + ' left · ' + save.gold + 'g in wallet</p></details>' : ''}
    ${!won && checkpoint ? button('practice', 'Practice boss · No rewards') : ''}
    <div class="earnings"><strong>${icon('coin')}+${b.gold} gold</strong>${b.journey ? '<span>+' + b.xp + ' XP</span>' : ''}</div>
    </div>${growthLink(save, b)}

    ${unlockedWorld ? `<p class="next-world">Next world · ${unlockedWorld.name}</p>` : ''}${drop}${b.salvage ? '<p>Duplicate sold for ' + b.salvage + ' gold, included above.</p>' : ''}
    ${won && isFinale(b.stage) ? `<div class="actions">${button('atlas-' + Math.floor(b.stage / perWorld), icon('star') + ' View Crown Trial')}</div>` : ''}
    <div class="actions result-links">${button('gear', 'Character')}${button('forge', 'Forge')}${button('vendor', 'Vendor')}${button('home', 'Home')}</div>`,
    false,
    `${button(final ? 'campaign' : won ? 'start' : 'retry', final ? 'View campaign' : won ? 'Next · ' + chapters[selected].name : 'Try again', true)}${won && !b.tutorial ? button('retry', 'Retry') : ''}`,
  );
}

// Use battle time so the labels freeze in place during a choice or pause.
const gains: { node: HTMLElement; at: number; life: number; rise: number }[] = [];
function drawGains(now: number) {
  for (let i = gains.length - 1; i >= 0; i--) {
    const { node, at, life, rise } = gains[i];
    const fraction = (now - at) / life;
    if (fraction >= 1) {
      node.remove();
      gains.splice(i, 1);
    } else {
      node.style.transform = 'translateY(-' + rise * fraction * (2 - fraction) + 'px)';
      node.style.opacity = String(Math.min(1, (1 - fraction) * 2.5));
    }
  }
}
function showGain({ gain, text, x, d }: Effect, now: number) {
  if (!gain || !text || !world) return;
  if (gain === 'gold' && gains.length) return;
  for (const g of gains) g.node.remove();
  gains.length = 0;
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
  gains.push({ node: label, at: now, life: gain === 'gold' ? 0.84 : 1.05, rise });
  if (gain === 'mages' || gain === 'guard' || gain === 'diamonds') {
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
  el('gold').textContent = b.tutorial || b.drill ? 'Practice' : String(b.gold);
  el('gold').previousElementSibling?.toggleAttribute('hidden', b.tutorial || b.drill);
  if (b.trial)
    el('stage').textContent =
      'Crown Trial · ' +
      Math.ceil(trialLimit - b.time) +
      's  ' +
      '◆'.repeat(b.lives) +
      '◇'.repeat(crownLives - b.lives);
  el('distance').style.width = 100 * (b.trial ? 1 - b.progress : b.progress) + '%';
  drawExpedition(b);
  const jrn = b.journey;
  const preview = jrn?.lesson.active;
  if (!b.tutorial) {
    el('lesson').hidden = !preview;
    if (preview) el('lesson').textContent = 'Practice · ' + jrn.lesson.label;
    else if (el('lesson').textContent) el('lesson').textContent = '';
  }
  // The chapter and boss use the same header slot. The strip beneath it
  // is reserved for the current action, never a running log of events.
  el('stage').parentElement!.hidden = !!b.boss;
  el('boss').hidden = !b.boss;
  if (b.trial && b.boss) el('enemy').textContent = el('stage').textContent;
  if (b.boss) el('hp').style.width = Math.max(0, (100 * b.boss.hp) / b.boss.max) + '%';
  el('party').textContent = String(b.party);
  const deploy = el('deploy') as HTMLButtonElement;
  const order = armyOrder(b, prefs);
  const crew = order === 'crew';
  const posted = order === 'dodge';
  const reserve = el('reserve') as HTMLButtonElement;
  deploy.hidden = !(crew || posted || order === 'block');
  deploy.disabled = posted;
  reserve.hidden = order !== 'reserve';
  el('send').hidden = order !== 'send';
  if (!reserve.hidden) {
    reserve.textContent = jrn!.reserve.ready
      ? 'Flank ' + (b.art.alt.has('head') ? 23 : 16) + '%'
      : 'Reserve ' + (b.art.alt.has('head') ? 4 : 8);
    reserve.title = jrn!.reserve.ready
      ? 'Spend the reserve on a boss flank (V)'
      : 'Send allies to save one diamond or flank the boss (V)';
  }
  if (!deploy.hidden) {
    deploy.textContent = crew ? 'Crew 6' : posted ? 'Dodge' : 'Block 6';
    deploy.title = crew
      ? 'Send six to boost tailwinds. Catch three to get them back with 90 gold.'
      : 'Block with six allies (R). Dodge to save them and charge your star.';
  }
  el('diamonds').classList.toggle('insured', !!(jrn?.reserve.ready || jrn?.lantern));
  if (b.awakened && ultimate.getAttribute('aria-label') !== 'Cast ' + b.ability) {
    ultimate.setAttribute('aria-label', 'Cast ' + b.ability);
    ultimate.querySelector('small')!.textContent = awakenings[b.hero].short;
  }
  const ready =
    !(jrn?.fury.active && jrn.fury.escort) &&
    !b.starTime &&
    !jrn?.signature.active &&
    !preview &&
    !jrn?.riding &&
    b.charge >= 100 &&
    (!b.tutorial || b.lesson === 8);
  ultimate.disabled = !ready;
  ultimate.classList.toggle('charged', ready);
  ultimate.classList.toggle('casting', !!b.starTime);
  ultimate.style.setProperty(
    '--charge',
    (b.starTime ? (360 * b.starTime) / (b.hero === 'mage' ? 4 : 5) : b.charge * 3.6) + 'deg',
  );
  el('charge').textContent = b.starTime
    ? Math.ceil(b.starTime) + 's'
    : ready
      ? jrn?.heroStar.label(b) || 'Cast'
      : Math.floor(b.charge) + '%';
  drawGains(b.time);
  // Only show a single numeric pickup. The wallet already counts every
  // small coin. Sounds, hit flashes and the ability ring still respond.
  let pickup: Effect | undefined;
  for (const event of b.effects) {
    score.play(event.sound);
    if (event.gain && (event.gain !== 'gold' || parseInt(event.text ?? '0') >= 5)) pickup = event;
  }
  if (pickup && !b.tutorial && !preview) showGain(pickup, b.time);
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
  if (b.boss && b.journey && !checkpoint && b.status === 'playing') checkpoint = practiceCopy(b);
  score.music(!!b.boss, b.realm, !!b.journey, b.journey?.room);
  world.render(b, dt);
  drawHud(b);
  b.effects.length = 0;
  if (b.journey?.prompt && b.status === 'playing' && !takeMainRoad(b, prefs)) {
    showStop(b);
    return;
  }
  if (b.status !== 'playing') {
    if (b.lastStand) {
      page = 'rescue';
      keys.clear();
      pointer = undefined;
      modal(
        'Last stand',
        `<div class="outcome"><h3>Out of diamonds</h3>
        <p>Send half your allies for one last diamond and 2s of protection. Once per march.</p>
        <p>${b.party} allies → ${Math.floor(b.party / 2)} allies</p></div>
        ${button('rally', 'Send ' + Math.ceil(b.party / 2) + ' · Restore ◆', true)}<div class="actions">${button('decline', 'End march')}</div>`,
        false,
      );
    } else finish(b);
    return;
  }
  animation = requestAnimationFrame(frame);
}
function finish(b: Battle) {
  page = 'ending';
  if (!b.drill) {
    b.bank(save);
    persist();
  }
  window.setTimeout(() => results(b), 640);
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
    case 'practice':
      if (page === 'result' && checkpoint) start(checkpoint.stage, false, -1, true);
      break;
    case 'rally':
      if (page === 'rescue' && battle?.rally()) {
        page = 'pause';
        resume();
      }
      break;
    case 'decline':
      if (page === 'rescue' && battle?.lastStand) {
        panel.close();
        score.play('lose');
        finish(battle);
      }
      break;
    case 'retry':
      if (battle && battle.status !== 'playing') start(battle.stage, false, battle.mastery?.index);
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
    case 'bounty':
      if (page === 'crossing' && battle?.journey?.moth.offer(battle)) {
        const j = battle.journey;
        j.moth.bounty = j.moth.bounty === 'ready' ? 'off' : 'ready';
        modal(j.prompt!.title, routeCards(battle, j.prompt!, prefs), false);
      }
      break;
    case 'eclipse':
      if (page === 'crossing' && battle?.journey?.prompt?.kind === 'camp' && !battle.journey.prologue) {
        const j = battle.journey;
        j.moon.active = !j.moon.active;
        modal(j.prompt!.title, routeCards(battle, j.prompt!, prefs), false);
      }
      break;
    case 'rest':
      if (page === 'crossing') {
        score.enable(false);
        showPause();
      }
      break;
    case 'reserve':
      if (page === 'run' && battle) battle.journey?.reserve.deploy(battle);
      break;
    case 'deploy':
      if (page === 'run' && battle) battle.journey?.deploy(battle);
      break;
    case 'send':
      if (page === 'run' && battle) battle.journey?.send(battle);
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
      if (action.startsWith('road-') && (page === 'run' || page === 'pause') && battle) {
        if (battle.journey?.lockRoute(battle, i) && page === 'pause') resume();
        return;
      }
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
      if (
        (action.startsWith('equip-') && equip(save, i)) ||
        (action.startsWith('attune-') && changePower(save.bag[i]))
      ) {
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
      if (action.startsWith('mastery-') && save.stars[i]) {
        masteryOrigin = i;
        page = 'mastery';
        modal('Mastery', masteryCards(save, i));
      }
      if (action.startsWith('vow-') && save.stars[i]) start(i, false, Number(action.split('-')[2]));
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
  if (page === 'rescue') return;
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
  if (e.code === 'KeyV' && !e.repeat && battle) battle.journey?.reserve.deploy(battle);
  if (e.code === 'KeyR' && !e.repeat && battle) battle.journey?.deploy(battle);
  if (e.code === 'KeyF' && !e.repeat && battle) battle.journey?.send(battle);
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
