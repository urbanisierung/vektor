import { cross, dot, sub, type V3 } from "@vektor/shell";
import { expect, test } from "vite-plus/test";
import { Stock } from "./stock";

/** Volume inside: positive when every face looks outwards. */
function volume({ vertices: v, indices }: ReturnType<Stock["build"]>): number {
  const p = (i: number): V3 => [v[i * 8]!, v[i * 8 + 1]!, v[i * 8 + 2]!];
  let sum = 0;
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = [p(indices[i]!), p(indices[i + 1]!), p(indices[i + 2]!)];
    sum += dot(a, cross(b, c)) / 6;
    const n: V3 = [v[indices[i]! * 8 + 3]!, v[indices[i]! * 8 + 4]!, v[indices[i]! * 8 + 5]!];
    expect(dot(cross(sub(b, a), sub(c, a)), n)).toBeGreaterThan(-1e-9);
  }
  return sum;
}

test("beams, boxes and turned pieces are closed and look outwards", () => {
  for (const to of [
    [2, 0, 0],
    [0, 2, 0],
    [0, 0, -2],
    [1, 1, 1],
  ] as const) {
    const stock = new Stock().stand([5, 1, -3], 0.7);
    stock.beam([0, 0, 0], to, 0.2, 0.1, 1, 0);
    expect(volume(stock.build())).toBeCloseTo(0.02 * Math.hypot(...to), 4);
  }
  for (const size of [
    [3, 1, 2],
    [1, 3, 2],
    [1, 2, 3],
  ] as const) {
    const stock = new Stock();
    stock.box([1, 1, 1], size, 1, 0);
    expect(volume(stock.build())).toBeCloseTo(6, 4);
  }
  const turned = new Stock();
  turned.lathe(
    [0, 0, 0],
    [
      [0, 0],
      [0, 1],
      [2, 1],
      [2, 0],
    ],
    48,
    1,
  );
  expect(volume(turned.build())).toBeCloseTo(2 * Math.PI, 1);
});

test("a piece stands where the simulation puts it", () => {
  const stock = new Stock([100, 0, 0]).stand([103, 5, 0], Math.PI / 2);
  // Ahead is -z; a quarter turn to the left makes that -x.
  stock.face(
    [
      [0, 0, -1],
      [1, 0, -1],
      [0, 1, -1],
    ],
    [
      [0, 0],
      [1, 0],
      [0, 1],
    ],
  );
  const [x, y, z] = stock.build().vertices;
  expect([x, y, z].map((v) => Math.round(v! * 1e4) / 1e4 + 0)).toEqual([2, 5, 0]);
});
