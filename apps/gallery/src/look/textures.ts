/** The material arrays: painted surfaces first, then the photographs that belong to the scans. */
import { type Engine, isLean, type MaterialTextures } from "@vektor/engine";
import { packPicture, paintSurfaces } from "@vektor/shell";
import { MUSEUM, paintOf, type Surface } from "./materials";
import paint from "./paint.wgsl?raw";

/** Side of a layer. */
const SIZE = 1024;

/** Pixels of an image, `size` across. */
async function pixels(url: string, size: number): Promise<Uint8ClampedArray> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const image = await createImageBitmap(await response.blob(), { colorSpaceConversion: "none" });
  const canvas = new OffscreenCanvas(size, size);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0, size, size);
  image.close();
  return ctx.getImageData(0, 0, size, size).data;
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

/** `texels`: side of a painted layer for quick stills, without photographs. `scans`: how many layers to keep free. */
export async function createTextures(
  engine: Engine,
  scans: number,
  texels?: number,
  surfaces: readonly Surface[] = MUSEUM,
): Promise<TextureSet> {
  const which = surfaces.map(paintOf);
  const sizes = which.map(({ size }) => size);
  const code = `${paint}
const WHICH = array<u32, ${which.length}>(${which.map(({ index }) => `${index}u`).join()});
fn paint(layer: u32, uv: vec2f, px: f32) -> Surf {
  return paint_surface(WHICH[layer], uv, px);
}`;
  const { device, quality } = engine.context;
  const size = isLean(quality.tier) ? SIZE / 2 : SIZE;
  const painted = await paintSurfaces(device, [{ wgsl: code, sizes }], texels ?? size);
  if (texels !== undefined && texels !== SIZE) {
    engine.setMaterialTextures(painted);
    return { textures: painted, load: async () => {} };
  }
  const layers = sizes.length + scans;
  // `paintSurfaces` may have made them smaller, and packed the colours.
  const packed = painted.albedo.format.startsWith("etc2");
  const { TEXTURE_BINDING, COPY_DST } = GPUTextureUsage;
  const make = (kind: "albedo" | "surface"): GPUTexture =>
    device.createTexture({
      label: `gallery: ${kind}`,
      size: [painted[kind].width, painted[kind].width, layers],
      format: painted[kind].format,
      mipLevelCount: painted[kind].mipLevelCount,
      usage: TEXTURE_BINDING | COPY_DST,
    });
  const textures = { albedo: make("albedo"), surface: make("surface") };
  const encoder = device.createCommandEncoder();
  for (const kind of ["albedo", "surface"] as const)
    for (let mipLevel = 0; mipLevel < textures[kind].mipLevelCount; mipLevel++) {
      const side = textures[kind].width >> mipLevel;
      // A packed level has at least one block of 4 texels.
      const across = packed && kind === "albedo" ? Math.max(4, side) : side;
      encoder.copyTextureToTexture(
        { texture: painted[kind], mipLevel },
        { texture: textures[kind], mipLevel },
        [across, across, sizes.length],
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
    for (let mipLevel = 0; mipLevel < texture.mipLevelCount; mipLevel++) {
      const side = texture.width >> mipLevel;
      if (mipLevel > 0) data = halve(data, side * 2, color);
      const to = { texture, mipLevel, origin: [0, 0, sizes.length + layer] };
      if (!packed || !color) {
        device.queue.writeTexture(to, data, { bytesPerRow: side * 4 }, [side, side]);
        continue;
      }
      const across = Math.max(4, side);
      let whole = data;
      if (side < 4) {
        whole = new Uint8Array(64);
        for (let i = 0; i < 64; i++) whole[i] = data[i % 4]!;
      }
      const blocks = new Uint8Array(across * across);
      packPicture(whole, across, across, blocks);
      device.queue.writeTexture(to, blocks, { bytesPerRow: across * 4 }, [across, across]);
    }
  };
  return {
    textures,
    async load(layer, id, roughness) {
      const [albedo, surface] = await Promise.all(
        (["albedo", "surface"] as const).map((kind) =>
          pixels(`./art/${id}-${kind}.avif`, textures[kind].width),
        ),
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
