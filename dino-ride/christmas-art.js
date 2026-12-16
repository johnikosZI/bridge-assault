import { drawings } from './pictures.js'

// Each toy uses the same 100-unit grid as the ride's other picture buttons.
export const picture = (body, box = '0 0 100 100') =>
  `<svg viewBox="${box}" aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`
const put = (body, x, y, scale) => `<g transform="translate(${x} ${y}) scale(${scale})">${body}</g>`
const trio = (draw) => [0, 1, 2].map(draw).join('')
const colors = ['#f63759', '#2bbcff', '#ffb51c']
const ribbon = ['#ffdf42', '#ff5275', '#04b692']
const sparkle = '<path d="M0 -9L2 -2L9 0L2 2L0 9L-2 2L-9 0L-2 -2Z" fill="#fffad4"/>'
function eyes(y, happy) {
  return [36, 64]
    .map((x) =>
      happy
        ? `<path d="M${x - 5} ${y}q5 -8 10 0" stroke="#422039" stroke-width="3.5" fill="none"/>`
        : `<ellipse cx="${x}" cy="${y}" rx="4.3" ry="5.6" fill="#351d35"/><circle cx="${x - 1}" cy="${y - 2}" r="1.6" fill="white"/>`,
    )
    .join('')
}

export function santa(happy = false) {
  return `<path d="M17 84Q18 60 50 57T83 84L86 99H14Z" fill="#dc1642" stroke="#94214a" stroke-width="3"/>
    <path d="M18 47C5 20 38 26 50 28C92 18 91 48 86 58Q98 69 80 77Q78 89 65 87Q50 103 35 87Q19 89 19 77Q4 73 14 57Z" fill="#d3eeff" stroke="#5b4264" stroke-width="3"/>
    <path d="M17 47Q6 65 20 69Q19 80 34 80Q50 97 66 80Q82 81 81 68Q96 62 82 45Z" fill="#fffdf5"/>
    <rect x="19" y="26" width="62" height="38" rx="18" fill="#ffbf8a"/>
    <path d="M26 41Q34 34 40 39M60 39Q66 34 74 41" stroke="#fff" stroke-width="4" fill="none"/>
    ${eyes(47, happy)}
    <g fill="#ff8078"><ellipse cx="26" cy="55" rx="6" ry="4"/><ellipse cx="74" cy="55" rx="6" ry="4"/></g>
    <path d="M37 62Q50 87 63 62" fill="#7e2442"/><path d="M43 70Q50 65 57 70Q50 78 43 70" fill="#ff6476"/>
    <path d="M50 56Q35 50 25 65Q39 69 50 61Q61 69 75 65Q65 50 50 56" fill="#fff" stroke="#ffe3c6" stroke-width="1.6"/>
    <ellipse cx="50" cy="55" rx="9" ry="6" fill="#ff8060"/><ellipse cx="48" cy="53" rx="4" ry="1.6" fill="#ffc197"/>
    <path d="M17 29C29 -11 77 -2 92 24L74 19L81 30Z" fill="#f52747" stroke="#95214a" stroke-width="3"/>
    <path d="M35 17Q47 4 67 11" stroke="#ff7670" stroke-width="5" fill="none"/>
    <circle cx="90" cy="26" r="9" fill="white" stroke="#75405c" stroke-width="2"/>
    <path d="M16 27Q49 16 82 27Q88 39 79 39Q50 31 21 39Q10 40 16 27" fill="#fffdf5" stroke="#75405c" stroke-width="2"/>
    <g class="mitten"><path d="M12 83Q-2 70 4 63Q9 57 17 69Q23 63 24 70Q25 77 21 82Z" fill="#0eb882" stroke="#07605a" stroke-width="2.5"/>
    <rect x="8" y="79" width="19" height="8" rx="4" fill="white"/></g>`
}

function deer(happy) {
  return `<g stroke="#642c41" stroke-width="6" fill="none">
    <path d="M34 37Q16 23 23 5M22 20Q10 20 9 12M24 28L34 17M66 37Q84 23 77 5M78 20Q90 20 91 12M76 28L66 17"/>
    </g><path d="M30 46Q-1 50 3 28Q19 23 30 39M70 46Q101 50 97 28Q81 23 70 39" fill="#ee9852" stroke="#86403b" stroke-width="3"/>
    <path d="M26 99Q28 69 50 69T74 99" fill="#af5a38"/>
    <path d="M28 80Q50 90 72 80" stroke="#ea2145" stroke-width="10"/>
    <circle cx="50" cy="90" r="8" fill="#ffe343" stroke="#d9771b" stroke-width="2"/>
    <path d="M18 60Q18 26 50 26T82 60Q86 81 50 83Q14 81 18 60" fill="#de8742" stroke="#773540" stroke-width="3"/>
    <path d="M40 40L36 34M50 37V31M60 40L64 34" stroke="#ffce82" stroke-width="3"/>
    ${eyes(50, happy)}
    <ellipse cx="50" cy="68" rx="24" ry="14" fill="#ffe6b5"/>
    <path d="M42 70Q50 81 58 70" fill="#733245" stroke="#733245" stroke-width="2"/>
    <ellipse class="nose" cx="50" cy="61" rx="11" ry="8" fill="#ff2345" stroke="#b02439" stroke-width="2"/>
    <ellipse cx="47" cy="59" rx="4" ry="2.5" fill="#ffad9e"/>`
}

function ornament(i) {
  return `<circle cx="50" cy="14" r="10" fill="none" stroke="#b36a19" stroke-width="6"/>
    <rect x="36" y="16" width="28" height="16" rx="4" fill="#ffce37"/>
    <circle cx="50" cy="59" r="36" fill="${colors[i]}" stroke="#662850" stroke-width="4"/>
    <path d="M19 68Q50 89 82 66Q57 113 19 68" fill="#7b135c44"/>
    <path d="M25 48Q28 39 39 36" stroke="white" stroke-width="6" fill="none"/>
    ${put(sparkle, 55, 58, 1.9)}`
}
function bell(i) {
  return `<circle cx="50" cy="80" r="13" fill="#cb5d25" stroke="#8f3f2e" stroke-width="4"/>
    <path d="M13 76Q27 63 24 48C23 10 77 10 76 48Q73 63 87 76Z" fill="#ffbe20" stroke="#98391f" stroke-width="4"/>
    <path d="M36 55Q34 41 43 36" fill="none" stroke="#fff6a0" stroke-width="8"/>
    <rect x="10" y="69" width="80" height="13" rx="6" fill="#ffe64b" stroke="#98391f" stroke-width="4"/>
    <path d="M50 20Q12 -10 22 30L50 23L78 30Q88 -10 50 20" fill="${ribbon[i]}" stroke="#822941" stroke-width="3"/>
    <circle cx="50" cy="20" r="8" fill="${colors[i]}"/>`
}
function gift(i) {
  return `<rect x="14" y="39" width="72" height="54" rx="7" fill="${colors[i]}" stroke="#732949" stroke-width="4"/>
    <path d="M17 51H84V62H17Z" fill="#8c185446"/>
    <rect x="8" y="30" width="84" height="22" rx="6" fill="${colors[i]}" stroke="#732949" stroke-width="4"/>
    <path d="M42 31H58V91H42Z" fill="${ribbon[i]}"/>
    <path d="M50 29C3 35 22 -18 50 29C78 -18 97 35 50 29Z" fill="none" stroke="${ribbon[i]}" stroke-width="9"/>
    ${put(sparkle, 27, 70, 0.85)}`
}
const snacks = [
  '<path d="M65 35L67 9M66 35L91 15M66 35L95 38" stroke="#10a65d" stroke-width="12"/><path d="M9 90Q20 47 47 26Q69 21 76 49Q50 80 9 90Z" fill="#ff9623" stroke="#bb4024" stroke-width="4"/><path d="M33 43L42 52M23 60L30 66" stroke="#df5317" stroke-width="5"/>',
  '<path d="M50 33L46 9" stroke="#6c3834" stroke-width="7"/><path d="M50 23Q56 1 81 9Q77 30 50 23" fill="#18bc52"/><path d="M50 31C4 7 0 73 28 90Q38 96 50 90Q62 96 72 90C100 73 96 7 50 31Z" fill="#ff354b" stroke="#ac1840" stroke-width="4"/><path d="M24 51Q24 43 33 41" fill="none" stroke="#ffeecf" stroke-width="7"/>',
  '<path d="M11 82Q42 59 10 19L32 29L45 8L54 27L75 11L72 32L94 25Q65 53 87 87L66 82L54 92L43 80L24 88L27 78Z" fill="#ffce3b" stroke="#b7691b" stroke-width="4"/><path d="M30 39L37 64M50 30V74M68 40L62 71" stroke="#fff49a" stroke-width="6"/><rect x="23" y="46" width="55" height="15" fill="#e84436" rx="7"/>',
]
const treats = [
  '<circle cx="50" cy="50" r="41" fill="#f3ae57" stroke="#964636" stroke-width="5"/><path d="M23 37Q32 19 51 20" stroke="#ffe09d" stroke-width="6" fill="none"/><path d="M34 48h1M58 34h1M70 59h1M46 72h1M31 65h1" stroke="#783939" stroke-width="11"/>',
  '<path d="M59 53L72 9H91" stroke="#fb4056" stroke-width="9" fill="none"/><path d="M15 26H85L76 93H24Z" fill="#b7eeff99" stroke="#328fbb" stroke-width="5"/><path d="M23 43Q39 37 50 43T77 43L71 87H29Z" fill="white"/><path d="M34 53L37 76" stroke="#c6ecff" stroke-width="6"/>',
  '<path d="M50 5L65 32L96 39L74 62L78 94L50 78L22 94L26 62L4 39L35 32Z" fill="#d87a38" stroke="#8d3b30" stroke-width="5"/><path d="M50 22L60 41L79 44L64 58L68 77L50 68L32 77L36 58L21 44L40 41Z" fill="#fff6d8"/><circle cx="50" cy="51" r="9" fill="#ef3751"/>',
]

export function piece(scene, i) {
  switch (scene) {
    case 0:
      return ornament(i)
    case 1:
      return bell(i)
    case 2:
      return snacks[i]
    case 3:
      return [drawings.drums(), drawings.rocket(0, 3), drawings.kite(1)][i]
    case 4:
      return treats[i]
    case 5:
      return gift(i)
  }
}

function tree(lit, hits) {
  return `<rect x="43" y="78" width="14" height="20" rx="4" fill="#a45437"/>
    <path d="M50 10L78 46H68L86 67H75L95 87Q50 96 5 87L25 67H14L32 46H22Z" fill="#079568" stroke="#044a50" stroke-width="3"/>
    <path d="M24 46Q50 53 76 46M17 66Q50 75 83 66" stroke="#36d585" stroke-width="4" fill="none"/>
    <path d="M33 35Q49 52 75 57M23 58Q47 78 87 82" stroke="#ffd744" stroke-width="2" fill="none"/>
    ${trio((i) => (lit || hits & (1 << i) ? put(ornament(i), [22, 54, 39][i], [62, 52, 29][i], 0.23) : ''))}
    ${lit ? trio((i) => (hits & (1 << i) ? put(bell(i), [18, 41, 64][i], [47, 69, 69][i], 0.18) : '')) : ''}
    ${lit || hits === 7 ? put(drawings.star(), 34, -3, 0.32) : ''}
    ${hits === 7 ? put(sparkle, 20, 24, 1) + put(sparkle, 81, 32, 0.8) : ''}`
}
function sleigh(hits) {
  return `<path d="M18 94H86Q99 94 94 82M29 93V79M73 93V79" stroke="#ffc230" stroke-width="6" fill="none"/>
    ${put(santa(hits === 7), 27, 0, 0.62)}
    ${trio((i) => (hits & (1 << i) ? put(gift(i), [0, 18, 7][i], [40, 45, 23][i], 0.27) : ''))}
    <path d="M4 51Q51 69 93 54L84 73Q79 84 65 84H32Q10 84 4 51" fill="#ef2644" stroke="#9f1642" stroke-width="3"/>
    <path d="M4 51Q51 69 93 54" stroke="#ffde51" stroke-width="6" fill="none"/>
    ${put(drawings.star(), 39, 59, 0.23)}`
}
export function hero(scene, hits) {
  if (scene < 2) return tree(scene === 1, hits)
  if (scene === 2) return deer(hits === 7)
  if (scene === 3)
    return (
      put(deer(false), 18, 0, 0.68) +
      trio((i) => put(hits & (1 << i) ? gift(i) : piece(3, i), i * 31, 61, 0.38))
    )
  if (scene === 4) return santa(hits === 7)
  return sleigh(hits)
}

export function flyingTeam() {
  return picture(
    `<path d="M82 66Q127 88 157 52" fill="none" stroke="#ffdb4a" stroke-width="3"/>
    ${sleigh(7)}
    <g class="gallop"><path d="M120 67L104 80M128 68L123 85M146 67L162 78M150 60L171 65" stroke="#733846" stroke-width="8"/>
    <ellipse cx="133" cy="59" rx="27" ry="16" fill="#c06635"/>${put(deer(true), 127, 0, 0.62)}</g>`,
    '-4 -4 200 108',
  )
}
