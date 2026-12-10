import { CONTRACTS } from '../game/mastery';
import { WORLDS } from '../game/levels';
import { UNIFORMS, ownsUniform, worldStars } from '../game/uniforms';
import type { BiomeId, SaveData, TrailId, Trophy } from '../game/types';
import { TRAILS, ownedTrail, trailImage } from '../game/trails';
import { SVG } from './icons';
import { uniformPortrait } from './uniformPortrait';
import { GUNS, HATS, PACKS, buyGear, equipGear, equippedLoadout, ownsGear, type GearId, type GearItem, type GearSlot, type Loadout } from '../game/gear';

interface LookItem {
  id: BiomeId | Trophy | TrailId | GearId | null;
  /** Gear cards only: which slot the card equips and its price. */
  slot?: GearSlot;
  price?: number;
  name: string;
  owned: boolean;
  detail: string;
  image: string;
}

export function createAppearance(save: SaveData, onApply: (uniform: BiomeId | null, trophy: Trophy | null, trail: TrailId | null) => void, onGear: () => void) {
  const dialog = document.querySelector<HTMLDialogElement>('#appearance')!;
  const preview = dialog.querySelector<HTMLImageElement>('#look-preview')!;
  const grid = document.getElementById('look-items')!;
  const uniformTab = document.querySelector<HTMLButtonElement>('#look-uniforms')!;
  const trophyTab = document.querySelector<HTMLButtonElement>('#look-trophies')!;
  const apply = dialog.querySelector<HTMLButtonElement>('#apply-look')!;
  const trailTab = dialog.querySelector<HTMLButtonElement>('#look-trails')!;
  const trailPreview = dialog.querySelector<HTMLImageElement>('#look-preview-trail')!;
  const gearTab = dialog.querySelector<HTMLButtonElement>('#look-gear')!;
  let category: 'uniform' | 'helmet' | 'trail' | 'gear' = 'uniform';
  let gearPick: {slot: GearSlot; id: GearId | null} = {slot: 'hat', id: null};
  let trail: TrailId | null = null;
  let uniform: BiomeId | null = null;
  let trophy: Trophy | null = null;

  function uniforms(): LookItem[] {
    return [
      {id: null, name: 'Field Blues', owned: true, detail: 'Standard issue squad uniform.', image: uniformPortrait(null, null)},
      ...WORLDS.map(w => ({
        id: w.biome, name: UNIFORMS[w.biome].name, owned: ownsUniform(save, w.biome),
        detail: w.name + ' · ' + worldStars(save, w) + '/' + (w.stageIds.length * 3) + ' stars',
        image: uniformPortrait(w.biome, null),
      })),
    ];
  }
  function trophies(): LookItem[] {
    return [
      {id: null, name: 'No helmet', owned: true, detail: 'Standard leader appearance.', image: uniformPortrait(uniform, null)},
      ...CONTRACTS.map(c => ({
        id: c.trophy, name: c.prize, owned: !!save.trophies?.includes(c.trophy),
        detail: c.type + ' · Win the ' + c.boss + ' contract.',
        image: uniformPortrait(uniform, c.trophy),
      })),
    ];
  }

  function trails(): LookItem[] {
    return [
      {id: null, name: 'No trail', owned: true, detail: 'Leave the ground clear.', image: uniformPortrait(uniform, trophy)},
      ...TRAILS.map(t => ({
        id: t.id, name: t.name, owned: !!ownedTrail(save, t.id), image: trailImage(t.id),
        detail: 'Win the ' + CONTRACTS.find(c => c.trophy === t.trophy)!.boss + ' contract.',
      })),
    ];
  }

  /** Current loadout with the picked gear card swapped in (what the preview shows). */
  function previewGear(): Loadout {
    const gear = equippedLoadout(save);
    if (category === 'gear') gear[gearPick.slot] = gearPick.id as never;
    return gear;
  }
  function gearItems(): LookItem[] {
    const base = equippedLoadout(save);
    const card = (slot: GearSlot, id: GearId | null, name: string, detail: string, price?: number): LookItem => ({
      id, slot, name, detail, price, owned: !id || ownsGear(save, id),
      image: uniformPortrait(uniform, null, {...base, [slot]: id}, 256, slot === 'pack'),
    });
    const section = (slot: GearSlot, standard: string, list: GearItem[]) =>
      [card(slot, null, standard, 'Standard issue.'), ...list.map(item => card(slot, item.id, item.name, item.detail, item.price))];
    return [
      ...section('hat', 'Field Helmet', HATS),
      ...section('pack', 'Field Pack', PACKS),
      ...section('gun', 'Carbine', GUNS),
    ];
  }
  function gearEquipped(slot: GearSlot): GearId | null {
    return equippedLoadout(save)[slot];
  }
  const SLOT_TITLE: Record<GearSlot, string> = {hat: 'Hats', pack: 'Backpacks', gun: 'Gun styles'};
  const gold = (n: number) => n.toLocaleString('en-US') + ' G';

  function refreshGear() {
    const items = gearItems();
    const selected = items.find(item => item.slot === gearPick.slot && item.id === gearPick.id) ?? items[0];
    const equippedHere = (item: LookItem) => item.id === gearEquipped(item.slot!);
    const status = (item: LookItem) => equippedHere(item) ? 'Equipped' : item.owned ? 'Owned' : gold(item.price!);
    uniformTab.setAttribute('aria-pressed', 'false');
    trophyTab.setAttribute('aria-pressed', 'false');
    trailTab.setAttribute('aria-pressed', 'false');
    gearTab.setAttribute('aria-pressed', 'true');
    grid.setAttribute('aria-label', 'Gear');
    grid.replaceChildren();
    let lastSlot: GearSlot | undefined;
    for (const item of items) {
      if (item.slot !== lastSlot) {
        lastSlot = item.slot;
        const head = document.createElement('h4');
        head.className = 'look-section';
        head.textContent = SLOT_TITLE[item.slot!];
        grid.append(head);
      }
      const card = document.createElement('button');
      card.className = 'look-card';
      card.dataset.item = item.slot + ':' + (item.id ?? 'default');
      card.dataset.state = item.owned ? status(item) : 'Locked';
      if (item.id) card.dataset.shine = '';
      card.setAttribute('aria-pressed', String(item === selected));
      card.setAttribute('aria-label', [item.name, status(item), item.detail].join('. '));
      const icon = !item.owned ? SVG.lock : equippedHere(item) ? '✓' : '';
      card.innerHTML = '<img alt="" /><strong></strong><span class="look-card-state"><i aria-hidden="true">' + icon + '</i></span>';
      card.querySelector('img')!.src = item.image;
      card.querySelector('strong')!.textContent = item.name;
      card.querySelector('.look-card-state')!.append(status(item));
      card.onclick = () => { gearPick = {slot: item.slot!, id: item.id as GearId | null}; refresh(); };
      grid.append(card);
    }
    trailPreview.hidden = true;
    dialog.querySelector('.look-model')!.toggleAttribute('data-shine', !!gearPick.id);
    preview.src = uniformPortrait(uniform, trophy, previewGear(), 512, gearPick.slot === 'pack');
    preview.alt = selected.name;
    document.getElementById('look-name')!.textContent = selected.name;
    document.getElementById('look-state')!.textContent = selected.owned ? status(selected) : 'For sale · ' + gold(selected.price!);
    document.getElementById('look-detail')!.textContent = selected.detail;
    if (equippedHere(selected)) {
      apply.disabled = true;
      apply.textContent = 'Equipped';
    } else if (selected.owned) {
      apply.disabled = false;
      apply.textContent = 'Equip';
    } else {
      apply.disabled = save.gold < selected.price!;
      apply.textContent = save.gold < selected.price! ? 'Need ' + gold(selected.price!) : 'Buy for ' + gold(selected.price!);
    }
  }

  function refresh() {
    if (!dialog.open) return;
    if (category === 'gear') { refreshGear(); return; }
    gearTab.setAttribute('aria-pressed', 'false');
    const isUniform = category === 'uniform';
    const isTrail = category === 'trail';
    const equippedId = (isUniform ? save.equippedUniform : isTrail ? save.equippedTrail : save.equippedTrophy) ?? null;
    const selectedId = isUniform ? uniform : isTrail ? trail : trophy;
    const items = isUniform ? uniforms() : isTrail ? trails() : trophies();
    const selected = items.find(item => item.id === selectedId) ?? items[0];
    const status = (item: LookItem) => !item.owned ? 'Locked' : item.id === equippedId ? 'Equipped' : 'Owned';
    const previousFocus = grid.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.item : undefined;
    uniformTab.setAttribute('aria-pressed', String(isUniform));
    trophyTab.setAttribute('aria-pressed', String(category === 'helmet'));
    trailTab.setAttribute('aria-pressed', String(isTrail));
    grid.setAttribute('aria-label', isUniform ? 'Uniforms' : isTrail ? 'Trails' : 'Helmets');
    grid.replaceChildren();
    for (const item of items) {
      const card = document.createElement('button');
      card.className = 'look-card';
      card.dataset.item = item.id ?? 'default';
      card.dataset.state = status(item);
      if (isTrail && item.id) card.dataset.shine = '';
      card.setAttribute('aria-pressed', String(item.id === selected.id));
      card.setAttribute('aria-label', [item.name, status(item), item.detail].join('. '));
      const icon = !item.owned ? SVG.lock : item.id === equippedId ? '✓' : '';
      card.innerHTML = '<img alt="" /><strong></strong><span class="look-card-state"><i aria-hidden="true">' + icon + '</i>' + status(item) + '</span>';
      card.querySelector('img')!.src = item.image;
      card.querySelector('strong')!.textContent = item.name;
      card.onclick = () => {
        if (isUniform) uniform = item.id as BiomeId | null;
        else if (isTrail) trail = item.id as TrailId | null;
        else trophy = item.id as Trophy | null;
        refresh();
      };
      grid.append(card);
      if (card.dataset.item === previousFocus) card.focus({preventScroll: true});
    }

    dialog.querySelector('.look-model')!.toggleAttribute('data-shine', !!trail);
    trailPreview.hidden = !trail;
    if (trail) trailPreview.src = trailImage(trail);
    preview.src = uniformPortrait(uniform, trophy, equippedLoadout(save), 512);
    preview.alt = (uniform ? UNIFORMS[uniform].name : 'Field Blues') + (trophy ? ' with ' + CONTRACTS.find(c => c.trophy === trophy)!.prize : '');
    document.getElementById('look-name')!.textContent = selected.name;
    document.getElementById('look-state')!.textContent = status(selected);
    document.getElementById('look-detail')!.textContent = selected.detail;
    const slot = category;
    apply.disabled = !selected.owned || selected.id === equippedId;
    apply.textContent = !selected.owned ? (isUniform ? 'Uniform locked' : isTrail ? 'Trail locked' : 'Helmet locked')
      : selected.id === equippedId ? 'Equipped' : 'Equip ' + slot;
  }
  function currentLoadout() {
    uniform = save.equippedUniform ?? null;
    trophy = save.equippedTrophy ?? null;
    trail = save.equippedTrail ?? null;
    gearPick = {slot: gearPick.slot, id: gearEquipped(gearPick.slot)};
  }
  function switchCategory(next: typeof category) {
    if (category === next) return;
    category = next;
    currentLoadout();
    refresh();
  }
  uniformTab.onclick = () => switchCategory('uniform');
  trophyTab.onclick = () => switchCategory('helmet');
  trailTab.onclick = () => switchCategory('trail');
  gearTab.onclick = () => switchCategory('gear');
  apply.onclick = () => {
    if (category === 'gear') {
      const {slot, id} = gearPick;
      if (id && !ownsGear(save, id) && !buyGear(save, id)) return;
      equipGear(save, slot, id);
      onGear();
      refresh();
      return;
    }
    if ((uniform && !ownsUniform(save, uniform)) || (trophy && !save.trophies?.includes(trophy)) || (trail && !ownedTrail(save, trail))) return;
    onApply(category === 'uniform' ? uniform : save.equippedUniform ?? null,
      category === 'helmet' ? trophy : save.equippedTrophy ?? null,
      category === 'trail' ? trail : save.equippedTrail ?? null);
    currentLoadout();
    refresh();
  };
  function open(initialUniform = save.equippedUniform ?? null) {
    currentLoadout();
    uniform = initialUniform;
    category = 'uniform';
    for (const item of trophies()) new Image().src = item.image;
    dialog.showModal();
    refresh();
    dialog.querySelector('.look-content')!.scrollTop = 0;
  }
  document.getElementById('btn-appearance')!.onclick = () => open();
  return {open, refresh};
}
