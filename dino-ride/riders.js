import {
  group,
  oval,
  ring,
  rod,
  arc,
  bake,
  shadow,
  taper,
  PI,
  TAU,
  sin,
  cos,
  V,
  milk,
  ink,
  gold,
} from './toys.js'

import { head, dadStyle, ollieStyle } from './family.js'
import { clothes, jacket, sleeve } from './outfits.js'

const tire = 0x1b202b,
  frameBlack = 0x11151e
const sides = [-1, 1]
export function wheel(parent, x, color = frameBlack) {
  const w = group(parent, x, 0.529, 0)
  ring(w, tire, 0, 0, 0, 0.444, 0.09)
  ring(w, 0xd4dce1, 0, 0, 0, 0.389, 0.019)
  ring(w, color, 0, 0, 0, 0.358, 0.027)
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8
    rod(w, 0xb6d3df, [0, 0, 0], [0.366 * cos(a), 0.366 * sin(a), 0], 0.014)
  }
  oval(w, gold, 0, 0, 0, 0.102, 0.102, 0.135)
  return bake(w)
}

function handlebar(p) {
  const g = group(p)
  rod(g, tire, [0.724, 1.002, 0], [0.691, 1.369, 0], 0.056)
  rod(g, 0xc9daed, [0.691, 1.36, 0], [0.622, 1.622, 0], 0.04)
  arc(
    g,
    tire,
    [
      [0.56, 1.72, -0.53],
      [0.626, 1.616, -0.21],
      [0.626, 1.616, 0.21],
      [0.56, 1.72, 0.53],
    ],
    0.039,
  )
  for (const s of sides) rod(g, gold, [0.558, 1.72, 0.305 * s], [0.526, 1.751, 0.573 * s], 0.054)
  oval(g, gold, 0.584, 1.761, 0.204, 0.098, 0.081, 0.098)
  oval(g, tire, 0.587, 1.842, 0.204, 0.027)
  oval(g, tire, 0.762, 1.317, 0, 0.12, 0.126, 0.13)
  oval(g, 0xffee90, 0.822, 1.317, 0, 0.093, 0.101, 0.109)
  return bake(g)
}

function frame(p, color) {
  const g = group(p)
  for (const s of sides) {
    const back = [-0.884, 0.53, 0.12 * s],
      center = [-0.058, 0.603, 0.128 * s],
      saddle = [-0.348, 1.161, 0.029 * s]
    rod(g, color, back, center, 0.043)
    rod(g, color, back, saddle, 0.042)
    rod(g, color, [0.892, 0.53, 0.123 * s], [0.742, 1.196, 0.074 * s], 0.056)
    for (const x of [-0.884, 0.892]) oval(g, milk, x, 0.53, s * 0.152, 0.058)
  }
  rod(g, color, [-0.058, 0.603, 0], [0.738, 1.152, 0], 0.078)
  rod(g, color, [-0.06, 0.605, 0], [-0.391, 1.264, 0], 0.07)
  rod(g, color, [-0.28, 1.034, 0], [0.723, 1.212, 0], 0.065)
  rod(g, tire, [-0.376, 1.244, 0], [-0.423, 1.365, 0], 0.057)
  oval(g, tire, -0.411, 1.353, 0, 0.263, 0.084, 0.184)
  rod(g, color, [0.75, 1.069, 0], [0.69, 1.383, 0], 0.083)
  oval(g, tire, -0.052, 0.6, 0.082, 0.22, 0.22, 0.086)
  oval(g, gold, -0.052, 0.6, 0.134, 0.162, 0.162, 0.065)
  rod(g, 0xffbf18, [0.454, 0.96, 0], [0.524, 1.006, 0], 0.081)
  rod(g, milk, [0.549, 1.019, 0], [0.582, 1.044, 0], 0.081)
  return bake(g)
}

function makeLeg(p, s, kit, skin) {
  const a = kit.add(p, (g, { pants, trim }) => {
    rod(g, pants, [0, 0, 0], [0, 1, 0], 0.153, 0.128)
    oval(g, pants, 0, 0.945, 0, 0.129, 0.181, 0.129)
    rod(g, trim, [0, 0.76, 0], [0, 0.84, 0], 0.137)
  })
  const b = kit.add(p, (g, { long, pants, shirt }) => {
    rod(g, long ? pants : skin, [0, 0, 0], [0, 1, 0], long ? 0.118 : 0.098, 0.084)
    oval(g, long ? pants : skin, 0, 0.04, 0, 0.103, 0.174, 0.103)
    rod(g, milk, [0, 0.611, 0], [0, 0.994, 0], 0.102, 0.084)
    rod(g, shirt, [0, 0.65, 0], [0, 0.726, 0], 0.105)
  })
  const foot = kit.add(p, (g, { shirt, trim }) => {
    rod(g, tire, [-0.098, -0.111, 0], [0.163, -0.111, 0], 0.046)
    oval(g, milk, 0.045, -0.063, 0, 0.221, 0.05, 0.132)
    oval(g, shirt, 0.033, 0.006, 0, 0.202, 0.111, 0.12)
    oval(g, trim, 0.168, -0.002, 0, 0.091, 0.067, 0.118)
  })
  const up = V(0, 1, 0)
  const link = (part, start, end) => {
    let diff = end.clone().sub(start)
    part.position.copy(start)
    part.scale.y = diff.length()
    part.quaternion.setFromUnitVectors(up, diff.normalize())
  }
  return (angle) => {
    let hip = V(-0.383, 1.477, 0.179 * s)
    let ankle = V(-0.067 + s * cos(angle) * 0.23, 0.713 + s * sin(angle) * 0.23, 0.242 * s)
    let d = hip.distanceTo(ankle)
    const h = Math.sqrt(Math.max(0, 0.56 ** 2 - (d / 2) ** 2))
    let knee = hip
      .clone()
      .lerp(ankle, 0.5)
      .addScaledVector(V(hip.y - ankle.y, ankle.x - hip.x, 0).normalize(), h)
    link(a, hip, knee)
    link(b, knee, ankle)
    foot.position.copy(ankle)
    foot.rotation.z = 0.12 * cos(angle) * s
  }
}
export function duck(p, x, y, z, k) {
  const g = group(p, x, y, z)
  g.scale.setScalar(k)
  oval(g, gold, 0, 0, 0, 0.65, 0.425, 0.49)
  oval(g, 0xffce18, 0.326, 0.399, 0, 0.383)
  oval(g, 0xff740a, 0.654, 0.335, 0, 0.261, 0.107, 0.245)
  oval(g, gold, -0.528, 0.134, 0, 0.243, 0.159, 0.151).rotation.z = -0.579
  for (const s of sides) {
    oval(g, ink, 0.506, 0.486, 0.31 * s, 0.064)
    oval(g, 0xffe12c, -0.117, 0, 0.401 * s, 0.344, 0.203, 0.119)
  }
  return bake(g)
}
export function bananaProp(p) {
  const banana = group(p, 0, 0.918, 0)
  taper(
    banana,
    0xffd218,
    [
      [-1.46, 0.69, 0],
      [-1.142, 0.155, 0],
      [-0.28, -0.099, 0],
      [0.868, -0.053, 0],
      [1.464, 0.553, 0],
    ],
    [0.048, 0.229, 0.322, 0.328, 0.251, 0.069],
    1.17,
  )
  rod(banana, 0x8d5323, [1.452, 0.532, 0], [1.549, 0.722, 0], 0.084, 0.058)
  oval(banana, 0x87552b, -1.455, 0.699, 0, 0.071)
  return banana
}
function jokes(p) {
  const banana = bananaProp(p)
  const ducky = group(p)
  duck(ducky, 0.804, 1.04, 0, 1.29)
  duck(ducky, -0.978, 0.998, 0, 0.67)
  duck(ducky, -0.405, 3.979, 0, 0.53)
  const rainbow = group(p)
  for (const [i, c] of [0xff283b, 0xff8618, 0xffe231, 0x4fe784, 0x3eacff, 0x973eff].entries()) {
    const h = 1.326 - i * 0.112
    arc(
      rainbow,
      c,
      [
        [-0.417, h, -0.13],
        [-1.281, h + 0.148, -0.43],
        [-2.264, h - 0.169, -0.831],
        [-3.393, h + 0.028, -0.838],
        [-4.174, h - 0.138, -0.819],
        [-5.49, h + 0.044, -0.831],
      ],
      0.074,
    )
  }
  for (let g of [banana, ducky, rainbow]) {
    bake(g)
    g.visible = false
  }
  return { banana, ducky, rainbow }
}

export function rider(parent, dad) {
  const root = group(parent),
    rig = group(root),
    body = group(rig)
  const color = frameBlack
  const { skin } = dad ? dadStyle : ollieStyle
  const kit = clothes(dad)
  const wheels = [wheel(rig, -0.884, color), wheel(rig, 0.892, color)]
  const bike = frame(rig, color)
  handlebar(rig)
  const pedals = group(rig, -0.067, 0.603)
  for (let s of sides) rod(pedals, tire, [0, 0, 0.144 * s], [0.23 * s, 0, 0.225 * s], 0.026)
  bake(pedals)
  const legs = sides.map((s) => makeLeg(rig, s, kit, skin))
  const character = head(body, dad, kit)
  kit.add(body, jacket, -0.254, 1.845, 0).rotation.z = -0.308
  oval(body, skin, -0.112, 2.215, 0, 0.193, 0.22, 0.188)
  kit.add(body, (g, look) => {
    oval(g, look.pants, -0.384, 1.475, 0, 0.269, 0.18, 0.284)
    oval(g, look.shirt, -0.326, 1.659, 0, 0.332, 0.18, 0.34)
    for (const s of sides) {
      const shoulder = [-0.143, 2.079, s * 0.269],
        elbow = [0.118, 1.807, s * 0.419],
        hand = [0.553, 1.743, s * 0.433]
      const arm = [shoulder, elbow, hand]
      const glove = look.region === 'peaks' ? look.pants : skin
      arc(g, look.long ? look.shirt : skin, arm, 0.093)
      sleeve(g, look, arm, look.long ? 0.129 : 0.145)
      oval(g, glove, ...hand, 0.128, 0.119, 0.106)
      oval(g, glove, 0.593, 1.805, 0.374 * s, 0.066)
    }
  })
  bake(body)
  const pranks = dad ? jokes(rig) : {}
  const shade = shadow(root, 0, 0, 1.722, 0.619)
  const patches = wheels.map((w) => shadow(root, w.position.x, 0, 0.439, 0.286))
  const start = dad ? 0.972 : 0.808
  root.scale.setScalar(start)
  return {
    root,
    rig,
    frontWheel: wheels[1],
    face: character.face,
    start,
    wear: kit.wear,
    update(options) {
      const { time, run, jump, prank, amount, yaw } = options
      root.rotation.y = yaw
      const bounce = jump + (prank === 2 ? amount * (0.86 - jump * 0.55) : 0)
      rig.position.y = bounce + 0.008 * (1 + sin(run * 7))
      rig.rotation.z = options.tilt ?? 0.115 * jump + (prank === 2 ? 0.19 : 0) * amount
      shade.material.opacity = 0.65 - bounce * 0.255
      for (let patch of patches) patch.material.opacity = Math.max(0, 0.87 - bounce * 2)
      for (let w of wheels) w.rotation.z = -run / 0.532
      const angle = -run * 1.825
      pedals.rotation.z = angle
      for (let leg of legs) leg(angle)
      body.position.y = sin(run * 3.65) * 0.023 + 0.011 * sin(time * 3.3)
      character.animate(options)
      if (dad) {
        pranks.banana.visible = prank === 0
        pranks.ducky.visible = prank === 3
        pranks.rainbow.visible = prank === 2
        bike.visible = prank !== 0
        pranks.ducky.rotation.z = 0.12 * sin(time * 12)
      }
    },
  }
}
