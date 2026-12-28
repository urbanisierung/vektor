import { expect, test } from "vite-plus/test";
import { compose, invert, lookAt, mat4, multiply, perspective } from "./math";

const project = (m: Float32Array, p: number[]): number[] => {
  const v = [0, 1, 2, 3].map(
    (r) =>
      (m[r] ?? 0) * (p[0] ?? 0) +
      (m[r + 4] ?? 0) * (p[1] ?? 0) +
      (m[r + 8] ?? 0) * (p[2] ?? 0) +
      (m[r + 12] ?? 0),
  );
  return v.map((x) => x / (v[3] ?? 1));
};

test("the camera sees its target in the centre, with reversed depth", () => {
  const vp = multiply(
    mat4(),
    perspective(mat4(), 1, 1.5, 0.1),
    lookAt(mat4(), [3, 4, 5], [1, 1, 1]),
  );
  const [x, y, z] = project(vp, [1, 1, 1]);
  expect(x).toBeCloseTo(0);
  expect(y).toBeCloseTo(0);
  expect(z).toBeCloseTo(0.1 / Math.hypot(2, 3, 4));
  expect(project(vp, [1, 2, 1])[1]).toBeGreaterThan(0); // up is up
});

test("invert undoes a transform", () => {
  const m = mat4();
  compose(m, 0, [1, 2, 3], [0, Math.SQRT1_2, 0, Math.SQRT1_2], [2, 3, 4]);
  const id = multiply(mat4(), invert(mat4(), m), m);
  id.forEach((v, i) => expect(v).toBeCloseTo(i % 5 === 0 ? 1 : 0));
});

test("invert works in place", () => {
  const m = mat4();
  compose(m, 0, [1, 2, 3], [0, Math.SQRT1_2, 0, Math.SQRT1_2], [2, 3, 4]);
  const inverse = invert(mat4(), m);
  expect(invert(m, m)).toEqual(inverse);
});

test("another up turns the picture, straight above included", () => {
  const vp = multiply(
    mat4(),
    perspective(mat4(), 1, 1, 0.1),
    lookAt(mat4(), [0, 0, 0], [0, 5, 0], 0, [0, 0, 1]),
  );
  const [x, y] = project(vp, [0, 5, 0]);
  expect(x).toBeCloseTo(0);
  expect(y).toBeCloseTo(0);
  expect(project(vp, [0, 5, 1])[1]).toBeGreaterThan(0);
  expect(project(vp, [1, 5, 0])[0]).toBeGreaterThan(0);
});
