import { Other } from "@vektor/hudson-wasm";
import { expect, test, vi } from "vite-plus/test";

// The shell's index loads the engine with its shaders; the mesher alone needs none of it.
vi.mock("@vektor/shell", () => import("../../../../packages/shell/src/mesh"));

const { airMesh, lampBlink, place } = await import("./air");

test("every kind of the sim has a shape, about as big as the real thing", () => {
  const spans = { heli: 11, light: 11, airliner: 38, blimp: 60, sea: 14 };
  for (const [name, kind] of Object.entries(Other)) {
    const { vertices } = airMesh(kind).body;
    let long = 0;
    for (let i = 0; i < vertices.length; i += 8) {
      long = Math.max(long, Math.abs(vertices[i]!), Math.abs(vertices[i + 2]!));
    }
    const span = spans[name as keyof typeof spans];
    expect(long * 2).toBeGreaterThan(span * 0.8);
    expect(long * 2).toBeLessThan(span * 1.6);
  }
});

test("an aircraft stands where the sim says, turned as it says", () => {
  // A quarter turn about the up axis: the nose, -z, then points towards -x.
  const h = Math.SQRT1_2;
  const floats = new Float32Array([10, 20, 30, 0, h, 0, h, 0]);
  const out = new Float32Array(16);
  place(out, 0, floats, 0);
  expect(Array.from(out.slice(12, 16))).toEqual([10, 20, 30, 1]);
  expect(out[8]).toBeCloseTo(1); // where +z went
  expect(out[10]).toBeCloseTo(0);
});

test("the white lamps flash briefly, each aircraft at its own time", () => {
  let lit = 0;
  for (let i = 0; i < 1000; i++) lit += lampBlink(i / 100, 0) ? 1 : 0;
  expect(lit).toBeGreaterThan(30);
  expect(lit).toBeLessThan(150);
  expect(lampBlink(0, 0)).not.toBe(lampBlink(0, 1));
});
