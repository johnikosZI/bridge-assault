// One illustration grows over all three stops. Its large missing pieces are
// the activity buttons. A friend can finish a step for a rider who skips it.
import { santa } from './christmas-art.js'
import { drawings } from './pictures.js'

const colors = ['#ff4079', '#ff982e', '#ffdf19', '#6adc4b', '#25cdff', '#9567fd']
const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('')
function toy(kind, x, y, d, i = 0, n = 3) {
  return `<g transform="translate(${x - d / 2} ${y - d / 2}) scale(${d / 100})">${drawings[kind](i, n, i)}</g>`
}
function face(x, y, s = 1) {
  return `<g transform="translate(${x} ${y}) scale(${s})" fill="#422047">
    <ellipse cx="-12" rx="3.7" ry="5"/><ellipse cx="12" rx="3.7" ry="5"/>
    <path d="M-7 6Q0 14 7 6" stroke="#422047" stroke-width="3" fill="none"/>
    <path d="M-21 5h4M17 5h4" stroke="#ff8c8f" stroke-width="5"/></g>`
}
const tower = (x) => `<g transform="translate(${x} 115)">
  <rect x="-19" y="-32" width="38" height="49" rx="5" fill="#ffbd57" stroke="#d94e64" stroke-width="3"/>
  <path d="M-24 -32L0 -68 24 -32Z" fill="#ff4677" stroke="#d23865" stroke-width="3"/>
  <path d="M-7 -8V-15Q0 -28 7 -15V-8" fill="#7748c0"/>
  <path d="M0 -68V-84H21L0 -75" fill="#ffcd29" stroke="#ef7f24" stroke-width="3"/></g>`
const cloud =
  '<path d="M45 131C13 134 6 96 32 88Q28 59 62 65Q76 26 111 56C146 0 192 33 188 68Q223 62 218 94C248 108 219 137 193 131Z" fill="#fffdf6" stroke="#bdeaff" stroke-width="4"/>'
const projects = {
  valley(stage) {
    return `<ellipse cx="120" cy="74" rx="99" ry="52" fill="#4e3cb6" stroke="#a38dff" stroke-width="5"/>
      <ellipse cx="120" cy="76" rx="115" ry="36" stroke="#ffbf41" stroke-width="5" fill="none" transform="rotate(-16 120 76)"/>
      ${repeat(18, (i) => `<circle cx="${45 + ((i * 39) % 154)}" cy="${45 + ((i * 33) % 64)}" r="${(i % 3) + 1}" fill="#fffeca"/>`)}
      ${stage > 0 ? '<circle cx="59" cy="81" r="23" fill="#ffce44"/><path d="M33 86Q60 91 85 70" stroke="#ff8f39" fill="none" stroke-width="7"/>' + face(59, 76, 0.7) : ''}
      ${stage > 1 ? toy('star', 185, 62, 42) + toy('star', 177, 98, 28) : ''}
      ${stage === 3 ? toy('rocket', 121, 70, 120) : ''}`
  },
  bay(stage) {
    return `<path d="M119 100V19" stroke="#82404c" stroke-width="7"/>
      <path d="M119 19V6L153 12Z" fill="#ff3b64"/>
      ${stage > 0 ? '<path d="M111 23L57 82H111Z" fill="#ff4666" stroke="#fff9d2" stroke-width="4"/><path d="M126 22L182 82H126Z" fill="#ffdb35" stroke="#fff9d2" stroke-width="4"/>' : ''}
      <path d="M38 91H199L169 129H72Z" fill="#e45330" stroke="#a13840" stroke-width="4"/>
      <path d="M37 90H201" stroke="#ffef98" stroke-width="9"/>${face(118, 109, 0.87)}
      <path d="M12 119Q37 139 63 119T114 119T165 119T221 119L201 140H39Z" fill="#17cef1" stroke="#efffff" stroke-width="4"/>
      ${stage > 1 ? toy('fish', 32, 81, 50, 1) + toy('fish', 210, 78, 48, 2) : ''}
      ${stage > 2 ? toy('bubbles', 66, 31, 37) + toy('bubbles', 181, 27, 29, 2) : ''}`
  },
  hills(stage) {
    return `<path d="M20 128Q120 60 220 128Q112 158 20 128" fill="#2fba64"/>
      ${repeat(5, (i) => `<rect x="${80 - i * 4}" y="${24 + i * 18}" width="${80 + i * 8}" height="26" rx="14" fill="${i % 2 ? '#ffac26' : '#ffe050'}" stroke="#d47514" stroke-width="3"/>`)}
      <path d="M103 120V92C103 67 137 67 137 92V120" fill="#8b4350"/>${face(120, 55)}
      ${stage > 0 ? toy('bee', 119, 96, 42) : ''}
      ${stage > 1 ? repeat(4, (i) => toy('flower', [34, 72, 168, 208][i], 115 - (i % 2) * 12, 39)) : ''}
      ${stage === 3 ? toy('bee', 38, 45, 56) + toy('bee', 201, 47, 48) : ''}`
  },
  peaks(stage) {
    return `<ellipse cx="120" cy="126" rx="108" ry="19" fill="#f2ffff" stroke="#8acfef" stroke-width="3"/>
      ${stage ? toy('snowman', stage === 1 ? 119 : 85, 73, 131) : ''}
      ${stage > 1 ? toy('flakes', 41, 49, 36) + toy('flakes', 200, 50, 40, 1) : ''}
      ${stage === 3 ? '<g transform="translate(116 30)">' + santa(true) + '</g>' : ''}`
  },
  candy(stage, flavor) {
    return `<ellipse cx="120" cy="132" rx="105" ry="12" fill="#68e5ee" stroke="#278abf" stroke-width="4"/>
      ${repeat(
        Math.min(stage + 1, 3),
        (i) => `<g transform="translate(120 ${111 - i * 30})">
        <rect x="${-82 + 16 * i}" y="-18" width="${164 - 32 * i}" height="37" rx="10" fill="${colors[(flavor + i * 2) % 6]}" stroke="#ba3c76" stroke-width="3"/>
        <path d="M${-74 + 16 * i} -12h${148 - 32 * i}" stroke="#fff1ed" stroke-width="19" stroke-dasharray="8 11"/></g>`,
      )}
      ${face(120, 113, 0.93)}
      ${stage > 1 ? toy('candy', 42, 88, 44) + toy('candy', 197, 88, 44) : ''}
      ${stage === 3 ? repeat(3, (i) => `<path d="M${90 + 30 * i} 29v-17" stroke="#1368a1" stroke-width="8"/><ellipse cx="${90 + i * 30}" cy="7" rx="5" ry="9" fill="#ff8d19"/>`) : ''}`
  },
  canyon(stage) {
    return `<path d="M9 133H230" stroke="#9c647b" stroke-width="7"/>
      ${repeat(
        Math.min(stage + 1, 3),
        (i) => `<g transform="translate(${154 - i * 70} 92)">
        <rect width="65" height="32" rx="8" fill="${colors[[0, 2, 4][i]]}" stroke="#8c284f" stroke-width="3"/>
        ${[13, 52].map((x) => `<circle cx="${x}" cy="32" r="11" fill="#ffe15c" stroke="#3e3775" stroke-width="6"/>`).join('')}</g>`,
      )}
      <path d="M157 90V49H192V90M215 90V64" stroke="#21658e" stroke-width="10" fill="#96efff"/>
      <path d="M146 45H200" stroke="#ff5648" stroke-width="12"/>
      ${face(186, 106, 0.67)}
      ${stage > 0 ? toy('flower', 121, 74, 53) : ''}
      ${stage > 1 ? toy('cactus', 51, 61, 72) : ''}
      ${stage > 2 ? toy('flower', 174, 63, 36) : ''}`
  },
  pond(stage, note) {
    return `<ellipse cx="120" cy="106" rx="111" ry="35" fill="#21deec" stroke="#1487c3" stroke-width="4"/>
      ${repeat(3, (i) => `<ellipse cx="${48 + i * 72}" cy="${i === 1 ? 109 : 98}" rx="36" ry="13" fill="#9ced38" stroke="#079865" stroke-width="4"/>`)}
      ${stage > 0 ? repeat(5, (i) => `<circle cx="${53 + i * 33}" cy="${21 + (i % 2) * 15}" r="6" fill="#fff43e" stroke="#fff" stroke-width="3"/>`) : ''}
      ${stage > 1 ? toy('frog', 120, note === 2 || note === 3 ? 53 : 81, 74) : ''}
      ${stage === 3 ? toy('frog', 48, note < 2 ? 43 : 76, 56) + toy('frog', 192, note > 3 ? 43 : 76, 56) : ''}`
  },
  sky(stage) {
    return `<path d="M82 64L106 126H134L158 64" fill="none" stroke="#62324c" stroke-width="4"/>
      ${stage > 0 ? '<path d="M103 98C-8 -18 248 -18 137 98Z" fill="#ff527b" stroke="#be366b" stroke-width="4"/><ellipse cx="120" cy="53" rx="32" ry="46" fill="#ffdf37"/>' + face(120, 48, 1.32) : ''}
      ${stage > 1 ? toy('balloon', 43, 66, 72, 1) + toy('balloon', 199, 55, 69, 2) : ''}
      <rect x="97" y="112" width="46" height="31" rx="8" fill="#f2a138" stroke="#ab4d27" stroke-width="4"/>
      ${stage > 2 ? toy('star', 120, 125, 37) : ''}`
  },
  cave(stage, note) {
    return `<path d="M25 97H216M25 60H216" stroke="#231b6e" stroke-width="13"/>
      ${repeat(
        6,
        (i) => `<g transform="translate(${31 + i * 35} 76)">
        <rect x="-15" y="${-55 + i * 4}" width="30" height="${110 - i * 8}" rx="11" fill="${i < stage * 2 ? colors[i] : '#7664a4'}" stroke="${i === note ? '#fffeb0' : '#eaeaff'}" stroke-width="${i === note ? 6 : 2}"/>
        <circle cy="${-43 + i * 4}" r="4" fill="#fff6bf"/></g>`,
      )}
      ${stage === 3 ? toy('star', 30 + note * 35, 74, 36) : ''}`
  },
  castle(stage, note) {
    return `${repeat(stage * 2, (i) => `<path d="M${27 + i * 9} 105A${93 - i * 9} ${93 - i * 9} 0 0 1 ${213 - i * 9} 105" fill="none" stroke="${colors[i]}" stroke-width="10"/>`)}
      ${tower(31)}${tower(209)}
      <path d="M42 121H196" stroke="#ffe590" stroke-width="20"/>
      ${stage === 3 ? toy('crown', 120, 93, 64) + toy('star', 50 + 28 * note, 20 + 3 * (note - 2.5) ** 2, 32) : ''}`
  },
}
export function project(id, stage, choice = 0) {
  return `<svg viewBox="0 0 240 150" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
    ${['sky', 'peaks', 'castle'].includes(id) ? cloud : ''}${projects[id](stage, choice)}</svg>`
}
