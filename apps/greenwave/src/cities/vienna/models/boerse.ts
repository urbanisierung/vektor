/** Stock Exchange (Theophil Hansen, 1877): white columns over an arcade before red brick, cornices and figures on the corner pavilions. */
import type { Model } from "@vektor/hudson/landmarks/model";
import { rect, type V3 } from "@vektor/shell/shape";
import { balustrade, columns, group, opening } from "@vektor/hudson/landmarks/parts";
import { FACE_X, FACE_Y, figure, row } from "./north-parts";

export const boerse: Model = {
  id: "boerse",
  at: [1090, 14.5, -1339],
  bearing: 325,
  far: 800,
  build(kit) {
    const cream = kit.both("floodCream");
    const xs = Array.from({ length: 7 }, (_, i) => (i - 3) * 4.9);
    // The arcade below, the loggia above.
    for (const [from, to, stuff] of [
      [0, 8.2, "floodStoneMid"],
      [9, 18.8, "floodStone"],
    ] as const) {
      kit.near(stuff).plate(
        [
          [-18, from],
          [18, from],
          [18, to],
          [-18, to],
        ],
        xs.map((x) => opening(x, from + 0.6, 3.2, to - 1)),
        [0, 0, -48.6],
        FACE_X,
        FACE_Y,
        0.5,
      );
      for (const x of xs)
        kit.near("roomWarm").box([x, (from + to) / 2, -48], [3.4, to - from - 1, 0.1]);
      kit.far(stuff).box([0, (from + to) / 2, -48.6], [36, to - from, 0.5], false);
    }
    cream.walls(rect(0, -48.7, 38, 2.4), { from: 8.2, to: 9, bottom: true });
    const feet = Array.from({ length: 8 }, (_, i): V3 => [(i - 3.5) * 4.9, 9, -49.4]);
    columns(kit, feet, 9.8, 0.62, "floodStone", 12);
    cream.walls(rect(0, -48.8, 37.6, 2.6), { from: 18.8, to: 20.2, bottom: true });
    kit.near("floodStoneMid").walls(rect(0, -48.4, 36, 1.6), { from: 20.2, to: 23 });
    cream.walls(rect(0, -48.6, 37, 2.2), { from: 23, to: 23.8, bottom: true });
    balustrade(kit, [-18, 23.8, -49.4], [18, 23.8, -49.4], "floodStone");
    for (const x of [-17.2, -12.25, -7.35, 7.35, 12.25, 17.2])
      figure(kit, [x, 23.8, -49.2], 2.8, "floodMarble", 7);
    group(kit, [0, 23.8, -49], [7, 4.2, 1.6], 3, "floodStone");
    // The attic of the hall behind.
    cream.walls(rect(0, -34.8, 29, 14.2), { from: 35, to: 35.8, bottom: true });
    row(kit, [-13, 35.8, -41.2], [13, 35.8, -41.2], 6, 2.4);
    for (const side of [-1, 1]) {
      // The corner pavilions: three cornices round them, columns upstairs, figures on the corners.
      const x = side * 37.3;
      for (const y of [8.2, 17, 23.4])
        cream.walls(rect(x, -35, 11, 15.6), { from: y, to: y + 0.8, bottom: true });
      const upper = [-4, -1.4, 1.4, 4].map((d): V3 => [x + d, 9, -43]);
      columns(kit, upper, 8, 0.4, "floodStone", 10);
      for (const d of [-2.7, 0, 2.7]) {
        kit
          .near("black")
          .plate(opening(x + d, 0.05, 1.9, 6), [], [0, 0, -42.85], FACE_X, FACE_Y, 0.08);
        kit.near("roomWarm").box([x + d, 12.5, -42.75], [1.4, 5, 0.06]);
      }
      balustrade(kit, [x - 5.3, 24.2, -42.6], [x + 5.3, 24.2, -42.6], "floodStone");
      for (const d of [-5, 5]) group(kit, [x + d, 24.2, -42.4], [1.6, 3.4, 1], 1, "floodCream");
      // Between the pavilion and the middle.
      cream.walls(rect(side * 26.6, -42.6, 10.4, 1.2), { from: 19, to: 19.8, bottom: true });
      row(kit, [side * 23, 19.8, -42.6], [side * 31, 19.8, -42.6], 3, 2.3);
    }
  },
};
