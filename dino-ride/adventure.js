import { challenge } from './levels.js'
import { project } from './projects.js'
import { sprite } from './pictures.js'
import { sin, cos, TAU, smooth, clamp } from './toys.js'

// The child's project is also the control for the scene and the finished toy.
const scenes = {
  valley: 'Launch a rocket',
  bay: 'Surf the wave',
  hills: 'Grow a garden',
  peaks: 'Roll a snowball',
  candy: 'Decorate a cake',
  canyon: 'Drive a train',
  pond: 'Conduct the frog choir',
  sky: 'Fly the balloon',
  cave: 'Play the xylophone',
  castle: 'Paint a rainbow',
}
const stripes = ['#ff3b77', '#ff9a23', '#ffed42', '#62e849', '#12dbf7', '#9168fa']
const gems = ['#24eace', '#ff5ab0', '#9e71ff']
export function adventure(canvas, puppet, game, audio, fx, reduce, outing) {
  const ctx = canvas.getContext('2d')
  const { state } = game
  const toys = []
  let level, age, turns, active, drag, held, drift, key, choice, steering, stage
  let homeX, homeY, x, y, w, h, u, road, t, pulse
  function resize(width, height, base) {
    w = width
    h = height
    u = Math.min(w, h)
    road = h * base

    homeX = w * (w / h < 0.8 ? 0.36 : 0.17)
    homeY = h * (w / h < 0.8 ? 0.25 : 0.42)
    if (drag === undefined) {
      x = homeX
      y = homeY
    }
  }
  const board = puppet.parentElement
  function update() {
    stage = state.mode === 'win' ? 3 : state.index + Number(state.made[state.index])
    board.classList.toggle('built', !game.canCollect())
    board.dataset.level = level
    puppet.innerHTML = project(level, stage, choice)
  }
  function build() {
    update()
    if (!reduce.matches) puppet.animate([{ scale: 0.88 }, { scale: 1.08 }, { scale: 1 }], { duration: 480 })
  }
  function release() {
    drag = undefined
    held = false
    board.style.removeProperty('--lean')
    board.style.removeProperty('--float')
    board.style.removeProperty('--drive')
  }
  function reset() {
    release()
    toys.length = 0
    turns = drift = choice = steering = 0
    age = 9
    key = 0
    active = false
    x = homeX
    y = homeY
    level = state.level.id
    puppet.setAttribute('aria-label', scenes[level])
    update()
  }
  function trigger(note) {
    if (state.mode !== 'ride' && state.mode !== 'win') return
    if (!active || age > 0.09) turns++
    key = note ?? (turns - 1) % 3
    age = 0
    active = true
  }
  function steer(e) {
    const b = board.getBoundingClientRect()
    const px = clamp((e.clientX - b.left) / b.width)
    const py = clamp((e.clientY - b.top) / b.height)
    x = e.clientX
    y = e.clientY
    steering = 1 - py
    if (!reduce.matches) {
      board.style.setProperty('--lean', (px - 0.5) * (level === 'bay' ? 38 : 17) + 'deg')
      board.style.setProperty('--float', (py - 0.5) * (level === 'sky' ? 48 : 13) + '%')
      if (level === 'canyon' || level === 'bay') board.style.setProperty('--drive', (px - 0.5) * 43 + '%')
    }
    if (['cave', 'candy', 'pond', 'castle'].includes(level)) {
      const note = Math.min(5, Math.floor(px * 6))
      if (note !== choice) {
        choice = note
        update()
        if (level === 'pond') audio.chirp(224 + note * 46)
        if (level === 'castle') {
          fx.burst(x, y, 'star', 4)
          audio.twinkle(note)
        }
        if (level === 'cave') audio.twinkle(note)
      }
    }
  }
  function play(reach = false) {
    if (state.mode !== 'ride' && state.mode !== 'win') return
    if (game.join()) return
    if (game.canCollect() && state.phase !== 'hello') {
      const goal = challenge(state.level, state.index, state.path)
      if (!reach && goal.targets > 1) {
        const box = board.getBoundingClientRect()
        const slot = Math.min(goal.targets - 1, Math.floor(clamp((x - box.x) / box.width) * goal.targets))
        if (state.hits.includes(slot)) {
          const next = board.querySelector('#activity button:enabled')
          if (!reduce.matches) next?.animate([{ scale: 1 }, { scale: 1.2 }, { scale: 1 }], { duration: 430 })
          audio.twinkle(slot)
          return
        }
        game.touch(slot)
      } else game.playToy(goal.kind)
      return
    }
    trigger()
    game.pedal()
    if (!['cave', 'pond', 'candy', 'castle'].includes(level)) choice = (choice + 1) % 6
    update()
    if (state.phase === 'waiting') game.greet()
    if (state.mode === 'win') game.encore()
    if (!reduce.matches) puppet.animate([{ scale: 1 }, { scale: 1.12 }, { scale: 1 }], { duration: 390 })
    const effect =
      { bay: 'bubble', hills: 'heart', pond: 'music', candy: 'candy', castle: 'confetti', cave: 'music' }[
        level
      ] ?? 'star'
    fx.burst(x, y, effect, level === 'castle' ? 21 : 5)
    if (level === 'pond') audio.chirp(224 + choice * 46)
    else if (level === 'bay') audio.pop()
    else if (level === 'cave') audio.twinkle(choice)
    else audio.twinkle((turns + state.index) % 8)
  }
  board.addEventListener('pointerdown', (e) => {
    // The pieces have their own sweep and hold controls. Do not send a
    // second tap to a dinosaur standing behind the last piece.
    if (!puppet.contains(e.target)) return
    if (drag !== undefined) return
    drag = e.pointerId
    held = true
    drift = 0
    steer(e)
    puppet.setPointerCapture(drag)
    play()
  })
  board.addEventListener('pointermove', (e) => {
    if (drag !== e.pointerId) return
    drift += Math.hypot(e.clientX - x, e.clientY - y)
    steer(e)
    if (drift > u * 0.17 && age > 0.18) {
      drift = 0
      play()
    }
  })
  board.onlostpointercapture = board.onpointercancel = (e) => {
    if (e.pointerId === drag) release()
  }
  board.onpointerup = (e) => {
    if (e.pointerId !== drag) return
    release()
    const pal = document.getElementById('friend').getBoundingClientRect()
    if (
      pal.width &&
      e.clientX >= pal.left - 12 &&
      e.clientX <= pal.right + 12 &&
      e.clientY >= pal.top - 12 &&
      e.clientY <= pal.bottom + 12
    )
      game.greet()
  }
  puppet.onclick = (e) => {
    if (!e.detail) play()
  }
  function step(dt, time) {
    t = reduce.matches ? 0 : time
    age += dt
    if (held && age > 0.74) play(true)
    if (!held) {
      const follow = reduce.matches ? 1 : 1 - Math.exp(-7 * dt)
      x += (homeX - x) * follow
      y += (homeY - y) * follow
      steering *= 1 - follow
    }
    if (!active) return 0
    if (!held && age > 4.15) active = false
    pulse = reduce.matches ? 0 : smooth(age / 0.32) * smooth((2.72 - age) / 1.13)
    if (reduce.matches) return 0
    // Extra lift is shared by both bikes, independently of the jump control.
    if (level === 'sky') return Math.max(steering * 1.31, pulse * 1.13)
    if (level === 'bay') return Math.max(steering * 1.06, pulse * (0.45 + 0.24 * sin(t * 4)))
    if (level === 'valley') return pulse * (stage === 3 ? 1.21 : 0.42)
    if (level === 'pond') return pulse * Math.abs(sin(age * 4)) * (0.57 + choice * 0.11)
    if (level === 'castle') return pulse * (0.57 + 0.26 * sin(age * 3))
    if (level === 'peaks') return pulse * smooth(1 - Math.abs(age - 1.32) * 1.43)
    if (level === 'cave') return pulse * (0.19 + 0.1 * choice)
    if (level === 'hills') return pulse * (0.34 + 0.25 * sin(t * 5))
    if (level === 'canyon') return pulse * Math.abs(sin(t * 9)) * 0.23
    if (level === 'candy') return pulse * Math.abs(sin(age * 6)) * 0.74
    return 0
  }

  function put(name, px, py, d, angle = 0, variant = 0) {
    const image = sprite(name, variant)
    if (!image.naturalWidth) return
    if (ctx.globalAlpha > 0.4) toys.push({ name, px, py, r: Math.max(24, d * 0.55) })
    ctx.save()
    ctx.translate(px, py)
    ctx.rotate(angle)
    ctx.drawImage(image, -d / 2, -d / 2, d, d)
    ctx.restore()
  }
  function dot(px, py, r, color) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(px, py, r, 0, TAU)
    ctx.fill()
  }
  function line(color, weight) {
    ctx.strokeStyle = color
    ctx.lineWidth = weight
    ctx.stroke()
  }
  // Keep the wheels in the same world as the toy the child has just built.
  function path() {
    const y = road + u * 0.035
    const width = u * 0.095
    if (level === 'castle') {
      for (let i = 0; i < 6; i++) {
        ctx.beginPath()
        for (let j = 0; j <= 30; j++) {
          const px = (j * w) / 30
          ctx.lineTo(px, y + u * (i * 0.018 - 0.046) - sin((j / 30) * Math.PI) * u * 0.12 * pulse)
        }
        line(stripes[i], u * 0.02)
      }
    } else if (level === 'canyon') {
      ctx.fillStyle = '#985137'
      for (let px = -(t * width * 3) % width; px < w; px += width)
        ctx.fillRect(px, y - width * 0.65, width * 0.39, width * 1.3)
      for (const dir of [-1, 1]) {
        ctx.fillStyle = '#736477'
        ctx.fillRect(0, y + dir * width * 0.36, w, width * 0.19)
        ctx.fillStyle = '#fff2c9'
        ctx.fillRect(0, y + dir * width * 0.36, w, width * 0.06)
      }
    } else if (level === 'cave' || level === 'candy') {
      for (let i = 0; i < 12; i++) {
        ctx.fillStyle = stripes[i % 6]
        const lift =
          level === 'cave' ? 0.6 + (choice === i % 6 ? 0.65 : 0) : 0.58 + 0.36 * Math.abs(sin(t * 6 + i))
        ctx.beginPath()
        ctx.roundRect((i * w) / 12, y - width * lift * 0.5, w / 12 - 1, width * lift, width * 0.18)
        ctx.fill()
      }
    } else if (level === 'peaks') {
      for (let i = 0; i < 24; i++) {
        dot((i * w) / 23, y + width * 0.24, width * (0.47 + sin(t * 3 + i * 0.5) * 0.13), '#f6fdff')
      }
    }
  }
  // Leave each piece in the world as it is added. The matching full
  // scene takes over once the last piece is in place.
  function building(kid) {
    const { kind } = challenge(state.level, state.index, state.path)
    const r = u * 0.126
    const hits = state.hits
    let prior
    for (const [n, id] of hits.entries()) {
      const px = w * (0.19 + 0.3 * id)
      const py = road + u * 0.088
      const s = reduce.matches ? 1 : smooth(age / 0.36 + n * 0.08)
      switch (kind) {
        case 'star': {
          const y = py - u * (0.04 + 0.084 * (id % 2))
          if (prior) {
            ctx.beginPath()
            ctx.moveTo(...prior)
            ctx.lineTo(px, y)
            line('#ffdc44', 0.015 * u)
          }
          put('star', px, y, r, 0, id)
          prior = [px, y]
          break
        }
        case 'fish':
        case 'bubbles':
          put(
            'fish',
            px + r * 0.6 * sin(t * 4 + id),
            py - r * 0.85 * Math.abs(sin(t * 3 + id)),
            r * 1.33,
            0.34 * cos(t * 3 + id),
            id,
          )
          break
        case 'flakes':
          dot(px, py - r * 0.31, r * 0.56, '#fff')
          put('flakes', px, py - r * 0.31, r * 0.79, t, id)
          break
        case 'iceCream':
          put(kind, kid[0] - u * 0.1 + n * r * 0.74, py - r * 0.62, r * 1.22, 0.13 * sin(t * 4 + id), id)
          break
        case 'kite': {
          const x = px + 0.32 * r * sin(t * 4 + id),
            y = h * 0.38 - r * 0.34 * cos(t * 2 + id)
          ctx.beginPath()
          ctx.moveTo(...kid)
          ctx.quadraticCurveTo(x, kid[1], x, y)
          line('#fff', u * 0.009)
          put(kind, x, y, r * 1.27, -0.25, id)
          break
        }
        case 'bee':
        case 'flower':
          put('flower', px, py - r * 0.36, r * 1.18)
          put('bee', px + 0.32 * r * sin(t * 4), py - r * 1.34, r * 0.86, 0.16 * sin(t * 5))
          break
        case 'frog':
          put(kind, px, py - 0.18 * u * Math.abs(sin(t * 3 + id)), r * 1.12)
          break
        case 'balloon':
        case 'rocket':
          if (!n)
            put(
              kind,
              w * 0.78,
              road - u * (0.2 + 0.12 * hits.length * s),
              r * (1 + hits.length * 0.29),
              0,
              hits.length % 3,
            )
          break
        case 'fireflies':
          put(kind, px, py - u * (0.22 + 0.09 * cos(4 * t + id)), r * 1.2, 0, id)
          break
        case 'flag':
          put(kind, px, py - r * 0.9, r * 1.23, 0.18 * sin(t * 6), id)
          break
        case 'drums':
        case 'crystals':
        case 'notes':
          put('notes', w * (0.24 + 0.25 * n), py - r * (0.3 + 0.5 * sin(t * 4 + n)), r, 0.23 * sin(t * 3))
          break
        default:
          put(kind, w * (0.32 + 0.34 * n), py - r * 0.41, r, 0, id)
      }
    }
  }
  // Light travels from the child's finger to each part of the landscape.
  function paintScene(kid, dad) {
    const r = u * 0.14
    const focusX = x / w
    const p = reduce.matches ? 0.42 : clamp(age / 2.4)
    const count = Math.min(3, state.index + 1)
    switch (level) {
      case 'valley':
        for (let i = 0; i < 6; i++) {
          ctx.beginPath()
          ctx.moveTo(x, y + i * 4)
          ctx.bezierCurveTo(
            w * 0.52,
            -h * 0.08 + i * 6,
            w * 0.77,
            h * 0.63 + i * 5,
            w * 1.1,
            h * 0.18 + i * 6,
          )
          line(stripes[i], u * 0.014)
        }
        for (let i = 0; i < 5; i++) {
          const a = (i * 0.2 + t * 0.18) % 1,
            b = 1 - a
          const px = b ** 3 * x + 3 * b * b * a * w * 0.52 + 3 * b * a * a * w * 0.77 + a ** 3 * w * 1.1
          const py = b ** 3 * y - 3 * b * b * a * h * 0.08 + 3 * b * a * a * h * 0.63 + a ** 3 * h * 0.18
          put('star', px, py + 10, r * (0.68 + 0.19 * sin(t * 6 + i)), a * TAU)
        }
        if (stage === 3)
          put('rocket', x + (w * 1.13 - x) * p, y * (1 - p) - sin(p * Math.PI) * h * 0.12, r * 1.5, 0.24)
        break
      case 'bay':
        for (let j = 0; j < 2; j++) {
          const top = road - u * (0.08 + 0.085 * pulse - 0.052 * j)
          ctx.beginPath()
          for (let i = 0; i <= 60; i++) {
            const px = (w * i) / 60
            const py = top + r * 0.16 * sin((px / r) * 2.2 + t * 4 + j * 2)
            if (!i) ctx.moveTo(px, py)
            else ctx.lineTo(px, py)
          }
          line('#f2ffff', u * 0.022)
          ctx.lineTo(w, road + u * 0.052)
          ctx.lineTo(0, road + u * 0.052)
          ctx.fillStyle = j ? '#28dcdedb' : '#00a2f3'
          ctx.fill()
        }
        for (let i = 0; i < 3; i++) {
          const a = (p * 1.38 + i * 0.324) % 1
          const leap = sin(a * Math.PI)
          put('fish', w * a, road - r * 0.6 - leap * (road - h * 0.33), r * 1.37, a * 1.5 - 0.75, i)
          dot(w * a - r * 0.42, road - r * 0.52 - leap * (road - h * 0.33), u * 0.018, '#fdffff')
        }
        break
      case 'hills':
      case 'canyon':
        for (let i = 0; i < 8; i++) {
          const px = (w * (i + 0.4)) / 8
          const wave = sin(t * 5 - i * 0.78)
          const bloom = reduce.matches ? 1 : smooth((age - Math.abs(px / w - focusX) * 0.55) / 0.44)
          const height = (level === 'hills' ? 1.16 + wave * 0.25 : 1.72 + wave * 0.6) * r * bloom
          if (level === 'hills') {
            ctx.beginPath()
            ctx.moveTo(px, road)
            ctx.quadraticCurveTo(px - r * 0.18, road - height * 0.51, px, road - height)
            line('#289a53', u * 0.021)
            put('flower', px, road - height, r * 1.16 * bloom, wave * 0.28)
            if (i % 3 === 1) put('bee', px + r * 0.5 * wave, road - height - r * 0.69, r * 0.72, 0.25 * wave)
          } else put('cactus', px, road - height * 0.46, height, wave * 0.34)
        }
        break
      case 'peaks':
        for (let i = 0; i < count; i++) {
          const px = w * (0.14 + i * 0.33)
          const a = clamp(p * 2.33 - i * 0.24)
          if (a < 1 && !reduce.matches) {
            const radius = r * (0.16 + 0.55 * a)
            dot(x + (px - x) * a, road - radius, radius, '#efffff')
            put('flakes', x + (px - x) * a, road - radius, radius * 1.48, a * TAU)
          } else put('snowman', px, road - r * 1.93, r * 2.85, sin(t * 3 + i) * 0.14)
        }
        for (let i = 0; i < 14; i++)
          put('flakes', (w * (i + 0.5)) / 14, h * ((t * 0.39 + i * 0.427) % 1), r * 0.42, t + i, i % 3)
        break
      case 'candy':
        for (let i = 0; i < 6; i++) {
          const a = (i / 6 + t * 0.23) % 1
          const height = Math.abs(sin(a * TAU * 1.5))
          put(
            'candy',
            w * a,
            road - r * 0.42 - height * (road - h * 0.24),
            r * (i % 2 ? 1.04 : 0.84),
            a * TAU * 3,
          )
        }
        break
      case 'pond':
        ctx.fillStyle = '#27227366'
        ctx.fillRect(0, 0, w, h)
        for (let i = 0; i < 5; i++) {
          const px = w * (0.1 + i * 0.2)
          ctx.fillStyle = '#48df88'
          ctx.beginPath()
          ctx.ellipse(px, road - r * 0.38, r * 0.87, r * 0.27, 0, 0.23, TAU - 0.23)
          ctx.lineTo(px, road - r * 0.38)
          ctx.fill()
          const hop = Math.max(0, sin(t * 4 - i * 1.35))
          put('frog', px, road - r * (0.82 + hop * 1.64), r * 1.22, hop * 0.26)
        }
        for (let i = 0; i < 27; i++) {
          const px = w * (1 + sin(i * 42 + t * 0.57)) * 0.5,
            py = h * (0.43 + 0.31 * cos(i * 23 + t * 0.68))
          dot(px, py, u * 0.024, '#fff63655')
          dot(px, py, u * 0.009, '#ffffa9')
        }
        break
      case 'sky':
        if (state.phase === 'hello') break
        for (const [i, [ax, ay]] of [kid, dad].entries()) {
          const px =
            ax + u * (i ? 0.23 : -0.21) + r * 0.2 * sin(t * 3) + (held ? (focusX - 0.5) * r * 1.5 : 0)
          const py = Math.max(h * 0.17, ay - r * 2.3)
          ctx.beginPath()
          ctx.moveTo(ax, ay)
          ctx.lineTo(px, py)
          line('#653273', u * 0.007)
          put('balloon', px, py, r * 1.94, 0, i + 1)
        }
        break
      case 'cave':
        for (let i = 0; i < 7; i++) {
          const px = (w * (i + 0.5)) / 7
          const n = i % 3
          const height = r * ((n === key ? 2.16 : 1.1) + sin(i + t * 4) * 0.25)
          ctx.beginPath()
          ctx.moveTo(x, y)
          ctx.lineTo(px, road)
          line(gems[n] + '88', n === key ? u * 0.043 : u * 0.012)
          put('crystals', px, road - height * 0.47, height, 0.19 * sin(i + t * 2), n)
        }
        break
      case 'castle':
        for (let i = 0; i < 6; i++) {
          ctx.beginPath()
          ctx.arc(
            w * 0.5,
            road,
            Math.min(h * 0.59, w * 0.48) - i * u * 0.031,
            Math.PI,
            Math.PI * (1.01 + 0.99 * (reduce.matches ? 1 : smooth(age / 0.6))),
          )
          line(stripes[i], u * 0.032)
        }
        for (let i = 0; i < 12; i++) {
          const px = ((i + 0.5) * w) / 12
          const py = h * (0.17 + 0.13 * sin((Math.PI * px) / w)) + 0.03 * u * sin(t * 3 + i)
          ctx.fillStyle = stripes[i % 6]
          ctx.beginPath()
          ctx.moveTo(px - w / 24, py)
          ctx.lineTo(px + w / 24, py)
          ctx.lineTo(px, py + r * 0.78)
          ctx.fill()
        }
        break
    }
  }
  function paint(kid, dad) {
    toys.length = 0
    ctx.save()
    ctx.scale(canvas.width / w, canvas.height / h)
    if (outing.visible()) {
      outing.draw(w, h, road)
      ctx.restore()
      return
    }
    if (state.pedal > 0 && !reduce.matches) {
      for (let i = 0; i < 13; i++) {
        const px = w * (1 - ((t * 1.6 + i * 0.317) % 1))
        const py = road + u * (i * 0.028 - 0.2)
        ctx.fillStyle = '#ffffddc9'
        ctx.fillRect(px, py, u * (0.09 + (i % 3) * 0.05), u * 0.009)
      }
    }
    if (game.canCollect() && state.hits.length) {
      building(kid)
    } else if (active && (stage > state.index || state.phase === 'hello' || state.mode === 'win')) {
      ctx.globalAlpha = reduce.matches ? 0.76 : smooth((4.15 - age) / 1.73)
      if (age < 4.15 || reduce.matches) {
        paintScene(kid, dad)
        path()
      }
    }
    ctx.restore()
  }
  return {
    resize,
    reset,
    build,
    update,
    trigger,
    release,
    step,
    paint,
    catchToy(x, y) {
      if (!game.canCollect()) return false
      for (const { name, px, py, r } of toys) {
        if (Math.hypot(x - px, y - py) > r) continue
        const before = state.hits.length
        game.playToy(name)
        if (state.hits.length > before) return true
      }
      return false
    },
    get active() {
      return active
    },
  }
}
