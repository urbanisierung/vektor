import { expect, test } from "vite-plus/test";
import { nearest, SOURCE } from "./smoke";

const row = (...xs: number[]) => new Float32Array(xs.flatMap((x) => [x, 0, 0, 1, 1, 100]));

test("the nearest chimneys smoke, those out of reach do not", () => {
  const sources = row(90, 5, 300, -20, 40, 1);
  expect(sources.length).toBe(6 * SOURCE);
  const out = new Int32Array(3);
  const n = nearest(out, new Float64Array(3), sources, [0, 0, 0]);
  expect([n, ...out]).toEqual([3, 5, 1, 3]);
  const all = new Int32Array(8);
  expect(nearest(all, new Float64Array(8), sources, [0, 0, 0])).toBe(5);
  expect([...all.subarray(0, 5)]).toEqual([5, 1, 3, 4, 0]);
});
