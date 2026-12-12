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
  ['sing', 'Sing with me!'],
  ['dance', 'Bounce the ball!'],
]
const invitations = {
  valley: ['bubbles', 'Pop the space bubbles!'],
  bay: ['whee', 'Slide up and down to swim with Dad!'],
  hills: ['nice', 'Tap to grow flowers!'],
  peaks: ['whee', 'Roll a snowball!'],
  candy: ['laugh', 'Bounce on the jelly!'],
  canyon: ['beep', 'Tap for a choo-choo!'],
  pond: ['nice', 'Light up the pond!'],
  sky: ['whee', 'Slide your finger to fly with Dad!'],
  cave: ['sing', 'Play the rainbow keys! I’ll copy you!'],
  castle: ['nice', 'Paint a rainbow!'],
}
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
      say(['ready', 'find', 'jumpHint'], 'Oliver! A bike ride with Dad!')
    },
    prank(i) {
      const [cue, text] = pranks[i]
      prankCount++
      const first = prankCount <= 4
      const id = cue && (first || (prankCount > 5 && random() < 0.4)) ? cue : anotherJoke()
      say([id], text, 'prank', 0.17)
    },
    prompt(i, question) {
      const [ids, text] = prompts[i]
      say(ids, question || text, 'follow')
    },
    greet(i, level, first, peek) {
      if (first && peek) {
        say(['nice'], 'Peekaboo! Find our friends!', 'follow')
        return
      }
      const [id, text] = first
        ? invitations[level]
        : level && i === 0
          ? ['roar', 'Stomp with me!']
          : greetings[i]
      say([id], text, 'follow')
    },
    rideOn(friend) {
      const [ids] = prompts[friend]
      say(ids, 'Tap the waving dinosaur to ride on!', 'quiet')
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
    finish(missing) {
      say(
        ['highFive', 'best', 'love'],
        missing
          ? 'Hooray, Oliver! Tap the big picture for a sticker!'
          : 'Hooray, Oliver! Three dinosaur friends! Let’s ride again!',
        'replace',
        0.3,
      )
    },
  }
}
