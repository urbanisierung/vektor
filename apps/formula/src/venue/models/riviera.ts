/**
 * A small rich town by a warm sea: a palace for games of chance with a dome of copper, a fountain, lamps of cast iron, a kiosk, scooters in a row.
 * All of our own design, no building of a real town.
 */
import { circle, cut, type P2, rect, type V3 } from "@vektor/shell/shape";
import { cast, DARK, type Kit, type Model, paint, PANE, type Stuff, WHITE } from "../kit";
import { dice } from "../plan";

const WALL = cast([0.86, 0.74, 0.55]);
const TRIM = cast([0.96, 0.88, 0.73]);
const COPPER = paint([0.17, 0.36, 0.29], 0.55, 0.15);
const GILT = paint([0.72, 0.46, 0.12], 0.3, 0.8);
const IRON = paint([0.025, 0.04, 0.035], 0.45, 0.3);
const lamps = (
  emissive: Stuff["emissive"],
  baseColor: Stuff["baseColor"] = [0.5, 0.47, 0.4],
): Stuff => ({
  baseColor,
  roughness: 0.4,
  emissive: emissive!,
  atNight: true,
});
const GLOBE = lamps([7, 5.2, 2.9], [0.8, 0.78, 0.7]);
const LIT = lamps([2.6, 1.75, 0.8], [0.05, 0.055, 0.06]);
const RED_CLOTH = paint([0.5, 0.025, 0.03], 0.85);
const WATER = paint([0.1, 0.24, 0.28], 0.06);
const SPRAY = paint([0.75, 0.8, 0.82], 0.5);

/** A window with a round head on a wall that faces -z: x of its middle, foot, half width, height to its spring. */
function arch(kit: Kit, x: number, y: number, z: number, half: number, high: number): void {
  const n = kit.lean ? 4 : 10;
  const ring = (r: number, off: number): V3[] => [
    [x - r, y, z - off],
    ...Array.from({ length: n + 1 }, (_, i): V3 => {
      const a = Math.PI * (1 - i / n);
      return [x + Math.cos(a) * r, y + high + Math.sin(a) * r, z - off];
    }),
    [x + r, y, z - off],
  ];
  kit.of(LIT).facing(ring(half, 0.03), [0, 0, -1]);
  const trim = kit.of(TRIM);
  if (kit.lean) return;
  trim.bars(ring(half + 0.12, 0.12), 0.34, 0.34);
  trim.box([x, y - 0.05, z - 0.2], [half * 2 + 0.9, 0.3, 0.55]);
  trim.box([x, y + high + half + 0.2, z - 0.25], [0.5, 0.75, 0.45]);
  const frame = kit.of(GILT);
  for (const k of [-0.33, 0.33])
    frame.box([x + half * 2 * k * 0.5, y, z - 0.06], [0.07, high + half * 0.75, 0.05]);
  for (const k of [0.35, 0.7, 1]) frame.box([x, y + high * k, z - 0.06], [half * 2, 0.07, 0.05]);
}
/** A balustrade from a to b. */
function balusters(kit: Kit, a: V3, b: V3): void {
  const trim = kit.of(TRIM);
  const up = (p: V3, y: number): V3 => [p[0], p[1] + y, p[2]];
  trim.bar(up(a, 1.05), up(b, 1.05), 0.42, 0.18, true);
  trim.bar(up(a, 0.08), up(b, 0.08), 0.42, 0.16, true);
  const long = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const n = Math.round(long / (kit.lean ? 1.6 : 0.5));
  for (let i = 0; i <= n; i++) {
    const p: V3 = [a[0] + ((b[0] - a[0]) * i) / n, a[1], a[2] + ((b[2] - a[2]) * i) / n];
    trim.bar(p, up(p, 1.05), i % 8 ? 0.17 : 0.45);
  }
}
/** A dome or a steep roof turned from its profile, with ribs. */
function dome(kit: Kit, at: V3, r: number, high: number, sides: number): void {
  const steps = kit.lean ? 4 : 9;
  const profile = Array.from({ length: steps + 1 }, (_, i): P2 => {
    const a = (i / steps) * (Math.PI / 2) * 0.93;
    return [Math.sin(a) * high, Math.cos(a) * r];
  });
  kit.of(COPPER).lathe(at, profile, sides);
  if (!kit.lean)
    for (let k = 0; k < sides; k += 2) {
      const a = (k / sides) * Math.PI * 2;
      kit.of(COPPER).bars(
        profile.map(([y, d]): V3 => [
          at[0] + Math.cos(a) * (d + 0.06),
          at[1] + y,
          at[2] + Math.sin(a) * (d + 0.06),
        ]),
        0.22,
        0.16,
      );
    }
}

export const PALACE = { long: 60, deep: 38 } as const;
function palace(kit: Kit): void {
  const { long, deep } = PALACE;
  const near = !kit.lean;
  const l = long / 2;
  const wall = kit.of(WALL);
  const trim = kit.of(TRIM);
  const [base, eaves] = [5.2, 14.6];
  // Steps along the whole front.
  for (let i = 0; i < 5; i++)
    trim.box([0, i * 0.16 - 0.9, -0.4 + i * 0.42], [30 - i * 0.6, 1.06, 6.6 - i * 0.84]);
  const plan: P2[] = [
    [-l, 4],
    [-l + 13, 4],
    [-l + 13, 6],
    [-9, 6],
    [-9, 3.4],
    [9, 3.4],
    [9, 6],
    [l - 13, 6],
    [l - 13, 4],
    [l, 4],
    [l, deep],
    [-l, deep],
  ];
  wall.walls(plan, { from: -9, to: eaves, top: false });
  const grown = (by: number): P2[] => {
    const [mx, mz] = [0, 4 + (deep - 4) / 2];
    return plan.map(([x, z]): P2 => [x + Math.sign(x - mx) * by, z + Math.sign(z - mz) * by]);
  };
  trim.walls(grown(0.3), { from: -9, to: 0.9, bottom: true });
  trim.walls(grown(0.22), { from: base - 0.2, to: base + 0.3, bottom: true });
  trim.walls(grown(0.35), { from: eaves - 1.6, to: eaves - 1.2, bottom: true });
  trim.walls(grown(0.75), { from: eaves - 0.5, to: eaves, bottom: true });
  if (near)
    for (let y = 1.5; y < base - 0.4; y += 0.72)
      kit.of(cast([0.6, 0.51, 0.38])).walls(grown(0.02), { from: y, to: y + 0.07, top: false });
  // The front: x and z of each stretch.
  const front: readonly (readonly [number, number, number, number])[] = [
    [-l, -l + 13, 4, 2],
    [-l + 13, -9, 6, 2],
    [-9, 9, 3.4, 3],
    [9, l - 13, 6, 2],
    [l - 13, l, 4, 2],
  ];
  for (const [a, b, z, count] of front)
    for (let i = 0; i < count; i++) {
      const x = a + ((b - a) * (i + 0.5)) / count;
      arch(kit, x, 6.2, z, 1.35, 4.2);
      if (z !== 3.4) arch(kit, x, 1.2, z, 1.1, 2.2);
      if (near) balusters(kit, [x - 1.9, 5.5, z - 0.75], [x + 1.9, 5.5, z - 0.75]);
      if (near) trim.box([x, 5.3, z - 0.4], [4.2, 0.28, 1.1]);
    }
  // Pairs of columns before the middle, pilasters elsewhere.
  for (const x of [-8.6, -3.4, 3.4, 8.6])
    for (const o of near ? [-0.55, 0.55] : [0]) {
      trim.lathe(
        [x + o, base + 0.3, 2.5],
        [
          [0, 0.52],
          [0.35, 0.52],
          [0.5, 0.4],
          [6.3, 0.34],
          [6.5, 0.5],
          [7.1, 0.62],
          [7.2, 0],
        ],
        near ? 12 : 6,
      );
      trim.box([x + o, 0, 2.5], [1, base + 0.3, 1.2]);
    }
  trim.box([0, 12.3, 2.7], [19.6, 1.5, 2.2]);
  for (const [a, b, z] of front)
    for (const x of [a + 0.45, b - 0.45])
      if (z !== 3.4) trim.box([x, base + 0.3, z - 0.1], [0.8, eaves - base - 1.6, 0.35]);
  // Sides: the same windows without depth.
  for (const s of [-1, 1])
    for (let i = 0; i < 6; i++) {
      const z = 8 + i * 5.2;
      for (const [y, h] of [
        [6.2, 5.2],
        [1.3, 3],
      ] as const) {
        kit.of(LIT).box([s * (l + 0.02), y, z], [0.08, h, 2.3]);
        if (near) trim.box([s * (l + 0.12), y + h, z], [0.4, 0.35, 3.1]);
      }
    }
  // A gable with a clock over the middle; two reclining figures became urns.
  const gable: V3[] = [
    [-9.6, eaves, 2.2],
    [9.6, eaves, 2.2],
    [6.2, eaves + 2.2, 2.2],
    [3.4, eaves + 3.4, 2.2],
    [0, eaves + 4.5, 2.2],
    [-3.4, eaves + 3.4, 2.2],
    [-6.2, eaves + 2.2, 2.2],
  ];
  wall.facing(gable, [0, 0, -1]);
  wall.facing(
    gable.map(([x, y]): V3 => [x, y, 3.2]),
    [0, 0, 1],
  );
  trim.bars(
    [gable[0]!, gable[6]!, gable[5]!, gable[4]!, gable[3]!, gable[2]!, gable[1]!].map(
      ([x, y]): V3 => [x, y, 2.6],
    ),
    1.5,
    0.45,
  );
  kit.of(GLOBE).facing(
    circle(0, eaves + 2, 1.15, 16).map(([x, y]): V3 => [x, y, 2.12]),
    [0, 0, -1],
  );
  if (near) {
    kit.of(GILT).bars(
      [...circle(0, eaves + 2, 1.3, 20), [1.3, eaves + 2] as P2].map(([x, y]): V3 => [x, y, 2.05]),
      0.24,
    );
    kit.of(DARK).bar([0, eaves + 2, 2], [0.1, eaves + 2.9, 2], 0.1);
    kit.of(DARK).bar([0, eaves + 2, 2], [-0.55, eaves + 1.7, 2], 0.12);
  }
  // Roofs: a steep one of copper on each end, the dome in the middle on its drum.
  kit.of(cast([0.5, 0.47, 0.42])).flat(plan, eaves - 0.05);
  for (const s of [-1, 1]) {
    const x = s * (l - 6.5);
    const foot = rect(x, 11, 12, 13);
    kit.of(COPPER).walls(foot, { from: eaves, to: eaves + 4.6, into: rect(x, 11, 8, 8.6) });
    trim.walls(rect(x, 11, 8.5, 9.1), { from: eaves + 4.6, to: eaves + 5, bottom: true });
    if (near) {
      balusters(kit, [x - 4, eaves + 5, 6.8], [x + 4, eaves + 5, 6.8]);
      for (const o of [-3, 0, 3]) {
        trim.box([x + o, eaves + 0.6, 5.35], [1.7, 2.3, 1.2]);
        kit.of(LIT).box([x + o, eaves + 0.9, 4.72], [1.05, 1.5, 0.08]);
      }
    }
    kit.of(GILT).bar([x, eaves + 5, 11], [x, eaves + 9.5, 11], 0.14);
    kit.of(s < 0 ? RED_CLOTH : WHITE).box([x + 0.95, eaves + 8, 11], [1.8, 1.3, 0.05]);
  }
  const c: V3 = [0, 0, 16];
  wall.walls(cut(0, 16, 17, 17, 4), { from: eaves - 1, to: eaves + 3.6 });
  trim.walls(cut(0, 16, 17.8, 17.8, 4.2), { from: eaves + 3.6, to: eaves + 4.1, bottom: true });
  const sides = near ? 28 : 12;
  dome(kit, [c[0], eaves + 4.1, c[2]], 7.6, 5.6, sides);
  if (near)
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      const p: V3 = [Math.cos(a) * 7.55, eaves + 4.7, 16 + Math.sin(a) * 7.55];
      kit.of(TRIM).lathe(
        p,
        [
          [0, 0.75],
          [0.9, 0.72],
          [1.2, 0],
        ],
        8,
      );
      kit.of(LIT).lathe(
        [p[0] * 1.02, p[1] + 0.1, 16 + (p[2] - 16) * 1.03],
        [
          [0, 0.5],
          [0.7, 0.46],
          [0.8, 0],
        ],
        8,
      );
    }
  trim.lathe(
    [0, eaves + 9.4, 16],
    [
      [0, 1.7],
      [0.3, 1.7],
      [0.35, 1.2],
      [2.4, 1.1],
      [2.6, 1.5],
      [2.8, 1.5],
      [2.8, 0],
    ],
    near ? 12 : 6,
  );
  dome(kit, [0, eaves + 12.2, 16], 1.3, 1.5, near ? 12 : 6);
  kit.of(GILT).bar([0, eaves + 13.6, 16], [0, eaves + 16.4, 16], 0.16);
  // A marquee of iron and glass over the doors.
  const roof: V3[] = [
    [-6.5, 4.6, 3],
    [6.5, 4.6, 3],
    [7.4, 4, -2.4],
    [-7.4, 4, -2.4],
  ];
  kit.of(PANE).facing(roof, [0, 1, 0]);
  kit.of(PANE).facing(roof, [0, -1, 0]);
  const iron = kit.of(IRON);
  iron.bar([-7.4, 4, -2.4], [7.4, 4, -2.4], 0.16, 0.42, true);
  for (let i = 0; i <= (near ? 8 : 2); i++) {
    const t = i / (near ? 8 : 2);
    iron.bar([-6.5 + 13 * t, 4.6, 3], [-7.4 + 14.8 * t, 4, -2.4], 0.09, 0.14);
    kit.of(GLOBE).box([-7.2 + 14.4 * t, 3.5, -2.4], [0.2, 0.28, 0.2]);
  }
  for (const x of [-7.2, 7.2])
    iron.lathe(
      [x, 0, -2.3],
      [
        [0, 0.24],
        [0.6, 0.12],
        [4, 0.09],
      ],
      8,
    );
  kit.of(RED_CLOTH).box([0, 0.02, -1.6], [3.2, 0.03, 6]);
  for (const x of [-4.4, 0, 4.4]) {
    kit.of(LIT).box([x, 0.1, 3.33], [2.5, 3.5, 0.1]);
    if (near)
      for (const o of [-1.25, 0, 1.25]) kit.of(GILT).box([x + o, 0.1, 3.25], [0.1, 3.5, 0.1]);
  }
  // Along the eaves.
  if (near) {
    for (const [a, b, z] of front)
      if (z !== 3.4) balusters(kit, [a, eaves, z - 0.4], [b, eaves, z - 0.4]);
    for (const s of [-1, 1])
      balusters(kit, [s * (l + 0.4), eaves, 4], [s * (l + 0.4), eaves, deep]);
  }
}

function fountain(kit: Kit): void {
  const n = kit.lean ? 12 : 32;
  const trim = kit.of(TRIM);
  trim.lathe(
    [0, 0, 5],
    [
      [-0.5, 5],
      [0.55, 5],
      [0.7, 5.15],
      [0.8, 5.1],
      [0.8, 4.6],
      [0.3, 4.5],
    ],
    n,
  );
  kit.of(WATER).flat(circle(0, 5, 4.6, n), 0.6);
  trim.lathe(
    [0, 0, 5],
    [
      [0.4, 0.9],
      [1.3, 0.5],
      [1.9, 0.6],
      [2.1, 2.3],
      [2.3, 2.4],
      [2.2, 0.5],
      [3.2, 0.3],
      [3.4, 1.1],
      [3.55, 1.1],
      [3.5, 0],
    ],
    kit.lean ? 8 : 20,
  );
  const spray = kit.of(SPRAY);
  spray.lathe(
    [0, 3.5, 5],
    [
      [0, 0.1],
      [1.4, 0.07],
      [1.5, 0],
    ],
    6,
  );
  for (let k = 0; k < (kit.lean ? 0 : 14); k++) {
    const a = (k / 14) * Math.PI * 2;
    const path = Array.from({ length: 6 }, (_, i): V3 => {
      const t = i / 5;
      const r = 2.35 + 1.3 * t;
      return [Math.cos(a) * r, 2.3 - 1.7 * t * t, 5 + Math.sin(a) * r];
    });
    spray.bars(path, 0.05);
  }
}

function lamp(kit: Kit): void {
  const iron = kit.of(IRON);
  const n = kit.lean ? 5 : 10;
  iron.lathe(
    [0, 0, 0],
    [
      [-1, 0.3],
      [0.25, 0.28],
      [0.35, 0.18],
      [1.1, 0.13],
      [1.2, 0.17],
      [1.3, 0.08],
      [4.4, 0.055],
      [4.5, 0.1],
      [4.6, 0],
    ],
    n,
  );
  const arms = kit.lean ? 2 : 3;
  for (let k = 0; k < arms; k++) {
    const a = (k / arms) * Math.PI * 2;
    const [x, z] = [Math.cos(a) * 0.62, Math.sin(a) * 0.62];
    iron.bars(
      [
        [0, 3.9, 0],
        [x * 0.6, 3.8, z * 0.6],
        [x, 4.1, z],
        [x, 4.35, z],
      ],
      0.05,
    );
    kit.of(GLOBE).lathe(
      [x, 4.35, z],
      [
        [0, 0.08],
        [0.08, 0.2],
        [0.24, 0.25],
        [0.4, 0.18],
        [0.48, 0],
      ],
      n,
    );
  }
  kit.of(GLOBE).lathe(
    [0, 4.6, 0],
    [
      [0, 0.08],
      [0.1, 0.24],
      [0.3, 0.29],
      [0.48, 0.2],
      [0.56, 0],
    ],
    n,
  );
}

/** A news kiosk with a striped awning. */
function kiosk(kit: Kit): void {
  kit.of(paint([0.03, 0.13, 0.1], 0.4)).walls(cut(0, 1.7, 3.4, 2.8, 0.7), { from: 0, to: 2.7 });
  kit.of(COPPER).walls(cut(0, 1.7, 4.4, 3.8, 1), {
    from: 2.7,
    to: 3.9,
    into: cut(0, 1.7, 0.8, 0.7, 0.2),
    bottom: true,
  });
  kit.of(LIT).box([0, 1, 0.28], [1.9, 1.3, 0.06]);
  for (let i = 0; i < 8; i++) {
    const [a, b] = [-1.4 + i * 0.35, -1.05 + i * 0.35];
    const cloth: V3[] = [
      [a, 2.6, 0.3],
      [b, 2.6, 0.3],
      [b, 2.15, -0.9],
      [a, 2.15, -0.9],
    ];
    const shape = kit.of(i % 2 ? WHITE : RED_CLOTH);
    shape.facing(cloth, [0, 1, 0]);
    shape.facing(cloth, [0, -1, 0]);
  }
  const roll = dice(5);
  if (!kit.lean)
    for (let i = 0; i < 14; i++)
      kit
        .of([RED_CLOTH, WHITE, GILT, WATER][i % 4]!)
        .box([-0.95 + (i % 7) * 0.31, i < 7 ? 0.55 : 0.8, 0.22 - 0.1 * roll()], [0.26, 0.2, 0.05]);
}

/** Ten scooters side by side. */
function scooters(kit: Kit): void {
  const roll = dice(23);
  const skins = [
    [0.55, 0.03, 0.02],
    [0.72, 0.7, 0.64],
    [0.05, 0.16, 0.3],
    [0.16, 0.34, 0.27],
    [0.03, 0.03, 0.035],
    [0.7, 0.42, 0.05],
  ] as const;
  for (let i = 0; i < 10; i++) {
    const x = -4.6 + i * 1.02;
    const skin = kit.of(paint([...skins[Math.floor(roll() * 6)]!], 0.3));
    const dark = kit.of(DARK);
    skin.walls(rect(x, 1.35, 0.42, 0.85), { from: 0.3, to: 0.78, into: rect(x, 1.4, 0.3, 0.65) });
    dark.box([x, 0.78, 1.25], [0.32, 0.12, 0.75]);
    skin.box([x, 0.28, 0.75], [0.36, 0.1, 0.5]);
    skin.bar([x, 0.3, 0.55], [x, 1.05, 0.38], 0.4, 0.08, true);
    dark.bar([x - 0.32, 1.12, 0.42], [x + 0.32, 1.12, 0.42], 0.05);
    kit.of(GLOBE).box([x, 0.98, 0.28], [0.15, 0.14, 0.06]);
    for (const z of [0.25, 1.65])
      dark.pipe(
        kit.lean
          ? [
              [x, 0.05, z],
              [x, 0.45, z],
            ]
          : circle(z, 0.24, 0.19, 9)
              .concat([[z + 0.19, 0.24]])
              .map(([q, y]): V3 => [x, y, q]),
        0.055,
        4,
      );
  }
}

const model = (near: number, to: number, build: (kit: Kit) => void): Model => ({
  levels: [
    { to: near, build },
    { to, build: (kit) => build(Object.assign(Object.create(kit) as Kit, { lean: true })) },
  ],
});
export const RIVIERA: Readonly<Record<string, Model>> = {
  "riviera-palace": model(260, 4000, palace),
  "riviera-fountain": model(90, 500, fountain),
  "riviera-lamp": model(60, 420, lamp),
  "riviera-kiosk": model(70, 400, kiosk),
  "riviera-scooters": model(50, 220, scooters),
};
