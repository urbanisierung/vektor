/** What stands around the city: on the Rhine, on the hills, in Rastatt and Baden-Baden. */
import type { V3 } from "@vektor/shell";
import type { Kit, Model } from "../kit/model";
import { circle, type Outline, type P2, rank } from "../kit/shape";
import { battlements, block, bowl, house, inset, placed, portico, roofed } from "./parts";

/** Walls of a ruin: no roof, every stretch another height. */
function ruin(kit: Kit, o: Outline, high: number, thick = 1.7): void {
  o.forEach((a, i) => {
    const b = o[(i + 1) % o.length]!;
    const top = high * (0.62 + 0.38 * Math.abs(Math.sin(i * 2.7 + 1)));
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    kit
      .both("brownstone")
      .bar([a[0], top / 2 - 5, a[1]], [b[0], top / 2 - 5, b[1]], thick, top + 10, true);
    for (let k = 1; k < long / 5; k++) {
      const t = (k * 5) / long;
      const at: V3 = [a[0] + (b[0] - a[0]) * t, 0, a[1] + (b[1] - a[1]) * t];
      const yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
      for (let y = 3; y < top - 3; y += 5)
        placed(kit.near("black"), at, yaw, (s) => s.box([0, y, 0], [1.1, 1.9, thick + 0.06]));
      placed(kit.near("brownstone"), at, yaw, (s) =>
        s.box([0, top - 0.2, 0], [1.6 + (k % 3), 0.7 + (k % 2), thick]),
      );
    }
  });
}

const turmberg: Model = {
  id: "turmberg",
  marks: [10],
  at: [15033, 135, -7434],
  build(kit) {
    const tower: P2[] = [
      [5, 8.5],
      [-1.1, 0.5],
      [-8.5, 6],
      [-2.4, 14],
    ];
    kit.both("granite").walls(tower, { from: -6, to: 27 });
    kit.both("brownstone").walls(inset(tower, -0.35), { from: 25.8, to: 27.2, bottom: true });
    battlements(kit.both("granite"), inset(tower, 0.3), 27.2, 1.1);
    for (const y of [7, 14, 21])
      tower.forEach((a, i) => {
        const b = tower[(i + 1) % 4]!;
        kit.near("black").walls(block((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.8, 0.8, 0.9), {
          from: y,
          to: y + 1.9,
        });
      });
    // The terrace over the city, walled.
    const terrace = circle(-16, 2, 21, 20);
    kit.both("granite").walls(terrace, { from: -9, to: 0.5, top: false });
    kit.both("plaza").flat(terrace, 0.45);
    kit.near("line").line(
      [...terrace, terrace[0]!].map(([x, z]): V3 => [x, 1.5, z]),
      0.05,
    );
    kit.near("lineRed").line(
      [
        [-1.8, 27, 7.2],
        [-1.8, 35, 7.2],
      ],
      0.08,
    );
  },
};

const wettersbach: Model = {
  id: "wettersbach-tower",
  marks: [11],
  at: [12550, 215.6, -2964],
  far: 3500,
  build(kit) {
    kit.both("roofPale").lathe(
      [0, 0, 0],
      [
        [-4, 6.2],
        [20, 4.9],
        [70, 4.1],
        [104, 3.6],
      ],
      24,
    );
    for (const [y, r] of [
      [75, 14],
      [83, 11],
      [92, 8.5],
    ] as const) {
      kit.both("steelWhite").lathe(
        [0, y, 0],
        [
          [0, 4],
          [1.4, r],
          [2.3, r],
          [2.3, 3.8],
        ],
        32,
      );
      kit.near("lineWhite").line(
        circle(0, 0, r - 0.2, 32)
          .concat([[r - 0.2, 0]])
          .map(([x, z]): V3 => [x, y + 3.5, z]),
        0.05,
      );
      for (const [x, z] of circle(0, 0, r - 1.6, 7, y))
        kit.near("white").lathe(
          [x, y + 2.3, z],
          [
            [0, 0.3],
            [0.5, 1.5],
            [3.2, 1.5],
            [3.5, 0.2],
          ],
          10,
        );
    }
    kit.both("curtain").lathe(
      [0, 77.3, 0],
      [
        [0, 11.5],
        [3.6, 11.5],
      ],
      32,
    );
    kit.both("roof").lathe(
      [0, 80.9, 0],
      [
        [0, 12],
        [0.6, 11.8],
        [0.8, 4],
      ],
      32,
    );
    for (let i = 0; i < 6; i++)
      kit.both(i % 2 ? "white" : "red").lathe(
        [0, 104 + i * 9, 0],
        [
          [0, 1.3 - i * 0.15],
          [9, 1.15 - i * 0.15],
        ],
        10,
      );
    for (const y of [84, 158.4]) kit.both("lineLampRed").lamp([y === 84 ? 14 : 0, y, 0], 0.4);
    kit.solid([0, 0, 0], [0, 75, 0], 10);
    kit.solid([0, 75, 0], [0, 98, 0], 26);
    kit.solid([0, 98, 0], [0, 158, 0], 4);
  },
};

/** Road and railway over the Rhine. The map has both decks; pylon, ropes, girders and trusses are added. */
const maxau: Model = {
  id: "maxau-bridges",
  at: [1706, 0, -11850],
  far: 2600,
  build(kit) {
    const ends: [V3, V3] = [
      [-143, 17.6, -53.6],
      [152, 5.7, 0.6],
    ];
    const on = (t: number): V3 => {
      // The deck as on the map: level over the river, falling to the right bank.
      const x = ends[0][0] + (ends[1][0] - ends[0][0]) * t;
      const z = ends[0][2] + (ends[1][2] - ends[0][2]) * t;
      const y = x < -20 ? 14.3 + (3.3 * (-20 - x)) / 123 : 14.3 - (8.6 * (x + 20)) / 172;
      return [x, y, z];
    };
    const n = 16;
    const cos = 295 / Math.hypot(295, 54.2);
    const side = (p: V3, w: number, y: number): V3 => [p[0] - w * 0.18, p[1] + y, p[2] + w * cos];
    for (let i = 0; i < n; i++)
      for (const w of [-16.6, 0, 16.6])
        kit
          .both("steelPale")
          .bar(side(on(i / n), w, -1.9), side(on((i + 1) / n), w, -1.9), w ? 0.8 : 4, 2.6);
    for (let i = 0; i <= 60; i++)
      kit
        .near("steelPale")
        .bar(side(on(i / 60), -16.6, -1.2), side(on(i / 60), 16.6, -1.2), 0.4, 1.1);
    // One pylon in the middle of the road, six ropes to it.
    const t0 = 0.6;
    const foot = on(t0);
    kit.both("steelPale").walls(block(foot[0], foot[2], 3.4, 2.2, 0.18), {
      from: -4,
      to: foot[1] + 46,
      into: block(foot[0], foot[2], 2.4, 1.7, 0.18),
    });
    kit
      .both("concrete")
      .walls(block(foot[0], foot[2], 5, 30, 0.18), { from: -6, to: foot[1] - 3.2 });
    for (const [up, reach] of [
      [44, 0.4],
      [32, 0.27],
      [20, 0.14],
    ] as const)
      for (const s of [-1, 1])
        for (const w of [-0.5, 0.5])
          kit.both("linePale").line([side(foot, w, up), side(on(t0 + s * reach), w, 0.4)], 0.22);
    kit.both("lineLampRed").lamp([foot[0], foot[1] + 47, foot[2]], 0.35);
    kit.solid([foot[0], 0, foot[2]], [foot[0], foot[1] + 46, foot[2]], 3.5);
    kit.solid(ends[0], on(0.42), 35, 3.4);
    kit.solid(on(0.42), ends[1], 35, 3.4);
    // The railway: two trusses for one track each.
    for (const [a, b] of [
      [
        [-152, 5.2, -3],
        [146, 7, 54],
      ],
      [
        [-151, 5.2, -10],
        [147, 7, 46],
      ],
    ] as [V3, V3][]) {
      const p = (t: number, w: number, y: number): V3 => [
        a[0] + (b[0] - a[0]) * t - w * 0.18,
        8.2 + y,
        a[2] + (b[2] - a[2]) * t + w * 0.98,
      ];
      const m = 24;
      for (const w of [-2.8, 2.8])
        for (let i = 0; i < m; i++) {
          const [s, e] = [i / m, (i + 1) / m];
          const up = (k: number): number => (k === 0 || k === m ? 0 : 12);
          kit.both("steelGreen").bar(p(s, w, 0), p(e, w, 0), 0.7, 1.1);
          kit.both("steelGreen").bar(p(s, w, up(i)), p(e, w, up(i + 1)), 0.6, 0.7);
          if (i) kit.near("steelGreen").bar(p(s, w, 0), p(s, w, 12), 0.35, 0.35);
          if (i > 0 && i < m - 1)
            kit.near("steelGreen").bar(p(i % 2 ? s : e, w, 0), p(i % 2 ? e : s, w, 12), 0.4, 0.4);
          if (i && w < 0) kit.near("steelGreen").bar(p(s, w, 12), p(s, -w, 12), 0.3, 0.4);
        }
      kit.solid([a[0], 13, a[2]], [b[0], 13, b[2]], 7, 14);
    }
    for (const [x, z] of [
      [-150, -5],
      [24.5, 28],
      [144, 50],
    ] as const)
      kit.both("granite").walls(block(x, z, 5, 17, 0.18), { from: -6, to: 7.4 });
  },
};

/** A chimney of concrete, its top painted for aircraft. `foot` and `top`: radii. */
function stack(
  kit: Kit,
  x: number,
  z: number,
  high: number,
  foot: number,
  top: number,
  bands: number,
): void {
  const r = (y: number): number => foot + (top - foot) * Math.min(1, y / high) ** 0.7;
  const plain = high - bands * 9;
  kit.both("roofPale").lathe(
    [x, 0, z],
    [0, 0.1, 0.25, 0.5, 0.75, 1].map((t): P2 => [t * plain, r(t * plain)]),
    24,
  );
  for (let i = 0; i < bands; i++)
    kit.both(i % 2 ? "white" : "red").lathe(
      [x, plain + i * 9, z],
      [
        [0, r(plain + i * 9)],
        [9, r(plain + i * 9 + 9)],
      ],
      24,
    );
  kit.both("black").lathe(
    [x, high, z],
    [
      [0, top],
      [-0.5, 0.1],
    ],
    24,
  );
  for (const t of [0.35, 0.68, 0.99]) {
    kit.near("steelGrey").lathe(
      [x, high * t, z],
      [
        [0, r(high * t)],
        [0, r(high * t) + 1.4],
        [0.25, r(high * t) + 1.4],
        [0.25, r(high * t)],
      ],
      24,
    );
    for (const [a, b] of circle(x, z, r(high * t) + 1.4, 4))
      kit.both("lineLampRed").lamp([a, high * t + 1, b], 0.4);
  }
  kit.solid([x, 0, z], [x, high, z], foot * 1.8);
}

/** The power plant in the port: tallest thing for a long way. */
const power: Model = {
  id: "rhine-port-power",
  marks: [12],
  at: [1874, 4.8, -9265],
  far: 3200,
  build(kit) {
    stack(kit, 212, 70, 233, 10.5, 6, 5);
    stack(kit, -122, 217, 234, 9.4, 6, 5);
    // Block 8: boiler house, stairs, bunkers, turbine hall, filters.
    const box = (
      o: P2[],
      to: number,
      stuff: "steelPale" | "steelBlue" | "steelSlate" | "steelGrey" | "steelWhite",
      from = -2,
    ): void => {
      kit.both(stuff).walls(o, { from, to });
      kit.near("roof").walls(inset(o, 1.5), { from: to, to: to + 0.4 });
    };
    const boiler: P2[] = [
      [111, -25],
      [109.5, 23.7],
      [151.4, 25],
      [153, -23.6],
    ];
    box(boiler, 116, "steelPale");
    for (const y of [28, 56, 84, 108])
      kit.both("steelSlate").walls(inset(boiler, -0.25), { from: y, to: y + 3 });
    box(block(158, 0, 9, 14, 0.03), 122, "steelSlate");
    box(
      [
        [151.4, 25],
        [177.4, 25.9],
        [179, -22.8],
        [153, -23.6],
      ],
      52,
      "steelGrey",
    );
    box(
      [
        [179.6, -41.9],
        [124.9, -43.6],
        [124.3, -24.6],
        [179, -22.8],
      ],
      68,
      "steelBlue",
    );
    box(
      [
        [62.9, -42.5],
        [59.2, 71.4],
        [107.9, 73],
        [111.5, -40.9],
      ],
      34,
      "steelPale",
    );
    kit.near("curtainDark").walls(
      [
        [62.6, -42],
        [58.9, 71],
        [60, 71],
        [63.6, -42],
      ],
      { from: 24, to: 30, bay: 6, storey: 6 },
    );
    box(
      [
        [229.2, -29.5],
        [198.9, -30.6],
        [195.9, 48.3],
        [226.2, 49.4],
      ],
      44,
      "steelGrey",
    );
    for (const z of [-20, 0, 20, 38])
      kit.near("steelSlate").walls(block(230.5, z, 3, 12, 0.03), { from: 0, to: 40 });
    for (const y of [40, 58]) kit.near("steelGrey").bar([185, y, 4], [204, y, 4], 7, 7);
    kit.near("steelGrey").bar([213, 48, 40], [212, 52, 66], 8, 8);
    // Coal: the round store and the belt to the bunkers.
    kit
      .both("steelWhite")
      .lathe([-27.5, 0, -6.5], [[-2, 47], [14, 47], ...bowl(47, 60, 8, 14)], 40);
    kit.near("steelGrey").lathe(
      [-27.5, 73.6, -6.5],
      [
        [0, 5],
        [4, 5],
        [5, 0.1],
      ],
      16,
    );
    kit.both("steelSlate").bar([-27.5, 76, -6.5], [116, 64, -33], 4.5, 4);
    kit.both("steelSlate").bar([-167, 9, -128], [122, 58, -40], 4.5, 4);
    for (let i = 1; i < 7; i++) {
      const t = i / 7;
      const [x, y, z] = [-167 + 289 * t, 9 + 49 * t, -128 + 88 * t];
      for (const s of [-1, 1])
        kit.near("steelGrey").bar([x - s * 5, -1, z + s * 3], [x, y - 2, z], 0.7, 0.7);
    }
    // Two gantry cranes for the coal barges at the Rhine's bank.
    for (const [x, z] of [
      [-215, -150],
      [-160, -225],
    ] as const) {
      for (const [u, v] of [
        [-9, -7],
        [9, -7],
        [-9, 7],
        [9, 7],
      ] as const)
        kit.near("steelBlue").bar([x + u, -2, z + v], [x + u * 0.8, 26, z + v * 0.6], 1.2, 1.2);
      kit.both("steelBlue").bar([x - 38, 27.5, z], [x + 26, 27.5, z], 3, 3);
      kit.both("steelBlue").bar([x, 27, z], [x, 44, z], 1.6, 1.6);
      kit.near("lineBlue").line(
        [
          [x - 38, 29, z],
          [x, 44, z],
          [x + 26, 29, z],
        ],
        0.15,
      );
      kit.near("steelWhite").box([x - 6, 21, z], [4, 4, 4]);
    }
  },
};

/** Columns, coolers and flares between the refinery's tanks. */
const refinery: Model = {
  id: "maxau-refinery",
  marks: [20],
  at: [4300, 4.8, -14080],
  far: 3000,
  build(kit) {
    stack(kit, -669, -279, 210, 7.4, 4, 5);
    stack(kit, -1928, 1801, 148, 3.9, 2.6, 4);
    // Four works in a row along the main pipes, each with its columns, furnace and rack.
    [
      [-560, -60],
      [-330, 20],
      [-60, 130],
      [150, 60],
    ].forEach(([x, z], w) => {
      const p = [x!, z!] as const;
      for (let i = 0; i < 7; i++) {
        const high = 24 + ((i * 37 + w * 23) % 46);
        const r = 1.3 + ((i * 5 + w) % 4) * 0.55;
        const at: V3 = [p[0] + (i - 3) * 13, 0, p[1] + ((i * 7) % 5) * 5];
        kit.both(i % 3 ? "steelPale" : "chrome").lathe(
          at,
          [
            [-2, r],
            [high, r],
            [high + r, 0.1],
          ],
          12,
        );
        for (let y = 8; y < high; y += 8)
          kit.near("steelGrey").lathe(
            [at[0], y, at[2]],
            [
              [0, r],
              [0, r + 1.2],
              [0.2, r + 1.2],
              [0.2, r],
            ],
            12,
          );
        kit.near("lineGrey").line(
          [
            [at[0] + r + 0.3, 0, at[2]],
            [at[0] + r + 0.3, high, at[2]],
          ],
          0.12,
        );
        kit.near("lineLampWarm").lamp([at[0], high * 0.6, at[2] - r - 1.2], 0.18);
        kit.near("lineLampWarm").lamp([at[0] + r + 1.2, high * 0.9, at[2]], 0.18);
      }
      kit.both("steelGrey").box([p[0] - 58, -2, p[1] + 8], [16, 26, 14]);
      kit.both("steelPale").lathe(
        [p[0] - 58, 24, p[1] + 8],
        [
          [0, 1.9],
          [34, 1.5],
        ],
        12,
      );
      for (let i = 0; i <= 10; i++)
        for (const s of [-4, 4])
          kit.near("steelDark").box([p[0] - 60 + i * 12, -2, p[1] - 14 + s], [0.6, 10, 0.6]);
      for (let k = 0; k < 7; k++)
        kit.near(k % 3 ? "steelPale" : "steelTan").pipe(
          [
            [p[0] - 60, 8.6, p[1] - 17 + k],
            [p[0] + 60, 8.6, p[1] - 17 + k],
          ],
          0.36,
          6,
        );
      for (let i = 0; i < 4; i++)
        kit.near("white").lathe(
          [p[0] - 26 + i * 20, 5, p[1] + 34],
          bowl(6, 6, 6).flatMap(([y, r], k): P2[] =>
            k
              ? [[y, r]]
              : [
                  [-7, r],
                  [y, r],
                ],
          ),
          14,
        );
    });
    for (const [x, z, high] of [
      [-610, 120, 92],
      [260, -40, 84],
    ] as const) {
      kit.both("steelRed").lathe(
        [x, 0, z],
        [
          [-2, 0.9],
          [high, 0.6],
        ],
        8,
      );
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        kit.both("lineGrey").line(
          [
            [x, high * 0.9, z],
            [x + Math.cos(a) * 42, 0, z + Math.sin(a) * 42],
          ],
          0.1,
        );
      }
      kit.both("lineLampRed").lamp([x, high + 0.6, z], 0.35);
      kit.solid([x, 0, z], [x, high, z], 3);
    }
  },
};

const ettlingen: Model = {
  id: "ettlingen-palace",
  marks: [13],
  at: [9201, 26, -1152],
  build(kit) {
    const look = { wall: "decoCream", roof: "clayRoof", trim: "brownstone" } as const;
    const four: P2[][] = [
      [
        [-39.4, -12.8],
        [-4.7, -48.1],
        [7.4, -36],
        [-26.5, -2],
      ],
      [
        [-32.2, -5.8],
        [-44.7, 8.1],
        [-13.1, 33.1],
        [0.2, 20.1],
        [-24.4, -1.5],
      ],
      [
        [23.7, -20.5],
        [45.4, 0.4],
        [34, 12],
        [12.9, -9.5],
      ],
      [
        [34, 12],
        [10.1, 36.4],
        [2.9, 29.5],
        [22.8, 5],
      ],
    ];
    for (const o of four)
      house(kit, o, { ...look, eaves: 13, storey: 4.4, slopes: [[5.6, 7.5]], dormers: 9 });
    for (const [x, z] of [
      [-39, -10],
      [-3, -45],
      [43, 0],
    ] as const) {
      kit.both("decoCream").lathe(
        [x, 0, z],
        [
          [-4, 4.6],
          [17, 4.6],
        ],
        16,
      );
      kit.both("clayRoof").lathe(
        [x, 17, z],
        [
          [0, 5.1],
          [2, 4],
          [5, 2.6],
          [7, 1.4],
          [10.5, 0.1],
        ],
        16,
      );
    }
    kit.both("brownstone").walls(block(-6, 36, 8, 8, 0.8), { from: -3, to: 24 });
    kit
      .both("slate")
      .walls(block(-6, 36, 9, 9, 0.8), { from: 24, to: 31, into: block(-6, 36, 0.6, 0.6, 0.8) });
  },
};

/** The oldest baroque residence on the Upper Rhine, with golden Jupiter on its roof. */
const rastatt: Model = {
  id: "rastatt-palace",
  marks: [14],
  at: [-5491, 16.2, 7897],
  build(kit) {
    const look = { wall: "terracotta", roof: "slate", trim: "brownstone" } as const;
    house(
      kit,
      [
        [-2.6, -42.6],
        [46.9, 37.4],
        [66.6, 24.2],
        [17.7, -53.5],
      ],
      { ...look, eaves: 15, storey: 5, slopes: [[10, 7]], dormers: 9 },
    );
    house(
      kit,
      [
        [49.1, -4.7],
        [37.9, -22.3],
        [15.8, -8.5],
        [27, 9.2],
      ],
      {
        ...look,
        eaves: 19,
        storey: 6.2,
        slopes: [
          [2, 6],
          [9, 9],
        ],
      },
    );
    for (const o of [
      [
        [-72.2, -7.9],
        [-63.2, 6.5],
        [-8.9, -27.5],
        [-17.7, -41.6],
      ],
      [
        [-22.3, 73.2],
        [-13.3, 87.3],
        [42, 52.8],
        [33.4, 38.5],
      ],
    ] as P2[][])
      house(kit, o, { ...look, eaves: 9.5, storey: 4.6, slopes: [[8, 6]], dormers: 9 });
    for (const o of [
      [
        [4.7, -35],
        [-4.6, -49.6],
        [-20, -40.2],
        [-11, -25.1],
      ],
      [
        [45, 30],
        [29.3, 40],
        [38.5, 55],
        [53, 53],
      ],
      [
        [-60.9, 5.1],
        [-69.9, -9.1],
        [-86, -4],
        [-76.5, 15.6],
      ],
      [
        [-11.5, 86.1],
        [-20.9, 71.1],
        [-36.9, 81.1],
        [-24.1, 99],
      ],
    ] as P2[][])
      house(kit, o, {
        ...look,
        eaves: 12,
        storey: 5.4,
        slopes: [
          [1.6, 3],
          [8, 6.5],
        ],
      });
    // Jupiter throws golden lightning from the middle of the roof.
    kit.both("copper").lathe(
      [32.5, 28, -6.5],
      [
        [0, 2.6],
        [2.5, 2.2],
        [3, 1],
      ],
      12,
    );
    kit.both("gold").lathe(
      [32.5, 31, -6.5],
      [
        [0, 0.7],
        [1.6, 0.8],
        [2.8, 0.5],
        [3.4, 0.5],
        [3.9, 0.1],
      ],
      10,
    );
    kit.both("gold").bar([32.5, 33.4, -6.5], [31, 35.4, -7.4], 0.3, 0.3, true);
    portico(kit, [21.5, 0, 0.5], -2.13, 4, 15, 6.5, 3, 0, "limestone");
  },
};

const favorite: Model = {
  id: "favorite-palace",
  marks: [15],
  at: [-2924, 19.2, 11949],
  build(kit) {
    const look = { wall: "terracotta", roof: "slate", trim: "marble" } as const;
    const o: P2[] = [
      [24.9, 7.2],
      [-9.7, -23.7],
      [-26, -5.4],
      [-13.6, 5.6],
      [-7, -1.7],
      [3.6, 7.8],
      [-3.3, 15.5],
      [8.3, 25.8],
    ];
    house(kit, o, {
      ...look,
      eaves: 12,
      storey: 4,
      slopes: [
        [2, 3],
        [6.5, 5.5],
      ],
      dormers: 7,
    });
    house(kit, block(3, -1.5, 13, 13, 0.73), {
      ...look,
      eaves: 17,
      storey: 5.6,
      slopes: [
        [1.6, 2.6],
        [5, 4.6],
      ],
    });
    // The stairs into the garden, in two arcs.
    for (const m of [-1, 1])
      placed(kit.near("limestone"), [9, 0, -10], -0.84, (s) => {
        for (let i = 0; i < 9; i++)
          s.box(
            [m * (3 + i * 1.05), -1, -5 - Math.sin((i / 8) * Math.PI) * 3],
            [1.05, 1 + (8 - i) * 0.48, 2.4],
          );
      });
  },
};

const kurhaus: Model = {
  id: "baden-baden-kurhaus",
  marks: [16],
  at: [-3200, 50.7, 18851],
  build(kit) {
    const look = { wall: "decoWhite", roof: "slate", trim: "limestone" } as const;
    const o: P2[] = [
      [54.1, 49.5],
      [40.9, 9.2],
      [33.7, 12.3],
      [29.8, 1.1],
      [35, -0.7],
      [24.6, -30.6],
      [19.7, -28.9],
      [15.8, -40.1],
      [23.4, -42.8],
      [9.4, -83.9],
      [-31.6, -69.5],
      [-12.9, -15.5],
      [-34.8, -7.8],
      [-28.3, 12.6],
      [-46.9, 19.1],
      [-50.3, 9.4],
      [-64.2, 14.2],
      [-55.9, 21.1],
      [-45.5, 51.2],
      [-6.5, 37.9],
      [3, 67],
    ];
    house(kit, o, { ...look, eaves: 12, storey: 6, bay: 4.6, slopes: [[7, 3.4]] });
    // Eight Corinthian columns towards the park and the bandstand, east.
    portico(kit, [31.6, 0, -6.5], -Math.PI / 2 - 0.33, 8, 32, 10.5, 6, 0, "marble");
    kit.both("white").lathe(
      [92, 0, -52],
      [
        [0, 5],
        [1, 5],
      ],
      16,
    );
    kit.both("copper").lathe(
      [92, 5, -52],
      [
        [0, 5.6],
        [2.2, 3],
        [3.4, 0.1],
      ],
      16,
    );
    for (const [x, z] of circle(92, -52, 4.6, 8)) kit.near("white").bar([x, 0, z], [x, 5, z], 0.25);
    // The pump room: sixteen columns in a row, 90 m.
    const hall: V3 = [36, 0.4, -171];
    portico(kit, [hall[0] + 7, 0, hall[2]], -Math.PI / 2 + 0.18, 17, 82, 9, 7, 0, "limestone");
  },
};

const festspielhaus: Model = {
  id: "festspielhaus",
  marks: [17],
  at: [-3494, 37.6, 18089],
  build(kit) {
    // The old station in front, the hall of 1998 behind it.
    const hall: P2[] = [
      [35.5, 14],
      [-26, -36.1],
      [-61, 3.8],
      [-26.6, 32.1],
      [-22.3, 26.8],
      [8.6, 52],
    ];
    kit.both("roofPale").walls(hall, { from: -3, to: 21 });
    kit.both("steelGrey").walls(inset(hall, 5), { from: 21, to: 27, into: inset(hall, 8) });
    kit.both("glass").walls(
      [
        [41.6, 13.1],
        [27.1, 32.2],
        [35.5, 14],
        [-26, -36.1],
        [-11.7, -51.4],
      ],
      { from: -3, to: 15 },
    );
    const front: P2[] = [
      [35.5, 39.2],
      [63.5, 6.6],
      [0, -44],
      [-25, -13],
    ];
    house(kit, front, {
      wall: "terracotta",
      roof: "slate",
      trim: "brownstone",
      eaves: 12,
      storey: 6,
      bay: 4.6,
      slopes: [[8, 5]],
    });
    portico(kit, [34, 0, -17.5], -2.27 + Math.PI / 2 + 0.02, 6, 20, 9.5, 4, 3.4, "brownstone");
  },
};

const hohenbaden: Model = {
  id: "hohenbaden",
  marks: [18],
  at: [-2641, 301, 17071],
  build(kit) {
    ruin(
      kit,
      [
        [34.5, -12.9],
        [20.9, -26.2],
        [5.8, -25.2],
        [2.5, -12.4],
        [25.3, 11.3],
        [40.6, -2.5],
      ],
      21,
    );
    ruin(
      kit,
      [
        [-15.5, -35.5],
        [-9.5, -23.5],
        [4.3, -42.5],
        [8.8, -35.9],
        [34.9, -55.9],
        [26.9, -65],
        [10.1, -58.1],
      ],
      15,
    );
    kit.both("brownstone").walls(block(12, -20, 9, 9, 0.72), { from: -8, to: 30 });
    battlements(kit.both("brownstone"), block(12, -20, 8, 8, 0.72), 30, 1.1);
    for (const y of [10, 18, 25])
      kit.near("black").walls(block(12, -20, 9.1, 1, 0.72), { from: y, to: y + 1.8, top: false });
    kit.solid([12, -8, -20], [12, 31, -20], 9);
  },
};

const merkur: Model = {
  id: "merkur",
  marks: [19],
  at: [40, 538, 18384],
  build(kit) {
    kit.both("granite").walls(
      [
        [3.3, -0.3],
        [-0.4, -3.4],
        [-3.6, 0.2],
        [0.2, 3.6],
      ],
      { from: -8, to: 23 },
    );
    battlements(
      kit.both("granite"),
      [
        [3.3, -0.3],
        [-0.4, -3.4],
        [-3.6, 0.2],
        [0.2, 3.6],
      ],
      23,
      0.8,
    );
    kit.both("concrete").walls(
      [
        [3.6, -6.3],
        [0.4, -3.3],
        [3.1, -1.1],
        [5.5, -5.1],
      ],
      { from: -8, to: 23.5 },
    );
    kit.both("steelWhite").lathe(
      [0, 23, 0],
      [
        [0, 0.6],
        [14, 0.4],
      ],
      8,
    );
    kit.near("red").lathe(
      [0, 37, 0],
      [
        [0, 0.4],
        [6, 0.12],
      ],
      8,
    );
    kit.both("lineLampRed").lamp([0, 43.4, 0], 0.3);
    // The funicular's upper station and the first metres of its track, down to the west.
    kit
      .both("clayRoof")
      .walls(block(-38, 14, 17, 11, 0.4), { from: 3, to: 9, into: block(-38, 14, 9, 0.6, 0.4) });
    kit.both("terracotta").walls(block(-38, 14, 15, 9, 0.4), { from: -8, to: 3, storey: 4 });
    kit.solid([0, -5, 0], [0, 37, 0], 7);
  },
};

const airport: Model = {
  id: "baden-airport",
  at: [-14073, 6, 16868],
  build(kit) {
    // The tower beside the terminal, and jets at the stands: only to look at.
    const [x, z] = [-165, 60];
    kit.both("roofPale").lathe(
      [x, 0, z],
      [
        [-2, 3.4],
        [27, 3],
        [30, 5],
      ],
      16,
    );
    kit.both("curtainDark").lathe(
      [x, 30, z],
      [
        [0, 5],
        [4, 6],
      ],
      16,
    );
    kit.both("steelWhite").lathe(
      [x, 34, z],
      [
        [0, 6.5],
        [0.8, 6.3],
        [1, 0.2],
      ],
      16,
    );
    kit.near("lineRed").line(
      [
        [x, 35, z],
        [x, 42, z],
      ],
      0.12,
    );
    kit.both("lineLampRed").lamp([x, 42.3, z], 0.3);
    kit.solid([x, 0, z], [x, 36, z], 10);
  },
};

const zkm: Model = {
  id: "zkm",
  at: [7577, 17.6, -7960],
  build(kit) {
    // Ten courts under glass between the halls of the old munitions factory, and the blue cube in front.
    for (let i = 0; i < 10; i++) {
      const z = 66 - i * 18.6;
      const x = 0.4 + (66 - z) * 0.05;
      for (const s of [-11, 11])
        placed(kit.both("clearGlass"), [x + s, 26, z], 0.06, (g) =>
          roofed(g, [0, 0, 0], 13, 15, 2.6),
        );
      for (const s of [-11, 11])
        placed(
          kit.near("lineWhite"),
          [x + s, 26, z],
          0.06,
          (g) =>
            void g.line(
              [
                [0, 2.65, -7.5],
                [0, 2.65, 7.5],
              ],
              0.1,
            ),
        );
    }
    kit
      .both("curtainBlue")
      .walls(block(52, 34, 17, 17, 0.06), { from: -1, to: 17, bay: 2.8, storey: 2.8 });
    kit.near("lineBlue").line(
      [...block(52, 34, 17.2, 17.2, 0.06)].map(([a, b], i): V3 => [a, 17 + (i % 1), b]),
      0.1,
      rank(1, 4),
    );
  },
};

export const COUNTRY: readonly Model[] = [
  turmberg,
  wettersbach,
  maxau,
  power,
  refinery,
  ettlingen,
  rastatt,
  favorite,
  kurhaus,
  festspielhaus,
  hohenbaden,
  merkur,
  airport,
  zkm,
];
