import { face } from './friends.js'
import { outingTime, flightTime } from './ride.js'
import { challenge } from './levels.js'
import { drawings, sprite } from './pictures.js'
import { project } from './projects.js'
import { clamp, smooth, TAU, sin, cos } from './toys.js'

// A friend offers two routes at the second stop. The selection stays on
// the road through the finish, including when resuming on another day.
const paths = {
  valley: [
    ['Sunshine', 'sun', '#65d2ff'],
    ['Moonlight', 'moon', '#40358c'],
  ],
  bay: [
    ['Fish', 'fish', '#76f3ff'],
    ['Bubbles', 'bubbles', '#234bd1'],
  ],
  hills: [
    ['Bees', 'bee', '#a6f2e4'],
    ['Flowers', 'flower', '#fff6bb'],
  ],
  peaks: [
    ['Snow', 'flakes', '#4699ed'],
    ['Sunshine', 'sun', '#6ee5ff'],
  ],
  candy: [
    ['Candy', 'candy', '#fff0a2'],
    ['Ice cream', 'iceCream', '#a5f4fc'],
  ],
  canyon: [
    ['Train', 'train', '#ffdc6d'],
    ['Cactus', 'cactus', '#bffaff'],
  ],
  pond: [
    ['Frogs', 'frog', '#acfbff'],
    ['Fireflies', 'fireflies', '#453f91'],
  ],
  sky: [
    ['Kites', 'kite', '#a4edff'],
    ['Balloons', 'balloon', '#fff5ba'],
  ],
  cave: [
    ['Drums', 'drums', '#ffe79e'],
    ['Chimes', 'crystals', '#27318f'],
  ],
  castle: [
    ['Pink', 'pink', '#ff6ca9'],
    ['Blue', 'blue', '#32afff'],
  ],
}
const icons = {
  sun: '<circle cx="50" cy="50" r="43" fill="none" stroke="#ffec76" stroke-width="10" stroke-dasharray="11 11"/><circle cx="50" cy="50" r="32" fill="#ffeb33" stroke="#f69518" stroke-width="4"/><g fill="#a55016"><circle cx="39" cy="48" r="4"/><circle cx="61" cy="48" r="4"/><path d="M42 57Q50 73 58 57Z"/></g>',
  moon:
    '<path d="M56 7A43 43 0 1 0 94 65Q33 78 56 7" fill="#fff3ab" stroke="white" stroke-width="3"/><path d="M22 48Q29 55 35 47M28 59Q37 68 43 58" fill="none" stroke="#65357d" stroke-width="4" stroke-linecap="round"/><g transform="translate(61 7) scale(.32)">' +
    drawings.star() +
    '</g>',
}
function tile(name) {
  if (name === 'peek')
    return (
      '<svg viewBox="0 0 70 70" aria-hidden="true">' +
      face(0) +
      '<path d="M3 39L20 49 32 38 45 51 66 39Q61 70 35 70T3 39" fill="#ffc326" stroke="white" stroke-width="4"/></svg>'
    )
  if (name === 'train') return project('canyon', 3)
  if (name === 'pink' || name === 'blue') {
    const pink = name === 'pink'
    const shades = pink ? ['#bc1957', '#ef4d91', '#ff9727'] : ['#392db5', '#137ce2', '#00d6ff']
    const bridge = shades
      .map(
        (shade, i) =>
          '<path d="M' +
          (7 + 9 * i) +
          ' 77A' +
          (43 - 9 * i) +
          ' ' +
          (43 - 9 * i) +
          ' 0 0 1 ' +
          (93 - 9 * i) +
          ' 77" stroke="' +
          shade +
          '" stroke-width="10" fill="none"/>',
      )
      .join('')
    const marker = pink
      ? '<path fill="#e2236e" d="M50 36C10 11 43 -2 50 14C57 -2 90 11 50 36Z"/>'
      : '<g transform="translate(31 -2) scale(.39)">' + drawings.star() + '</g>'
    return (
      '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="48" fill="#fffbec"/>' +
      bridge +
      marker +
      '</svg>'
    )
  }
  const body = icons[name] ?? drawings[name](0, 3, 0)
  return '<svg aria-hidden="true" viewBox="-4 -4 108 108" stroke-linejoin="round">' + body + '</svg>'
}
export function routes(canvas, game, audio, reduce) {
  const ctx = canvas.getContext('2d')
  const fork = document.getElementById('fork')
  const { state } = game
  let time = 0,
    began = 0,
    beat = 0,
    selected,
    level,
    count = 0,
    image
  const current = () => paths[state.level.id]
  function choices() {
    return state.index === 0
      ? [
          ['Play', challenge(state.level, 0).kind, '#a6f5ff'],
          ['Peekaboo', 'peek', '#bba7ff'],
        ]
      : current()
  }
  function question() {
    if (state.index === 0 && state.peek) return 'Go for a ride or play peekaboo?'
    if (state.index !== 1 || (state.phase !== 'hello' && !state.made[1])) return
    const [a, b] = current()
    return 'Tap a picture! ' + a[0] + ' or ' + b[0].toLowerCase() + '?'
  }
  function update([x, y]) {
    const secondChance =
      game.awaitingChoice() ||
      (state.index === 1 && state.phase === 'hello' && !state.queued && state.age < outingTime)
    const open = state.mode === 'ride' && (state.phase === 'waiting' || secondChance) && !!question()
    if (open === !fork.hidden) {
      if (open && secondChance) showPick()
      return
    }
    fork.hidden = !open
    if (!open) return
    fork.replaceChildren()
    const opening = state.index === 0
    fork.setAttribute('aria-label', opening ? 'Choose a game' : 'Choose a path')
    for (const [i, [label, name, color]] of choices().entries()) {
      const b = document.createElement('button')
      b.style.setProperty('--tile', color)
      b.innerHTML = tile(name)
      b.setAttribute(
        'aria-label',
        opening
          ? i === 0
            ? 'Play the ' + state.level.name + ' ride'
            : 'Play peekaboo'
          : 'Ride with ' + label.toLowerCase(),
      )
      b.onclick = opening ? () => game.opening(i === 1) : () => game.choose(i)
      fork.append(b)
    }
    if (secondChance) showPick()
    if (reduce.matches) return
    for (const [i, b] of [...fork.children].entries()) {
      const r = b.getBoundingClientRect()
      const dx = x - r.x - r.width / 2,
        dy = y - r.y - r.height / 2
      // Both choices emerge from the friend. Keep the touch targets still.
      b.firstElementChild.animate(
        [
          { translate: dx + 'px ' + dy + 'px', scale: 0.15, opacity: 0 },
          { scale: 1.08, opacity: 1, translate: '0 0', offset: 0.78 },
          { scale: 1, opacity: 1, translate: '0 0' },
        ],
        { duration: 550, delay: i * 125, fill: 'backwards', easing: 'ease-out' },
      )
    }
  }
  // The friend looks up and sends the hand to each picture in turn.
  // Follow the live screen positions through a rotation or a change of bikes.
  function guide(pal, [x, y], suggest) {
    if (fork.hidden || state.path !== null || reduce.matches) return
    const t = state.age - (game.awaitingChoice() ? 0.26 : 0.96)
    if (t < 0) return
    const beat = t % 2.86
    const i = Math.floor(t / 2.86) % 2
    const option = fork.children[i]
    const box = option.getBoundingClientRect()
    pal.point(smooth(beat / 0.47) * smooth((2.85 - beat) / 0.68))
    const at = smooth(beat / 0.88)
    const rise = Math.min(innerHeight, innerWidth) * 0.13 * sin(Math.PI * at)
    const xx = x + (box.left + box.width * 0.59 - x) * at
    const yy = y + (box.top + box.height * 0.61 - y) * at
    if (beat < 2.56) suggest(xx, yy - rise)
    option.classList.toggle('offered', beat > 0.65 && beat < 2.54)
    fork.children[1 - i].classList.remove('offered')
  }
  function invite([x, y]) {
    if (fork.hidden || reduce.matches || fork.querySelector('.spark')) return
    for (const [i, b] of [...fork.children].entries()) {
      const r = b.getBoundingClientRect()
      const star = document.createElement('span')
      star.className = 'spark'
      star.setAttribute('aria-hidden', 'true')
      star.innerHTML = tile('star')
      b.append(star)
      const dx = x - r.left - r.width * 0.5,
        dy = y - r.top - r.height * 0.5
      const flight = star.animate(
        [
          { translate: dx + 'px ' + dy + 'px', scale: 0.25, opacity: 0 },
          { translate: dx * 0.57 + 'px ' + (dy * 0.42 - r.height * 0.27) + 'px', scale: 1.2, opacity: 1 },
          { translate: '0 0', scale: 0.4, opacity: 0 },
        ],
        { duration: 780, delay: i * 220, fill: 'both', easing: 'ease-out' },
      )
      flight.onfinish = () => star.remove()
    }
  }
  function showPick() {
    if (state.path === null) return
    if (fork.children[state.path]?.getAttribute('aria-pressed') === 'true') return
    for (const [i, b] of [...fork.children].entries()) {
      b.classList.remove('offered')
      b.setAttribute('aria-pressed', String(state.path === i))
    }
  }
  function restart() {
    selected = null
    level = state.level.id
    time = 0
    count = 0
  }
  function step(dt, friend) {
    update(friend)
    if (state.mode !== 'ride' && state.mode !== 'win') return
    time += dt
    if (state.path === null) return
    if (state.level.id !== level) restart()
    if (selected !== current()[state.path][1]) {
      selected = current()[state.path][1]
      began = time
      if (['train', 'sun', 'moon', 'drums'].includes(selected)) {
        image = new Image()
        image.src =
          'data:image/svg+xml;charset=utf-8,' +
          encodeURIComponent(
            tile(selected).replace(
              '<svg ',
              '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320" ',
            ),
          )
      } else image = null
      react()
    }
  }
  function react() {
    if (!selected) return
    beat = time
    count++
    if (selected === 'train') audio.whistle()
    else if (selected === 'drums') audio.drum(count % 2)
    else if (selected === 'crystals') audio.prize(count % 5, true)
    else if (selected === 'frog') audio.chirp(212 + 55 * (count % 4))
    else if (selected === 'bubbles') audio.pop()
    else audio.twinkle(2 + (count % 5))
  }
  function paint(w, h, road) {
    if (!selected) return
    const u = Math.min(w, h),
      t = reduce.matches ? 0 : time - began
    const pulse = reduce.matches ? 0 : Math.max(0, sin(Math.PI * clamp((time - beat) / 0.92)))
    const fade = reduce.matches ? 1 : smooth(t / 0.65)
    const sky = {
      moon: '#161859a1',
      fireflies: '#16104b8c',
      sun: '#ffe33f2e',
      flakes: '#caf6ff40',
      fish: '#00adde27',
      pink: '#ff66a637',
      blue: '#345bfe33',
    }[selected]
    ctx.save()
    ctx.scale(canvas.width / w, canvas.height / h)
    ctx.globalAlpha = fade * (fork.hidden || ['sun', 'moon'].includes(selected) ? 1 : 0.29)
    if (sky) {
      ctx.fillStyle = sky
      ctx.fillRect(0, 0, w, h)
    }
    if (selected === 'moon' || selected === 'fireflies' || selected === 'flakes') {
      for (let i = 0; i < 36; i++) {
        const x = w * ((1 + i * 0.618 - ((t * 0.062) % 1)) % 1),
          y = h * (0.08 + 0.64 * ((i * 0.137 + 0.027 * cos(i + t) + 0.1 + 0.01 * t) % 1))
        const r = u * (0.004 + 0.003 * sin(i * 14 + 3 * t))
        ctx.fillStyle = selected === 'fireflies' ? '#ffff48' : '#fff'
        ctx.beginPath()
        ctx.arc(x, y, r, 0, TAU)
        ctx.fill()
      }
    }
    // Keep route scenery behind the bridge and clear of the flying guide.
    const skyObject = selected === 'moon' || selected === 'sun'
    const crossing = state.phase === 'cruise' && (!skyObject || state.age < flightTime)
    if (state.mode === 'win' || crossing || (!fork.hidden && !skyObject)) {
      ctx.restore()
      return
    }
    if (state.phase === 'cruise' && !reduce.matches) ctx.globalAlpha *= smooth((state.age - flightTime) / 0.6)
    if (selected === 'pink' || selected === 'blue') {
      const palette =
        selected === 'pink' ? ['#e6379a', '#ff7996', '#ffce57'] : ['#545fff', '#16c6ff', '#7dfce3']
      for (const [i, color] of palette.entries()) {
        ctx.beginPath()
        for (let j = 0; j <= 40; j++) {
          const x = j / 40
          ctx.lineTo(x * w, road + u * (i * 0.036 + 0.044 + sin(x * 11 + t * 4) * (0.03 + pulse * 0.049)))
        }
        ctx.lineWidth = u * 0.04
        ctx.strokeStyle = color
        ctx.stroke()
      }
    }
    if (selected === 'pink' || selected === 'blue') {
      ctx.restore()
      return
    }
    const name = selected
    const number = skyObject || name === 'train' ? 1 : 3
    for (let i = 0; i < number; i++) {
      const img = image ?? sprite(name, i % 3)
      if (!img.naturalWidth) continue
      const a = (1 + (i + 0.5) / number - ((t * (name === 'train' ? 0.19 : 0.093)) % 1)) % 1
      const x = skyObject ? w * 0.82 : name === 'train' ? w * (1 - a) * 1.53 - w * 0.26 : a * w
      const d = u * (skyObject ? 0.215 : name === 'train' ? 0.48 : 0.133)
      let y = road + 0.062 * u
      if (skyObject) y = h * 0.23
      else if (name === 'train') y += 0.019 * u
      else if (name === 'kite' || name === 'balloon') y = h * 0.32 + 0.067 * u * cos(i + t * 3)
      else if (name === 'bubbles') y = road - ((i * 0.364 + t * 0.28) % 1) * h * 0.6
      else if (name === 'fish' || name === 'frog') y -= u * 0.2 * Math.max(0, sin(i * 2 + t * 5))
      else if (name === 'bee' || name === 'fireflies') y -= u * (0.18 + sin(i * 2 + t * 3) * 0.121)
      else if (name === 'flakes') y = h * ((t * 0.24 + i * 0.73) % 1)
      else if (name === 'crown') y -= u * (0.06 + 0.031 * sin(a * 11 + t * 4))
      else if (name === 'drums' || name === 'crystals') y -= u * 0.13 * Number(i === count % 6)
      else y -= u * 0.041 * Math.abs(sin(t * 5 + i))
      y -= pulse * u * (skyObject ? 0.025 : 0.11)
      ctx.save()
      ctx.translate(x, y)
      if (name === 'candy' || name === 'flakes') ctx.rotate(TAU * a)
      else ctx.rotate(0.103 * sin(t * 3 + i))
      const size = d * (1 + 0.16 * pulse)
      ctx.drawImage(img, -size / 2, -size / 2, size, size)
      ctx.restore()
    }
    ctx.restore()
  }
  return {
    restart,
    question,
    guide,
    invite,
    step,
    paint,
    react,
    // Give each picture a different way to ride together. The selected
    // route also determines the toy and the response to each tap.
    lift() {
      if (!selected || reduce.matches || state.index !== 2 || state.mode !== 'ride') return 0
      const t = time - began
      const n = state.hits.length
      const bounce = sin(Math.PI * clamp((time - beat) / 0.78))
      switch (selected) {
        case 'frog':
          return 0.89 * Math.max(0, sin(t * 4.1)) + 0.39 * bounce
        case 'fireflies':
          return 0.14 * n + 0.17 * (1 + sin(t * 2))
        case 'moon':
          return 0.2 * n + 0.62 * bounce
        case 'kite':
        case 'balloon':
          return n * 0.32 + 0.14 * (1 + sin(t * 2.1))
        case 'fish':
          return 0.24 + 0.23 * sin(t * 3) + 0.28 * bounce
        case 'train':
          return 0.16 * Math.abs(sin(t * 10))
        case 'drums':
          return 0.93 * bounce
        default:
          return 0.44 * bounce
      }
    },
    pulse() {
      if (selected) beat = time
    },
    get active() {
      return !!selected
    },
  }
}
