import { UNIT } from "@vektor/newyork";
import { expect, test } from "vite-plus/test";
import { makeTile } from "./tile";

/** One building at (100, 50) with its back to the north, `size` and `look` as in `Building`. */
function one(size: number, look: number): Uint32Array<ArrayBuffer> {
  const words = new Uint32Array(11);
  const floats = new Float32Array(words.buffer);
  floats.set([100, 3, 50, 0, -1], 1);
  words[6] = size;
  words[7] = look;
  floats[8] = 1;
  return words;
}

test("an outline runs clockwise from above, inside its plot, on its ground", () => {
  const tile = makeTile({
    id: 0,
    column: 4,
    row: 4,
    roads: new Uint32Array(0),
    buildings: one(2 | (4 << 8) | (1 << 24), 1 | (2 << 8)),
  });
  const { points, ground } = tile.buildings;
  let area = 0;
  for (let i = 0; i < 4; i++) {
    const [x, z] = [points[i * 2]!, points[i * 2 + 1]!];
    const [u, v] = [points[((i + 1) % 4) * 2]!, points[((i + 1) % 4) * 2 + 1]!];
    area += x * v - u * z;
    expect(Math.abs(x / UNIT - 100)).toBeLessThanOrEqual(8);
    // The front is to the south, where the road is.
    expect(z / UNIT).toBeGreaterThan(50);
  }
  expect(area).toBeGreaterThan(0);
  expect(ground[0]).toBe(30);
});
