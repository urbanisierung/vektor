/** The towers of the Financial District that everybody knows by their shape, on the grid of its streets. */
import type { Model } from "@vektor/hudson/landmarks/model";
import { circle, cut, type P2, rect } from "@vektor/shell/shape";
import { GRID } from "./parts";

const PYRAMID = { side: 53, high: 260 };
/** Half a side of the pyramid at a height. */
const half = (y: number): number => (PYRAMID.side / 2) * (1 - y / PYRAMID.high);

/** 1972, 260 m: a slender pyramid of white quartz on a skirt of slanting struts, with two wings and a spire of metal. */
export const pyramid: Model = {
  id: "pyramid",
  marks: [3],
  at: [1452.8, 4, -651.4],
  bearing: GRID,
  far: 1500,
  build(kit) {
    // The skirt: two storeys of struts that lean against each other.
    const n = 10;
    for (let side = 0; side < 4; side++) {
      const [c, s] = [
        Math.round(Math.cos((side * Math.PI) / 2)),
        Math.round(Math.sin((side * Math.PI) / 2)),
      ];
      const at = (u: number, y: number, out = 0) =>
        [c * u - s * (half(y) + out), y, s * u + c * (half(y) + out)] as const;
      for (let i = 0; i < n; i++) {
        const [a, b] = [i / n - 0.5, (i + 1) / n - 0.5];
        const mid = (a + b) / 2;
        const [low, high] = [2 * half(0), 2 * half(13)];
        kit.near("marble").bar(at(a * low, 0, 2.4), at(mid * high, 13, 0.4), 1, 1.2);
        kit.near("marble").bar(at(b * low, 0, 2.4), at(mid * high, 13, 0.4), 1, 1.2);
      }
    }
    kit.both("warmWindow").walls(rect(0, 0, 41, 41), { from: -5, to: 12 });
    // Forty-eight floors: storeys of the same height, ever fewer windows.
    const storeys = 13;
    const [from, to] = [12.5, 200];
    for (let i = 0; i < storeys; i++) {
      const [a, b] = [0, 1].map((k) => from + ((to - from) * (i + k)) / storeys) as [
        number,
        number,
      ];
      const [p, q] = [half(a) * 2, half(b) * 2];
      kit.both("decoWhite").walls(rect(0, 0, p, p), {
        from: a,
        to: b,
        into: rect(0, 0, q, q),
        top: false,
        bay: 2.1,
        storey: 3.75,
      });
    }
    // The wings for lifts and stairs, upright on both sides.
    for (const x of [-1, 1])
      kit.both("floodMarble").walls(rect(x * (half(104) - 2.6), 0, 6.4, 13), {
        from: 104,
        to: 204,
        into: rect(x * (half(104) - 3.2), 0, 5, 7),
      });
    // The spire, lit from inside.
    kit.both("floodSteelBright").walls(rect(0, 0, half(200) * 2, half(200) * 2), {
      from: 200,
      to: 256,
      into: rect(0, 0, 0.9, 0.9),
    });
    for (let y = 204; y < 250; y += 3.4)
      kit
        .near("steelPale")
        .walls(rect(0, 0, half(y) * 2 + 0.5, half(y) * 2 + 0.5), { from: y, to: y + 0.8 });
    kit.both("lineLamp").lamp([0, 258, 0], 0.9);
  },
};

const crownOf = (r: number): P2[] =>
  cut(0, 0, r * 2, r * 2, r * 0.42).flatMap((p, i, all) => {
    const q = all[(i + 1) % all.length]!;
    return [p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2] as P2];
  });
/** 2018, 326 m: a round-cornered tower that grows slender towards a crown of light. */
export const transitTower: Model = {
  id: "transit-tower",
  marks: [4],
  at: [1967.6, 4, -53.2],
  bearing: 315,
  far: 1500,
  build(kit) {
    const profile: P2[] = [
      [-4, 25.5],
      [60, 25.5],
      [120, 25],
      [170, 24],
      [215, 22.2],
      [250, 20],
      [281, 17.2],
    ];
    const last = profile.length - 1;
    for (let i = 0; i < last; i++) {
      const [a, b] = [profile[i]!, profile[i + 1]!];
      kit
        .both("curtainBlue")
        .walls(crownOf(a[1]), { from: a[0], to: b[0], into: crownOf(b[1]), top: false });
      for (const [x, z] of crownOf(1).filter((_, k) => k % 2 === 0))
        for (const turn of [0.94, 1.0])
          kit.near("linePale").line(
            [
              [x * a[1] * turn, a[0], z * a[1] * turn],
              [x * b[1] * turn, b[0], z * b[1] * turn],
            ],
            0.22,
          );
    }
    for (const [y, r] of profile.slice(1))
      kit.near("steelWhite").walls(crownOf(r + 0.4), { from: y - 0.6, to: y });
    // The crown: a screen of soft light behind fins.
    kit.both("floodSteelBright").walls(crownOf(17), { from: 281, to: 318, into: crownOf(12.4) });
    kit.near("lampWhite").walls(crownOf(17.3), { from: 281, to: 282 });
    for (const [x, z] of circle(0, 0, 1, 40))
      kit.near("linePale").line(
        [
          [x * 17.6, 281, z * 17.6],
          [x * 13, 320, z * 13],
        ],
        0.14,
      );
  },
};

/** The outline of a tower whose walls are folded into bays, `cuts` metres off its corners. */
function folded(w: number, d: number, cuts: readonly [number, number, number, number]): P2[] {
  const out: P2[] = [];
  const corners: P2[] = [
    [-w / 2, -d / 2],
    [w / 2, -d / 2],
    [w / 2, d / 2],
    [-w / 2, d / 2],
  ];
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % 4]!;
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
    const [from, to] = [cuts[i]!, long - cuts[(i + 1) % 4]!];
    const n = Math.max(1, Math.round((to - from) / 4.6));
    for (let k = 0; k < n; k++)
      for (const [t, out_] of [
        [0, 0],
        [0.3, 1.5],
        [0.7, 1.5],
      ] as const) {
        const s = from + ((to - from) * (k + t)) / n;
        out.push([a[0] + ux * s + uz * out_, a[1] + uz * s - ux * out_]);
      }
    out.push([a[0] + ux * to, a[1] + uz * to]);
  });
  return out;
}
/** 1969, 237 m: dark red granite and bronze glass, every wall folded into bay windows, corners cut away towards the top. */
export const darkTower: Model = {
  id: "555-california",
  marks: [5],
  at: [1366, 12, -311],
  bearing: GRID,
  far: 1300,
  build(kit) {
    const tiers = [
      [-8, 150, [0, 0, 0, 0]],
      [150, 178, [9, 0, 0, 0]],
      [178, 198, [9, 0, 9, 0]],
      [198, 214, [9, 9, 14, 0]],
      [214, 237, [14, 9, 18, 9]],
    ] as const;
    for (const [from, to, cuts] of tiers) {
      kit.near("brickGranite").walls(folded(69, 42, cuts), { from, to, bay: 1.7, storey: 3.9 });
      kit
        .far("brickGranite")
        .walls(rect(0, 0, 70 - Math.max(...cuts), 43 - Math.min(...cuts)), { from, to });
    }
    kit
      .near("steelBrown")
      .walls(folded(69.4, 42.4, [0, 0, 0, 0]), { from: -8, to: 1.2, top: false });
    kit.both("lineLampRed").lamp([-20, 239, 8], 0.6).lamp([20, 239, -8], 0.6);
    // The polished black stone on its square.
    kit
      .near("black")
      .walls(circle(30, 34, 4.4, 9), { from: -8, to: 2.6, into: circle(30.8, 33.4, 2.4, 9, 0.4) });
  },
};
