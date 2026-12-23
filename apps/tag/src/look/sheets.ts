/**
 * Turns the level's boxes into the concrete one sees: only the faces that are not buried in a neighbour, cut into
 * formwork panels, with edges that catch the light like chamfers.
 */
import type { MeshData } from "@vektor/engine";
import { Solid, SOLID_STRIDE, type V3 } from "@vektor/shell";
import { Kind } from "@vektor/tag-wasm";

/** Width of the strip along an edge over which its normal turns. */
const BEVEL = 0.03;
const EPS = 1e-3;

export interface Block {
  min: V3;
  max: V3;
  kind: number;
  /** Quaternion of a turned box; min and max are then in its own frame, around `at`. */
  turn?: readonly [number, number, number, number];
  at?: V3;
}

export function blocksOf(solids: Float32Array): Block[] {
  const out: Block[] = [];
  for (let i = 0; i < solids.length; i += SOLID_STRIDE) {
    const v3 = (o: number): V3 => [solids[i + o]!, solids[i + o + 1]!, solids[i + o + 2]!];
    const [c, h] = [v3(Solid.center), v3(Solid.half)];
    const [x, y, z] = v3(Solid.rot);
    const kind = solids[i + Solid.kind]!;
    if (Math.hypot(x, y, z) > 1e-4) {
      const turn = [x, y, z, solids[i + Solid.rot + 3]!] as const;
      out.push({ min: [-h[0], -h[1], -h[2]], max: h, kind, turn, at: c });
    } else {
      // Rounded to a tenth of a millimetre: boxes that touch in the level touch here too.
      const round = (k: number, side: number): number =>
        Math.round((c[k]! + side * h[k]!) * 1e4) / 1e4;
      out.push({
        min: [round(0, -1), round(1, -1), round(2, -1)],
        max: [round(0, 1), round(1, 1), round(2, 1)],
        kind,
      });
    }
  }
  return out;
}

export const rotate = (q: readonly [number, number, number, number], v: V3, sign = 1): V3 => {
  const [x, y, z, w] = [q[0] * sign, q[1] * sign, q[2] * sign, q[3]];
  const [tx, ty, tz] = [
    2 * (y * v[2] - z * v[1]),
    2 * (z * v[0] - x * v[2]),
    2 * (x * v[1] - y * v[0]),
  ];
  return [
    v[0] + w * tx + y * tz - z * ty,
    v[1] + w * ty + z * tx - x * tz,
    v[2] + w * tz + x * ty - y * tx,
  ];
};

const contains = (b: Block, p: V3): boolean => p.every((v, k) => v > b.min[k]! && v < b.max[k]!);

/** Cheap, repeatable randomness, 0..1. */
export function hash(...keys: number[]): number {
  let h = 2166136261;
  for (const k of keys) h = Math.imul(h ^ (Math.round(k * 1000) | 0), 16777619) ^ (h >>> 13);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Growing vertex and index lists of one material. */
export class Bucket {
  readonly vertices: number[] = [];
  readonly indices: number[] = [];

  /** Corners in either order; `out` says which side is the front. */
  quad(p: readonly V3[], n: readonly V3[], uv: readonly (readonly [number, number])[], out: V3) {
    const first = this.vertices.length / 8;
    p.forEach((v, i) => this.vertices.push(...v, ...n[i]!, ...uv[i]!));
    const [a, b, c] = p as [V3, V3, V3];
    const [ex, ey, ez] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const [fx, fy, fz] = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const facing =
      (ey * fz - ez * fy) * out[0] + (ez * fx - ex * fz) * out[1] + (ex * fy - ey * fx) * out[2];
    const order = facing > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
    for (const o of order) this.indices.push(first + o);
  }

  add(data: MeshData): void {
    const first = this.vertices.length / 8;
    for (const v of data.vertices) this.vertices.push(v);
    for (const i of data.indices) this.indices.push(first + i);
  }

  build(): MeshData {
    return { vertices: new Float32Array(this.vertices), indices: new Uint32Array(this.indices) };
  }
}

export type Buckets = (name: string) => Bucket;

/** An opening in the face of a block, in world coordinates; the caller builds what is inside. */
export interface Hole {
  min: V3;
  max: V3;
}

/** How a face is dressed. `w` and `h` are the size of a panel of the 4 m sheet. */
interface Dress {
  name: string;
  tones: number;
  w: number;
  h: number;
  /** Panels hang from the upper edge and the uppermost one is stained. */
  hangs: boolean;
}
const SMOOTH: Dress = { name: "smooth", tones: 3, w: 2, h: 1, hangs: true };
const BOARD: Dress = { name: "board", tones: 3, w: 2, h: 2, hangs: true };
const PAVING: Dress = { name: "paving", tones: 0, w: 2, h: 2, hangs: false };
const DECK: Dress = { ...PAVING, name: "deck" };
/** Triplanar: no panels. */
const TREAD: Dress = { name: "tread", tones: 0, w: 0, h: 0, hangs: false };

const asIs = (a: number, b: number): [number, number] => [a, b];

const size = (b: Block, k: number): number => b.max[k]! - b.min[k]!;

/** One of a flight: the next box is a tread higher and ends where this one does. */
function isStep(blocks: readonly Block[], i: number): boolean {
  const b = blocks[i]!;
  return [blocks[i - 1], blocks[i + 1]].some(
    (o) =>
      o !== undefined &&
      !o.turn &&
      o.kind === b.kind &&
      Math.abs(Math.abs(o.max[1] - b.max[1]) - 0.25) < EPS &&
      Math.abs(o.min[1] - b.min[1]) < EPS &&
      (Math.abs(size(o, 0) - size(b, 0)) < EPS || Math.abs(size(o, 2) - size(b, 2)) < EPS),
  );
}

function dress(b: Block, axis: number, side: number): Dress {
  if (b.kind === Kind.plaza) return PAVING;
  const [x, y, z] = [size(b, 0), size(b, 1), size(b, 2)];
  if (axis === 1) return side > 0 ? (Math.min(x, z) < 1 ? TREAD : DECK) : BOARD;
  if (Math.max(x, z) > 40 && y > 10) return SMOOTH; // the enclosure
  if (Math.max(x, z) < 2 || y > 4.5)
    return Math.min(x, z) < 0.6 && Math.max(x, z) > 4 ? SMOOTH : BOARD;
  return y > 2.6 && Math.max(x, z) < 8 ? BOARD : SMOOTH;
}

/** Without repetitions, those from `a` to `b`. */
const sorted = (values: number[], a: number, b: number): number[] =>
  values
    .filter((x) => x >= a - 1e-6 && x <= b + 1e-6)
    .toSorted((x, y) => x - y)
    .filter((v, i, all) => i === 0 || v - all[i - 1]! > 5e-4);

/** The visible faces of all concrete among `blocks`, into `buckets`. */
export function layConcrete(
  blocks: readonly Block[],
  buckets: Buckets,
  holes: readonly Hole[] = [],
): void {
  const stone = blocks.filter((b) => b.kind === Kind.plaza || b.kind === Kind.concrete);
  const steps = new Set(blocks.filter((_, i) => isStep(blocks, i)));
  stone.forEach((block, index) => {
    if (block.turn) return slope(block, buckets("tread"));
    for (let axis = 0; axis < 3; axis++) {
      for (const side of [-1, 1]) {
        const style = steps.has(block) ? TREAD : dress(block, axis, side);
        face(stone, index, axis, side, style, holes, buckets);
      }
    }
  });
}

function face(
  stone: readonly Block[],
  index: number,
  axis: number,
  side: number,
  style: Dress,
  holes: readonly Hole[],
  buckets: Buckets,
): void {
  const block = stone[index]!;
  // u runs level, v runs down a wall.
  const [u, v] = axis === 1 ? [0, 2] : axis === 0 ? [2, 1] : [0, 1];
  const plane = side > 0 ? block.max[axis]! : block.min[axis]!;
  if (axis === 1 && side < 0 && plane <= 0) return;
  const [u0, u1, v0, v1] = [block.min[u]!, block.max[u]!, block.min[v]!, block.max[v]!];

  const cutsU = [u0, u1, u0 + BEVEL, u1 - BEVEL];
  const cutsV = [v0, v1, v0 + BEVEL, v1 - BEVEL];
  const cut = (b: { min: V3; max: V3 }): void => {
    if (b.min[u]! >= u1 || b.max[u]! <= u0 || b.min[v]! >= v1 || b.max[v]! <= v0) return;
    cutsU.push(b.min[u]!, b.max[u]!);
    cutsV.push(b.min[v]!, b.max[v]!);
  };
  const near = stone.filter((b) => {
    // A ramp only leans on its neighbours: what it covers is cut by the depth test.
    if (b === block || b.turn) return false;
    if (b.min[axis]! > plane + EPS || b.max[axis]! < plane - EPS) return false;
    return [u, v].every(
      (k) => b.min[k]! <= block.max[k]! + EPS && b.max[k]! >= block.min[k]! - EPS,
    );
  });
  near.forEach(cut);
  const open = holes.filter((h) => h.min[axis]! < plane && h.max[axis]! > plane);
  open.forEach(cut);

  // Panels: along the world's grid, or one panel without a joint on what is narrower.
  const { w, h } = style;
  const key = [index, axis, side] as const;
  let startU = 0;
  let startV = 0;
  if (w > 0) {
    if (u1 - u0 < w) startU = u0 - Math.floor((hash(...key) * (w - (u1 - u0))) / 0.125) * 0.125;
    if (style.hangs && axis !== 1) startV = v1;
    else if (v1 - v0 < h) startV = v0;
    for (let x = Math.ceil((u0 - startU) / w) * w + startU; x < u1; x += w) cutsU.push(x);
    for (let y = startV - Math.ceil((startV - v0) / h) * h; y < v1; y += h) cutsV.push(y);
  }

  const [us, vs] = [sorted(cutsU, u0, u1), sorted(cutsV, v0, v1)];
  const point = (a: number, b: number, off: number): V3 => {
    const p = [0, 0, 0];
    p[axis] = plane + side * off;
    p[u] = a;
    p[v] = b;
    return p as unknown as V3;
  };
  const buried = (p: V3): boolean => near.some((b) => contains(b, p));
  const visible = (a: number, b: number): boolean => {
    if (buried(point(a, b, EPS))) return false;
    if (open.some((o) => a > o.min[u]! && a < o.max[u]! && b > o.min[v]! && b < o.max[v]!))
      return false;
    // Of two faces in one plane the first box draws.
    for (const o of near) {
      if (stone.indexOf(o) > index) continue;
      if (Math.abs((side > 0 ? o.max[axis]! : o.min[axis]!) - plane) > EPS) continue;
      if (a > o.min[u]! && a < o.max[u]! && b > o.min[v]! && b < o.max[v]!) return false;
    }
    return true;
  };
  /** Is this rim of the face a free edge at (a, b), a point on the rim? `k` is the rim's axis. */
  const free = (a: number, b: number, k: number, way: number): boolean => {
    const move = (off: number): V3 => {
      const p = [...point(a, b, off)];
      p[k]! += way * EPS;
      return p as unknown as V3;
    };
    return !buried(move(EPS)) && !buried(move(-EPS));
  };
  const flat: V3 = [axis === 0 ? side : 0, axis === 1 ? side : 0, axis === 2 ? side : 0];
  const normal = (du: number, dv: number): V3 => {
    if (du === 0 && dv === 0) return flat;
    const n = [...flat];
    n[u] = du;
    n[v] = dv;
    const l = Math.hypot(...n);
    return n.map((x) => x / l) as unknown as V3;
  };

  for (let j = 0; j + 1 < vs.length; j++) {
    const [b0, b1] = [vs[j]!, vs[j + 1]!];
    const bm = (b0 + b1) / 2;
    const row = h > 0 ? Math.floor((style.hangs && axis !== 1 ? startV - bm : bm - startV) / h) : 0;
    for (let i = 0; i + 1 < us.length; i++) {
      const [a0, am] = [us[i]!, (us[i]! + us[i + 1]!) / 2];
      if (!visible(am, bm)) continue;
      const column = w > 0 ? Math.floor((am - startU) / w) : 0;
      const rimLow = (a: number): number => (b0 === vs[0] && free(a, v0, v, -1) ? -1 : 0);
      const rimHigh = (a: number): number => (b1 === vs.at(-1) && free(a, v1, v, 1) ? 1 : 0);
      const [low, high] = [rimLow(am), rimHigh(am)];
      const left = i === 0 && free(u0, bm, u, -1) ? -1 : 0;
      // Runs of alike cells become one quad.
      const alike = (k: number): boolean => {
        if (i === 0 || k + 2 >= us.length) return false;
        const m = (us[k]! + us[k + 1]!) / 2;
        return (
          (w === 0 || Math.floor((m - startU) / w) === column) &&
          visible(m, bm) &&
          rimLow(m) === low &&
          rimHigh(m) === high
        );
      };
      while (alike(i + 1)) i++;
      const a1 = us[i + 1]!;
      const right = i + 2 === us.length && free(u1, bm, u, 1) ? 1 : 0;

      let place: (a: number, b: number) => [number, number] = asIs;
      let name = style.name;
      if (w > 0) {
        const pick = (salt: number): number => hash(...key, column, row, salt);
        const hung = style.hangs && axis !== 1;
        const top = hung && row === 0 && free((a0 + a1) / 2, v1, v, 1);
        const [columns, rows] = [4 / w, 4 / h];
        const c = Math.floor(pick(1) * columns);
        // The upper half of a wall sheet is the stained one.
        const r = style.hangs
          ? Math.floor(pick(2) * (rows / 2)) + (top ? 0 : rows / 2)
          : Math.floor(pick(2) * rows);
        const mirror = pick(3) < 0.5;
        const upset = !hung && pick(4) < 0.5;
        const [x0, y0] = [startU + column * w, hung ? startV - row * h : startV + row * h];
        place = (a, b) => {
          const s = a - x0;
          const t = hung ? y0 - b : b - y0;
          return [(c * w + (mirror ? w - s : s)) / 4, (r * h + (upset ? h - t : t)) / 4];
        };
        if (style.tones) name += Math.floor(pick(5) * style.tones);
      }
      buckets(name).quad(
        [point(a0, b0, 0), point(a1, b0, 0), point(a1, b1, 0), point(a0, b1, 0)],
        [normal(left, low), normal(right, low), normal(right, high), normal(left, high)],
        [place(a0, b0), place(a1, b0), place(a1, b1), place(a0, b1)],
        flat,
      );
    }
  }
}

/** A turned slab, whole. */
function slope(b: Block, bucket: Bucket): void {
  const put = (p: V3): V3 => {
    const q = rotate(b.turn!, p);
    return [q[0] + b.at![0], q[1] + b.at![1], q[2] + b.at![2]];
  };
  for (let axis = 0; axis < 3; axis++) {
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
    const us = [b.min[u]!, b.min[u]! + BEVEL, b.max[u]! - BEVEL, b.max[u]!];
    const vs = [b.min[v]!, b.min[v]! + BEVEL, b.max[v]! - BEVEL, b.max[v]!];
    for (const side of [-1, 1]) {
      const at = (i: number, j: number, n: boolean): V3 => {
        const p = [0, 0, 0];
        p[axis] = n ? side : side > 0 ? b.max[axis]! : b.min[axis]!;
        p[u] = n ? (i === 0 ? -1 : i === 3 ? 1 : 0) : us[i]!;
        p[v] = n ? (j === 0 ? -1 : j === 3 ? 1 : 0) : vs[j]!;
        if (!n) return put(p as unknown as V3);
        const l = Math.hypot(...p);
        return rotate(b.turn!, p.map((x) => x / l) as unknown as V3);
      };
      const out = rotate(b.turn!, [0, 1, 2].map((k) => (k === axis ? side : 0)) as unknown as V3);
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
          const ring = [
            [i, j],
            [i + 1, j],
            [i + 1, j + 1],
            [i, j + 1],
          ] as const;
          bucket.quad(
            ring.map(([x, y]) => at(x, y, false)),
            ring.map(([x, y]) => at(x, y, true)),
            ring.map(() => [0, 0] as const),
            out,
          );
        }
      }
    }
  }
}
