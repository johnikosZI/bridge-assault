import { challenge, levels, checkpointFor, readRide } from './levels.js'

// Each ride starts with a fitting joke. Repeated taps still find every prank.
const openingJoke = { bay: 7, hills: 4, peaks: 6, candy: 7, canyon: 1, pond: 3, sky: 5, cave: 1, castle: 2 }
export const popTime = 2.12
export const arrival = 1.32
export const departure = 0.77
export const inReach = 0.44
// The opening scene can hold the ride indefinitely. Calling the next friend
// overrides any remaining play time. Keep the route editable for one greeting.
export const outingTime = 4.6
const playWindow = 6
export const flightTime = 4.6
const expressTime = 0.18

export function onJourney(state) {
  return state.phase === 'cruise' && state.index > 0 && state.travel !== expressTime
}

// Cruise age measures distance along the road in seconds at normal speed.
// Pedalling can speed up the wheels and scenery but never skip a stretch.
export function cruiseRate(pedal) {
  return 1 + 0.25 * Math.min(1, pedal) ** 2
}

// Ride time only advances while active. There is no deadline for a greeting.
// Leave room for the longer rainbow punchline before the bike comes down.
export const prankDuration = (index) => (index === 2 ? 4.55 : 3.5)
export function ride(emit, initial = levels[0], saved = null, scores = new Map()) {
  const state = { mode: 'home' }
  let nextPrank, replies, leader, lastJoke
  let extraTime = 0,
    received = 0
  function reset(level) {
    nextPrank = openingJoke[level.id] ?? 0
    Object.assign(state, {
      level,
      phase: 'cruise',
      age: 0,
      index: 0,
      order: level.stops.slice(),
      travel: level.cruise[0],
      pedal: 0,
      queued: false,
      path: null,
      peek: scores.has(level.id),
      revealed: [],
      hugs: 0,
      made: level.stops.map(() => false),
      unfinished: level.stops.map(() => []),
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
    extraTime = 0
    if (phase === 'waiting') {
      received = 0
      replies = 0
      lastJoke = -Infinity
    }
    state.phase = phase
    state.age = 0
    emit(phase, friend())
  }
  function mode(next) {
    const fresh = state.mode !== 'paused' && next === 'ride'
    state.mode = next
    emit('mode', next, fresh)
  }
  function play(level = state.level, checkpoint = level === state.level ? saved : null) {
    if (state.mode === 'paused') {
      mode('ride')
      return
    }
    if (!['home', 'win'].includes(state.mode)) return
    const again = state.mode === 'win' && level === state.level
    const previous = state.order
    reset(level)
    if (again) {
      state.peek = true
      state.order =
        leader === undefined
          ? [...previous.slice(1), previous[0]]
          : [leader, ...state.order.filter((id) => id !== leader)]
    }
    leader = undefined
    if (checkpoint) {
      Object.assign(state, checkpoint)
      state.travel = level.cruise[state.index]
    }
    saved = null
    mode('ride')
    // Rebuild any partial toy before the friend enters the scene.
    emit('cruise', friend())
    if (state.phase !== 'cruise') enter(state.phase)
  }
  function pause() {
    if (state.mode === 'ride') mode('paused')
  }
  function home(level, checkpoint = null) {
    if (state.mode === 'ride') return
    if (state.mode === 'paused' && !level) saved = readRide(state.level, checkpointFor(state))
    else saved = checkpoint
    reset(level ?? state.level)
    mode('home')
  }
  function restart() {
    if (state.mode !== 'paused' && state.mode !== 'home') return
    saved = null
    home(state.level)
    play()
  }
  function pedal() {
    if (state.mode !== 'ride' || state.phase !== 'cruise') return
    state.pedal = 1.12
  }
  function jump(onRoad = false) {
    if (state.mode !== 'ride' || state.jumpAge < 0.74) return
    state.jumpAge = 0
    pedal()
    emit('jump')
    if (!onRoad) respond('jump')
  }
  function prank(playAlong = true) {
    if (state.mode !== 'ride' || (state.prank !== -1 && state.prankAge < 0.34)) return
    state.prank = nextPrank
    nextPrank = (nextPrank + 1) % 8
    state.prankAge = 0
    emit('prank', state.prank)
    if (playAlong) respond('prank')
  }
  function bell(playAlong = true) {
    if (state.mode !== 'ride') return
    pedal()
    emit('bell')
    if (playAlong) respond('bell')
  }
  function respond(action) {
    const hits = state.hits.length
    attempt(action)
    // A single press either works on the toy or talks to the friend.
    if (hits === state.hits.length) reply(action)
  }
  // Friends answer the child's play. Three exchanges count as a greeting
  // even when a little rider never taps the arrow.
  function reply(action = 'companion') {
    if (state.mode !== 'ride' || state.phase !== 'waiting') return
    // Let the dinosaur copy Dad and wait for a response. A flurry of
    // taps can cycle through jokes without waving the dinosaur away.
    if (action === 'prank') {
      const pause = state.age - lastJoke
      lastJoke = state.age
      if (pause < 0.92) return
    }
    emit('answer', friend(), action)
    if (++replies >= 3) greet()
  }
  function canCollect() {
    return state.mode === 'ride' && state.phase !== 'leave' && !state.made[state.index]
  }
  function attempt(action, target = 0) {
    if (!canCollect()) return
    const goal = challenge(state.level, state.index, state.path)
    if (action === goal.helper) {
      playToy(goal.kind)
      return
    }
    if (action !== goal.action || !Number.isInteger(target) || target < 0 || target >= goal.targets) return
    if (goal.targets > 1 && state.hits.includes(target)) return
    state.hits.push(target)
    state.unfinished[state.index] = state.hits.length === goal.steps ? [] : state.hits.slice()
    if (state.hits.length === goal.steps) {
      state.made[state.index] = true
      received = 0
    }
    // Stay longer when there are still pieces to play with.
    stay()
    emit('hit', target)
    if (state.made[state.index]) emit('collect', state.index)
  }
  // Tapping the picture is a shortcut to the same action as the regular controls.
  function touch(target) {
    if (!canCollect()) return
    const { action } = challenge(state.level, state.index, state.path)
    if (action === 'bell') bell()
    else if (action === 'jump') jump()
    else if (action === 'prank') prank()
    else attempt('tap', target)
  }
  // A matching big toy counts just like its little picture. A child can
  // tap one favorite repeatedly or pick any remaining picture themselves.
  function playToy(kind) {
    if (!canCollect()) return
    const goal = challenge(state.level, state.index, state.path)
    if (goal.kind !== kind) return
    const target = goal.targets === 1 ? 0 : [0, 1, 2].find((i) => !state.hits.includes(i))
    touch(target)
  }
  // Join a friend's demonstration even if the child was a little late.
  function join() {
    if (state.mode !== 'ride' || state.phase !== 'hello' || state.made[state.index]) return false
    const { targets, steps } = challenge(state.level, state.index, state.path)
    state.made[state.index] = true
    state.unfinished[state.index] = []
    state.hits = Array.from({ length: steps }, (_, i) => i % targets)
    emit('join', state.index)
    emit('collect', state.index)
    return true
  }
  function stay() {
    if (state.mode !== 'ride' || state.phase !== 'hello' || state.queued) return
    extraTime = state.index === 0 || !state.made[state.index] ? playWindow : 1.72
  }
  function opening(peek) {
    if (state.mode !== 'ride' || state.index !== 0 || state.phase !== 'waiting') return
    state.peek = peek
    greet()
  }
  function reveal(i) {
    if (
      state.mode !== 'ride' ||
      state.phase !== 'hello' ||
      state.index !== 0 ||
      ![0, 1, 2].includes(i) ||
      state.revealed.includes(i)
    )
      return
    state.revealed.push(i)
    emit('reveal', i)
  }
  function awaitingChoice() {
    return state.index === 1 && state.phase === 'hello' && !state.queued && state.path === null
  }
  function choose(path) {
    if (state.mode !== 'ride' || state.index !== 1 || state.queued) return
    if (path !== 0 && path !== 1) return
    if (state.phase === 'waiting') {
      state.path = path
      greet()
    } else if (state.phase === 'hello' && (awaitingChoice() || state.age < outingTime)) {
      state.path = path
      state.age = 0
      emit('switch', path)
    } else return
    join()
  }
  function greet() {
    if (state.mode !== 'ride') return
    if (state.phase === 'waiting' || (state.phase === 'arrive' && state.age >= inReach)) {
      state.hugs++
      enter('hello')
    } else if (state.phase === 'hello') emit('again', friend())
  }
  // The green arrow leaves the activity. Only a deliberate portrait tap
  // calls a friend directly, bypassing the road.
  function rideOn() {
    if (state.mode !== 'ride' || state.phase !== 'hello' || state.queued || state.index >= 2) return
    enter('leave')
    emit('rideOn')
  }
  // Portraits stay in place. Only the as-yet-unvisited part of the route
  // can change, so a child can call a favorite without losing any greetings.
  function call(id) {
    if (state.mode === 'win' && state.order.includes(id)) {
      leader = id
      emit('encore', id)
      return
    }
    if (state.mode !== 'ride') return
    const { order, index, phase } = state
    const slot = order.indexOf(id)
    if (slot === -1) return
    if ((phase === 'cruise' && slot >= index) || (['arrive', 'waiting'].includes(phase) && slot > index)) {
      order[slot] = order[index]
      order[index] = id
      state.queued = false
      enter('arrive')
    } else if (slot === index && phase !== 'leave') {
      greet()
    } else if (slot > index) {
      order[slot] = order[index + 1]
      order[index + 1] = id
      state.queued = true
      if (state.phase === 'hello') state.age = Math.max(state.age, 1.05)
    }
    emit('call', id)
  }
  function step(dt, steering = false, playing = false) {
    if (state.mode !== 'ride' && state.mode !== 'win') return
    // Let a last-second jump land and a prank finish during the celebration.
    state.jumpAge += dt
    if (state.prank === 7 && state.prankAge < popTime && state.prankAge + dt >= popTime) emit('gumPop')
    state.prankAge += dt
    if (state.prankAge > prankDuration(state.prank)) state.prank = -1
    if (state.mode === 'win') return
    state.age += state.phase === 'cruise' ? dt * cruiseRate(state.pedal) : dt
    state.elapsed += dt
    state.pedal = Math.max(0, state.pedal - dt)
    switch (state.phase) {
      case 'cruise':
        if (state.age >= state.travel) enter('arrive')
        break
      case 'arrive':
        if (state.age >= arrival) enter('waiting')
        break
      case 'waiting':
        // The finished toy is Oliver's greeting to the last friend.
        // Give it time to land, even if it was built on the approach.
        if (state.index === 2 && state.made[2]) {
          received += dt
          if (received >= 1.92) greet()
        }
        break
      case 'hello':
        extraTime = Math.max(0, extraTime - dt)
        if (steering && !state.queued) extraTime = Math.max(extraTime, 1.72)
        if (awaitingChoice() || (!state.queued && (playing || extraTime > 0))) break
        if (state.age >= (state.queued ? 1.32 : state.index === 2 ? 2.34 : outingTime)) {
          if (state.hugs === state.level.stops.length) mode('win')
          else enter('leave')
        }
        break
      case 'leave':
        if (state.age >= departure) {
          state.index++
          state.travel = state.queued ? expressTime : state.level.cruise[state.index]
          state.queued = false
          state.hits = []
          enter('cruise')
        }
        break
    }
  }
  return {
    state,
    friend,
    call,
    rideOn,
    play,
    pause,
    home,
    restart,
    get continuing() {
      return Boolean(saved)
    },
    jump,
    pedal,
    prank,
    bell,
    greet,
    join,
    encore() {
      if (state.mode === 'win') emit('encore', leader ?? friend())
    },
    canCollect,
    stay,
    choose,
    awaitingChoice,
    reveal,
    opening,
    touch,
    playToy,
    reply,
    step,
  }
}
