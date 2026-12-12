import { sprite } from './pictures.js'
import { sin, cos, TAU, smooth, clamp } from './toys.js'

// The small picture a child touches comes to life at the side of the trail.
// Its big counterpart is a puppet. Drag it to conduct the scene, or just
// press it repeatedly. The same scene also plays for a simple greeting.
const scenes = {
  valley: ['rocket', 'Fly the rocket'],
  bay: ['fish', 'Make a wave'],
  hills: ['bee', 'Help the bee grow flowers'],
  peaks: ['snowman', 'Roll a snowball'],
  candy: ['candy', 'Bounce the sweets'],
  canyon: ['cactus', 'Do the cactus dance'],
  pond: ['frog', 'Call the fireflies'],
  sky: ['balloon', 'Fly the bikes'],
  cave: ['crystals', 'Play the crystal lights'],
  castle: ['crown', 'Make a rainbow parade'],
}
const stripes = ['#ff3b77', '#ff9a23', '#ffed42', '#62e849', '#12dbf7', '#9168fa']
const gems = ['#24eace', '#ff5ab0', '#9e71ff']
export function adventure(canvas, puppet, game, audio, fx, reduce) {
  const ctx = canvas.getContext('2d')
  const { state } = game
  const toys = []
  let level, kind, age, turns, active, drag, held, drift, key
  let homeX, homeY, x, y, size, w, h, u, road, t, pulse
  function resize(width, height, base) {
    w = width
    h = height
    u = Math.min(w, h)
    road = h * base
    if (w / h < 0.61) {
      size = Math.min(w * 0.285, h * 0.121)
      homeX = w * 0.22
      homeY = h * 0.335
    } else if (w / h < 1.46) {
      // On tablets Dad's head fills the space below the activity buttons.
      size = Math.min(w * 0.16, h * 0.164)
      homeX = w * 0.306
      homeY = h * 0.86
    } else {
      size = h * 0.268
      homeX = size * 0.64
      homeY = Math.max(h * 0.53, 103 + size * 0.57)
    }
    if (!drag) {
      x = homeX
      y = homeY
    }
    puppet.style.width = Math.max(56, size) + 'px'
  }
  function release() {
    drag = undefined
    held = false
  }
  function reset() {
    release()
    toys.length = 0
    turns = drift = 0
    age = 9
    key = 0
    active = false
    puppet.hidden = true
    x = homeX
    y = homeY
    level = state.level.id
    const [art, label] = scenes[level]
    kind = art
    puppet.setAttribute('aria-label', label)
    sprite(kind, 0)
    if (state.hugs || state.hits.length || state.stars.some(Boolean)) trigger()
  }
  function trigger(note) {
    if (state.mode !== 'ride') return
    if (!active || age > 0.09) turns++
    key = note ?? (turns - 1) % 3
    age = 0
    active = true
    puppet.hidden = false
  }
  function play() {
    if (state.mode !== 'ride') return
    trigger()
    game.pedal()
    game.playToy(kind)
    const effect =
      { bay: 'bubble', hills: 'heart', pond: 'music', candy: 'candy', castle: 'confetti', cave: 'music' }[
        level
      ] ?? 'star'
    fx.burst(x, y, effect, level === 'castle' ? 45 : 9)
    if (level === 'pond') audio.chirp(200 + key * 49)
    else if (level === 'bay') audio.pop()
    else if (level === 'cave') audio.prize(key, true)
    else audio.twinkle((turns + state.index) % 8)
  }
  puppet.onpointerdown = (e) => {
    if (drag !== undefined) return
    drag = e.pointerId
    puppet.setPointerCapture(drag)
    held = true
    drift = 0
    play()
  }
  puppet.onpointermove = (e) => {
    if (drag !== e.pointerId || state.mode !== 'ride') return
    const nx = Math.max(size * 0.4, Math.min(w - size * 0.4, e.clientX))
    const ny = Math.max(size * 0.4, Math.min(h - size * 0.4, e.clientY))
    drift += Math.hypot(nx - x, ny - y)
    x = nx
    y = ny
    if (drift > u * 0.2 && age > 0.18) {
      drift = 0
      play()
    }
  }
  puppet.onlostpointercapture = puppet.onpointercancel = (e) => {
    if (e.pointerId === drag) release()
  }
  puppet.onpointerup = (e) => {
    if (e.pointerId !== drag) return
    release()
    // Dropping any toy on a waiting friend is another way to say hello.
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
    if (!active) return 0
    t = reduce.matches ? 0 : time
    age += dt
    if (held && age > 0.72) play()
    if (!held) {
      const follow = reduce.matches ? 1 : 1 - Math.exp(-7 * dt)
      x += (homeX - x) * follow
      y += (homeY - y) * follow
    }
    puppet.style.left = x + 'px'
    puppet.style.top = y + 'px'
    pulse = reduce.matches ? 0 : smooth(age / 0.32) * smooth((2.72 - age) / 1.13)
    if (!pulse) return 0
    // Extra lift is shared by both bikes, independently of the jump control.
    if (level === 'sky') return pulse * 1.13
    if (level === 'bay') return pulse * (0.45 + 0.24 * sin(t * 4))
    if (level === 'canyon' || level === 'candy' || level === 'pond')
      return pulse * Math.abs(sin(age * (level === 'candy' ? 6 : 4))) * 0.74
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
    if (state.pedal > 0 && !reduce.matches) {
      for (let i = 0; i < 13; i++) {
        const px = w * (1 - ((t * 1.6 + i * 0.317) % 1))
        const py = road + u * (i * 0.028 - 0.2)
        ctx.fillStyle = '#ffffddc9'
        ctx.fillRect(px, py, u * (0.09 + (i % 3) * 0.05), u * 0.009)
      }
    }
    if (active) {
      ctx.globalAlpha = reduce.matches ? 0.76 : smooth((4.15 - age) / 1.73)
      if (age < 4.15 || reduce.matches) paintScene(kid, dad)
      ctx.globalAlpha = 1
      const a = sin(t * 3)
      const s = size * (1 + 0.13 * pulse)
      const py = y + a * u * 0.014
      ctx.beginPath()
      ctx.arc(x, py, s * 0.396, 0, TAU)
      ctx.fillStyle = '#fffbe177'
      ctx.fill()
      line('#ffffedf0', u * 0.009)
      put(kind, x, py, s, a * 0.13, key)
      for (let i = 0; i < 3; i++) {
        const angle = t * 0.85 + (i * TAU) / 3
        dot(x + s * 0.395 * cos(angle), py + s * 0.395 * sin(angle), u * 0.012, '#fff355')
      }
    }
    ctx.restore()
  }
  return {
    resize,
    reset,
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
