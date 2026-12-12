import type { FormationSlot } from '../game/soldiers';

// Sample across the actual formation, including both rails. Front ranks win
// ties, so extra rows never push the outer shooters out of the firing line.
export function rampShooters(slots: FormationSlot[], visible: number, limit: number) {
  let left = 0,
    right = 0;
  for (let i = 0; i < visible; i++) {
    left = Math.min(left, slots[i].ox);
    right = Math.max(right, slots[i].ox);
  }
  const count = Math.min(limit, visible);
  const selected: number[] = [];
  for (let i = 0; i < count; i++) {
    const target = count === 1 ? 0 : left + ((right - left) * i) / (count - 1);
    let best = -1,
      distance = Infinity;
    for (let j = 0; j < visible; j++) {
      if (selected.includes(j)) continue;
      const dx = Math.abs(slots[j].ox - target);
      if (dx < distance || (dx === distance && slots[j].oz < slots[best].oz)) {
        best = j;
        distance = dx;
      }
    }
    selected.push(best);
  }
  return { left, right, selected };
}
