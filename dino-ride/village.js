import { playChristmas, visit } from './christmas.js'
import { flyingTeam, hero, picture, piece } from './christmas-art.js'
import './village.css'

const scenes = [
  ['tree', 'Decorate the tree!', 'Hang', ['red ornament', 'blue ornament', 'gold ornament']],
  ['bells', 'Ring the bells!', 'Ring', ['low bell', 'middle bell', 'high bell']],
  ['reindeer', 'Feed the reindeer!', 'Feed', ['carrot', 'apple', 'hay']],
  ['wrap', 'Wrap the toys!', 'Wrap', ['drum', 'rocket', 'kite']],
  ['santaSnack', 'A snack for Santa!', 'Give Santa', ['cookie', 'milk', 'star cookie']],
  ['packSleigh', 'Pack the sleigh!', 'Pack', ['red gift', 'blue gift', 'gold gift']],
  ['flySanta', 'Tap Santa to fly!', 'Launch Santa’s sleigh', []],
]

export function village(view, state, audio, fx, reduce, save) {
  const stage = view.querySelector('#christmas')
  let scene,
    delay = 0,
    actor,
    choices
  let drag
  function release() {
    drag?.toy.remove()
    drag = undefined
  }
  function clear() {
    release()
    scene = undefined
    delay = 0
    stage.hidden = true
    view.classList.remove('christmas-time')
    stage.classList.remove('flying')
    stage.replaceChildren()
  }
  function show({ scene: next, hits }) {
    release()
    scene = next
    const [cue, title, verb, items] = scenes[scene]
    stage.hidden = false
    view.classList.add('christmas-time')
    stage.dataset.scene = scene
    stage.innerHTML = `<button class="host"></button><div class="gifts">
      <strong aria-live="polite">${title}</strong><div class="presents"></div></div>`
    actor = stage.querySelector('.host')
    actor.setAttribute('aria-label', items.length ? title : verb)
    actor.innerHTML = scene === 6 ? flyingTeam() : picture(hero(scene, hits))
    choices = items.map((name, i) => {
      const b = document.createElement('button')
      b.setAttribute('aria-label', verb + ' ' + name)
      b.innerHTML = picture(piece(scene === 3 && hits & (1 << i) ? 5 : scene, i))
      b.classList.toggle('done', !!(hits & (1 << i)))
      stage.querySelector('.presents').append(b)
      return b
    })
    audio.say([cue], cue === 'santaSnack' ? 'Ho, ho, ho! A snack for Santa!' : title, 'follow')
  }
  function delivery(b, i) {
    const rect = b.getBoundingClientRect()
    const toy = document.createElement('span')
    toy.className = 'delivery'
    toy.innerHTML = picture(scene === 3 ? piece(5, i) : piece(scene, i))
    toy.style.cssText = `left:${rect.left}px;top:${rect.top}px;width:${rect.width}px`
    stage.append(toy)
    return toy
  }
  function send(b, i, carried) {
    const target = actor.getBoundingClientRect()
    const rect = (carried ?? b).getBoundingClientRect()
    const x = target.left + target.width * 0.5
    const y = target.top + target.height * 0.62
    fx.burst(x, y, scene === 1 ? 'music' : scene === 2 || scene === 4 ? 'heart' : 'star', 6)
    if (reduce.matches) {
      carried?.remove()
      return
    }
    const toy = carried ?? delivery(b, i)
    const dx = x - rect.left - rect.width / 2
    const dy = y - rect.top - rect.height / 2
    const flight = toy.animate(
      [
        { transform: 'scale(.9)' },
        { transform: `translate(${dx / 2}px,${dy / 2 - rect.height * 0.52}px) scale(1.1) rotate(-12deg)` },
        { transform: `translate(${dx}px,${dy}px) scale(.22)` },
      ],
      { duration: 450, easing: 'ease-in-out' },
    )
    flight.onfinish = () => toy.remove()
    actor.firstElementChild.animate([{ scale: '1' }, { scale: '1.1 .91', rotate: '-4deg' }, { scale: '1' }], {
      duration: 380,
      delay: 310,
    })
  }
  function play(button, carried) {
    if (delay || state.mode !== 'ride' || !button) return
    const item = button === actor ? 0 : choices.indexOf(button)
    const i = playChristmas(state, scene, item)
    if (i === false) return
    save(state)
    audio.answered()
    if (scene === 6) {
      stage.classList.add('flying')
      stage.querySelector('strong').textContent = 'Merry Christmas!'
      // Let the invitation finish if Ollie launches the sleigh immediately.
      audio.say(['merryChristmas'], 'Merry Christmas, Ollie!', 'follow', 0.58)
      audio.bell()
      audio.jingle()
      fx.burst(view.clientWidth / 2, view.clientHeight * 0.33, 'confetti', 32)
      delay = 3.85
      return
    }
    const hits = (state.christmas >> ((scene % 2) * 3)) & 7
    actor.innerHTML = picture(hero(scene, hits))
    send(choices[i], i, carried)
    choices[i].classList.add('done')
    if (scene === 3) choices[i].innerHTML = picture(piece(5, i))
    if (scene === 2 || scene === 4) audio.munch()
    if (scene === 1) {
      audio.prize(i + 1, true)
      if (!reduce.matches)
        choices[i].firstElementChild.animate(
          [
            { rotate: '0deg' },
            { rotate: '-32deg' },
            { rotate: '27deg' },
            { rotate: '-18deg' },
            { rotate: '0deg' },
          ],
          { duration: 520 },
        )
    } else audio.twinkle(2 + i * 2)
    if (hits === 7) {
      delay = 1.22
      audio.prize(3, true, 0.49)
      audio.prize(4, true, 0.68)
    }
  }
  // Carry food to a mouth or presents to the sleigh. Letting go anywhere
  // delivers it, so even a tiny tap works. Other rows accept sweeps.
  stage.onpointerdown = (e) => {
    const b = e.target.closest('button')
    if (!b || delay || drag) return
    stage.setPointerCapture(e.pointerId)
    if ([2, 4, 5].includes(scene) && choices.includes(b) && !b.classList.contains('done')) {
      drag = { id: e.pointerId, b, toy: delivery(b, choices.indexOf(b)), size: b.offsetWidth }
    } else play(b)
  }
  stage.onpointermove = (e) => {
    if (!stage.hasPointerCapture(e.pointerId) || delay) return
    if (drag) {
      if (drag.id !== e.pointerId) return
      drag.toy.style.left = e.clientX - drag.size / 2 + 'px'
      drag.toy.style.top = e.clientY - drag.size / 2 + 'px'
      return
    }
    const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('button')
    if (choices.includes(b) && !b.classList.contains('done')) play(b)
  }
  stage.onpointerup = (e) => {
    if (drag?.id !== e.pointerId) return
    const { b, toy } = drag
    drag = undefined
    play(b, toy)
  }
  stage.onpointercancel = stage.onlostpointercapture = (e) => {
    if (drag?.id === e.pointerId) release()
  }
  stage.onclick = (e) => {
    if (!e.detail) play(e.target.closest('button'))
  }
  function step(dt) {
    if (state.mode !== 'ride') return false
    if (delay > 0) {
      delay = Math.max(0, delay - dt)
      if (delay) return true
    }
    const next = visit(state)
    if (!next) {
      if (!stage.hidden) clear()
      return false
    }
    if (scene !== next.scene) show(next)
    return true
  }
  return {
    step,
    clear,
    release,
    get active() {
      return !stage.hidden
    },
  }
}
