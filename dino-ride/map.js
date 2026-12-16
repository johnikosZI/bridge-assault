import { picture, santa } from './christmas-art.js'
import { levels } from './levels.js'
import { valley } from './valley.js'
import { souvenir } from './playmates.js'

const $ = (id) => document.getElementById(id)

export function rideMap(game, book, album) {
  const picker = $('rides')
  const grid = $('destinations')
  const next = () => levels[levels.indexOf(game.state.level) + 1]

  // Render postcards only when the map is opened. Reuse one small set of layers.
  function postcards() {
    const preview = document.createElement('canvas')
    const scenery = valley(preview)
    for (const [index, level] of levels.entries()) {
      const tile = document.createElement('button')
      tile.type = 'button'
      tile.innerHTML = `<canvas width="320" height="164"></canvas>
        <b>${index + 1}</b><span class="rating"></span><span class="collection"></span><strong>${level.name}</strong>`
      scenery.resize(320, 164, 21, 0.86, level.id)
      scenery.paint(0)
      tile.querySelector('canvas').getContext('2d').drawImage(preview, 0, 0)
      if (level.id === 'peaks')
        tile.insertAdjacentHTML('beforeend', `<span class="santa">${picture(santa())}</span>`)
      tile.onclick = () => {
        picker.close()
        game.home(level, book.resume(level))
      }
      grid.append(tile)
    }
  }

  function open() {
    if (!grid.children.length) postcards()
    for (const [i, level] of levels.entries()) {
      const tile = grid.children[i]
      const score = book.scores.get(level.id)
      const finished = score !== undefined
      tile.setAttribute('aria-pressed', String(level === game.state.level))
      tile.setAttribute(
        'aria-label',
        `Ride ${i + 1}, ${level.name}` + (finished ? `, finished with ${score} of 3 stars` : ''),
      )
      tile.querySelector('.rating').textContent = finished ? '✓ ' + '★'.repeat(score) : ''
      const collected = album.stamps(level)
      tile.querySelector('.collection').innerHTML = collected
        .map(({ found, svg }) => `<i class="${found ? 'found' : ''}">${svg}</i>`)
        .join('')
      const paused = book.resume(level)
      tile.setAttribute(
        'aria-description',
        (paused ? 'Continue this ride. ' : '') +
          collected.filter((item) => item.found).length +
          ' of 3 stickers',
      )
      tile.classList.toggle('continue', Boolean(paused))
      if (finished) tile.querySelector('b').innerHTML = souvenir(level.id)
    }
    picker.showModal()
    grid.querySelector('[aria-pressed=true]').focus()
  }
  $('map').onclick = open
  $('close-rides').onclick = () => picker.close()
  $('next').onclick = () => (next() ? game.play(next(), book.resume(next())) : open())

  function finish() {
    const canvas = $('postcard')
    const destination = next()
    canvas.hidden = !destination
    if (!destination) return
    const preview = valley(canvas)
    preview.resize(320, 164, 21, 0.86, destination.id)
    preview.paint(0)
  }
  function label() {
    const level = game.state.level
    const title = `${levels.indexOf(level) + 1}. ${level.name}`
    $('destination').textContent = title
    $('map').setAttribute('aria-label', 'Pick a ride. Current ride ' + title)
    $('next-name').textContent = next()?.name ?? 'Pick a ride'
    $('next').setAttribute('aria-label', next() ? 'Next ride, ' + next().name : 'Pick a ride')
    $('actors').setAttribute('aria-label', 'Oliver’s bike ride with Dad in ' + level.name)
  }
  label()
  return { label, finish }
}
