/** The paved ground of pits and paddock with its painted lines, in the same formulas as the pit lane that cars drive on. */
import type { MeshData } from "@vektor/engine";
import type { Road } from "@vektor/formula-wasm";
import { strip } from "@vektor/racing";
import type { Stuff } from "./kit";
import { cast, paint } from "./kit";
import { sign, type Venue, wallAt } from "./plan";

const TARMAC = { ...cast([0.17, 0.17, 0.178]), porosity: 0.8 };
const LANE = { ...cast([0.105, 0.105, 0.112]), porosity: 0.8 };
const LINE = paint([0.7, 0.7, 0.68], 0.6);
const STOP = paint([0.75, 0.42, 0.02], 0.6);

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
  return made;
}
