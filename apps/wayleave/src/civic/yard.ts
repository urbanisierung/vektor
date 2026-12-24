/** The painted ground and the trees around a building with a name, for the tile it stands in. */
import { Area } from "@vektor/newyork";
import type { P2 } from "@vektor/shell/shape";
import { PLOT } from "@vektor/wayleave-wasm";
import { MODELS } from "./models";
import { SIZES } from "./sizes";

export interface Ground {
  areas: { ring: P2[]; kind: number }[];
  trees: P2[];
}
/** In metres of the world; null: it has no model yet. `back`: away from the road. */
export function groundOf(item: number, [x, z]: P2, [bx, bz]: P2): Ground | null {
  const model = MODELS[item];
  if (!model) return null;
  const put = ([a, b]: P2): P2 => [x + bz * a + bx * b, z - bx * a + bz * b];
  /** Clockwise seen from above, as tiles want it. */
  const ring = (points: readonly P2[]): P2[] => {
    const turn = points.reduce((sum, [a, b], i) => {
      const [u, v] = points[(i + 1) % points.length]!;
      return sum + a * v - u * b;
    }, 0);
    return (turn > 0 ? points : points.toReversed()).map(put);
  };
  const [wide, deep] = SIZES[item]!;
  const [w, d] = [(wide * PLOT) / 2, (deep * PLOT) / 2];
  const plot: P2[] = [
    [-w, -d],
    [w, -d],
    [w, d],
    [-w, d],
  ];
  return {
    areas: [{ kind: model.ground, ring: plot }, ...(model.yard ?? [])].map((yard) => ({
      kind: Area[yard.kind],
      ring: ring(yard.ring),
    })),
    trees: (model.trees ?? []).map(put),
  };
}
