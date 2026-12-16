const shapes = {
  power: '<path fill="#fff841" d="M24 2L6 28H20L14 46L43 17H28L36 2Z"/>',
  laugh:
    '<circle cx="24" cy="24" r="21" fill="#ffe55b"/><path fill="none" d="M10 19Q15 10 20 19M28 19Q33 10 38 19"/><path fill="#33164a" d="M10 25Q24 29 38 25C33 45 15 45 10 25Z"/><path stroke="none" fill="#ff5795" d="M17 34Q24 29 31 34Q24 40 17 34"/>',
  star: '<path fill="#ffdd32" d="M24 2L31 16L46 18L35 29L38 45L24 37L10 45L13 29L2 18L17 16Z"/>',
  play: '<path fill="currentColor" d="M10 6Q10 1 15 4L42 21Q46 24 42 27L15 44Q10 47 10 42Z"/>',
  tools:
    '<path fill="#dbffff" d="M6 38L26 18Q24 3 40 4L32 12L36 16L44 8Q47 24 30 23L12 43Z"/><path fill="#ffcb37" d="M6 4L14 7L21 17L17 21L6 13ZM17 26L26 17L43 34Q46 47 34 43Z"/>',
  flag: '<path d="M7 43L12 5Q20 1 28 6Q35 11 45 7L42 31Q33 35 24 30Q18 26 9 29Z"/><path fill="#231239" stroke="none" d="M13 7H23V17H13ZM23 17H33V28H23ZM33 9H43V19H33Z"/>',
  back: '<path d="M21 5L3 23L21 42V31H44V15H21Z"/>',
  left: '<path d="M32 4L9 24L32 44L40 35L26 24L40 13Z"/>',
  right: '<path d="M16 4L39 24L16 44L8 35L22 24L8 13Z"/>',
  pause: '<rect x="9" y="6" width="11" height="36" rx="3"/><rect x="28" y="6" width="11" height="36" rx="3"/>',
  on: '<path d="M3 16H12L25 6V42L12 32H3Z"/><path stroke="white" fill="none" stroke-width="4" d="M31 16Q38 24 31 32M37 10Q50 24 37 38"/>',
  off: '<path d="M3 16H12L25 6V42L12 32H3Z"/><path stroke="#ff7aa8" stroke-width="5" d="M31 17L44 31M44 17L31 31"/>',
  hop: '<path d="M4 25L24 4L44 25H32V43H16V25Z"/>',
  stop: '<rect x="7" y="7" width="34" height="34" rx="6"/>',
  gas: '<path d="M2 22L24 2L46 22L35 25L24 15L13 25ZM2 42L24 22L46 42L35 45L24 35L13 45Z"/>',
  tilt: '<g transform="rotate(24 24 24)"><rect x="12" y="3" width="24" height="42" rx="5"/><rect fill="#51cfff" x="16" y="8" width="16" height="28" rx="2"/></g><path d="M4 6L16 9L6 17ZM44 42L32 39L42 31Z"/>',
  home: '<path d="M3 22L24 3L45 22H39V43H29V29H19V43H9V22Z"/>',
  monster:
    '<path fill="#baff28" d="M3 5L14 15Q24 9 34 15L45 5L41 27Q44 44 24 44Q4 44 7 27Z"/><path d="M10 21L21 26L13 29ZM38 21L27 26L35 29Z M15 35Q24 41 33 35"/>',
  paint:
    '<path fill="#ff70c3" d="M24 2Q6 22 6 30A18 16 0 0 0 42 30Q42 22 24 2Z"/><path stroke="white" stroke-width="5" d="M14 31L17 24"/>',
  wheel:
    '<circle cx="24" cy="24" r="21" fill="#524a75"/><circle cx="24" cy="24" r="14"/><circle cx="24" cy="24" r="6" fill="#ff9921"/>',
  body: '<path fill="#38e2ff" d="M3 18H19V8H34L44 21V35H3Z"/><circle cx="12" cy="35" r="7"/><circle cx="35" cy="35" r="7"/>',
};
export function icon(name) {
  return (
    '<svg viewBox="0 0 48 48" fill="white" stroke="#1a1032" stroke-linejoin="round" stroke-linecap="round" stroke-width="3" aria-hidden="true">' +
    shapes[name] +
    '</svg>'
  );
}
