import {
  group,
  oval,
  arc,
  taper,
  rod,
  eye,
  star,
  shadow,
  bake,
  milk,
  ink,
  rose,
  gold,
  PI,
  sin,
  cos,
  smooth,
} from './toys.js'

const sides = [-1, 1]
const cheek = 0xff6685
function crest(head, { crest, accent }) {
  const top = group(head, 0, 0.59, -0.04)
  for (const s of sides) {
    switch (crest) {
      case 'antennae':
        arc(
          top,
          accent,
          [
            [s * 0.22, -0.08, 0],
            [s * 0.3, 0.18, 0],
            [s * 0.51, 0.33, 0],
          ],
          0.047,
        )
        oval(top, accent, s * 0.51, 0.33, 0, 0.149)
        oval(top, milk, s * 0.51 - 0.04, 0.4, 0.11, 0.035)
        break
      case 'horns':
        taper(
          top,
          milk,
          [
            [s * 0.38, -0.18, 0.1],
            [s * 0.55, 0.02, 0.19],
            [s * 0.53, 0.36, 0.26],
          ],
          [0.15, 0.17, 0.11, 0.006],
        )
        oval(top, accent, s * 0.43, -0.043, 0.19, 0.23, 0.11, 0.22)
        break
      case 'bow':
        oval(top, accent, s * 0.26, 0.14, 0.29, 0.31, 0.215, 0.13).rotation.z = s * 0.36
        oval(top, 0xff85d8, s * 0.29, 0.125, 0.39, 0.158, 0.064, 0.06)
        break
      case 'fins':
      case 'wings':
        for (let i = 0; i < 3; i++) {
          const wing = crest === 'wings'
          oval(
            top,
            wing ? milk : accent,
            s * (0.715 + 0.045 * i),
            -0.6 + 0.18 * i,
            -0.11,
            0.167,
            0.33 + i * 0.03,
            0.101,
          ).rotation.z = -s * (1.53 - i * 0.38)
        }
        break
    }
  }
  switch (crest) {
    case 'frill':
      for (let i = -4; i <= 4; i++) {
        const a = i * 0.438
        oval(top, rose, 0.89 * sin(a), 0.75 * cos(a) - 0.6, -0.24, 0.257, 0.28, 0.14)
        oval(top, accent, 0.942 * sin(a), 0.827 * cos(a) - 0.6, -0.124, 0.117, 0.117, 0.058)
      }
      break
    case 'flower':
      for (let i = 0; i < 6; i++) {
        const a = (i * PI) / 3
        oval(top, accent, 0.217 * sin(a), 0.12 + 0.217 * cos(a), 0.32, 0.154, 0.219, 0.098).rotation.z = -a
      }
      oval(top, gold, 0, 0.12, 0.401, 0.171)
      break
    case 'crown':
      rod(top, accent, [0, 0, 0], [0, 0.21, 0], 0.383, 0.434)
      for (let i = 0; i < 6; i++) {
        const a = (i * PI) / 3
        const x = sin(a) * 0.323,
          z = cos(a) * 0.323
        rod(top, accent, [x, 0.18, z], [x * 1.43, 0.45, z * 1.43], 0.172, 0.02)
        oval(top, i % 2 ? rose : 0x00dce5, x * 1.43, 0.45, z * 1.43, 0.073)
      }
      star(top, 0, 0.116, 0.437, 0.14)
      break
    case 'bow':
      oval(top, gold, 0, 0.124, 0.39, 0.149)
      break
    case 'crystals':
      for (let i = -1; i <= 1; i++) {
        const h = i ? 0.18 : 0.35
        rod(top, accent, [i * 0.24, -0.116, 0], [i * 0.39, h, 0], 0.122, 0.165, 6)
        rod(top, 0xc7fffc, [i * 0.39, h, 0], [i * 0.49, h + 0.172, 0], 0.165, 0.001, 6)
      }
      break
    case 'spikes':
    case 'fins':
      for (let i = 0; i < 3; i++)
        oval(top, accent, 0, 0.107 - i * 0.084, 0.246 - i * 0.33, 0.136, 0.31, 0.162).rotation.x =
          -0.47 - i * 0.18
      break
  }
  bake(top)
}

function baby(parent, pet) {
  const { skin, accent } = pet
  const body = group(parent)
  const head = group(body, 0, 1.284, 0.065)
  oval(body, skin, 0, 0.582, 0, 0.526, 0.566, 0.483)
  oval(body, 0xfff0a6, 0, 0.52, 0.269, 0.414, 0.461, 0.27)
  oval(head, skin, 0, 0, 0, 0.841, 0.718, 0.712)
  crest(head, pet)
  const lids = group(head)
  const eyes = [],
    paws = [],
    feet = []
  for (const s of sides) {
    eyes.push(eye(head, s * 0.38, 0.066, 0.638, 0.157, s))
    arc(
      lids,
      ink,
      [
        [s * 0.251, 0.046, 0.701],
        [s * 0.391, -0.014, 0.666],
        [s * 0.51, 0.039, 0.599],
      ],
      0.028,
    )
    oval(head, cheek, s * 0.57, -0.123, 0.522, 0.14, 0.077, 0.043).rotation.y = s * 0.7
    const paw = group(body, s * 0.434, 0.746, 0.187)
    oval(paw, skin, 0, -0.121, 0.04, 0.143, 0.264, 0.156)
    paws.push(bake(paw))
    const foot = group(body, s * 0.308, 0.184, 0.126)
    oval(foot, skin, 0, 0, 0, 0.234, 0.183, 0.32)
    for (let i = -1; i <= 1; i++)
      oval(foot, milk, 0.111 * i, -0.039, 0.285 - Math.abs(i) * 0.039, 0.061, 0.071, 0.067)
    feet.push(bake(foot))
  }
  bake(lids)
  oval(head, skin, 0, -0.214, 0.646, 0.523, 0.256, 0.341)
  for (const s of sides) oval(head, ink, s * 0.139, -0.127, 0.959, 0.038, 0.047, 0.021)
  const mouth = group(head, 0, -0.353, 0.927)
  oval(mouth, 0x611f41, 0, 0, 0, 0.212, 0.113, 0.064)
  oval(mouth, 0xff577a, 0, -0.052, 0.049, 0.14, 0.054, 0.023)
  for (const s of sides) oval(mouth, milk, s * 0.123, 0.043, 0.048, 0.038, 0.047, 0.022)
  for (const s of sides) {
    arc(
      mouth,
      0x611f41,
      [
        [s * 0.144, 0.022, 0.016],
        [s * 0.218, 0.051, -0.014],
        [s * 0.267, 0.126, -0.031],
      ],
      0.025,
    )
  }
  bake(mouth)
  bake(head)
  const tail = group(body, 0, 0.5, -0.269)
  taper(
    tail,
    skin,
    [
      [0, 0, 0],
      [-0.57, -0.13, -0.29],
      [-1.039, -0.056, -0.373],
      [-1.35, 0.32, -0.422],
    ],
    [0.29, 0.251, 0.17, 0.133, 0.016],
  )
  for (let i = 0; i < 3; i++)
    oval(tail, accent, -0.651 - 0.222 * i, 0.122 + 0.038 * i, -0.29 - i * 0.033, 0.091, 0.14, 0.092)
  bake(tail)
  bake(body)
  return {
    body,
    animate(t, walk, hop, sleep, chew) {
      body.rotation.y = 0.18 + 0.098 * sin(t * 1.94) + (walk ? 0.35 : 0)
      body.position.y = hop * 0.597 + (walk ? Math.abs(sin(t * 10)) * 0.094 : 0)
      body.scale.y = 1 + sin(t * 3) * 0.019 - sleep * 0.205
      head.rotation.z = 0.067 * sin(t * 2.43) + hop * 0.24 - sleep * 0.267
      head.rotation.x = -0.19 + sleep * 0.35 + chew * 0.172 + sin(t * 3.26) * 0.039
      tail.rotation.z = sin(t * 4) * 0.202
      lids.visible = sleep > 0.45
      mouth.scale.y = (0.884 + 0.41 * hop + chew) * (1 - sleep * 0.87)
      for (let i = 0; i < 2; i++) {
        eyes[i].visible = !lids.visible
        eyes[i].scale.y = 1 - 0.95 * Math.pow(Math.max(0, cos(t * 2)), 126)
        feet[i].position.y = 0.184 + (walk ? Math.max(0, sin(t * 10 + i * PI)) * 0.21 : 0)
        paws[i].rotation.z = sides[i] * (0.36 + 0.17 * sin(t * 5 + i * PI) + hop * 1.82)
      }
    },
  }
}

// The spots and two branching cracks hug the shell as it rocks.
function egg(parent, { skin, accent }) {
  const shell = group(parent, 0, 1, 0)
  oval(shell, milk, 0, 0, 0, 0.781, 1, 0.781)
  function surface(a, b) {
    return [sin(a) * cos(b) * 0.786, sin(b) * 1.006, cos(a) * cos(b) * 0.786]
  }
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 6; j++) {
      const a = ((j + 0.5 * (i % 2)) * PI) / 3,
        b = (i - 1) * 0.73
      const spot = oval(shell, i === 1 ? accent : skin, ...surface(a, b), 0.16, 0.196, 0.042)
      spot.rotation.order = 'YXZ'
      spot.rotation.y = a
      spot.rotation.x = -b
    }
  bake(shell)
  const cracks = sides.map((s) => {
    const joint = group(shell)
    arc(
      joint,
      0x603352,
      [
        [0, 0.12],
        [0.25, -0.061],
        [0.476, 0.136],
        [0.649, -0.15],
        [0.93, 0.02],
        [1.34, -0.16],
      ].map(([a, b]) => surface(a * s, b)),
      0.048,
    )
    return bake(joint)
  })
  return {
    shell,
    animate(t, taps, wobble) {
      cracks[0].visible = taps >= 1
      cracks[1].visible = taps >= 2
      shell.rotation.z = (0.12 + 0.27 * wobble) * sin(t * (wobble ? 26 : 4))
      shell.position.y = 1 + 0.154 * wobble
    },
  }
}

export function makePet(parent, pet) {
  const root = group(parent)
  const child = baby(root, pet)
  const surprise = egg(root, pet)
  const shade = shadow(root, 0, 0, 1.35, 0.89)
  return {
    root,
    update(t, taps, moving, age, sleep, chew) {
      const hatched = taps === 3
      const hop = sin(PI * Math.min(1, age / 0.69))
      shade.material.opacity = 0.73 - 0.41 * hop
      child.body.visible = hatched
      surprise.shell.visible = !hatched
      if (hatched) child.animate(t, moving, hop, sleep, chew)
      else surprise.animate(t, taps, smooth(1 - age / 0.46))
    },
  }
}

// Only the nursery gets a leaf cushion, daisies and a snack.
export function cushion(parent) {
  const root = group(parent)
  const leaves = group(root)
  oval(leaves, 0x029c63, 0, -0.123, 0, 1.38, 0.206, 0.97)
  for (let i = 0; i < 14; i++) {
    const a = (i * PI) / 7
    const leaf = oval(
      leaves,
      i % 2 ? 0x83da27 : 0x46ce43,
      1.111 * sin(a),
      -0.07,
      0.869 * cos(a),
      0.38,
      0.122,
      0.606,
    )
    leaf.rotation.order = 'YXZ'
    leaf.rotation.y = a
    leaf.rotation.x = -0.22
  }
  for (let i of [-1, 0, 1]) {
    for (let j = 0; j < 6; j++) {
      const a = (j * PI) / 3
      oval(
        leaves,
        i ? milk : 0xff6b97,
        i * 0.906 + 0.132 * sin(a),
        0.078 + 0.075 * cos(a),
        1.168 - 0.24 * i * i - 0.11 * cos(a),
        0.106,
        0.078,
        0.102,
      )
    }
    oval(leaves, gold, i * 0.906, 0.13, 1.168 - 0.24 * i * i, 0.113)
  }
  bake(leaves)
  const snack = group(root)
  taper(
    snack,
    0xffdf06,
    [
      [-0.556, 0.151, 0],
      [-0.329, -0.069, 0],
      [0.251, -0.069, 0],
      [0.569, 0.253, 0],
    ],
    [0.037, 0.127, 0.171, 0.119, 0.043],
  )
  rod(snack, 0x7b4934, [0.562, 0.24, 0], [0.598, 0.36, 0], 0.047)
  oval(snack, 0x7b4934, -0.551, 0.153, 0, 0.048)
  bake(snack)
  return {
    root,
    feed(age) {
      snack.visible = age < 1.41
      if (!snack.visible) return 0
      const close = smooth(age / 0.69)
      const bite = close * (0.5 + 0.5 * sin(age * 21))
      snack.position.set(0.99 - 0.84 * close, 0.5 + 0.747 * close - 0.077 * bite, 1.32)
      snack.rotation.z = -0.82 * (1 - close) + bite * 0.13
      snack.scale.setScalar(1 - smooth((age - 0.61) / 0.8))
      return bite
    },
  }
}
