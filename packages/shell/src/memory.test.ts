import { expect, test } from "vite-plus/test";
import { countMemory, textureBytes } from "./memory";

const made = () => ({ destroy: () => undefined });

test("the size of a texture", () => {
  expect(textureBytes({ size: [4, 4], format: "rgba16float" })).toBe(128);
  expect(textureBytes({ size: { width: 8, height: 2 }, format: "depth16unorm" })).toBe(32);
  expect(textureBytes({ size: [3, 1, 2], format: "rgba8unorm", mipLevelCount: 2 })).toBe(32);
});

test("counts what is there and the most there was, a second destroy not", () => {
  const device = { createBuffer: made, createTexture: made } as unknown as GPUDevice;
  const memory = countMemory(device);
  const a = device.createBuffer({ size: 100, usage: 0 });
  device.createTexture({ size: [5, 5], format: "r8unorm", usage: 0 });
  a.destroy();
  a.destroy();
  expect(memory).toEqual({ now: 25, peak: 125 });
});
