/**
 * The United Nations, 1952. The Secretariat: a thin slab 154 m high with walls of green glass to the east and west and blind ends of
 * marble; the General Assembly with its sagging roof and shallow dome; the low conference wing on the river; flags along the avenue.
 */
import type { Kit, Model } from "./kit/model";
import { type P2, rect, type V3 } from "./kit/shape";

/** Metres east and uptown of the middle to the model's axes. */
const at = (outline: readonly P2[]): P2[] => outline.map(([u, v]) => [u, -v]);

const PLINTH: readonly P2[] = [
  [-14.8, -44],
  [6.2, -43.7],
  [6.8, -132.8],
  [57.1, -98.4],
  [63.6, 44.3],
  [3.3, 44],
  [3.4, -9],
  [-14.8, -9.8],
];
/** The conference wing and its higher middle. */
const WING: readonly P2[] = [
  [6.7, -93],
  [53.5, -91.9],
  [59.1, 27.3],
  [3.4, 26.9],
  [4.1, -42.6],
  [6.4, -42.5],
];
const UPPER: readonly P2[] = [
  [6.6, -85.7],
  [44.2, -86.1],
  [44.8, 20.7],
  [10, 20],
  [9.6, 12.1],
  [5.8, 12.2],
  [6.4, -42.5],
];

function secretariat(kit: Kit): void {
  const [x0, x1, v0, v1, top] = [-14.6, 6.6, -131.8, -44.6, 152];
  const [x, z] = [(x0 + x1) / 2, -(v0 + v1) / 2];
  const [w, d] = [x1 - x0, v1 - v0];
  kit.both("curtainGreen").walls(rect(x, z, w, d), { from: -3, to: top, top: false });
  kit.both("roofPale").flat(rect(x, z, w, d), top);
  for (const v of [v0 - 0.45, v1 + 0.45])
    kit.both("marble").walls(rect(x, -v, w + 0.7, 1.1), { from: -3, to: 154 });
  // Floors of machines behind grilles, the highest one tall.
  for (const [from, to] of [
    [30, 33.5],
    [66, 69.5],
    [108, 111.5],
    [143, 151],
  ] as const)
    for (const [face, out] of [
      [x0 - 0.15, -1],
      [x1 + 0.15, 1],
    ] as const)
      kit.both("steelDark").facing(
        [
          [face, from, -v0],
          [face, to, -v0],
          [face, to, -v1],
          [face, from, -v1],
        ],
        [out, 0, 0],
      );
  kit.near("concrete").walls(rect(x, z, 9, 50), { from: top, to: 153.5 });
}

/** West and east wall of the General Assembly at `v`, and how high its roof is there. */
const SECTIONS: readonly (readonly [number, number, number])[] = [
  [-20, -63.3, -14.3],
  [9, -63.2, -14.3],
  [31, -64.2, -14.1],
  [45, -65.3, -12.8],
  [63, -67.6, -10.6],
  [96, -73, -3.9],
];
const sag = (v: number): number => 18.5 + 7 * ((v - 36) / 60) ** 2;
function section(v: number): [west: number, east: number] {
  let i = 1;
  while (i < SECTIONS.length - 1 && SECTIONS[i]![0] < v) i++;
  const [a, b] = [SECTIONS[i - 1]!, SECTIONS[i]!];
  const t = (v - a[0]) / (b[0] - a[0]);
  return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function assembly(kit: Kit, level: "near" | "far"): void {
  const n = level === "near" ? 20 : 5;
  const vs = Array.from({ length: n + 1 }, (_, i) => -20 + (116 * i) / n);
  const roof = vs.map((v): V3[] => {
    const [w, e] = section(v);
    return [
      [e + 0.6, sag(v), -v],
      [w - 0.6, sag(v), -v],
    ];
  });
  kit[level]("roofPale").grid(roof);
  for (let i = 1; i <= n; i++) {
    const [a, b] = [vs[i - 1]!, vs[i]!];
    for (const [side, out] of [
      [0, -1],
      [1, 1],
    ] as const) {
      const [p, q] = [section(a)[side], section(b)[side]];
      kit[level]("marble").facing(
        [
          [p, -3, -a],
          [p, sag(a), -a],
          [q, sag(b), -b],
          [q, -3, -b],
        ],
        [out, 0, 0],
      );
    }
  }
  // Both ends: glass between upright fins of marble.
  for (const [v, out] of [
    [-20, 1],
    [96, -1],
  ] as const) {
    const [w, e] = section(v);
    kit[level]("curtainGreen").facing(
      [
        [w, -3, -v],
        [e, -3, -v],
        [e, sag(v), -v],
        [w, sag(v), -v],
      ],
      [0, 0, out],
    );
    for (let i = 0; i <= 8; i++)
      kit.near("marble").box([w + ((e - w) * i) / 8, sag(v) / 2, -v + out * 0.5], [0.8, sag(v), 1]);
  }
  kit[level]("roofPale").lathe(
    [-37.4, 0, -39.5],
    [
      [16, 17.3],
      [25, 16.8],
      [26, 15.6],
      [29.5, 10.5],
      [31.5, 5],
      [32.2, 0.05],
    ],
    level === "near" ? 24 : 8,
  );
}

function flags(kit: Kit): void {
  const COLOURS = ["red", "steelBlue", "marble", "red", "marble", "steelBlue"] as const;
  for (let i = 0; i < 48; i++) {
    const [x, z] = [-86, 130 - i * 4.6];
    kit.near("lineGrey").line(
      [
        [x, -1, z],
        [x, 12, z],
      ],
      0.1,
      i % 2 ? 0 : 9,
    );
    const flag: V3[] = [
      [x, 9.6, z - 0.1],
      [x, 9.9, z - 2.9],
      [x, 11.8, z - 2.9],
      [x, 11.9, z - 0.1],
    ];
    const cloth = kit.near(COLOURS[i % COLOURS.length]!);
    cloth.facing(flag, [1, 0, 0]);
    cloth.facing(flag, [-1, 0, 0]);
  }
}

export const unitedNations: Model = {
  id: "united-nations",
  marks: [43],
  at: [207, 12, -2177],
  bearing: 29,
  build(kit) {
    secretariat(kit);
    assembly(kit, "near");
    assembly(kit, "far");
    kit.both("concrete").walls(at(PLINTH), { from: -3, to: 11 });
    kit.both("curtainGreen").walls(at(WING), { from: 11, to: 20, top: false });
    kit.both("concrete").flat(at(WING), 20);
    kit.both("curtainGreen").walls(at(UPPER), { from: 20, to: 23, top: false });
    kit.both("roofPale").flat(at(UPPER), 23);
    flags(kit);
  },
};
