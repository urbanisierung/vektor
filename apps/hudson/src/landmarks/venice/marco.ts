/** Around Saint Mark's Square: bell tower, basilica, the Doge's Palace, the long arcades. Outlines are the map's. */
import type { V3 } from "@vektor/shell";
import { block, house, inset, placed } from "../karlsruhe/parts";
import type { Kit, Model } from "../kit/model";
import { arch, circle, type Outline, type P2, rect, type Shape } from "../kit/shape";
import type { StuffName } from "../kit/stuffs";
import {
  along,
  arcade,
  band,
  BRICK,
  campanile,
  column,
  dome,
  figure,
  gondola,
  hall,
  LEAD,
  lengthOf,
  panel,
  spire,
  TILES,
  turned,
  WHITE,
  windows,
} from "./parts";

const tower: Model = {
  id: "san-marco-campanile",
  marks: [1],
  at: [-74.4, 2.2, 1772.8],
  bearing: 250,
  far: 2600,
  build(kit) {
    kit.both(WHITE).box([0, -1, 0], [14.4, 3.6, 14.4]);
    campanile(kit, [0, 0, 0], 0, {
      side: 12.2,
      shaft: 54.4,
      belfry: 64,
      wall: BRICK,
      arches: 4,
      lesenes: 4,
    });
    // Balustrade, then the brick cube with lions and Justice in white, then the green pyramid.
    for (const k of [0, 1, 2, 3])
      placed(kit.near(WHITE), [0, 65, 0], (k * Math.PI) / 2, (s) => {
        s.box([0, 1.15, -6.2], [12.6, 0.25, 0.35]);
        for (let i = 0; i <= 14; i++) s.box([-6.1 + i * 0.87, 0.5, -6.2], [0.28, 1.1, 0.28]);
        s.box([0, 3.9, -5.42], [5.4, 4.4, 0.3]);
        s.box([0, 8.6, -5.5], [11.6, 0.4, 0.5]);
      });
    for (const k of [0, 1, 2, 3])
      placed(kit.near(k % 2 ? "gold" : "marble"), [0, 65, 0], (k * Math.PI) / 2, (s) => {
        // Winged lion on two sides, Venice as Justice on the others.
        if (k % 2) figure(s, [0, 2.2, -5.6], 3.4);
        else {
          s.box([0.2, 3.7, -5.7], [2.6, 0.9, 0.4]);
          s.box([-1.3, 4.6, -5.7], [0.9, 1.1, 0.5]);
          for (const x of [-0.9, 1.2]) s.box([x, 2.8, -5.7], [0.4, 1.2, 0.4]);
          s.bar([0.2, 4.2, -5.7], [1.7, 5.7, -5.7], 0.3, 0.9);
        }
      });
    kit.both(BRICK).box([0, 69.4, 0], [10.7, 9.2, 10.7]);
    kit.both(WHITE).box([0, 74.2, 0], [12, 0.9, 12]);
    kit
      .both("floodCopper")
      .walls(rect(0, 0, 11, 11), { from: 74.6, to: 94, into: rect(0, 0, 0.9, 0.9) });
    for (const [x, z] of rect(0, 0, 1, 1))
      kit.near("lineGreen").line(
        [
          [x * 10.9, 74.7, z * 10.9],
          [x, 94, z],
        ],
        0.14,
      );
    kit.both("gold").lathe(
      [0, 94, 0],
      [
        [0, 0.75],
        [0.5, 0.75],
        [0.8, 0.35],
        [1.6, 0.55],
        [2.8, 0.45],
        [3.4, 0.22],
        [3.8, 0.28],
        [4.3, 0.05],
      ],
      8,
    );
    kit.both("gold").facing(
      [
        [-1.9, 97.9, 0.2],
        [0, 97, 0],
        [0, 95.6, 0],
        [-1.2, 95.4, 0.3],
      ],
      [0, 0, -1],
    );
    kit.both("gold").facing(
      [
        [-1.9, 97.9, 0.22],
        [0, 97, 0.02],
        [0, 95.6, 0.02],
        [-1.2, 95.4, 0.32],
      ],
      [0, 0, 1],
    );
    kit.both("gold").facing(
      [
        [1.9, 97.9, 0.2],
        [0, 97, 0],
        [0, 95.6, 0],
        [1.2, 95.4, 0.3],
      ],
      [0, 0, -1],
    );
    kit.both("gold").facing(
      [
        [1.9, 97.9, 0.22],
        [0, 97, 0.02],
        [0, 95.6, 0.02],
        [1.2, 95.4, 0.32],
      ],
      [0, 0, 1],
    );
    // Sansovino's loggetta at its foot: three arches of coloured marble.
    kit.both("brownstone").box([0, 3.3, 9.2], [15, 7, 5.4]);
    kit.both(WHITE).box([0, 7.4, 9.2], [15.6, 1.3, 6]);
    kit.both(WHITE).box([0, 0.2, 14], [15.6, 1.4, 4.6]);
    placed(kit.near(WHITE), [0, 0, 12], Math.PI, (s) => {
      for (const x of [-7, -5.6, -2.6, -1.4, 1.4, 2.6, 5.6, 7])
        column(s, [x, 0.8, -0.4], 5.4, 0.3, 6);
      for (let i = 0; i < 16; i++) s.box([-7.2 + i * 0.96, 1.4, -4], [0.3, 1, 0.3]);
      s.box([0, 2, -4], [15, 0.2, 0.4]);
    });
    placed(kit.near("black"), [0, 0, 12], Math.PI, (s) => {
      for (const x of [-4.1, 0, 4.1]) panel(s, arch(x, 0.8, 2, 3.8, 4.9), 0.1);
    });
    kit.solid([0, 72, 0], [0, 86, 0], 8);
    kit.solid([0, 86, 0], [0, 98, 0], 3);
  },
};

/** Curved gable of the late Gothic, as wide as `w` at its foot. */
const OGEE: readonly P2[] = [
  [1, 0],
  [0.99, 0.2],
  [0.9, 0.4],
  [0.72, 0.55],
  [0.46, 0.66],
  [0.24, 0.76],
  [0.1, 0.88],
  [0, 1],
];
const ogee = (x: number, w: number, foot: number, top: number): P2[] => [
  ...OGEE.map(([a, b]): P2 => [x - (a * w) / 2, foot + b * (top - foot)]),
  ...OGEE.slice(0, -1)
    .toReversed()
    .map(([a, b]): P2 => [x + (a * w) / 2, foot + b * (top - foot)]),
];

/** A row of round lunettes under such gables, with leaves, saints and pinnacles, along x around x = 0. */
function lunettes(
  kit: Kit,
  at: V3,
  yaw: number,
  all: readonly { x: number; w: number; top: number; glass?: boolean }[],
  foot: number,
): void {
  const first = all[0]!;
  const last = all.at(-1)!;
  const [a, b] = [first.x - first.w / 2 - 0.6, last.x + last.w / 2 + 0.6];
  const line: P2[] = [
    [a, foot],
    [b, foot],
  ];
  const spring = foot + 2.6;
  for (const g of all.toReversed())
    line.push(...ogee(g.x, g.w, spring + 0.3, g.top + 1).toReversed());
  placed(kit.both(WHITE), at, yaw, (s) =>
    s.plate(line, [], [0, 0, 0.6], [1, 0, 0], [0, 1, 0], 1.2),
  );
  for (const g of all) {
    const r = g.w * 0.39;
    placed(kit.near("marble"), at, yaw, (s) =>
      panel(s, arch(g.x, foot + 0.3, r * 2 + 0.9, spring, spring + r + 0.45, 6), 0.12),
    );
    placed(kit.both(g.glass ? "glass" : "mosaic"), at, yaw, (s) =>
      panel(s, arch(g.x, foot + 0.6, r * 2, spring, spring + r, 6), 0.24),
    );
    if (g.glass)
      placed(kit.near(WHITE), at, yaw, (s) => {
        for (const x of [-0.5, 0, 0.5])
          s.box([g.x + x * r, spring + r * 0.2, -0.3], [0.28, r * 1.5 + 1.5, 0.2]);
        s.box([g.x, spring, -0.3], [r * 2, 0.35, 0.2]);
      });
    else
      placed(kit.near("seatBlue"), at, yaw, (s) =>
        panel(s, arch(g.x, spring - 0.6, r * 1.1, spring, spring + r * 0.55, 3), 0.3),
      );
    placed(kit.near("marble"), at, yaw, (s) => {
      for (const [x, y] of ogee(g.x, g.w, spring + 0.3, g.top + 1).slice(2, -2))
        s.box([x, y + 0.35, 0.5], [0.45, 0.9, 0.5]);
      figure(s, [g.x, g.top + 1, 0.5], 2.4);
    });
  }
  const between = [
    a,
    ...all.slice(1).map((g, i) => (all[i]!.x + all[i]!.w / 2 + g.x - g.w / 2) / 2),
    b,
  ];
  placed(kit.near(WHITE), at, yaw, (s) => {
    for (const x of between) {
      s.box([x, foot + 1.6, 0.2], [1.3, 3.2, 1.6]);
      for (const [u, v] of rect(0, 0, 0.9, 0.9))
        s.box([x + u, foot + 4.4, 0.2 + v], [0.22, 2.4, 0.22]);
      figure(s, [x, foot + 3.2, 0.2], 1.9);
      s.box([x, foot + 5.75, 0.2], [1.5, 0.3, 1.5]);
      spire(s, [x, foot + 5.9, 0.2], 0.75, 3.6, 4);
    }
  });
  placed(kit.near("gold"), at, yaw, (s) => {
    for (const x of between) s.box([x, foot + 9.6, 0.2], [0.25, 0.5, 0.25]);
  });
}

const basilica: Model = {
  id: "san-marco-basilica",
  marks: [2],
  at: [-7, 2.2, 1714],
  bearing: 253,
  far: 2400,
  build(kit) {
    // Lower floor with a terrace all around, as the map has it.
    const foot = turned(
      [
        [-41.2, -14.3],
        [-15, -22],
        [-9.7, -30.5],
        [3.8, -37],
        [14.5, -20.2],
        [36.8, -24.5],
        [44.9, -24.9],
        [47.4, -16],
        [36.7, -12.4],
        [36.7, -4.2],
        [39.1, 4.6],
        [23.6, 9],
        [27.2, 17.4],
        [29.2, 24.3],
        [-7.9, 35.3],
        [-10.1, 27.5],
        [-28.5, 32.2],
      ],
      253,
      [-7, 2],
    );
    kit.both("floodRingPale").walls(foot, { from: -3, to: 12.4, top: false });
    kit.both(LEAD).flat(foot, 12.4);
    kit.near("marble").walls(inset(foot, -0.35), { from: 11.6, to: 12.5, bottom: true });
    kit.near("marble").walls(inset(foot, -0.2), { from: 6.4, to: 6.9, bottom: true });
    // Slabs of coloured marble under round arches along the sides.
    for (const [i, a] of foot.entries()) {
      const b = foot[(i + 1) % foot.length]!;
      const long = lengthOf(a, b);
      if (long < 6 || i === foot.length - 1) continue;
      const n = Math.max(1, Math.round(long / 5.4));
      windows(kit, a, b, 0, WHITE, {
        n,
        long,
        wide: 1.5,
        foot: 8,
        spring: 9.8,
        top: 10.6,
        frame: 0.3,
      });
      for (const [stuff, wide, out] of [
        ["marble", 3.6, 0.1],
        ["granite", 3, 0.16],
      ] as const)
        along(kit.near(stuff), a, b, 0, (s) => {
          for (let k = 0; k < n; k++)
            panel(s, arch(((k + 0.5) * long) / n, 0, wide, 4, 4 + wide / 2, 4), out);
        });
    }
    // West front: five deep portals, columns in two rows, mosaics of gold over the doors.
    const gates = [
      [0, 7.6, 6.4],
      [9.3, 5.6, 5.2],
      [-9.3, 5.6, 5.2],
      [17.9, 5.4, 5],
      [-17.9, 5.4, 5],
    ] as const;
    const line: P2[] = [[-23.2, 0]];
    for (const [x, w, y] of [...gates].toSorted((a, b) => a[0] - b[0]))
      line.push(...arch(x, 0, w, y, y + w / 2, 6).toReversed());
    line.push([23.2, 0], [23.2, 12.4], [-23.2, 12.4]);
    kit.near(WHITE).plate(line, [], [0, 0, -46.6], [1, 0, 0], [0, 1, 0], 3);
    kit.far(WHITE).box([0, 6.2, -46.6], [46.4, 12.4, 3]);
    for (const [x, w, y] of gates) {
      kit.near("mosaic").facing(
        arch(x, y - 0.6, w, y, y + w / 2, 6).map(([a, b]): V3 => [a, b, -45.4]),
        [0, 0, -1],
      );
      kit.near("brownstone").facing(
        [
          [x - w / 2, 0, -45.45],
          [x + w / 2, 0, -45.45],
          [x + w / 2, y - 0.6, -45.45],
          [x - w / 2, y - 0.6, -45.45],
        ],
        [0, 0, -1],
      );
      kit.near("black").facing(
        arch(x, 0, w * 0.42, 3, 3.9, 3).map(([a, b]): V3 => [a, b, -45.6]),
        [0, 0, -1],
      );
      kit.far("black").facing(
        arch(x, 0, w, y, y + w / 2, 3).map(([a, b]): V3 => [a, b, -48.3]),
        [0, 0, -1],
      );
      // The arch over each gate stands out, with gold in it.
      const ring = [w / 2 + 0.75, w / 2 + 0.1].map((r) =>
        Array.from({ length: 13 }, (_, i): V3 => [
          x + Math.cos((i / 12) * Math.PI) * r,
          y + Math.sin((i / 12) * Math.PI) * r,
          -48.35,
        ]),
      );
      kit.near("marble").grid(ring);
      kit.near("marble").grid(ring.toReversed());
    }
    for (const x of [-22.4, -13.6, -5.4, 5.4, 13.6, 22.4])
      for (const dx of [-0.95, -0.3, 0.35, 1])
        for (const [y, high] of [
          [0.3, 3.2],
          [3.7, 2.7],
        ] as const)
          column(
            kit.near(dx === -0.3 || dx === 1 ? "brownstone" : "granite"),
            [x + dx, y, -48.6],
            high,
            0.24,
            5,
          );
    for (const x of [-22.4, -13.6, -5.4, 5.4, 13.6, 22.4])
      kit.near("marble").box([x, 3.6, -48.5], [3, 0.35, 1.4]);
    kit.both("marble").box([0, 12.7, -46.7], [47.2, 0.6, 4]);
    for (let i = 0; i <= 64; i++)
      kit.near("marble").box([-23.2 + i * 0.725, 13.5, -48.3], [0.22, 1, 0.22]);
    kit.near("marble").box([0, 14.1, -48.3], [46.8, 0.2, 0.4]);
    // The four horses.
    for (const x of [-3, -1.1, 1.1, 3]) {
      const s = kit.near("bronze");
      s.bar([x, 15.7, -45.6], [x, 15.8, -47.4], 0.62, 0.75, true);
      s.bar([x, 15.8, -47.2], [x, 17.1, -48], 0.4, 0.6, true);
      s.bar([x, 17, -47.8], [x, 16.7, -48.7], 0.32, 0.36, true);
      for (const z of [-45.8, -47.2])
        for (const d of [-0.2, 0.2]) s.bar([x + d, 13.4, z], [x + d, 15.6, z], 0.16);
    }
    kit.near("marble").box([0, 13.1, -46.8], [8, 0.8, 3.4]);
    // Upper floor.
    lunettes(
      kit,
      [0, 12.6, -43.4],
      0,
      [
        { x: -17.6, w: 7.6, top: 9.2 },
        { x: -9.4, w: 7.6, top: 9.2 },
        { x: 0, w: 10.4, top: 11.8, glass: true },
        { x: 9.4, w: 7.6, top: 9.2 },
        { x: 17.6, w: 7.6, top: 9.2 },
      ],
      0,
    );
    const flank = [-7.8, 0, 7.8].map((x) => ({ x, w: 7.2, top: 8.6 }));
    lunettes(kit, [21.6, 12.6, -30.6], -Math.PI / 2, flank, 0);
    lunettes(kit, [-21.6, 12.6, -30.6], Math.PI / 2, flank, 0);
    const end = [-4.3, 4.3].map((x) => ({ x, w: 7.8, top: 9 }));
    lunettes(kit, [31.4, 12.4, 0], -Math.PI / 2, end, 0);
    lunettes(kit, [-31, 12.4, 0], Math.PI / 2, end, 0);
    // Roofs of the cross.
    const cross = { wall: "floodRingPale", roof: LEAD, from: 11 } as const;
    hall(kit, [0, 0, -1], 0, { ...cross, wide: 26, long: 56, eaves: 19.4, rise: 2.4 });
    hall(kit, [0, 0, 0], Math.PI / 2, { ...cross, wide: 16.6, long: 61.6, eaves: 19.6, rise: 3 });
    hall(kit, [0, 0, -31], Math.PI / 2, { ...cross, wide: 23, long: 41.6, eaves: 17, rise: 1.4 });
    for (const [x, z, r, extra] of [
      [0, 0, 7, 3],
      [0, -19.3, 6.5, 0],
      [0.4, 17.6, 6.7, 0],
      [19.6, -0.4, 6.3, 0],
      [-20.2, 0.6, 6.3, 0],
    ] as const) {
      kit
        .both("floodRingPale")
        .walls(rect(x, z, r * 2 + 1.2, r * 2 + 1.2), { from: 14, to: 25.4, top: false });
      kit
        .near("marble")
        .walls(rect(x, z, r * 2 + 1.9, r * 2 + 1.9), { from: 24.8, to: 25.5, bottom: true });
      kit.both(LEAD).walls(rect(x, z, r * 2 + 1.6, r * 2 + 1.6), {
        from: 25.4,
        to: 26.8,
        into: rect(x, z, r * 1.7, r * 1.7),
      });
      dome(kit, [x, 26, z], {
        r,
        drum: 4,
        rise: 11.4 + extra,
        lantern: 8,
        wall: "floodRingPale",
        windows: 16,
        swell: 0.13,
        ribs: 16,
      });
    }
    // The apse to the east, and the treasury's blunt tower to the south.
    kit.both(BRICK).lathe(
      [0, 0, 27],
      [
        [0, 7],
        [17, 7],
        [18.4, 4],
        [19.4, 0.2],
      ],
      14,
      [0, Math.PI],
    );
    kit.both("floodRingPale").box([-27.4, 8.5, -16.6], [8.6, 17, 8.6]);
    kit.near("marble").box([-27.4, 17, -16.6], [9.4, 0.7, 9.4]);
  },
};

const cutAt = (t: number): number => Math.min(1, Math.max(0, t));
const PINK = "floodRose";

/** The two fronts to the water and to the square: arcade, loggia, and the wall of rose and white marble over them. */
function venetianGothic(kit: Kit, a: P2, b: P2, n: number, crown: number): void {
  const long = lengthOf(a, b);
  const bay = long / n;
  // Ground floor: stout columns without a base.
  along(kit.near(WHITE), a, b, 0, (s) => {
    arcade(
      s,
      n,
      long,
      6.9,
      { wide: bay - 1.05, spring: 3.3, top: 5.7, foot: -1.5, steps: 4 },
      0.95,
    );
    band(s, long, 6.7, 0.55, 0.5);
    // Loggia: twice as many arches, a quatrefoil over every column.
    const m = n * 2;
    const step = long / m;
    const rings = Array.from({ length: m - 1 }, (_, i) =>
      circle((i + 1) * step, 12.1, 0.62, 8, Math.PI / 8),
    );
    const line: P2[] = [[0, 7.2]];
    for (let i = 0; i < m; i++)
      line.push(...arch((i + 0.5) * step, 7.2, step - 0.5, 10.1, 12, 4).toReversed());
    line.push([long, 7.2], [long, 13.4], [0, 13.4]);
    s.plate(line, rings, [0, 0, 0.35], [1, 0, 0], [0, 1, 0], 0.6);
    band(s, long, 13.3, 0.7, 0.6);
    s.box([long / 2, 8.2, 0.35], [long, 0.16, 0.3]);
    for (let i = 0; i <= m * 2; i++) s.box([(i * step) / 2, 7.7, 0.35], [0.13, 0.95, 0.13]);
  });
  along(kit.far("black"), a, b, 0, (s) => {
    for (let i = 0; i < n; i++) panel(s, arch((i + 0.5) * bay, -1, bay - 1.3, 3.3, 5.7, 1), 0.1);
    for (let i = 0; i < n; i++) panel(s, arch((i + 0.5) * bay, 8, bay - 1.1, 10.4, 12, 1), 0.1);
  });
  along(kit.far(WHITE), a, b, 0, (s) => s.box([long / 2, 6, 1], [long, 15, 1.8]));
  // The pattern: a lattice of white stone in the rose.
  const [low, high] = [14, 24.4];
  along(kit.near("floodRingPale"), a, b, 0, (s) => {
    const rise = high - low;
    const apart = 2.35;
    for (const way of [-1, 1])
      for (let x = -rise; x < long + rise; x += apart) {
        const [x0, x1] = way > 0 ? [x, x + rise] : [x + rise, x];
        const [t0, t1] = [
          cutAt((way > 0 ? -x0 : x0 - long) / rise),
          cutAt((way > 0 ? long - x0 : x0) / rise),
        ];
        if (t1 - t0 < 0.02) continue;
        const put = (t: number, d: number): V3 => [
          Math.min(long, Math.max(0, x0 + (x1 - x0) * t + d)),
          low + rise * t,
          -0.035,
        ];
        s.facing([put(t0, -0.17), put(t0, 0.17), put(t1, 0.17), put(t1, -0.17)], [0, 0, -1]);
      }
  });
  const w: { n: number; long: number; wide: number; foot: number; spring: number; top: number } = {
    n: 7,
    long,
    wide: 3,
    foot: 15.6,
    spring: 18.7,
    top: 21.3,
  };
  windows(kit, a, b, 0, WHITE, { ...w, frame: 0.65, steps: 4 });
  windows(kit, a, b, 0, WHITE, {
    ...w,
    wide: 0.9,
    foot: 22.2,
    spring: 22.7,
    top: 23.1,
    frame: 0.3,
  });
  along(kit.near(WHITE), a, b, 0, (s) => {
    for (let i = 0; i < 7; i++) {
      const x = ((i + 0.5) * long) / 7;
      s.box([x, 17.2, -0.24], [0.2, 3.2, 0.1]);
      s.box([x, 18.8, -0.24], [2.9, 0.22, 0.1]);
    }
    // The balcony in the middle, its frame up through the crown.
    const x = long / 2;
    s.box([x, 15, -1], [6, 0.4, 2]);
    s.box([x, 15.8, -1.9], [6, 1.1, 0.2]);
    for (const k of [-1, 1]) {
      s.box([x + k * 2.7, 20.6, -0.5], [0.9, 12.2, 1.1]);
      spire(s, [x + k * 2.7, 26.7, -0.5], 0.6, 3.6, 4);
      figure(s, [x + k * 2.7, 22, -1.2], 2);
    }
    s.box([x, 24.6, -0.4], [5.4, 4.4, 0.7]);
    spire(s, [x, 26.8, 0], 1.9, 3, 4);
    figure(s, [x, 29, 0], 2.8);
    for (const k of [0, 1])
      s.lathe(
        [k * long, 14, 0],
        [
          [0, 0.4],
          [10, 0.4],
        ],
        6,
      );
  });
  along(kit.near("mosaic"), a, b, 0, (s) => s.box([long / 2, 24.6, -0.8], [2.6, 2.2, 0.2]));
  // Crown of white stone, leaf by leaf.
  along(kit.near(WHITE), a, b, 0, (s) => {
    const m = Math.round(long / crown / 2) * 2;
    for (let i = 0; i <= m; i++) {
      const x = (i / m) * long;
      if (i % 2) spire(s, [x, 24.8, 0.3], 0.34, 1.9, 4);
      else {
        s.walls(rect(x, 0.3, 1.15, 0.4), {
          from: 24.8,
          to: 26.4,
          into: rect(x, 0.3, 0.8, 0.36),
          top: false,
        });
        s.walls(rect(x, 0.3, 0.8, 0.36), {
          from: 26.4,
          to: 28,
          into: rect(x, 0.3, 0.08, 0.08),
          top: false,
        });
      }
    }
    band(s, long, 24.3, 0.6, 0.4);
  });
}

const palace: Model = {
  id: "doges-palace",
  marks: [3],
  at: [30, 2.2, 1770],
  far: 2200,
  build(kit) {
    const upper: P2[] = [
      [-49.5, -12.1],
      [-32.1, -17],
      [-18.8, 32],
      [14.7, 22.4],
      [-5.3, -50.8],
      [18.8, -57],
      [38.2, 22],
      [36.5, 22.4],
      [42.1, 42.1],
      [-28.8, 62.1],
    ];
    const lower: P2[] = [
      [-45.2, -13.3],
      [-32.1, -17],
      [-18.8, 32],
      [14.7, 22.4],
      [-5.3, -50.8],
      [18.8, -57],
      [38.2, 22],
      [36.5, 22.4],
      [40.9, 37.8],
      [-25.7, 56.7],
    ];
    kit.both("floodRingDim").walls(lower, { from: -3, to: 13.6, top: false });
    kit.near("plaza").flat(upper, 0.1);
    kit.both(PINK).walls(upper, { from: 13.4, to: 24.6, top: false, bottom: true });
    kit.both("marble").walls(inset(upper, -0.35), { from: 24.2, to: 24.7, bottom: true });
    const [r1, r2] = [inset(upper, 1.6), inset(upper, 8.2)];
    kit.both(LEAD).walls(r1, { from: 24.7, to: 29.6, into: r2 });
    const [SE, SW, NW] = [upper[8]!, upper[9]!, upper[0]!];
    venetianGothic(kit, SE, SW, 17, 0.92);
    venetianGothic(kit, SW, NW, 18, 0.92);
    for (const p of [SE, SW, NW]) {
      kit.near(WHITE).box([p[0], 26.2, p[1]], [1.6, 3.4, 1.6]);
      spire(kit.near(WHITE), [p[0], 27.9, p[1]], 1.1, 3.6, 4);
    }
    // Around the courtyard: two rows of arches under rows of windows.
    const yard: [P2, P2, number][] = [
      [[-32.1, -17], [-18.8, 32], 14],
      [[-18.8, 32], [14.7, 22.4], 10],
      [[14.7, 22.4], [-5.3, -50.8], 20],
    ];
    for (const [p, q, n] of yard) {
      const [a, b] = [q, p].toReversed() as [P2, P2];
      const long = lengthOf(a, b);
      const bay = long / n;
      along(kit.near(WHITE), a, b, 0, (s) => {
        s.box([long / 2, 6.6, 0.1], [long, 13.6, 0.24]);
        for (const y of [6.4, 13, 18.4]) band(s, long, y, 0.6, 0.7);
      });
      windows(kit, a, b, 0, WHITE, {
        n,
        long,
        wide: bay * 0.7,
        foot: 0.4,
        spring: 4,
        top: 4 + bay * 0.35,
        frame: 0.1,
      });
      windows(kit, a, b, 0, WHITE, {
        n,
        long,
        wide: bay * 0.62,
        foot: 7.4,
        spring: 10.4,
        top: 12.2,
        frame: 0.1,
      });
      windows(kit, a, b, 0, WHITE, { n, long, wide: 1.5, foot: 14.6, spring: 17, top: 17.7 });
      windows(kit, a, b, 0, WHITE, { n, long, wide: 1.4, foot: 19.6, spring: 22, top: 22.6 });
    }
    // To the canal behind it: stone and four rows of windows.
    const [e0, e1]: [P2, P2] = [
      [18.8, -57],
      [38.2, 22],
    ];
    const long = lengthOf(e0, e1);
    along(kit.near("floodRingPale"), e0, e1, 0, (s) => {
      for (const y of [6.4, 12.6, 18.4]) band(s, long, y, 0.6, 0.5);
    });
    for (const [y, high] of [
      [2, 2.6],
      [8, 3],
      [14.4, 3],
      [20, 2.8],
    ] as const)
      windows(kit, e0, e1, 0, WHITE, {
        n: 22,
        long,
        wide: 1.5,
        foot: y,
        spring: y + high,
        top: y + high + 0.75,
      });
    // Giants' staircase, the two wells.
    for (let i = 0; i < 6; i++)
      kit
        .near(WHITE)
        .walls(block(-10.5 + i * 0.6, -33.4, 7 - i * 1.15, 5.6, -0.26), { from: 0, to: 1 + i });
    for (const [x, z] of [
      [-9.5, 1],
      [-14.5, -18],
    ] as const)
      kit.near("bronzeDark").lathe(
        [x, 0, z],
        [
          [0, 1.6],
          [0.3, 1.1],
          [1.3, 1.2],
        ],
        10,
      );
    // The Bridge of Sighs, over to the prison.
    const over: V3 = [38.6, 0, 5.4];
    placed(kit.both(WHITE), over, 0.26, (s) => {
      const line: P2[] = [
        [-6, 5.6],
        ...arch(0, 5.6, 9.4, 5.8, 8.6, 5).toReversed(),
        [6, 5.6],
        [6, 12.6],
        [3, 13.6],
        [0, 14.2],
        [-3, 13.6],
        [-6, 12.6],
      ];
      s.plate(line, [], [0, 0, 0], [1, 0, 0], [0, 1, 0], 3);
      for (const y of [9.2, 12.3]) s.box([0, y, 0], [11.6, 0.35, 3.5]);
    });
    for (const yaw of [0.26, 0.26 + Math.PI])
      placed(kit.near("glass"), over, yaw, (s) => {
        for (const x of [-1.9, 1.9]) panel(s, arch(x, 10, 1.5, 11.2, 11.8, 2), 1.6);
      });
    kit.solid([33.4, 10.5, 6.8], [44, 10.5, 4], 3, 6);
  },
};

/** A row of storeys over an arcade, as Sansovino and Scamozzi built them: half columns, arched windows, bands. */
interface Storey {
  foot: number;
  top: number;
  wide: number;
}
function classical(
  kit: Kit,
  a: P2,
  b: P2,
  n: number,
  spec: {
    ground: number;
    storeys: readonly Storey[];
    per?: number;
    wall: StuffName;
    orders?: boolean;
    statues?: number;
    merlons?: boolean;
  },
): void {
  const { ground, storeys, per = 1, wall, orders = true } = spec;
  const long = lengthOf(a, b);
  const bay = long / n;
  const open = Math.min(bay - 0.95, 3.1);
  const top = storeys.at(-1)!.top;
  along(kit.near(wall), a, b, 0, (s) => {
    arcade(
      s,
      n,
      long,
      ground,
      { wide: open, spring: ground - 1.3 - open / 2, top: ground - 1.3, foot: -1, steps: 3 },
      1,
    );
    band(s, long, ground - 0.7, 0.8, 0.9);
    for (const f of storeys)
      band(s, long, f.top - 0.7, f.top === top ? 0.9 : 0.6, f.top === top ? 1.4 : 0.9);
    if (orders)
      for (let i = 0; i <= n; i++) {
        s.box([i * bay, ground / 2 - 0.6, -0.15], [0.62, ground - 0.6, 0.5]);
        for (const f of storeys)
          s.box([i * bay, (f.foot + f.top) / 2 - 0.5, -0.12], [0.55, f.top - f.foot - 0.4, 0.55]);
      }
  });
  along(kit.far("black"), a, b, 0, (s) => {
    for (let i = 0; i < n; i += 1)
      panel(s, arch((i + 0.5) * bay, -1, open, ground - 1.3 - open / 2, ground - 1.3, 1), 0.12);
  });
  along(kit.far(wall), a, b, 0, (s) =>
    s.box([long / 2, ground / 2 - 1, 1], [long, ground + 2, 1.8]),
  );
  for (const f of storeys)
    windows(kit, a, b, 0, wall, {
      n: n * per,
      long,
      wide: f.wide,
      foot: f.foot + 0.9,
      spring: f.top - 1.5 - f.wide / 2,
      top: f.top - 1.5,
      frame: 0.28,
      steps: 3,
    });
  if (spec.merlons)
    along(kit.near(WHITE), a, b, 0, (s) => {
      const m = Math.round(long / 1.3);
      for (let i = 0; i <= m; i++)
        s.walls(rect((i / m) * long, 0.1, 0.62, 0.34), {
          from: top,
          to: top + 1.7,
          into: rect((i / m) * long, 0.1, 0.16, 0.3),
        });
    });
  const { statues } = spec;
  if (statues)
    along(kit.near(WHITE), a, b, 0, (s) => {
      s.box([long / 2, top + 1.05, -0.1], [long, 0.2, 0.4]);
      const m = Math.round(long / 0.7);
      for (let i = 0; i <= m; i++) s.box([(i / m) * long, top + 0.55, -0.1], [0.18, 0.9, 0.18]);
      for (let i = 0; i <= statues; i++) {
        s.box([(i / statues) * long, top + 0.7, -0.1], [0.8, 1.4, 0.8]);
        figure(s, [(i / statues) * long, top + 1.4, -0.1], 2.5);
      }
    });
}

/** The body behind such a front: over the arcade it reaches out to it, below it stands back by `deep`. */
function body(
  kit: Kit,
  a: P2,
  b: P2,
  thick: number,
  ground: number,
  eaves: number,
  wall: StuffName,
  windowed: StuffName,
  rise: number,
): void {
  const long = lengthOf(a, b);
  along(kit.both(wall), a, b, 0, (s) => {
    s.walls(rect(long / 2, 2.4, long, 4), { from: ground - 0.6, to: eaves, bottom: true });
    s.box([long / 2, ground / 2 - 1, thick / 2 + 2.2], [long, ground + 2, thick - 4.4]);
  });
  along(
    kit.both(windowed),
    a,
    b,
    0,
    (s) =>
      void s.walls(rect(long / 2, thick / 2 + 1.5, long, thick - 3), {
        from: ground - 1,
        to: eaves,
        bay: 3.4,
        storey: 5,
        top: false,
      }),
  );
  along(kit.both(TILES), a, b, 0, (s) => {
    const o = 0.3;
    s.walls(
      [
        [-o, 0.8],
        [long + o, 0.8],
        [long + o, thick + o],
        [-o, thick + o],
      ],
      {
        from: eaves,
        to: eaves + rise,
        into: [
          [2, thick / 2],
          [long - 2, thick / 2],
          [long - 2, thick / 2 + 0.2],
          [2, thick / 2 + 0.2],
        ],
      },
    );
  });
}

/** Paving: grey stone with ribbons of white marble, between corners given in order. */
function paving(kit: Kit, o: Outline): void {
  kit.both("graniteGrey").flat(o, 0.12);
  kit.both("graniteGrey").walls(o, { from: -2, to: 0.12, top: false });
}
const strip = (s: Shape, a: P2, b: P2, wide: number): void => {
  const l = lengthOf(a, b);
  along(s, a, b, 0.16, (t) =>
    t.facing(
      [
        [0, 0, -wide / 2],
        [l, 0, -wide / 2],
        [l, 0, wide / 2],
        [0, 0, wide / 2],
      ],
      [0, 1, 0],
    ),
  );
};
const mix = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

const piazza: Model = {
  id: "piazza-san-marco",
  marks: [4],
  at: [-160, 2.2, 1770],
  far: 2200,
  build(kit) {
    // Old Procuratie to the north: fifty arches, twice as many windows in two rows, a crown of merlons.
    const [n0, n1]: [P2, P2] = [
      [69.2, -65.8],
      [-66.9, 17.9],
    ];
    body(kit, n0, n1, 15.4, 5.7, 16.6, "floodRingPale", "decoCream", 3.2);
    classical(kit, n0, n1, 50, {
      ground: 5.7,
      storeys: [
        { foot: 5.7, top: 11.2, wide: 0.95 },
        { foot: 11.2, top: 16.6, wide: 0.95 },
      ],
      per: 2,
      wall: "floodRingPale",
      orders: false,
      merlons: true,
    });
    house(
      kit,
      [
        [-83.1, 2.5],
        [-46.5, -24.3],
        [-2.6, -50.6],
        [29.9, -73.9],
        [50.4, -86.9],
        [55.2, -79.2],
        [60, -78],
        [-74, 4],
      ],
      { eaves: 15, wall: "decoCream", roof: TILES, slopes: [[3, 1.6]] },
    );
    // New Procuratie to the south, three orders one over the other.
    const [s0, s1]: [P2, P2] = [
      [-38.4, 68.2],
      [84.6, 19.7],
    ];
    const scamozzi = [
      { foot: 7, top: 13.8, wide: 1.6 },
      { foot: 13.8, top: 21.4, wide: 1.6 },
    ];
    body(kit, s0, s1, 16, 7, 21.4, "floodRingMarble", "decoCream", 3.4);
    classical(kit, s0, s1, 36, { ground: 7, storeys: scamozzi, wall: WHITE });
    hall(kit, [25, 0, 78.6], Math.PI / 2 + 0.376, {
      wide: 12,
      long: 104,
      eaves: 19,
      rise: 3,
      wall: "decoCream",
    });
    for (const t of [0.06, 0.32, 0.58, 0.86]) {
      const [x, z] = mix([-30, 82], [78, 42], t);
      hall(kit, [x, 0, z], 0.376, { wide: 8, long: 22, eaves: 18.5, rise: 2, wall: "decoCream" });
    }
    // Napoleon's wing closes the square to the west.
    const [w0, w1]: [P2, P2] = [
      [-62.6, 15.4],
      [-41.4, 72.3],
    ];
    body(kit, w0, w1, 15, 7, 17.6, "floodRingMarble", "decoCream", 2.4);
    classical(kit, w0, w1, 15, {
      ground: 7,
      storeys: [{ foot: 7, top: 13.8, wide: 1.6 }],
      wall: WHITE,
    });
    along(kit.near(WHITE), w0, w1, 0, (s) => {
      const long = lengthOf(w0, w1);
      band(s, long, 17.2, 0.7, 1);
      for (let i = 0; i < 14; i++) figure(s, [((i + 0.5) * long) / 14, 14, -0.5], 2.8);
    });
    // Sansovino's library along the piazzetta, saints and obelisks on its balustrade.
    const [l0, l1]: [P2, P2] = [
      [95.9, 15.5],
      [127.2, 93.3],
    ];
    const library = {
      ground: 7.6,
      storeys: [{ foot: 7.6, top: 15.8, wide: 1.9 }],
      wall: WHITE,
    } as const;
    body(kit, l0, l1, 12, 7.6, 15.8, "floodRingMarble", "decoWhite", 2.4);
    classical(kit, l0, l1, 21, { ...library, statues: 21 });
    const [q0, q1]: [P2, P2] = [l1, [116.4, 97.5]];
    classical(kit, q0, q1, 3, { ...library, statues: 3 });
    classical(kit, [84.7, 19.8], l0, 3, { ...library, statues: 3 });
    for (const p of [l0, l1, q1]) spire(kit.near(WHITE), [p[0], 17, p[1]], 0.75, 5, 4);
    house(
      kit,
      [
        [73.1, 58.3],
        [104, 71.5],
        [116, 97],
        [89.5, 108.3],
        [87.2, 103.9],
      ],
      { eaves: 13, wall: "decoWhite", roof: TILES, slopes: [[5, 2]] },
    );
    clock(kit);
    pillars(kit);
    // The ground between them all.
    paving(kit, [n1, n0, [99.6, -73.5], [110, -34], [117.6, -2], [97.6, 6], s1, s0]);
    paving(kit, [[84.6, 19.7], [97.6, 6], [111, -2], [151.6, 92.4], [133, 100.4], l1, l0]);
    const white = kit.near("marble");
    for (const t of [0.17, 0.33, 0.67, 0.83])
      strip(white, mix(n1, s0, t), mix([90, -74], [98, 6], t), 0.7);
    for (const t of [0.17, 0.33, 0.67, 0.83])
      for (let i = 1; i < 26; i++)
        if (i % 2) {
          const [p, q] = [mix(n1, [90, -74], i / 26), mix(s0, [98, 6], i / 26)];
          strip(white, mix(p, q, t - 0.05), mix(p, q, t + 0.05), 0.5);
        }
    for (const t of [0.2, 0.5, 0.8])
      strip(white, mix([98, 12], [112, 0], t), mix([130, 96], [150, 90], t), 0.6);
    // Three masts before the basilica.
    for (const k of [-1, 0, 1]) {
      const [x, z] = [94 + k * 3.1, -30 + k * 9.6];
      kit.near("bronzeDark").lathe(
        [x, 0, z],
        [
          [0, 1.5],
          [0.6, 1.5],
          [0.8, 0.9],
          [2.6, 0.7],
          [3.4, 0.9],
          [3.8, 0.3],
        ],
        10,
      );
      kit.near("red").lathe(
        [x, 3.6, z],
        [
          [0, 0.24],
          [21, 0.12],
        ],
        6,
      );
      kit.near("gold").lathe(
        [x, 24.6, z],
        [
          [0, 0.1],
          [0.4, 0.4],
          [0.9, 0.05],
        ],
        6,
      );
    }
    // Tables of the cafes, in their rows.
    for (const [a, b, stuff] of [
      [mix(s0, s1, 0.5), mix(s0, s1, 0.72), "wood"],
      [mix(n0, n1, 0.3), mix(n0, n1, 0.48), "wood"],
    ] as [P2, P2, StuffName][])
      along(kit.near(stuff), a, b, 0.1, (s) => {
        const long = lengthOf(a, b);
        for (let x = 1; x < long; x += 2.6)
          for (let z = 0; z < 4; z++) s.box([x, 0.75, -2.6 - z * 2.3], [1.3, 0.1, 1.3], false);
      });
    // The moorings: along the quay of the piazzetta and before the royal gardens.
    const quay: [P2, P2, number][] = [
      [[122, 107.5], [152, 96], 16],
      [[72, 127], [116, 110.2], 22],
      [[172, 88.6], [206, 76.2], 16],
    ];
    for (const [a, b, n] of quay) {
      const yaw = Math.atan2(a[1] - b[1], b[0] - a[0]);
      for (let i = 0; i < n; i++) {
        const [x, z] = mix(a, b, (i + 0.5) / n);
        const out = 10.6 + (i % 3) * 0.5;
        gondola(
          kit,
          [x + 0.36 * out, -2.15, z + 0.93 * out],
          yaw + Math.PI + ((i * 7) % 5) * 0.012,
          i % 5 !== 2,
        );
        kit
          .near("planks")
          .bar(
            [x + 0.9 + 0.36 * 4, -3.5, z - 0.4 + 0.93 * 4],
            [x + 0.95 + 0.36 * 4, 0.6, z - 0.4 + 0.93 * 4],
            0.24,
          );
        kit
          .near("planks")
          .bar(
            [x + 0.9 + 0.36 * 17, -3.5, z - 0.4 + 0.93 * 17],
            [x + 0.95 + 0.36 * 17, 0.5, z - 0.4 + 0.93 * 17],
            0.24,
          );
      }
    }
  },
};

/** The clock tower: blue dial, winged lion on a sky with stars, two Moors of bronze at the bell. */
function clock(kit: Kit): void {
  // Its front runs like that of the old Procuratie; x = 0 is its middle.
  const at: V3 = [79, 0, -71.6];
  const yaw = Math.atan2(-11.5, -19.5);
  const wide = 7.4;
  placed(kit.both(WHITE), at, yaw, (s) => {
    s.box([0, 16.8, 4], [wide, 13.6, 8]);
    s.box([0, 24, 4], [wide + 1, 0.8, 9]);
    for (const x of [-3.1, 3.1]) s.box([x, 5, 0.5], [1.2, 10.2, 1]);
    s.box([0, 8.6, 0.5], [wide, 3.4, 1]);
  });
  placed(kit.both("decoCream"), at, yaw, (s) => {
    for (const k of [-1, 1])
      s.walls(rect(k * 7.6, 5, 7.8, 9.4), { from: 0, to: 17.4, bay: 2.6, storey: 5.6 });
  });
  placed(kit.near("black"), at, yaw, (s) => panel(s, arch(0, 0, 4.8, 4.6, 7, 5), 0.02));
  placed(kit.near(WHITE), at, yaw, (s) => {
    for (const y of [10, 15, 19.6]) s.box([0, y, -0.1], [wide + 0.4, 0.45, 0.8]);
    for (const k of [-1, 1])
      for (const y of [6, 11.8, 17.4]) s.box([k * 7.6, y, -0.1], [8, 0.4, 0.7]);
    panel(s, circle(0, 12.5, 2.35, 24), 0.12);
  });
  placed(kit.near("gold"), at, yaw, (s) => {
    panel(s, circle(0, 12.5, 2.15, 24), 0.2);
    panel(s, circle(0, 12.5, 0.45, 10), 0.36);
    // The lion.
    s.box([0.1, 21.4, -0.5], [2.6, 0.8, 0.5]);
    s.box([-1.4, 22.1, -0.5], [0.8, 0.9, 0.5]);
    s.bar([0, 21.7, -0.5], [1.5, 22.9, -0.5], 0.25, 0.7);
    for (const x of [-0.9, 1.1]) s.box([x, 20.6, -0.5], [0.35, 1, 0.4]);
    for (let i = 0; i < 12; i++)
      panel(s, circle(((i * 37) % 60) / 10 - 3, 20.3 + ((i * 23) % 31) / 10, 0.12, 4), 0.16);
    s.bar([0, 12.5, -0.4], [1.2, 13.4, -0.4], 0.12);
  });
  placed(kit.near("seatBlue"), at, yaw, (s) => {
    panel(s, circle(0, 12.5, 1.85, 24), 0.28);
    panel(
      s,
      [
        [-3.3, 20],
        [3.3, 20],
        [3.3, 23.5],
        [-3.3, 23.5],
      ],
      0.08,
    );
  });
  placed(kit.near("mosaic"), at, yaw, (s) => panel(s, arch(0, 15.6, 1.8, 17.6, 18.6, 3), 0.12));
  placed(kit.near("bronzeDark"), at, yaw, (s) => {
    for (const x of [-1.9, 1.9]) figure(s, [x, 24.4, 2.4], 2.7);
    s.lathe(
      [0, 25.2, 2.4],
      [
        [0, 0.95],
        [0.4, 0.75],
        [1.3, 0.5],
        [1.7, 0.1],
      ],
      10,
    );
    s.bar([0, 24.4, 2.4], [0, 28, 2.4], 0.14);
  });
}

/** The two columns at the water: the winged lion and Saint Theodore. */
function pillars(kit: Kit): void {
  for (const [x, z, lion] of [
    [153, 79, true],
    [133.2, 86.3, false],
  ] as const) {
    kit.both(WHITE).walls(circle(x, z, 2.8, 8, 0.39), { from: -1, to: 0.5 });
    kit.both(WHITE).walls(circle(x, z, 2, 8, 0.39), { from: 0.5, to: 1.2 });
    kit.both(lion ? "graniteGrey" : "granite").lathe(
      [x, 1.2, z],
      [
        [0, 1.05],
        [12.6, 0.88],
      ],
      14,
    );
    kit.both(WHITE).lathe(
      [x, 13.8, z],
      [
        [0, 0.95],
        [0.9, 1.5],
        [1, 1.75],
        [1.4, 1.75],
      ],
      8,
    );
    kit.near(WHITE).flat(circle(x, z, 1.75, 8), 15.2);
    placed(kit.near(lion ? "bronzeDark" : WHITE), [x, 15.2, z], 1.3, (s) => {
      if (lion) {
        s.box([0, 1.2, 0], [2.7, 0.85, 0.8]);
        s.box([-1.5, 1.9, 0], [0.9, 1, 0.8]);
        for (const u of [-1, 1.1])
          for (const v of [-0.3, 0.3]) s.box([u, 0.45, v], [0.28, 0.9, 0.28]);
        for (const v of [-0.4, 0.4]) s.bar([-0.3, 1.5, v], [1.3, 2.9, v * 1.8], 0.14, 0.8);
        s.bar([1.3, 1.4, 0], [2.4, 1.9, 0], 0.15);
      } else {
        s.box([0, 0.35, 0], [2.4, 0.5, 0.9]);
        figure(s, [0, 0.5, 0], 2.7);
        s.bar([0.7, 0, 0], [0.7, 3.6, 0], 0.1);
      }
    });
    kit.solid([x, 0, z], [x, 17.5, z], 2.4);
  }
}

export const MARCO: readonly Model[] = [tower, basilica, palace, piazza];
