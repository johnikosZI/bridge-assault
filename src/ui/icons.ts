/** Crisp inline SVG icon library — replaces inconsistent OS emojis across iOS/Android/Desktop. */

export const SVG = {
  present: '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#a9182b" d="M7 22h34v20a3 3 0 0 1-3 3H10a3 3 0 0 1-3-3z"/><path fill="#d62839" d="M7 22h17v23H10a3 3 0 0 1-3-3z"/><path fill="#ee4356" d="M4 14h40v9H4z"/><path fill="#fff1dc" d="M20 14h8v31h-8z"/><path fill="#ffce5c" d="M24 14C10 15 7 4 14 3c5-.6 8 5 10 11zm0 0C38 15 41 4 34 3c-5-.6-8 5-10 11z"/><path fill="#b8791f" d="M22 13c-6 0-9-3-8-6 2-2 6 1 8 6zm4 0c6 0 9-3 8-6-2-2-6 1-8 6z"/></svg>',
  keep: '<svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><path d="M15 2h2v8h-2zm2 0h10l-3 3 3 3H17zM2 11h3v3h3v-3h3v6h2v-6h6v6h2v-6h3v3h3v-3h3v18H20v-5a4 4 0 0 0-8 0v5H2z"/></svg>',
  squadLevel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="9" cy="8" r="3.5"/><path d="M2 20v-1a7 6 0 0 1 14 0v1M16 5a3.5 3.5 0 0 1 0 6.5M18 14q4 1 4 6"/></svg>',
  damageLevel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg>',
  fireRateLevel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M14 2 4 14h7l-1 8L20 9h-7z"/></svg>',
  soundOn: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`,
  soundOff: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`,
  pause: `<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4.5" height="14" rx="1.4"/><rect x="13.5" y="5" width="4.5" height="14" rx="1.4"/></svg>`,
  settings: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
  play: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.8v14.4c0 .9 1 1.4 1.7.9l11.2-7.2c.7-.4.7-1.4 0-1.8L8.7 3.9C8 3.4 7 3.9 7 4.8z"/></svg>`,
  market: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>`,
  worlds: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg>`,
  chevronLeft: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>`,
  chevronRight: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>`,
  lock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`,
  close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
  iosShare: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>`,
  plusSquare: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="4"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>`,
  phone: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2" width="14" height="20" rx="3"/><line x1="12" y1="18" x2="12.01" y2="18" stroke-width="2.6"/></svg>`,
  home: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5"/></svg>`,
  infinity: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M18.178 8c5.096 0 5.096 8 0 8-5.095 0-7.133-8-12.739-8-4.585 0-4.585 8 0 8 5.606 0 7.644-8 12.74-8z"/></svg>`,
  bootCamp: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10L12 5 2 10l10 5 10-5z"/><path d="M6 12v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5"/></svg>`,
  reset: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"/></svg>`,
} as const;

// Shared line symbols for the Market and combat HUD.
export function symbol(path: string) {
  return `<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true"><path d="${path}"/></svg>`;
}
const flame = symbol('M13 2c1 6-5 6-3 11-3-1-3-4-3-4C0 18 8 22 12 22c9 0 11-10 1-20ZM9 21q-2-4 3-7 5 5 2 7');
const shield = symbol('m12 2 9 4-1 8q-2 5-8 8-6-3-8-8L3 6zM8 11l3 3 5-5');
export const marketSymbols = {
  vanguard: symbol('M4 7h16l2 6-3 7H5l-3-7zM12 7V3M8 12v2m8-2v2M10 17h4'),
  paladin: shield,
  pyromancer: flame,
  chrono: symbol('M8 3h8m-4 0v3a8 8 0 1 0 .1 0m0 8 3-4M4 5l2 2m14-2-2 2'),
  warden: symbol('M9 3h6M12 3v3m-5 4 5-4 5 4v9H7zM7 19h10M12 11v4'),
  breaker: symbol('M12 6v15M5 13c0 5 3 8 7 8s7-3 7-8M8 9h8M12 2a2 2 0 1 1 0 4 2 2 0 0 1 0-4'),
  blight: symbol('M9 2h6m-5 0v7L3 20q0 2 2 2h14q2 0 2-2L14 9V2M7 14q3-2 6 0t4 0'),
  helicopter: symbol('M5 4h14m-7 0v5M2 8l2 5h5l3-4h6q4 2 4 7H11l-2-3m5 3v4m5-4v4m-8 0h11'),
  minigun: flame,
  tank: shield,
  spread: symbol('M12 20V3m-3 3 3-3 3 3M8 18 3 9v5m0-5 5 1m8 8 5-9v5m0-5-5 1'),
  laser: symbol('M12 3v2m0 14v2m-9-9h2m14 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2M12 8a4 4 0 1 0 .01 0'),
  drone: symbol('M5 11a7 7 0 0 1 14 0m-14 0h14q6 2 0 5H5q-6-3 0-5ZM6 19l-1 2m7-2v2m6-2 1 2'),
  sniper: SVG.damageLevel,
  airstrike: symbol('M3 14v-3l7-4 1-4q1-2 2 0l1 4 7 4v3l-7-2-1 5 3 2v2l-4-1-4 1v-2l3-2-1-5z'),
  tesla: SVG.fireRateLevel,
};
