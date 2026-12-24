import { expect, test } from "vite-plus/test";
import type { Point } from "@vektor/wayleave-wasm";
import { along, bendThrough, curvesOf, gridOf, inBox, nearestOn, straight } from "./strokes";

test("a freehand line becomes few curves without gaps or kinks", () => {
  const drawn = Array.from({ length: 120 }, (_, i): Point => [
    i * 5,
    80 * Math.sin(i / 19) + (i % 2),
  ]);
  const curves = curvesOf(drawn);
  expect(curves.length).toBeLessThan(9);
  expect(curves[0]![0]).toEqual(drawn[0]);
  expect(curves.at(-1)![2]).toEqual(drawn.at(-1));
  for (let i = 1; i < curves.length; i++) {
    const [a, b] = [curves[i - 1]!, curves[i]!];
    expect(a[2]).toEqual(b[0]);
    const out = Math.atan2(a[2][1] - a[1][1], a[2][0] - a[1][0]);
    const into = Math.atan2(b[1][1] - b[0][1], b[1][0] - b[0][0]);
    expect(Math.abs(out - into)).toBeLessThan(1e-6);
  }
  for (const p of drawn)
    expect(Math.min(...curves.map((c) => nearestOn(c, p).away))).toBeLessThan(22);
});
test("a tap draws nothing, a straight line one road", () => {
  expect(curvesOf([[1, 1]])).toEqual([]);
  expect(
    curvesOf([
      [0, 0],
      [50, 1],
      [100, 0],
    ]),
  ).toHaveLength(1);
});
test("a grid fills its rectangle in any direction", () => {
  const roads = gridOf([0, 0], [180, -270], 0);
  expect(roads).toHaveLength(4 + 3);
  expect(roads[0]).toEqual(straight([0, 0], [180, 0]));
  expect(gridOf([0, 0], [10, 200], 0)).toEqual([]);
  const turned = gridOf([0, 0], [0, 250], Math.PI / 4);
  expect(turned.flat().some(([x, z]) => Math.hypot(x, z - 250) < 1e-6)).toBe(true);
});
test("box, bend and steps", () => {
  expect(inBox([5, -5], [0, 0], [10, -10], 0)).toBe(true);
  expect(inBox([5, 5], [0, 0], [10, -10], 0)).toBe(false);
  expect(bendThrough([0, 0], [50, 20], [100, 0])).toEqual([50, 40]);
  expect(along([0, 0], [0, 25], 10)).toHaveLength(3);
});
