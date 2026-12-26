import { expect, test } from "vite-plus/test";
import { LEGS, pointsOn, prepare } from "./bench";

test("the test's race is always the same, unless the address says otherwise", () => {
  const params = new URLSearchParams("bench&sky=0");
  prepare(params);
  expect(params.get("sky")).toBe("0");
  expect(params.get("seed")).toBe("7");
  expect(params.has("auto")).toBe(true);
});

const at = (place: ArrayLike<number>) => new Float32Array([place[0]!, 10, place[1]!]);

test("every leg stands beside the road, over the ground", () => {
  const points = pointsOn({ at });
  expect(points).toHaveLength(LEGS.length + 1);
  expect(points[0]!.eye.map((v) => Math.round(v))).toEqual([-190, 13, 3]);
  for (const { eye } of points) expect(eye[1]).toBeGreaterThan(11);
});
