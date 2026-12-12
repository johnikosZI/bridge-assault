import { face, names } from './friends.js'
import { levels, challenge } from './levels.js'
import { drawings } from './pictures.js'
import { project } from './projects.js'
import { valley } from './valley.js'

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
export function scrapbook(state, audio) {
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
    const sticker = document.createElement('span')
    sticker.className = 'flying-star decal'
    sticker.innerHTML = picture(id)
    const [x, y] = origin
    sticker.style.left = x + 'px'
    sticker.style.top = y + 'px'
    $('valley').append(sticker)
    const motion = matchMedia('(prefers-reduced-motion:reduce)').matches
    const flight = sticker.animate(
      motion
        ? [{ opacity: 1 }, { opacity: 0 }]
        : [
            { scale: 0.5, rotate: '-25deg' },
            { scale: 1.55, rotate: '11deg', offset: 0.32 },
            { scale: 1.25, rotate: '-7deg', offset: 0.74 },
            { scale: 0.5, opacity: 0, translate: '0 -55%' },
          ],
      { duration: 1150, easing: 'ease-out' },
    )
    flight.onfinish = () => sticker.remove()
  }
  function place(el, position) {
    const [x, y] = position
    el.style.left = clamp(x, el.offsetWidth / (2 * board.clientWidth)) * 100 + '%'
    el.style.top = clamp(y, el.offsetHeight / (2 * board.clientHeight)) * 100 + '%'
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
  new ResizeObserver(() => {
    if (dialog.open) for (const el of board.children) place(el, pages[current].get(Number(el.dataset.id)))
  }).observe(board)
  function render() {
    board.replaceChildren()
    tray.replaceChildren()
    const page = pages[current]
    const level = levels[current]
    $('album-count').textContent = unlocked.size - 3 + ' / ' + levels.length * 3
    board.setAttribute('aria-label', level.name)
    landscape ??= valley($('picture').querySelector('canvas'))
    landscape.resize(960, 620, 84, 0.73, level.id)
    landscape.paint(0)
    for (const [id, pos] of page) stick(id, pos)
    const order = [...unlocked].reverse()
    for (const id of order) {
      const b = document.createElement('button')
      b.innerHTML = picture(id)
      b.setAttribute('aria-label', label(id))
      b.setAttribute('aria-pressed', String(page.has(id)))
      b.onclick = () => {
        audio.unlock()
        if (page.has(id)) {
          page.delete(id)
          board.querySelector('[data-id="' + id + '"]').remove()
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
  }
  function turn(step) {
    current = (current + step + levels.length) % levels.length
    render()
    audio.pop()
  }
  $('prior-page').onclick = () => turn(-1)
  $('turn-page').onclick = () => turn(1)
  $('close-book').onclick = () => dialog.close()
  $('prize-book').onclick = $('open-book').onclick = () => {
    current = levels.indexOf(state.level)
    dialog.showModal()
    render()
    audio.unlock()
    audio.twinkle(5)
  }
  return { earn }
}
