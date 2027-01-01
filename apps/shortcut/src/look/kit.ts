/** What the scene is made of: what stands still for one garden, and what moves with a matrix of its own. */
import { type Batch, type Engine, isLean, type Material, type MaterialId, type MeshData, type MeshId, type Transforms } from "@vektor/engine"; // prettier-ignore
import { Flat, Mesher } from "@vektor/shell";
import { indexLayers, loadLayers, type SurfaceSet } from "@vektor/shell/surfaces";
import { PLANTS } from "@vektor/plants";
import wgsl from "./paint.wgsl?raw";

/** Metres that one repeat covers. */
const SET: SurfaceSet = {
  layers: { blade: 0.2, turf: 1.7, gravel: 1.5, brick: 1.9, stone: 2.2, plank: 1.5, cloth: 0.6, enamel: 1.1 }, // prettier-ignore
  wgsl,
};
/** Of the plants only their leaves. */
const LEAVES: SurfaceSet = { ...PLANTS, layers: { twigs: 1, brush: 1 } };
export type Texture =
  | "blade"
  | "turf"
  | "gravel"
  | "brick"
  | "stone"
  | "plank"
  | "cloth"
  | "enamel";
const INDEX = indexLayers([SET, LEAVES]);

const toLinear = (v: number): number => {
  const s = v / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
export const rgb = (hex: number, times = 1): [number, number, number] => [
  toLinear((hex >> 16) & 255) * times,
  toLinear((hex >> 8) & 255) * times,
  toLinear(hex & 255) * times,
];

/** Triangles with normals and uvs of their own: blades and leaves. */
export class Soup {
  private readonly v: number[] = [];
  private readonly i: number[] = [];
  get triangles(): number {
    return this.i.length / 3;
  }
  vertex(
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    u: number,
    v: number,
  ): number {
    // prettier-ignore
    const l = Math.hypot(nx, ny, nz) || 1;
    this.v.push(x, y, z, nx / l, ny / l, nz / l, u, v);
    return this.v.length / 8 - 1;
  }
  tri(a: number, b: number, c: number): void {
    this.i.push(a, b, c);
  }
  build(): MeshData {
    return { vertices: new Float32Array(this.v), indices: new Uint32Array(this.i) };
  }
}

/** The shape of a thing, one mesher per material. */
export class Model {
  private readonly parts = new Map<MaterialId, { flat: Flat; round: Mesher; soup: Soup }>();
  private part(material: MaterialId): { flat: Flat; round: Mesher; soup: Soup } {
    let part = this.parts.get(material);
    if (!part) this.parts.set(material, (part = { flat: new Flat(), round: new Mesher(), soup: new Soup() })); // prettier-ignore
    return part;
  }
  /** Hard edges. */
  flat(material: MaterialId): Mesher {
    return this.part(material).flat;
  }
  round(material: MaterialId): Mesher {
    return this.part(material).round;
  }
  soup(material: MaterialId): Soup {
    return this.part(material).soup;
  }
  *each(crease = 40): Generator<[MaterialId, MeshData]> {
    for (const [material, { flat, round, soup }] of this.parts) {
      if (flat.triangles > 0) yield [material, flat.build()];
      if (round.triangles > 0) yield [material, round.build(crease)];
      if (soup.triangles > 0) yield [material, soup.build()];
    }
  }
}

/** Most things with a matrix of their own. */
const MOVING = 900;
export type Matrices = Float32Array<ArrayBuffer>;
/** Column by column. z is ahead; first rolled, then pitched, then turned. */
export function place(
  m: Matrices,
  slot: number,
  x: number,
  y: number,
  z: number,
  yaw = 0,
  pitch = 0,
  roll = 0,
  sx = 1,
  sy = sx,
  sz = sx,
): void {
  // prettier-ignore
  const cy = Math.cos(yaw);
  const sny = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);
  const o = slot * 16;
  m[o] = (cy * cr + sny * sp * sr) * sx;
  m[o + 1] = cp * sr * sx;
  m[o + 2] = (-sny * cr + cy * sp * sr) * sx;
  m[o + 3] = 0;
  m[o + 4] = (-cy * sr + sny * sp * cr) * sy;
  m[o + 5] = cp * cr * sy;
  m[o + 6] = (sny * sr + cy * sp * cr) * sy;
  m[o + 7] = 0;
  m[o + 8] = sny * cp * sz;
  m[o + 9] = -sp * sz;
  m[o + 10] = cy * cp * sz;
  m[o + 11] = 0;
  m[o + 12] = x;
  m[o + 13] = y;
  m[o + 14] = z;
  m[o + 15] = 1;
}
export interface Held {
  transforms: Transforms;
  matrices: Matrices;
  write(): void;
}

export class Kit {
  private readonly moving: Transforms;
  readonly matrices: Matrices = new Float32Array(MOVING * 16);
  private slots = 0;
  private readonly known = new Map<string, MaterialId>();
  /** Of this garden only. */
  private batches: Batch[] = [];
  private meshes: MeshId[] = [];
  private buffers: Transforms[] = [];
  private readonly rooms = new Map<Transforms, number>();
  private readonly spare = new Map<number, Transforms[]>();
  readonly lean: boolean;
  /** Paints the textures; the first picture has to wait for it. */
  readonly ready: Promise<unknown>;

  constructor(
    readonly engine: Engine,
    texels?: number,
  ) {
    this.moving = engine.createTransforms(MOVING);
    this.lean = isLean(engine.context.quality.tier);
    this.ready = loadLayers(engine, [SET, LEAVES], texels ?? (this.lean ? 256 : 512));
  }
  material(material: Material): MaterialId {
    const key = JSON.stringify(material);
    let id = this.known.get(key);
    if (id === undefined) this.known.set(key, (id = this.engine.addMaterial(material)));
    return id;
  }
  of(texture: Texture, colour: number, more: Partial<Material> = {}, times = 1): MaterialId {
    return this.material({
      baseColor: rgb(colour, times),
      roughness: 1,
      layer: INDEX[texture]!,
      tiling: 1 / SET.layers[texture]!,
      ...more,
    });
  }
  /** Leaves: a colour is a factor on their own green. */
  leaf(
    factor: readonly [number, number, number],
    more: Partial<Material> = {},
    sheet: "twigs" | "brush" = "brush",
  ): MaterialId {
    // prettier-ignore
    return this.material({ baseColor: factor, roughness: 1, layer: INDEX[sheet]!, tiling: 0, cutout: 0.5, translucency: 0.35, ...more }); // prettier-ignore
  }
  blade(factor: readonly [number, number, number], more: Partial<Material> = {}): MaterialId {
    return this.material({ baseColor: factor, roughness: 1, layer: INDEX["blade"]!, tiling: 0, translucency: 0.45, ...more }); // prettier-ignore
  }
  plain(colour: number, roughness = 0.6, more: Partial<Material> = {}): MaterialId {
    return this.material({ baseColor: rgb(colour), roughness, ...more });
  }
  glow(colour: number, times: number): MaterialId {
    return this.material({ baseColor: [0, 0, 0], roughness: 1, emissive: rgb(colour, times) });
  }

  /** Room for `count` matrices of this garden. Written once they stand still. */
  hold(count: number): Held {
    const size = 2 ** Math.ceil(Math.log2(Math.max(16, count)));
    const transforms = this.spare.get(size)?.pop() ?? this.engine.createTransforms(size);
    this.rooms.set(transforms, size);
    const matrices: Matrices = new Float32Array(Math.max(1, count) * 16);
    this.buffers.push(transforms);
    return { transforms, matrices, write: () => transforms.write(matrices) };
  }
  batch(
    mesh: MeshId,
    material: MaterialId,
    held: Held,
    instances: Uint32Array<ArrayBuffer>,
    castsShadow = true,
  ): void {
    // prettier-ignore
    this.batches.push(this.engine.addBatch({ mesh, material, transforms: held.transforms, instances, castsShadow })); // prettier-ignore
  }
  mesh(data: MeshData): MeshId {
    const id = this.engine.addMesh(data);
    this.meshes.push(id);
    return id;
  }
  /** Things of this garden that stand still, a matrix each. */
  stand(model: Model, places: readonly (readonly number[])[], castsShadow = true): void {
    if (places.length === 0) return;
    const held = this.hold(places.length);
    places.forEach((p, i) => place(held.matrices, i, p[0]!, p[1]!, p[2]!, p[3], p[4], p[5], p[6], p[7], p[8])); // prettier-ignore
    held.write();
    const all = Uint32Array.from(places, (_, i) => i);
    for (const [material, data] of model.each()) this.batch(this.mesh(data), material, held, all, castsShadow); // prettier-ignore
  }
  /** Away with all of this garden. */
  clear(): void {
    for (const b of this.batches) this.engine.removeBatch(b);
    for (const m of this.meshes) this.engine.removeMesh(m);
    // All matrices lie in one buffer of the engine that gives nothing back: the next garden takes the same rooms.
    for (const t of this.buffers) {
      const size = this.rooms.get(t)!;
      const free = this.spare.get(size);
      if (free) free.push(t);
      else this.spare.set(size, [t]);
    }
    this.batches = [];
    this.meshes = [];
    this.buffers = [];
  }
  /** `count` copies that each move by themselves, in every garden. Returns the first slot; the others follow. */
  mover(model: Model, count = 1, castsShadow = true): number {
    const first = this.slots;
    this.slots += count;
    if (this.slots > MOVING) throw new Error("too many moving things");
    const instances = Uint32Array.from({ length: count }, (_, i) => first + i);
    for (const [material, data] of model.each())
      this.engine.addBatch({ mesh: this.engine.addMesh(data), material, transforms: this.moving, instances, castsShadow }); // prettier-ignore
    return first;
  }
  put(
    slot: number,
    x: number,
    y: number,
    z: number,
    yaw = 0,
    pitch = 0,
    roll = 0,
    sx = 1,
    sy = sx,
    sz = sx,
  ): void {
    // prettier-ignore
    place(this.matrices, slot, x, y, z, yaw, pitch, roll, sx, sy, sz);
  }
  hide(slot: number): void {
    this.matrices.fill(0, slot * 16, slot * 16 + 16);
  }
  /** Once per frame, after all `put`. */
  flush(): void {
    this.moving.write(this.matrices);
  }
}
/** Copies of one shape that are handed out anew each frame; what nobody takes is hidden. */
export class Pool {
  private readonly first: number;
  private used = 0;
  private before = 0;
  constructor(
    private readonly kit: Kit,
    model: Model,
    private readonly count: number,
    castsShadow = true,
  ) {
    this.first = kit.mover(model, count, castsShadow);
  }
  /** The next slot, -1 when all are taken. */
  take(): number {
    return this.used < this.count ? this.first + this.used++ : -1;
  }
  /** After the last `take` of a frame. */
  rest(): void {
    for (let i = this.used; i < this.before; i++) this.kit.hide(this.first + i);
    this.before = this.used;
    this.used = 0;
  }
}
/** Chance for looks only, the same at every visit. */
export function luck(seed: number): (from?: number, to?: number) => number {
  let s = (seed * 2654435761) >>> 0;
  return (from = 0, to = 1) => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return from + (((t ^ (t >>> 14)) >>> 0) / 2 ** 32) * (to - from);
  };
}
