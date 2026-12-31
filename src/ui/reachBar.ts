import { reachPercent, type Reach } from '../game/reach';

/** One plain line: the boss that was left standing, or what the bar shows. */
export function reachLine({ boss }: Reach): string {
  if (!boss) return 'How close you came';
  // A sliver of health is not "0% left"
  return `${boss.name} had ${Math.max(1, Math.round(boss.left * 100))}% health left.`;
}

export function reachNote({ now, best }: Reach): string {
  if (best === null) return '';
  const [run, record] = [reachPercent(now), reachPercent(best)];
  return run > record ? `New best · was ${record}%` : run === record ? 'Matched your best' : `Your best ${record}%`;
}

/** The bar on the defeat screen: this run's fill, a flag at the best try and a mark where the last boss waits. */
export function renderReach(reach: Reach | null): void {
  const box = document.getElementById('def-reach')!;
  box.classList.toggle('hidden', !reach);
  if (!reach) return;
  const run = reachPercent(reach.now);
  const beaten = reach.best !== null && run > reachPercent(reach.best);
  const track = document.getElementById('def-reach-track')!;
  track.style.setProperty('--now', `${run}%`);
  track.setAttribute('aria-valuenow', String(run));
  const mark = (id: string, at: number | null) => {
    const el = document.getElementById(id)!;
    el.classList.toggle('hidden', at === null);
    if (at !== null) el.style.left = `${reachPercent(at)}%`;
  };
  mark('def-reach-best', reach.best);
  mark('def-reach-boss', reach.bossAt);
  document.getElementById('def-reach-line')!.textContent = reachLine(reach);
  document.getElementById('def-reach-percent')!.textContent = `${run}%`;
  const note = document.getElementById('def-reach-note')!;
  note.textContent = reachNote(reach);
  note.classList.toggle('new-best', beaten);
}
