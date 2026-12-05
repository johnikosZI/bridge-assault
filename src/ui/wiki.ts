import { WEAPON_CATALOG } from '../game/marketplace';
import { COMMANDER_CATALOG, PERK_CATALOG, getCommanderLevel, getPaladinDomeDuration } from '../game/progression';
import type { PerkId, SaveData, SuperWeaponKind } from '../game/types';
import { SVG } from './icons';

const sections = ['Perks', 'Weapons', 'Commanders', 'Field basics'] as const;
type Section = typeof sections[number];
type Entry = { id?: string; name: string; text: string };

const weaponText: Record<SuperWeaponKind, string> = {
  helicopter: 'A chopper follows your squad and fires twin guns and rockets until its timer ends.',
  tank: 'A tank joins your squad for a short time. Its shells hit enemies around the point of impact.',
  minigun: 'Your squad fires faster and hits harder for 9 seconds. Each Market upgrade adds 1.5 seconds. Another pickup refreshes the timer.',
  spread: 'Your squad fires a three-way volley for the rest of the run, covering the lanes to either side.',
  laser: 'A sustained beam pierces targets along your lane. Steer to sweep it across the bridge.',
  drone: 'Two drones flank your squad and aim at targets on their own until their timer ends.',
  sniper: 'Adds piercing railgun shots for the rest of the run. They pass through blockers and deal extra damage to bosses.',
  airstrike: 'Calls in a jet that drops eight bombs across the bridge.',
  tesla: 'Lightning jumps between nearby targets, damaging several with one discharge.',
};

const basics: Entry[] = [
  { name: 'Squad gates', text: 'Steer through a gate to apply the number on its sign. Addition and multiplication change your troop count. Fire rate and damage gates change how your squad shoots.' },
  { name: 'Mystery gates & jackpots', text: 'Shoot a cycling mystery gate to change its prize. Move your fire away to hold the prize, then cross to collect it. A jackpot sign shows how much gold it pays.' },
  { name: 'Weapon caches', text: 'Shoot the barrels until the cache breaks, then steer into the pickup. Crashing into intact barrels costs troops and destroys the reward.' },
  { name: 'Defense line', text: 'Watch for enemies getting past you in every lane. A group that crosses the line behind your squad costs troops. Aegis can absorb the breach.' },
  { name: 'Overdrive', text: 'When the meter is full, tap the ultimate button to use your commander’s ability.' },
  { name: 'Perk drafts', text: 'Defeat a mid-boss to choose one of three perks. You can spend gold once per draft to replace all three choices. A reroll costs 50 G on stage 1 and rises by 25 G per stage or Endless wave. Picks last for this run. Picking the same perk again strengthens its effect or adds a shield charge.' },
];

function entriesFor(section: Section, save: SaveData): Entry[] {
  switch (section) {
    case 'Perks': {
      const dome = getPaladinDomeDuration(getCommanderLevel(save, 'paladin'));
      const text: Record<PerkId, string> = {
        aegis: `Each pick banks one charge. A hit or a group crossing the defense line spends one charge and costs zero troops. Paladin’s Overdrive instead protects you for ${dome}s and saves your charges while the Dome is active. Gate penalties still apply.`,
        cryo: 'Your rounds leave blue trails with ice-white tips. A hit slows its target by 25% for 2.5 seconds. Each extra pick adds 10 percentage points of slow (up to 55%) and half a second of chill.',
        ricochet: 'Rifle and minigun hits can send a round bouncing toward another target. Extra picks increase the chance of a bounce.',
        reinforce: 'Gain one troop every 12 kills. Extra picks reduce the number of kills needed, down to five.',
        explosive: 'Every eighth shot explodes and damages nearby targets. Extra picks bring the blasts closer together, down to every third shot.',
        siphon: 'Each pick increases the rate at which your Overdrive meter charges by 35% of its base rate.',
      };
      return PERK_CATALOG.map(p => ({ id: p.id, name: p.name, text: text[p.id] }));
    }
    case 'Weapons':
      return WEAPON_CATALOG.map(w => ({ name: w.name, text: weaponText[w.kind] }));
    case 'Commanders':
      return COMMANDER_CATALOG.map(c => {
        const level = getCommanderLevel(save, c.id);
        return { name: `${c.name} · Lv.${level}`, text: `${c.passive(level)}. ${c.ultName} — ${c.describeUltimate(level)}` };
      });
    case 'Field basics':
      return basics;
  }
}

export function createWiki(save: SaveData) {
  const dialog = document.querySelector<HTMLDialogElement>('#game-wiki')!;
  const close = document.getElementById('wiki-close')!;
  const controls = document.getElementById('wiki-sections')!;
  const entries = document.getElementById('wiki-entries')!;
  let returnFocus: HTMLElement;
  close.innerHTML = SVG.close;
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => returnFocus.focus());

  function showSection(section: Section) {
    for (const button of controls.children) {
      button.setAttribute('aria-pressed', String(button.textContent === section));
    }
    entries.setAttribute('aria-label', section);
    entries.replaceChildren();
    for (const entry of entriesFor(section, save)) {
      const article = document.createElement('article');
      const title = document.createElement('h3');
      const body = document.createElement('p');
      if (entry.id) title.id = `wiki-${entry.id}`;
      title.textContent = entry.name;
      body.textContent = entry.text;
      article.append(title, body);
      entries.append(article);
    }
    entries.scrollTop = 0;
  }

  for (const section of sections) {
    const button = document.createElement('button');
    button.textContent = section;
    button.setAttribute('aria-controls', entries.id);
    button.addEventListener('click', () => showSection(section));
    controls.append(button);
  }

  return (perk: PerkId | undefined, opener: HTMLElement) => {
    returnFocus = opener;
    showSection('Perks');
    dialog.showModal();
    if (perk) {
      const heading = document.getElementById(`wiki-${perk}`)!;
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
      heading.scrollIntoView({ block: 'start' });
    }
  };
}
