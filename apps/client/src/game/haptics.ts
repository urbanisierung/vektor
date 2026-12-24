/** Shakes for the few strong moments: an own crash, being marked, the end of a match. */
import { Ev, EVENT_STRIDE, EventKind, Phase } from "@vektor/sim-wasm";

/** Seconds between two shakes of a crash, so that grinding along a wall does not hum. */
const GAP = 0.5;

export function createHaptics(buzz: (pattern: number | number[]) => void) {
  let wait = 0;
  let wasMarked = false;
  let wasOver = false;
  return {
    /** Once per frame. */
    update(
      dt: number,
      events: Float32Array,
      count: number,
      own: number,
      phase: number,
      marked: number,
    ): void {
      wait -= dt;
      for (let i = 0; i < count; i++) {
        const at = i * EVENT_STRIDE;
        if (wait > 0 || events[at + Ev.car] !== own || events[at + Ev.kind] !== EventKind.crash) {
          continue;
        }
        wait = GAP;
        buzz(30);
      }
      const mine = (marked & (1 << own)) !== 0;
      if (mine && !wasMarked && phase === Phase.playing) buzz(80);
      wasMarked = mine;
      const over = phase === Phase.results;
      if (over && !wasOver) buzz([40, 60, 40]);
      wasOver = over;
    },
  };
}
