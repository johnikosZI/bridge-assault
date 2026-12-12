import { challenge } from './levels.js'

// Big picture targets for little fingers. The matching control also works for
// the bell, prank and jump, including all three legs of the castle ride.
const labels = {
  star: 'Catch the star',
  bubbles: 'Pop a bubble',
  bee: 'Ring the bell for the bee',
  snowman: 'Build a snowman',
  candy: 'Prank Dad for a candy shower',
  flower: 'Jump for a cactus flower',
  fireflies: 'Light a firefly',
  balloon: 'Blow up the balloon',
  crystals: 'Play a crystal',
}
const smile = `<g fill="#322252"><circle cx="39" cy="48" r="4"/><circle cx="61" cy="48" r="4"/>
  <path d="M43 57Q50 66 57 57" fill="none" stroke="#322252" stroke-width="4" stroke-linecap="round"/></g>`
const shine = '<path d="M22 2L26 14 38 18 26 22 22 34 18 22 6 18 18 14Z" fill="#fffedb"/>'
export const drawings = {
  star: () =>
    `<path d="M50 5L64 32 94 37 72 59 77 89 50 75 23 89 28 59 6 37 36 32Z" fill="#ffdc14" stroke="#f5890f" stroke-width="6"/>${smile}${shine}`,
  bubbles: (
    i,
  ) => `<circle cx="50" cy="50" r="41" fill="${['#53cdf6', '#ec8df5', '#00dfbd'][i]}" fill-opacity=".65" stroke="#fff" stroke-width="5"/>
    <path d="M21 44Q26 20 52 20M64 79Q76 74 80 60" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/>
    <circle cx="23" cy="56" r="4" fill="white"/>`,
  bee: () => `<g fill="#d6faff" stroke="#297eb5" stroke-width="3"><ellipse cx="36" cy="26" rx="16" ry="24" transform="rotate(-31 36 26)"/>
    <ellipse cx="62" cy="26" rx="16" ry="24" transform="rotate(31 62 26)"/></g>
    <ellipse cx="50" cy="56" rx="42" ry="31" fill="#ffcb16" stroke="#4a2954" stroke-width="5"/>
    <path d="M27 32Q6 54 27 80M74 32Q94 54 74 80" fill="none" stroke="#4a2954" stroke-width="8"/>${smile}`,
  snowman: (_, n) => `<g stroke="#498cca" stroke-width="3" fill="white">
    <g stroke-dasharray="5 6" fill="#88ccff55">
      <ellipse cx="50" cy="58" rx="24" ry="18"/><circle cx="50" cy="34" r="19"/>
    </g>
    <ellipse cx="50" cy="79" rx="30" ry="19"/>
    ${n >= 1 ? '<ellipse cx="50" cy="58" rx="24" ry="18"/><circle cx="50" cy="60" r="3" fill="#164274"/>' : ''}
    ${n >= 2 ? '<circle cx="50" cy="34" r="19"/><circle cx="43" cy="31" r="2.5" fill="#164274"/><circle cx="56" cy="31" r="2.5" fill="#164274"/><path d="M49 35L68 39 49 41Z" stroke="none" fill="#ff7b00"/>' : ''}
    ${n >= 3 ? '<path d="M23 22H77M35 19V3H65V19" stroke="#352566" stroke-width="7" fill="#352566"/><path d="M31 48Q50 54 70 48L78 70" fill="none" stroke="#fd324f" stroke-width="8"/>' : ''}
    </g>${n < 3 ? '<circle cx="78" cy="22" r="16" fill="#188ee6"/><path d="M78 14V30M70 22H86" stroke="white" stroke-width="5" stroke-linecap="round"/>' : ''}`,
  candy:
    () => `<path d="M9 26L40 43V60L9 74 13 50Z M91 26L60 43V60L91 74 87 50Z" fill="#36dbff" stroke="#1d72a6" stroke-width="4"/>
    <circle cx="50" cy="50" r="31" fill="#ff3e82" stroke="#b71f66" stroke-width="4"/><path d="M48 51C60 41 65 64 48 64S28 32 51 32Q70 32 77 52" fill="none" stroke="white" stroke-width="8"/>`,
  flower:
    () => `${[0, 60, 120, 180, 240, 300].map((angle) => `<ellipse cx="50" cy="26" rx="16" ry="21" transform="rotate(${angle} 50 50)" fill="#ff4382" stroke="#bd275b" stroke-width="3"/>`).join('')}
    <circle cx="50" cy="50" r="23" fill="#ffeb32"/>${smile}`,
  fireflies: (
    i,
    n,
  ) => `<g fill="#bcfeff"><ellipse cx="29" cy="42" rx="16" ry="25" transform="rotate(-40 29 42)"/>
    <ellipse cx="71" cy="42" rx="16" ry="25" transform="rotate(40 71 42)"/></g>
    <circle cx="50" cy="68" r="22" fill="${n ? '#ffff35' : '#9c78fe'}" stroke="#353967" stroke-width="4"/>
    <circle cx="50" cy="39" r="22" fill="#333055"/><path d="M43 23L33 7M57 23L67 7" stroke="#333055" stroke-width="5"/>
    <g fill="white"><circle cx="42" cy="38" r="5"/><circle cx="58" cy="38" r="5"/></g>`,
  balloon: (_, n, leg) => `<g transform="translate(50 50) scale(${0.62 + n * 0.16}) translate(-50 -50)">
    <path d="M50 72Q72 82 43 98" stroke="#574695" stroke-width="3" fill="none"/>
    <path d="M50 72C3 58 10 3 50 3S97 58 50 72L57 79H43Z" fill="${['#ff3064', '#11aedf', '#ab51ed'][leg]}"/>
    <ellipse cx="33" cy="22" rx="6" ry="11" transform="rotate(40 33 22)" fill="#ffffffab"/>
    <g transform="translate(0 -10)">${smile}</g></g>`,
  crystals: (
    i,
  ) => `<path d="M50 5L86 37 72 83 49 96 19 73 14 33Z" fill="${['#24eace', '#ff5ab0', '#9e71ff'][i]}" stroke="white" stroke-width="4"/>
    <path d="M50 6L60 40 14 33Z" fill="#fff9"/><path d="M60 40L86 37 72 83 49 96Z" fill="#49158461"/>
    <path d="M36 48V71A8 7 0 1 1 32 65V46L52 42V51Z" fill="white"/>`,
  crown:
    () => `<path d="M7 28L31 47 50 15 69 47 93 28 81 83H19Z" fill="#ffdd15" stroke="#ec7c0e" stroke-width="5"/>
    <circle cx="50" cy="11" r="8" fill="#ff487c"/><circle cx="7" cy="25" r="7" fill="#28dfff"/><circle cx="93" cy="25" r="7" fill="#28dfff"/>
    <path d="M50 43L61 58 50 73 39 58Z" fill="#ff3182"/>`,
}

function badge(action) {
  if (action === 'tap') return ''
  const icon =
    action === 'jump'
      ? '<path d="M40 11L9 43H28V68H52V43H71Z" fill="#fff"/>'
      : document.querySelector('#' + action + ' svg').innerHTML
  return `<svg class="badge" viewBox="0 0 80 80"><circle cx="40" cy="40" r="42" fill="#009ce4" stroke="white" stroke-width="6"/>${icon}</svg>`
}

export function activities(row, game, fx, audio) {
  const { state } = game
  function picture(i, n) {
    const kind = state.level.activity
    const { action } = challenge(state.level, state.index)
    return `<svg viewBox="0 0 100 100" aria-hidden="true" stroke-linejoin="round">${drawings[kind](i, n, state.index)}</svg>${badge(action)}`
  }
  function start() {
    const kind = state.level.activity
    const { action, targets } = challenge(state.level, state.index)
    row.dataset.kind = kind
    row.replaceChildren()
    for (let i = 0; i < targets; i++) {
      const button = document.createElement('button')
      button.innerHTML = picture(i, 0)
      const label =
        labels[kind] ?? { jump: 'Jump', bell: 'Ring the bell', prank: 'Prank Dad' }[action] + ' for the crown'
      button.setAttribute('aria-label', label + (targets > 1 ? ' ' + (i + 1) : ''))
      button.onclick = () => game.touch(i)
      row.append(button)
    }
  }
  function hit(i) {
    const button = row.children[i]
    const box = button.getBoundingClientRect()
    const x = box.left + box.width / 2,
      y = box.top + box.height / 2
    const kind = state.level.activity
    const { targets, steps } = challenge(state.level, state.index)
    const done = state.hits.length === steps
    const n = targets > 1 ? 1 : state.hits.length
    if (targets > 1 || done) button.disabled = true
    button.innerHTML = picture(i, n)
    if (kind === 'crystals') audio.prize(i + state.index, true)
    else if (kind === 'bubbles') audio.pop()
    else audio.prize(state.hits.length - 1)
    const burst = { crystals: 'music', candy: 'candy', bee: 'music', crown: 'confetti' }[kind] ?? 'star'
    if (kind === 'candy') fx.burst(window.innerWidth / 2, y, burst, 36)
    else fx.burst(x, y, burst, burst === 'confetti' ? 55 : 8)
    if (done) row.classList.add('earned')
  }
  function clear() {
    row.classList.remove('earned')
    row.replaceChildren()
  }
  return { start, hit, clear }
}
