import { drawings } from './pictures.js'
import { project } from './projects.js'
import { face } from './friends.js'
import { valley } from './valley.js'

const $ = (id) => document.getElementById(id)
const paint = ['#ff4079', '#ff982e', '#ffdf19', '#6adc4b', '#25cdff', '#9567fd']
// The same three pictures appear on the ride, map and celebration. Each
// picture opens a different game, including its own sounds and actions.
export const games = {
  valley: [
    ['orbit', 'Spin the planet'],
    ['flight', 'Star flight'],
    ['launch', 'Blast off!'],
  ],
  bay: [
    ['pop', 'Big bubbles'],
    ['fish', 'Free the fish'],
    ['boat', 'Ride the waves'],
  ],
  hills: [
    ['hive', 'Wake the bees'],
    ['garden', 'Bee garden'],
    ['honey', 'Fly home!'],
  ],
  peaks: [
    ['build', 'Roll a snowman'],
    ['catch', 'Catch snowflakes'],
    ['hats', 'Snow day dress-up'],
  ],
  candy: [
    ['unwrap', 'Candy surprise'],
    ['scoop', 'Ice cream shop'],
    ['cake', 'Cake shop'],
  ],
  canyon: [
    ['bloom', 'Flower power'],
    ['cactus', 'Grow a cactus'],
    ['train', 'All aboard!'],
  ],
  pond: [
    ['glow', 'Light up the pond'],
    ['hop', 'Leapfrog'],
    ['choir', 'Frog choir'],
  ],
  sky: [
    ['inflate', 'Up, up, up!'],
    ['kite', 'Fly the kites'],
    ['basket', 'Balloon parade'],
  ],
  cave: [
    ['gems', 'Light the crystals'],
    ['echo', 'Dino echo'],
    ['piano', 'Play a tune'],
  ],
  castle: [
    ['flag', 'Raise the flags'],
    ['crown', 'Crown the friends'],
    ['paint', 'Paint a rainbow'],
  ],
}
const icon = (part, i = 0, n = 3) =>
  '<svg viewBox="-5 -5 110 110" stroke-linejoin="round">' + drawings[part](i, n, i) + '</svg>'
const portrait = (i) => '<svg viewBox="0 0 70 70">' + face(i) + '</svg>'

// Each postcard is an untimed playground. One finger can steer, strum or
// sweep. A sequence of single taps always works too. Stay to play again.
export function playground(audio, won, progress) {
  const dialog = $('playground'),
    field = $('field'),
    scene = $('scene'),
    pieces = $('pieces')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let level, stop, action, background, step, buttons, pilot, played, finger, prior, repeat, advance
  function cancel() {
    clearInterval(repeat)
    finger = undefined
    prior = undefined
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancel()
  })
  const replay = $('repeat-game')
  replay.innerHTML = $('replay').outerHTML.replace('id="replay"', '')
  replay.onclick = () => open(level, stop)
  function reset() {
    cancel()
    replay.hidden = true
    for (const el of dialog.querySelectorAll('.decal')) el.remove()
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
          y + (i % 2 ? -6 : 6),
          26,
          label + ' ' + (i + 1),
        )
        if (['flower', 'candy', 'frog'].includes(kind)) el.style.setProperty('--tint', j * 64 + 'deg')
      })
    const [name, title] = games[level.id][stop]
    action = name
    dialog.dataset.action = action
    $('game-title').textContent = title
    const big = (svg, size = 61) => {
      pilot = add(svg, 50, 50, size, title)
    }
    const friends = (y = 50) =>
      order.forEach((j, i) => add(portrait(j), 19 + 31 * i, y + (i % 2 ? -6 : 4), 26, title + ' ' + (i + 1)))
    switch (action) {
      case 'orbit':
        big(icon('planet'), 49)
        break
      case 'launch':
        big(icon('rocket', 0, 0), 54)
        break
      case 'pop':
        trio('bubbles', 'Pop a bubble', 48)
        buttons.forEach((b, i) => b.style.setProperty('--scale', [26, 37, 22][i]))
        break
      case 'boat':
        pilot = add(project('bay', 3), 50, 77, 43)
        trio('bubbles', 'Surf to a bubble', 30)
        break
      case 'hive':
        big(project('hills', 0), 80)
        break
      case 'honey':
        pilot = add(project('hills', 2), 50, 69, 58)
        trio('bee', 'Take the bee home', 26)
        break
      case 'catch':
        trio('flakes', 'Catch a snowflake')
        break
      case 'hats':
        pilot = add(icon('snowman', 0, 4), 50, 66, 50)
        pilot.className = 'frosty'
        for (const [i, kind] of ['crown', 'flower', 'star'].entries())
          add(icon(kind), 20 + i * 30, 17, 20, 'Choose the ' + kind + ' hat')
        break
      case 'unwrap':
        trio('candy', 'Unwrap a sweet', 46)
        break
      case 'scoop':
        order.forEach((j, i) => add(portrait(j), 18 + 32 * i, i === 1 ? 66 : 76, 25))
        trio('iceCream', 'Give a friend a cone', 25)
        break
      case 'bloom':
        big(icon('flower'), 46)
        break
      case 'cactus':
        big(icon('cactus', 0, 0))
        break
      case 'glow':
        trio('fireflies', 'Wake a firefly', 48)
        for (const [i, b] of buttons.entries()) b.innerHTML = icon('fireflies', i, 0)
        break
      case 'hop':
        pilot = add(icon('frog'), 20, 67, 25)
        for (let i = 0; i < 3; i++)
          add(
            '<svg viewBox="0 0 100 100"><path d="M50 54L90 36A46 32 0 1 1 73 23Z" fill="#8ee93d" stroke="#10835e" stroke-width="5"/></svg>',
            [19, 49, 81][i],
            [38, 71, 33][i],
            27,
            'Hop to lily pad ' + (i + 1),
          )
        break
      case 'kite':
        trio('kite', 'Fly a kite', 59)
        break
      case 'basket':
        pilot = add(project('sky', 1), 50, 35, 58)
        friends(78)
        break
      case 'gems':
        trio('crystals', 'Light a crystal', 54)
        break
      case 'echo':
        friends(58)
        break
      case 'flag':
        for (let i = 0; i < 3; i++) {
          const x = 19 + 31 * i
          add(
            '<svg viewBox="0 0 100 150"><rect x="17" y="55" width="66" height="89" rx="8" fill="#ffa54d" stroke="#b14567" stroke-width="6"/><path d="M9 59L50 4 91 59Z" fill="' +
              paint[2 * i] +
              '" stroke="#b14567" stroke-width="6"/><path d="M32 142V113A18 18 0 1 1 68 113V142Z" fill="#75338c"/></svg>',
            x,
            67,
            25,
          ).className = 'tower'
          add(icon('flag', i), x, 56, 22, 'Raise flag ' + (i + 1))
        }
        break
      case 'crown':
        friends(56)
        break
      case 'flight':
        add(icon('planet'), 75, 20, 35)
        pilot = add(icon('rocket'), 19, 80, 30)
        order.forEach((j, i) => add(icon('star'), 19 + 31 * i, [23, 44, 67][j], 23, 'Fly to star ' + (i + 1)))
        break
      case 'fish':
        trio('fish', 'Free fish')
        for (const el of buttons) el.className = 'swim'
        add(project('bay', 1), 50, 84, 37)
        break
      case 'garden':
        pilot = add(icon('bee'), 50, 18, 28)
        trio('flower', 'Visit flower', 64)
        break
      case 'cake':
        pilot = add(project('candy', 0), 50, 75, 58)
        trio('candy', 'Decorate the cake', 27)
        break
      case 'build':
        pilot = add(icon('snowman', 0, 0), 50, 51, 65, 'Roll a snowball')
        break
      case 'train':
        pilot = add(project('canyon', 0), 33, 73, 58)
        order.forEach((j, i) => add(portrait(j), 20 + 30 * i, 19, 23, 'Pick up passenger ' + (i + 1)))
        break
      case 'inflate':
        pilot = add(icon('balloon', stop, 0), 50, 55, 55, 'Inflate the balloon')
        break
      case 'piano':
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
      case 'choir':
        trio('frog', 'Sing', 52)
        break
      case 'paint':
        pilot = add(project('castle', 0), 50, 53, 96, 'Draw the rainbow')
        break
    }
  }
  function open(place, slot) {
    reset()
    level = place
    stop = slot
    dialog.dataset.scene = place.id
    if (!dialog.open) dialog.showModal()
    background ??= valley(dialog.querySelector('canvas'))
    background.resize(840, 760, 78, 0.76, place.id)
    background.paint(0)
    draw()
    for (const i of progress(slot)) {
      touch(buttons.length === 1 ? 0 : buttons[i].disabled ? buttons.findIndex((b) => !b.disabled) : i)
    }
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
  // A finished piano stays playable. Echo Oliver's phrase, or answer a
  // repeated key with a little rising phrase he can follow at any speed.
  let melody, cursor
  function echo(n) {
    if (!dialog.open || action !== 'piano' || step !== 3) return
    if ($('scrapbook').open || document.hidden) {
      advance = setTimeout(() => echo(n), 400)
      return
    }
    buttons.forEach((b) => b.classList.remove('listen'))
    const key = buttons[melody[n % 3]]
    if (n === 3) {
      key.classList.add('follow')
      return
    }
    key.classList.add('listen')
    audio.twinkle(melody[n] + stop)
    advance = setTimeout(() => echo(n + 1), 490)
  }
  function playNote(i) {
    const el = buttons[i]
    audio.twinkle(i + stop)
    animate(el, [{ scale: 1 }, { translate: '-50% -73%', scale: 1.12 }, { scale: 1 }])
    if (!buttons[melody[cursor]].classList.contains('follow')) return
    sparkle(el)
    if (i !== melody[cursor]) return
    el.classList.remove('follow')
    if (++cursor < 3) buttons[melody[cursor]].classList.add('follow')
    else {
      cursor = 0
      audio.prize(4, true, 0.22)
      melody = melody.map((note) => (note + 1) % 6)
      advance = setTimeout(() => echo(0), 780)
    }
  }
  function touch(i) {
    if (!dialog.open || $('scrapbook').open) return
    if (step >= 3) {
      if (action === 'piano') playNote(i)
      return
    }
    const el = buttons[i]
    if (!el || el.disabled) return
    const rect = el.getBoundingClientRect()
    const origin = [rect.x + rect.width / 2, rect.y + rect.height / 2]
    const j = (i + stop) % 3
    const singleUse = buttons.length > 1 && !['piano', 'choir', 'echo', 'hats'].includes(action)
    if (singleUse) el.disabled = true
    step++
    sparkle(el)
    const x = parseFloat(el.style.left),
      y = parseFloat(el.style.top)
    const up = [
      { translate: '-50% -50%' },
      { translate: '-50% -118%', offset: 0.5 },
      { translate: '-50% -50%' },
    ]
    switch (action) {
      case 'orbit': {
        const angle = (step * Math.PI * 2) / 3
        const group = add(icon('star'), 50 + 36 * Math.sin(angle), 50 - 36 * Math.cos(angle), 21)
        animate(group, [{ scale: 0.1 }, { scale: 1 }])
        animate(pilot, [{ rotate: '0deg' }, { rotate: '360deg' }], 560)
        audio.twinkle(step * 2)
        break
      }
      case 'launch':
        pilot.innerHTML = icon('rocket', 0, step)
        if (step === 3) animate(el, [{ scale: 1.1 }, { translate: '50% -220%' }], 930)
        else animate(el, [{ rotate: '-15deg' }, { rotate: '15deg' }, { rotate: '0deg' }])
        audio.jump()
        break
      case 'pop':
        el.innerHTML = icon('fish', i)
        el.className = 'reveal'
        animate(el, up, 520)
        audio.pop()
        break
      case 'boat':
        position(pilot, Math.max(23, Math.min(77, x)), y + 12)
        animate(pilot, [{ rotate: '-24deg' }, { rotate: '16deg' }, { rotate: '0deg' }], 580)
        el.className = 'free'
        audio.pop()
        break
      case 'hive':
        pilot.innerHTML = project('hills', step)
        animate(add(icon('bee'), [22, 78, 50][step - 1], 19, 19), up, 740)
        audio.chirp(355 + 54 * step)
        break
      case 'honey':
        position(el, 50, 69)
        el.className = 'home-bee'
        audio.chirp(478 - step * 55)
        break
      case 'catch':
        position(el, x, 83)
        el.className = 'reveal'
        audio.twinkle(3 + j)
        break
      case 'hats': {
        const hat = ['crown', 'flower', 'star'][i]
        pilot.innerHTML = icon('snowman', 0, 4).replace(
          '</svg>',
          '<g transform="translate(31 -18) scale(.38)">' + drawings[hat]() + '</g></svg>',
        )
        animate(pilot, [{ rotate: '-11deg' }, { rotate: '12deg' }, { rotate: '0deg' }])
        audio.prize(i)
        break
      }
      case 'crown': {
        const hat = 'crown'
        const prop = add(icon(hat, i), x, y - 17, 22)
        prop.className = 'topper'
        el.className = 'reveal'
        animate(
          prop,
          [{ translate: '-50% -170%' }, { translate: '-50% -45%' }, { translate: '-50% -50%' }],
          430,
        )
        audio.prize(i)
        break
      }
      case 'unwrap':
        el.innerHTML = portrait(j)
        el.className = 'reveal'
        animate(el, [
          { rotate: '-90deg', scale: 0.1 },
          { rotate: '0deg', scale: 1.15 },
        ])
        audio.hello(j)
        break
      case 'scoop':
        el.className = 'topping'
        position(el, x + 7, i === 1 ? 74 : 84)
        audio.munch()
        break
      case 'bloom':
        pilot.style.setProperty('--scale', 46 + step * 10)
        animate(el, [{ rotate: '-25deg' }, { rotate: '25deg' }, { rotate: '0deg' }])
        audio.twinkle(step + 2)
        break
      case 'cactus':
        pilot.innerHTML = icon('cactus', 0, step)
        audio.pop()
        break
      case 'glow':
        el.innerHTML = icon('fireflies', i)
        el.className = 'glowing'
        animate(el, up)
        audio.twinkle(i + 4)
        break
      case 'hop':
        position(pilot, x, y - 9)
        animate(pilot, up, 450)
        audio.chirp(211 + i * 75)
        break
      case 'kite':
        position(el, x, 19 + i * 5)
        el.className = 'reveal'
        animate(el, [{ rotate: '27deg' }, { rotate: '-16deg' }, { rotate: '0deg' }], 700)
        audio.jump()
        break
      case 'basket':
        pilot.innerHTML = project('sky', step)
        position(el, 40 + i * 10, 56)
        el.className = 'passenger'
        if (step === 3) animate(pilot, up, 850)
        audio.chirp(285 + i * 96)
        break
      case 'gems':
        el.className = 'glowing'
        animate(el, [{ scale: 0.65 }, { scale: 1.19 }, { scale: 1 }])
        audio.prize(i, true)
        break
      case 'flag':
        position(el, x, 23)
        el.className = 'reveal'
        audio.bell()
        break
      case 'echo':
        played.push(i)
        animate(el, up)
        audio.hello(j)
        break
      case 'flight':
        position(pilot, parseFloat(el.style.left), parseFloat(el.style.top))
        animate(pilot, [{ rotate: '-10deg' }, { rotate: '35deg' }, { rotate: '0deg' }])
        audio.twinkle(step * 2)
        break
      case 'garden':
        position(pilot, parseFloat(el.style.left), parseFloat(el.style.top) - 19)
        el.classList.add('bloom')
        audio.chirp(290 + 60 * j)
        break
      case 'fish':
        el.innerHTML = icon('fish', j)
        el.classList.add('free')
        animate(el, [{ scale: 0.65 }, { scale: 1.3 }, { translate: '85% -170%', opacity: 0 }], 800)
        audio.pop()
        break
      case 'train':
        pilot.innerHTML = project('canyon', step)
        position(pilot, 33 + step * 11, 73)
        position(el, 52 - (step - 1) * 16, 56)
        el.className = 'passenger'
        audio.bell()
        break
      case 'cake':
        pilot.innerHTML = project('candy', step, j)
        position(el, 31 + i * 19, 76)
        el.className = 'topping'
        audio.chirp(420 + step * 55)
        break
      case 'build':
        pilot.innerHTML = icon('snowman', 0, step)
        animate(el, [{ rotate: '-18deg', scale: 0.73 }, { rotate: '12deg', scale: 1.06 }, { rotate: '0deg' }])
        audio.prize(step)
        break
      case 'inflate':
        el.innerHTML = icon('balloon', stop, step)
        if (step === 3) animate(el, [{ scale: 1.15 }, { translate: '-50% -210%', rotate: '16deg' }], 960)
        audio.chirp(220 + step * 61)
        break
      case 'paint':
        pilot.innerHTML = project('castle', step, stop * 2)
        audio.twinkle(step * 2)
        break
      case 'choir':
      case 'piano':
        played.push(i)
        animate(el, [{ scale: 1 }, { translate: '-50% -83%', scale: 1.12 }, { scale: 1 }])
        if (action === 'choir') audio.chirp(180 + i * 100 + stop * 32)
        else audio.twinkle(i + stop)
        if (step === 3 && action === 'choir')
          for (const [n, note] of played.entries()) audio.prize(note % 5, true, 0.25 + n * 0.18)
        break
    }
    if (step === 3) {
      cancel()
      const next = won(stop, origin)
      if (!played.length) audio.prize(4, true, 0.2)
      if (action === 'piano') {
        replay.hidden = false
        cursor = 0
        melody = played.every((n) => n === i) ? [i, (i + 1) % 6, (i + 2) % 6] : played.slice()
        advance = setTimeout(() => echo(0), 670)
      } else if (next === undefined) {
        replay.hidden = false
        $('game-title').textContent = 'Hooray, Oliver!'
        audio.hooray()
      } else {
        advance = setTimeout(() => {
          if (!dialog.open) return
          const footer = $('mini-prizes')
          for (const [index, b] of [...footer.children].entries())
            b.setAttribute('aria-pressed', String(index === next))
          open(level, next)
        }, 1400)
      }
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
        const d = Math.hypot(dx, action === 'piano' ? 0 : dy)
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
    if (finger !== undefined || (step >= 3 && action !== 'piano')) return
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
