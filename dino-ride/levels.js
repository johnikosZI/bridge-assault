// Each entry is a whole ride. Stops index the same friends as the recorded
// prompts, so a different route never changes what a dinosaur sounds like.
export const levels = [
  { id: 'valley', name: 'Dino Valley', activity: 'star', stops: [0, 1, 2], cruise: [6.1, 8.8, 9.4] },
  { id: 'bay', name: 'Bubble Bay', activity: 'bubbles', stops: [1, 2, 0], cruise: [7, 6, 9] },
  { id: 'hills', name: 'Honey Hills', activity: 'bee', stops: [2, 0, 1], cruise: [8, 7, 7] },
  { id: 'peaks', name: 'Snowy Peaks', activity: 'snowman', stops: [0, 2, 1], cruise: [7, 9, 6] },
  { id: 'candy', name: 'Candy Lane', activity: 'candy', stops: [2, 1, 0], cruise: [6.5, 7, 8] },
  { id: 'canyon', name: 'Cactus Canyon', activity: 'flower', stops: [1, 0, 2], cruise: [8, 6, 8] },
  { id: 'pond', name: 'Lily Pond', activity: 'fireflies', stops: [0, 1, 2], cruise: [7.5, 8, 6] },
  { id: 'sky', name: 'Balloon Park', activity: 'balloon', stops: [2, 0, 1], cruise: [9, 6, 7] },
  { id: 'cave', name: 'Crystal Cave', activity: 'crystals', stops: [1, 2, 0], cruise: [7, 8, 8] },
  { id: 'castle', name: 'Rainbow Castle', activity: 'crown', stops: [0, 2, 1], cruise: [8, 7, 9] },
]

// A single large target can have several stages. Groups can be tapped in any order.
const games = {
  star: { action: 'tap' },
  bubbles: { action: 'tap', targets: 3 },
  bee: { action: 'bell' },
  snowman: { action: 'tap', steps: 3 },
  candy: { action: 'prank' },
  flower: { action: 'jump' },
  fireflies: { action: 'tap', targets: 3 },
  balloon: { action: 'tap', steps: 3 },
  crystals: { action: 'tap', targets: 3 },
  crown: { action: ['bell', 'jump', 'prank'] },
}

export function challenge(level, index) {
  const { action, targets = 1, steps = targets } = games[level.activity]
  return { action: Array.isArray(action) ? action[index] : action, targets, steps }
}

const saveKey = 'dino-ride:levels:v1'
export function progress() {
  let current = levels[0]
  const scores = new Map()
  try {
    const saved = JSON.parse(localStorage.getItem(saveKey))
    current = levels.find((level) => level.id === saved?.current) ?? current
    for (const { id, stops } of levels) {
      const score = saved?.scores?.[id]
      if (Number.isInteger(score) && score >= 0 && score <= stops.length) scores.set(id, score)
    }
  } catch {
    // Private browsing or a damaged save must not prevent a ride.
  }

  function remember(level, stars) {
    current = level
    // Even a ride with zero bonus stars earns a check mark.
    if (stars !== undefined) scores.set(level.id, Math.max(stars, scores.get(level.id) ?? 0))
    try {
      localStorage.setItem(saveKey, JSON.stringify({ current: level.id, scores: Object.fromEntries(scores) }))
    } catch {
      // Keep this session's stickers when the device cannot store them.
    }
  }
  return {
    get current() {
      return current
    },
    scores,
    remember,
  }
}
