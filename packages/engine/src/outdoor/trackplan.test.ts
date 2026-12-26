import { expect, test } from "vite-plus/test";
import { type TrackDesc } from "../api";
import { lookAt, mat4, multiply, perspective } from "../math";
import { frustumPlanes } from "../renderer/cull";
import {
  choose,
  PIECE,
  pieceIndices,
  planTrack,
  sowBeside,
  SQUARE_FLOATS,
  SQUARES,
} from "./trackplan";
import { endsOf, LEVEL_AT, LEVELS } from "./turfplan";

// A straight road towards -z, 960 m, grass on the left, asphalt on the right.
const columns = 7;
const across = [-25, -15, -5, 0, 5, 15, 25];
const rows = PIECE * 20;
const points = new Float32Array((rows + 1) * columns * 8);
for (let r = 0; r <= rows; r++)
  across.forEach((d, c) => points.set([d, 0, -r * 2, 0, 1, 0, d, r * 2], (r * columns + c) * 8));
const cover = { width: 64, height: 40, reach: 20, data: new Uint8Array(64 * 40 * 4) };
for (let i = 64 * 20; i < 64 * 40; i++) cover.data[i * 4] = 255;
const desc = { length: 960, points, columns, edges: [2, 4], cover } as unknown as TrackDesc;
const plan = planTrack(desc);
const planesOf = (eye: number[], at: number[]) => {
  const planes = new Float32Array(24);
  const view = lookAt(mat4(), eye as never, at as never, 0);
  frustumPlanes(planes, 0, multiply(mat4(), perspective(mat4(), 1, 16 / 9, 0.1), view));
  return planes;
};

test("pieces ahead are drawn, far ones coarser, those behind not", () => {
  const eye = [0, 2, -480];
  const shown = new Uint8Array(plan.pieces);
  choose(shown, plan, planesOf(eye, [0, 2, -600]), eye, 1);
  expect(shown[0]).toBe(0);
  expect(shown[10]).toBe(1);
  expect(shown[14]).toBe(2);
  expect(shown[19]).toBe(3 - 1 + Number(480 - 48 > 420));
});

test("levels of one piece share its first and last row", () => {
  for (const stride of [1, 2, 4]) {
    const used = new Set(pieceIndices(columns, stride));
    for (let c = 0; c < columns; c++) {
      expect(used.has(c)).toBe(true);
      expect(used.has(PIECE * columns + c)).toBe(true);
    }
    expect(Math.max(...used)).toBe((PIECE + 1) * columns - 1);
  }
});

test("squares lie on the ground, side by side, only where something grows", () => {
  const squares = new Float32Array(SQUARES * SQUARE_FLOATS);
  const counts = new Uint32Array(LEVELS);
  const ends = endsOf({ most: 1000, full: 3, reach: 30 });
  const eye = [0, 1, -480];
  sowBeside(squares, counts, desc, plan, ends, 1, eye, planesOf(eye, [-10, 0, -500]));
  const seen = new Set<string>();
  let nearest = Infinity;
  for (let level = 0; level < LEVELS; level++)
    for (let i = 0; i < counts[level]!; i++) {
      const q = squares.subarray((LEVEL_AT[level]! + i) * SQUARE_FLOATS);
      const [s, beyond, side] = [q[3]!, q[7]!, q[11]!];
      expect(side).toBe(-1);
      expect(q[0]).toBeCloseTo(-5 - beyond, 3);
      expect(q[4]).toBeCloseTo(-6 - beyond, 3);
      expect(q[2]).toBeCloseTo(-s, 3);
      expect(q[14]).toBeCloseTo(-s - 1, 3);
      seen.add(`${s},${beyond}`);
      nearest = Math.min(nearest, Math.hypot(q[0]!, q[2]! + 480));
    }
  const total = counts.reduce((a, n) => a + n, 0);
  expect(total).toBeGreaterThan(200);
  expect(seen.size).toBe(total);
  expect(nearest).toBeLessThan(8);
});
