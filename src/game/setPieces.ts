import type { BridgeBreakSpec, ColossusSpec, GateSpec, Lane, StageDefinition } from './types';

/**
 * What Worlds 6 and 7 add on top of a composed stage: greed gates, soldiers who come back, a giant below the deck
 * and a bridge that breaks. Everything here is placed by hand on ground the composer left free, and
 * tests/set-pieces.test.mjs keeps the four of them out of each other's way.
 */
interface SetPieces {
  /** First greed gate, second greed gate, cash-out. All stand between the last two bosses. */
  greed: [z: number, lane: Lane][];
  colossus?: { hp: number; attacks: string };
  breaks?: BridgeBreakSpec[];
}

/** Every giant below World 7 is the same one, and Stage 49 is where it is finally met. */
export const COLOSSUS_TITLE = 'The Drowned Colossus';

const LANES: Record<string, Lane> = { l: 'left', c: 'center', r: 'right' };
const BLOWS: Record<string, ColossusSpec['attacks'][number]['kind']> = { s: 'smash', g: 'grab', w: 'sweep' };

/** `450:s:l` is a smash on the left lane at 450 m; g grabs and w sweeps. */
function blows(plan: string): ColossusSpec['attacks'] {
  return plan.split(' ').map((entry) => {
    const [z, kind, lane] = entry.split(':');
    return { z: Number(z), kind: BLOWS[kind], lane: LANES[lane] };
  });
}

const SET_PIECES: Record<number, SetPieces> = {
  36: { greed: [[745, 'left'], [1314, 'center']] },
  37: { greed: [[1049, 'left'], [1238, 'left'], [1442, 'left']] },
  38: { greed: [[776, 'center'], [1052, 'center'], [1353, 'left']] },
  39: {
    greed: [[1090, 'left'], [1298, 'center'], [1498, 'left']],
    breaks: [
      { kind: 'collapse', z: 404, side: 'left', length: 20 },
      { kind: 'collapse', z: 1338, side: 'right', length: 26 },
    ],
  },
  40: {
    greed: [[796, 'left'], [1101, 'left'], [1416, 'left']],
    breaks: [
      { kind: 'collapse', z: 268, side: 'right', length: 26 },
      { kind: 'tilt', z: 1308, side: 'left', length: 34 },
    ],
  },
  41: {
    greed: [[1120, 'left'], [1344, 'left'], [1564, 'center']],
    breaks: [
      { kind: 'split', z: 462, side: 'left', length: 34 },
      { kind: 'collapse', z: 1152, side: 'left', length: 20 },
    ],
  },
  42: {
    greed: [[1186, 'center'], [1427, 'left'], [1691, 'center']],
    breaks: [
      { kind: 'tilt', z: 706, side: 'left', length: 34 },
      { kind: 'collapse', z: 1262, side: 'left', length: 20 },
    ],
  },
  43: {
    greed: [[785, 'left'], [1087, 'left'], [1380, 'left']],
    colossus: { hp: 40000, attacks: '450:s:l 924:s:r 1272:s:c' },
    breaks: [
      { kind: 'swing', z: 312, side: 'left', length: 42 },
      { kind: 'swing', z: 980, side: 'right', length: 42 },
      { kind: 'collapse', z: 1230, side: 'left', length: 20 },
    ],
  },
  44: {
    greed: [[1068, 'center'], [1303, 'left'], [1510, 'left']],
    colossus: { hp: 30000, attacks: '372:s:r 604:g:c 1112:s:l 1344:g:c' },
    breaks: [
      { kind: 'tilt', z: 500, side: 'left', length: 34 },
      { kind: 'tilt', z: 1240, side: 'right', length: 34 },
      { kind: 'collapse', z: 1471, side: 'left', length: 26 },
    ],
  },
  45: {
    greed: [[802, 'center'], [1115, 'right'], [1425, 'center']],
    colossus: { hp: 48000, attacks: '304:s:l 598:g:c 822:s:r 994:w:l 1176:g:r 1320:s:c' },
    breaks: [
      { kind: 'swing', z: 464, side: 'left', length: 34 },
      { kind: 'collapse', z: 946, side: 'left', length: 26 },
      { kind: 'tilt', z: 1270, side: 'right', length: 28 },
    ],
  },
  46: {
    greed: [[1088, 'center'], [1329, 'center'], [1555, 'center']],
    colossus: { hp: 35000, attacks: '336:w:l 621:s:c 974:w:r 1246:g:c 1400:s:l' },
    breaks: [
      { kind: 'split', z: 512, side: 'left', length: 34 },
      { kind: 'collapse', z: 672, side: 'left', length: 20 },
      { kind: 'split', z: 1344, side: 'right', length: 34 },
    ],
  },
  47: {
    greed: [[836, 'left'], [1158, 'center'], [1478, 'left']],
    colossus: { hp: 60000, attacks: '408:s:r 684:w:l 822:g:c 1084:s:l 1226:w:r 1382:s:c' },
    breaks: [
      { kind: 'collapse', z: 316, side: 'left', length: 20 },
      { kind: 'collapse', z: 508, side: 'right', length: 20 },
      { kind: 'swing', z: 956, side: 'left', length: 34 },
      { kind: 'collapse', z: 1184, side: 'right', length: 20 },
      { kind: 'collapse', z: 1340, side: 'right', length: 20 },
    ],
  },
  48: {
    greed: [[1113, 'center'], [1372, 'left'], [1626, 'left']],
    colossus: { hp: 85000, attacks: '294:s:l 422:g:c 528:w:r 636:s:c 974:s:r 1080:g:l 1208:w:l 1422:s:c' },
    breaks: [
      { kind: 'tilt', z: 472, side: 'left', length: 34 },
      { kind: 'collapse', z: 720, side: 'left', length: 26 },
      { kind: 'split', z: 1258, side: 'right', length: 36 },
      { kind: 'collapse', z: 1646, side: 'left', length: 20 },
    ],
  },
  49: {
    greed: [[1205, 'left'], [1475, 'left'], [1740, 'left']],
    colossus: { hp: 376000, attacks: '264:s:r 354:w:l 466:g:c 612:s:l 824:s:c 962:w:r 1122:s:r 1276:g:l 1346:s:c 1510:w:l 1642:s:l' },
    breaks: [
      { kind: 'collapse', z: 406, side: 'right', length: 20 },
      { kind: 'swing', z: 552, side: 'left', length: 34 },
      { kind: 'split', z: 1218, side: 'left', length: 36 },
      { kind: 'collapse', z: 1694, side: 'left', length: 26 },
    ],
  },
};

/** Lays a stage's set pieces over the composed bridge. Stages without any come back untouched. */
export function addSetPieces(stage: StageDefinition): StageDefinition {
  const pieces = SET_PIECES[stage.id];
  if (!pieces) return stage;
  const last = pieces.greed.length - 1;
  const bargains = pieces.greed.map(([z, lane], i): GateSpec => i === last
    ? { z, lane, op: 'add', value: 0, width: 3.4, cashOut: true }
    : { z, lane, op: 'mul', value: 3, width: 3.4, greed: true });
  return {
    ...stage,
    gates: [...stage.gates, ...bargains].sort((a, b) => a.z - b.z),
    turncoats: stage.biome === 'hollow' || undefined,
    colossus: pieces.colossus && { hp: pieces.colossus.hp, title: COLOSSUS_TITLE, attacks: blows(pieces.colossus.attacks) },
    breaks: pieces.breaks,
  };
}
