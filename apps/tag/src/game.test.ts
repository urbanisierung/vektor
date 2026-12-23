import { Runner } from "@vektor/tag-wasm";
import { expect, test } from "vite-plus/test";
import { eye } from "./game";

test("yaw 0 looks along -Z from eye height, a quarter turn left along -X", () => {
  const floats = new Float32Array(16);
  floats.set([3, 1, 5], Runner.pos);
  floats[Runner.height] = 1.8;
  const camera = { position: new Float32Array(3), target: new Float32Array(3) };
  eye(camera, floats, 0, 0, 0);
  expect([...camera.position].map((v) => +v.toFixed(3))).toEqual([3, 2.65, 5]);
  expect([...camera.target].map((v) => +v.toFixed(3))).toEqual([3, 2.65, 4]);
  eye(camera, floats, 0, Math.PI / 2, 0);
  expect([...camera.target].map((v) => +v.toFixed(3))).toEqual([2, 2.65, 5]);
});
