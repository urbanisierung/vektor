/** Up the hills: the funicular to Brunate and Volta's lighthouse, the cyclists' chapel; and Lecco's great tower. */
import type { V3 } from "@vektor/shell";
import { gabled, windows } from "../allgaeu/parts";
import { placed } from "../karlsruhe/parts";
import type { Model } from "../kit/model";
import { arch, circle, type P2, rect } from "../kit/shape";
import { figure, spire } from "../venice/parts";
import { balustrade, belltower, cypress, here, palazzo, tree } from "./parts";

const LINE_AT: V3 = [-11500, 0, 17930];
/** The line as the map has it, on the map's ground. */
const TRACK: readonly V3[] = [
  [-12167, 2, 18038],
  [-12133, 18, 18027],
  [-12098, 31, 18016],
  [-12064, 44, 18004],
  [-12029, 59, 17993],
  [-11995, 73, 17982],
  [-11959, 87, 17978],
  [-11923, 102, 17974],
  [-11886, 121, 17971],
  [-11850, 145, 17967],
  [-11814, 170, 17963],
  [-11773, 198, 17959],
  [-11732, 223, 17955],
  [-11691, 244, 17951],
  [-11650, 260, 17947],
  [-11608, 275, 17942],
  [-11566, 292, 17938],
  [-11523, 312, 17934],
  [-11481, 339, 17929],
  [-11441, 364, 17925],
  [-11400, 385, 17922],
  [-11360, 405, 17918],
  [-11317, 426, 17913],
  [-11274, 451, 17907],
  [-11231, 474, 17902],
  [-11196, 492, 17884],
  [-11160, 504, 17866],
];

const funicular: Model = {
  id: "brunate-funicular",
  at: LINE_AT,
  far: 2200,
  build(kit) {
    const track = TRACK.map(([x, y, z]): V3 => [x - LINE_AT[0], y, z - LINE_AT[2]]);
    for (let i = 1; i < track.length; i++) {
      const [a, b] = [track[i - 1]!, track[i]!];
      // A cut through the wood: bed, walls, two rails.
      kit.both("concrete").bar([a[0], a[1] + 1.5, a[2]], [b[0], b[1] + 1.5, b[2]], 5, 1.4);
      for (const k of [-2.6, -0.6, 0.6, 2.6])
        kit.near(Math.abs(k) > 2 ? "lineGrey" : "lineDark").line(
          [
            [a[0], a[1] + (Math.abs(k) > 2 ? 3.4 : 2.4), a[2] + k],
            [b[0], b[1] + (Math.abs(k) > 2 ? 3.4 : 2.4), b[2] + k],
          ],
          0.12,
        );
      kit.near("graniteGrey").box([a[0], a[1] - 3, a[2]], [3, 10, 3], false);
    }
    // The two cars pass in the middle: red, in steps as the hill is steep.
    for (const [i, t] of [
      [17, 0],
      [9, 0.3],
    ] as const) {
      const [a, b] = [track[i]!, track[i + 1]!];
      const run = Math.hypot(b[0] - a[0], b[2] - a[2]);
      const yaw = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
      for (let k = 0; k < 3; k++) {
        const s = t + (k * 4.4) / run;
        const at: V3 = [
          a[0] + (b[0] - a[0]) * s,
          a[1] + (b[1] - a[1]) * s + 2.2,
          a[2] + (b[2] - a[2]) * s,
        ];
        placed(kit.both("steelRed"), at, yaw, (w) => w.box([0, 1.2, 0], [4.2, 2.4, 3]));
        placed(kit.near("glass"), at, yaw, (w) => w.box([0, 1.8, 0], [3.4, 0.9, 3.06]));
        placed(kit.both("roofPale"), at, yaw, (w) => w.box([0, 2.6, 0], [4.3, 0.4, 2.8]));
      }
    }
    for (const [x, z, g, wall] of [
      [-12175, 18040, 3, "floodRingPale"],
      [-11146, 17862, 502, "floodYellow"],
    ] as const) {
      const house = here(LINE_AT, [
        [x - 9, z - 7],
        [x + 9, z - 7],
        [x + 9, z + 7],
        [x - 9, z + 7],
      ]);
      palazzo(kit, house, {
        from: g - 6,
        floor: g,
        eaves: g + 9,
        wall,
        storey: 4,
        shutter: "steelGreen",
      });
    }
    for (let i = 4; i < track.length; i += 4) kit.solid(track[i - 4]!, track[i]!, 6, 8);
  },
};

const octagon = (r: number): P2[] => circle(0, 0, r, 8, Math.PI / 8);

const FARO: V3 = [-10797, 682, 17095];
const faro: Model = {
  id: "volta-lighthouse",
  marks: [11],
  at: FARO,
  far: 2000,
  build(kit) {
    kit.both("graniteGrey").walls(octagon(7), { from: -8, to: 2.5 });
    balustrade(
      kit,
      [...octagon(6.7), octagon(6.7)[0]!].map(([x, z]): V3 => [x, 2.5, z]),
    );
    kit
      .both("floodWhite")
      .walls(octagon(3.6), { from: 2.5, to: 19, into: octagon(2.8), top: false });
    for (const [y, r] of [
      [10.5, 4],
      [19, 4.3],
    ] as const) {
      kit.both("marble").walls(octagon(r), { from: y, to: y + 0.7, bottom: true });
      balustrade(
        kit,
        [...octagon(r - 0.2), octagon(r - 0.2)[0]!].map(([x, z]): V3 => [x, y + 0.7, z]),
        "steelDark",
      );
    }
    kit.both("floodWhite").walls(octagon(2.4), { from: 19.7, to: 23.5 });
    kit.both("glass").walls(octagon(1.9), { from: 23.5, to: 26, top: false });
    kit.both("copper").lathe(
      [0, 0, 0],
      [
        [26, 2.4],
        [27.2, 1.6],
        [28.2, 0.5],
        [30, 0.08],
      ],
      8,
    );
    // Green, white and red by night.
    for (const [a, stuff] of [
      [0, "lineLampGreen"],
      [2.1, "lineLamp"],
      [4.2, "lineLampRed"],
    ] as const)
      kit.both(stuff).lamp([Math.cos(a) * 1.2, 24.8, Math.sin(a) * 1.2], 0.6);
    for (let y = 5; y < 18; y += 4)
      for (let k = 0; k < 4; k++)
        placed(kit.near("black"), [0, 0, 0], (k * Math.PI) / 2, (s) =>
          s.facing(
            arch(0, y, 0.9, y + 1.4, y + 1.85, 3).map(([u, v]): V3 => [
              u,
              v,
              -3.5 + (y - 2.5) * 0.045,
            ]),
            [0, 0, -1],
          ),
        );
    kit.solid([0, 0, 0], [0, 28, 0], 7);
  },
};

const belfryRing = (r: number): P2[] => circle(0, 0, r, 8, Math.PI / 8);

const LECCO: V3 = [11533, 23, 13661];
/** San Nicolò's bell tower: 96 metres on the stump of a bastion of the old walls. */
const campanile: Model = {
  id: "lecco-campanile",
  marks: [9],
  at: LECCO,
  far: 2500,
  build(kit) {
    kit
      .both("graniteGrey")
      .walls(rect(0, 0, 14.5, 14.5), { from: -4, to: 20, into: rect(0, 0, 12.6, 12.6) });
    kit.both("marble").box([0, 20.4, 0], [13.6, 0.9, 13.6]);
    belltower(kit, 0, 0, {
      side: 9.4,
      foot: 20,
      shaft: 55,
      belfry: 66,
      wall: "brickPale",
      cap: 0.1,
      clock: true,
    });
    for (const y of [30, 40])
      for (let k = 0; k < 4; k++)
        placed(kit.near("black"), [0, 0, 0], (k * Math.PI) / 2, (s) =>
          s.facing(
            arch(0, y, 1.6, y + 3.4, y + 4.4, 4).map(([u, v]): V3 => [u, v, -4.8]),
            [0, 0, -1],
          ),
        );
    kit.both("floodRingPale").walls(belfryRing(4.8), { from: 66, to: 75 });
    kit.both("marble").walls(belfryRing(5.3), { from: 74.6, to: 75.6, bottom: true });
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const n: V3 = [Math.cos(a), 0, Math.sin(a)];
      const flat = 4.8 * Math.cos(Math.PI / 8) + 0.12;
      kit.near("black").facing(
        arch(0, 68, 1.7, 71.6, 72.8, 3).map(([u, v]): V3 => [
          n[0] * flat - n[2] * u,
          v,
          n[2] * flat + n[0] * u,
        ]),
        n,
      );
    }
    for (const [x, z] of rect(0, 0, 8.6, 8.6))
      spire(kit.both("floodRingPale"), [x, 66, z], 1.1, 9, 6);
    kit.both("leadGrey").walls(belfryRing(4.2), { from: 75.6, to: 95, into: belfryRing(0.2) });
    for (const [x, z] of belfryRing(4.3))
      kit.near("linePale").line(
        [
          [x, 75.6, z],
          [x * 0.05, 95, z * 0.05],
        ],
        0.15,
      );
    kit.near("gold").box([0, 96.4, 0], [0.25, 3, 0.25]);
    kit.near("gold").box([0, 96.9, 0], [1.4, 0.25, 0.25]);
    kit.solid([0, 0, 0], [0, 75, 0], 11);
    kit.solid([0, 75, 0], [0, 96, 0], 5);
  },
};

const GHISALLO: V3 = [2148, 567, 6190];
const ghisallo: Model = {
  id: "ghisallo",
  marks: [10],
  at: GHISALLO,
  far: 1400,
  build(kit) {
    const nave: [P2, P2, P2, P2] = [
      [-4, -6],
      [4, -6],
      [4, 8],
      [-4, 8],
    ];
    gabled(kit, nave, {
      from: -3,
      eaves: 6,
      rise: 2.6,
      wall: "floodRing",
      roof: "clayRoof",
      trim: "brownstone",
    });
    windows(kit, nave, [{ y: 2, w: 1, h: 2.2, bay: 4.5 }], { only: [1, 3] });
    // The porch of three arches toward the road, and the little tower behind.
    kit.both("floodRingPale").plate(
      [
        [-4.6, 0],
        [4.6, 0],
        [4.6, 4],
        [-4.6, 4],
      ],
      [-2.9, 0, 2.9].map((x) => arch(x, 0.05, 2.3, 2.2, 3.3, 5)),
      [0, 0, -9],
      [1, 0, 0],
      [0, 1, 0],
      0.6,
    );
    kit.both("clayRoof").facing(
      [
        [-5, 4.1, -9.6],
        [5, 4.1, -9.6],
        [5, 5.4, -6],
        [-5, 5.4, -6],
      ],
      [0, 2, -1],
    );
    kit.near("black").facing(
      arch(0, 0, 1.8, 2.6, 3.4, 4).map(([u, v]): V3 => [u, v, -6.1]),
      [0, 0, -1],
    );
    belltower(kit, 5.6, 6, {
      side: 2.8,
      foot: -3,
      shaft: 9.5,
      belfry: 12.5,
      wall: "floodRing",
      cap: 2.6,
    });
    kit.both("limestone").box([0, -2, -14], [22, 4, 12]);
    balustrade(kit, [
      [-11, 0, -20],
      [11, 0, -20],
    ]);
    // The monument: two riders in bronze, one with his arm up, on a block of stone.
    kit.both("graniteGrey").box([8, 1.2, -16], [4, 2.4, 2.4]);
    for (const [dx, up] of [
      [-0.9, true],
      [0.9, false],
    ] as const) {
      const x = 8 + dx;
      for (const z of [-16.8, -15.2])
        kit.near("lineBrown").line(
          circle(z, 3, 0.5, 12)
            .concat([[z + 0.5, 3]])
            .map(([w, y]): V3 => [x, y, w]),
          0.07,
        );
      kit.near("bronze").bar([x, 3, -16.8], [x, 3.9, -15.6], 0.18);
      kit.near("bronze").bar([x, 3, -15.2], [x, 4, -15.6], 0.18);
      kit.near("bronze").bar([x, 4, -15.6], [x, 4.7, -16.5], 0.45, 0.4, true);
      kit.near("bronze").box([x, 5, -16.6], [0.35, 0.4, 0.35]);
      if (up) kit.near("bronze").bar([x, 4.6, -16.3], [x + 0.2, 6, -16.6], 0.14);
      figure(kit.near("bronzeDark"), [x * 1 - 14, 1, -18], 1.6);
    }
    for (const [x, z] of [
      [-10, -12],
      [-10, -4],
      [-10, 4],
    ] as const)
      tree(kit, [x, 0, z], 3.4);
    cypress(kit, [10, 0, 4], 12);
    kit.solid([0, -2, 0], [0, 9, 0], 9, 16);
  },
};

export const HEIGHTS: readonly Model[] = [funicular, faro, campanile, ghisallo];
