import { describe, expect, it } from "vite-plus/test";

type V = [number, number, number];
const add = (a: V, b: V, s = 1): V => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const dot = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const CORE = 0.05;

/** Port of `line_irradiance` in common.wgsl; keep the two alike. */
function lineIrradiance(a: V, axis: V, len: number): V {
  const x0 = dot(a, axis);
  const x1 = x0 + len;
  const w = add(a, axis, -x0);
  const h2 = Math.max(dot(w, w), CORE * CORE);
  const r0 = Math.sqrt(x0 * x0 + h2);
  const r1 = Math.sqrt(x1 * x1 + h2);
  const sum = x0 + x1;
  const across =
    x0 * x1 > 0 ? sum / (r0 * r1 * (x1 * r0 + x0 * r1)) : (x1 / r1 - x0 / r0) / (h2 * len);
  const along = sum / (r0 * r1 * (r0 + r1));
  return add([w[0] * across, w[1] * across, w[2] * across], axis, along);
}

function numeric(a: V, axis: V, len: number, steps = 20_000): V {
  let out: V = [0, 0, 0];
  for (let i = 0; i < steps; i++) {
    const q = add(a, axis, ((i + 0.5) / steps) * len);
    out = add(out, q, 1 / Math.hypot(...q) ** 3 / steps);
  }
  return out;
}

const close = (got: V, want: V, relative = 1e-4): void => {
  const error = Math.hypot(...add(got, want, -1));
  expect(error).toBeLessThanOrEqual(relative * Math.hypot(...want) + 1e-12);
};

const X: V = [1, 0, 0];

describe("line irradiance", () => {
  it("matches numeric integration beside, past and close to a tube", () => {
    for (const a of [
      [-0.7, 2, 0],
      [3, 1, -2],
      [-9, 0.5, 0.5],
      [-1, 0.06, 0],
      [0.4, 0, 0.3],
    ] as V[]) {
      close(lineIrradiance(a, X, 1.4), numeric(a, X, 1.4));
    }
  });

  it("equals a point light of the same colour from far away", () => {
    const centre: V = [30, 40, 120];
    const d = Math.hypot(...centre);
    const point: V = [centre[0] / d ** 3, centre[1] / d ** 3, centre[2] / d ** 3];
    close(lineIrradiance(add(centre, X, -0.7), X, 1.4), point, 1e-4);
  });

  it("is finite and continuous on the axis and through the tube", () => {
    for (const x of [-3, -1.4, -0.7, 0, 0.5]) {
      const on = lineIrradiance([x, 0, 0], X, 1.4);
      expect(on.every(Number.isFinite)).toBe(true);
      // A small step aside, a small change: the core bounds the slope.
      const beside = lineIrradiance([x, 1e-6, 0], X, 1.4);
      expect(Math.hypot(...add(beside, on, -1))).toBeLessThan(1e-2);
    }
    // Where the two forms of the formula meet.
    close(lineIrradiance([-1e-7, 1, 0], X, 1.4), lineIrradiance([1e-7, 1, 0], X, 1.4), 1e-5);
  });
});
