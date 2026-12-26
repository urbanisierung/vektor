/**
 * A second roof over one bay of the garages: a thin silver blade on struts that rises from over the pit lane and falls to the paddock.
 * Its front runs aslant, so that ten in a row have a saw's edge. Our own shape.
 */
import type { P2, Shape, V3 } from "@vektor/shell/shape";
import { DARK, type Kit, type Model, sheet, WHITE } from "../kit";
import { LEVEL } from "./pits-garage";

const SKIN = sheet([0.6, 0.63, 0.66]);
const HALF = 9;
const THICK = 0.32;
/** Depth and height of the blade's upper side, front to back; its lip lies `ASLANT` further out at +x. */
const BLADE: readonly P2[] = [
  [-4.6, 13.5],
  [2, 15],
  [11, 15.6],
  [20.5, 14.1],
];
const ASLANT = 2.8;

function blade(top: Shape, below: Shape, edge: Shape, points: readonly P2[]): void {
  const at = (x: number, k: number, down: number): V3 => {
    const [z, y] = points[k]!;
    // Thin at both lips.
    const thick = k === 0 || k === points.length - 1 ? 0.08 : THICK;
    return [x, y - down * thick, k === 0 && x > 0 ? z - ASLANT : z];
  };
  for (let k = 0; k + 1 < points.length; k++) {
    top.face([at(-HALF, k, 0), at(-HALF, k + 1, 0), at(HALF, k + 1, 0), at(HALF, k, 0)]);
    below.face([at(-HALF, k, 1), at(HALF, k, 1), at(HALF, k + 1, 1), at(-HALF, k + 1, 1)]);
    edge.face([at(HALF, k, 1), at(HALF, k, 0), at(HALF, k + 1, 0), at(HALF, k + 1, 1)]);
    edge.face([at(-HALF, k, 1), at(-HALF, k + 1, 1), at(-HALF, k + 1, 0), at(-HALF, k, 0)]);
  }
  const last = points.length - 1;
  edge.face([at(HALF, 0, 1), at(-HALF, 0, 1), at(-HALF, 0, 0), at(HALF, 0, 0)]);
  edge.face([at(-HALF, last, 1), at(HALF, last, 1), at(HALF, last, 0), at(-HALF, last, 0)]);
}

const build =
  (level: number) =>
  (kit: Kit): void => {
    blade(
      kit.of(SKIN),
      kit.of(WHITE),
      kit.of(WHITE),
      level === 2 ? [BLADE[0]!, BLADE[2]!, BLADE[3]!] : BLADE,
    );
    if (level === 2) return;
    const dark = kit.of(DARK);
    for (const x of [-4.5, 4.5]) {
      dark.bar([x, LEVEL.roof, 3], [x, 14.9, 1], 0.16);
      dark.bar([x, LEVEL.roof, 3], [x, 15.1, 6], 0.16);
      dark.bar([x, LEVEL.roof, 16.9], [x, 14.5, 16.9], 0.16);
    }
  };

export const WING: Readonly<Record<string, Model>> = {
  "pits-wing": {
    levels: [
      { to: 200, build: build(0) },
      { to: 600, build: build(1) },
      { to: 3000, build: build(2) },
    ],
  },
};
