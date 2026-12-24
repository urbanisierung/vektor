import { expect, test } from "vite-plus/test";
import { figure, NAMES } from "./cast";
import { mouldFigure } from "./figures";

test("everybody can be moulded, near and far, within the budget", () => {
  const sizes: Record<string, number[]> = {};
  const start = performance.now();
  for (const name of NAMES)
    sizes[name] = [0.36, 0.18].map((fine) => {
      const { parts } = mouldFigure(figure(name), fine);
      for (const { mesh } of parts)
        expect(mesh.vertices.every(Number.isFinite), `${name} at ${fine}`).toBe(true);
      return parts.reduce((s, p) => s + p.mesh.indices.length / 3, 0);
    });
  console.log(JSON.stringify(sizes), performance.now() - start);
  for (const [name, [near, far]] of Object.entries(sizes)) {
    expect(near, name).toBeLessThan(32_000);
    expect(far, name).toBeLessThan(11_000);
  }
}, 60_000);
