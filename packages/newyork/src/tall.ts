/** `data/tall.bin`: only the tallest buildings of every tile, in one small file, for the skyline far away. */

/** Decimetres. */
export const TALL = 320;
/** Bytes per item of the sections about buildings (`SECTIONS` in build.py); 0: the others, which stay empty. */
const WIDTH = [2, 2, 4, 2, 2, 2, 1, 1, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 2, 1, 1, 1, 0, 0, 0];
const HEAD = 4 + 4 * WIDTH.length;

/** A tile's file with nothing in it but its buildings from `least` decimetres on. Null when there is none. */
export function cutTile(
  bytes: Uint8Array<ArrayBuffer>,
  least = TALL,
): Uint8Array<ArrayBuffer> | null {
  const head = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const size = (s: number): number => head.getUint32(4 + s * 4, true);
  const start: number[] = [];
  for (let s = 0, at = HEAD; s < WIDTH.length; s++) {
    start.push(at);
    at += size(s);
  }
  const word = (s: number, i: number): number =>
    bytes[start[s]! + i]! | (bytes[start[s]! + size(s) / 2 + i]! << 8);
  let buildings = 0;
  let rings = 0;
  let points = 0;
  for (const all = size(3) / 2; buildings < all && word(3, buildings) >= least; buildings++)
    for (let n = word(0, buildings); n > 0; n--) points += word(1, rings++);
  if (buildings === 0) return null;
  const parts: Uint8Array[] = [];
  const sizes = new Uint32Array(WIDTH.length);
  for (let s = 0; s < WIDTH.length; s++) {
    if (WIDTH[s] === 0) continue;
    const count = s === 1 ? rings : s === 2 ? points : buildings;
    // Low bytes first, then high ones; points are all x, then all z.
    const planes = WIDTH[s]!;
    const stride = size(s) / planes;
    sizes[s] = count * planes;
    if (s === 2) {
      // The two halves of the low bytes, then of the high ones: x low, z low, x high, z high.
      for (let p = 0; p < 4; p++)
        parts.push(bytes.subarray(start[s]! + p * stride, start[s]! + p * stride + count));
    } else
      for (let p = 0; p < planes; p++)
        parts.push(bytes.subarray(start[s]! + p * stride, start[s]! + p * stride + count));
  }
  const out = new Uint8Array(HEAD + sizes.reduce((a, b) => a + b, 0));
  out.set(bytes.subarray(0, 4));
  out.set(new Uint8Array(sizes.buffer), 4);
  let at = HEAD;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

/** Tiles by number one after the other: number and length as u32, then the bytes. */
export function pack(tiles: ReadonlyMap<number, Uint8Array>): Uint8Array<ArrayBuffer> {
  let length = 0;
  for (const t of tiles.values()) length += 8 + t.length;
  const out = new Uint8Array(length);
  const view = new DataView(out.buffer);
  let at = 0;
  for (const [id, bytes] of tiles) {
    view.setUint32(at, id, true);
    view.setUint32(at + 4, bytes.length, true);
    out.set(bytes, at + 8);
    at += 8 + bytes.length;
  }
  return out;
}

export function* unpackTall(
  bytes: Uint8Array<ArrayBuffer>,
): Generator<[id: number, tile: Uint8Array<ArrayBuffer>]> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let at = 0; at < bytes.length;) {
    const length = view.getUint32(at + 4, true);
    yield [view.getUint32(at, true), bytes.subarray(at + 8, at + 8 + length)];
    at += 8 + length;
  }
}
