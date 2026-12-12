import type { Battle } from './battle.ts';
import { awakenings, runes, techniques, type Prompt, type Choice } from './expedition.ts';
import { icon } from './icons.ts';
import { worldArt } from './worldArt.ts';
import { worlds } from './worlds.ts';
import type { Hero } from './heroes.ts';

function card(choice: Choice, index: number, kind: Prompt['kind']) {
  const reward = kind === 'fork' && choice.rune ? runes[choice.rune] : undefined;
  return `<button class="trail-card" data-do="pick-${index}" ${choice.disabled ? 'disabled' : ''}>
    <i>${icon(choice.icon)}</i>
    <span><b>${choice.name}</b><small>${choice.text}</small>
    ${reward ? `<em>${icon(reward.icon)} ${reward.name}</em><small>${reward.text}</small>` : ''}
    ${kind === 'camp' && !index ? '<em>✦ Rune pairing</em>' : ''}</span>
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
  const camp = prompt.kind === 'camp';
  return `<div class="trail-view" style="background-image:linear-gradient(#250f0a00,#2a100979),url('${worldArt[b.realm]}')">
    ${camp ? firelight() : ''}<span>${worlds[b.realm].name} · ${b.chapter.name}</span></div>
    <p class="trail-caption">${camp ? 'Choose a second rune to awaken ' + awakenings[b.hero].name + '.' : prompt.caption}</p>
    <div class="trail-choices">${prompt.options.map((c, i) => card(c, i, prompt.kind)).join('')}</div>
    <div class="trail-bottom"><span>${runeList(b) || '✦ ' + b.party + ' allies'}</span>
    <button data-do="rest">${icon('pause')} Pause</button></div>`;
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
  const channel = b.units.some((u) => (u.channel || (u.boss && journey?.channel)) && !u.hidden && b.inLane(u));
  buttons.forEach((button, i) => {
    const cool = b.art.cool[i];
    const locked = b.tutorial && b.lesson !== 6 + i;
    const value = locked ? '–' : cool ? String(Math.ceil(cool)) : '';
    button.disabled = locked || !!cool;
    const ring = button.querySelector('b')!;
    if (ring.textContent !== value) ring.textContent = value;
    button.classList.toggle('lit', !button.disabled && (b.tutorial || (!i && !!channel)));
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
  return (b: Battle) => {
    drawActions(b, buttons);
    const j = b.journey;
    if (j) {
      const title = j.segment === 'road' || j.segment === 'boss' ? b.stage + 1 + ' · ' + b.chapter.name : j.title;
      if (titleBar.textContent !== title) titleBar.textContent = title;
    }

    omen.hidden = !j || !(j.channel || j.sealed || j.target);
    if (b.tutorial && b.lesson === 6) {
      omen.hidden = false;
      labelText.textContent = 'Practice cast';
      fill.style.width = (100 * (b.units[0]?.channel ?? 3)) / 3 + '%';
    } else if (j && !omen.hidden) {
      const target = j.target;
      const label = target ? 'Broodmother' : j.sealed ? 'Rune seals' : 'Ruin';
      const pct = target
        ? target.hp / target.max
        : j.sealed
          ? j.sealsLeft / j.sealWindow
          : j.channel / j.castWindow;
      labelText.textContent = label;
      fill.style.width = Math.max(0, 100 * pct) + '%';
    }
    if (b.boss && j) {
      const name =
        b.chapter.boss +
        ' · ' +
        ['I', 'II', 'III'][j.phase - 1] +
        '   ' +
        '◆'.repeat(j.limit - j.mistakes) +
        '◇'.repeat(j.mistakes);
      if (bossName.textContent !== name) bossName.textContent = name;
    }
  };
}
