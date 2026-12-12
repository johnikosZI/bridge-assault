import { Shape, ExtrudeGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { group, oval, arc, rod, ring, part, bake, star, shadow, sin, cos, milk, gold } from './toys.js'
import { head, ollieStyle } from './family.js'
import { wheel } from './riders.js'
import { clothes, jacket, sleeve } from './outfits.js'

const trim = 0x161c27,
  yellow = 0xffcd08,
  orange = 0xff8620,
  seat = 0x334354
const sides = [-1, 1]

function passenger(car, kit) {
  const g = group(car, -0.097, 0, 0)
  const { skin } = ollieStyle
  const ollie = head(g, false, kit)
  ollie.face.position.set(0.015, 2.083, 0)
  ollie.face.scale.setScalar(0.876)
  oval(g, skin, 0, 1.598, 0, 0.179, 0.192, 0.174)
  const coat = kit.add(g, jacket, -0.03, 1.248, 0)
  coat.rotation.z = 0.13
  coat.scale.set(0.9, 0.87, 1)
  oval(g, seat, 0.044, 0.968, 0, 0.342, 0.154, 0.31)
  for (let s of sides) {
    // Shoulder straps and lap belt
    arc(
      g,
      trim,
      [
        [-0.114, 1.502, 0.23 * s],
        [0.067, 1.546, 0.179 * s],
        [0.222, 1.397, 0.151 * s],
        [0.317, 1.141, 0.051 * s],
      ],
      0.056,
    )
    arc(
      g,
      trim,
      [
        [0.288, 1.119, 0.022 * s],
        [0.258, 1.06, 0.214 * s],
        [-0.166, 1.032, 0.365 * s],
      ],
      0.049,
    )
  }
  oval(g, orange, 0.343, 1.122, 0, 0.064, 0.096, 0.098)
  kit.add(g, (piece, look) => {
    for (const s of sides) {
      arc(
        piece,
        look.pants,
        [
          [0.039, 0.957, 0.163 * s],
          [0.352, 0.932, 0.17 * s],
          [0.607, 0.896, 0.18 * s],
        ],
        0.117,
      )
      arc(
        piece,
        look.long ? look.pants : skin,
        [
          [0.613, 0.896, 0.181 * s],
          [0.757, 0.675, 0.18 * s],
        ],
        0.091,
      )
      oval(piece, look.shirt, 0.84, 0.673, 0.177 * s, 0.168, 0.133, 0.126)
      oval(piece, look.shirt, 0.011, 1.394, 0.323 * s, 0.137, 0.148, 0.142)
    }
    const far = [
      [0.031, 1.396, -0.33],
      [0.187, 1.263, -0.451],
      [0.412, 1.29, -0.431],
    ]
    arc(piece, skin, far, 0.09)
    sleeve(piece, look, far, 0.112)
    oval(piece, look.region === 'peaks' ? look.pants : skin, 0.424, 1.29, -0.431, 0.098, 0.098, 0.114)
  })
  const arm = kit.add(
    g,
    (piece, look) => {
      const near = [
        [0, 0, 0],
        [0.184, -0.087, 0.138],
        [0.414, 0.034, 0.191],
      ]
      const glove = look.region === 'peaks' ? look.pants : skin
      arc(piece, skin, near, 0.087)
      sleeve(piece, look, near, 0.114)
      oval(piece, glove, 0.474, 0.054, 0.191, 0.131, 0.127, 0.099)
      oval(piece, glove, 0.441, 0.165, 0.156, 0.067)
    },
    0.036,
    1.394,
    0.343,
  )
  bake(g)
  return function update(options, bellAge) {
    const { time, pose, jump, prank } = options
    const cheer = bellAge < 1.53 || prank !== -1 || jump > 0
    const wave = cheer ? 1 : pose * 0.63
    arm.rotation.z = 0.02 + wave * (1.12 + 0.414 * sin(time * 11))
    g.position.y = 0.016 * sin(time * 4.177) + 0.035 * jump
    ollie.animate(options)
    ollie.face.rotation.y += 0.084 + 0.091 * sin(time * 1.21) + 0.16 * options.lookBack - 0.239 * (1 - pose)
    ollie.face.rotation.z += cheer ? 0.136 * cos(time * 10) : 0.055 * sin(time * 1.621)
  }
}

// Raised letters on the front plate, kept in the same mesh as the trim.
function nameplate(car) {
  const plate = group(car, 1.203, 0.694, 0)
  plate.rotation.y = Math.PI / 2
  part(plate, new RoundedBoxGeometry(0.858, 0.286, 0.062, 3, 0.031), 0x203957)
  ring(plate, milk, -0.302, 0, 0.035, 0.066, 0.018).scale.y = 1.21
  for (const x of [-0.173, -0.015]) {
    arc(
      plate,
      milk,
      [
        [x, 0.08, 0.036],
        [x, -0.061, 0.036],
        [x + 0.022, -0.078, 0.036],
        [x + 0.092, -0.078, 0.036],
      ],
      0.017,
    )
  }
  rod(plate, milk, [0.147, -0.091, 0.036], [0.147, 0.091, 0.036], 0.018)
  rod(plate, milk, [0.249, -0.082, 0.036], [0.249, 0.082, 0.036], 0.017)
  for (const y of [-0.076, 0, 0.076]) rod(plate, milk, [0.238, y, 0.036], [y ? 0.36 : 0.337, y, 0.036], 0.017)
  bake(plate)
}

function carriage(car) {
  // Rounded yellow fabric tub with a dark edge, open at the top for a clear view of Ollie.
  const shape = new Shape()
  shape.moveTo(-1.045, 0.716)
  shape.quadraticCurveTo(-1.154, 0.445, -0.711, 0.379)
  shape.lineTo(0.813, 0.379)
  shape.quadraticCurveTo(1.133, 0.404, 1.135, 0.682)
  shape.quadraticCurveTo(1.11, 1.052, 0.831, 1.052)
  shape.quadraticCurveTo(-0.308, 1.033, -0.677, 1.744)
  shape.quadraticCurveTo(-0.795, 1.94, -1.004, 1.856)
  shape.quadraticCurveTo(-1.127, 1.622, -1.045, 0.716)
  part(
    car,
    new ExtrudeGeometry(shape, { depth: 1.241, bevelThickness: 0.059, bevelSize: 0.061, bevelSegments: 4 }),
    yellow,
    0,
    0,
    -0.62,
  )
  nameplate(car)
  oval(car, seat, -0.49, 1.371, 0, 0.18, 0.663, 0.585).rotation.z = 0.172
  oval(car, trim, -0.531, 1.828, 0, 0.201, 0.277, 0.626)
  rod(car, trim, [0.338, 1.201, -0.633], [0.338, 1.201, 0.633], 0.063)
  for (let s of sides) {
    const z = 0.688 * s
    arc(
      car,
      trim,
      [
        [-1.077, 0.672, z],
        [-1.095, 1.517, z],
        [-0.964, 1.907, z],
        [-0.748, 1.88, z],
        [-0.487, 1.601, z],
        [0.125, 1.226, z],
        [0.766, 1.114, z],
        [1.006, 1.052, z],
      ],
      0.054,
    )
    arc(
      car,
      trim,
      [
        [-1.029, 0.455, z],
        [-0.31, 0.351, z],
        [0.79, 0.351, z],
        [1.159, 0.551, z],
      ],
      0.052,
    )
    arc(
      car,
      trim,
      [
        [0.241, 1.19, 0.651 * s],
        [0.366, 1.232, 0.558 * s],
        [0.383, 1.232, 0],
      ],
      0.053,
    )
    rod(car, orange, [-0.929, 0.743, z], [0.895, 0.743, z], 0.084)
    rod(car, milk, [0.367, 0.743, z], [0.913, 0.743, z], 0.038)
    oval(car, 0xfa4120, -1.091, 0.808, 0.613 * s, 0.082, 0.092, 0.064)
    oval(car, 0xfffae6, 1.118, 0.81, 0.526 * s, 0.085, 0.055, 0.105)
  }
  // A fabric canopy folded behind the seat.
  for (let i = 0; i < 3; i++)
    oval(car, i === 2 ? yellow : 0xffac05, -0.907 + i * 0.045, 1.862 + 0.087 * i, 0, 0.268, 0.127, 0.697)
  arc(
    car,
    trim,
    [
      [-1.139, 1.42, 0.578],
      [-1.182, 2.556, 0.578],
      [-1.251, 3.198, 0.578],
    ],
    0.021,
  )
  const flag = group(car, -1.233, 3.147, 0.578)
  const pennant = new Shape()
  pennant.moveTo(0, 0.033)
  pennant.lineTo(-0.581, -0.167)
  pennant.lineTo(0.02, -0.412)
  pennant.closePath()
  part(
    flag,
    new ExtrudeGeometry(pennant, { depth: 0.018, bevelThickness: 0.008, bevelSize: 0.021, bevelSegments: 2 }),
    0xff4a23,
  )
  star(flag, -0.16, -0.172, 0.033, 0.107)
  bake(flag)
  oval(car, gold, -1.251, 3.204, 0.578, 0.05)
  bake(car)
  return flag
}

export function trailer(dad) {
  // Parent the drawbar to the same moving frame as the back axle, including during jumps.
  const x = -2.916
  const car = group(dad.rig, x, 0, 0.045)
  const contact = shadow(dad.root, x, 0, 1.537, 1.01)
  const wheels = sides.map((s) => {
    const w = wheel(car, -0.235, yellow)
    w.position.z = s * 0.825
    return w
  })
  const link = group(car)
  arc(
    link,
    trim,
    [
      [0.651, 0.529, 0.538],
      [1.455, 0.529, 0.557],
      [1.816, 0.529, 0.194],
      [-0.884 - x, 0.529, 0.141],
    ],
    0.064,
  )
  oval(link, 0xffb609, -0.884 - x, 0.529, 0.14, 0.091)
  rod(link, 0x8c9ca3, [-0.235, 0.529, -0.853], [-0.235, 0.529, 0.853], 0.08)
  bake(link)
  const flag = carriage(car)
  const kit = clothes(false)
  const updateChild = passenger(car, kit)
  return {
    car,
    contact,
    wear: kit.wear,
    update(options, bellAge) {
      flag.rotation.z = 0.072 * sin(options.time * 7)
      for (const w of wheels) w.rotation.z = -options.run / 0.532
      contact.material.opacity = 0.62 * (1 - 0.68 * Math.min(1, dad.rig.position.y))
      updateChild({ ...options, amount: 0, talk: false, expression: null }, bellAge)
    },
  }
}
