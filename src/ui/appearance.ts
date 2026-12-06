import { CONTRACTS } from '../game/mastery';
import { WORLDS } from '../game/levels';
import { UNIFORMS, ownsUniform, worldStars } from '../game/uniforms';
import type { BiomeId, SaveData, Trophy } from '../game/types';
import { SVG } from './icons';
import { uniformPortrait } from './uniformPortrait';

interface LookItem {
  id: BiomeId | Trophy | null;
  name: string;
  owned: boolean;
  detail: string;
  image: string;
}

export function createAppearance(save: SaveData, onApply: (uniform: BiomeId | null, trophy: Trophy | null) => void) {
  const dialog = document.querySelector<HTMLDialogElement>('#appearance')!;
  const preview = dialog.querySelector<HTMLImageElement>('#look-preview')!;
  const grid = document.getElementById('look-items')!;
  const uniformTab = document.querySelector<HTMLButtonElement>('#look-uniforms')!;
  const trophyTab = document.querySelector<HTMLButtonElement>('#look-trophies')!;
  const apply = dialog.querySelector<HTMLButtonElement>('#apply-look')!;
  let category: 'uniform' | 'trophy' = 'uniform';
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
      {id: null, name: 'No trophy', owned: true, detail: 'Standard leader appearance.', image: uniformPortrait(uniform, null)},
      ...CONTRACTS.map(c => ({
        id: c.trophy, name: c.prize, owned: !!save.trophies?.includes(c.trophy),
        detail: c.type + ' · Win the ' + c.boss + ' contract.',
        image: uniformPortrait(uniform, c.trophy),
      })),
    ];
  }

  function refresh() {
    if (!dialog.open) return;
    const isUniform = category === 'uniform';
    const equippedId = (isUniform ? save.equippedUniform : save.equippedTrophy) ?? null;
    const selectedId = isUniform ? uniform : trophy;
    const items = isUniform ? uniforms() : trophies();
    const selected = items.find(item => item.id === selectedId) ?? items[0];
    const status = (item: LookItem) => !item.owned ? 'Locked' : item.id === equippedId ? 'Equipped' : 'Owned';
    const previousFocus = grid.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.item : undefined;
    uniformTab.setAttribute('aria-pressed', String(isUniform));
    trophyTab.setAttribute('aria-pressed', String(!isUniform));
    grid.setAttribute('aria-label', isUniform ? 'Uniforms' : 'Trophies');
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
        else trophy = item.id as Trophy | null;
        refresh();
      };
      grid.append(card);
      if (card.dataset.item === previousFocus) card.focus({preventScroll: true});
    }

    preview.src = uniformPortrait(uniform, trophy);
    preview.alt = (uniform ? UNIFORMS[uniform].name : 'Field Blues') + (trophy ? ' with ' + CONTRACTS.find(c => c.trophy === trophy)!.prize : '');
    document.getElementById('look-name')!.textContent = selected.name;
    document.getElementById('look-state')!.textContent = status(selected);
    document.getElementById('look-detail')!.textContent = selected.detail;
    const slot = isUniform ? 'uniform' : 'trophy';
    apply.disabled = !selected.owned || selected.id === equippedId;
    apply.textContent = !selected.owned ? (isUniform ? 'Uniform locked' : 'Trophy locked')
      : selected.id === equippedId ? 'Equipped' : 'Equip ' + slot;
  }
  function switchCategory(next: typeof category) {
    if (category === next) return;
    category = next;
    uniform = save.equippedUniform ?? null;
    trophy = save.equippedTrophy ?? null;
    refresh();
  }
  uniformTab.onclick = () => switchCategory('uniform');
  trophyTab.onclick = () => switchCategory('trophy');
  apply.onclick = () => {
    if ((uniform && !ownsUniform(save, uniform)) || (trophy && !save.trophies?.includes(trophy))) return;
    onApply(uniform, trophy);
    refresh();
  };
  function open(initialUniform = save.equippedUniform ?? null) {
    uniform = initialUniform;
    trophy = save.equippedTrophy ?? null;
    category = 'uniform';
    // Warm the second tab while the player is browsing uniforms.
    for (const item of trophies()) new Image().src = item.image;
    dialog.showModal();
    refresh();
    dialog.querySelector('.look-content')!.scrollTop = 0;
  }
  document.getElementById('btn-appearance')!.onclick = () => open();
  return {open, refresh};
}
