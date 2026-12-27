import { expect, test } from "vite-plus/test";
import { box as boxMesh, coarsen, cylinder, Mesher, plane, sphere, type V3 } from "./meshes";
import { meshProblem } from "./meshcheck";

/** Signed volume: positive when a closed surface faces outward. */
function volume(m: Mesher): number {
  const { vertices: v, indices } = m.build();
  let sum = 0;
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((i) => {
      const o = (indices[t + i] ?? 0) * 8;
      return [v[o] ?? 0, v[o + 1] ?? 0, v[o + 2] ?? 0];
    }) as unknown as [V3, V3, V3];
    sum +=
      a[0] * (b[1] * c[2] - b[2] * c[1]) +
      a[1] * (b[2] * c[0] - b[0] * c[2]) +
      a[2] * (b[0] * c[1] - b[1] * c[0]);
  }
  return sum / 6;
}

const shapes: Record<string, [(m: Mesher) => void, number, number]> = {
  box: [(m) => m.box([3, 1, 2], [1, 2, 3], 0, 0.4), 48, 0.01],
  "chamfered box": [(m) => m.box([0, 5, 0], [1, 1, 1], 0.1), 7.8, 0.1],
  pipe: [
    (m) =>
      m.pipe(
        [
          [0, 0, 0],
          [2, 0, 0],
          [2, 0, 3],
        ],
        0.1,
        24,
      ),
    Math.PI * 0.01 * 5,
    0.01,
  ],
  lathe: [
    (m) =>
      m.lathe(
        [
          [-1, 0],
          [-1, 1],
          [1, 1],
          [1, 0],
        ],
        64,
        [4, 0, 0],
        "x",
      ),
    Math.PI * 2,
    0.02,
  ],
  "lathe y": [
    (m) =>
      m.lathe(
        [
          [-1, 0],
          [-1, 1],
          [1, 1],
          [1, 0],
        ],
        64,
        [4, 0, 0],
        "y",
      ),
    Math.PI * 2,
    0.02,
  ],
  prism: [
    (m) =>
      m.prism(
        [
          [0, 0],
          [2, 0],
          [0, 1],
        ],
        [1, 1, 1],
        [1, 0, 0],
        [0, 1, 0],
        0.5,
      ),
    1,
    0.01,
  ],
};

for (const [name, [make, expected, slack]] of Object.entries(shapes)) {
  test(`${name} is closed and faces outward`, () => {
    const m = new Mesher();
    make(m);
    expect(meshProblem(m.build())).toBe(null);
    expect(meshProblem(m.build(40))).toBe(null);
    expect(Math.abs(volume(m) - expected)).toBeLessThan(slack);
    const mirrored = new Mesher();
    mirrored.append(m, { at: [1, 2, 3], yaw: 1 }, true);
    expect(Math.abs(volume(mirrored) - expected)).toBeLessThan(slack);
  });
}

test("crease keeps hard edges and smooths soft ones", () => {
  const m = new Mesher();
  m.box([0, 0, 0], [1, 1, 1]);
  expect(m.build(40).vertices.length / 8).toBe(24);
  const round = new Mesher();
  round.lathe(
    [
      [-1, 1],
      [1, 1],
    ],
    24,
    [0, 0, 0],
    "x",
  );
  expect(round.build(40).vertices.length / 8).toBeLessThan(24 * 2 + 12);
});

const count = (draw: (m: Mesher) => void): number => {
  const m = new Mesher();
  draw(m);
  return m.triangles;
};
const tube = (n: number): number =>
  count((m) =>
    m.pipe(
      [
        [0, 0, 0],
        [0, 1, 0],
      ],
      0.1,
      n,
    ),
  );
const box = (bevel: number): number => count((m) => m.box([0, 0, 0], [1, 1, 1], bevel));

test("coarse meshes have fewer sides and no tiny bevels, squares stay square", () => {
  const [round, square, fine, thick] = [tube(20), tube(4), box(0.002), box(0.02)];
  coarsen(true);
  try {
    expect(tube(20)).toBeLessThan(round * 0.7);
    expect(tube(4)).toBe(square);
    expect(box(0.002)).toBe(12);
    expect(box(0.02)).toBe(thick);
  } finally {
    coarsen(false);
  }
  expect(box(0.002)).toBe(fine);
});

const extent = (v: Float32Array): number[] =>
  [0, 1, 2].flatMap((axis) => {
    const all = Array.from(v).filter((_, i) => i % 8 === axis);
    return [Math.min(...all), Math.max(...all)];
  });

test("the ready shapes are sound, as large as asked and centred", () => {
  for (const [mesh, size] of [
    [boxMesh(2, 4, 6), [-1, 1, -2, 2, -3, 3]],
    [boxMesh(2, 4, 6, 0.1), [-1, 1, -2, 2, -3, 3]],
    [sphere(2), [-2, 2, -2, 2, -2, 2]],
    [cylinder(1, 3), [-1, 1, -1.5, 1.5, -1, 1]],
    [plane(4, 6), [-2, 2, 0, 0, -3, 3]],
  ] as const) {
    expect(meshProblem(mesh)).toBeNull();
    extent(mesh.vertices).forEach((v, i) => expect(v).toBeCloseTo(size[i]!, 5));
  }
});
