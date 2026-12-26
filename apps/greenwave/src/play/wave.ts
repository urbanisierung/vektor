/** What the display says about the next traffic light. */
import { CYCLE, GREEN, lightAt, Light } from "@vektor/greenwave-wasm";

export type Advice = "good" | "early" | "late";

/**
 * Whoever drives on at `speed` m/s, `way` metres before a light: is it green then? `early`: it is not yet green, `late`: it has been.
 * `late` is the tick of its first green.
 */
export function advise(late: number, tick: number, way: number, speed: number): Advice {
  const then = tick + (Math.max(0, way) / Math.max(12, speed)) * 60;
  if (lightAt(late, Math.floor(then)) === Light.green) return "good";
  // From the end of the green on: nearer to the last one or to the next.
  const t = (then + CYCLE - (late % CYCLE)) % CYCLE;
  return t - GREEN < (CYCLE - GREEN) / 2 ? "late" : "early";
}
