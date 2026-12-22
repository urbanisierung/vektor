import { expect, test } from "vite-plus/test";
import { carBody } from "./car-body";
import { carWheel } from "./car-wheel";
import { meshProblem } from "./mesh.check";

test("car meshes are sound, on budget and inside the collider's footprint", () => {
  const parts = Object.entries({ ...carBody(), ...carWheel() });
  let triangles = 0;
  for (const [name, mesher] of parts) {
    for (const crease of [0, 36]) expect(meshProblem(mesher.build(crease)), name).toBe(null);
    if (name !== "tyre" && name !== "rim" && name !== "disc" && name !== "caliper")
      triangles += mesher.triangles;
    else triangles += mesher.triangles * 4;
  }
  expect(triangles).toBeGreaterThan(15_000);
  expect(triangles).toBeLessThan(42_000);
});

test("nothing solid sticks out past the collider by more than a hand", () => {
  const { flame: _, ...solid } = carBody();
  for (const mesher of Object.values(solid)) {
    const { vertices } = mesher.build();
    for (let i = 0; i < vertices.length; i += 8) {
      expect(Math.abs(vertices[i] ?? 0)).toBeLessThan(1.03);
      expect(Math.abs(vertices[i + 2] ?? 0)).toBeLessThan(2.32);
      expect(vertices[i + 1] ?? 0).toBeGreaterThan(-0.56);
    }
  }
});
