import { group, oval, rod, star, ring, bake, PI, sin, cos, milk, gold, rose, ink } from './toys.js'
import { fabric, outfit } from './outfits.js'

// Only one friend is visible at a time. Transfer the two baked pieces
// separately so the hat follows the nodding head and the shirt follows the belly.
export function wardrobe() {
  const sets = new Map()
  let worn
  return ({ head, body }, region) => {
    if (worn?.shirt.parent === body && worn.region === region) return
    worn?.shirt.removeFromParent()
    worn?.hat?.removeFromParent()
    worn = sets.get(region)
    if (!worn) {
      const hat = region === 'valley' ? null : makeHat(head, region)
      worn = { region, hat, shirt: makeShirt(body, region) }
      sets.set(region, worn)
    } else {
      body.add(worn.shirt)
      if (worn.hat) head.add(worn.hat)
    }
  }
}

function makeShirt(body, region) {
  const g = group(body, 0, 1, 0.054)
  const look = outfit(region)
  const { shirt, trim } = look
  if (region === 'peaks') {
    for (let i = 0; i < 3; i++) {
      oval(g, shirt, 0, 0.017 + i * 0.195, 0, 0.78 - 0.017 * i * i, 0.27, 1.007 - 0.024 * i * i)
    }
  } else fabric(g, { ...look, region }, 0.756, 0.928, 0.956, 0.89, 1.702)

  function rib(y, width, thickness, color) {
    const band = ring(g, color, 0, y, 0, width, thickness)
    band.rotation.x = PI / 2
    band.scale.y = 1.275
  }
  rib(-0.116, 0.753, 0.042, trim)
  const scarf = ['bay', 'canyon', 'sky', 'peaks'].includes(region)
  rib(0.546, 0.609, scarf ? 0.093 : 0.052, scarf ? rose : trim)
  if (scarf) {
    oval(g, rose, 0.26, 0.398, 0.782, 0.123, 0.279, 0.087).rotation.x = -0.53
    oval(g, rose, 0.38, 0.459, 0.7, 0.102, 0.228, 0.082).rotation.z = 0.54
  }
  if (region === 'castle') {
    oval(g, 0xbc1434, 0, 0.131, -0.76, 0.826, 0.644, 0.222).rotation.x = 0.53
    oval(g, gold, 0, 0.283, 0.928, 0.179, 0.174, 0.07)
    oval(g, 0xff2165, 0, 0.283, 0.975, 0.117, 0.116, 0.061)
  } else if (region === 'canyon' || region === 'valley') {
    star(g, 0, 0.138, 0.963, 0.181, gold)
  } else if (region === 'pond' || region === 'sky') {
    for (const y of [0.015, 0.216, 0.397]) oval(g, trim, 0, y, 0.96 - y * y * 0.55, 0.061)
  } else if (region === 'candy') {
    for (const s of [-1, 1]) rod(g, 0xc01951, [0, 0.322, 0.881], [s * 0.244, 0.339, 0.86], 0.064, 0.129)
    oval(g, milk, 0, 0.318, 0.939, 0.097)
  }
  return bake(g)
}

function makeHat(head, region) {
  const hat = group(head, 0, 0.96, 0.16)
  const blue = 0x1663df,
    pink = 0xff328c
  if (region === 'bay') {
    oval(hat, ink, 0, 0, 0.22, 0.63, 0.072, 0.59)
    rod(hat, blue, [0, 0, 0], [0, 0.19, 0], 0.56, 0.6)
    oval(hat, milk, 0, 0.25, 0, 0.72, 0.202, 0.63)
    star(hat, 0, 0.17, 0.61, 0.142, gold)
  } else if (region === 'hills') {
    oval(hat, 0xf3b03e, 0, 0, 0, 0.89, 0.094, 0.71)
    oval(hat, 0xffc44b, 0, 0.09, 0, 0.59, 0.35, 0.51)
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4
      oval(
        hat,
        0xffde11,
        0.32 + 0.195 * sin(a),
        0.16 + 0.195 * cos(a),
        0.49,
        0.089,
        0.148,
        0.064,
      ).rotation.z = -a
    }
    oval(hat, 0x793721, 0.32, 0.16, 0.53, 0.147, 0.147, 0.084)
  } else if (region === 'peaks') {
    oval(hat, blue, 0, 0.03, 0, 0.67, 0.48, 0.57)
    oval(hat, milk, 0, 0.02, 0, 0.76, 0.16, 0.66)
    oval(hat, rose, 0, 0.54, 0, 0.198)
  } else if (region === 'candy') {
    for (const side of [-1, 1]) {
      rod(hat, pink, [0, 0.12, 0.3], [0.58 * side, 0.18, 0.28], 0.09, 0.3)
      oval(hat, milk, 0.41 * side, 0.21, 0.49, 0.064)
    }
    oval(hat, rose, 0, 0.14, 0.34, 0.237, 0.237, 0.194)
    for (let i = 0; i < 4; i++) {
      const a = (i * PI) / 2
      oval(hat, milk, 0.107 * sin(a), 0.14 + 0.107 * cos(a), 0.51, 0.042, 0.124, 0.024).rotation.z = -a
    }
  } else if (region === 'canyon') {
    oval(hat, 0xb55022, 0, 0, 0, 0.935, 0.094, 0.71)
    rod(hat, 0xcf712c, [0, 0, 0], [0, 0.41, 0], 0.58, 0.46)
    oval(hat, 0xd67729, 0, 0.4, 0, 0.47, 0.088, 0.47)
    rod(hat, 0x792d23, [0, 0.06, 0], [0, 0.2, 0], 0.593, 0.55)
    star(hat, 0, 0.165, 0.58, 0.18, gold)
  } else if (region === 'pond') {
    oval(hat, 0x1bb388, 0, 0, 0, 0.68, 0.112, 0.51)
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4
      const petal = oval(hat, i % 2 ? 0xff93ca : pink, 0.28 * sin(a), 0.19, 0.28 * cos(a), 0.155, 0.164, 0.31)
      petal.rotation.order = 'YXZ'
      petal.rotation.y = a
      petal.rotation.x = -0.55
    }
    oval(hat, gold, 0, 0.29, 0, 0.21)
  } else if (region === 'sky') {
    oval(hat, rose, 0, 0.01, 0, 0.66, 0.35, 0.59)
    oval(hat, blue, 0, 0, 0.36, 0.593, 0.082, 0.45)
    rod(hat, ink, [0, 0.31, 0], [0, 0.48, 0], 0.05)
    oval(hat, gold, 0, 0.48, 0, 0.76, 0.063, 0.132).rotation.z = 0.12
    oval(hat, blue, 0, 0.48, 0, 0.111)
  } else if (region === 'cave') {
    oval(hat, 0x6352be, 0, 0, 0, 0.58, 0.13, 0.51)
    for (let i = -1; i <= 1; i++) {
      const x = i * 0.337
      const y = i ? 0.32 : 0.49
      rod(hat, i ? 0xaa56fc : 0x15cbfd, [x * 0.53, 0, 0.09], [x, y, 0.1], 0.12, 0.16)
      rod(hat, i ? 0xef9bff : 0x72fff1, [x, y, 0.1], [x * 1.2, y + 0.2, 0.1], 0.16, 0.002)
    }
  } else if (region === 'castle') {
    rod(hat, gold, [0, -0.05, 0], [0, 0.28, 0], 0.51, 0.55)
    for (let i = 0; i < 7; i++) {
      const a = (2 * PI * i) / 7,
        x = sin(a) * 0.446,
        z = cos(a) * 0.446
      rod(hat, gold, [x, 0.22, z], [x * 1.16, 0.529, z * 1.16], 0.17, 0.018)
      oval(hat, i % 2 ? blue : rose, x * 1.16, 0.535, z * 1.16, 0.074)
      oval(hat, i % 2 ? 0x24eeef : pink, x * 1.2, 0.122, z * 1.2, 0.079)
    }
  }
  return bake(hat)
}
