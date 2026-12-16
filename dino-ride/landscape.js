// Painted once per destination or resize, then scrolled by the same compositor as Dino Valley.
// Each row sets the sky, distant hills, verge and road, from light to shadow.
const colors = {
  bay: ['#268dfa', '#60e7ff', '#fffec5', '#5bcbe0', '#209ec6', '#fff193', '#f49951', '#fff4c7', '#ffb15a'],
  hills: ['#5cbcff', '#b8f2fc', '#fff5a6', '#c7e753', '#50ad51', '#ffd835', '#ee8b20', '#ffe7a2', '#e89645'],
  peaks: ['#162660', '#346eb8', '#ffbbe1', '#c4faff', '#7fb1ea', '#f8ffff', '#8ac7ff', '#ecfbff', '#89cfee'],
  candy: ['#f690cd', '#ffc1e5', '#fff8cc', '#f5a8f4', '#ac66cf', '#ffeffb', '#f377b7', '#ffdeac', '#e59181'],
  canyon: ['#b571ce', '#ff9058', '#ffe288', '#feac62', '#cb5141', '#ffbd4b', '#d6532d', '#ffd683', '#ee8541'],
  pond: ['#332782', '#6269dc', '#ffc59f', '#1a8faa', '#16547e', '#6ac6ad', '#00526b', '#e4becc', '#937abb'],
  sky: ['#7d77ed', '#ffaccb', '#ffecbb', '#fff6f2', '#e798d6', '#fcfeff', '#b4b0f6', '#fff5e2', '#f8bad6'],
  cave: ['#161451', '#403093', '#13d4da', '#6248aa', '#2c2377', '#9098ef', '#352f83', '#b7dafc', '#7872ca'],
  castle: ['#298ffd', '#64deff', '#fffac6', '#95e4cc', '#31afa0', '#c4ee57', '#2fae82', '#fff2af', '#efa65d'],
}

export function landscape(
  id,
  base,
  bank,
  bottom,
  { layer, rand, gradient, ellipse, path, local, cloud, palm, flower, shrub },
) {
  const [sky, middle, horizon, hill, shade, grass, edge, sand, dirt] = colors[id]
  const dark = id === 'peaks' || id === 'pond' || id === 'cave'
  const sea = id === 'bay' || id === 'pond' || id === 'cave'
  // Landmarks use a 100-unit drawing grid with the origin at ground level.
  function place(x, y, scale, draw) {
    local(x, y, scale / 100, draw)
  }
  function crystal(x, y, size, color, shadow) {
    place(x, y, size, () => {
      path('M-18 0L-24 -70 0 -100 24 -70 18 0Z', gradient(0, -98, 0, 0, '#fff6ff', color, shadow))
      path('M0 -100L24 -70 18 0 4 -6 10 -61Z', shadow + 'b8')
      path('M-24 -70L0 -100 10 -61 -10 -38Z', '#ffffff70')
      path('M-21 -66L-11 -57 -10 -12Z', '#ffffffac')
    })
  }
  function pine(x, y, size) {
    place(x, y, size, () => {
      path('M-6 0H6V-42H-6Z', '#825478')
      for (let i = 0; i < 3; i++)
        local(0, -11 - i * 24, 1 - i * 0.14, () => {
          path(
            'M-41 0 Q-12 -36 0 -70 Q14 -28 41 0 Q0 21 -41 0',
            gradient(-25, 0, 30, 0, '#27aaad', '#15639c'),
          )
          path(
            'M-35 -12 Q-13 -42 -4 -69 Q1 -78 6 -66 Q19 -30 35 -12 Q24 -5 14 -13 Q2 0 -10 -14 Q-26 -7 -35 -12',
            gradient(0, -41, 0, -10, '#ffffff', '#b6e5ff'),
          )
          for (let j = -1; j <= 1; j++) {
            const y = -1 - j * j * 5
            ellipse(j * 24, y, 6, 6, '#ffdf7566')
            ellipse(j * 24, y, 3.8, 3.8, ['#ff4766', '#ffe657', '#51ffd0'][j + 1])
          }
        })
      path('M0 -129L4 -119L15 -119L7 -112L10 -102L0 -108L-10 -102L-7 -112L-15 -119L-4 -119Z', '#ffe45a')
    })
  }
  function cottage(x, y, size, color) {
    place(x, y, size, () => {
      path('M-44 0V-49L0 -91L44 -49V0Z', color)
      path('M20 -60V-90H34V-51Z', '#aa3354')
      path('M17 -91H37V-84H17Z', '#fffef5')
      path('M-55 -47L0 -102L55 -47L48 -38L0 -82L-48 -38Z', '#9c2951')
      path('M-58 -51L-4 -104Q0 -108 4 -104L58 -51Q54 -40 44 -47L0 -87L-44 -47Q-56 -39 -58 -51', '#f7feff')
      path('M-11 0V-25A11 11 0 0 1 11 -25V0Z', '#633456')
      ellipse(0, -58, 11, 11, '#fff0a1')
      ellipse(0, -58, 7, 7, '#138454')
      ellipse(0, -51, 3, 3, '#ff3844')
      for (const sign of [-1, 1]) local(27 * sign, -22, 1, () => {
        path('M-10 -12H10V12H-10Z', '#fffae6')
        path('M-8 -10H8V10H-8Z', '#ffcb48')
        path('M-1 -11H1V11H-1ZM-8 -1H8V1H-8Z', '#fff9b5')
        for (let n = 0; n < 5; n++)
          ellipse((12 - n * 8) * sign, -19 - n * 7, 2.6, 3, ['#ffdd37','#fff9b5','#4dffcc'][n % 3])
      })
    })
  }
  function balloon(x, y, size, red, gold) {
    place(x, y, size, () => {
      path('M-11 -29L-7 -8H7L11 -29 M-8 -27L-5 -9H5L8 -27Z', '#694887')
      path('M-9 -12H9L7 0H-7Z', '#b6503b')
      path('M-10 -13H10V-8H-10Z', '#ffbe52')
      path('M-8 -26C-50 -64 -33 -99 0 -99C33 -99 50 -64 8 -26Z', gradient(-35, -80, 31, -62, red, gold, red))
      path('M-6 -26C-34 -70 -14 -99 0 -99C13 -99 34 -70 6 -26Z', '#fffbdb')
      path('M-3 -26Q-15 -93 0 -99Q15 -93 3 -26Z', red)
      path('M-30 -53Q0 -43 30 -53L27 -46Q0 -36 -27 -46Z', gold)
      ellipse(-20, -83, 8, 4, '#ffffff83', -0.75)
    })
  }
  function tower(x, y, size) {
    place(x, y, size, () => {
      path('M-16 0L-14 -58H14L16 0Z', gradient(-16, 0, 17, 0, '#ffecd1', '#fffcee', '#d998cf'))
      path('M-18 -50H18V-56H-18Z', '#b552a1')
      path('M-22 -55Q-5 -80 0 -98Q7 -76 22 -55Z', gradient(-19, 0, 16, 0, '#ff856b', '#ff3774', '#b62c82'))
      path('M-4 -29V-40A4 4 0 0 1 4 -40V-29Z', '#574590')
      path('M-1 -94V-115H1V-94Z', '#c7782c')
      path('M0 -115Q12 -111 20 -115L17 -109 21 -104Q9 -100 0 -104Z', '#ffbe14')
      ellipse(0, -97, 3, 3, '#ffde26')
    })
  }
  function windmill(x, y, size, c) {
    place(x, y, size, () => {
      path('M-24 0L-14 -63H14L24 0Z', gradient(-23, 0, 21, 0, '#fff4c5', '#fffbea', '#df9f55'))
      path('M-21 -55Q-15 -74 0 -78Q16 -74 21 -55Z', '#e94734')
      path('M-8 0V-14A8 8 0 0 1 8 -14V0Z', '#904136')
      local(0, -59, 1, () => {
        c.rotate(-0.55)
        for (let i = 0; i < 4; i++) {
          c.rotate(Math.PI / 2)
          path('M-2 0V-42H13L8 -11H2V0Z', '#b96034')
          path('M1 -39H10L6 -14H1Z', '#fff9c8')
        }
        ellipse(0, 0, 6, 6, '#fb9f23')
      })
    })
  }
  function cactus(x, y, size) {
    place(x, y, size, () => {
      path(
        'M-13 0V-34Q-43 -32 -43 -62V-71A9 9 0 0 1 -25 -71V-59Q-25 -51 -13 -52V-88A13 13 0 0 1 13 -88V-40Q26 -37 26 -52V-58A9 9 0 0 1 44 -58V-50Q44 -21 13 -22V0Z',
        gradient(-34, 0, 35, 0, '#95ce38', '#209157', '#187363'),
      )
      path('M-7 -2V-85Q-5 -98 -2 -85V-2Z', '#bef655a3')
      for (let i = 0; i < 5; i++) ellipse(6, -77 + i * 14, 1.5, 2.2, '#105b50')
      flower(3, -99, 10, '#ff3786')
    })
  }
  function sweet(x, y, size, flavor, c) {
    place(x, y, size, () => {
      path('M-4 0V-66H4V0Z', gradient(-4, 0, 4, 0, '#d27983', '#fff', '#ffa6bb'))
      ellipse(0, -68, 33, 33, flavor)
      local(0, -68, 1, () => {
        for (let i = 0; i < 6; i++) {
          c.rotate(Math.PI / 3)
          path('M0 0Q20 1 26 -20A33 33 0 0 1 33 -4Q16 12 0 0', '#fff9df')
        }
      })
      ellipse(-15, -86, 10, 4, '#ffffffaa', -0.64)
    })
  }
  function mushroom(x, y, size) {
    place(x, y, size, () => {
      path('M-13 0Q-4 -28 -9 -56H9Q5 -33 15 0Z', gradient(0, -46, 0, 0, '#ffd0a5', '#ff80ba', '#9245a6'))
      ellipse(0, -52, 43, 9, '#ffce9a')
      path('M-47 -53Q0 -145 47 -53Q19 -43 -47 -53', gradient(0, -95, 0, -48, '#fcb8ff', '#dd41a4', '#6d289b'))
      ellipse(-12, -77, 7, 5, '#fff8c2', -0.53)
      ellipse(18, -68, 5, 6, '#ffcae3')
      ellipse(-27, -60, 4, 3, '#ffcae3')
    })
  }
  layer(0, (W, H, c) => {
    c.fillStyle = gradient(0, 0, 0, bank, sky, middle, horizon)
    c.fillRect(0, 0, W, H)
    if (id !== 'cave') {
      const x = W * 0.21,
        y = base * 0.31
      const glow = c.createRadialGradient(x, y, 0, x, y, 2.2)
      glow.addColorStop(0, '#fffaacf0')
      glow.addColorStop(1, '#ffed9800')
      ellipse(x, y, 2.2, 2.2, glow)
      ellipse(x, y, 0.58, 0.58, '#fffedc')
      if (id === 'pond') ellipse(x + 0.19, y - 0.14, 0.5, 0.5, '#655dd1')
    }
    if (dark)
      for (let i = 0; i < 90; i++) {
        const x = rand() * W,
          y = rand() * bank,
          r = 0.009 + rand() * 0.026
        ellipse(x, y, r, r, '#ffffffbd')
        if (i % 6 === 0) {
          ellipse(x, y, r * 0.6, r * 4, '#fffbd0')
          ellipse(x, y, r * 3, r * 0.7, '#fffbd0')
        }
      }
    if (id === 'castle') {
      const radius = Math.min(W * 0.5, base * 0.89)
      for (const [i, color] of ['#ff698b', '#ff9e36', '#ffe12d', '#6fda47', '#45befd', '#ad83ff'].entries()) {
        c.beginPath()
        c.arc(W * 0.58, bank, radius - i * 0.155, Math.PI, 2 * Math.PI)
        c.strokeStyle = color
        c.lineWidth = 0.166
        c.stroke()
      }
    }
  })
  layer(0.055, (W, H, c) => {
    if (!dark)
      for (let x = 0; x < W; x += 3.4) {
        cloud(x, 0.62 + rand() * bank * 0.42, 0.39 + rand() * 0.42)
      }
    if (id === 'cave') {
      for (let x = 0; x < W; x += 0.53) {
        const k = 0.9 + rand() * 1.7
        place(x, 0, k, () =>
          path('M-40 -2L-20 33 -6 65 1 97 18 41 37 0Z', gradient(0, 0, 0, 100, '#151343', '#3d338c')),
        )
      }
    }
    for (let x = 0; x < W + 0.3; x += 1.58) {
      const k = 0.84 + rand() * 1.05
      if (id === 'peaks') {
        place(x, bank, k * 2.15, () => {
          path('M-78 0L-4 -98Q0 -104 5 -97L76 0Z', gradient(0, -95, 0, 0, '#92c1ff', '#4a80c5'))
          path('M0 -100L10 -52 -24 0H76Z', '#4772b8')
          path('M-39 -51L-4 -98Q0 -104 5 -97L36 -53 11 -68 4 -58 -8 -71Z', '#fffcff')
        })
      } else if (id === 'canyon') {
        place(x, bank, k * 1.82, () => {
          path(
            'M-71 0L-36 -54 -29 -59 -22 -94 -12 -94 -10 -101 18 -101 25 -65 34 -62 40 -35 71 0Z',
            gradient(0, -98, 0, 0, '#dd5250', '#ed8051', '#993954'),
          )
          path('M10 -101L18 -101 25 -65 34 -62 40 -35 71 0H-19L9 -46Z', '#9f354d85')
          path('M-30 -58L-28 -65 26 -62 32 -58Z', '#ffb058')
        })
      } else if (id === 'sky') cloud(x, bank - 0.55, k * 1.21)
      else ellipse(x, bank, 1.95, k * (sea ? 0.91 : 1.34), gradient(0, bank - 2.5, 0, bank, hill, shade))
    }
    if (sea) {
      const water = bank - (id === 'bay' ? 1.22 : 0.84)
      c.fillStyle = gradient(
        0,
        water,
        0,
        bank,
        id === 'bay' ? '#058dc8' : '#116db0',
        id === 'bay' ? '#49f8ef' : '#3bdbcf',
      )
      c.fillRect(0, water, W, bank - water + 0.1)
      for (let i = 0; i < 65; i++)
        ellipse(rand() * W, water + rand() * (bank - water), 0.04 + rand() * 0.27, 0.018, '#efffff9c')
    }
    if (id === 'bay') {
      place(W * 0.77, bank - 0.97, 2.94, () => {
        ellipse(0, 0, 55, 7, '#706490')
        path('M-15 0L-9 -72H9L15 0Z', '#fffdf4')
        path('M-13 -17L-12 -35H12L13 -17Z M-10 -54L-9 -69H9L10 -54Z', '#ef4046')
        path('M-12 -69V-85H12V-69Z', '#234f81')
        path('M-8 -73V-82H8V-73Z', '#ffe255')
        path('M-16 -85L0 -100 16 -85Z', '#ee4250')
        ellipse(0, -44, 3, 4, '#225483')
      })
      for (let i = 0; i < 3; i++)
        place(W * (0.09 + i * 0.25), bank - 0.4 - rand() * 0.47, 0.78 + rand() * 0.58, () => {
          path('M-49 -17H50L32 0H-27Z', '#d34642')
          path('M0 -22V-100L-41 -22Z', '#fffdeb')
          path('M6 -22V-86L43 -22Z', '#ffbf29')
        })
    }
    if (id === 'hills') {
      windmill(W * 0.8, bank, 3.52, c)
      windmill(W * 0.32, bank, 2.34, c)
    }
    if (id === 'castle') {
      const x = W * 0.76
      tower(x, bank, 3.77)
      for (let s of [-1, 1]) tower(x + s * 1.02, bank, 2.82)
      place(x, bank, 1.38, () => {
        path('M-82 0V-88H82V0Z', gradient(0, -88, 0, 0, '#fff7cb', '#ffb5b0'))
        path('M-29 0V-29A29 29 0 0 1 29 -29V0Z', '#944491')
        for (let i = -3; i <= 3; i++) ellipse(i * 24, -88, 9, 11, '#fff5c5')
      })
    }
    if (id === 'sky') {
      balloon(W * 0.14, bank - 1.52, 2.63, '#ff417d', '#ffb82f')
      balloon(W * 0.73, bank - 1.12, 3.05, '#017cce', '#33e0e4')
      balloon(W * 0.46, bank - 2.87, 1.13, '#f54c32', '#ffe644')
    }
  })
  layer(0.237, (W, H, c) => {
    if (id === 'hills') {
      c.fillStyle = '#c57a3e'
      c.fillRect(0, bank - 0.49, W, 0.12)
      for (let x = 0; x < W; x += 1.26) c.fillRect(x, bank - 0.7, 0.17, 0.73)
    }
    if (id === 'pond')
      for (let x = 0; x < W; x += 0.94) {
        const y = bank - 0.04 - rand() * 0.58
        ellipse(x, y, 0.38, 0.089, '#167376')
        ellipse(x, y - 0.03, 0.38, 0.08, '#77d785')
        for (let i = -2; i <= 2; i++)
          ellipse(x + i * 0.052, y - 0.118, 0.057, 0.13, i % 2 ? '#ff93d1' : '#fffbc6', i * 0.51)
      }
    for (let [f, k] of [
      [0.04, 2.92],
      [0.19, 1.55],
      [0.54, 1.27],
      [0.91, 2.21],
    ]) {
      const x = f * W
      if (id === 'bay') palm(x, bank, k * 0.39, f < 0.5 ? 0.2 : -0.24)
      if (id === 'hills') {
        c.fillStyle = '#3b8d34'
        c.fillRect(x - 0.05, bank - k * 0.62, 0.1, k * 0.63)
        shrub(x, bank, k * 0.32, '#a5dc22', '#368d27')
        flower(x, bank - k * 0.62, k * 0.183, '#ffcb08')
        ellipse(x, bank - k * 0.62, k * 0.102, k * 0.102, '#9a431f')
      }
      if (id === 'peaks') {
        if (f === 0.19 || f === 0.54) {
          cottage(x + 0.55, bank, 1.8, f === 0.19 ? '#dc4656' : '#008c85')
        } else {
          pine(x, bank, k)
          pine(x + 0.68, bank, k * 0.68)
        }
      }
      if (id === 'candy') {
        sweet(x, bank, k, '#fe327b', c)
        sweet(x + 0.68, bank, k * 0.62, '#21cfcd', c)
      }
      if (id === 'canyon') cactus(x, bank, k)
      if (id === 'pond') {
        mushroom(x, bank, k)
        mushroom(x + 0.54, bank, k * 0.48)
      }
      if (id === 'sky') cloud(x, bank, 0.64 * k)
      if (id === 'cave') {
        crystal(x, bank, k * 1.23, '#31fff0', '#057fc6')
        crystal(x - 0.49, bank, k * 0.64, '#ff9bfa', '#bc37cd')
        crystal(x + 0.38, bank, k * 0.53, '#c5dfff', '#7253ff')
      }
      if (id === 'castle') {
        c.fillStyle = '#995165'
        c.fillRect(x - 0.09, bank - k * 0.77, 0.18, k * 0.78)
        for (let i = -1; i <= 1; i++) {
          const y = bank - k * (0.84 - 0.13 * Math.abs(i))
          ellipse(
            x + i * k * 0.21,
            y,
            k * 0.24,
            k * 0.26,
            gradient(x, y - k * 0.23, x, y + k * 0.22, '#ffefef', '#ff90c5', '#e54a99'),
          )
        }
      }
    }
  })
  const top = bank + (base - bank) * 0.24
  layer(0.64, (W, H, c) => {
    c.fillStyle = gradient(0, bank, 0, base, grass, edge)
    c.fillRect(0, bank, W, H - bank)
    for (let x = 0; x < W; x += 0.26) {
      ellipse(x, bank, 0.32, 0.048 + rand() * 0.084, grass)
      if (rand() < 0.4) ellipse(x, bank + rand() * 0.19, 0.083, 0.025, '#ffffffa1')
    }
  })
  layer(1, (W, H, c) => {
    c.fillStyle = gradient(0, top, 0, bottom, dirt, sand, sand, dirt)
    c.fillRect(0, top, W, bottom - top)
    for (let x = 0; x < W; x += 0.33) {
      ellipse(x, top, 0.39, rand() * 0.069, dirt)
      ellipse(x, bottom, 0.41, rand() * 0.087, dirt)
    }
    for (let i = 0; i < 95; i++)
      ellipse(
        rand() * W,
        top + rand() * (bottom - top),
        0.024 + rand() * 0.129,
        0.027,
        i % 2 ? '#fffcdf6b' : '#81316421',
      )
  })
  layer(1.32, (W, H, c) => {
    c.fillStyle = gradient(0, bottom, 0, H, grass, edge)
    c.fillRect(0, bottom + 0.05, W, H - bottom)
    for (let x = 0; x < W; x += 0.22) ellipse(x, bottom + 0.12, 0.36, 0.093 + rand() * 0.121, grass)
    for (let x = 0; x < W; x += 0.38) {
      const y = bottom + 0.18 + rand() * (H - bottom)
      if (id === 'cave') crystal(x, y, 0.26 + rand() * 0.42, '#6beaff', '#4f4bbb')
      else if (id === 'peaks' || id === 'sky') ellipse(x, y, 0.37, 0.17, '#ffffffc9')
      else if (id === 'candy')
        ellipse(
          x,
          y,
          0.136,
          0.049,
          ['#ff5985', '#ffb60a', '#6346c4', '#4ededa'][Math.floor(rand() * 4)],
          rand() * 3,
        )
      else {
        if (rand() < 0.54)
          shrub(x, y, 0.18 + rand() * 0.44, dark ? '#5adba8' : '#bade31', dark ? '#195796' : '#268150')
        flower(x, y, 0.074 + rand() * 0.1, rand() < 0.5 ? '#ff5178' : '#fffad3')
      }
    }
  })
}
