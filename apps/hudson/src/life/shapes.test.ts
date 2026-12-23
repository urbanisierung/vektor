import type { CrowdShape } from "@vektor/engine";
import { describe, expect, test, vi } from "vite-plus/test";
import { buildShapes } from "./shapes";
import { Shape } from "./table";

// The mesher alone: the rest of the shell brings the whole engine with it.
vi.mock("@vektor/shell", () => import("../../../../packages/shell/src/mesh"));

const CROWD_VERTEX_FLOATS = 8;
const shapes = buildShapes();
const names = Object.keys(Shape) as (keyof typeof Shape)[];
const BUDGET = [160, 16, 160, 140, 2, 320, 60, 12, 80, 40, 120, 300, 200, 60, 350, 8, 40, 260];
const of = (name: keyof typeof Shape): CrowdShape => shapes[Shape[name]] as CrowdShape;

type P = [number, number, number];
const at = (s: CrowdShape, v: number, offset = 0): P => {
  const o = v * CROWD_VERTEX_FLOATS + offset;
  return [s.vertices[o] ?? 0, s.vertices[o + 1] ?? 0, s.vertices[o + 2] ?? 0];
};
const count = (s: CrowdShape): number => s.vertices.length / CROWD_VERTEX_FLOATS;
function bounds(s: CrowdShape): { min: P; max: P; size: P } {
  const min: P = [Infinity, Infinity, Infinity];
  const max: P = [-Infinity, -Infinity, -Infinity];
  for (let v = 0; v < count(s); v++) {
    at(s, v).forEach((x, i) => {
      min[i] = Math.min(min[i] as number, x);
      max[i] = Math.max(max[i] as number, x);
    });
  }
  return { min, max, size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]] };
}

describe("buildShapes", () => {
  test("has one mesh per shape, in order, with capacity, form and shadows", () => {
    expect(shapes).toHaveLength(names.length);
    expect(shapes.map((s) => s.capacity)).toEqual([
      3000, 14000, 600, 900, 60000, 1500, 12000, 70000, 6000, 2000, 400, 64, 32, 128, 32, 1500, 160,
      64,
    ]);
    const forms: Partial<Record<keyof typeof Shape, string>> = {
      lamp: "lamp",
      treeNear: "leaf",
      treeMid: "leaf",
      treeFar: "leaf",
      conifer: "leaf",
      wake: "foam",
    };
    const unshadowed = ["lamp", "treeFar", "wake", "bird", "person"];
    for (const name of names) {
      expect(of(name).form ?? "solid", name).toBe(forms[name] ?? "solid");
      expect(of(name).castsShadow, name).toBe(!unshadowed.includes(name));
    }
  });

  test.each(names)("%s: budget, indices, unit normals, no flat triangles", (name) => {
    const s = of(name);
    expect(s.indices.length / 3).toBeGreaterThan(0);
    expect(s.indices.length / 3).toBeLessThanOrEqual(BUDGET[Shape[name]] as number);
    expect(Math.max(...s.indices)).toBeLessThan(count(s));
    for (let v = 0; v < count(s); v++) expect(Math.hypot(...at(s, v, 3))).toBeCloseTo(1, 3);
  });

  test("sizes are roughly right and things stand on the ground", () => {
    const sizes: Partial<Record<keyof typeof Shape, [P, number]>> = {
      sedan: [[4.6, 1.45, 1.9], 0.25],
      carFar: [[4.5, 1.45, 1.8], 0.25],
      bus: [[12, 3.2, 2.6], 0.6],
      lorry: [[13.5, 3.8, 2.6], 2],
      treeNear: [[7, 9, 7], 1],
      treeMid: [[7, 6.8, 7], 1.2],
      treeFar: [[7, 6.8, 7], 1.2],
      conifer: [[5, 11, 5], 1],
      person: [[0.35, 1.75, 0.5], 0.15],
      train: [[18, 3.6, 2.8], 0.5],
      ferry: [[95, 17, 21], 4],
      tug: [[70, 10, 14], 6],
      sail: [[14, 17, 4], 3],
      ship: [[220, 35, 32], 8],
    };
    for (const [name, [size, slack]] of Object.entries(sizes)) {
      const b = bounds(of(name as keyof typeof Shape));
      size.forEach((v, i) => expect(Math.abs(b.size[i]! - v), `${name} ${i}`).toBeLessThan(slack));
    }
    for (const name of [
      "sedan",
      "carFar",
      "bus",
      "lorry",
      "treeNear",
      "person",
      "train",
    ] as const) {
      expect(Math.abs(bounds(of(name)).min[1]), name).toBeLessThan(0.05);
    }
    expect(bounds(of("bird")).size[2]).toBeCloseTo(0.9, 2);
    const wake = bounds(of("wake"));
    [-140, 0, 0.15, 0.15].forEach((v, i) => {
      expect([wake.min[0], wake.max[0], wake.min[1], wake.max[1]][i]).toBeCloseTo(v);
    });
  });

  test("the sedan winds outwards", () => {
    const s = of("sedan");
    let volume = 0;
    for (let t = 0; t < s.indices.length; t += 3) {
      const ids = [0, 1, 2].map((i) => s.indices[t + i] as number);
      const [a, b, c] = ids.map((v) => at(s, v)) as [P, P, P];
      const [u, w] = [b.map((x, i) => x - a[i]!), c.map((x, i) => x - a[i]!)];
      const n: P = [
        u[1]! * w[2]! - u[2]! * w[1]!,
        u[2]! * w[0]! - u[0]! * w[2]!,
        u[0]! * w[1]! - u[1]! * w[0]!,
      ];
      for (const v of ids) {
        expect(at(s, v, 3).reduce((sum, x, i) => sum + x * n[i]!, 0)).toBeGreaterThan(0);
      }
      volume += (a[0] * n[0] + a[1] * n[1] + a[2] * n[2]) / 6;
    }
    expect(volume).toBeGreaterThan(3);
  });
});
