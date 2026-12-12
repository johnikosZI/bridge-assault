import { levels } from './levels.js'

// Nursery order follows the ride map. Each baby has its own crest, egg spots and call.
const babies = {
  valley: ['Pip', 0x65d538, 0xff7323, 'spikes', 523],
  bay: ['Splash', 0x26d9ef, 0x2361f9, 'fins', 392],
  hills: ['Honey', 0xffc11d, 0x67344b, 'antennae', 659],
  peaks: ['Flurry', 0xa8eaff, 0x6071f7, 'horns', 494],
  candy: ['Jellybean', 0xff6bae, 0x9f31d2, 'bow', 784],
  canyon: ['Mango', 0xff7923, 0xffd227, 'frill', 349],
  pond: ['Lily', 0x19cd8a, 0xff4086, 'flower', 587],
  sky: ['Peaches', 0xff9d70, 0xff416f, 'wings', 698],
  cave: ['Twinkle', 0xa462f6, 0x14f3f0, 'crystals', 440],
  castle: ['Sunny', 0xfb4760, 0xffbd08, 'crown', 880],
}
export const pets = levels.map(({ id }) => {
  const [name, skin, accent, crest, note] = babies[id]
  return { id, name, skin, accent, crest, note }
})

const key = 'dino-ride:nest:v1'
export function hatchery() {
  const shells = new Map()
  let friend
  try {
    const saved = JSON.parse(localStorage.getItem(key))
    for (const pet of pets) {
      const n = saved?.taps?.[pet.id]
      if (Number.isInteger(n) && n >= 1 && n <= 3) shells.set(pet.id, n)
      if (saved?.friend === pet.id && n === 3) friend = pet
    }
  } catch {
    // Still playable without persistent storage.
  }
  function save() {
    try {
      localStorage.setItem(key, JSON.stringify({ taps: Object.fromEntries(shells), friend: friend?.id }))
    } catch {
      // Keep the collection in memory.
    }
  }
  function taps(pet) {
    return shells.get(pet.id) ?? 0
  }
  function select(pet) {
    if (taps(pet) === 3 && pet !== friend) {
      friend = pet
      save()
    }
  }
  function tap(pet) {
    const n = taps(pet)
    if (n === 3) return
    shells.set(pet.id, n + 1)
    if (n === 2) select(pet)
    else save()
  }
  return {
    taps,
    tap,
    select,
    get friend() {
      return friend
    },
  }
}
