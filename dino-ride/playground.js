import { drawings } from './pictures.js'
import { project } from './projects.js'
import { face } from './friends.js'
import { valley } from './valley.js'

const $ = (id) => document.getElementById(id)
const paint = ['#ff4079', '#ff982e', '#ffdf19', '#6adc4b', '#25cdff', '#9567fd']
const titles = {
  valley: 'Star flight',
  bay: 'Pop the bubbles!',
  hills: 'Bee garden',
  peaks: 'Roll a snowman',
  candy: 'Cake shop',
  canyon: 'All aboard!',
  pond: 'Frog choir',
  sky: 'Up, up, up!',
  cave: 'Play a tune',
  castle: 'Paint a rainbow',
}
const icon = (part, i = 0, n = 3) =>
  '<svg viewBox="-5 -5 110 110" stroke-linejoin="round">' + drawings[part](i, n, i) + '</svg>'
const portrait = (i) => '<svg viewBox="0 0 70 70">' + face(i) + '</svg>'

// Each postcard is an untimed playground. One finger can steer, strum or
// sweep. A sequence of single taps always works too. Stay to play again.
export function playground(audio, won) {
  const dialog = $('playground'),
    field = $('field'),
    scene = $('scene'),
    pieces = $('pieces')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let level, stop, background, step, buttons, pilot, played, finger, prior, repeat, advance
  function cancel() {
    clearInterval(repeat)
    finger = undefined
    prior = undefined
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancel()
  })
  function reset() {
    cancel()
    clearTimeout(advance)
    field.querySelectorAll('.sparkle').forEach((el) => el.remove())
    pieces.replaceChildren()
    scene.replaceChildren()
    pilot = null
    buttons = []
    played = []
    step = 0
  }
  $('close-game').onclick = () => dialog.close()
  dialog.onclose = reset
  function position(el, x, y) {
    el.style.left = x + '%'
    el.style.top = y + '%'
  }
  function add(svg, x, y, size, description) {
    const el = document.createElement(description ? 'button' : 'span')
    el.innerHTML = svg
    el.style.setProperty('--scale', size)
    position(el, x, y)
    if (description) {
      const i = buttons.length
      buttons.push(el)
      el.setAttribute('aria-label', description)
      el.onclick = (e) => {
        if (e.detail === 0) touch(i)
      }
      pieces.append(el)
    } else scene.append(el)
    return el
  }
  function draw() {
    const order = [0, 1, 2].map((i) => (i + stop) % 3)
    const trio = (kind, label, y = 40) =>
      order.forEach((j, i) => {
        const el = add(
          icon(kind, j, kind === 'fish' ? 0 : 3),
          18 + 32 * i,
          y + (i % 2 ? -12 : 6),
          26,
          label + ' ' + (i + 1),
        )
        if (['flower', 'candy', 'frog'].includes(kind)) el.style.setProperty('--tint', j * 64 + 'deg')
      })
    switch (level.id) {
      case 'valley':
        add(icon('planet'), 75, 20, 35)
        pilot = add(icon('rocket'), 19, 80, 30)
        order.forEach((j, i) => add(icon('star'), 19 + 31 * i, [23, 44, 67][j], 23, 'Fly to star ' + (i + 1)))
        break
      case 'bay':
        trio('fish', 'Free fish')
        for (const el of buttons) el.className = 'swim'
        add(project('bay', 1), 50, 84, 37)
        break
      case 'hills':
        pilot = add(icon('bee'), 50, 18, 28)
        trio('flower', 'Visit flower', 64)
        break
      case 'candy':
        pilot = add(project('candy', 0), 50, 75, 58)
        trio('candy', 'Decorate the cake', 23)
        break
      case 'peaks':
        pilot = add(icon('snowman', 0, 0), 50, 51, 65, 'Roll a snowball')
        break
      case 'canyon':
        pilot = add(project('canyon', 0), 33, 73, 58)
        order.forEach((j, i) => add(portrait(j), 20 + 30 * i, 19, 23, 'Pick up passenger ' + (i + 1)))
        break
      case 'sky':
        pilot = add(icon('balloon', stop, 0), 50, 55, 55, 'Inflate the balloon')
        break
      case 'cave':
        for (let i = 0; i < 6; i++) {
          const bar = add(
            '<svg viewBox="0 0 38 117"><rect x="2" y="2" width="34" height="113" rx="14" fill="' +
              paint[i] +
              '" stroke="white" stroke-width="3"/><circle cx="19" cy="16" r="4" fill="#fff"/></svg>',
            ((i + 0.5) * 100) / 6,
            52,
            16,
            'Note ' + (i + 1),
          )
          bar.className = 'key'
          bar.style.height = 73 - i * 5 + '%'
        }
        break
      case 'pond':
        trio('frog', 'Sing', 52)
        break
      case 'castle':
        pilot = add(project('castle', 0), 50, 53, 96, 'Draw the rainbow')
        break
    }
  }
  function open(place, slot) {
    reset()
    level = place
    stop = slot
    dialog.dataset.scene = place.id
    $('game-title').textContent = titles[place.id]
    if (!dialog.open) dialog.showModal()
    background ??= valley(dialog.querySelector('canvas'))
    background.resize(840, 760, 78, 0.76, place.id)
    background.paint(0)
    draw()
    audio.unlock()
    audio.twinkle(slot + 1)
  }
  function animate(el, frames, duration = 365) {
    if (!reduced.matches) el.animate(frames, { duration, easing: 'ease-in-out' })
  }
  function sparkle(el) {
    const s = document.createElement('span')
    s.className = 'sparkle'
    s.style.left = el.style.left
    s.style.top = el.style.top
    s.innerHTML = icon('star')
    field.append(s)
    const effect = s.animate(
      reduced.matches
        ? [{ opacity: 1 }, { opacity: 0 }]
        : [
            { scale: 0.4 },
            { scale: 1.3, offset: 0.4, rotate: '24deg' },
            { scale: 0.65, opacity: 0, translate: '-50% -170%' },
          ],
      { duration: 540 },
    )
    effect.onfinish = () => s.remove()
  }
  function touch(i) {
    if (step >= 3 || !dialog.open || $('scrapbook').open) return
    const el = buttons[i]
    if (!el || el.disabled) return
    const rect = el.getBoundingClientRect()
    const origin = [rect.x + rect.width / 2, rect.y + rect.height / 2]
    const { id } = level
    const j = (i + stop) % 3
    const singleUse = ['hills', 'valley', 'bay', 'canyon', 'candy'].includes(id)
    if (singleUse) el.disabled = true
    step++
    sparkle(el)
    switch (id) {
      case 'valley':
        position(pilot, parseFloat(el.style.left), parseFloat(el.style.top))
        animate(pilot, [{ rotate: '-10deg' }, { rotate: '35deg' }, { rotate: '0deg' }])
        audio.twinkle(step * 2)
        break
      case 'hills':
        position(pilot, parseFloat(el.style.left), parseFloat(el.style.top) - 19)
        el.classList.add('bloom')
        audio.chirp(290 + 60 * j)
        break
      case 'bay':
        el.innerHTML = icon('fish', j)
        el.classList.add('free')
        animate(el, [{ scale: 0.65 }, { scale: 1.3 }, { translate: '85% -170%', opacity: 0 }], 800)
        audio.pop()
        break
      case 'canyon':
        pilot.innerHTML = project('canyon', step)
        position(pilot, 33 + step * 11, 73)
        position(el, 52 - (step - 1) * 16, 56)
        el.className = 'passenger'
        audio.bell()
        break
      case 'candy':
        pilot.innerHTML = project('candy', step, j)
        position(el, 31 + i * 19, 76)
        el.className = 'topping'
        audio.chirp(420 + step * 55)
        break
      case 'peaks':
        pilot.innerHTML = icon('snowman', 0, step)
        animate(el, [{ rotate: '-18deg', scale: 0.73 }, { rotate: '12deg', scale: 1.06 }, { rotate: '0deg' }])
        audio.prize(step)
        break
      case 'sky':
        el.innerHTML = icon('balloon', stop, step)
        if (step === 3) animate(el, [{ scale: 1.15 }, { translate: '-50% -210%', rotate: '16deg' }], 960)
        audio.chirp(220 + step * 61)
        break
      case 'castle':
        pilot.innerHTML = project('castle', step, stop * 2)
        audio.twinkle(step * 2)
        break
      case 'pond':
      case 'cave':
        played.push(i)
        animate(el, [{ scale: 1 }, { translate: '-50% -83%', scale: 1.12 }, { scale: 1 }])
        if (id === 'pond') audio.chirp(180 + i * 100 + stop * 32)
        else audio.twinkle(i + stop)
        if (step === 3) for (const [n, note] of played.entries()) audio.prize(note % 5, true, 0.25 + n * 0.18)
        break
    }
    if (step === 3) {
      cancel()
      const next = won(stop, origin)
      if (!played.length) audio.prize(4, true, 0.2)
      advance = setTimeout(() => {
        if (!dialog.open) return
        const footer = $('mini-prizes')
        for (const [index, b] of [...footer.children].entries())
          b.setAttribute('aria-pressed', String(index === next))
        stop = next
        reset()
        draw()
      }, 1180)
    }
  }
  function press(e, first) {
    const box = field.getBoundingClientRect()
    const x = (e.clientX - box.x) / box.width
    const y = (e.clientY - box.y) / box.height
    if (!first && prior && Math.hypot(x - prior.x, y - prior.y) < 0.14) return
    const candidates = buttons
      .map((el, i) => {
        const r = el.getBoundingClientRect()
        const dx = e.clientX - r.x - r.width / 2
        const dy = e.clientY - r.y - r.height / 2
        const d = Math.hypot(dx, level.id === 'cave' ? 0 : dy)
        return { i, d, el }
      })
      .sort((a, b) => a.d - b.d)
    const target = candidates[0]
    if (target.el.disabled) {
      if (first) {
        const next = candidates.find((c) => !c.el.disabled)
        if (next) animate(next.el, [{ scale: 1 }, { scale: 1.24 }, { scale: 1 }])
      }
      return
    }
    if (!first && prior?.i === target.i && buttons.length > 1) return
    prior = { x, y, i: target.i }
    touch(target.i)
  }
  field.onpointerdown = (e) => {
    if (finger !== undefined || step >= 3) return
    audio.unlock()
    finger = e.pointerId
    field.setPointerCapture(finger)
    press(e, true)
    if (buttons.length === 1 && step < 3) repeat = setInterval(() => touch(0), 460)
  }
  field.onpointermove = (e) => {
    if (finger === e.pointerId) press(e, false)
  }
  field.onlostpointercapture =
    field.onpointerup =
    field.onpointercancel =
      (e) => {
        if (finger === e.pointerId) cancel()
      }
  return { open }
}
