/** The land: its heights for the ground, what covers it for where no tile is. The paint: packages/engine/src/outdoor/streets.ts. */
import type { Engine } from "@vektor/engine";
import type { City } from "@vektor/hudson-wasm";
import { coverBeach, HALF, LAND_SIDE, readLand, unpack } from "@vektor/newyork";
import { readFar } from "@vektor/shell/far";

/** Land lies at least this high over the water, metres. */
export const QUAY = 1;

const file = async (name: string) => unpack(await fetch(new URL(name, document.baseURI)));

/** Returns the map's cover, see `Area`. */
export async function createGround(
  engine: Engine,
  city: Pick<City, "land" | "landmarks">,
  /** Another city than New York: where its files are. */
  base = "",
  /** One flies there: it has solid landmarks. */
  flown = !base,
  /** Mountains, see `Terrain.streets`. */
  peaks?: { snow: number; trees: number; rock?: readonly [number, number, number] },
): Promise<Uint8Array> {
  /** Around New York is the sea; around another city that one flies over is more country. */
  const inland = flown && base !== "";
  const [bytes, boxes, beyond] = await Promise.all([
    file(`${base}land.bin`),
    flown ? file(`${base}landmarks.bin`) : null,
    inland ? file(`${base}far.bin`) : null,
  ]);
  city.land(bytes);
  if (boxes) city.landmarks(boxes);
  const { heights, cover } = readLand(bytes);
  if (!base) coverBeach(cover);
  for (let i = 0; i < heights.length; i++) heights[i] = Math.max(heights[i]!, QUAY);
  const plain = (r: number, g: number, b: number) =>
    engine.addMaterial({ baseColor: [r, g, b], roughness: 0.95 });
  const far = beyond && readFar(beyond.slice().buffer);
  engine.setTerrain({
    side: LAND_SIDE,
    spacing: (2 * HALF) / (LAND_SIDE - 1),
    min: [-HALF, -HALF],
    heights,
    cover: new Uint8Array(LAND_SIDE * LAND_SIDE),
    layers: [
      engine.addMaterial({ baseColor: [0.13, 0.125, 0.12], roughness: 0.9 }),
      // Meadow, forest, rock and snow, seen from afar.
      ...(far
        ? [
            plain(0.085, 0.115, 0.035),
            plain(0.03, 0.05, 0.022),
            plain(0.16, 0.15, 0.13),
            plain(0.7, 0.72, 0.75),
          ]
        : []),
    ],
    streets: { cover, gardens: inland, ...(peaks && { peaks }) },
    ...(far && {
      beyond: {
        reach: far.reach,
        peaks: [peaks ? 3500 : 1100],
        snow: peaks?.snow ?? 4000,
        layers: { low: 1, wood: 2, steep: 3, high: 4 },
        map: far,
      },
    }),
  });
  return cover;
}
