/** The globe of the control room. What its screens show are props, see `props/stage-upper.ts`. */
import type { V3 } from "@vektor/shell";
import { mover } from "../furnish";
import type { RoomKit } from "../kit";
import { shine } from "../lamps";
import type { Part } from "./design";

/** Land, very roughly, in 40 columns: first and last column of each stretch, from north to south. */
const LAND: readonly (readonly number[])[] = [
  [4, 9, 12, 15, 21, 23, 27, 36],
  [2, 11, 13, 15, 19, 37],
  [3, 11, 18, 36],
  [5, 11, 18, 34],
  [6, 10, 18, 21, 23, 33],
  [7, 9, 17, 23, 25, 32],
  [8, 10, 17, 24, 27, 28, 30, 32],
  [10, 13, 18, 24, 31, 33],
  [10, 15, 19, 23, 32, 35],
  [10, 15, 20, 23, 34, 34],
  [11, 14, 20, 23, 33, 37],
  [11, 13, 20, 22, 33, 37],
  [11, 12, 21, 21, 36, 36],
  [11, 11],
];

/** The world, as a table with a globe of light that turns above it. */
export function globe(r: RoomKit, [x, y, z]: V3): Part {
  const { darkSteel, plasticBlack, chrome } = r.m;
  const table = (material: typeof chrome, profile: [number, number][]): void =>
    r.mesh(material).lathe(profile, 48, [x, y, z], "y");
  table(darkSteel, [
    [0, 0.42],
    [0.05, 0.4],
    [0.12, 0.2],
    [0.62, 0.22],
    [0.78, 0.78],
    [0.86, 0.8],
    [0.88, 0.78],
    [0.88, 0.62],
  ]);
  table(plasticBlack, [
    [0.86, 0.63],
    [0.86, 0.001],
  ]);
  table(r.kit.glow([0.5, 2.2, 5]), [
    [0.862, 0.6],
    [0.872, 0.6],
    [0.872, 0.575],
    [0.862, 0.575],
  ]);
  table(r.kit.glow([0.3, 1.2, 2.6]), [
    [0.862, 0.12],
    [0.87, 0.11],
    [0.87, 0.001],
  ]);
  const [R, UP] = [0.68, 1.78];
  const on = (lon: number, lat: number, d = R): V3 => [
    Math.sin(lon) * Math.cos(lat) * d,
    Math.sin(lat) * d,
    Math.cos(lon) * Math.cos(lat) * d,
  ];
  // Outside bright, the far side seen from within faint.
  const land = (glow: V3, side: number) =>
    mover(r, r.kit.glow(glow), (m) => {
      LAND.forEach((row, k) => {
        const lat = 1.25 - k * 0.165;
        for (let i = 0; i < row.length; i += 2)
          for (let c = row[i]! * 2; c <= row[i + 1]! * 2 + 1; c++)
            for (const half of [0, 0.0825]) {
              const [lon, at] = [(c / 80) * Math.PI * 2, lat - half];
              const [w, h] = [0.026, 0.026];
              m.face(
                [
                  on(lon - w, at - h),
                  on(lon + w, at - h),
                  on(lon + w, at + h),
                  on(lon - w, at + h),
                ],
                on(lon, at, side),
              );
            }
      });
      for (let i = 0; i < 72; i++)
        for (const lat of [-0.8, 0, 0.8]) {
          const [a, b] = [(i / 72) * Math.PI * 2, ((i + 0.6) / 72) * Math.PI * 2];
          m.face(
            [on(a, lat - 0.004), on(b, lat - 0.004), on(b, lat + 0.004), on(a, lat + 0.004)],
            on(a, lat, side),
          );
        }
    });
  // Toast routes between the three customers, and where they live.
  const routes = mover(r, r.kit.glow([4, 1.5, 0.15]), (m) => {
    const homes = [
      [(19.6 / 40) * Math.PI * 2, 0.75],
      [(9 / 40) * Math.PI * 2, 0.6],
      [(33 / 40) * Math.PI * 2, 0.6],
    ] as const;
    for (const [i, [lon, lat]] of homes.entries()) {
      m.pipe([on(lon, lat), on(lon, lat, R + 0.09)], 0.012, 6);
      const [lon2, lat2] = homes[(i + 1) % 3]!;
      if (i === 1) continue;
      m.pipe(
        Array.from({ length: 21 }, (_, k): V3 => {
          const t = k / 20;
          const lift = R + 0.02 + 0.16 * Math.sin(t * Math.PI);
          return on(lon + (lon2 - lon) * t, lat + (lat2 - lat) * t, lift);
        }),
        0.004,
        5,
      );
    }
  });
  const turning = [land([0.5, 2.4, 4.6], 1), land([0.06, 0.3, 0.62], -1), routes];
  for (const { matrix } of turning) matrix.set([x, y + UP, z], 12);
  shine(
    r,
    [x, y + 1.05, z],
    { tint: [0.15, 0.55, 1], strength: 0.9, range: 6, outer: 1.5 },
    [0, 1, 0],
  );
  return {
    update(_dt, time) {
      const a = time * 0.12;
      for (const { matrix, write } of turning) {
        matrix[0] = matrix[10] = Math.cos(a);
        matrix[8] = Math.sin(a);
        matrix[2] = -matrix[8]!;
        write();
      }
    },
  };
}
