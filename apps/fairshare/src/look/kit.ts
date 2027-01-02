/** What the scene is made of: what stands still as one batch per material, what moves with a matrix of its own. All of a room can go at once. */
import { type Batch, type Engine, isLean, type Material, type MaterialId, type MeshData, type MeshId, type Transforms } from "@vektor/engine"; // prettier-ignore
import { Flat, Mesher } from "@vektor/shell";
import { indexLayers, loadLayers, type SurfaceSet } from "@vektor/shell/surfaces";
import wgsl from "./paint.wgsl?raw";

/** Metres that one repeat covers. */
const SET: SurfaceSet = {
  layers: {
    plaster: 2.4,
    terrazzo: 1.6,
    wood: 1.8,
    brass: 1.4,
    paper: 1.1,
    leaf: 0.5,
    tile: 1.2,
    brick: 1.6,
    leather: 0.6,
    boards: 2.0,
    grass: 3,
  },
  wgsl,
};
export type Texture = "plaster" | "terrazzo" | "wood" | "brass" | "paper" | "leaf" | "tile" | "brick" | "leather" | "boards" | "grass"; // prettier-ignore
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

/** Most things with a matrix of their own. The first `LASTING` belong to no room. */
const MOVING = 3000;
const LASTING = 1400;

export class Kit {
  readonly still: Transforms;
  private readonly moving: Transforms;
  /** Column by column, 16 a slot. */
  readonly matrices = new Float32Array(MOVING * 16);
  private lasting = 0;
  private slots = LASTING;
  private readonly known = new Map<string, MaterialId>();
  private readonly gone: { batches: Batch[]; meshes: MeshId[] } = { batches: [], meshes: [] };
  /** Paints the textures; the first picture has to wait for it. */
  readonly ready: Promise<unknown>;
  readonly lean: boolean;

  constructor(
    readonly engine: Engine,
    texels?: number,
  ) {
    engine.reserveMeshes(48e6);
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
    return this.material({
      baseColor: rgb(colour),
      roughness: 1,
      layer: INDEX[texture]!,
      tiling: 1 / SET.layers[texture]!,
      ...more,
    });
  }
  plain(colour: number, roughness: number, more: Partial<Material> = {}): MaterialId {
    return this.material({ baseColor: rgb(colour), roughness, ...more });
  }
  glow(colour: number, times: number): MaterialId {
    return this.material({ baseColor: [0, 0, 0], roughness: 1, emissive: rgb(colour, times) });
  }
  /** Stands until the room is cleared. */
  place(model: Model, castsShadow = true): MeshId[] {
    const made: MeshId[] = [];
    for (const [material, data] of model.each()) {
      const mesh = this.engine.addMesh(data);
      made.push(mesh);
      this.gone.meshes.push(mesh);
      this.gone.batches.push(
        this.engine.addBatch({
          mesh,
          material,
          transforms: this.still,
          instances: new Uint32Array([0]),
          castsShadow,
        }),
      );
    }
    return made;
  }
  /** Stands until its own `remove`: for walls that change. */
  passing(model: Model): () => void {
    const [b, m] = [this.gone.batches.length, this.gone.meshes.length];
    this.place(model);
    const batches = this.gone.batches.splice(b);
    const meshes = this.gone.meshes.splice(m);
    return () => {
      for (const batch of batches) this.engine.removeBatch(batch);
      for (const mesh of meshes) this.engine.removeMesh(mesh);
    };
  }
  /** `count` copies that each move by themselves. Returns the first slot. `lasting`: it outlives the room. */
  mover(model: Model, count = 1, { shadow = true, lasting = false } = {}): number {
    const first = lasting ? this.lasting : this.slots;
    if (lasting) this.lasting += count;
    else this.slots += count;
    if (this.slots > MOVING || this.lasting > LASTING) throw new Error("too many moving things");
    const instances = Uint32Array.from({ length: count }, (_, i) => first + i);
    for (const [material, data] of model.each()) {
      const mesh = this.engine.addMesh(data);
      const batch = this.engine.addBatch({ mesh, material, transforms: this.moving, instances, castsShadow: shadow }); // prettier-ignore
      if (lasting) continue;
      this.gone.meshes.push(mesh);
      this.gone.batches.push(batch);
    }
    return first;
  }
  /** Quads that show a picture; they last for good, as pictures do. */
  sheet(material: MaterialId, mesh: MeshData, count: number): number {
    const first = this.lasting;
    this.lasting += count;
    this.engine.addBatch({
      mesh: this.engine.addMesh(mesh),
      material,
      transforms: this.moving,
      instances: Uint32Array.from({ length: count }, (_, i) => first + i),
      castsShadow: false,
    });
    return first;
  }
  /** The room is left: everything of it goes. */
  clear(): void {
    for (const batch of this.gone.batches) this.engine.removeBatch(batch);
    for (const mesh of this.gone.meshes) this.engine.removeMesh(mesh);
    this.gone.batches.length = this.gone.meshes.length = 0;
    this.slots = LASTING;
    this.matrices.fill(0);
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
    const cy = Math.cos(yaw);
    const sny = Math.sin(yaw);
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const cr = Math.cos(roll);
    const sr = Math.sin(roll);
    const { matrices: m } = this;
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
  /** The same, set in the frame of another matrix. */
  within(slot: number, frame: ArrayLike<number>): void {
    const { matrices: m } = this;
    const o = slot * 16;
    for (let c = 0; c < 4; c++) {
      const [a, b, d, w] = [m[o + c * 4]!, m[o + c * 4 + 1]!, m[o + c * 4 + 2]!, c === 3 ? 1 : 0];
      for (let r = 0; r < 3; r++)
        m[o + c * 4 + r] = frame[r]! * a + frame[4 + r]! * b + frame[8 + r]! * d + frame[12 + r]! * w; // prettier-ignore
    }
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
  private used = 0;
  private before = 0;
  constructor(
    private readonly kit: Kit,
    private readonly first: number,
    private readonly count: number,
  ) {}
  /** The next slot, or the last one when all are taken. */
  take(): number {
    return this.first + Math.min(this.used++, this.count - 1);
  }
  /** After the last `take` of a frame. */
  rest(): void {
    const used = Math.min(this.used, this.count);
    for (let i = used; i < this.before; i++) this.kit.hide(this.first + i);
    this.before = used;
    this.used = 0;
  }
}
