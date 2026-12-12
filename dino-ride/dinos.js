import {
  group,
  oval,
  rod,
  arc,
  eye,
  bake,
  shadow,
  taper,
  PI,
  sin,
  cos,
  milk,
  ink,
  rose,
  gold,
} from './toys.js'

const palette = [
  [0x47bd52, 0xcaff8a, 0xff7825, 0x209763],
  [0x985cee, 0xffbcdd, 0xff509a, 0x7142c8],
  [0xff721f, 0xffdf89, 0x00bcaa, 0xd33c27],
]
const sides = [-1, 1]

export function dinosaur(scene, index) {
  const [color, cream, spike, spots] = palette[index]
  const long = index === 1,
    horns = index === 2
  const root = group(scene),
    body = group(root)
  const floor = shadow(root, 0.05, 0, 1.56, 1.05)
  floor.material.opacity = 0.53
  // The dinosaurs look along their local Z axis.
  oval(body, color, 0, 1, 0, 0.708, 0.864, 0.86)
  oval(body, cream, 0, 0.974, 0.288, 0.643, 0.794, 0.677)
  const tail = group(body, 0, 0.898, -0.31)
  taper(
    tail,
    color,
    [
      [0, 0, 0],
      [0.12, -0.086, -0.667],
      [0.16, 0.033, -1.45],
      [0.035, 0.551, -2.045],
    ],
    [0.609, 0.508, 0.271, 0.159, 0.014],
  )
  for (let i = 0; i < 5; i++) {
    const z = -0.636 - i * 0.276
    const y = 0.38 - 0.057 * i + 0.044 * (i - 1) ** 2
    oval(tail, spike, 0.108, y, z, 0.092, 0.258 - i * 0.032, 0.143 - i * 0.012).rotation.x = -0.41
  }
  bake(tail)
  const feet = [],
    arms = []
  for (let s of sides) {
    const foot = group(body, s * 0.448, 0.88, -0.052)
    oval(foot, color, 0, -0.196, 0, 0.329, 0.524, 0.426)
    oval(foot, color, 0, -0.669, 0.138, 0.337, 0.221, 0.507)
    for (let i = -1; i <= 1; i++)
      oval(foot, milk, i * 0.171, -0.726, 0.574 - 0.058 * Math.abs(i), 0.088, 0.094, 0.106)
    feet.push(bake(foot))
    const arm = group(body, s * 0.574, 1.322, 0.45)
    arc(
      arm,
      color,
      [
        [0, 0, 0],
        [s * 0.178, -0.239, 0.092],
        [s * 0.18, -0.306, 0.318],
      ],
      0.144,
    )
    oval(arm, color, s * 0.17, -0.302, 0.37, 0.179, 0.143, 0.136)
    for (let i = 0; i < 2; i++) oval(arm, milk, s * (0.1 + i * 0.129), -0.336, 0.475, 0.046, 0.053, 0.064)
    arms.push(bake(arm))
  }
  if (long) {
    arc(
      body,
      color,
      [
        [0, 1.41, 0],
        [0, 2.14, -0.104],
        [0, 2.945, 0.143],
        [0, 3.145, 0.389],
      ],
      0.372,
    )
    arc(
      body,
      cream,
      [
        [0, 1.503, 0.147],
        [0, 2.147, 0.049],
        [0, 2.945, 0.259],
        [0, 3.108, 0.444],
      ],
      0.268,
    )
    for (let i = 0; i < 4; i++)
      oval(body, spike, 0, 1.812 + 0.3 * i, -0.41 + 0.023 * i * i, 0.154, 0.162, 0.16)
  }
  bake(body)
  const head = group(body, 0, long ? 3.236 : 2.271, 0.22)
  head.scale.setScalar(long ? 0.861 : horns ? 0.964 : 1)
  if (horns) {
    for (let i = -3; i <= 3; i++) {
      let a = i * 0.44
      oval(head, spike, sin(a) * 1.02, cos(a) * 1.07, -0.403, 0.391, 0.402, 0.193)
      oval(head, color, sin(a) * 0.911, cos(a) * 0.977, -0.346, 0.402, 0.392, 0.172)
      oval(head, gold, sin(a) * 1.088, cos(a) * 1.163, -0.17, 0.11, 0.121, 0.041)
    }
    oval(head, color, 0, 0.397, -0.376, 1.211, 0.969, 0.226)
  } else {
    for (let i = 0; i < 4; i++) {
      oval(head, spike, 0, 0.898 - i * i * 0.06, 0.218 - i * 0.375, 0.128, 0.326, 0.213).rotation.x =
        -0.28 * i
    }
  }
  oval(head, color, 0, 0, 0, 1.048, 1.01, 0.907)
  const jaw = group(head, 0, -0.331, 0.459)
  oval(jaw, cream, 0, -0.184, 0.378, 0.791, 0.363, 0.71)
  oval(jaw, 0x642133, 0, 0.009, 0.449, 0.74, 0.262, 0.656)
  oval(jaw, rose, 0, -0.014, 0.857, 0.452, 0.163, 0.271)
  bake(jaw)
  oval(head, color, 0, -0.039, 0.869, 0.856, 0.468, 0.792)
  for (let s of sides) {
    oval(head, spots, s * 0.293, 0.186, 1.496, 0.075, 0.095, 0.082)
    oval(head, 0xff8872, s * 0.874, -0.091, 0.502, 0.156, 0.092, 0.056).rotation.y = 0.897 * s
    for (let i = 0; i < 2; i++) {
      let x = 0.354 + i * 0.257
      rod(
        head,
        milk,
        [s * x, -0.239, 1.427 - i * 0.201],
        [s * x, -0.493 + i * 0.038, 1.408 - i * 0.202],
        0.101,
        0.041,
      )
    }
    if (horns)
      taper(
        head,
        milk,
        [
          [s * 0.57, 0.603, 0.352],
          [s * 0.628, 0.969, 0.596],
          [s * 0.698, 1.222, 0.946],
        ],
        [0.188, 0.148, 0.093, 0.007],
      )
    if (long) {
      oval(head, color, s * 0.867, 0.434, -0.163, 0.374, 0.186, 0.173).rotation.z = s * 0.583
      oval(head, cream, s * 0.917, 0.44, -0.022, 0.244, 0.094, 0.08).rotation.z = s * 0.583
    }
    for (let i = 0; i < 3; i++)
      oval(head, spots, s * (0.999 - i * 0.083), 0.007 + i * 0.14, -0.216 - i * 0.127, 0.066, 0.099, 0.089)
  }
  if (horns)
    taper(
      head,
      milk,
      [
        [0, 0.318, 1.274],
        [0, 0.625, 1.339],
        [0, 0.815, 1.47],
      ],
      [0.176, 0.115, 0.077, 0.002],
    )
  const eyes = []
  for (let s of sides) {
    const g = group(head, s * 0.522, 0.425, 0.693)
    g.rotation.y = s * 0.369
    oval(g, 0xfffdeb, 0, 0.022, 0, 0.244, 0.323, 0.162)
    eye(g, -s * 0.025, 0.045, 0.138, 0.17, 0)
    eyes.push(bake(g))
    arc(
      head,
      spots,
      [
        [s * 0.355, 0.774, 0.499],
        [s * 0.484, 0.797, 0.399],
        [s * 0.585, 0.733, 0.38],
      ],
      0.047,
    )
  }
  bake(head)
  return {
    root,
    body,
    head,
    feet,
    point(amount) {
      head.rotation.x -= amount * 0.45
      head.rotation.y -= amount * 0.36
      arms[0].rotation.z -= amount * 1.44
      arms[1].rotation.z += amount * 0.47
    },
    update(time, joy, pose, walking) {
      const bounce = Math.abs(sin(time * 7.8)) * joy
      body.position.y = 0.043 + 0.043 * sin(time * 2.84) + bounce * 0.461
      body.rotation.y = 0.151 * sin(time * 10) * joy
      floor.scale.setScalar(1 - bounce * 0.277)
      tail.rotation.y = sin(time * 2.16) * 0.175
      head.rotation.x = -0.088 + sin(time * 2.6) * 0.049 - 0.169 * bounce
      head.rotation.z = sin(time * 2) * 0.064 + 0.165 * joy * sin(time * 7.8)
      head.rotation.y = pose * 0.317 + sin(time * 1.73) * 0.068
      jaw.rotation.x = 0.076 + 0.082 * sin(time * 3.116) + joy * (0.242 + 0.22 * sin(time * 16))
      for (let i = 0; i < 2; i++) {
        feet[i].rotation.x = sin(time * 6 + i * PI) * walking * 0.424
        arms[i].rotation.z =
          (2 * i - 1) * (0.365 + 0.174 * sin(time * 3) + joy * 1.26 + (i ? 0.77 * pose : 0))
        for (const e of eyes[i].children)
          e.scale.y = 1 - 0.964 * Math.pow(Math.max(0, cos(time * 1.536 + 0.52)), 160)
      }
    },
  }
}

// A little pterosaur keeps pace with the bikes between stops.
export function flyer(scene) {
  const root = group(scene)
  const body = group(root)
  const pink = 0xff4882,
    light = 0xffaeae,
    plum = 0xc82363
  oval(body, pink, 0, 0, -0.1, 0.439, 0.44, 0.655)
  oval(body, 0xffeab4, 0, -0.103, 0.044, 0.382, 0.371, 0.523)
  const head = group(body, 0, 0.353, 0.364)
  taper(
    head,
    pink,
    [
      [0, 0.106, -0.22],
      [0, 0.266, -0.601],
      [0, 0.483, -1.196],
    ],
    [0.28, 0.226, 0.117, 0.011],
  )
  oval(head, pink, 0, 0, 0, 0.586, 0.537, 0.543)
  oval(head, 0xff7823, 0, -0.242, 0.548, 0.432, 0.135, 0.407)
  oval(head, 0x87223b, 0, -0.171, 0.591, 0.424, 0.069, 0.422)
  oval(head, gold, 0, -0.098, 0.573, 0.463, 0.162, 0.5)
  const wings = []
  for (const s of sides) {
    oval(head, milk, s * 0.259, 0.112, 0.402, 0.173, 0.21, 0.13)
    eye(head, s * 0.251, 0.123, 0.508, 0.116, 0)
    oval(head, rose, s * 0.439, -0.052, 0.324, 0.107, 0.059, 0.054).rotation.y = s * 0.79
    oval(head, 0xda6120, s * 0.114, 0.027, 0.818, 0.032)
    const wing = group(body, s * 0.283, 0.025, -0.122)
    taper(
      wing,
      pink,
      [
        [0, 0, 0],
        [0.513 * s, 0.143, 0.023],
        [1.031 * s, 0.089, -0.128],
        [1.542 * s, -0.102, -0.394],
      ],
      [0.195, 0.19, 0.14, 0.086, 0.002],
      2.09,
    )
    arc(
      wing,
      plum,
      [
        [0, 0.019, 0.276],
        [s * 0.548, 0.151, 0.328],
        [s * 1.032, 0.107, 0.047],
        [s * 1.469, -0.079, -0.317],
      ],
      0.043,
    )
    oval(wing, light, s * 0.739, 0.137, 0.217, 0.074, 0.083, 0.063)
    wings.push(bake(wing))
    oval(body, gold, s * 0.236, -0.224, -0.521, 0.141, 0.083, 0.27)
  }
  bake(body)
  bake(head)
  return {
    root,
    update(t, roll) {
      body.rotation.z = roll * PI * 2 + sin(t * 2.311) * 0.096
      head.rotation.y = -0.42 + 0.174 * sin(t * 2.103)
      head.rotation.x = -0.146 + 0.098 * sin(t * 3.417)
      for (let i = 0; i < 2; i++) wings[i].rotation.z = (i ? 1 : -1) * (0.088 + 0.58 * sin(t * 8.261))
    },
  }
}
