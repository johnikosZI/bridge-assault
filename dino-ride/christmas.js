// Two sets of three pictures at each stop. Only the current stop needs saving.
// A separate final tap launches the sleigh, so a child can admire it first.
export function readChristmas(bits, index) {
  if (index === 2 && bits === 127) return bits
  if (!Number.isInteger(bits) || bits < 0 || bits > 63) return 0
  return bits > 7 && (bits & 7) !== 7 ? 0 : bits
}

export function visit(state) {
  const { level, mode, phase, made, index, queued, peek, revealed, christmas } = state
  if (level.id !== 'peaks' || mode !== 'ride' || queued) return null
  // Keep the snowman and peekaboo, then light up the tree. At the fork
  // either a greeting or catching the last flake brings the reindeer over.
  if (phase !== 'hello' && !(index === 1 && phase === 'waiting' && made[1])) return null
  if (index === 0 && !(peek ? revealed.length === 3 : made[0])) return null
  if (christmas === 127 || (index < 2 && christmas === 63)) return null
  const row = (christmas & 7) !== 7 ? 0 : christmas === 63 ? 2 : 1
  return { scene: index * 2 + row, hits: (christmas >> (row * 3)) & 7 }
}

export function playChristmas(state, scene, item) {
  const current = visit(state)
  if (current?.scene !== scene || ![0, 1, 2].includes(item)) return false
  // Repeating a favorite or tapping the large character helps with the next piece.
  const open = [0, 1, 2].filter((i) => !(current.hits & (1 << i)))
  const picked = open.includes(item) ? item : open[0]
  state.christmas |= scene === 6 ? 64 : 1 << ((scene % 2) * 3 + picked)
  return picked
}
