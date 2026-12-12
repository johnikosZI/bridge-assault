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
  [['green'], 'Can you tap the green dinosaur?'],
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
  hills: [null, 'Tap a flower!'],
  peaks: ['whee', 'Roll a snowball!'],
  candy: ['laugh', 'Bounce on the jelly!'],
  canyon: [null, 'All aboard!'],
  pond: [null, 'Light up the pond!'],
  sky: ['whee', 'Slide your finger to fly with Dad!'],
  cave: [null, 'Play the piano!'],
  castle: [null, 'Paint a rainbow!'],
}
// Some rides start with a different picture before Dad joins in.
const openingPictures = {
  hills: 'Tap the bee!',
  candy: 'Tap the candy!',
  canyon: 'Tap the flower!',
  castle: 'Tap the flag!',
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
    start(replay = false) {
      prankCount = jumpCount = 0
      if (replay) say(['find'], 'Let’s find some dinosaurs!')
      else say(['ready'], 'Oliver! A bike ride with Dad!')
    },
    jumpHint() {
      say(['jumpHint'], 'Tap the road to jump!', 'quiet')
    },
    prank(i) {
      const [cue, text] = pranks[i]
      prankCount++
      const first = prankCount <= 4
      const id = cue && (first || (prankCount > 5 && random() < 0.4)) ? cue : anotherJoke()
      say([id], text, 'prank', 0.17)
    },
    // An empty recording list leaves the family game with a visual hint.
    // Only the public version needs device speech for those instructions.
    prompt(i, question, short = false) {
      const [ids, text] = prompts[i]
      say(question ? [] : short && i === 0 ? ['tickle'] : ids, question || text, 'quiet')
    },
    greet(i, level, first, peek, made = true) {
      if (first && peek) {
        say([], 'Peekaboo! Find our friends!', 'follow')
        return
      }
      if (first && !made && openingPictures[level]) {
        say([], openingPictures[level], 'follow')
        return
      }
      const [id, text] = first
        ? invitations[level]
        : level && i === 0
          ? ['roar', 'Stomp with me!']
          : greetings[i]
      say(id ? [id] : [], text, 'follow')
    },
    rideOn() {
      say([], 'Tap the green arrow to ride on!', 'quiet')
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
        0.78,
      )
    },
  }
}
