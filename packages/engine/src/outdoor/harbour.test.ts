import { expect, test } from "vite-plus/test";
import opaqueShader from "../renderer/opaque.wgsl?raw";
import { halve } from "./harbour";

test("a smaller picture holds the mean of four", () => {
  const out = new Uint8Array(4);
  halve(new Uint8Array([0, 4, 10, 10, 8, 12, 10, 10, 0, 0, 1, 1, 0, 0, 1, 2]), 4, out);
  expect([...out]).toEqual([6, 10, 0, 1]);
});

test("the scene's shading still has the line where the water puts its skyline", () => {
  expect(opaqueShader.split("around = environment_radiance(")).toHaveLength(2);
});
