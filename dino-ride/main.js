import { isolateDialogs } from './dialogs.js'
import { scrapbook } from './scrapbook.js'
import { ride, prankDuration, arrival, departure, inReach, cruiseRate, flightTime, onJourney } from './ride.js'
import { crossing, paintCrossing } from './crossing.js'
import { progress } from './levels.js'
import { closet } from './closet.js'
import { rainbow } from './rainbow.js'
import { nursery } from './nursery.js'
import { rideMap } from './map.js'
import { activities } from './activities.js'
import { tricks } from './tricks.js'
import { rideAlong } from './ridealong.js'
import { outings } from './outings.js'
import { routes } from './paths.js'
import { adventure } from './adventure.js'
import { together as familyGames } from './together.js'
import { playmates } from './playmates.js'
import { friendBook, names } from './friends.js'
import { effects } from './effects.js'
import { dialogue } from './dialogue.js'
import { sound } from './sound.js'
import { setupFamilyVoice } from './voice.js'
import { gameUpdates } from './updates.js'
import * as T from 'three'
import { copyDad } from './silliness.js'
import { rider } from './riders.js'
import { trailer } from './trailer.js'
import { dinosaur, flyer } from './dinos.js'
import { wardrobe } from './hats.js'
import { valley } from './valley.js'
import { group, V, sin, cos, smooth, clamp } from './toys.js'

const $ = (id) => document.getElementById(id)
const view = $('valley')
isolateDialogs()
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
const cast = group(scene)
const dad = rider(cast, true),
  kid = rider(cast, false)
const buggy = trailer(dad)
const book = progress()
const simple = () => !book.preferences.extraButtons
function applyControls() {
  view.classList.toggle('simple', simple())
  $('extras').setAttribute('aria-checked', String(!simple()))
}
function settings(open) {
  view.classList.toggle('settings', open)
  $('settings').setAttribute('aria-expanded', String(open))
  $('settings').setAttribute('aria-label', open ? 'Close settings' : 'Ride settings')
  if (!open) $('update-status').hidden = true
}
applyControls()
$('settings').onclick = () => settings(!view.classList.contains('settings'))
$('extras').onclick = () => {
  book.setPreference('extraButtons', simple())
  applyControls()
}
document.addEventListener('keydown', (event) => {
  if (
    event.key !== 'Escape' ||
    document.querySelector('dialog[open]') ||
    !view.classList.contains('settings')
  )
    return
  settings(false)
  $('settings').focus()
})
let towing = book.preferences.trailer
const buddy = flyer(cast)
const pals = [0, 1, 2].map((id) => dinosaur(cast, id))
const dress = wardrobe()
const copy = copyDad()

const fx = effects($('fx'))
const audio = sound(book.preferences.muted)
const dadLines = dialogue(audio.say)
const game = ride(event, book.current, book.checkpoint, book.scores)
if (book.checkpoint) {
  $('play').setAttribute('aria-label', 'Continue the ride')
  $('play').classList.add('continue')
}
const activity = activities($('activity'), game, fx, audio)
const state = game.state
const album = scrapbook(state, audio, simple)
const map = rideMap(game, book, album)
const trail = rainbow($('actors'), game, audio, fx)
const nest = nursery(scene, state, audio, fx, pitch, game.reply)
$('nursery').addEventListener('close', () => draw(0))
const outfits = closet(state, book, (id) => {
  wear(id)
  draw(0)
})
function wear(id) {
  dad.wear(id)
  kid.wear(id)
  buggy.wear(id)
}
const friend = $('friend')
const spot = V()
let W, H, unit, width, height, base, compact, ratio, region
let paintedShow = false
let last = 0,
  time = 0,
  distance = 0,
  run = 0,
  joy = 0,
  bellAge = 9
let oliverFace = [0, 0],
  skySpot = [0, 0],
  greetSpot = [0, 0],
  kidSpot = [0, 0],
  dadSpot = [0, 0]
const faces = friendBook($('stickers'), $('awards'), game, simple)
const hint = $('hint')
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')
const escort = rideAlong(reduceMotion)
const acts = tricks(pals, audio, reduceMotion)
const outing = outings($('scenery'), game, audio, fx, reduceMotion)
const path = routes($('scenery'), game, audio, reduceMotion)
const show = adventure($('scenery'), $('puppet'), game, audio, fx, reduceMotion, outing)
const family = familyGames($('fx'), game, audio, fx, reduceMotion, album)
const together = playmates($('fx'), state, fx, audio, reduceMotion)
let guest,
  invitation,
  demonstrated,
  promptTarget,
  promptAge = 0,
  arrowPrompted = false,
  repeats = 0,
  lastAssist = 0
// The bell and prank share thumb positions with replay and next. If the
// child is still drumming there at the finish, wait for the taps to stop.
let idle = 0
let lastPlayTap = -Infinity,
  quiet
function protectFinish() {
  const controls = [$('play'), $('next')]
  for (const b of controls) b.disabled = true
  clearTimeout(quiet)
  quiet = setTimeout(() => {
    for (const b of controls) b.disabled = false
  }, 520)
}
view.addEventListener(
  'pointerdown',
  (event) => {
    idle = 0
    if (state.mode === 'ride') lastPlayTap = performance.now()
    if (state.mode === 'win' && $('next').disabled && event.clientY > height * 0.67) protectFinish()
  },
  true,
)
function suggest(x, y) {
  if (reduceMotion.matches || (simple() && idle < 2.8)) return
  hint.hidden = false
  hint.style.left = x + 'px'
  hint.style.top = y + 'px'
}
function resize() {
  width = view.clientWidth
  height = view.clientHeight
  if (!height || !width) return
  const aspect = width / height
  compact = smooth((1.22 - aspect) / 0.52)
  H = Math.max(8.64, 7.12 / aspect)
  W = H * aspect
  base = 0.749 - compact * 0.048
  $('keys').style.top = base * 100 + '%'
  unit = height / H
  Object.assign(camera, { left: -W / 2, right: W / 2, top: base * H, bottom: -(1 - base) * H })
  camera.updateProjectionMatrix()
  ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(1900000 / (width * height)))
  renderer.setPixelRatio(ratio)
  renderer.setSize(width, height, false)
  const pixels = Math.min(1.4, ratio)
  region = state.level.id
  wear(outfits.current())
  scape.resize(Math.round(width * pixels), Math.round(height * pixels), unit * pixels, base, region)
  scape.paint(distance)
  show.resize(width, height, base)
  fx.resize(width, height, unit, ratio)
  draw(0)
}
function event(type, i, fresh) {
  if (
    ['hit', 'join', 'call', 'hello', 'cruise', 'arrive', 'leave', 'reveal'].includes(type) ||
    (type === 'mode' && i === 'paused')
  )
    book.saveRide(state)
  if (
    state.mode === 'ride' &&
    !outing.active() &&
    !game.awaitingChoice() &&
    (state.phase === 'waiting' || state.phase === 'hello') &&
    ['bell', 'jump'].includes(type)
  )
    acts.start(game.friend(), type)
  switch (type) {
    case 'mode':
      settings(false)
      clearTimeout(quiet)
      $('play').disabled = $('next').disabled = false
      $('play').classList.remove('continue')
      trail.clear()
      activity.release()
      show.release()
      escort.release()
      hint.hidden = true
      $('stickers').inert = i !== 'ride' && i !== 'win'
      view.dataset.mode = i
      $('play').setAttribute(
        'aria-label',
        { home: 'Start the ride', paused: 'Resume', win: 'Ride again' }[i] || 'Ride',
      )
      if (i === 'home' || (i === 'ride' && fresh)) {
        path.restart()
        acts.clear()
        together.clear()
        if (i === 'home' && game.continuing) {
          $('play').classList.add('continue')
          $('play').setAttribute('aria-label', 'Continue the ride')
        }
        book.remember(state.level)
        map.label()
        nest.label()
        activity.clear()
        if (state.level.id !== region) {
          distance = 0
          resize()
        }
      }
      if (i === 'paused' || i === 'home') {
        family.release()
        audio.stop(i === 'paused')
      }
      if (i === 'home') {
        updates.onHome()
        fx.clear()
        joy = 0
      }
      if (i === 'ride') {
        audio.unlock(true)
        if (fresh) {
          fx.clear()
          joy = 0
          promptTarget = null
          faces.reset()
          show.reset()
          dadLines.start(state.peek, state.phase === 'cruise' && !state.index)
        }
      }
      if (i === 'win') {
        if (performance.now() - lastPlayTap < 600) protectFinish()
        guest = game.friend()
        acts.clear()
        activity.clear()
        show.build()
        together.clear()
        book.remember(state.level, state.hugs)
        map.finish()
        faces.finish()
        dadLines.finish(album.finish())
        audio.hooray()
        fx.burst(width * 0.5, height * 0.448, 'confetti', 25)
      }
      break
    case 'cruise':
      friend.querySelector('.keepsake')?.remove()
      demonstrated = false
      activity.start()
      view.dataset.helper = activity.helper === 'jump' ? 'hop' : activity.helper
      show.update()
      faces.update()
      break
    case 'bell':
      if (bellAge > 0.5) show.trigger()
      ringBell()
      break
    case 'answer':
      if (fresh === 'companion') acts.start(i, 'companion')
      joy = 1.35
      faces.answer(fresh, aboveFriend())
      faces.bounce(i)
      audio.chirp([330, 440, 523][i])
      fx.burst(...greetSpot, 'heart', 4)
      break
    case 'hit': {
      path.pulse()
      if (state.phase === 'waiting' || outing.active()) audio.answered()
      const key = outing.active() && state.level.id === 'cave' && !state.peek
      activity.hit(i, key ? $('keys').children[outing.note] : null)
      show.trigger(i)
      show.update()
      if (
        !outing.active() &&
        $('fork').hidden &&
        (state.phase === 'waiting' || state.phase === 'hello') &&
        state.level.id !== 'cave'
      )
        together.start(i)
      break
    }
    case 'join':
      activity.join()
      if (state.index !== 1) audio.prize(i)
      show.trigger(i)
      if (!outing.active() && state.index !== 1) together.start(i)
      break
    case 'waiting':
      showKeepsake()
      break
    case 'reveal':
      audio.answered()
      break
    case 'collect':
      if (outing.active() && !state.peek && !state.queued && state.level.id === 'castle') {
        dadLines.greet(game.friend(), state.level.id, true, false)
      }
      show.build()
      showKeepsake()
      album.earn(state.level, i, activity.origin)
      break
    case 'call':
      faces.update()
      faces.bounce(i)
      audio.chirp([392, 523, 659][i])
      break
    case 'jump':
      show.trigger()
      nest.jump()
      audio.jump()
      dadLines.jump()
      fx.burst(kidSpot[0], kidSpot[1] + unit * 1.29, 'star', 7)
      break
    case 'gumPop':
      audio.pop()
      fx.burst(...point(dad.face, -0.313, 1.64), 'bubble', 12)
      break
    case 'prank':
      if (state.phase === 'waiting' || state.phase === 'hello') joy = 1.58
      acts.clear()
      dadLines.prank(i)
      audio.prank(i)
      fx.burst(...dadSpot, 'star', 5)
      $('prank').animate([{ rotate: '-13deg' }, { rotate: '13deg' }, { rotate: '0deg' }], { duration: 322 })
      break
    case 'arrive':
      acts.clear()
      friend.classList.remove('ready')
      friend.hidden = true
      invitation = together.invite(i)
      faces.arrive(i)
      break
    case 'rideOn':
      dadLines.leave(state.index === 0)
      break
    case 'leave':
      trail.clear()
      acts.clear()
      together.clear()
      activity.clear()
      audio.dismiss()
      if (state.queued) dadLines.leave(state.index === 0)
      break
    case 'hello':
      idle = 0
      arrowPrompted = false
      audio.answered()
      repeats = 0
      lastAssist = 0
      friend.classList.remove('ready')
      invitation = together.invite(i)
      show.build()
      faces.collect(state.index, aboveFriend())
      if (outing.active()) {
        outing.start()
        family.start()
      } else if (!game.awaitingChoice() && !state.made[state.index] && $('fork').hidden)
        faces.help(i, aboveFriend())
      if (game.awaitingChoice()) {
        acts.clear()
      } else if (outing.active()) {
        acts.clear()
        joy = 1.34
        if (!state.revealed.length) dadLines.greet(i, state.level.id, true, state.peek, state.made[0])
      } else if (state.index === 2) {
        if (!state.made[2] && !simple()) dadLines.greet(i, state.level.id, false, false)
        celebrate(i)
      }
      break
    case 'again':
      if (outing.active() && !state.queued) {
        repeats++
        if (repeats >= 3 && state.age - lastAssist >= 0.72 && outing.help()) {
          lastAssist = state.age
          joy = 1.6
          return
        }
      }
      if (game.awaitingChoice()) {
        audio.chirp(311)
        path.invite(greetSpot)
        break
      }
      dadLines.tickle(i)
      if (joy < 1.62) celebrate(i, 'tap')
      break
    case 'encore':
      audio.unlock()
      guest = i
      show.trigger(i)
      faces.select(i)
      faces.bounce(i)
      together.invite(i)
      celebrate(i)
      break
  }
}
// The earned picture stays beside the greeting arrow until the child
// taps the friend. It travels with the dinosaur even after a resize.
function showKeepsake() {
  if (simple() || state.phase !== 'waiting' || state.index === 1 || !state.made[state.index]) return
  const tip = friend.querySelector('.tip')
  const token = document.createElement('span')
  token.className = 'keepsake'
  token.innerHTML = album.stamps(state.level)[state.index].svg
  tip.append(token)
  if (!reduceMotion.matches) {
    const source = $('workshop').getBoundingClientRect()
    const x = source.x + source.width / 2 - greetSpot[0] + unit * 1.35
    const y = source.y + source.height / 2 - greetSpot[1] + unit * 2
    token.animate(
      [
        { translate: x + 'px ' + y + 'px', scale: 0.55 },
        { translate: x * 0.4 + 'px ' + (y * 0.5 - unit * 0.72) + 'px', scale: 1.42, offset: 0.54 },
        { translate: '0 0', scale: 1 },
      ],
      { duration: 830, easing: 'ease-in-out' },
    )
  }
}
function aboveFriend() {
  return [greetSpot[0], Math.max(unit * 0.86, greetSpot[1] - unit * 1.73)]
}
function celebrate(i, action) {
  acts.start(i, action)
  show.trigger(i)
  joy = 2.141
  if (!outing.active()) fx.burst(...greetSpot, 'heart', 3)
}
function labelSound(muted) {
  $('sound').setAttribute('aria-label', muted ? 'Turn sound on' : 'Mute')
  $('sound').setAttribute('aria-pressed', String(muted))
}
labelSound(book.preferences.muted)
$('sound').onclick = () => {
  const muted = audio.toggle(state.mode === 'paused')
  book.setPreference('muted', muted)
  labelSound(muted)
}
function labelVehicle() {
  $('trailer').setAttribute('aria-pressed', String(towing))
  $('bike').setAttribute('aria-pressed', String(!towing))
  view.dataset.vehicle = towing ? 'trailer' : 'bike'
}
labelVehicle()
function chooseRide(withTrailer) {
  towing = withTrailer
  book.setPreference('trailer', towing)
  labelVehicle()
  draw(0)
}
$('trailer').onclick = () => chooseRide(true)
$('bike').onclick = () => chooseRide(false)
$('play').onclick = () => game.play()
$('pause').onclick = game.pause
$('home').onclick = () => game.home()
$('restart').onclick = game.restart
function prankDad() {
  // A joke on the approach shouldn't finish a toy that hasn't appeared yet.
  game.prank(!simple() || outing.active() || (state.index > 0 && !followingFlyer()))
}
$('prank').onclick = prankDad
$('bell').onclick = () => game.bell()
$('hop').onclick = () => game.jump()
function ringBell() {
  audio.bell()
  const repeat = bellAge < 0.56
  bellAge = 0
  if (repeat) return
  if (state.phase === 'cruise' && state.travel - state.age > 1.3) dadLines.bell()
  if (buddy.root.visible) fx.burst(...skySpot, 'star', 9)
  if (state.phase === 'waiting') joy = 1.124
  if (state.level.id !== 'cave') fx.burst(kidSpot[0] + unit * 0.6, kidSpot[1] - 1.13 * unit, 'music', 3)
  $('bell').animate([{ rotate: '21deg' }, { rotate: '-21deg' }, { rotate: '0deg' }], { duration: 317 })
}
friend.onclick = (e) => {
  if (!e.detail) game.greet()
}
friend.onpointermove = escort.steer
friend.onpointercancel = friend.onpointerup = friend.onlostpointercapture = escort.release
friend.onpointerdown = (e) => {
  const rect = view.getBoundingClientRect()
  const x = e.clientX - rect.left,
    y = e.clientY - rect.top
  if (tapRider(x, y)) return
  escort.start(e)
  if (touchTrick(x, y)) return
  if (state.phase === 'hello' && fx.pop(x, y)) audio.pop()
  else game.greet()
}
function touchTrick(x, y) {
  if (state.phase !== 'hello' || !acts.touch(x, y, unit, point)) return false
  fx.burst(x, y, 'star', 5)
  joy = 1.28
  game.stay()
  return true
}
// Make space for the flying guide before offering the next toy.
function followingFlyer() {
  return (
    onJourney(state) &&
    state.age < flightTime &&
    (!simple() || (!state.hits.length && !state.made[state.index]))
  )
}
function tapRider(x, y) {
  // In the uncluttered layout the riders and bike are their own controls.
  if (simple() && !outing.active()) {
    const near = ([cx, cy], radius) => Math.hypot(x - cx, y - cy) < Math.max(24, unit * radius)
    if (near(point(dad.face, 0), 0.71)) {
      prankDad()
      return true
    }
    if (near(point(dad.frontWheel, 0), 0.72)) {
      game.bell(state.index > 0 && !followingFlyer())
      return true
    }
  }
  if (Math.hypot(x - oliverFace[0], y - oliverFace[1]) > unit * (towing ? 0.62 : 0.72)) return false
  game.jump(true)
  audio.chirp(410)
  fx.burst(oliverFace[0] + unit * 0.41, oliverFace[1] - unit * 0.7, 'heart', 3)
  return true
}
$('actors').addEventListener('pointerdown', (e) => {
  if (state.mode === 'win') {
    game.call(guest)
    return
  }
  if (state.mode === 'home') {
    if (view.classList.contains('settings')) settings(false)
    else game.play()
    return
  }
  if (state.mode !== 'ride') return
  const rect = view.getBoundingClientRect()
  const x = e.clientX - rect.left,
    y = e.clientY - rect.top
  if (tapRider(x, y) || touchTrick(x, y) || show.catchToy(x, y)) return
  if (outing.active()) return
  if (fx.pop(x, y)) audio.pop()
  else if (buddy.root.visible && Math.hypot(x - skySpot[0], y - skySpot[1]) < Math.max(47, unit * 1.21)) {
    bellAge = 0
    dadLines.fly()
    audio.hello(1)
    fx.burst(...skySpot, 'star', 14)
  } else {
    const near = [kidSpot, dadSpot].some(([px, py]) => Math.hypot(x - px, y - py) < 1.61 * unit)
    const hop = $('hop').getBoundingClientRect()
    const arrow = hop.width && Math.hypot(x - hop.x - hop.width / 2, y - hop.y - hop.height / 2) < hop.width
    game.jump((simple() && (state.index === 0 || followingFlyer())) || (!near && !arrow))
  }
})
// Touch activation can arrive on release. Retry there if iOS interrupted audio.
function wakeAudio() {
  if (state.mode === 'ride') audio.unlock()
}
view.addEventListener('pointerdown', wakeAudio, { capture: true })
view.addEventListener('pointerup', wakeAudio, { capture: true })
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
// Give each new picture a quiet second. A joke can last longer than its
// recording, and a fork can open while the same dinosaur is still waiting.
function promptAfterPause(dt) {
  const choosing = !$('fork').hidden && state.path === null && !state.queued
  const target = choosing ? 'choice' : state.phase === 'waiting' ? 'friend' : null
  if (target !== promptTarget) {
    promptTarget = target
    promptAge = 0
  }
  if (!target || promptAge >= 1) return
  if (state.prank >= 0 || audio.busy() || idle === 0) promptAge = 0
  else promptAge += dt
  if (promptAge < 1) return
  if (choosing) dadLines.choice(path.question())
  else if (state.index === 0) dadLines.prompt(game.friend(), state.made[0])
  else if (game.canCollect()) dadLines.picture($('activity').dataset.kind)
}
function draw(dt) {
  const { mode, phase, age, prank, prankAge, jumpAge } = state
  path.step(dt, greetSpot)
  if (mode === 'ride') promptAfterPause(dt)
  faces.wave()
  // An idle child sees one invitation at a time. Keep the skip button in
  // its own spot so the next tap can never replace a previous target.
  if (mode === 'ride') idle += dt
  const onward = !$('wave').hidden && !state.queued && !escort.held && idle > 6.7 && (idle - 6.7) % 10 < 4.65
  view.classList.toggle('onward', onward)
  const home = mode === 'home',
    win = mode === 'win'
  const approaching = phase === 'arrive',
    leaving = phase === 'leave'
  const pose =
    home || win
      ? 1
      : approaching
        ? smooth(age / arrival)
        : leaving
          ? 1 - smooth(age / departure)
          : phase === 'cruise'
            ? 0
            : 1
  cast.visible = !nest.open
  cast.rotation.z = 0
  nest.draw({
    dt,
    time,
    width,
    height,
    unit,
    base,
    moving: pose < 0.98,
    hideCompanion: simple() || (outing.visible() && region === 'cave' && !state.peek),
  })
  if (nest.open) {
    if (dt === 0 || paintedShow) scape.paint(distance)
    paintedShow = false
    renderer.render(scene, camera)
    fx.paint(dt, region, time)
    return
  }
  // Leave the little front wheel above the sticker shelf on short phones.
  const shelf = win && width / height < 0.81 ? smooth((width / height - 0.44) / 0.18) : 0
  const portraitWin = win && width / height < 0.81
  const side = win && !portraitWin ? smooth((1.96 - width / height) / 0.85) : 0
  cast.scale.setScalar(portraitWin ? 0.94 - 0.19 * shelf : 1 - side * 0.22)
  cast.position.x = W * 0.105 * side
  cast.position.y = portraitWin ? 0.092 * H : 0
  const bridge = mode === 'ride' || mode === 'paused' ? crossing(state, W, H, reduceMotion.matches) : null
  if (bridge) {
    cast.position.y += bridge.lift
    cast.rotation.z = bridge.tilt
  }
  const costume = outfits.current()
  const speed = home
    ? 0.48
    : outing.visible() && !reduceMotion.matches
      ? 2.86
      : (bridge?.speed ?? 2.15) * cruiseRate(state.pedal) * (1 - pose)
  distance += dt * speed
  run += dt * (home ? 0.61 : speed)
  const inSky = (mode === 'ride' || mode === 'paused') && phase === 'cruise'
  const firstApproach = state.index === 0 && phase !== 'hello' && $('fork').hidden
  view.classList.toggle('traveling', !!bridge)
  const guiding = followingFlyer()
  const exploring = firstApproach || guiding
  view.classList.toggle('exploring', exploring)
  const aiming = inSky && game.canCollect() && !(simple() && exploring)
  const offerToy =
    mode === 'ride' && phase === 'waiting' && state.index > 0 && game.canCollect() && age % 8 < 4.25
  const opening = aiming && state.index === 0 && state.hits.length === 0
  const cue = opening
    ? 'start'
    : offerToy
      ? 'sticker'
      : (phase === 'hello' && !game.awaitingChoice() && age > (outing.active() ? 3.93 : 1.89)) || leaving
        ? 'call'
        : aiming
          ? 'build'
          : phase
  const outingId = outing.active() ? (state.peek ? 'peek' : region) : ''
  if (view.dataset.outing !== outingId) view.dataset.outing = outingId
  if (view.dataset.cue !== cue) view.dataset.cue = cue
  $('hop').hidden = !aiming || view.dataset.helper !== 'hop' || !state.hits.length
  buddy.root.visible = inSky && guiding
  if (buddy.root.visible) {
    const calm = reduceMotion.matches
    const enter = smooth(age / 1.14)
    const exit = smooth((age - flightTime + 1.05) / 1.05)
    const k = (0.7 + 0.11 * compact) * (calm ? 1 : enter * (1 - exit))
    // Fly in over the trailer, coast ahead and peel away before the toy appears.
    const across = calm ? 0.21 : simple()
      ? -0.42 + 0.6 * smooth(age / 2.6) + 0.47 * exit
      : 0.23 + 0.4 * (1 - enter + exit)
    const z = -4.31
    const screenY = (compact ? 0.27 : 0.22) * H +
      (calm ? 0 : 0.34 * sin(age * 2.28) - (1 - enter + exit) * 1.26)
    buddy.root.scale.setScalar(k)
    buddy.root.position.set(across * W, (base * H - screenY + z * sin(pitch)) / cos(pitch), z)
    buddy.root.rotation.y = 0.45 - 0.98 * smooth(age / 2.2) + exit
    buddy.update(time, calm ? 0 : smooth(bellAge / 0.976))
    skySpot = point(buddy.root, 0.118)
  }
  const free = 1 - pose
  const stomp = acts.step(dt)
  const action = together.step(dt)
  const sharedLift = Math.max(
    outing.step(dt, dadSpot),
    path.lift(),
    family.step(dt, unit, oliverFace, point(dad.face, 0), greetSpot),
  )
  // Follow the finger down through the shoal or up through the clouds.
  cast.position.y += outing.flight() * (0.79 + 1.11 * compact)
  // Leave the top of short portrait screens clear for the pictures.
  const tuck =
    compact * smooth((width / height - 0.44) / 0.16) * (outing.visible() || !$('fork').hidden ? 1 : 0)
  cast.position.y -= 0.11 * tuck
  // Keep both bicycles and their shadows above the playable keys.
  if (outing.visible() && region === 'cave' && !state.peek) {
    const rise = towing ? 0.029 : 0.054 + 0.071 * compact
    cast.position.y += H * rise * (leaving ? pose : 1)
  }
  const lift =
    Math.max(
      mode === 'ride' || win ? show.step(dt, time) * (1 - (win ? 0.32 : 0.61) * pose) : 0,
      sharedLift,
      action.dad,
      stomp,
    ) *
    (1 - 0.64 * (1 - compact)) *
    (1 - 0.5 * tuck)
  const jump = Math.max(lift, 4 * clamp(jumpAge / 0.784) * (1 - clamp(jumpAge / 0.784)))
  const boost = prank === -1 ? 0 : smooth(prankAge / 0.218) * smooth((prankDuration(prank) - prankAge) / 0.51)
  const expression = audio.expression()
  const options = {
    time,
    run,
    pose,
    prank,
    prankAge,
    amount: boost,
    talk: audio.speaking(),
    expression,
    lookBack: towing && prank === 0 ? boost : action.dad,
    bow: action.bow,
  }
  const wave = sin(time * 1.26)
  // The two-bike layout puts Dad and the dinosaur behind Oliver. Leave room
  // above their helmets on the title and celebration screens on tablets.
  const inset = !towing && (home || win) ? compact * smooth((width / height - 0.55) / 0.2) : 0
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
    dad.root.scale.setScalar(dad.start * (1 - 0.086 * inset + free * (0.181 - 0.031 * compact)))
    dad.root.position.set(
      -gap + free * (1.001 - 0.672 * compact - wave * 0.106),
      0,
      -0.724 - H * (compact * 0.213 - inset * 0.09),
    )
    dad.update({ ...options, jump: lift, yaw: -0.489 + free * 0.224 })
    kid.root.scale.setScalar(kid.start * (1 + free * (0.181 - 0.031 * compact)))
    kid.root.position.set(
      -0.24 + compact * 0.186 + free * (1.194 + wave * 0.106),
      0,
      0.46 + compact * H * (win ? 0.145 : 0.215),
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
  oliverFace = towing ? point(buggy.car, 2.083) : point(kid.face, 0)
  dadSpot = point(dad.rig, 1.72)
  const canTap =
    mode === 'ride' && (phase === 'waiting' || phase === 'hello' || (approaching && age >= inReach))
  friend.hidden = !canTap
  hint.hidden = true
  if (win) {
    const target = album.suggest(dt)
    if (target) suggest(...target)
  } else if (onward) {
    const box = $('wave').getBoundingClientRect()
    suggest(box.left + box.width * 0.48, box.top + box.height * 0.53)
    if (!arrowPrompted) {
      arrowPrompted = true
      dadLines.rideOn()
    }
  } else if (outing.active()) {
    const invitation = family.hint()
    if (invitation)
      suggest(invitation.left + invitation.width * 0.5, invitation.top + invitation.height * 0.6)
    else if (outing.inviteKey >= 0 && (age < 5 || outing.waiting())) {
      const key = $('keys').children[outing.inviteKey].getBoundingClientRect()
      suggest(key.left + key.width * 0.5, key.top + key.height * 0.4)
    } else if (!$('wave').hidden && (!outing.waiting() || (age > 7 && age % 6 >= 4)) && !escort.held) {
      const box = $('wave').getBoundingClientRect()
      suggest(box.left + box.width * 0.55, box.top + box.height * 0.65)
    } else if ((region !== 'cave' || state.peek) && age > 1.22 && age % 6 < 3.6 && !escort.held) {
      const box = $(region === 'valley' || state.peek ? 'orbits' : 'activity')
        .querySelector('button:enabled')
        ?.getBoundingClientRect()
      if (box) suggest(box.left + box.width * 0.55, box.top + box.height * 0.58)
    }
  } else if (offerToy || (aiming && age > 0.55)) {
    if (!simple() && offerToy && !demonstrated && age > 0.5) {
      album.demonstrate()
      demonstrated = true
    }
    const box = $('activity').querySelector('button:enabled')?.getBoundingClientRect()
    if (box) suggest(box.left + box.width * 0.58, box.top + box.height * 0.62)
  } else if (
    mode === 'ride' &&
    phase === 'hello' &&
    $('fork').hidden &&
    !state.made[state.index] &&
    age > 1.03 &&
    age < 1.82
  ) {
    const box = ($('activity').querySelector('button:enabled') ?? $('puppet')).getBoundingClientRect()
    suggest(box.left + box.width * 0.59, box.top + box.height * 0.57)
  }
  for (let id = 0; id < pals.length; id++) {
    const pal = pals[id]
    pal.root.visible = home ? id === 0 : win ? id === guest : id === game.friend() && phase !== 'cruise'
    if (!pal.root.visible) continue
    dress(pal, costume)
    copy(pal.head, mode === 'ride' && (phase === 'waiting' || phase === 'hello') ? prank : -1, time, prankAge)
    const slide = approaching ? (1 - pose) * (W * 0.5 + 1.7) : leaving ? (1 - pose) * (W * 0.5 + 1.7) : 0
    const scale =
      (id === 1 ? 0.929 : id === 2 ? 0.943 : 1) * (towing ? 1 - 0.12 * compact : 1 - 0.086 * inset)
    pal.root.scale.setScalar(scale * (costume === 'valley' ? 1 : 0.943))
    pal.root.position.set(
      2.659 - compact * (towing ? 0.54 : 1.124) + slide,
      mode === 'ride' && (phase === 'waiting' || phase === 'hello') ? jump * 0.78 : 0,
      -0.629 - H * (compact * 0.281 - inset * 0.09),
    )
    pal.root.rotation.y = -0.884
    pal.update(time, win ? Math.max(0.31, clamp(joy)) : clamp(joy), pose, home ? 0.561 : free)
    pal.body.rotation.z = 0
    const riding = win || (!home && (phase === 'hello' || leaving || state.made[state.index]))
    escort.step(pal, riding ? region : null, dt)
    pal.root.position.y += sharedLift * 0.29 - 0.64 * tuck
    pal.body.position.y += action.friend * (riding ? 0.35 : 0.81)
    pal.head.rotation.x += action.bow * 0.49
    acts.pose(id)
    greetSpot = point(pal.head, -0.115, 1.099)
    if (canTap) {
      if (!onward) path.guide(pal, greetSpot, suggest)
      // A forgiving hit area includes the snout, head and belly.
      const [x, y] = point(pal.root, id === 1 ? 2.128 : 1.754, 0.326)
      friend.style.left = x + 'px'
      // Keep the full bounce INSIDE the actual button. Mobile WebKit can
      // route taps on overflowing decorations straight through to the road.
      const h = unit * (id === 1 ? 4.381 : 3.688)
      friend.style.top = y - h * 0.71 - 10 + 'px'
      friend.style.width = unit * (compact ? 3.3 : 3.59) + 'px'
      friend.style.height = h * 1.21 + 16 + 'px'
      if (
        phase === 'waiting' &&
        !offerToy &&
        $('fork').hidden &&
        ((state.made[state.index] && age > 0.94) || (age > 2.5 && age % 5 > 2))
      ) {
        if (!simple()) suggest(greetSpot[0], greetSpot[1])
        if (age > 8 && !reduceMotion.matches) {
          pal.head.rotation.z += 0.13 * sin(age * 7)
          pal.body.position.y += 0.16 * Math.abs(sin(age * 5))
        }
      }
      friend.classList.toggle('ready', phase === 'waiting')
      friend.classList.toggle('copying', phase === 'waiting' && prank >= 0 && prankAge < 1.05)
      friend.setAttribute('aria-label', 'Say hello to ' + names[id])
      friend.setAttribute('aria-description', invitation)
    }
  }
  if (speed || dt === 0 || paintedShow) scape.paint(distance)
  paintedShow =
    (mode === 'ride' || mode === 'paused' || win) &&
    (show.active ||
      state.pedal > 0 ||
      outing.visible() ||
      path.active ||
      (state.hits.length > 0 && game.canCollect()))
  if (bridge) {
    path.paint(width, height, base * height)
    paintCrossing($('scenery'), state, bridge, W, H, base * H, reduceMotion.matches ? 0 : time)
  }
  if (paintedShow && $('fork').hidden) show.paint(kidSpot, dadSpot)
  family.paintRoad($('scenery'), width, height)
  if (paintedShow && !bridge) path.paint(width, height, base * height)
  renderer.render(scene, camera)
  fx.paint(dt, region, time, outing.steering ? null : trail, [
    oliverFace,
    point(dad.face, 0),
    ...(canTap || win ? [greetSpot] : []),
  ])
  family.paint(width, height, unit)
  if (mode === 'ride' || win) together.paint(unit, oliverFace, point(dad.face, 0), greetSpot)
}
function frame(now) {
  requestAnimationFrame(frame)
  if (state.mode !== 'ride' && now - last < 32) return
  const dt = Math.min(0.098, (now - last) * 0.001)
  last = now
  if ((state.mode === 'paused' && !nest.open) || document.hidden) return
  time += dt
  if (!nest.open) {
    joy = Math.max(0, joy - dt)
    bellAge += dt
    activity.step(dt)
    game.step(dt, escort.held, outing.waiting() || family.waiting())
  }
  if (state.mode === 'ride' && state.phase === 'cruise' && state.prank === -1) audio.music(region)
  draw(dt)
}
new ResizeObserver(resize).observe(view)
resize()
requestAnimationFrame(frame)

setupFamilyVoice(audio.hasVoice)
const updates = gameUpdates(() => state.mode === 'home' && !document.querySelector('dialog[open]'))
document.addEventListener('close', updates.onHome, true)
// Opening the family link over the public URL may only change its fragment.
window.addEventListener('hashchange', () => {
  if (new URLSearchParams(location.hash.slice(1)).has('voice')) updates.reloadAtHome()
})
