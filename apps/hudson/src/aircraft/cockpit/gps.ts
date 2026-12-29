/** A small moving map, heading up, drawn from the map's cover into one layer of the surface textures. */
import { Area, COVER_SIDE, HALF } from "@vektor/newyork";
import { packPicture } from "@vektor/shell";

export const MAP_WIDTH = 256;
export const MAP_HEIGHT = 192;
/** Where the own aircraft stands on the screen. */
export const OWN = [128, 128] as const;
/** Metres per pixel, and the radius of the ring. */
const SCALE = 14;
const RING = 1000;
const LEVELS = 4;
/** Side of the texture that `MAP_WIDTH` counts in; a smaller one gets the map from a later level on. */
const FULL = 1024;

/** sRGB, in the order of `Area`. */
export const MAP_COLOURS: readonly (readonly number[])[] = [
  [96, 88, 74],
  [30, 84, 132],
  [56, 122, 62],
  [34, 92, 48],
  [176, 158, 112],
  [78, 134, 70],
  [118, 112, 104],
  [134, 112, 88],
  [70, 108, 78],
  [66, 114, 70],
  [92, 82, 72],
  [128, 124, 118],
  [70, 150, 190],
  [60, 60, 66],
  // Of these only some cities have any on the coarse map.
  [118, 112, 104],
  [78, 134, 70],
  [78, 134, 70],
  [118, 112, 104],
  [142, 132, 78],
  [104, 116, 66],
  [78, 134, 70],
  [78, 134, 70],
  [118, 112, 104],
  [122, 98, 72],
  [118, 112, 104],
  [112, 104, 92],
  [118, 112, 104],
  [120, 124, 60],
  [84, 128, 62],
  [92, 128, 76],
  // Ice.
  [198, 214, 224],
];

/** What covers the land at a place of the world; water outside the map. */
export function coverAt(cover: Uint8Array, x: number, z: number): number {
  const i = Math.round((x + HALF) / 20);
  const j = Math.round((z + HALF) / 20);
  if (i < 0 || j < 0 || i >= COVER_SIDE || j >= COVER_SIDE) return Area.water;
  return cover[j * COVER_SIDE + i]!;
}

const put = (out: Uint8Array, px: number, py: number, r: number, g: number, b: number): void => {
  if (px < 0 || py < 0 || px >= MAP_WIDTH || py >= MAP_HEIGHT) return;
  const o = (py * MAP_WIDTH + px) * 4;
  out[o] = r;
  out[o + 1] = g;
  out[o + 2] = b;
  out[o + 3] = 255;
};

/** `trail`: x and z of `count` earlier places. Allocates nothing. */
export function drawMap(
  out: Uint8Array,
  cover: Uint8Array,
  x: number,
  z: number,
  heading: number,
  trail: Float32Array,
  count: number,
): void {
  const s = Math.sin(heading);
  const c = Math.cos(heading);
  const ring = RING / SCALE;
  for (let py = 0; py < MAP_HEIGHT; py++) {
    const ahead = (OWN[1] - py) * SCALE;
    for (let px = 0; px < MAP_WIDTH; px++) {
      const side = (px - OWN[0]) * SCALE;
      const colour =
        MAP_COLOURS[coverAt(cover, x + s * ahead + c * side, z - c * ahead + s * side)]!;
      const r = Math.hypot(px - OWN[0], py - OWN[1]);
      // A dashed ring, lighter than what is under it.
      const lift = Math.abs(r - ring) < 0.8 && (px + py) % 9 < 6 ? 110 : 0;
      put(out, px, py, colour[0]! + lift, colour[1]! + lift, colour[2]! + lift);
    }
  }
  for (let i = 0; i < count; i++) {
    const dx = trail[i * 2]! - x;
    const dz = trail[i * 2 + 1]! - z;
    const px = Math.round(OWN[0] + (dx * c + dz * s) / SCALE);
    const py = Math.round(OWN[1] - (dx * s - dz * c) / SCALE);
    for (let k = 0; k < 4; k++) put(out, px + (k & 1), py + (k >> 1), 240, 90, 220);
  }
  // North: a red tick on the ring.
  const nx = OWN[0] - s * ring;
  const ny = OWN[1] - c * ring;
  for (let dy = -3; dy <= 3; dy++)
    for (let dx = -3; dx <= 3; dx++)
      if (dx * dx + dy * dy <= 9) put(out, Math.round(nx) + dx, Math.round(ny) + dy, 235, 70, 50);
  // The own aircraft, rimmed in black.
  for (let dy = -11; dy <= 11; dy++) {
    for (let dx = -12; dx <= 12; dx++) {
      const fuselage = Math.abs(dx) <= 1 && dy >= -9 && dy <= 9;
      const wing = dy >= -3 && dy <= 0 && Math.abs(dx) <= 10;
      const tail = dy >= 6 && dy <= 8 && Math.abs(dx) <= 4;
      if (fuselage || wing || tail) put(out, OWN[0] + dx, OWN[1] + dy, 255, 255, 255);
      else if (
        (Math.abs(dx) <= 2 && dy >= -10 && dy <= 10) ||
        (dy >= -4 && dy <= 1 && Math.abs(dx) <= 11) ||
        (dy >= 5 && dy <= 9 && Math.abs(dx) <= 5)
      )
        put(out, OWN[0] + dx, OWN[1] + dy, 10, 10, 10);
    }
  }
}

/** The next mip of an RGBA picture. */
export function halve(from: Uint8Array, width: number, height: number, to: Uint8Array): void {
  const w = width >> 1;
  for (let y = 0; y < height >> 1; y++) {
    for (let x = 0; x < w; x++) {
      const a = (y * 2 * width + x * 2) * 4;
      const b = a + width * 4;
      for (let k = 0; k < 4; k++)
        to[(y * w + x) * 4 + k] =
          (from[a + k]! + from[a + 4 + k]! + from[b + k]! + from[b + 4 + k]!) >> 2;
    }
  }
}

/** Writes the map into `layer` of `texture` four times a second. All buffers are made here. */
export function createMap(queue: GPUQueue, texture: GPUTexture, layer: number, cover: Uint8Array) {
  const packed = texture.format.startsWith("etc2");
  const skip = Math.max(0, Math.round(Math.log2(FULL / texture.width)));
  const levels = Array.from({ length: LEVELS + skip }, (_, i) => {
    const width = MAP_WIDTH >> i;
    const height = MAP_HEIGHT >> i;
    return {
      pixels: new Uint8Array(width * height * 4),
      blocks: new Uint8Array(packed ? width * height : 0),
      to: { texture, mipLevel: i - skip, origin: [0, 0, layer] as [number, number, number] },
      layout: { bytesPerRow: width * 4 },
      size: [width, height] as [number, number],
    };
  });
  const trail = new Float32Array(120 * 2);
  let count = 0;
  let next = 0;
  let due = 0;
  let dropped = 0;
  return {
    update(time: number, x: number, z: number, heading: number): void {
      if (time < due && due - time < 1) return;
      due = time + 0.25;
      if (Math.abs(time - dropped) >= 1) {
        dropped = time;
        trail[next * 2] = x;
        trail[next * 2 + 1] = z;
        next = (next + 1) % 120;
        count = Math.min(120, count + 1);
      }
      drawMap(levels[0]!.pixels, cover, x, z, heading, trail, count);
      for (let i = 0; i < levels.length; i++) {
        const level = levels[i]!;
        if (i > 0) {
          const above = levels[i - 1]!;
          halve(above.pixels, above.size[0], above.size[1], level.pixels);
        }
        // Packed texels come in blocks of 4 x 4: a level that is no whole number of them is left as it is.
        if (i < skip || (packed && level.size[1] % 4 !== 0)) continue;
        if (packed) packPicture(level.pixels, level.size[0], level.size[1], level.blocks);
        queue.writeTexture(
          level.to,
          packed ? level.blocks : level.pixels,
          level.layout,
          level.size,
        );
      }
    },
  };
}
