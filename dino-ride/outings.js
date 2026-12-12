import { clamp, smooth, sin, cos, TAU } from './toys.js'
import { drawings, sprite } from './pictures.js'
import { challenge } from './levels.js'
import { face, names } from './friends.js'
import { departure } from './ride.js'
import { duet } from './duet.js'

// At the first stop the whole landscape becomes a shared toy. Keep it
// behind the moving riders, with the same tap targets as the approach.
const skies = {
  valley: ['#141464', '#5838b3', '#0ea8e6'],
  bay: ['#40f7fa', '#078ed4', '#0b2875'],
  hills: ['#35beee', '#ffffb5', '#3ab747'],
  peaks: ['#112261', '#8868e9', '#76f6ec'],
  candy: ['#d54fbd', '#ffb893', '#e93982'],
  canyon: ['#392455', '#7a4257', '#53274a'],
  pond: ['#120d48', '#343a9f', '#05637d'],
  sky: ['#4675ff', '#ffafce', '#ffd698'],
  cave: ['#1c0c4a', '#2b237f', '#008dbd'],
  castle: ['#291473', '#994dbc', '#ef86ac'],
}
const paint = ['#ff497a', '#ff9a23', '#ffed45', '#62e849', '#12dbf7', '#9168fa']
const $ = (id) => document.getElementById(id)
export function outings(canvas, game, audio, fx, reduce) {
  const ctx = canvas.getContext('2d')
  const { state } = game
  const orbits = $('orbits')
  const keys = $('keys')
  for (const color of ['Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Purple']) {
    const key = document.createElement('button')
    key.setAttribute('aria-label', color + ' piano key')
    key.onclick = (e) => {
      if (!e.detail) play(key)
    }
    keys.append(key)
  }
  let age, time, taps, zone, last, pressed, depth, altitude
  let song, marked, launch, rocketX, rocketY, aimX, aimY
  const active = () => state.mode === 'ride' && state.index === 0 && state.phase === 'hello'
  const visible = () =>
    zone === state.level.id &&
    (state.mode === 'ride' || state.mode === 'paused') &&
    state.index === 0 &&
    ['hello', 'leave'].includes(state.phase)
  function start() {
    zone = state.level.id
    taps = []
    age = time = 0
    last = -1
    altitude = depth = 0.4
    song = duet()
    launch = state.revealed.length === 3 ? 0 : Infinity
    rocketX = aimX = 0.48
    rocketY = aimY = 0.25
    keys.children[marked]?.classList.remove('follow')
    marked = -1
    pressed = undefined
    orbits.replaceChildren()
    if (zone !== 'valley' && !state.peek) return
    const pictures = state.peek ? Array(3).fill(challenge(state.level, 0).kind) : ['planet', 'star', 'rocket']
    for (const [i, kind] of pictures.entries()) {
      const b = document.createElement('button')
      b.setAttribute('aria-label', 'Pop the ' + kind + ' bubble')
      b.innerHTML =
        '<svg viewBox="0 0 100 100" aria-hidden="true"><g transform="translate(21 21) scale(.58)">' +
        drawings[kind](i, 3, i) +
        '</g><path d="M15 37Q20 17 41 12" stroke="white" fill="none" stroke-width="7" stroke-linecap="round"/></svg>'
      b.onclick = (e) => {
        if (!e.detail) play(b)
      }
      if (state.peek) {
        b.setAttribute('aria-label', 'Find a hidden friend ' + (i + 1))
        b.innerHTML =
          '<svg viewBox="0 0 100 100" stroke-linejoin="round" aria-hidden="true">' +
          drawings[kind](i, 3, i) +
          '<g class="eyes"><ellipse fill="white" cx="36" cy="44" rx="15" ry="19"/><ellipse fill="white" cx="64" cy="44" rx="15" ry="19"/><circle fill="#421d49" cx="38" cy="44" r="8"/><circle fill="#421d49" cx="66" cy="44" r="8"/><path d="M40 67Q50 81 60 67" fill="none" stroke="#421d49" stroke-width="6" stroke-linecap="round"/></g></svg>'
      }
      if (state.revealed.includes(i)) uncover(b, i)
      orbits.append(b)
    }
  }
  function uncover(button, i) {
    button.disabled = true
    if (!state.peek) return
    const id = state.order[i]
    button.setAttribute('aria-label', 'Found ' + names[id])
    button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 70 70">' + face(id) + '</svg>'
  }
  function waiting() {
    if (!active()) return false
    if (state.peek || zone === 'valley') return state.revealed.length < 3
    return !state.made[0] || (zone === 'cave' && !song.played)
  }
  function play(button) {
    const r = button.getBoundingClientRect()
    tap(r.left + r.width / 2, r.top + r.height / 2, button)
  }
  // A big target has a forgiving edge, but a missed tap should still
  // play where the finger landed. Never take the *next* toy in the row.
  function nearby(row, x, y) {
    let nearest,
      best = Infinity
    for (const b of row.children) {
      const r = b.getBoundingClientRect()
      const d = Math.hypot(r.x + r.width / 2 - x, r.y + r.height / 2 - y)
      if (d < best && d < Math.max(35, r.width * 0.77)) {
        best = d
        nearest = b
      }
    }
    if (!nearest?.disabled) return nearest
  }
  function answer(dad) {
    if (state.queued) return
    const note = song.step(age)
    if (note !== undefined) {
      audio.twinkle(note)
      fx.burst(dad[0], dad[1] - Math.min(innerWidth, innerHeight) * 0.18, 'music', 2)
    }
    const next = song.prompt(age)
    if (next !== marked) {
      keys.children[marked]?.classList.remove('follow')
      keys.children[next]?.classList.add('follow')
      marked = next
    }
  }
  function flying() {
    return zone === 'valley' && !state.peek && state.revealed.length === 3
  }
  function aim(x, y) {
    aimX = clamp(x / innerWidth)
    aimY = clamp(y / innerHeight)
  }
  function tap(x, y, button, workshop = false) {
    if (!active() || button?.disabled || workshop) return
    const u = clamp(x / innerWidth),
      v = clamp(y / innerHeight)
    const key = Math.min(5, Math.floor(u * 6))
    if (zone === 'valley' || state.peek) {
      if (flying()) {
        aim(x, y)
        game.stay()
      }
      const target = button ?? nearby(orbits, x, y)
      if (target) {
        const i = [...orbits.children].indexOf(target)
        game.reveal(i)
        uncover(target, i)
        game.stay()
        if (state.peek) {
          audio.hello(state.order[i])
          if (state.revealed.length === 3) game.join()
          if (!reduce.matches)
            target.firstElementChild.animate([{ scale: 0.35 }, { scale: 1.14 }, { scale: 1 }], {
              duration: 440,
            })
        } else {
          game.playToy('planet')
          if (flying()) {
            launch = age
            rocketX = u
            rocketY = v
            audio.jump()
          }
        }
        const rect = target.getBoundingClientRect()
        fx.burst(rect.x + rect.width / 2, rect.y + rect.height / 2, 'star', 6)
      }
    } else if (zone === 'cave') {
      if (button || y >= keys.getBoundingClientRect().top) {
        song.press(key, age)
        game.stay()
        game.playToy('crystals')
        if (song.cheer === age) {
          audio.chirp(390)
          fx.burst(x, y, 'heart', 8)
        }
      }
    } else if (!workshop && game.canCollect()) {
      const row = $('activity')
      const hit = nearby(row, x, y)
      if (hit) game.touch([...row.children].indexOf(hit))
    }
    if (!state.peek && (zone === 'bay' || zone === 'sky')) {
      depth = clamp((0.79 - v) / 0.58)
      if (!workshop) game.stay()
    }
    if (age - last < 0.11 && (zone !== 'cave' || taps.at(-1)?.key === key)) return true
    last = age
    taps.push({ u, v, key, born: age })
    if (taps.length > 8) taps.shift()
    if (zone === 'canyon') audio.whistle()
    else if (zone === 'valley' || zone === 'bay') audio.pop()
    else if (zone === 'pond') audio.chirp(236 + key * 54)
    else if (zone === 'cave') {
      audio.twinkle(key)
    } else audio.twinkle(key + 1)
    return true
  }
  // Listen before the ordinary target. The press that starts the greeting
  // cannot pop something that hasn't appeared yet.
  $('valley').addEventListener(
    'pointerdown',
    (e) => {
      if (pressed === e.pointerId) pressed = undefined
      if (!active()) return
      const orb = e.target.closest('#orbits button')
      const toy = e.target.closest('#workshop')
      if (!toy && !orb && !e.target.closest('#friend, #actors, #keys')) return
      if (orb) orbits.setPointerCapture(e.pointerId)
      tap(e.clientX, e.clientY, orb ?? e.target.closest('#keys button'), !!toy)
      // The workshop has its own swept target detection.
      if (!toy) pressed = e.pointerId
    },
    true,
  )
  $('valley').addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerId !== pressed || !active() || !e.buttons) return
      if (flying()) aim(e.clientX, e.clientY)
      if (!state.peek && (zone === 'bay' || zone === 'sky'))
        depth = clamp((0.79 - e.clientY / innerHeight) / 0.58)
      if (zone !== 'cave' && age - last < 0.11) return
      const p = taps.at(-1)
      if (!p) return
      if (
        zone === 'cave'
          ? p.key === Math.floor((6 * e.clientX) / innerWidth)
          : Math.hypot(p.u - e.clientX / innerWidth, p.v - e.clientY / innerHeight) <= 0.105
      )
        return
      if (e.target === orbits) {
        const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest('#orbits button')
        if (hit) tap(e.clientX, e.clientY, hit)
      } else tap(e.clientX, e.clientY)
    },
    true,
  )
  function blend(duration) {
    return smooth(age / duration) * (state.phase === 'hello' ? 1 : 1 - smooth(state.age / departure))
  }
  function flight() {
    if (reduce.matches || !visible() || state.peek) return 0
    if (flying()) return blend(0.5) * (0.57 - rocketY) * 0.8
    if (zone === 'bay' || zone === 'sky') return blend(0.5) * (altitude - 0.48)
    return 0
  }
  function step(dt, dad) {
    if (!visible()) return 0
    age += dt
    time = reduce.matches ? 0 : age
    if (active() && !state.peek && zone === 'cave' && dt) answer(dad)
    if (flying()) {
      const follow = reduce.matches ? 1 : 1 - Math.exp(-dt * 6)
      rocketX += (aimX - rocketX) * follow
      rocketY += (aimY - rocketY) * follow
    }
    if (reduce.matches) return 0
    const k = blend(0.44)
    altitude += (depth - altitude) * (1 - Math.exp(-dt * 7))
    const bounce = Math.max(0, sin(Math.min(1, (age - last) / 0.84) * Math.PI))
    if (zone === 'candy') return k * (0.73 * Math.abs(sin(time * 4)) + 0.55 * bounce)
    if (zone === 'pond') return k * (0.82 * Math.max(0, sin(time * 4)) + 0.65 * bounce)
    if (zone === 'canyon') return k * 0.13 * Math.abs(sin(time * 10))
    if (zone === 'cave')
      return (
        k *
        (0.15 +
          0.48 * sin(Math.PI * clamp((age - song.last) / 0.42)) +
          0.49 * sin(Math.PI * clamp((age - song.cheer) / 0.85)))
      )
    if (zone === 'sky' || zone === 'bay') return k * (0.49 + 0.13 * sin(time * 3) + 0.21 * bounce)
    if (zone === 'valley') return k * (0.63 + 0.23 * sin(time * 3) + 0.52 * bounce)
    return k * (0.19 + 0.77 * bounce)
  }
  function draw(w, h, road) {
    const u = Math.min(w, h),
      t = time
    const opacity = reduce.matches ? 1 : blend(0.49)
    ctx.save()
    ctx.globalAlpha = opacity
    const sky = ctx.createLinearGradient(0, 0, 0, h)
    skies[zone].forEach((color, i) => sky.addColorStop(i / 2, color))
    const block = (x, y, width, height, color, r = 0) => {
      ctx.fillStyle = color
      if (!r) ctx.fillRect(x, y, width, height)
      else {
        ctx.beginPath()
        ctx.roundRect(x, y, width, height, r)
        ctx.fill()
      }
    }
    block(0, 0, w, h, sky)
    function oval(x, y, rx, ry, color, rotation = 0) {
      ctx.beginPath()
      ctx.ellipse(x, y, rx, ry, rotation, 0, TAU)
      ctx.fillStyle = color
      ctx.fill()
    }
    function picture(kind, x, y, d, i = 0, angle = 0) {
      const image = sprite(kind, i % 3)
      if (!image.naturalWidth) return
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(angle)
      ctx.drawImage(image, -d / 2, -d / 2, d, d)
      ctx.restore()
    }
    const scroll = (n, i, speed) => w * ((i / n - ((t * speed * 0.47) % 1) + 1) % 1)
    const base = road + u * 0.07
    if (['valley', 'pond', 'peaks', 'castle', 'sky'].includes(zone)) {
      for (let i = 0; i < 24; i++) {
        const x = scroll(24, i, 0.027),
          y = h * ((i * 0.618) % 1)
        const r = u * (0.002 + 0.0016 * (i % 3) + 0.0009 * cos(t * 5 + i))
        oval(x, y, r * 1.6, r * 0.68, '#fff9c4')
        oval(x, y, r * 0.68, r * 1.6, '#fff9c4')
      }
    }
    switch (zone) {
      case 'valley':
        oval(w * 0.61, h * 1.48, w * 1.6, h * 0.76, '#bcffff')
        oval(w * 0.61, h * 1.5, w * 1.6, h * 0.76, '#19b8fc')
        for (let i = 0; i < 7; i++) {
          const x = scroll(7, i, 0.08)
          oval(x, h * 0.82 + u * 0.087 * sin(8 * i), u * 0.19, u * 0.047, '#74df92')
        }
        if (flying()) {
          // Oliver's rocket follows his finger. Bend its ribbon back to
          // the horizon, keeping the actors in front of the whole flight.
          const d = Math.min(w, h) * 0.28
          const x = Math.max(d * 0.48, Math.min(w - d * 0.48, w * rocketX))
          const y = Math.max(d * 0.62, Math.min(h - d * 0.48, h * rocketY)) + sin(t * 4) * d * 0.08
          const size = reduce.matches ? 1 : smooth((t - launch) / 0.52)
          ctx.lineCap = 'round'
          for (const [i, c] of paint.entries()) {
            const offset = d * (i - 2.5) * 0.053
            ctx.strokeStyle = c
            ctx.lineWidth = d * 0.063
            ctx.beginPath()
            ctx.moveTo(-d, y + offset + 0.16 * h)
            ctx.bezierCurveTo(
              x * 0.48,
              y + offset - 0.27 * u,
              x * 0.59,
              y + offset + 0.27 * u,
              x,
              y + offset * 0.39,
            )
            ctx.stroke()
          }
          picture('rocket', x, y, d * size, 0, 0.75 + (rocketY - aimY) * -0.82)
        }
        break
      case 'bay': {
        const light = ctx.createLinearGradient(0, 0, 0, road)
        light.addColorStop(0, '#bcfffa73')
        light.addColorStop(1, '#bcfffa00')
        for (let i = 0; i < 6; i++) {
          const x = w * (i / 5 + 0.04 * cos(t + i))
          ctx.beginPath()
          ctx.moveTo(x, 0)
          ctx.lineTo(x - u * 0.6, road)
          ctx.lineTo(x - u * 0.19, road)
          ctx.lineTo(x + u * 0.06, 0)
          ctx.fillStyle = light
          ctx.fill()
        }
        oval(w * 0.26, h * 1.08, w * 1.36, h * 0.31, '#e6b175')
        for (let i = 0; i < 19; i++) {
          const x = scroll(19, i, 0.06)
          oval(
            x,
            h * 0.92,
            u * 0.025,
            u * (0.14 + 0.09 * sin(i * 6.71)),
            i % 2 ? '#11d1a1' : '#019f9c',
            0.24 * cos(i + t * 3),
          )
          oval(x, h * (1 - ((0.13 * t + i * 0.631) % 1)), u * 0.013, u * 0.013, '#c5ffff99')
        }
        for (let i = 0; i < (state.made[0] ? 1 : 3); i++)
          picture(
            'fish',
            scroll(3, i, -0.15),
            h * (0.56 - 0.22 * altitude + 0.18 * sin(i * 2 + t * 1.6)),
            u * 0.16,
            i,
            0.33 * cos(t * 2 + i),
          )
        break
      }
      case 'hills':
        oval(w * 0.8, h * 0.21, u * 0.14, u * 0.14, '#fff375')
        for (let i = 0; i < 5; i++) {
          const x = scroll(5, i, 0.064),
            y = base - u * (0.05 + 0.07 * sin(i * 4.6 + t))
          block(x - u * 0.012, y, u * 0.024, h, '#16a453')
          oval(x - u * 0.05, y + u * 0.14, u * 0.08, u * 0.03, '#05b469', 0.59)
          picture('flower', x, y, u * 0.23, i, 0.18 * sin(t * 3 + i))
        }
        for (let i = 0; i < (state.made[0] ? 0 : 2); i++)
          picture('bee', scroll(2, i, -0.1), h * 0.38 + u * 0.079 * cos(t * 5 + i), u * 0.14, i)
        break
      case 'peaks':
        for (let i = 0; i < 39; i++) {
          const x = (w * i) / 38,
            y = h * (0.24 + 0.102 * sin(t * 1.3 + i * 0.19))
          const light = ctx.createLinearGradient(0, y - u * 0.32, 0, y + u * 0.08)
          light.addColorStop(0, '#00ffef00')
          light.addColorStop(0.82, '#27fff776')
          light.addColorStop(1, '#84ffc600')
          block(x, y - u * 0.32, w / 38, u * 0.4, light)
        }
        oval(w * 0.5, h * 1.42, w * 1.24, h * 0.77, '#f6feff')
        for (let i = 0; i < 6; i++)
          picture(
            'snowman',
            scroll(6, i, 0.14),
            road - u * (0.11 + 0.072 * sin(i * 4)),
            u * (i % 2 ? 0.22 : 0.31),
            i,
            0.05 * sin(t * 6 + i),
          )
        break
      case 'candy':
        block(0, base, w, h, '#fff6ce')
        for (let i = 0; i < 8; i++) {
          const x = scroll(8, i, 0.11),
            height = u * (0.13 + 0.103 * Math.abs(sin(t * 4 - i)))
          block(x - w * 0.08, base - height, w * 0.16, h, paint[i % 6], u * 0.057)
          oval(x - w * 0.03, base - height + u * 0.032, u * 0.032, u * 0.013, '#ffffffaa', -0.32)
          picture('candy', x, h * (0.35 + 0.15 * sin(i + t * 4)), u * 0.11, i, t + i)
        }
        break
      case 'canyon':
        for (let i = 0; i < 5; i++) {
          const x = scroll(5, i, 0.24)
          block(x - w * 0.085, h * 0.23, w * 0.17, h * 0.35, '#ffbc6b', w * 0.07)
          block(x - w * 0.076, h * 0.25, w * 0.152, h * 0.31, '#7bdaef', w * 0.065)
          oval(x, h * 0.52, w * 0.076, h * 0.05, '#dd7052')
          oval(x, h * 0.17, u * 0.017, u * 0.025, '#ffe888')
        }
        block(0, road, w, h, '#655072')
        for (let i = 0; i < 14; i++) block(scroll(14, i, 0.48), road, w * 0.043, u * 0.156, '#e3804e', 3)
        for (const offset of [0.018, 0.11]) block(0, road + u * offset, w, u * 0.022, '#e4dcea')
        break
      case 'pond':
        oval(w * 0.78, h * 0.2, u * 0.132, u * 0.132, '#ffffcf')
        block(0, road, w, h, '#007782')
        for (let i = 0; i < 6; i++) {
          const x = scroll(6, i, 0.098)
          oval(x, base, u * 0.12, u * 0.036, '#81e348')
          if (i % 2 === 1 && !state.made[0])
            picture('frog', x, base - u * (0.079 + 0.095 * Math.max(0, sin(i + t * 4))), u * 0.16)
        }
        for (let i = 0; i < 7; i++) {
          const x = scroll(7, i, 0.034),
            y = h * (0.44 + 0.23 * sin(41 * i + t))
          oval(x, y, u * 0.038, u * 0.038, '#fff98538')
          oval(x, y, u * 0.012, u * 0.012, '#fcfb81')
        }
        break
      case 'sky':
        oval(w * 0.79, h * 0.29, u * 0.23, u * 0.23, '#fff3ae')
        for (let i = 0; i < (state.made[0] ? 1 : 3); i++)
          picture(
            'balloon',
            scroll(3, i, 0.05),
            h * ((i * 0.473 + t * 0.17) % 1),
            u * 0.24,
            i,
            0.14 * cos(t * 2 + i),
          )
        for (let i = 0; i < 13; i++) {
          const x = scroll(13, i, 0.118)
          oval(x, h * 0.89, u * 0.24, u * (0.2 + 0.09 * sin(i * 4)), '#fff7f9')
          oval(x, h * 0.99, u * 0.23, u * (0.26 + 0.1 * sin(i * 4)), '#ffe6eb')
        }
        break
      case 'cave':
        for (let i = 0; i < 6; i++) {
          const x = ((i + 0.5) * w) / 6,
            selected = song.key(age) === i
          if (!state.peek)
            block(x - w * 0.079, road, w * 0.158, h - road, selected ? '#fff' : paint[i], u * 0.02)
          if (!selected) continue
          const d = u * 0.24
          oval(x, road - d * 0.63, d * 0.46, d, paint[i] + '44')
          picture('crystals', x, road - d * 0.51, d, i)
        }
        break
      case 'castle':
        for (let i = 0; i < 12; i++) {
          const x = scroll(12, i, 0.047),
            y = h * (0.39 + 0.11 * sin(i * 7))
          block(x - w * 0.051, y, w * 0.102, h, i % 2 ? '#601880' : '#7a2098')
          oval(x, y, u * 0.04, u * 0.09, '#72108c')
          block(x - u * 0.014, y + u * 0.061, u * 0.028, u * 0.06, '#ffdc71', u * 0.014)
        }
        for (let i = 0; i < 6; i++) {
          ctx.beginPath()
          ctx.ellipse(w * 0.5, h + 0.1 * u, w * 0.75, h - road + u * (0.15 - 0.031 * i), 0, Math.PI, TAU)
          ctx.lineWidth = u * 0.034
          ctx.strokeStyle = paint[i]
          ctx.stroke()
        }
        break
    }
    for (const p of taps) {
      const life = age - p.born
      if (life > 1.85) continue
      const a = reduce.matches ? 0.6 : clamp(life / 1.7)
      const x = p.u * w,
        y = p.v * h,
        r = u * 0.17 * smooth((1.85 - life) / 0.35)
      ctx.globalAlpha = opacity * smooth((1.85 - life) / 0.35)
      switch (zone) {
        case 'valley':
          if (!flying()) picture('rocket', x + a * u * 0.34, y - a * h, r * 1.45)
          break
        case 'bay':
          picture('fish', x + a * u * 0.21, y - u * 0.38 * sin(a * Math.PI), r * 1.31, p.key, a - 0.52)
          break
        case 'hills': {
          const top = base - (base - Math.min(y, road - u * 0.14)) * smooth(a * 3)
          block(x - 0.012 * u, top, 0.024 * u, h, '#178c49')
          picture('flower', x, top, r * 1.66, 0, a * 2)
          break
        }
        case 'peaks': {
          const radius = 0.74 * r * (0.59 + a)
          const px = x + (w - x + radius) * a
          oval(px, base - radius, radius, radius, '#fff')
          picture('flakes', px, base - radius, radius * 1.46, p.key, a * TAU)
          break
        }
        case 'candy':
          picture(
            'iceCream',
            x,
            base - u * 0.12 - r * 1.9 * Math.abs(sin(a * 9)),
            r * 1.18,
            p.key,
            0.24 * cos(a * 9),
          )
          break
        case 'canyon':
          for (let i = 0; i < 4; i++)
            oval(
              x - a * u * 0.24 + u * 0.042 * i,
              y - a * u * 0.42 - i * u * 0.049,
              r * (0.29 + a * 0.28),
              r * 0.29,
              '#fff9ecba',
            )
          break
        case 'pond':
          picture('fireflies', x + u * 0.08 * sin(9 * a), y - a * u * 0.36, r, p.key)
          break
        case 'sky':
          picture('balloon', x + u * 0.05 * sin(9 * a), y - a * h * 0.59, r * 1.38, p.key)
          break
        case 'cave':
          picture('notes', x, y - a * u * 0.36, r, p.key, 0.26 * sin(a * 7))
          break
        case 'castle':
          for (let i = 0; i < 6; i++) {
            ctx.beginPath()
            ctx.arc(x, y, u * (0.24 - 0.022 * i) * smooth(0.1 + a * 2), Math.PI, TAU)
            ctx.lineWidth = u * 0.024
            ctx.strokeStyle = paint[i]
            ctx.stroke()
          }
          for (let i = 0; i < 18; i++) {
            const d = u * 0.24 * smooth(a * 2.3),
              b = (i * TAU) / 18
            oval(x + d * sin(b), y + d * cos(b) + u * 0.1 * a * a, r * 0.071, r * 0.12, paint[i % 6], -b)
          }
      }
    }
    ctx.restore()
  }
  return {
    start,
    active,
    visible,
    step,
    draw,
    waiting,
    // Repeated hellos ask the dinosaur to play the highlighted toy with
    // Oliver. A miss on the scenery never uses this shortcut.
    help() {
      if (!waiting()) return false
      if (state.peek || zone === 'valley') {
        const b = orbits.querySelector('button:enabled')
        if (b) play(b)
      } else if (zone === 'cave') {
        play(keys.children[Math.max(0, marked)])
      } else {
        game.playToy(challenge(state.level, 0).kind)
      }
      return true
    },
    flight,
    get steering() {
      return active() && !state.peek && (flying() || zone === 'bay' || zone === 'sky')
    },
    get note() {
      return song?.key(age)
    },
    get inviteKey() {
      return zone === 'cave' && !state.peek ? marked : -1
    },
  }
}
