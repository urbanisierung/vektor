/** The scene as the GPU reads it: a few shared buffers that grow, and the CPU state behind them. */
import {
  type Batch,
  type BatchDesc,
  type Material,
  type MaterialId,
  MAX_ROOMS,
  type MeshData,
  type MeshId,
  type Transforms,
  VERTEX_FLOATS,
} from "../api";
import { buildMeshlets, CLUSTER_FLOATS } from "./meshlets";
import { createHistory } from "./transforms";

/** What a culled view can require or forbid; cull.wgsl sees one word per batch. */
export const BatchFlag = {
  visible: 1,
  opaque: 2,
  transparent: 4,
  castsShadow: 8,
  /** Its transforms were written once. */
  static: 16,
} as const;
/** The flags end here; above them 1 + the batch's room, or 0 for none. */
const ROOM_SHIFT = 8;

/** A piece is one instance of one cluster: cluster word offset, matrix, material, batch. */
const PIECE_WORDS = 4;
/** Set in a piece's material word, for the vertex shader, which has no room for another buffer. */
export const STATIC_BIT = 0x80000000;
/** Visible lists keep the piece in the low 24 bits. */
const MAX_PIECES = 1 << 24;
const MATRIX_BYTES = 64;
const MATERIAL_BYTES = 64;

/** A large arena grows by this much: doubled, it would soon be more than a buffer may have. */
const MOST_GROWTH = 1 << 22;

/** Append-only allocator over a capacity that doubles, later in steps of `MOST_GROWTH`. */
export function createArena(capacity: number) {
  return {
    used: 0,
    capacity,
    alloc(size: number): number {
      const at = this.used;
      this.used += size;
      while (this.used > this.capacity) this.capacity += Math.min(this.capacity, MOST_GROWTH);
      return at;
    },
  };
}

export function batchFlags(
  visible: boolean,
  opacity: number,
  castsShadow: boolean,
  isStatic: boolean,
  room = -1,
): number {
  return (
    ((room + 1) << ROOM_SHIFT) |
    (visible ? BatchFlag.visible : 0) |
    (opacity < 1 ? BatchFlag.transparent : BatchFlag.opaque) |
    (castsShadow ? BatchFlag.castsShadow : 0) |
    (isStatic ? BatchFlag.static : 0)
  );
}

interface PieceSource {
  clusterAt: number;
  clusterCount: number;
  transformAt: number;
  instances: Uint32Array;
  material: number;
  isStatic: boolean;
}

/** Fills the piece table; returns `out`, or a larger array if it does not fit. */
export function writePieces(
  batches: readonly PieceSource[],
  out: Uint32Array<ArrayBuffer>,
): { data: Uint32Array<ArrayBuffer>; count: number } {
  let count = 0;
  for (const b of batches) count += b.clusterCount * b.instances.length;
  if (count > MAX_PIECES) throw new RangeError("more than 2^24 pieces");
  let data = out;
  if (count * PIECE_WORDS > data.length) {
    let size = Math.max(data.length, PIECE_WORDS);
    while (size < count * PIECE_WORDS) size *= 2;
    data = new Uint32Array(size);
  }
  let o = 0;
  for (let i = 0; i < batches.length; i++) {
    const b = batches[i]!;
    const material = b.isStatic ? b.material | STATIC_BIT : b.material;
    for (const instance of b.instances) {
      for (let c = 0; c < b.clusterCount; c++) {
        data[o++] = b.clusterAt + c * CLUSTER_FLOATS;
        data[o++] = b.transformAt + instance;
        data[o++] = material;
        data[o++] = i;
      }
    }
  }
  return { data, count };
}

/** Grows `out` (min, max) by the box `min`..`max` under the matrix at `m[o]`; all zeros is nothing. */
export function growBox(
  out: Float32Array,
  m: ArrayLike<number>,
  o: number,
  min: ArrayLike<number>,
  max: ArrayLike<number>,
): void {
  if (m[o + 15] === 0) return;
  for (let axis = 0; axis < 3; axis++) {
    let low = m[o + 12 + axis]!;
    let high = low;
    for (let c = 0; c < 3; c++) {
      const a = m[o + c * 4 + axis]! * min[c]!;
      const b = m[o + c * 4 + axis]! * max[c]!;
      low += Math.min(a, b);
      high += Math.max(a, b);
    }
    out[axis] = Math.min(out[axis]!, low);
    out[axis + 3] = Math.max(out[axis + 3]!, high);
  }
}

export type Geometry = ReturnType<typeof createGeometry>;

export function createGeometry(device: GPUDevice) {
  // Bumped whenever a buffer is replaced, so that bind groups are rebuilt.
  let version = 0;
  const create = (label: string, size: number): GPUBuffer =>
    device.createBuffer({
      label,
      size,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST,
    });
  /** `ranges` of the old buffer to keep: source offset, destination offset, bytes. */
  const replace = (old: GPUBuffer, size: number, ranges: [number, number, number][]): GPUBuffer => {
    const made = create(old.label, size);
    const encoder = device.createCommandEncoder();
    for (const [from, to, bytes] of ranges) {
      if (bytes > 0) encoder.copyBufferToBuffer(old, from, made, to, bytes);
    }
    device.queue.submit([encoder.finish()]);
    old.destroy();
    version++;
    return made;
  };

  const words = createArena(1 << 16); // vertices, indices and cluster records
  const matrices = createArena(64);
  const materialSlots = createArena(16);
  let geometry = create("geometry", words.capacity * 4);
  // Current matrices, then last frame's.
  let transforms = create("transforms", matrices.capacity * 2 * MATRIX_BYTES);
  let materials = create("materials", materialSlots.capacity * MATERIAL_BYTES);
  let pieces = create("pieces", 256 * PIECE_WORDS * 4);
  let batchBuffer = create("batch flags", 64 * 4);

  const allocWords = (size: number): number => {
    const { capacity, used } = words;
    const at = words.alloc(size);
    if (words.capacity !== capacity) {
      geometry = replace(geometry, words.capacity * 4, [[0, 0, used * 4]]);
    }
    return at;
  };

  interface Mesh {
    vertexAt: number;
    vertexCount: number;
    /** As uploaded, for skinned copies. */
    records: Uint32Array<ArrayBuffer>;
    clusterAt: number;
    clusterCount: number;
    min: readonly number[];
    max: readonly number[];
  }
  const meshes: Mesh[] = [];
  const opacities: number[] = [];
  const histories: (() => void)[] = [];
  const spans = new WeakMap<
    Transforms,
    { at: number; size: number; isStatic: () => boolean; matrices: Readonly<Float32Array> }
  >();
  interface Drawn extends PieceSource {
    mesh: Mesh;
    matrices: Readonly<Float32Array>;
    handle: Batch;
    opacity: number;
    castsShadow: boolean;
    room: number;
    moved: () => boolean;
  }
  const batches: Drawn[] = [];
  let flags = new Uint32Array(64);
  let flagged = 0; // batches whose flags the GPU has
  let table = new Uint32Array(256 * PIECE_WORDS);
  let pieceCount = 0;
  let stale = false; // the piece table
  let staticVersion = 0; // of the static shadow casters
  let glazed = false; // some batch draws in the transparent slot
  const fixedCaster = BatchFlag.static | BatchFlag.castsShadow;

  return {
    get version(): number {
      return version;
    },
    get geometry(): GPUBuffer {
      return geometry;
    },
    get transforms(): GPUBuffer {
      return transforms;
    },
    get materials(): GPUBuffer {
      return materials;
    },
    get pieces(): GPUBuffer {
      return pieces;
    },
    get batches(): GPUBuffer {
      return batchBuffer;
    },
    /** Whether any visible batch is transparent. */
    get glazed(): boolean {
      return glazed;
    },
    /** Changes whenever the static shadow casters do. */
    get staticVersion(): number {
      return staticVersion;
    },
    get pieceCount(): number {
      return pieceCount;
    },

    addMesh(data: MeshData): MeshId {
      const { indices, clusters, count, min, max } = buildMeshlets(data);
      const vertexAt = allocWords(data.vertices.length);
      const indexAt = allocWords(indices.length);
      const clusterAt = allocWords(count * CLUSTER_FLOATS);
      const records = new Uint32Array(clusters);
      for (let o = 0; o < records.length; o += CLUSTER_FLOATS) {
        records[o + 8]! += indexAt;
        records[o + 10] = vertexAt;
      }
      device.queue.writeBuffer(geometry, vertexAt * 4, data.vertices);
      device.queue.writeBuffer(geometry, indexAt * 4, indices);
      device.queue.writeBuffer(geometry, clusterAt * 4, records);
      const vertexCount = data.vertices.length / VERTEX_FLOATS;
      meshes.push({ vertexAt, vertexCount, records, clusterAt, clusterCount: count, min, max });
      return (meshes.length - 1) as MeshId;
    },

    /** Raw words of `geometry`; returns their offset. */
    allocWords,

    /**
     * A mesh with vertices of its own for a compute pass to write: own cluster records over the
     * indices of `source`, with word 11 pointing at last frame's positions (3 floats per vertex).
     * The pass also writes the records' spheres.
     */
    addSkinnedCopy(source: MeshId) {
      const from = meshes[source];
      if (!from) throw new RangeError("unknown mesh");
      const { vertexCount, clusterCount } = from;
      const vertexAt = allocWords(vertexCount * VERTEX_FLOATS);
      const previousAt = allocWords(vertexCount * 3);
      const clusterAt = allocWords(clusterCount * CLUSTER_FLOATS);
      const records = from.records.slice();
      const floats = new Float32Array(records.buffer);
      for (let o = 0; o < records.length; o += CLUSTER_FLOATS) {
        // No sphere yet, and a cone that never culls.
        floats.fill(0, o, o + 7);
        floats[o + 7] = 1;
        records[o + 10] = vertexAt;
        records[o + 11] = previousAt;
      }
      device.queue.writeBuffer(geometry, clusterAt * 4, records);
      meshes.push({ ...from, vertexAt, records, clusterAt });
      const mesh = (meshes.length - 1) as MeshId;
      const restAt = from.vertexAt;
      return { mesh, restAt, vertexAt, previousAt, vertexCount, clusterAt, clusterCount };
    },

    addMaterial(m: Material): MaterialId {
      const { capacity, used } = materialSlots;
      const at = materialSlots.alloc(1);
      if (materialSlots.capacity !== capacity) {
        materials = replace(materials, materialSlots.capacity * MATERIAL_BYTES, [
          [0, 0, used * MATERIAL_BYTES],
        ]);
      }
      const data = new Float32Array(MATERIAL_BYTES / 4);
      data.set([
        ...m.baseColor,
        m.roughness ?? 0.8,
        ...(m.emissive ?? [0, 0, 0]),
        m.metallic ?? 0,
        m.clearcoat ?? 0,
        m.porosity ?? 0,
        m.tiling ?? 0,
        m.layer ?? -1,
        m.opacity ?? 1,
      ]);
      device.queue.writeBuffer(materials, at * MATERIAL_BYTES, data);
      opacities.push(m.opacity ?? 1);
      return at as MaterialId;
    },

    createTransforms(size: number): Transforms {
      const { capacity, used } = matrices;
      const at = matrices.alloc(size);
      if (matrices.capacity !== capacity) {
        transforms = replace(transforms, matrices.capacity * 2 * MATRIX_BYTES, [
          [0, 0, used * MATRIX_BYTES],
          [capacity * MATRIX_BYTES, matrices.capacity * MATRIX_BYTES, used * MATRIX_BYTES],
        ]);
      }
      const history = createHistory(size * 16);
      const send = (which: 0 | 1, data: Float32Array<ArrayBuffer>): void =>
        device.queue.writeBuffer(transforms, (which * matrices.capacity + at) * MATRIX_BYTES, data);
      histories.push(() => history.flush(send));
      const made: Transforms = {
        get buffer() {
          return transforms;
        },
        write(data) {
          const was = history.isStatic();
          history.write(data);
          if (was && !history.isStatic()) stale = true;
        },
      };
      spans.set(made, {
        at,
        size,
        isStatic: history.isStatic,
        matrices: history.current,
      });
      return made;
    },

    addBatch(desc: BatchDesc): Batch {
      const mesh = meshes[desc.mesh];
      const opacity = opacities[desc.material];
      const span = spans.get(desc.transforms);
      if (!mesh || opacity === undefined) throw new RangeError("unknown mesh or material");
      if (!span) throw new RangeError("transforms from another engine");
      if (desc.instances.some((i) => i >= span.size)) {
        throw new RangeError("instance beyond the transforms");
      }
      if (desc.room !== undefined && !(desc.room >= 0 && desc.room < MAX_ROOMS)) {
        throw new RangeError(`no room ${desc.room}`);
      }
      const handle: Batch = { visible: true };
      batches.push({
        clusterAt: mesh.clusterAt,
        clusterCount: mesh.clusterCount,
        mesh,
        matrices: span.matrices,
        handle,
        transformAt: span.at,
        instances: desc.instances.slice(),
        material: desc.material,
        opacity,
        castsShadow: desc.castsShadow ?? true,
        room: desc.room ?? -1,
        isStatic: span.isStatic(),
        moved: span.isStatic,
      });
      stale = true;
      return handle;
    },

    /** The box around the opaque static shadow casters, min then max. Empty: min above max. */
    staticBounds(out: Float32Array): void {
      out.fill(Infinity, 0, 3);
      out.fill(-Infinity, 3, 6);
      for (const b of batches) {
        if (!b.handle.visible || !b.castsShadow || b.opacity < 1 || !b.moved()) continue;
        for (const i of b.instances) growBox(out, b.matrices, i * 16, b.mesh.min, b.mesh.max);
      }
    },

    /** Once per frame, before culling: uploads whatever changed. */
    update(): void {
      for (const flush of histories) flush();
      if (stale) {
        stale = false;
        staticVersion++;
        for (const batch of batches) batch.isStatic = batch.moved();
        const written = writePieces(batches, table);
        table = written.data;
        pieceCount = written.count;
        if (table.byteLength > pieces.size) pieces = replace(pieces, table.byteLength, []);
        device.queue.writeBuffer(pieces, 0, table, 0, pieceCount * PIECE_WORDS);
      }
      let changed = batches.length !== flagged;
      if (batches.length > flags.length) {
        const grown = new Uint32Array(Math.max(flags.length * 2, batches.length));
        grown.set(flags);
        flags = grown;
        batchBuffer = replace(batchBuffer, flags.byteLength, []);
        changed = true;
      }
      glazed = false;
      for (let i = 0; i < batches.length; i++) {
        const b = batches[i]!;
        if (b.handle.visible && b.opacity < 1) glazed = true;
        const now = batchFlags(b.handle.visible, b.opacity, b.castsShadow, b.moved(), b.room);
        const was = flags[i]!;
        if (was === now) continue;
        if ((was & fixedCaster) === fixedCaster || (now & fixedCaster) === fixedCaster) {
          staticVersion++;
        }
        flags[i] = now;
        changed = true;
      }
      if (changed) {
        flagged = batches.length;
        device.queue.writeBuffer(batchBuffer, 0, flags, 0, flagged);
      }
    },

    destroy(): void {
      for (const buffer of [geometry, transforms, materials, pieces, batchBuffer]) buffer.destroy();
    },
  };
}
