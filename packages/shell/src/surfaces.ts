/**
 * One array of surface textures out of sets that belong to different parts of a game: the engine has room for one array.
 */
import type { Engine, MaterialTextures } from "@vektor/engine";
import { paintSurfaces } from "./surface";

/** Layers that belong together, and the WGSL that paints them. */
export interface SurfaceSet {
  /** Names, and the metres that one repeat covers. `kite-skin` is painted by `paint_kite_skin(uv: vec2f, px: f32) -> Surf`. */
  layers: Readonly<Record<string, number>>;
  /** See surface.wgsl in the shell. A set is a module of its own: names of helpers need no prefix. */
  wgsl: string;
  /**
   * Drawn on a canvas instead: names of layers and who draws them, top left first, SIZE pixels a side. sRGB colour; alpha is the
   * roughness (keep it above 0.2: colours fade with it). `finish` in WGSL may still work on it: `finish_<name>(uv, px, picture: vec4f) -> Surf`, the colour then linear.
   */
  drawn?: Readonly<Record<string, (context: OffscreenCanvasRenderingContext2D) => void>>;
  /** Numbers for the layers that read them: a storage buffer at binding 7. None of these layers may be `drawn`. */
  data?: { layers: readonly string[]; make: () => Float32Array<ArrayBuffer> };
}

/** Most pixels per side: a layer then takes 11 MB, with half of them 3. */
export const SIZE = 1024;
/** Layers to one compute module: more compile together, but one after another. */
const PER_JOB = 2;

/** Index of each layer, for `Material.layer`. */
export const indexLayers = (sets: readonly SurfaceSet[]): Readonly<Record<string, number>> =>
  Object.fromEntries(sets.flatMap(({ layers }) => Object.keys(layers)).map((name, i) => [name, i]));

/** `k`: pixels of the drawing per texel and side; the texel is their mean. */
const picture = (k: number): string => `
@group(0) @binding(7) var<storage, read> drawn: array<u32>;
fn picture_at(uv: vec2f) -> vec4f {
  let corner = vec2u(clamp(vec2f(uv.x, 1.0 - uv.y), vec2f(0.0), vec2f(0.99999)) * ${SIZE / k}.0) * ${k}u;
  var sum = vec4f(0.0);
  for (var i = 0u; i < ${k * k}u; i++) {
    let c = unpack4x8unorm(drawn[(corner.y + i / ${k}u) * ${SIZE}u + corner.x + i % ${k}u]);
    sum += vec4f(linear(c.rgb), c.a);
  }
  return sum / ${k * k}.0;
}`;

interface Job {
  wgsl: string;
  sizes: number[];
  data?: Float32Array<ArrayBuffer>;
}

/** Small pieces for `paintSurfaces`: each counts its layers from 0. */
export function surfaceJobs(
  sets: readonly SurfaceSet[],
  draw: (by: (context: OffscreenCanvasRenderingContext2D) => void) => Float32Array<ArrayBuffer>,
  texels = SIZE,
): Job[] {
  return sets.flatMap(({ layers, wgsl, drawn = {}, data }) => {
    const pieces: [string, number][][] = [];
    for (const layer of Object.entries(layers)) {
      const last = pieces.at(-1);
      // Those drawn are alone: a module has one picture.
      const alone = layer[0] in drawn;
      if (last && !alone && last.length < PER_JOB && !(last[0]![0] in drawn)) last.push(layer);
      else pieces.push([layer]);
    }
    return pieces.map((some): Job => {
      const by = drawn[some[0]![0]];
      const cases = some.map(([name], k) => {
        const id = name.replaceAll("-", "_");
        if (!by) return `case ${k}u: { return paint_${id}(uv, px); }`;
        return wgsl.includes(`fn finish_${id}(`)
          ? `case ${k}u: { return finish_${id}(uv, px, picture_at(uv)); }`
          : `case ${k}u: { let c = picture_at(uv); return Surf(c.rgb, 0.5, 0.0, c.a, 1.0); }`;
      });
      return {
        wgsl: `${by ? picture(SIZE / texels) : ""}
${wgsl}
fn paint(layer: u32, uv: vec2f, px: f32) -> Surf {
  switch layer {
    ${cases.join("\n    ")}
    default: { return Surf(vec3f(1.0), 0.5, 0.0, 1.0, 1.0); }
  }
}`,
        sizes: some.map(([, size]) => size),
        ...(by && { data: draw(by) }),
        ...(some.some(([name]) => data?.layers.includes(name)) && { data: data!.make() }),
      };
    });
  });
}

function drawPicture(
  by: (context: OffscreenCanvasRenderingContext2D) => void,
): Float32Array<ArrayBuffer> {
  const context = new OffscreenCanvas(SIZE, SIZE).getContext("2d", { willReadFrequently: true })!;
  by(context);
  const { data } = context.getImageData(0, 0, SIZE, SIZE);
  return new Float32Array(data.buffer as ArrayBuffer);
}

/** Without its finest level: a quarter of the memory. Normals and roughness of half the texels, colours keep all. */
function halved(device: GPUDevice, from: GPUTexture): GPUTexture {
  const { width, height, depthOrArrayLayers, mipLevelCount, format, label } = from;
  const to = device.createTexture({
    label,
    format,
    size: [width / 2, height / 2, depthOrArrayLayers],
    mipLevelCount: mipLevelCount - 1,
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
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

/** `texels` a side. The textures are the game's: a part may write into its own layers later on (screens). */
export async function loadLayers(
  engine: Engine,
  sets: readonly SurfaceSet[],
  texels = SIZE,
): Promise<MaterialTextures> {
  const jobs = surfaceJobs(sets, drawPicture, texels);
  const textures = await paintSurfaces(engine.context.device, jobs, texels);
  if (engine.context.quality.tier === "phone")
    textures.surface = halved(engine.context.device, textures.surface);
  engine.setMaterialTextures(textures);
  return textures;
}
