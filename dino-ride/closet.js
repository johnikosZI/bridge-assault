import { levels } from './levels.js'
import { outfit } from './outfits.js'
import { drawings } from './activities.js'

const $ = (id) => document.getElementById(id)
const hex = (n) => '#' + n.toString(16).padStart(6, '0')

function shirt(level) {
  const { shirt, trim } = outfit(level.id)
  return `<svg viewBox="0 0 100 100" aria-hidden="true" stroke-linejoin="round">
    <path d="M32 10L12 18 2 43 19 51 25 42 23 89Q50 95 77 89L75 42 81 51 98 43 88 18 68 10Q50 22 32 10Z"
      stroke="#154567" stroke-width="3" fill="${hex(shirt)}"/>
    <path d="M33 11Q50 36 67 11M26 82Q50 87 74 82M7 38L21 45M79 45L93 38"
      stroke="${hex(trim)}" fill="none" stroke-width="6"/>
    <g transform="translate(25 27) scale(.5)">${drawings[level.activity](0, 3, 0)}</g></svg>`
}

// A manual outfit belongs to this play session. A fresh launch follows the map again.
export function closet(state, wear) {
  const modal = $('closet')
  const grid = $('costumes')
  const auto = $('match')
  let override
  const current = () => override ?? state.level.id
  function choose(id) {
    override = id
    wear(current())
    modal.close()
  }
  $('close-closet').innerHTML = $('leave-nest').innerHTML = $('close-rides').innerHTML
  $('close-closet').onclick = () => modal.close()
  $('dress-up').innerHTML = shirt(levels[4])
  auto.insertAdjacentHTML('afterbegin', $('map').querySelector('svg').outerHTML)
  auto.onclick = () => choose()
  for (const level of levels) {
    const b = document.createElement('button')
    b.setAttribute('aria-label', level.name + ' clothes')
    b.innerHTML = shirt(level)
    b.onclick = () => choose(level.id)
    grid.append(b)
  }
  $('dress-up').onclick = () => {
    auto.setAttribute('aria-pressed', String(!override))
    for (const [i, level] of levels.entries())
      grid.children[i].setAttribute('aria-pressed', String(level.id === override))
    modal.showModal()
    modal.querySelector('[aria-pressed=true]').focus()
  }
  return { current }
}
