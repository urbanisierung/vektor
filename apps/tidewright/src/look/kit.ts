/** Materials, and shapes out of hexagons. Everything on the islands is made of these. */
import type { Engine, Material, MaterialId, MeshData, Transforms } from "@vektor/engine";
import { isLean } from "@vektor/engine";
import { indexLayers, loadLayers, type SurfaceSet } from "@vektor/shell/surfaces";
import wgsl from "./paint.wgsl?raw";

/** Metres that a sheet of four by four tiles covers. */
const SHEET = 5;
const SET: SurfaceSet = { layers: { ground: SHEET, rock: SHEET, props: SHEET, sea: 11 }, wgsl };
const INDEX = indexLayers([SET]);
export type Sheet = "ground" | "rock" | "props";

/** Tiles on the sheets, as in paint.wgsl. */
export const G = { turf: 0, soil: 4, sand: 6, shingle: 8, clay: 9, polder: 10, reef: 12, lip: 14, bed: 15 } as const; // prettier-ignore
export const R = { pale: 0, slate: 2, black: 3, copper: 4, amber: 5, old: 6, tower: 7, lichen: 8, deep: 9, brick: 10, lime: 11, roof: 12, plank: 13, thatch: 14, dike: 15 } as const; // prettier-ignore
export const P = { bark: 0, pine: 1, oak: 2, gold: 3, wood: 4, rope: 5, copper: 6, green: 7, red: 8, cream: 9, shell: 10, amber: 11, coral: 12, blade: 13, iron: 14, bloom: 15 } as const; // prettier-ignore

const toLinear = (v: number): number => {
  const s = v / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
export const rgb = (hex: number, times = 1): [number, number, number] => [
  toLinear((hex >> 16) & 255) * times,
  toLinear((hex >> 8) & 255) * times,
  toLinear(hex & 255) * times,
];

/** Vertices and indices that grow. */
export class Shape {
  private v = new Float32Array(4096);
  private i = new Uint32Array(4096);
  vertices = 0;
  indices = 0;
  clear(): void {
    this.vertices = this.indices = 0;
  }
  vertex(
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    u: number,
    w: number,
  ): number {
    // prettier-ignore
    const o = this.vertices * 8;
    if (o + 8 > this.v.length) {
      const more = new Float32Array(this.v.length * 2);
      more.set(this.v);
      this.v = more;
    }
    const { v } = this;
    v[o] = x;
    v[o + 1] = y;
    v[o + 2] = z;
    v[o + 3] = nx;
    v[o + 4] = ny;
    v[o + 5] = nz;
    v[o + 6] = u;
    v[o + 7] = w;
    return this.vertices++;
  }
  triangle(a: number, b: number, c: number): void {
    if (this.indices + 3 > this.i.length) {
      const more = new Uint32Array(this.i.length * 2);
      more.set(this.i);
      this.i = more;
    }
    this.i[this.indices++] = a;
    this.i[this.indices++] = b;
    this.i[this.indices++] = c;
  }
  quad(a: number, b: number, c: number, d: number): void {
    this.triangle(a, b, c);
    this.triangle(a, c, d);
  }
  build(): MeshData {
    return { vertices: this.v.slice(0, this.vertices * 8), indices: this.i.slice(0, this.indices) };
  }
  /** Moves, turns about the upright and scales everything from vertex `from` on. */
  shift(from: number, x: number, y: number, z: number, yaw = 0, size = 1): void {
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    for (let o = from * 8; o < this.vertices * 8; o += 8) {
      const { v } = this;
      const [px, pz, nx, nz] = [v[o]!, v[o + 2]!, v[o + 3]!, v[o + 5]!];
      v[o] = (px * c + pz * s) * size + x;
      v[o + 1] = v[o + 1]! * size + y;
      v[o + 2] = (-px * s + pz * c) * size + z;
      v[o + 3] = nx * c + nz * s;
      v[o + 5] = -nx * s + nz * c;
    }
  }
  /** Lowest, highest and widest, together with those of other shapes. */
  size(low: number, high: number, wide: number): [number, number, number] {
    for (let o = 0; o < this.vertices * 8; o += 8) {
      low = Math.min(low, this.v[o + 1]!);
      high = Math.max(high, this.v[o + 1]!);
      wide = Math.max(wide, Math.hypot(this.v[o]!, this.v[o + 2]!));
    }
    return [low, high, wide];
  }
  /** One place of the sheet, in tiles, for everything from `from` on. */
  paint(from: number, u: number, v: number): void {
    for (let o = from * 8; o < this.vertices * 8; o += 8) {
      this.v[o + 6] = u / 4;
      this.v[o + 7] = 1 - v / 4;
    }
  }
  /** Any matrix-like change of what came after `from`: `by` gets a place and gives one back; normals turn along by `turn`. */
  bend(
    from: number,
    by: (p: [number, number, number]) => void,
    turn?: (n: [number, number, number]) => void,
  ): void {
    // prettier-ignore
    const p: [number, number, number] = [0, 0, 0];
    for (let o = from * 8; o < this.vertices * 8; o += 8) {
      const { v } = this;
      p[0] = v[o]!;
      p[1] = v[o + 1]!;
      p[2] = v[o + 2]!;
      by(p);
      v.set(p, o);
      if (!turn) continue;
      p[0] = v[o + 3]!;
      p[1] = v[o + 4]!;
      p[2] = v[o + 5]!;
      turn(p);
      const d = Math.hypot(...p) || 1;
      v[o + 3] = p[0] / d;
      v[o + 4] = p[1] / d;
      v[o + 5] = p[2] / d;
    }
  }
}

const TAU = Math.PI * 2;
/** uv of a place on a tile: x and y in metres from its middle. `dark`: eighths of the sky that it does not see. */
export const tileU = (tile: number, x: number, dark = 0): number => dark + ((tile & 3) + 0.5 + x * 0.8) / 4; // prettier-ignore
/** The painter's v grows upwards, a mesh's downwards. */
export const tileV = (tile: number, y: number): number => 1 - ((tile >> 2) + 0.5 + y * 0.8) / 4;

export interface Ring {
  y: number;
  r: number;
}
/**
 * A body of revolution with few sides, by default six: rings from the bottom up, closed at both ends, its edges softly turned. The
 * building stone of everything that is no cell.
 */
export function prism(
  s: Shape,
  rings: readonly Ring[],
  tile: number,
  { sides = 6, x = 0, y = 0, z = 0, turn = 0, dark = 0, top = tile, squash = 1, soft = 0.25, scale = 1 } = {}, // prettier-ignore
): void {
  const n = rings.length;
  const place = (k: number, r: number): [number, number] => {
    const a = turn + ((k + 0.5) / sides) * TAU;
    return [Math.cos(a) * r, Math.sin(a) * r];
  };
  for (let i = 0; i + 1 < n; i++) {
    const [a, b] = [rings[i]!, rings[i + 1]!];
    const slope = Math.atan2(a.r - b.r, b.y - a.y);
    for (let k = 0; k < sides; k++) {
      const [ax, az] = place(k, a.r);
      const [bx, bz] = place(k + 1, a.r);
      const [cx, cz] = place(k + 1, b.r);
      const [dx, dz] = place(k, b.r);
      const mid = turn + ((k + 1) / sides) * TAU;
      const ny = Math.sin(slope);
      const flat = Math.cos(slope);
      const corner = (px: number, py: number, pz: number, side: number): number => {
        const w = mid + side * soft;
        const wide = side * Math.min(0.5, (a.r * Math.PI) / sides) * scale;
        return s.vertex(x + px, y + py, z + pz * squash, Math.cos(w) * flat, ny, Math.sin(w) * flat, tileU(tile, Math.max(-0.52, Math.min(0.52, wide)), dark), tileV(tile, Math.max(-0.5, Math.min(0.5, (py - rings[0]!.y) * scale - 0.25)))); // prettier-ignore
      };
      const p0 = corner(ax, a.y, az, -1);
      const p1 = corner(bx, a.y, bz, 1);
      const p2 = corner(cx, b.y, cz, 1);
      const p3 = corner(dx, b.y, dz, -1);
      s.quad(p0, p3, p2, p1);
    }
  }
  for (const [ring, up, t] of [
    [rings[0]!, -1, tile],
    [rings[n - 1]!, 1, top],
  ] as const) {
    if (ring.r < 0.004) continue;
    const middle = s.vertex(x, y + ring.y, z, 0, up, 0, tileU(t, 0, dark), tileV(t, 0));
    const at: number[] = [];
    for (let k = 0; k < sides; k++) {
      const [px, pz] = place(k, ring.r);
      const w = Math.min(1, 0.5 / Math.max(0.001, ring.r)) * scale;
      at.push(s.vertex(x + px, y + ring.y, z + pz * squash, 0, up, 0, tileU(t, px * w, dark), tileV(t, pz * w))); // prettier-ignore
    }
    for (let k = 0; k < sides; k++) {
      const [a, b] = [at[k]!, at[(k + 1) % sides]!];
      if (up > 0) s.triangle(middle, b, a);
      else s.triangle(middle, a, b);
    }
  }
}
/** A six-sided block with bevelled edges. */
export function block(
  s: Shape,
  r: number,
  y0: number,
  y1: number,
  tile: number,
  more: Parameters<typeof prism>[3] = {},
  bevel = 0.04,
): void {
  // prettier-ignore
  const b = Math.min(bevel, r * 0.4, (y1 - y0) * 0.4);
  prism(s, [{ y: y0, r: r - b }, { y: y0 + b, r }, { y: y1 - b, r }, { y: y1, r: r - b }], tile, more); // prettier-ignore
}
/** A bar between two places, six-sided unless told otherwise. */
export function bar(
  s: Shape,
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  r: number,
  tile: number,
  { sides = 6, end = r, dark = 0 } = {},
): void {
  // prettier-ignore
  const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const long = Math.hypot(dx, dy, dz);
  if (long < 1e-5) return;
  const [ux, uy, uz] = [dx / long, dy / long, dz / long];
  // Two directions across.
  const [hx, hy, hz] = Math.abs(uy) > 0.95 ? [1, 0, 0] : [0, 1, 0];
  let [px, py, pz] = [hy * uz - hz * uy, hz * ux - hx * uz, hx * uy - hy * ux];
  const l = Math.hypot(px, py, pz);
  [px, py, pz] = [px / l, py / l, pz / l];
  const [qx, qy, qz] = [py * uz - pz * uy, pz * ux - px * uz, px * uy - py * ux];
  const from = s.vertices;
  const e = Math.min(0.02, r * 0.5);
  prism(s, [{ y: 0, r: r - e }, { y: Math.min(e, long * 0.3), r }, { y: long - Math.min(e, long * 0.3), r: end }, { y: long, r: Math.max(0, end - e) }], tile, { sides, dark }); // prettier-ignore
  const turn = (p: [number, number, number]): void => {
    const [x, y, z] = p;
    p[0] = px * x + ux * y + qx * z;
    p[1] = py * x + uy * y + qy * z;
    p[2] = pz * x + uz * y + qz * z;
  };
  s.bend(
    from,
    (p) => {
      turn(p);
      p[0] += a[0];
      p[1] += a[1];
      p[2] += a[2];
    },
    turn,
  );
}

export class Kit {
  readonly still: Transforms;
  private readonly known = new Map<string, MaterialId>();
  /** Paints the textures; the first picture has to wait for it. */
  readonly ready: Promise<unknown>;
  readonly lean: boolean;
  readonly phone: boolean;
  readonly ground: MaterialId;
  readonly rock: MaterialId;
  readonly props: MaterialId;
  readonly leaf: MaterialId;

  constructor(
    readonly engine: Engine,
    texels?: number,
  ) {
    this.still = engine.createTransforms(1);
    this.still.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
    const { tier } = engine.context.quality;
    this.lean = isLean(tier);
    this.phone = tier === "phone";
    this.ready = loadLayers(engine, [SET], texels ?? (this.lean ? 512 : 1024));
    // A trace of light from behind: with it, whole units of u say how little of the sky a face sees.
    const seen = { translucency: 0.001 } as const;
    this.ground = this.of("ground", { ...seen, porosity: 0.5 });
    this.rock = this.of("rock", { ...seen, porosity: 0.35 });
    this.props = this.of("props", { ...seen, porosity: 0.3 });
    this.leaf = this.of("props", { translucency: 0.45, sway: 0.5 });
  }
  material(material: Material): MaterialId {
    const key = JSON.stringify(material);
    let id = this.known.get(key);
    if (id === undefined) this.known.set(key, (id = this.engine.addMaterial(material)));
    return id;
  }
  of(sheet: Sheet, more: Partial<Material> = {}): MaterialId {
    return this.material({ baseColor: [1, 1, 1], roughness: 1, layer: INDEX[sheet]!, ...more });
  }
  sea(more: Partial<Material>): MaterialId {
    return this.material({ baseColor: [1, 1, 1], roughness: 1, layer: INDEX.sea!, tiling: 1 / 11, ...more }); // prettier-ignore
  }
  glow(colour: number, times: number): MaterialId {
    return this.material({ baseColor: rgb(colour, 0.3), roughness: 0.5, emissive: rgb(colour, times) }); // prettier-ignore
  }
}

/** A thing's shape, one mesh per material. */
export class Model {
  readonly parts = new Map<MaterialId, Shape>();
  constructor(readonly kit: Kit) {}
  on(material: MaterialId): Shape {
    let s = this.parts.get(material);
    if (!s) this.parts.set(material, (s = new Shape()));
    return s;
  }
  get props(): Shape {
    return this.on(this.kit.props);
  }
  get rock(): Shape {
    return this.on(this.kit.rock);
  }
  get leaf(): Shape {
    return this.on(this.kit.leaf);
  }
}

/** Writes a matrix into a slot: place, turn about the upright, then tipped, and its size. z is ahead. */
export function put(
  m: Float32Array,
  slot: number,
  x: number,
  y: number,
  z: number,
  yaw = 0,
  sx = 1,
  sy = sx,
  sz = sx,
  pitch = 0,
  roll = 0,
): void {
  // prettier-ignore
  const [cy, sny, cp, sp, cr, sr] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)]; // prettier-ignore
  const o = slot * 16;
  m[o] = (cy * cr + sny * sp * sr) * sx;
  m[o + 1] = cp * sr * sx;
  m[o + 2] = (-sny * cr + cy * sp * sr) * sx;
  m[o + 4] = (-cy * sr + sny * sp * cr) * sy;
  m[o + 5] = cp * cr * sy;
  m[o + 6] = (sny * sr + cy * sp * cr) * sy;
  m[o + 8] = sny * cp * sz;
  m[o + 9] = -sp * sz;
  m[o + 10] = cy * cp * sz;
  m[o + 12] = x;
  m[o + 13] = y;
  m[o + 14] = z;
  m[o + 15] = 1;
}
/** Copies of a model that come and go, one slot each. */
export class Copies {
  readonly matrices: Float32Array<ArrayBuffer>;
  private readonly transforms: Transforms;
  private readonly free: number[] = [];
  private changed = true;
  constructor(
    kit: Kit,
    model: Model,
    readonly count: number,
    { castsShadow = true, near = 0, far = Infinity } = {},
  ) {
    // prettier-ignore
    this.matrices = new Float32Array(count * 16);
    this.transforms = kit.engine.createTransforms(count);
    const instances = Uint32Array.from({ length: count }, (_, i) => i);
    for (const [material, shape] of model.parts)
      kit.engine.addBatch({ mesh: kit.engine.addMesh(shape.build()), material, transforms: this.transforms, instances, castsShadow, ...(near > 0 && { near }), ...(far < Infinity && { far }) }); // prettier-ignore
    for (let i = count - 1; i >= 0; i--) this.free.push(i);
  }
  take(): number {
    return this.free.pop() ?? -1;
  }
  put(
    slot: number,
    x: number,
    y: number,
    z: number,
    yaw = 0,
    sx = 1,
    sy = sx,
    sz = sx,
    pitch = 0,
    roll = 0,
  ): void {
    // prettier-ignore
    if (slot < 0) return;
    put(this.matrices, slot, x, y, z, yaw, sx, sy, sz, pitch, roll);
    this.changed = true;
  }
  drop(slot: number): void {
    if (slot < 0) return;
    this.hide(slot);
    this.free.push(slot);
  }
  hide(slot: number): void {
    if (this.matrices[slot * 16 + 15] === 0) return;
    this.matrices.fill(0, slot * 16, slot * 16 + 16);
    this.changed = true;
  }
  flush(): void {
    if (!this.changed) return;
    this.changed = false;
    this.transforms.write(this.matrices);
  }
}
