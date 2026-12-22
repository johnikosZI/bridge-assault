import type * as THREE from 'three';

type Uploadable = Pick<THREE.BufferAttribute, 'updateRanges' | 'clearUpdateRanges' | 'needsUpdate'>;

/** three empties `updateRanges` after every upload; keeping it means the one range below is reused. */
const keepRange = (): void => {};

/**
 * Uploads only the first `count` numbers of a buffer that changes every frame. `addUpdateRange` makes a
 * new object per buffer per frame, so the buffer keeps a single range and only its length changes.
 * Use it for every update of a buffer or for none: ranges can no longer be cleared.
 */
export function uploadFirst(buffer: Uploadable, count: number): void {
  if (buffer.clearUpdateRanges !== keepRange) {
    buffer.clearUpdateRanges();
    buffer.clearUpdateRanges = keepRange;
    buffer.updateRanges.push({ start: 0, count });
  }
  buffer.updateRanges[0].count = count;
  buffer.needsUpdate = true;
}
