import { HERO_STRIDE } from "@vektor/longshadow-wasm";
import { expect, test } from "vite-plus/test";
import { createCamera } from "./camera";

const make = () => ({
  position: new Float32Array(3),
  target: new Float32Array(3),
  fov: 1,
  near: 0.1,
  roll: 0,
});

test("the camera stands behind her and comes closer when there is a wall", () => {
  let free = Infinity;
  const camera = make();
  const view = createCamera(camera, { ray: (...a) => Math.min(free, a[6]) });
  const floats = new Float32Array(HERO_STRIDE);
  view.update(floats, 0, 0, 1);
  expect(camera.position[2]).toBeGreaterThan(4);
  free = 2;
  view.update(floats, 0, 0, 0.016);
  expect(Math.hypot(camera.position[2]!, camera.position[1]! - 1.55)).toBeCloseTo(1.65, 1);
});
