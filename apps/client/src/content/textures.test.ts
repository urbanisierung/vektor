import { describe, expect, it, vi } from "vite-plus/test";
import { Layer, LAYERS } from "./materials";
import { createSurfaceTextures } from "./textures";
import shader from "./textures.wgsl?raw";

const constant = (name: string): number =>
  Number(new RegExp(`^const ${name} = (\\d+)u;`, "m").exec(shader)?.[1] ?? -1);

describe("textures.wgsl", () => {
  it("numbers its layers as materials.ts does", () => {
    for (const [name, layer] of Object.entries(Layer)) {
      expect(constant(name.replace(/[A-Z]/g, (c) => `_${c}`).toUpperCase()), name).toBe(layer);
    }
    expect(constant("LAYERS")).toBe(LAYERS);
  });

  it("has one repeat size per layer", () => {
    const sizes = /const SIZE = array<f32, 8>\(([^)]*)\)/.exec(shader)?.[1]?.split(",");
    expect(sizes).toHaveLength(LAYERS);
  });
});

const passing = { setPipeline() {}, setBindGroup() {}, dispatchWorkgroups() {}, end() {} };

/** A GPU that only notes what is made and copied. */
function fakeGpu(features: readonly string[] = []) {
  vi.stubGlobal("GPUTextureUsage", {
    COPY_SRC: 1,
    COPY_DST: 2,
    TEXTURE_BINDING: 4,
    STORAGE_BINDING: 8,
  });
  vi.stubGlobal("GPUBufferUsage", { COPY_SRC: 1, COPY_DST: 2, UNIFORM: 4, STORAGE: 8 });
  const made: GPUTextureDescriptor[] = [];
  const copied: number[] = [];
  const packed: number[] = [];
  const gpu = { made, copied, packed, submits: 0 };
  const device = {
    features: new Set(features),
    createShaderModule: () => ({}),
    createComputePipeline: () => ({ getBindGroupLayout: () => ({}) }),
    createBindGroup: () => ({}),
    createBuffer: () => ({ destroy() {} }),
    createTexture(desc: GPUTextureDescriptor) {
      made.push(desc);
      const [width, height, depthOrArrayLayers] = desc.size as number[];
      const { mipLevelCount } = desc;
      return {
        width,
        height,
        depthOrArrayLayers,
        mipLevelCount,
        createView: () => ({}),
        destroy() {},
      };
    },
    createCommandEncoder: () => ({
      beginComputePass: () => passing,
      copyTextureToTexture(from: GPUTexelCopyTextureInfo) {
        copied.push(from.mipLevel ?? 0);
      },
      copyBufferToTexture(_: GPUTexelCopyBufferInfo, to: GPUTexelCopyTextureInfo) {
        packed.push(to.mipLevel ?? 0);
      },
      finish: () => ({}),
    }),
    queue: { submit: () => void gpu.submits++, writeBuffer() {} },
  } as unknown as GPUDevice;
  return { gpu, device };
}

const out = (made: readonly GPUTextureDescriptor[]) =>
  made.filter((d) => d.label?.startsWith("surface textures: "));

describe("createSurfaceTextures", () => {
  it("makes two mipped arrays with one submit and little CPU time", () => {
    const { gpu, device } = fakeGpu(["texture-compression-etc2"]);

    const start = performance.now();
    createSurfaceTextures(device);
    expect(performance.now() - start).toBeLessThan(30);

    expect(gpu.submits).toBe(1);
    expect(out(gpu.made).map((d) => d.format)).toEqual(["rgba8unorm-srgb", "rgba8unorm"]);
    for (const d of out(gpu.made)) {
      expect(d.size).toEqual([1024, 1024, LAYERS]);
      expect(d.mipLevelCount).toBe(11);
    }
    expect(gpu.copied).toEqual([...Array(11).keys()]);
    expect(gpu.packed).toEqual([]);
    vi.unstubAllGlobals();
  });

  it("packs the colours on a phone", () => {
    const { gpu, device } = fakeGpu(["texture-compression-etc2"]);
    vi.stubGlobal("matchMedia", () => ({ matches: true }));

    createSurfaceTextures(device, 512);

    expect(out(gpu.made).map((d) => d.format)).toEqual(["etc2-rgba8unorm-srgb", "rgba8unorm"]);
    expect(gpu.packed).toEqual([...Array(10).keys()]);
    expect(gpu.copied).toEqual([]);
    expect(gpu.submits).toBe(1);
    vi.unstubAllGlobals();
  });
});
