import { describe, expect, it } from "vite-plus/test";
import { type MeshData, VERTEX_FLOATS } from "../api";
import {
  buildMeshlets,
  clustered,
  CLUSTER_FLOATS,
  CLUSTER_TRIANGLES,
  type Meshlets,
} from "./meshlets";

type Vec = [number, number, number];

let seed = 1;
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

function mesh(points: Vec[], indices: number[]): MeshData {
  const vertices = new Float32Array(points.length * VERTEX_FLOATS);
  points.forEach((p, i) => vertices.set(p, i * VERTEX_FLOATS));
  return { vertices, indices: new Uint32Array(indices) };
}

/** A grid of n x n quads over [-1, 1]^2, mapped onto a surface. */
function grid(n: number, at: (u: number, v: number) => Vec): MeshData {
  const points: Vec[] = [];
  const indices: number[] = [];
  for (let y = 0; y <= n; y++) {
    for (let x = 0; x <= n; x++) points.push(at((x / n) * 2 - 1, (y / n) * 2 - 1));
  }
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const a = y * (n + 1) + x;
      const b = a + n + 1;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  return mesh(points, indices);
}

const flat = (n: number) => grid(n, (u, v) => [u * 10, 0, -v * 10]);
const sphere = (n: number) =>
  grid(n, (u, v) => {
    const a = u * Math.PI;
    const b = (v * Math.PI) / 2;
    return [3 * Math.cos(b) * Math.sin(a) + 5, 3 * Math.sin(b), 3 * Math.cos(b) * Math.cos(a)];
  });
const bumpy = (n: number) => grid(n, (u, v) => [u * 5, random() * 0.2, -v * 5]);

function box(): MeshData {
  const points: Vec[] = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [
    i & 1 ? 1 : -1,
    i & 2 ? 1 : -1,
    i & 4 ? 1 : -1,
  ]);
  const quads = [
    [0, 4, 6, 2],
    [1, 3, 7, 5],
    [0, 1, 5, 4],
    [2, 6, 7, 3],
    [0, 2, 3, 1],
    [4, 5, 7, 6],
  ];
  return mesh(
    points,
    quads.flatMap(([a, b, c, d]) => [a!, b!, c!, a!, c!, d!]),
  );
}

/** Random triangles in shuffled order, including degenerate ones. */
function soup(count: number): MeshData {
  const points: Vec[] = [];
  for (let i = 0; i < count; i++) points.push([random() * 8, random(), random() * 4]);
  const indices = Array.from({ length: count * 3 }, () => Math.floor(random() * count));
  return mesh(points, indices);
}

const meshes: [string, MeshData][] = [
  ["flat quad", flat(1)],
  ["closed box", box()],
  ["flat grid", flat(30)],
  ["sphere", sphere(40)],
  ["bumpy ground", bumpy(30)],
  ["soup", soup(500)],
];

function clusters(m: Meshlets) {
  const f = new Float32Array(m.clusters);
  const u = new Uint32Array(m.clusters);
  return Array.from({ length: m.count }, (_, i) => {
    const o = i * CLUSTER_FLOATS;
    return {
      centre: [f[o]!, f[o + 1]!, f[o + 2]!] as Vec,
      radius: f[o + 3]!,
      axis: [f[o + 4]!, f[o + 5]!, f[o + 6]!] as Vec,
      cutoff: f[o + 7]!,
      first: u[o + 8]!,
      triangles: u[o + 9]!,
      pad: [u[o + 10]!, u[o + 11]!],
    };
  });
}

const position = (data: MeshData, index: number) =>
  [0, 1, 2].map((k) => data.vertices[index * VERTEX_FLOATS + k]!) as Vec;
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/** Triangles as strings, rotated to a canonical start so winding is preserved. */
function triangles(indices: Uint32Array): string[] {
  const out: string[] = [];
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [indices[i]!, indices[i + 1]!, indices[i + 2]!];
    out.push([`${a},${b},${c}`, `${b},${c},${a}`, `${c},${a},${b}`].toSorted()[0]!);
  }
  return out.toSorted();
}

describe("buildMeshlets", () => {
  it.each(meshes)("%s: keeps every triangle and its winding", (_, data) => {
    expect(triangles(buildMeshlets(data).indices)).toEqual(triangles(data.indices));
  });

  it.each(meshes)("%s: chunks into clusters of 64", (_, data) => {
    const n = data.indices.length / 3;
    const built = buildMeshlets(data);
    expect(built.count).toBe(Math.ceil(n / CLUSTER_TRIANGLES));
    expect(built.clusters.byteLength).toBe(built.count * CLUSTER_FLOATS * 4);
    clusters(built).forEach((c, i) => {
      expect(c.first).toBe(i * CLUSTER_TRIANGLES * 3);
      expect(c.triangles).toBe(Math.min(CLUSTER_TRIANGLES, n - i * CLUSTER_TRIANGLES));
      expect(c.pad).toEqual([0, 0]);
    });
  });

  it.each(meshes)("%s: bounds every vertex", (_, data) => {
    const built = buildMeshlets(data);
    for (const c of clusters(built)) {
      for (let i = c.first; i < c.first + c.triangles * 3; i++) {
        const p = position(data, built.indices[i]!);
        expect(Math.hypot(...sub(p, c.centre))).toBeLessThanOrEqual(c.radius);
        for (let k = 0; k < 3; k++) {
          expect(p[k]).toBeGreaterThanOrEqual(built.min[k]!);
          expect(p[k]).toBeLessThanOrEqual(built.max[k]!);
        }
      }
    }
  });

  it.each(meshes)("%s: only cone-culls clusters that are entirely back-facing", (_, data) => {
    const built = buildMeshlets(data);
    const list = clusters(built);
    let wrong = 0;
    for (let trial = 0; trial < 500; trial++) {
      const reach = trial % 2 ? 40 : 6;
      const camera: Vec = [0, 1, 2].map(() => (random() - 0.5) * reach) as Vec;
      for (const c of list) {
        const d = sub(c.centre, camera);
        if (dot(d, c.axis) < c.cutoff * Math.hypot(...d) + c.radius) continue;
        for (let i = c.first; i < c.first + c.triangles * 3; i += 3) {
          const [a, b, e] = [0, 1, 2].map((k) => position(data, built.indices[i + k]!));
          if (dot(cross(sub(b!, a!), sub(e!, a!)), sub(a!, camera)) < -1e-6) wrong++;
        }
      }
    }
    expect(wrong).toBe(0);
  });

  it("culls a flat patch from behind but not from the front", () => {
    const [c] = clusters(buildMeshlets(flat(1)));
    const culled = (y: number) =>
      dot(sub(c!.centre, [0, y, 0]), c!.axis) >=
      c!.cutoff * Math.hypot(...sub(c!.centre, [0, y, 0])) + c!.radius;
    expect(culled(-100)).toBe(true);
    expect(culled(100)).toBe(false);
  });

  it("never cone-culls a cluster whose normals spread too wide", () => {
    expect(clusters(buildMeshlets(box()))[0]!.cutoff).toBe(1);
  });

  it("sorts triangles so that clusters are spatially compact", () => {
    const data = flat(32);
    // Scatter the triangle order; unsorted clusters would each span the whole grid.
    const source = data.indices.slice();
    const n = source.length / 3;
    for (let i = 0; i < n; i++)
      data.indices.set(source.subarray(i * 3, i * 3 + 3), ((i * 797) % n) * 3);
    for (const c of clusters(buildMeshlets(data))) expect(c.radius).toBeLessThan(6);
  });

  it("keeps the order of small meshes", () => {
    const data = box();
    expect(buildMeshlets(data).indices).toEqual(data.indices);
  });

  it("returns nothing for an empty mesh", () => {
    const built = buildMeshlets(mesh([], []));
    expect(built).toMatchObject({ count: 0, min: [0, 0, 0], max: [0, 0, 0] });
    expect(built.indices.length).toBe(0);
    expect(built.clusters.byteLength).toBe(0);
  });

  it("rejects bad indices", () => {
    const points: Vec[] = [
      [0, 0, 0],
      [1, 0, 0],
      [0, 1, 0],
    ];
    expect(() => buildMeshlets(mesh(points, [0, 1, 3]))).toThrow(RangeError);
    expect(() => buildMeshlets(mesh(points, [0, 1]))).toThrow(RangeError);
  });
});

it("a mesh worked out ahead gives the same clusters", () => {
  const vertices = new Float32Array(300 * 8).map((_, i) => Math.sin(i * 12.9898) * 10);
  const plain = { vertices, indices: new Uint32Array(300).map((_, i) => i) };
  const ahead = clustered(plain);
  expect(buildMeshlets(ahead)).toEqual(buildMeshlets(plain));
  expect(structuredClone(ahead)).toEqual(ahead);
});
