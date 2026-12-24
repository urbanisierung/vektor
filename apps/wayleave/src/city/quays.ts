/** Where a city stands at the water its shore is a wall of stone; everywhere else the land runs out softly. */
import { type Tile, UNIT } from "@vektor/newyork";
import { CHUNK } from "@vektor/wayleave-wasm";

/** Metres between the heights of a tile's land, and how many lie along a side. */
export const BED = 8;
export const BEDS = CHUNK / BED + 1;
/** How far from a road or a lot its quay may lie, metres. */
const REACH = 30;
/** Metres up for one to the side, from where on a shore is no beach. */
const STEEP = 0.12;

const pack = ([x, z]: readonly [number, number]): number =>
  ((Math.round(x * UNIT) & 0xffff) | (Math.round(z * UNIT) << 16)) >>> 0;

/** `beds`: heights of the land over the water, rows along x. Returns pieces as `StreetTileDesc.shores`. */
export function quays(
  beds: Float32Array,
  { roads, areas }: Pick<Tile, "roads" | "areas">,
): Uint32Array<ArrayBuffer> {
  if (!beds.some((h) => h < 0)) return new Uint32Array(0);
  // Cells with something of the city in or around them.
  const cells = BEDS - 1;
  const near = new Uint8Array(cells * cells);
  const around = Math.ceil(REACH / BED);
  const mark = (x: number, z: number): void => {
    const [i, j] = [Math.floor(x / BED), Math.floor(z / BED)];
    for (let v = Math.max(j - around, 0); v <= Math.min(j + around, cells - 1); v++)
      for (let u = Math.max(i - around, 0); u <= Math.min(i + around, cells - 1); u++)
        near[v * cells + u] = 1;
  };
  const follow = (points: Int16Array, first: number, count: number, closed: boolean): void => {
    for (let k = 0; k < count - (closed ? 0 : 1); k++) {
      const [a, b] = [first + k, first + ((k + 1) % count)];
      const [ax, az] = [points[a * 2]! / UNIT, points[a * 2 + 1]! / UNIT];
      const [bx, bz] = [points[b * 2]! / UNIT, points[b * 2 + 1]! / UNIT];
      const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / 16) || 1;
      for (let s = 0; s <= steps; s++)
        mark(ax + ((bx - ax) * s) / steps, az + ((bz - az) * s) / steps);
    }
  };
  let at = 0;
  for (const size of roads.sizes) {
    follow(roads.points, at, size, false);
    at += size;
  }
  at = 0;
  for (const size of areas.sizes) {
    follow(areas.points, at, size, true);
    at += size;
  }

  const words: number[] = [];
  for (let j = 0; j < cells; j++) {
    for (let i = 0; i < cells; i++) {
      if (!near[j * cells + i]) continue;
      const k = j * BEDS + i;
      const [a, b, c, d] = [beds[k]!, beds[k + 1]!, beds[k + BEDS]!, beds[k + BEDS + 1]!];
      // As the land is drawn: two triangles, split from the first corner to the last.
      const [p, q, r, s] = [
        [i, j, a],
        [i + 1, j, b],
        [i, j + 1, c],
        [i + 1, j + 1, d],
      ] as const;
      for (const [one, two, three] of [
        [p, s, q],
        [p, r, s],
      ] as const) {
        const wet = [one, two, three].filter((v) => v[2] < 0);
        if (wet.length === 0 || wet.length === 3) continue;
        // The corner that is alone on its side, then the others the way round.
        const all = [one, two, three];
        const alone = all.findIndex((v) => v[2] < 0 === (wet.length === 1));
        const tip = all[alone]!;
        const cut = (to: readonly [number, number, number]): readonly [number, number] => {
          const t = tip[2] / (tip[2] - to[2]);
          return [(tip[0] + (to[0] - tip[0]) * t) * BED, (tip[1] + (to[1] - tip[1]) * t) * BED];
        };
        const [from, to] = [cut(all[(alone + 1) % 3]!), cut(all[(alone + 2) % 3]!)];
        // The slope of this triangle's plane: legs along x and z.
        const corner =
          one === p && three === q ? [q[2] - p[2], s[2] - q[2]] : [s[2] - r[2], r[2] - p[2]];
        if (Math.hypot(corner[0]!, corner[1]!) / BED < STEEP) continue;
        // Water lies to the right of the way.
        const turned = tip[2] < 0;
        words.push(...(turned ? [pack(to), pack(from)] : [pack(from), pack(to)]), 0);
      }
    }
  }
  return new Uint32Array(words);
}
