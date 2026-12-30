import { expect, test } from "vite-plus/test";
import { ground, project } from "./view";

const eye = { position: [3, 9, 12], target: [1, 1, -4], fov: 0.9 };

test("what is east of the target is right of the middle, what is higher is above it", () => {
  const mid = project(eye, 800, 600, 1, 1, -4);
  expect([mid.x, mid.y]).toEqual([expect.closeTo(400), expect.closeTo(300)]);
  expect(project(eye, 800, 600, 3, 1, -4).x).toBeGreaterThan(410);
  expect(project(eye, 800, 600, 1, 3, -4).y).toBeLessThan(290);
  expect(project(eye, 800, 600, 5, 9, 30).z).toBeLessThan(0);
});

test("a point of the ground is found again from its pixel, and the sky has none", () => {
  const p = project(eye, 800, 600, -2, 1.5, 3);
  const g = ground(eye, 800, 600, p.x, p.y, 1.5)!;
  expect([g.x, g.z]).toEqual([expect.closeTo(-2), expect.closeTo(3)]);
  const level = { position: [0, 2, 0], target: [0, 2, -9], fov: 0.9 };
  expect(ground(level, 800, 600, 400, 10, 0)).toBeNull();
});
