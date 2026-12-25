/** The ground, as the sim has it, and whenever somebody shapes it. */
import { Area } from "@vektor/newyork";
import { COVER_SIDE, FLOW_SIDE, FLOW_UNIT, LAND_SIDE, Stat, WORLD } from "@vektor/wayleave-wasm";
import type { Part, Setup } from "../game";

/** Land is drawn at least this high over the water, metres. */
const EDGE = 0.05;
const SPACING = (2 * WORLD) / (LAND_SIDE - 1);
/** How fast a flood comes and goes on the screen, metres a second. */
const RISE = 0.25;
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

export function createLand({ engine, city, still, params }: Setup): Part {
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
    streets: {
      cover,
      natural: { beds: heights, flow: { side: FLOW_SIDE, unit: FLOW_UNIT, data: city.flow() } },
    },
    beyond: {
      reach: REACH,
      peaks: horizon,
      layers: { low: 5, steep: 2, high: LOOKS.length, wood: 1 },
      snow,
    },
  });
  let seen = city.stats[Stat.land]!;
  /** Of a flood: where it goes, where it is. */
  let flood = 0;
  /** `?water=2`: a flood to look at. */
  const held = Number(params.get("water") ?? 0);
  let level = 0;
  const float = (dt: number, shaped: boolean): void => {
    const now = held || city.stats[Stat.water]!;
    if (now !== flood || (shaped && now > 0)) {
      // What the last flood reached stays wet until the water has gone.
      const wet = now > 0 ? city.flood(held) : null;
      if (wet) engine.raiseWater(level, wet);
      flood = now;
    }
    if (level === flood) return;
    const step = still ? Infinity : dt * RISE;
    level += Math.min(Math.max(flood - level, -step), step);
    engine.raiseWater(level);
  };
  return {
    update(dt) {
      const version = city.stats[Stat.land]!;
      float(dt, version !== seen);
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
