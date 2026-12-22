/** Shared helpers of the garage meshes: buckets per material and deck, lettering, the level's holes. */
import type { MaterialId, MeshData } from "@vektor/engine";
import { BOX_STRIDE } from "@vektor/sim-wasm";
import { Flat } from "./flat";
import { glyphs, textWidth } from "./glyphs";
import { add, cross, Mesher, scale, type V3 } from "./mesh";

export const STOREY = 3.4;
export const HALF_X = 32;
export const HALF_Z = 22;
export const CLEAR = 3.1;
/** Paint floats this far above the floor. */
export const LIFT = 0.004;

export const floorY = (deck: number): number => deck * STOREY;

/** +1 or -1: the z side of the ramp that rises from `deck`. */
export const rampSide = (deck: number): number => (deck % 2 === 0 ? 1 : -1);

export interface LevelBox {
  c: V3;
  half: V3;
  /** Rotation around Z, the only one the level uses. */
  angle: number;
  kind: number;
  deck: number;
}

export function levelBoxes(data: Float32Array, count: number): LevelBox[] {
  return Array.from({ length: count }, (_, i) => {
    const b = (k: number): number => data[i * BOX_STRIDE + k] ?? 0;
    return {
      c: [b(0), b(1), b(2)],
      half: [b(3), b(4), b(5)],
      angle: 2 * Math.atan2(b(8), b(9)),
      kind: b(10),
      deck: b(11),
    };
  });
}

/** World position of a point given in units of the box half extents. */
export function onBox(b: LevelBox, x: number, y: number, z: number): V3 {
  const [c, s] = [Math.cos(b.angle), Math.sin(b.angle)];
  const [px, py] = [x * b.half[0], y * b.half[1]];
  return [b.c[0] + c * px - s * py, b.c[1] + s * px + c * py, b.c[2] + z * b.half[2]];
}

function join(parts: MeshData[]): MeshData {
  const [first] = parts;
  if (parts.length === 1 && first) return first;
  const vertices = new Float32Array(parts.reduce((n, p) => n + p.vertices.length, 0));
  const indices = new Uint32Array(parts.reduce((n, p) => n + p.indices.length, 0));
  let v = 0;
  let i = 0;
  for (const p of parts) {
    vertices.set(p.vertices, v);
    for (const [k, index] of p.indices.entries()) indices[i + k] = index + v / 8;
    v += p.vertices.length;
    i += p.indices.length;
  }
  return { vertices, indices };
}

interface Bucket {
  material: MaterialId;
  deck: number;
  shadow: boolean;
  mesh: Mesher;
}

export class Kit {
  private readonly map = new Map<string, Bucket>();

  /** Flat shaded geometry: boxes, prisms, paint. */
  get(material: MaterialId, deck: number, shadow = true): Mesher {
    return this.bucket(material, deck, shadow, false);
  }

  /** Smooth shaded geometry: pipes and lathes. */
  round(material: MaterialId, deck: number, shadow = true): Mesher {
    return this.bucket(material, deck, shadow, true);
  }

  private bucket(material: MaterialId, deck: number, shadow: boolean, smooth: boolean): Mesher {
    const key = `${material}|${deck}|${shadow}|${smooth}`;
    let bucket = this.map.get(key);
    if (!bucket) {
      bucket = { material, deck, shadow, mesh: smooth ? new Mesher() : new Flat() };
      this.map.set(key, bucket);
    }
    return bucket.mesh;
  }

  /** One mesh per material, deck and shadow flag. */
  meshes(): { material: MaterialId; shadow: boolean; data: MeshData }[] {
    const groups = new Map<string, Bucket[]>();
    for (const b of this.map.values()) {
      if (b.mesh.triangles === 0) continue;
      const key = `${b.material}|${b.deck}|${b.shadow}`;
      groups.set(key, [...(groups.get(key) ?? []), b]);
    }
    return [...groups.values()].map((list) => {
      const { material, shadow } = list[0] as Bucket;
      return { material, shadow, data: join(list.map((b) => b.mesh.build(35))) };
    });
  }
}

/** Box between two corners. */
export function block(m: Mesher, a: V3, b: V3, bevel = 0): void {
  const mid = (i: 0 | 1 | 2): number => (a[i] + b[i]) / 2;
  const half = (i: 0 | 1 | 2): number => Math.abs(b[i] - a[i]) / 2;
  m.box([mid(0), mid(1), mid(2)], [half(0), half(1), half(2)], bevel);
}

/** A flat quad from a corner and two edges, facing cross(u, v). */
export function quad(m: Mesher, at: V3, u: V3, v: V3): void {
  m.face([at, add(at, u), add(add(at, u), v), add(at, v)], cross(u, v));
}

/** A quad lying on a floor, from (x0, z0) to (x1, z1). */
export function flat(m: Mesher, x0: number, z0: number, x1: number, z1: number, y: number): void {
  m.face(
    [
      [x0, y, z0],
      [x1, y, z0],
      [x1, y, z1],
      [x0, y, z1],
    ],
    [0, 1, 0],
  );
}

/** Lettering centred on `centre`, in the plane of unit `right` and `up`, facing cross(right, up). */
export function write(m: Mesher, text: string, size: number, centre: V3, right: V3, up: V3): void {
  const out = cross(right, up);
  const from = add(centre, add(scale(right, -textWidth(text, size) / 2), scale(up, -size / 2)));
  for (const poly of glyphs(text, size)) {
    m.face(
      poly.map(([x, y]) => add(from, add(scale(right, x), scale(up, y)))),
      out,
    );
  }
}

/** Deterministic noise in 0..1. */
export function random(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}
