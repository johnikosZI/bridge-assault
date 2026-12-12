import { group, oval, rod, ring, star, bake, gold, milk, rose, clamp, smooth, sin, cos, PI } from './toys.js'

const colors = [0xff477e, 0xffca16, 0x05e3ff]

function spark(parent, color) {
  const g = group(parent)
  star(g, 0, 0, 0, 0.33, color)
  oval(g, milk, -0.07, 0.116, 0.04, 0.029)
  return bake(g)
}
function note(parent, color) {
  const g = group(parent)
  oval(g, color, -0.13, -0.24, 0, 0.25, 0.17, 0.14).rotation.z = 0.42
  rod(g, color, [0.055, -0.235, 0], [0.055, 0.46, 0], 0.058)
  oval(g, color, 0.189, 0.32, 0, 0.19, 0.085, 0.08).rotation.z = -0.61
  oval(g, milk, -0.2, -0.185, 0.105, 0.05, 0.027, 0.034)
  return bake(g)
}
function beachBall(parent) {
  const g = group(parent)
  oval(g, milk, 0, 0, 0, 0.501)
  for (let i = 0; i < 3; i++) {
    const a = (i * PI * 2) / 3
    oval(g, colors[i], 0.256 * sin(a), 0, 0.256 * cos(a), 0.347, 0.456, 0.273).rotation.y = a
  }
  for (const s of [-1, 1]) oval(g, rose, 0, s * 0.481, 0, 0.17, 0.044, 0.17)
  return bake(g)
}

// A trick belongs to the dinosaur, so choosing the leader changes how
// the trip plays. Reproject the props with their rider, including on a board.
export function tricks(pals, audio, reduced) {
  const [rex, neck, horns] = pals
  const stars = colors.map((c) => spark(rex.body, c))
  const waves = [gold, 0x14e5ff].map((color) => {
    const g = group(rex.body)
    ring(g, color, 0, 0, 0, 1, 0.057).rotation.x = PI / 2
    return bake(g)
  })
  const notes = colors.map((c) => note(neck.head, c))
  const ball = beachBall(horns.head)
  const props = [...stars, ...waves, ...notes, ball]
  let id,
    age,
    beat,
    action,
    height,
    period,
    turn = 0
  function clear() {
    age = 3
    for (const p of props) p.visible = false
  }
  clear()
  function start(friend, what = 'hello') {
    // A flurry of taps still lets a foot land or a ball bounce.
    if (id === friend && age < 0.42 && what !== 'hello') return
    clear()
    id = friend
    action = what
    height = action === 'jump' ? 1.38 : action === 'bell' ? 0.84 : 1
    period = action === 'bell' ? 0.39 : 0.56
    turn++
    age = beat = 0
  }
  function step(dt) {
    if (age >= 2.12) return 0
    age += dt
    if (age >= 2.12) {
      clear()
      return 0
    }
    const count = action === 'bell' ? 4 : 3
    const t = age / period
    if (beat < count && t >= beat + (id === 0 ? 0.63 : 0.12)) {
      if (id === 0) audio.drum(beat % 2)
      if (id === 1) audio.twinkle((turn + beat * (action === 'prank' ? 3 : 2)) % 8)
      if (id === 2) audio.chirp(190 + beat * 95)
      beat++
    }
    if (reduced.matches) return 0
    // The bikes follow a little behind the dinosaur's stomp.
    return id === 0 && t > 0.64 && t < count + 0.64
      ? 0.43 * height * Math.max(0, sin((t - 0.64) * PI * 2))
      : 0
  }
  function pose(friend) {
    if (id !== friend || age >= 2.12) return
    const calm = reduced.matches
    const t = calm ? 0.38 : age
    const p = t / period
    const k = smooth(t / 0.12) * smooth((2.08 - t) / 0.55)
    const beat = p % 1
    const bounce = 4 * beat * (1 - beat)
    if (id === 0) {
      const leap = clamp(beat / 0.63)
      if (!calm) {
        rex.body.position.y += k * height * leap * (1 - leap) * 2.55
        rex.head.rotation.x += k * 0.34 * sin((p - 0.3) * PI * 2)
        rex.feet[Math.floor(p) % 2].rotation.x -= k * 0.88 * sin(leap * PI)
      }
      for (const [i, wave] of waves.entries()) {
        const travel = calm ? 0.35 : (p + 0.37 + i * 0.5) % 1
        wave.visible = true
        wave.position.set(0, 0.04 + 0.09 * i, 0)
        wave.scale.setScalar((0.68 + travel * 1.76) * k)
      }
      for (const [i, s] of stars.entries()) {
        const rise = (p + 0.37 + i * 0.23) % 1
        s.visible = true
        s.scale.setScalar(k * (0.63 + rise * 0.47))
        s.position.set(1.16 - i * 1.04, 0.25 + 4 * rise * (1 - rise) * height * 0.92, 1.21)
        s.rotation.set(0, 0.9, p * 2 + i)
      }
    } else if (id === 1) {
      if (!calm) {
        neck.body.rotation.z += 0.124 * sin(p * PI) * k
        neck.head.rotation.x -= k * 0.36 * bounce
        neck.head.rotation.z -= k * 0.32 * sin(p * PI)
      }
      for (const [i, n] of notes.entries()) {
        const rise = (p * 0.4 + i / 3) % 1
        n.visible = true
        n.position.set(-0.24 - 0.84 * rise, 0.18 + rise * height * 1.68, 1.92 + 0.44 * sin(PI * rise))
        n.scale.setScalar(k * (0.62 + 0.59 * sin(PI * rise)))
        n.rotation.set(0.25, 0.65, 0.33 * sin(i + t * 7))
      }
    } else {
      if (!calm) {
        horns.head.rotation.x -= k * 0.35 * (1 - bounce)
        horns.head.rotation.z += k * 0.19 * sin(p * PI)
      }
      ball.visible = true
      ball.position.set(0.48 * sin(p * PI), 1.31 + height * 1.07 * bounce, 1.44)
      ball.rotation.set(1.03, t * 5, t * 3)
      ball.scale.set(k, k * (0.82 + 0.18 * bounce), k)
    }
  }
  function touch(x, y, unit, project) {
    if (age >= 2.12) return false
    const targets = id === 0 ? stars : id === 1 ? notes : [ball]
    const hit = targets.findIndex((prop) => {
      if (!prop.visible) return false
      const [px, py] = project(prop, 0)
      return Math.hypot(x - px, y - py) <= Math.max(33, unit * 0.79)
    })
    if (hit === -1) return false
    if (id === 0) audio.drum(hit % 2)
    if (id === 1) audio.prize(hit + 1, true)
    if (id === 2) audio.pop()
    // Toss the ball, notes or stars higher for the next beat.
    height = 1.4
    if (age > 1.25) age = period + (age % period)
    return true
  }
  return { clear, start, step, pose, touch }
}
