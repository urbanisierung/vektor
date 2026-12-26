import type { MeshData } from "@vektor/engine";
import { expect, test } from "vite-plus/test";
import { growConifer, growGroup } from "./conifers";

const triangles = (m: MeshData | null): number => (m ? m.indices.length / 3 : 0);
const top = (m: MeshData): number => {
  let y = 0;
  for (let i = 1; i < m.vertices.length; i += 8) y = Math.max(y, m.vertices[i]!);
  return y;
};

test.each(["spruce", "larch"] as const)("a %s is tall, and cheaper with every level", (kind) => {
  const { levels } = growConifer(kind, 0);
  const cost = levels.map((l) => triangles(l.wood) + triangles(l.leaves));
  expect(cost[0]).toBeLessThan(2600);
  expect(cost[1]).toBeLessThan(900);
  expect(cost[2]).toBeLessThan(330);
  for (const { leaves } of levels) {
    expect(top(leaves!)).toBeGreaterThan(23);
    expect(top(leaves!)).toBeLessThan(29);
  }
});

test("shapes differ, and every machine grows the same", () => {
  const leaves = (shape: number) => growConifer("spruce", shape).levels[0]!.leaves!.vertices;
  expect(leaves(1)).not.toEqual(leaves(0));
  expect(leaves(1)).toEqual(leaves(1));
});

test("a group stands on its square, all indices within", () => {
  for (const kind of ["spruces", "mixed", "beeches"] as const) {
    const { wood, leaves } = growGroup(kind);
    for (const { vertices, indices } of [wood, leaves]) {
      expect(Math.max(...indices)).toBeLessThan(vertices.length / 8);
      for (let i = 0; i < vertices.length; i += 8)
        expect(Math.hypot(vertices[i]!, vertices[i + 2]!)).toBeLessThan(18);
    }
  }
});
