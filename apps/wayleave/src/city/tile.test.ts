import { Extra, UNIT } from "@vektor/newyork";
import { Junction, LaidNode, LaidRoad, RoadKind } from "@vektor/wayleave-wasm";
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
    nodes: new Uint32Array(0),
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

/** A crossroads at (500, 500): two avenue arms that go first, two streets that come to it. */
function crossing(junction: number) {
  const roads = new Uint32Array(4 * LaidRoad.words);
  const floats = new Float32Array(roads.buffer);
  const ends = [
    [400, 500],
    [600, 500],
    [500, 400],
    [500, 600],
  ];
  for (const [i, [x, z]] of ends.entries()) {
    const at = i * LaidRoad.words;
    roads.set([i, i < 2 ? RoadKind.avenue : RoadKind.street, i + 1, 0], at);
    floats.set([x!, z!, (x! + 500) / 2, (z! + 500) / 2, 500, 500], at + LaidRoad.curveF);
    floats[at + LaidRoad.lengthF] = 100;
  }
  const nodes = new Uint32Array(LaidNode.words);
  nodes.set([0, junction | (4 << 8)]);
  nodes.set([0, 1], LaidNode.first);
  return makeTile({ id: 0, column: 4, row: 4, roads, nodes, buildings: new Uint32Array(0) });
}
/** What waits at the end of the arm that comes from `x`, `z`. */
function ahead(tile: ReturnType<typeof makeTile>, x: number, z: number): number {
  const { points, sizes, extra } = tile.roads;
  for (let r = 0, first = 0; r < sizes.length; first += sizes[r]!, r++)
    if (points[first * 2] === x * UNIT && points[first * 2 + 1] === z * UNIT)
      return (extra![r]! >>> Extra.end) & 3;
  throw new Error("no such road");
}

test("streets give way to the larger road, and all stop at lights", () => {
  const major = crossing(Junction.major);
  expect(ahead(major, 400, 500)).toBe(0);
  expect(ahead(major, 500, 400)).toBe(1);
  expect(ahead(crossing(Junction.lights), 400, 500)).toBe(2);
  expect(ahead(crossing(Junction.equal), 500, 400)).toBe(0);
});
