/** The tall ones further off: the two over the station, the mast, the one across the harbour, the round one. */
import type { Model } from "@vektor/hudson/landmarks/model";
import type { V3 } from "@vektor/shell";
import { circle, cut, type P2 } from "@vektor/shell/shape";
import { at, from, mid, type Stuff, wall } from "./parts";

/** A square tower of light glass with notched corners that steps back gently and ends in claws. */
function islandTower(
  id: string,
  mark: number,
  place: V3,
  bearing: number,
  half: number,
  top: number,
  steps: readonly (readonly [number, number])[],
): Model {
  return {
    id,
    marks: [mark],
    at: place,
    bearing,
    build(kit) {
      const notch = half * 0.22;
      const outline = (h: number): P2[] => cut(0, 0, h * 2, h * 2, notch, true);
      let low = -6;
      steps.forEach(([up, shrink]) => {
        const h = half * shrink;
        kit.both("curtain").walls(outline(h), { from: low, to: up });
        kit
          .near("floodWhite")
          .walls(outline(h + 0.35), { from: up - 1.6, to: up, top: false, bottom: true });
        const flat = h - notch;
        for (let side = 0; side < 4; side++) {
          const [c, s] = [[1, 0, -1, 0][side]!, [0, 1, 0, -1][side]!];
          const put = (u: number, y: number, out: number): V3 => [
            c * u - s * (h + out),
            y,
            s * u + c * (h + out),
          ];
          for (let i = 0; i <= 8; i++) {
            const u = -flat + (flat * 2 * i) / 8;
            const main = i % 4 === 0;
            kit[main ? "both" : "near"](main ? "lineFloodSteel" : "linePale").line(
              [put(u, Math.max(0, low), 0.25), put(u, up, 0.25)],
              main ? 0.32 : 0.16,
              main ? 0 : 6,
            );
          }
          // The inner corner of the notch, in light.
          kit
            .both("lineFloodWhite")
            .line([put(flat, Math.max(0, low), -notch + 0.2), put(flat, up, -notch + 0.2)], 0.3);
        }
        low = up;
      });
      // The crown: claws that rise from the walls and bend inwards, over a drum of light.
      const [under, last] = steps.at(-1)!;
      const h = half * last;
      const high = top - under;
      kit
        .both("floodSteelBright")
        .walls(outline(h * 0.7), { from: under, to: under + high * 0.45 });
      kit
        .near("lampWhite")
        .walls(outline(h * 0.72), { from: under + high * 0.45, to: under + high * 0.52 });
      for (let side = 0; side < 4; side++) {
        const [c, s] = [[1, 0, -1, 0][side]!, [0, 1, 0, -1][side]!];
        for (let i = -3; i <= 3; i++) {
          const u = ((h - notch) * i) / 3;
          const tall = 1 - Math.abs(i) * 0.07;
          const put = (t: number): V3 => {
            const out = h - 0.3 - h * 0.3 * t * t * t;
            const along = u * (1 - 0.18 * t * t);
            return [c * along - s * out, under - 4 + (high + 4) * tall * t, s * along + c * out];
          };
          for (let k = 0; k < 4; k++) {
            const wide = 2.6 - k * 0.55;
            kit.near("floodWhite").bar(put(k / 4), put((k + 1) / 4), wide, 1.2, k === 3);
          }
          if (i % 3 === 0)
            kit.far("floodWhite").bar(put(0), put(0.66), 3, 1.4).bar(put(0.66), put(1), 1.8, 1);
        }
      }
      kit.both("lineLampRed").lamp([0, top, 0], 0.6);
    },
  };
}
/** 2003, 416 m. */
export const islandTowerTall = islandTower("island-tower", 3, [-1104, 5, -33], 35.3, 28.5, 418, [
  [150, 1],
  [256, 0.95],
  [334, 0.89],
  [386, 0.8],
]);
/** 1998, 210 m: its small neighbour. */
export const islandTowerSmall = islandTower(
  "island-tower-small",
  4,
  [-1344, 5, -12],
  322.5,
  25,
  212,
  [
    [120, 1],
    [162, 0.93],
    [186, 0.82],
  ],
);

const PLAZA = [375, 559] as const;
const TRIANGLE = from(...PLAZA, [
  [344.3, 571.3],
  [348.8, 573.5],
  [352.5, 578.7],
  [352.9, 583.7],
  [401.1, 580],
  [400.7, 575],
  [403.5, 569.2],
  [407.6, 566.4],
  [380.4, 526.7],
  [376.3, 529.6],
  [369.6, 530.1],
  [365.1, 527.9],
]);
/** 1992, 309 m and its mast: a triangle of gold and silver glass under a pyramid with tubes of neon. */
export const mastTower: Model = {
  id: "mast-tower",
  marks: [5],
  at: [PLAZA[0], 4, PLAZA[1]],
  build(kit) {
    const centre: P2 = [0.5, 2.5];
    const around = (k: number): P2[] => TRIANGLE.map((p) => mid(centre, p, k));
    const eaves = 262;
    kit.both("floodOchre").walls(around(1.04), { from: -5, to: 22 });
    kit.both("curtain").walls(TRIANGLE, { from: 22, to: eaves });
    // Gold bands, and the three cut corners gold all the way.
    for (let y = 46; y < eaves; y += 27)
      kit.both("floodOchreDim").walls(around(1.012), { from: y, to: y + 3.2, top: false });
    for (const i of [1, 5, 9]) {
      for (const k of [i - 1, i, i + 1]) {
        const [a, b] = [
          mid(centre, TRIANGLE[k]!, 1.02),
          mid(centre, TRIANGLE[(k + 1) % 12]!, 1.02),
        ];
        const w = wall(a, b);
        if (k === i)
          kit.both("floodOchre").facing([at(a, 22), at(b, 22), at(b, eaves), at(a, eaves)], w.out);
        kit.both("lineFloodCream").line([at(a, 22), at(a, eaves + 4)], 0.3);
      }
    }
    for (let y = 26; y < eaves; y += 4.5)
      kit.near("lineFloodSteel").line(
        [...around(1.005), around(1.005)[0]!].map((p) => at(p, y)),
        0.07,
        5,
      );
    kit.both("lampWarm").walls(around(1.05), { from: eaves, to: eaves + 2, top: false });
    // The pyramid, glass, with upright tubes in bands of colour.
    const peak = 305;
    kit.both("curtainDark").walls(around(0.96), {
      from: eaves,
      to: peak,
      into: around(0.07),
      top: true,
    });
    const bands: readonly (readonly [number, number, Stuff])[] = [
      [264.5, 274, "lineViolet"],
      [275.5, 284, "lineLampWarm"],
      [285.5, 293, "lineLampGreen"],
      [294.5, 300, "lineLampRed"],
    ];
    const long = [
      [3, 4],
      [7, 8],
      [11, 0],
    ] as const;
    for (const [i, j] of long)
      for (let k = 0; k <= 9; k++) {
        const foot = mid(TRIANGLE[i]!, TRIANGLE[j]!, k / 9);
        const on = (y: number): V3 => {
          const t = (y - eaves) / (peak - eaves);
          const p = mid(centre, foot, 0.975 * (1 - t) + 0.085 * t);
          return [p[0], y, p[1]];
        };
        for (const [low, high, stuff] of bands)
          kit[k % 3 ? "near" : "both"](stuff).line([on(low), on(high)], 0.3);
      }
    const [x, z] = centre;
    kit.both("steelWhite").bar([x, 303, z], [x, 340, z], 2.2);
    kit.both("floodSteelBright").bar([x, 340, z], [x, 372, z], 1, 1, true);
    for (let y = 310; y < 366; y += 9) {
      kit.near("floodWhite").walls(circle(x, z, 2.4, 8), { from: y, to: y + 0.8, bottom: true });
      kit.both("lineLampWarm").lamp([x + 2, y + 2, z + 2], 0.4);
      kit.both("lineLampWarm").lamp([x - 2, y + 2, z - 2], 0.4);
    }
    kit.both("lineLampRed").lamp([x, 374, z], 0.8);
  },
};

const folded = (h: number): P2[] => cut(0, 0, h * 2, h * 2, 4, true);
/** 2010, 484 m: across the water, its whole front a show of light. */
export const farShoreTower: Model = {
  id: "far-shore-tower",
  marks: [7],
  at: [-1006.8, 5, -2040.9],
  bearing: 45,
  far: 1500,
  build(kit) {
    const profile: readonly (readonly [number, number])[] = [
      [-6, 36],
      [14, 31.5],
      [46, 28.5],
      [250, 28],
      [440, 25.5],
      [466, 24.5],
    ];
    const half = (y: number): number => {
      const i = Math.max(
        1,
        profile.findIndex(([v]) => v >= y),
      );
      const [[a, p], [b, q]] = [profile[i - 1]!, profile[i]!];
      return p + ((q - p) * (y - a)) / (b - a);
    };
    for (let i = 1; i < profile.length; i++) {
      const [[a, p], [b, q]] = [profile[i - 1]!, profile[i]!];
      kit.both("curtainBlue").walls(folded(p), { from: a, to: b, into: folded(q), top: i === 5 });
    }
    // The show: bands of colour round all four walls, waves of them up the tower.
    const colours: readonly Stuff[] = ["seatBlue", "lampRed", "lampWarm", "seatGreen", "floodRed"];
    for (let y = 56, i = 0; y < 436; y += 19, i++) {
      const stuff = colours[i % colours.length]!;
      const thick = stuff === "lampRed" || stuff === "lampWarm" ? 2.6 : 7;
      kit.both(stuff).walls(folded(half(y) + 0.5), {
        from: y,
        to: y + thick,
        into: folded(half(y + thick) + 0.5),
        top: false,
      });
      kit.near("lineLamp").line(
        [...folded(half(y + 11) + 0.6), folded(half(y + 11) + 0.6)[0]!].map((p) => at(p, y + 11)),
        0.15,
        19,
      );
    }
    for (const [x, z] of [
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1],
    ] as const)
      kit.both("lineFloodWhite").line(
        profile.slice(1).map(([y, h]): V3 => [x * (h - 3.6), y, z * (h - 3.6)]),
        0.5,
      );
    // The crown, clear and bright: four screens that stand past the roof.
    kit.both("lampWhite").walls(folded(25), { from: 440, to: 445, top: false });
    for (let side = 0; side < 4; side++) {
      const [c, s] = [[1, 0, -1, 0][side]!, [0, 1, 0, -1][side]!];
      const put = (u: number, y: number, out: number): V3 => [c * u - s * out, y, s * u + c * out];
      const face = [put(-19, 462, 25), put(19, 462, 25), put(17, 484, 23), put(-17, 484, 23)];
      kit.both("floodSteelBright").facing(face, [-s, 0, c]);
      kit.both("floodSteelBright").facing(face, [s, 0, -c]);
      kit.both("lineLamp").line([face[0]!, face[3]!, face[2]!, face[1]!], 0.5);
    }
    kit.both("lampWhite").walls(folded(17), { from: 466, to: 476 });
    kit.both("lineLampRed").lamp([0, 480, 0], 1);
  },
};

const ring = (r: number, n = 32): P2[] => circle(0, 0, r, n);
/** 1980, 216 m: a cylinder with upright ribs and a restaurant that turns on top. */
export const roundTower: Model = {
  id: "round-tower",
  marks: [12],
  at: [163.6, 6, 1147.1],
  build(kit) {
    kit.both("warmWindow").walls(ring(21), { from: -5, to: 10 });
    kit.near("curtain").walls(ring(23), { from: 10, to: 194 });
    kit.far("curtain").walls(ring(23, 16), { from: 10, to: 194 });
    for (const [x, z] of ring(23.5))
      kit.near("floodStoneDim").bar([x, -5, z], [x, 196, z], 0.9, 0.9);
    for (const [x, z] of ring(23.8, 8))
      kit.both("lineFloodCream").line(
        [
          [x, 10, z],
          [x, 194, z],
        ],
        0.25,
      );
    for (const y of [10, 58, 106, 154])
      kit.near("floodStone").walls(ring(24), { from: y, to: y + 1.6, bottom: true });
    // The restaurant, wider than the tower, a band of warm windows.
    kit.both("floodStone").walls(ring(23.6), {
      from: 194,
      to: 199,
      into: ring(27.5),
      top: true,
    });
    kit.both("warmWindow").walls(ring(27), { from: 199, to: 204.5, top: false });
    for (const [x, z] of ring(27.1)) kit.near("steelDark").bar([x, 199, z], [x, 204.5, z], 0.35);
    kit.both("floodWhite").walls(ring(28), { from: 204.5, to: 206, bottom: true });
    kit.near("lineLamp").line(
      [...ring(28.2), ring(28.2)[0]!].map((p) => at(p, 205)),
      0.2,
    );
    kit.both("lineViolet").line(
      [...ring(27.8), ring(27.8)[0]!].map((p) => at(p, 198.6)),
      0.35,
    );
    kit.both("floodStone").walls(ring(18), { from: 206, to: 211, into: ring(15) });
    kit.both("steelPale").walls(ring(8, 16), { from: 211, to: 216 });
    kit.both("lineLampRed").lamp([0, 217, 0], 0.6);
  },
};
