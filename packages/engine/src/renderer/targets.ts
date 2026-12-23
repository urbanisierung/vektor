import { FOG_SIZE, type Targets } from "../api";

export type OwnedTargets = Targets & { destroy(): void };

export function createTargets(
  device: GPUDevice,
  width: number,
  height: number,
  output: { width: number; height: number },
): OwnedTargets {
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
  const fog = device.createTexture({
    label: "fog",
    format: "rgba16float",
    dimension: "3d",
    size: [...FOG_SIZE],
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING,
  });
  all.push(fog);
  const compute = GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.COPY_SRC;
  return {
    width,
    height,
    outputWidth: output.width,
    outputHeight: output.height,
    depth: make("depth", "depth32float"),
    normal: make("normal", "rgba16float"),
    velocity: make("velocity", "rg16float"),
    occlusion: make("occlusion", "rgba8unorm", compute),
    reflections: make("reflections", "rgba16float", compute | GPUTextureUsage.COPY_DST, 2),
    hdr: make("hdr", "rgba16float", compute),
    history: make("history", "rgba16float", compute | GPUTextureUsage.COPY_DST),
    fog,
    destroy: () => all.forEach((t) => t.destroy()),
  };
}
