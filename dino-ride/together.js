import { drawings, sprite } from './pictures.js'
import { face, names } from './friends.js'
import { sin, cos, clamp, smooth, TAU } from './toys.js'

// After the opening toy, give each place an activity to play together.
// No timer, score or losing a turn. Touch any picture or sweep the row.
const games = {
  bay: ['fish', 'Swim with a fish'],
  hills: ['flower', 'Take the bee to a flower'],
  peaks: ['flakes', 'Throw a snowball'],
  candy: ['iceCream', 'Share an ice cream'],
  canyon: ['passenger', 'Pick up a friend'],
  pond: ['frog', 'Conduct the frogs'],
  sky: ['balloon', 'Lift the bikes'],
  castle: ['star', 'Paint the rainbow'],
}
const colors = ['#f43c88', '#ff801e', '#ffdf11', '#79dd16', '#18c7ff', '#b97bff']
function icon(kind, i) {
  if (kind === 'passenger') return '<svg viewBox="0 0 70 70" aria-hidden="true">' + face(i) + '</svg>'
  return (
    '<svg viewBox="-6 -6 112 112" aria-hidden="true" stroke-linejoin="round">' +
    drawings[kind](i, 3, i) +
    '</svg>'
  )
}
export function together(canvas, game, audio, fx, reduce, album) {
  const row = document.getElementById('tandem')
  const { state } = game
  let zone, age, turn, actions, held, slot, started, joined, mask, latest, glide, echo, center
  const onRide = () => state.index === 0 && state.phase === 'hello' && !state.peek && !!games[state.level.id]
  const active = () => onRide() && state.mode === 'ride' && state.made[0] && !state.queued
  function start() {
    row.replaceChildren()
    row.hidden = true
    zone = state.level.id
    held = slot = undefined
    mask = turn = age = 0
    latest = 0
    actions = []
    started = state.made[0]
    joined = false
    echo = []
    glide = 0
    if (!onRide()) return
    const [kind, name] = games[zone]
    const count = zone === 'peaks' ? 1 : zone === 'castle' ? 6 : 3
    for (let i = 0; i < count; i++) {
      const b = document.createElement('button')
      b.setAttribute(
        'aria-label',
        kind === 'passenger' ? 'Pick up ' + names[i] : name + (count === 1 ? '' : ' ' + (i + 1)),
      )
      b.innerHTML = icon(kind, i % 3)
      if (zone === 'castle') b.style.setProperty('--tint', colors[i])
      else if (['hills', 'pond'].includes(zone)) b.style.filter = 'hue-rotate(' + i * 75 + 'deg)'
      b.onclick = (e) => {
        if (!e.detail) select(i)
      }
      row.append(b)
    }
  }
  function select(i) {
    if (!active()) return
    const b = row.children[i]
    if (!b) return
    const r = b.getBoundingClientRect()
    const x = r.left + r.width / 2,
      y = r.top + r.height / 2
    const reset = age - latest > 0.71
    if (!joined) audio.answered()
    joined = true
    game.stay()
    turn++
    latest = age
    const j = zone === 'peaks' ? turn % 3 : i % 3
    const p = { i, j, x: x / innerWidth, y: y / innerHeight, born: age }
    actions.push(p)
    if (actions.length > 8) actions.shift()
    const all = (1 << row.children.length) - 1
    if (mask === all && reset) {
      mask = 0
      for (const item of row.children) item.classList.remove('lit')
    }
    const adding = mask !== all
    mask |= 1 << i
    if (!reduce.matches)
      b.firstElementChild.animate([{ scale: 1 }, { scale: 0.73 }, { scale: 1.16 }, { scale: 1 }], {
        duration: 420,
      })
    switch (zone) {
      case 'bay':
        audio.pop()
        fx.burst(x, y, 'bubble', 4)
        break
      case 'hills':
        audio.twinkle(i + 1)
        b.classList.add('lit')
        break
      case 'candy':
        audio.munch()
        break
      case 'peaks':
        audio.jump()
        break
      case 'canyon':
        b.classList.add('lit')
        if (mask === all) audio.whistle()
        else audio.hello(i)
        break
      case 'pond':
        audio.chirp([176, 261, 392][i])
        echo.push({ time: age + 0.51, key: i * 2 + 1 })
        break
      case 'sky':
        audio.twinkle(i + 3)
        b.classList.add('lit')
        break
      case 'castle':
        audio.twinkle(i + 1)
        b.classList.add('lit')
        fx.burst(x, y, 'star', 3)
        break
    }
    if (adding && mask === all && zone !== 'peaks') {
      game.finishTandem()
      fx.burst(x, y, zone === 'castle' ? 'confetti' : 'heart', 7)
      if (zone === 'castle' && !album.stamps(state.level)[2].found) album.earn(state.level, 2, [x, y])
    }
  }
  row.onpointerdown = (e) => {
    const b = e.target.closest('button')
    if (!b || !active() || held !== undefined) return
    held = e.pointerId
    row.setPointerCapture(held)
    slot = [...row.children].indexOf(b)
    select(slot)
  }
  row.onpointermove = (e) => {
    if (held !== e.pointerId || !e.buttons || !active()) return
    const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('#tandem button')
    if (!b) return
    const to = [...row.children].indexOf(b)
    while (slot !== to) {
      slot += Math.sign(to - slot)
      select(slot)
    }
  }
  function release() {
    held = undefined
  }
  row.onpointerup = row.onpointercancel = row.onlostpointercapture = release
  window.addEventListener('blur', release)
  function step(dt, unit, kid, dad, pal) {
    const show = active()
    if (row.hidden === show) row.hidden = !show
    if (!show) return 0
    age += dt
    center = [kid, dad, pal]
    while (echo.length && age >= echo[0].time) {
      audio.twinkle(echo.shift().key)
      fx.burst(dad[0], dad[1] - unit * 1.32, 'music', 2)
    }
    if (held !== undefined && (zone === 'peaks' || zone === 'pond') && age - latest > 0.74) select(slot)
    // Keeping a balloon aloft raises everyone together. A choice of color
    // brings the bikes to one of three different heights.
    const last = actions.at(-1)
    if (!last || reduce.matches) return 0
    const t = age - latest
    glide += ((last.j + 1) * 0.51 - glide) * (1 - Math.exp(-dt * 4))
    if (zone === 'sky') return glide * smooth((5.8 - t) / 1.3)
    if (zone === 'bay') return glide * 0.77 * smooth((4.8 - t) / 1.3)
    if (zone === 'pond') return 0.94 * sin(Math.PI * clamp((t - 0.48) / 0.48))
    if (zone === 'canyon') return 0.37 * Math.abs(sin(t * 10)) * smooth((1.91 - t) / 0.65)
    return 0.79 * sin(Math.PI * clamp((t - 0.54) / 0.62))
  }
  // The rainbow is a bridge under the wheels. Draw it with the scenery.
  function paintRoad(scenery, w, h) {
    if (zone !== 'castle' || !active() || !mask) return
    const ctx = scenery.getContext('2d')
    const u = Math.min(w, h),
      x = w * 0.5,
      y = h * 0.82
    ctx.save()
    ctx.scale(scenery.width / w, scenery.height / h)
    for (let i = 0; i < 6; i++)
      if (mask & (1 << i)) {
        ctx.beginPath()
        ctx.ellipse(x, y, w * (0.54 - i * 0.008), u * (0.145 - i * 0.022), 0, Math.PI, TAU)
        ctx.lineWidth = u * 0.024
        ctx.strokeStyle = colors[i]
        ctx.stroke()
      }
    ctx.restore()
  }
  const ctx = canvas.getContext('2d')
  function paint(w, h, unit) {
    if (!active() || !center || !actions.length) return
    const u = Math.min(w, h)
    const t = reduce.matches ? 0 : age
    const [kid] = center
    function picture(kind, x, y, d, i = 0, angle = 0) {
      const img = sprite(kind, i)
      if (!img.naturalWidth) return
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(angle)
      ctx.drawImage(img, -d / 2, -d / 2, d, d)
      ctx.restore()
    }
    ctx.save()
    const ink = (x, y, r, c) => {
      ctx.beginPath()
      ctx.arc(x, y, r, 0, TAU)
      ctx.fillStyle = c
      ctx.fill()
    }
    if (zone === 'canyon') {
      const x = w * (0.39 + 0.4 * smooth((age - latest) / 2.8)),
        y = h * 0.75
      ctx.lineWidth = u * 0.015
      ctx.strokeStyle = '#742965'
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x - u * 0.34, y)
      ctx.stroke()
      for (let i = 0; i < 3; i++)
        if (mask & (1 << i)) {
          const px = x - i * u * 0.159
          ctx.fillStyle = colors[i * 2]
          ctx.fillRect(px - u * 0.074, y - u * 0.037, u * 0.148, u * 0.078)
          for (const s of [-1, 1]) ink(px + s * u * 0.045, y + u * 0.038, u * 0.024, '#321863')
          const img = passengers[i]
          if (img.naturalWidth) ctx.drawImage(img, px - u * 0.068, y - u * 0.156, u * 0.136, u * 0.136)
        }
    }
    for (const p of actions) {
      const { i, j } = p
      const life = age - p.born
      const [hx, hy] = center[j]
      const a = reduce.matches ? 1 : smooth(life / 0.68)
      const arc = sin(Math.PI * a)
      const fromX = p.x * w,
        fromY = p.y * h
      const move = (x, y) => [fromX + (x - fromX) * a, fromY + (y - fromY) * a - arc * u * 0.16]
      const d = u * 0.16
      if (zone === 'sky' || zone === 'bay') {
        if (actions.findLast((q) => q.i === i) !== p) continue
        const x = kid[0] + unit * (i * 1.1 - 1)
        if (zone === 'bay') {
          const [px, py] = move(
            Math.max(d * 0.52, x),
            kid[1] + unit * (2.29 + i * 0.25 + 0.17 * sin(t * 6 + i)),
          )
          picture('fish', px, py, d * (1 - i * 0.066), i, 0.16 * sin(t * 6))
        } else {
          const [px, py] = move(
            Math.max(d * 0.5, Math.min(w - d * 0.5, hx + unit * (j === 2 ? 0.83 : -0.92))),
            Math.max(d, hy - unit * (2.45 + 0.21 * cos(t * 3 + i))),
          )
          ctx.beginPath()
          ctx.moveTo(px, py)
          ctx.quadraticCurveTo(px + unit * 0.22 * sin(t * 4), py + unit * 0.94, hx, hy - unit * 1.09)
          ctx.lineWidth = 2
          ctx.strokeStyle = '#ffffff'
          ctx.stroke()
          picture('balloon', px, py, d, i, 0.08 * sin(t * 5))
        }
        continue
      }
      if (life > 1.35) continue
      const y = hy - unit * (j === 2 ? 1.45 : 1.32)
      const [x1, y1] = move(hx, y)
      if (a >= 1 && !p.caught) {
        p.caught = true
        fx.burst(hx, y, zone === 'peaks' ? 'bubble' : zone === 'pond' ? 'music' : 'heart', 3)
      }
      const size = d * smooth((1.35 - life) / 0.43)
      switch (zone) {
        case 'peaks': {
          // Catch and throw the snowball back to Oliver.
          const b = reduce.matches ? 0 : smooth((life - 0.65) / 0.68)
          const x = x1 + (kid[0] - x1) * b,
            y2 = y1 + (kid[1] - unit * 1.4 - y1) * b - u * 0.19 * sin(Math.PI * b)
          ink(x, y2, size * 0.35, '#80b6ff')
          ink(x, y2 - size * 0.03, size * 0.33, 'white')
          picture('flakes', x, y2, size * 0.49, 0, t * 2)
          break
        }
        case 'hills':
          picture('bee', x1, y1, size, i, 0.16 * cos(t * 12))
          break
        case 'candy':
          picture('iceCream', x1, y1, size, i, 0.23 * sin(t * 5))
          break
        case 'pond':
          picture('frog', x1, y1, size, i, 0.23 * sin(t * 5))
          break
        case 'castle':
          picture('crown', x1, y1, size, i % 3)
          break
      }
    }
    ctx.restore()
  }
  const passengers = [0, 1, 2].map((i) => {
    const img = new Image()
    img.src =
      'data:image/svg+xml;charset=utf-8,' +
      encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 70 70">' +
          face(i) +
          '</svg>',
      )
    return img
  })
  return {
    start,
    step,
    paint,
    paintRoad,
    release,
    waiting: () => active() && started && !joined,
    hint() {
      if (!active() || joined || age < 0.88 || (!started && age > 3.8) || (started && age % 6 > 4.3)) return
      return row.querySelector('button')?.getBoundingClientRect()
    },
  }
}
