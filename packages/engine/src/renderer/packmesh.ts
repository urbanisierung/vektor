/**
 * Meshes at about half their size, for phones: 16 bytes a vertex instead of 32, two indices to a word. `pull` in
 * vertex.wgsl reads them. Pure, so that it can be tested.
 */
import { VERTEX_FLOATS } from "../api";

/** Words before the vertices: least x, y, z; exponents of the steps of position and uv; least u, v. */
export const PACK_HEADER = 6;
export const PACKED_WORDS = 4;
/** In words 8 (two indices to a word) and 10 (packed vertices) of a cluster record. */
export const PACKED_BIT = 0x80000000;
/** Positions have 16 bits, uv 24: it often counts metres on a large mesh. */
const MOST = 0xffff;
const MOST_UV = 0xffffff;
/** Coarser steps would show: a mesh that needs them stays as it is. 4 mm, and 1/2048 of a texture's repeat. */
const POSITION_STEP = -8;
const UV_STEP = -11;
/** Nothing is gained below this. */
const LEAST_STEP = -24;

/**
 * The power of two that takes `most` steps or less over `range`. With the least value rounded down to a step, whole numbers stay
 * whole, and meshes with equal steps meet without a gap.
 */
const stepFor = (range: number, most: number): number =>
  Math.max(LEAST_STEP, Math.ceil(Math.log2(Math.max(range, 1e-30) / (most - 1))));

const octahedral = (x: number, y: number, z: number): [number, number] => {
  const sum = Math.abs(x) + Math.abs(y) + Math.abs(z);
  if (!(sum > 0)) return [0, 0];
  const [u, v] = [x / sum, y / sum];
  if (z >= 0) return [u, v];
  return [(1 - Math.abs(v)) * (u < 0 ? -1 : 1), (1 - Math.abs(u)) * (v < 0 ? -1 : 1)];
};
const snorm = (x: number): number => Math.round(Math.min(1, Math.max(-1, x)) * 32767) & 0xffff;

/** `PACK_HEADER` words, then `PACKED_WORDS` a vertex; null where that would be too coarse. */
export function packVertices(vertices: Float32Array<ArrayBuffer>): Uint32Array<ArrayBuffer> | null {
  const count = vertices.length / VERTEX_FLOATS;
  if (count === 0) return null;
  const least = [Infinity, Infinity, Infinity, Infinity, Infinity];
  const most = [-Infinity, -Infinity, -Infinity, -Infinity, -Infinity];
  for (let o = 0; o < vertices.length; o += VERTEX_FLOATS) {
    for (let c = 0; c < 5; c++) {
      const v = vertices[o + (c < 3 ? c : c + 3)]!;
      if (v < least[c]!) least[c] = v;
      if (v > most[c]!) most[c] = v;
    }
  }
  const range = (c: number): number => most[c]! - least[c]!;
  const position = stepFor(Math.max(range(0), range(1), range(2)), MOST);
  const uv = stepFor(Math.max(range(3), range(4)), MOST_UV);
  // Also false for what is not a number.
  if (!(position <= POSITION_STEP && uv <= UV_STEP)) return null;

  const out = new Uint32Array(PACK_HEADER + count * PACKED_WORDS);
  const floats = new Float32Array(out.buffer);
  const steps = least.map((_, c) => 2 ** (c < 3 ? position : uv));
  const from = least.map((v, c) => Math.fround(Math.floor(v / steps[c]!) * steps[c]!));
  floats.set(from.slice(0, 3));
  out[3] = -position | (-uv << 8);
  floats.set(from.slice(3), 4);
  const at = (o: number, c: number): number =>
    Math.min(
      c < 3 ? MOST : MOST_UV,
      Math.max(0, Math.round((vertices[o + (c < 3 ? c : c + 3)]! - from[c]!) / steps[c]!)),
    );
  for (let i = 0; i < count; i++) {
    const o = i * VERTEX_FLOATS;
    const w = PACK_HEADER + i * PACKED_WORDS;
    const [nx, ny] = octahedral(vertices[o + 3]!, vertices[o + 4]!, vertices[o + 5]!);
    out[w] = at(o, 0) | (at(o, 1) << 16);
    const [u, v] = [at(o, 3), at(o, 4)];
    out[w + 1] = at(o, 2) | ((u >> 16) << 16) | ((v >> 16) << 24);
    out[w + 2] = snorm(nx) | (snorm(ny) << 16);
    out[w + 3] = (u & MOST) | (v << 16);
  }
  return out;
}

/** Null if a vertex has a number beyond 16 bits. `indices` come in whole triangles, so each cluster begins a word. */
export function packIndices(
  indices: Uint32Array<ArrayBuffer>,
  vertices: number,
): Uint32Array<ArrayBuffer> | null {
  if (vertices > MOST + 1) return null;
  const out = new Uint32Array(Math.ceil(indices.length / 2));
  for (let i = 0; i < indices.length; i++) out[i >> 1]! |= indices[i]! << ((i & 1) * 16);
  return out;
}
