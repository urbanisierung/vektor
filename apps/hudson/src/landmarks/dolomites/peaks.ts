/** The Drei Zinnen and the Cinque Torri. The ground of the map is smooth: the towers stand in it with their feet far below. */
import type { V3 } from "@vektor/shell";
import type { Kit, Model } from "../kit/model";
import { circle, type P2 } from "../kit/shape";
import { noise, rock, type Tower, touchable } from "./rock";

/** From places on the map to the axes of a model. */
const from = ([x, , z]: V3, points: readonly P2[]): P2[] => points.map(([a, b]) => [a - x, b - z]);
function towers(kit: Kit, all: readonly Tower[], far: number): void {
  for (const tower of all) {
    rock(kit, tower);
    rock(kit, tower, "far", far);
    touchable(kit, tower);
  }
}

const ZINNEN: V3 = [10930, 2400, -10980];
const zinne = (x: number, y: number, z: number): V3 => [
  x - ZINNEN[0],
  y - ZINNEN[1],
  z - ZINNEN[2],
];
/** The famous walls look north, the way up is from the south. */
const north = (_: number, z: number): number => 0.62 - 0.55 * z;
const wall = { picture: [400, 520, 20], snow: 330 } as const;
/** The ground south of the towers as the map has it: metres above the sea, every 80 m from (10080, -10960) on. */
const SOUTH: readonly (readonly number[])[] = [
  [
    2550, 2592, 2619, 2671, 2752, 2774, 2716, 2660, 2675, 2729, 2766, 2760, 2709, 2630, 2556, 2496,
    2460,
  ],
  [
    2577, 2636, 2662, 2703, 2790, 2815, 2751, 2683, 2690, 2741, 2774, 2761, 2707, 2626, 2546, 2490,
    2456,
  ],
  [
    2518, 2590, 2651, 2696, 2759, 2782, 2727, 2660, 2652, 2684, 2706, 2696, 2650, 2582, 2515, 2464,
    2430,
  ],
  [
    2446, 2510, 2576, 2633, 2683, 2701, 2658, 2597, 2574, 2584, 2595, 2587, 2561, 2514, 2472, 2430,
    2394,
  ],
  [
    2401, 2435, 2501, 2552, 2591, 2603, 2571, 2498, 2462, 2448, 2435, 2428, 2457, 2435, 2428, 2399,
    2369,
  ],
  [
    2378, 2405, 2425, 2469, 2501, 2510, 2475, 2420, 2403, 2388, 2387, 2381, 2387, 2390, 2395, 2376,
    2354,
  ],
  [
    2338, 2361, 2380, 2401, 2422, 2427, 2390, 2374, 2364, 2347, 2341, 2338, 2336, 2350, 2354, 2349,
    2334,
  ],
  [
    2307, 2319, 2345, 2363, 2372, 2365, 2342, 2332, 2312, 2294, 2282, 2285, 2291, 2303, 2314, 2320,
    2310,
  ],
];
/** Ribs and steps of rock that break out of the rounded slope there. */
function crags(kit: Kit, level: "near" | "far", cell: number): void {
  const [wide, deep] = [Math.round(1270 / cell), Math.round(550 / cell)];
  const rows = Array.from({ length: deep + 1 }, (_, r) =>
    Array.from({ length: wide + 1 }, (_none, i): V3 => {
      const [a, b] = [(i / wide) * 15.99, (r / deep) * 6.99];
      const [k, l] = [Math.floor(a), Math.floor(b)];
      const line = (n: number): number =>
        SOUTH[n]![k]! + (SOUTH[n]![k + 1]! - SOUTH[n]![k]!) * (a - k);
      const ground = line(l) + (line(l + 1) - line(l)) * (b - l);
      const [x, z] = [a * 80, b * 80];
      const sway = noise(x / 90, z / 90, 71) * 24;
      const rib = 1 - 2 * Math.abs(noise((x + sway) / 62, z / 210, 72));
      const small = 1 - 2 * Math.abs(noise((x + sway) / 23, z / 70, 73));
      const edge = Math.min(1, Math.min(i, wide - i, deep - r) / (90 / cell));
      const raw =
        ground -
        11 +
        21 * rib +
        8 * small +
        5 * noise(x / 9, z / 11, 74) +
        12 * noise(x / 170, z / 170, 75);
      // Beds of fourteen metres: a wall, then a shelf.
      const bed = raw / 14 + 0.5 * noise(x / 60, 0.5, 76);
      const part = bed - Math.floor(bed);
      const stepped = raw + 14 * (Math.min(1, Math.max(0, (part - 0.35) / 0.3)) - part) * 0.8;
      return [x + 10080 - ZINNEN[0], stepped - 45 * (1 - edge) - ZINNEN[1], z - 10960 - ZINNEN[2]];
    }),
  );
  kit[level]("dolomite").grid(rows.toReversed(), (r, i) => {
    const [x, y, z] = rows[deep - r]![i]!;
    return [x / 400, (0.8 * z - y) / 520 + 0.35];
  });
}
const zinnen: Model = {
  id: "drei-zinnen",
  at: ZINNEN,
  far: 6500,
  build(kit) {
    crags(kit, "near", 9.5);
    crags(kit, "far", 55);
    towers(
      kit,
      [
        {
          ...wall,
          outline: from(ZINNEN, [
            [10748, -11145],
            [10790, -11212],
            [10930, -11228],
            [11055, -11200],
            [11092, -11130],
            [11080, -11000],
            [11020, -10890],
            [10900, -10850],
            [10785, -10900],
            [10745, -11040],
          ]),
          foot: -110,
          ridge: [zinne(10868, 2965, -11062), zinne(10960, 2999, -11040)],
          steep: north,
          rough: 15,
          step: 5,
          jag: 22,
          beds: 39,
          columns: 92,
          seed: 3,
        },
        {
          ...wall,
          outline: from(ZINNEN, [
            [10285, -11050],
            [10330, -11135],
            [10440, -11185],
            [10560, -11178],
            [10665, -11135],
            [10690, -11040],
            [10660, -10930],
            [10570, -10830],
            [10440, -10805],
            [10325, -10870],
            [10278, -10970],
          ]),
          foot: -110,
          ridge: [zinne(10412, 2928, -11000), zinne(10570, 2973, -10985)],
          steep: north,
          rough: 16,
          step: 6,
          jag: 24,
          beds: 38,
          columns: 92,
          seed: 11,
        },
        {
          ...wall,
          outline: from(ZINNEN, [
            [11128, -11060],
            [11150, -11105],
            [11195, -11115],
            [11232, -11080],
            [11242, -11020],
            [11215, -10960],
            [11160, -10945],
            [11128, -10990],
          ]),
          foot: -60,
          ridge: [zinne(11180, 2849, -11045), zinne(11196, 2857, -11035)],
          steep: (_, z) => 0.9 - 0.2 * z,
          scale: 0.7,
          rough: 10,
          step: 3.5,
          jag: 8,
          beds: 32,
          columns: 56,
          seed: 23,
        },
        ...(
          [
            [11146, 2768, -11072, 24, 31],
            [11264, 2792, -11008, 27, 37],
            [11310, 2706, -10950, 20, 41],
          ] as const
        ).map(([x, y, z, r, seed]): Tower => {
          const [a, , c] = zinne(x, y, z);
          return {
            ...wall,
            outline: circle(a, c, r, 9, seed).map(([u, v], i): P2 => [u + (i % 3) * 3 - 3, v]),
            foot: 10,
            ridge: [zinne(x - 3, y - 4, z), zinne(x + 3, y, z + 2)],
            steep: () => 0.95,
            scale: 0.5,
            rough: 6.5,
            step: 2.4,
            jag: 3,
            beds: 22,
            columns: 28,
            seed,
          };
        }),
      ],
      0.27,
    );
  },
};

const TORRI: V3 = [-8300, 2200, 1130];
const torri: Model = {
  id: "cinque-torri",
  at: TORRI,
  far: 3000,
  build(kit) {
    towers(
      kit,
      (
        [
          // Where, how high, how wide and deep: Torre Grande with its three heads, Seconda, Quarta alta and bassa, Inglese, Latina.
          [-8286, 2361, 1222, 34, 27, 26, 1],
          [-8262, 2349, 1200, 22, 20, 20, 2],
          [-8300, 2341, 1186, 20, 18, 18, 3],
          [-8252, 2308, 1138, 26, 20, 18, 4],
          [-8335, 2304, 1078, 20, 26, 17, 5],
          [-8312, 2279, 1052, 17, 14, 12, 6],
          [-8362, 2288, 1032, 11, 10, 16, 7],
          [-8372, 2296, 1126, 24, 18, 17, 8],
        ] as const
      ).map(([x, y, z, w, d, beds, seed]): Tower => {
        const [a, b, c] = [x - TORRI[0], y - TORRI[1], z - TORRI[2]];
        return {
          outline: circle(0, 0, 1, 9, seed).map(([u, v], i): P2 => [
            a + u * w * (i % 2 ? 1 : 0.86),
            c + v * d,
          ]),
          foot: -30,
          ridge: [
            [a - w * 0.6, b - 7, c - d * 0.2],
            [a + w * 0.6, b, c + d * 0.2],
          ],
          steep: () => 1,
          shoulder: 0.93,
          scale: 0.42,
          rough: 4.6,
          step: 1.9,
          jag: 7,
          beds,
          columns: 46,
          seed: seed * 5,
          picture: [130, 170, -10],
        };
      }),
      0.33,
    );
    // What fell off them lies around their feet.
    for (let i = 0; i < 60; i++) {
      const a = i * 2.4;
      const r = 38 + ((i * 37) % 34);
      const size = 1.5 + ((i * 53) % 50) / 14;
      const at: V3 = [Math.cos(a) * r - 5, 22.5, Math.sin(a) * r + 5];
      kit
        .near("dolomite")
        .place(at, a * 3)
        .walls(circle(0, 0, size, 5, a), {
          from: -5,
          to: size * 0.3,
          into: circle(size * 0.2, 0, size * 0.7, 5, a + 0.2),
        });
      kit.near("dolomite").place();
    }
  },
};
export const PEAKS: readonly Model[] = [zinnen, torri];
