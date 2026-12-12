// Paint the scenery in seamless layers. Only the relative scroll changes while riding.
import { sin, cos, PI, TAU } from './toys.js'
import { landscape } from './landscape.js'

export function valley(canvas) {
  const ctx = canvas.getContext('2d', { alpha: false })
  let layers = [],
    w,
    h,
    u,
    c,
    base,
    seed,
    px
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  function gradient(x, y, X, Y, ...colors) {
    const grad = c.createLinearGradient(x, y, X, Y)
    colors.forEach((v, i) => grad.addColorStop(i / (colors.length - 1), v))
    return grad
  }
  function ellipse(x, y, a, b, color, r = 0) {
    c.beginPath()
    c.ellipse(x, y, a, b, r, 0, TAU)
    c.fillStyle = color
    c.fill()
  }
  function path(d, f) {
    c.fillStyle = f
    c.fill(new Path2D(d))
  }
  function local(x, y, k, paint) {
    c.save()
    c.translate(x, y)
    c.scale(k, k)
    paint()
    c.restore()
  }
  function layer(speed, paint) {
    let surface = document.createElement('canvas')
    surface.width = w
    surface.height = h
    c = surface.getContext('2d')
    c.setTransform(u, 0, 0, u, 0, 0)
    // Draw the opaque ground first, then wrap overhanging plants at each edge.
    const startSeed = seed
    paint(w / u, h / u, c)
    if (speed) {
      for (let offset of [-w / u, w / u]) {
        seed = startSeed
        c.save()
        c.translate(offset, 0)
        paint(w / u, h / u, c)
        c.restore()
      }
    }
    layers.push({ surface, speed })
  }
  function cloud(x, y, k) {
    local(x, y, k, () => {
      ellipse(-0.3, 0.08, 1.58, 0.21, '#fffcec')
      for (let [a, b, r] of [
        [-1.03, -0.174, 0.64],
        [-0.375, -0.549, 1],
        [0.388, -0.211, 0.67],
        [1.025, -0.081, 0.395],
      ]) {
        ellipse(a, b, r * 0.754, r * 0.742, gradient(0, b - r, 0, b + r, '#ffffff', '#fffcdf'))
      }
      ellipse(1.967, 0.18, 0.29, 0.086, '#fffce6')
    })
  }
  function leaf(x, y, a, len, dark, lite, fat = 0.23) {
    local(x, y, len, () => {
      c.rotate(a)
      let f = gradient(0, -fat, 0.1, fat, lite, dark)
      c.scale(1, fat)
      path('M0 0 Q.39 -2 1 0 Q.377 1.59 0 0', f)
      path('M.058 0 Q.67 -.322 .941 0 Q.47 .5 .058 0', lite + '87')
    })
  }
  function shrub(x, y, k, light, dark) {
    for (let i = 0; i < 7; i++) {
      leaf(x, y, -2.941 + i * 0.453, k * (0.74 + rand() * 0.39), dark, light, 0.27)
    }
  }
  function palm(x, y, k, tilt) {
    local(x, y, k, () => {
      c.rotate(tilt)
      path(
        'M-.195 .119 Q.007 -1.21 -.056 -2.112 L.131 -2.112 Q.08 -.869 .258 .081Z',
        gradient(-0.17, 0, 0.212, 0, '#915439', '#cb7643', '#794335'),
      )
      for (let i = 0; i < 8; i++) {
        const t = i * 0.231 + 0.146
        ellipse(0.024, -t, 0.185 - i * 0.012, 0.054, '#995335', -0.116)
      }
      for (const s of [-1, 1]) {
        c.save()
        c.translate(0, -2.063)
        c.scale(s, 1)
        for (let i = 0; i < 3; i++) {
          c.save()
          c.rotate(-0.825 + 0.643 * i)
          c.scale(i === 1 ? 1 : 0.826, 1)
          path(
            'M0 0 C.327 -.687 1.303 -.627 1.592 .53 Q1.394 .299 1.2 .238 L1.172 .033 L1.11 .185 Q.895 .154 .79 .141 L.727 -.113 L.678 .121 Q.33 .042 0 0',
            gradient(
              0.341,
              -0.573,
              0.36,
              0.376,
              i === 0 ? '#c7e748' : '#71c63a',
              i === 0 ? '#41ad38' : '#038958',
              '#00766a',
            ),
          )
          c.restore()
        }
        c.restore()
        ellipse(0.154 * s, -1.989, 0.155, 0.192, '#b56035', s * 0.37)
      }
    })
  }
  function flower(x, y, r, f) {
    for (let i = 0; i < 6; i++) {
      let a = (i * PI) / 3
      ellipse(x + cos(a) * r * 0.638, y + sin(a) * r * 0.638, r * 0.551, r * 0.44, f, a)
    }
    ellipse(x, y, r * 0.503, r * 0.488, '#ffaf09')
    ellipse(x - r * 0.107, y - r * 0.183, r * 0.287, r * 0.211, '#ffdf35')
  }
  function mountain(x, y, k) {
    local(x, y, k, () => {
      path(
        'M-2.63 .03 Q-1.52 -.613 -.613 -2.22 Q0 -2.409 .622 -2.22 Q1.392 -.553 2.652 0Z',
        gradient(-1.51, -1.45, 1.06, -0.229, '#9a83bd', '#8168a8', '#677cad'),
      )
      path('M-2.346 -.063 Q-.926 -1.047 -.492 -2.213 L-.038 -2.221 Q-.603 -1.044 -1.413 -.022Z', '#ba85ae')
      path(
        'M-.822 -1.879 L-.614 -2.22 Q0 -2.412 .622 -2.22 L.962 -1.554 Q.623 -1.935 .55 -1.747 Q.5 -1.211 .31 -1.691 L.177 -1.956 Q.015 -2.054 -.061 -1.747 L-.412 -1.069 Q-.582 -.853 -.421 -1.535 L-.367 -1.846 Q-.403 -2.037 -.822 -1.879',
        '#ff8864',
      )
      ellipse(0, -2.232, 0.624, 0.122, '#ffcf65')
      ellipse(0, -2.247, 0.491, 0.079, '#f56464')
      for (let i = 0; i < 5; i++)
        ellipse(
          0.166 * i + 0.068 * sin(i * 4),
          -2.467 - i * 0.297,
          0.197 + 0.067 * i,
          0.136 + 0.041 * i,
          '#fff2e0',
        )
    })
  }
  function resize(W, H, unit, heightFraction, region = 'valley') {
    seed = 412
    w = canvas.width = W
    h = canvas.height = H
    u = unit
    px = unit
    base = (heightFraction * h) / u
    layerReset(region)
  }
  function layerReset(region) {
    for (const { surface } of layers) surface.width = surface.height = 1
    layers = []
    const skyline = base * 0.724,
      water = base * 0.761,
      bank = base * 0.838
    const bottom = base + (h / u - base) * 0.623
    if (region !== 'valley') {
      landscape(region, base, bank, bottom, { layer, rand, gradient, ellipse, path, local, cloud, palm, flower, shrub })
      return
    }
    layer(0, (W, H) => {
      c.fillStyle = gradient(0, 0, 0, water, '#42b6ff', '#64dafa', '#adf2f4', '#fff7c6')
      c.fillRect(0, 0, W, H)
      const glow = c.createRadialGradient(W * 0.22, base * 0.27, 0.05, W * 0.22, base * 0.27, base * 0.576)
      glow.addColorStop(0, '#fffeaeaa')
      glow.addColorStop(1, '#ffffff00')
      c.fillStyle = glow
      c.fillRect(0, 0, W, base)
      ellipse(W * 0.168, base * 0.305, 0.592, 0.592, '#fffed4')
    })
    layer(0.041, (W) => {
      for (let x = 0; x < W; x += 2.9) {
        const y = skyline - 0.5 - rand() * 1.18
        cloud(x, y, 0.27 + rand() * 0.65)
        cloud(x + 0.93, 0.35 + rand() * skyline * 0.37, 0.34 + rand() * 0.543)
      }
      for (let i = 0; i < 12; i++) {
        let x = (i * W) / 11
        ellipse(
          x,
          skyline + 0.276,
          1.549,
          0.93 + rand() * 1.019,
          gradient(0, skyline - 1.639, 0, skyline, '#79d4e6', '#58bdce'),
        )
      }
      c.fillStyle = '#58bdce'
      c.fillRect(0, skyline, W, 1)
      mountain(W * 0.796, skyline + 0.335, Math.min(1.06, W / 9))
      for (let x = 0; x < W + 1; x += 0.55) {
        ellipse(
          x,
          skyline + 0.399,
          0.991,
          0.39 + rand() * 0.467,
          gradient(0, skyline - 0.504, 0, water, '#40c4a0', '#23b6ac'),
        )
      }
      c.fillStyle = gradient(0, water, 0, bank, '#00bdcf', '#50e1e1', '#7ce3d8')
      c.fillRect(0, water, W, bank - water + 0.5)
      for (let i = 0; i < 62; i++)
        ellipse(rand() * W, water + 0.02 + rand() * 0.416, 0.046 + rand() * 0.341, 0.018, '#e3fff6ac')
    })
    layer(0.234, (W) => {
      for (let x = 0; x < W + 1; x += 0.55) ellipse(x, bank + 0.041, 0.735, 0.067 + rand() * 0.225, '#44b357')
      for (let [x, k, tilt] of [
        [0.068, 0.83, 0.153],
        [0.029, 1.293, -0.134],
        [0.937, 1.041, 0.23],
        [0.573, 0.523, 0.21],
      ]) {
        palm(W * x, bank, k, tilt)
      }
      for (let i = 0; i < 8; i++) {
        const x = rand() * W
        shrub(x, bank + 0.094, 0.232 + rand() * 0.29, '#a8da44', '#068052')
      }
    })
    layer(0.587, (W, H) => {
      c.fillStyle = gradient(0, bank, 0, base, '#a5d636', '#81c934', '#4cb737')
      c.fillRect(0, bank, W, H - bank)
      for (let x = 0; x < W; x += 0.166) {
        ellipse(x, bank - 0.015, 0.28, 0.047 + rand() * 0.039, '#a5d636')
        if (rand() > 0.71)
          flower(x, bank + 0.014, 0.059 + rand() * 0.034, rand() > 0.5 ? '#fffde2' : '#ff728c')
      }
      for (let i = 0; i < 76; i++) ellipse(rand() * W, bank + rand() * 0.256, rand() * 0.136, 0.02, '#d9ec58')
    })
    layer(1, (W) => {
      const top = bank + (base - bank) * 0.241
      c.fillStyle = gradient(0, top, 0, bottom, '#e7a156', '#ffce78', '#ffd784', '#f8bd62', '#ec994a')
      c.fillRect(0, top, W, bottom - top)
      for (let x = 0; x < W + 0.27; x += 0.331) {
        ellipse(x, top, 0.446, 0.025 + rand() * 0.057, '#e7a156')
        ellipse(x, bottom, 0.462, 0.056 + rand() * 0.061, '#ec994a')
      }
      for (let i = 0; i < 102; i++) {
        const x = rand() * W,
          y = top + rand() * (bottom - top),
          r = 0.014 + rand() * 0.067
        ellipse(x, y, r * (i % 3 ? 1 : 3), r * 0.43, i % 3 ? '#db812954' : '#ffefad83')
      }
    })
    layer(1.37, (W, H) => {
      c.fillStyle = gradient(0, bottom, 0, H, '#b8db30', '#69be22', '#038e4e')
      c.fillRect(0, bottom + 0.086, W, H - bottom)
      for (let x = 0; x < W + 0.231; x += 0.176) {
        ellipse(x, bottom + 0.154, 0.31, 0.075 + rand() * 0.065, '#b8db30')
        leaf(x, bottom + 0.105, -2.44 + rand() * 1.74, 0.125 + rand() * 0.214, '#63b52a', '#aada22')
      }
    })
    layer(1.37, (W, H) => {
      for (let i = 0; i < 71; i++) {
        let x = rand() * W,
          y = bottom + 0.206 + rand() * (H - bottom)
        if (i % 4 === 0) shrub(x, y, 0.219 + rand() * 0.341, '#9bdb31', '#138d37')
        else ellipse(x, y, 0.074 + rand() * 0.119, 0.035, '#bcde37')
        if (i % 3 === 1) flower(x, y, 0.096 + rand() * 0.12, ['#ff5258', '#fff78a', '#fffbf0'][(i % 5) % 3])
      }
    })
    layer(0, (W, H) => {
      for (let s of [-1, 1]) {
        const x = s === 1 ? 0 : W
        for (let i = 0; i < 6; i++) {
          leaf(
            x + 0.027 * s,
            -0.087,
            s === 1 ? 0.112 + i * 0.31 : PI - 0.112 - i * 0.31,
            1.821 - i * 0.147,
            '#007769',
            i % 2 ? '#36bc45' : '#85d831',
            0.21,
          )
          leaf(
            x,
            H + 0.134,
            s === 1 ? -0.222 - i * 0.256 : PI + 0.222 + i * 0.256,
            1.756 - i * 0.166,
            '#026349',
            i % 2 ? '#a5d338' : '#4ec339',
          )
        }
        flower(x + 0.426 * s, H - 0.294, 0.244, s === 1 ? '#fffed7' : '#ff5f4e')
        flower(x + 0.769 * s, H - 0.19, 0.159, '#ffcf10')
      }
    })
  }
  function paint(distance) {
    for (let { surface, speed } of layers) {
      let x = Math.round((distance * speed * px) % w)
      ctx.drawImage(surface, -x, 0)
      if (x) ctx.drawImage(surface, w - x, 0)
    }
  }
  return { resize, paint }
}
