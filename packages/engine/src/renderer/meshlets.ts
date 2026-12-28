import { type MeshData, VERTEX_FLOATS } from "../api";

export const CLUSTER_TRIANGLES = 64;
/** The GPU record, 48 bytes. */
export const CLUSTER_FLOATS = 12;

/**
 * `clusters` holds per cluster: sphere centre xyz, radius; cone axis xyz, cone cutoff; then u32:
 * firstIndex, triangleCount, 0, 0. A cluster is entirely back-facing for a camera when
 * `dot(centre - camera, axis) >= cutoff * length(centre - camera) + radius`.
 * `indices` is not padded: the shader collapses vertices past triangleCount.
 */
export interface Meshlets {
  indices: Uint32Array<ArrayBuffer>;
  clusters: ArrayBuffer;
  count: number;
  min: [number, number, number];
  max: [number, number, number];
}

// Cones wider than about 84 degrees are not worth testing.
const MIN_CONE_DOT = 0.1;

/** Does ahead, in a worker for example, the slow part of `addMesh` and `addSkin`: up to 15 ms for a person. The order of the triangles changes. */
export function clustered(mesh: MeshData): MeshData {
  const { indices, clusters: data, min, max } = buildMeshlets(mesh);
  return { vertices: mesh.vertices, indices, clusters: { data, min, max } };
}

export function buildMeshlets({ vertices, indices: source, clusters: known }: MeshData): Meshlets {
  if (known) {
    const { data, min, max } = known;
    return {
      indices: source,
      clusters: data,
      count: data.byteLength / (CLUSTER_FLOATS * 4),
      min,
      max,
    };
  }
  if (source.length % 3 !== 0) throw new RangeError("index count is not a multiple of 3");
  const vertexCount = Math.floor(vertices.length / VERTEX_FLOATS);
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < source.length; i++) {
    const index = source[i]!;
    if (index >= vertexCount) throw new RangeError(`index ${index} is out of range`);
    const v = index * VERTEX_FLOATS;
    const x = vertices[v]!;
    const y = vertices[v + 1]!;
    const z = vertices[v + 2]!;
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    minZ = Math.min(minZ, z);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
    maxZ = Math.max(maxZ, z);
  }
  const empty = source.length === 0;
  const min: Meshlets["min"] = empty ? [0, 0, 0] : [minX, minY, minZ];
  const max: Meshlets["max"] = empty ? [0, 0, 0] : [maxX, maxY, maxZ];

  const triangleCount = source.length / 3;
  const indices =
    triangleCount > CLUSTER_TRIANGLES
      ? sortByMorton(vertices, source, min, max)
      : new Uint32Array(source);

  const count = Math.ceil(triangleCount / CLUSTER_TRIANGLES);
  const clusters = new ArrayBuffer(count * CLUSTER_FLOATS * 4);
  const floats = new Float32Array(clusters);
  const uints = new Uint32Array(clusters);
  const normals = new Float64Array(CLUSTER_TRIANGLES * 3);
  for (let c = 0; c < count; c++) {
    const o = c * CLUSTER_FLOATS;
    const first = c * CLUSTER_TRIANGLES * 3;
    const end = Math.min(first + CLUSTER_TRIANGLES * 3, indices.length);
    writeSphere(vertices, indices, first, end, floats, o);
    writeCone(vertices, indices, first, end, normals, floats, o + 4);
    uints[o + 8] = first;
    uints[o + 9] = (end - first) / 3;
  }
  return { indices, clusters, count, min, max };
}

/** Spreads the low 10 bits of x to every third bit. */
function spread(x: number): number {
  x = (x | (x << 16)) & 0x030000ff;
  x = (x | (x << 8)) & 0x0300f00f;
  x = (x | (x << 4)) & 0x030c30c3;
  return (x | (x << 2)) & 0x09249249;
}

/** Stable sort of the triangles along a Morton curve, so that consecutive ones are neighbours. */
function sortByMorton(
  vertices: Float32Array,
  source: Uint32Array,
  min: Meshlets["min"],
  max: Meshlets["max"],
): Uint32Array<ArrayBuffer> {
  const n = source.length / 3;
  // One scale for all axes keeps cells cubic, so thin meshes are not split across their thickness.
  const extent = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
  const scale = extent > 0 ? 1023 / (extent * 3) : 0;
  const keys = new Uint32Array(n);
  for (let t = 0; t < n; t++) {
    const a = source[t * 3]! * VERTEX_FLOATS;
    const b = source[t * 3 + 1]! * VERTEX_FLOATS;
    const c = source[t * 3 + 2]! * VERTEX_FLOATS;
    const x = ((vertices[a]! + vertices[b]! + vertices[c]! - 3 * min[0]) * scale) | 0;
    const y = ((vertices[a + 1]! + vertices[b + 1]! + vertices[c + 1]! - 3 * min[1]) * scale) | 0;
    const z = ((vertices[a + 2]! + vertices[b + 2]! + vertices[c + 2]! - 3 * min[2]) * scale) | 0;
    keys[t] = spread(x) | (spread(y) << 1) | (spread(z) << 2);
  }

  // Radix sort, three passes of 10 bits.
  let order = new Uint32Array(n);
  let next = new Uint32Array(n);
  for (let t = 0; t < n; t++) order[t] = t;
  const slots = new Uint32Array(1024);
  for (let shift = 0; shift < 30; shift += 10) {
    slots.fill(0);
    for (let t = 0; t < n; t++) slots[(keys[t]! >>> shift) & 1023]!++;
    let sum = 0;
    for (let s = 0; s < 1024; s++) {
      const size = slots[s]!;
      slots[s] = sum;
      sum += size;
    }
    for (let i = 0; i < n; i++) {
      const t = order[i]!;
      next[slots[(keys[t]! >>> shift) & 1023]!++] = t;
    }
    [order, next] = [next, order];
  }

  const sorted = new Uint32Array(source.length);
  for (let i = 0; i < n; i++) {
    const from = order[i]! * 3;
    sorted[i * 3] = source[from]!;
    sorted[i * 3 + 1] = source[from + 1]!;
    sorted[i * 3 + 2] = source[from + 2]!;
  }
  return sorted;
}

/** Sphere around the centre of the cluster's bounding box. */
function writeSphere(
  vertices: Float32Array,
  indices: Uint32Array,
  first: number,
  end: number,
  out: Float32Array,
  o: number,
): void {
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  for (let i = first; i < end; i++) {
    const v = indices[i]! * VERTEX_FLOATS;
    const x = vertices[v]!;
    const y = vertices[v + 1]!;
    const z = vertices[v + 2]!;
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    minZ = Math.min(minZ, z);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
    maxZ = Math.max(maxZ, z);
  }
  out[o] = (minX + maxX) / 2;
  out[o + 1] = (minY + maxY) / 2;
  out[o + 2] = (minZ + maxZ) / 2;
  let squared = 0;
  for (let i = first; i < end; i++) {
    const v = indices[i]! * VERTEX_FLOATS;
    // Measured from the rounded centre that the GPU sees.
    const x = vertices[v]! - out[o]!;
    const y = vertices[v + 1]! - out[o + 1]!;
    const z = vertices[v + 2]! - out[o + 2]!;
    squared = Math.max(squared, x * x + y * y + z * z);
  }
  // Padded so that rounding to f32 cannot shrink it.
  out[o + 3] = Math.sqrt(squared) * (1 + 1e-6);
}

/** Cone around the geometric normals, in meshoptimizer's apex-free form. */
function writeCone(
  vertices: Float32Array,
  indices: Uint32Array,
  first: number,
  end: number,
  normals: Float64Array,
  out: Float32Array,
  o: number,
): void {
  let length = 0;
  let sumX = 0;
  let sumY = 0;
  let sumZ = 0;
  for (let i = first; i < end; i += 3) {
    const a = indices[i]! * VERTEX_FLOATS;
    const b = indices[i + 1]! * VERTEX_FLOATS;
    const c = indices[i + 2]! * VERTEX_FLOATS;
    const ux = vertices[b]! - vertices[a]!;
    const uy = vertices[b + 1]! - vertices[a + 1]!;
    const uz = vertices[b + 2]! - vertices[a + 2]!;
    const vx = vertices[c]! - vertices[a]!;
    const vy = vertices[c + 1]! - vertices[a + 1]!;
    const vz = vertices[c + 2]! - vertices[a + 2]!;
    const x = uy * vz - uz * vy;
    const y = uz * vx - ux * vz;
    const z = ux * vy - uy * vx;
    const size = Math.sqrt(x * x + y * y + z * z);
    if (size === 0) continue; // zero area: never rasterised
    sumX += normals[length++] = x / size;
    sumY += normals[length++] = y / size;
    sumZ += normals[length++] = z / size;
  }

  // Cutoff 1 with a zero axis never culls.
  out[o + 3] = 1;
  const size = Math.sqrt(sumX * sumX + sumY * sumY + sumZ * sumZ);
  if (size === 0) return;
  const x = Math.fround(sumX / size);
  const y = Math.fround(sumY / size);
  const z = Math.fround(sumZ / size);
  let spreadDot = 1;
  for (let i = 0; i < length; i += 3) {
    spreadDot = Math.min(spreadDot, normals[i]! * x + normals[i + 1]! * y + normals[i + 2]! * z);
  }
  if (spreadDot <= MIN_CONE_DOT) return;
  out[o] = x;
  out[o + 1] = y;
  out[o + 2] = z;
  // The margin covers f32 rounding here and in the shader.
  out[o + 3] = Math.min(1, Math.sqrt(1 - spreadDot * spreadDot) + 1e-4);
}
