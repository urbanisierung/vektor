/** The ground, as the sim has it, and whenever somebody shapes it. */
import { Area } from "@vektor/newyork";
import { COVER_SIDE, LAND_SIDE, Stat, WORLD } from "@vektor/wayleave-wasm";
import type { Part, Setup } from "../game";

/** Land is drawn at least this high over the water, metres. */
const EDGE = 0.05;
const SPACING = (2 * WORLD) / (LAND_SIDE - 1);
/** How far one sees, metres from the middle. */
const REACH = 42_000;
/** What the ground looks like on the whole, for where the map ends: as streets_natural.wgsl paints it. */
const LOOKS: readonly (readonly [area: number, r: number, g: number, b: number])[] = [
  [Area.grass, 0.075, 0.094, 0.029],
  [Area.wood, 0.028, 0.042, 0.014],
  [Area.rock, 0.17, 0.155, 0.13],
  [Area.sand, 0.16, 0.14, 0.08],
  [Area.marsh, 0.09, 0.088, 0.036],
  [Area.farm, 0.115, 0.115, 0.045],
  [Area.heath, 0.09, 0.08, 0.042],
  [Area.water, 0.05, 0.055, 0.035],
];

/** Which height lies nearest to a place, along x or z. */
const at = (v: number): number =>
  Math.min(Math.max(Math.round((v + WORLD) / SPACING), 0), LAND_SIDE - 1);

export function createLand({ engine, city }: Setup): Part {
  const heights = city.heights();
  const cover = city.cover();
  if (cover.length !== COVER_SIDE ** 2) throw new Error("not the land");
  const { horizon, snow } = city.place();
  /** What is drawn. */
  const shown = heights.map((h) => Math.max(h, EDGE));
  const layerOf = new Uint8Array(256);
  LOOKS.forEach(([area], layer) => (layerOf[area] = layer));
  const layers = LOOKS.map(([, ...baseColor]) =>
    engine.addMaterial({ baseColor, roughness: 0.95 }),
  );
  const snowy = engine.addMaterial({ baseColor: [0.78, 0.81, 0.86], roughness: 0.7 });
  const coarse = new Uint8Array(LAND_SIDE ** 2);
  for (let k = 0; k < coarse.length; k++)
    coarse[k] = layerOf[cover[Math.floor(k / LAND_SIDE) * 2 * COVER_SIDE + (k % LAND_SIDE) * 2]!]!;
  engine.setTerrain({
    side: LAND_SIDE,
    spacing: SPACING,
    min: [-WORLD, -WORLD],
    heights: shown,
    cover: coarse,
    layers: [...layers, snowy],
    streets: { cover, natural: { beds: heights } },
    beyond: {
      reach: REACH,
      peaks: horizon,
      layers: { low: 5, steep: 2, high: LOOKS.length, wood: 1 },
      snow,
    },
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
          shown[k] = Math.max(heights[k]!, EDGE);
      engine.reshapeTerrain(...box);
    },
  };
}
