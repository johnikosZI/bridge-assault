import { drawings } from './pictures.js'
import { challenge } from './levels.js'

// Big picture targets for little fingers. The matching control also works for
// the bell, prank and jump, including all three legs of the castle ride.
const labels = {
  fish: 'Free the little fish',
  rocket: 'Launch the rocket',
  flakes: 'Catch a snowflake',
  frog: 'Make the frog jump',
  cactus: 'Grow flowers on the cactus',
  star: 'Catch the star',
  bubbles: 'Pop a bubble',
  bee: 'Ring the bell for the bee',
  snowman: 'Build a snowman',
  candy: 'Unwrap the candy',
  flower: 'Help the flower bloom',
  fireflies: 'Light a firefly',
  balloon: 'Blow up the balloon',
  crystals: 'Play a crystal',
  kite: 'Fly a kite',
  notes: 'Play a note',
  iceCream: 'Pick a scoop',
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
  let origin
  let goal
  function picture(i, n) {
    const { kind, action, steps, targets } = goal
    const grow = steps > 1 && targets === 1
    const scale = grow && ['bubbles', 'candy', 'crystals', 'notes'].includes(kind) ? 0.63 + n * 0.125 : 1
    const part = kind === 'balloon' && targets > 1 ? i : state.index
    const stage = kind === 'balloon' && targets > 1 ? 2 : n
    const picture = drawings[kind](i, stage, part)
    const dots = grow
      ? [0, 1, 2]
          .map(
            (j) =>
              `<circle cx="${32 + 18 * j}" cy="109" r="6" fill="${j < n ? '#ffcf14' : '#176caf'}" stroke="white" stroke-width="2"/>`,
          )
          .join('')
      : ''
    return `<svg viewBox="0 0 100 100" aria-hidden="true" stroke-linejoin="round">
      <g transform="translate(50 50) scale(${scale}) translate(-50 -50)">${picture}</g>${dots}</svg>${badge(action)}`
  }
  function start() {
    goal = challenge(state.level, state.index)
    const { kind, action, targets, helper } = goal
    row.classList.toggle('earned', state.made[state.index])
    row.dataset.kind = kind
    row.dataset.targets = targets
    row.parentElement.querySelector('.helper')?.remove()
    if (helper) {
      const guide = document.createElement('span')
      guide.className = 'helper'
      guide.innerHTML = badge(helper)
      guide.setAttribute('aria-hidden', 'true')
      row.after(guide)
    }
    row.replaceChildren()
    for (let i = 0; i < targets; i++) {
      const button = document.createElement('button')
      const count = state.hits.filter((target) => target === i).length
      button.innerHTML = picture(i, count)
      button.disabled = count > 0 && (targets > 1 || state.made[state.index])
      const label =
        action === 'tap'
          ? labels[kind]
          : { jump: 'Jump', bell: 'Ring the bell', prank: 'Prank Dad' }[action] + ' for the ' + kind
      button.setAttribute('aria-label', label + (targets > 1 ? ' ' + (i + 1) : ''))
      if (targets > 1 && ['candy', 'bee', 'flower', 'star', 'frog'].includes(kind))
        button.style.setProperty('--tint', 'hue-rotate(' + i * 65 + 'deg)')
      if (state.index === 2 && kind === 'snowman') button.dataset.last = 'true'
      button.onclick = (e) => {
        if (e.detail === 0) game.touch(i)
      }
      row.append(button)
    }
  }
  function hit(i, pianoKey) {
    const button = row.children[i]
    const box = (pianoKey ?? button).getBoundingClientRect()
    const x = box.left + box.width / 2,
      y = box.top + box.height / 2
    const { kind, targets, steps } = goal
    const done = state.hits.length === steps
    const n = targets > 1 ? 1 : state.hits.length
    // Pointer capture stays on the row even when a bubble disappears.
    if (targets > 1 || done) button.disabled = true
    button.innerHTML = picture(i, n)
    if (kind === 'crystals' || kind === 'notes') {
      if (!pianoKey) audio.prize((i + state.index + n - 1) % 5, true)
    } else if (kind === 'bubbles' || kind === 'fish') audio.pop()
    else if (kind === 'frog') audio.chirp(311 + i * 85)
    else if (kind === 'rocket' && done) audio.jump()
    else audio.prize(state.hits.length - 1)
    const burst =
      {
        fish: 'bubble',
        frog: 'music',
        rocket: 'confetti',
        crystals: 'music',
        candy: 'candy',
        bee: 'music',
        crown: 'confetti',
      }[kind] ?? 'star'
    if (kind === 'bubbles' && done) fx.burst(x, y + 70, 'bubble', 6)
    if (kind === 'candy') fx.burst(window.innerWidth / 2, y, burst, 36)
    else fx.burst(x, y, burst, burst === 'confetti' ? 26 : burst === 'music' ? 2 : 6)
    if (done) {
      origin = [x, y]
      row.classList.add('earned')
    }
  }
  // Sweep over a group or hold a single toy to keep building. Advance
  // through the game clock so no gesture can run on another stop or in pause.
  let finger,
    previous,
    held = 0
  function release() {
    finger = previous = undefined
    held = 0
  }
  row.onpointerdown = (event) => {
    const button = event.target.closest('button')
    if (!button || button.disabled || !game.canCollect()) return
    finger = event.pointerId
    previous = [event.clientX, event.clientY]
    held = 0
    row.setPointerCapture(finger)
    game.touch([...row.children].indexOf(button))
  }
  row.onpointermove = (event) => {
    if (finger !== event.pointerId || !game.canCollect() || goal.targets === 1) return
    // Test the whole swipe, including gaps between touch samples.
    const [x, y] = previous
    const dx = event.clientX - x,
      dy = event.clientY - y
    previous = [event.clientX, event.clientY]
    for (const [i, b] of [...row.children].entries()) {
      if (b.disabled) continue
      const box = b.getBoundingClientRect()
      const cx = box.x + box.width / 2 - x,
        cy = box.y + box.height / 2 - y
      const u = Math.max(0, Math.min(1, (cx * dx + cy * dy) / (dx * dx + dy * dy || 1)))
      if (Math.hypot(cx - u * dx, cy - u * dy) <= box.width * 0.76) game.touch(i)
    }
  }
  row.onpointerup =
    row.onpointercancel =
    row.onlostpointercapture =
      (event) => {
        if (finger === event.pointerId) release()
      }
  function step(dt) {
    if (finger === undefined || !game.canCollect() || goal.targets !== 1) return
    held += dt
    if (held >= 0.55) {
      held = 0
      game.touch(0)
    }
  }
  function clear() {
    release()
    row.parentElement.querySelector('.helper')?.remove()
    row.classList.remove('earned')
    row.replaceChildren()
  }
  return {
    start,
    join() {
      const b = row.getBoundingClientRect()
      origin = [b.x + b.width / 2, b.y + b.height / 2]
      row.classList.add('earned')
      fx.burst(...origin, 'star', 10)
    },
    hit,
    clear,
    step,
    release,
    get helper() {
      return goal.helper ?? goal.action
    },
    get origin() {
      return origin
    },
  }
}
