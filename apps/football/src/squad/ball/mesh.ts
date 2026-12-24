/** The ball's shape: the six faces of a cube on a sphere, their edges bent into S-shaped seams. */
import { type MeshData, VERTEX_FLOATS } from "@vektor/engine";
import { add, cross, scale, sub, unit, type V3 } from "@vektor/shell";

export const R = 0.11;
/** How strongly the seams bend. */
const TWIST = 5.4;
const DEPTH = 0.002;
/** Face coordinate per metre of arc, and how far from a seam the groove's rows lie. */
const PER_METRE = 4 / (Math.PI * R);
const GROOVE = [0, 0.00075, 0.0015].map((m) => m * PER_METRE);

/** Normal, right and up of each face, right × up = normal. */
export const FACES: readonly (readonly [V3, V3, V3])[] = [
  [
    [0, 0, -1],
    [-1, 0, 0],
    [0, 1, 0],
  ],
  [
    [1, 0, 0],
    [0, 0, -1],
    [0, 1, 0],
  ],
  [
    [0, 1, 0],
    [1, 0, 0],
    [0, 0, -1],
  ],
  [
    [0, 0, 1],
    [1, 0, 0],
    [0, 1, 0],
  ],
  [
    [-1, 0, 0],
    [0, 0, 1],
    [0, 1, 0],
  ],
  [
    [0, -1, 0],
    [1, 0, 0],
    [0, 0, 1],
  ],
];

/** From the sphere to where the seams are the edges of a cube. Turns with the cube, so all panels are alike. */
export function warp(d: V3): V3 {
  /* Odd, the same for every axis, and still at the middle of a face. */
  const f = d.map((x) => x ** 3 - x ** 5) as unknown as V3;
  return unit(add(d, scale(cross(d, f), TWIST)));
}

export function unwarp(c: V3): V3 {
  let d = c;
  for (let i = 0; i < 80; i++) d = unit(add(d, scale(sub(c, warp(d)), 0.45)));
  return d;
}

/** Point of face `f` at u, v in -1..1, equal steps of angle. */
function onCube(f: number, u: number, v: number): V3 {
  const [n, r, up] = FACES[f]!;
  const a = Math.tan((u * Math.PI) / 4);
  const b = Math.tan((v * Math.PI) / 4);
  return unit(add(n, add(scale(r, a), scale(up, b))));
}

/** The picture is three faces across and two down; each keeps a margin around its own. */
export const MARGIN = 4 / 384;
export function uvOf(f: number, u: number, v: number): [number, number] {
  const k = 1 - 2 * MARGIN;
  return [
    ((f % 3) + MARGIN + ((u + 1) / 2) * k) / 3,
    (Math.floor(f / 3) + MARGIN + ((1 - v) / 2) * k) / 2,
  ];
}

/** Rows across a face, the same from both ends so that faces meet exactly. */
function rows(inner: number, grooved: boolean): number[] {
  const edge = grooved ? GROOVE.map((g) => 1 - g) : [1];
  const last = edge.at(-1)!;
  const middle = Array.from(
    { length: inner },
    (_, i) => -last + (2 * last * (i + 1)) / (inner + 1),
  );
  return [...edge.map((x) => -x), ...middle, ...edge.toReversed()];
}

function mould(faces: readonly number[], at: readonly number[], grooved: boolean): MeshData[] {
  const n = at.length;
  const places: V3[] = [];
  const normals = new Map<string, V3>();
  const keys: string[] = [];
  const meshes = faces.map((f) => {
    const first = places.length;
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        // Rows from a seam: 0 at its bottom.
        const step = Math.min(i, j, n - 1 - i, n - 1 - j);
        const down = !grooved ? 0 : step === 0 ? DEPTH : step === 1 ? DEPTH / 2 : 0;
        const d = unwarp(onCube(f, at[i]!, at[j]!));
        const p = scale(d, R - down - (grooved ? 0 : 0.0003));
        places.push(p);
        keys.push(p.map((x) => Math.round(x * 2e4)).join());
      }
    const indices: number[] = [];
    for (let j = 0; j + 1 < n; j++)
      for (let i = 0; i + 1 < n; i++) {
        const a = first + j * n + i;
        const [b, c, d] = [a + 1, a + n + 1, a + n];
        indices.push(a, b, c, a, c, d);
      }
    for (let t = 0; t < indices.length; t += 3) {
      const [a, b, c] = [indices[t]!, indices[t + 1]!, indices[t + 2]!];
      const normal = cross(sub(places[b]!, places[a]!), sub(places[c]!, places[a]!));
      for (const k of [a, b, c])
        normals.set(keys[k]!, add(normals.get(keys[k]!) ?? [0, 0, 0], normal));
    }
    return { f, first, indices };
  });
  return meshes.map(({ f, first, indices }) => {
    const vertices = new Float32Array(n * n * VERTEX_FLOATS);
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const k = first + j * n + i;
        vertices.set(
          [...places[k]!, ...unit(normals.get(keys[k]!)!), ...uvOf(f, at[i]!, at[j]!)],
          (j * n + i) * VERTEX_FLOATS,
        );
      }
    return { vertices, indices: Uint32Array.from(indices, (k) => k - first) };
  });
}

function join(meshes: readonly MeshData[]): MeshData {
  const vertices = new Float32Array(meshes.reduce((s, m) => s + m.vertices.length, 0));
  const indices: number[] = [];
  let at = 0;
  for (const m of meshes) {
    for (const i of m.indices) indices.push(i + at / VERTEX_FLOATS);
    vertices.set(m.vertices, at);
    at += m.vertices.length;
  }
  return { vertices, indices: new Uint32Array(indices) };
}

/** Near in two halves, since a picture allows 4096 triangles to a mesh. */
export function ballMeshes(): { near: [MeshData, MeshData]; far: MeshData } {
  const all = mould([0, 1, 2, 3, 4, 5], rows(16, true), true);
  return {
    near: [join(all.slice(0, 3)), join(all.slice(3))],
    far: join(mould([0, 1, 2, 3, 4, 5], rows(5, false), false)),
  };
}
