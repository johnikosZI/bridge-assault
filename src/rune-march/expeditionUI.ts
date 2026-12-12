import { furies } from './fury.ts';
import { orders } from './company.ts';
import type { Battle } from './battle.ts';
import {
  awakenings,
  finishingMoves,
  echoes,
  runes,
  techniques,
  type Echo,
  type Prompt,
  type Choice,
} from './expedition.ts';
import { icon } from './icons.ts';
import { worldArt } from './worldArt.ts';
import { worlds } from './worlds.ts';
import type { Hero } from './heroes.ts';

const moves: Record<Echo, string> = {
  storm: 'Cross both rails to chain lightning.',
  bounce: 'Fire from a rail to stun a row.',
  venom: 'Stand still for 1.5s to spread poison.',
  blast: 'Shoot 3 volleys at centre to rain meteors.',
  souls: 'Every third kill raises a shade. Aim to direct it.',
};
function card(b: Battle, choice: Choice, index: number, kind: Prompt['kind'], pairing?: string) {
  const alternate: Record<Echo, string> = {
    storm: 'Cross to buy 1.5s on ' + b.journey!.rite.spec.name + '.',
    venom: 'Poison a boss for extra damage.',
    blast: 'Double blast damage to seals.',
    bounce: 'Stuns also restore 1 guard.',
    souls: 'Three shades block a red strike.',
  };
  if (kind === 'detour' && index === 1) {
    choice = {
      ...choice,
      name: 'Companion · ' + orders[b.hero].name,
      text:
        b.party < 8
          ? 'Take the long path. Squad missions need 8 allies.'
          : b.journey!.finale && b.journey!.breakout.cleared
            ? 'Send 4. Win 2 of 3 to skip the siege and summon flankers with your stars.'
            : 'Send 4 allies. Win 2 of 3 for Starforged gear. Your stars summon four flankers.',
    };
  }
  if (kind === 'detour' && index === 3 && b.mastery?.index === 2 && b.mastery.caught < 3)
    choice = { ...choice, text: 'Ends Star catcher early. No companion.' };

  const reward = kind === 'fork' && choice.rune ? runes[choice.rune] : undefined;
  const echo = kind === 'camp' ? echoes[choice.rune as Echo] : undefined;
  return `<button class="trail-card" data-do="${kind === 'fork' ? 'road' : 'pick'}-${index}" ${choice.disabled ? 'disabled' : ''}>
    <i>${icon(choice.icon)}</i>
    <span><b>${choice.name}</b><small>${echo ? moves[choice.rune as Echo] : choice.text}</small>
    ${echo ? '<em>' + (index === 0 ? pairing : alternate[choice.rune as Echo]) + '</em>' : ''}
    ${reward ? `<em>${icon(reward.icon)} ${reward.name}</em><small>${reward.text}</small>` : ''}
    </span>
    <strong aria-hidden="true">›</strong></button>`;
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

export function routeCards(b: Battle, prompt: Prompt) {
  const j = b.journey!;
  const moon = j.moon.active;
  const bounty = j.moth.bounty === 'ready';
  const risks = Number(bounty) + Number(moon);
  const move = j.pirates.planned(j)
    ? 'Raiders take allies · Save ' + techniques[b.hero][1].short + ' for ★'
    : j.breakout.planned(j)
      ? j.special
        ? (j.route === 'village' ? 'Free the knights' : 'Break the vault') + ' · ' + j.signature.name
        : j.breakout.spec[1] + ' · Save ' + techniques[b.hero][0].short + ' to throw'
      : j.stage >= 4
        ? 'Use your rune move to call the golden moth'
        : 'Choose a second rune';
  const camp = prompt.kind === 'camp';
  const rune = runeList(b);
  const first = b.journey?.runes.values().next().value;
  const pairing = first
    ? (
        {
          ice: 'Hoarfrost doubles lightning damage and range.',
          flame: 'Emberheart ignites poison clouds.',
          pierce: 'Each pierced foe adds a bounce.',
          split: 'Both extra shots explode every 4th volley.',
        } as Partial<Record<string, string>>
      )[first]
    : '';
  return `<div class="trail-view" style="background-image:linear-gradient(#250f0a00,#2a100979),url('${worldArt[b.realm]}')">
    ${camp ? firelight() : ''}<span>${camp ? 'Equipped · ' + rune : worlds[b.realm].name + ' · ' + b.chapter.name}</span></div>
    <p class="trail-caption">${camp ? move : prompt.caption}</p>
    <div class="trail-choices">${prompt.options.map((c, i) => card(b, c, i, prompt.kind, pairing)).join('')}</div>
    ${camp && !j.prologue ? `<details class="rune-notes wagers" ${risks ? 'open' : ''}><summary>Optional wagers · ${risks ? risks + ' active' : j.moth.offer(b) ? '120g or better loot' : 'Better loot'}</summary>` : ''}
    ${camp && j.moth.offer(b) ? `<button class="moon-choice bounty" data-do="bounty" aria-pressed="${j.moth.bounty === 'ready'}"><b>✦ ${j.moth.bounty === 'ready' ? 'Send 6 ✓' : 'Send 6'}</b>${j.stage % 4 ? 'Take the moth route. ' : ''}Risk six allies for 120g. ${j.moth.order(b)} to catch the moth.</button>` : ''}
    ${
      camp && !j.prologue
        ? `<button class="moon-choice" data-do="eclipse" aria-pressed="${moon}">
    <b>☾ Blood Moon · ${moon ? 'On' : 'Off'}</b>Bait all 3 for +1 loot level and +3% power. Risk 1 ◆ per miss.</button>`
        : ''
    }
    ${
      camp
        ? `${!j.prologue ? '</details>' : ''}<details class="rune-notes"><summary>Rune details &amp; star power</summary>
    ${j.pirates.planned(j) ? '<p>Catch the ship to recover your allies. Tap Crew 6 to boost your tailwinds. Get all three for the crew and 90g.</p>' : ''}
    ${j.breakout.planned(j) ? (j.special ? '<p>Turn the guardian’s move against both locks. The rescued knights or vault spirits cancel its opening attack.</p>' : '<p>' + j.breakout.spec[2] + ' Aim at the lock and tap Throw. Both locks earn a return throw in the duel. ★ throws also earn 35g.</p>') : ''}
    ${b.stage >= 2 ? '<p>When red targets you, tap Block 6 (R). Dodge to return all six allies with 30 star charge. Hold still to lose them and block the attack.</p>' : ''}
    <p><b>${awakenings[b.hero].name}</b> ${awakenings[b.hero].text}</p>
    ${prompt.options.map((c, i) => `<p><b>${c.name} · ${echoes[c.rune as Echo].name}</b> ${!i && pairing ? pairing : c.text} ${echoes[c.rune as Echo].text}</p>`).join('')}
    ${j.stage >= 4 ? '<p>Use your rune’s move to reveal the golden moth. Catch it with ' + techniques[b.hero][1].short + ' to free the village or take the vault key. Wait for ★ to earn 60g and Finesse.</p>' : ''}
    <p>Use the rune’s move on an exposed boss for a 12% hit once per phase. Necromancy uses a Ruin interrupt.</p>
    <p>A matching rune enhances your first spell. An unpaired rune grants the gold effect on its card. Three shades can block a strike once every 12s. A rail crossing adds time once per seal.</p><p>Activate the move every 6s. Interrupts and perfect dodges trigger an extra cast.</p></details>`
        : prompt.kind === 'detour'
          ? '<details class="rune-notes"><summary>Mirror rift rules &amp; rewards</summary><p>Skip the companion. Aim at gold and tap your first technique. Ignore purple. Two hits open the shortcut. Three hits including a late ★ add 1 loot level and 3% power to the drop.</p></details>'
          : ''
    }
    <div class="trail-bottom"><span>${prompt.kind === 'fork' ? '✦ ' + b.party + ' allies' : (j.goal.met ? '✓ ' : '○ ') + j.goal.name + ' · ' + (b.feats >= j.required ? '✓ ' : '○ ') + 'Finesse ' + Math.min(b.feats, j.required) + '/' + j.required}</span>
    ${prompt.kind === 'fork' ? '' : `<button data-do="rest">${icon('pause')} Pause</button>`}</div>`;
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
    const tag = reply
      ? b.hero === 'paladin'
        ? 'Parry'
        : b.hero === 'ranger'
          ? 'Snare'
          : 'Blink!'
      : special
        ? ''
        : journey?.sky.egg
          ? ''
          : timing
            ? '★ Now'
            : volley
              ? ''
              : combo
                ? { mage: 'Echo', ranger: 'Shatter', paladin: 'Parry' }[b.hero]
                : capture
                  ? 'Now'
                  : order
                    ? ''
                    : breakout
                      ? breakout.late
                        ? '★'
                        : 'Throw'
                      : reverse
                        ? reverse.late
                          ? '★'
                          : ''
                        : !i && journey?.gates.siege && b.boss && !cool
                          ? 'Siege'
                          : catching
                            ? 'Catch'
                            : parry
                              ? 'Parry'
                              : freeze
                                ? 'Freeze'
                                : charged === 'power'
                                  ? 'Blast'
                                  : charged === 'haste'
                                    ? 'Haste'
                                    : '';
    if (button.dataset.tag !== tag) button.dataset.tag = tag;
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
  const objective = document.getElementById('objective')!;
  const runeTag = document.getElementById('rune-tag')!;
  runeTag.hidden = true;
  objective.hidden = true;
  const send = document.getElementById('send')!;
  send.hidden = true;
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
  let lastFeat = -1,
    lastDiamonds = '';
  const finesse = document.getElementById('finesse')!;
  finesse.hidden = true;
  let lastText = '';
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
      send.hidden = !j.company.available(j, b);
      if (!send.hidden) send.style.setProperty('--span', (100 * (14 - j.elapsed)) / 9 + '%');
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
      if (b.feats !== lastFeat || (finesse.hidden && j.route)) {
        lastFeat = b.feats;
        finesse.hidden = !j.route;
        finesse.textContent =
          (lastFeat >= j.required ? '★ ' : '') + 'Finesse ' + Math.min(lastFeat, j.required) + '/' + j.required;
      }
      if (j.echo) {
        const cd = Math.ceil(b.art.readyIn(b.time));
        const stamp =
          j.echo === 'souls'
            ? b.art.spirits.length + '/5'
            : cd
              ? cd + 's'
              : j.echo === 'venom'
                ? Math.floor(b.art.planted * 100) + '%'
                : j.echo === 'blast'
                  ? b.art.central + '/3'
                  : j.echo === 'bounce'
                    ? 'Rails'
                    : b.art.rail > 0
                      ? '←'
                      : b.art.rail < 0
                        ? '→'
                        : '↔';
        const info = runes[j.echo].name + ' · ' + stamp;
        runeTag.hidden = j.segment === 'rift' || j.eclipse || !!b.boss || !!j.target || !!pact;
        if (runeTag.textContent !== info) {
          runeTag.textContent = info;
          runeTag.style.color = cd ? '#c5b5ae' : '#' + echoes[j.echo].color.toString(16).padStart(6, '0');
        }
      }
      const title = j.ambushed
        ? b.chapter.boss
        : j.company.deployed
          ? orders[b.hero].name
          : j.previewing
            ? j.rite.spec.name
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
    omen.classList.toggle('flying', !!(sky?.egg || sky?.flying));
    omen.classList.toggle('frozen', !!frozen);
    omen.hidden =
      !j ||
      !(
        ship ||
        j.breakout.active ||
        j.moth.available(j) ||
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
        ? j?.route === 'village'
          ? 'Knights attack!'
          : 'Vault spirits attack!'
        : fury.returnTime
          ? 'Reflected!'
          : fury.gold
            ? fury.aimed(b)
              ? '★ Break now · Reflect all!'
              : 'Aim at relic + Break'
            : fury.aimed(b)
              ? 'Break one · ★ reflects all'
              : 'Track relic · ★ reflects all';
      fill.style.width = (fury.escort ? (100 * fury.returnTime) / 1.68 : (100 * fury.left) / fury.duration) + '%';
    } else if (ship) {
      labelText.textContent = ship.hint(b);
      fill.style.width = (100 * ship.left) / ship.duration + '%';
    } else if (j?.breakout.active) {
      labelText.textContent = j.breakout.hint(b);
      fill.style.width = (100 * j.breakout.left) / j.breakout.duration + '%';
    } else if (j?.reversal.active) {
      labelText.textContent =
        j.reversal.held && !j.reversal.flight
          ? j.reversal.opening
            ? j.reversal.late
              ? '★ Throw now · Full star'
              : 'Throw now or ★ for full star'
            : j.reversal.late
              ? '★ Throw now · 18%'
              : 'Throw for 8% · Wait for ★ 18%'
          : j.reversal.hint(b);
      fill.style.width = (100 * j.reversal.left) / j.reversal.duration + '%';
    } else if (j?.moth.available(j)) {
      labelText.textContent = (j.moth.away ? '120g · ' : 'Moth · ') + j.moth.hint(b);
      fill.style.width = (j.moth.time ? (100 * j.moth.time) / j.moth.span : 100 * (1 - j.elapsed / 6.7)) + '%';
    } else if (j?.ambush.casting) {
      labelText.textContent =
        (j.ambush.left <= 0.85 ? '★ ' : '') +
        'Interrupt · ' +
        (b.inLane(j.ambush.actor!) ? action : 'Aim + ' + action);
      fill.style.width = (100 * j.ambush.left) / (j.castWindow + 0.6) + '%';
    } else if (sky?.egg || sky?.flying) {
      labelText.textContent = sky.dueling
        ? 'Fly through rings · ' + sky.breaks + '/2'
        : sky.egg
          ? sky.ready(b)
            ? 'Tap Hatch to fly!'
            : 'Line up with the egg'
          : j?.riding
            ? '☆ Fly through both · ' + sky.rings + '/2'
            : sky.left > 6.4
              ? 'Skywing · Next gate ×2'
              : 'Sky rings · ' + sky.rings + '/2';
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
        : rift.gold
          ? (rift.shining(j) ? '★ ' : '') +
            (rift.aim(b)
              ? rift.shining(j)
                ? action + ' now · Loot!'
                : action + ' now or ★ for loot'
              : 'Aim + ' + action + ' · ★ for loot')
          : 'Decoy · Wait for gold';
      fill.style.width = (rift.gold ? rift.fraction(j) * 100 : 0) + '%';
    } else if (b.tutorial && b.lesson === 6) {
      omen.hidden = false;
      labelText.textContent = 'Practice cast';
      fill.style.width = (100 * (b.units[0]?.channel ?? 3)) / 3 + '%';
    } else if (j && !omen.hidden) {
      const target = j.target;
      const label = target
        ? 'Broodmother · ' + Math.ceil(j.duration - j.elapsed) + 's'
        : j.sealed
          ? (j.previewing ? '' : '◆ ') + j.rite.hint + ' · ' + Math.ceil(j.sealsLeft) + 's'
          : (j.channel <= 0.85 ? '★ ' : '') + 'Ruin · ' + j.channel.toFixed(1) + 's';
      const pct = target
        ? target.hp / target.max
        : j.sealed
          ? j.sealsLeft / j.sealWindow
          : j.channel / j.castWindow;
      labelText.textContent = label;
      fill.style.width = Math.min(100, Math.max(0, 100 * pct)) + '%';
    }
    if (j) {
      const stolen = j.reversal;
      const cache = j.sealed && j.rite.cache !== undefined;
      objective.classList.toggle('relic-aim', stolen.active && !stolen.flight);
      objective.classList.toggle('returned', stolen.active && stolen.held);
      objective.classList.toggle('treasure', cache);
      if (cache) objective.style.setProperty('--hold', 360 * j.rite.charge + 'deg');
      const teach =
        j.segment === 'road' &&
        b.stage < 3 &&
        !j.liveFork &&
        !j.ambushed &&
        !sky?.egg &&
        !sky?.flying &&
        b.time < 4;
      const strike =
        j.echo &&
        j.echo !== 'souls' &&
        j.canStrike(b) &&
        !j.channel &&
        !b.strikes.length &&
        !b.art.readyIn(b.time);
      const text =
        move || fury
          ? ''
          : strike
            ? finishingMoves[j.echo!] + ' · 12%'
            : ship
              ? ship.settling
                ? ''
                : 'Hook · ' + ship.cost(b) + ' allies at risk'
              : j.pirates.canCrew(b)
                ? 'Crew 6 · Faster tailwinds · 3 for 90g'
                : j.pirates.crew === 'away'
                  ? 'Crew · ' + j.crossing.collected + '/3 to return'
                  : teach
                    ? '☆ ' + (b.stage === 1 ? 'Break both locks' : j.goal.name)
                    : j.breakout.active
                      ? (j.route === 'village' ? 'Cages' : 'Vault') + ' · ' + j.breakout.hits + '/2'
                      : stolen.active
                        ? stolen.flight
                          ? ''
                          : stolen.held
                            ? b.inLane(stolen.target(b))
                              ? 'Throw'
                              : 'Aim'
                            : 'Catch'
                        : sky?.dueling
                          ? '1 breaks shield · 2 strike back'
                          : !send.hidden || j.company.fighting
                            ? ''
                            : j.eclipse
                              ? ''
                              : b.mastery?.star
                                ? b.mastery.label(b) + ' · ' + b.mastery.star.time.toFixed(1) + 's'
                                : cache
                                  ? '35g'
                                  : j.sailing
                                    ? (b.stage === 2 ? '☆ Tailwind · ' : 'Tailwind · ') +
                                      j.crossing.collected +
                                      '/3 · +' +
                                      8 * j.crossing.collected +
                                      '% power'
                                    : j.segment === 'ambush'
                                      ? j.route === 'vault'
                                        ? 'Idols · ' +
                                          j.crossing.collected +
                                          '/3' +
                                          (j.crossing.collected < 3
                                            ? ' · Next +' + 10 * (1 + j.crossing.collected) + 'g'
                                            : ' · +60g')
                                        : 'Beacons · ' + j.crossing.collected + '/3'
                                      : j.segment === 'village'
                                        ? 'Cages · ' + j.rescued / 2 + '/3'
                                        : j.segment === 'vault' && j.secret
                                          ? 'Vault key ◆'
                                          : j.segment === 'vault' && b.stage % 4 === 0
                                            ? '☆ Catch the goblin'
                                            : (b.mastery?.label(b) ?? '');
      if (text !== lastText) {
        objective.textContent = lastText = text;
        objective.hidden = !text;
      }
    }
    if (b.boss && j) {
      const name = move
        ? move.name + ' · ' + (move.round + 1) + '/2' + (j.ambush.charged && !move.rescued ? ' ✦' : '')
        : fury
          ? fury.escort
            ? b.chapter.boss
            : furies[b.realm][0]
          : b.chapter.boss + ' · ' + ['I', 'II', 'III'][j.phase - 1] + (j.lantern ? ' ✦' : '');
      if (bossName.textContent !== name) bossName.textContent = name;
    }
  };
}
