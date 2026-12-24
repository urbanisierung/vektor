import { expect, test } from "vite-plus/test";
import { CLUBS } from "../../clubs/list";
import { CRESTS, SPONSORS } from "../body/crests";
import { mipsOf } from "../body/prints";
import { ballMeshes, FACES, R, unwarp, warp } from "./mesh";

const points = (v: Float32Array): number[][] =>
  Array.from({ length: v.length / 8 }, (_, i) => Array.from(v.subarray(i * 8, i * 8 + 3)));

/** How far the seam at the edge between x and y lies from the plane between them. */
const offEdge = (t: number): number => {
  const l = Math.hypot(1, 1, t);
  const d = unwarp([1 / l, 1 / l, t / l]);
  return d[0] - d[1];
};

test("the near ball is two batches of about 5000 triangles with pressed seams", () => {
  const { near, far } = ballMeshes();
  const triangles = near.map((m) => m.indices.length / 3);
  for (const t of triangles) expect(t).toBeLessThanOrEqual(4096);
  expect(triangles[0]! + triangles[1]!).toBeGreaterThan(4000);
  expect(triangles[0]! + triangles[1]!).toBeLessThan(5600);
  const radii = near.flatMap((m) => points(m.vertices)).map((p) => Math.hypot(...p));
  expect(Math.min(...radii)).toBeCloseTo(R - 0.002, 5);
  expect(Math.max(...radii)).toBeCloseTo(R, 5);
  expect(far.indices.length / 3).toBeLessThanOrEqual(500);
});

test("both balls are closed and face outwards", () => {
  const { near, far } = ballMeshes();
  for (const meshes of [near, [far]]) {
    const edges = new Map<string, number>();
    let volume = 0;
    for (const { vertices, indices } of meshes) {
      const all = points(vertices);
      for (let t = 0; t < indices.length; t += 3) {
        const [a, b, c] = [0, 1, 2].map((k) => all[indices[t + k]!]!) as [
          number[],
          number[],
          number[],
        ];
        volume +=
          (a[0]! * (b[1]! * c[2]! - b[2]! * c[1]!) -
            a[1]! * (b[0]! * c[2]! - b[2]! * c[0]!) +
            a[2]! * (b[0]! * c[1]! - b[1]! * c[0]!)) /
          6;
        const keys = [a, b, c].map((p) => p.map((x) => Math.round(x * 2e4)).join());
        for (let k = 0; k < 3; k++) {
          const key = [keys[k]!, keys[(k + 1) % 3]!].toSorted().join("|");
          edges.set(key, (edges.get(key) ?? 0) + 1);
        }
      }
    }
    expect([...edges.values()].filter((n) => n !== 2)).toHaveLength(0);
    expect(volume).toBeGreaterThan(0.9 * (4 / 3) * Math.PI * R ** 3);
  }
});

test("the seams are S-shaped and unwarp undoes warp", () => {
  for (const [n, r] of FACES) {
    const c = [0, 1, 2].map((i) => n[i]! + 0.6 * r[i]!) as [number, number, number];
    const l = Math.hypot(...c);
    const d = unwarp([c[0] / l, c[1] / l, c[2] / l]);
    warp(d).forEach((x, i) => expect(x).toBeCloseTo(c[i]! / l, 5));
  }
  expect(Math.abs(offEdge(0.45))).toBeGreaterThan(0.1);
  expect(offEdge(0.45)).toBeCloseTo(-offEdge(-0.45), 5);
});

test("every club has a crest and a sponsor of its own", () => {
  for (const { id } of CLUBS) {
    expect(CRESTS[id]).toBeTypeOf("function");
    expect(SPONSORS[id]!.join(" ").split(" ").length).toBeGreaterThanOrEqual(2);
    expect(SPONSORS[id]!.join(" ").split(" ").length).toBeLessThanOrEqual(3);
  }
  expect(new Set(CLUBS.map((c) => CRESTS[c.id])).size).toBe(CLUBS.length);
  expect(new Set(CLUBS.map((c) => SPONSORS[c.id]!.join(" "))).size).toBe(CLUBS.length);
  const words = CLUBS.flatMap((c) => SPONSORS[c.id]!.join(" ").split(" "));
  expect(new Set(words).size).toBe(words.length);
});

test("mips reach one texel and transparent texels take the colour beside them", () => {
  const data = new Uint8ClampedArray(4 * 2 * 4);
  data.set([200, 100, 40, 255], 0);
  const levels = mipsOf(data, 4, 2);
  expect(levels.map((l) => [l.width, l.height])).toEqual([
    [4, 2],
    [2, 1],
    [1, 1],
  ]);
  expect(Array.from(levels[0]!.data.subarray(4, 8))).toEqual([200, 100, 40, 0]);
  expect(Array.from(levels[0]!.data.subarray(28))).toEqual([200, 100, 40, 0]);
  expect(levels[1]!.data[3]).toBe(64);
});
