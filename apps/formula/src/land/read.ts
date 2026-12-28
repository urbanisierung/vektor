/** The files of crates/formula/tool/country.py: what they hold is told there. */
import type { BeyondMap } from "@vektor/engine";

/** As in country.py, in this order. */
export const Cover = {
  turf: 0,
  meadow: 1,
  wood: 2,
  gravel: 3,
  asphalt: 4,
  stones: 5,
  soil: 6,
} as const;
export const FIELDS = ["mown", "hay", "grass", "wheat", "barley", "maize", "soil"] as const;
export const TREES = [
  "spruce",
  "larch",
  "beech",
  "small",
  "bush",
  "spruces",
  "mixed",
  "beeches",
  "palm",
  "oil",
  "grove",
] as const;
export type TreeName = (typeof TREES)[number];
/** Values of the cover from here on name a field. */
export const FIRST_FIELD = 16;

export interface Land {
  side: number;
  spacing: number;
  heights: Float32Array<ArrayBuffer>;
}

/** `land.bin`: made by `save` in crates/formula/tool/land.py. */
export function readLand(file: ArrayBuffer): Land {
  const view = new DataView(file);
  if (view.getUint32(0, true) !== 0x31444e4c) throw new Error("not a land file");
  const side = view.getUint32(4, true);
  const steps = new Uint16Array(file, 12, side * side);
  const heights = new Float32Array(side * side);
  for (let row = 0; row < side; row++) {
    let sum = 0;
    for (let i = row * side; i < (row + 1) * side; i++) {
      sum = (sum + steps[i]!) & 0xffff;
      heights[i] = sum / 10 - 200;
    }
  }
  return { side, spacing: view.getFloat32(8, true), heights };
}

export interface Country {
  /** Kind, a place in `FIELDS`, and the direction of its rows in degrees from east towards south. */
  fields: [number, number][];
  houses: number[][];
  roads: number[][];
  water: { points: number[]; triangles: number[] };
  pylons: number[][];
  /** The height of the sea, where there is one, and where its waves break: width, x, z, x, z .. in decimetres. */
  sea?: number;
  surf?: number[][];
  /** Walls of a harbour: x, z, height of the edge, metres of paving behind it .. in decimetres, the water on their right. */
  quays?: number[][];
  cover: Uint8Array<ArrayBuffer>;
  trees: Trees;
  /** Past the edge of the land; `y` is where they stand. */
  outer: Trees & { y: Float32Array };
  /** All of a city's buildings, where a circuit lies in one: in place of `houses`. What shows most comes first. */
  city: Buildings | null;
}
/** Metres and radians. */
export interface Buildings {
  count: number;
  x: Float32Array;
  z: Float32Array;
  /** Of the ground under those past the edge of the land; NaN: ask the land. */
  y: Float32Array;
  /** Half its sides. */
  long: Float32Array;
  wide: Float32Array;
  high: Float32Array;
  angle: Float32Array;
  /** A place in `CITY` of country.py. */
  kind: Uint8Array;
}
const ON_LAND = 0x7fff;
export interface Trees {
  count: number;
  kind: Uint8Array;
  /** 1: full grown. */
  size: Float32Array;
  x: Float32Array;
  z: Float32Array;
}

export function readCountry(file: ArrayBuffer, side: number): Country {
  const view = new DataView(file);
  if (view.getUint32(0, true) !== 0x31595443) throw new Error("not a country file");
  const length = view.getUint32(4, true);
  const {
    trees,
    outer,
    city: buildings = 0,
    ...rest
  } = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 8, length))) as Omit<
    Country,
    "cover" | "trees" | "outer" | "city"
  > & {
    trees: number;
    outer: number;
    city?: number;
  };
  let at = 8 + length;
  const cover = new Uint8Array(file.slice(at, at + side * side));
  at += side * side;
  const read = (count: number, stride: number): Country["outer"] => {
    const out = {
      count,
      kind: new Uint8Array(count),
      size: new Float32Array(count),
      x: new Float32Array(count),
      z: new Float32Array(count),
      y: new Float32Array(stride > 6 ? count : 0),
    };
    for (let i = 0; i < count; i++, at += stride) {
      out.kind[i] = view.getUint8(at);
      out.size[i] = view.getUint8(at + 1) / 100;
      out.x[i] = view.getInt16(at + 2, true) / 8;
      out.z[i] = view.getInt16(at + 4, true) / 8;
      if (stride > 6) out.y[i] = view.getInt16(at + 6, true) / 10;
    }
    return out;
  };
  const [near, far] = [read(trees, 6), read(outer, 8)];
  /** One array of the city in decimetres. */
  const tenths = (bytes: 2 | 4, signed = false): Float32Array =>
    Float32Array.from({ length: buildings }, () => {
      const v =
        bytes === 4
          ? view.getInt32(at, true)
          : signed
            ? view.getInt16(at, true)
            : view.getUint16(at, true);
      at += bytes;
      return signed && v === ON_LAND ? Number.NaN : v / 10;
    });
  const city: Buildings | null = buildings
    ? {
        count: buildings,
        x: tenths(4),
        z: tenths(4),
        y: tenths(2, true),
        long: tenths(2),
        wide: tenths(2),
        high: tenths(2),
        angle: Float32Array.from(
          { length: buildings },
          () => (view.getUint8(at++) * Math.PI) / 180,
        ),
        kind: Uint8Array.from({ length: buildings }, () => view.getUint8(at++)),
      }
    : null;
  return { ...rest, cover, trees: near, outer: far, city };
}

export function readFar(file: ArrayBuffer): BeyondMap & { reach: number } {
  const view = new DataView(file);
  if (view.getUint32(0, true) !== 0x31524146) throw new Error("not a file of the far land");
  const [columns, rows] = [view.getUint32(4, true), view.getUint32(8, true)];
  const count = columns * rows;
  const steps = new Int16Array(file, 16, count);
  const heights = new Float32Array(count);
  for (let row = 0; row < rows; row++) {
    let sum = 0;
    for (let i = row * columns; i < (row + 1) * columns; i++) {
      sum += steps[i]!;
      heights[i] = sum / 2;
    }
  }
  const cover = new Uint8Array(file.slice(16 + count * 2));
  return { columns, rows, reach: view.getFloat32(12, true), heights, cover };
}

/** Loads one of them; the browser may already have unpacked it. */
export async function fetchFile(url: string): Promise<ArrayBuffer> {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${url} did not load (${answer.status}).`);
  const bytes = new Uint8Array(await answer.arrayBuffer());
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes.buffer;
  return new Response(
    new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")),
  ).arrayBuffer();
}
