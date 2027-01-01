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
import { PACKED_BIT, packIndices, packVertices } from "./packmesh";
import { createHistory } from "./transforms";

/** What a culled view can require or forbid; cull.wgsl sees one word per batch. */
export const BatchFlag = {
  visible: 1,
  opaque: 2,
  transparent: 4,
  castsShadow: 8,
  /** Its transforms were written once. */
  static: 16,
  /** Shaded by figures.ts, not with the rest. */
  figure: 32,
} as const;
/** The flags end here; above them 1 + the batch's room, or 0 for none. */
const ROOM_SHIFT = 8;

/** A piece is one instance of one cluster: cluster word offset, matrix, material word, batch. */
const PIECE_WORDS = 4;
/**
 * A piece's material word: the material in bits 0 to 15, then its fade, then flags for the shaders,
 * which have no room for another buffer (cull.wgsl and vertex.wgsl).
 */
const MAX_MATERIALS = 1 << 16;
export const FADE_SHIFT = 16;
/** The fade is that of the level coming in. */
export const FADE_IN_BIT = 1 << 24;
/** Made by the scatter pass: dropped from the main view when too small to see. */
export const SCATTERED_BIT = 1 << 27;
/** Cut out of its texture: needs discard, and both sides. */
export const CUT_BIT = 1 << 28;
/** Sways: bit 29 is kept for impostors. */
export const MOVES_BIT = 1 << 30;
export const STATIC_BIT = 0x80000000;
/** Words of the geometry buffer kept for what a frame tells the shaders: see `writeFrame`. */
export const HEADER_WORDS = 32;
/** Words per batch in the table that header word 7 points at: near, far, sway, flutter. */
const BATCH_WORDS = 4;
/** How far a leaf trembles in a strong wind, metres. */
const FLUTTER = 0.02;
/** What the scatter pass reads per instance: batch, matrix, cluster records, their number, material word. */
const SCATTER_WORDS = 5;
export const SCATTER_CAPACITY = 1 << 16;
/** Two levels cross over from their limit to this much beyond it (cull.wgsl). */
const BAND = 0.08;
/** Visible lists keep the piece in the low 24 bits. */
const MAX_PIECES = 1 << 24;
const MATRIX_BYTES = 64;
const MATERIAL_BYTES = 64;

/** A large arena grows by this much: doubled, it would soon be more than a buffer may have. */
const MOST_GROWTH = 1 << 21;
/** Free words of a buffer that is made at its right size: the batch table grows, people come and go. */
const FIRST_SLACK = 1 << 16;

/** Phones: matrices are counted closely, half a megabyte at a time. */
const FEW_MATRICES = 1 << 12;
/** And what comes after the first fit, two megabytes at a time. */
const FEW_WORDS = 1 << 19;

/** Append-only allocator over a capacity that doubles, later in steps of `most`. */
export function createArena(capacity: number, most = MOST_GROWTH) {
  return {
    used: 0,
    capacity,
    alloc(size: number): number {
      const at = this.used;
      this.used += size;
      while (this.used > this.capacity) this.capacity += Math.min(this.capacity, most);
      return at;
    },
    /** Gives back what is not used but `slack`. */
    fit(slack: number): void {
      this.capacity = this.used + slack;
    },
  };
}

/** The pool of skinned vertices takes this much of the arena at a time, in words. */
const SKIN_CHUNK = 1 << 19;

/** Ranges that are given back and handed out again; `grow` adds new ones at least `chunk` at a time. */
export function createPool(grow: (size: number) => number, chunk: number) {
  /** Free ranges, start and size, by start; neighbours are joined. */
  const spare: [number, number][] = [];
  const free = (at: number, size: number): void => {
    let i = 0;
    while (i < spare.length && spare[i]![0] < at) i++;
    const before = spare[i - 1];
    if (before && before[0] + before[1] === at) {
      before[1] += size;
      i--;
    } else spare.splice(i, 0, [at, size]);
    const range = spare[i]!;
    const after = spare[i + 1];
    if (after && range[0] + range[1] === after[0]) {
      range[1] += after[1];
      spare.splice(i + 1, 1);
    }
  };
  const take = (size: number): number => {
    for (let i = 0; i < spare.length; i++) {
      const range = spare[i]!;
      if (range[1] < size) continue;
      const at = range[0];
      range[0] += size;
      range[1] -= size;
      if (range[1] === 0) spare.splice(i, 1);
      return at;
    }
    return -1;
  };
  return {
    free,
    alloc(size: number): number {
      const at = take(size);
      if (at >= 0) return at;
      const more = Math.max(size, chunk);
      free(grow(more), more);
      return take(size);
    },
  };
}

/** Words that `createParcel` puts together at most. */
export const PARCEL = 1 << 16;
/**
 * A write to a buffer costs the same whether it carries ten words or ten thousand, and meshes come in many small ones
 * that mostly follow one another. Puts those together; what was added goes to `write` by the next `send`, in order.
 */
export function createParcel(write: (at: number, data: Words, size?: number) => void): {
  add(at: number, data: Words): void;
  send(): void;
} {
  let words: Uint32Array<ArrayBuffer> | undefined;
  let start = 0;
  let size = 0;
  const send = (): void => {
    if (size > 0) write(start, words!, size);
    size = 0;
  };
  return {
    send,
    add(at, data) {
      const count = data.byteLength / 4;
      if (count === 0) return;
      if (at !== start + size || size + count > PARCEL) send();
      if (count > PARCEL / 2) {
        send();
        write(at, data);
        return;
      }
      if (size === 0) start = at;
      words ??= new Uint32Array(PARCEL);
      words.set(new Uint32Array(data.buffer, data.byteOffset, count), size);
      size += count;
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
  /** The material word without the static bit. */
  material: number;
  isStatic: boolean;
  /** With a limit the batch is scattered: its pieces are made on the GPU, by distance. */
  near?: number;
  far?: number;
}

const scattered = (b: PieceSource): boolean => !!(b.near || b.far);

/** Fills the piece table; returns `out`, or a larger array if it does not fit. */
export function writePieces(
  batches: readonly PieceSource[],
  out: Uint32Array<ArrayBuffer>,
): { data: Uint32Array<ArrayBuffer>; count: number } {
  let count = 0;
  for (const b of batches) if (!scattered(b)) count += b.clusterCount * b.instances.length;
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
    if (scattered(b)) continue;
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

/**
 * Fills the scatter pass's table of instances; returns `out`, or a larger array. `pieces` is the most
 * pieces the pass can append.
 */
export function writeScatter(
  batches: readonly PieceSource[],
  out: Uint32Array<ArrayBuffer>,
): { data: Uint32Array<ArrayBuffer>; count: number; pieces: number } {
  let count = 0;
  let pieces = 0;
  for (const b of batches) {
    if (!scattered(b)) continue;
    count += b.instances.length;
    pieces += b.clusterCount * b.instances.length;
  }
  let data = out;
  if (count * SCATTER_WORDS > data.length) {
    let size = Math.max(data.length, SCATTER_WORDS);
    while (size < count * SCATTER_WORDS) size *= 2;
    data = new Uint32Array(size);
  }
  let o = 0;
  for (let i = 0; i < batches.length; i++) {
    const b = batches[i]!;
    if (!scattered(b)) continue;
    const word = b.material | SCATTERED_BIT | (b.isStatic ? STATIC_BIT : 0);
    for (const instance of b.instances) {
      data[o++] = i;
      data[o++] = b.transformAt + instance;
      data[o++] = b.clusterAt;
      data[o++] = b.clusterCount;
      data[o++] = word;
    }
  }
  return { data, count, pieces: Math.min(pieces, SCATTER_CAPACITY) };
}

/** How far into the band above `limit`, in 256ths. */
const into = (distance: number, limit: number): number =>
  Math.floor(Math.min(1, Math.max(0, (distance - limit) / (BAND * limit))) * 256);

/**
 * The fade bits of a level `near`..`far` (0: no limit) at a distance, or null if it is not there.
 * Mirrors cs_scatter in cull.wgsl.
 */
export function levelFade(distance: number, near: number, far: number): number | null {
  let word = 0;
  if (near > 0) {
    const q = into(distance, near);
    if (q === 0) return null;
    if (q < 256) word = FADE_IN_BIT | (q << FADE_SHIFT);
  }
  if (far > 0) {
    const q = into(distance, far);
    if (q >= 256) return null;
    if (q > 0 && word === 0) word = q << FADE_SHIFT;
  }
  return word;
}

/** Whether a pixel with this noise (0..1) is drawn. Mirrors cut_kept in vertex.wgsl. */
export function ditherKeeps(noise: number, word: number): boolean {
  const fade = (word >>> FADE_SHIFT) & 0xff;
  return fade === 0 || noise < fade / 256 === ((word & FADE_IN_BIT) !== 0);
}

function emptyBox(out: Float32Array): void {
  out.fill(Infinity, 0, 3);
  out.fill(-Infinity, 3, 6);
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

type Words = Float32Array<ArrayBuffer> | Uint32Array<ArrayBuffer> | Uint8Array<ArrayBuffer>;
export interface SkinnedCopy {
  readonly mesh: MeshId;
  readonly restAt: number;
  readonly vertexCount: number;
  readonly clusterAt: number;
  readonly clusterCount: number;
  held: boolean;
  vertexAt: number;
  previousAt: number;
  hold(): void;
  release(): void;
}
export type Geometry = ReturnType<typeof createGeometry>;

/** `packed`: meshes take half the room, on a shader made with `commonFor(true)`. */
export function createGeometry(device: GPUDevice, packed = false) {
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
    const kept = ranges.filter(([, , bytes]) => bytes > 0);
    if (kept.length > 0) {
      const encoder = device.createCommandEncoder();
      for (const [from, to, bytes] of kept) encoder.copyBufferToBuffer(old, from, made, to, bytes);
      device.queue.submit([encoder.finish()]);
    }
    old.destroy();
    version++;
    return made;
  };

  const words = createArena(1 << 16, packed ? FEW_WORDS : undefined); // vertices, indices and cluster records
  const matrices = createArena(64, packed ? FEW_MATRICES : undefined);
  const materialSlots = createArena(16);
  words.alloc(HEADER_WORDS);
  // Meshes come one by one while a game loads. Until something asks for the buffer they wait here, and it is made
  // at its right size at once: growing holds two of them for a moment.
  let waiting: { at: number; data: Words }[] | null = [];
  let geometry: GPUBuffer | undefined;
  const parcel = createParcel((at, data, size) =>
    device.queue.writeBuffer(geometry!, at * 4, data, 0, size),
  );
  const writeWords = (at: number, data: Words): void => {
    if (waiting) waiting.push({ at, data });
    else parcel.add(at, data);
  };
  const buffer = (): GPUBuffer => {
    if (waiting) {
      words.fit(FIRST_SLACK);
      geometry = create("geometry", words.capacity * 4);
      for (const { at, data } of waiting) parcel.add(at, data);
      parcel.send();
      waiting = null;
      // Phones have no room for a second copy of everything.
      if (packed) sources.length = 0;
    }
    return geometry!;
  };
  // Current matrices, then last frame's.
  let transforms = create("transforms", matrices.capacity * 2 * MATRIX_BYTES);
  let materials = create("materials", materialSlots.capacity * MATERIAL_BYTES);
  let pieces = create("pieces", 256 * PIECE_WORDS * 4);
  let batchBuffer = create("batch flags", 64 * 4);
  let instances = create("scattered instances", 64 * SCATTER_WORDS * 4);
  const header = new Float32Array(HEADER_WORDS);
  const headerWords = new Uint32Array(header.buffer);
  let tableAt = 0; // of the batch table, in words
  let tableRoom = 0; // batches it holds

  const allocWords = (size: number): number => {
    const { capacity, used } = words;
    const at = words.alloc(size);
    if (!waiting && words.capacity !== capacity) {
      geometry = replace(geometry!, words.capacity * 4, [[0, 0, used * 4]]);
    }
    return at;
  };

  /** As `allocWords`, but first out of what removed meshes gave back. */
  const meshWords = createPool(allocWords, 0);
  const skinned = createPool(meshWords.alloc, SKIN_CHUNK);

  interface Mesh {
    vertexAt: number;
    vertexCount: number;
    /** As uploaded, for skinned copies. */
    records: Uint32Array<ArrayBuffer>;
    clusterAt: number;
    clusterCount: number;
    /** Its words: start and number. */
    ranges: readonly (readonly [number, number])[];
    min: readonly number[];
    max: readonly number[];
  }
  /** What a batch takes from its material. */
  interface Kind {
    opacity: number;
    sway: number;
    flutter: number;
    /** The material word: flags that hold for opaque materials only. */
    word: number;
    /** `BatchFlag.figure` or 0. */
    figure: number;
  }
  const meshes: (Mesh | undefined)[] = [];
  const sources: MeshData[] = []; // by mesh, for impostors
  const materialDescs: Material[] = [];
  const kinds: Kind[] = [];
  const histories: (() => void)[] = [];
  const spans = new WeakMap<
    Transforms,
    {
      at: number;
      size: number;
      isStatic: () => boolean;
      writes: () => number;
      matrices: Readonly<Float32Array>;
    }
  >();
  interface Drawn extends PieceSource {
    mesh: Mesh;
    matrices: Readonly<Float32Array>;
    handle: Batch;
    opacity: number;
    castsShadow: boolean;
    room: number;
    near: number;
    far: number;
    kind: Kind;
    moved: () => boolean;
    writes: () => number;
    /** Around its instances, as they were after so many writes. */
    box: Float32Array;
    boxed: number;
  }
  const batches: Drawn[] = [];
  let flags = new Uint32Array(64);
  let flagged = 0; // batches whose flags the GPU has
  let table = new Uint32Array(256 * PIECE_WORDS);
  let pieceCount = 0;
  let scatterCount = 0;
  let scatterPieces = 0;
  let scatter = new Uint32Array(64 * SCATTER_WORDS);
  let plants = false; // some batch is scattered, sways or is cut out
  let cuts = false; // some visible batch needs the cut lists
  let stale = false; // the piece table
  let staticVersion = 0; // of the static shadow casters
  let glazed = false; // some batch draws in the transparent slot
  const fixedCaster = BatchFlag.static | BatchFlag.castsShadow;

  function writeTable(): void {
    if (batches.length > tableRoom) {
      tableRoom = Math.max(tableRoom, 32);
      while (tableRoom < batches.length) tableRoom *= 2;
      tableAt = allocWords(tableRoom * BATCH_WORDS);
    }
    const values = new Float32Array(batches.length * BATCH_WORDS);
    batches.forEach((b, i) => {
      values.set([b.near, b.far, b.kind.sway, b.kind.flutter], i * BATCH_WORDS);
    });
    writeWords(tableAt, values);
  }

  return {
    get version(): number {
      return version;
    },
    get geometry(): GPUBuffer {
      return buffer();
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
    /** Of the batches without levels of detail: they come first in `pieces`. */
    get pieceCount(): number {
      return pieceCount;
    },
    /** The most pieces there can be in a frame, the scattered ones included. */
    get pieceBound(): number {
      return pieceCount + scatterPieces;
    },
    /** Instances the scatter pass looks at. */
    get scatterCount(): number {
      return scatterCount;
    },
    get instances(): GPUBuffer {
      return instances;
    },
    /** Whether the shaders read what `writeFrame` writes. */
    get plants(): boolean {
      return plants;
    },
    /** Whether the cut lists can hold anything: a visible batch is cut out or scattered. */
    get cuts(): boolean {
      return cuts;
    },

    /**
     * Once per frame, before culling, if `plants`. Words 0 to 2 the main camera, 3 the time, 4 last
     * frame's, 5 and 6 the wind, 7 the batch table, 8 pixels per radian of the main view.
     */
    writeFrame(
      eye: ArrayLike<number>,
      time: number,
      last: number,
      wind: ArrayLike<number>,
      pixels: number,
    ): void {
      for (let i = 0; i < 3; i++) header[i] = eye[i]!;
      header[3] = time;
      header[4] = last;
      header[5] = wind[0]!;
      header[6] = wind[1]!;
      headerWords[7] = tableAt;
      header[8] = pixels;
      device.queue.writeBuffer(buffer(), 0, header, 0, 9);
    },

    /** `whole`: never packed, for a compute pass to read. */
    addMesh(data: MeshData, whole = false): MeshId {
      const { indices, clusters, count, min, max } = buildMeshlets(data);
      const vertexCount = data.vertices.length / VERTEX_FLOATS;
      const small = packed && !whole ? packVertices(data.vertices) : null;
      const few = packed ? packIndices(indices, vertexCount) : null;
      const ranges: [number, number][] = [];
      const take = (size: number): number => {
        const at = meshWords.alloc(size);
        ranges.push([at, size]);
        return at;
      };
      const vertexAt = take((small ?? data.vertices).length);
      const indexAt = take((few ?? indices).length);
      const clusterAt = take(count * CLUSTER_FLOATS);
      const records = new Uint32Array(clusters);
      for (let o = 0; o < records.length; o += CLUSTER_FLOATS) {
        records[o + 8] = few
          ? (indexAt + records[o + 8]! / 2) | PACKED_BIT
          : indexAt + records[o + 8]!;
        records[o + 10] = small ? vertexAt | PACKED_BIT : vertexAt;
      }
      writeWords(vertexAt, small ?? data.vertices);
      writeWords(indexAt, few ?? indices);
      writeWords(clusterAt, records);
      meshes.push({
        vertexAt,
        vertexCount,
        records,
        clusterAt,
        clusterCount: count,
        ranges,
        min,
        max,
      });
      // As above: on phones nobody asks once the buffer is there.
      if (waiting || !packed) sources[meshes.length - 1] = data;
      return (meshes.length - 1) as MeshId;
    },

    /** For `Feature.warm`, before the first `update`: whether anything is cut out or scattered, and whether there is glass. */
    survey(): { cut: boolean; glass: boolean } {
      let cut = false;
      let glass = false;
      for (const b of batches) {
        if (b.opacity < 1) glass = true;
        else cut ||= scattered(b) || (b.kind.word & CUT_BIT) !== 0;
      }
      return { cut, glass };
    },

    /** Raw words of `geometry`; returns their offset. */
    allocWords,
    /** As `allocWords`, for words that `freeMesh` gives back. */
    allocMesh: meshWords.alloc,
    freeMesh: meshWords.free,
    /** Fills them. `data` must not change before the first frame. */
    writeWords,

    /**
     * A mesh for a compute pass to write: own cluster records over the indices of `source`. It has
     * vertices of its own only from `hold` to `release`: then word 10 of its records points at them,
     * and word 11 at last frame's positions (3 floats per vertex). The pass also writes the records'
     * spheres. Draw it only while held.
     */
    addSkinnedCopy(source: MeshId): SkinnedCopy {
      const from = meshes[source];
      if (!from) throw new RangeError("unknown mesh");
      const { vertexCount, clusterCount } = from;
      const size = vertexCount * (VERTEX_FLOATS + 3);
      const clusterAt = meshWords.alloc(clusterCount * CLUSTER_FLOATS);
      const records = from.records.slice();
      const floats = new Float32Array(records.buffer);
      for (let o = 0; o < records.length; o += CLUSTER_FLOATS) {
        // No sphere yet, and a cone that never culls.
        floats.fill(0, o, o + 7);
        floats[o + 7] = 1;
      }
      meshes.push({ ...from, records, clusterAt });
      const copy = {
        mesh: (meshes.length - 1) as MeshId,
        restAt: from.vertexAt,
        vertexCount,
        clusterAt,
        clusterCount,
        held: false,
        vertexAt: 0,
        previousAt: 0,
        hold(): void {
          if (copy.held) return;
          copy.held = true;
          copy.vertexAt = skinned.alloc(size);
          copy.previousAt = copy.vertexAt + vertexCount * VERTEX_FLOATS;
          for (let o = 0; o < records.length; o += CLUSTER_FLOATS) {
            records[o + 10] = copy.vertexAt;
            records[o + 11] = copy.previousAt;
          }
          writeWords(clusterAt, records);
        },
        release(): void {
          if (!copy.held) return;
          copy.held = false;
          skinned.free(copy.vertexAt, size);
        },
      };
      return copy;
    },

    /** Its batches are gone already; the source stays. */
    removeSkinnedCopy(copy: SkinnedCopy): void {
      copy.release();
      meshWords.free(copy.clusterAt, copy.clusterCount * CLUSTER_FLOATS);
      meshes[copy.mesh] = undefined;
    },

    addMaterial(m: Material): MaterialId {
      const { capacity, used } = materialSlots;
      if (materialSlots.used === MAX_MATERIALS) throw new RangeError("more than 2^16 materials");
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
        // From 2 on: `metalMap`.
        (m.metallic ?? 0) + (m.metalMap ? 2 : 0),
        m.clearcoat ?? 0,
        m.porosity ?? 0,
        // Figures have no texture: here it is who they are.
        // Below 0: `glow`, -1 for layer 0.
        m.figure ?? (m.glow !== undefined && m.glow >= 0 ? -1 - m.glow : (m.tiling ?? 0)),
        // -2: `lines`.
        m.lines ? -2 : (m.layer ?? -1),
        // Above 1: 2 `lit`, 3 `atNight`, 3.5 both, from 4 on `windows`.
        m.windows
          ? 4 + m.windows[0] + m.windows[1] * 64
          : m.atNight
            ? m.lit
              ? 3.5
              : 3
            : m.lit
              ? 2
              : (m.opacity ?? 1),
        // Below 0: `snow`.
        m.picture ? (m.relief ?? 0) + 16 * (m.gilding ?? 0) : m.snow ? -m.snow : (m.sway ?? 0),
        m.translucency ?? 0,
        m.cutout ?? 0,
      ]);
      device.queue.writeBuffer(materials, at * MATERIAL_BYTES, data);
      const opacity = m.opacity ?? 1;
      const sway = m.sway ?? 0;
      // Glass is drawn by passes that know none of this.
      const solid = opacity >= 1;
      materialDescs.push(m);
      kinds.push({
        opacity,
        sway: solid ? sway : 0,
        flutter: solid && sway > 0 && (m.translucency ?? 0) > 0 ? FLUTTER : 0,
        word:
          at | (solid && (m.cutout ?? 0) > 0 ? CUT_BIT : 0) | (solid && sway > 0 ? MOVES_BIT : 0),
        figure: m.figure === undefined ? 0 : BatchFlag.figure,
      });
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
        writes: history.writes,
        matrices: history.current,
      });
      return made;
    },

    /** What `addMesh` was given. */
    meshOf(mesh: MeshId): MeshData {
      const data = sources[mesh];
      if (!data)
        throw new RangeError(
          mesh < meshes.length
            ? "tier phone forgets meshes after the first frame: add impostors before it"
            : "unknown mesh",
        );
      return data;
    },

    materialOf(material: MaterialId): Material {
      const desc = materialDescs[material];
      if (!desc) throw new RangeError("unknown material");
      return desc;
    },

    /** Where the matrices of `transforms` lie, and what was last written. */
    span(of: Transforms) {
      const span = spans.get(of);
      if (!span) throw new RangeError("transforms from another engine");
      return span;
    },

    addBatch(desc: BatchDesc): Batch {
      const mesh = meshes[desc.mesh];
      const kind = kinds[desc.material];
      const span = spans.get(desc.transforms);
      if (!mesh || !kind) throw new RangeError("unknown mesh or material");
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
        material: kind.word,
        opacity: kind.opacity,
        kind,
        near: desc.near ?? 0,
        far: Number.isFinite(desc.far) ? desc.far! : 0,
        castsShadow: desc.castsShadow ?? true,
        room: desc.room ?? -1,
        isStatic: span.isStatic(),
        moved: span.isStatic,
        writes: span.writes,
        box: new Float32Array(6),
        boxed: -1,
      });
      const added = batches[batches.length - 1]!;
      plants ||= scattered(added) || (kind.word & (CUT_BIT | MOVES_BIT)) !== 0;
      stale = true;
      return handle;
    },

    removeBatch(batch: Batch): void {
      const at = batches.findIndex((b) => b.handle === batch);
      if (at < 0) throw new RangeError("not a batch, or one with a picture");
      batches.splice(at, 1);
      stale = true;
    },

    reserveMeshes(bytes: number): void {
      const size = Math.ceil(bytes / 4);
      if (size > 0) meshWords.free(allocWords(size), size);
    },

    removeMesh(mesh: MeshId): void {
      const gone = meshes[mesh];
      if (!gone) throw new RangeError("unknown mesh");
      if (batches.some((b) => b.mesh === gone))
        throw new RangeError("a batch still shows this mesh");
      for (const [at, size] of gone.ranges) if (size > 0) meshWords.free(at, size);
      meshes[mesh] = undefined;
      delete sources[mesh];
    },

    /** The box around the opaque static shadow casters, min then max. Empty: min above max. */
    staticBounds(out: Float32Array): void {
      emptyBox(out);
      for (const b of batches) {
        if (!b.handle.visible || !b.castsShadow || b.opacity < 1 || !b.moved()) continue;
        // Kept: a world of a hundred thousand instances is not looked through for each new one.
        if (b.boxed !== b.writes()) {
          b.boxed = b.writes();
          emptyBox(b.box);
          for (const i of b.instances) growBox(b.box, b.matrices, i * 16, b.mesh.min, b.mesh.max);
        }
        for (let c = 0; c < 3; c++) {
          out[c] = Math.min(out[c]!, b.box[c]!);
          out[c + 3] = Math.max(out[c + 3]!, b.box[c + 3]!);
        }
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
        const instanced = writeScatter(batches, scatter);
        scatter = instanced.data;
        scatterCount = instanced.count;
        scatterPieces = instanced.pieces;
        if (pieceCount + scatterPieces > MAX_PIECES) throw new RangeError("more than 2^24 pieces");
        // Room behind the fixed pieces for the scattered ones.
        const bytes = (pieceCount + scatterPieces) * PIECE_WORDS * 4;
        if (bytes > pieces.size) {
          let size = pieces.size;
          while (size < bytes) size *= 2;
          pieces = replace(pieces, size, []);
        }
        device.queue.writeBuffer(pieces, 0, table, 0, pieceCount * PIECE_WORDS);
        if (scatter.byteLength > instances.size) {
          instances = replace(instances, scatter.byteLength, []);
        }
        if (scatterCount > 0) {
          device.queue.writeBuffer(instances, 0, scatter, 0, scatterCount * SCATTER_WORDS);
        }
        if (plants) writeTable();
      }
      parcel.send();
      let changed = batches.length !== flagged;
      if (batches.length > flags.length) {
        const grown = new Uint32Array(Math.max(flags.length * 2, batches.length));
        grown.set(flags);
        flags = grown;
        batchBuffer = replace(batchBuffer, flags.byteLength, []);
        changed = true;
      }
      glazed = false;
      cuts = false;
      for (let i = 0; i < batches.length; i++) {
        const b = batches[i]!;
        if (b.handle.visible && b.opacity < 1) glazed = true;
        if (b.handle.visible && b.opacity >= 1 && (scattered(b) || b.kind.word & CUT_BIT)) {
          cuts = true;
        }
        const now =
          batchFlags(b.handle.visible, b.opacity, b.castsShadow, b.moved(), b.room) | b.kind.figure;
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
      waiting = null;
      geometry?.destroy();
      const all = [transforms, materials, pieces, batchBuffer, instances];
      for (const b of all) b.destroy();
    },
  };
}
