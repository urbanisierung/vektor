/** Collects what a world is made of: what stands still as one batch per material, what moves with a matrix of its own. */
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
const MOVING = 1400;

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
  /** A finished mesh many times, standing still. */
  lay(
    data: MeshData,
    material: MaterialId,
    spots: readonly (readonly [number, number, number, number, number])[],
    castsShadow = true,
  ): void {
    const matrices = new Float32Array(spots.length * 16);
    spots.forEach(([x, y, z, yaw, size], i) => {
      const [s, c] = [Math.sin(yaw) * size, Math.cos(yaw) * size];
      matrices.set([c, 0, -s, 0, 0, size, 0, 0, s, 0, c, 0, x, y, z, 1], i * 16);
    });
    const transforms = this.engine.createTransforms(spots.length);
    transforms.write(matrices);
    this.engine.addBatch({
      mesh: this.engine.addMesh(data),
      material,
      transforms,
      instances: Uint32Array.from(spots, (_, i) => i),
      castsShadow,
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
  /** A mesh that was made around the origin, turned and put somewhere. */
  rawAt(data: MeshData, material: MaterialId, x: number, y: number, z: number, yaw: number): Batch {
    const { vertices: v } = data;
    const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
    for (let i = 0; i < v.length; i += 8) {
      const [px, pz, nx, nz] = [v[i]!, v[i + 2]!, v[i + 3]!, v[i + 5]!];
      v[i] = x + c * px + s * pz;
      v[i + 1]! += y;
      v[i + 2] = z + c * pz - s * px;
      v[i + 3] = c * nx + s * nz;
      v[i + 5] = c * nz - s * nx;
    }
    return this.raw(material, data);
  }
  placeAt(model: Model, x: number, y: number, z: number, yaw: number, crease = 40): void {
    for (const [material, data] of model.each(crease)) this.rawAt(data, material, x, y, z, yaw);
  }
  /** `count` copies that each move by themselves. Returns the first slot; the others follow. */
  mover(model: Model, count = 1, castsShadow = true, crease = 40): number {
    const first = this.slots;
    this.slots += count;
    if (this.slots > MOVING) throw new Error("too many moving things");
    const instances = Uint32Array.from({ length: count }, (_, i) => first + i);
    for (const [material, data] of model.meshes(crease))
      this.engine.addBatch({
        mesh: this.engine.addMesh(data),
        material,
        transforms: this.moving,
        instances,
        castsShadow,
      });
    return first;
  }
  /** The same for a finished mesh. */
  moverRaw(data: MeshData, material: MaterialId, count = 1, castsShadow = true): number {
    const first = this.slots;
    this.slots += count;
    if (this.slots > MOVING) throw new Error("too many moving things");
    this.engine.addBatch({
      mesh: this.engine.addMesh(data),
      material,
      transforms: this.moving,
      instances: Uint32Array.from({ length: count }, (_, i) => first + i),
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
  /** A slot whose own z runs from one point to another: x and y keep the size of the model. */
  span(
    slot: number,
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    size = 1,
  ): void {
    const [dx, dy, dz] = [bx - ax, by - ay, bz - az];
    const flat = Math.hypot(dx, dz);
    this.put(
      slot,
      ax,
      ay,
      az,
      Math.atan2(dx, dz),
      -Math.atan2(dy, flat),
      0,
      size,
      size,
      Math.hypot(flat, dy),
    );
  }
  hide(slot: number): void {
    this.matrices.fill(0, slot * 16, slot * 16 + 16);
  }
  /** Once per frame, after all `put`. */
  flush(): void {
    this.moving.write(this.matrices);
  }
}
