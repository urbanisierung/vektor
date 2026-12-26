import { expect, test } from "vite-plus/test";
import { PLACES } from "../core/room";
import { World } from "../core/world";
import { createEye } from "./eye";

const camera = () => ({
  position: new Float32Array(3),
  target: new Float32Array(3),
  fov: 1,
  near: 0.1,
  roll: 0,
});

test("a ray through a point's place on the screen meets the point again", () => {
  for (const aspect of [16 / 9, 0.46])
    for (const { at } of Object.values(PLACES)) {
      const eye = createEye(camera(), new World());
      eye.watch(...at, true);
      eye.update(0.016, aspect);
      const [u, o, d] = [
        [0, 0],
        [0, 0, 0],
        [0, 0, 0],
      ] as [[number, number], [number, number, number], [number, number, number]];
      expect(eye.project(...at, u)).toBe(true);
      // And it can be seen, away from the edge.
      for (const v of u) expect(Math.abs(v - 0.5)).toBeLessThan(0.44);
      eye.ray(...u, o, d);
      const t = (at[1] - o[1]) / d[1];
      expect(o[0] + d[0] * t).toBeCloseTo(at[0], 2);
      expect(o[2] + d[2] * t).toBeCloseTo(at[2], 2);
    }
});

test("one gets in, looks around, and gets out where one was", () => {
  const world = new World();
  const c = camera();
  const eye = createEye(c, world);
  eye.watch(2, 0, 1, true);
  eye.update(0.016, 1.8);
  const before = Array.from(c.position);
  eye.riding = true;
  for (let i = 0; i < 240; i++) eye.update(1 / 60, 1.8);
  expect(eye.aboard).toBe(1);
  expect(c.position[1]).toBeLessThan(3);
  const ahead = c.target[2]! - c.position[2]!;
  for (let i = 0; i < 60; i++) {
    eye.look(0.05, 0, true);
    eye.update(1 / 60, 1.8);
  }
  expect(Math.abs(c.target[2]! - c.position[2]! - ahead)).toBeGreaterThan(1);
  eye.look(0, 0, false);
  eye.riding = false;
  for (let i = 0; i < 400; i++) eye.update(1 / 60, 1.8);
  for (let k = 0; k < 3; k++) expect(c.position[k]).toBeCloseTo(before[k]!, 2);
});
