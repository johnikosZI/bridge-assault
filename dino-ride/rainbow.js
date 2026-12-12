// Fade the stroke from the tail so a small scribble leaves the road clear again.
const colors = ['#ff3479', '#ff9627', '#ffea35', '#5ae850', '#15dfef', '#8663ff']
const limit = 96
export function rainbow(canvas, game, audio, fx) {
  const path = []
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  let pointer,
    lastNote = -Infinity,
    pitch
  function clear() {
    pointer = undefined
    path.length = 0
  }
  function start(e) {
    if (game.state.mode !== 'ride' || !e.isPrimary) return
    pointer = e.pointerId
    canvas.setPointerCapture(pointer)
    path.push({ x: e.clientX, y: e.clientY, age: 0, first: true })
  }
  function move(e) {
    if (e.pointerId !== pointer || !e.buttons || game.state.mode !== 'ride') return
    const x = e.clientX,
      y = e.clientY
    const prior = path.at(-1)
    if (prior && Math.hypot(x - prior.x, y - prior.y) < 5) return
    path.push({ x, y, age: 0 })
    if (path.length > limit) path.shift()
    if (fx.pop(x, y)) audio.pop()
    const key = Math.min(7, Math.max(0, Math.floor(8 * (1 - y / innerHeight))))
    if (e.timeStamp - lastNote > (key === pitch ? 342 : 117)) {
      pitch = key
      lastNote = e.timeStamp
      audio.twinkle(key)
      if (!reduce.matches) fx.burst(x, y, 'star', 2)
    }
  }
  canvas.addEventListener('pointerdown', start)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('lostpointercapture', (e) => {
    if (pointer === e.pointerId) pointer = undefined
  })
  function paint(ctx, dt, unit) {
    if (!path.length) return
    const life = reduce.matches ? 0.26 : 0.96
    for (const point of path) point.age += dt
    while (path.length && path[0].age > life) path.shift()
    ctx.save()
    ctx.lineCap = 'round'
    // Build each stripe from the normal to the moving finger.
    for (let i = 1; i < path.length; i++) {
      const p = path[i],
        prev = path[i - 1]
      if (p.first) continue
      const dx = p.x - prev.x,
        dy = p.y - prev.y
      const step = (unit * 0.067 * (1 - p.age / life)) / Math.hypot(dx, dy)
      p.nx = -dy * step
      p.ny = dx * step
      ctx.globalAlpha = Math.min(0.91, (1 - p.age / life) * 2)
      ctx.lineWidth = Math.max(1, unit * 0.084 * (1 - p.age / life))
      for (let c = 0; c < colors.length; c++) {
        const k = c - 2.5
        ctx.strokeStyle = colors[c]
        ctx.beginPath()
        ctx.moveTo(prev.x + (prev.nx ?? p.nx) * k, prev.y + (prev.ny ?? p.ny) * k)
        ctx.lineTo(p.x + p.nx * k, p.y + p.ny * k)
        ctx.stroke()
      }
    }
    ctx.restore()
  }
  return { paint, clear }
}
