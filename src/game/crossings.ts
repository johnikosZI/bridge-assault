import { FORK, type Side } from './fork';
import { STAGES_PER_WORLD, WORLDS } from './levels';
import { MASTERIES, clearedStage, hasAmmo, type Mastery } from './mastery';
import type { GateSpec, Lane, SaveData, StageDefinition } from './types';

type Pad = number | '×2' | '×3';
type GatePair = readonly [left: Pad, right: Pad];
type Guard = readonly [metres: number, lane: Lane, troops: number];
interface Route {
  start: number;
  forks: GatePair[];
  guards: Guard[];
  rocks: readonly [number, Lane][];
  wave: number;
}

const routes: Route[] = [
  {
    start: 24,
    forks: [
      [32, '×2'],
      ['×3', 36],
      [45, '×2'],
      ['×2', 95],
    ],
    guards: [
      [36, 'left', 18],
      [68, 'right', 35],
      [94, 'center', 55],
    ],
    rocks: [[73, 'left']],
    wave: 290,
  },
  {
    start: 32,
    forks: [
      ['×2', 48],
      [30, '×3'],
      ['×2', 70],
      [40, '×2'],
    ],
    guards: [
      [32, 'right', 25],
      [62, 'center', 45],
      [94, 'left', 60],
    ],
    rocks: [
      [39, 'left'],
      [103, 'right'],
    ],
    wave: 425,
  },
  {
    start: 40,
    forks: [
      [56, '×2'],
      ['×3', 35],
      [75, '×2'],
      ['×2', 65],
    ],
    guards: [
      [37, 'left', 38],
      [62, 'right', 45],
      [94, 'left', 65],
      [94, 'right', 45],
    ],
    rocks: [
      [70, 'center'],
      [105, 'left'],
    ],
    wave: 530,
  },
  {
    start: 42,
    forks: [
      ['×3', 72],
      [80, '×2'],
      ['×3', 90],
      [70, '×2'],
    ],
    guards: [
      [34, 'left', 55],
      [57, 'right', 60],
      [76, 'center', 75],
      [98, 'right', 95],
    ],
    rocks: [
      [38, 'right'],
      [93, 'left'],
    ],
    wave: 690,
  },
  {
    start: 64,
    forks: [
      [80, '×3'],
      ['×2', 110],
      [130, '×3'],
      ['×2', 140],
    ],
    guards: [
      [36, 'right', 65],
      [60, 'left', 85],
      [81, 'right', 90],
      [97, 'left', 100],
      [97, 'center', 80],
    ],
    rocks: [
      [38, 'center'],
      [72, 'left'],
      [105, 'right'],
    ],
    wave: 800,
  },
  {
    start: 78,
    forks: [
      ['×3', 95],
      [135, '×2'],
      ['×3', 150],
      [160, '×2'],
    ],
    guards: [
      [35, 'left', 80],
      [59, 'right', 100],
      [79, 'left', 105],
      [98, 'right', 115],
      [98, 'center', 90],
    ],
    rocks: [
      [39, 'right'],
      [71, 'center'],
      [104, 'left'],
    ],
    wave: 920,
  },
  {
    start: 92,
    forks: [
      [110, '×3'],
      ['×2', 160],
      [175, '×3'],
      ['×2', 185],
    ],
    guards: [
      [36, 'right', 95],
      [60, 'left', 115],
      [81, 'right', 125],
      [97, 'left', 135],
      [97, 'center', 105],
    ],
    rocks: [
      [38, 'center'],
      [72, 'left'],
      [105, 'right'],
    ],
    wave: 1040,
  },
];

export interface Crossing extends StageDefinition {
  prize: Mastery;
  destination: { name: string; biome: StageDefinition['biome'] };
  start: number;
  guards: Guard[];
  reliefGuards: Guard[];
  guardedSide: Side;
  retreatGates: GateSpec[];
  finalGates: GateSpec[];
  wave: number;
}
export const CROSSING_BORDER = 154;
export const WAVE_RELEASE = 348;
export const RALLY_POINT = WAVE_RELEASE - 120;

function fork(z: number, [left, right]: GatePair): GateSpec[] {
  return [left, right].map((pad, index) => ({
    z,
    lane: index === 0 ? 'left' : 'right',
    op: typeof pad === 'number' ? 'add' : 'mul',
    value: typeof pad === 'number' ? pad : Number(pad.slice(1)),
    width: 3.8,
  }));
}

export const CROSSINGS: Crossing[] = MASTERIES.map((prize, index) => {
  const route = routes[index];
  const near: Lane = index % 2 ? 'right' : 'left';
  const far: Lane = near === 'left' ? 'right' : 'left';
  const levy = 12 + 4 * index;
  const ration: GatePair = near === 'left' ? [levy, levy * 2] : [levy * 2, levy];
  const gates = [
    ...fork(17, route.forks[0]),
    ...fork(49, route.forks[1]),
    ...fork(83, ration),
    ...fork(116, route.forks[2]),
    ...fork(158, ration),
    ...fork(FORK.reward, near === 'left' ? [levy * 2, levy * 10] : [levy * 10, levy * 2]),
    ...fork(237, ration),
    ...fork(281, [levy * 3, levy]),
    ...fork(323, near === 'left' ? [levy * 4, levy * 8] : [levy * 8, levy * 4]),
  ];
  return {
    id: 201 + index,
    worldId: prize.world,
    name: prize.name,
    biome: WORLDS[index].biome,
    destination: WORLDS[index + 1] ?? { name: 'Harbor of Heroes', biome: 'titan' },
    subtitle: 'Break the red army and reach the ammo chest.',
    length: 408,
    scrollSpeed: 5.2 + index * 0.18,
    laneCount: 3,
    clearBonusCoins: 0,
    prize,
    start: route.start,
    guardedSide: far === 'right' ? 1 : -1,
    guards: [
      ...route.guards,
      [126, far, 4 * levy],
      [144, near, 5 * levy],
      [169, 'center', 4 * levy],
      [FORK.guard, far, 12 * levy],
      [258, far, 8 * levy],
      [300, 'center', 8 * levy],
      [335, near, 7 * levy],
    ],
    retreatGates: [
      ...fork(328, ration),
      ...fork(302, route.forks[3]),
      ...fork(269, [levy * 4, levy * 2]),
      ...fork(244, ration),
    ],
    finalGates: [
      ...fork(253, ration),
      ...fork(286, [levy * 3, levy]),
      ...fork(333, ration),
      ...fork(368, index % 2 ? ['×2', levy * 5] : [levy * 5, '×2']),
    ],
    reliefGuards: [
      [265, far, 5 * levy],
      [312, near, 6 * levy],
      [351, 'center', 6 * levy],
    ],
    wave: route.wave,
    gates,
    // Leave room beside centre blockers for the widest mobile formation.
    obstacles: route.rocks
      .concat([
        [130, near],
        [148, 'center'],
        [248, near],
        [271, 'center'],
        [309, far],
        [355, far],
      ])
      .map(([z, lane]) => ({ z, lane, width: lane === 'center' ? 2.6 : 3.2, damagePercent: 0.25 })),
    knights: [],
    hordes: [],
    barrels: [],
    hazards: [],
    kegs: [],
    turrets: [],
  };
});

export const crossingById = (id: number) => CROSSINGS.find((c) => c.id === id);
export const crossingAfter = (stage: number) =>
  CROSSINGS.find((c) => c.prize.world * STAGES_PER_WORLD === stage);
export const canCross = (save: SaveData, c: Crossing) => clearedStage(save, c.prize.world * STAGES_PER_WORLD);
export const beyondCrossing = (c: Crossing) =>
  c.prize.world === WORLDS.length ? 99 : c.prize.world * STAGES_PER_WORLD + 1;

export function nextAfterBoss(save: SaveData, stage: number): number | undefined {
  const crossing = crossingAfter(stage);
  if (!crossing) return undefined;
  const next = beyondCrossing(crossing);
  const opened = next === 99 || save.unlockedStage >= next;
  return opened && hasAmmo(save, crossing.prize.ammo) ? next : crossing.id;
}

/** Previously unlocked worlds remain accessible. New boss clears lead straight to their crossing. */
export function bankCrossing(save: SaveData, c: Crossing): void {
  if (!canCross(save, c)) return;
  save.masteryWins = [...new Set([...(save.masteryWins ?? []), c.prize.ammo])];
  const next = beyondCrossing(c);
  const newlyOpened = next !== 99 && save.unlockedStage < next;
  if (newlyOpened) save.unlockedStage = next;
  if (
    newlyOpened ||
    save.selectedStage === c.id ||
    (next === 99 && save.selectedStage === c.prize.world * STAGES_PER_WORLD)
  ) {
    save.selectedStage = next;
  }
}
