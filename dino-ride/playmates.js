import { drawings, sprite } from './pictures.js'
import { clamp, sin, smooth, PI } from './toys.js'

// The picture beside the greeting arrow is the game the friend wants to play.
// Every game plays out on a single tap. Extra taps mix in another turn.
const games = {
  valley: ['star', 'Play catch'],
  bay: ['fish', 'Free a fish'],
  hills: ['bee', 'Send a butterfly kiss'],
  peaks: ['snowman', 'Build a snowman'],
  candy: ['candy', 'Share a sweet'],
  canyon: ['flower', 'Give a flower'],
  pond: ['frog', 'Play leapfrog'],
  sky: ['balloon', 'Float up together'],
  cave: ['crystals', 'Play an echo'],
  castle: ['crown', 'Pass the crown'],
}
export function souvenir(level, variant = 0) {
  const [kind] = games[level]
  return (
    '<svg viewBox="-5 -5 110 110" aria-hidden="true" stroke-linejoin="round">' +
    drawings[kind](variant, 3, variant) +
    '</svg>'
  )
}

export function playmates(canvas, state, fx, audio, reduce) {
  const ctx = canvas.getContext('2d')
  let age = 9,
    turns = 0,
    variant,
    level,
    kind,
    nextBeat
  const beat = 0.64
  function invite(id) {
    level = state.level.id
    kind = games[level][0]
    sprite(kind, id)
    turns = 0
    age = 9
    return games[level][1]
  }
  function start(id) {
    // Let a catch finish even when several little fingers land at once.
    if (age < 0.46) return
    variant = (id + turns++) % 3
    nextBeat = 1
    age = 0
    sprite(kind, variant)
    audio.twinkle(variant)
  }
  function clear() {
    age = 9
  }
  function reaction(n) {
    return Math.max(0, 1 - Math.abs(age / beat - n - 0.24) * 3)
  }
  function step(dt) {
    age += dt
    if (age > 3.05 || reduce.matches) return { dad: 0, friend: 0, bow: 0 }
    const hop = reaction(1) + reaction(3)
    const float = level === 'sky' ? smooth(age / 0.86) * smooth((3 - age) / 0.92) : 0
    const height = { bay: 0.93, canyon: 0.7, pond: 0.93, cave: 0.54, sky: 0.51, castle: 0.1 }[level] ?? 0.36
    return {
      friend: hop * height + float * 0.85,
      dad: (reaction(2) + reaction(3) * 0.46) * height + float * 0.69,
      bow: level === 'castle' ? reaction(1) + reaction(2) : 0,
    }
  }
  function accent(n, point) {
    const [x, y] = point
    if (level === 'candy' && n === 1) audio.munch()
    else if (level === 'cave') audio.prize((variant + n) % 5, true)
    else if (level === 'pond') audio.chirp(235 + n * 65)
    else if (level === 'bay') audio.pop()
    else audio.twinkle(variant + n * 2 - 1)
    const effect =
      {
        bay: 'bubble',
        candy: 'heart',
        hills: 'heart',
        canyon: 'heart',
        cave: 'music',
        pond: 'music',
        sky: 'bubble',
        castle: 'confetti',
      }[level] ?? 'star'
    fx.burst(x, y, effect, effect === 'confetti' ? 16 : effect === 'music' ? 1 : 3)
  }
  function paint(unit, kid, dad, friend) {
    if (age > 3.05) return
    // Reproject the endpoints every frame so a rotation, a jump or a
    // switch to the trailer never leaves a toy attached to the wrong face.
    const hat = ([x, y], d) => [x, Math.max(unit * 0.65, y - unit * d)]
    const route = [hat(kid, 1.43), hat(friend, 1.91), hat(dad, 1.58), hat(kid, 1.43)]
    if (['hills', 'candy'].includes(level)) route[1] = [friend[0] - 0.18 * unit, friend[1] + 0.21 * unit]
    const tap = age / beat
    if (nextBeat <= 3 && tap >= nextBeat) {
      accent(nextBeat, route[nextBeat])
      nextBeat++
    }
    const n = Math.min(2, Math.floor(tap))
    const phase = clamp(tap - n)
    const arc = sin(phase * PI)
    const lerp = (a, b) => a + (b - a) * phase
    const [ax, ay] = route[n],
      [bx, by] = route[n + 1]
    const x = reduce.matches ? bx : lerp(ax, bx)
    const y = reduce.matches
      ? by
      : Math.max(unit * 0.66, lerp(ay, by) - arc * unit * (level === 'pond' ? 1.63 : 1.1))
    const size = unit * 1.37
    ctx.save()
    ctx.globalAlpha = smooth(age / 0.12) * smooth((3.05 - age) / 0.48)
    function draw(name, x, y, d, rotate = 0, color = variant) {
      const img = sprite(name, color)
      if (!img.naturalWidth) return
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(reduce.matches ? 0 : rotate)
      ctx.drawImage(img, -d / 2, -d / 2, d, d)
      ctx.restore()
    }
    switch (level) {
      case 'candy':
        if (tap < 1.14) draw(kind, x, y, size * smooth((1.14 - tap) / 0.3), tap * PI)
        else if (tap < 2.8) draw('star', x, y, size * 0.7)
        break
      case 'bay':
        if (tap < 1) {
          draw('bubbles', x, y, size * 1.45)
          draw(kind, x, y, size)
        } else {
          const swim = clamp((tap - 1) / 2)
          draw(
            kind,
            route[1][0] + unit * 3.4 * swim,
            route[1][1] - unit * 0.81 * sin(swim * PI),
            size,
            swim * 2 - 1,
          )
        }
        break
      case 'peaks': {
        const baseX = friend[0] + unit * 0.84,
          baseY = friend[1] + unit * 2.35
        for (let i = 0; i < 3; i++) {
          const u = reduce.matches ? 1 : smooth(tap - i)
          const px = route[i][0] * (1 - u) + baseX * u
          const py = route[i][1] * (1 - u) + (baseY - unit * i * 0.58) * u - sin(u * PI) * unit
          if (tap < i) continue
          ctx.beginPath()
          ctx.arc(px, py, unit * (0.48 - i * 0.062), 0, 2 * PI)
          ctx.fillStyle = '#fff'
          ctx.fill()
          ctx.strokeStyle = '#599cea'
          ctx.lineWidth = unit * 0.043
          ctx.stroke()
        }
        if (tap >= 3) draw('snowman', baseX, baseY - unit * 0.65, size * 1.86)
        break
      }
      case 'sky':
        for (const [i, [px, py]] of route.slice(0, 3).entries()) {
          const top = Math.max(unit * 0.82, py - unit * 0.86)
          ctx.beginPath()
          ctx.moveTo(px, py + unit * 0.4)
          ctx.lineTo(px, top)
          ctx.strokeStyle = '#663b77'
          ctx.lineWidth = unit * 0.038
          ctx.stroke()
          draw(kind, px, top, size * smooth(tap * 3 - i), 0, i)
        }
        break
      case 'cave':
        for (let i = 0; i < 3; i++) {
          if (tap < i || tap > i + 1.24) continue
          const [px, py] = route[i]
          const wave = clamp(tap - i)
          ctx.beginPath()
          ctx.arc(px, py, unit * (0.52 + 0.49 * wave), 0, 2 * PI)
          ctx.strokeStyle = ['#36ffe8', '#ffabda', '#d1acff'][i]
          ctx.lineWidth = unit * 0.1 * (1 - wave) + 0.5
          ctx.stroke()
          draw(kind, px, py, size * (0.67 + 0.52 * sin(wave * PI)), 0, (variant + i) % 3)
        }
        break
      case 'canyon':
        for (let i = 1; i <= 3; i++) {
          const [px, py] = route[i]
          draw(kind, px, py, size * smooth(tap - i + 0.42), 0.31 * sin(tap * 4 + i))
        }
        break
      case 'hills':
        draw(kind, x, y + unit * 0.14 * sin(age * 16), size * 0.93, 0.26 * sin(age * 10))
        break
      default:
        draw(kind, x, y, size * (1 + arc * 0.22), level === 'valley' ? PI * 2 * phase : arc * 0.18)
    }
    ctx.restore()
  }
  return {
    invite,
    start,
    clear,
    step,
    paint,
    get kind() {
      return kind
    },
  }
}
