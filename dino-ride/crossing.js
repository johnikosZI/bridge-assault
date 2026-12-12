import { onJourney } from './ride.js'
import { clamp, sin, cos, PI, TAU } from './toys.js'

// Water below the wooden bridge, then a different sky under the last crossing.
const colors = {
  valley: ['#11c4db', '#087ec3', '#6ad6ff', '#9871ec'],
  bay: ['#2be4ce', '#0878bf', '#3fe9ec', '#087aca'],
  hills: ['#8ae291', '#159988', '#ffd35a', '#ff8b69'],
  peaks: ['#c9faff', '#5699da', '#b9fcff', '#77a6f8'],
  candy: ['#ffc3dc', '#f44993', '#ffb5ce', '#b374eb'],
  canyon: ['#43c6d4', '#3078b4', '#ffa459', '#bb4d89'],
  pond: ['#3ebdab', '#125881', '#6668c6', '#233f87'],
  sky: ['#fee6ff', '#8ba7fa', '#ffd3df', '#9466e5'],
  cave: ['#33d8dc', '#3748bb', '#8242db', '#33248d'],
  castle: ['#69efe0', '#288ece', '#77dfff', '#a171fb'],
}
const span = 14
const rainbow = ['#ff5779', '#ff9645', '#ffdc45', '#75e790', '#42d9fb', '#aa8dff']
const sunset = ['#ff6595', '#ff917a', '#ffcd75', '#fff0a3', '#ffa9b4', '#e881ce']
const moonlight = ['#af8cff', '#808aff', '#65cdff', '#91fbff', '#81efbe', '#66c6ff']

// Work in the same world units as the bicycles. The deck, scenery and
// wheels all advance by the same distance, including during a pedal boost.
export function crossing(state, width, height, reduced) {
  if (!onJourney(state)) return
  const speed = (width + span + 4) / state.travel
  const left = width + 2 - state.age * speed
  const rise = reduced ? 0 : Math.min(0.93, height * 0.05)
  const progress = (x) => clamp((x - left) / span)
  const crest = (x) => rise * sin(PI * progress(x)) ** 2
  const center = width / 2
  return {
    speed,
    left,
    crest,
    lift: crest(center),
    tilt: Math.atan((crest(center + 1.6) - crest(center - 1.6)) / 3.2),
  }
}

export function paintCrossing(canvas, state, bridge, w, h, road, time) {
  const { left, crest } = bridge
  if (left >= w) return
  const c = canvas.getContext('2d')
  const magic = state.index === 2
  const [water, deep, sky, shade] = colors[state.level.id]
  const night = state.path === 1 && ['valley', 'pond'].includes(state.level.id)
  const top = road * 0.877
  const bottom = road + (h - road) * 0.62
  const y = (x, edge) => edge - crest(left + x)
  const gradient = (a, b, light, dark) => {
    const g = c.createLinearGradient(0, a, 0, b)
    g.addColorStop(0, light)
    g.addColorStop(1, dark)
    return g
  }
  function oval(x, y, rx, ry, color) {
    c.fillStyle = color
    c.beginPath()
    c.ellipse(x, y, rx, ry, 0, 0, TAU)
    c.fill()
  }
  function band(a, b, color) {
    c.fillStyle = color
    c.beginPath()
    for (let i = 0; i <= span * 3; i++) c.lineTo(i / 3, y(i / 3, a))
    for (let i = span * 3; i >= 0; i--) c.lineTo(i / 3, y(i / 3, b))
    c.fill()
  }
  c.save()
  c.scale(canvas.width / w, canvas.height / h)
  c.translate(left, 0)
  // Three-toed tracks lead off the far bank towards the next friend.
  if (left + span < w) {
    c.save()
    c.globalAlpha = clamp((left + span + 2) / 2)
    const inks = night ? ['#acffb7c9', '#e2bcffc9', '#ffbf78c9'] : ['#427b3c94', '#66368087', '#a94d1c96']
    const ink = inks[state.order[state.index]]
    for (let i = 0; i < 6; i++) {
      const x = span + 0.65 + 1.26 * i
      const at = bottom - (i % 2 ? 0.29 : 0.46) * (bottom - road)
      oval(x, at, 0.17, 0.12, ink)
      for (let j = -1; j <= 1; j++) oval(x + 0.28 - 0.07 * j * j, at + j * 0.125, 0.084, 0.049, ink)
    }
    c.restore()
  }
  if (left + span <= 0) {
    c.restore()
    return
  }
  // The river and clouds are below the near edge of the deck.
  c.fillStyle = magic
    ? gradient(bottom - 1, h, night ? '#473897' : shade, night ? '#242861' : sky)
    : gradient(bottom - 1, h, deep, water)
  c.fillRect(0, bottom - 1, span, h - bottom + 1)
  for (let i = 0; i < 30; i++) {
    const x = (i * 5.37 + 0.4) % span
    const z = 0.23 + ((i * 0.73) % 1) * (h - bottom - 0.26)
    const shimmer = 0.5 + 0.5 * sin(2 * time + i)
    if (magic) {
      const r = 0.038 + 0.051 * shimmer
      oval(x, bottom + z, r, r * 0.28, '#fff9c9')
      oval(x, bottom + z, r * 0.28, r, '#fff9c9')
    } else oval(x, bottom + z, 0.12 + 0.28 * shimmer, 0.026, '#d4ffff90')
  }
  if (magic) {
    // A broad glowing path sweeps up from the road. The selected route
    // determines the ribbon colors, with all six colors on the open path.
    const palette = state.path === null || ['sky', 'candy', 'hills'].includes(state.level.id)
      ? rainbow : state.path ? moonlight : sunset
    band(top - 0.06, bottom + 0.19, '#8058b4')
    band(top - 0.06, bottom + 0.08, '#fffce4')
    const step = (bottom - top) / palette.length
    palette.forEach((color, i) => band(top + step * i, top + step * (i + 1) + 0.01, color))
    for (let i = 0; i < 14; i++) {
      const x = i + 0.5
      const at = y(x, bottom - step * 0.53)
      const r = 0.08 + 0.045 * (1 + sin(i + time * 3))
      oval(x, at, r, r * 0.26, '#fffddc')
      oval(x, at, r * 0.23, r, '#fffddc')
    }
    for (let i = 0; i < 24; i++) {
      const x = 0.2 + (span - 0.4) * i / 23
      const r = 0.25 + 0.19 * (1 + cos(i * 1.48))
      oval(x, h, r * 1.36, r, night ? '#a59be4' : '#fffaf9')
    }
  } else {
    // Timber boards with a low rope rail on the far side.
    band(top, bottom + 0.18, '#823c32')
    band(top, bottom + 0.095, '#bf6736')
    band(top, bottom, gradient(top - 0.3, bottom, '#e48b40', '#ffdb86'))
    for (let i = 0; i <= 16; i++) {
      const x = (i * span) / 16
      const back = y(x, top)
      const front = y(x, bottom)
      c.fillStyle = '#ad562d'
      c.fillRect(x - 0.023, back, 0.046, bottom - top + 0.1)
      c.fillStyle = '#fff1a8'
      c.fillRect(x + 0.023, back, 0.035, bottom - top)
      if (i < 16) {
        const grain = back + (front - back) * (0.58 + 0.11 * sin(i * 3))
        oval(x + 0.17, grain, 0.018, 0.36, '#bd6d2652')
        oval(x + 0.69, grain + 0.24, 0.024, 0.21, '#ffef9a90')
        oval(x + 0.43, front - 0.15, 0.064, 0.043, '#894f38')
        oval(x + 0.43, front - 0.167, 0.035, 0.02, '#ffe198')
      }
      if (i % 2) continue
      if (i < 16) {
        c.beginPath()
        c.moveTo(x, back - 0.64)
        c.quadraticCurveTo(x + 0.875, y(x + 0.875, top) + 0.02, x + 1.75, y(x + 1.75, top) - 0.64)
        c.lineWidth = 0.075
        c.strokeStyle = '#975335'
        c.stroke()
      }
      c.fillStyle = '#965039'
      c.fillRect(x - 0.115, back - 0.83, 0.23, 0.87)
      c.fillStyle = '#e69b59'
      c.fillRect(x - 0.075, back - 0.83, 0.085, 0.87)
      oval(x, back - 0.83, 0.126, 0.053, '#ffd894')
      for (let n = 0; n < 2; n++) {
        c.fillStyle = '#ffe797'
        c.fillRect(x - 0.144, back - 0.7 + n * 0.085, 0.288, 0.059)
      }
    }
  }
  // Round off the banks where the river meets the road.
  for (const bank of [0, span]) {
    c.fillStyle = magic ? '#e9ebff' : '#77678d'
    c.fillRect(bank - 0.14, bottom + 0.16, 0.28, h - bottom)
    for (let i = 0; i < 5; i++) {
      const x = bank + sin(i * 4) * 0.09
      const at = bottom + 0.22 + (h - bottom) * 0.21 * i
      const size = 0.25 + 0.085 * cos(i * 2)
      oval(x, at, size, 0.17, magic ? '#e9ebff' : '#77678d')
      oval(x, at - 0.07, size * 0.91, 0.105, magic ? '#fff' : '#aea5bd')
    }
  }
  c.restore()
}
