import type { Level, Mover } from "../core/level";
import type { Kit, Model } from "../look/kit";

/** What a level looks like. Its pieces have to lie where the rules have them (`level.solids`, `ledges`, `ramps`). */
export interface Theme {
  /** Builds everything that stands still, light and air. */
  build(kit: Kit, level: Level): Backdrop;
  /** What a mover looks like: its top at height 0, from x 0 to its width, the middle at z 0. */
  carrier(kit: Kit, mover: Mover): Model;
}
export interface Backdrop {
  /** Once per frame, with the middle of the picture. */
  update(dt: number, time: number, x: number, y: number): void;
}
