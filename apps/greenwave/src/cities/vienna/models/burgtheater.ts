/** Burgtheater (Semper and Hasenauer, 1888): the bowed middle with two storeys of arches, Apollo and two muses on the attic, long wings. */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import { type P2, rect, type V3 } from "@vektor/shell/shape";
import { balustrade, columns, group, opening, up } from "@vektor/hudson/landmarks/parts";
import { FACE_Y, figure, pediment, row } from "./north-parts";

/** The bowed front, a hand's breadth and more before the map's: corners x, z and the bays between them. */
const BOW: readonly (readonly [number, number, number])[] = [
  [-32.6, -26.8, 2],
  [-25.8, -32.8, 2],
  [-19.8, -36.8, 2],
  [-12, -43, 5],
  [12.4, -43, 2],
  [20.6, -37, 2],
  [26.6, -33, 2],
  [33.2, -26.8, 0],
];

function segment(kit: Kit, [ax, az]: P2, [bx, bz]: P2, bays: number): void {
  const long = Math.hypot(bx - ax, bz - az);
  const u: V3 = [(bx - ax) / long, 0, (bz - az) / long];
  // Inwards, away from the Ring.
  const n: V3 = [-u[2], 0, u[0]];
  const at = (s: number, y: number, deep = 0): V3 => [
    ax + u[0] * s + n[0] * deep,
    y,
    az + u[2] * s + n[2] * deep,
  ];
  const bay = long / bays;
  for (const [foot, top, stuff] of [
    [0, 9, "floodStoneMid"],
    [9.6, 18, "floodCream"],
  ] as const) {
    kit.near(stuff).plate(
      [
        [0, foot],
        [long, foot],
        [long, top],
        [0, top],
      ],
      Array.from({ length: bays }, (_, i) =>
        opening((i + 0.5) * bay, foot + 0.6, bay * 0.62, top - 1.1, 4),
      ),
      at(0, 0),
      u,
      FACE_Y,
      0.45,
    );
    for (let i = 0; i < bays; i++) {
      const s = (i + 0.5) * bay;
      // A plate, not a bar: a standing bar turns with the world, and its edge came through the sashes.
      kit
        .near("roomWarm")
        .plate(opening(s, foot + 0.5, bay * 0.7, top - 1, 4), [], at(0, 0, 0.38), u, FACE_Y, 0.06);
      // Sashes: tall windows of many panes.
      for (const d of [-0.18, 0, 0.18])
        kit
          .near("black")
          .bar(at(s + d * bay, foot + 0.6, 0.3), at(s + d * bay, top - 1.2, 0.3), 0.09, 0.06);
      for (const y of [0.38, 0.72]) {
        const rung = foot + 0.6 + y * (top - foot - 1.8);
        kit
          .near("black")
          .bar(at(s - bay * 0.33, rung, 0.28), at(s + bay * 0.33, rung, 0.28), 0.06, 0.12);
      }
      kit.near("floodCream").bar(at(s, top - 1.5, -0.3), at(s, top - 0.8, -0.3), 0.5, 0.3, true);
    }
    kit.both("floodCream").bar(at(-0.2, top + 0.3), at(long + 0.2, top + 0.3), 1.2, 0.6, true);
  }
  kit.far("floodStone").bar(at(0, 9), at(long, 9), 0.5, 18, true);
  const feet = Array.from({ length: bays }, (_, i): V3 => at(i * bay, 9.6, -0.55));
  columns(kit, feet, 7.8, 0.42, "floodStone", 10);
  balustrade(kit, at(0, 18.6), at(long, 18.6), "floodStone");
  for (let i = 0; i < bays; i++) figure(kit, at(i * bay, 19.4), 2.5, "floodMarble");
}

/** A wing: engaged columns along it, and its pavilion with a small gable at the far end. */
function wing(kit: Kit, side: number): void {
  const x = (d: number): number => side * d;
  const front = -18.7;
  const cream = kit.both("floodCream");
  const feet = Array.from({ length: 9 }, (_, i): V3 => [x(39.6 + i * 2.75), 7.4, front - 0.3]);
  columns(kit, feet, 8.2, 0.38, "floodStone", 10);
  kit.near("floodStoneMid").box([x(50.6), 3.7, front], [23, 7.4, 0.8]);
  for (let i = 0; i < 8; i++) {
    const at = x(41 + i * 2.75);
    kit.near("roomWarm").box([at, 3.4, front - 0.43], [1.3, 3.6, 0.05]);
  }
  cream.walls(rect(x(50.6), front, 23.6, 1.8), { from: 15.6, to: 16.8, bottom: true });
  balustrade(kit, [x(39.5), 19, front], [x(61.8), 19, front], "floodStone");
  row(kit, [x(41), 19, front], [x(60.5), 19, front], 6, 2.3);
  // The end pavilion.
  const c = x(66);
  kit.near("floodStoneMid").walls(rect(c, -19, 7.6, 1.4), { from: 0, to: 7.4 });
  kit.near("black").plate(opening(c, 0.05, 3, 5.4), [], [0, 0, -19.75], [1, 0, 0], FACE_Y, 0.08);
  columns(
    kit,
    [-3.2, -1.6, 1.6, 3.2].map((d): V3 => [c + d, 7.4, -19.2]),
    8.2,
    0.45,
    "floodStone",
    10,
  );
  kit.near("roomWarm").box([c, 11, -18.6], [1.8, 5, 0.1]);
  cream.walls(rect(c, -18.9, 8.2, 2), { from: 15.6, to: 17.2, bottom: true });
  pediment(kit, [c, 17.3, -19.4], 7.8, 2.4, 1.2, 3);
  figure(kit, [c, 19.8, -19.4], 2.8, "floodMarble", 7);
}

export const burgtheater: Model = {
  id: "burgtheater",
  at: [702, 21.4, -810],
  bearing: 280.9,
  far: 800,
  build(kit) {
    for (let i = 0; i + 1 < BOW.length; i++) {
      const [ax, az, bays] = BOW[i]!;
      const [bx, bz] = BOW[i + 1]!;
      segment(kit, [ax, az], [bx, bz], bays);
    }
    for (const side of [-1, 1]) wing(kit, side);
    // The Bacchus frieze round the high attic.
    const attic: readonly P2[] = [
      [-14.8, -16.4],
      [-7.9, -22.3],
      [2.7, -24.9],
      [11.6, -22.4],
      [20.4, -15.8],
    ];
    for (let i = 0; i + 1 < attic.length; i++) {
      const [[ax, az], [bx, bz]] = [attic[i]!, attic[i + 1]!];
      const at = (t: number, y: number, out = 0): V3 => [
        ax + (bx - ax) * t,
        y,
        az + (bz - az) * t - out,
      ];
      kit.both("floodStoneDim").bar(at(0, 31.2), at(1, 31.2), 0.3, 3, true);
      for (const y of [29.5, 33, 34.6])
        kit.both("floodCream").bar(at(0, y, 0.15), at(1, y, 0.15), 0.8, 0.5, true);
      for (let k = 0; k < 7; k++)
        figure(kit, at((k + 0.5) / 7, 29.8, 0.3), k % 2 ? 2.4 : 2.9, "floodMarble");
    }
    // Apollo, a muse at each side.
    const apollo: V3 = [2.7, 34.8, -24.4];
    kit.both("floodCream").walls(rect(2.7, -23.8, 8, 2.4), { from: 34.8, to: 36.2 });
    figure(kit, up(apollo, 1.4), 4.6, "floodGold", 8);
    kit.far("floodGold").box(up(apollo, 3.6), [1.2, 4.4, 0.8]);
    kit.near("floodGold").bar([2.7, 39.4, -24.4], [4, 40.9, -24.4], 0.25, 0.25, true);
    for (const d of [-2.8, 2.8]) group(kit, [2.7 + d, 36.2, -23.8], [1.6, 3.2, 1], 1, "floodCream");
  },
};
