/** Textures for materials, painted on the GPU by WGSL. */
import type { MaterialTextures } from "./api";
import { PACKED_FORMAT, packPipeline, packTexture } from "./etc2";
import { isPhone } from "./phone";
import { paceOf } from "./gpu/pace";
import library from "./surfaces.wgsl?raw";

export { PACKED_FORMAT, packPicture, packPipeline, packTexture } from "./etc2";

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

/** `spare`: more layers than are painted. */
function createTextures(device: GPUDevice, painted: number, size: number, spare = 0) {
  const mips = Math.floor(Math.log2(size)) + 1;
  const { TEXTURE_BINDING, STORAGE_BINDING, COPY_SRC, COPY_DST } = GPUTextureUsage;
  const array = (
    label: string,
    format: GPUTextureFormat,
    usage: GPUTextureUsageFlags,
    layers = painted + spare,
    mipLevelCount = mips,
  ): GPUTexture =>
    device.createTexture({
      label,
      size: [size, size, layers],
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
    TEXTURE_BINDING | STORAGE_BINDING | COPY_SRC | COPY_DST,
  );
  // sRGB cannot be written by compute: encode by hand into unorm, then copy.
  // Room for one layer, which each uses in turn: for all of them it would be more memory than the result. Phones do
  // all in one submit.
  const at = isPhone() ? painted : 1;
  const usage = TEXTURE_BINDING | STORAGE_BINDING;
  const encoded = array("encoded", "rgba8unorm", usage | COPY_SRC, at);
  const props = array("props", "rgba16float", usage, at, 1);

  return { albedo, surface, encoded, props, mips, painted };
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

/** Milliseconds for one submit: below, the next one may be larger; above, it is smaller. */
const SHORT = 8;
const LONG = 30;

/** Submits all passes and drops what only they needed. Yields where the GPU should first do what it has, and is told how many milliseconds that took. */
function* fill(
  device: GPUDevice,
  { albedo, surface, encoded, props, mips, painted }: Textures,
  size: number,
  generate: readonly Generate[],
  shared: Shared,
): Generator<undefined, MaterialTextures, number> {
  const across = Math.ceil(size / 8);
  // Some rows a submit, and the next one when it is done: a system stops a graphics card that is busy with one for
  // seconds, and cannot draw its own windows behind a long line of them. Phones paint few texels, and iOS 26.3 hangs
  // with many busy submits under way (WebKit bug 311598): all in one there.
  const whole = isPhone() ? device.createCommandEncoder({ label: "surface textures" }) : undefined;
  const numbers: GPUBuffer[] = [];
  const { work } = paceOf(device);
  work.asked += painted;
  let rows = whole ? across : Math.max(1, across >> 4);
  const numbered = (layer: number, row: number): GPUBuffer => {
    const number = device.createBuffer({
      size: 16,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    device.queue.writeBuffer(number, 0, new Uint32Array([layer, row]));
    numbers.push(number);
    return number;
  };

  /** From what is painted to what is sampled: `count` layers from `first` on, which lie at the start of the scratch. */
  const finish = (encoder: GPUCommandEncoder, first: number, count: number): void => {
    const pass = encoder.beginComputePass({ label: "surface textures" });
    const run = (p: GPUComputePipeline, entries: GPUBindGroupEntry[], width: number): void => {
      pass.setPipeline(p);
      pass.setBindGroup(0, device.createBindGroup({ layout: p.getBindGroupLayout(0), entries }));
      const groups = Math.ceil(width / 8);
      pass.dispatchWorkgroups(groups, groups, count);
    };
    run(
      shared.derive,
      [
        { binding: 2, resource: mip(props, 0) },
        { binding: 3, resource: mip(surface, 0, first, count) },
        { binding: 6, resource: { buffer: numbered(first, 0) } },
      ],
      size,
    );
    for (const [texture, from, p] of [
      [encoded, 0, shared.mipAlbedo],
      [surface, first, shared.mipSurface],
    ] as const)
      for (let level = 1; level < mips; level++)
        run(
          p,
          [
            { binding: 4, resource: mip(texture, level - 1, from, count) },
            { binding: 5, resource: mip(texture, level, from, count) },
          ],
          size >> level,
        );
    pass.end();
    if (shared.pack) {
      numbers.push(...packTexture(device, encoder, shared.pack, encoded, albedo));
      return;
    }
    for (let level = 0; level < mips; level++)
      encoder.copyTextureToTexture(
        { texture: encoded, mipLevel: level },
        { texture: albedo, mipLevel: level, origin: [0, 0, first] },
        [size >> level, size >> level, count],
      );
  };

  for (const { pipeline, first, count, data } of generate)
    for (let layer = 0, row = 0; layer < count;) {
      const painting = whole ?? device.createCommandEncoder({ label: "surface textures" });
      const pass = painting.beginComputePass({ label: "surface textures" });
      pass.setPipeline(pipeline);
      const at = whole ? first + layer : 0;
      const entries: GPUBindGroupEntry[] = [
        { binding: 0, resource: mip(encoded, 0, at, 1) },
        { binding: 1, resource: mip(props, 0, at, 1) },
        { binding: 6, resource: { buffer: numbered(layer, row * 8) } },
      ];
      if (data) entries.push({ binding: 7, resource: { buffer: data } });
      pass.setBindGroup(
        0,
        device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries }),
      );
      const now = Math.min(rows, across - row);
      pass.dispatchWorkgroups(across, now);
      pass.end();
      row += now;
      const over = row === across;
      if (!whole) {
        device.queue.submit([painting.finish()]);
        const took = yield;
        if (took < SHORT) rows = Math.min(across, rows * 2);
        else if (took > LONG) rows = Math.max(1, rows >> 1);
        if (over) {
          const encoder = device.createCommandEncoder({ label: "surface textures" });
          finish(encoder, first + layer, 1);
          device.queue.submit([encoder.finish()]);
          yield;
        }
      }
      if (!over) continue;
      row = 0;
      layer++;
      work.done++;
    }
  if (whole) {
    finish(whole, 0, painted);
    device.queue.submit([whole.finish()]);
  }
  encoded.destroy();
  props.destroy();
  for (const number of numbers) number.destroy();
  // Small ones, such as skin, are small enough.
  return {
    albedo,
    surface: isPhone() && size * painted > 4096 ? halved(device, surface) : surface,
  };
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
 * Fills the surface arrays in compute from your `paint` function. GPU work only, layer by layer, so that the computer
 * stays usable: the textures are there at once, what they show once `Engine.ready` resolves.
 * `paint` is WGSL, see surfaces.wgsl; `sizes` are the metres one repeat of each layer covers.
 * Tangent normals: x along +u, y along +v; walls are meant to be sampled with v = world +Y.
 */
export function createSurfaceTextures(
  device: GPUDevice,
  paint: string,
  sizes: readonly number[],
  size = 1024,
): MaterialTextures {
  const textures = createTextures(device, sizes.length, size);
  const module = device.createShaderModule({
    label: "surface textures",
    code: code(paint, sizes),
  });
  const descriptor = (entryPoint: string): GPUComputePipelineDescriptor => ({
    label: `surface textures: ${entryPoint}`,
    layout: "auto",
    compute: { module, entryPoint },
  });
  const wanted = ["generate", "derive", "mipAlbedo", "mipSurface"].map(descriptor);
  if (packs(device)) wanted.push(packPipeline(device));
  const painting = (made: readonly GPUComputePipeline[]) => {
    const [pipeline, derive, mipAlbedo, mipSurface, pack] = made as [
      GPUComputePipeline,
      GPUComputePipeline,
      GPUComputePipeline,
      GPUComputePipeline,
      GPUComputePipeline?,
    ];
    const generate = { pipeline, first: 0, count: sizes.length };
    return fill(device, textures, size, [generate], { derive, mipAlbedo, mipSurface, pack });
  };
  if (isPhone()) {
    // One submit, and its last step makes a texture.
    const { value } = painting(wanted.map((desc) => device.createComputePipeline(desc))).next();
    return value!;
  }
  const { aside } = paceOf(device);
  aside(async () => {
    await inPieces(
      device,
      painting(await Promise.all(wanted.map((desc) => device.createComputePipelineAsync(desc)))),
    );
  });
  return { albedo: textures.albedo, surface: textures.surface };
}

/** Hands over the next piece only when the GPU has done the last. */
async function inPieces<T>(device: GPUDevice, work: Generator<undefined, T, number>): Promise<T> {
  const { turn } = paceOf(device);
  for (let took = 0; ;) {
    const step = work.next(took);
    if (step.done) return step.value;
    const begun = performance.now();
    await turn();
    took = performance.now() - begun;
  }
}

/** For modules that only derive and filter. */
const NO_PAINT = `fn paint(layer: u32, uv: vec2f, px: f32) -> Surf {
  return Surf(vec3f(1.0), 0.5, 0.0, 1.0, 1.0);
}`;

/**
 * The same picture as `createSurfaceTextures`, much sooner: each set is a module of its own and all
 * pipelines compile at once, off the main thread. A set has its own `paint` and counts its layers from
 * 0; in the arrays the sets follow one another. `data` is a set's `var<storage, read>` at binding 7. `spare` more layers
 * at the end stay empty: for photographs that you upload yourself.
 */
export async function paintSurfaces(
  device: GPUDevice,
  sets: readonly {
    wgsl: string;
    sizes: readonly number[];
    data?: Float32Array<ArrayBuffer>;
  }[],
  size = 1024,
  spare = 0,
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
  const filled = await inPieces(
    device,
    fill(device, createTextures(device, sizes.length, size, spare), size, runs, {
      derive: derive!,
      mipAlbedo: mipAlbedo!,
      mipSurface: mipSurface!,
      pack,
    }),
  );
  for (const run of runs) run.data?.destroy();
  return filled;
}
