import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, test } from "vite-plus/test";
import { CIRCUITS } from "../circuits";
import { buildShape, dressed, SHAPES, shapeOf } from "./city";
import { readCountry } from "./read";

const flat = SHAPES.flat();

test("every shape stands in the ground and is as large as it says", () => {
  for (const shape of flat)
    for (const level of [0, 1] as const) {
      let [low, high, wide, triangles] = [0, 0, 0, 0];
      for (const mesher of buildShape(shape, level).values()) {
        const { vertices, indices } = mesher.build([0, 0, 0]);
        expect(vertices.every(Number.isFinite)).toBe(true);
        triangles += indices.length / 3;
        for (let i = 0; i < vertices.length; i += 8) {
          low = Math.min(low, vertices[i + 1]!);
          high = Math.max(high, vertices[i + 1]!);
          wide = Math.max(wide, Math.abs(vertices[i]!));
        }
      }
      expect(low).toBeLessThan(-3);
      expect(high).toBeGreaterThanOrEqual(shape.storeys * 2.8 - 0.01);
      expect(high).toBeLessThan(shape.storeys * 2.8 + 5);
      expect(wide).toBeLessThan(shape.long / 2 + 1);
      // Thousands of the plain ones are in view.
      expect(triangles).toBeLessThan(level ? 61 : 1400);
    }
});

test("a building gets a shape of its kind and about its height", () => {
  SHAPES.forEach((shapes, kind) => {
    for (const high of [3, 6, 9, 30, 75]) {
      const shape = flat[shapeOf(kind, high, 12, 34)]!;
      expect(shapes).toContain(shape);
      if (kind === 4 && high > 12) expect(Math.abs(shape.storeys * 2.8 - high)).toBeLessThan(6);
    }
  });
});

test("towers get their glass and lines of light, houses stay", () => {
  const all = dressed({
    glass: [[1, 1, 1]],
    edges: [
      [5, 1, 1],
      [1, 1, 5],
    ],
  });
  expect(all.slice(0, 3)).toEqual(SHAPES.slice(0, 3));
  const high = all[4]!.filter(({ storeys }) => storeys >= 9);
  expect(high.length).toBeGreaterThan(5);
  expect(high.every(({ wall }) => wall === "glass0")).toBe(true);
  expect(all[3]!.some(({ storeys }) => storeys > 20)).toBe(true);
  expect(new Set(all.flat().map(({ edge }) => edge))).toEqual(
    new Set([undefined, "edge0", "edge1"]),
  );
  for (const shape of high) {
    const far = buildShape(shape, 1);
    expect(far.has("glass0")).toBe(true);
    expect(far.has("edge0") || far.has("edge1")).toBe(shape.edge !== undefined);
    const triangles = [...far.values()].reduce((n, m) => n + m.indices.length / 3, 0);
    expect(triangles).toBeLessThan(61);
  }
});

test("glass towers may end in steps, slopes and crowns, as high as before", () => {
  const some = dressed({ glass: [[1, 1, 1]], tops: true })
    .flat()
    .filter(({ top }) => top);
  expect(new Set(some.map(({ top }) => top)).size).toBe(3);
  for (const shape of some) {
    let [low, high] = [0, 0];
    for (const mesher of buildShape(shape, 1).values()) {
      const { vertices } = mesher.build([0, 0, 0]);
      expect(vertices.every(Number.isFinite)).toBe(true);
      for (let i = 1; i < vertices.length; i += 8) {
        low = Math.min(low, vertices[i]!);
        high = Math.max(high, vertices[i]!);
      }
    }
    expect(low).toBeLessThan(-3);
    expect(high).toBeCloseTo(shape.storeys * 2.8, 1);
  }
});

const cities = CIRCUITS.filter(({ look }) => look?.city);
describe.each(cities.map(({ folder }) => [folder]))("%s", (folder) => {
  const bytes = gunzipSync(
    readFileSync(new URL(`../../public/${folder}/country.bin`, import.meta.url)),
  );
  const { city } = readCountry(new Uint8Array(bytes).buffer, 1025);

  test("its buildings are where they can be", () => {
    expect(city!.count).toBeGreaterThan(5000);
    let towers = 0;
    for (let i = 0; i < city!.count; i++) {
      const away = Math.max(Math.abs(city!.x[i]!), Math.abs(city!.z[i]!));
      // Those past the edge of the land bring their ground with them.
      if (Math.abs(away - 2048) > 90) expect(Number.isNaN(city!.y[i]!)).toBe(away < 2048);
      expect(SHAPES[city!.kind[i]!]).toBeDefined();
      expect(city!.high[i]!).toBeGreaterThan(2);
      if (city!.high[i]! > 40) towers++;
    }
    expect(towers).toBeGreaterThan(40);
  });
});
