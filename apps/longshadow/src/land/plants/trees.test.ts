import type { MeshData } from "@vektor/engine";
import { describe, expect, test } from "vite-plus/test";
import { growBoulder, growBush, growFallenBranch, growFern, growStone } from "./growUnder";
import { CELLS, type Cell } from "./leaves";
import { growTree, pineCone, type Tree, type TreeKind, TREE_SIZE } from "./trees";

const KINDS = ["beech", "pine", "bare", "orchard"] as const;
const SHAPES = [0, 1, 2];
const all = KINDS.flatMap((name, kind) =>
  SHAPES.map((shape) => ({ name, shape, tree: growTree(kind as TreeKind, shape) })),
);
const of = (name: string) => all.filter((t) => t.name === name);

type P = [number, number, number];
const corners = (m: MeshData, t: number): P[] =>
  [0, 1, 2].map((k) => {
    const v = (m.indices[t + k] as number) * 8;
    return [m.vertices[v]!, m.vertices[v + 1]!, m.vertices[v + 2]!];
  });
const triangles = (m: MeshData | null): number => (m ? m.indices.length / 3 : 0);
const total = (tree: Tree, level: number): number =>
  triangles(tree.levels[level]!.wood) + triangles(tree.levels[level]!.leaves);

const PIXELS = 72;
/** Which pixels of a window of half size `half` around `middle` the mesh covers, seen along a view. */
function raster(m: MeshData, middle: P, half: number, yaw: number, pitch: number): Uint8Array {
  const [c, s, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
  const hit = new Uint8Array(PIXELS * PIXELS);
  for (let t = 0; t < m.indices.length; t += 3) {
    const [a, b, d] = corners(m, t).map((p) => {
      const [x, y, z] = [p[0] - middle[0], p[1] - middle[1], p[2] - middle[2]];
      const u = c * x - s * z;
      const v = cp * y - sp * (s * x + c * z);
      return [((u / half + 1) / 2) * PIXELS, ((v / half + 1) / 2) * PIXELS] as const;
    }) as [readonly [number, number], readonly [number, number], readonly [number, number]];
    const area = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);
    if (Math.abs(area) < 1e-9) continue;
    const from = (i: 0 | 1) => Math.max(0, Math.floor(Math.min(a[i], b[i], d[i])));
    const to = (i: 0 | 1) => Math.min(PIXELS - 1, Math.ceil(Math.max(a[i], b[i], d[i])));
    for (let y = from(1); y <= to(1); y++) {
      for (let x = from(0); x <= to(0); x++) {
        const edge = (p: readonly [number, number], q: readonly [number, number]) =>
          ((q[0] - p[0]) * (y + 0.5 - p[1]) - (q[1] - p[1]) * (x + 0.5 - p[0])) / area;
        if (edge(a, b) >= 0 && edge(b, d) >= 0 && edge(d, a) >= 0) hit[y * PIXELS + x] = 1;
      }
    }
  }
  return hit;
}

const VIEWS: (readonly [number, number])[] = [0, 0.8, 1.6, 2.4, 3.1, 3.9, 4.7, 5.5]
  .map((yaw): [number, number] => [yaw, 0])
  .concat([
    [0, Math.PI / 2],
    [0, -Math.PI / 2],
    [1, 0.7],
    [4, -0.6],
  ]);

function discCover(leaves: MeshData, middle: P, radius: number, yaw: number, pitch: number) {
  const hit = raster(leaves, middle, radius, yaw, pitch);
  let [inside, covered] = [0, 0];
  for (let y = 0; y < PIXELS; y++) {
    for (let x = 0; x < PIXELS; x++) {
      if (Math.hypot(x + 0.5 - PIXELS / 2, y + 0.5 - PIXELS / 2) > PIXELS / 2) continue;
      inside++;
      covered += hit[y * PIXELS + x]!;
    }
  }
  return covered / inside;
}

/** Share of the leaf area whose middle `out` calls too far out. */
function outside(m: MeshData, out: (p: P) => boolean): number {
  let [sum, far] = [0, 0];
  for (let t = 0; t < m.indices.length; t += 3) {
    const [a, b, c] = corners(m, t) as [P, P, P];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const;
    const area = Math.hypot(
      u[1] * v[2] - u[2] * v[1],
      u[2] * v[0] - u[0] * v[2],
      u[0] * v[1] - u[1] * v[0],
    );
    sum += area;
    if (out([(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3])) {
      far += area;
    }
  }
  return far / sum;
}

function meshes(): { label: string; mesh: MeshData; leaves: boolean }[] {
  const trees = [
    ...all.map((t) => [`${t.name}${t.shape}`, t.tree] as const),
    ["fern", growFern()] as const,
    ["bush", growBush()] as const,
    ["branch", growFallenBranch()] as const,
  ];
  const plants = trees.flatMap(([label, tree]) =>
    tree.levels.flatMap((l, i) =>
      (["wood", "leaves"] as const).flatMap((part) => {
        const mesh = l[part];
        return mesh ? [{ label: `${label}.${i}.${part}`, mesh, leaves: part === "leaves" }] : [];
      }),
    ),
  );
  const rocks = SHAPES.flatMap((shape) =>
    [...growStone(shape), ...growBoulder(shape)].map((mesh, i) => ({
      label: `rock${shape}.${i}`,
      mesh,
      leaves: false,
    })),
  );
  return [...plants, ...rocks];
}

describe("meshes", () => {
  test("have valid indices, unit normals and front faces that agree with them", () => {
    for (const { label, mesh } of meshes()) {
      const count = mesh.vertices.length / 8;
      expect(mesh.indices.length % 3, label).toBe(0);
      expect(
        mesh.indices.every((i) => i < count),
        label,
      ).toBe(true);
      expect(mesh.vertices.every(Number.isFinite), label).toBe(true);
      let bad = 0;
      for (let v = 0; v < count; v++) {
        const n = mesh.vertices.subarray(v * 8 + 3, v * 8 + 6);
        if (Math.abs(Math.hypot(...n) - 1) > 1e-3) bad++;
      }
      expect(bad, label).toBe(0);
      let back = 0;
      for (let t = 0; t < mesh.indices.length; t += 3) {
        const [a, b, c] = corners(mesh, t) as [P, P, P];
        const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
        const w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const;
        const f = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
        let dot = 0;
        for (let k = 0; k < 3; k++) {
          const v = (mesh.indices[t + k] as number) * 8;
          dot += f[0]! * mesh.vertices[v + 3]! + f[1]! * mesh.vertices[v + 4]!;
          dot += f[2]! * mesh.vertices[v + 5]!;
        }
        if (dot < 0) back++;
      }
      expect(back / (mesh.indices.length / 3), label).toBeLessThan(0.02);
    }
  });

  test("keep leaf uvs inside one atlas cell, shifted by a shade step", () => {
    const cells = Object.values(CELLS) as Cell[];
    for (const { label, mesh, leaves } of meshes()) {
      if (!leaves) continue;
      let bad = 0;
      for (let t = 0; t < mesh.indices.length; t += 3) {
        const uv = [0, 1, 2].map((k) => {
          const v = (mesh.indices[t + k] as number) * 8;
          return [mesh.vertices[v + 6]!, mesh.vertices[v + 7]!] as const;
        });
        const shade = Math.floor(uv[0]![0]);
        const fits = cells.some((c) =>
          uv.every(
            ([u, v]) =>
              u - shade >= c.u0 - 1e-5 &&
              u - shade <= c.u1 + 1e-5 &&
              v >= c.v0 - 1e-5 &&
              v <= c.v1 + 1e-5,
          ),
        );
        if (!fits || shade < 0 || shade > 7) bad++;
      }
      expect(bad, label).toBe(0);
    }
  });
});

describe("trees", () => {
  test("stay near their triangle budgets", () => {
    for (const { name, shape, tree } of all) {
      const counts = [0, 1, 2].map((l) => total(tree, l));
      const label = `${name}${shape} ${counts.join("/")}`;
      expect(counts[0], label).toBeGreaterThan(6500);
      expect(counts[0], label).toBeLessThanOrEqual(8400);
      expect(counts[1], label).toBeGreaterThan(3200);
      expect(counts[1], label).toBeLessThanOrEqual(4200);
      expect(counts[2], label).toBeGreaterThan(280);
      expect(counts[2], label).toBeLessThanOrEqual(440);
    }
  });

  test("bare ones have no leaves", () => {
    for (const { tree } of of("bare")) {
      for (const level of tree.levels) expect(level.leaves).toBeNull();
    }
  });

  test("stand 0.5 m in the ground with a trunk of the sim's radius", () => {
    for (const { name, shape, tree } of all) {
      const radius = TREE_SIZE[name].trunk;
      const at = name === "orchard" ? 0.6 : 1.3;
      const wood = tree.levels[0]!.wood!;
      const ring: [number, number][] = [];
      let [low, u] = [0, 0];
      for (let v = 0; v < wood.vertices.length; v += 8) {
        const [x, y, z] = [wood.vertices[v]!, wood.vertices[v + 1]!, wood.vertices[v + 2]!];
        low = Math.min(low, y);
        if (Math.abs(y - at) < 0.08 && Math.hypot(x, z) < 1.5 * radius) {
          ring.push([x, z]);
          u = Math.max(u, wood.vertices[v + 6]!);
        }
      }
      expect(low, name).toBeGreaterThan(-0.75);
      expect(low, name).toBeLessThanOrEqual(-0.48);
      const cx = ring.reduce((s, p) => s + p[0], 0) / ring.length;
      const cz = ring.reduce((s, p) => s + p[1], 0) / ring.length;
      const mean = ring.reduce((s, p) => s + Math.hypot(p[0] - cx, p[1] - cz), 0) / ring.length;
      expect(Math.abs(mean / radius - 1), `${name}${shape} radius ${mean}`).toBeLessThan(0.15);
      // Bark tiles: a whole number of repeats around.
      expect(u, `${name}${shape}`).toBeCloseTo(Math.max(1, Math.round(2 * Math.PI * radius)), 5);
    }
  });

  // Not to the last gap: the sky shows between the heaps of leaves.
  test.each(["beech", "pine", "orchard"] as const)("%s crowns fill the shade sphere", (name) => {
    const { radius, middle } = TREE_SIZE[name];
    for (const { shape, tree } of of(name)) {
      for (const level of [0, 1, 2]) {
        for (const [yaw, pitch] of VIEWS) {
          const cover = discCover(tree.levels[level]!.leaves!, [0, middle, 0], radius, yaw, pitch);
          const label = `${name}${shape}.${level} from ${yaw},${pitch}: ${cover}`;
          expect(cover, label).toBeGreaterThanOrEqual(0.7);
        }
      }
    }
  });

  test.each(["beech", "orchard"] as const)("%s leaves hardly stick out", (name) => {
    const { radius, middle } = TREE_SIZE[name];
    for (const { shape, tree } of of(name)) {
      for (const level of [0, 1, 2]) {
        const share = outside(
          tree.levels[level]!.leaves!,
          (p) => Math.hypot(p[0], p[1] - middle, p[2]) > 1.15 * radius,
        );
        expect(share, `${name}${shape}.${level}`).toBeLessThanOrEqual(0.08);
      }
    }
  });

  test("pines are a cone that holds the shade sphere", () => {
    const { radius, middle } = TREE_SIZE.pine;
    let [sum, n] = [0, 0];
    for (let y = 2.5; y <= 17; y += 0.1) {
      sum += pineCone(y);
      n++;
    }
    expect(sum / n / radius).toBeGreaterThan(0.85);
    expect(sum / n / radius).toBeLessThan(1.15);
    for (let y = middle - radius; y <= middle + radius; y += 0.1) {
      expect(pineCone(y)).toBeGreaterThanOrEqual(
        Math.sqrt(Math.max(0, radius ** 2 - (y - middle) ** 2)),
      );
    }
    for (const { shape, tree } of of("pine")) {
      for (const level of [0, 1, 2]) {
        const share = outside(
          tree.levels[level]!.leaves!,
          (p) => Math.hypot(p[0], p[2]) > 1.15 * pineCone(p[1]) || p[1] > 18,
        );
        expect(share, `pine${shape}.${level}`).toBeLessThanOrEqual(0.08);
      }
    }
  });

  test("keep their silhouette from level to level", () => {
    for (const { name, shape, tree } of all) {
      if (name === "bare") continue;
      const { middle } = TREE_SIZE[name];
      const half = name === "orchard" ? 3 : 10;
      const areas = [0, 1, 2].map((l) =>
        [0, 1.6].reduce(
          (sum, yaw) =>
            sum +
            raster(tree.levels[l]!.leaves!, [0, middle, 0], half, yaw, 0).reduce(
              (s, h) => s + h,
              0,
            ),
          0,
        ),
      );
      for (const area of areas.slice(1)) {
        expect(Math.abs(area / areas[0]! - 1), `${name}${shape} ${areas}`).toBeLessThan(0.1);
      }
    }
  });

  test("grow the same every time, and differ between shapes", () => {
    for (const kind of [0, 1, 2, 3] as const) {
      expect(growTree(kind, 1)).toEqual(growTree(kind, 1));
      const [a, b] = [growTree(kind, 0), growTree(kind, 1)];
      expect(a.levels[0]!.wood!.vertices).not.toEqual(b.levels[0]!.wood!.vertices);
    }
  });
});

describe("undergrowth and rocks", () => {
  test("boulders are blocks of the sim's size, in three levels", () => {
    for (const shape of SHAPES) {
      const levels = growBoulder(shape);
      expect(levels.map(triangles)).toEqual([1452, 432, 108]);
      for (const mesh of levels) {
        let [low, high, wide] = [0, 0, 0];
        for (let v = 0; v < mesh.vertices.length; v += 8) {
          low = Math.min(low, mesh.vertices[v + 1]!);
          high = Math.max(high, mesh.vertices[v + 1]!);
          wide = Math.max(wide, Math.hypot(mesh.vertices[v]!, mesh.vertices[v + 2]!));
        }
        expect(low).toBeLessThan(-0.3);
        expect(high).toBeGreaterThan(0.85);
        expect(high).toBeLessThan(1.35);
        expect(wide).toBeGreaterThan(0.9);
        expect(wide).toBeLessThan(1.45);
      }
    }
  });

  test("lower levels of the small plants are cheaper", () => {
    for (const tree of [growFern(), growBush(), growFallenBranch()]) {
      expect(total(tree, 0)).toBeLessThan(1600);
      expect(total(tree, 1)).toBeLessThan(total(tree, 0));
      expect(total(tree, 2)).toBeLessThan(total(tree, 1));
    }
  });

  test("everything grows quickly, also beside other tests", () => {
    // Computing time, not the clock: beside the played games this process mostly waits for its turn.
    const { process } = globalThis as unknown as {
      process: { cpuUsage(since?: object): { user: number; system: number } };
    };
    const start = process.cpuUsage();
    for (const kind of [0, 1, 2, 3] as const) for (const shape of SHAPES) growTree(kind, shape);
    for (const shape of SHAPES) {
      growStone(shape);
      growBoulder(shape);
    }
    growFern();
    growBush();
    growFallenBranch();
    const { user, system } = process.cpuUsage(start);
    expect((user + system) / 1000).toBeLessThan(2000);
  });
});
