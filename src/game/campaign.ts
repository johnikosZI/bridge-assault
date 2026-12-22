import { CAMPAIGN_STAGE_COUNT } from './levels';
import type { GateSpec, SaveData, StageDefinition } from './types';

export function recordKeep(save: SaveData, stage: number, survivors: number, crowns: number): void {
  if (stage < 1 || stage > CAMPAIGN_STAGE_COUNT) return;
  const keeps = save.keeps ??= {};
  keeps[stage] = {
    survivors: Math.max(keeps[stage]?.survivors ?? 0, survivors),
    crowns: Math.max(keeps[stage]?.crowns ?? 0, crowns),
  };
}

// The guard belongs to the previous keep. Replaying a stage can improve it but never stack it.
export function veteranGuard(save: SaveData, stage: number): number {
  if (stage < 2 || stage > CAMPAIGN_STAGE_COUNT) return 0;
  const best = save.keeps?.[stage - 1]?.survivors ?? 0;
  if (best >= 50) return 3;
  if (best >= 25) return 2;
  return best > 0 || save.stageStars[stage - 1] > 0 ? 1 : 0;
}

export function crownGold(count: number): number {
  return count === 3 ? 100 : count * 15;
}

/** Three forks on the authored bridge. A chargeable red gate or a smaller
 * squad gain can pay off, but a fixed penalty is never required. */
export function crownRoute(stage: StageDefinition): Set<GateSpec> {
  const route = new Set<GateSpec>();
  if (stage.id < 2 || stage.id > CAMPAIGN_STAGE_COUNT) return route;
  const rows = new Map<number, GateSpec[]>();
  for (const gate of stage.gates) {
    // A crown must never ask for a curse, and a cash-out gate is not always there
    if (gate.compact || gate.greed || gate.cashOut) continue;
    const row = rows.get(gate.z) ?? [];
    row.push(gate);
    rows.set(gate.z, row);
  }
  const forks = [...rows.values()].filter(row => row.length > 1)
    .map(row => row.find(g => g.shootable && g.value < 0 && (g.maxValue ?? 10) > 0)
      ?? row.find(g => g.op === 'add' && g.value > 0)
      ?? row.find(g => (g.op === 'mul' ? g.value > 1 : g.value > 0)))
    .filter((gate): gate is GateSpec => !!gate);
  for (const fraction of [0.15, 0.5, 0.85]) {
    const target = stage.length * fraction;
    const remaining = forks.filter(g => !route.has(g));
    if (remaining.length) route.add(remaining.reduce((a, b) =>
      Math.abs(a.z - target) <= Math.abs(b.z - target) ? a : b));
  }
  // Always offer at least one lane change on bridges whose smaller gains all sit on one side.
  const choices = [...route].sort((a, b) => a.z - b.z);
  if (choices.length === 3 && choices.every(g => g.lane === choices[0].lane)) {
    for (const choice of choices.reverse()) {
      const alternative = rows.get(choice.z)?.find(g =>
        g.lane !== choice.lane && (g.op === 'mul' ? g.value > 1 : g.value > 0));
      if (!alternative) continue;
      route.delete(choice);
      route.add(alternative);
      break;
    }
  }
  return route;
}
