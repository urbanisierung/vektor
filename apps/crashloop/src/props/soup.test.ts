import { Mesher, type V3 } from "@vektor/shell";
import { expect, test } from "vite-plus/test";
import { upright } from "./geometry";
import { Soup } from "./soup";

/** A table top a metre wide at height 1, a glass pane before it, and many crumbs far away. */
function room(): Soup {
  const solid = new Mesher();
  solid.box([0, 0.98, 0], [0.5, 0.02, 0.5]);
  for (let i = 0; i < 40; i++) solid.box([5 + i, 0, 0], [0.1, 0.1, 0.1], 0.01, i);
  const pane = new Mesher();
  pane.box([0, 1, 2], [1, 1, 0.01]);
  const corners = [...solid.corners, ...pane.corners];
  const clear = Uint8Array.from({ length: corners.length / 9 }, (_, i) =>
    Number(i >= solid.triangles),
  );
  return new Soup(Float32Array.from(corners), clear);
}

test("rays find the first surface, and looks go through glass", () => {
  const soup = room();
  expect(soup.ray([0.1, 2, 0.1], [0, -1, 0], 3)?.far).toBeCloseTo(1);
  expect(soup.ray([0.1, 2, 0.1], [0, -1, 0], 0.9)).toBeNull();
  expect(soup.ray([0.1, 0.98, 0.1], [0, 1, 0], 3)?.back).toBe(true);
  const north: V3 = [0, 0, -1];
  expect(soup.ray([0.1, 0.98, 4], north, 9)?.far).toBeCloseTo(1.99);
  expect(soup.ray([0.1, 0.98, 4], north, 9, true)?.far).toBeCloseTo(3.5);
});

const cup = (y: number, r = 0.05) => upright([-r, y, -r], [r, y + 0.1, r], 0.5);

test("a box clashes with what it cuts and with what is all around it", () => {
  const soup = room();
  expect(soup.clash(cup(1.001))).toBe(false);
  expect(soup.clash(cup(0.95))).toBe(true);
  expect(soup.clash(upright([-0.01, 0.97, -0.01], [0.01, 0.99, 0.01]))).toBe(true);
  expect(soup.clash(upright([-2, 0.5, -2], [2, 1.5, 2]))).toBe(true);
});
