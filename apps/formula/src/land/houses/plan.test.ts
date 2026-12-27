import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { VERTEX_FLOATS } from "@vektor/engine";
import { describe, expect, test } from "vite-plus/test";
import { CIRCUITS } from "../../circuits";
import {
  buildHouse,
  buildSpan,
  chainPylons,
  groundUnder,
  KINDS,
  type Mesher,
  readHouse,
  type Stuff,
} from "./plan";

const built = (row: readonly number[], index: number, detailed: boolean) => {
  const house = readHouse(row);
  const ground = groundUnder(house, () => 0);
  const meshes = new Map<Stuff, Mesher>();
  buildHouse(house, index, ground, detailed, meshes);
  return { house, ground, meshes };
};
const triangles = (meshes: Map<Stuff, Mesher>) =>
  [...meshes.values()].reduce((sum, m) => sum + m.indices.length / 3, 0);
const sample = (kind: number, width = 45) => [kind, 0, 0, 80, width, 20, 56];

test("every kind builds, with unit normals that agree with the winding", () => {
  for (let kind = 0; kind < KINDS.length; kind++)
    for (const width of [20, 45, 80]) {
      const { meshes } = built(sample(kind, width), kind * 7 + width, true);
      expect(triangles(meshes)).toBeGreaterThan(10);
      for (const mesh of meshes.values()) {
        const { vertices: v, indices } = mesh.build([0, 0, 0]);
        for (let i = 0; i < indices.length; i += 3) {
          const [a, b, c] = [0, 1, 2].map((k) => {
            const at = indices[i + k]! * VERTEX_FLOATS;
            return v.subarray(at, at + VERTEX_FLOATS);
          });
          const e = [0, 1, 2].map((k) => b![k]! - a![k]!);
          const f = [0, 1, 2].map((k) => c![k]! - a![k]!);
          const n = [0, 1, 2].map(
            (k) => e[(k + 1) % 3]! * f[(k + 2) % 3]! - e[(k + 2) % 3]! * f[(k + 1) % 3]!,
          );
          expect(Math.hypot(a![3]!, a![4]!, a![5]!)).toBeCloseTo(1, 5);
          expect(n[0]! * a![3]! + n[1]! * a![4]! + n[2]! * a![5]!).toBeGreaterThan(0);
        }
      }
    }
});

test("walls face away from the house and show whole bays and storeys", () => {
  const { meshes } = built(sample(0), 3, false);
  const walls = [...meshes].filter(([stuff]) => stuff.startsWith("wall"));
  expect(walls.length).toBe(1);
  const { vertices: v } = walls[0]![1].build([0, 0, 0]);
  let windows = 0;
  for (let at = 0; at < v.length; at += VERTEX_FLOATS) {
    expect(v[at]! * v[at + 3]! + v[at + 2]! * v[at + 5]!).toBeGreaterThan(0);
    // Lower u is the blank pier that gables of plaster sample.
    if (v[at + 6]! <= 0.1) continue;
    windows++;
    expect(v[at + 6]! * 2).toBeCloseTo(Math.round(v[at + 6]! * 2), 5);
    expect(v[at + 7]! * 2).toBeCloseTo(Math.round(v[at + 7]! * 2), 5);
  }
  expect(windows).toBeGreaterThan(0);
});

describe.each(CIRCUITS.map((it) => [it.folder]))("%s", (folder) => {
  const country = gunzipSync(
    readFileSync(new URL(`../../../public/${folder}/country.bin`, import.meta.url)),
  );
  const { houses, pylons } = JSON.parse(
    country.subarray(8, 8 + country.readUInt32LE(4)).toString(),
  ) as { houses: number[][]; pylons: number[][] };

  test("no roof hangs lower than the eaves less the overhang", () => {
    houses.forEach((row, i) => {
      const { house, ground, meshes } = built(row, i, true);
      for (const [stuff, mesh] of meshes) {
        if (!stuff.startsWith("roof")) continue;
        const { vertices: v } = mesh.build([0, 0, 0]);
        for (let at = 1; at < v.length; at += VERTEX_FLOATS)
          expect(v[at]!).toBeGreaterThanOrEqual(ground.floor + house.eaves - 0.9 - 1e-4);
      }
    });
  });

  test("the real villages stay within the triangle budget", () => {
    let near = 0;
    let far = 0;
    houses.forEach((row, i) => {
      near += triangles(built(row, i, true).meshes);
      const plain = triangles(built(row, i, false).meshes);
      if (KINDS[row[0]!] !== "church") expect(plain, `row ${i}: ${row}`).toBeLessThanOrEqual(24);
      far += plain;
    });
    console.log(`houses: ${near} triangles detailed, ${far} plain`);
    expect(near).toBeLessThan(160_000);
  });

  test.runIf(pylons.length > 12)("pylons form a chain without long spans", () => {
    const spans = chainPylons(pylons);
    expect(spans.length).toBeGreaterThan(10);
    expect(spans[0]![0][0]).toBe(Math.min(...pylons.map((p) => p[0]!)));
    for (const [a, b] of spans)
      expect(Math.hypot(b[0] - a[0], b[1] - a[1])).toBeLessThanOrEqual(500);
  });
});

test("cables sag between their ends and carry radius and spacing", () => {
  const meshes = buildSpan([0, 40, 0], [300, 40, 0], 0.03, 5);
  const { vertices: v } = meshes.build([0, 0, 0]);
  let low = Infinity;
  for (let at = 0; at < v.length; at += VERTEX_FLOATS) {
    low = Math.min(low, v[at + 1]!);
    expect(v[at + 6]).toBeCloseTo(0.03);
    expect(v[at + 7]).toBe(5);
  }
  expect(low).toBeGreaterThan(28);
  expect(low).toBeLessThan(36);
});
