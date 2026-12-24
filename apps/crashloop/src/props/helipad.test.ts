import { expect, test } from "vite-plus/test";
import { helipad } from "./helipad";

test("the pad's sheet faces up out of its square and leaves the corners and the middle free", () => {
  const { vertices, indices } = helipad(2);
  const at = (i: number) => [vertices[i * 8]!, vertices[i * 8 + 1]!] as const;
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [at(indices[i]!), at(indices[i + 1]!), at(indices[i + 2]!)];
    expect((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])).toBeGreaterThan(0);
  }
  for (let i = 0; i < vertices.length; i += 8) {
    const [x, y, u, v] = [vertices[i]!, vertices[i + 1]!, vertices[i + 6]!, vertices[i + 7]!];
    expect(Math.hypot(x, y)).toBeLessThan(0.97);
    expect(u).toBeCloseTo(x / 2 + 0.5);
    expect(v).toBeCloseTo(0.5 - y / 2);
  }
});
