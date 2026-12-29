/** University (Heinrich von Ferstel, 1884), Italian renaissance: loggia and gable on the middle pavilion, the ramp, a lantern on the dome. */
import type { Model } from "@vektor/hudson/landmarks/model";
import { rect, type V3 } from "@vektor/shell/shape";
import { balustrade, columns, group, opening } from "@vektor/hudson/landmarks/parts";
import { FACE_X, FACE_Y, figure, pediment, row } from "./north-parts";

/** The axis of the middle pavilion. */
const CX = 0.8;

export const university: Model = {
  id: "university",
  at: [650, 19.8, -1115],
  bearing: 101,
  far: 800,
  build(kit) {
    const stone = kit.both("floodStone");
    const cream = kit.both("floodCream");
    // Three arches below, on the map's piers.
    kit.near("floodStoneMid").plate(
      [
        [CX - 8.4, 0],
        [CX + 8.4, 0],
        [CX + 8.4, 11.6],
        [CX - 8.4, 11.6],
      ],
      [-4.9, 0, 4.9].map((x) => opening(CX + x, 4.62, 3.4, 10.6)),
      [0, 0, -16.2],
      FACE_X,
      FACE_Y,
      0.5,
    );
    kit.near("roomWarm").box([CX, 8, -15.85], [14.4, 6, 0.06]);
    cream.walls(rect(CX, -16.1, 18, 1.6), { from: 11.6, to: 12.4, bottom: true });
    // The loggia: columns in pairs before three lit arches.
    kit.near("floodStoneDim").plate(
      [
        [CX - 8, 12.4],
        [CX + 8, 12.4],
        [CX + 8, 21.8],
        [CX - 8, 21.8],
      ],
      [-4.9, 0, 4.9].map((x) => opening(CX + x, 13, 3.4, 20.8)),
      [0, 0, -16],
      FACE_X,
      FACE_Y,
      0.3,
    );
    kit.near("roomWarm").box([CX, 17, -15.75], [14.4, 8, 0.04]);
    columns(
      kit,
      [-7.6, -6.4, -2.9, -2, 2, 2.9, 6.4, 7.6].map((x): V3 => [CX + x, 12.4, -16.7]),
      9.4,
      0.4,
      "floodCream",
      10,
    );
    balustrade(kit, [CX - 6, 12.4, -16.9], [CX + 6, 12.4, -16.9], "floodStone");
    cream.walls(rect(CX, -16.3, 18.2, 2), { from: 21.8, to: 23.4, bottom: true });
    pediment(kit, [CX, 23.5, -16.6], 17, 4.6, 1.4, 9);
    for (const [x, y] of [
      [-8.5, 23.8],
      [0, 28.4],
      [8.5, 23.8],
    ] as const)
      figure(kit, [CX + x, y, -16.6], 2.6, "floodMarble", 7);
    // The ramp: a drive up from both sides to the door.
    stone.walls(rect(CX, -18.8, 17, 4.6), { from: 0, to: 4.5 });
    kit.near("black").plate(opening(CX, 0.05, 3.2, 3.8), [], [0, 0, -21.15], FACE_X, FACE_Y, 0.08);
    balustrade(kit, [CX - 8.5, 4.5, -21], [CX + 8.5, 4.5, -21], "floodStone");
    for (const side of [-1, 1]) {
      const x = (d: number): number => CX + side * d;
      stone.plate(
        [
          [x(27), 0],
          [x(8.5), 4.5],
          [x(8.5), 0],
        ],
        [],
        [0, 0, -18.8],
        FACE_X,
        FACE_Y,
        4.6,
      );
      balustrade(kit, [x(27), 0, -21], [x(8.5), 4.5, -21], "floodStone");
      group(kit, [x(27.6), 0, -21], [1.6, 3.6, 1.4], 1, "floodStone");
      // The corner blocks: engaged columns in the upper storey, figures on the edge.
      for (const [a, b] of [
        [40, 49.6],
        [68, 77],
      ] as const) {
        const feet = Array.from({ length: 4 }, (_, i): V3 => {
          return [x(a + (i * (b - a)) / 3), 11.5, -22];
        });
        columns(kit, feet, 9.5, 0.45, "floodCream", 10);
        cream.walls(rect(x((a + b) / 2), -21.9, b - a + 1.4, 1.2), {
          from: 21,
          to: 22.2,
          bottom: true,
        });
        pediment(kit, [x((a + b) / 2), 24.6, -21.4], b - a, 2.6, 0.8, 0);
      }
      row(kit, [x(39), 24.5, -20.6], [x(79), 24.5, -20.6], 11, 2.6);
      row(kit, [x(12), 24.5, -6.8], [x(38), 24.5, -6.8], 6, 2.2);
      balustrade(kit, [x(39), 24.5, -21], [x(79), 24.5, -21], "floodStone");
      // Urns on the corners of the middle block.
      for (const z of [-9, 20]) {
        kit.near("floodCream").lathe(
          [CX + side * 9.6, 32.5, z],
          [
            [0, 0.5],
            [1, 0.3],
            [2.2, 1],
            [3, 0.3],
            [4, 0],
          ],
          8,
        );
      }
    }
    // The lantern of the square dome, with its gilded tip.
    cream.walls(rect(CX, 6, 6, 8), { from: 40.3, to: 41.3 });
    stone.walls(rect(CX, 6, 3.6, 3.6), { from: 41.3, to: 45.4 });
    for (const [x, z, w, d] of [
      [0, -1.85, 1.6, 0.1],
      [0, 1.85, 1.6, 0.1],
      [-1.85, 0, 0.1, 1.6],
      [1.85, 0, 0.1, 1.6],
    ] as const)
      kit.near("lampWarm").box([CX + x, 43.3, 6 + z], [w, 3, d]);
    cream.walls(rect(CX, 6, 4.4, 4.4), { from: 45.4, to: 46, bottom: true });
    kit.both("floodCopperDim").walls(rect(CX, 6, 3.8, 3.8), {
      from: 46,
      to: 48.6,
      into: rect(CX, 6, 0.8, 0.8),
    });
    kit.both("floodGold").lathe(
      [CX, 48.6, 6],
      [
        [0, 0.35],
        [0.7, 0.6],
        [1.3, 0.12],
        [3, 0],
      ],
      8,
    );
  },
};
