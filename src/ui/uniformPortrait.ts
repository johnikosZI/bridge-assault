import type { BiomeId, Trophy } from '../game/types';
import type { Loadout } from '../game/gear';
import { renderUniformPortrait } from './livePortrait';

/** Baked portrait for standard gear; any hat, pack or gun style is rendered live (and cached). */
export function uniformPortrait(uniform: BiomeId | null, trophy: Trophy | null, gear?: Loadout, width = 384, fromBehind = false): string {
  if (fromBehind || (gear && (gear.hat || gear.pack || gear.gun))) return renderUniformPortrait(uniform, trophy, gear, width, fromBehind);
  return './uniforms/' + (uniform ?? 'field') + '-' + (trophy ?? 'none') + '.webp';
}
