// Ride time only advances while active. There is no deadline for a greeting.
export const cruise = [6.1, 8.8, 9.4]
// Leave room for the longer rainbow punchline before the bike comes down.
export const prankDuration = (index) => (index === 2 ? 4.55 : 3.5)
export function ride(emit) {
  const state = {
    mode: 'home',
    phase: 'cruise',
    age: 0,
    index: 0,
    hugs: 0,
    prank: -1,
    prankAge: 0,
    jumpAge: 1,
    elapsed: 0,
  }
  let nextPrank = 0
  function enter(phase) {
    state.phase = phase
    state.age = 0
    emit(phase, state.index)
  }
  function mode(next) {
    state.mode = next
    emit('mode', next)
  }
  function play() {
    if (state.mode === 'paused') {
      mode('ride')
      return
    }
    if (!['home', 'win'].includes(state.mode)) return
    nextPrank = 0
    Object.assign(state, { index: 0, hugs: 0, prank: -1, prankAge: 0, jumpAge: 1, elapsed: 0 })
    mode('ride')
    enter('cruise')
  }
  function pause() {
    if (state.mode === 'ride') mode('paused')
  }
  function home() {
    if (state.mode === 'paused') {
      mode('home')
      Object.assign(state, { prank: -1, jumpAge: 1, index: 0, phase: 'cruise', hugs: 0, age: 0 })
    }
  }
  function jump() {
    if (state.mode !== 'ride' || state.jumpAge < 0.74) return
    state.jumpAge = 0
    emit('jump')
  }
  function prank() {
    if (state.mode !== 'ride' || (state.prank !== -1 && state.prankAge < 0.34)) return
    state.prank = nextPrank
    nextPrank = (nextPrank + 1) % 4
    state.prankAge = 0
    emit('prank', state.prank)
  }
  function greet() {
    if (state.mode !== 'ride') return
    if (state.phase === 'waiting' || (state.phase === 'arrive' && state.age > 1.11)) {
      state.hugs++
      enter('hello')
    } else if (state.phase === 'hello') emit('again', state.index)
  }
  function step(dt) {
    if (state.mode !== 'ride' && state.mode !== 'win') return
    // Let a last-second jump land and a prank finish during the celebration.
    state.jumpAge += dt
    state.prankAge += dt
    if (state.prankAge > prankDuration(state.prank)) state.prank = -1
    if (state.mode === 'win') return
    state.age += dt
    state.elapsed += dt
    switch (state.phase) {
      case 'cruise':
        if (state.age > cruise[state.index]) enter('arrive')
        break
      case 'arrive':
        if (state.age >= 2.251) enter('waiting')
        break
      case 'waiting':
        break
      case 'hello':
        if (state.age >= 4.687) {
          if (state.hugs === 3) mode('win')
          else enter('leave')
        }
        break
      case 'leave':
        if (state.age >= 2.316) {
          state.index++
          enter('cruise')
        }
        break
    }
  }
  return { state, play, pause, home, jump, prank, greet, step }
}
