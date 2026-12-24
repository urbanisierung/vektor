import { RANGES, TILE, WHOLE } from "@vektor/newyork";
import { expect, it } from "vite-plus/test";
import { ringOf, ringsFor } from "./stream";

const rings = ringsFor(1);

it("keeps a tile's ring until it is well past the border", () => {
  const [near = 0] = rings;
  expect(ringOf(rings, near - 100, -1)).toBe(0);
  expect(ringOf(rings, near + 100, -1)).toBe(1);
  expect(ringOf(rings, near + 100, 0)).toBe(0);
  expect(ringOf(rings, near + 1100, 0)).toBe(1);
  expect(ringOf(rings, near - 100, 1)).toBe(1);
  expect(ringOf(rings, near - 600, 1)).toBe(0);
  expect(ringOf(rings, 90000, 3)).toBe(-1);
});

it("has every shape there before it is seen, on every tier", () => {
  // The corner of a tile that is only just kept in its old ring.
  const late = 500 + (TILE * Math.SQRT2) / 2;
  for (const reach of [0.6, 1])
    [WHOLE, RANGES[1], RANGES[2]].forEach((seen, i) =>
      expect(ringsFor(reach)[i]! - late).toBeGreaterThan(seen * reach),
    );
});
