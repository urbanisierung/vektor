import { UNIT } from "@vektor/newyork";
import { expect, test } from "vite-plus/test";
import { BED, BEDS, quays } from "./quays";

/** Water from x = 508 on. */
const shore = (slope: number): Float32Array =>
  Float32Array.from({ length: BEDS * BEDS }, (_, k) => (508 - (k % BEDS) * BED) * slope);
const none = { sizes: new Uint16Array(0), points: new Int16Array(0) };
const road = {
  sizes: Uint16Array.of(2),
  points: Int16Array.of(490 * UNIT, 100 * UNIT, 490 * UNIT, 300 * UNIT),
};
const cast = (roads: typeof none) =>
  ({ roads, areas: none }) as unknown as Parameters<typeof quays>[1];
const low = (v: number): number => (v << 16) >> 16;

test("a quay stands where a road runs beside steep water", () => {
  const words = quays(shore(0.3), cast(road));
  expect(words.length).toBeGreaterThan(0);
  let long = 0;
  for (let at = 0; at < words.length; at += 3) {
    const [a, b] = [words[at]!, words[at + 1]!];
    expect(low(a) / UNIT).toBeCloseTo(508, 0);
    // Water, at greater x, on the right: the way goes towards less z.
    const step = ((b >> 16) - (a >> 16)) / UNIT;
    expect(step).toBeLessThan(0);
    long -= step;
  }
  expect(long).toBeGreaterThan(200);
  expect(long).toBeLessThan(300);
});
test("none at a beach, none without a city", () => {
  expect(quays(shore(0.05), cast(road))).toHaveLength(0);
  expect(quays(shore(0.3), cast(none))).toHaveLength(0);
});
