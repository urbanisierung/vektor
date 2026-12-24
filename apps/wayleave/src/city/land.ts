/** The ground, as the sim has it, and whenever somebody shapes it. */
import { COVER_SIDE, LAND_SIDE, Stat, WORLD } from "@vektor/wayleave-wasm";
import type { Part, Setup } from "../game";

/** Land lies at least this high over the water, metres. */
const QUAY = 0.4;

const SPACING = (2 * WORLD) / (LAND_SIDE - 1);
/** Which height lies nearest to a place, along x or z. */
const at = (v: number): number =>
  Math.min(Math.max(Math.round((v + WORLD) / SPACING), 0), LAND_SIDE - 1);

export function createLand({ engine, city }: Setup): Part {
  const heights = city.heights();
  const cover = city.cover();
  if (cover.length !== COVER_SIDE ** 2) throw new Error("not the land");
  /** What is drawn. */
  const shown = heights.map((h) => Math.max(h, QUAY));
  engine.setTerrain({
    side: LAND_SIDE,
    spacing: SPACING,
    min: [-WORLD, -WORLD],
    heights: shown,
    cover: new Uint8Array(LAND_SIDE ** 2),
    layers: [engine.addMaterial({ baseColor: [0.13, 0.125, 0.12], roughness: 0.9 })],
    streets: { cover },
  });
  let seen = city.stats[Stat.land]!;
  return {
    update() {
      const version = city.stats[Stat.land]!;
      if (version === seen) return;
      const box = city.landSince(seen);
      seen = version;
      if (!box) return;
      city.readLand(box, heights, cover);
      for (let j = at(box[1]); j <= at(box[3]); j++)
        for (let k = j * LAND_SIDE + at(box[0]); k <= j * LAND_SIDE + at(box[2]); k++)
          shown[k] = Math.max(heights[k]!, QUAY);
      engine.reshapeTerrain(...box);
    },
  };
}
