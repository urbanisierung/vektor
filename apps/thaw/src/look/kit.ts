/** What a scene is made of: what stands still as one batch per material, what moves with a matrix of its own, and halls that come and go. */
import { type Batch, type Engine, isLean, type Material, type MaterialId, type MeshData, type MeshId, type Transforms } from "@vektor/engine"; // prettier-ignore
import { Flat, Mesher } from "@vektor/shell";
import { indexLayers, loadLayers, type SurfaceSet } from "@vektor/shell/surfaces";
import wgsl from "./paint.wgsl?raw";

/** Metres that one repeat covers. */
const SET: SurfaceSet = {
  layers: { block: 3.4, deep: 1, clear: 1.7, slab: 3, snow: 1.6, frost: 1.2, stone: 2, roof: 1.6, wood: 1.6, metal: 0.8, cloth: 0.6, leather: 0.5, hair: 0.4, fur: 0.4 },
  wgsl,
}; // prettier-ignore
type Texture = "block" | "deep" | "clear" | "slab" | "snow" | "frost" | "stone" | "roof" | "wood" | "metal" | "cloth" | "leather" | "hair" | "fur"; // prettier-ignore
const INDEX = indexLayers([SET]);

const toLinear = (v: number): number => {
  const s = v / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
export const rgb = (hex: number, times = 1): [number, number, number] => [
  toLinear((hex >> 16) & 255) * times,
  toLinear((hex >> 8) & 255) * times,
  toLinear(hex & 255) * times,
];

/** The shape of a thing, one mesher per material. */
export class Model {
  /** For textures that lie on the mesh by itself: how far one repeat goes, and where it begins. */
  uv: readonly [number, number, number, number] | null = null;
  private readonly parts = new Map<MaterialId, { flat: Flat; round: Mesher }>();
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
  private lay(data: MeshData): MeshData {
    if (!this.uv) return data;
    const [u, v, du, dv] = this.uv;
    const { vertices } = data;
    for (let i = 6; i < vertices.length; i += 8) {
      vertices[i] = vertices[i]! * u + du;
      vertices[i + 1] = vertices[i + 1]! * v + dv;
    }
    return data;
  }
  *each(crease = 40): Generator<[MaterialId, MeshData]> {
    for (const [material, { flat, round }] of this.parts) {
      if (flat.triangles > 0) yield [material, this.lay(flat.build())];
      if (round.triangles > 0) yield [material, round.build(crease)];
    }
  }
}

/** Leaves of the engine read a shade from whole units of u; ice has none. */
function shadeless(data: MeshData): MeshData {
  const { vertices } = data;
  for (let i = 6; i < vertices.length; i += 8) vertices[i] = 0;
  return data;
}

/** Most things with a matrix of their own: those of the whole game first, then those of the hall. */
const MOVING = 3200;
/** Copies that stand still, of one hall. */
const STANDING = 14000;

export class Kit {
  readonly still: Transforms;
  private readonly moving: Transforms;
  private readonly standing: Transforms;
  /** Column by column, 16 a slot. */
  readonly matrices = new Float32Array(MOVING * 16);
  readonly stands = new Float32Array(STANDING * 16);
  private slots = 0;
  private places = 0;
  /** Where the slots of a hall begin. */
  private base = -1;
  private readonly batches: { batch: Batch; mesh: MeshId | null }[] = [];
  private readonly known = new Map<string, MaterialId>();
  /** Light goes through these: they throw no shadow. */
  private readonly thin = new Set<MaterialId>();
  /** Paints the textures; the first picture has to wait for it. */
  readonly ready: Promise<unknown>;
  readonly lean: boolean;

  constructor(
    readonly engine: Engine,
    texels?: number,
  ) {
    this.still = engine.createTransforms(1);
    this.still.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
    this.moving = engine.createTransforms(MOVING);
    this.standing = engine.createTransforms(STANDING);
    this.lean = isLean(engine.context.quality.tier);
    this.ready = loadLayers(engine, [SET], texels ?? (this.lean ? 256 : 512));
  }
  material(material: Material): MaterialId {
    const key = JSON.stringify(material);
    let id = this.known.get(key);
    if (id === undefined) this.known.set(key, (id = this.engine.addMaterial(material)));
    if (material.translucency) this.thin.add(id);
    return id;
  }
  of(texture: Texture, colour: number, more: Partial<Material> = {}): MaterialId {
    return this.material({ baseColor: rgb(colour), roughness: 1, layer: INDEX[texture]!, tiling: 1 / SET.layers[texture]!, ...more }); // prettier-ignore
  }
  glow(colour: number, times: number): MaterialId {
    return this.material({ baseColor: [0, 0, 0], roughness: 1, emissive: rgb(colour, times) });
  }
  /** From here on everything belongs to a hall and goes with it. */
  open(): void {
    if (this.base < 0) this.base = this.slots;
    for (const { batch, mesh } of this.batches) {
      this.engine.removeBatch(batch);
      if (mesh !== null) this.engine.removeMesh(mesh);
    }
    this.batches.length = 0;
    this.slots = this.base;
    this.places = 0;
    this.matrices.fill(0, this.base * 16);
    this.stands.fill(0);
  }
  /** After the last `copy` of a hall. */
  close(): void {
    this.standing.write(this.stands);
  }
  private mesh(material: MaterialId, data: MeshData): MeshId {
    return this.engine.addMesh(this.thin.has(material) ? shadeless(data) : data);
  }
  private add(
    mesh: MeshId,
    own: boolean,
    material: MaterialId,
    transforms: Transforms,
    instances: Uint32Array<ArrayBuffer>,
    castsShadow: boolean,
  ): void {
    // prettier-ignore
    const batch = this.engine.addBatch({ mesh, material, transforms, instances, castsShadow: castsShadow && !this.thin.has(material) });
    if (this.base >= 0) this.batches.push({ batch, mesh: own ? mesh : null });
  }
  place(model: Model, castsShadow = true, crease = 40): void {
    for (const [material, data] of model.each(crease))
      this.add(this.mesh(material, data), true, material, this.still, new Uint32Array([0]), castsShadow); // prettier-ignore
  }
  /** Copies of a shape that stand still: 16 numbers a copy, at most as many as fit. */
  copies(model: Model, spots: readonly Spot[], castsShadow = true, crease = 40): void {
    if (spots.length === 0) return;
    const first = this.places;
    this.places += spots.length;
    if (this.places > STANDING) throw new Error("too many standing things");
    for (const [i, s] of spots.entries()) matrix(this.stands, first + i, s.x, s.y, s.z, s.yaw ?? 0, s.pitch ?? 0, s.roll ?? 0, s.sx ?? s.s ?? 1, s.sy ?? s.s ?? 1, s.sz ?? s.s ?? 1); // prettier-ignore
    const instances = Uint32Array.from(spots, (_, i) => first + i);
    for (const [material, data] of model.each(crease))
      this.add(this.mesh(material, data), true, material, this.standing, instances, castsShadow);
  }
  /** `count` copies that each move by themselves. Returns the first slot; the others follow. */
  mover(model: Model, count = 1, castsShadow = true): number {
    const first = this.slots;
    this.slots += count;
    if (this.slots > MOVING) throw new Error("too many moving things");
    const instances = Uint32Array.from({ length: count }, (_, i) => first + i);
    for (const [material, data] of model.each())
      this.add(this.mesh(material, data), true, material, this.moving, instances, castsShadow);
    return first;
  }
  /** Its place, turned by `yaw` about the upright, tipped by `pitch` and `roll`, and its size. z is ahead. */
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
    matrix(this.matrices, slot, x, y, z, yaw, pitch, roll, sx, sy, sz);
  }
  hide(slot: number): void {
    this.matrices.fill(0, slot * 16, slot * 16 + 16);
  }
  /** Once per frame, after all `put`. */
  flush(): void {
    this.moving.write(this.matrices);
  }
}
export interface Spot {
  x: number;
  y: number;
  z: number;
  yaw?: number;
  pitch?: number;
  roll?: number;
  s?: number;
  sx?: number;
  sy?: number;
  sz?: number;
}
export function matrix(
  m: Float32Array,
  slot: number,
  x: number,
  y: number,
  z: number,
  yaw: number,
  pitch: number,
  roll: number,
  sx: number,
  sy: number,
  sz: number,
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
