import { crownGold, veteranGuard } from '../game/campaign';
import { getStartingSquad } from '../game/storage';
import type { HudSnapshot, SaveData } from '../game/types';
import { SVG } from './icons';

export type KeepRecord = NonNullable<SaveData['keeps']>[number];

function compare(label: HTMLElement, score: number, previous?: number): void {
  const improved = previous !== undefined && score > previous;
  label.classList.toggle('new-best', improved);
  label.textContent = previous === undefined ? ''
    : improved ? `New best · was ${previous}`
    : score === previous && score > 0 ? 'Matched best'
    : `Best ${previous}`;
}

export function renderKeepResult(save: SaveData, snap: HudSnapshot, previous: KeepRecord | undefined, campaign: boolean): void {
  const stats = document.getElementById('vic-stats')!;
  const guard = document.getElementById('vic-veterans')!;
  const hasCrowns = campaign && snap.stageId > 1;
  stats.classList.toggle('keep-stats', campaign);
  stats.classList.toggle('has-crowns', hasCrowns);
  document.getElementById('vic-crowns')!.classList.toggle('hidden', !hasCrowns);
  const veterans = campaign ? veteranGuard(save, snap.stageId + 1) : 0;
  guard.classList.toggle('hidden', veterans === 0);
  if (!campaign) return;

  compare(document.getElementById('vic-squad-best')!, snap.squadCount, previous?.survivors);
  document.getElementById('vic-crown-count')!.textContent = `${snap.crowns}/3`;
  compare(document.getElementById('vic-crown-best')!, snap.crowns, previous?.crowns);
  document.getElementById('vic-crown-bonus')!.textContent = snap.crowns ? `${crownGold(snap.crowns)} from crowns` : '';
  if (!veterans) return;
  const total = getStartingSquad(save) + veterans;
  guard.innerHTML = `${SVG.squadLevel}<span>Stage ${snap.stageId + 1} starts with <b>${total} troops</b></span>
    <small>Includes ${veterans} veteran${veterans === 1 ? '' : 's'}</small>`;
}
