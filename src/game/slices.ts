/**
 * Work that may be spread over frames is a generator. A bare `yield` is a point where it may pause.
 * 'frame' is one where it must, because that step's cost only falls due outside it.
 */
export type Pause = void | 'frame';

/** Does all of it now. */
export function finish<T>(work: Generator<Pause, T, void>): T {
  for (;;) {
    const step = work.next();
    if (step.done) return step.value;
  }
}

/** Does steps until one asks for a new frame or `ms` has gone. True once the work is complete. */
export function runSlice(work: Generator<Pause, unknown, void>, ms: number): boolean {
  const start = performance.now();
  for (;;) {
    const step = work.next();
    if (step.done) return true;
    if (step.value === 'frame' || performance.now() - start >= ms) return false;
  }
}
