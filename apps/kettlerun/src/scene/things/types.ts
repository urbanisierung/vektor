import type { Event, World } from "../../core/world";
import type { Kit } from "../../look/kit";

/** One kind of thing. */
export interface Part {
  show?(event: Event): void;
  update(dt: number, time: number): void;
}
export type Make = (kit: Kit, world: World) => Part | Promise<Part>;

/** Whatever is further from the kettle than this is not in the picture. */
export const SEEN = 22;
