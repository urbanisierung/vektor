/** What the scene is made of: what stands still as one batch per material, what moves with a matrix of its own. */
import type { Batch, Engine, Material, MaterialId, MeshData, MeshId, Transforms } from "@vektor/engine"; // prettier-ignore
import { Flat, Mesher } from "@vektor/shell";
import { indexLayers, loadLayers, type SurfaceSet } from "@vektor/shell/surfaces";
import { isLean } from "@vektor/engine";
import wgsl from "./paint.wgsl?raw";

/** Metres that one repeat covers. */
const LAYERS = { snow: 3, thatch: 1.6, plaster: 4, brick: 1.8, stone: 2.4, wood: 1.6, plain: 0.8, stripes: 0.8, dots: 0.8, checks: 0.8, stars: 0.9, patches: 0.9, velvet: 1.6 }; // prettier-ignore
const SET: SurfaceSet = { layers: LAYERS, wgsl };
export type Texture = keyof typeof LAYERS;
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
  *each(crease = 40): Generator<[MaterialId, MeshData]> {
    for (const [material, { flat, round }] of this.parts) {
      if (flat.triangles > 0) yield [material, flat.build()];
      if (round.triangles > 0) yield [material, round.build(crease)];
    }
  }
}
/** What stands on the stage for one level and is cleared away after it. */
export interface Placed {
  batches: Batch[];
  meshes: MeshId[];
}

/** Most things with a matrix of their own. */
const MOVING = 3600;

export class Kit {
  readonly still: Transforms;
  private readonly moving: Transforms;
  /** Column by column, 16 a slot. */
  readonly matrices = new Float32Array(MOVING * 16);
  private slots = 0;
  private readonly known = new Map<string, MaterialId>();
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
    this.lean = isLean(engine.context.quality.tier);
    this.ready = loadLayers(engine, [SET], texels ?? (this.lean ? 256 : 512));
  }
  material(material: Material): MaterialId {
    const key = JSON.stringify(material);
    let id = this.known.get(key);
    if (id === undefined) this.known.set(key, (id = this.engine.addMaterial(material)));
    return id;
  }
  of(texture: Texture, colour: number, more: Partial<Material> = {}): MaterialId {
    return this.material({ baseColor: rgb(colour), roughness: 1, layer: INDEX[texture]!, tiling: 1 / LAYERS[texture], ...more }); // prettier-ignore
  }
  paint(colour: number, roughness = 0.7, more: Partial<Material> = {}): MaterialId {
    return this.material({ baseColor: rgb(colour), roughness, ...more });
  }
  glow(colour: number, times: number): MaterialId {
    return this.material({ baseColor: [0, 0, 0], roughness: 1, emissive: rgb(colour, times) });
  }
  place(model: Model, into?: Placed, castsShadow = true): void {
    for (const [material, data] of model.each()) this.put1(data, material, into, castsShadow);
  }
  /** One mesh in the coordinates of the world. */
  put1(data: MeshData, material: MaterialId, into?: Placed, castsShadow = true): void {
    if (data.indices.length === 0) return;
    const mesh = this.engine.addMesh(data);
    const batch = this.engine.addBatch({ mesh, material, transforms: this.still, instances: new Uint32Array([0]), castsShadow }); // prettier-ignore
    into?.batches.push(batch);
    into?.meshes.push(mesh);
  }
  clear(placed: Placed): void {
    for (const b of placed.batches) this.engine.removeBatch(b);
    for (const m of placed.meshes) this.engine.removeMesh(m);
    placed.batches.length = placed.meshes.length = 0;
  }
  /** `count` copies that each move by themselves. Returns the first slot; the others follow. */
  mover(model: Model, count = 1, castsShadow = true): number {
    const first = this.slots;
    this.slots += count;
    if (this.slots > MOVING) throw new Error("too many moving things");
    const instances = Uint32Array.from({ length: count }, (_, i) => first + i);
    for (const [material, data] of model.each())
      this.engine.addBatch({ mesh: this.engine.addMesh(data), material, transforms: this.moving, instances, castsShadow }); // prettier-ignore
    return first;
  }
  /** Its place, turned by `yaw` about the upright, tipped by `pitch` and `roll`, and its size. z is towards us. */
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
    if (slot < 0) return;
    const [cy, sny] = [Math.cos(yaw), Math.sin(yaw)];
    const [cp, sp] = [Math.cos(pitch), Math.sin(pitch)];
    const [cr, sr] = [Math.cos(roll), Math.sin(roll)];
    const { matrices: m } = this;
    const o = slot * 16;
    // Roll turns the finished thing in the plane of the picture, so it comes last.
    const ax = cy;
    const ay = sp * sny;
    const az = -cp * sny;
    const bx = 0;
    const by = cp;
    const bz = sp;
    const cx = sny;
    const cyy = -sp * cy;
    const cz = cp * cy;
    m[o] = (cr * ax - sr * ay) * sx;
    m[o + 1] = (sr * ax + cr * ay) * sx;
    m[o + 2] = az * sx;
    m[o + 4] = (cr * bx - sr * by) * sy;
    m[o + 5] = (sr * bx + cr * by) * sy;
    m[o + 6] = bz * sy;
    m[o + 8] = (cr * cx - sr * cyy) * sz;
    m[o + 9] = (sr * cx + cr * cyy) * sz;
    m[o + 10] = cz * sz;
    m[o + 12] = x;
    m[o + 13] = y;
    m[o + 14] = z;
    m[o + 15] = 1;
  }
  hide(slot: number): void {
    if (slot >= 0) this.matrices.fill(0, slot * 16, slot * 16 + 16);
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
