/** St Peter's Square: the two arms of columns, the corridors up to the church, the obelisk and the two fountains. */
import type { Kit, Model } from "@vektor/hudson/landmarks/model";
import { circle, type P2, rect, type V3 } from "@vektor/shell/shape";

/** The obelisk, at the ground: the middle of the square. */
const AT: V3 = [-1884.4, 21.2, -692.8];
const TURN = Math.PI * 2;

/** The ground of the square rises to the church: metres above the obelisk's foot at world `x`. */
const RISE: readonly P2[] = [
  [-2085, 12.6],
  [-2040, 9.2],
  [-2000, 6],
  [-1960, 3.3],
  [-1920, 1.3],
  [-1880, -0.1],
  [-1840, -1],
  [-1800, -1.6],
  [-1760, -1.8],
];
function ground(x: number): number {
  const world = x + AT[0];
  const i = Math.max(
    1,
    RISE.findIndex(([at]) => at >= world),
  );
  const [[a, p], [b, q]] = [RISE[i - 1]!, RISE[i]!];
  return p + (q - p) * Math.max(0, Math.min(1, (world - a) / (b - a)));
}

const local = (points: readonly P2[]): P2[] => points.map(([x, z]) => [x - AT[0], z - AT[2]]);
/** The two edges of each arm, as the map has them, from the east end to the west. */
const ARMS = [
  {
    outer: local([
      [-1798, -638],
      [-1812, -612],
      [-1836, -588],
      [-1864, -576],
      [-1889, -574],
      [-1914, -580],
      [-1946, -601],
      [-1964, -624],
    ]),
    inner: local([
      [-1821, -630],
      [-1832, -616],
      [-1846, -605],
      [-1867, -596],
      [-1889, -595],
      [-1910, -599],
      [-1928, -611],
      [-1944, -633],
    ]),
  },
  {
    outer: local([
      [-1804, -753],
      [-1816, -775],
      [-1837, -795],
      [-1860, -806],
      [-1886, -809],
      [-1911, -805],
      [-1936, -792],
      [-1954, -774],
      [-1967, -750],
    ]),
    inner: local([
      [-1823, -745],
      [-1831, -761],
      [-1845, -776],
      [-1864, -786],
      [-1887, -789],
      [-1915, -783],
      [-1929, -773],
      [-1940, -760],
      [-1950, -741],
    ]),
  },
] as const;

/** `n` points evenly along a line, rounded at its corners. */
function along(path: readonly P2[], n: number): P2[] {
  const fine: P2[] = [];
  for (let i = 0; i + 1 < path.length; i++) {
    const [a, b, c, d] = [
      path[i - 1] ?? path[i]!,
      path[i]!,
      path[i + 1]!,
      path[i + 2] ?? path[i + 1]!,
    ];
    for (let k = 0; k < 6; k++) {
      const t = k / 6;
      const at = (j: 0 | 1): number =>
        0.5 *
        (2 * b[j] +
          (c[j] - a[j]) * t +
          (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
          (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      fine.push([at(0), at(1)]);
    }
  }
  fine.push(path.at(-1)!);
  const long = [0];
  for (let i = 1; i < fine.length; i++)
    long.push(
      long[i - 1]! + Math.hypot(fine[i]![0] - fine[i - 1]![0], fine[i]![1] - fine[i - 1]![1]),
    );
  return Array.from({ length: n }, (_, k): P2 => {
    const s = (k / (n - 1)) * long.at(-1)!;
    const i = Math.max(
      1,
      long.findIndex((l) => l >= s - 1e-6),
    );
    const t = (s - long[i - 1]!) / (long[i]! - long[i - 1]! || 1);
    const [a, b] = [fine[i - 1]!, fine[i]!];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  });
}
const mix = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** A statue on a roof: a plain figure on its block. */
function statue(kit: Kit, [x, y, z]: V3, high: number): void {
  kit.near("floodStoneMid").box([x, y + 0.35, z], [0.9, 0.7, 0.9], false);
  const h = high;
  kit.near("floodStone").lathe(
    [x, y + 0.7, z],
    [
      [0, 0.5],
      [h * 0.45, 0.32],
      [h * 0.72, 0.5],
      [h * 0.8, 0.14],
      [h * 0.9, 0.24],
      [h, 0],
    ],
    5,
  );
}

/** Heights above the obelisk's foot: the top of the capitals, of the frieze, of the cornice. */
const [CAPITAL, FRIEZE, CORNICE] = [13.6, 15.6, 16.8];

function column(
  kit: Kit,
  [x, z]: P2,
  rich: boolean,
  stuff: "floodStone" | "floodStoneMid" = "floodStone",
): void {
  const foot = ground(x) - 0.3;
  const h = CAPITAL - foot;
  const profile: readonly P2[] = rich
    ? [
        [0, 1.15],
        [0.6, 1.1],
        [0.9, 0.82],
        [h * 0.4, 0.84],
        [h - 1, 0.7],
        [h - 0.8, 0.82],
        [h - 0.5, 0.72],
        [h, 1.1],
      ]
    : [
        [0, 1],
        [0.8, 0.82],
        [h - 0.7, 0.72],
        [h, 1.1],
      ];
  // Round in two shades: the side towards the river bright, the other a step darker.
  const half = rich ? 6 : 4;
  kit.near(stuff).lathe([x, foot, z], profile, half, [-1.9, 0.9]);
  kit
    .near(stuff === "floodStone" ? "floodStoneMid" : "floodStoneDim")
    .lathe([x, foot, z], profile, half, [0.9, TURN - 1.9]);
  if (rich) kit.near("floodStoneMid").box([x, foot + h - 0.1, z], [2.2, 0.35, 2.2]);
}

/** The roof over an arm or a corridor: ceiling in the dark, frieze and cornice along both edges. */
function entablature(kit: Kit, outer: readonly P2[], inner: readonly P2[]): void {
  for (let i = 1; i < outer.length; i++) {
    const quad = (y: number): V3[] => [
      [outer[i - 1]![0], y, outer[i - 1]![1]],
      [outer[i]![0], y, outer[i]![1]],
      [inner[i]![0], y, inner[i]![1]],
      [inner[i - 1]![0], y, inner[i - 1]![1]],
    ];
    kit.both("floodStoneDim").facing(quad(CAPITAL), [0, -1, 0]);
    kit.both("floodStoneDim").facing(quad(CORNICE), [0, 1, 0]);
    for (const [edge, other] of [
      [outer, inner],
      [inner, outer],
    ] as const) {
      const [a, b] = [edge[i - 1]!, edge[i]!];
      const out: V3 = [a[0] - other[i - 1]![0], 0, a[1] - other[i - 1]![1]];
      const wall = (
        stuff: "floodStone" | "floodStoneMid" | "floodCream",
        from: number,
        to: number,
      ) =>
        kit.both(stuff).facing(
          [
            [a[0], from, a[1]],
            [b[0], from, b[1]],
            [b[0], to, b[1]],
            [a[0], to, a[1]],
          ],
          out,
        );
      wall("floodStoneMid", CAPITAL, CAPITAL + 0.8);
      wall("floodCream", CAPITAL + 0.8, FRIEZE);
      wall("floodStone", FRIEZE, CORNICE);
      kit
        .near("floodStone")
        .bar([a[0], CORNICE - 0.3, a[1]], [b[0], CORNICE - 0.3, b[1]], 0.9, 0.6);
      // The balustrade.
      kit
        .near("floodStone")
        .bar([a[0], CORNICE + 1.15, a[1]], [b[0], CORNICE + 1.15, b[1]], 0.35, 0.25);
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let s = 0.6; s < long; s += 1.2) {
        const p = mix(a, b, s / long);
        kit.near("floodStoneMid").box([p[0], CORNICE + 0.55, p[1]], [0.35, 1.1, 0.35], false);
      }
    }
  }
}

/** The front of a temple at the eastern end of an arm: the gable on four columns. */
function temple(kit: Kit, outer: P2, inner: P2, next: P2): void {
  const u: P2 = mix(
    [0, 0],
    [outer[0] - inner[0], outer[1] - inner[1]],
    1 / Math.hypot(outer[0] - inner[0], outer[1] - inner[1]),
  );
  const wide = Math.hypot(outer[0] - inner[0], outer[1] - inner[1]) + 3;
  // Outwards: away from the next point of the arm.
  let n: P2 = [-u[1], u[0]];
  if (n[0] * (inner[0] - next[0]) + n[1] * (inner[1] - next[1]) < 0) n = [-n[0], -n[1]];
  const middle = mix(outer, inner, 0.5);
  const at = (s: number, out: number, y: number): V3 => [
    middle[0] + u[0] * s + n[0] * out,
    y,
    middle[1] + u[1] * s + n[1] * out,
  ];
  for (const s of [-0.47, -0.22, 0.22, 0.47]) {
    const p = at(s * wide, 1.6, 0);
    column(kit, [p[0], p[2]], true);
  }
  kit
    .both("floodStone")
    .bar(at(-wide / 2 - 0.6, 1.4, 15.7), at(wide / 2 + 0.6, 1.4, 15.7), 2.8, 2.2, true);
  const gable = [
    at(-wide / 2, 2.3, CORNICE),
    at(wide / 2, 2.3, CORNICE),
    at(0, 2.3, CORNICE + 4.2),
  ];
  kit.both("floodStoneMid").facing(gable, [n[0], 0, n[1]]);
  kit
    .both("floodStoneMid")
    .facing(
      [at(-wide / 2, 0.4, CORNICE), at(wide / 2, 0.4, CORNICE), at(0, 0.4, CORNICE + 4.2)],
      [-n[0], 0, -n[1]],
    );
  for (const s of [-1, 1])
    kit
      .both("floodStone")
      .bar(at((s * wide) / 2, 1.7, CORNICE + 0.2), at(0, 1.7, CORNICE + 4.4), 2, 0.7, true);
  statue(kit, at(0, 1.6, CORNICE + 4.3), 3.2);
  for (const s of [-1, 1]) statue(kit, at((s * wide) / 2, 1.6, CORNICE + 0.4), 3);
}

function arms(kit: Kit): void {
  for (const arm of ARMS) {
    const n = 29;
    const [outer, inner] = [along(arm.outer, n), along(arm.inner, n)];
    // Four rows of columns; those by the road are made with more care.
    for (const t of [0.07, 0.35, 0.65, 0.93]) {
      const row = outer.map((p, i) => mix(p, inner[i]!, t));
      row.forEach((p, i) => {
        const edge = t === 0.07 || t === 0.93;
        // The rows within stand in the shade of the roof.
        column(kit, p, i < 7 && edge, edge ? "floodStone" : "floodStoneMid");
      });
      for (let i = 1; i < row.length; i += 4)
        kit
          .far("floodStone")
          .box([row[i]![0], (CAPITAL - 1) / 2, row[i]![1]], [1.8, CAPITAL + 1, 1.8], false);
    }
    entablature(kit, outer, inner);
    for (let i = 1; i < n - 1; i++) {
      const s = mix(inner[i]!, outer[i]!, 0.03);
      statue(kit, [s[0], CORNICE + 1, s[1]], 3.1);
      if (i % 2) {
        const o = mix(outer[i]!, inner[i]!, 0.03);
        statue(kit, [o[0], CORNICE + 1, o[1]], 3.1);
      }
    }
    temple(kit, outer[0]!, inner[0]!, inner[1]!);
  }
}

/** The closed corridors from the arms up to the front, rising with the ground. */
function corridors(kit: Kit): void {
  for (const [west, east] of [
    [
      [local([[-2075, -754]])[0]!, local([[-2075, -741]])[0]!],
      [local([[-1967, -752]])[0]!, local([[-1954, -740]])[0]!],
    ],
    [
      [local([[-2080, -611]])[0]!, local([[-2080, -625]])[0]!],
      [local([[-1964, -624]])[0]!, local([[-1944, -633]])[0]!],
    ],
  ] as const) {
    // [the edge away from the square, the edge towards it]
    const n = 8;
    const pts = (side: 0 | 1): P2[] =>
      Array.from({ length: n }, (_, i): P2 => mix(west[side]!, east[side]!, i / (n - 1)));
    const [outer, inner] = [pts(0), pts(1)];
    for (let i = 1; i < n; i++) {
      // Both ends of a piece, the western end higher.
      const rise = (k: number): number =>
        Math.max(0, ground((outer[k]![0] + inner[k]![0]) / 2) * 0.85);
      for (const [edge, other] of [
        [outer, inner],
        [inner, outer],
      ] as const) {
        const [a, b] = [edge[i - 1]!, edge[i]!];
        const [p, q] = [rise(i - 1), rise(i)];
        const out: V3 = [a[0] - other[i - 1]![0], 0, a[1] - other[i - 1]![1]];
        const size = Math.hypot(out[0], out[2]);
        const push = (v: P2, m: number): P2 => [
          v[0] + (out[0] / size) * m,
          v[1] + (out[2] / size) * m,
        ];
        const wall = (
          stuff: "floodStone" | "floodStoneMid" | "floodCream" | "floodStoneDim",
          from: number,
          to: number,
          m = 0,
        ): void => {
          const [u, v] = [push(a, m), push(b, m)];
          kit.both(stuff).facing(
            [
              [u[0], from + p, u[1]],
              [v[0], from + q, v[1]],
              [v[0], to + q, v[1]],
              [u[0], to + p, u[1]],
            ],
            out,
          );
        };
        wall("floodStoneMid", -4, 11);
        wall("floodCream", 11, 13);
        wall("floodStone", 13, 14.4, 0.4);
        // Pilasters and windows.
        for (const t of [0.06, 0.5]) {
          const c = push(mix(a, b, t), 0.25);
          const y = p + (q - p) * t;
          kit.near("floodStone").box([c[0], y + 5.5, c[1]], [1.1, 11, 1.1], false);
        }
        for (const t of [0.28, 0.75]) {
          const [u, v] = [mix(a, b, t - 0.09), mix(a, b, t + 0.09)];
          const y = p + (q - p) * t;
          for (const [stuff, lo, hi] of [
            ["floodStoneDim", 2.5, 6],
            [t > 0.5 && i % 3 === 0 ? "warmWindow" : "floodStoneDim", 7.5, 9.8],
          ] as const) {
            const [s, e] = [push(u, 0.08), push(v, 0.08)];
            kit.near(stuff).facing(
              [
                [s[0], y + lo, s[1]],
                [e[0], y + lo, e[1]],
                [e[0], y + hi, e[1]],
                [s[0], y + hi, s[1]],
              ],
              out,
            );
          }
        }
      }
      kit.both("floodStoneDim").facing(
        [
          [outer[i - 1]![0], 14.4 + rise(i - 1), outer[i - 1]![1]],
          [outer[i]![0], 14.4 + rise(i), outer[i]![1]],
          [inner[i]![0], 14.4 + rise(i), inner[i]![1]],
          [inner[i - 1]![0], 14.4 + rise(i - 1), inner[i - 1]![1]],
        ],
        [0, 1, 0],
      );
      const s = mix(inner[i]!, outer[i]!, 0.04);
      statue(kit, [s[0], 14.4 + rise(i), s[1]], 3.1);
      const m = mix(mix(inner[i - 1]!, inner[i]!, 0.5), mix(outer[i - 1]!, outer[i]!, 0.5), 0.04);
      statue(kit, [m[0], 14.4 + (rise(i - 1) + rise(i)) / 2, m[1]], 3.1);
    }
  }
}

/** Red granite of Egypt, 25 m on its base; lit from two sides, so each face shows. */
function obelisk(kit: Kit): void {
  for (const [w, from, to] of [
    [11, -1, 0.5],
    [8, 0.5, 1.5],
  ] as const)
    kit.near("floodStoneMid").walls(rect(0, 0, w, w), { from, to });
  kit.both("floodStone").walls(rect(0, 0, 5, 5), { from: 1.5, to: 6.6 });
  kit.near("floodStoneMid").walls(rect(0, 0, 4.2, 4.2), { from: 2.6, to: 5.6, top: false });
  kit.near("floodCream").walls(rect(0, 0, 5.8, 5.8), { from: 6.6, to: 7.3, bottom: true });
  kit.near("bronzeDark").box([0, 7.65, 0], [2.4, 0.7, 2.4]);
  const [low, high] = [rect(0, 0, 2.9, 2.9), rect(0, 0, 1.9, 1.9)];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    // The faces towards the church and the sides bright or dim in turn.
    const stuff = i % 2 ? "floodBrick" : "floodStoneMid";
    const [a, b, c, d] = [low[i]!, low[j]!, high[j]!, high[i]!];
    const out: V3 = [a[0] + b[0], 0, a[1] + b[1]];
    kit.both(stuff).facing(
      [
        [a[0], 8, a[1]],
        [b[0], 8, b[1]],
        [c[0], 31, c[1]],
        [d[0], 31, d[1]],
      ],
      out,
    );
    kit.both(stuff).facing(
      [
        [d[0], 31, d[1]],
        [c[0], 31, c[1]],
        [0, 33.4, 0],
      ],
      out,
    );
  }
  kit.near("floodGold").lathe(
    [0, 33.3, 0],
    [
      [0, 0.12],
      [0.5, 0.55],
      [1, 0.1],
      [2.2, 0],
    ],
    8,
  );
  // Lamps and posts round it.
  for (const [x, z] of circle(0, 0, 9.5, 16, TURN / 32)) {
    kit.near("floodStoneMid").box([x, 0.4, z], [0.6, 1, 0.6]);
    kit.near("lampAmber").box([x, 1.05, z], [0.3, 0.3, 0.3]);
  }
}

/** A wide basin, a foot, a bowl on it, and the water that stands up out of it and falls round it. */
function fountain(kit: Kit, x: number, z: number): void {
  const y = ground(x) - 0.2;
  const round = (
    stuff: Parameters<Kit["near"]>[0],
    profile: readonly P2[],
    sides: number,
  ): void => {
    kit.near(stuff).lathe([x, y, z], profile, sides);
  };
  round(
    "floodStoneMid",
    [
      [0, 7.6],
      [0.9, 8],
    ],
    24,
  );
  round(
    "floodStone",
    [
      [0.9, 8.5],
      [1.3, 8.5],
      [1.3, 7.6],
    ],
    24,
  );
  kit.near("floodFallDim").flat(circle(x, z, 7.6, 24), y + 1.15);
  round(
    "floodStone",
    [
      [1, 2.2],
      [1.6, 1.2],
      [3.6, 0.9],
      [4.1, 1.6],
    ],
    12,
  );
  round(
    "floodStoneMid",
    [
      [4.1, 1.6],
      [4.9, 4.1],
    ],
    20,
  );
  round(
    "floodStone",
    [
      [4.9, 4.3],
      [5.3, 4.2],
      [5.1, 3.6],
    ],
    20,
  );
  // The jet, the spray at its head that falls in a bell, and the drops from the rim.
  round(
    "floodFall",
    [
      [5.2, 0.7],
      [8.6, 0.28],
      [9.6, 0],
    ],
    8,
  );
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TURN;
    const p = (r: number, h: number): V3 => [x + Math.cos(a) * r, y + h, z + Math.sin(a) * r];
    kit
      .near(i % 2 ? "floodWhite" : "floodFall")
      .bars([p(0.2, 8.8), p(1.4, 8.4), p(2.3, 7), p(2.8, 5.3)], 0.16, 0.12);
    kit
      .near(i % 2 ? "floodFall" : "floodFallDim")
      .bars([p(4.25, 5.2), p(5, 4), p(5.4, 1.2)], 0.5, 0.1);
  }
  kit.far("floodStone").box([x, y + 2.5, z], [6, 5, 6]);
  kit.far("floodFall").box([x, y + 6.5, z], [3, 3, 3]);
}

export const SQUARE: Model = {
  id: "st-peters-square",
  marks: [12],
  at: AT,
  far: 800,
  build(kit) {
    arms(kit);
    corridors(kit);
    obelisk(kit);
    // To the north and the south on the long axis.
    fountain(kit, 0.4, -55.5);
    fountain(kit, 0.4, 55.5);
  },
};
