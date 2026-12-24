/** The ground, as the sim has it. */
import { COVER_SIDE, LAND_SIDE, WORLD } from "@vektor/wayleave-wasm";
import type { Setup } from "../game";

/** Land lies at least this high over the water, metres. */
const QUAY = 0.4;

export function createLand({ engine, city }: Setup): void {
  const heights = city.heights();
  const cover = city.cover();
  if (cover.length !== COVER_SIDE ** 2) throw new Error("not the land");
  for (let i = 0; i < heights.length; i++) heights[i] = Math.max(heights[i]!, QUAY);
  engine.setTerrain({
    side: LAND_SIDE,
    spacing: (2 * WORLD) / (LAND_SIDE - 1),
    min: [-WORLD, -WORLD],
    heights,
    cover: new Uint8Array(LAND_SIDE ** 2),
    layers: [engine.addMaterial({ baseColor: [0.13, 0.125, 0.12], roughness: 0.9 })],
    streets: { cover },
  });
}
