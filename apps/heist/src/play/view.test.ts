/** The pure parts of the plan, the markers and the touch stick. */
import { Kind } from "@vektor/heist-wasm";
import { expect, test } from "vite-plus/test";
import { boundsOf, planShapes } from "./map";
import { createProjector } from "./project";
import { stick, STICK_RANGE } from "./touch";

const solids = new Float32Array([
  // ground slab, roof, a wall through both storeys, a door downstairs, a gallery floor
  0,
  -0.2,
  0,
  16,
  0.2,
  12,
  0,
  0,
  0,
  1,
  Kind.marble,
  0,
  0,
  8.2,
  0,
  16,
  0.2,
  12,
  0,
  0,
  0,
  1,
  Kind.wall,
  0,
  0,
  4,
  -12,
  16,
  4,
  0.2,
  0,
  0,
  0,
  1,
  Kind.wall,
  0,
  8,
  1.5,
  0,
  0.1,
  1.5,
  1,
  0,
  0,
  0,
  1,
  Kind.door,
  0,
  -10,
  3.9,
  0,
  6,
  0.1,
  12,
  0,
  0,
  0,
  1,
  Kind.marble,
  0,
]);

test("the plan splits the building at 4 m", () => {
  const bounds = boundsOf(solids, 5);
  expect([bounds.minX, bounds.maxX, bounds.maxZ]).toEqual([-16, 16, 12]);
  expect(bounds.minZ).toBeCloseTo(-12.2);
  const shapes = planShapes(solids, 5).map((s) => [s.storey, s.kind, s.part, s.plate]);
  expect(shapes).toEqual([
    [0, Kind.wall, -1, false],
    [1, Kind.wall, -1, false],
    [0, Kind.door, 0, false],
    [1, Kind.marble, -1, true],
  ]);
});

test("markers are centred, clamped, and keep their side when behind", () => {
  const p = createProjector();
  p.view(
    { position: new Float32Array(3), target: new Float32Array([0, 0, -1]), fov: Math.PI / 2 },
    800,
    600,
  );
  p.point(0, 0, -5, 40, 40, 40);
  expect([p.x, p.y, p.off]).toEqual([400, 300, false]);
  p.point(50, 0, -5, 40, 40, 40);
  expect([p.x, p.y, p.off]).toEqual([760, 300, true]);
  p.point(-1, 0, 5, 40, 40, 40);
  expect([p.x, p.off]).toEqual([40, true]);
});

test("the stick stops at its rim and points up for forward", () => {
  const out = { x: 0, y: 0 };
  stick(0, -STICK_RANGE * 3, out);
  expect(out).toEqual({ x: 0, y: 1 });
  stick(STICK_RANGE / 2, 0, out);
  expect(out.x).toBe(0.5);
});
