import { FOG_SIZE, type Quality, type Targets } from "../api";

export type OwnedTargets = Targets & { destroy(): void };

export function createTargets(
  device: GPUDevice,
  width: number,
  height: number,
  output: { width: number; height: number },
  { tier, ao, reflections, volumetrics }: Readonly<Quality>,
): OwnedTargets {
  const all: GPUTexture[] = [];
  // What nothing writes stays zero, and one texel of that is enough: reads beyond it give zero, too.
  const make = (
    label: string,
    format: GPUTextureFormat,
    extra = 0,
    scale = 1,
    used = true,
  ): GPUTexture => {
    const texture = device.createTexture({
      label,
      format,
      size: used ? [Math.ceil(width / scale), Math.ceil(height / scale)] : [1, 1],
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT | extra,
    });
    all.push(texture);
    return texture;
  };
  const fog = device.createTexture({
    label: "fog",
    format: "rgba16float",
    dimension: "3d",
    size: volumetrics ? [...FOG_SIZE] : [1, 1, 1],
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING,
  });
  all.push(fog);
  const compute = GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.COPY_SRC;
  const { COPY_SRC, COPY_DST } = GPUTextureUsage;
  const twice = tier === "phone";
  const depth = make("depth", "depth32float", twice ? COPY_SRC : 0);
  return {
    width,
    height,
    outputWidth: output.width,
    outputHeight: output.height,
    depth,
    sampledDepth: twice ? make("depth to sample", "depth32float", COPY_DST) : depth,
    normal: make("normal", "rgba16float"),
    velocity: make("velocity", "rg16float"),
    occlusion: make("occlusion", "rgba8unorm", compute, 1, ao),
    reflections: make(
      "reflections",
      "rgba16float",
      compute | GPUTextureUsage.COPY_DST,
      2,
      reflections,
    ),
    hdr: make("hdr", "rgba16float", compute),
    history: make("history", "rgba16float", compute | GPUTextureUsage.COPY_DST),
    fog,
    destroy: () => all.forEach((t) => t.destroy()),
  };
}
