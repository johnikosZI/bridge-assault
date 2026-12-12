import { face, names } from './friends.js'
import { levels, challenge } from './levels.js'
import { drawings } from './pictures.js'
import { project } from './projects.js'
import { valley } from './valley.js'
import { playground, games } from './playground.js'

const storage = 'dino-ride:album:v1'
const $ = (id) => document.getElementById(id)
const clamp = (n, margin) => Math.max(margin, Math.min(1 - margin, n))
// Each destination has two little finds and its finished toy. The three
// dinosaurs are always available, even on a device with no saved progress.
function picture(id) {
  if (id < 3) return '<svg viewBox="0 0 70 70">' + face(id) + '</svg>'
  const level = levels[Math.floor(id / 3) - 1]
  const stop = id % 3
  if (stop === 2) return project(level.id, 3)
  const { kind } = challenge(level, stop)
  return '<svg viewBox="-4 -4 108 108" stroke-linejoin="round">' + drawings[kind](stop, 3, stop) + '</svg>'
}
function label(id) {
  if (id < 3) return names[id]
  const level = levels[Math.floor(id / 3) - 1]
  return level.name + ' sticker ' + (1 + (id % 3))
}
export function scrapbook(state, audio, simple) {
  const dialog = $('scrapbook'),
    board = $('stick-ons'),
    tray = $('decal-tray')
  const unlocked = new Set([0, 1, 2])
  const pages = levels.map(() => new Map())
  let current = 0,
    landscape
  try {
    const data = JSON.parse(localStorage.getItem(storage))
    if (Array.isArray(data?.found)) {
      for (const id of data.found) {
        if (Number.isInteger(id) && id >= 3 && id < levels.length * 3 + 3) unlocked.add(id)
      }
    }
    pages.forEach((page, i) => {
      for (const id of unlocked) {
        const pos = data?.pages?.[i]?.[id]
        if (Array.isArray(pos) && pos.length === 2 && pos.every(Number.isFinite)) page.set(id, pos)
      }
    })
  } catch {}
  function save() {
    try {
      localStorage.setItem(
        storage,
        JSON.stringify({ found: [...unlocked], pages: pages.map((page) => Object.fromEntries(page)) }),
      )
    } catch {}
  }
  $('prize-book').dataset.count = unlocked.size - 3
  const reduced = matchMedia('(prefers-reduced-motion:reduce)')
  const delivery = $('delivery')
  $('see-stickers').innerHTML = $('prize-book').innerHTML
  // Show the matching space just while the sticker travels, then tuck it
  // away. There's no extra control to interpret during the ride.
  function destination(svg, earned) {
    for (const animation of delivery.getAnimations()) animation.cancel()
    delivery.innerHTML = '<span class="pocket">' + svg + '</span>' + $('prize-book').innerHTML
    const pocket = delivery.firstElementChild
    delivery.classList.toggle('earned', earned)
    delivery.animate(
      [{ opacity: 0 }, { opacity: 1, offset: 0.13 }, { opacity: 1, offset: 0.83 }, { opacity: 0 }],
      { duration: 1700 },
    )
    if (earned && !reduced.matches)
      pocket.animate([{ scale: 1 }, { scale: 1.13 }, { scale: 1 }], { delay: 815, duration: 330 })
    return pocket
  }
  const slots = $('slots')
  const stage = playground(audio, won, (slot) =>
    stamps(state.level)[slot].found ? [] : state.unfinished[slot],
  )
  function stamps(level) {
    const start = (1 + levels.indexOf(level)) * 3
    return [start, start + 1, start + 2].map((id) => ({ id, found: unlocked.has(id), svg: picture(id) }))
  }
  function prizes(row, active) {
    const list = stamps(state.level)
    for (const [stop, { id, svg, found }] of list.entries()) {
      const b = row.children[stop] ?? document.createElement('button')
      b.innerHTML = svg
      b.classList.toggle('found', found)
      if (!found && state.unfinished[stop].length) {
        const marks = document.createElement('span')
        marks.className = 'partial'
        marks.textContent =
          '●'.repeat(state.unfinished[stop].length) + '○'.repeat(3 - state.unfinished[stop].length)
        b.append(marks)
      }
      b.setAttribute(
        'aria-label',
        games[state.level.id][stop][1] + (found ? ', play again' : ', play for ' + label(id)),
      )
      b.setAttribute('aria-haspopup', 'dialog')
      if (active !== undefined) b.setAttribute('aria-pressed', String(active === stop))
      b.onclick = () => openGame(stop)
      if (!b.parentElement) row.append(b)
    }
  }
  function openGame(stop) {
    guide = null
    audio.quiet()
    prizes($('mini-prizes'), stop)
    stage.open(state.level, stop)
  }
  function won(stop, origin) {
    earn(state.level, stop, origin)
    prizes($('mini-prizes'), stop)
    const list = stamps(state.level)
    const next = [1, 2].map((n) => (n + stop) % 3).find((j) => !list[j].found)
    offer()
    if (next === undefined && !reduced.matches) {
      for (const [i, b] of [...$('mini-prizes').children].entries()) {
        send(b.innerHTML, middle(b), $('see-stickers'), $('playground'), 220 + i * 180)
      }
    }
    return next
  }
  const present = $('present')
  function offer() {
    const list = stamps(state.level)
    $('prize-book').setAttribute(
      'aria-description',
      list.filter((item) => item.found).length + ' of 3 stickers in ' + state.level.name,
    )
    for (const [i, item] of list.entries()) {
      const friend = $('stickers').children[state.level.stops.indexOf(state.order[i])]
      const badge = slots.children[i] ?? document.createElement('button')
      badge.className = item.found ? 'stamp filled' : 'stamp'
      badge.innerHTML = item.svg
      badge.setAttribute(
        'aria-label',
        games[state.level.id][i][1] + (item.found ? ', play again' : ', play for a sticker'),
      )
      badge.setAttribute('aria-haspopup', 'dialog')
      badge.onclick = () => openGame(i)
      friend.setAttribute(
        'aria-description',
        games[state.level.id][i][1] + (item.found ? ' sticker earned' : ' sticker to find'),
      )
      if (!badge.parentElement) slots.append(badge)
    }
    // Prefer the activity the player actually started.
    const next = list.findIndex(({ found }, i) => !found && state.unfinished[i].length)
    const slot = next === -1 ? list.findIndex((item) => !item.found) : next
    const complete = slot === -1
    present.hidden = false
    present.classList.toggle('complete', complete)
    const stop = complete ? 2 : slot
    const friend = state.order[stop]
    const activity = games[state.level.id][stop][1]
    present.onclick = () => openGame(stop)
    if (simple()) {
      present.setAttribute('aria-label', 'Sticker games. Play ' + activity)
      present.innerHTML = $('prize-book').innerHTML
      return false
    }
    present.setAttribute(
      'aria-label',
      complete ? 'Play again. ' + activity : names[friend] + ' offers a sticker. Play ' + activity,
    )
    const hits = complete ? 0 : state.unfinished[stop].length
    const dots = hits ? '<span class="partial">' + '●'.repeat(hits) + '○'.repeat(3 - hits) + '</span>' : ''
    present.innerHTML =
      (complete ? '' : '<span class="giver"><svg viewBox="0 0 70 70">' + face(friend) + '</svg></span>') +
      '<span class="gift">' +
      list[stop].svg +
      '</span>' +
      dots +
      '<span class="go"><svg viewBox="0 0 50 50"><path fill="white" d="M14 7Q14 3 19 6L42 21Q48 25 42 29L19 44Q14 47 14 41Z"/></svg></span>'
    if (!complete && !reduced.matches && !$('playground').open) {
      slots.children[stop].firstElementChild.animate([{ scale: 1 }, { scale: 1.1 }, { scale: 1 }], {
        duration: 530,
        delay: 1170,
      })
    }
    return !complete
  }
  let guide, guideAge
  function suggest(dt) {
    if (!guide || reduced.matches || document.querySelector('dialog[open]')) return
    guideAge += dt

    if (guideAge > 1.65 && guideAge < 5.6) return middle(present)
    if (guideAge >= 5.6) guide = false
  }
  function finish() {
    const missing = offer()
    if (simple()) return false
    guide = missing && !reduced.matches
    guideAge = 0
    // Give the three friendship stars the stage, then reveal just one game.
    if (!reduced.matches) {
      for (const [i, badge] of [...slots.children].entries()) {
        if (!state.made[i]) continue
        const portrait = $('stickers').children[state.level.stops.indexOf(state.order[i])]
        send(badge.innerHTML, middle(portrait), badge, $('valley'), 800 + i * 140)
        badge.firstElementChild.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 180,
          delay: 1600 + i * 140,
          fill: 'backwards',
        })
      }
      for (const child of present.children)
        child.animate(
          [
            { opacity: 0, scale: 0.6 },
            { opacity: 1, scale: 1.1, offset: 0.68 },
            { opacity: 1, scale: 1 },
          ],
          { duration: 490, delay: 970, fill: 'backwards' },
        )
      if (missing)
        present
          .querySelector('.gift')
          .animate([{ rotate: '0deg' }, { rotate: '-9deg' }, { rotate: '8deg' }, { rotate: '0deg' }], {
            duration: 970,
            iterations: 2,
            delay: 1560,
          })
    }
    return missing
  }
  function middle(el) {
    const box = el.getBoundingClientRect()
    return [box.left + box.width / 2, box.top + box.height / 2]
  }
  function demonstrate() {
    if (reduced.matches) return
    const item = stamps(state.level)[state.index]
    if (item.found) return
    const target = $('activity').querySelector('button:enabled')
    if (!target) return
    destination(item.svg, false)
  }
  function earn(level, stop, origin) {
    const i = levels.indexOf(level)
    const id = (i + 1) * 3 + stop
    if (!unlocked.has(id)) {
      unlocked.add(id)
      $('prize-book').dataset.count = unlocked.size - 3
      pages[i].set(
        id,
        [
          [0.23, 0.39],
          [0.76, 0.32],
          [0.5, 0.65],
        ][stop],
      )
      save()
    }
    const bonus = $('playground').open
    if (simple() && !bonus) return

    if (bonus && stamps(level).every((s) => s.found)) return
    send(
      picture(id),
      origin,
      bonus ? $('mini-prizes').children[stop] : destination(picture(id), true),
      bonus ? $('playground') : $('valley'),
    )
  }
  function send(svg, origin, destination, container, delay = 0) {
    const sticker = document.createElement('span')
    sticker.className = 'flying-star decal'
    if (container === dialog) sticker.setAttribute('aria-hidden', 'true')
    sticker.innerHTML = svg
    const [x, y] = origin
    const [a, b] = middle(destination)
    const rect = container.getBoundingClientRect()
    sticker.style.left = x - rect.left - container.clientLeft + 'px'
    sticker.style.top = y - rect.top - container.clientTop + 'px'
    container.append(sticker)
    const flight = sticker.animate(
      reduced.matches
        ? [{ opacity: 1 }, { opacity: 0 }]
        : [
            { scale: 0.5, rotate: '-25deg', opacity: 0 },
            { opacity: 1, offset: 0.09 },
            { scale: 1.36, rotate: '11deg', offset: 0.34, translate: '-50% calc(-50% - 12px)' },
            {
              scale: 0.97,
              rotate: '-7deg',
              offset: 0.67,
              translate: `calc(-50% + ${(a - x) * 0.52}px) calc(-50% + ${(b - y) * 0.52 - 30}px)`,
            },
            { scale: 0.48, opacity: 0.4, translate: `calc(-50% + ${a - x}px) calc(-50% + ${b - y}px)` },
          ],
      { duration: 960, delay, fill: 'backwards', easing: 'ease-in-out' },
    )
    flight.onfinish = () => sticker.remove()
  }
  function place(el, position) {
    const [x, y] = position
    const r = el.offsetWidth / 2
    const px = clamp(x, r / board.clientWidth) * board.clientWidth
    const py = clamp(y, r / board.clientHeight) * board.clientHeight
    const arrow = $('prior-page')
    const corner = Math.min(px, board.clientWidth - px) < arrow.offsetLeft + arrow.offsetWidth + r
    const top = corner ? arrow.offsetTop + arrow.offsetHeight + r + 3 : r
    el.style.left = (px / board.clientWidth) * 100 + '%'
    el.style.top = (Math.min(board.clientHeight - r, Math.max(top, py)) / board.clientHeight) * 100 + '%'
  }
  function stick(id, pos) {
    const button = document.createElement('button')
    button.innerHTML = picture(id)
    button.setAttribute('aria-label', 'Move ' + label(id))
    button.dataset.id = id
    board.append(button)
    place(button, pos)
    let pointer
    function move(e) {
      const b = board.getBoundingClientRect()
      const location = [(e.clientX - b.x) / b.width, (e.clientY - b.y) / b.height]
      pages[current].set(id, location)
      place(button, location)
    }
    button.onpointerdown = (e) => {
      pointer = e.pointerId
      button.setPointerCapture(pointer)
      for (const sibling of board.children) sibling.style.zIndex = 0
      button.style.zIndex = 1
      move(e)
      audio.unlock()
      audio.chirp([392, 494, 587][id % 3])
    }
    button.onpointermove = (e) => {
      if (e.pointerId === pointer) move(e)
    }
    button.onlostpointercapture =
      button.onpointerup =
      button.onpointercancel =
        (e) => {
          if (e.pointerId === pointer) {
            pointer = undefined
            save()
          }
        }
    button.onkeydown = (e) => {
      const delta = {
        ArrowUp: [0, -0.06],
        ArrowDown: [0, 0.06],
        ArrowLeft: [-0.06, 0],
        ArrowRight: [0.06, 0],
      }[e.key]
      if (!delta) return
      e.preventDefault()
      const [x, y] = pages[current].get(id)
      const next = [clamp(x + delta[0], 0.1), clamp(y + delta[1], 0.1)]
      pages[current].set(id, next)
      place(button, next)
      save()
    }
  }
  const back = $('prior-stickers'),
    more = $('more-stickers')
  function fit() {
    if (!dialog.open) return
    const last = tray.lastElementChild,
      first = tray.firstElementChild
    if (last) {
      const content =
        last.offsetLeft +
        last.offsetWidth -
        first.offsetLeft +
        2 * parseFloat(getComputedStyle(tray).paddingLeft)
      back.hidden = more.hidden = content <= tray.parentElement.clientWidth
    }
    for (const el of board.children) place(el, pages[current].get(Number(el.dataset.id)))
  }
  new ResizeObserver(fit).observe(board)
  function browse(direction) {
    const max = tray.scrollWidth - tray.clientWidth
    const distance = tray.children[1].offsetLeft - tray.children[0].offsetLeft
    const jump = distance * Math.max(1, Math.floor(tray.clientWidth / distance) - 1)
    const edge = direction > 0 ? tray.scrollLeft >= max - 2 : tray.scrollLeft <= 2
    tray.scrollLeft = edge ? (direction > 0 ? 0 : max) : tray.scrollLeft + jump * direction
    audio.chirp(direction > 0 ? 523 : 392)
  }
  back.onclick = () => browse(-1)
  more.onclick = () => browse(1)
  function render() {
    board.replaceChildren()
    tray.replaceChildren()
    const page = pages[current]
    const level = levels[current]
    $('album-count').textContent = unlocked.size === 3 ? '' : unlocked.size - 3 + ' / ' + levels.length * 3
    board.setAttribute('aria-label', level.name)
    landscape ??= valley($('picture').querySelector('canvas'))
    landscape.resize(960, 620, 84, 0.73, level.id)
    landscape.paint(0)
    for (const [id, pos] of page) stick(id, pos)
    const order = [...unlocked].reverse()
    for (const id of order) {
      const b = document.createElement('button')
      b.innerHTML = picture(id)
      if (id < 3) b.className = 'friend-sticker'
      b.setAttribute('aria-label', label(id))
      b.setAttribute('aria-pressed', String(page.has(id)))
      b.onclick = () => {
        audio.unlock()
        if (page.has(id)) {
          const sticker = board.querySelector('[data-id="' + id + '"]')
          if (!reduced.matches) {
            send(b.innerHTML, middle(sticker), b, dialog)
            b.animate([{ scale: 1 }, { scale: 1.14 }, { scale: 1 }], { duration: 430, delay: 800 })
          }
          page.delete(id)
          sticker.remove()
          audio.pop()
        } else {
          const p = [0.21 + ((page.size * 7) % 16) / 26, 0.27 + ((page.size * 3) % 7) / 13]
          page.set(id, p)
          stick(id, p)
          audio.twinkle(id % 8)
        }
        b.setAttribute('aria-pressed', String(page.has(id)))
        save()
      }
      tray.append(b)
    }
    tray.scrollLeft = 0
    fit()
  }
  function turn(step) {
    current = (current + step + levels.length) % levels.length
    render()
    audio.pop()
  }
  $('prior-page').onclick = () => turn(-1)
  $('turn-page').onclick = () => turn(1)
  $('close-book').onclick = () => dialog.close()
  $('see-stickers').onclick =
    $('prize-book').onclick =
    $('open-book').onclick =
      () => {
        current = levels.indexOf(state.level)
        dialog.showModal()
        render()
        audio.unlock()
        audio.twinkle(5)
      }
  return { earn, stamps, finish, suggest, demonstrate }
}
