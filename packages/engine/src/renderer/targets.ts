import type { Targets } from "../api";

export type OwnedTargets = Targets & { destroy(): void };

export function createTargets(device: GPUDevice, width: number, height: number): OwnedTargets {
  const all: GPUTexture[] = [];
  const make = (label: string, format: GPUTextureFormat, extra = 0, scale = 1): GPUTexture => {
    const texture = device.createTexture({
      label,
      format,
      size: [Math.ceil(width / scale), Math.ceil(height / scale)],
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT | extra,
    });
    all.push(texture);
    return texture;
  };
  const compute = GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.COPY_SRC;
  return {
    width,
    height,
    depth: make("depth", "depth32float"),
    normal: make("normal", "rgba16float"),
    velocity: make("velocity", "rg16float"),
    occlusion: make("occlusion", "rgba8unorm", compute),
    reflections: make("reflections", "rgba16float", compute, 2),
    hdr: make("hdr", "rgba16float", compute),
    history: make("history", "rgba16float", compute | GPUTextureUsage.COPY_DST),
    destroy: () => all.forEach((t) => t.destroy()),
  };
}
