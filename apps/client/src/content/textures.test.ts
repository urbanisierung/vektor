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

describe("createSurfaceTextures", () => {
  it("makes two mipped arrays with one submit and little CPU time", () => {
    vi.stubGlobal("GPUTextureUsage", {
      COPY_SRC: 1,
      COPY_DST: 2,
      TEXTURE_BINDING: 4,
      STORAGE_BINDING: 8,
    });
    const made: GPUTextureDescriptor[] = [];
    let submits = 0;
    const copied: number[] = [];
    const pass = {
      setPipeline() {},
      setBindGroup() {},
      dispatchWorkgroups() {},
      end() {},
    };
    const device = {
      createShaderModule: () => ({}),
      createComputePipeline: () => ({ getBindGroupLayout: () => ({}) }),
      createBindGroup: () => ({}),
      createTexture(desc: GPUTextureDescriptor) {
        made.push(desc);
        return { createView: () => ({}), destroy() {} };
      },
      createCommandEncoder: () => ({
        beginComputePass: () => pass,
        copyTextureToTexture(from: GPUTexelCopyTextureInfo) {
          copied.push(from.mipLevel ?? 0);
        },
        finish: () => ({}),
      }),
      queue: { submit: () => void submits++ },
    } as unknown as GPUDevice;

    const start = performance.now();
    createSurfaceTextures(device);
    expect(performance.now() - start).toBeLessThan(30);

    expect(submits).toBe(1);
    const out = made.filter((d) => d.label?.startsWith("surface textures: "));
    expect(out.map((d) => d.format)).toEqual(["rgba8unorm-srgb", "rgba8unorm"]);
    for (const d of out) {
      expect(d.size).toEqual([1024, 1024, LAYERS]);
      expect(d.mipLevelCount).toBe(11);
    }
    expect(copied).toEqual([...Array(11).keys()]);
    vi.unstubAllGlobals();
  });
});
