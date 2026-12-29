/** Between the Eixample and the sea: the glass sail, the shining tower, the pair at the harbour with the fish, Columbus, the cathedral, the chimneys. */
import type { V3 } from "@vektor/shell";
import { inset, placed } from "../karlsruhe/parts";
import type { Kit, Model } from "../kit/model";
import { arch, circle, type P2, rect } from "../kit/shape";
import type { StuffName } from "../kit/stuffs";
import { figure, hall, spire, windows } from "../venice/parts";

const TURN = Math.PI * 2;
/** Repeatable, 0..1. */
const chance = (i: number, k: number): number => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Twenty-six floors of silver glass: upright towards the town, a full sail towards the sea. */
const sail: Model = {
  id: "w-barcelona",
  marks: [2],
  at: [14188, 2, 9579.3],
  bearing: 97,
  far: 1900,
  build(kit) {
    // Terraces over the breakwater.
    const foot: P2[] = [
      [47, -36],
      [-38, -58],
      [-41, 66],
      [8, 38],
      [48, 38],
    ];
    kit.both("concrete").walls(foot, { from: -8, to: 4 });
    kit.both("floodWhite").walls(inset(foot, 4), { from: 4, to: 8.5 });
    kit.near("glass").walls(inset(foot, 3.8), { from: 5, to: 7.6, top: false });
    kit.near("water").box([26, 8.6, 14], [22, 0.3, 9]);
    const [land, deep, top] = [-52, 23, 99];
    const sea = (y: number): number => land + 104 * Math.sqrt(1 - (y / 113) ** 2);
    const plan = (y: number, out = 0): P2[] => {
      const e = sea(y);
      // Both broad sides bulge a little.
      const along = [0, 0.25, 0.5, 0.75, 1];
      const side = (k: number): P2[] =>
        along.map((t): P2 => [
          k * (deep / 2 - 2.5 + 2.5 * Math.sin(Math.PI * t) + out),
          -(land - out + (e - land + out * 2) * t),
        ]);
      return [...side(1), ...side(-1).toReversed()];
    };
    const n = 26;
    const step = (top - 8) / n;
    for (let i = 0; i < n; i++) {
      const [a, b] = [8 + i * step, 8 + (i + 1) * step];
      kit.near(i % 9 === 8 ? "glass" : "curtainBlue").walls(plan(a), {
        from: a,
        to: b,
        into: plan(b),
        bay: 3.2,
        storey: step,
        top: i === n - 1,
      });
      kit
        .near("chrome")
        .walls(plan(a, 0.25), { from: a - 0.18, to: a + 0.3, into: plan(a, 0.25), bottom: true });
    }
    for (let i = 0; i < 7; i++) {
      const [a, b] = [8 + (i * (top - 8)) / 7, 8 + ((i + 1) * (top - 8)) / 7];
      kit.far("curtainBlue").walls(plan(a), { from: a, to: b, into: plan(b) });
    }
    kit.both("steelWhite").walls(plan(top - 1, 0.5), { from: top, to: top + 1.4 });
    // The straight edge ends in a fin that stands over the roof.
    kit.both("steelWhite").box([0, 54, -land + 0.5], [6, 104, 1.6]);
    for (const [to, from] of [
      [36, 8],
      [68, 36],
      [97, 68],
    ] as const)
      kit.solid([0, from, -land], [0, from, -sea(to)], deep, (to - from) * 2);
  },
};

const bullet = (y: number): number =>
  y < 78
    ? 18.6 + 0.8 * Math.sin((y / 78) * Math.PI)
    : 18.6 * Math.sqrt(Math.max(0.002, 1 - ((y - 78) / 66.6) ** 2.15));
/** A bullet of concrete behind small panes: red at the foot, blue further up, pale at the tip. */
const glories: Model = {
  id: "torre-glories",
  marks: [3],
  at: [14143.4, 12, 5717.4],
  far: 1900,
  build(kit) {
    const heights = Array.from({ length: 19 }, (_, i) => (i < 18 ? -4 + i * 8.2 : 144.4));
    kit.near("glassBlue").lathe(
      [0, 0, 0],
      heights.map((y): P2 => [y, bullet(Math.max(0, y))]),
      40,
    );
    const bands: [number, number, StuffName][] = [
      [-4, 26, "glassRed"],
      [26, 100, "glassBlue"],
      [100, 144.4, "steelBlue"],
    ];
    for (const [a, b, stuff] of bands)
      kit.far(stuff).lathe(
        [0, 0, 0],
        Array.from({ length: 7 }, (_, i): P2 => {
          const y = a + ((b - a) * i) / 6;
          return [y, bullet(Math.max(0, y))];
        }),
        18,
      );
    // Panes a storey high, no two rows alike.
    const [rows, n] = [36, 44];
    for (let k = 0; k < rows; k++) {
      const [y0, y1] = [(k * 143) / rows, ((k + 0.94) * 143) / rows];
      const up = k / rows;
      for (let i = 0; i < n; i++) {
        const c = chance(i, k);
        const wave = 0.5 + 0.5 * Math.sin((i / n) * TURN * 2 + k * 0.35);
        const red = up < 0.5 && c < 0.95 - up * 2.3 + 0.3 * (wave - 0.5);
        const stuff: StuffName =
          c > 0.9
            ? "glass"
            : red
              ? "glassRed"
              : c < 0.4 - up * 0.2
                ? "steelBlue"
                : up > 0.62 && c > 0.55
                  ? "steelPale"
                  : "glassBlue";
        if (stuff === "glassBlue") continue;
        const [a, b] = [(i / n) * TURN, ((i + 0.95) / n) * TURN];
        const p = (t: number, y: number): V3 => [
          Math.cos(t) * (bullet(y) + 0.16),
          y,
          Math.sin(t) * (bullet(y) + 0.16),
        ];
        kit
          .near(stuff)
          .facing([p(a, y0), p(b, y0), p(b, y1), p(a, y1)], [Math.cos(a), 0.1, Math.sin(a)]);
      }
    }
    kit.both("concrete").lathe(
      [0, 0, 0],
      [
        [-4, 25],
        [0.3, 25],
        [0.4, 20],
      ],
      36,
    );
    kit.solid([0, 0, 0], [0, 120, 0], 34);
    kit.solid([0, 120, 0], [0, 143, 0], 18);
  },
};

/** Both 154 metres: the hotel inside its white cage of steel, the office tower in bands of glass. Before them Gehry's fish. */
const PORT: V3 = [14750, 9, 7560];
const port: Model = {
  id: "port-olimpic",
  marks: [4],
  at: PORT,
  far: 2000,
  build(kit) {
    const arts: V3 = [14702.4 - PORT[0], 0, 7563.6 - PORT[2]];
    const office: V3 = [14796.6 - PORT[0], 0, 7464.9 - PORT[2]];
    const [high, floors] = [152, 42];
    const floor = high / floors;
    for (const level of ["near", "far"] as const) {
      placed(kit[level]("curtainBlue"), arts, Math.PI / 4, (s) =>
        s.walls(rect(0, 0, 27, 27), { from: 0, to: high - 5, bay: 3, storey: floor, top: false }),
      );
      placed(kit[level]("curtainDark"), office, Math.PI / 4, (s) =>
        s.walls(rect(0, 0, 31, 31), { from: 0, to: high - 2, bay: 2.6, storey: floor, top: false }),
      );
    }
    placed(kit.both("steelWhite"), arts, Math.PI / 4, (s) => {
      s.walls(rect(0, 0, 27, 27), { from: high - 5, to: high - 4.6 });
      s.box([0, high - 2, 0], [16, 7, 16]);
      for (const x of [-16, -5.4, 5.4, 16])
        for (const z of [-16, 16]) {
          s.box([x, high / 2 - 2, z], [0.8, high + 4, 0.8]);
          s.box([z, high / 2 - 2, x], [0.8, high + 4, 0.8]);
        }
    });
    placed(kit.near("steelWhite"), arts, Math.PI / 4, (s) => {
      const bay = high / 14;
      for (let i = 0; i <= 14; i++)
        for (const z of [-16, 16]) {
          s.box([0, i * bay, z], [32.6, 0.6, 0.6]);
          s.box([z, i * bay, 0], [0.6, 0.6, 32.6]);
        }
      for (let i = 0; i < 14; i++)
        for (const z of [-16, 16])
          for (const [a, b] of [
            [-16, -5.4],
            [5.4, 16],
          ] as const) {
            const [y, up] = [i * bay, (i + 1) * bay];
            s.bar([a, y, z], [b, up, z], 0.32);
            s.bar([b, y, z], [a, up, z], 0.32);
            s.bar([z, y, a], [z, up, b], 0.32);
            s.bar([z, y, b], [z, up, a], 0.32);
          }
    });
    placed(kit.near("steelPale"), office, Math.PI / 4, (s) => {
      for (let i = 1; i <= floors; i++) s.box([0, i * floor - 0.9, 0], [32.6, 1.1, 32.6], true);
    });
    placed(kit.both("steelPale"), office, Math.PI / 4, (s) => {
      s.box([0, high - 0.5, 0], [32.8, 3.6, 32.8]);
      s.box([0, high + 2.4, 0], [15, 3, 15]);
      for (const x of [-15.9, 15.9])
        for (const z of [-15.9, 15.9]) s.box([x, high / 2, z], [1.1, high, 1.1]);
    });
    fish(kit, [14763 - PORT[0], 6, 7654 - PORT[2]]);
    kit.both("concrete").box([14762 - PORT[0], 2, 7655 - PORT[2]], [34, 12, 24]);
    for (const p of [arts, office]) kit.solid(p, [p[0], high + 2, p[2]], 40);
  },
};
/** Fifty-six metres of woven golden steel, its head to the sea. */
function fish(kit: Kit, [x, y, z]: V3): void {
  // Along the back: metres forward, up, half height, half width.
  const ribs = [
    [-29, 15, 6.5, 0.4],
    [-25, 13.5, 3.4, 0.9],
    [-20, 13.5, 4.2, 2.4],
    [-12, 15.5, 7.2, 5],
    [-3, 17.5, 9.4, 6.8],
    [7, 17.5, 9.8, 7.4],
    [16, 14.5, 8.8, 6.8],
    [23, 10.5, 6.6, 5],
    [28, 7.5, 3.6, 2.7],
    [30, 6.4, 0.5, 0.5],
  ] as const;
  const yaw = -Math.PI / 4;
  const ring = ([a, up, h, w]: (typeof ribs)[number], n: number, out = 0): V3[] =>
    Array.from({ length: n + 1 }, (_, i): V3 => {
      const t = (i / n) * TURN;
      return [a, up + Math.sin(t) * (h + out), Math.cos(t) * (w + out)];
    });
  for (const [level, n] of [
    ["near", 14],
    ["far", 7],
  ] as const)
    placed(kit[level]("gold"), [x, y, z], yaw, (s) =>
      s.grid(ribs.map((r) => ring(r, n)).toReversed()),
    );
  const weave = kit.near("lineBrown");
  weave.place([x, y, z], yaw);
  const fine = ribs.flatMap((r, i) => {
    const q = ribs[i + 1];
    return q
      ? [0, 1, 2].map((k) => r.map((v, j) => v + ((q[j]! - v) * k) / 3) as unknown as typeof r)
      : [r];
  });
  for (const r of fine) weave.line(ring(r, 14, 0.12), 0.09, 2);
  for (let i = 0; i < 14; i++)
    weave.line(
      fine.map((r) => ring(r, 14, 0.12)[i]!),
      0.07,
      2,
    );
  weave.place();
  placed(kit.both("gold"), [x, y, z], yaw, (s) => {
    // Tail and fins.
    for (const k of [-1, 1])
      for (const [p, q, r] of [
        [
          [-27, 14, 0],
          [-36, 14 + k * 11, 0.6 * k],
          [-31, 14 + k * 2, 0],
        ],
        [
          [10, 9, k * 6],
          [2, 2, k * 10],
          [3, 8, k * 6.4],
        ],
      ] as [V3, V3, V3][]) {
        s.facing([p, q, r], [0, 0.2, 1]);
        s.facing([p, q, r], [0, -0.2, -1]);
      }
  });
  for (const a of [-14, -2, 10])
    for (const k of [-3, 3])
      placed(kit.near("steelDark"), [x, y, z], yaw, (s) => s.bar([a, -2, k], [a, 9, k * 0.6], 0.6));
  kit.solid([x - 16, y + 14, z - 16], [x + 16, y + 12, z + 16], 13, 18);
}

/** Iron, sixty metres high in all; the discoverer points out to sea. */
const columbus: Model = {
  id: "columbus-monument",
  marks: [5],
  at: [13163.3, 8, 8795],
  bearing: 135,
  far: 900,
  build(kit) {
    const stone = kit.both("floodStone");
    for (const [r, y] of [
      [10, 1.2],
      [8.6, 2.6],
      [7, 4],
    ] as const)
      stone.walls(circle(0, 0, r, 24), { from: y - 3, to: y });
    stone.walls(circle(0, 0, 4.4, 8, Math.PI / 8), { from: 4, to: 13.5 });
    stone.walls(circle(0, 0, 5, 8, Math.PI / 8), { from: 12.6, to: 13.8, bottom: true });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TURN + Math.PI / 4;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      kit.near("floodStone").box([c * 6.8, 6, s * 6.8], [2.6, 5, 2.6]);
      figure(kit.near("floodStone"), [c * 6.6, 8.2, s * 6.6], 4.4);
      figure(kit.near("bronzeDark"), [c * 4.2, 14, s * 4.2], 4.5);
      // Lions at the steps.
      for (const t of [-0.28, 0.28])
        kit
          .near("bronzeDark")
          .bar(
            [Math.cos(a + t) * 8.4, 3.6, Math.sin(a + t) * 8.4],
            [Math.cos(a + t) * 11, 3.4, Math.sin(a + t) * 11],
            1.1,
            1.7,
            true,
          );
    }
    kit.both("bronzeDark").lathe(
      [0, 13.8, 0],
      [
        [0, 3],
        [2, 2.6],
        [3, 1.75],
        [9, 1.9],
        [9.6, 1.6],
        [30, 1.35],
        [31, 1.7],
        [34.5, 2.7],
        [35.2, 2.7],
        [35.3, 1.5],
        [38, 1.6],
        [39.5, 0.9],
      ],
      16,
    );
    kit.near("gold").lathe(
      [0, 48.6, 0],
      [
        [0, 2.4],
        [1.1, 2.6],
        [1.2, 1.4],
      ],
      14,
    );
    figure(kit.both("bronzeDark"), [0, 52.6, 0], 7);
    kit.near("bronzeDark").bar([0, 58, 0], [0.4, 58.6, -3.2], 0.5, 0.5, true);
    kit.solid([0, 0, 0], [0, 59, 0], 7);
  },
};

/** The front with its needle is of 1913, all behind it of the fourteenth century. */
const cathedral: Model = {
  id: "barcelona-cathedral",
  marks: [6],
  at: [13047.1, 28, 7893.2],
  bearing: 317,
  far: 1300,
  build(kit) {
    const [mid, stone] = [12.5, "gaudi" as StuffName];
    const body: P2[] = [
      [-7, -34],
      [32, -34],
      [32.3, 31],
      [36, 41],
      [26, 50.6],
      [18, 52.6],
      [7, 49.7],
      [-2, 42.4],
      [-7, 31],
    ];
    kit.both(stone).walls(body, { from: -5, to: 17, top: false });
    kit
      .both("floodStoneMid")
      .walls(inset(body, -0.3), { from: 17, to: 17.8, into: inset(body, 0.6) });
    const core: P2[] = [
      [3, -36],
      [22, -36],
      [22, 34],
      [17, 42],
      [8, 42],
      [3, 34],
    ];
    kit.both(stone).walls(core, { from: 17, to: 25.5, top: false });
    kit.both("floodStoneMid").walls(core, { from: 25.5, to: 27.5, into: inset(core, 7) });
    // Between the chapels stand piers; every bay has its window.
    for (let i = 0; i <= 8; i++)
      for (const k of [-1, 1]) {
        const z = -33 + i * 8;
        kit.near(stone).box([mid + k * 20, 9.5, z], [1.6, 21, 1.4]);
        kit.near(stone).bar([mid + k * 19.5, 18.5, z], [mid + k * 9.5, 25, z], 0.7, 1);
        spire(kit.near(stone), [mid + k * 20, 20, z], 0.8, 4, 4);
      }
    const row = { n: 8, long: 64, wide: 3, foot: 0, spring: 5, top: 8, steps: 4 };
    windows(kit, [32.2, -34], [32.2, 30], 5, stone, row);
    windows(kit, [-6.8, 30], [-6.8, -34], 7, stone, row);
    windows(kit, [22.1, -34], [22.1, 30], 19, stone, { ...row, wide: 2.2, spring: 2.6, top: 4.6 });
    windows(kit, [2.9, 30], [2.9, -34], 19, stone, { ...row, wide: 2.2, spring: 2.6, top: 4.6 });
    // The front: a deep portal between two turrets, the great needle over the first bay.
    kit.both(stone).walls(rect(mid, -38, 39, 6), { from: -5, to: 23 });
    kit.both(stone).plate(
      [
        [-9, 22],
        [9, 22],
        [0, 37],
      ],
      [circle(0, 27, 2.4, 12)],
      [mid, 0, -40.4],
      [1, 0, 0],
      [0, 1, 0],
      1.4,
    );
    placed(kit.near("black"), [mid, 0, -41.1], 0, (s) => {
      s.facing(
        arch(0, 0, 7, 8, 14, 6).map(([x, y]): V3 => [x, y, -0.1]),
        [0, 0, -1],
      );
      for (const x of [-13.5, 13.5])
        s.facing(
          arch(x, 6, 3.4, 13, 17, 5).map(([u, y]): V3 => [u, y, -0.1]),
          [0, 0, -1],
        );
    });
    kit.near(stone).bars(
      [
        [mid - 5, 14, -41.4],
        [mid, 24, -41.4],
        [mid + 5, 14, -41.4],
      ],
      0.8,
      1,
    );
    const needle = (
      x: number,
      z: number,
      foot: number,
      shaft: number,
      top: number,
      r: number,
    ): void => {
      const s = kit.both(stone);
      s.walls(circle(x, z, r, 8, Math.PI / 8), { from: foot, to: shaft });
      spire(s, [x, shaft, z], r * 0.86, top - shaft, 8);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TURN + Math.PI / 8;
        const [c, d] = [Math.cos(a), Math.sin(a)];
        spire(
          kit.near(stone),
          [x + c * r, shaft - 1, z + d * r],
          r * 0.14,
          (top - shaft) * 0.24,
          4,
        );
        for (let k = 1; k < 7; k++) {
          const f = r * 0.86 * (1 - k / 7);
          kit
            .near(stone)
            .box([x + c * f, shaft + ((top - shaft) * k) / 7, z + d * f], [0.5, 0.6, 0.5]);
        }
        placed(kit.near("black"), [x, 0, z], (i / 8) * TURN, (w) =>
          w.facing(
            arch(0, shaft - r * 1.9, r * 0.36, shaft - r * 0.8, shaft - r * 0.4, 3).map(
              ([u, y]): V3 => [u, y, -r * 0.93],
            ),
            [0, 0, -1],
          ),
        );
      }
    };
    needle(mid, -31, 22, 43, 70, 5.4);
    needle(mid - 17.5, -38, 18, 32, 50, 2.6);
    needle(mid + 17.5, -38, 18, 32, 50, 2.6);
    figure(kit.near("bronzeDark"), [mid, 69.6, -31], 3.4);
    for (const k of [-1, 1]) {
      const x = mid + k * 16.5;
      kit.both(stone).walls(circle(x, 13, 4.6, 8, Math.PI / 8), { from: 10, to: 51 });
      kit
        .near(stone)
        .walls(circle(x, 13, 5.1, 8, Math.PI / 8), { from: 49.4, to: 52.6, bottom: true });
      kit
        .near(stone)
        .walls(circle(x, 13, 4.9, 8, Math.PI / 8), { from: 34, to: 34.8, bottom: true });
      for (let i = 0; i < 8; i++)
        placed(kit.near("black"), [x, 0, 13], (i / 8) * TURN, (w) =>
          w.facing(
            arch(0, 37, 1.6, 44, 46, 3).map(([u, y]): V3 => [u, y, -4.35]),
            [0, 0, -1],
          ),
        );
      kit.near("lineDark").line(
        [
          [x, 52, 13],
          [x, 58, 13],
        ],
        0.12,
      );
    }
    // The cloister with its palms and the geese.
    for (const [x, z, w, d] of [
      [-28, -31, 42, 9],
      [-28, 21, 42, 9],
      [-44.5, -5, 9, 60],
      [-11, -5, 8, 60],
    ] as const)
      hall(kit, [x, 0, z], w > d ? Math.PI / 2 : 0, {
        wide: Math.min(w, d),
        long: Math.max(w, d),
        eaves: 8.5,
        rise: 1.6,
        wall: stone,
        from: -5,
      });
    kit.both("lawn").box([-28, 0.2, -5], [25, 0.6, 43]);
    for (const z of [-18, -5, 8])
      kit.near("lawn").lathe(
        [-28, 5, z],
        [
          [0, 1],
          [3, 4.2],
          [6, 3.4],
          [8, 0.2],
        ],
        7,
      );
    kit.solid([mid, 0, -31], [mid, 66, -31], 9);
    for (const k of [-1, 1]) kit.solid([mid + k * 16.5, 0, 13], [mid + k * 16.5, 52, 13], 9);
  },
};

/** Three chimneys of two hundred metres on their boiler frames, without smoke since 2011. */
const chimneys: Model = {
  id: "three-chimneys",
  marks: [7],
  at: [17965, 9, 3137.3],
  // Its long side looks to the sea.
  bearing: 137,
  far: 2600,
  build(kit) {
    kit.both("concrete").walls(rect(0, 6, 172, 34), { from: -8, to: 24, top: false });
    kit
      .both("steelPale")
      .walls(rect(0, 6, 173, 35), { from: 24, to: 30, into: rect(0, 6, 170, 4) });
    for (const x of [-58, 0, 58]) {
      // Decks and legs of the boiler house, open to the wind.
      const [w, d, top] = [30, 30, 72];
      for (const a of [-w / 2, 0, w / 2])
        for (const b of [-d / 2, 0, d / 2])
          kit.both("concrete").box([x + a, top / 2 - 2, -26 + b], [2.4, top + 8, 2.4]);
      for (let i = 1; i <= 6; i++) kit.both("concrete").box([x, i * 12, -26], [w + 2, 1.6, d + 2]);
      kit.near("steelDark").box([x, 38, -26], [18, 62, 18]);
      kit.near("steelBrown").box([x - 8, 50, -26], [9, 34, 22]);
      for (let i = 0; i < 6; i++) {
        const s = i % 2 ? 1 : -1;
        kit
          .near("concrete")
          .bar([x + s * 15, i * 12, -42], [x - s * 15, i * 12 + 12, -42], 1.4, 0.8);
      }
      kit.both("concrete").lathe(
        [x, 0, -56],
        [
          [-8, 8.6],
          [60, 7.4],
          [140, 6.2],
          [200, 5.6],
          [200.1, 4.4],
          [196, 4.3],
        ],
        20,
      );
      for (const y of [70, 118, 160, 192])
        kit.near("steelGrey").lathe(
          [x, y, -56],
          [
            [0, 5.8],
            [0.1, 8.6],
            [1.3, 8.6],
            [1.4, 8.4],
          ],
          20,
        );
      for (const y of [120, 198])
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * TURN;
          kit.near("lineLampRed").lamp([x + Math.cos(a) * 7, y, -56 + Math.sin(a) * 7], 0.4);
        }
      kit.near("black").flat(circle(x, -56, 4.4, 16), 198);
      kit.both("steelDark").bar([x, 56, -40], [x, 60, -52], 7, 9, true);
      kit.solid([x, -5, -56], [x, 200, -56], 13);
      kit.solid([x, -5, -26], [x, 73, -26], 32);
    }
  },
};

export const CITY: readonly Model[] = [sail, glories, port, columbus, cathedral, chimneys];
