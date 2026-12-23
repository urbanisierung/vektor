import type { Water } from "@vektor/engine";

/** Seconds in which water comes to a stand, or runs again: short, because the game turns at once. */
const TURN = 1.5;

/**
 * Lets stretches of water run or stand as the simulation says (crates/longshadow/src/runs.rs). The first call shows
 * every stretch as it has long been.
 */
export function createRuns(
  stretches: readonly { water: Water; part: number }[],
  stands: (part: number) => boolean,
): (dt: number) => void {
  let first = true;
  return (dt) => {
    const step = first ? 1 : dt / TURN;
    first = false;
    for (let i = 0; i < stretches.length; i++) {
      const { water, part } = stretches[i]!;
      water.held = Math.min(Math.max(water.held + (stands(part) ? step : -step), 0), 1);
    }
  };
}
