/** What land/ builds and others need to know: where people stand on walls, roofs and boats, and what is solid for a camera. */
import type { Ground } from "../part";
import type { Spot } from "../venue/plan";

export interface Built {
  /** Places for one person each, and how many of them are taken, 0..1. */
  readonly walks: { readonly spots: readonly Spot[]; readonly crowd: number }[];
  /** x, z and the height of its top. */
  readonly solid: (readonly [number, number, number])[];
}
const all = new WeakMap<Ground["heights"], Built>();
export const builtIn = (ground: Ground): Built => {
  let found = all.get(ground.heights);
  if (!found) all.set(ground.heights, (found = { walks: [], solid: [] }));
  return found;
};
