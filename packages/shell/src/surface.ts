import type { MaterialTextures } from "@vektor/engine";
import library from "./surface.wgsl?raw";

const mip = (texture: GPUTexture, level: number): GPUTextureView =>
  texture.createView({ dimension: "2d-array", baseMipLevel: level, mipLevelCount: 1 });

/**
 * Fills the surface arrays in compute from the game's `paint` function. GPU work only, one submit.
 * `paint` is WGSL, see surface.wgsl; `sizes` are the metres one repeat of each layer covers.
 * Tangent normals: x along +u, y along +v; walls are meant to be sampled with v = world +Y.
 */
export function createSurfaceTextures(
  device: GPUDevice,
  paint: string,
  sizes: readonly number[],
  size = 1024,
): MaterialTextures {
  const LAYERS = sizes.length;
  const mips = Math.log2(size) + 1;
  const { TEXTURE_BINDING, STORAGE_BINDING, COPY_SRC, COPY_DST } = GPUTextureUsage;
  const array = (
    label: string,
    format: GPUTextureFormat,
    usage: GPUTextureUsageFlags,
    mipLevelCount = mips,
  ): GPUTexture =>
    device.createTexture({
      label,
      size: [size, size, LAYERS],
      format,
      usage,
      mipLevelCount,
    });

  const albedo = array(
    "surface textures: albedo",
    "rgba8unorm-srgb",
    TEXTURE_BINDING | COPY_DST | COPY_SRC,
  );
  const surface = array(
    "surface textures: surface",
    "rgba8unorm",
    TEXTURE_BINDING | STORAGE_BINDING | COPY_SRC,
  );
  // sRGB cannot be written by compute: encode by hand into unorm, then copy.
  const encoded = array("encoded", "rgba8unorm", TEXTURE_BINDING | STORAGE_BINDING | COPY_SRC);
  const props = array("props", "rgba16float", TEXTURE_BINDING | STORAGE_BINDING, 1);

  const constants = `const LAYERS = ${LAYERS}u;
const SIZE = array<f32, ${LAYERS}>(${sizes.map((s) => s.toFixed(4)).join()});
`;
  const module = device.createShaderModule({
    label: "surface textures",
    code: library + constants + paint,
  });
  const pipeline = (entryPoint: string): GPUComputePipeline =>
    device.createComputePipeline({ layout: "auto", compute: { module, entryPoint } });

  const encoder = device.createCommandEncoder({ label: "surface textures" });
  const pass = encoder.beginComputePass();
  const run = (p: GPUComputePipeline, views: [number, GPUTextureView][], width: number): void => {
    pass.setPipeline(p);
    pass.setBindGroup(
      0,
      device.createBindGroup({
        layout: p.getBindGroupLayout(0),
        entries: views.map(([binding, resource]) => ({ binding, resource })),
      }),
    );
    const groups = Math.ceil(width / 8);
    pass.dispatchWorkgroups(groups, groups, LAYERS);
  };

  run(
    pipeline("generate"),
    [
      [0, mip(encoded, 0)],
      [1, mip(props, 0)],
    ],
    size,
  );
  run(
    pipeline("derive"),
    [
      [2, mip(props, 0)],
      [3, mip(surface, 0)],
    ],
    size,
  );
  for (const [texture, p] of [
    [encoded, pipeline("mipAlbedo")],
    [surface, pipeline("mipSurface")],
  ] as const) {
    for (let level = 1; level < mips; level++) {
      run(
        p,
        [
          [4, mip(texture, level - 1)],
          [5, mip(texture, level)],
        ],
        size >> level,
      );
    }
  }
  pass.end();
  for (let level = 0; level < mips; level++) {
    encoder.copyTextureToTexture(
      { texture: encoded, mipLevel: level },
      { texture: albedo, mipLevel: level },
      [size >> level, size >> level, LAYERS],
    );
  }
  device.queue.submit([encoder.finish()]);
  encoded.destroy();
  props.destroy();
  return { albedo, surface };
}
