/** The towers of Central and Admiralty. */
import type { Model } from "@vektor/hudson/landmarks/model";
import type { V3 } from "@vektor/shell";
import { cut, type P2, rect } from "@vektor/shell/shape";
import { at, from, mid, wall } from "./parts";

const CENTRE = [-868.5, 636.6] as const;
const [NE, NW, SW, SE] = from(...CENTRE, [
  [-835.5, 618.2],
  [-886.8, 603.7],
  [-901.4, 654.9],
  [-850.2, 669.5],
]) as [P2, P2, P2, P2];
/** Each quarter: its outer wall, and how high that reaches; the glass roof climbs from there to the middle. */
const QUARTERS: readonly (readonly [P2, P2, number])[] = [
  [NW, NE, 72],
  [SW, NW, 124],
  [NE, SE, 176],
  [SE, SW, 280],
];
const RISE = 27;
const FOOT = 20;
const MODULE = 52;

/** 1990, 315 m: four triangles of blue glass that end one after the other, drawn over with white light. */
export const bankOfTriangles: Model = {
  id: "bank-of-triangles",
  marks: [1],
  at: [CENTRE[0], 8, CENTRE[1]],
  build(kit) {
    const o: P2 = [0, 0];
    const light = kit.both("lineLamp");
    // The foot of granite, stepped, with tall lit doors and piers.
    const foot = [NE, SE, SW, NW].map(([x, z]): P2 => [x * 1.035, z * 1.035]);
    kit.both("floodGranite").walls(foot, { from: -6, to: FOOT - 1 });
    kit.near("graniteGrey").walls(
      foot.map(([x, z]): P2 => [x * 1.03, z * 1.03]),
      { from: FOOT - 2, to: FOOT, bottom: true },
    );
    for (let i = 0; i < 4; i++) {
      const w = wall(foot[i]!, foot[(i + 1) % 4]!);
      for (let k = 0; k < 7; k++) {
        const u = (w.long * (k + 0.5)) / 7;
        const half = k === 3 ? 3 : 2;
        const high = k === 3 ? 13 : 9;
        kit
          .near("warmWindow")
          .facing(
            [
              w.at(u - half, 0, 0.08),
              w.at(u + half, 0, 0.08),
              w.at(u + half, high, 0.08),
              w.at(u - half, high, 0.08),
            ],
            w.out,
          );
        kit
          .near("graniteGrey")
          .bar(w.at(u + half + 0.6, -2, 0.4), w.at(u + half + 0.6, 18, 0.4), 1);
        kit.near("lineDark").line([w.at(u, 0, 0.12), w.at(u, high, 0.12)], 0.08);
      }
    }
    for (const [a, b, high] of QUARTERS) {
      const w = wall(a, b);
      const apex: V3 = [0, high + RISE, 0];
      // Outer wall, the two walls towards the middle, the sloped roof.
      kit.both("curtainBlue").facing([at(a, FOOT), at(b, FOOT), at(b, high), at(a, high)], w.out);
      for (const [p, q] of [
        [a, b],
        [b, a],
      ] as const) {
        const out: V3 = [p[0] - q[0], 0, p[1] - q[1]];
        kit.both("curtainBlue").facing([at(p, FOOT), at(o, FOOT), apex, at(p, high)], out);
      }
      kit.both("curtainBlue").facing([at(a, high), at(b, high), apex], [w.out[0], 1, w.out[2]]);
      // The light: the edges, the roof, and a cross in every module.
      light.line([at(a, FOOT), at(a, high), apex, at(b, high), at(b, FOOT)], 0.28);
      light.line([at(a, high), at(b, high)], 0.28);
      for (let y = FOOT; y < high - 1; y += MODULE) {
        const up = y + MODULE;
        light.line([w.at(0, y, 0.35), w.at(w.long, up, 0.35)], 0.3);
        light.line([w.at(w.long, y, 0.35), w.at(0, up, 0.35)], 0.3);
        kit.near("steelPale").bar(w.at(0, up, 0.1), w.at(w.long, up, 0.1), 0.5, 1.4);
      }
      for (let k = 1; k < 8; k++) {
        const u = (w.long * k) / 8;
        kit.near("linePale").line([w.at(u, FOOT, 0.1), w.at(u, high, 0.1)], 0.09, 6);
      }
      for (let y = FOOT + 4; y < high; y += 4)
        kit.near("lineDark").line([w.at(0, y, 0.06), w.at(w.long, y, 0.06)], 0.07, 4);
    }
    // Where a quarter rises above its neighbours, a zigzag over the inner wall.
    const inner: readonly (readonly [P2, number, number])[] = [
      [SE, 176, 280],
      [SW, 124, 280],
      [NE, 72, 176],
      [NW, 72, 124],
    ];
    for (const [corner, low, high] of inner) {
      light.line([at(corner, low), at(corner, high)], 0.28);
      for (let y = low, k = 0; y < high - 1; y += MODULE, k++)
        light.line([at(k % 2 ? o : corner, y), at(k % 2 ? corner : o, y + MODULE)], 0.25);
    }
    light.line(
      [
        [0, FOOT + 72, 0],
        [0, 307, 0],
      ],
      0.25,
    );
    // The two masts on the highest roof.
    for (const corner of [SE, SW]) {
      const [x, z] = mid(corner, o, 0.7);
      const base = 280 + RISE * 0.7;
      kit.both("steelWhite").bar([x, base - 3, z], [x, 330, z], 1.6);
      kit.both("floodSteelBright").bar([x, 330, z], [x, 359, z], 0.8, 0.8, true);
      for (let y = base + 6; y < 356; y += 8) kit.near("lineLamp").lamp([x, y, z + 0.8], 0.3);
      kit.both("lineLampRed").lamp([x, 359.5, z], 0.7);
    }
  },
};

/** Its three slabs from the harbour back: from z to z, and how high. */
const SLABS = [
  [-28, -9.5, 130],
  [-9.5, 9.5, 174],
  [9.5, 28, 103],
] as const;
/** The floors between the double-height ones from which the slabs hang. */
const ZONES = [35, 70, 103, 130, 155];
const MASTS = 17;

/** 1985, 179 m: three slabs that hang from steel masts, the hangers outside. */
export const bankWithFrame: Model = {
  id: "bank-with-frame",
  marks: [2],
  at: [-1078, 5, 524],
  bearing: 14.6,
  build(kit) {
    for (const [z0, z1, high] of SLABS) {
      const z = (z0 + z1) / 2;
      const deep = z1 - z0 - 0.6;
      const floors = [12, ...ZONES.filter((y) => y < high), high];
      for (let i = 1; i < floors.length; i++) {
        const low = floors[i - 1]! + (i > 1 ? 7 : 0);
        const up = floors[i]!;
        if (up > low)
          kit
            .both("curtain")
            .walls(rect(0, z, 62, deep), { from: low, to: up, bottom: true, storey: 4.1 });
        if (up < high || up === 130 || up === 103) {
          // The open floor: set back, warmly lit.
          if (up < high) {
            kit.both("warmWindow").walls(rect(0, z, 58, deep - 3), { from: up, to: up + 7 });
            for (let x = -28; x <= 28; x += 4)
              for (const face of [z - (deep - 3) / 2 - 0.1, z + (deep - 3) / 2 + 0.1])
                kit.near("steelDark").bar([x, up, face], [x, up + 7, face], 0.35);
          }
        }
        for (const y of [low, up])
          kit.near("steelPale").walls(rect(0, z, 63, deep + 0.6), { from: y - 0.5, to: y + 0.3 });
      }
      kit.both("steelGrey").walls(rect(0, z, 40, deep * 0.6), { from: high, to: high + 4 });
    }
    // The lit ceiling over the open square, and the two escalators into it.
    kit.both("floodCream").walls(rect(0, 0, 61, 55), { from: 10.6, to: 11.6, bottom: true });
    for (let x = -24; x <= 24; x += 12)
      for (let z = -22; z <= 22; z += 11)
        kit.near("lampWarm").walls(rect(x, z, 2.4, 2.4), { from: 10.3, to: 10.6, bottom: true });
    for (const x of [-7, 7]) {
      kit.near("steelPale").bar([x, 0, -24], [x * 0.3, 11, 2], 2.2, 1);
      kit.near("lineLampWarm").line(
        [
          [x + 1.2, 1, -24],
          [x * 0.3 + 1.2, 12, 2],
        ],
        0.1,
      );
    }
    // Eight masts of four tubes.
    for (const x of [-MASTS, MASTS])
      for (const [z, high] of [
        [-30, 137],
        [-9.5, 182],
        [9.5, 182],
        [30, 110],
      ] as const) {
        for (const dx of [-1.7, 1.7])
          for (const dz of [-1.2, 1.2])
            kit.near("floodSteel").bar([x + dx, -3, z + dz], [x + dx, high, z + dz], 0.9);
        kit.far("floodSteel").bar([x, -3, z], [x, high, z], 3.6, 2.6);
        for (let y = 6; y < high; y += 4.1)
          for (const dz of [-1.2, 1.2])
            kit.near("steelGrey").bar([x - 1.7, y, z + dz], [x + 1.7, y, z + dz], 0.45);
        kit.near("floodSteelWhite").walls(rect(x, z, 4.6, 3.6), { from: high, to: high + 1 });
      }
    // The coat hangers, on the harbour side and behind: on whatever face stands there at that height.
    for (const side of [-1, 1])
      for (const y of ZONES) {
        const z = side < 0 ? (y < 130 ? -31.6 : -10.6) : y < 103 ? 31.6 : 10.6;
        const [low, top] = [y - 1, y + 9];
        kit.both("floodSteelWhite").bar([-32, low, z], [32, low, z], 0.7, 1.1);
        kit.near("floodSteelWhite").bar([-32, y + 7, z], [32, y + 7, z], 0.6, 0.6);
        for (const x of [-MASTS, MASTS]) {
          for (const end of [x - 15, x + 15]) {
            kit.both("floodSteelWhite").bar([x, top, z], [end, low, z], 1.4, 1.4);
            kit.both("lineLamp").line(
              [
                [x, top + 0.2, z + side * 0.9],
                [end, low + 0.2, z + side * 0.9],
              ],
              0.2,
            );
            kit.both("lineLampRed").line(
              [
                [end, low, z + side * 0.8],
                [end, low + 7, z + side * 0.8],
              ],
              0.22,
            );
          }
          kit.both("lineLampRed").line(
            [
              [x, low, z + side * 1.4],
              [x, top, z + side * 1.4],
            ],
            0.3,
          );
          // The hangers on which the floors below hang.
          for (const end of [x - 15, x + 15])
            kit.near("linePale").line(
              [
                [end, low, z],
                [end, Math.max(12, low - 28), z],
              ],
              0.2,
            );
        }
      }
    // The service towers at both ends.
    for (const x of [-34, 34])
      for (const [z, high] of [
        [-19, 120],
        [0, 164],
        [19, 93],
      ] as const) {
        kit.both("steelGrey").walls(rect(x, z, 4, 9), { from: -3, to: high });
        kit.near("lineFloodSteel").line(
          [
            [x + Math.sign(x) * 2.1, 2, z],
            [x + Math.sign(x) * 2.1, high, z],
          ],
          0.2,
        );
      }
    // The two cranes on the roof, for the windows.
    for (const s of [-1, 1]) {
      kit.both("steelWhite").walls(rect(s * 12, 0, 5, 6), { from: 178, to: 181 });
      kit.both("floodSteelWhite").bar([s * 12, 180, 0], [s * 27, 183, -s * 4], 1, 1.4, true);
      kit.near("steelDark").bar([s * 12, 180, 0], [s * 7, 182, s * 1.5], 2.4, 2, true);
      kit.near("lineLampRed").lamp([s * 27, 183.8, -s * 4], 0.5);
    }
  },
};

const LIPPO = [-670, 628] as const;
const TOWERS: readonly (readonly [number, readonly P2[]])[] = [
  [
    180,
    from(...LIPPO, [
      [-668.3, 600.3],
      [-680.7, 590.5],
      [-698.7, 591.7],
      [-710.5, 606.3],
      [-708.1, 624.2],
      [-696.2, 633.4],
      [-678.6, 632.7],
      [-666.8, 617.5],
    ]),
  ],
  [
    166,
    from(...LIPPO, [
      [-630, 631.7],
      [-641.7, 622.3],
      [-660.3, 623.4],
      [-672.3, 638.5],
      [-670.3, 655.5],
      [-657.8, 665.1],
      [-639.3, 663.9],
      [-628.8, 650.3],
    ]),
  ],
];

/** 1988, 186 and 172 m: two octagons of mirror glass, clasped in groups of floors. */
export const koalaTowers: Model = {
  id: "koala-towers",
  marks: [10],
  at: [LIPPO[0], 6, LIPPO[1]],
  build(kit) {
    TOWERS.forEach(([high, outline], t) => {
      const n = outline.length;
      const centre = outline.reduce((s, p): P2 => [s[0] + p[0] / n, s[1] + p[1] / n], [0, 0]);
      const around = (k: number): P2[] => outline.map((p) => mid(centre, p, k));
      kit.both("lampWarm").walls(around(0.7), { from: -4, to: 9 });
      kit.both("curtainBlue").walls(around(0.92), { from: 9, to: high - 6 });
      kit.both("curtainBlue").walls(around(1.1), { from: high - 26, to: high, bottom: true });
      kit.both("steelSlate").walls(around(0.6), { from: high, to: high + 5 });
      kit.near("lineLamp").line(
        [...around(1.12), around(1.12)[0]!].map((p) => at(p, high)),
        0.16,
      );
      around(0.92).forEach((p) =>
        kit.both("lineFloodWhite").line([at(p, 9), at(p, high - 26)], 0.16),
      );
      // The clasps: two arms and a back, like a C.
      const groups = [
        [34, 64],
        [78, 108],
        [118, 142],
      ] as const;
      groups.forEach(([low, top], g) => {
        for (let k = (g + t) % 2; k < n; k += 2) {
          const [a, b] = [outline[k]!, outline[(k + 1) % n]!];
          const inside = (p: P2): P2 => mid(centre, p, 0.9);
          const w = wall(mid(centre, a, 0.92), mid(centre, b, 0.92));
          const box = (u0: number, u1: number, y0: number, y1: number): void => {
            const p = w.at(u0, 0, 4.2);
            const q = w.at(u1, 0, 4.2);
            const corners: P2[] = [
              inside(mid(a, b, u0 / w.long)),
              [p[0], p[2]],
              [q[0], q[2]],
              inside(mid(a, b, u1 / w.long)),
            ];
            kit.both("curtain").walls(corners, { from: y0, to: y1, bottom: true });
          };
          const long = w.long;
          box(0.8, long - 0.8, top - 7, top);
          box(0.8, long - 0.8, low, low + 7);
          box(0.8, long * 0.36, low + 7, top - 7);
          const edge = (u: number, y: number): V3 => w.at(u, y, 4.4);
          kit
            .near("lineFloodCream")
            .line(
              [
                edge(long - 0.8, top),
                edge(0.8, top),
                edge(0.8, low),
                edge(long - 0.8, low),
                edge(long - 0.8, low + 7),
                edge(long * 0.36, low + 7),
                edge(long * 0.36, top - 7),
                edge(long - 0.8, top - 7),
                edge(long - 0.8, top),
              ],
              0.14,
            );
        }
      });
    });
  },
};

const disc = (w: ReturnType<typeof wall>, u: number, y: number, r: number, sides: number): V3[] =>
  Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * Math.PI * 2 + Math.PI / sides;
    return w.at(u + Math.cos(a) * r, y + Math.sin(a) * r, 0.09);
  });
const faces: readonly (readonly [P2, P2])[] = [
  [
    [-23.5, -17.5],
    [23.5, -17.5],
  ],
  [
    [26, -15],
    [26, 15],
  ],
  [
    [23.5, 17.5],
    [-23.5, 17.5],
  ],
  [
    [-26, 15],
    [-26, -15],
  ],
];
/** 1973, 178.5 m: pale aluminium, row on row of round windows. */
export const roundWindows: Model = {
  id: "round-windows",
  marks: [11],
  at: [-1117.2, 4, 222.1],
  bearing: 32.3,
  build(kit) {
    const outline = cut(0, 0, 52, 35, 2.5);
    kit.both("warmWindow").walls(cut(0, 0, 47, 30, 2), { from: -4, to: 11 });
    for (const x of [-22, -11, 0, 11, 22])
      for (const z of [-16.5, 16.5]) kit.near("floodSteel").bar([x, -4, z], [x, 11, z], 2);
    kit.both("floodSteel").walls(outline, { from: 11, to: 168, bottom: true });
    kit.both("floodSteel").walls(cut(0, 0, 50, 33, 2), { from: 172, to: 175.5 });
    kit.both("lampWindow").walls(cut(0, 0, 46, 29, 2), { from: 168, to: 172, top: false });
    kit.near("steelPale").walls(cut(0, 0, 24, 16, 1), { from: 175.5, to: 178.5 });
    kit.near("lineLampRed").lamp([0, 180, 0], 0.5);
    faces.forEach(([a, b], f) => {
      const w = wall(a, b);
      const across = Math.round(w.long / 3.5);
      for (let i = 0; i < across; i++)
        for (let k = 0; k < 44; k++) {
          const u = (w.long * (i + 0.5)) / across;
          const y = 14 + k * 3.45;
          const chance = Math.abs(Math.sin(i * 12.9 + k * 78.2 + f * 5.1) * 4375.8) % 1;
          const stuff = chance < 0.42 ? "warmWindow" : "glass";
          kit.near(stuff).facing(disc(w, u, y, 1.3, 12), w.out);
          if (i % 2 === 0 && k % 2 === 0 && chance < 0.6)
            kit.far("warmWindow").facing(disc(w, u, y, 1.7, 4), w.out);
        }
    });
  },
};
