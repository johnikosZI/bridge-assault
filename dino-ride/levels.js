import { readChristmas } from './christmas.js'

// Each entry is a whole ride. Stops index the same friends as the recorded
// prompts, so a different route never changes what a dinosaur sounds like.
export const levels = [
  { id: 'valley', name: 'Dino Valley', activity: 'star', stops: [0, 1, 2], cruise: [6.5, 11, 12] },
  { id: 'bay', name: 'Bubble Bay', activity: 'bubbles', stops: [1, 2, 0], cruise: [7, 10, 12] },
  { id: 'hills', name: 'Honey Hills', activity: 'bee', stops: [2, 0, 1], cruise: [7, 11, 11] },
  { id: 'peaks', name: 'Santa’s Village', activity: 'snowman', stops: [0, 2, 1], cruise: [7, 12, 10] },
  { id: 'candy', name: 'Candy Lane', activity: 'candy', stops: [2, 1, 0], cruise: [6.5, 10, 11] },
  { id: 'canyon', name: 'Cactus Canyon', activity: 'flower', stops: [1, 0, 2], cruise: [7, 11, 12] },
  { id: 'pond', name: 'Lily Pond', activity: 'fireflies', stops: [0, 1, 2], cruise: [7.5, 12, 11] },
  { id: 'sky', name: 'Balloon Park', activity: 'balloon', stops: [2, 0, 1], cruise: [7.5, 11, 12] },
  { id: 'cave', name: 'Crystal Cave', activity: 'crystals', stops: [1, 2, 0], cruise: [7, 11, 11] },
  { id: 'castle', name: 'Rainbow Castle', activity: 'crown', stops: [0, 2, 1], cruise: [7, 11, 12] },
]

// A first encounter teaches the signature action. Each following stop adds
// a new toy or gesture. All gestures also work as unhurried individual taps.
const trio = (kind) => ({ kind, targets: 3 })
const grow = (kind) => ({ kind, steps: 3 })
const routes = {
  star: [{ kind: 'planet', action: 'jump' }, trio('star'), grow('rocket')],
  bubbles: [trio('bubbles'), trio('fish'), grow('bubbles')],
  bee: [{ kind: 'bee', action: 'bell' }, trio('flower'), trio('bee')],
  snowman: [grow('snowman'), trio('flakes'), grow('snowman')],
  candy: [{ kind: 'candy', action: 'prank' }, trio('iceCream'), grow('candy')],
  flower: [{ kind: 'flower', action: 'jump' }, grow('cactus'), trio('flower')],
  fireflies: [trio('fireflies'), { kind: 'frog', action: 'jump' }, trio('frog')],
  balloon: [grow('balloon'), trio('kite'), grow('rocket')],
  crystals: [trio('crystals'), grow('notes'), trio('crystals')],
  crown: [
    { kind: 'flag', action: 'bell' },
    { kind: 'crown', action: 'jump' },
    { kind: 'rainbow', action: 'prank' },
  ],
}

// Other ways to build with Dad. Touching an illustrated piece always works.
const helpers = {
  star: [null, 'bell', 'jump'],
  bubbles: ['bell', 'jump', 'bell'],
  bee: [null, null, 'bell'],
  snowman: ['bell', 'jump', 'prank'],
  candy: [null, 'prank', 'bell'],
  flower: [null, 'bell', 'jump'],
  fireflies: ['bell', null, 'jump'],
  balloon: ['jump', 'bell', 'jump'],
  crystals: ['bell', 'prank', 'bell'],
}
// Choosing a picture changes how the family plays the final leg. A skipped
// fork keeps the original project. Both paths award the same third sticker.
const finales = {
  valley: [trio('star'), grow('rocket')],
  bay: [trio('fish'), grow('bubbles')],
  hills: [trio('bee'), trio('flower')],
  peaks: [grow('snowman'), trio('flakes')],
  candy: [grow('candy'), trio('iceCream')],
  canyon: [trio('flag'), grow('cactus')],
  pond: [trio('frog'), trio('fireflies')],
  sky: [trio('kite'), grow('balloon')],
  cave: [trio('drums'), trio('crystals')],
  castle: [
    { kind: 'rainbow', action: 'prank' },
    { kind: 'rainbow', action: 'jump' },
  ],
}
export function challenge(level, index, path = null) {
  const ending = index === 2 && finales[level.id]?.[path]
  const { kind, action = 'tap', targets = 1, steps = targets } = ending || routes[level.activity][index]
  return { kind, action, targets, steps, helper: helpers[level.activity]?.[index] }
}

const saveKey = 'dino-ride:levels:v1'
export function checkpointFor({
  level,
  order,
  index,
  made,
  hits,
  phase,
  age,
  queued,
  unfinished,
  path,
  peek,
  revealed,
  christmas,
  tandemDone,
}) {
  return {
    level: level.id,
    order: order.slice(),
    index,
    made: made.slice(),
    unfinished: unfinished?.map((row) => row.slice()),
    hits: hits.slice(),
    routeToys: true,
    cruiseAge: phase === 'cruise' ? age : undefined,
    phase,
    queued,
    path,
    peek,
    revealed: revealed?.slice(),
    christmas: level.id === 'peaks' ? christmas : undefined,
    tandemDone,
  }
}
// Resume at the last interaction. Never trust a saved route to index into
// the character list, or replay a transient gesture, prank or voice line.
export function readRide(level, ride) {
  if (!ride || ride.level !== level.id) return null
  const { order, index, made = ride.stars, hits, phase, queued } = ride
  if (!Number.isInteger(index) || index < 0 || index >= level.stops.length) return null
  if (!Array.isArray(order) || order.length !== 3 || !level.stops.every((id) => order.includes(id)))
    return null
  if (
    !Array.isArray(made) ||
    made.length !== 3 ||
    made.some((v, i) => typeof v !== 'boolean' || (i > index && v))
  )
    return null
  const choice = ride.path === 0 || ride.path === 1 ? ride.path : null
  const { targets, steps } = challenge(level, index, ride.routeToys === true ? choice : null)
  if (
    !Array.isArray(hits) ||
    hits.length > steps ||
    hits.some((i) => !Number.isInteger(i) || i < 0 || i >= targets)
  )
    return null
  if ((targets > 1 && new Set(hits).size !== hits.length) || made[index] !== (hits.length === steps))
    return null
  if (!['cruise', 'arrive', 'waiting', 'hello', 'leave'].includes(phase)) return null
  // The original last toy had either three separate targets or one that
  // grew with each press. Carry its count across a change in controls.
  const nextTargets = challenge(level, index, choice).targets
  const progress = nextTargets === targets ? hits.slice() : hits.map((_, i) => i % nextTargets)
  const unfinished = made.map((done, j) => {
    if (done || j > index) return []
    if (j === index) return progress.slice()
    const row = ride.unfinished?.[j]
    const goal = challenge(level, j)
    if (
      !Array.isArray(row) ||
      row.length >= goal.steps ||
      row.some((i) => !Number.isInteger(i) || i < 0 || i >= goal.targets)
    )
      return []
    if (goal.targets > 1 && new Set(row).size !== row.length) return []
    return row.slice()
  })
  const path =
    (index === 2 || (index === 1 && (phase === 'hello' || phase === 'leave'))) &&
    (ride.path === 0 || ride.path === 1)
      ? ride.path
      : null
  // Older saves could be waiting at the pictures after a route was picked.
  if (phase === 'leave' || (index === 1 && phase === 'hello' && path !== null && !queued))
    return index < 2 ? { order, made, unfinished, index: index + 1, hugs: index + 1, path } : null
  return {
    path,
    peek: ride.peek === true,
    christmas: level.id === 'peaks' ? readChristmas(ride.christmas, index) : 0,
    tandemDone: index === 0 && made[0] && ride.tandemDone === true,
    revealed: Array.isArray(ride.revealed) ? [0, 1, 2].filter((i) => ride.revealed.includes(i)) : [],
    order,
    made,
    unfinished,
    index,
    age: phase === 'cruise' && Number.isFinite(ride.cruiseAge)
      ? Math.min(level.cruise[index], Math.max(0, ride.cruiseAge))
      : 0,
    phase: phase === 'waiting' ? 'arrive' : phase,
    hits: progress,
    queued: queued === true && index < 2,
    hugs: index + Number(phase === 'hello'),
  }
}
export function progress() {
  let current = levels[0]
  const rides = new Map()
  const resume = (level) => readRide(level, rides.get(level.id))
  const scores = new Map()
  const preferences = { muted: false, trailer: true, outfit: null, extraButtons: false }
  try {
    const saved = JSON.parse(localStorage.getItem(saveKey))
    current = levels.find((level) => level.id === saved?.current) ?? current
    // Keep the original current-ride key for players upgrading mid-ride.
    for (const level of levels) {
      const entry = level === current ? saved?.checkpoint : saved?.parked?.[level.id]
      if (readRide(level, entry)) rides.set(level.id, entry)
    }
    preferences.outfit = levels.find((level) => level.id === saved?.preferences?.outfit)?.id ?? null
    for (const key of ['muted', 'trailer', 'extraButtons']) {
      if (typeof saved?.preferences?.[key] === 'boolean') preferences[key] = saved.preferences[key]
    }
    for (const { id, stops } of levels) {
      const score = saved?.scores?.[id]
      if (Number.isInteger(score) && score >= 0 && score <= stops.length) scores.set(id, score)
    }
  } catch {
    // Private browsing or a damaged save must not prevent a ride.
  }

  function remember(level, stars) {
    current = level
    if (stars !== undefined) {
      rides.delete(level.id)
      scores.set(level.id, Math.max(stars, scores.get(level.id) ?? 0))
    }
    save()
  }
  function save() {
    try {
      localStorage.setItem(
        saveKey,
        JSON.stringify({
          current: current.id,
          scores: Object.fromEntries(scores),
          preferences,
          checkpoint: rides.get(current.id) ?? null,
          parked: Object.fromEntries([...rides].filter(([id]) => id !== current.id)),
        }),
      )
    } catch {
      // Keep this session's stickers when the device cannot store them.
    }
  }
  return {
    get current() {
      return current
    },
    scores,
    resume,
    get checkpoint() {
      return resume(current)
    },
    saveRide(state) {
      rides.set(state.level.id, checkpointFor(state))
      save()
    },
    remember,
    preferences,
    setPreference(key, value) {
      if (key === 'outfit') {
        if (value !== null && !levels.some((level) => level.id === value)) return
      } else if (!['trailer', 'muted', 'extraButtons'].includes(key) || typeof value !== 'boolean') return
      preferences[key] = value
      save()
    },
  }
}
