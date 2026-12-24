import type { CrowdShape } from "@vektor/engine";
import { describe, expect, it } from "vite-plus/test";
import { buildShapes, Shape } from "./shapes";

type Range = readonly [number, number];
/** name, triangles, capacity, length, height, width. */
const WANTED: readonly (readonly [keyof typeof Shape, number, number, Range, Range, Range])[] = [
  ["hatch", 900, 2500, [3.9, 4.3], [1.4, 1.6], [1.7, 2.15]],
  ["estate", 900, 2500, [4.5, 4.9], [1.4, 1.6], [1.7, 2.15]],
  ["suv", 900, 2500, [4.4, 4.8], [1.6, 1.75], [1.8, 2.2]],
  ["van", 700, 1200, [5.4, 5.8], [2.2, 2.7], [1.9, 2.5]],
  ["carMid", 160, 9000, [4, 4.7], [1.35, 1.65], [1.7, 1.9]],
  ["carFar", 24, 20000, [4, 4.7], [1.35, 1.65], [1.7, 1.9]],
  ["bus", 1100, 300, [11.8, 12.2], [2.9, 3.4], [2.5, 2.9]],
  ["tram", 1000, 300, [8.9, 9.1], [3.3, 3.8], [2.3, 2.6]],
  ["tramHead", 1100, 200, [8.9, 9.1], [3.3, 3.8], [2.3, 2.6]],
  ["longFar", 40, 3000, [9.9, 10.1], [2.8, 3.3], [2.4, 2.7]],
  ["truck", 800, 900, [7.7, 8.3], [3, 4], [2.4, 2.9]],
  ["lorry", 1000, 700, [15.6, 16.4], [3.5, 4.1], [2.4, 2.9]],
  ["fireEngine", 1200, 60, [7.5, 9], [3.1, 3.8], [2.4, 2.9]],
  ["ambulance", 900, 60, [5.4, 6.2], [2.5, 3.1], [2, 2.6]],
  ["police", 950, 60, [4.5, 4.9], [1.55, 1.75], [1.7, 2.15]],
  ["refuse", 1100, 60, [7.5, 9], [3, 3.7], [2.4, 2.9]],
  ["plough", 1000, 40, [7.5, 9.5], [2.8, 3.7], [2.7, 3.4]],
  ["cyclist", 420, 1500, [1.6, 1.9], [1.55, 1.85], [0.4, 0.7]],
  ["walkerA", 300, 6000, [0.2, 1], [1.7, 1.85], [0.4, 0.7]],
  ["walkerB", 300, 6000, [0.2, 1], [1.62, 1.85], [0.4, 0.7]],
  ["child", 260, 800, [0.2, 0.8], [1.1, 1.35], [0.25, 0.55]],
  ["sitter", 260, 1500, [0.4, 0.9], [1.2, 1.4], [0.35, 0.65]],
  ["dogWalker", 420, 300, [1.4, 2.2], [1.7, 1.85], [0.4, 0.7]],
  ["walkerFar", 44, 12000, [0.2, 0.5], [1.65, 1.8], [0.4, 0.6]],
  ["coach", 700, 200, [17.8, 18.2], [3.6, 4.3], [2.6, 3]],
  ["lamp", 2, 60000, [2, 2], [2, 2], [0, 0]],
  ["shelter", 200, 400, [4.5, 5.6], [2.4, 2.9], [1.5, 1.9]],
  ["vanFar", 40, 4000, [5.4, 5.8], [2.2, 2.7], [1.9, 2.5]],
];

const shapes = buildShapes();
const at = (s: CrowdShape, v: number, o: number): number[] => [
  ...s.vertices.subarray(v * 8 + o, v * 8 + o + 3),
];

describe("traffic shapes", () => {
  it("are all there, in order", () => {
    expect(Object.keys(Shape)).toEqual(WANTED.map((w) => w[0]));
    expect(Object.values(Shape)).toEqual(WANTED.map((_, i) => i));
    expect(shapes).toHaveLength(WANTED.length);
  });

  it.each(WANTED)("%s", (name, triangles, capacity, length, height, width) => {
    const s = shapes[Shape[name]]!;
    expect(s.capacity).toBe(capacity);
    expect(s.indices.length / 3).toBeLessThanOrEqual(triangles);
    const count = s.vertices.length / 8;
    expect(Math.max(...s.indices)).toBeLessThan(count);
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    for (let v = 0; v < count; v++) {
      const p = at(s, v, 0);
      const n = at(s, v, 3);
      expect(p.every(Number.isFinite)).toBe(true);
      expect(Math.hypot(...n)).toBeCloseTo(1, 3);
      p.forEach((c, a) => {
        lo[a] = Math.min(lo[a]!, c);
        hi[a] = Math.max(hi[a]!, c);
      });
    }
    [length, height, width].forEach(([from, to], a) => {
      expect(hi[a]! - lo[a]!).toBeGreaterThanOrEqual(from - 1e-3);
      expect(hi[a]! - lo[a]!).toBeLessThanOrEqual(to + 1e-3);
    });
    if (name === "lamp") {
      expect(s.form).toBe("lamp");
      return;
    }
    expect(lo[1]!).toBeGreaterThanOrEqual(-1e-4);
    expect(lo[1]!).toBeLessThanOrEqual(0.05);
    // The shelter's sign stands beside it.
    expect(Math.abs(lo[0]! + hi[0]!) / 2).toBeLessThan(name === "shelter" ? 0.6 : 0.2);
    expect(Math.abs(lo[2]! + hi[2]!) / 2).toBeLessThan(0.1);

    let good = 0;
    for (let t = 0; t < s.indices.length; t += 3) {
      const ids = [s.indices[t]!, s.indices[t + 1]!, s.indices[t + 2]!];
      const [a, b, c] = ids.map((v) => at(s, v, 0));
      const u = b!.map((x, i) => x - a![i]!);
      const w = c!.map((x, i) => x - a![i]!);
      const g = [
        u[1]! * w[2]! - u[2]! * w[1]!,
        u[2]! * w[0]! - u[0]! * w[2]!,
        u[0]! * w[1]! - u[1]! * w[0]!,
      ];
      if (ids.every((v) => at(s, v, 3).reduce((sum, x, i) => sum + x * g[i]!, 0) > 0)) good++;
    }
    expect(good / (s.indices.length / 3)).toBeGreaterThan(0.98);
  });
});

it("people have skin, hair and trousers of their own, near by and far away", () => {
  for (const name of ["walkerA", "walkerB", "child", "sitter", "dogWalker", "walkerFar"] as const) {
    const { vertices } = shapes[Shape[name]]!;
    const looks = new Uint32Array(vertices.buffer, vertices.byteOffset, vertices.length);
    const own = new Set<number>();
    for (let v = 7; v < looks.length; v += 8) own.add((looks[v]! >>> 8) & 0xff);
    expect(
      [1, 2, 3].every((kind) => own.has(kind)),
      name,
    ).toBe(true);
  }
});
