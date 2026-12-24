import { expect, test } from "vite-plus/test";
import { type EngineContext, type Stats, type StreetTileDesc, type Terrain } from "../api";
import { CORNERS, createQuays, quayBox } from "./quays";
import { type Scene } from "./scene";

const terrain = {
  side: 2,
  spacing: 1000,
  min: [0, 0],
  heights: new Float32Array([4, 4, 4, 4]),
} as unknown as Terrain;

const pack = (x: number, z: number) => ((x & 0xffff) | (z << 16)) >>> 0;
const tile = (words: number[]) =>
  ({ origin: [100, 200], shores: new Uint32Array(words) }) as unknown as StreetTileDesc;

test("the box of a tile's shores holds both ends, the sand before them and the walls down into the water", () => {
  // From (0, 0) to (32 m, -8 m).
  const desc = tile([pack(0, 0), pack(256, -64), 4]);
  const box = quayBox(desc, terrain);
  [90, -1.5, 182, 142, 4.12, 210].forEach((v, i) => expect(box[i]).toBeCloseTo(v));
  // The drawn land is never lower than a metre.
  expect(quayBox(desc, null)[4]).toBeCloseTo(1.12);
});

test("every quad faces the water, which is on the right of the way", () => {
  // Eastwards: z points south, so right of the way is +z.
  const along = [1, 0, 0];
  const water = [0, 0, 1];
  // Across a quad: down a wall, out along a coping, out and down a beach.
  for (const across of [[0, -1, 0], water, [0, -1, 9]]) {
    const at = (v: number) =>
      along.map(
        (a, i) => a * ((CORNERS.along >> v) & 1) + across[i]! * ((CORNERS.across >> v) & 1),
      );
    for (const first of [0, 3]) {
      const [p, q, r] = [at(first), at(first + 1), at(first + 2)];
      const [ux, uy, uz] = q.map((x, i) => x - p[i]!) as [number, number, number];
      const [vx, vy, vz] = r.map((x, i) => x - p[i]!) as [number, number, number];
      // Counter clockwise seen from the normal's side is the front.
      const normal = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      // Up, or towards the water.
      expect(normal[1]! + normal[2]!).toBeGreaterThan(0);
      expect(normal[2]!).toBeGreaterThanOrEqual(0);
    }
  }
});

test("a tile without shores needs neither a terrain nor buffers", () => {
  const scene = { drawers: [] } as unknown as Scene;
  const quays = createQuays({ device: {} } as EngineContext, scene, {} as Stats, () => null);
  quays.add(tile([])).remove();
  expect(scene.drawers).toHaveLength(0);
});
