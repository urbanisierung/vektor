/** What the scene is made of: surfaces, shapes by material, and what rides on the shell. */
import {
  type Batch,
  type Engine,
  isLean,
  type Material,
  type MaterialId,
  type MeshData,
  type MeshId,
  type Transforms,
} from "@vektor/engine";
import { GROUND, PLANTS } from "@vektor/plants";
import { Flat, Mesher } from "@vektor/shell";
import { indexLayers, loadLayers, type SurfaceSet } from "@vektor/shell/surfaces";
import wgsl from "./paint.wgsl?raw";

/** Metres that one repeat covers. */
const OWN = {
  scute: 4,
  hide: 7,
  planks: 1.4,
  wood: 1.6,
  shingle: 1.5,
  plaster: 3,
  cloth: 0.7,
  soil: 1.9,
  moss: 1.6,
  wicker: 1,
  metal: 1,
  redrock: 46,
  leaf: 0.8,
} as const;
const SETS: SurfaceSet[] = [{ layers: OWN, wgsl }, GROUND, PLANTS];
const SIZES: Readonly<Record<string, number>> = { ...OWN, ...GROUND.layers, ...PLANTS.layers };
const INDEX = indexLayers(SETS);
export type Texture = keyof typeof OWN | "turf" | "leaves" | "limestone" | "beach" | "redearth" | "rimegrass" | "trodden" | "snow" | "chalk" | "gravel" | "twigs" | "brush" | "beechbark" | "pinebark"; // prettier-ignore

export const sizeOf = (texture: Texture): number => SIZES[texture]!;

const toLinear = (v: number): number => {
  const s = v / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
export const rgb = (hex: number, times = 1): [number, number, number] => [
  toLinear((hex >> 16) & 255) * times,
  toLinear((hex >> 8) & 255) * times,
  toLinear(hex & 255) * times,
];

/** A copy of a mesh somewhere else. */
export function moved(
  mesh: MeshData,
  x: number,
  y: number,
  z: number,
  yaw: number,
  size: number,
): MeshData {
  // prettier-ignore
  const m = unitMat();
  compose(m, 0, x, y, z, yaw, 0, 0, size);
  const vertices = new Float32Array(mesh.vertices);
  for (let i = 0; i < vertices.length; i += 8) {
    const [a, b, c, p, q, r] = vertices.subarray(i, i + 6) as unknown as number[];
    for (let k = 0; k < 3; k++) {
      vertices[i + k] = m[k]! * a! + m[4 + k]! * b! + m[8 + k]! * c! + m[12 + k]!;
      vertices[i + 3 + k] = (m[k]! * p! + m[4 + k]! * q! + m[8 + k]! * r!) / size;
    }
  }
  return { vertices, indices: mesh.indices };
}
export function joined(all: readonly MeshData[]): MeshData {
  const vertices = new Float32Array(all.reduce((n, m) => n + m.vertices.length, 0));
  const indices = new Uint32Array(all.reduce((n, m) => n + m.indices.length, 0));
  let [v, i] = [0, 0];
  for (const m of all) {
    vertices.set(m.vertices, v);
    for (let k = 0; k < m.indices.length; k++) indices[i + k] = m.indices[k]! + v / 8;
    v += m.vertices.length;
    i += m.indices.length;
  }
  return { vertices, indices };
}

/** The shape of a thing, one mesher per material. */
export class Model {
  private readonly parts = new Map<MaterialId, { flat: Flat; round: Mesher }>();
  private readonly ready: [MaterialId, MeshData][] = [];
  private part(material: MaterialId): { flat: Flat; round: Mesher } {
    let part = this.parts.get(material);
    if (!part) this.parts.set(material, (part = { flat: new Flat(), round: new Mesher() }));
    return part;
  }
  /** Hard edges. */
  flat(material: MaterialId): Mesher {
    return this.part(material).flat;
  }
  round(material: MaterialId): Mesher {
    return this.part(material).round;
  }
  /** A mesh that is finished. */
  add(material: MaterialId, mesh: MeshData): void {
    this.ready.push([material, mesh]);
  }
  /** Copies another model in. */
  append(other: Model, x: number, y: number, z: number, yaw = 0): void {
    const place = { at: [x, y, z] as [number, number, number], yaw };
    for (const [material, { flat, round }] of other.parts) {
      // `Flat` keeps its own points, which `append` does not know.
      if (flat.triangles > 0) this.add(material, moved(flat.build(), x, y, z, yaw, 1));
      if (round.triangles > 0) this.part(material).round.append(round, place);
    }
    for (const [material, mesh] of other.ready) this.add(material, moved(mesh, x, y, z, yaw, 1));
  }
  *each(crease = 40): Generator<[MaterialId, MeshData]> {
    for (const [material, { flat, round }] of this.parts) {
      if (flat.triangles > 0) yield [material, flat.build()];
      if (round.triangles > 0) yield [material, round.build(crease)];
    }
    const more = new Map<MaterialId, MeshData[]>();
    for (const [material, mesh] of this.ready) more.set(material, [...(more.get(material) ?? []), mesh]); // prettier-ignore
    for (const [material, meshes] of more) yield [material, joined(meshes)];
  }
}

export interface Placed {
  batches: Batch[];
  meshes: MeshId[];
}
const MOVING = 5200;
export type Mat = Float32Array<ArrayBuffer>;
export const unitMat = (): Mat =>
  new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
/** out = a b, for matrices without a last row. */
export function multiply(
  out: Float32Array,
  o: number,
  a: Float32Array,
  b: Float32Array,
  p: number,
): void {
  // prettier-ignore
  for (let c = 0; c < 4; c++) {
    const [x, y, z] = [b[p + c * 4]!, b[p + c * 4 + 1]!, b[p + c * 4 + 2]!];
    const w = c === 3 ? 1 : 0;
    for (let r = 0; r < 3; r++)
      out[o + c * 4 + r] = a[r]! * x + a[4 + r]! * y + a[8 + r]! * z + a[12 + r]! * w;
    out[o + c * 4 + 3] = w;
  }
}
/** A place turned by yaw, tipped by pitch and roll, and its size. z is ahead. */
export function compose(
  m: Float32Array,
  o: number,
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
  const [cy, sny] = [Math.cos(yaw), Math.sin(yaw)];
  const [cp, sp] = [Math.cos(pitch), Math.sin(pitch)];
  const [cr, sr] = [Math.cos(roll), Math.sin(roll)];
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

export class Kit {
  private readonly land: Transforms;
  private readonly ride: Transforms;
  private readonly moving: Transforms;
  /** From the shell to the world, written by whoever moves her. */
  readonly shell = unitMat();
  /** Slots on the shell in its own metres, others in the world's. */
  private readonly own = new Float32Array(MOVING * 16);
  private readonly world = new Float32Array(MOVING * 16);
  /** Upright on the ground instead of on the shell. */
  private readonly loose = new Uint8Array(MOVING);
  private slots = 0;
  private readonly known = new Map<string, MaterialId>();
  /** Paints the textures; the first picture has to wait for it. */
  readonly ready: Promise<unknown>;
  readonly lean: boolean;

  constructor(
    readonly engine: Engine,
    texels?: number,
  ) {
    this.land = engine.createTransforms(1);
    this.land.write(unitMat());
    this.ride = engine.createTransforms(1);
    this.moving = engine.createTransforms(MOVING);
    this.lean = isLean(engine.context.quality.tier);
    this.ready = loadLayers(engine, SETS, texels ?? (this.lean ? 256 : 512));
  }
  material(material: Material): MaterialId {
    const key = JSON.stringify(material);
    let id = this.known.get(key);
    if (id === undefined) this.known.set(key, (id = this.engine.addMaterial(material)));
    return id;
  }
  of(texture: Texture, colour: number, more: Partial<Material> = {}): MaterialId {
    return this.material({
      baseColor: rgb(colour),
      roughness: 1,
      layer: INDEX[texture]!,
      tiling: 1 / SIZES[texture]!,
      ...more,
    });
  }
  /** By the mesh's own uv. */
  drawn(texture: Texture, colour: number, more: Partial<Material> = {}): MaterialId {
    return this.of(texture, colour, { tiling: 0, ...more });
  }
  plain(colour: number, roughness = 0.6, more: Partial<Material> = {}): MaterialId {
    return this.material({ baseColor: rgb(colour), roughness, ...more });
  }
  glow(colour: number, times: number, atNight = false): MaterialId {
    return this.material({
      baseColor: rgb(colour, 0.5),
      roughness: 0.5,
      emissive: rgb(colour, times),
      ...(atNight && { atNight: true }),
    });
  }
  place(model: Model, on: "shell" | "land" = "shell", castsShadow = true): Placed {
    const out: Placed = { batches: [], meshes: [] };
    for (const [material, data] of model.each()) {
      const mesh = this.engine.addMesh(data);
      out.meshes.push(mesh);
      out.batches.push(
        this.engine.addBatch({
          mesh,
          material,
          transforms: on === "shell" ? this.ride : this.land,
          instances: new Uint32Array([0]),
          castsShadow,
        }),
      );
    }
    return out;
  }
  remove(placed: Placed): void {
    for (const b of placed.batches) this.engine.removeBatch(b);
    for (const m of placed.meshes) this.engine.removeMesh(m);
    placed.batches = [];
    placed.meshes = [];
  }
  /** `count` copies that each move by themselves. Returns the first slot; the others follow. */
  mover(model: Model, count = 1, castsShadow = true, on: "shell" | "land" = "shell"): number {
    const first = this.slots;
    this.slots += count;
    if (this.slots > MOVING) throw new Error("too many moving things");
    if (on === "land") this.loose.fill(1, first, this.slots);
    const instances = Uint32Array.from({ length: count }, (_, i) => first + i);
    for (const [material, data] of model.each())
      this.engine.addBatch({
        mesh: this.engine.addMesh(data),
        material,
        transforms: this.moving,
        instances,
        castsShadow,
      });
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
    compose(this.own, slot * 16, x, y, z, yaw, pitch, roll, sx, sy, sz);
  }
  set(slot: number, m: Float32Array, at = 0): void {
    for (let i = 0; i < 16; i++) this.own[slot * 16 + i] = m[at + i]!;
  }
  hide(slot: number): void {
    this.own.fill(0, slot * 16, slot * 16 + 16);
  }
  /** Once per frame, after all `put`. */
  flush(): void {
    const { own, world, shell, loose } = this;
    this.ride.write(shell);
    for (let i = 0; i < this.slots; i++) {
      const o = i * 16;
      if (own[o + 15] === 0) {
        if (world[o + 15] !== 0) world.fill(0, o, o + 16);
      } else if (loose[i]) {
        for (let k = o; k < o + 16; k++) world[k] = own[k]!;
      } else multiply(world, o, shell, own, o);
    }
    this.moving.write(world);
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
    on: "shell" | "land" = "shell",
  ) {
    this.first = kit.mover(model, count, castsShadow, on);
  }
  /** The next slot, -1 when all are taken. */
  take(): number {
    return this.used < this.count ? this.first + this.used++ : -1;
  }
  /** After the last `take`. */
  rest(): void {
    for (let i = this.used; i < this.before; i++) this.kit.hide(this.first + i);
    this.before = this.used;
    this.used = 0;
  }
}
