/** What the scene is made of: what stands still as one batch per material, what moves with a matrix of its own. */
import type { Batch, Engine, Material, MaterialId, MeshData, Transforms } from "@vektor/engine";
import { Flat, Mesher } from "@vektor/shell";
import { indexLayers, loadLayers, type SurfaceSet } from "@vektor/shell/surfaces";
import { isLean } from "@vektor/engine";
import wgsl from "./paint.wgsl?raw";

/** Metres that one repeat covers. */
const SET: SurfaceSet = {
  layers: { toy: 2, metal: 5, tile: 8, wood: 9, stone: 12, cloth: 5, leaf: 6, plaster: 24 },
  wgsl,
};
export type Texture = "toy" | "metal" | "tile" | "wood" | "stone" | "cloth" | "leaf" | "plaster";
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

/** Most things with a matrix of their own. */
const MOVING = 420;

export class Kit {
  readonly still: Transforms;
  private readonly moving: Transforms;
  /** Column by column, 16 a slot. */
  readonly matrices = new Float32Array(MOVING * 16);
  private slots = 0;
  private readonly known = new Map<string, MaterialId>();
  /** Paints the textures; the first picture has to wait for it. */
  readonly ready: Promise<unknown>;

  constructor(
    readonly engine: Engine,
    texels?: number,
  ) {
    this.still = engine.createTransforms(1);
    this.still.write(new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
    this.moving = engine.createTransforms(MOVING);
    const lean = isLean(engine.context.quality.tier);
    this.ready = loadLayers(engine, [SET], texels ?? (lean ? 256 : 512));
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
  glow(colour: number, times: number): MaterialId {
    return this.material({ baseColor: [0, 0, 0], roughness: 1, emissive: rgb(colour, times) });
  }
  /** Of the place that is being built: what can be hidden with it. */
  private group: Batch[] = [];
  gather(): Batch[] {
    return (this.group = []);
  }
  /** What stands between the camera for two and the water, and of which place. */
  readonly before: { batch: Batch; group: Batch[] }[] = [];
  place(model: Model, castsShadow = true, before = false): void {
    const { group } = this;
    for (const [material, data] of model.each()) {
      const batch = this.engine.addBatch({
        mesh: this.engine.addMesh(data),
        material,
        transforms: this.still,
        instances: new Uint32Array([0]),
        castsShadow,
      });
      group.push(batch);
      if (before) this.before.push({ batch, group });
    }
  }
  /** `count` copies that each move by themselves. Returns the first slot; the others follow. */
  mover(model: Model, count = 1, castsShadow = true): number {
    const first = this.slots;
    this.slots += count;
    if (this.slots > MOVING) throw new Error("too many moving things");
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
  /** By its own axes: ahead f and up u, unit; the models look along +x, their right is +z. */
  pose(
    slot: number,
    x: number,
    y: number,
    z: number,
    fx: number,
    fy: number,
    fz: number,
    ux: number,
    uy: number,
    uz: number,
    size = 1,
  ): void {
    const { matrices: m } = this;
    const o = slot * 16;
    m[o] = fx * size;
    m[o + 1] = fy * size;
    m[o + 2] = fz * size;
    m[o + 3] = 0;
    m[o + 4] = ux * size;
    m[o + 5] = uy * size;
    m[o + 6] = uz * size;
    m[o + 7] = 0;
    m[o + 8] = (fy * uz - fz * uy) * size;
    m[o + 9] = (fz * ux - fx * uz) * size;
    m[o + 10] = (fx * uy - fy * ux) * size;
    m[o + 11] = 0;
    m[o + 12] = x;
    m[o + 13] = y;
    m[o + 14] = z;
    m[o + 15] = 1;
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
