/** The Aiguille du Midi: stations on the granite pitons, the bridge between them, the mast, and the cables down and across. */
import type { V3 } from "@vektor/shell";
import { inset } from "../karlsruhe/parts";
import type { Kit, Model } from "../kit/model";
import { circle, type P2 } from "../kit/shape";
import { type Needle, needles } from "./rock";
import { local, railing, ropeway } from "./ropes";

const AT: V3 = [-976, 3700, 3465];
const map = (points: readonly P2[]): P2[] => points.map(([x, z]) => [x - AT[0], z - AT[2]]);

const rock = (
  x: number,
  z: number,
  top: number,
  r: number,
  seed: number,
  more: Partial<Needle> = {},
): Needle => ({
  x,
  z,
  top,
  r,
  seed,
  foot: 3540,
  base: 3685,
  taper: 0.3,
  white: -0.35,
  sides: 24,
  rings: 28,
  snow: 3000,
  ...more,
});
const ROCKS: readonly Needle[] = [
  // North piton, central piton, south.
  rock(-1014, 3424, 3772, 34, 101),
  rock(-978, 3482, 3810, 25, 102, { taper: 0.22 }),
  rock(-978, 3526, 3782, 20, 103),
  rock(-938, 3472, 3768, 17, 104),
  rock(-1000, 3455, 3735, 28, 105, { white: 0.25 }),
  rock(-955, 3512, 3742, 16, 106),
  rock(-1040, 3400, 3728, 20, 107),
  rock(-962, 3455, 3756, 11, 108, { taper: 0.5 }),
  rock(-1000, 3505, 3750, 10, 109, { taper: 0.5 }),
  rock(-1010, 3380, 3732, 16, 110, { white: 0.2 }),
];

/** Storeys of dark windows between bands of metal cladding. */
function block(kit: Kit, outline: readonly P2[], from: number, to: number, high = 3.6): void {
  const [a, b] = [from - AT[1], to - AT[1]];
  const n = Math.max(1, Math.round((b - a) / high));
  kit.far("steelPale").walls(outline, { from: a, to: b });
  for (let i = 0; i < n; i++) {
    const y = a + ((b - a) * i) / n;
    kit
      .near("steelGrey")
      .walls(outline, { from: y, to: y + (b - a) / n / 2, top: false, bottom: i === 0 });
    kit.near("glass").walls(inset(outline, 0.25), {
      from: y + (b - a) / n / 2,
      to: y + ((b - a) / n) * 0.85,
      top: false,
    });
    kit.near("steelPale").walls(outline, {
      from: y + ((b - a) / n) * 0.85,
      to: y + (b - a) / n,
      top: false,
      bottom: true,
    });
  }
  kit.near("roofPale").flat(outline, b);
  kit
    .near("steelPale")
    .walls(inset(outline, -0.6), { from: b - 0.3, to: b + 0.25, bottom: true, top: false });
  railing(kit, inset(outline, -0.4), b);
}

/** Posts and cross braces, four legs that come together, red and white. */
function mast(kit: Kit, [x, z]: P2, from: number, to: number, wide: number): void {
  const parts = 6;
  for (let i = 0; i < parts; i++) {
    const [a, b] = [from + ((to - from) * i) / parts, from + ((to - from) * (i + 1)) / parts];
    const [u, v] = [wide * (1 - i / parts) + 0.35, wide * (1 - (i + 1) / parts) + 0.35];
    const paint = i % 2 ? "steelWhite" : "steelRed";
    kit.both(paint).walls(circle(x, z, u * 0.55, 6), {
      from: a,
      to: b,
      into: circle(x, z, v * 0.55, 6),
      top: false,
    });
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const)
      kit.near("linePale").line(
        [
          [x + dx * u, a, z + dz * u],
          [x + dx * v, b, z + dz * v],
          [x - dz * v, b, z + dx * v],
        ],
        0.09,
      );
  }
}

export const midi: Model = {
  id: "aiguille-du-midi",
  marks: [1],
  at: AT,
  far: 3000,
  build(kit) {
    needles(kit, AT, ROCKS, ROCKS.slice(0, 4));
    const north = map([
      [-1022, 3430],
      [-1040, 3441],
      [-1036, 3447],
      [-994, 3428],
      [-991, 3410],
      [-1003, 3397],
      [-1019, 3405],
    ]);
    // A skirt of concrete that holds it on the rock.
    kit.both("concrete").walls(inset(north, 3.5), { from: 40, to: 58, into: north, top: false });
    block(kit, north, 3758, 3788, 4.2);
    block(
      kit,
      map([
        [-1020, 3412],
        [-1014, 3426],
        [-998, 3420],
        [-1004, 3405],
      ]),
      3788,
      3795,
    );
    const middle = map([
      [-988, 3480],
      [-985, 3492],
      [-970, 3490],
      [-967, 3478],
      [-978, 3472],
    ]);
    kit.both("concrete").walls(inset(middle, 3), { from: 80, to: 96, into: middle, top: false });
    block(kit, middle, 3796, 3822);
    block(
      kit,
      map([
        [-987, 3522],
        [-978, 3535],
        [-962, 3529],
        [-970, 3514],
      ]),
      3772,
      3788,
    );
    // Galleries of metal along the rock to the south.
    for (const [a, b] of [
      [
        [-978, 3490, 3797],
        [-975, 3518, 3785],
      ],
      [
        [-968, 3482, 3797],
        [-945, 3473, 3768],
      ],
    ] as const)
      kit.both("steelGrey").bar(local(AT, [...a]), local(AT, [...b]), 3, 3, true);
    // The lift's tower, the highest terrace with its glass box, the mast.
    const [cx, cz] = [-978 - AT[0], 3482 - AT[2]];
    kit.both("steelPale").walls(circle(cx, cz, 4.6, 12), { from: 122, to: 138 });
    kit.near("glass").walls(circle(cx, cz, 4.75, 12), { from: 132, to: 135, top: false });
    kit.both("steelGrey").walls(circle(cx, cz, 10, 16), { from: 137.4, to: 138.4, bottom: true });
    railing(kit, circle(cx, cz, 9.8, 16), 138.4);
    kit.both("glass").box([cx - 11, 140, cz + 1], [3, 3.2, 3], false);
    kit.near("steelDark").bar([cx - 9, 138.3, cz + 1], [cx - 12.6, 138.3, cz + 1], 3.2, 0.3, true);
    mast(kit, [cx + 1, cz], 138, 188, 2.6);
    for (const y of [150, 162]) {
      kit
        .near("steelWhite")
        .walls(circle(cx + 1, cz, 2.6, 10), { from: y, to: y + 0.3, bottom: true });
      for (let k = 0; k < 3; k++) {
        const a = k * 2.1;
        kit
          .near("white")
          .box([cx + 1 + Math.cos(a) * 2.5, y + 1.2, cz + Math.sin(a) * 2.5], [0.7, 1.8, 0.7]);
      }
    }
    kit.near("lineRed").line(
      [
        [cx + 1, 188, cz],
        [cx + 1, 196, cz],
      ],
      0.15,
    );
    kit.near("lineLampRed").lamp([cx + 1, 196.3, cz], 0.3);
    // The footbridge over the gap.
    const [a, b] = [local(AT, [-998, 3792, 3425]), local(AT, [-981, 3796, 3475])];
    kit.both("steelGrey").bar(a, b, 2.6, 0.5, true);
    for (const off of [-1.3, 1.3])
      for (const up of [0.8, 1.6])
        kit.near("lineGrey").line(
          [
            [a[0] + off, a[1] + up, a[2]],
            [b[0] + off, b[1] + up, b[2]],
          ],
          0.06,
        );
    kit
      .near("steelDark")
      .bar([a[0], a[1] - 9, a[2]], [(a[0] + b[0]) / 2, a[1] + 1, (a[2] + b[2]) / 2], 0.5);
    kit
      .near("steelDark")
      .bar([b[0], b[1] - 9, b[2]], [(a[0] + b[0]) / 2, a[1] + 1, (a[2] + b[2]) / 2], 0.5);
    kit.solid(a, b, 3, 2);
    kit.solid([cx + 1, 138, cz], [cx + 1, 190, cz], 5, 5);
    kit.solid(local(AT, [-1038, 3775, 3440]), local(AT, [-996, 3775, 3414]), 24, 34);

    // The two sections up from Chamonix, and the small cabins over the glacier to Italy.
    ropeway(kit, AT, {
      points: [
        [-2313, 1048, -904],
        [-1927, 1420, -303],
        [-1563, 1975, 304],
        [-1298, 2285, 731],
        [-1176, 2305, 927],
      ],
      sag: 12,
      big: true,
      pylons: 34,
      cabins: [
        [1, 0.5, 1],
        [2, 0.4, -1],
      ],
    });
    ropeway(kit, AT, {
      points: [
        [-1171, 2312, 948],
        [-1009, 3769, 3407],
      ],
      sag: 30,
      big: true,
      cabins: [
        [0, 0.72, 1],
        [0, 0.28, -1],
      ],
    });
    ropeway(kit, AT, {
      points: [
        [-945, 3766, 3466],
        [-715, 3610, 3654],
        [341, 3465, 4583],
        [2166, 3440, 6763],
        [2455, 3446, 7110],
      ],
      sag: 16,
      gauge: 4,
      cabins: [0.3, 0.33, 0.36, 0.7, 0.73, 0.76].map((t) => [2, t, 1] as const),
    });
  },
};
