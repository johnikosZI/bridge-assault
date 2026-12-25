import type { BuffKind, HudSnapshot, PerkId } from '../game/types';
import { marketSymbols, SVG, symbol } from './icons';

// Use the same keys for the live buttons and their entries in the paused run guide.
export function buffEntry(kind: BuffKind) {
  switch (kind) {
    case 'aegis':
    case 'chrono':
    case 'mech':
    case 'titan':
      return `effect-${kind}` as const;
    default:
      return kind;
  }
}

type Upgrade = ReturnType<typeof buffEntry> | 'perk-aegis' | 'perk-cryo' | 'fire-rate' | 'damage';
const snowflake = symbol('M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M3 11l4-2-1-4m12 14-1-4 4-2M3 13l4 2-1 4M18 5l-1 4 4 2');
export const upgradeIcons: Record<Upgrade, string> = {
  'fire-rate': SVG.fireRateLevel,
  damage: SVG.damageLevel,
  'perk-aegis': marketSymbols.paladin,
  'perk-cryo': snowflake,
  'effect-aegis': symbol('M2 18h20M3 15a9 9 0 0 1 18 0M7 14q1-4 4-4M5 21h14'),
  'effect-chrono': marketSymbols.chrono,
  'effect-mech': marketSymbols.vanguard,
  'effect-titan': symbol('M3 16l9-7 9 7v5l-9-7-9 7zM3 9l9-7 9 7'),
  bankshot: symbol('M3 20 12 4l8 13m-6-2 6 2 1-6M7 3h10'),
  ember: marketSymbols.pyromancer,
  cryoAmmo: symbol('M4 9 12 2l8 7v12H4zM12 9v9m-4-7 8 5m-8 0 8-5'),
  corrosive: marketSymbols.blight,
  piercing: symbol('M4 20 20 4m-8 1 8-1-1 8M3 7l3 3m8 8 3 3M2 13l1 1m6 6 1 1'),
  spectral: symbol('M5 21V10a7 7 0 0 1 14 0v11l-3-2-2 2-2-2-2 2-2-2zM9 10h.1M15 10h.1'),
  quake: symbol('M2 14h5l2-6 4 12 3-9 1 3h5M3 21h18'),
  helicopter: marketSymbols.helicopter,
  tank: symbol('M5 13h14a4 4 0 0 1 0 8H5a4 4 0 0 1 0-8zM5 10l2-5h7l2 5M15 7l7-3M6 17h.5m5.5 0h.5m5.5 0h.5'),
  minigun: symbol('M2 7h8l4 5-4 5H2l4-5zM12 5l6 7-6 7M17 5l6 7-6 7'),
  spread: marketSymbols.spread,
  laser: marketSymbols.laser,
  airstrike: marketSymbols.airstrike,
  sniper: symbol('M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 2v5m0 10v5M2 12h5m10 0h5M12 12h.1'),
  drone: marketSymbols.drone,
  tesla: symbol('M13 3 7 12h5l-1 8 7-10h-6zM5 4 2 10m17 10 3-6'),
  overcharge: symbol('M6 14a4 4 0 0 1 1-8 6 6 0 0 1 11 1 4 4 0 0 1 0 8M13 9l-5 7h5l-2 6 6-8h-5z'),
  meteor: symbol('M3 13 13 3m-3 18L21 10M8 11l8-8m-2 13 7-10M14 15a5 5 0 1 1-10 0 5 5 0 1 1 10 0'),
};

export const perkIcons: Record<PerkId, string> = {
  ricochet: upgradeIcons.bankshot,
  cryo: upgradeIcons['perk-cryo'],
  reinforce: SVG.squadLevel,
  aegis: upgradeIcons['perk-aegis'],
  explosive: symbol('m13 2 1 7 7-4-4 7 5 4-8-1-2 7-3-7-7 1 5-5-4-7 7 4z'),
  siphon: SVG.fireRateLevel,
  crossfire: symbol('M4 19 20 3m-7 0h7v7M4 3l5 5m6 6 5 5m0-7v7h-7'),
  precision: SVG.damageLevel,
  rescue: symbol('M9 3h6v6h6v6h-6v6H9v-6H3V9h6z'),
  escort: symbol('m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10M7 5l9 5'),
};

export function createUpgradeBar(row: HTMLElement, onInfo: (entry: Upgrade) => void) {
  const buttons = new Map<Upgrade, HTMLButtonElement>();
  let index = 0;
  row.addEventListener('keydown', event => {
    if (event.key === ' ') event.stopPropagation(); // Space activates the button, not Overdrive.
  });

  function show(id: Upgrade, name: string, value: string) {
    let button = buttons.get(id);
    if (!button) {
      button = document.createElement('button');
      button.type = 'button';
      button.dataset.upgrade = id;
      button.setAttribute('aria-controls', 'game-wiki');
      button.setAttribute('aria-haspopup', 'dialog');
      button.innerHTML = `${upgradeIcons[id]}<span></span>`;
      button.onclick = () => onInfo(id);
      buttons.set(id, button);
    }
    const current = row.children.item(index++);
    if (current !== button) row.insertBefore(button, current);
    const amount = button.lastElementChild!;
    if (amount.textContent === value) return;
    amount.textContent = value;
    amount.classList.toggle('long-value', value.length > 5);
    button.title = `${name} ${value}`;
    button.setAttribute('aria-label', `${button.title}. Pause for details`);
  }

  return (snap: HudSnapshot, showGates: boolean) => {
    index = 0;
    // Keep both targets available while Boot Camp explains them.
    if (showGates && (snap.fireRateGainPct || snap.coach?.spotUpgrades)) {
      show('fire-rate', 'Fire rate', `+${snap.fireRateGainPct}%`);
    }
    if (showGates && (snap.damageGainPct || snap.coach?.spotUpgrades)) {
      show('damage', 'Shot damage', `+${snap.damageGainPct}%`);
    }
    if (snap.aegisCharges) show('perk-aegis', 'Shield charges', `×${snap.aegisCharges}`);
    let cryo = 0;
    for (const perk of snap.activePerks) if (perk === 'cryo') cryo++;
    if (cryo) show('perk-cryo', 'Cryo upgrade', `+${cryo}`);
    for (const buff of snap.buffs) {
      show(buffEntry(buff.kind), buff.label, `${Math.ceil(buff.remaining)}s`);
    }
    while (row.childElementCount > index) row.lastElementChild!.remove();
  };
}
