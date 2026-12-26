/** Collects what the room is made of: what stands still as one batch per material, what moves with a matrix of its own. */
import type { Batch, Engine, Material, MaterialId, MeshData, Transforms } from "@vektor/engine";
import { Flat, Mesher } from "@vektor/shell";
import { createMaterials, type Materials } from "./materials";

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
  meshes(crease = 40): [MaterialId, MeshData][] {
    const out: [MaterialId, MeshData][] = [];
    for (const [material, { flat, round }] of this.parts) {
      if (flat.triangles > 0) out.push([material, flat.build()]);
      if (round.triangles > 0) out.push([material, round.build(crease)]);
    }
    return out;
  }
}

/** Most things with a matrix of their own. */
const MOVING = 160;

export class Kit {
  readonly m: Materials;
  readonly still: Transforms;
  readonly moving: Transforms;
  /** Column by column, 16 a slot. Written into every frame. */
  readonly matrices = new Float32Array(MOVING * 16);
  private slots = 0;
  private readonly made = new Map<string, MaterialId>();
  readonly room = new Model();

  constructor(readonly engine: Engine) {
    this.m = createMaterials(engine);
    this.still = engine.createTransforms(1);
    this.still.write(IDENTITY);
    this.moving = engine.createTransforms(MOVING);
  }

  /** The same material for the same values. */
  shared(material: Material): MaterialId {
    const key = JSON.stringify(material);
    let id = this.made.get(key);
    if (id === undefined) this.made.set(key, (id = this.engine.addMaterial(material)));
    return id;
  }
  glow(r: number, g: number, b: number): MaterialId {
    return this.shared({ baseColor: [0, 0, 0], roughness: 1, emissive: [r, g, b] });
  }

  /** What stands still, in the room's own space. */
  place(model: Model, castsShadow = true, crease = 40): Batch[] {
    return model.meshes(crease).map(([material, data]) => this.raw(material, data, castsShadow));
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
  hide(slot: number): void {
    this.matrices.fill(0, slot * 16, slot * 16 + 16);
  }
  /** Once per frame, after all `put`. */
  flush(): void {
    this.moving.write(this.matrices);
  }
}
