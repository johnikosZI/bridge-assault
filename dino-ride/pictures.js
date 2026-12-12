const smile = `<g fill="#322252"><circle cx="39" cy="48" r="4"/><circle cx="61" cy="48" r="4"/>
  <path d="M43 57Q50 66 57 57" fill="none" stroke="#322252" stroke-width="4" stroke-linecap="round"/></g>`
const shine = '<path d="M22 2L26 14 38 18 26 22 22 34 18 22 6 18 18 14Z" fill="#fffedb"/>'
const paint = ['#ff4079', '#ff9c0e', '#ffe330', '#76e344', '#16d5fd', '#9369f9']
export const drawings = {
  drums: () =>
    '<path d="M10 37V76Q49 102 90 76V37" fill="#e03768" stroke="#572563" stroke-width="5"/><path d="M15 56L30 78 50 53 67 78 86 52" fill="none" stroke="#ffdf35" stroke-width="7"/><ellipse cx="50" cy="38" rx="41" ry="16" fill="#fffbda" stroke="#44204b" stroke-width="5"/><path d="M14 5L42 34M86 5L60 31" stroke="#2867ba" stroke-linecap="round" stroke-width="9"/>',
  flag: (i) => `<path d="M21 94V9" stroke="#7338a1" stroke-width="8" stroke-linecap="round"/>
    <circle cx="21" cy="10" r="9" fill="#ffde17" stroke="#f98c1e" stroke-width="3"/>
    <path d="M25 19Q42 9 58 18T93 16V57Q76 68 58 60T25 62Z" fill="${paint[i * 2]}" stroke="#95385f" stroke-width="4"/>
    <path d="M56 24L62 34 75 36 65 45 67 57 56 51 45 57 47 45 37 36 50 34Z" fill="#fffa9a"/>`,
  rainbow: () =>
    paint
      .map(
        (c, i) =>
          `<path d="M${5 + i * 6} 70A${45 - i * 6} ${45 - i * 6} 0 0 1 ${95 - i * 6} 70" stroke="${c}" stroke-width="7" fill="none"/>`,
      )
      .join('') +
    '<ellipse cx="21" cy="72" rx="21" ry="13" fill="white" stroke="#9fe5ff" stroke-width="3"/><ellipse cx="79" cy="72" rx="21" ry="13" fill="white" stroke="#9fe5ff" stroke-width="3"/>',
  kite: (i) => `<path d="M50 74Q77 99 90 79" stroke="#67264e" stroke-width="4" fill="none"/>
   <path d="M50 3L92 31 50 82 8 31Z" fill="${paint[i * 2]}" stroke="#642659" stroke-width="4"/>
   <path d="M50 4V78M9 31H90" stroke="#fff9c0" stroke-width="4"/>
   <g transform="translate(15 3) scale(.7)">${smile}</g>
   <path d="M69 79L86 96 87 78 67 95Z" fill="#ff4c98"/>`,
  notes: () => `<path d="M27 73V26L81 11V63" fill="none" stroke="#6737b8" stroke-width="9"/>
    <path d="M24 26L85 10V29L24 44Z" fill="#8b42ec"/>
    <ellipse cx="22" cy="76" rx="19" ry="16" fill="${paint[0]}" stroke="#6e35b3" stroke-width="4"/>
    <ellipse cx="74" cy="65" rx="19" ry="16" fill="${paint[4]}" stroke="#6e35b3" stroke-width="4"/>`,
  iceCream: (i) => `<path d="M23 46L50 98 79 46Z" fill="#fcb548" stroke="#ab531d" stroke-width="4"/>
    <path d="M37 72L60 52M46 86L71 61M60 74L39 52" stroke="#dc7926" stroke-width="3"/>
    <path d="M19 58Q2 57 13 39C14 -2 85 -2 87 39Q100 58 81 58Q72 68 61 58Q51 70 39 58Q30 68 19 58" fill="${['#ff84b7', '#ad7ffc', '#55e3df'][i]}" stroke="#9b3354" stroke-width="4"/>
    <g transform="translate(0 -12)">${smile}</g><circle cx="50" cy="9" r="8" fill="#ff303a"/>`,
  planet: () => `<circle cx="50" cy="50" r="35" fill="#ffad25" stroke="#e75a27" stroke-width="4"/>
    ${smile}<path d="M16 48C-35 107 119 48 86 29" stroke="#8654eb" stroke-width="8" stroke-linecap="round" fill="none"/>${shine}`,
  fish: (i, n) => `<path d="M35 47L6 22Q0 47 6 76L35 58" fill="#f77330" stroke="#c05425" stroke-width="4"/>
    <ellipse cx="56" cy="50" rx="39" ry="31" fill="${['#ffb315', '#25cfbb', '#ff61a8'][i]}"/>
    <path d="M40 24Q27 53 42 76" fill="none" stroke="#fff5d5" stroke-width="9"/>
    <circle cx="73" cy="42" r="8" fill="#3d1f46"/><circle cx="70" cy="40" r="3" fill="white"/>
    <path d="M65 58Q73 68 81 58" fill="none" stroke="#713049" stroke-width="4" stroke-linecap="round"/>
    ${n ? '' : '<circle cx="50" cy="50" r="47" fill="#99e6ff33" stroke="white" stroke-width="4"/><path d="M16 29Q26 13 41 13" stroke="white" stroke-width="7" fill="none" stroke-linecap="round"/>'}`,
  flakes: (
    i,
  ) => `<g fill="none" stroke="${['#3aacff', '#ac71ee', '#21bcc0'][i]}" stroke-linecap="round" stroke-width="7">
    ${Array.from({ length: 6 }, (_, i) => `<path d="M50 50V6M38 15L50 27 62 15" transform="rotate(${i * 60} 50 50)"/>`).join('')}</g>
    <circle cx="50" cy="50" r="13" fill="#fffdda" stroke="#55beff" stroke-width="4"/>`,
  frog: () => `<g fill="#79db35" stroke="#089537" stroke-width="4"><ellipse cx="50" cy="56" rx="45" ry="31"/>
    <circle cx="26" cy="31" r="18"/><circle cx="74" cy="31" r="18"/></g>
    ${[26, 74].map((x) => `<circle cx="${x}" cy="30" r="12" fill="white"/><circle cx="${x}" cy="32" r="7" fill="#1e2241"/>`).join('')}
    <path d="M24 55Q50 64 76 55Q50 99 24 55" fill="#834052"/>
    <ellipse cx="50" cy="68" rx="11" ry="4.8" fill="#ff7398"/>`,
  rocket: (_, n) => `<g transform="rotate(27 50 50)">
    <path d="M37 67Q50 ${80 + n * 14} 63 67" fill="#ff991a" stroke="#ffd41b" stroke-width="5"/>
    <path d="M36 42Q17 49 14 78L36 69H64L86 78Q83 49 64 42" fill="#fa305c"/>
    <path d="M50 3Q21 28 34 69H66Q79 28 50 3Z" fill="#e1fbff" stroke="#255eac" stroke-width="4"/>
    <path d="M34 23Q39 10 50 3Q61 10 66 23Z" fill="#ff3048"/>
    <circle cx="50" cy="40" r="12" fill="#00d8f2" stroke="#3659bc" stroke-width="5"/>
    <path d="M44 40L50 34" stroke="white" stroke-width="4" stroke-linecap="round"/>
  </g>`,
  cactus: (
    _,
    n,
  ) => `<path d="M50 82V24M50 64H33Q17 64 17 48V40M50 54H70Q83 54 83 40V33" stroke="#0fa461" stroke-linecap="round" stroke-width="22" fill="none"/>
    <path d="M30 76H70L65 95H35Z" fill="#ff883d" stroke="#cf5b28" stroke-width="4"/>
    ${[
      [50, 15],
      [16, 30],
      [84, 24],
    ]
      .slice(0, n)
      .map(([x, y]) => `<g transform="translate(${x - 16} ${y - 16}) scale(.32)">${drawings.flower()}</g>`)
      .join('')}${smile}`,

  star: () =>
    `<path d="M50 5L64 32 94 37 72 59 77 89 50 75 23 89 28 59 6 37 36 32Z" fill="#ffdc14" stroke="#f5890f" stroke-width="6"/>${smile}${shine}`,
  bubbles: (
    i,
  ) => `<circle cx="50" cy="50" r="41" fill="${['#53cdf6', '#ec8df5', '#00dfbd'][i]}" fill-opacity=".65" stroke="#fff" stroke-width="5"/>
    <path d="M21 44Q26 20 52 20M64 79Q76 74 80 60" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/>
    <circle cx="23" cy="56" r="4" fill="white"/>`,
  bee: () => `<g fill="#d6faff" stroke="#297eb5" stroke-width="3"><ellipse cx="36" cy="26" rx="16" ry="24" transform="rotate(-31 36 26)"/>
    <ellipse cx="62" cy="26" rx="16" ry="24" transform="rotate(31 62 26)"/></g>
    <ellipse cx="50" cy="56" rx="42" ry="31" fill="#ffcb16" stroke="#4a2954" stroke-width="5"/>
    <path d="M27 32Q6 54 27 80M74 32Q94 54 74 80" fill="none" stroke="#4a2954" stroke-width="8"/>${smile}`,
  snowman: (_, n) => `<g stroke="#498cca" stroke-width="3" fill="white">
    <g stroke-dasharray="5 6" fill="#88ccff55">
      <ellipse cx="50" cy="58" rx="24" ry="18"/><circle cx="50" cy="34" r="19"/>
    </g>
    <ellipse cx="50" cy="79" rx="30" ry="19"/>
    ${n >= 1 ? '<ellipse cx="50" cy="58" rx="24" ry="18"/><circle cx="50" cy="60" r="3" fill="#164274"/>' : ''}
    ${n >= 2 ? '<circle cx="50" cy="34" r="19"/><circle cx="43" cy="31" r="2.5" fill="#164274"/><circle cx="56" cy="31" r="2.5" fill="#164274"/><path d="M49 35L68 39 49 41Z" stroke="none" fill="#ff7b00"/>' : ''}
    ${n === 3 ? '<path d="M23 22H77M35 19V3H65V19" stroke="#352566" stroke-width="7" fill="#352566"/><path d="M31 48Q50 54 70 48L78 70" fill="none" stroke="#fd324f" stroke-width="8"/>' : ''}
    </g>${n < 3 ? '<circle cx="78" cy="22" r="16" fill="#188ee6"/><path d="M78 14V30M70 22H86" stroke="white" stroke-width="5" stroke-linecap="round"/>' : ''}`,
  candy:
    () => `<path d="M9 26L40 43V60L9 74 13 50Z M91 26L60 43V60L91 74 87 50Z" fill="#36dbff" stroke="#1d72a6" stroke-width="4"/>
    <circle cx="50" cy="50" r="31" fill="#ff3e82" stroke="#b71f66" stroke-width="4"/><path d="M48 51C60 41 65 64 48 64S28 32 51 32Q70 32 77 52" fill="none" stroke="white" stroke-width="8"/>`,
  flower:
    () => `${[0, 60, 120, 180, 240, 300].map((angle) => `<ellipse cx="50" cy="26" rx="16" ry="21" transform="rotate(${angle} 50 50)" fill="#ff4382" stroke="#bd275b" stroke-width="3"/>`).join('')}
    <circle cx="50" cy="50" r="23" fill="#ffeb32"/>${smile}`,
  fireflies: (
    i,
    n,
  ) => `<g fill="#bcfeff"><ellipse cx="29" cy="42" rx="16" ry="25" transform="rotate(-40 29 42)"/>
    <ellipse cx="71" cy="42" rx="16" ry="25" transform="rotate(40 71 42)"/></g>
    <circle cx="50" cy="68" r="22" fill="${n ? '#ffff35' : '#9c78fe'}" stroke="#353967" stroke-width="4"/>
    <circle cx="50" cy="39" r="22" fill="#333055"/><path d="M43 23L33 7M57 23L67 7" stroke="#333055" stroke-width="5"/>
    <g fill="white"><circle cx="42" cy="38" r="5"/><circle cx="58" cy="38" r="5"/></g>`,
  balloon: (_, n, leg) => `<g transform="translate(50 50) scale(${0.62 + n * 0.16}) translate(-50 -50)">
    <path d="M50 72Q72 82 43 98" stroke="#574695" stroke-width="3" fill="none"/>
    <path d="M50 72C3 58 10 3 50 3S97 58 50 72L57 79H43Z" fill="${['#ff3064', '#11aedf', '#ab51ed'][leg]}"/>
    <ellipse cx="33" cy="22" rx="6" ry="11" transform="rotate(40 33 22)" fill="#ffffffab"/>
    <g transform="translate(0 -10)">${smile}</g></g>`,
  crystals: (
    i,
  ) => `<path d="M50 5L86 37 72 83 49 96 19 73 14 33Z" fill="${['#24eace', '#ff5ab0', '#9e71ff'][i]}" stroke="white" stroke-width="4"/>
    <path d="M50 6L60 40 14 33Z" fill="#fff9"/><path d="M60 40L86 37 72 83 49 96Z" fill="#49158461"/>
    <path d="M36 48V71A8 7 0 1 1 32 65V46L52 42V51Z" fill="white"/>`,
  crown:
    () => `<path d="M7 28L31 47 50 15 69 47 93 28 81 83H19Z" fill="#ffdd15" stroke="#ec7c0e" stroke-width="5"/>
    <circle cx="50" cy="11" r="8" fill="#ff487c"/><circle cx="7" cy="25" r="7" fill="#28dfff"/><circle cx="93" cy="25" r="7" fill="#28dfff"/>
    <path d="M50 43L61 58 50 73 39 58Z" fill="#ff3182"/>`,
}

const pictures = new Map()
export function sprite(kind, variant) {
  const key = kind + variant
  if (!pictures.has(key)) {
    const image = new Image()
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="-8 -8 116 116" stroke-linejoin="round">' +
      drawings[kind](variant, 3, variant) +
      '</svg>'
    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
    pictures.set(key, image)
  }
  return pictures.get(key)
}
