import type { BiomeId, Trophy } from '../game/types';

export function uniformPortrait(uniform: BiomeId | null, trophy: Trophy | null): string {
  return './uniforms/' + (uniform ?? 'field') + '-' + (trophy ?? 'none') + '.webp';
}
