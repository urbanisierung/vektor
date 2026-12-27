import type { MaterialTextures } from "@vektor/engine";
import { loadsLess } from "./comeback";
import { PACKED_FORMAT, packPipeline, packTexture } from "./etc2";
import { isPhone } from "./phone";
import library from "./surface.wgsl?raw";

const mip = (
  texture: GPUTexture,
  level: number,
  baseArrayLayer = 0,
  arrayLayerCount?: number,
): GPUTextureView =>
  texture.createView({
    dimension: "2d-array",
    baseMipLevel: level,
    mipLevelCount: 1,
    baseArrayLayer,
    ...(arrayLayerCount !== undefined && { arrayLayerCount }),
  });

/** The library, the constants of these layers, and the WGSL that paints them. */
const code = (paint: string, sizes: readonly number[]): string =>
  `${library}const LAYERS = ${sizes.length}u;
const SIZE = array<f32, ${sizes.length}>(${sizes.map((s) => s.toFixed(4)).join()});
${paint}`;

type Textures = ReturnType<typeof createTextures>;

/** Phones have little memory: colour and height in a quarter of it, where the GPU can. */
export const packs = (device: GPUDevice): boolean =>
  isPhone() && device.features.has("texture-compression-etc2");

function createTextures(device: GPUDevice, LAYERS: number, size: number) {
  const mips = Math.floor(Math.log2(size)) + 1;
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
    packs(device) ? PACKED_FORMAT : "rgba8unorm-srgb",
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

  return { albedo, surface, encoded, props, mips };
}

/** Paints a run of layers, from `first` on. */
interface Generate {
  pipeline: GPUComputePipeline;
  first: number;
  count: number;
  /** At binding 7, for a `paint` that reads it. */
  data?: GPUBuffer;
}

type Shared = Record<"derive" | "mipAlbedo" | "mipSurface", GPUComputePipeline> & {
  pack?: GPUComputePipeline | undefined;
};

/** Records and submits all passes, and drops what only they needed. */
function fill(
  device: GPUDevice,
  { albedo, surface, encoded, props, mips }: Textures,
  size: number,
  generate: readonly Generate[],
  shared: Shared,
): MaterialTextures {
  const LAYERS = albedo.depthOrArrayLayers;
  const across = Math.ceil(size / 8);
  // A submit per layer: a system stops a graphics card that is busy with one for seconds. Phones paint few texels, and
  // iOS 26.3 hangs with many busy submits under way (WebKit bug 311598): all in one there.
  const whole = isPhone() ? device.createCommandEncoder({ label: "surface textures" }) : undefined;
  const numbers = generate.flatMap(({ pipeline, first, count, data }) =>
    Array.from({ length: count }, (_, layer) => {
      const number = device.createBuffer({
        size: 16,
        usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      });
      device.queue.writeBuffer(number, 0, new Uint32Array([layer]));
      const painting = whole ?? device.createCommandEncoder({ label: "surface textures" });
      const pass = painting.beginComputePass({ label: "surface textures" });
      pass.setPipeline(pipeline);
      const entries: GPUBindGroupEntry[] = [
        { binding: 0, resource: mip(encoded, 0, first + layer, 1) },
        { binding: 1, resource: mip(props, 0, first + layer, 1) },
        { binding: 6, resource: { buffer: number } },
      ];
      if (data) entries.push({ binding: 7, resource: { buffer: data } });
      pass.setBindGroup(
        0,
        device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries }),
      );
      pass.dispatchWorkgroups(across, across);
      pass.end();
      if (!whole) device.queue.submit([painting.finish()]);
      return number;
    }),
  );

  const encoder = whole ?? device.createCommandEncoder({ label: "surface textures" });
  const pass = encoder.beginComputePass({ label: "surface textures" });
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
    shared.derive,
    [
      [2, mip(props, 0)],
      [3, mip(surface, 0)],
    ],
    size,
  );
  for (const [texture, p] of [
    [encoded, shared.mipAlbedo],
    [surface, shared.mipSurface],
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
  const packing = shared.pack ? packTexture(device, encoder, shared.pack, encoded, albedo) : [];
  for (let level = 0; level < mips && !shared.pack; level++) {
    encoder.copyTextureToTexture(
      { texture: encoded, mipLevel: level },
      { texture: albedo, mipLevel: level },
      [size >> level, size >> level, LAYERS],
    );
  }
  device.queue.submit([encoder.finish()]);
  encoded.destroy();
  props.destroy();
  for (const number of [...numbers, ...packing]) number.destroy();
  // Small ones, such as skin, are small enough.
  return { albedo, surface: isPhone() && size * LAYERS > 4096 ? halved(device, surface) : surface };
}

/** Without its finest level: a quarter of the memory. For normals and roughness on phones; colours keep all. */
function halved(device: GPUDevice, from: GPUTexture): GPUTexture {
  const { width, height, depthOrArrayLayers, mipLevelCount, format, label } = from;
  const to = device.createTexture({
    label,
    format,
    size: [width / 2, height / 2, depthOrArrayLayers],
    mipLevelCount: mipLevelCount - 1,
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.COPY_SRC,
  });
  const encoder = device.createCommandEncoder();
  for (let level = 1; level < mipLevelCount; level++) {
    encoder.copyTextureToTexture(
      { texture: from, mipLevel: level },
      { texture: to, mipLevel: level - 1 },
      [width >> level, height >> level, depthOrArrayLayers],
    );
  }
  device.queue.submit([encoder.finish()]);
  from.destroy();
  return to;
}

/**
 * Fills the surface arrays in compute from the game's `paint` function. GPU work only.
 * `paint` is WGSL, see surface.wgsl; `sizes` are the metres one repeat of each layer covers.
 * Tangent normals: x along +u, y along +v; walls are meant to be sampled with v = world +Y.
 */
export function createSurfaceTextures(
  device: GPUDevice,
  paint: string,
  sizes: readonly number[],
  size = 1024,
): MaterialTextures {
  const side = loadsLess() ? size / 2 : size;
  const textures = createTextures(device, sizes.length, side);
  const module = device.createShaderModule({
    label: "surface textures",
    code: code(paint, sizes),
  });
  const pipeline = (entryPoint: string): GPUComputePipeline =>
    device.createComputePipeline({ layout: "auto", compute: { module, entryPoint } });
  const generate = { pipeline: pipeline("generate"), first: 0, count: sizes.length };
  return fill(device, textures, side, [generate], {
    derive: pipeline("derive"),
    mipAlbedo: pipeline("mipAlbedo"),
    mipSurface: pipeline("mipSurface"),
    pack: packs(device) ? device.createComputePipeline(packPipeline(device)) : undefined,
  });
}

/** For modules that only derive and filter. */
const NO_PAINT = `fn paint(layer: u32, uv: vec2f, px: f32) -> Surf {
  return Surf(vec3f(1.0), 0.5, 0.0, 1.0, 1.0);
}`;

/**
 * The same picture as `createSurfaceTextures`, much sooner: each set is a module of its own and all
 * pipelines compile at once, off the main thread. A set has its own `paint` and counts its layers from
 * 0; in the arrays the sets follow one another. `data` is a set's `var<storage, read>` at binding 7.
 */
export async function paintSurfaces(
  device: GPUDevice,
  sets: readonly {
    wgsl: string;
    sizes: readonly number[];
    data?: Float32Array<ArrayBuffer>;
  }[],
  size = 1024,
): Promise<MaterialTextures> {
  const sizes = sets.flatMap((s) => s.sizes);
  const pipeline = (module: GPUShaderModule, entryPoint: string): Promise<GPUComputePipeline> =>
    device.createComputePipelineAsync({ layout: "auto", compute: { module, entryPoint } });
  const module = (label: string, wgsl: string, of: readonly number[]): GPUShaderModule =>
    device.createShaderModule({ label, code: code(wgsl, of) });

  const common = module("surface textures: shared", NO_PAINT, sizes);
  let first = 0;
  const [derive, mipAlbedo, mipSurface, pack, ...generate] = await Promise.all([
    pipeline(common, "derive"),
    pipeline(common, "mipAlbedo"),
    pipeline(common, "mipSurface"),
    packs(device) ? device.createComputePipelineAsync(packPipeline(device)) : undefined,
    ...sets.map((set, i) =>
      pipeline(module(`surface textures: set ${i}`, set.wgsl, set.sizes), "generate"),
    ),
  ]);
  const runs = generate.map((made, i) => {
    const p = made!;
    const count = sets[i]!.sizes.length;
    first += count;
    const from = sets[i]!.data;
    if (!from) return { pipeline: p, first: first - count, count };
    const data = device.createBuffer({
      label: `surface textures: data ${i}`,
      size: from.byteLength,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(data, 0, from);
    return { pipeline: p, first: first - count, count, data };
  });
  const side = loadsLess() ? size / 2 : size;
  const filled = fill(device, createTextures(device, sizes.length, side), side, runs, {
    derive: derive!,
    mipAlbedo: mipAlbedo!,
    mipSurface: mipSurface!,
    pack,
  });
  for (const run of runs) run.data?.destroy();
  return filled;
}
