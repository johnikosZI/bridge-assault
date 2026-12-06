import { CONTRACTS } from '../game/mastery';
import { WORLDS } from '../game/levels';
import { UNIFORMS, ownsUniform, worldStars } from '../game/uniforms';
import type { BiomeId, SaveData, TrailId, Trophy } from '../game/types';
import { TRAILS, ownedTrail, trailImage } from '../game/trails';
import { SVG } from './icons';
import { uniformPortrait } from './uniformPortrait';

interface LookItem {
  id: BiomeId | Trophy | TrailId | null;
  name: string;
  owned: boolean;
  detail: string;
  image: string;
}

export function createAppearance(save: SaveData, onApply: (uniform: BiomeId | null, trophy: Trophy | null, trail: TrailId | null) => void) {
  const dialog = document.querySelector<HTMLDialogElement>('#appearance')!;
  const preview = dialog.querySelector<HTMLImageElement>('#look-preview')!;
  const grid = document.getElementById('look-items')!;
  const uniformTab = document.querySelector<HTMLButtonElement>('#look-uniforms')!;
  const trophyTab = document.querySelector<HTMLButtonElement>('#look-trophies')!;
  const apply = dialog.querySelector<HTMLButtonElement>('#apply-look')!;
  const trailTab = dialog.querySelector<HTMLButtonElement>('#look-trails')!;
  const trailPreview = dialog.querySelector<HTMLImageElement>('#look-preview-trail')!;
  let category: 'uniform' | 'helmet' | 'trail' = 'uniform';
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
      ...CONTRACTS.filter(c => c.trophy !== 'wake').map(c => ({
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

  function refresh() {
    if (!dialog.open) return;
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

    trailPreview.hidden = !trail;
    if (trail) trailPreview.src = trailImage(trail);
    preview.src = uniformPortrait(uniform, trophy);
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
  apply.onclick = () => {
    if ((uniform && !ownsUniform(save, uniform)) || (trophy && !save.trophies?.includes(trophy)) || (trail && !ownedTrail(save, trail))) return;
    onApply(category === 'uniform' ? uniform : save.equippedUniform ?? null,
      category === 'helmet' ? trophy : save.equippedTrophy ?? null,
      category === 'trail' ? trail : save.equippedTrail ?? null);
    currentLoadout();
    refresh();
  };
  function open(initialUniform = save.equippedUniform ?? null, initialTrail?: TrailId) {
    currentLoadout();
    uniform = initialUniform;
    category = initialTrail ? 'trail' : 'uniform';
    if (initialTrail) trail = initialTrail;
    for (const item of trophies()) new Image().src = item.image;
    dialog.showModal();
    refresh();
    dialog.querySelector('.look-content')!.scrollTop = 0;
  }
  document.getElementById('btn-appearance')!.onclick = () => open();
  return {open, refresh};
}
