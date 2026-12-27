import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, test } from "vite-plus/test";
import { CIRCUITS } from "../circuits";
import { buildShape, SHAPES, shapeOf } from "./city";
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
      if (Math.abs(away - 2048) > 60) expect(Number.isNaN(city!.y[i]!)).toBe(away < 2048);
      expect(SHAPES[city!.kind[i]!]).toBeDefined();
      expect(city!.high[i]!).toBeGreaterThan(2);
      if (city!.high[i]! > 40) towers++;
    }
    expect(towers).toBeGreaterThan(300);
  });
});
