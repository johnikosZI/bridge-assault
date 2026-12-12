import { outfit, type Finish } from './appearance.ts';
import { type Kit, type Slot } from './gear.ts';
import { classes, type Hero } from './heroes.ts';

const starter = new URL('../../rune-march/art/starter.webp', import.meta.url).href;
const ornate = new URL('../../rune-march/art/heroes.webp', import.meta.url).href;
const celestial = new URL('../../rune-march/art/celestial.webp', import.meta.url).href;

// All three paintings share this 1536 × 1024 coordinate system. Paint from
// back to front, leaving gaps for faces, fingers and the starter equipment.
const panels: Record<Hero, Record<Slot, string>> = {
  mage: {
    legs: 'M183 373L258 374 310 390 328 444 372 646 338 684 326 732 283 558 292 869 194 831 197 702 146 730 145 619 119 679 130 507 169 457Z',
    boots:
      'M151 720L200 694 197 817 207 835 190 927 121 927 122 884 145 800ZM295 693L334 632 394 678 393 795 439 927 362 928 341 787Z',
    armor: 'M226 227L279 201 310 220 327 288 287 341 260 353 251 371 262 392 226 435 182 393 192 330 192 277Z',
    shoulders:
      'M278 267L286 208 309 193 349 173 413 145 450 227 397 262 426 314 337 297 313 267ZM119 176L177 196 194 227 161 263 145 302 121 305 134 248Z',
    head: 'M153 204L195 145 180 132 182 105 210 95 270 54 319 102 314 141 355 183 306 217 273 230 299 178 291 130 278 118 267 106 243 125 217 160 189 194 197 217 159 231Z',
    hands:
      'M309 365L335 352 362 309 423 300 465 362 485 539 391 465 378 366 324 400ZM79 302L118 298 146 330 144 390 85 369Z',
    neck: 'M210 233L239 221 281 231 271 269 237 303 203 260Z',
    weapon:
      'M8 4H155L179 143 136 203 119 249 86 255 80 207 6 172ZM88 290L116 281 117 694 139 746 119 915 111 930 95 922 74 741 92 685Z',
  },
  ranger: {
    legs: 'M689 421L746 419 777 380 850 370 898 399 915 534 904 583 867 633 855 691 783 713 785 569 736 701 642 702 657 610 628 610 646 522Z',
    boots:
      'M606 732L627 668 660 639 711 600 749 673 728 736 690 815 685 858 695 933 602 935 627 838 629 760ZM775 745L809 670 850 659 882 609 891 679 866 764 865 815 881 862 945 884 951 919 803 917 808 860 800 804Z',
    armor:
      'M692 214L724 207 740 280 763 289 773 222 811 213 844 243 850 337 874 404 810 391 765 403 750 372 724 378 708 319 686 305Z M512 467L584 340 632 379 691 423 647 558 610 765 568 854 512 773Z',
    shoulders:
      'M532 265L590 201 673 179 721 192 734 232 703 277 661 311 651 291 641 286 620 286 612 302 605 282 598 294 561 288ZM807 210L875 175 910 272 889 321 855 301 828 261Z',
    head: 'M652 186L706 74 760 58 814 59 842 155 838 201 810 232 790 216 792 179 816 129 800 99 774 95 746 129 721 181 731 209Z',
    hands:
      'M578 332L599 335 616 318 651 311 696 377 723 378 711 420 663 411 599 383ZM861 383L879 355 911 343 928 361 936 410 873 419Z',
    neck: 'M779 238L802 216 827 236 828 262 810 292 787 263Z',
    weapon:
      'M841 51L878 32 925 46 934 78 908 96 932 131 978 168 993 264 986 305 958 354 936 355 912 321 912 284 942 242 929 192 898 145 872 121ZM937 406L962 405 976 446 1008 464 1008 558 966 671 935 753 921 803 931 844 956 852 943 887 914 878 886 791 886 741 930 646 962 547 949 501 926 476Z',
  },
  paladin: {
    legs: 'M1131 627L1169 505 1188 506 1188 692 1140 709ZM1226 492L1261 449 1309 435 1412 449 1465 573 1479 672 1424 711 1386 751 1311 693 1300 610 1228 632Z',
    boots:
      'M1073 924L1115 742 1142 619 1193 613 1196 802 1167 832 1166 899 1183 919 1182 934ZM1228 612L1263 603 1303 644 1288 700 1232 701ZM1330 743L1380 727 1486 638 1471 790 1532 899 1526 925 1349 919Z',
    armor:
      'M1191 345L1255 274 1285 356 1302 340 1301 292 1339 321 1376 397 1403 373 1403 321 1434 375 1436 467 1363 443 1270 445 1241 429 1207 416Z',
    shoulders:
      'M1036 366L1034 256 1082 209 1133 158 1195 160 1233 206 1252 238 1253 299 1195 379 1150 341 1089 354 1048 384ZM1348 211L1388 185 1430 207 1505 277 1510 319 1495 410 1430 381 1426 352 1441 321 1398 257Z',
    head: 'M1194 113L1231 64 1244 115 1254 130 1287 113 1303 78 1324 113 1338 128 1351 79 1366 138 1350 191 1339 201 1326 166 1312 157 1290 146 1275 157 1279 209 1246 195 1192 163Z',
    hands:
      'M1054 390L1108 339 1188 356 1237 421 1182 454 1155 497 1061 452ZM1432 432L1497 390 1535 457 1525 568 1495 507 1451 511Z',
    neck: 'M1310 387L1371 355 1423 390 1412 435 1379 457 1339 431Z',
    weapon:
      'M1170 501L1195 493 1228 490 1235 515 1226 542 1239 705 1329 715 1342 857 1277 923 1177 918 1082 878 1111 731 1188 701 1192 536Z',
  },
};

// Dye the shadows and midtones, retaining a little of the original painting
// and the bright specular edges. Use sRGB to match the model's vertex colors.
function enamel(id: string, piece: Finish) {
  const shadow = ((piece.enamel >> 2) & 0x3f3f3f) + 0x070c1c;
  const ramp = [0x040715, shadow, piece.enamel, piece.light, piece.trim, 0xffffff];
  const channels = ['R', 'G', 'B'].map((name, i) => {
    const table = ramp.map((color) => (((color >> (16 - 8 * i)) & 255) / 255).toFixed(3)).join(' ');
    return `<feFunc${name} type="table" tableValues="${table}"/>`;
  });
  const weight = 0.56 + piece.level * 0.012;
  return `<filter id="${id}" color-interpolation-filters="sRGB">
    <feColorMatrix type="saturate" values="0"/>
    <feComponentTransfer>${channels.join('')}</feComponentTransfer>
    <feComposite in2="SourceGraphic" operator="arithmetic" k2="${weight}" k3="${1 - weight}"/>
  </filter>`;
}

// A separate faceted stone keeps a necklace readable even with a matching breastplate.
function pendant(hero: Hero, piece: Finish) {
  const [x, y, size] =
    hero === 'paladin'
      ? [1377, 402, 1.3]
      : hero === 'ranger'
        ? [806, 253, 0.91]
        : [237, piece.tier >= 2 ? 265 : 246, 1];
  const hex = (color: number) => '#' + color.toString(16).padStart(6, '0');
  return `<g transform="translate(${x} ${y}) scale(${size})">
    <path d="M0 -24L18 0 0 25 -18 0Z" fill="${hex(piece.enamel)}" stroke="${hex(piece.trim)}" stroke-width="3"/>
    <path d="M0 -21L16 0 0 22 4 0ZM0 -21L-16 0 4 0Z" fill="${hex(piece.light)}"/>
    <path d="M-6 -23L-3 -10 9 -7 -3 -5 -6 7 -9 -5 -21 -7 -9 -10Z" fill="#fffdf4"/>
  </g>`;
}

export function portrait(kit: Kit) {
  const gear = outfit(kit);
  const masks = panels[kit.hero];
  const painting = (src: string) => `<image width="1536" height="1024" href="${src}"/>`;
  const layers = [painting(starter), '<defs><filter id="edge"><feGaussianBlur stdDeviation="5"/></filter></defs>'];
  for (const slot of Object.keys(masks) as Slot[]) {
    const piece = gear[slot];
    if (!piece) continue;
    const hoodOrPendant = kit.hero === 'ranger' && (slot === 'head' || slot === 'neck');
    const src = hoodOrPendant || piece.tier >= 2 ? celestial : ornate;
    // Borin holds his maul in front of one boot. Reflect the other
    // greave underneath so an empty weapon slot never shows a gold maul.
    const greave =
      kit.hero === 'paladin' && slot === 'boots'
        ? `<clipPath id="greave"><path d="M1060 716H1199V938H1060Z"/></clipPath>
         <g clip-path="url(#greave)"><g transform="translate(2604 0) scale(-1 1)">${painting(src)}</g></g>`
        : '';
    layers.push(`<defs><mask id="cut-${slot}"><path d="${masks[slot]}" fill="white" filter="url(#edge)"/></mask>${enamel('dye-' + slot, piece)}</defs>
      <g mask="url(#cut-${slot})" data-slot="${slot}"><g filter="url(#dye-${slot})">${painting(src)}${greave}</g></g>`);
  }
  if (gear.neck) layers.push(pendant(kit.hero, gear.neck));
  return `<svg class="portrait" aria-hidden="true" viewBox="${classes.indexOf(kit.hero) * 512} 0 512 1024">${layers.join('')}</svg>`;
}
