import { describe, expect, it } from "vite-plus/test";
import { meshProblem } from "@vektor/engine/meshes";
import { blob, cone, cut, meet, sculpt, toMesh } from "./sculpt";

describe("sculpting", () => {
  const field = meet(
    0.05,
    blob([0, 0, 0], [0.3, 0.3, 0.3]),
    cone([0, 0.2, 0], 0.1, [0, 0.7, 0], 0.06),
  );
  const body = sculpt(field, [-0.5, -0.5, -0.5], [0.5, 1, 0.5], 0.05);
  it("closes around what it is given", () => {
    const edges = new Map<string, number>();
    for (let i = 0; i < body.index.length; i += 3)
      for (let k = 0; k < 3; k++) {
        const [a, b] = [body.index[i + k]!, body.index[i + ((k + 1) % 3)]!];
        const key = a < b ? `${a} ${b}` : `${b} ${a}`;
        edges.set(key, (edges.get(key) ?? 0) + (a < b ? 1 : -1));
      }
    expect(edges.size).toBeGreaterThan(100);
    expect([...edges.values()].every((n) => n === 0)).toBe(true);
  });
  it("lies on the surface and looks out of it", () => {
    for (let i = 0; i < body.points.length; i += 3) {
      const [x, y, z] = [body.points[i]!, body.points[i + 1]!, body.points[i + 2]!];
      expect(Math.abs(field(x, y, z))).toBeLessThan(0.02);
      const e = 0.02;
      const n = body.normals;
      expect(field(x + n[i]! * e, y + n[i + 1]! * e, z + n[i + 2]! * e)).toBeGreaterThan(
        field(x, y, z),
      );
    }
  });
  it("is cut along a line, not along its triangles", () => {
    const [up, down] = cut(body, (_x, y) => y - 0.1);
    for (let i = 0; i < up.points.length; i += 3) expect(up.points[i + 1]).toBeGreaterThan(0.0999);
    for (let i = 0; i < down.points.length; i += 3) expect(down.points[i + 1]).toBeLessThan(0.1001);
    expect(meshProblem(toMesh(up).mesh)).toBeFalsy();
  });
});
