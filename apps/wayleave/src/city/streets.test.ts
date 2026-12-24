import { Extra, UNIT } from "@vektor/newyork";
import { Junction, LaidNode, LaidRoad, RoadKind } from "@vektor/wayleave-wasm";
import { expect, test } from "vite-plus/test";
import { streetsOf } from "./streets";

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
  return streetsOf(roads, nodes, 384, 384);
}
/** What waits at the end of the arm that comes from `x`, `z`. */
function ahead(tile: ReturnType<typeof streetsOf>, x: number, z: number): number {
  const { points, sizes, extra } = tile;
  for (let r = 0, first = 0; r < sizes.length; first += sizes[r]!, r++)
    if (points[first * 2] === (x - 384) * UNIT && points[first * 2 + 1] === (z - 384) * UNIT)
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
