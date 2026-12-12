import { awakenings, echoes, chaseTips, detours, routes, runes, tactics, techniques } from './expedition.ts';
import { furies } from './fury.ts';
import { counters } from './counters.ts';
import { breakouts } from './breakout.ts';
import { rites } from './rites.ts';
import { vows } from './mastery.ts';
import { alternates, legends, refreshPrice } from './gear.ts';
import { classes, heroes, type Hero } from './heroes.ts';
import { signatures } from './signature.ts';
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
    'The first clear of chapter one takes you from a rescue or heist straight to the duel. Chapter two adds the crossing. Detours and Blood Moon open on chapter three or a replay. Choose a route and its first rune on the bridge. At camp, matching runes boost your first spell. Unpaired Stormcaller adds 1.5s to a seal once by crossing both rails, Ricochet can grant guard up to starting guard +3, Fireworks doubles blast damage to seals and poison adds 22% against bosses. Necromancy spends three shades to block a strike every 12s. Tap a sign or steer to choose as its bar runs out. Rescue all three cages or catch the goblin for an early exit. Pick your second rune by the fire, steal idols to risk closing lanes in the vault or catch lanterns to clear enemies and earn guard in the village, then take a detour or continue. Breach a guardian’s first seal during the siege or gauntlet for a shortcut and a Finesse mark. Its pattern changes in the duel. In chapter two, if you repelled the guardian on the bridge, catch the glowing relic in your lane at its last shield. Aim at the boss and tap Throw. Wait for the star to deal 18% instead of 8% and earn Finesse. The third chapter of each world takes you to the clouds. From world two you can earn a direct duel for 80 gold and 200 XP on victory. Winning after a successful mirror shortcut earns 120 XP. In chapter one, catch the golden moth late. In two, repel the opening ambush. In three, fly through both rings. In four, repel the ambush and either open both locks or catch the moth.',
  ],
  [
    'wings',
    'Skywing',
    'In the first and third chapters of each world, line up with the golden egg and tap Hatch. This works even during cooldown. The next gate doubles. Steer your dragon’s breath through foes and fly through both rings for a Finesse mark. Each ring also adds 15 star charge. The dragon returns in the first chapter of each world. Fly through one ring to break the final shield or both to strike back for extra damage and Finesse. Learn to fly above the bridge in chapter one. Later flights also pass through danger.',
  ],
  [
    'haste',
    'Breakouts',
    'In a finale, turn the guardian’s attack against both cages or chests. Knights or vault spirits then stop its opening attack. Against the Duchess or Owl, Trap before red and dodge, Blink during red or parry with Heal in the last instant. Earn 35g at a lock or hit back for an extra 6% in the duel. Against Jack and in chapter two, save your first spell for two locks. Collect the local magic, aim at a cage or strongbox and tap Throw. Throw at ★ for 35 gold. Break both for the raid bonus. In chapter two this also earns a return throw. The optional six-scout wager replaces this encounter with a moth chase. ' +
      breakouts.map(([name, , text]) => name + ' · ' + text).join(' '),
  ],
  [
    'haste',
    'Sky raiders',
    'In chapter three of each world, the raiders take up to six allies with each hook. Stand on gold and cast your second technique as the meter enters the gold band. Blink across from the portal, Trap ahead of the ship or Heal just before impact. Miss once and the crew can still be rescued on the next pass. Take the ship to fill your star and claim six villagers or a 60g vault key. In Cloud Regatta, tap Crew 6 (R) to fill tailwinds 75% faster. Get all three to recover the six and earn 90g. Otherwise you lose them.',
  ],
  [
    'haste',
    'The golden moth',
    'From world two, take a bounty or play the first chapter of the world. Perform the move printed on your second rune in the first 6.7s after camp, or raise three shades with Necromancy. Aim at the golden moth and tap Blink, Trap or Heal. Catch it to open a shortcut with all three cages or the vault key. Wait for ★ for 60 more gold and Finesse. At camp with 18 allies, tap Send 6 for an optional 120g bounty. The scouts ready your second technique when the moth appears. Stand with them. Mages Blink from the mirror lane, Rangers Trap the path ahead, and Paladins follow for half a second then Heal. Miss the moth and lose the six.',
  ],
  [
    'crystal',
    'Last stand and practice',
    'At the last diamond, a party of eight or more can surrender half its allies to continue once. Glass Crown forbids rescue. Lose at the boss to practise the duel with your exact build. Practice has no rewards.',
  ],
  [
    'haste',
    'Diamonds',
    'From world two, two red strikes break one diamond. A red warning follows your hero when a hit is imminent. Slide clear as it turns gold to mend a crack. The first crossing includes a safe practice strike. Guard still protects allies. Dodge, parry or use a protective power to keep your diamonds. A cracked diamond looks like ◈. Broken diamonds look like ◇. Lose them all and the march ends.',
  ],
  [
    'star',
    'Marked loot',
    'Perfect the rift or break all three Blood Moon chains. Each prize grants one item level and 3% power on your drop. Both marks work even at the level cap of 34.',
  ],
  [
    'haste',
    'Reserve and flank',
    'From chapter four, tap Reserve at 32 allies or more (V). Eight allies leave to save the next diamond. Once the boss is exposed, tap Flank to spend them for up to 16% damage instead. Unused reserves rejoin at victory. Rally once per march.',
  ],
  [
    'banner',
    'Legendary powers',
    'Each legendary has two powers. Switch them on the victory screen or in your bag at any time between marches. Your choice stays with the item. A tactical win can awaken the second power first.',
  ],
  [
    'haste',
    'Guardian ambush',
    'In the second and fourth chapters the guardian intercepts you. Break its seal and stop its amber cast with your first technique. In a finale, interrupt first and learn the guardian’s move. Succeed at both for a full star and an echo that can save a missed round in phase three. Beat both rounds unaided for 22% damage and Finesse. Jack has one round. Wait to throw at ★ for 18% damage. Repel both to earn Finesse and a counter for the duel. A missed challenge costs one diamond.',
  ],
  [
    'haste',
    'Interrupts and Ruin',
    'Aim at an amber cast and tap your first technique (Q). Your second technique (E) protects the party. Save Q for Ruin during a duel. A successful interrupt readies a counter.',
  ],
  [
    'crystal',
    'Rune seals',
    'At 68% and 34% boss health, solve a seal challenge. See Worlds for each one. A missed seal or Ruin breaks a diamond, even during immunity. Villagers can save one diamond. The vault key opens a 35g circle during each challenge. Stand on it for 0.8s before breaking the last seal.',
  ],
  [
    'star',
    'Guardian fury',
    'From chapter three, aim at the moving relic at the start of the duel. Tap Break (Q) early to stop the first wave or on gold to reflect them all for 18% boss damage and one Finesse. If time runs out, dodge the full pattern and its reinforcements. ' +
      furies.map(([name, tip]) => name + ' · ' + tip).join(' '),
  ],
  [
    'star',
    'Class counters',
    Object.values(counters)
      .map(([name, detail]) => name + ' · ' + detail)
      .join(' ') + ' Each counter adds 25 star charge. It can hit the boss once for up to 11% health.',
  ],
  [
    'star',
    'Rune strikes',
    'Each boss phase lets you land a hit for up to 12% by using your camp rune while the boss is exposed. Cross rails with Stormcaller, shoot from a rail with Ricochet, stand still for 1.5 seconds with Adder’s Kiss, fire three centre volleys with Fireworks or interrupt Ruin with Necromancy. Check March recap after a win for your total.',
  ],
  [
    'star',
    'Perfect dodges',
    'Leave a red lane in the last 0.44s without protection for 12 star charge and one second off both techniques. After camp a perfect dodge or interrupt also repeats your chosen spell on the next enemies.',
  ],
  [
    'banner',
    'Mastery',
    'Open Campaign and tap a flag beside a won stage. Win with a vow for a crest and 80 bonus gold once per vow and stage. Each hero collects separate crests.',
  ],
  [
    'star',
    'XP and levels',
    'Enemy kills fill the violet bar under your gold. Reinforcement packs grant 1 XP per member. Keep XP even on defeat. XP settles on the result screen. Escaped foes, chests and wards give none. Replaying training gives no XP.',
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
    'Intercepts',
    'From chapter three, tap Block 6 below the ally count (R) when red targets you. You need 12 allies. Six hold the line. Stay there to sacrifice them and block that strike, or dodge before impact to bring them back with 30 star charge and a counter. The first rescue earns Finesse. The order takes 10s to recover.',
  ],
  [
    'power',
    'Gates',
    'Your leader chooses a gate at the crossing. Recruits, power and haste stack for this march. Gold and violet gates also ready your first technique. Hit a foe with it for a shockwave (power) or three spectral archers and a free recast (haste). Each surge adds 2 guard if you have fewer than 10 allies. Extra recruits above 36 turn into 5 gold each. Cross two gates of one type to learn a move for the rest of this march. Pincer (recruits) sends four allies into the opposite lane when you steer wide with at least eight allies. Siege (power) lets your first skill destroy exposed seals or take 13% off the boss. Rush (haste) doubles fire rate and wards you briefly when you cross both rails, once every four seconds.',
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
    'Mirror rift',
    'Take the shortcut after the crossing. Ignore the purple decoy. Aim at the gold mirror and use your first technique. Two successes skip directly to the boss. All three fill your star. To also raise your loot by one level, time at least one of those hits for the last 0.65s, when a star lights. Watch for moving mirrors after the first world. Failure costs a diamond and sends you down the normal road.',
  ],
  [
    'wind',
    'Cloud regatta',
    'Ride the moving strip of wind. Stay inside the rings to build speed and earn a boost. Each boost lights another engine and unleashes your rune spell.',
  ],
  [
    'star',
    'Blood Moon',
    'Toggle Blood Moon at the fire to replace the crossing. Stand on gold as the meteor locks. Dodge away when the circle turns red. Each broken chain gives 10% power. All three grant +1 loot level up to 34. Every miss costs a diamond, even under a shield. Later chains fall faster.',
  ],
  [
    'star',
    'Finesse',
    'Dodge on the gold flash for up to two marks. Earn a mark for interrupting in the last 0.85s or at ★, grabbing a cache, stopping three enemy casts (mirrors count separately), or clearing five foes within 0.85s of a repeat echo without a star. Save all three cages or catch both the beast and goblin for another. Full sets of 3 chains, idols, beacons or boosts also count. Break all three mirrors with at least one ★ hit for another mark.',
  ],
  [
    'wings',
    'Squad missions',
    'During a chase, tap Send 4 or press F with at least eight allies. Win two rounds in three attempts. Mages steer a mirrored squad to gold and tap Link. Rangers track the falcon and tap Snipe. Paladins guard the gold lane and tap Parry in the final second. Success returns the four allies, earns Finesse, shortens the chase and grants 60g and 120 XP on victory. Your drop gets 2% haste and 2% movement. Four flankers fight during your stars for the rest of this run or whenever you wear at least one Starforged piece. With both locks broken it also skips the final siege. Failure costs the squad.',
  ],
  [
    'wings',
    'Companions',
    'The full road offers two familiars for the rest of your march. Steer left for a Phoenix. Every interrupt burns the pack and removes 5% of the boss’s health. Steer right for a Moonhart. Your second technique freezes the boss and its timers for two seconds. Incoming strikes shatter on thaw, readying a counter.',
  ],
  [
    'star',
    'Campaign stars',
    'A perfect dodge or late interrupt mends a crack. With no crack left, a late interrupt or late throw can restore a lost diamond once per march, except on Glass Crown. Your results show where you lost each diamond. Win a star for victory. Earn a second with 10 or more allies or by using two gate surges. For the third, complete your chapter goal and reach the Finesse target in Pause. In your first world fly through both rings, break both locks, ride all three tailwinds and finish the finale with every diamond. Your first three-star finish crowns the drop with 3% extra haste and 3 extra starting charge. Replays keep your best score. Collect all 12 in a world for golden wings on its replays and trials.',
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
      vows.map((v) => entry(v.icon, v.name, v.text)).join('') +
      Object.values(echoes)
        .map((e) => entry('star', e.name, e.text))
        .join('') +
      Object.values(runes)
        .map((c) => entry(c.icon, 'Rune · ' + c.name, c.text))
        .join('') +
      [...Object.values(legends), ...Object.values(alternates)]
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
      <p><b>Chase</b> · ${chaseTips[realm]}</p><p><b>${w.boss}</b> · ${w.duel}</p><p><b>${signatures[realm][0]}</b> · ${signatures[realm][1]}</p><p><b>${rites[realm].name}</b> · ${rites[realm].text}</p></article>`;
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
