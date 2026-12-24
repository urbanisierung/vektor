import { expect, test } from "vite-plus/test";
import opaqueShader from "../renderer/opaque.wgsl?raw";
import { halve, spread } from "./harbour";

test("a smaller picture holds the mean of four", () => {
  const out = new Uint8Array(4);
  halve(new Uint8Array([0, 4, 10, 10, 8, 12, 10, 10, 0, 0, 1, 1, 0, 0, 1, 2]), 4, out);
  expect([...out]).toEqual([6, 10, 0, 1]);
});

test("the scene's shading still has the line where the water puts its skyline", () => {
  expect(opaqueShader.split("around = environment_radiance(")).toHaveLength(2);
});

test("a flow is spread over more places, corner on corner", () => {
  const out = spread(new Int8Array([0, 0, 100, 10, 0, 0, 100, 10]), 2, 3);
  expect([...out.subarray(0, 12)]).toEqual([0, 0, 0, 0, 50, 5, 0, 0, 100, 10, 0, 0]);
  expect([...spread(new Int8Array([7, 8]), 1, 2).subarray(12)]).toEqual([7, 8, 0, 0]);
  expect([...spread(new Int8Array([1, 2, 3, 4, 5, 6, 7, 8]), 2, 2).subarray(12)]).toEqual([
    7, 8, 0, 0,
  ]);
});
