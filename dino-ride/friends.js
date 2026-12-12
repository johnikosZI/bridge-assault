export const names = ['T. rex', 'Longneck', 'Triceratops']
const colors = ['#73d83c', '#bb91ff', '#ff9226']
const star = 'M35 4L44 24 66 27 50 43 54 65 35 54 16 65 20 43 4 27 26 24Z'
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function face(id) {
  const crest = [
    '<path d="M24 12L28 3 33 10 40 1 44 13" fill="#ff8b1e"/>',
    '<path d="M18 15L9 4Q1 13 18 22M52 15L61 4Q69 13 52 22" fill="#ebbdff"/>',
    '<path d="M16 20L10 6Q23 8 25 18M54 20L60 6Q47 8 45 18" fill="#fff8dc"/>',
  ][id]
  return `<circle cx="35" cy="35" r="31" fill="${colors[id]}" stroke="#fffdf2" stroke-width="5"/>
    ${crest}<ellipse cx="35" cy="46" rx="23" ry="15" fill="#fffbc4"/>
    <path d="M27 50Q35 59 43 50" fill="none" stroke="#57253b" stroke-linecap="round" stroke-width="3"/>
    ${[21, 49].map((x) => `<ellipse cx="${x}" cy="28" rx="6" ry="7.6" fill="#281731"/><circle cx="${x - 2}" cy="25" r="2.4" fill="white"/>`).join('')}
    ${id === 2 ? '<path d="M28 40 L35 24 L42 40" fill="#fffdf2"/>' : '<circle cx="30" cy="42" r="2" fill="#86513f"/><circle cx="40" cy="42" r="2" fill="#86513f"/>'}`
}

function icon(body) {
  return `<svg viewBox="0 0 70 70" aria-hidden="true" stroke-linejoin="round">${body}</svg>`
}
const gold = `<path d="${star}" stroke="#cb6508" stroke-width="5" fill="#ffda13"/>
  <path d="M34 14L28 29 14 31" fill="none" stroke="#fffab2" stroke-linecap="round" stroke-width="4"/>`
const badge = `<g transform="translate(35 35) scale(.58)">${gold}</g>`
const emptyBadge = `<g transform="translate(35 35) scale(.58)"><path d="${star}" stroke="#fff" stroke-width="5" fill="#27547b"/></g>`
const met =
  '<circle cx="8" cy="55" r="12" fill="#14844d" stroke="white" stroke-width="3"/><path d="M2 54L7 59 15 50" fill="none" stroke="white" stroke-linecap="round" stroke-width="4"/>'

// The row is a set of musical call buttons and a record of whom we met.
// Keep the buttons themselves stable across taps and keyboard focus.
export function friendBook(row, awards, game, audio) {
  const { state } = game
  const portraits = names.map((name, id) => {
    const button = document.createElement('button')
    button.onclick = () => game.call(id)
    return button
  })
  function reset() {
    row.replaceChildren(...state.level.stops.map((id) => portraits[id]))
    for (const b of portraits) b.removeAttribute('aria-pressed')
    awards.replaceChildren()
    update()
  }
  function update() {
    row.setAttribute('aria-label', state.hugs + ' friends found, ' + state.hugs + ' stars')
    for (const [index, id] of state.order.entries()) {
      const b = portraits[id]
      const found = index < state.hugs
      b.removeAttribute('aria-description')
      b.setAttribute('aria-label', (found ? 'Play with ' : 'Call ') + names[id])
      b.classList.toggle('next-up', index === state.index && !found)
      b.classList.toggle('beckon', index === state.hugs && state.hugs > state.index)
      b.classList.toggle('chosen', state.queued && index === state.index + 1)
      b.innerHTML = icon(face(id) + (found ? met : '') + (found ? badge : emptyBadge))
    }
  }
  const waveButton = document.getElementById('wave')
  function wave() {
    const id = state.order[state.index + 1]
    const show =
      state.mode === 'ride' &&
      state.phase === 'hello' &&
      !state.queued &&
      id !== undefined &&
      state.age > (game.awaitingChoice() ? 8.8 : 2.65)
    if (show === !waveButton.hidden) return
    waveButton.hidden = !show
    if (!show) return
    waveButton.setAttribute('aria-label', 'Ride on with ' + names[id])
    const hand =
      '<g class="paws"><path d="M52 49Q39 26 48 31L52 35Q51 19 57 26L59 33Q65 20 66 29L65 36Q75 30 70 41L63 50Z" fill="' +
      colors[id] +
      '" stroke="#fff" stroke-linejoin="round" stroke-width="3"/></g>'
    waveButton.innerHTML = icon(face(id) + hand)
    const arrow = document.createElement('span')
    arrow.className = 'ride-on'
    arrow.innerHTML =
      '<svg viewBox="0 0 80 44" aria-hidden="true"><path d="M7 22H68M49 6L68 22L49 38" fill="none" stroke="white" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><path d="M29 7L43 22L29 37" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke="#ecff91" stroke-width="8"/></svg>'
    waveButton.append(arrow)
    waveButton.onclick = () => game.call(id)
  }
  function bounce(id) {
    const b = portraits[id]
    if (!reduced())
      b.firstElementChild.animate([{ scale: 0.84 }, { scale: 1.19 }, { scale: 1 }], { duration: 400 })
  }
  function arrive(id) {
    update()
    bounce(id)
    if (reduced()) return
    const box = portraits[id].getBoundingClientRect()
    const token = document.createElement('span')
    token.className = 'flying-star'
    token.innerHTML = icon(face(id))
    document.getElementById('valley').append(token)
    const flight = token.animate(
      [
        { left: box.x + box.width * 0.5 + 'px', top: box.y + box.height * 0.5 + 'px', scale: 0.8 },
        { left: '77%', top: '22%', scale: 1.32, offset: 0.55 },
        { left: '93%', top: '34%', scale: 0.62, opacity: 0 },
      ],
      { duration: 1050, easing: 'ease-in-out' },
    )
    flight.onfinish = () => token.remove()
  }
  function collect(index, origin) {
    update()
    const id = state.order[index]
    const box = portraits[id].getBoundingClientRect()
    const x = box.x + box.width * 0.78,
      y = box.y + box.height * 0.78
    if (!reduced()) {
      const prize = document.createElement('span')
      prize.className = 'flying-star'
      prize.innerHTML = icon(gold)
      document.getElementById('valley').append(prize)
      const [fromX, fromY] = origin
      const flight = prize.animate(
        [
          { left: fromX + 'px', top: fromY + 'px', scale: 0.7 },
          { left: (fromX + x) / 2 + 'px', top: Math.max(27, (fromY + y) / 2 - 48) + 'px', scale: 1.25 },
          { left: x + 'px', top: y + 'px', scale: 0.4 },
        ],
        { duration: 660, easing: 'ease-in-out', delay: 180 },
      )
      flight.onfinish = () => prize.remove()
    }
    bounce(id)
  }
  function select(id) {
    for (const [i, b] of portraits.entries()) b.setAttribute('aria-pressed', String(i === id))
  }
  function finish() {
    const winners = state.order.slice(0, state.hugs)
    awards.setAttribute('aria-label', winners.length + ' friendship stars')
    awards.innerHTML = winners.map(() => icon(gold)).join('')
    select(game.friend())
    for (const b of portraits) b.classList.remove('beckon')
    for (const [id, b] of portraits.entries()) {
      b.innerHTML = icon(face(id))
      bounce(id)
    }
    for (const [i, prize] of [...awards.children].entries()) {
      audio.prize(i, true, 0.22 + i * 0.22)
      if (reduced()) continue
      const rect = prize.getBoundingClientRect()
      const from = portraits[winners[i]].getBoundingClientRect()
      const dx = from.x + from.width / 2 - rect.x - rect.width / 2
      const dy = from.y + from.height / 2 - rect.y - rect.height / 2
      prize.animate(
        [
          { translate: dx + 'px ' + dy + 'px', rotate: '-50deg', scale: 0.21 },
          { translate: '0 16%', rotate: '10deg', scale: 1.23, offset: 0.75 },
          { translate: '0 0', rotate: '0deg', scale: 1 },
        ],
        { duration: 620, delay: i * 220, fill: 'backwards', easing: 'ease-out' },
      )
    }
  }
  function flight(svg, from, to) {
    if (reduced()) return
    const token = document.createElement('span')
    token.className = 'flying-star'
    token.innerHTML = icon(svg)
    document.getElementById('valley').append(token)
    const [x, y] = from,
      [a, b] = to
    const animation = token.animate(
      [
        { left: x + 'px', top: y + 'px', scale: 0.74 },
        { left: (x + a) * 0.5 + 'px', top: Math.min(y, b) - 24 + 'px', scale: 1.14, offset: 0.56 },
        { left: a + 'px', top: b + 'px', scale: 1 },
        { left: a + 'px', top: b + 'px', scale: 0.45, opacity: 0 },
      ],
      { duration: 810, easing: 'ease-in-out' },
    )
    animation.onfinish = () => token.remove()
  }
  function middle(id) {
    const b = document.getElementById(id).getBoundingClientRect()
    return [b.x + b.width / 2, b.y + b.height / 2]
  }
  function help(id, origin) {
    flight(face(id), origin, middle('puppet'))
  }
  function answer(action, to) {
    flight(
      action === 'bell'
        ? '<g transform="scale(.875)">' + document.querySelector('#bell svg').innerHTML + '</g>'
        : '<path d="M35 61Q-10 31 9 13Q22 2 35 20Q48 2 61 13Q80 31 35 61" fill="#ff4077" stroke="white" stroke-width="5"/>',
      middle(action === 'jump' ? 'hop' : action),
      to,
    )
  }
  return { reset, update, bounce, collect, finish, arrive, select, help, answer, wave }
}
