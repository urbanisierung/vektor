/** The painted ground and the trees around a building with a name, for the tile it stands in. */
import { Area } from "@vektor/newyork";
import type { P2 } from "@vektor/shell/shape";
import { boxOf, chance, type Point, type Yard } from "../city/houses/kit";
import { Tree } from "../city/order";
import { MODELS } from "./models";

export function civicYard(y: Yard): void {
  const { lot, wide, deep } = y;
  const model = MODELS[lot.item - 1]!;
  // Models look from the street with x to the left, and count from the middle of the plot.
  const put = ([x, z]: P2): Point => [-x, z + deep / 2];
  y.area(lot.built < 1 ? Area.sand : Area[model.ground], boxOf(0, deep / 2, wide, deep));
  if (lot.built < 1) return;
  for (const { kind, ring } of model.yard ?? []) {
    // Clockwise seen from above, as tiles want it.
    const turn = ring.reduce((sum, [a, b], i) => {
      const [u, v] = ring[(i + 1) % ring.length]!;
      return sum + a * v - u * b;
    }, 0);
    y.area(Area[kind], (turn > 0 ? ring : ring.toReversed()).map(put));
  }
  for (const [i, at] of (model.trees ?? []).entries())
    y.tree(Tree.garden, ...put(at), 7 + 5 * chance(lot.seed, i));
}
