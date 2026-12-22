import type { MeshData } from "@vektor/engine";
import { expect, test } from "vite-plus/test";
import { box, wheel } from "./shapes";

/** Every triangle must wind counter-clockwise seen from the side its normals point to. */
function facesOutward({ vertices, indices }: MeshData): boolean {
  const at = (i: number, o: number): number => vertices[(indices[i] ?? 0) * 8 + o] ?? 0;
  for (let t = 0; t < indices.length; t += 3) {
    const e = (i: number, o: number): number => at(t + i, o) - at(t, o);
    const n = [
      e(1, 1) * e(2, 2) - e(1, 2) * e(2, 1),
      e(1, 2) * e(2, 0) - e(1, 0) * e(2, 2),
      e(1, 0) * e(2, 1) - e(1, 1) * e(2, 0),
    ];
    const dot = n.reduce((sum, v, o) => sum + v * at(t, 3 + o), 0);
    if (dot <= 0) return false;
  }
  return true;
}

test("shapes face outward", () => {
  expect(facesOutward(box(1, 2, 3))).toBe(true);
  expect(facesOutward(wheel(0.34, 0.13))).toBe(true);
});
