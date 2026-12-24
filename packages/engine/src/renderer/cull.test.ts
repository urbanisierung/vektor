import { describe, expect, it, vi } from "vite-plus/test";
import { lookAt, mat4, multiply, perspective } from "../math";
import { createRejectedReadback, frustumPlanes } from "./cull";

type Vec = [number, number, number];

const planesOf = (viewProj: Float32Array): Float32Array => {
  const planes = new Float32Array(24);
  frustumPlanes(planes, 0, viewProj);
  return planes;
};
const inside = (planes: Float32Array, [x, y, z]: Vec, radius = 0): boolean => {
  for (let i = 0; i < 24; i += 4) {
    const [a = 0, b = 0, c = 0, d = 0] = planes.subarray(i, i + 4);
    if (a * x + b * y + c * z + d < -radius) return false;
  }
  return true;
};

describe("frustum planes", () => {
  // At (0, 0, 5), looking along -Z, 90 degrees.
  const view = lookAt(mat4(), [0, 0, 5], [0, 0, 0]);

  it("bounds a reversed infinite perspective, with no far plane", () => {
    const planes = planesOf(multiply(mat4(), perspective(mat4(), Math.PI / 2, 1, 1), view));
    expect(inside(planes, [0, 0, 0])).toBe(true);
    expect(inside(planes, [0, 0, -1e6])).toBe(true);
    expect(inside(planes, [0, 0, 4.5])).toBe(false); // before the near plane
    expect(inside(planes, [0, 0, 6])).toBe(false); // behind
    for (const p of [
      [6, 0, 0],
      [-6, 0, 0],
      [0, 6, 0],
      [0, -6, 0],
    ] satisfies Vec[]) {
      expect(inside(planes, p)).toBe(false);
      // 1 m beyond a 45 degree side plane is 0.71 m away from it.
      expect(inside(planes, p, 0.75)).toBe(true);
      expect(inside(planes, p, 0.65)).toBe(false);
    }
  });

  it("bounds an orthographic box on all six sides", () => {
    // x, y in [-2, 2]; view distance 1 to 11 mapped to depth 1..0.
    const ortho = mat4();
    ortho[0] = ortho[5] = 0.5;
    ortho[10] = 0.1;
    ortho[14] = 1.1;
    ortho[15] = 1;
    const planes = planesOf(multiply(mat4(), ortho, view));
    expect(inside(planes, [0, 0, 0])).toBe(true);
    for (const p of [
      [3, 0, 0],
      [-3, 0, 0],
      [0, 3, 0],
      [0, -3, 0],
    ] satisfies Vec[]) {
      expect(inside(planes, p)).toBe(false);
      expect(inside(planes, p, 1.01)).toBe(true);
    }
    expect(inside(planes, [0, 0, 4.5])).toBe(false);
    expect(inside(planes, [0, 0, -7])).toBe(false);
    expect(inside(planes, [0, 0, -7], 1.01)).toBe(true);
  });
});

describe("the readback", () => {
  it("adds up what both phases rejected and drew", async () => {
    vi.stubGlobal("GPUBufferUsage", {});
    vi.stubGlobal("GPUMapMode", { READ: 1 });
    const data = new Uint32Array([1, 2, 30, 40, 0, 0]);
    const device = {
      createBuffer: ({ size }: { size: number }) => ({
        getMappedRange: () => data.buffer.slice(0, size),
        mapAsync: () => Promise.resolve(),
        unmap() {},
        destroy() {},
      }),
    };
    const report = vi.fn();
    const readback = createRejectedReadback(device as unknown as GPUDevice, report);
    const list = { copyRejected() {} };
    const encoder = {} as GPUCommandEncoder;
    readback.record(encoder, list);
    readback.record(encoder, list);
    await Promise.resolve();
    expect(report).toHaveBeenCalledWith(3, 70);
    vi.unstubAllGlobals();
  });
});
