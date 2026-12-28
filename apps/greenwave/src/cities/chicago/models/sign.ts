/** The city's name, upright in light at the corner of State Street and Lake Street, over a canopy full of bulbs. */
import type { Model } from "@vektor/hudson/landmarks/model";
import type { V3 } from "@vektor/shell";
import { rect } from "@vektor/shell/shape";

/** Strokes in a field of 2 x 4, from below. */
const LETTERS: Record<string, readonly (readonly [number, number, number, number])[]> = {
  C: [
    [2, 4, 0, 4],
    [0, 4, 0, 0],
    [0, 0, 2, 0],
  ],
  H: [
    [0, 0, 0, 4],
    [2, 0, 2, 4],
    [0, 2, 2, 2],
  ],
  I: [[1, 0, 1, 4]],
  A: [
    [0, 0, 0, 4],
    [2, 0, 2, 4],
    [0, 4, 2, 4],
    [0, 1.8, 2, 1.8],
  ],
  G: [
    [2, 4, 0, 4],
    [0, 4, 0, 0],
    [0, 0, 2, 0],
    [2, 0, 2, 2],
    [2, 2, 1.1, 2],
  ],
  O: [
    [0, 0, 0, 4],
    [2, 0, 2, 4],
    [0, 4, 2, 4],
    [0, 0, 2, 0],
  ],
};
const WORD = "CHICAGO";
const [FOOT, STEP, TALL, WIDE] = [7.6, 3.05, 2.1, 1.9];

export const nameSign: Model = {
  id: "name-sign",
  at: [-62.6, 5.9, 488],
  far: 260,
  build(kit) {
    const top = FOOT + STEP * WORD.length + 0.9;
    kit.both("steelRed").walls(rect(0, 0, 3.9, 0.9), { from: FOOT - 0.5, to: top, bottom: true });
    kit.both("floodStone").walls(rect(0, 0, 3, 0.7), { from: top, to: top + 0.7 });
    kit.both("floodStone").walls(rect(0, 0, 1.6, 0.6), { from: top + 0.7, to: top + 1.4 });
    for (const y of [FOOT + 1, FOOT + 11, top - 1])
      kit.near("lineDark").line(
        [
          [1.9, y, 0],
          [3.1, y, 0],
        ],
        0.12,
      );
    for (const side of [-1, 1]) {
      const z = side * 0.52;
      for (const x of [-1.72, 1.72])
        for (let y = FOOT; y < top; y += 0.55) kit.near("lineLampWarm").lamp([x, y, z], 0.07);
      [...WORD].forEach((letter, i) => {
        const low = top - 0.7 - STEP * i - TALL - 0.25;
        for (const [ax, ay, bx, by] of LETTERS[letter]!) {
          // Read from both sides.
          const at = (u: number, v: number): V3 => [
            side * (u / 2 - 0.5) * WIDE,
            low + (v / 4) * TALL,
            z,
          ];
          kit.both("lampWarm").bar(at(ax, ay), at(bx, by), 0.3, 0.12);
        }
      });
    }
    // The canopy over the pavement: rows of bulbs below it, white boards around it.
    kit.both("steelRed").walls(rect(0.2, 5, 5.4, 11), { from: 4.7, to: 6.5, bottom: true });
    kit.both("lampWindow").walls(rect(0.2, 5, 5.56, 11.16), { from: 5, to: 6.1, top: false });
    for (let x = -2.2; x <= 2.6; x += 0.8)
      for (let z = 0; z <= 10; z += 0.8) kit.near("lineLampWarm").lamp([x, 4.64, z], 0.07);
  },
};
