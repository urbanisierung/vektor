/** What follows from what: the readings are done when the places say so, in whatever order it happened. */
import { Flag } from "@vektor/longshadow-wasm";
import { holds, type World } from "./runner";
import { Told } from "./told";
import type { FlagId, When } from "./types";

/** In the order of `Flag.READINGS`. */
export const READINGS = ["tarn", "wall", "road", "lamps", "warning"] as const;
export type Reading = (typeof READINGS)[number];
export const reading = (r: Reading): FlagId => Flag.READINGS + READINGS.indexOf(r);

/** What `Flag.LAMP_POSTS` has room for, and how many people must know the signal. */
export const POSTS = 6;
export const KNOWING = 4;

const RULES: readonly { when: When; sets: FlagId }[] = [
  {
    when: {
      has: [Flag.TARN_SLUICE, Flag.TARN_CHANNEL],
      any: [Flag.TARN_TO_LAKE, Flag.TARN_TO_BURN],
    },
    sets: reading("tarn"),
  },
  { when: { has: [Flag.WALL_GAP] }, sets: reading("wall") },
  { when: { has: [Flag.ROAD_CLEAR, Flag.BRIDGE] }, sets: reading("road") },
  { when: { count: [[Flag.LAMP_POSTS, POSTS, POSTS]] }, sets: reading("lamps") },
  {
    when: { has: [Flag.LIGHTHOUSE], count: [[Told.signal, 6, KNOWING]] },
    sets: reading("warning"),
  },
];

/** Once the hour has struck, what is not ready stays so. */
export function follow(world: World, set: (flag: FlagId) => void): void {
  if (world.has(Flag.HOUR_STRUCK)) return;
  for (const rule of RULES) if (!world.has(rule.sets) && holds(rule.when, world)) set(rule.sets);
}
