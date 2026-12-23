import type { RoomKit } from "../kit";
import type { Furniture } from "../plan";

/** Something that moves or glows differently now and then. Must not allocate in `update`. */
export interface Part {
  update(dt: number, time: number): void;
}

/** What stands in a place. */
export interface Design {
  /** What people bump into. Use the kind `machine`: `build` draws it. */
  solids: readonly Furniture[];
  build(r: RoomKit): readonly Part[] | void;
}

export const solid = (
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
): Furniture => ({ kind: "machine", min: [x0, y0, z0], max: [x1, y1, z1] });
