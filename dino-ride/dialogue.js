// Only core instructions need a device-voice equivalent on the public link.
const pranks = [
  ['banana', 'Oliver! What did you do with my bike?'],
  ['glasses', 'Hey! Who put these on my nose?'],
  ['rainbow', 'Pardon me! Was that you, Oliver?'],
  ['duck', 'Quack! Ollie, I’m a duck!'],
  ['chicken', 'Why is there a chicken on my head?'],
  ['hair', 'What happened to my hair?'],
  ['sundae', 'Oliver, you turned me into ice cream!'],
  [null, 'It’s getting bigger!'],
  ['stinker', 'Oliver! My mustache is tickling my nose!'],
  ['laugh', 'Boing! Dad’s a bunny!'],
  ['whee', 'Wheee! My hat’s taking off!'],
  ['again', 'Eight arms! Who’s tickling my head?'],
]
const repeats = ['dare', 'again', 'stinker', 'laugh']
const endings = ['highFive', 'proud', 'love', 'best']
const prompts = [
  ['green', 'Can you tap the green dinosaur?'],
  ['neck', 'Tap the purple dinosaur!'],
  ['orange', 'Can you tickle the orange dinosaur?'],
]
const greetings = [
  ['roar', 'Stomp with me!'],
  ['sing', 'Sing with me!'],
  [null, 'Bounce the ball!'],
]
const invitations = {
  valley: ['bubbles', 'Pop the space bubbles!'],
  bay: [null, 'Slide up and down to swim with Dad!'],
  hills: [null, 'Tap a flower!'],
  peaks: ['snowball', 'Roll a snowball!'],
  candy: ['laugh', 'Bounce on the jelly!'],
  canyon: [null, 'All aboard!'],
  pond: [null, 'Light up the pond!'],
  sky: ['whee', 'Slide your finger to fly with Dad!'],
  cave: ['playSong', 'Play the piano!'],
  // Ringing the flag bell reveals the paint. Leave room for both strikes.
  castle: ['paintRainbow', 'Paint a rainbow!', 0.54],
}
// Some rides start with a different picture before Dad joins in.
const openingPictures = {
  hills: 'Tap the bee!',
  candy: 'Tap the candy!',
  canyon: 'Tap the flower!',
  castle: 'Tap the flag!',
}

export function dialogue(say) {
  let prankCount = 0,
    jumpCount = 0,
    finishCount = 0
  function line(id, mode = 'quiet', delay = 0.045) {
    say([id], '', mode, delay)
  }
  return {
    start(replay = false, introduce = true, level) {
      prankCount = jumpCount = 0
      if (!introduce) return
      if (level === 'peaks') say(['santaRide'], 'Ollie! Let’s ride to Santa’s house!')
      else if (replay) say(['find'], 'Let’s find some dinosaurs!')
      else say(['ready'], 'Oliver! A bike ride with Dad!')
    },
    prank(i) {
      const [cue, text] = pranks[i]
      // Every ride cycles through all the props before any can repeat.
      // Let the gum inflate and pop on its own in the family version.
      const repeat = prankCount++ - pranks.length
      const id = cue && repeat >= 0 && repeat % 2 === 0 ? repeats[(repeat / 2) % repeats.length] : cue
      say(id ? [id] : [], text, 'prank', 0.12)
    },
    prompt(i, short = false) {
      const [id, text] = prompts[i]
      say([short && i === 0 ? 'tickle' : id], text, 'quiet')
    },
    choice(question) {
      say(['whichWay'], question, 'quiet')
    },
    picture(kind) {
      if (kind === 'notes') say(['makeSong'], 'Can you help me make a song?', 'quiet')
      else say([], 'Tap the picture!', 'quiet')
    },
    greet(i, level, first, peek, made = true) {
      if (first && peek) {
        say(['peek', 'findFriends'], 'Peekaboo! Find our friends!', 'follow')
        return
      }
      if (first && !made && level === 'bay') {
        say(['bubbles'], 'Pop the bubbles!', 'follow')
        return
      }
      if (first && !made && openingPictures[level]) {
        say([], openingPictures[level], 'follow')
        return
      }
      const [id, text, delay] = first ? invitations[level] : greetings[i]
      say(id ? [id] : [], text, 'follow', delay)
    },
    tickle(i) {
      line(i === 0 ? 'roar' : 'laugh', 'bonus')
    },
    jump() {
      line(jumpCount++ % 2 ? 'nice' : 'whee', 'quiet', 0.12)
    },
    bell() {
      line('beep', 'quiet', 0.36)
    },
    fly() {
      line('where')
    },
    leave(first) {
      line(first ? 'go' : 'hold')
    },
    finish(missing) {
      say(
        [endings[finishCount++ % endings.length]],
        missing
          ? 'Hooray, Oliver! Tap the big picture for a sticker!'
          : 'Hooray, Oliver! Three dinosaur friends! Let’s ride again!',
        'replace',
        0.78,
      )
    },
  }
}
