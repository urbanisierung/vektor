import { describe, expect, it } from "vite-plus/test";
import { seeded } from "../random";
import type { Face, Model } from "../types";
import { MODELS } from "./index";

const meshes = (m: Model) => [
  ...[...m.parts.values()].map((p) => p.build(0)),
  ...m.sheets.map((s) => s.mesh),
];

function bounds(m: Model) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const { vertices } of meshes(m))
    for (let i = 0; i < vertices.length; i++) {
      expect(Number.isFinite(vertices[i])).toBe(true);
      if (i % 8 > 2) continue;
      min[i % 8] = Math.min(min[i % 8]!, vertices[i]!);
      max[i % 8] = Math.max(max[i % 8]!, vertices[i]!);
    }
  return { min, max };
}

const onBox = (f: Face, min: number[], max: number[]): boolean =>
  f.at.every((v, k) => v >= min[k]! - 0.005 && v <= max[k]! + 0.005);

describe("models", () => {
  for (const [name, maker] of Object.entries(MODELS))
    it(name, () => {
      const model = maker.make({ random: seeded(name), ...maker.sample });
      const { min, max } = bounds(model);
      model.size.forEach((s, k) => expect(Math.abs(max[k]! - min[k]! - s)).toBeLessThan(0.02));
      expect(Math.abs(min[1]!)).toBeLessThan(0.005);
      if (maker.hangs) expect(Math.abs(min[2]!)).toBeLessThan(0.005);
      let triangles = 0;
      for (const part of model.parts.values()) triangles += part.triangles;
      for (const { mesh } of model.sheets) {
        expect(mesh.indices.length / 3).toBeLessThanOrEqual(4096);
        triangles += mesh.indices.length / 3;
      }
      expect(triangles).toBeLessThanOrEqual(7000);
      for (const f of model.faces ?? []) expect(onBox(f, min, max)).toBe(true);
    });
});
