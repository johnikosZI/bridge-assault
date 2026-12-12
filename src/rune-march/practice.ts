import type { Battle } from './battle.ts';

// One in-memory checkpoint at the start of the duel. Structured clone keeps
// shared references (in particular the boss, projectiles and their targets).
// Only the battle, its controllers and their children have class methods.
export function practiceCopy(b: Battle): Battle {
  if (!b.journey || !b.boss || b.status !== 'playing') throw new Error('A live campaign duel is required');
  const copy = structuredClone(b);
  function restore(source: object, target: object) {
    Object.setPrototypeOf(target, Object.getPrototypeOf(source));
    for (const [key, child] of Object.entries(source)) {
      if (child && typeof child === 'object' && Object.getPrototypeOf(child) !== Object.prototype) {
        Object.setPrototypeOf(Reflect.get(target, key), Object.getPrototypeOf(child));
      }
    }
  }
  restore(b, copy);
  restore(b.journey, copy.journey!);
  copy.drill = true;
  copy.effects = [];
  return copy;
}
