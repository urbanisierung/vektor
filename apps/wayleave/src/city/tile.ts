/** What the sim says about a chunk of the city, as a `Tile` of packages/newyork, whose makers do the rest. */
import { Area, type Tile } from "@vektor/newyork";
import { CHUNKS } from "@vektor/wayleave-wasm";
import { emptyPlan, openYard } from "./houses/kit";
import { lotsOf } from "./houses/lots";
import { build } from "./houses";
import { cornerOf, GRID, type Order, type Places, STEP } from "./order";
import { streetsOf } from "./streets";

export function makeTile(order: Order): { tile: Tile; places: Places } {
  const [x0, z0] = cornerOf(order.id, CHUNKS);
  const { heights } = order;
  const groundAt = (x: number, z: number): number => {
    const i = Math.min(Math.max((x - x0) / STEP + 1, 0), GRID - 1.001);
    const j = Math.min(Math.max((z - z0) / STEP + 1, 0), GRID - 1.001);
    const [c, r] = [Math.floor(i), Math.floor(j)];
    const at = r * GRID + c;
    const north = heights[at]! + (heights[at + 1]! - heights[at]!) * (i - c);
    const south = heights[at + GRID]! + (heights[at + GRID + 1]! - heights[at + GRID]!) * (i - c);
    return north + (south - north) * (j - r);
  };
  const plan = emptyPlan();
  const lots = lotsOf(order);
  for (let i = 0; i < order.own; i++) build(openYard(lots[i]!, plan, x0, z0, groundAt));

  const { trees, cars, things } = plan;
  // The painter wants all water in one piece: first what lies under it, then the water, then what lies on it.
  const layer = (a: (typeof plan.areas)[number]) => (a.kind === Area.water ? 1 : a.over ? 2 : 0);
  const areas = plan.areas.toSorted((a, b) => layer(a) - layer(b));
  // Tallest first, as `buildBlock` wants them.
  const houses = plan.houses.toSorted((a, b) => b.top - a.top);
  const n = houses.length;
  const none = new Uint8Array(n);
  return {
    tile: {
      buildings: {
        rings: new Uint16Array(n).fill(1),
        sizes: Uint16Array.from(houses, (h) => h.ring.length / 2),
        points: Int16Array.from(houses.flatMap((h) => h.ring)),
        top: Uint16Array.from(houses, (h) => h.top),
        base: Uint16Array.from(houses, (h) => h.base),
        ground: Int16Array.from(houses, (h) => h.ground),
        kind: Uint8Array.from(houses, (h) => h.kind),
        roof: Uint8Array.from(houses, (h) => h.roof),
        roofHeight: Uint16Array.from(houses, (h) => h.roofHeight),
        mark: none,
        colour: Uint16Array.from(houses, (h) => h.colour),
        roofColour: Uint16Array.from(houses, (h) => h.roofColour),
        material: Uint8Array.from(houses, (h) => h.stuff),
        roofTurn: Uint8Array.from(houses, (h) => h.roofTurn),
        floors: none,
        seed: Uint16Array.from(houses, (h) => h.seed),
        edges: Uint8Array.from(houses.flatMap((h) => h.edges)),
        eaves: houses.map((h) => h.eaves),
      },
      things,
      roads: streetsOf(order.roads, order.nodes, x0, z0),
      areas: {
        rings: new Uint16Array(areas.length).fill(1),
        sizes: Uint16Array.from(areas, (a) => a.ring.length / 2),
        points: Int16Array.from(areas.flatMap((a) => a.ring)),
        kind: Uint8Array.from(areas, (a) => a.kind),
      },
      trees: new Int16Array(0),
    },
    places: { trees: Float32Array.from(trees), cars: Float32Array.from(cars) },
  };
}
