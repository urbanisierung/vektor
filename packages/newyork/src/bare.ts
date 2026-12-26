import { MODELLED } from "./modelled";
import { type Tile, UNIT } from "./tile";

/** Metres. */
const BESIDE = 7;

/** Marks the raised roads along `bare` as if a bridge's model drew them. */
export function strip(
  tile: Tile,
  corner: readonly [number, number],
  bare: readonly (readonly [number, number])[],
): Tile {
  if (bare.length === 0) return tile;
  const { sizes, points, height, bridge } = tile.roads;
  let first = 0;
  for (let i = 0; i < sizes.length; i++) {
    const end = first + sizes[i]!;
    let [raised, along] = [false, true];
    for (let k = first; k < end && along; k++) {
      const [x, z] = [corner[0] + points[k * 2]! / UNIT, corner[1] + points[k * 2 + 1]! / UNIT];
      if (height[k] !== 0) raised = true;
      along = bare.some(([px, pz]) => Math.hypot(px - x, pz - z) < BESIDE);
    }
    if (raised && along) bridge[i] = MODELLED.values().next().value!;
    first = end;
  }
  return tile;
}
