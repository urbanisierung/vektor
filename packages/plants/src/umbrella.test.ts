import type { MeshData } from "@vektor/engine";
import { expect, test } from "vite-plus/test";
import { growUmbrella, UMBRELLA } from "./umbrella";

const triangles = (m: MeshData | null): number => (m ? m.indices.length / 3 : 0);

test("a stone pine carries a flat crown on a bare trunk, cheaper with every level", () => {
  const { levels } = growUmbrella(0);
  const cost = levels.map((l) => triangles(l.wood) + triangles(l.leaves));
  expect(cost[0]).toBeLessThan(2000);
  expect(cost[1]).toBeLessThan(900);
  expect(cost[2]).toBeLessThan(330);
  for (const { leaves } of levels) {
    const { vertices } = leaves!;
    let [low, high, wide] = [99, 0, 0];
    for (let i = 0; i < vertices.length; i += 8) {
      low = Math.min(low, vertices[i + 1]!);
      high = Math.max(high, vertices[i + 1]!);
      wide = Math.max(wide, Math.hypot(vertices[i]!, vertices[i + 2]!));
    }
    expect(low).toBeGreaterThan(UMBRELLA.fork);
    expect(high).toBeLessThan(UMBRELLA.height + 1.5);
    expect(wide * 2).toBeGreaterThan(1.7 * (high - low));
  }
});

const crown = (shape: number) => growUmbrella(shape).levels[0]!.leaves!.vertices;
test("shapes differ, and every machine grows the same", () => {
  expect(crown(1)).not.toEqual(crown(0));
  expect(crown(1)).toEqual(crown(1));
});
