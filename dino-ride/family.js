import { group, oval, arc, bake, star, taper, milk, gold, rose, PI, sin, cos } from './toys.js'
import { surprises } from './silliness.js'
import { helmetCover } from './outfits.js'

export const dadStyle = { skin: 0xefaa83, hair: 0x342027, iris: 0x70402a }
export const ollieStyle = {
  skin: 0xffc29b,
  hair: 0xd99142,
  iris: 0x537790,
}

function eyesAndBrows(face, dad, style) {
  const eyes = [],
    brows = []
  for (let side of [-1, 1]) {
    const x = side * (dad ? 0.28 : 0.268)
    const eye = group(face, x, -0.061, 0.609)
    eye.rotation.y = side * 0.344
    const w = dad ? 0.103 : 0.11
    oval(eye, 0xfff8e9, 0, 0, 0, w * 1.2, w * 1.06, w * 0.417)
    oval(eye, 0x291c26, 0, 0.006, 0.019, w, w * 1.102, w * 0.476)
    oval(eye, style.iris, 0, 0, 0.039, w * 0.898, w * 0.977, w * 0.397)
    oval(eye, 0x1c1523, -0.006, 0.013, 0.063, w * 0.624, w * 0.731, w * 0.251)
    oval(eye, 0xffffff, -0.031, 0.051, 0.084, 0.025)
    oval(eye, 0xfff6d3, 0.029, -0.042, 0.074, 0.012)
    eyes.push(bake(eye))
    const arch = group(face, x, 0.128, 0.61)
    arch.rotation.y = side * 0.432
    taper(
      arch,
      dad ? 0x3c2526 : 0xbb733c,
      [
        [-side * 0.139, -0.022, 0.026],
        [-side * 0.044, 0.018, 0.025],
        [side * 0.063, 0.026, 0.012],
        [side * 0.165, -0.02, -0.007],
      ],
      dad ? [0.019, 0.049, 0.051, 0.035, 0.004] : [0.009, 0.024, 0.026, 0.019, 0.002],
    )
    brows.push(bake(arch))
  }
  return { eyes, brows }
}

function smile(face, dad) {
  const mouth = group(face, 0, dad ? -0.329 : -0.319, 0.597)
  mouth.rotation.x = 0.458
  // The smile wraps around the front of the cheeks.
  const w = dad ? 0.241 : 0.181
  const lip = 0x6c2131
  oval(mouth, lip, 0, -0.004, 0.017, w * 0.947, 0.105, 0.048)
  for (let side of [-1, 1]) {
    arc(
      mouth,
      lip,
      [
        [0, -0.031, 0.047],
        [side * w * 0.58, -0.011, 0.032],
        [side * w, 0.071, -0.018],
      ],
      0.022,
    )
    oval(mouth, lip, side * w * 0.754, 0.035, 0.014, 0.055, 0.04, 0.018).rotation.z = side * 0.32
  }
  oval(mouth, rose, 0, -0.057, 0.056, w * 0.58, 0.034, 0.016)
  arc(
    mouth,
    milk,
    [
      [-w * 0.759, 0.047, 0.036],
      [-w * 0.436, 0.022, 0.061],
      [0, 0.016, 0.073],
      [w * 0.436, 0.022, 0.061],
      [w * 0.759, 0.047, 0.036],
    ],
    dad ? 0.033 : 0.023,
  )
  return bake(mouth)
}

function hairline(face, dad, hair) {
  const highlight = dad ? 0x502f2a : 0xffbe62
  for (const s of [-1, 1]) {
    oval(face, hair, s * 0.561, 0.241, 0.205, 0.149, 0.256, 0.207).rotation.z = s * 0.24
    oval(face, hair, s * 0.616, 0.085, 0.152, 0.08, 0.171, 0.125)
  }
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.206
    oval(face, hair, x, 0.415, 0.493 - x * x * 0.7, 0.222, 0.178, 0.178)
  }
  const fringe = dad
    ? [
        [
          [0.373, 0.443, 0.443],
          [0.244, 0.433, 0.558],
          [-0.052, 0.39, 0.605],
          [-0.32, 0.262, 0.56],
        ],
        [
          [-0.122, 0.434, 0.602],
          [-0.302, 0.375, 0.562],
          [-0.468, 0.31, 0.424],
          [-0.53, 0.215, 0.364],
        ],
        [
          [0.254, 0.464, 0.489],
          [0.409, 0.36, 0.49],
          [0.513, 0.315, 0.361],
          [0.58, 0.259, 0.28],
        ],
      ]
    : [
        [
          [-0.314, 0.427, 0.486],
          [-0.225, 0.323, 0.617],
          [0.095, 0.245, 0.657],
          [0.323, 0.281, 0.569],
        ],
        [
          [-0.189, 0.47, 0.597],
          [0.091, 0.39, 0.621],
          [0.374, 0.306, 0.543],
          [0.526, 0.359, 0.398],
        ],
        [
          [-0.288, 0.448, 0.542],
          [-0.46, 0.312, 0.463],
          [-0.438, 0.168, 0.493],
          [-0.328, 0.239, 0.597],
        ],
        [
          [0.352, 0.458, 0.449],
          [0.503, 0.35, 0.383],
          [0.559, 0.141, 0.324],
          [0.608, 0.121, 0.292],
        ],
      ]
  for (let i = 0; i < fringe.length; i++) {
    taper(face, i === 1 ? highlight : hair, fringe[i], [0.121, 0.143, 0.099, 0.067, 0.003], 0.77)
  }
}
function helmet(face, dad, clothes) {
  const g = group(face, 0, dad ? 0.131 : 0.162, -0.022)
  oval(g, 0x232433, 0, 0.366, -0.047, 0.791, 0.328, 0.791)
  clothes.add(g, helmetCover)
  for (const s of [-1, 1]) {
    for (const i of [-1, 1]) {
      oval(g, 0x183458, s * 0.42, 0.911, i * 0.247 - 0.04, 0.082, 0.043, 0.143).rotation.z = -s * 0.48
    }
    const patch = group(g, s * 0.808, 0.517, -0.015)
    patch.rotation.y = (s * PI) / 2
    oval(patch, gold, 0, 0, 0, 0.213, 0.213, 0.034)
    star(patch, 0, 0, 0.036, 0.139)
    bake(patch)
  }
  bake(g)
}
function sillyGlasses(face) {
  const glasses = group(face, 0, -0.054, 0.748)
  for (const s of [-1, 1]) {
    const lens = group(glasses, 0.281 * s, 0, -0.02)
    lens.rotation.y = 0.24 * s
    oval(lens, 0x341a63, 0, 0, 0, 0.24, 0.22, 0.043)
    star(lens, 0, 0, 0.055, 0.305, 0xff2474)
    star(lens, 0, 0, 0.094, 0.21, 0x670989)
    oval(lens, 0xffeeaa, -0.069, 0.076, 0.134, 0.043)
    bake(lens)
  }
  oval(glasses, 0xf41036, 0, -0.144, 0.081, 0.168)
  oval(glasses, milk, -0.059, -0.092, 0.221, 0.036)
  bake(glasses)
  glasses.visible = false
  return glasses
}

export function head(parent, dad, clothes) {
  const face = group(parent, -0.055, dad ? 2.73 : 2.78, 0)
  face.scale.setScalar(dad ? 0.94 : 1.086)
  const style = dad ? dadStyle : ollieStyle
  const { hair, skin } = style
  const shell = oval(face, skin, 0, -0.015, 0, 0.685, dad ? 0.748 : 0.694, 0.673)
  if (dad) shell.userData.stubble = true
  oval(face, hair, 0, 0.094, -0.185, 0.701, 0.669, 0.562)
  for (const s of [-1, 1]) {
    oval(face, skin, s * 0.661, -0.124, 0.018, 0.131, 0.151, 0.113)
    oval(face, 0xe67b61, s * 0.705, -0.125, 0.102, 0.072, 0.088, 0.038)
    oval(
      face,
      dad ? 0xed9473 : 0xff9981,
      s * 0.421,
      -0.206,
      0.493,
      dad ? 0.075 : 0.111,
      0.051,
      0.034,
    ).rotation.y = s * 0.702
    arc(
      face,
      0x302e3a,
      [
        [s * 0.683, 0.425, 0.34],
        [s * 0.616, -0.232, 0.226],
        [s * 0.448, -0.512, 0.214],
        [s * 0.257, -0.642, 0.149],
      ],
      0.023,
    )
  }
  oval(face, dad ? 0xe89974 : 0xffae8b, 0, -0.177, 0.674, dad ? 0.105 : 0.085, dad ? 0.078 : 0.06, 0.078)
  const { eyes, brows } = eyesAndBrows(face, dad, style)
  const mouth = smile(face, dad)
  hairline(face, dad, hair)
  helmet(face, dad, clothes)
  const joke = dad ? surprises(face) : null
  const glasses = dad ? sillyGlasses(face) : null
  bake(face)
  return {
    face,
    animate({ time, run, pose, talk, prank, prankAge, amount, expression, lookBack = 0, bow = 0 }) {
      const reacting = dad && expression != null
      const talking = reacting || talk
      face.rotation.y = 1.179 + sin(time * 1.81) * 0.079 - pose * 0.443
      if (dad) face.rotation.y += lookBack * (-0.064 - face.rotation.y)
      if (prank >= 4 && prank <= 6) face.rotation.y += (0.79 - face.rotation.y) * amount
      if (prank >= 8) face.rotation.y += (0.55 - face.rotation.y) * amount
      face.rotation.x = -0.135 + sin(run * 1.97) * 0.036 - (talking ? 0.115 : 0) - pose * 0.134
      face.rotation.x += bow * 0.39
      face.rotation.z = pose * sin(time * 2) * 0.082 + amount * sin(time * 14) * 0.092
      mouth.scale.y = reacting ? 0.74 + expression * 1.452 : talk ? 1 + 0.52 * sin(time * 21) : 1
      for (const b of brows) b.position.y = 0.119 + (reacting ? 0.042 + expression * 0.042 : 0)
      for (const e of eyes)
        e.scale.y = 1 - 0.965 * Math.pow(Math.max(0, cos(time * 1.79 + (dad ? 1.6 : 0))), 180)
      joke?.(prank, time, prankAge, amount)
      if (glasses) glasses.visible = prank === 1
    },
  }
}
