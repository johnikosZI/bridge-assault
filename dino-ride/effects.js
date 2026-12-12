import { TAU, cos, sin, clamp } from './toys.js'

const colors = ['#ffce00', '#ff5137', '#ff68bb', '#8a56f9', '#02cffa', '#67e728']
function spark(ctx, r) {
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = (i * TAU) / 10,
      l = (i % 2 ? 0.53 : 1) * r
    ctx.lineTo(l * sin(a), -l * cos(a))
  }
  ctx.closePath()
  ctx.lineJoin = 'round'
  ctx.lineWidth = r * 0.2
  ctx.strokeStyle = '#fff9d4'
  ctx.stroke()
  ctx.fill()
}
function bubble(ctx, r) {
  const fill = ctx.createRadialGradient(-0.25 * r, -0.31 * r, r * 0.088, 0, 0, r)
  fill.addColorStop(0, '#ffffff14')
  fill.addColorStop(0.59, '#84faff48')
  fill.addColorStop(0.87, '#7ff0fcca')
  fill.addColorStop(1, '#edbcff')
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, TAU)
  ctx.fill()
  ctx.lineWidth = r * 0.073
  ctx.strokeStyle = '#ffffff'
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.718, 3.732, 4.655)
  ctx.lineWidth = r * 0.141
  ctx.lineCap = 'round'
  ctx.stroke()
}
export function effects(canvas) {
  const ctx = canvas.getContext('2d')
  let unit, width, height
  let parts = []
  function resize(w, h, scale, ratio) {
    width = w
    height = h
    canvas.width = w * ratio
    canvas.height = h * ratio
    unit = scale
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  }
  function clear() {
    parts = []
    ctx.clearRect(0, 0, width, height)
  }
  function burst(x, y, kind = 'star', n = 14) {
    for (let i = 0; i < n; i++) {
      const float = ['bubble', 'music'].includes(kind)
      const fall = kind === 'confetti' || kind === 'candy'
      const angle = (i / n) * TAU
      const speed = 1.4 + Math.random() * 3.1
      const life = float ? 3.8 : fall ? 2.51 : 0.854
      parts.push({
        x,
        y,
        kind,
        life,
        age: float ? -i * 0.147 : 0,
        vx: float ? -1.279 + cos(angle) * 1.13 : cos(angle) * speed * (fall ? 2 : 1),
        vy: float ? -1.26 - 0.547 * Math.random() : sin(angle) * speed - (fall ? 4.727 : 1.387),
        size: (0.085 + Math.random() * 0.084) * (float ? 2.23 : 1),
        color: colors[i % 6],
        angle,
      })
    }
    if (parts.length > 186) parts.splice(0, parts.length - 186)
  }
  function pop(x, y) {
    const hit = parts.find(
      (p) =>
        ['bubble', 'music'].includes(p.kind) &&
        p.age > 0 &&
        Math.hypot(p.x - x, p.y - y) < Math.max(36, p.size * unit * 1.7),
    )
    if (!hit) return false
    parts = parts.filter((p) => p !== hit)
    burst(hit.x, hit.y, 'star', 7)
    return true
  }
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')
  function atmosphere(region, time) {
    const snow = region === 'peaks'
    if (reduceMotion.matches || (!snow && region !== 'pond' && region !== 'cave')) return
    ctx.save()
    for (let i = 0; i < (snow ? 52 : 23); i++) {
      const t = i * 5.1 + time
      const x = ((i * 0.618) % 1) * width + sin(t) * unit * 0.24
      const y = snow
        ? ((i * 0.29 + time * (0.071 + (i % 4) * 0.014)) % 1) * height
        : (0.08 + ((i * 0.41) % 0.53)) * height + cos(t) * unit * 0.12
      const r = (0.018 + (i % 5) * 0.008) * unit
      ctx.globalAlpha = snow ? 0.84 : 0.48 + sin(t * 2.27) * 0.45
      ctx.fillStyle = region === 'pond' ? '#fffb65' : '#ffffff'
      if (region === 'cave') {
        ctx.fillRect(x - r * 0.27, y - r * 2.4, r * 0.54, r * 4.8)
        ctx.fillRect(x - r * 1.6, y - r * 0.27, r * 3.2, r * 0.54)
      } else {
        ctx.beginPath()
        ctx.arc(x, y, r, 0, TAU)
        ctx.fill()
        if (!snow) {
          ctx.globalAlpha *= 0.18
          ctx.beginPath()
          ctx.arc(x, y, r * 3.6, 0, TAU)
          ctx.fill()
        }
      }
    }
    ctx.restore()
  }
  function paint(dt, region, time, trail) {
    ctx.clearRect(0, 0, width, height)
    atmosphere(region, time)
    trail?.paint(ctx, dt, unit)
    for (let p of parts) {
      p.age += dt
      if (p.age < 0) continue
      const k = p.age / p.life
      const fly = p.kind === 'bubble' || p.kind === 'music'
      if (!fly) p.vy += dt * (p.kind === 'confetti' || p.kind === 'candy' ? 9.14 : 5.17)
      p.x += dt * unit * (p.vx + (fly ? sin(p.age * 4 + p.angle) * 0.562 : 0))
      p.y += dt * unit * p.vy
      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.globalAlpha = clamp((1 - k) * 5)
      ctx.fillStyle = p.color
      const r = p.size * unit * clamp(p.age * 11)
      if (p.kind === 'bubble') bubble(ctx, r)
      else if (p.kind === 'heart') {
        ctx.scale(r * 1.4, r * 1.4)
        ctx.beginPath()
        ctx.moveTo(0, 1)
        ctx.bezierCurveTo(-2, -0.42, -0.67, -1.61, 0, -0.72)
        ctx.bezierCurveTo(0.67, -1.61, 2, -0.42, 0, 1)
        ctx.fillStyle = '#ff3371'
        ctx.fill()
        ctx.lineWidth = 0.14
        ctx.strokeStyle = '#fff6ee'
        ctx.stroke()
      } else if (p.kind === 'music') {
        ctx.rotate(cos(p.age * 3) * 0.25)
        ctx.font = 'bold ' + Math.max(1, r * 2.6) + 'px sans-serif'
        ctx.strokeStyle = '#ffffef'
        ctx.lineWidth = 0.242 * r
        ctx.lineJoin = 'round'
        ctx.strokeText('♪', -r, r)
        ctx.fillText('♪', -r, r)
      } else if (p.kind === 'candy') {
        ctx.rotate(k * 11 + p.angle)
        ctx.beginPath()
        ctx.moveTo(-r * 2, -r)
        ctx.lineTo(2 * r, r)
        ctx.lineTo(2 * r, -r)
        ctx.lineTo(-2 * r, r)
        ctx.fill()
        ctx.beginPath()
        ctx.arc(0, 0, r, 0, TAU)
        ctx.fill()
        ctx.strokeStyle = '#fffbec'
        ctx.lineWidth = r * 0.23
        ctx.stroke()
      } else if (p.kind === 'confetti') {
        ctx.rotate(k * 12 + p.angle)
        ctx.fillRect(-r * 0.61, -r * 0.941, r * 1.22 * cos(k * 12), r * 1.881)
      } else {
        ctx.rotate(p.angle + k * 3.291)
        spark(ctx, r)
      }
      ctx.restore()
    }
    parts = parts.filter((p) => p.age < p.life)
  }
  return { resize, burst, clear, pop, paint }
}

export function stickers(element, { level, hugs, stars }, animate = false) {
  element.setAttribute('aria-label', hugs + ' friends found, ' + stars.filter(Boolean).length + ' stars')
  element.innerHTML = level.stops
    .map((id, i) => {
      const color = ['#66ce3d', '#b889ff', '#ff8b28'][id]
      const found = i < hugs
      return (
        '<svg role="img" aria-label="' +
        (found ? ['T. rex', 'Longneck', 'Triceratops'][id] : 'Dinosaur egg') +
        '" class="' +
        (animate && hugs === i + 1 ? 'got' : '') +
        '" viewBox="0 0 70 70">' +
        (found
          ? '<circle cx="35" cy="35" r="31" fill="' +
            color +
            '" stroke="#fffbea" stroke-width="5"/>' +
            '<ellipse cx="35" cy="47" rx="22" ry="15" fill="#ffffcd"/><path d="M28 51 Q35 57 42 51" stroke="#482546" stroke-width="3" fill="none" stroke-linecap="round"/>' +
            [20, 50]
              .map(
                (x) =>
                  '<ellipse cx="' +
                  x +
                  '" cy="29" rx="5.5" ry="7" fill="#29193c"/><circle cx="' +
                  (x - 2) +
                  '" cy="26" r="2" fill="white"/>',
              )
              .join('') +
            (id === 2
              ? '<path d="M29 38 L35 22 L41 38" fill="#fffbea"/>'
              : '<circle cx="30" cy="42" r="2.4" fill="#86513f"/><circle cx="40" cy="42" r="2.4" fill="#86513f"/>')
          : '<path d="M35 5 C53 5 73 64 35 64 C-3 64 17 5 35 5" fill="#fff8db" stroke="#fff" stroke-width="4"/><g fill="' +
            color +
            '"><circle cx="33" cy="22" r="6"/><circle cx="24" cy="43" r="6"/><circle cx="45" cy="39" r="5"/><circle cx="38" cy="54" r="4"/></g>') +
        (stars[i]
          ? '<path d="M57 39L62 49 73 51 65 59 67 70 57 65 47 70 49 59 41 51 52 49Z" fill="#ffe725" stroke="#b15a11" stroke-width="3" stroke-linejoin="round"/>'
          : '') +
        '</svg>'
      )
    })
    .join('')
}
