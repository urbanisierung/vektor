/** The land: its heights for the ground, what covers it for where no tile is. The paint: packages/engine/src/outdoor/streets.ts. */
import type { Engine } from "@vektor/engine";
import type { City } from "@vektor/hudson-wasm";
import { coverBeach, HALF, LAND_SIDE, readLand, unpack } from "@vektor/newyork";

/** Land lies at least this high over the water, metres. */
export const QUAY = 1;

const file = async (name: string) => unpack(await fetch(new URL(name, document.baseURI)));

/** Returns the map's cover, see `Area`. */
export async function createGround(
  engine: Engine,
  city: Pick<City, "land" | "landmarks">,
  /** Another city than New York: where its files are. Nobody flies there, so it has no solid landmarks. */
  base = "",
): Promise<Uint8Array> {
  const [bytes, boxes] = await Promise.all([
    file(`${base}land.bin`),
    base ? null : file("landmarks.bin"),
  ]);
  city.land(bytes);
  if (boxes) city.landmarks(boxes);
  const { heights, cover } = readLand(bytes);
  if (!base) coverBeach(cover);
  for (let i = 0; i < heights.length; i++) heights[i] = Math.max(heights[i]!, QUAY);
  engine.setTerrain({
    side: LAND_SIDE,
    spacing: (2 * HALF) / (LAND_SIDE - 1),
    min: [-HALF, -HALF],
    heights,
    cover: new Uint8Array(LAND_SIDE * LAND_SIDE),
    layers: [engine.addMaterial({ baseColor: [0.13, 0.125, 0.12], roughness: 0.9 })],
    streets: { cover },
  });
  return cover;
}
