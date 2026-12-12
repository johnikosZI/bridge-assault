import {
  group,
  oval,
  rod,
  bake,
  arc,
  ring,
  star,
  gold,
  milk,
  ink,
  rose,
  smooth,
  sin,
  cos,
  TAU,
  clamp,
} from './toys.js'

const colors = [0xff387e, 0xff9418, 0xffe036, 0x72da3d, 0x18cbef, 0x8456ed]
const sides = [-1, 1]
const blue = 0x12bbee
function wheels(g, r) {
  for (const x of [-0.88, 0.88]) {
    oval(g, ink, x, -0.12, 0.59, r, r, 0.14)
    oval(g, gold, x, -0.12, 0.72, r * 0.71, r * 0.71, 0.08)
    oval(g, rose, x, -0.12, 0.79, 0.1)
  }
}
function build(body, level) {
  const g = group(body)
  const deck = (color, radius = 1.6) => oval(g, color, 0, 0.02, 0, radius, 0.19, 0.92)
  switch (level) {
    case 'valley':
      deck(rose)
      oval(g, milk, 0.02, 0.02, 0, 1.38, 0.27, 0.82)
      for (let j = -1; j <= 1; j++) oval(g, blue, j * 0.5, 0.02, 0.77 - j * j * 0.08, 0.16, 0.17, 0.08)
      oval(g, rose, -1.36, 0.01, 0, 0.42, 0.28, 0.47)
      oval(g, gold, 1.52, 0.02, 0, 0.53, 0.13, 0.32)
      break
    case 'bay':
      deck(0xfa2576, 1.91)
      oval(g, 0xffea35, 0, 0.15, 0, 1.9, 0.094, 0.9)
      oval(g, blue, 0, 0.2, 0, 1.68, 0.09, 0.67)
      for (let j = 0; j < 6; j++)
        oval(g, j % 2 ? milk : 0x71edff, 1.02 + j * 0.18, j * j * 0.023 - 0.21, 0.35, 0.22 - j * 0.018)
      break
    case 'hills':
      for (let j = 0; j < 10; j++) {
        const a = (TAU * j) / 10
        oval(g, j % 2 ? 0xff5398 : 0xff8cb5, 1.1 * sin(a), 0, 0.8 * cos(a), 0.55, 0.18, 0.52).rotation.y = a
      }
      deck(0xffc523, 1.02)
      break
    case 'peaks':
      for (const z of [-0.49, 0.49]) {
        arc(
          g,
          0x278dce,
          [
            [-1.51, 0.12, z],
            [-1.61, -0.06, z],
            [-1.27, -0.25, z],
            [1.21, -0.25, z],
          ],
          0.079,
        )
        for (const x of [-0.78, 0.74]) rod(g, 0x258ccd, [x, -0.2, z], [x, 0.02, z], 0.082)
      }
      deck(rose, 1.48)
      oval(g, milk, 0, 0.12, 0, 1.41, 0.1, 0.76)
      break
    case 'candy':
      deck(0xf78432, 1.39)
      ring(g, 0xff77b5, 0, 0.07, 0, 0.91, 0.36).rotation.x = Math.PI * 0.5
      for (let j = 0; j < 14; j++) {
        const a = (j * TAU) / 14
        oval(g, colors[j % 6], 1.26 * sin(a), 0.12, 1.26 * cos(a), 0.112, 0.048, 0.056).rotation.z = j
      }
      break
    case 'canyon':
      oval(g, 0x157fbb, 0, 0.04, 0, 1.44, 0.32, 0.84)
      oval(g, rose, 0, 0.21, 0, 1.46, 0.122, 0.86)
      rod(g, ink, [-1.17, 0.07, 0.13], [-1.17, 0.72, 0.13], 0.141, 0.2)
      oval(g, gold, -1.17, 0.71, 0.13, 0.27, 0.098, 0.25)
      wheels(g, 0.31)
      break
    case 'pond':
      deck(0x0ea869)
      oval(g, 0x9cdc36, 0, 0.13, 0, 1.47, 0.115, 0.91)
      for (let i = 0; i < 5; i++) {
        const a = (i * TAU) / 5
        oval(g, 0xff8cd4, -1 + 0.27 * sin(a), 0.28, 0.59 + 0.18 * cos(a), 0.17, 0.17, 0.2)
      }
      oval(g, gold, -1, 0.36, 0.59, 0.19)
      break
    case 'sky':
      for (let j = 0; j < 8; j++) {
        const a = (j * TAU) / 8
        oval(
          g,
          j % 2 ? 0xd3f4ff : milk,
          1.05 * sin(a),
          0.025 + 0.13 * sin(a * 3),
          0.64 * cos(a),
          0.56,
          0.27,
          0.46,
        )
      }
      star(g, 0, 0.02, 1.13, 0.3, gold)
      break
    case 'cave':
      for (let j = 0; j < 6; j++) {
        const x = (j - 2.5) * 0.468
        oval(g, colors[j], x, 0.05, 0, 0.266, 0.165, 1.26 - 0.098 * j)
        oval(g, milk, x, 0.11, 1.2 - 0.098 * j, 0.056)
      }
      break
    case 'castle':
      deck(gold, 1.5)
      oval(g, 0xac35de, 0, 0.15, 0, 1.34, 0.26, 0.76)
      for (const s of sides) star(g, s * 1.17, 0.3, 0.42, 0.27, gold)
      wheels(g, 0.394)
      break
  }
  return bake(g)
}

// The board travels with the dinosaur's feet. Drag left or right to steer,
// or up to lift it. Letting go hands the motion back to the dinosaur.
export function rideAlong(reduce) {
  const rides = new Map()
  let current,
    age = 0,
    dx = 0,
    dy = 0,
    pointer,
    x,
    y
  function release() {
    pointer = undefined
    dx = dy = 0
  }
  function steer(e) {
    if (pointer !== e.pointerId) return
    const distance = Math.min(innerWidth, innerHeight) * 0.26
    dx = 2 * clamp(0.5 + ((e.clientX - x) / distance) * 0.5) - 1
    dy = clamp((y - e.clientY) / distance)
  }
  function start(e) {
    pointer = e.pointerId
    x = e.clientX
    y = e.clientY
    e.currentTarget.setPointerCapture(pointer)
  }
  function step(pal, level, dt) {
    if (!level) {
      if (current) current.visible = false
      current = null
      age = 0
      return
    }
    if (!rides.has(level)) rides.set(level, build(pal.body, level))
    const g = rides.get(level)
    if (g !== current || g.parent !== pal.body) {
      if (current) current.visible = false
      current = g
      pal.body.add(g)
      g.visible = true
      age = 0
    }
    age += dt
    g.rotation.y = 0.73
    const t = reduce.matches ? 0 : age
    const k = reduce.matches ? 1 : smooth(age / 0.31)
    g.scale.setScalar(k)
    const bob = {
      valley: 0.45 + 0.32 * sin(t * 4),
      bay: 0.35 + 0.29 * sin(t * 5),
      hills: 0.13 + 0.12 * sin(t * 3),
      peaks: 0.08 * Math.abs(sin(t * 12)),
      candy: 0.3 * Math.abs(sin(t * 6)),
      canyon: 0.06 * Math.abs(sin(t * 13)),
      pond: 0.48 * Math.max(0, sin(6 * t)),
      sky: 0.64 + 0.45 * sin(2.5 * t),
      cave: 0.21 * Math.abs(sin(t * 7)),
      castle: 0.09 * Math.abs(sin(t * 6)),
    }[level]
    const tilt = level === 'bay' || level === 'valley' ? 0.19 * sin(t * 5) : 0.054 * sin(t * 6)
    pal.body.rotation.z = tilt * k - 0.24 * dx
    pal.root.position.x += dx * 0.97 + (level === 'bay' ? 0.26 * sin(t * 3) : 0)
    pal.root.position.y += k * (0.18 + bob) + dy * 0.8
  }
  return {
    start,
    steer,
    release,
    step,
    get held() {
      return pointer !== undefined
    },
  }
}
