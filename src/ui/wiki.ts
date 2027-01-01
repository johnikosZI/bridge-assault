import { MASTERIES, hasAmmo } from '../game/mastery';
import { WEAPON_CATALOG } from '../game/marketplace';
import { COMMANDER_CATALOG, PERK_CATALOG, PERK_PAIRS, activePairs, getCommanderLevel, getPaladinDomeDuration } from '../game/progression';
import type { HudSnapshot, PerkId, SaveData, SuperWeaponKind } from '../game/types';
import { marketSymbols, SVG, symbol } from './icons';
import { forMouse } from './pc';
import { buffEntry, perkIcons, upgradeIcons } from './upgradeBar';

const sections = ['Perks', 'Weapons', 'Commanders', 'Field basics'] as const;
type Section = typeof sections[number];
type Entry = { id: string; icon: string; name: string; text: string };

const weaponText: Record<SuperWeaponKind, string> = {
  helicopter: 'A chopper follows your squad and fires twin guns and rockets until its timer ends.',
  tank: 'A tank joins your squad for a short time. Its shells hit enemies around the point of impact.',
  minigun: 'Your squad fires faster and hits harder for 9 seconds. Each Market upgrade adds 1.5 seconds. Another pickup refreshes the timer.',
  spread: 'For 12 seconds, your squad fires three rounds per volley, covering the lanes to either side. Each Market upgrade adds 1.5 seconds.',
  laser: 'Sweep a piercing beam across lanes for 4 seconds. Each Market upgrade adds half a second, up to 6 seconds.',
  drone: 'Two drones flank your squad and aim at targets on their own until their timer ends.',
  sniper: 'For 12 seconds, piercing shots pass through blockers and deal extra damage to bosses. Each Market upgrade adds 1.5 seconds.',
  airstrike: 'Calls in a jet that drops eight bombs across the bridge.',
  tesla: 'Lightning jumps between nearby targets, damaging several with one discharge.',
};

const basics: Entry[] = [
  { id: 'spore-blooms', icon: '✺', name: 'Acid pools', text: 'Enter an amber pool to fire double-damage corrosive rounds. Get out within half a second to avoid losing troops. Moving pools shift lanes once. In the Blight Overlord contract, shoot through its vent to break its armor.' },
  { id: 'fire-rate', icon: SVG.fireRateLevel, name: 'Fire rate', text: 'Each fire rate gate adds its percentage to your firing speed for this run. The bonuses stack and reset when you start another run. Your Market upgrades stay.' },
  { id: 'damage', icon: SVG.damageLevel, name: 'Shot damage', text: 'Damage gates increase the damage of each shot for this run. Two +20% gates give you +40% damage. Your Market upgrades stay when the run ends.' },
  { id: 'gates', icon: '✚', name: 'Squad gates', text: 'Addition and multiplication gates change your troop count. Damage and fire rate gates roll a bonus for each sign. The percentage you collect boosts your squad for the rest of the run. Bonuses to the same stat add together.' },
  { id: 'crowns', icon: '♛', name: 'Crown route', text: 'From Stage 2, three gates carry golden crowns. The normal gate effect still applies, so charge red gates before crossing. Win with one crown for 15 G, two for 30 G or all three for 100 G and a gold keep on the map.' },
  { id: 'veterans', icon: '⚑', name: 'Returning veterans', text: 'Each captured keep sends veterans to the next numbered stage. Finish with 1, 25 or 50 troops to send 1, 2 or 3 veterans. Your best finish counts on every attempt. Replays can improve the guard up to three. These troops are separate from your Market upgrades.' },
  { id: 'mystery', icon: symbol('M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2zM7 7h.3m4.6 5h.3m4.5 5h.3'), name: 'Mystery gates & jackpots', text: 'Shoot a cycling mystery gate to change its prize. Move your fire away to hold the prize, then cross to collect it. A jackpot sign shows how much gold it pays.' },
  { id: 'caches', icon: perkIcons.escort, name: 'Weapon caches', text: 'Shoot the barrels until the cache breaks, then steer into the pickup. You carry one weapon or support pickup at a time. Collecting another replaces it, so steer past a cache to keep your current one. Boss perks and commander abilities work alongside your pickup. Crashing into intact barrels costs troops and destroys the reward.' },
  { id: 'frost', icon: perkIcons.cryo, name: 'Frostbite Peaks', text: 'Sliding blocks cross the bridge and bounce once off a rail. Against the Frost Dreadnought, line up with the fallen icicle and dodge when its horns flash. A crash exposes its armor for double damage. Against the Glacial Sovereign, the gold line shows where the disc will bank and the orange line shows its return path.' },
  { id: 'defense', icon: symbol('M2 6h20v9H2zM5 15v5m14-5v5M3 13l5-7m-1 9 7-9m-1 9 7-9'), name: 'Defense line', text: 'Watch for enemies getting past you in every lane. A group that crosses the line behind your squad costs troops. Aegis can absorb the breach.' },
  { id: 'artillery', icon: '◎', name: 'Artillery', text: 'Six seconds in one spot draws an artillery strike. Move clear before the purple ring fills. Hits on a charge gate, spinning mystery gate, cache, keg or hostile turret reset the targeting timer.' },
  { id: 'boss-relief', icon: '✚', name: 'Boss reinforcements', text: 'When a campaign boss stops the bridge, a depleted squad gains up to six troops every five seconds. Relief stops at 24 troops in World 1, with six more per world.' },
  { id: 'overdrive', icon: SVG.fireRateLevel, name: 'Overdrive', text: forMouse('When the meter is full, tap the ultimate button to use your commander’s ability.') },
  { id: 'drafts', icon: symbol('M3 6h12v15H3zM7 3h12v15M7 13h4M9 11v4'), name: 'Perk drafts', text: 'Defeat a mid-boss to choose one of three perks. You can spend gold once per draft to replace all three choices. A reroll costs 50 G on stage 1 and rises by 25 G per stage or Endless wave. Picks last for this run. Picking the same perk again strengthens its effect or adds a shield charge.' },
  { id: 'greed', icon: '♛', name: 'Greed gates', text: 'A horned black and gold gate triples your squad, up to the limit on its sign. In return the next boss has double health and hits harder. A second gate makes it four times. Beat that boss for a gold jackpot, or cross a cash-out gate to trade the extra troops for a smaller sum and lift the curse. Greed gates appear from World 6 and in Endless from wave 4, but never on the Daily Bridge.' },
];

function entriesFor(section: Section, save: SaveData): Entry[] {
  const dome = getPaladinDomeDuration(getCommanderLevel(save, 'paladin'));
  switch (section) {
    case 'Perks': {
      const text: Record<PerkId, string> = {
        aegis: `Each pick banks one charge. A hit or a group crossing the defense line spends one charge and costs zero troops. Paladin’s Overdrive instead protects you for ${dome}s and saves your charges while the Dome is active. Gate penalties still apply.`,
        cryo: 'Open the chest in Glacier Narrows to unlock Cryo Ammo for caches and this perk for drafts. Collected Cryo rounds start with a 25% slow for 2.5 seconds. Each perk pick adds 10 percentage points of slow (up to 55%) and half a second of chill.',
        ricochet: 'Rifle and minigun hits can send a round bouncing toward another target. Extra picks increase the chance of a bounce.',
        reinforce: 'Gain one troop every 12 kills. Extra picks reduce the number of kills needed, down to five.',
        explosive: 'Every eighth shot explodes and damages nearby targets. Extra picks bring the blasts closer together, down to every third shot.',
        siphon: 'Each pick increases the rate at which your Overdrive meter charges by 35% of its base rate.',
        crossfire: 'Hug either rail to send an extra shot across the bridge with each volley. Each pick adds 30% of a regular round’s damage to the diagonal shot.',
        precision: 'Pass through the middle third of a full-size blue gate. Each pick adds eight percentage points to your available Overdrive meter. The small +1 gates do not trigger it.',
        rescue: 'Earn a Close Call by dodging a marked blast or slam at the last second. Two troops join your squad for each pick.',
        escort: 'Steer into a pickup from a broken cache. Each pick adds three troops when you collect the weapon or ammo.',
      };
      const nameOf = (id: PerkId) => PERK_CATALOG.find(p => p.id === id)!.name;
      return PERK_CATALOG.map<Entry>(p => ({ id: `perk-${p.id}`, icon: perkIcons[p.id], name: p.name, text: text[p.id] }))
        .concat(PERK_PAIRS.map(p => ({
          id: `pair-${p.id}`, icon: perkIcons[p.perks[0]], name: `Pair: ${p.name}`,
          text: `Hold ${nameOf(p.perks[0])} and ${nameOf(p.perks[1])} in the same run. ${p.desc} Campaign stages offer one perk at most, so pairs come together in Endless.`,
        })));
    }
    case 'Weapons':
      return WEAPON_CATALOG.map<Entry>(w => ({ id: w.kind, icon: w.icon, name: w.name, text: weaponText[w.kind] })).concat(MASTERIES.map(m => ({ id: m.ammo, icon: '◆', name: m.label, text: m.effect + ' Collect from a cache for 12 seconds. ' + (hasAmmo(save, m.ammo) ? 'Mastered.' : 'Open the chest in ' + m.name + '.') })));
    case 'Commanders':
      return [...COMMANDER_CATALOG].sort((a, b) => a.bossStage - b.bossStage).map(c => {
        const level = getCommanderLevel(save, c.id);
        return { id: `commander-${c.id}`, icon: marketSymbols[c.id], name: c.name, text: `${save.unlockedCommanders.includes(c.id) ? 'Recruited · Lv. ' + level : 'Defeat stage ' + c.bossStage + ' to recruit'} · ${c.passive(level).replace(/\.$/, '')}. ${c.ultName} — ${c.describeUltimate(level)}` };
      });
    case 'Field basics':
      return [...basics,
        { id: 'meteor', icon: '☄️', name: 'Meteor Strike', text: 'A short barrage of meteors targets enemies ahead. It occupies the pickup slot until the last impact.' },
        { id: 'overcharge', icon: '🌩️', name: 'Tesla Overcharge', text: 'Cross a mystery gate showing Tesla Overcharge to fire faster violet chain lightning for 8 seconds.' },
        { id: 'effect-aegis', icon: '🛡️', name: 'Aegis Dome', text: `Paladin’s dome blocks every hit and defense-line breach for ${dome}s. Your Shield charges stay banked until it expires.` },
        { id: 'effect-chrono', icon: '⏱️', name: 'Bullet Time', text: 'Chrono slows enemy movement and speeds up squad fire.' },
        { id: 'effect-mech', icon: '🤖', name: 'Titan Mech', text: 'The mech fights beside your squad with plasma cannons and rockets.' },
        { id: 'effect-titan', icon: '🦾', name: 'Titan Squad', text: 'The mystery gate turns your troops into giants and doubles their damage while active.' },
        { id: 'ion', icon: marketSymbols.laser, name: 'Ion Cannon', text: 'The ion beam sweeps out across the bridge and back, hitting every lane.' },
        { id: 'napalm', icon: marketSymbols.pyromancer, name: 'Napalm Wall', text: 'A wall of fire sweeps every lane and leaves enemies burning.' },
        { id: 'muster', icon: marketSymbols.warden, name: 'Midnight Muster', text: 'Gravewarden’s ghosts rise behind your squad and charge up every lane. Each enemy, cache and barricade in their path is hit once.' },
        { id: 'fist', icon: marketSymbols.breaker, name: 'Titan Fist', text: 'Titanbreaker’s fist lands on a boss first, then on the giant with the most health. The blow throws smaller enemies back, breaks barricades and does half damage further out.' },
        { id: 'fever', icon: marketSymbols.pyromancer, name: 'Fever Mode', text: 'Your combo grants quadruple gold and 25% more damage while Fever is active.' },
      ];
  }
}

function runItems(snap: HudSnapshot, save: SaveData, selected?: string): Map<string, string> {
  const items = new Map<string, string>();
  if (snap.fireRateGainPct || selected === 'fire-rate') items.set('fire-rate', `+${snap.fireRateGainPct}%`);
  if (snap.damageGainPct || selected === 'damage') items.set('damage', `+${snap.damageGainPct}%`);
  const stacks = new Map<PerkId, number>();
  for (const id of snap.activePerks) stacks.set(id, (stacks.get(id) ?? 0) + 1);
  for (const [id, count] of stacks) {
    if (id !== 'aegis') items.set(`perk-${id}`, `${count} stack${count === 1 ? '' : 's'}`);
  }
  for (const pair of activePairs(Object.fromEntries(stacks))) items.set(`pair-${pair.id}`, 'Active');
  if (snap.aegisCharges) {
    items.set('perk-aegis', `${snap.aegisCharges} charge${snap.aegisCharges === 1 ? '' : 's'}`);
  }
  const secondsLeft = (value: number) => `${Math.ceil(value)} s left`;
  for (const buff of snap.buffs) {
    items.set(buffEntry(buff.kind), secondsLeft(buff.remaining));
  }
  if (snap.ionActive) items.set('ion', 'Active');
  if (snap.napalmActive) items.set('napalm', 'Active');
  if (snap.fever) items.set('fever', 'Active');
  if (snap.commanderId) items.set(`commander-${snap.commanderId}`, `Lv. ${getCommanderLevel(save, snap.commanderId)}`);
  return items;
}

export function createWiki(save: SaveData) {
  const dialog = document.querySelector<HTMLDialogElement>('#game-wiki')!;
  const close = document.getElementById('wiki-close')!;
  const loadout = document.querySelector<HTMLButtonElement>('#guide-loadout')!;
  const library = document.querySelector<HTMLButtonElement>('#guide-library')!;
  const content = document.getElementById('wiki-entries')!;
  const context = document.getElementById('guide-context')!;
  let returnFocus: HTMLElement;
  let catalog: (Entry & { section: Section })[] = [];
  let items = new Map<string, string>();
  let selected: string | undefined;

  close.innerHTML = SVG.close;
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => returnFocus.focus());

  function rows(entries: Entry[]): string {
    return entries.map(e => `<details class="guide-row"><summary><span aria-hidden="true">${e.icon}</span>${e.name}</summary><p>${e.text}</p></details>`).join('');
  }

  function showLibrary() {
    loadout.setAttribute('aria-pressed', 'false');
    library.setAttribute('aria-pressed', 'true');
    content.innerHTML = '<div class="guide-filters" role="group" aria-label="Topics"></div><div class="guide-list"></div>';
    const filters = content.firstElementChild!;
    const list = content.lastElementChild!;
    function filter(section: string) {
      for (const btn of filters.children) btn.setAttribute('aria-pressed', String(btn.textContent === section));
      list.innerHTML = rows(catalog.filter(e => section === 'All' || e.section === section));
      content.scrollTop = 0;
    }
    for (const section of ['All', ...sections]) {
      const button = document.createElement('button');
      button.textContent = section;
      button.onclick = () => filter(section);
      filters.append(button);
    }
    filter('All');
  }

  function showLoadout() {
    loadout.setAttribute('aria-pressed', 'true');
    library.setAttribute('aria-pressed', 'false');
    const kit = [...items.keys()].map(id => catalog.find(e => e.id === id)!);
    const links = ['defense', 'caches', 'mystery'].map(id => catalog.find(e => e.id === id)!);
    content.innerHTML = kit.length
      ? '<div class="guide-kit" role="group" aria-label="Active loadout"></div><article class="guide-detail" aria-live="polite"></article>'
      : '<p class="guide-empty">Standard rifles equipped. Pickups and perks appear here.</p>';
    if (kit.length) {
      const grid = content.firstElementChild!;
      const detail = content.lastElementChild!;
      function select(entry: typeof catalog[number]) {
        selected = entry.id;
        for (const btn of grid.children) btn.setAttribute('aria-pressed', String(btn.id === `guide-${selected}`));
        detail.innerHTML = `<small>${entry.section}</small><h3>${entry.name}</h3><p>${entry.text}</p>`;
      }
      for (const e of kit) {
        const tile = document.createElement('button');
        tile.id = `guide-${e.id}`;
        tile.innerHTML = `<span aria-hidden="true">${e.icon}</span><strong>${e.name}</strong><small>${items.get(e.id)}</small>`;
        tile.onclick = () => select(e);
        grid.append(tile);
      }
      select(kit.find(e => e.id === selected) ?? kit[0]);
    }
    content.insertAdjacentHTML('beforeend', `<h3 class="guide-reference">Field reference</h3>${rows(links)}`);
    content.scrollTop = 0;
  }
  loadout.onclick = showLoadout;
  library.onclick = showLibrary;

  return (snapshot: HudSnapshot | null, opener: HTMLElement, initialEntry?: string) => {
    returnFocus = opener;
    const symbols: Partial<Record<string, string>> = upgradeIcons;
    catalog = sections.flatMap(section => entriesFor(section, save).map(e => ({
      ...e, section, icon: symbols[e.id] ?? e.icon,
    })));
    const run = snapshot?.phase === 'paused' ? snapshot : null;
    items = run ? runItems(run, save, initialEntry) : new Map();
    selected = initialEntry;
    context.textContent = run ? (run.isEndless ? `Endless · Wave ${run.endlessWave}` : run.stageName) : 'Field reference';
    loadout.hidden = !run;
    document.getElementById('guide-views')!.hidden = !run;
    if (run) showLoadout();
    else showLibrary();
    dialog.showModal();
    if (initialEntry) document.getElementById(`guide-${initialEntry}`)?.focus();
  };
}
