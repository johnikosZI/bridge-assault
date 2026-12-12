import { hatchery, pets } from './hatchery.js'
import { makePet, cushion } from './babies.js'
import { sin, cos, smooth } from './toys.js'

const $ = (id) => document.getElementById(id)

export function nursery(scene, state, audio, fx, pitch, reply) {
  const collection = hatchery()
  const dialog = $('nursery')
  const road = $('companion')
  const toys = new Map()
  const localEgg = () => pets.find((pet) => pet.id === state.level.id)
  const unhatched = (pet) => collection.taps(pet) < 3
  const nextEgg = () => (unhatched(localEgg()) ? localEgg() : pets.find(unhatched))
  const color = (pet) => '#' + pet.skin.toString(16).padStart(6, '0')
  const current = () => (dialog.open ? choice : (collection.friend ?? localEgg()))
  let choice,
    toy,
    bed,
    spot = [0, 0],
    size = 0,
    age = 9,
    food = 9,
    sleep = 0
  let sleeping = false
  let reveal = 0

  function label() {
    const pet = current()
    const hatched = collection.taps(pet) === 3
    if (!dialog.open) {
      $('egg-spots').setAttribute('fill', color(localEgg()))
      road.setAttribute('aria-label', hatched ? 'Play with ' + pet.name : 'Hatch the egg')
      return
    }
    $('pet-name').textContent = hatched ? pet.name : 'Tap the egg!'
    $('pet-stage').setAttribute('aria-label', hatched ? 'Tickle ' + pet.name : 'Hatch the egg')
    $('care').hidden = !hatched
    const egg = nextEgg()
    $('find-egg').hidden = !hatched || !egg
    if (egg) $('shell-dots').setAttribute('fill', color(egg))
    $('cracks').hidden = hatched
    for (const [i, dot] of [...$('cracks').children].entries())
      dot.classList.toggle('filled', i < collection.taps(pet))
    $('collection').innerHTML = pets
      .map(
        (p) =>
          `<i class="${p === pet ? 'here' : ''}" style="--spot:${color(p)}">${collection.taps(p) === 3 ? '✓' : ''}</i>`,
      )
      .join('')
  }
  function night(on) {
    sleeping = on
    $('valley').classList.toggle('night', on)
    dialog.classList.toggle('night', on)
    $('nap').setAttribute('aria-pressed', String(on))
  }
  function turn(pet) {
    reveal = 0
    choice = pet
    collection.select(pet)
    sleep = 0
    age = food = 9
    night(false)
    fx.clear()
    label()
  }
  $('nest').onclick = () => {
    audio.stop()
    $('valley').classList.add('visiting')
    dialog.showModal()
    turn(collection.friend ?? localEgg())
  }
  $('find-egg').onclick = () => {
    const egg = nextEgg()
    if (egg) turn(egg)
    audio.unlock()
    audio.pop()
  }
  dialog.onclose = () => {
    night(false)
    $('valley').classList.remove('visiting')
    audio.stop()
    fx.clear()
    label()
    age = 9
  }
  $('leave-nest').onclick = () => dialog.close()
  function another(dir) {
    turn(pets[(pets.indexOf(choice) + dir + pets.length) % pets.length])
    audio.unlock()
    audio.pop()
  }
  $('previous-pet').onclick = () => another(-1)
  $('next-pet').onclick = () => another(1)
  function tickle() {
    const pet = current()
    if (reveal > 0) return
    audio.unlock()
    if (sleeping) night(false)
    age = 0
    const n = collection.taps(pet)
    if (n < 3) {
      collection.tap(pet)
      label()
      if (n === 2) {
        reveal = 1.25
        audio.hooray()
        fx.burst(...spot, 'confetti', 34)
      } else {
        audio.prize(n)
        fx.burst(...spot, 'star', 6)
      }
    } else {
      reveal = 0.32
      audio.chirp(pet.note)
      fx.burst(spot[0] + size * 0.32, spot[1] - size * 0.32, 'heart', 4)
    }
  }
  road.onclick = () => {
    const playing = !unhatched(current()) && reveal <= 0
    tickle()
    if (playing) reply()
  }
  $('pet-stage').onclick = (event) => {
    if (fx.pop(event.clientX, event.clientY)) {
      audio.unlock()
      audio.pop()
    } else tickle()
  }
  $('feed').onclick = () => {
    audio.unlock()
    night(false)
    age = 9
    food = 0
    audio.munch()
  }
  $('wash').onclick = () => {
    audio.unlock()
    night(false)
    audio.hello(0)
    fx.burst(spot[0] + size * 0.24, spot[1] + size * 0.27, 'bubble', 17)
  }
  $('nap').onclick = () => {
    audio.unlock()
    fx.clear()
    age = food = 9
    night(!sleeping)
    if (!sleeping) audio.chirp(choice.note)
  }

  function draw({ dt, time, width, height, unit, base, moving, hideCompanion }) {
    const visiting = dialog.open
    if (toy) toy.root.visible = false
    if (bed) bed.root.visible = false
    if (!visiting && (state.mode !== 'ride' || hideCompanion)) return
    const pet = current()
    if (!toys.has(pet)) toys.set(pet, makePet(scene, pet))
    toy = toys.get(pet)
    toy.root.visible = true
    // Anchor the little feet on a screen-space path in front of either bike.
    const min = Math.min(width, height)
    const x = width * 0.5 + (visiting ? 0 : sin(time * 1.31) * min * 0.041)
    const y = height * (visiting ? 0.677 : width / height > 0.7 ? 0.926 : 0.899)
    size = visiting ? Math.min(width * 0.67, height * 0.467) : Math.min(min * 0.223, height * 0.151)
    const z = visiting ? 0 : 5 + (height / unit) * 0.24
    const scale = size / (2.35 * unit)
    const root = toy.root
    root.position.set((x - width / 2) / unit, ((base * height - y) / unit + z * sin(pitch)) / cos(pitch), z)
    root.scale.setScalar(scale)
    spot = [x, y - size * 0.5]
    age += dt
    reveal = Math.max(0, reveal - dt)
    let chew = 0
    if (visiting) {
      bed ??= cushion(scene)
      bed.root.visible = true
      bed.root.position.copy(root.position)
      bed.root.scale.copy(root.scale)
      sleep = Math.max(0, Math.min(1, sleep + (sleeping ? dt : -dt) * 2))
      if (sleeping) audio.lullaby()
      if (food < 1.41 && food + dt >= 1.41) fx.burst(...spot, 'heart', 9)
      food += dt
      chew = bed.feed(food)
    } else {
      // Keep the tap target still while the baby trots from side to side.
      road.style.top = spot[1] + 'px'
      road.style.width = Math.max(62, size * 1.38) + 'px'
    }
    toy.update(time, collection.taps(pet), !visiting && moving, age, visiting ? smooth(sleep) : 0, chew)
  }
  label()
  return {
    draw,
    label,
    jump() {
      if (collection.friend) age = 0
    },
    get egg() {
      return !collection.friend
    },
    get open() {
      return dialog.open
    },
  }
}
