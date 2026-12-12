import { options, type Preferences } from './guidance.ts';
import { orders } from './company.ts';
import type { Battle } from './battle.ts';
import { echoes, runes, techniques, type Echo, type Prompt, type Choice } from './expedition.ts';
import { icon } from './icons.ts';
import { worldArt } from './worldArt.ts';
import type { Hero } from './heroes.ts';

const moves: Record<Echo, string> = {
  storm: 'Cross lanes to chain lightning.',
  bounce: 'Fire from an edge to stun a row.',
  venom: 'Stand still to spread poison.',
  blast: 'Fire from center for meteors.',
  souls: 'Every third kill raises a ghost.',
};

function card(b: Battle, choice: Choice, index: number, kind: Prompt['kind'], prefs: Preferences) {
  let { name, text } = choice;
  if (kind === 'camp') text = moves[choice.rune as Echo];
  if (kind === 'detour') {
    if (index === 1) {
      name = 'Main road';
      text =
        prefs.orders && b.party >= 8
          ? 'Choose a companion. Tap Send 4 later for ' + orders[b.hero].name + '.'
          : 'Choose a companion for the duel.';
    } else if (index === 2) {
      name = 'Mirror rift';
      text = 'Hit two gold mirrors for a shortcut. Risk one diamond.';
    } else if (index === 3) {
      name = 'Duel now';
      text =
        b.mastery?.index === 2 && b.mastery.caught < 3
          ? 'End Star catcher early. No companion.'
          : 'Skip the companion. Win +80g and +200 XP.';
    } else text = text.replace(' Then choose a companion.', '');
  }
  return `<button class="trail-card" data-do="${kind === 'fork' ? 'road' : 'pick'}-${index}" ${choice.disabled ? 'disabled' : ''}>
 <i>${icon(choice.icon)}</i><span><b>${name}</b><small>${text}</small></span><strong aria-hidden="true">›</strong></button>`;
}

// A small campsite cut from three silhouettes, layered over the current kingdom.
function firelight() {
  return `<svg class="hearth" viewBox="0 0 340 92" aria-hidden="true">
  <defs><radialGradient id="firelight"><stop stop-color="#ffad36"/><stop offset="1" stop-color="#f3621c" stop-opacity="0"/></radialGradient></defs>
  <path fill="#1a1011" d="M0 41L51 50L98 69L170 75L244 63L340 39V92H0Z"/>
  <g fill="#130e15">${[8, 23, 53, 297, 315, 334].map((x, i) => `<path transform="translate(${x} ${[5, 22, 32, 26, 12, 0][i]})" d="M0 0L-10 24H-6L-17 42H-10L-23 60H23L10 42H17L6 24H10Z"/>`).join('')}</g>
  <ellipse fill="url(#firelight)" cx="170" cy="68" rx="114" ry="62"/>
  <path fill="#52211a" stroke="#ff9245" d="M68 71L103 31L140 77ZM277 71L238 39L208 76Z"/>
  <path fill="#ffb048" d="M86 72L103 42L116 74ZM224 74L238 47L252 72Z"/>
  <path fill="#442019" d="M144 75L195 68L198 75L145 82ZM144 68L196 75L195 82L142 75Z"/>
  <g class="flamelight"><path fill="#ff5f16" d="M170 74Q142 69 156 38Q158 53 164 50Q157 34 174 17Q171 32 182 45L187 36Q199 71 170 74"/>
  <path fill="#ffe77a" d="M169 73Q154 68 163 53L167 58L174 38Q173 51 179 56Q186 71 169 73"/></g>
  <g fill="#ffdf6f"><circle cx="154" cy="31" r="2"/><circle cx="188" cy="17" r="1.6"/><circle cx="165" cy="11" r="1"/></g>
  </svg>`;
}

export function routeCards(b: Battle, prompt: Prompt, prefs: Preferences) {
  const j = b.journey!,
    camp = prompt.kind === 'camp',
    moon = j.moon.active,
    bounty = j.moth.bounty === 'ready';
  const first = [...j.runes][0];
  const more = camp && !j.prologue;
  return `${camp ? `<div class="trail-view" style="background-image:linear-gradient(transparent,#2616165c),url('${worldArt[b.realm]}')">${firelight()}</div>` : ''}
 <p class="trail-caption">${camp ? 'Pick a power for this march.' : prompt.kind === 'fork' ? 'Choose your path' : 'Choose your route'}</p>
 <div class="trail-choices">${prompt.options.map((c, i) => card(b, c, i, prompt.kind, prefs)).join('')}</div>
 ${
   more
     ? `<details class="fold wagers" ${moon || bounty ? 'open' : ''}>
 <summary>Optional challenges</summary>
 ${j.moth.offer(b) ? `<button class="moon-choice bounty" data-do="bounty" aria-pressed="${bounty}"><b>Moth hunt ${bounty ? '✓' : ''}</b>Risk 6 allies for 120g. ${j.moth.order(b)}.</button>` : ''}
 <button class="moon-choice" data-do="eclipse" aria-pressed="${moon}"><b>Blood Moon ${moon ? '✓' : ''}</b>Dodge three meteors for better loot. Each miss costs one diamond.</button>
 </details>`
     : ''
 }
 ${
   camp
     ? `<details class="fold"><summary>Rune details</summary>
 <p><b>Active · ${runes[first].name}</b> ${runes[first].text}</p>
 ${prompt.options.map((c, i) => `<p><b>${c.name}${i ? '' : ' · Paired'}</b> ${c.text} ${echoes[c.rune as Echo].text}</p>`).join('')}
 <p>A paired rune strengthens your first spell.</p>
 </details>`
     : prompt.kind === 'detour'
       ? '<details class="fold"><summary>Mirror rewards</summary><p>Win for 120 XP. Hit all three, one on gold, for a higher item level and 3% more power.</p></details>'
       : ''
 }
 ${more ? `<details class="fold"><summary>Detours &amp; orders</summary>${options(prefs)}</details>` : ''}
 ${prompt.kind === 'fork' ? '' : '<button class="camp-pause" data-do="rest" aria-label="Pause">' + icon('pause') + '</button>'}`;
}

export function runeList(b: Battle) {
  return Array.from(b.journey?.runes ?? [], (key) => runes[key].name).join(' · ');
}

function hotbar(hero: Hero) {
  return techniques[hero]
    .map(
      (
        action,
        i,
      ) => `<button class="tech" data-do="tech-${i}" aria-label="${action.name}" title="${action.name} · ${action.text}">
      <i>${icon(action.icon)}<b></b></i><small>${action.short}</small></button>`,
    )
    .join('');
}
export function techniqueList(hero: Hero) {
  return techniques[hero]
    .map(
      (action, i) =>
        `<div class="tech-note">${icon(action.icon)}<span><b>${action.name} · ${i ? 'E' : 'Q'} · ${action.seconds}s</b> ${action.text}</span></div>`,
    )
    .join('');
}

function drawActions(b: Battle, buttons: NodeListOf<HTMLButtonElement>) {
  const journey = b.journey;
  const mirror = journey?.segment === 'rift' ? journey.rift : undefined;
  const egg = journey?.sky.ready(b);
  const channel = mirror
    ? mirror.gold && mirror.aim(b)
    : b.units.some((u) => (u.channel || (u.boss && journey?.channel)) && !u.hidden && b.inLane(u));
  buttons.forEach((button, i) => {
    const order = journey?.company.fighting && journey.company.button(b) === i ? journey.company : undefined;
    const reverse = !i && journey?.reversal.active ? journey.reversal : undefined;
    const volley = !i && journey?.fury.active && !journey.fury.escort ? journey.fury : undefined;
    const hatch = !i && journey?.sky.egg;
    const special = journey?.signature.active ? journey.signature : undefined;
    const reply = i === 1 && special?.opportunity(b);
    const move = !i && special?.verb;
    const cool = special || hatch || order || reverse || volley ? 0 : b.art.cool[i];
    const breakout = !i && journey?.breakout.carrying ? journey.breakout : undefined;
    const label =
      i && special?.bait && !special.opening && b.hero === 'paladin'
        ? 'Parry'
        : move
          ? move
          : hatch
            ? 'Hatch'
            : volley
              ? 'Break'
              : reverse || breakout
                ? 'Throw'
                : order
                  ? orders[b.hero].verb
                  : techniques[b.hero][i].short;
    const caption = button.querySelector('small')!;
    if (caption.textContent !== label) {
      caption.textContent = label;
      const glyph = move
        ? move === 'Brace'
          ? 'shield'
          : move === 'Douse'
            ? 'snow'
            : 'sun'
        : hatch
          ? 'wings'
          : reverse || breakout
            ? 'orbit'
            : order
              ? { mage: 'orbit', ranger: 'target', paladin: 'forge' }[b.hero]
              : techniques[b.hero][i].icon;
      button.querySelector('i svg')!.outerHTML = icon(glyph);
      button.setAttribute(
        'aria-label',
        label === 'Parry' || move || hatch || order || reverse || breakout || volley
          ? label
          : techniques[b.hero][i].name,
      );
      button.title =
        label === 'Parry'
          ? 'Parry just before impact to turn the attack.'
          : move
            ? move
            : hatch
              ? 'Line up with the egg to hatch Skywing.'
              : volley
                ? 'Break the first wave now or wait for the star to reflect every wave.'
                : breakout
                  ? 'Aim at the lock and throw.'
                  : reverse
                    ? 'Catch the relic, then aim at the boss and throw.'
                    : order
                      ? orders[b.hero].detail
                      : techniques[b.hero][i].text;
    }
    const locked =
      (!!journey?.fury.escort && journey.fury.active) ||
      !!(special && !move && !reply) ||
      journey?.riding ||
      journey?.lesson.active ||
      (b.tutorial && b.lesson !== 6 + i);
    const value = locked ? '–' : cool ? String(Math.ceil(cool)) : '';
    button.disabled =
      !!(special && !reply && !special.canAct(b)) ||
      !!(hatch && !egg) ||
      !!(volley && !volley.aimed(b)) ||
      !!(reverse && (!reverse.held || !b.inLane(reverse.target(b)) || reverse.flight)) ||
      !!(breakout && !breakout.aimed(b)) ||
      !!order?.waiting ||
      locked ||
      !!cool ||
      !!(mirror && !i && !mirror.ready);
    const ring = button.querySelector('b')!;
    if (ring.textContent !== value) ring.textContent = value;
    const freeze =
      i === 1 &&
      journey?.bond.ready &&
      !journey.reversal.active &&
      !journey.fury.active &&
      !journey.sky.dueling &&
      b.boss &&
      !cool &&
      (journey.sealed || journey.channel || b.strikes.length);
    const catching = i === 1 && journey?.moth.time && journey.moth.aimed(b);
    const capture = i === 1 && journey?.pirates.ready(b);
    const combo = i === (b.hero === 'ranger' ? 0 : 1) && journey?.counter.ready(b);
    const parry = i === 1 && b.art.canParry(b) && !order;
    const charged =
      !special && !hatch && !volley && !breakout && !reverse && !order && i === 0 && !mirror && b.art.charges[0];
    button.classList.toggle(
      'lit',
      !button.disabled &&
        (reply || move
          ? true
          : volley
            ? volley.gold
            : breakout || reverse || order
              ? !!breakout || !!reverse || order!.ready(b)
              : b.tutorial || combo || capture || !!catching || parry || (!i && (!!channel || !!egg))),
    );
    const timing =
      (volley?.gold && volley.aimed(b)) ||
      (reverse?.late && reverse.held && b.inLane(reverse.target(b))) ||
      (breakout?.late && breakout.aimed(b)) ||
      (!i && mirror?.gold && mirror.aim(b) && mirror.shining(journey!)) ||
      (order?.ready(b) && b.hero === 'paladin');
    button.classList.toggle('winter', !!reply || !!timing || !!freeze || !!combo);
    button.classList.toggle('surge', !!charged);
    button.style.setProperty('--turn', 360 * (1 - cool / techniques[b.hero][i].seconds) + 'deg');
  });
}

export function expeditionHUD(
  initial: Battle,
  bar: HTMLElement,
  titleBar: HTMLElement,
  bossName: HTMLElement,
  omen: HTMLElement,
) {
  bar.hidden = initial.trial;
  bar.innerHTML = initial.trial ? '' : hotbar(initial.hero);
  const buttons = bar.querySelectorAll('button');
  const labelText = omen.querySelector('b')!;
  const fill = omen.querySelector('i')!;
  const pacts = document.getElementById('pacts')!;
  pacts.hidden = true;
  const fork = document.getElementById('quick-fork')!;
  fork.hidden = true;
  const firstRune = {
    ice: 'Chill every hit',
    flame: 'Fire every 4th volley',
    pierce: 'Pierce two more foes',
    split: 'Two extra shots',
  };
  if (initial.journey)
    fork.innerHTML = initial.journey.roads
      .map(
        (c, i) => `<button data-do="road-${i}"><b>${i ? 'Gold →' : '← Allies'}</b>${firstRune[c.rune]}</button>`,
      )
      .join('');
  const gems = document.getElementById('diamonds')!;
  gems.hidden = !initial.journey;
  let lastDiamonds = '';
  const action = techniques[initial.hero][0].short;

  return (b: Battle) => {
    drawActions(b, buttons);
    const j = b.journey;
    if (j) {
      fork.hidden = !j.liveFork;
      if (j.liveFork) {
        fork.classList.toggle('left', b.x < 0);
        fork.style.setProperty('--span', 100 * j.forkProgress + '%');
      }
      const pact = j.bond.approach(j);
      pacts.hidden = !pact;
      if (pact) {
        pacts.classList.toggle('left', b.x < 0);
        pacts.style.setProperty('--span', 100 * pact + '%');
      }
      if (lastDiamonds !== j.diamonds) {
        const hurt = !!lastDiamonds;
        lastDiamonds = j.diamonds;
        gems.classList.toggle('last', j.limit - j.mistakes === 1);
        gems.setAttribute(
          'aria-label',
          j.limit - j.mistakes + ' of ' + j.limit + ' diamonds' + (j.cracked ? ', one cracked' : ''),
        );
        gems.innerHTML = [...lastDiamonds]
          .map((d) => '<i class="' + (d === '◆' ? 'whole' : d === '◈' ? 'cracked' : 'empty') + '"></i>')
          .join('');
        if (hurt) gems.animate([{ filter: 'brightness(3)' }, { filter: 'brightness(1)' }], 440);
      }
      const title = j.liveFork
        ? 'Choose a side'
        : pact
          ? 'Pick a companion'
          : j.ambushed
            ? b.chapter.boss
            : j.company.deployed
              ? orders[b.hero].name
              : j.segment === 'road' || j.segment === 'boss'
                ? b.stage + 1 + ' · ' + b.chapter.name
                : j.title;
      if (titleBar.textContent !== title) titleBar.textContent = title;
    }

    const rift = j?.segment === 'rift' ? j.rift : undefined;
    const frozen = j?.bond.freeze ?? 0;
    const sky = j?.sky;
    const fury = j?.fury.active ? j.fury : undefined;
    const ship = j?.pirates.active ? j.pirates : undefined;
    omen.classList.toggle('compact', !!(j?.crossing.drop || (j?.breakout.active && !j.special)));
    omen.classList.toggle('flying', !!(sky?.egg || sky?.flying));
    omen.classList.toggle('frozen', !!frozen);
    omen.hidden =
      !j ||
      j.liveFork ||
      !!j.bond.approach(j) ||
      j.lesson.active ||
      !(
        ship ||
        j.breakout.active ||
        (j.moth.available(j) && (j.moth.time || j.moth.away)) ||
        j.channel ||
        j.ambush.casting ||
        j.sealed ||
        j.target ||
        rift ||
        j.eclipse ||
        j.company.fighting ||
        frozen ||
        sky?.flying ||
        sky?.egg
      );
    const offset = ship ? ship.window(b)[0] / ship.duration : 0;
    omen.style.setProperty('--offset', 100 * offset + '%');
    const move = j?.signature.active ? j.signature : undefined;
    const zone = move
      ? move.realm === 1
        ? move.span / move.duration
        : 0
      : fury
        ? fury.window / fury.duration
        : ship
          ? ship.window(b)[1] / ship.duration - offset
          : j?.breakout.active
            ? 1.25 / j.breakout.duration
            : j?.reversal.left
              ? 1.15 / j.reversal.duration
              : j?.moth.time
                ? 1.35 / j.moth.span
                : rift?.gold
                  ? rift.zone
                  : j?.channel
                    ? 0.85 / j.castWindow
                    : j?.ambush.casting
                      ? 0.85 / (j.castWindow + 0.6)
                      : 0;
    omen.classList.toggle('timing', !!zone);
    if (zone) omen.style.setProperty('--perfect', 100 * zone + '%');
    omen.classList.toggle('decoy', !!rift && !rift.gold);
    omen.classList.toggle(
      'shining',
      !!move?.canAct(b) ||
        !!fury?.gold ||
        !!ship?.ready(b) ||
        !!(j?.breakout.active && j.breakout.late) ||
        !!j?.reversal.late ||
        !!j?.moth.late ||
        !!sky?.ready(b) ||
        !!(j?.ambush.casting && j.ambush.left <= 0.85) ||
        !!(j && (rift?.shining(j) || (j.channel && j.channel <= 0.85))),
    );
    if (move) {
      labelText.textContent = move.hint(b);
      fill.style.width = 100 * (move.remaining / move.duration) + '%';
    } else if (fury) {
      labelText.textContent = fury.escort
        ? 'Allies block the attack'
        : fury.returnTime
          ? 'Reflected'
          : !fury.aimed(b)
            ? 'Line up with the relic'
            : fury.gold
              ? 'Tap Break now'
              : 'Tap Break on gold';
      fill.style.width = (fury.escort ? (100 * fury.returnTime) / 1.68 : (100 * fury.left) / fury.duration) + '%';
    } else if (ship) {
      labelText.textContent = ship.hint(b);
      fill.style.width = (100 * ship.left) / ship.duration + '%';
    } else if (j?.breakout.active) {
      labelText.textContent = j.breakout.hint(b);
      fill.style.width = (100 * j.breakout.left) / j.breakout.duration + '%';
    } else if (j?.reversal.active) {
      const r = j.reversal;
      labelText.textContent = r.flight
        ? 'Returning relic'
        : !r.held
          ? r.hint(b)
          : !b.inLane(r.target(b))
            ? 'Aim at the boss'
            : r.late
              ? 'Tap Throw now'
              : 'Tap Throw on gold';
      fill.style.width = (100 * j.reversal.left) / j.reversal.duration + '%';
    } else if (j?.moth.available(j) && (j.moth.time || j.moth.away)) {
      labelText.textContent = j.moth.away
        ? j.moth.hint(b)
        : b.art.cool[1] > 0
          ? techniques[b.hero][1].short + ' recharging'
          : j.moth.aimed(b)
            ? 'Tap ' + techniques[b.hero][1].short + ' to catch it'
            : 'Follow the golden moth';
      fill.style.width = (j.moth.time ? (100 * j.moth.time) / j.moth.span : 100 * (1 - j.elapsed / 6.7)) + '%';
    } else if (j?.ambush.casting || j?.channel) {
      const target = j.ambush.casting ? j.ambush.actor! : b.boss!;
      const left = j.ambush.casting ? j.ambush.left : j.channel;
      labelText.textContent = b.inLane(target) ? 'Tap ' + action + ' to interrupt' : 'Aim at the caster';
      fill.style.width = (100 * left) / (j.castWindow + (j.ambush.casting ? 0.6 : 0)) + '%';
    } else if (sky?.egg || sky?.flying) {
      labelText.textContent = sky.egg
        ? sky.ready(b)
          ? 'Tap Hatch to fly'
          : 'Line up with the egg'
        : 'Fly through rings · ' + (sky.dueling ? sky.breaks : sky.rings) + '/2';
      fill.style.width = 100 * sky.fraction + '%';
    } else if (j?.company.fighting) {
      const team = j.company;
      labelText.textContent =
        (team.waiting ? 'Regroup' : team.ready(b) ? orders[b.hero].verb + ' now!' : orders[b.hero].hint) +
        ' · ' +
        team.hits +
        '/2';
      fill.style.width = (team.waiting ? 0 : 100 * team.fraction) + '%';
    } else if (frozen && j) {
      labelText.textContent =
        '❄ Frozen · ' + frozen.toFixed(1) + 's' + (j.sealed ? ' · ' + j.rite.hint : j.channel ? ' · Ruin' : '');
      fill.style.width = 50 * frozen + '%';
    } else if (j?.eclipse) {
      labelText.textContent = j.moon.label + ' · ' + j.moon.cleared + '/3';
      fill.style.width = 100 * Math.max(0, j.moon.left / j.moon.duration) + '%';
    } else if (rift && j) {
      labelText.textContent = !rift.ready
        ? 'Mirrors · ' + rift.score + '/3'
        : !rift.gold
          ? 'Wait for gold'
          : rift.aim(b)
            ? 'Tap ' + action + ' to break it'
            : 'Aim at the gold mirror';
      fill.style.width = (rift.gold ? rift.fraction(j) * 100 : 0) + '%';
    } else if (j && !omen.hidden) {
      const target = j.target;
      labelText.textContent = target ? 'Defeat the Broodmother' : j.rite.hint;
      fill.style.width =
        Math.min(100, Math.max(0, 100 * (target ? target.hp / target.max : j.sealsLeft / j.sealWindow))) + '%';
    }
    // Ordinary goals share the same strip as timed actions. No banners
    // over the enemies, no secondary stack while an action needs attention.
    if (j && omen.hidden && !j.liveFork && !j.bond.approach(j) && !j.lesson.active && !j.shortcut) {
      const tip = b.mastery?.star
        ? b.mastery.label(b)
        : j.sailing && j.crossing.collected < 3
          ? 'Ride the wind · ' + j.crossing.collected + '/3'
          : j.crossing.drop
            ? j.crossing.hint(b.x)
            : j.segment === 'village' && !j.breakout.done && j.elapsed < 3
              ? 'Shoot cages to free allies'
              : j.segment === 'vault' && !j.breakout.done && j.elapsed < 3
                ? 'Aim at the goblin'
                : '';
      if (tip) {
        labelText.textContent = tip;
        fill.style.width = '0%';
        omen.hidden = false;
      }
    }
    if (b.boss && j) {
      const name = b.chapter.boss + ' · ' + ['I', 'II', 'III'][j.phase - 1];
      if (bossName.textContent !== name) bossName.textContent = name;
    }
  };
}
