import { describe, expect, it } from "vite-plus/test";
import { lookAt, mat4, multiply, perspective } from "../math";
import { frustumPlanes } from "../renderer/cull";
import {
  BLADES,
  bladeIndices,
  CORNERS,
  countsOf,
  densityAt,
  endsOf,
  LEVEL_AT,
  LEVELS,
  shareOf,
  sow,
  TILES,
  zoomOf,
} from "./turfplan";

const plan = BLADES.high!;
const ends = endsOf(plan);
const look = (eye: number[], at: number[], fov: number) => {
  const planes = new Float32Array(24);
  const m = multiply(
    mat4(),
    perspective(mat4(), fov, 16 / 9, 0.1),
    lookAt(mat4(), eye as never, at as never, 0),
  );
  frustumPlanes(planes, 0, m);
  const tiles = new Uint32Array(TILES);
  const counts = new Uint32Array(LEVELS);
  sow(tiles, counts, ends, zoomOf(fov), eye, planes, [56, 37]);
  return { tiles, counts, all: counts.reduce((a, b) => a + b, 0) };
};

describe("blades of the pitch", () => {
  it("grow around a low camera, never under the gantry", () => {
    expect(look([0, 1.7, 12], [5, 1, 0], 1.05).all).toBeGreaterThan(100);
    expect(look([0, 24, 82], [0, 0, 0], 0.3).all).toBe(0);
  });
  it("lie before the camera and on the grass", () => {
    const { tiles, counts } = look([50, 1, 30], [0, 1, 30], 0.8);
    for (let l = 0; l < LEVELS; l++)
      for (let i = 0; i < counts[l]!; i++) {
        const t = tiles[LEVEL_AT[l]! + i]!;
        const [x, z] = [(t << 16) >> 16, (t | 0) >> 16];
        expect(x).toBeLessThan(52);
        expect(x).toBeGreaterThanOrEqual(49 - ends[LEVELS - 1]! * zoomOf(0.8));
        expect(z).toBeLessThan(37);
      }
  });
  it("stay within 700,000 triangles whatever the lens", () => {
    const per = countsOf(plan);
    for (const [height, fov] of [
      [0.3, 1.05],
      [1.7, 1.2],
      [1.7, 0.2],
      [6, 0.4],
    ] as const) {
      const { counts } = look([0, height, 20], [0, 0.5, 0], fov);
      let sum = 0;
      counts.forEach((n, l) => (sum += n * per[l]! * (CORNERS[l]! - 2)));
      expect(sum * shareOf(zoomOf(fov))).toBeLessThan(700_000);
    }
  });
  it("thin out without a step between levels", () => {
    const per = countsOf(plan);
    expect(per[0]).toBe(plan.most);
    for (let l = 1; l < LEVELS; l++)
      expect(per[l]).toBeGreaterThanOrEqual(densityAt(plan, ends[l - 1]!));
  });
  it("index every corner", () => {
    expect([...bladeIndices(5, 2)]).toEqual([0, 1, 2, 1, 2, 3, 2, 3, 4, 5, 6, 7, 6, 7, 8, 7, 8, 9]);
    expect(plan.most * 7).toBeLessThan(65536);
    expect(BLADES.ultra!.most * 7).toBeLessThan(65536);
  });
});
