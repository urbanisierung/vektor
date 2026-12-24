/** Everything printed on people: digits, crests, names. One picture for a match. */
import type { Club, Kit } from "../../clubs/list";

/** Texels at full size; phones take half. As in paint.wgsl. */
export const PRINTS = {
  width: 2048,
  height: 1024,
  /** Digits 0..9 in cells, home at y 0, away below. */
  digit: { width: 128, height: 192 },
  /** Crest of the home team at 1280, 0, of the away team at 1280, 192. */
  crest: { x: 1280, size: 192 },
  /** Word on the chest, in the rest of each team's row. */
  sponsor: { x: 1472, width: 576, height: 192 },
  /** Names from y 384 on: 4 columns, 12 rows. */
  name: { y: 384, width: 512, height: 52 },
} as const;

export interface PrintJob {
  clubs: readonly [Club, Club];
  kits: readonly [Kit, Kit];
  /** Home's, then away's. */
  names: readonly string[];
}

export function paintPrints(device: GPUDevice, job: PrintJob, scale: number): GPUTexture {
  const [width, height] = [PRINTS.width * scale, PRINTS.height * scale];
  const canvas = new OffscreenCanvas(width, height);
  const c = canvas.getContext("2d")!;
  c.scale(scale, scale);
  c.fillStyle = "#fff";
  c.textAlign = "center";
  c.textBaseline = "middle";
  for (const team of [0, 1]) {
    c.font = "bold 190px sans-serif";
    for (let d = 0; d < 10; d++) c.fillText(String(d), d * 128 + 64, team * 192 + 106, 116);
  }
  c.font = "bold 44px sans-serif";
  job.names.forEach((name, i) =>
    c.fillText(name, (i % 4) * 512 + 256, 384 + Math.floor(i / 4) * 52 + 28, 480),
  );
  const mipLevelCount = 1;
  const texture = device.createTexture({
    label: "prints",
    size: [width, height],
    format: "rgba8unorm-srgb",
    mipLevelCount,
    usage:
      GPUTextureUsage.TEXTURE_BINDING |
      GPUTextureUsage.COPY_DST |
      GPUTextureUsage.RENDER_ATTACHMENT,
  });
  device.queue.copyExternalImageToTexture({ source: canvas }, { texture }, [width, height]);
  return texture;
}
