/** The paved ground of pits and paddock with its painted lines, in the same formulas as the pit lane that cars drive on. */
import type { MeshData } from "@vektor/engine";
import type { Road } from "@vektor/formula-wasm";
import { extrude, strip } from "@vektor/racing";
import { Shape } from "@vektor/shell/shape";
import { Print, printed } from "./brands";
import type { Stuff } from "./kit";
import { cast, paint, print } from "./kit";
import { sign, type Venue, wallAt } from "./plan";

const TARMAC = { ...cast([0.095, 0.095, 0.1]), porosity: 0.8 };
const LANE = { ...cast([0.075, 0.075, 0.08]), porosity: 0.8 };
const LINE = paint([0.7, 0.7, 0.68], 0.6);
const STOP = paint([0.75, 0.42, 0.02], 0.6);

const side = (data: MeshData, stuff: Stuff) => ({ ...data, stuff });
const at = (p: Float32Array, up: number): [number, number, number] => [p[0]!, p[1]! + up, p[2]!];

/** The wall between road and pit lane: concrete with a steel rail, boards towards the road. */
function pitWall(road: Road, out: 1 | -1): (MeshData & { stuff: Stuff })[] {
  const { wall, wallD } = road.facts.pit;
  const { length } = road;
  const from = wall[0] > length / 2 ? wall[0] - length : wall[0];
  const to = wall[1];
  const half = 0.13;
  const steps = Math.round((to - from) / 4);
  const made = [
    side(
      extrude(road, from, to, (to - from) / steps, () => wallD, [
        [-half - 0.12, -0.3],
        [-half - 0.12, 0.18],
        [-half, 0.42],
        [-half, 1.02],
        [half, 1.02],
        [half, 0.42],
        [half + 0.12, 0.18],
        [half + 0.12, -0.3],
      ]),
      { ...cast([0.5, 0.49, 0.47]), repeat: [1, 1] },
    ),
    side(
      extrude(road, from, to, (to - from) / steps, () => wallD, [
        [-0.03, 1.02],
        [-0.03, 1.3],
        [0.03, 1.3],
        [0.03, 1.02],
      ]),
      paint([0.5, 0.52, 0.54], 0.4, 0.8),
    ),
  ];
  for (const piece of made)
    if (piece.stuff.repeat)
      for (let i = 0; i < piece.vertices.length; i += 8) {
        piece.vertices[i + 6]! /= 4;
        piece.vertices[i + 7]! /= 4;
      }
  const boards = new Shape([1, 1]);
  for (let s = from + 4, n = 0; s < to - 6; s += 7, n++) {
    const d = wallD - out * (half + 0.02);
    const found = Float32Array.from(road.at([s, d, s + 2.3, d]));
    const ends = [found.subarray(0, 3), found.subarray(8, 11)] as [Float32Array, Float32Array];
    // Seen from the road the way goes to the left, along pits on the left to the right.
    const [a, b] = out > 0 ? ends : [ends[1], ends[0]];
    boards.face(
      [at(b, 0.44), at(a, 0.44), at(a, 1.0), at(b, 1.0)],
      printed(Print.sponsor((n * 3) % 8)),
    );
  }
  return [...made, { ...boards.build(), stuff: print }];
}

/** Heights of the paved ground are those of the wall's foot, all the way across: as `pave` of ground.ts shapes the land. */
export function yardOf(road: Road, { pits }: Venue): (MeshData & { stuff: Stuff })[] {
  const out = sign(pits.side);
  const { from, to, lane, doors, back } = pits;
  const made: (MeshData & { stuff: Stuff })[] = [];
  const add = (
    stuff: Stuff,
    a: number,
    b: number,
    near: number | ((s: number) => number),
    far: number,
    step = 6,
    lift = 0,
  ): void => {
    const edge = typeof near === "number" ? () => near : near;
    const data = strip(road, a, b, step, 2, (s, row) => {
      const d = [edge(s), far];
      if (out < 0) d.reverse();
      row[0] = out * d[0]!;
      row[1] = out * d[1]!;
    });
    // Level across, at the height of the wall's foot.
    const rows = data.vertices.length / 16;
    for (let r = 0; r < rows; r++) {
      const s = a + ((b - a) * r) / (rows - 1);
      const y = road.at([s, out * (wallAt(road, s, pits.side) + 1)])[1]! + lift;
      for (const k of [0, 1]) {
        const o = (r * 2 + k) * 8;
        // Within the wall the road's own ground counts.
        if (Math.abs(data.vertices[o + 6]!) < wallAt(road, s, pits.side)) {
          data.vertices[o + 1]! += lift;
          continue;
        }
        data.vertices.set([0, 1, 0], o + 3);
        data.vertices[o + 1] = y;
      }
    }
    if (stuff.repeat)
      for (let i = 0; i < data.vertices.length; i += 8) {
        data.vertices[i + 6]! /= stuff.repeat[0];
        data.vertices[i + 7]! /= stuff.repeat[1];
      }
    made.push({ ...data, stuff });
  };
  const wall = (s: number): number => wallAt(road, s, pits.side) + 0.25;
  add(LANE, from, to, wall, doors + 1);
  add(TARMAC, from, to, doors + 1, back);
  const [first, last] = [pits.first - pits.bay / 2, pits.first + 9.5 * pits.bay];
  // Fast lane, then the working lane, a box for every team.
  add(LINE, from, to, lane + 2.25, lane + 2.4, 6, 0.012);
  add(LINE, from, to, lane - 2.4, lane - 2.25, 6, 0.012);
  for (let i = 0; i < 10; i++) {
    const s = pits.first + i * pits.bay;
    const box = lane + 5.5;
    for (const d of [-1.35, 1.25]) add(LINE, s - 3.2, s + 3.2, box + d, box + d + 0.1, 6.4, 0.012);
    add(STOP, s + 2.2, s + 2.45, box - 1.25, box + 1.25, 0.25, 0.012);
    add(LINE, s - pits.bay / 2, s - pits.bay / 2 + 0.12, lane + 2.4, doors - 0.3, 0.12, 0.012);
  }
  add(LINE, first - 6, first - 5.7, lane - 2.25, lane + 2.25, 0.3, 0.012);
  add(LINE, last + 24, last + 24.3, lane - 2.25, lane + 2.25, 0.3, 0.012);
  return [...made, ...pitWall(road, out)];
}
