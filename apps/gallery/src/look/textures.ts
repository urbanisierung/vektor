/** The material arrays: painted surfaces first, then the photographs that belong to the scans. */
import type { Engine, MaterialTextures } from "@vektor/engine";
import { createSurfaceTextures } from "@vektor/shell";
import { SIZES } from "./materials";
import paint from "./paint.wgsl?raw";

const SIZE = 1024;

/** Pixels of an image, `SIZE` across. */
async function pixels(url: string): Promise<Uint8ClampedArray> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const image = await createImageBitmap(await response.blob(), { colorSpaceConversion: "none" });
  const canvas = new OffscreenCanvas(SIZE, SIZE);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0, SIZE, SIZE);
  image.close();
  return ctx.getImageData(0, 0, SIZE, SIZE).data;
}

const TO_LINEAR = Float32Array.from({ length: 256 }, (_, i) =>
  i > 10 ? ((i / 255 + 0.055) / 1.055) ** 2.4 : i / 255 / 12.92,
);
const toSrgb = (v: number): number =>
  255 * (v > 0.0031308 ? 1.055 * v ** (1 / 2.4) - 0.055 : v * 12.92);

/** Half the size; colours are averaged as light. */
function halve(from: Uint8Array, side: number, color: boolean): Uint8Array<ArrayBuffer> {
  const half = side >> 1;
  const out = new Uint8Array(half * half * 4);
  for (let y = 0; y < half; y++)
    for (let x = 0; x < half; x++) {
      const a = (2 * y * side + 2 * x) * 4;
      const o = (y * half + x) * 4;
      for (let c = 0; c < 4; c++) {
        const [p, q, r, s] = [
          from[a + c]!,
          from[a + 4 + c]!,
          from[a + side * 4 + c]!,
          from[a + side * 4 + 4 + c]!,
        ];
        out[o + c] =
          color && c < 3
            ? toSrgb((TO_LINEAR[p]! + TO_LINEAR[q]! + TO_LINEAR[r]! + TO_LINEAR[s]!) / 4)
            : (p + q + r + s + 2) >> 2;
      }
    }
  return out;
}

export interface TextureSet {
  textures: MaterialTextures;
  /** Fetches a scan's photographs into a layer. */
  load(layer: number, id: string, roughness: number): Promise<void>;
}

/** `texels`: side of a painted layer, smaller for quick stills. `scans`: how many layers to keep free. */
export function createTextures(engine: Engine, scans: number, texels = SIZE): TextureSet {
  const { device } = engine.context;
  const painted = createSurfaceTextures(device, paint, SIZES, texels);
  if (texels !== SIZE) {
    engine.setMaterialTextures(painted);
    return { textures: painted, load: async () => {} };
  }
  const layers = SIZES.length + scans;
  const mips = Math.log2(SIZE) + 1;
  const { TEXTURE_BINDING, COPY_DST } = GPUTextureUsage;
  const make = (label: string, format: GPUTextureFormat): GPUTexture =>
    device.createTexture({
      label,
      size: [SIZE, SIZE, layers],
      format,
      mipLevelCount: mips,
      usage: TEXTURE_BINDING | COPY_DST,
    });
  const textures = {
    albedo: make("gallery: albedo", "rgba8unorm-srgb"),
    surface: make("gallery: surface", "rgba8unorm"),
  };
  const encoder = device.createCommandEncoder();
  for (const kind of ["albedo", "surface"] as const)
    for (let mipLevel = 0; mipLevel < mips; mipLevel++) {
      const side = SIZE >> mipLevel;
      encoder.copyTextureToTexture(
        { texture: painted[kind], mipLevel },
        { texture: textures[kind], mipLevel },
        [side, side, SIZES.length],
      );
    }
  device.queue.submit([encoder.finish()]);
  painted.albedo.destroy();
  painted.surface.destroy();
  engine.setMaterialTextures(textures);

  const upload = (
    texture: GPUTexture,
    layer: number,
    first: Uint8Array<ArrayBuffer>,
    color: boolean,
  ): void => {
    let data = first;
    for (let mipLevel = 0; mipLevel < mips; mipLevel++) {
      const side = SIZE >> mipLevel;
      if (mipLevel > 0) data = halve(data, side * 2, color);
      device.queue.writeTexture(
        { texture, mipLevel, origin: [0, 0, SIZES.length + layer] },
        data,
        { bytesPerRow: side * 4 },
        [side, side],
      );
    }
  };
  return {
    textures,
    async load(layer, id, roughness) {
      const [albedo, surface] = await Promise.all(
        ["albedo", "surface"].map((kind) => pixels(`./art/${id}-${kind}.avif`)),
      );
      const color = new Uint8Array(albedo!);
      const rest = new Uint8Array(surface!);
      for (let i = 0; i < rest.length; i += 4) {
        // The scans' normals point up the picture, the engine's down. Blue is their occlusion.
        rest[i + 1] = 255 - rest[i + 1]!;
        const open = rest[i + 2]!;
        // Hollows keep their dust, edges are polished by hands.
        rest[i + 2] = Math.min(255, 255 * roughness * (1.18 - 0.22 * (open / 255)));
        rest[i + 3] = open;
        color[i + 3] = 128;
      }
      upload(textures.albedo, layer, color, true);
      upload(textures.surface, layer, rest, false);
    },
  };
}
