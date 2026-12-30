/** Collects what the world is made of: what stands still as one batch per material, what moves with a matrix of its own. */
import type { Batch, Engine, MaterialId, MeshData, Transforms } from "@vektor/engine";
import { breathe, Flat, Mesher } from "@vektor/shell";
import { createStuffs, type Stuffs } from "./materials";

export const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

/** Fixed random numbers. */
export function random(seed: number): () => number {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** The shape of a thing, one mesher per material. */
export class Model {
  readonly parts = new Map<MaterialId, { flat: Flat; round: Mesher }>();
  private part(material: MaterialId): { flat: Flat; round: Mesher } {
    let part = this.parts.get(material);
    if (!part) this.parts.set(material, (part = { flat: new Flat(), round: new Mesher() }));
    return part;
  }
  /** For flat faces: quick, hard edges. */
  flat(material: MaterialId): Mesher {
    return this.part(material).flat;
  }
  /** For what must look round. */
  round(material: MaterialId): Mesher {
    return this.part(material).round;
  }
  /** One by one, each built when it is asked for. */
  *each(crease = 40): Generator<[MaterialId, MeshData]> {
    for (const [material, { flat, round }] of this.parts) {
      if (flat.triangles > 0) yield [material, flat.build()];
      if (round.triangles > 0) yield [material, round.build(crease)];
    }
  }
  meshes(crease = 40): [MaterialId, MeshData][] {
    return [...this.each(crease)];
  }
}

/** Most things with a matrix of their own. */
const MOVING = 600;

export class Kit {
  readonly stuff: Stuffs;
  readonly still: Transforms;
  readonly moving: Transforms;
  /** Column by column, 16 a slot. Written into every frame. */
  readonly matrices = new Float32Array(MOVING * 16);
  private slots = 0;

  constructor(
    readonly engine: Engine,
    texels?: number,
  ) {
    this.stuff = createStuffs(engine, texels);
    this.still = engine.createTransforms(1);
    this.still.write(IDENTITY);
    this.moving = engine.createTransforms(MOVING);
  }

  /** What stands still, at its place in the world. */
  place(model: Model, castsShadow = true, crease = 40): Batch[] {
    return model.meshes(crease).map(([material, data]) => this.raw(material, data, castsShadow));
  }
  /** The same for a big model: with a breath before every material. */
  async settle(model: Model, castsShadow = true, crease = 40): Promise<void> {
    await breathe();
    for (const [material, data] of model.each(crease)) {
      this.raw(material, data, castsShadow);
      await breathe();
    }
  }
  /** The same shape many times, standing still: `spots` are x, y, z, yaw and size of each. */
  many(
    model: Model,
    spots: readonly (readonly [number, number, number, number, number])[],
    {
      castsShadow = true,
      far,
      crease = 40,
    }: { castsShadow?: boolean; far?: number; crease?: number } = {},
  ): void {
    if (spots.length === 0) return;
    const matrices = new Float32Array(spots.length * 16);
    spots.forEach(([x, y, z, yaw, size], i) => {
      const [s, c] = [Math.sin(yaw) * size, Math.cos(yaw) * size];
      matrices.set([c, 0, -s, 0, 0, size, 0, 0, s, 0, c, 0, x, y, z, 1], i * 16);
    });
    const transforms = this.engine.createTransforms(spots.length);
    transforms.write(matrices);
    const instances = Uint32Array.from(spots, (_, i) => i);
    for (const [material, data] of model.meshes(crease))
      this.engine.addBatch({
        mesh: this.engine.addMesh(data),
        material,
        transforms,
        instances,
        castsShadow,
        ...(far && { far }),
      });
  }
  raw(material: MaterialId, data: MeshData, castsShadow = true): Batch {
    return this.engine.addBatch({
      mesh: this.engine.addMesh(data),
      material,
      transforms: this.still,
      instances: new Uint32Array([0]),
      castsShadow,
    });
  }
  /** `count` copies that each move by themselves. Returns the first slot; the others follow. */
  mover(model: Model, count = 1, castsShadow = true, crease = 40): number {
    return this.moverOf(model.meshes(crease), count, castsShadow);
  }
  /** The same for meshes that are made already. */
  moverOf(
    shape: readonly (readonly [MaterialId, MeshData])[],
    count = 1,
    castsShadow = true,
  ): number {
    const first = this.slots;
    this.slots += count;
    if (this.slots > MOVING) throw new Error("too many moving things");
    const instances = Uint32Array.from({ length: count }, (_, i) => first + i);
    for (const [material, data] of shape)
      this.engine.addBatch({
        mesh: this.engine.addMesh(data),
        material,
        transforms: this.moving,
        instances,
        castsShadow,
      });
    return first;
  }
  /** Where a slot stands: its place, turned by `yaw` about the upright, tipped by `pitch` and `roll`, and its size. */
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
    const [cy, sny, cp, sp, cr, sr] = [
      Math.cos(yaw),
      Math.sin(yaw),
      Math.cos(pitch),
      Math.sin(pitch),
      Math.cos(roll),
      Math.sin(roll),
    ];
    const { matrices: m } = this;
    const o = slot * 16;
    // Yaw * pitch * roll; z is ahead.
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
  /** A matrix of somebody else, 16 numbers from `offset`. */
  copy(slot: number, from: Float32Array, offset: number): void {
    for (let k = 0; k < 16; k++) this.matrices[slot * 16 + k] = from[offset + k]!;
  }
  /** After `put` with places in the space of `parent`, whose matrix is final already. */
  onto(slot: number, parent: number): void {
    const { matrices: m } = this;
    const [o, p] = [slot * 16, parent * 16];
    for (let c = 0; c < 4; c++) {
      const [x, y, z, w] = [m[o + c * 4]!, m[o + c * 4 + 1]!, m[o + c * 4 + 2]!, m[o + c * 4 + 3]!];
      for (let k = 0; k < 3; k++)
        m[o + c * 4 + k] =
          m[p + k]! * x + m[p + 4 + k]! * y + m[p + 8 + k]! * z + m[p + 12 + k]! * w;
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
