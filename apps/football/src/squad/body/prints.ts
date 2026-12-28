/** Everything printed on people: digits, crests, names, sponsors. One picture for a match. */
import { breathe } from "@vektor/shell";
import { sponsorOf } from "../../clubs/brands";
import { crestOf } from "../../clubs/crests";
import { paint } from "../../clubs/drawing";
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

type Ctx = OffscreenCanvasRenderingContext2D;

/**
 * Two typefaces of numerals, as the middle lines of their strokes: 0..74 across, 0..144 down; strokes 32 wide,
 * so that a digit is 176 high. The second is cut at the corners and has a line inside.
 */
const ROUND = [
  "M37 0C62 0 74 18 74 46V98C74 126 62 144 37 144C12 144 0 126 0 98V46C0 18 12 0 37 0Z",
  "M10 30L44 0V160",
  "M2 38C4 12 18 0 37 0C60 0 73 14 73 38C73 54 66 65 54 78L2 144H90",
  "M4 22C10 8 22 0 37 0C58 0 70 14 70 34C70 56 56 68 28 68C58 68 74 82 74 106C74 130 60 144 37 144C20 144 8 136 1 120",
  "M54 160V0L2 108H90",
  "M72 0H10L6 70C14 62 24 58 38 58C60 58 74 74 74 100C74 128 60 144 37 144C20 144 8 136 1 122",
  "M64 12C56 3 48 0 40 0C14 0 0 30 0 80V102C0 128 14 144 37 144C60 144 74 128 74 101C74 76 60 62 39 62C20 62 6 73 0 90",
  "M-16 0H72L24 160",
  "M37 0C56 0 68 14 68 33C68 54 56 68 37 68C18 68 6 54 6 33C6 14 18 0 37 0ZM37 68C60 68 74 84 74 106C74 128 60 144 37 144C14 144 0 128 0 106C0 84 14 68 37 68Z",
];
const CUT = [
  "M22 0H52L74 22V122L52 144H22L0 122V22Z",
  "M10 30L40 0H44V160",
  "M0 40V22L22 0H52L74 22V50L0 124V144H90",
  "M0 22L22 0H52L74 22V50L54 68H24M54 68L74 88V122L52 144H22L0 122",
  "M56 160V0L0 98V108H90",
  "M90 0H0V64H52L74 86V122L52 144H22L0 122",
  "M74 22L52 0H22L0 22V122L22 144H52L74 122V88L54 68H0",
  "M-16 0H74V20L28 160",
  "M22 0H52L70 18V50L52 68H22L4 50V18ZM22 68H52L74 90V122L52 144H22L0 122V90Z",
];
/** 9 is 6 on its head. */
const NINE = 6;

/** Which typeface a team wears. */
const face = (id: string): number => [...id].reduce((s, c) => s + c.charCodeAt(0), 0) % 2;

function digit(c: Ctx, typeface: number, d: number, cx: number, cy: number): void {
  const faces = typeface ? CUT : ROUND;
  const path = new Path2D(faces[d === 9 ? NINE : d]);
  c.save();
  c.translate(cx, cy);
  if (d === 9) c.rotate(Math.PI);
  // The middle of what is drawn: some digits reach out to one side.
  const shift = d === 4 ? (typeface ? 44 : 42) : d === 2 ? 40 : d === 7 ? 30 : d === 1 ? 29 : 37;
  c.translate(-shift, -72);
  c.lineWidth = d === 1 ? 34 : 32;
  c.lineJoin = typeface ? "miter" : "round";
  c.miterLimit = 2;
  c.lineCap = "butt";
  c.strokeStyle = "#fff";
  c.stroke(path);
  if (typeface) {
    c.globalCompositeOperation = "destination-out";
    c.lineWidth = 5;
    c.stroke(path);
  }
  c.restore();
}

const CONDENSED = `"Barlow Condensed", "Roboto Condensed", "Archivo Narrow", "Arial Narrow", "Helvetica Neue", Arial, sans-serif`;

/** Capitals 33 high whatever the font, narrowed to a condensed shape, narrower still when long. */
function name(c: Ctx, text: string, cx: number, baseline: number): void {
  const capitals = text.toUpperCase();
  c.save();
  c.font = `700 100px ${CONDENSED}`;
  const h = c.measureText("H");
  const cap = h.actualBoundingBoxAscent;
  const up = 33 / cap;
  // An H three quarters as wide as high.
  const narrow = Math.min(1, (0.76 * cap) / h.width);
  c.letterSpacing = "7px";
  const wide = c.measureText(capitals).width * up * narrow;
  c.translate(cx, baseline);
  c.scale(up * narrow * Math.min(1, 480 / wide), up);
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  // Accents above and below stay inside the cell.
  const m = c.measureText(capitals);
  const tall = Math.max(1, (m.actualBoundingBoxAscent * up) / 42);
  c.scale(1, 1 / tall);
  c.fillText(capitals, 3.5, 0);
  c.restore();
}

const SIGNS = [
  `800 116px "Barlow Condensed", "Roboto Condensed", "Arial Narrow", Arial, sans-serif`,
  `700 116px Georgia, "Times New Roman", serif`,
  `italic 800 116px "Trebuchet MS", "Segoe UI", sans-serif`,
];
/** The firm on the chest in a box of 576 by 192, one colour: the shirt's print. */
export function paintSponsor(c: Ctx, club: Club): void {
  const { id, name: firm } = sponsorOf(club);
  c.save();
  c.fillStyle = "#fff";
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  c.font = SIGNS[id.length % SIGNS.length]!;
  c.fillText(firm.toUpperCase(), 288, 136, 548);
  c.restore();
}

/** The sheet as it is painted, transparent but for the prints. */
export function drawPrints(job: PrintJob, scale: number): OffscreenCanvas {
  const canvas = new OffscreenCanvas(PRINTS.width * scale, PRINTS.height * scale);
  const c = canvas.getContext("2d", { willReadFrequently: true })!;
  c.scale(scale, scale);
  const home = face(job.clubs[0].id);
  const faces = [home, face(job.clubs[1].id) === home ? 1 - home : 1 - home];
  const { width, height } = PRINTS.digit;
  for (const team of [0, 1]) {
    for (let d = 0; d < 10; d++) {
      c.save();
      c.beginPath();
      c.rect(d * width + 4, team * height + 4, width - 8, height - 8);
      c.clip();
      digit(c, faces[team]!, d, d * width + width / 2, team * height + height / 2);
      c.restore();
    }
    const club = job.clubs[team]!;
    // The two contexts share all that `paint` calls.
    const flat = c as unknown as CanvasRenderingContext2D;
    const { x, size } = PRINTS.crest;
    paint(flat, crestOf(club), x + 6, team * height + 6, size - 12);
    c.save();
    c.translate(PRINTS.sponsor.x, team * height);
    paintSponsor(c, club);
    c.restore();
  }
  c.fillStyle = "#fff";
  job.names.forEach((text, i) => {
    const cell = PRINTS.name;
    name(c, text, (i % 4) * cell.width + 256, cell.y + Math.floor(i / 4) * cell.height + 44);
  });
  return canvas;
}

export interface Level {
  width: number;
  height: number;
  data: Uint8ClampedArray<ArrayBuffer>;
}

/**
 * All mip levels of an image whose colours are not premultiplied. Alpha is coverage; a colour is the mean of
 * what covers its texels, and where nothing does it comes from the level above, so that no dark edge shows.
 */
export async function mipsOf(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): Promise<Level[]> {
  const levels: Level[] = [{ width, height, data: new Uint8ClampedArray(data) }];
  /** Alpha of each level unrounded, for the weights. */
  let alpha = Float32Array.from({ length: width * height }, (_, i) => data[i * 4 + 3]!);
  while (width > 1 || height > 1) {
    const from = levels.at(-1)!;
    const [w, h] = [Math.max(1, width >> 1), Math.max(1, height >> 1)];
    const next = new Uint8ClampedArray(w * h * 4);
    const cover = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      if (y % 64 === 0) await breathe();
      for (let x = 0; x < w; x++) {
        let r = 0;
        let g = 0;
        let b = 0;
        let a = 0;
        for (let k = 0; k < 4; k++) {
          const i =
            Math.min(height - 1, 2 * y + (k >> 1)) * width + Math.min(width - 1, 2 * x + (k & 1));
          const weight = alpha[i]!;
          r += from.data[i * 4]! * weight;
          g += from.data[i * 4 + 1]! * weight;
          b += from.data[i * 4 + 2]! * weight;
          a += weight;
        }
        const o = y * w + x;
        cover[o] = a / 4;
        if (a > 0) next.set([r / a, g / a, b / a, a / 4], o * 4);
      }
    }
    levels.push({ width: w, height: h, data: next });
    [width, height, alpha] = [w, h, cover];
  }
  for (let l = levels.length - 2; l >= 0; l--) {
    const { width: w, height: h, data: to } = levels[l]!;
    const up = levels[l + 1]!;
    for (let y = 0; y < h; y++) {
      if (y % 64 === 0) await breathe();
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 4;
        if (to[o + 3] !== 0) continue;
        const p = (Math.min(up.height - 1, y >> 1) * up.width + Math.min(up.width - 1, x >> 1)) * 4;
        to[o] = up.data[p]!;
        to[o + 1] = up.data[p + 1]!;
        to[o + 2] = up.data[p + 2]!;
      }
    }
  }
  return levels;
}

export async function paintPrints(
  device: GPUDevice,
  job: PrintJob,
  scale: number,
): Promise<GPUTexture> {
  const canvas = drawPrints(job, scale);
  const { width, height } = canvas;
  await breathe();
  const painted = canvas.getContext("2d")!.getImageData(0, 0, width, height).data;
  const levels = await mipsOf(painted, width, height);
  const texture = device.createTexture({
    label: "prints",
    size: [width, height],
    format: "rgba8unorm-srgb",
    mipLevelCount: levels.length,
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });
  for (const [mipLevel, level] of levels.entries()) {
    await breathe();
    device.queue.writeTexture({ texture, mipLevel }, level.data, { bytesPerRow: level.width * 4 }, [
      level.width,
      level.height,
    ]);
  }
  return texture;
}
