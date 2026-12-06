import { CONTRACTS } from '../game/mastery';
import { WORLDS } from '../game/levels';
import { UNIFORMS, ownsUniform, worldStars } from '../game/uniforms';
import type { BiomeId, SaveData, Trophy } from '../game/types';
import { uniformPortrait } from './uniformPortrait';

export function createAppearance(save: SaveData, onApply: (uniform: BiomeId | null, trophy: Trophy | null) => void) {
  const dialog = document.querySelector<HTMLDialogElement>('#appearance')!;
  const uniformSelect = dialog.querySelector<HTMLSelectElement>('#look-uniform')!;
  const trophySelect = dialog.querySelector<HTMLSelectElement>('#look-trophy')!;
  const preview = dialog.querySelector('img')!;
  const uniformStatus = dialog.querySelector<HTMLElement>('#look-uniform-status')!;
  const trophyStatus = dialog.querySelector<HTMLElement>('#look-trophy-status')!;
  const apply = dialog.querySelector<HTMLButtonElement>('#apply-look')!;
  const currentUniform = () => WORLDS.find(w => w.biome === uniformSelect.value);
  const currentTrophy = () => CONTRACTS.find(c => c.trophy === trophySelect.value);

  function refresh() {
    if (!dialog.open) return;
    const world = currentUniform();
    const contract = currentTrophy();
    const uniform = world?.biome ?? null;
    const trophy = contract?.trophy ?? null;
    const outfitName = uniform ? UNIFORMS[uniform].name : 'Field Blues';
    const hasUniform = !uniform || ownsUniform(save, uniform);
    const hasTrophy = !trophy || save.trophies?.includes(trophy);
    const equipped = (save.equippedUniform ?? null) === uniform && (save.equippedTrophy ?? null) === trophy;
    preview.src = uniformPortrait(uniform, trophy);
    preview.alt = outfitName + (contract ? ' with ' + contract.prize : '');
    uniformStatus.textContent = world ? world.name + ' · ' + worldStars(save, world) + '/' + (world.stageIds.length * 3) + ' stars' : 'Standard issue';
    trophyStatus.textContent = contract ? (hasTrophy ? 'Contract trophy earned' : 'Win the ' + contract.boss + ' contract') : '';
    apply.disabled = !hasUniform || !hasTrophy || equipped;
    apply.textContent = !hasUniform || !hasTrophy ? 'Locked' : equipped ? 'Equipped' : 'Equip look';
  }
  uniformSelect.append(new Option('Field Blues', ''));
  for (const w of WORLDS) uniformSelect.append(new Option(UNIFORMS[w.biome].name, w.biome));
  trophySelect.append(new Option('None', ''));
  for (const c of CONTRACTS) trophySelect.append(new Option(c.prize + (c.trophy === 'horns' ? ' · Helm' : ' · Tracks'), c.trophy));
  uniformSelect.onchange = trophySelect.onchange = refresh;
  apply.onclick = () => {
    const uniform = currentUniform()?.biome ?? null;
    const trophy = currentTrophy()?.trophy ?? null;
    if ((uniform && !ownsUniform(save, uniform)) || (trophy && !save.trophies?.includes(trophy))) return;
    onApply(uniform, trophy);
    refresh();
  };
  function open(uniform = save.equippedUniform ?? null) {
    uniformSelect.value = uniform ?? '';
    trophySelect.value = save.equippedTrophy ?? '';
    dialog.showModal();
    refresh();
  }
  document.getElementById('btn-appearance')!.onclick = () => open();
  return {open, refresh};
}
