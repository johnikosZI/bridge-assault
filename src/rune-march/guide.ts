import { awakenings, chaseTips, detours, routes, runes, tactics, techniques } from './expedition.ts';
import { legends, refreshPrice } from './gear.ts';
import { classes, heroes, type Hero } from './heroes.ts';
import { worlds, trialLimit } from './worlds.ts';
import { worldArt } from './worldArt.ts';
import { icon } from './icons.ts';
import { trees, xpFor, levelCap } from './talents.ts';
import { face } from './menus.ts';

const topics = ['Playing', 'Heroes', 'Enemies', 'Worlds'];
const basics = [
  [
    'party',
    'Steering and aim',
    'Drag anywhere on the bridge, or use A / D or the arrow keys. Your company attacks automatically between your two aim lines.',
  ],
  [
    'map',
    'Expeditions',
    'Choose a route and its first rune. Defend the crossroads, pick a second rune by the fire, then choose a detour or continue. Guardian stages add a siege and one last crossing.',
  ],
  [
    'haste',
    'Interrupts and Ruin',
    'Aim at an amber cast and tap your first technique (Q). Your second technique (E) protects the party. Save Q for Ruin during a duel. A successful interrupt readies a counter.',
  ],
  [
    'crystal',
    'Rune seals',
    'At 68% and 34% boss health, shoot both gold seals in time. Each failed pair or completed Ruin spell breaks a diamond, even during immunity. Losing all four ends the fight. Only three from world two.',
  ],
  [
    'star',
    'XP and levels',
    'Enemy kills fill the violet bar under your gold. Keep XP even on defeat. XP settles on the result screen. Escaped foes, chests and wards give none. Replaying training gives no XP.',
  ],
  [
    'skills',
    'Skill trees',
    'Earn a skill point at every even hero level from 2 through ' +
      levelCap +
      '. Each hero has three paths. Open Skills to inspect a rune, learn it or refund the last skill in a path. You can spend eight points in total.',
  ],
  [
    'book',
    'Returning heroes',
    'Older saves receive XP for recorded boss wins, each cleared Crown Trial and completed training. Ordinary kills were not recorded before hero levels.',
  ],
  [
    'cross',
    'Gates',
    'Your leader chooses a gate at the crossing. The matching stat flashes. Recruits, power and haste stack for this march. Extra recruits above 36 turn into 5 gold each.',
  ],
  [
    'crystal',
    'World crystals',
    'Steer into the glowing diamond to claim its power. Check Worlds for each effect. Weather and drifting scenery are harmless.',
  ],
  [
    'snow',
    'Treasure and Frost',
    'Aim at a chest for 25 gold and 8 seconds of Frost. Icy shots slow enemies by 65% and bosses by 35% for 2 seconds. Each hit refreshes the chill. Attack warnings still run at full speed.',
  ],
  [
    'wind',
    'Dodging',
    'Leave red lanes before impact. Coins mark the openings between spikes and blades. Watch for return strikes. Guard absorbs losses before allies fall.',
  ],
  [
    'target',
    'Boss counters',
    'Dodge a strike aimed at you without protection to turn the aim lines gold. Your next direct boss hit deals 7% extra boss health damage, or 10% in trials. Break a ward or clear a seer’s bat swarm for another counter.',
  ],
  [
    'haste',
    'Star abilities',
    'Collect coins and defeat enemies to charge your star. Tap the full star or press Space. Each hero has a different ability and temporary protection.',
  ],
  [
    'coin',
    'Pack bonus',
    'Clear a regular pack for 5 bonus gold, including any split spores. Raider squads give 1 gold and take 0.75 seconds off both technique cooldowns.',
  ],
  [
    'bag',
    'Character and gear',
    'Each campaign victory drops one item. Tap the reward to compare, or Equip to wear it now. Your bag stores spares. Swapping gear costs no gold. Duplicates convert to gold. Item level is separate from hero level.',
  ],
  [
    'forge',
    'Forge and vendor',
    'Buy permanent starting upgrades at the Forge. The Vendor rotates after campaign wins and defeats. Clearing new stages raises item levels. Refresh early for ' +
      refreshPrice +
      ' gold. Purchases go to the bag.',
  ],
  [
    'star',
    'Campaign stars',
    'Earn one for winning, one for finishing with 10 or more allies and one for losing none. Replays keep your best score.',
  ],
  [
    'shield',
    'Crown Trials',
    'Clear the fourth stage in a world to unlock a rematch. Win in ' +
      trialLimit +
      ' seconds. Three hits shatter your crown even with guard. Class abilities protect it. Earn 100 extra gold for the first win.',
  ],
];

const foes = [
  [
    'redcap',
    'Redcaps',
    'Watch both rails. These raiders leap onto the bridge in ranks, wedges and diagonal lines. Sweep across their landing spots. Clear a raid for 1 gold and 0.75s off both technique cooldowns.',
  ],
  [
    'skimmer',
    'Skimmers',
    'Blue fliers cross the bridge, then hold their lane. Catch them together as they pass the center.',
  ],
  [
    'ironback',
    'Ironbacks',
    'Bronze helmets mark the heavy raiders. They rush the last stretch in a straight line. Break their ranks early or sidestep their charge.',
  ],
  ['imp', 'Imps', 'A spread of small targets. Sweep your aim across the front row.'],
  ['bat', 'Bats', 'Fast fliers. Start on one side and follow the closest bat.'],
  [
    'native',
    'Local creatures',
    'Each world has a different swarm. See Worlds for movement patterns. Tiny puffcap spores give 1 XP.',
  ],
  ['brute', 'Brutes', 'Slow, tough escorts. They can hit you from farther to the side.'],
  ['thief', 'Soul thieves', 'Intercept the purple thief before it slips past and takes three allies.'],
  ['titan', 'Titans', 'Bait the slam. When both edges light up, return to the center.'],
  ['drake', 'Drakes', 'Follow the dragon across the bridge as the flames switch sides.'],
  ['seer', 'Seers', 'Dodge the hex and clear the whole bat pack to earn a countershot.'],
  [
    'sovereign',
    'Guardians',
    'Every world ends in a unique duel. Guardians become more aggressive below 45% health. See Worlds for their tactics.',
  ],
] as const;

function entry(glyph: string, name: string, body: string) {
  return `<article class="lesson">${icon(glyph)}<div><b>${name}</b><p>${body}</p></div></article>`;
}

export function fieldGuide(active: Hero, paused: boolean) {
  const order = [active, ...classes.filter((h) => h !== active)];
  const pages = [
    basics.map(([glyph, name, body]) => entry(glyph, name, body)).join('') +
      [...routes, ...Object.values(detours)].map((c) => entry(c.icon, c.name, c.text)).join('') +
      Object.values(runes)
        .map((c) => entry(c.icon, 'Rune · ' + c.name, c.text))
        .join('') +
      Object.values(legends)
        .map((c) => entry(c.icon, 'Legendary · ' + c.name, c.text))
        .join(''),
    order
      .map((key) => {
        const h = heroes[key];
        return `<article class="guide-hero"><div>${face(key)}<strong>${h.hero} · ${h.name}</strong></div>
      <p>${h.attack} <b>${h.ability}</b> · ${h.spell}</p>
      ${techniques[key].map((t) => entry(t.icon, t.name + ' · ' + t.seconds + 's', t.text)).join('')}
      ${entry('star', awakenings[key].name, 'After the campfire, ' + awakenings[key].text)}
      ${trees[key].map((branch) => `<details><summary style="color:${branch.color}">${branch.name} · ${branch.nodes.map((n) => n.name).join(' / ')}</summary>${branch.nodes.map((n) => entry(n.icon, n.name, n.text)).join('')}</details>`).join('')}</article>`;
      })
      .join(''),
    foes.map(([kind, name, body]) => entry('target', name + ' · ' + xpFor(kind) + ' XP', body)).join('') +
      Object.entries(tactics)
        .map(([role, [name, body]]) =>
          entry('target', name + (['cage', 'web', 'egg', 'anchor'].includes(role) ? '' : ' · 8 XP'), body),
        )
        .join(''),
    heroes[active].realms
      .map((realm, i) => {
        const w = worlds[realm];
        return `<article class="guide-world" style="--realm:${w.tint}"><div style="background-image:linear-gradient(transparent,#031225ed),url('${worldArt[realm]}')">${i + 1} · ${w.name}</div>
      <p><b>${w.enemy}</b> · ${w.field}</p><p><b>${w.rune}</b> · ${w.boon}</p>
      <p><b>Chase</b> · ${chaseTips[realm]}</p><p><b>${w.boss}</b> · ${w.duel}</p></article>`;
      })
      .join(''),
  ];
  return `<div class="guide"><input type="search" id="guide-search" aria-label="Search the Field Guide" placeholder="Search skills, enemies, worlds…" autocomplete="off">
    <nav aria-label="Field Guide sections">${topics.map((name, i) => `<button data-do="guide-${i}" aria-pressed="${i === 0}">${name}</button>`).join('')}</nav>
    <button class="flat guide-go" data-do="${paused ? 'close' : 'tutorial'}">${icon(paused ? 'pause' : 'book')}${paused ? 'Back to pause' : 'First Steps · Play tutorial'}</button>
    ${pages.map((page, i) => `<section ${i ? 'hidden' : ''}><h3 hidden>${topics[i]}</h3>${page}</section>`).join('')}
    <p class="no-entry" hidden>No matches. Try “Frost” or “guard”.</p>
    <button class="flat tree-back" data-do="close">Done</button></div>`;
}

// Filter local text in place so a mobile keyboard keeps focus while typing.
export function filterGuide(root: HTMLElement, index?: number) {
  const search = root.querySelector<HTMLInputElement>('#guide-search')!;
  if (index != null) search.value = '';
  const q = search.value.trim().toLowerCase();
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('.guide nav button'));
  let found = false;
  root.querySelectorAll<HTMLElement>('.guide section').forEach((section, i) => {
    if (index != null) buttons[i].setAttribute('aria-pressed', String(i === index));
    const current = buttons[i].getAttribute('aria-pressed') === 'true';
    let hits = 0;
    section.querySelectorAll<HTMLElement>(':scope > article').forEach((row) => {
      row.hidden = !!q && !row.textContent?.toLowerCase().includes(q);
      if (!row.hidden) hits++;
      row
        .querySelectorAll('details')
        .forEach((detail) => (detail.open = !!q && !!detail.textContent?.toLowerCase().includes(q)));
    });
    section.hidden = q ? hits === 0 : !current;
    section.querySelector('h3')!.hidden = !q;
    if (!section.hidden) found = true;
  });
  root.querySelector<HTMLElement>('.guide-go')!.hidden = !!q || buttons[0].getAttribute('aria-pressed') !== 'true';
  root.querySelector<HTMLElement>('.no-entry')!.hidden = found;
}
