/** Parliament (Theophil Hansen, 1883): Greek portico of eight columns over a great ramp, quadrigas, Pallas Athena 5.5 m in front. */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import { rect, type V3 } from "@vektor/shell/shape";
import { balustrade, columns, group } from "@vektor/hudson/landmarks/parts";
import { FACE_X, FACE_Y, figure, pediment, quadriga, row } from "./north-parts";

/** The axis of symmetry and the map's fronts: the middle block, the wings, the corner pavilions. */
const [CX, MID, WING, END] = [3, -45.5, -36.6, -41.1];

function portico(kit: Kit): void {
  const stone = kit.both("floodStone");
  const cream = kit.both("floodCream");
  // The podium with its doors, and the wall of the hall behind the columns.
  stone.walls(rect(CX, -48.4, 29, 5.4), { from: 0, to: 7.6 });
  cream.walls(rect(CX, -48.5, 30, 6), { from: 7.6, to: 8.3, bottom: true });
  for (let i = -3; i <= 3; i++) {
    kit.near("roomWarm").box([CX + i * 3.5, 2.6, -51.15], [1.5, 3.8, 0.1]);
    kit.near("floodCream").box([CX + i * 3.5, 4.8, -51.3], [2.2, 0.45, 0.4]);
  }
  kit.near("floodStoneDim").box([CX, 13.8, MID - 0.4], [27, 11, 0.2]);
  for (let i = -3; i <= 3; i++) {
    const high = i ? 6 : 7.6;
    kit.near("roomWarm").box([CX + i * 3.5, 8.4 + high / 2, MID - 0.55], [1.7, high, 0.1]);
    kit.near("floodStoneMid").box([CX + i * 3.5, 8.7 + high, MID - 0.6], [2.4, 0.5, 0.3]);
  }
  const feet = Array.from({ length: 8 }, (_, i): V3 => [CX + (i - 3.5) * 3.6, 8.3, -49.6]);
  columns(kit, feet, 11, 0.72, "floodMarble", 12);
  cream.walls(rect(CX, -48, 28.6, 5.2), { from: 19.3, to: 20.4, bottom: true });
  kit.near("floodStoneMid").walls(rect(CX, -48, 28, 4.8), { from: 20.4, to: 21.5 });
  cream.walls(rect(CX, -48.1, 29.6, 5.8), { from: 21.5, to: 22.1, bottom: true });
  pediment(kit, [CX, 22.2, -50.6], 29, 6, 5, 13);
  for (const [x, y] of [
    [-14.4, 22.4],
    [0, 28.4],
    [14.4, 22.4],
  ] as const)
    figure(kit, [CX + x, y, -50.4], 3, "floodMarble", 7);
}

/** The ramp that climbs from one side to the portico. */
function ramp(kit: Kit, side: number): void {
  const x = (d: number): number => CX + side * d;
  const [foot, head, high] = [40, 14.5, 7.6];
  kit.both("floodStone").plate(
    [
      [x(foot), 0],
      [x(head), high],
      [x(head), 0],
    ],
    [],
    [0, 0, -49.2],
    FACE_X,
    FACE_Y,
    3.8,
  );
  for (const z of [-51, -47.5]) {
    kit.both("floodCream").bar([x(foot), 0.9, z], [x(head), high + 0.9, z], 0.5, 0.4, true);
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      kit
        .near("floodStone")
        .box([x(foot + (head - foot) * t), high * t + 0.45, z], [0.35, 0.9, 0.35], false);
    }
  }
  // Two seated historians and a horse tamer at the foot.
  group(kit, [x(foot + 1.6), 0, -50], [2.4, 4.4, 2], 2, "floodStone");
  for (const d of [19, 25.5, 32]) {
    const y = high * ((foot - d) / (foot - head)) + 0.9;
    figure(kit, [x(d), y, -51], 2.2, "floodMarble", 6);
  }
}

function wings(kit: Kit, side: number): void {
  const x = (d: number): number => CX + side * d;
  const cream = kit.both("floodCream");
  // Colonnade in front of the wing, windows lit between.
  kit.near("floodStoneMid").walls(rect(x(35.5), WING - 0.9, 42, 1.8), { from: 0, to: 6 });
  const feet = Array.from({ length: 12 }, (_, i): V3 => [x(16 + i * 3.55), 6, WING - 1.2]);
  columns(kit, feet, 8.4, 0.46, "floodMarble", 10);
  cream.walls(rect(x(35.5), WING - 0.9, 43, 2), { from: 14.4, to: 15.4, bottom: true });
  kit.both("floodStoneMid").walls(rect(x(35.5), WING - 0.7, 43, 1.8), { from: 15.4, to: 17.6 });
  cream.walls(rect(x(35.5), WING - 0.9, 43.4, 2.4), { from: 17.6, to: 18.2, bottom: true });
  for (let i = 0; i < 11; i++)
    kit.near("roomWarm").box([x(17.8 + i * 3.55), 10, WING - 0.35], [1.5, 4.6, 0.1]);
  row(kit, [x(16), 18.2, WING - 1], [x(55), 18.2, WING - 1], 11, 2.5);
  // The corner pavilion with its small temple front.
  const at = x(64.4);
  kit.both("floodStone").walls(rect(at, END - 1, 13.6, 2), { from: 0, to: 6 });
  columns(
    kit,
    [-5.2, -1.9, 1.9, 5.2].map((d): V3 => [at + d, 6, END - 1.2]),
    8.4,
    0.56,
    "floodMarble",
    10,
  );
  for (const d of [-3.55, 0, 3.55])
    kit.near("roomWarm").box([at + d, 10, END - 0.35], [1.6, 4.6, 0.1]);
  cream.walls(rect(at, END - 1, 13.6, 2.2), { from: 14.4, to: 16, bottom: true });
  pediment(kit, [at, 16.1, END - 2], 13.4, 3.4, 1.8, 7);
  for (const d of [-6.6, 0, 6.6])
    figure(kit, [at + d, d ? 16.4 : 19.6, END - 1.8], 2.4, "floodMarble", 6);
  row(kit, [x(58), 18, -20], [x(58), 18, -34], 4, 2.4);
}

/** Pallas Athena on her column, figures and basins at her feet. */
function athena(kit: Kit): void {
  const at: V3 = [CX, 0, -68];
  kit.both("floodStone").lathe(
    at,
    [
      [0, 8],
      [1, 8],
      [1.1, 7.5],
      [1.15, 6.8],
    ],
    24,
  );
  kit.near("floodWhite").lathe(
    at,
    [
      [1.02, 7.4],
      [1.02, 3.2],
    ],
    24,
  );
  kit.both("floodCream").walls(rect(CX, -68, 4.4, 4.4), { from: 0, to: 3.6 });
  for (const [dx, dz] of [
    [-3, 0],
    [3, 0],
    [0, -3],
    [0, 3],
  ] as const) {
    group(kit, [CX + dx, 1, -68 + dz], [2.4, 2.8, 1.2], 2, "floodStone");
    kit.near("floodCream").lathe(
      [CX + dx * 1.45, 1, -68 + dz * 1.45],
      [
        [0, 0.3],
        [0.7, 0.3],
        [1, 1.3],
        [1.2, 1.25],
      ],
      12,
    );
  }
  kit.both("floodMarble").lathe(
    at,
    [
      [3.6, 1.7],
      [4.2, 1.1],
      [5, 0.75],
      [8.6, 0.65],
      [8.9, 1.2],
      [9.3, 1.25],
    ],
    12,
  );
  // Athena, 5.5 m, golden helmet, spear and the little Victory in her hand.
  kit.both("floodMarble").lathe(
    at,
    [
      [9.3, 1.05],
      [11.5, 0.75],
      [12.7, 0.9],
      [13.5, 0.65],
      [13.8, 0.25],
      [14.2, 0.42],
      [14.5, 0.3],
    ],
    12,
  );
  kit.both("floodGold").lathe(
    at,
    [
      [14.2, 0.5],
      [14.6, 0.48],
      [14.9, 0.2],
      [15.1, 0],
    ],
    10,
  );
  kit.near("floodGold").bar([CX, 14.8, -67.8], [CX, 15.5, -67.3], 0.14, 0.4, true);
  kit.both("floodGold").bar([CX + 1.4, 9.3, -68.4], [CX + 1.4, 16.8, -68.4], 0.14, 0.14, true);
  kit.near("floodMarble").bar([CX + 0.6, 12.8, -68], [CX + 1.4, 12.2, -68.4], 0.3, 0.3, true);
  kit.near("floodMarble").bar([CX - 0.6, 12.8, -68], [CX - 1.3, 12.3, -69.2], 0.3, 0.3, true);
  figure(kit, [CX - 1.3, 12.4, -69.2], 1.3, "floodGold", 6);
}

export const parliament: Model = {
  id: "parliament",
  at: [490, 24.4, -566],
  bearing: 100.9,
  far: 800,
  build(kit) {
    portico(kit);
    for (const side of [-1, 1]) {
      ramp(kit, side);
      wings(kit, side);
    }
    // Quadrigas on the corner blocks of the two chambers.
    for (const [x, y] of [
      [-70, 24],
      [-33.4, 24.6],
      [39.8, 25.1],
      [76.3, 25.2],
    ] as const) {
      kit.near("floodCream").walls(rect(x, -7.3, 7.6, 6), { from: y, to: y + 0.9 });
      quadriga(kit, [x, y + 0.9, -7.6], 1.25);
    }
    // Along the edge of the middle block.
    row(kit, [-10, 23, MID + 0.6], [-7, 23, MID + 0.6], 2, 2.6);
    row(kit, [13, 23, MID + 0.6], [16, 23, MID + 0.6], 2, 2.6);
    for (const x of [-10.6, 16.4]) row(kit, [x, 23, -38], [x, 23, -14], 5, 2.6);
    balustrade(kit, [-10.9, 23, MID + 0.2], [16.7, 23, MID + 0.2], "floodStone");
    athena(kit);
  },
};
