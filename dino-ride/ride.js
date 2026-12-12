import { challenge, levels } from './levels.js'

// Each ride starts with a fitting joke. Repeated taps still find every prank.
const openingJoke = { bay: 7, hills: 4, peaks: 6, candy: 7, canyon: 1, pond: 3, sky: 5, cave: 1, castle: 2 }
export const popTime = 2.12
export const arrival = 1.82
export const departure = 1.37
export const inReach = 0.71

// Ride time only advances while active. There is no deadline for a greeting.
// Leave room for the longer rainbow punchline before the bike comes down.
export const prankDuration = (index) => (index === 2 ? 4.55 : 3.5)
export function ride(emit, initial = levels[0]) {
  const state = { mode: 'home' }
  let nextPrank
  function reset(level) {
    nextPrank = openingJoke[level.id] ?? 0
    Object.assign(state, {
      level,
      phase: 'cruise',
      age: 0,
      index: 0,
      order: level.stops.slice(),
      travel: level.cruise[0],
      queued: false,
      hugs: 0,
      stars: level.stops.map(() => false),
      hits: [],
      prank: -1,
      prankAge: 0,
      jumpAge: 1,
      elapsed: 0,
    })
  }
  reset(initial)
  function friend() {
    return state.order[state.index]
  }
  function enter(phase) {
    state.phase = phase
    state.age = 0
    emit(phase, friend())
  }
  function mode(next) {
    const fresh = state.mode !== 'paused' && next === 'ride'
    state.mode = next
    emit('mode', next, fresh)
  }
  function play(level = state.level) {
    if (state.mode === 'paused') {
      mode('ride')
      return
    }
    if (!['home', 'win'].includes(state.mode)) return
    reset(level)
    mode('ride')
    enter('cruise')
  }
  function pause() {
    if (state.mode === 'ride') mode('paused')
  }
  function home(level = state.level) {
    if (state.mode === 'ride') return
    reset(level)
    mode('home')
  }
  function jump() {
    if (state.mode !== 'ride' || state.jumpAge < 0.74) return
    state.jumpAge = 0
    emit('jump')
    attempt('jump')
  }
  function prank() {
    if (state.mode !== 'ride' || (state.prank !== -1 && state.prankAge < 0.34)) return
    state.prank = nextPrank
    nextPrank = (nextPrank + 1) % 8
    state.prankAge = 0
    emit('prank', state.prank)
    attempt('prank')
  }
  function bell() {
    if (state.mode !== 'ride') return
    emit('bell')
    attempt('bell')
  }
  function canCollect() {
    return state.mode === 'ride' && state.phase !== 'leave' && !state.stars[state.index]
  }
  function attempt(action, target = 0) {
    if (!canCollect()) return
    const goal = challenge(state.level, state.index)
    if (action !== goal.action || !Number.isInteger(target) || target < 0 || target >= goal.targets) return
    if (goal.targets > 1 && state.hits.includes(target)) return
    state.hits.push(target)
    emit('hit', target)
    if (state.hits.length === goal.steps) {
      state.stars[state.index] = true
      // Leave room for the star to fly home before the friend arrives.
      if (state.phase === 'cruise') state.travel = Math.min(state.travel, state.age + 1.18)
      emit('collect', state.index)
    }
  }
  // Tapping the picture is a shortcut to the same action as the regular controls.
  function touch(target) {
    if (!canCollect()) return
    const { action } = challenge(state.level, state.index)
    if (action === 'bell') bell()
    else if (action === 'jump') jump()
    else if (action === 'prank') prank()
    else attempt('tap', target)
  }
  function greet() {
    if (state.mode !== 'ride') return
    if (state.phase === 'waiting' || (state.phase === 'arrive' && state.age >= inReach)) {
      state.hugs++
      enter('hello')
    } else if (state.phase === 'hello') emit('again', friend())
  }
  // Portraits stay in place. Only the as-yet-unvisited part of the route
  // can change, so a child can call a favorite without losing any greetings.
  function call(id) {
    if (state.mode !== 'ride') return
    const { order, index, phase } = state
    const slot = order.indexOf(id)
    if (slot === -1) return
    if (phase === 'cruise' && slot >= index) {
      order[slot] = order[index]
      order[index] = id
      enter('arrive')
    } else if (slot === index && phase !== 'leave') {
      greet()
    } else if (slot > index) {
      order[slot] = order[index + 1]
      order[index + 1] = id
      state.queued = true
      if (phase === 'waiting') greet()
    }
    emit('call', id)
  }
  function step(dt) {
    if (state.mode !== 'ride' && state.mode !== 'win') return
    // Let a last-second jump land and a prank finish during the celebration.
    state.jumpAge += dt
    if (state.prank === 7 && state.prankAge < popTime && state.prankAge + dt >= popTime) emit('gumPop')
    state.prankAge += dt
    if (state.prankAge > prankDuration(state.prank)) state.prank = -1
    if (state.mode === 'win') return
    state.age += dt
    state.elapsed += dt
    switch (state.phase) {
      case 'cruise':
        if (state.age >= state.travel) enter('arrive')
        break
      case 'arrive':
        if (state.age >= arrival) enter('waiting')
        break
      case 'waiting':
        break
      case 'hello':
        if (state.age >= (state.queued ? 1.9 : 4.15)) {
          if (state.hugs === state.level.stops.length) mode('win')
          else enter('leave')
        }
        break
      case 'leave':
        if (state.age >= departure) {
          state.index++
          state.travel = state.queued ? 1.4 : state.level.cruise[state.index]
          state.queued = false
          state.hits = []
          enter('cruise')
        }
        break
    }
  }
  return { state, friend, call, play, pause, home, jump, prank, bell, greet, canCollect, touch, step }
}
