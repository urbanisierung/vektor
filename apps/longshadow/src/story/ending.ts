/** The last sequence: what the hour does once it goes on, from what was made ready. */
import type { World } from "./runner";
import { type Reading, READINGS, reading } from "./rules";

/** Who got out how: made ready, fetched by Ines, or not at all. */
export type Fate = "safe" | "ines" | "lost";
export type BeatId = "strike" | "sun" | "slope" | Reading | "ines" | "dusk";
export interface Beat {
  id: BeatId;
  /** Where Tam stands: beside Oda, or down on the road. */
  where: "top" | "road";
  who: string;
  say: readonly string[];
}

/** Nearest to the road first: Ines goes back for the first that is missing, and does not return. */
export const ORDER = ["road", "tarn", "lamps", "wall", "warning"] as const;

export function fates(world: World): Record<Reading, Fate> {
  const missing = ORDER.filter((r) => !world.has(reading(r)));
  const fate = (r: Reading): Fate =>
    !missing.includes(r) ? "safe" : missing[0] === r ? "ines" : "lost";
  return Object.fromEntries(READINGS.map((r) => [r, fate(r)])) as Record<Reading, Fate>;
}

export function ending(_world: World): Beat[] {
  return [{ id: "strike", where: "top", who: "", say: ["The hour strikes."] }];
}
