import { expect, test } from "vite-plus/test";
import { buildEdge, EDGE, outlineOf } from "./edge";

/** A square pond of 20 m out of two triangles that share no corner, decimetres. */
const pond = {
  points: [0, 5, 0, 200, 5, 0, 200, 5, 200, 0, 5, 0, 200, 5, 200, 0, 5, 200],
  triangles: [0, 1, 2, 3, 4, 5],
};

test("the outline of a water is every side that only one triangle has", () => {
  const sides = outlineOf(pond);
  expect(sides.length).toBe(4);
  const run = sides.reduce((sum, [a, b]) => sum + Math.hypot(b[0] - a[0], b[2] - a[2]), 0);
  expect(run).toBeCloseTo(80);
});
test("its stone lies outside of the water, whichever way the triangles turn", () => {
  for (const triangles of [pond.triangles, pond.triangles.toReversed()]) {
    const { vertices } = buildEdge({ ...pond, triangles }).build([0, 0, 0]);
    let wide = 0;
    for (let i = 0; i < vertices.length; i += 8) {
      const [x, y, z] = [vertices[i]!, vertices[i + 1]!, vertices[i + 2]!];
      const inside = Math.min(x, z, 20 - x, 20 - z);
      expect(inside).toBeLessThan(0.001);
      wide = Math.max(wide, -inside);
      expect(y).toBeLessThanOrEqual(0.5 + EDGE.over + 0.001);
    }
    expect(wide).toBeGreaterThan(EDGE.wide * 0.6);
  }
});
