/**
 * Many small things made of few meshes. A `Part` is a mesh with a material; each `Piece` is one copy of it
 * somewhere in the building. Pieces lie in chunks by room, so that rooms out of sight cost nothing, and a
 * chunk goes to the GPU only when one of its pieces has moved.
 */
import type { Engine, Material, MaterialId, MeshData, Transforms, Batch } from "@vektor/engine";
import type { V3 } from "@vektor/shell";

/** A place to stand, turned about the vertical. What stands there looks along its own +Z. */
export class Pose {
  readonly cos: number;
  readonly sin: number;
  constructor(
    readonly x: number,
    readonly y: number,
    readonly z: number,
    readonly yaw = 0,
  ) {
    this.cos = Math.cos(yaw);
    this.sin = Math.sin(yaw);
  }
  /** From here to the world. */
  point(x: number, y: number, z: number): V3 {
    return [this.x + this.cos * x + this.sin * z, this.y + y, this.z + this.cos * z - this.sin * x];
  }
  /** Another pose, given as seen from this one. */
  pose(x: number, y: number, z: number, yaw = 0): Pose {
    return new Pose(...this.point(x, y, z), this.yaw + yaw);
  }
}

export interface PartOptions {
  /** Default true. Off for small things: they are many. */
  castsShadow?: boolean;
}

/** One copy. Hidden until the first `set`. */
export class Piece {
  /** For the owner: hidden pieces keep their place. */
  constructor(
    private readonly part: Part,
    private readonly chunk: Chunk,
    private readonly slot: number,
  ) {}

  /** Size, then turned by `rx` about x, `rz` about z, `ry` about y, then moved, all as seen from `at`. */
  set(
    at: Pose,
    x: number,
    y: number,
    z: number,
    sx = 1,
    sy = sx,
    sz = sx,
    ry = 0,
    rx = 0,
    rz = 0,
  ): void {
    const { data } = this.chunk;
    const m = this.slot * 16;
    const yaw = ry !== 0;
    const cy = yaw ? Math.cos(at.yaw + ry) : at.cos;
    const ys = yaw ? Math.sin(at.yaw + ry) : at.sin;
    const cx = rx === 0 ? 1 : Math.cos(rx);
    const xs = rx === 0 ? 0 : Math.sin(rx);
    const cz = rz === 0 ? 1 : Math.cos(rz);
    const zs = rz === 0 ? 0 : Math.sin(rz);
    // Ry * Rz * Rx, column by column.
    data[m] = cy * cz * sx;
    data[m + 1] = zs * sx;
    data[m + 2] = -ys * cz * sx;
    data[m + 4] = (ys * xs - cy * zs * cx) * sy;
    data[m + 5] = cz * cx * sy;
    data[m + 6] = (cy * xs + ys * zs * cx) * sy;
    data[m + 8] = (ys * cx + cy * zs * xs) * sz;
    data[m + 9] = -cz * xs * sz;
    data[m + 10] = (cy * cx - ys * zs * xs) * sz;
    data[m + 12] = at.x + at.cos * x + at.sin * z;
    data[m + 13] = at.y + y;
    data[m + 14] = at.z + at.cos * z - at.sin * x;
    data[m + 15] = 1;
    this.chunk.dirty = true;
  }

  /** From one point to another: for a mesh of length 1 along +Y that starts at its origin. */
  span(ax: number, ay: number, az: number, bx: number, by: number, bz: number, thick = 1): void {
    const { data } = this.chunk;
    const m = this.slot * 16;
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const length = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (length < 1e-6) return this.hide();
    const [ux, uy, uz] = [dx / length, dy / length, dz / length];
    // Any direction across it.
    const flat = Math.sqrt(ux * ux + uz * uz);
    const [px, pz] = flat > 1e-4 ? [uz / flat, -ux / flat] : [1, 0];
    data[m] = px * thick;
    data[m + 1] = 0;
    data[m + 2] = pz * thick;
    data[m + 4] = dx;
    data[m + 5] = dy;
    data[m + 6] = dz;
    data[m + 8] = -uy * pz * thick;
    data[m + 9] = (ux * pz - uz * px) * thick;
    data[m + 10] = uy * px * thick;
    data[m + 12] = ax;
    data[m + 13] = ay;
    data[m + 14] = az;
    data[m + 15] = 1;
    // Right-handed, or its faces look inwards.
    const det =
      data[m]! * (data[m + 5]! * data[m + 10]! - data[m + 6]! * data[m + 9]!) +
      data[m + 2]! * (data[m + 4]! * data[m + 9]! - data[m + 5]! * data[m + 8]!);
    if (det < 0) for (let i = 8; i < 11; i++) data[m + i] = -data[m + i]!;
    this.chunk.dirty = true;
  }

  hide(): void {
    const { data } = this.chunk;
    const m = this.slot * 16;
    if (data[m + 15] === 0) return;
    data.fill(0, m, m + 16);
    this.chunk.dirty = true;
  }

  /** Gives the place back. Do not use the piece again. */
  remove(): void {
    this.hide();
    this.chunk.free.push(this.slot);
    this.part.used--;
  }
}

interface Chunk {
  readonly data: Float32Array<ArrayBuffer>;
  readonly transforms: Transforms;
  readonly free: number[];
  readonly batch: Batch;
  dirty: boolean;
}

export class Part {
  used = 0;
  private readonly chunks = new Map<number, Chunk[]>();
  constructor(
    private readonly stage: Stage,
    private readonly mesh: MeshData,
    private readonly material: MaterialId,
    private readonly options: PartOptions,
  ) {}

  /** `room` as in `BatchDesc.room`. */
  add(room: number): Piece {
    let chunks = this.chunks.get(room);
    if (!chunks) this.chunks.set(room, (chunks = []));
    let chunk = chunks.find((c) => c.free.length > 0);
    if (!chunk) chunks.push((chunk = this.grow(room, 8 << Math.min(5, 2 * chunks.length))));
    this.used++;
    return new Piece(this, chunk, chunk.free.pop()!);
  }

  private grow(room: number, size: number): Chunk {
    const { engine } = this.stage;
    const transforms = engine.createTransforms(size);
    const chunk: Chunk = {
      data: new Float32Array(size * 16),
      transforms,
      free: Array.from({ length: size }, (_, i) => size - 1 - i),
      batch: engine.addBatch({
        mesh: this.stage.meshOf(this.mesh),
        material: this.material,
        transforms,
        instances: Uint32Array.from({ length: size }, (_, i) => i),
        castsShadow: this.options.castsShadow ?? true,
        ...(room >= 0 && { room }),
      }),
      dirty: true,
    };
    this.stage.chunks.push(chunk);
    return chunk;
  }
}

export class Stage {
  readonly chunks: Chunk[] = [];
  private readonly meshes = new Map<MeshData, ReturnType<Engine["addMesh"]>>();
  private readonly materials = new Map<Material, MaterialId>();
  private readonly parts = new Map<MeshData, Map<Material, Part>>();
  constructor(
    readonly engine: Pick<Engine, "addMesh" | "addMaterial" | "addBatch" | "createTransforms">,
  ) {}

  meshOf(mesh: MeshData): ReturnType<Engine["addMesh"]> {
    let id = this.meshes.get(mesh);
    if (id === undefined) this.meshes.set(mesh, (id = this.engine.addMesh(mesh)));
    return id;
  }

  /** The same part for the same mesh and material. Nothing reaches the GPU before its first piece. */
  part(mesh: MeshData, look: Material, options: PartOptions = {}): Part {
    let of = this.parts.get(mesh);
    if (!of) this.parts.set(mesh, (of = new Map()));
    let part = of.get(look);
    if (!part) {
      let material = this.materials.get(look);
      if (material === undefined)
        this.materials.set(look, (material = this.engine.addMaterial(look)));
      of.set(look, (part = new Part(this, mesh, material, options)));
    }
    return part;
  }

  /** Once per frame, after everything has moved. */
  flush(): void {
    for (const chunk of this.chunks) {
      if (!chunk.dirty) continue;
      chunk.dirty = false;
      chunk.transforms.write(chunk.data);
    }
  }
}

/** Mesh, material and options of one part of a thing, and where it sits. */
export type Fitting = readonly [mesh: MeshData, look: Material, options?: PartOptions];

/** A few pieces that come and go together. */
export class Group {
  private readonly pieces: Piece[] = [];
  constructor(
    private readonly stage: Stage,
    readonly room: number,
  ) {}
  add([mesh, look, options]: Fitting): Piece {
    const piece = this.stage.part(mesh, look, options).add(this.room);
    this.pieces.push(piece);
    return piece;
  }
  /** Adds and places it for good. */
  put(fitting: Fitting, ...where: Parameters<Piece["set"]>): Piece {
    const piece = this.add(fitting);
    piece.set(...where);
    return piece;
  }
  /** For what else has to go with it. */
  own(piece: Piece): void {
    this.pieces.push(piece);
  }
  remove(): void {
    for (const piece of this.pieces) piece.remove();
    this.pieces.length = 0;
  }
}
