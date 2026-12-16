import { duck, bananaProp } from './riders.js'
import { arc, bake, eye, gold, group, milk, oval, rose, sin, cos, smooth, TAU, star, rod, taper } from './toys.js'
import { popTime } from './ride.js'

const rainbow = [0xff3054, 0xff8124, 0xffdd0b, 0x5cde39, 0x16caff, 0x7557eb, 0xfe49aa]
const sides = [-1, 1]
function chicken(face) {
  const hen = group(face, 0, 0.94, 0)
  oval(hen, milk, 0, 0.2, 0, 0.934, 0.719, 0.96)
  for (const s of sides) {
    eye(hen, s * 0.346, 0.346, 0.875, 0.13, s)
    oval(hen, 0xff87ab, s * 0.557, 0.147, 0.764, 0.124, 0.073, 0.073)
  }
  for (let i = -1; i <= 1; i++)
    oval(hen, rose, 0, 0.932, i * 0.317, 0.127, 0.244 - Math.abs(i) * 0.061, 0.232)
  oval(hen, rose, 0, -0.183, 0.948, 0.109, 0.189, 0.117)
  oval(hen, 0xff6a02, 0, 0.01, 0.939, 0.252, 0.106, 0.284)
  oval(hen, gold, 0, 0.098, 0.963, 0.299, 0.119, 0.339)
  const wings = sides.map((s) => {
    const wing = group(hen, s * 0.737, 0.237, 0)
    for (let i = -1; i <= 1; i++)
      oval(wing, 0xfff8d5, s * (0.499 - i * i * 0.062), 0, 0.25 * i, 0.48, 0.139, 0.189)
    return bake(wing)
  })
  bake(hen)
  return {
    root: hen,
    update(t) {
      hen.rotation.x = 0.16 + sin(14 * t) * 0.137
      wings.forEach((w, i) => (w.rotation.z = sides[i] * sin(18 * t) * 0.72))
    },
  }
}
function wig(face) {
  const curls = group(face, 0, 0.779, 0)
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 12; i++) {
      const a = (TAU * (i + row * 0.5)) / 12
      const r = row ? 0.546 : 0.895
      const y = row ? 0.424 : 0.127 * cos(a) - 0.114
      oval(curls, rainbow[(i + 3 * row) % 7], r * sin(a), y, r * cos(a), row ? 0.516 : 0.42)
    }
  }
  oval(curls, 0xfe49aa, 0, 0.568, 0, 0.476)
  return {
    root: bake(curls),
    update(t) {
      curls.rotation.y = 0.294 * sin(8 * t)
    },
  }
}
function sundae(face) {
  const cream = group(face, 0, 0.68, 0)
  oval(cream, 0xfff9e4, 0, 0.16, 0, 1.014, 0.474, 1.012)
  for (let i = 0; i < 13; i++) {
    const a = (i * TAU) / 13
    oval(cream, milk, 0.774 * sin(a), 0.014, 0.774 * cos(a), 0.29, 0.24 + 0.109 * (1 + sin(a * 5)), 0.29)
    oval(cream, rainbow[i % 7], 0.856 * sin(a), 0.33, 0.856 * cos(a), 0.116, 0.048, 0.077).rotation.z = i
  }
  oval(cream, milk, 0, 0.513, 0, 0.729, 0.279, 0.697)
  oval(cream, milk, 0, 0.724, 0, 0.434, 0.244, 0.427)
  oval(cream, 0xff1b42, 0, 1.009, 0.179, 0.301)
  oval(cream, milk, -0.109, 1.116, 0.43, 0.057)
  arc(
    cream,
    0x45851d,
    [
      [0, 1.229, 0.179],
      [0.041, 1.44, 0.143],
      [0.252, 1.572, 0.164],
    ],
    0.046,
  )
  return {
    root: bake(cream),
    update(t) {
      cream.rotation.z = 0.124 * sin(11 * t)
    },
  }
}
function gum(face) {
  const bubble = group(face, 0, -0.313, 0.719)
  oval(bubble, 0xff4899, 0, 0, 0.948, 1)
  oval(bubble, 0xffb5db, -0.34, 0.511, 1.736, 0.29, 0.157, 0.052).rotation.z = 0.48
  oval(bubble, milk, -0.618, 0.21, 1.71, 0.081)
  return {
    root: bake(bubble),
    update(t, age) {
      bubble.scale.setScalar(0.13 + smooth(age / popTime) * 0.929 + 0.044 * sin(t * 15))
      bubble.visible = age < popTime
    },
  }
}

function mustache(face) {
  const whiskers = group(face, 0, -0.265, 0.794)
  const curls = sides.map((s) => {
    const curl = group(whiskers)
    taper(curl, 0x492036, [
      [0, 0, 0], [0.33 * s, -0.09, 0], [0.72 * s, -0.1, -0.06],
      [0.93 * s, 0.19, -0.12], [0.75 * s, 0.29, -0.12], [0.71 * s, 0.14, -0.1],
    ], [0.085, 0.218, 0.135, 0.086, 0.054, 0.009])
    oval(curl, 0x904552, 0.36 * s, -0.018, 0.18, 0.145, 0.034, 0.024).rotation.z = -s * 0.24
    return bake(curl)
  })
  return {
    root: whiskers,
    update(t, age) {
      const size = 0.23 + 0.77 * smooth(age / 0.4) + 0.09 * sin(age * 15)
      curls.forEach((curl, i) => {
        curl.scale.setScalar(size)
        curl.rotation.z = sides[i] * 0.22 * sin(age * 13 + i)
      })
    },
  }
}

function bunny(face) {
  const root = group(face)
  const ears = sides.map((s) => {
    const ear = group(root, s * 0.36, 0.73, 0)
    oval(ear, milk, 0, 0.57, 0, 0.305, 0.78, 0.205)
    oval(ear, 0xff77ac, 0, 0.61, 0.108, 0.185, 0.58, 0.12)
    oval(root, milk, 0.137 * s, -0.303, 0.72, 0.176, 0.131, 0.144)
    oval(root, milk, 0.069 * s, -0.44, 0.738, 0.063, 0.126, 0.05)
    return bake(ear)
  })
  oval(root, 0xff5792, 0, -0.185, 0.838, 0.15, 0.115, 0.106)
  return {
    root: bake(root),
    update(t, age) {
      ears.forEach((ear, i) => {
        ear.rotation.z = -sides[i] * (0.36 + 0.32 * sin(age * 8 + i))
        ear.rotation.x = 0.58 * Math.max(0, sin(age * 8 + i + 1))
      })
    },
  }
}

function propeller(face) {
  const root = group(face, 0, 0.91, 0)
  oval(root, rose, 0, 0, 0, 0.4, 0.21, 0.4)
  rod(root, gold, [0, 0, 0], [0, 0.48, 0], 0.095)
  const rotor = group(root, 0, 0.45, 0)
  for (const s of sides) {
    oval(rotor, s > 0 ? 0x16caff : 0xff3054, s * 0.69, 0, 0, 0.726, 0.081, 0.258).rotation.x = s * 0.38
    oval(rotor, milk, s * 1.12, 0.034, 0, 0.073, 0.067, 0.192)
  }
  oval(rotor, gold, 0, 0.055, 0, 0.221)
  bake(rotor)
  return {
    root: bake(root),
    update(t, age) {
      rotor.rotation.y = age * (4 + 3 * age)
      root.rotation.z = 0.14 * sin(age * 9)
    },
  }
}

function octopus(face) {
  const root = group(face, 0, 1.12, 0)
  const pink = 0xec388b
  oval(root, pink, 0, 0.32, 0, 0.84, 0.78, 0.8)
  for (const s of sides) {
    oval(root, milk, s * 0.283, 0.37, 0.711, 0.187, 0.228, 0.113)
    eye(root, s * 0.283, 0.36, 0.805, 0.109, s)
    oval(root, 0xff9ab2, s * 0.513, 0.091, 0.59, 0.135, 0.074, 0.068)
  }
  arc(root, 0x6a1546, [[-0.125, 0.14, 0.811], [0, 0.059, 0.805], [0.125, 0.14, 0.811]], 0.032)
  const arms = Array.from({ length: 8 }, (_, i) => {
    const a = (i + 0.5) * TAU / 8
    const arm = group(root, 0.48 * sin(a), -0.06, 0.48 * cos(a))
    arm.rotation.y = a
    const tip = group(arm)
    arc(tip, pink, [[0, 0, 0], [0, -0.18, 0.4], [0, -0.12, 0.72], [0, 0.097, 0.79]], 0.153)
    oval(tip, 0xffadb3, 0, -0.215, 0.773, 0.09)
    return bake(tip)
  })
  return {
    root: bake(root),
    update(t, age) {
      arms.forEach((tip, i) => (tip.rotation.x = 0.43 * sin(age * 9 + i * 1.6)))
      root.rotation.y = 0.24 * sin(age * 5)
    },
  }
}

// Build each prop only on its first appearance. They move with Dad's helmet.
export function surprises(face) {
  const makers = { 4: chicken, 5: wig, 6: sundae, 7: gum, 8: mustache, 9: bunny, 10: propeller, 11: octopus }
  const props = {}
  let active
  return (i, t, age, amount) => {
    if (active) active.root.visible = false
    if (!makers[i]) return
    active = props[i] ??= makers[i](face)
    active.root.visible = true
    active.root.scale.setScalar(0.75 + amount * 0.25)
    active.update(t, age)
  }
}

// One dress-up prop shared by all three friends. Dad goes first, then the
// dinosaur copies his joke. Keep the prop attached during jumps and nods.
export function copyDad() {
  let rack, play, banana, ducky, specs, mount
  return (head, prank, time, age) => {
    if (rack) rack.visible = false
    if (prank < 0 || age < 0.18) return
    if (!rack) {
      rack = group(head)
      banana = bake(bananaProp(rack))
      banana.scale.setScalar(0.78)
      banana.position.set(0, 1.29, 0.31)
      banana.rotation.y = -0.18
      ducky = duck(rack, 0, 1.41, 0.24, 1.21)
      ducky.rotation.y = -0.46
      specs = group(rack)
      for (const side of sides) {
        star(specs, side * 0.53, 0.47, 1.11, 0.47, gold)
        star(specs, side * 0.53, 0.47, 1.18, 0.33, 0x9636ed)
        oval(specs, side * 0.53 - 0.1, 0.57, 1.25, 0.067)
      }
      rod(specs, rose, [-0.47, 0.51, 1.08], [0.47, 0.51, 1.08], 0.07)
      bake(specs)
      mount = group(rack)
      play = surprises(mount)
    }
    if (rack.parent !== head) head.add(rack)
    rack.visible = true
    rack.scale.setScalar(0.88 + 0.12 * smooth((age - 0.18) / 0.22))
    ducky.visible = prank === 3
    banana.visible = prank === 0
    specs.visible = prank === 1
    ducky.rotation.z = 0.15 * sin(time * 12)
    banana.rotation.z = 0.19 * sin(time * 7)
    // A dinosaur's snout sticks out farther than Dad's nose.
    mount.position.set(0, prank === 8 ? 0.1 : 0.27, prank === 8 ? 0.91 : 0.22)
    play(prank === 2 ? 5 : prank, time, age, 1)
  }
}
