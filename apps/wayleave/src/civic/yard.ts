/** The painted ground and the trees around a building with a name, for the tile it stands in. */
import { Area } from "@vektor/newyork";
import type { P2 } from "@vektor/shell/shape";
import { boxOf, chance, Ground, type Point, type Yard } from "../city/houses/kit";
import { Tree } from "../city/order";
import { MODELS } from "./models";

/** On the map `paved` may be a court nobody has marked; here it never is. */
const groundOf = (kind: keyof typeof Area): number =>
  kind === "paved" ? Ground.forecourt : Area[kind];

export function civicYard(y: Yard): void {
  const { lot, wide, deep } = y;
  const model = MODELS[lot.item - 1]!;
  // Models look from the street with x to the left, and count from the middle of the plot.
  const put = ([x, z]: P2): Point => [-x, z + deep / 2];
  y.area(lot.built < 1 ? Area.sand : groundOf(model.ground), boxOf(0, deep / 2, wide, deep));
  if (lot.built < 1) return;
  let over = false;
  for (const { kind, ring } of model.yard ?? []) {
    // Clockwise seen from above, as tiles want it.
    const turn = ring.reduce((sum, [a, b], i) => {
      const [u, v] = ring[(i + 1) % ring.length]!;
      return sum + a * v - u * b;
    }, 0);
    y.area(groundOf(kind), (turn > 0 ? ring : ring.toReversed()).map(put), over);
    over ||= kind === "water";
  }
  for (const [i, at] of (model.trees ?? []).entries())
    y.tree(Tree.garden, ...put(at), 7 + 5 * chance(lot.seed, i));
}
