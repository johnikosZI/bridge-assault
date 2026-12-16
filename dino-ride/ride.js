import { challenge, levels, checkpointFor, readRide } from './levels.js'

// Each ride starts with a fitting joke. Repeated taps still find every prank.
const jokeOrder = [0, 8, 1, 2, 9, 3, 4, 10, 5, 6, 11, 7]
const openingJoke = { bay: 7, hills: 4, peaks: 6, candy: 11, canyon: 1, pond: 3, sky: 10, cave: 5, castle: 2 }
export const popTime = 2.12
export const arrival = 1.32
export const departure = 0.77
export const inReach = 0.44
// The opening scene can hold the ride indefinitely. Calling the next friend
// overrides any remaining play time.
const outingTime = 4.6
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
  let departureAt = Infinity,
    extraTime = 0,
    received = 0
  function reset(level) {
    nextPrank = jokeOrder.indexOf(openingJoke[level.id] ?? 0)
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
      christmas: 0,
      tandemDone: false,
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
    departureAt = Infinity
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
    state.prank = jokeOrder[nextPrank]
    nextPrank = (nextPrank + 1) % jokeOrder.length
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
  // A finished row gets one celebration, even if fingers keep tapping.
  // The planet sticker alone is not the three space bubbles.
  function openingComplete() {
    if (state.index !== 0) return false
    if (state.peek || state.level.id === 'valley') return state.revealed.length === 3
    return state.hits.length === 3 || state.tandemDone
  }
  function finishTandem() {
    if (state.mode !== 'ride' || state.index !== 0 || state.phase !== 'hello' || state.tandemDone) return
    state.tandemDone = true
    emit('tandemDone')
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
    if (state.phase !== 'waiting' && !awaitingChoice()) return
    // The picture is the go button. Leave before another tap can change the route.
    if (state.phase === 'waiting') greet()
    state.path = path
    join()
    rideOn()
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
  function step(dt, steering = false, playing = false, visiting = false) {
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
    // Let the riders and jokes animate while the Christmas toys wait for a touch.
    if (visiting) return
    switch (state.phase) {
      case 'cruise':
        if (state.age >= state.travel) enter('arrive')
        break
      case 'arrive':
        if (state.age >= arrival) enter('waiting')
        break
      case 'waiting':
        // Always finish the road before handing over a toy made on the way.
        if (openingComplete() || (state.index === 2 && state.made[2])) {
          received += dt
          if (received >= (state.index === 0 ? 0.45 : 1.92)) greet()
        }
        break
      case 'hello':
        if (!state.queued && openingComplete()) {
          // Let Dad echo the piano notes before the next leg.
          if (departureAt === Infinity)
            departureAt = state.age - dt + (state.level.id === 'cave' && !state.peek ? 2.4 : 1.25)
          if (state.age >= departureAt) rideOn()
          break
        }
        if (state.index === 2 && state.made[2]) {
          if (state.age >= 2.34) mode('win')
          break
        }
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
          state.christmas = 0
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
    openingComplete,
    finishTandem,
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
