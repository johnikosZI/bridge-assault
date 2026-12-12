// Dad starts with an easy question. Any tune Oliver plays gets an answer.
// All cues use ride time, so a pause can never finish a song for him.
const tunes = [
  [2, 4],
  [3, 1],
  [0, 5],
  [4, 3],
]
export function duet() {
  let played = false,
    round = 0,
    matched = 0,
    listening = false
  let next = 1.62,
    notes = tunes[0].slice(),
    recording = []
  let lit = -1,
    at = -1,
    cheer = -1
  function press(key, age) {
    if (!Number.isInteger(key) || key < 0 || key >= 6) return
    played = true
    lit = key
    at = age
    if (listening && key === tunes[round][matched]) {
      if (++matched === 2) {
        cheer = age
        round = (round + 1) % tunes.length
        matched = 0
        listening = false
      }
    }
    // Give back the keyboard immediately when the child joins in.
    notes = []
    recording.push(key)
    if (recording.length > 4) recording.shift()
    next = age + 0.89
  }
  function step(age) {
    if (age < next) return
    if (recording.length) {
      notes = recording
      recording = []
    } else if (!notes.length) {
      notes = tunes[round].slice()
      matched = 0
      listening = false
    }
    at = age
    lit = notes.shift()
    if (notes.length) next = age + 0.56
    else {
      listening = true
      next = age + 5.2
    }
    return lit
  }
  return {
    step,
    press,
    get played() {
      return played
    },
    get cheer() {
      return cheer
    },
    get last() {
      return at
    },
    key(age) {
      return age - at < 0.41 ? lit : -1
    },
    prompt(age) {
      return listening && age - at > 0.45 ? tunes[round][matched] : -1
    },
  }
}
