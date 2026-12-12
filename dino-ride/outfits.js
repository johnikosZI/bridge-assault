import { SphereGeometry } from 'three'
import {
  group,
  part,
  oval,
  rod,
  arc,
  ring,
  star,
  bake,
  PI,
  TAU,
  sin,
  cos,
  milk,
  ink,
  gold,
  rose,
} from './toys.js'

const navy = 0x123568,
  teal = 0x00b5ac,
  blue = 0x1166eb,
  pink = 0xff3986
const sides = [-1, 1]

// Dad and Oliver wear the same cut in complementary colors. The trailer and
// pedaling versions of Oliver both use the child's palette.
export function outfit(region, dad = false) {
  const pair = (a, b) => (dad ? a : b)
  switch (region) {
    case 'valley':
      return {
        shirt: pair(0x83576b, blue),
        trim: pair(0xff8326, 0x92eb36),
        cap: pair(0xff4533, 0x1673f5),
        pants: navy,
      }
    case 'bay':
      return { shirt: pair(navy, 0x008ed9), trim: milk, cap: pair(milk, blue), pants: pair(0x1672ae, navy) }
    case 'hills':
      return {
        shirt: pair(0xff9700, 0xffd413),
        trim: 0x492336,
        cap: pair(0xffac00, 0xffde13),
        pants: 0x412447,
      }
    case 'peaks':
      return {
        shirt: pair(0xed2242, 0x047ddc),
        trim: milk,
        cap: pair(0xe92353, 0x0c63ef),
        pants: pair(0x472986, navy),
        long: true,
      }
    case 'candy':
      return {
        shirt: pair(0xe21a41, pink),
        trim: milk,
        cap: pair(0xdc1240, 0xf83b99),
        pants: pair(0x7c1d6d, 0x802bb5),
      }
    case 'canyon':
      return {
        shirt: pair(0x8a3b1b, 0xbd5b1d),
        trim: 0xffce64,
        cap: pair(0xb55321, 0xe68728),
        pants: 0x1c57a1,
        long: true,
      }
    case 'pond':
      return {
        shirt: pair(0x00977b, 0x69ca28),
        trim: 0xffe12c,
        cap: pair(0x14b66c, 0x79d524),
        pants: 0x134868,
        long: true,
      }
    case 'sky':
      return {
        shirt: pair(0x82402a, 0x224d93),
        trim: 0xffe5b3,
        cap: pair(0x884021, 0x0c80cb),
        pants: pair(0x503144, navy),
        long: true,
      }
    case 'cave':
      return {
        shirt: pair(0xee6519, 0x753ccf),
        trim: 0x4affec,
        cap: pair(0xffae00, 0x9941f1),
        pants: 0x26315e,
        long: true,
      }
    case 'castle':
      return {
        shirt: pair(0x7223c0, 0x184bdd),
        trim: gold,
        cap: pair(0x6225a3, 0x193bd1),
        pants: 0x352166,
        long: true,
      }
    default:
      throw new Error('Unknown outfit ' + region)
  }
}

// Each moving joint gets a single baked clothing mesh. Keep the joints, face
// and animation intact when changing rides, releasing the previous geometry.
export function clothes(dad) {
  const parts = []
  let current
  function add(parent, make, ...position) {
    const piece = group(parent, ...position)
    parts.push({ piece, make })
    return piece
  }
  function wear(region) {
    if (region === current) return
    const style = { ...outfit(region, dad), region }
    for (const { piece, make } of parts) {
      for (const mesh of piece.children) mesh.geometry.dispose()
      piece.clear()
      make(piece, style)
      bake(piece)
    }
    current = region
  }
  return { add, wear }
}

// Latitude bands follow the curved fabric, including when a rider leans.
export function fabric(g, look, w, h, d, top = 0, bottom = PI) {
  const { region, shirt, trim } = look
  const bands = {
    valley: [shirt, shirt, trim, shirt, shirt],
    bay: [shirt, trim, shirt, trim, shirt, trim, shirt, trim, shirt],
    hills: [shirt, trim, shirt, trim, shirt, trim, shirt],
    candy: [shirt, trim, shirt, trim, shirt, trim, shirt],
    castle: [trim, shirt, shirt, shirt, trim],
    cave: [shirt, shirt, trim, shirt, shirt, trim, shirt],
  }[region] ?? [shirt]
  const step = (bottom - top) / bands.length
  for (const [i, color] of bands.entries()) {
    const segment = new SphereGeometry(1, 24, Math.ceil(16 / bands.length), 0, TAU, top + step * i, step)
    part(g, segment, color).scale.set(w, h, d)
  }
}

export function jacket(g, look) {
  const { shirt, trim, region } = look
  if (region === 'peaks') {
    for (let i = -2; i <= 2; i++) {
      const width = 0.395 - 0.029 * i * i
      oval(g, shirt, 0, i * 0.174, 0, width, 0.185, width * 0.98)
    }
  } else {
    fabric(g, look, 0.367, 0.523, 0.349)
  }
  if (['sky', 'peaks', 'canyon', 'bay', 'castle'].includes(region)) {
    const scarf = region === 'sky' || region === 'canyon' || region === 'bay' ? rose : trim
    oval(g, scarf, 0, 0.318, 0, 0.345, 0.094, 0.334)
    if (region === 'sky' || region === 'peaks') {
      arc(
        g,
        scarf,
        [
          [-0.21, 0.31, 0.09],
          [-0.5, 0.23, 0.17],
          [-0.77, 0.25, 0.19],
        ],
        0.064,
      )
    }
  }
  if (region === 'castle') {
    oval(g, 0xbd1236, -0.342, 0.008, 0, 0.147, 0.477, 0.413).rotation.z = -0.55
    for (const s of sides) oval(g, gold, -0.12, 0.236, s * 0.302, 0.074)
  } else if (region === 'canyon') {
    for (const s of sides) star(g, -0.079, 0.061, s * 0.36, 0.119, gold)
  } else if (region === 'hills') {
    for (const s of sides) oval(g, 0xc7f9ff, -0.37, 0.156, 0.163 * s, 0.107, 0.273, 0.131).rotation.z = 0.64
  } else if (region === 'cave') {
    oval(g, navy, -0.338, 0, 0, 0.162, 0.36, 0.29)
    for (const s of sides) oval(g, trim, -0.359, 0, s * 0.269, 0.076, 0.189, 0.032)
  } else if (region === 'pond') {
    oval(g, trim, -0.162, 0.249, 0, 0.27, 0.174, 0.35)
    for (const s of sides) oval(g, 0x18a36d, -0.17, -0.061, 0.3 * s, 0.114, 0.135, 0.045)
  }
}

export function sleeve(g, look, arm, radius) {
  const { shirt, trim, long, region } = look
  const [shoulder, elbow, wrist] = arm
  const point = (a, b, t) => a.map((n, i) => n + (b[i] - n) * t)
  const end = long ? point(elbow, wrist, 0.8) : point(shoulder, elbow, 0.52)
  const cuff = long ? point(elbow, wrist, 0.69) : point(shoulder, elbow, 0.42)
  arc(g, region === 'canyon' ? 0xf8be68 : shirt, long ? [shoulder, elbow, end] : [shoulder, end], radius)
  rod(g, trim, cuff, end, radius * 1.065)
}

export function helmetCover(g, look) {
  const { region, cap, trim } = look
  oval(g, cap, 0, 0.48, -0.04, 0.815, 0.556, 0.816)
  oval(g, cap, 0, 0.398, 0.434, 0.707, 0.088, 0.521)
  oval(g, trim, 0, 0.514, -0.05, 0.823, 0.533, 0.14)
  if (region === 'valley') {
    for (let i = 0; i < 4; i++) {
      oval(g, trim, 0, 0.985 - 0.056 * i * i, 0.127 - 0.267 * i, 0.088, 0.172, 0.116).rotation.x = -0.35 * i
    }
  } else if (region === 'hills' || region === 'pond') {
    for (const s of sides) {
      if (region === 'hills') {
        rod(g, ink, [0.29 * s, 0.934, 0.26], [0.42 * s, 1.134, 0.37], 0.032)
        oval(g, ink, 0.42 * s, 1.134, 0.37, 0.1)
      } else {
        oval(g, cap, 0.35 * s, 0.935, 0.31, 0.19)
        oval(g, milk, 0.35 * s, 0.944, 0.399, 0.15)
        oval(g, ink, 0.35 * s, 0.95, 0.516, 0.086)
        oval(g, milk, 0.35 * s - 0.03, 0.988, 0.585, 0.027)
      }
    }
  } else if (region === 'peaks') {
    oval(g, milk, 0, 1.092, -0.06, 0.15)
    for (const s of sides) oval(g, milk, 0.735 * s, 0.293, 0, 0.157, 0.244, 0.233)
  } else if (region === 'candy') {
    for (let i = 0; i < 10; i++) {
      const a = (i * TAU) / 10
      oval(g, i % 2 ? milk : 0xffbc1b, 0.66 * sin(a), 0.794, 0.66 * cos(a) - 0.036, 0.06, 0.061, 0.06)
    }
  } else if (region === 'canyon') {
    oval(g, cap, 0, 0.433, 0, 0.988, 0.078, 0.97)
    oval(g, 0x753318, 0, 0.534, -0.03, 0.854, 0.102, 0.799)
  } else if (region === 'castle') {
    rod(g, gold, [0, 0.795, -0.04], [0, 0.924, -0.04], 0.699, 0.688, 32)
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8,
        x = sin(a) * 0.575,
        z = cos(a) * 0.575 - 0.04
      rod(g, gold, [x, 0.89, z], [x, 1.144, z], 0.16, 0.03)
      oval(g, i % 2 ? teal : rose, x, 1.134, z, 0.065)
    }
  }
  if (region === 'sky') {
    for (const s of sides) {
      const x = s * 0.278
      oval(g, 0x53daff, x, 0.691, 0.679, 0.207, 0.164, 0.089)
      ring(g, 0x432332, x, 0.694, 0.705, 0.202, 0.045).scale.y = 0.84
      oval(g, milk, x - 0.065, 0.748, 0.753, 0.055, 0.019, 0.022).rotation.z = 0.42
    }
    rod(g, ink, [-0.1, 0.67, 0.74], [0.1, 0.67, 0.74], 0.041)
  } else if (region === 'cave') {
    oval(g, navy, 0, 0.65, 0.725, 0.234, 0.224, 0.127)
    oval(g, trim, 0, 0.658, 0.799, 0.187, 0.178, 0.093)
    oval(g, 0xffffff, 0, 0.678, 0.865, 0.13, 0.121, 0.058)
  } else {
    oval(g, region === 'bay' ? navy : gold, 0, 0.637, 0.739, 0.171, 0.169, 0.034).rotation.x = -0.25
    star(g, 0, 0.637, 0.781, 0.117).rotation.x = -0.25
  }
}
