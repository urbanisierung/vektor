/** The sand of Coney Island and Brighton Beach, which the map leaves out: drawn by hand along its boardwalk. */
import { Area, COVER_SIDE, cornerOf, TILE, type Tile } from "./tile";

/** World x and z, metres. Seawards it runs out under the water, which is painted over it. */
const SAND: readonly (readonly [number, number])[] = [
  [-2752, 17560],
  [-2362, 17594],
  [-2092, 17596],
  [-1612, 17536],
  [-1312, 17484],
  [-1072, 17446],
  [-472, 17386],
  [-272, 17336],
  [148, 17226],
  [358, 17232],
  [868, 17172],
  [1348, 17142],
  [1363, 17400],
  [868, 17450],
  [148, 17560],
  [-460, 17620],
  [-1072, 17660],
  [-2092, 17800],
  [-2752, 17800],
];

type Point = readonly [number, number];

/** The part of a ring where `sign * p[axis] <= sign * at`. */
function cut(ring: readonly Point[], axis: 0 | 1, at: number, sign: number): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!;
    const b = ring[(i + 1) % ring.length]!;
    const inA = sign * a[axis] <= sign * at;
    const inB = sign * b[axis] <= sign * at;
    if (inA) out.push(a);
    if (inA === inB) continue;
    const t = (at - a[axis]) / (b[axis] - a[axis]);
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}

/** The tile with the sand that lies in it as its first area; most tiles as they are. */
export function withBeach(tile: Tile, column: number, row: number): Tile {
  const [x, z] = cornerOf(column, row);
  let ring: readonly Point[] = SAND;
  for (const axis of [0, 1] as const) {
    const low = axis === 0 ? x : z;
    ring = cut(cut(ring, axis, low, -1), axis, low + TILE, 1);
  }
  if (ring.length < 3) return tile;
  const { areas } = tile;
  const points = ring.flatMap(([px, pz]) => [Math.round((px - x) * 8), Math.round((pz - z) * 8)]);
  return {
    ...tile,
    areas: {
      rings: Uint16Array.of(1, ...areas.rings),
      sizes: Uint16Array.of(ring.length, ...areas.sizes),
      points: Int16Array.of(...points, ...areas.points),
      kind: Uint8Array.of(Area.sand, ...areas.kind),
    },
  };
}

/** Sand on the coarse map too, but for its water. */
export function coverBeach(cover: Uint8Array): void {
  const cell = 20;
  const half = ((COVER_SIDE - 1) * cell) / 2;
  for (let j = Math.floor((17100 + half) / cell); j * cell - half < 17800; j++) {
    const z = j * cell - half;
    for (let i = Math.floor((half - 2760) / cell); i * cell - half < 1370; i++) {
      const x = i * cell - half;
      let inside = false;
      for (let k = 0; k < SAND.length; k++) {
        const [ax, az] = SAND[k]!;
        const [bx, bz] = SAND[(k + 1) % SAND.length]!;
        if (az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax)) inside = !inside;
      }
      const at = j * COVER_SIDE + i;
      if (inside && cover[at] !== Area.water) cover[at] = Area.sand;
    }
  }
}
