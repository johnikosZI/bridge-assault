// Only core instructions need a device-voice equivalent on the public link.
const pranks = [
  ['banana', 'Oliver! What did you do with my bike?'],
  ['glasses', 'Hey! Who put these on my nose?'],
  ['rainbow', 'Pardon me! Was that you, Oliver?'],
  ['duck', 'Quack quack! I’m a duck!'],
  [null, 'Bawk bawk! Who put a chicken on my head?'],
  [null, 'Look at my rainbow hair, Oliver!'],
  [null, 'I’m an ice cream sundae!'],
  [null, 'How big can I blow this bubble?'],
]
const prompts = [
  [['green', 'tickle'], 'Can you tap the green dinosaur?'],
  [['neck'], 'Tap the purple dinosaur!'],
  [['orange'], 'Can you tickle the orange dinosaur?'],
]
const greetings = [
  ['bubbles', 'Bubbles! Can you pop them?'],
  ['sing', 'A singing dinosaur!'],
  ['dance', 'It’s a dinosaur dance party!'],
]
const jokes = ['stinker', 'dare', 'again', 'help', 'laugh', 'squeal']

export function dialogue(say, random = Math.random) {
  let prankCount = 0,
    extras = [],
    lastJoke,
    jumpCount = 0
  function anotherJoke() {
    if (!extras.length) extras = jokes.slice()
    const choices = extras.filter((id) => id !== lastJoke)
    lastJoke = choices[Math.floor(random() * choices.length)]
    extras.splice(extras.indexOf(lastJoke), 1)
    return lastJoke
  }
  function line(id, mode = 'quiet', delay = 0.045) {
    say([id], '', mode, delay)
  }
  return {
    start() {
      prankCount = jumpCount = 0
      say(['ready', 'find', 'jumpHint'], 'Oliver, ready for a bike ride with Dad? Tap the road to jump!')
    },
    prank(i) {
      const [cue, text] = pranks[i]
      prankCount++
      const first = prankCount <= 4
      const id = cue && (first || (prankCount > 5 && random() < 0.4)) ? cue : anotherJoke()
      say([id], text, 'prank', 0.17)
    },
    prompt(i) {
      const [ids, text] = prompts[i]
      say(ids, text, 'follow')
    },
    greet(i) {
      const [id, text] = greetings[i]
      say([id], text, 'follow')
    },
    tickle(i) {
      line(i === 0 ? 'roar' : 'laugh', 'bonus')
    },
    jump() {
      line(jumpCount++ % 2 ? 'nice' : 'whee', 'quiet', 0.12)
    },
    bell() {
      line('beep', 'quiet', 0.19)
    },
    fly() {
      line('where')
    },
    leave() {
      line('hold')
    },
    finish() {
      say(
        ['highFive', 'best', 'love'],
        'Hooray, Oliver! Three dinosaur friends! Let’s ride again!',
        'replace',
        0.3,
      )
    },
  }
}
