/** Images of models as layers of the engine's two material arrays. */
import type { MaterialTextures } from "../api";
import { packPipeline, packTexture } from "../etc2";
import { paceOf } from "../gpu/pace";
import { isPhone } from "../phone";
import { PACKED_FORMAT, packs } from "../surfaces";
import type { ModelData, ModelMaterial } from "./gltf";
import code from "./layers.wgsl?raw";

/** What one layer is made of. Images are numbers into `ModelData.images`. */
interface Layer {
  of: ModelData;
  base?: number | undefined;
  metalRough?: number | undefined;
  normal?: number | undefined;
  occlusion?: number | undefined;
  normalScale: number;
  occlusionStrength: number;
  alpha: 0 | 1 | 2;
}
export interface Placing {
  /** Numbers from 0 on, or undefined where a material has no images. */
  layer?: number;
  glow?: number;
  metalMap: boolean;
}

/** Which layers the materials need. Those with the same images share one. */
export function planLayers(models: readonly ModelData[]): {
  layers: Layer[];
  places: Placing[][];
} {
  const layers: Layer[] = [];
  const places = models.map((of) => {
    const known = new Map<string, number>();
    const layerOf = (wanted: Omit<Layer, "of">): number => {
      const key = JSON.stringify(wanted);
      let at = known.get(key);
      if (at === undefined) {
        at = layers.push({ of, ...wanted }) - 1;
        known.set(key, at);
      }
      return at;
    };
    return of.materials.map((m: ModelMaterial): Placing => {
      if (m.alpha === "glass") return { metalMap: false };
      const cut = m.alpha === "cut" && m.base !== undefined;
      const metalMap = !cut && m.metalRough !== undefined;
      const some = m.base ?? m.metalRough ?? m.normal ?? m.occlusion;
      return {
        metalMap,
        ...(some !== undefined && {
          layer: layerOf({
            base: m.base,
            metalRough: m.metalRough,
            normal: m.normal,
            occlusion: m.occlusion,
            normalScale: m.normalScale,
            occlusionStrength: m.occlusionStrength,
            alpha: cut ? 1 : metalMap ? 2 : 0,
          }),
        }),
        ...(m.glow !== undefined && {
          glow: layerOf({ base: m.glow, normalScale: 1, occlusionStrength: 1, alpha: 0 }),
        }),
      };
    });
  });
  return { layers, places };
}

const SRGB = "rgba8unorm-srgb";
const levels = (size: number): number => Math.floor(Math.log2(size)) + 1;

/** Empty arrays for so many layers. */
function createArrays(device: GPUDevice, size: number, count: number): MaterialTextures {
  const usage = GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST;
  const array = (label: string, format: GPUTextureFormat, side: number): GPUTexture =>
    device.createTexture({
      label,
      format,
      size: [side, side, count],
      mipLevelCount: levels(side),
      usage,
    });
  return {
    albedo: array("models: albedo", packs(device) ? PACKED_FORMAT : SRGB, size),
    // Phones have little memory: normals and roughness at half the size, as createSurfaceTextures does.
    surface: array("models: surface", "rgba8unorm", isPhone() && size > 256 ? size / 2 : size),
  };
}

/** An image no larger than a layer. */
async function decode(blob: Blob, size: number): Promise<ImageBitmap> {
  const as = { premultiplyAlpha: "none", colorSpaceConversion: "none" } as const;
  const whole = await createImageBitmap(blob, as);
  if (whole.width <= size && whole.height <= size) return whole;
  const small = await createImageBitmap(whole, {
    ...as,
    resizeWidth: Math.min(size, whole.width),
    resizeHeight: Math.min(size, whole.height),
    resizeQuality: "high",
  });
  whole.close();
  return small;
}

/** Fills the layers of `into` from `first` on; without `into` it makes arrays of `size`. One layer after the other, so that the computer stays usable. */
export async function fillLayers(
  device: GPUDevice,
  layers: readonly Layer[],
  size: number,
  into?: MaterialTextures,
  first = 0,
): Promise<MaterialTextures> {
  const side = into?.albedo.width ?? size;
  if (!Number.isInteger(Math.log2(side)))
    throw new RangeError("the size of layers is a power of two");
  const most = into?.albedo.depthOrArrayLayers ?? device.limits.maxTextureArrayLayers;
  if (first + layers.length > most)
    throw new RangeError(
      `the models need ${layers.length} layers from ${first} on, there are ${most}` +
        (into ? ": give paintSurfaces more spare ones" : ""),
    );
  const { albedo, surface } = into ?? createArrays(device, side, layers.length);
  const { turn, work } = paceOf(device);
  work.asked += layers.length;
  const { TEXTURE_BINDING, COPY_SRC, COPY_DST, RENDER_ATTACHMENT } = GPUTextureUsage;
  const module = device.createShaderModule({ label: "models: layers", code });
  const layout = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
      ...[1, 2, 3, 4].map((binding) => ({
        binding,
        visibility: GPUShaderStage.FRAGMENT,
        texture: {},
      })),
      { binding: 5, visibility: GPUShaderStage.FRAGMENT, buffer: {} },
    ],
  });
  const pipelineOf = (entryPoint: string): Promise<GPURenderPipeline> =>
    device.createRenderPipelineAsync({
      label: `models: ${entryPoint}`,
      layout: device.createPipelineLayout({ bindGroupLayouts: [layout] }),
      vertex: { module },
      fragment: { module, entryPoint, targets: [{ format: SRGB }, { format: "rgba8unorm" }] },
    });
  const packed = albedo.format === PACKED_FORMAT;
  const [paint, half, pack] = await Promise.all([
    pipelineOf("fs"),
    pipelineOf("fs_half"),
    packed ? device.createComputePipelineAsync(packPipeline(device)) : undefined,
  ]);
  const sampler = device.createSampler({ magFilter: "linear", minFilter: "linear" });
  const uniform = device.createBuffer({
    size: 32,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const scratch = (label: string, format: GPUTextureFormat, viewFormats: GPUTextureFormat[] = []) =>
    device.createTexture({
      label,
      format,
      viewFormats,
      size: [side, side],
      mipLevelCount: levels(side),
      usage: TEXTURE_BINDING | RENDER_ATTACHMENT | COPY_SRC,
    });
  const colour = scratch("models: one layer", "rgba8unorm", [SRGB]);
  const relief = scratch("models: one layer's surface", "rgba8unorm");
  const nothing = device.createTexture({
    size: [1, 1],
    format: "rgba8unorm",
    usage: TEXTURE_BINDING,
  });
  const nil = nothing.createView();
  const level = (baseMipLevel: number): [GPUTextureView, GPUTextureView] => [
    colour.createView({ format: SRGB, baseMipLevel, mipLevelCount: 1 }),
    relief.createView({ baseMipLevel, mipLevelCount: 1 }),
  ];
  const draw = (
    encoder: GPUCommandEncoder,
    pipeline: GPURenderPipeline,
    from: GPUTextureView[],
    to: number,
  ): void => {
    const pass = encoder.beginRenderPass({
      label: "models: layers",
      colorAttachments: level(to).map((view) => ({ view, loadOp: "clear", storeOp: "store" })),
    });
    pass.setPipeline(pipeline);
    pass.setBindGroup(
      0,
      device.createBindGroup({
        layout,
        entries: [
          { binding: 0, resource: sampler },
          ...[0, 1, 2, 3].map((i) => ({ binding: i + 1, resource: from[i] ?? nil })),
          { binding: 5, resource: { buffer: uniform } },
        ],
      }),
    );
    pass.draw(3);
    pass.end();
  };

  try {
    for (const [index, layer] of layers.entries()) {
      const wanted = [layer.base, layer.metalRough, layer.normal, layer.occlusion];
      const garbage: { destroy(): void }[] = [];
      const views = await Promise.all(
        wanted.map(async (image, i) => {
          if (image === undefined) return nil;
          const bitmap = await decode(layer.of.images[image]!, side);
          const texture = device.createTexture({
            label: "models: image",
            size: [bitmap.width, bitmap.height],
            format: i === 0 ? SRGB : "rgba8unorm",
            usage: TEXTURE_BINDING | COPY_DST | RENDER_ATTACHMENT,
          });
          garbage.push(texture);
          device.queue.copyExternalImageToTexture({ source: bitmap }, { texture }, [
            bitmap.width,
            bitmap.height,
          ]);
          bitmap.close();
          return texture.createView();
        }),
      );
      device.queue.writeBuffer(
        uniform,
        0,
        new Float32Array([
          ...wanted.map((w) => (w === undefined ? 0 : 1)),
          layer.normalScale,
          layer.occlusionStrength,
          layer.alpha,
          0,
        ]),
      );
      const encoder = device.createCommandEncoder({ label: "models: layers" });
      draw(encoder, paint, views, 0);
      for (let l = 1; l < colour.mipLevelCount; l++) draw(encoder, half, level(l - 1), l);
      const at = first + index;
      if (pack) garbage.push(...packTexture(device, encoder, pack, colour, albedo, at));
      for (const [from, to] of [
        [colour, albedo],
        [relief, surface],
      ] as const) {
        if (from === colour && pack) continue;
        // An array of half the size begins at the second level.
        const skipped = Math.log2(side / to.width);
        for (let l = 0; l < to.mipLevelCount; l++)
          encoder.copyTextureToTexture(
            { texture: from, mipLevel: l + skipped },
            { texture: to, mipLevel: l, origin: [0, 0, at] },
            [to.width >> l, to.height >> l],
          );
      }
      device.queue.submit([encoder.finish()]);
      for (const g of garbage) g.destroy();
      await turn();
      work.done++;
    }
  } finally {
    for (const t of [colour, relief, nothing, uniform]) t.destroy();
  }
  return { albedo, surface };
}
