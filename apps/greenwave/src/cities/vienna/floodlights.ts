/** The floodlights of the Ring: warm ones low before the walls, so that columns, windows and statues stand out by their own shade. */
import type { V3 } from "@vektor/shell";
import { both, type Flood, flood } from "../../street/floodlights";
import { burgtheater } from "./models/burgtheater";
import { burgtor } from "./models/burgtor";
import { neueBurg } from "./models/heldenplatz";
import { kunsthistorisches, naturhistorisches } from "./models/museums";
import { opera } from "./models/opera";
import { parliament } from "./models/parliament";
import { COLUMN, praterstern } from "./models/praterstern";
import { rathaus } from "./models/rathaus";
import { LIT } from "./models/relit";
import { secession } from "./models/secession";
import { university } from "./models/university";

const WARM = [1, 0.79, 0.52] as const;
const PALE = [1, 0.88, 0.7] as const;
/** Seen across the whole square, and as far as the near shape. */
const FAR = LIT;

export const FLOODS: readonly Flood[] = [
  // The column at the finish.
  ...[0.4, 2.5, 4.6].map((a) => {
    const [x, z] = [COLUMN[0] - 3000, COLUMN[1] + 1600];
    return flood(
      praterstern,
      [x + Math.cos(a) * 9, 0.6, z + Math.sin(a) * 9],
      [x, 13, z],
      PALE,
      2,
      0.55,
      FAR,
    );
  }),
  // Parliament: from low on both sides into the portico, so that each column has a dark flank.
  ...both((s) => [
    flood(parliament, [3 + s * 24, 1, -64], [3 + s * 5, 16, -49.5], PALE, 1.55, 0.55, FAR),
    flood(parliament, [3 + s * 9, 8.8, -51.6], [3 + s * 6, 19, -46], WARM, 1.1, 0.9, FAR),
    ...[20, 32, 44, 55].map((d) =>
      flood(parliament, [3 + s * d, 1, -53], [3 + s * (d + 2), 13, -38], WARM, 1.25, 0.85, FAR),
    ),
    flood(parliament, [3 + s * 60, 1, -54], [3 + s * 64, 14, -42], PALE, 1.3, 0.7, FAR),
  ]),
  flood(parliament, [15, 1, -86], [3, 12.5, -68], PALE, 1.5, 0.36, FAR),
  // The museums: along the main fronts on the square, on the ends that look at the Ring, and up at the domes.
  ...[kunsthistorisches, naturhistorisches].flatMap((museum, i) => {
    const ring = i ? -1 : 1;
    return [
      ...[-74, -50, -27, 0, 27, 50, 74].map((x) =>
        flood(museum, [x, 1, -34], [x + 3, 15, -18], WARM, 1.35, 0.95, FAR),
      ),
      ...[-6, 18, 42].map((z) =>
        flood(museum, [ring * 102, 1, z], [ring * 87, 15, z + 3], WARM, 1.35, 0.95, FAR),
      ),
      ...both((s) => [flood(museum, [s * 22, 28, -15], [s * 4, 46, -3], PALE, 1.5, 0.7, FAR)]),
    ];
  }),
  // The Secession: from both corners across the white front, one up at the golden leaves from the roof.
  ...both((s) => [
    flood(secession, [s * 15, 0.6, -31], [s * 6, 6.5, -18], PALE, 1.35, 0.85, FAR),
    flood(secession, [s * 8, 10, -20], [s * 1, 18, -9], WARM, 1.6, 0.8, FAR),
    flood(secession, [s * 28, 0.6, -8], [s * 15, 6, -1], WARM, 1, 0.9, FAR),
  ]),
  ...[-22, -4.75, 13].map((x) =>
    flood(opera, [x, 0.8, -66], [x + 2, 13, -52], WARM, 1.35, 0.85, FAR),
  ),
  ...both((s) => [
    flood(burgtor, [1 + s * 9, 0.6, -28], [1 + s * 6, 8, -13], WARM, 1.35, 0.85, FAR),
    flood(burgtor, [1 + s * 28, 0.6, -24], [1 + s * 26, 7, -9], WARM, 1.2, 0.85, FAR),
  ]),
  ...(
    [
      [-36, -40, 2],
      [-14, -57, 0],
      [14, -57, 0],
      [37, -40, -2],
    ] as const
  ).map(([x, z, dx]) =>
    flood(burgtheater, [x, 0.6, z], [x * 0.84 + dx, 12, z + 13], WARM, 1.3, 0.85, FAR),
  ),
  ...both((s) => [
    flood(burgtheater, [s * 50, 0.6, -32], [s * 50, 11, -18], WARM, 1.3, 0.95, FAR),
    flood(rathaus, [s * 14, 1, -18], [s * 3, 40, 2], PALE, 1.7, 0.6, FAR),
    flood(rathaus, [s * 9, 34, -4], [s * 2, 74, 4], PALE, 1.6, 0.5, FAR),
    flood(rathaus, [s * 34, 1, -14], [s * 34, 16, 3], WARM, 1.3, 0.9, FAR),
    flood(rathaus, [s * 60, 1, -14], [s * 60, 18, 3], WARM, 1.3, 0.9, FAR),
    flood(university, [1 + s * 14, 1, -36], [1 + s * 6, 17, -20], PALE, 1.4, 0.8, FAR),
    flood(university, [1 + s * 38, 1, -34], [1 + s * 38, 14, -17], WARM, 1.3, 0.95, FAR),
    flood(university, [1 + s * 66, 1, -36], [1 + s * 66, 16, -20], WARM, 1.3, 0.95, FAR),
  ]),
  ...(
    [
      [-45, 60],
      [-46, 30],
      [-32, 2],
      [-20, -30],
    ] as const
  ).map(([x, z]) =>
    flood(neueBurg, [x - 22, 1, z - 6] as V3, [x, 16, z] as V3, WARM, 1.2, 0.95, FAR),
  ),
];
