import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import { parseAnatomy, setAnatomy } from "./anatomy";
import { mouldAthlete } from "./athlete";
import type { Level } from "./mould";
import { KINDS } from "./person";
import { Region } from "./regions";

setAnatomy(
  parseAnatomy(new Uint8Array(readFileSync(new URL("./anatomy.bin", import.meta.url))).buffer),
);

const BUDGET = [1100, 3800, 17_000] as const;
const LEVELS: readonly Level[] = [0, 1, 2];

describe.each(KINDS.map((_, kind) => kind))("body of kind %i", (kind) => {
  const made = LEVELS.map((level) => mouldAthlete(kind, level));

  it("keeps within the triangles of its level", () => {
    for (const level of LEVELS) {
      const triangles = made[level]!.mesh.indices.length / 3;
      expect(triangles).toBeGreaterThan(BUDGET[level] * 0.6);
      expect(triangles).toBeLessThanOrEqual(BUDGET[level]);
    }
  });

  it("is finite, stands on the ground and has whole weights", () => {
    for (const { mesh, weights } of made) {
      expect(mesh.vertices.every(Number.isFinite)).toBe(true);
      let low = Infinity;
      for (let o = 1; o < mesh.vertices.length; o += 8) low = Math.min(low, mesh.vertices[o]!);
      expect(low).toBeGreaterThanOrEqual(-0.002);
      expect(low).toBeLessThanOrEqual(0.005);
      for (let o = 0; o < weights.length; o += 4)
        expect(weights[o]! + weights[o + 1]! + weights[o + 2]! + weights[o + 3]!).toBe(255);
    }
  });

  it("names a region at every point", () => {
    const known = new Set<number>(Object.values(Region));
    for (const { mesh } of made)
      for (let o = 6; o < mesh.vertices.length; o += 8) {
        const u = mesh.vertices[o]!;
        const region = Math.floor(u / 8);
        expect(known.has(region)).toBe(true);
        expect(Math.abs(u - 8 * region - 4)).toBeLessThan(4);
      }
  });

  it("has every piece of the kit", () => {
    for (const { mesh } of made) {
      const has = new Set<number>();
      for (let o = 6; o < mesh.vertices.length; o += 8) has.add(Math.floor(mesh.vertices[o]! / 8));
      const { shirtFront, shirtBack, sleeve, shorts, sock, boot, sole, skin } = Region;
      for (const r of [shirtFront, shirtBack, sleeve, shorts, sock, boot, sole, skin])
        expect(has.has(r)).toBe(true);
      expect(has.has(Region.glove)).toBe(KINDS[kind]!.gloves);
    }
  });

  it("comes out the same every time", () => {
    expect(mouldAthlete(kind, 1).mesh.vertices).toEqual(made[1]!.mesh.vertices);
  });
});
