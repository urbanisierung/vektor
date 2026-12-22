import { expect, test } from "vite-plus/test";
import { meshProblem } from "./mesh.check";
import { streetKit, streetParking } from "./street";
import type { StreetMaterials } from "./street-kit";

/** Every material its own id. */
function fakeMaterials(): StreetMaterials {
  let next = 0;
  const some = (n: number): number[] => Array.from({ length: n }, () => next++);
  const names = [
    "concrete",
    "asphalt",
    "whitePaint",
    "yellowPaint",
    "plaster",
    "galvanised",
    "darkSteel",
    "glass",
    "tower",
    "beacon",
  ];
  return {
    ...Object.fromEntries(names.map((n) => [n, next++])),
    bands: some(4),
    walls: some(3),
    tones: some(6),
    shops: some(3),
    sky: some(6),
  } as unknown as StreetMaterials;
}

const started = performance.now();
const meshes = streetKit(fakeMaterials()).meshes();
const millis = performance.now() - started;

test("meshes are sound and within budget", () => {
  for (const m of meshes) expect(meshProblem(m.data)).toBe(null);
  const triangles = meshes.reduce((n, m) => n + m.data.indices.length / 3, 0);
  console.log(`street: ${triangles} triangles, ${millis.toFixed(0)} ms, ${meshes.length} meshes`);
  expect(triangles).toBeLessThan(150_000);
});

test("the street stays outside the parapets", () => {
  let inside = 0;
  for (const { data } of meshes) {
    const v = data.vertices;
    for (let o = 0; o < v.length; o += 8) {
      const [x, y, z] = [v[o] ?? 0, v[o + 1] ?? 0, v[o + 2] ?? 0];
      if (Math.abs(x) < 31.99 && Math.abs(z) < 21.99 && y < 20) inside++;
    }
  }
  expect(inside).toBe(0);
});

test("parked cars stand on the road, clear of the garage and each other", () => {
  expect(streetParking.length).toBeGreaterThanOrEqual(8);
  expect(streetParking.length).toBeLessThanOrEqual(12);
  for (const [i, p] of streetParking.entries()) {
    const [x, y, z] = p.at;
    expect(y).toBe(0.66);
    expect(Math.abs(x) > 34.5 || Math.abs(z) > 24.5).toBe(true);
    for (const q of streetParking.slice(i + 1)) {
      expect(Math.hypot(x - q.at[0], z - q.at[2])).toBeGreaterThan(5);
    }
  }
});
