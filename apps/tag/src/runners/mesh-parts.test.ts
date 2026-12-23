import { expect, test } from "vite-plus/test";
import { Mesher } from "@vektor/shell";
import { band, blade, buildPart, hull, loft, PARTS, slit } from "./mesh-parts";

/** Six times the volume inside: positive when the faces look outwards. */
function volume({ vertices, indices }: { vertices: Float32Array; indices: Uint32Array }): number {
  let sum = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => indices[i + k]! * 8) as [number, number, number];
    const v = (o: number, k: number): number => vertices[o + k]!;
    sum +=
      v(a, 0) * (v(b, 1) * v(c, 2) - v(b, 2) * v(c, 1)) +
      v(a, 1) * (v(b, 2) * v(c, 0) - v(b, 0) * v(c, 2)) +
      v(a, 2) * (v(b, 0) * v(c, 1) - v(b, 1) * v(c, 0));
  }
  return sum;
}

test("every part has unit normals, faces outwards, and a runner stays in budget", () => {
  let triangles = 0;
  for (const name of PARTS) {
    const part = buildPart(name);
    const meshers = [part.shell, part.dark, part.visor].filter((m) => m !== undefined);
    const paired = ["upperArm", "forearm", "thigh", "shin", "foot"].includes(name) ? 2 : 1;
    for (const m of meshers) {
      if (name !== "openHand") triangles += m.triangles * paired;
      const data = m.build(38);
      for (let v = 0; v < data.vertices.length; v += 8) {
        const [x, y, z] = data.vertices.subarray(v + 3, v + 6);
        expect(Math.hypot(x!, y!, z!)).toBeCloseTo(1, 4);
      }
    }
  }
  for (const m of [band(), blade()]) expect(volume(m.build())).toBeGreaterThan(0);
  triangles += slit().triangles + band().triangles * 4 + blade().triangles * 3;
  expect(triangles).toBeGreaterThan(6000);
  expect(triangles).toBeLessThan(14000);
});

test("a loft faces outwards whichever way its sections go", () => {
  for (const [a, b] of [
    [0, 1],
    [1, 0],
  ]) {
    const m = new Mesher();
    loft(
      m,
      [
        [a!, 0.5, 0.5],
        [b!, 0.5, 0.5],
      ],
      16,
      2,
    );
    const data = m.build(38);
    expect(volume(data) / 6).toBeCloseTo(Math.PI / 4, 1);
  }
});

test("the outline hull is wound inside out and stands off the mesh", () => {
  const m = new Mesher();
  loft(
    m,
    [
      [0, 0.5, 0.5],
      [1, 0.5, 0.5],
    ],
    16,
    2,
  );
  const data = hull([m], 0.05);
  expect(volume(data)).toBeLessThan(-volume(m.build()));
});
