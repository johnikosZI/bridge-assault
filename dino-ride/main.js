import { ride, cruise } from './ride.js'
import { effects, stickers } from './effects.js'
import { sound } from './sound.js'
import * as T from 'three'
import { rider } from './riders.js'
import { trailer } from './trailer.js'
import { dinosaur, flyer } from './dinos.js'
import { valley } from './valley.js'
import { V, sin, cos, smooth, clamp } from './toys.js'

const $ = (id) => document.getElementById(id)
const view = $('valley')
let renderer
try {
  renderer = new T.WebGLRenderer({
    canvas: $('actors'),
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  })
} catch (error) {
  $('error').hidden = false
  throw error
}
const scene = new T.Scene()
const camera = new T.OrthographicCamera(-5, 5, 5, -5, 0.1, 120)
const pitch = 0.266
camera.position.set(0, sin(pitch) * 45, cos(pitch) * 45)
camera.lookAt(0, 0, 0)
const sun = new T.DirectionalLight(0xfff2d6, 2.09)
sun.position.set(-5, 9, 5)
const rim = new T.DirectionalLight(0xfff5c7, 2.28)
rim.position.set(2, 4, -4)
scene.add(new T.HemisphereLight(0xfffaff, 0xffdfdf, 1.753), sun, rim)
const scape = valley($('scenery'))
const dad = rider(scene, true),
  kid = rider(scene, false)
const buggy = trailer(dad)
let towing = true
const buddy = flyer(scene)
const pals = [0, 1, 2].map((id) => dinosaur(scene, id))

const fx = effects($('fx'))
const audio = sound()
const game = ride(event)
const state = game.state
const friend = $('friend')
const spot = V()
let W, H, unit, width, height, base, compact, ratio
let last = 0,
  time = 0,
  distance = 0,
  run = 0,
  talking = 0,
  joy = 0,
  bellAge = 9
let skySpot = [0, 0],
  greetSpot = [0, 0],
  kidSpot = [0, 0],
  dadSpot = [0, 0]
const names = ['T. rex', 'Longneck', 'Triceratops']
const sounds = [
  null, // First prank plays Dad’s recording.
  'Hey! Who put these on my nose?',
  'Pardon me! Was that you, Oliver?',
  'Quack quack! I’m a duck!',
]

function resize() {
  width = view.clientWidth
  height = view.clientHeight
  if (!height || !width) return
  const aspect = width / height
  compact = smooth((1.22 - aspect) / 0.52)
  H = Math.max(8.64, 7.12 / aspect)
  W = H * aspect
  base = 0.749 - compact * 0.048
  unit = height / H
  Object.assign(camera, { left: -W / 2, right: W / 2, top: base * H, bottom: -(1 - base) * H })
  camera.updateProjectionMatrix()
  ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(1900000 / (width * height)))
  renderer.setPixelRatio(ratio)
  renderer.setSize(width, height, false)
  const pixels = Math.min(1.4, ratio)
  scape.resize(Math.round(width * pixels), Math.round(height * pixels), unit * pixels, base)
  scape.paint(distance)
  fx.resize(width, height, unit, ratio)
  draw(0)
}
function say(text, seconds = 2.333) {
  talking = seconds
  audio.say(text)
}
function event(type, i) {
  switch (type) {
    case 'mode':
      view.dataset.mode = i
      $('play').setAttribute(
        'aria-label',
        { home: 'Start the ride', paused: 'Resume', win: 'Ride again' }[i] || 'Ride',
      )
      if (i === 'paused' || i === 'home') audio.stop(i === 'paused')
      if (i === 'home') {
        fx.clear()
        joy = 0
        talking = 0
      }
      if (i === 'ride') {
        audio.unlock()
        if (state.elapsed === 0) {
          fx.clear()
          joy = 0
          stickers($('stickers'), 0)
          audio.bell()
          say("Oliver! Let's ride! Tap the road to jump!", 3.57)
        }
      }
      if (i === 'win') {
        audio.hooray()
        say('Hooray, Oliver! Three dinosaur friends! Let’s ride again!', 4.24)
        fx.burst(width * 0.5, height * 0.448, 'confetti', 110)
      }
      break
    case 'jump':
      audio.jump()
      fx.burst(kidSpot[0], kidSpot[1] + unit * 1.29, 'star', 7)
      break
    case 'prank':
      audio.prank(i)
      if (sounds[i]) say(sounds[i])
      else talking = 2.25
      fx.burst(...dadSpot, 'star', 15)
      $('prank').animate([{ rotate: '-13deg' }, { rotate: '13deg' }, { rotate: '0deg' }], { duration: 322 })
      break
    case 'waiting':
      say(
        [
          'Can you tap the green dinosaur?',
          'Tap the purple dinosaur!',
          'Can you tickle the orange dinosaur?',
        ][i],
      )
      break
    case 'hello':
      stickers($('stickers'), state.hugs)
      say(['Bubbles! Can you pop them?', 'A singing dinosaur!', 'It’s a dinosaur dance party!'][i])
      celebrate(i)
      break
    case 'again':
      celebrate(i)
      break
  }
}
function celebrate(i) {
  joy = 2.141
  audio.hello(i)
  fx.burst(...greetSpot, ['bubble', 'music', 'confetti'][i], i === 2 ? 71 : 14)
}
$('sound').onclick = () => {
  const muted = audio.toggle()
  $('sound').setAttribute('aria-label', muted ? 'Turn sound on' : 'Mute')
  $('sound').setAttribute('aria-pressed', String(muted))
}
function chooseRide(withTrailer) {
  towing = withTrailer
  $('trailer').setAttribute('aria-pressed', String(towing))
  $('bike').setAttribute('aria-pressed', String(!towing))
  view.dataset.vehicle = towing ? 'trailer' : 'bike'
  draw(0)
}
$('trailer').onclick = () => chooseRide(true)
$('bike').onclick = () => chooseRide(false)
$('play').onclick = () => game.play()
$('pause').onclick = game.pause
$('home').onclick = game.home
$('prank').onclick = game.prank
$('bell').onclick = () => {
  if (state.mode !== 'ride') return
  audio.bell()
  bellAge = 0
  if (buddy.root.visible) fx.burst(...skySpot, 'star', 9)
  if (state.phase === 'waiting') joy = 1.124
  fx.burst(kidSpot[0] + unit * 0.41, kidSpot[1] - 0.31 * unit, 'music', 5)
  $('bell').animate([{ rotate: '21deg' }, { rotate: '-21deg' }, { rotate: '0deg' }], { duration: 317 })
}
friend.onclick = (e) => {
  const rect = view.getBoundingClientRect()
  if (state.phase === 'hello' && fx.pop(e.clientX - rect.left, e.clientY - rect.top)) audio.pop()
  else game.greet()
}
$('actors').addEventListener('pointerdown', (e) => {
  if (state.mode === 'home') {
    game.play()
    return
  }
  if (state.mode !== 'ride') return
  const rect = view.getBoundingClientRect()
  const x = e.clientX - rect.left,
    y = e.clientY - rect.top
  if (fx.pop(x, y)) audio.pop()
  else if (buddy.root.visible && Math.hypot(x - skySpot[0], y - skySpot[1]) < Math.max(47, unit * 1.21)) {
    bellAge = 0
    audio.hello(1)
    fx.burst(...skySpot, 'star', 14)
  } else game.jump()
})
view.addEventListener(
  'pointerdown',
  () => {
    if (state.mode === 'ride') audio.unlock()
  },
  { capture: true },
)
view.addEventListener('contextmenu', (e) => e.preventDefault())
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    game.pause()
    audio.stop(true)
  }
})
window.addEventListener('pagehide', () => {
  game.pause()
  audio.stop(true)
})
function point(obj, y, z = 0) {
  spot.set(0, y, z)
  obj.localToWorld(spot)
  return [width * 0.5 + spot.x * unit, base * height + unit * (spot.z * sin(pitch) - spot.y * cos(pitch))]
}
function draw(dt) {
  const { mode, index, phase, age, prank, prankAge, jumpAge } = state
  const home = mode === 'home',
    win = mode === 'win'
  const approaching = phase === 'arrive',
    leaving = phase === 'leave'
  const pose =
    home || win
      ? 1
      : approaching
        ? smooth(age / 2.25)
        : leaving
          ? 1 - smooth(age / 2.31)
          : phase === 'cruise'
            ? 0
            : 1
  const speed = home ? 0.48 : 2.15 * (1 - pose)
  distance += dt * speed
  run += dt * (home ? 0.61 : speed)
  const inSky = (mode === 'ride' || mode === 'paused') && phase === 'cruise'
  const entrance = inSky ? smooth(age / 1.57) * smooth((cruise[index] - age) / 1.427) : 0
  buddy.root.visible = entrance > 0
  if (buddy.root.visible) {
    const k = 0.664 + 0.127 * compact
    const x = (0.268 + 0.041 * sin(time * 1.551)) * W + (1 - entrance) * W * (age < 1.57 ? -1 : 1)
    const z = -4.31
    const screenY = 0.242 * H + 0.275 * sin(time * 2.023)
    buddy.root.scale.setScalar(k)
    buddy.root.position.set(x, (base * H - screenY + z * sin(pitch)) / cos(pitch), z)
    buddy.root.rotation.y = 0.837
    buddy.update(time, smooth(bellAge / 0.976))
    skySpot = point(buddy.root, 0.118)
  }
  const free = 1 - pose
  const jump = 4 * clamp(jumpAge / 0.784) * (1 - clamp(jumpAge / 0.784))
  const boost = prank === -1 ? 0 : smooth(prankAge / 0.218) * smooth((3.47 - prankAge) / 0.51)
  const expression = audio.expression()
  const options = {
    time,
    run,
    pose,
    prank,
    amount: boost,
    talk: talking > 0,
    expression,
    lookBack: towing && prank === 0 ? boost : 0,
  }
  const wave = sin(time * 1.26)
  buggy.car.visible = buggy.contact.visible = towing
  kid.root.visible = !towing
  if (towing) {
    const yaw = -0.441 - compact * 0.32 + free * 0.193
    const scale = 0.964 - 0.097 * compact + free * (0.177 - 0.04 * compact)
    dad.root.scale.setScalar(scale)
    // Reserve the projected width of the pennant at the back of the trailer.
    const tilt = 0.073 * jump + (prank === 2 ? 0.106 * boost : 0)
    const flagOffset = scale * ((-4.75 * cos(tilt) - 3.087 * sin(tilt)) * cos(yaw) + 0.64 * sin(yaw))
    const x = Math.max(-W / 2 + 0.19 - flagOffset, 0.086 - 0.077 * compact + free * (1.219 + 0.096 * wave))
    dad.root.position.set(x, 0, -0.49 + compact * 0.102 * H)
    const move = { ...options, yaw, tilt, jump: 1.093 * jump }
    dad.update(move)
    buggy.update(move, bellAge)
    kidSpot = point(buggy.car, 1.433)
  } else {
    const gap = 2.75 - compact * 1.22
    dad.root.scale.setScalar(dad.start * (1 + free * (0.181 - 0.031 * compact)))
    dad.root.position.set(
      -gap + free * (1.001 - 0.672 * compact - wave * 0.106),
      0,
      -0.724 - compact * H * 0.213,
    )
    dad.update({ ...options, jump: 0, yaw: -0.489 + free * 0.224 })
    kid.root.scale.setScalar(kid.start * (1 + free * (0.181 - 0.031 * compact)))
    kid.root.position.set(
      -0.24 + compact * 0.186 + free * (1.194 + wave * 0.106),
      0,
      0.46 + compact * H * 0.215,
    )
    kid.update({
      ...options,
      prank: -1,
      amount: 0,
      expression: null,
      talk: false,
      jump: jump * 1.327,
      yaw: -0.608 + free * 0.224,
    })
    kidSpot = point(kid.root, 1.532 + jump * 1.327)
  }
  dadSpot = point(dad.rig, 1.72)
  const canTap = mode === 'ride' && (phase === 'waiting' || phase === 'hello' || (approaching && age > 1.11))
  friend.hidden = !canTap
  for (let id = 0; id < pals.length; id++) {
    const pal = pals[id]
    pal.root.visible = home ? id === 0 : id === index && phase !== 'cruise'
    if (!pal.root.visible) continue
    const slide = approaching ? (1 - pose) * (W * 0.5 + 1.7) : leaving ? (1 - pose) * (W * 0.5 + 1.7) : 0
    const scale = (id === 1 ? 0.929 : id === 2 ? 0.943 : 1) * (towing ? 1 - 0.12 * compact : 1)
    pal.root.scale.setScalar(scale)
    pal.root.position.set(2.659 - compact * (towing ? 0.54 : 1.124) + slide, 0, -0.629 - compact * H * 0.281)
    pal.root.rotation.y = -0.884
    pal.update(time, win ? 0.383 : clamp(joy), pose, home ? 0.561 : free)
    greetSpot = point(pal.head, -0.115, 1.099)
    if (canTap) {
      // A forgiving hit area includes the snout, head and belly.
      const [x, y] = point(pal.root, id === 1 ? 2.128 : 1.754, 0.326)
      friend.style.left = x + 'px'
      friend.style.top = y + 'px'
      friend.style.width = unit * (compact ? 2.985 : 3.413) + 'px'
      friend.style.height = unit * (id === 1 ? 4.381 : 3.688) + 'px'
      friend.classList.toggle('ready', phase === 'waiting')
      friend.setAttribute('aria-label', 'Say hello to ' + names[id])
    }
  }
  if (speed || dt === 0) scape.paint(distance)
  renderer.render(scene, camera)
  fx.paint(dt)
}
function frame(now) {
  requestAnimationFrame(frame)
  if (state.mode !== 'ride' && now - last < 32) return
  const dt = Math.min(0.098, (now - last) * 0.001)
  last = now
  if (state.mode === 'paused' || document.hidden) return
  time += dt
  talking = Math.max(0, talking - dt)
  joy = Math.max(0, joy - dt)
  bellAge += dt
  game.step(dt)
  if (state.mode === 'ride') audio.music()
  draw(dt)
}
new ResizeObserver(resize).observe(view)
resize()
requestAnimationFrame(frame)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js', {scope:'./', updateViaCache:'none'}).catch(console.warn)
}
