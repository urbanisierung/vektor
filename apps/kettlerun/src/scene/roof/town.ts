/** What lies behind and below: roofs row after row into the haze, towers among them, smoke, hills. */
import type { V3 } from "@vektor/shell";
import { turned } from "../../look/forms";
import { type Kit, Model, random } from "../../look/kit";
import { flue } from "./stacks";
import type { Stock } from "./stock";
import { pantiles, ridge } from "./tiles";

const LOW = -34;

/** `x`, `y`, `z` of flues that smoke. */
export type Flue = readonly [number, number, number];

/** A house with its ridge at height 0. Its front looks at the camera; `gable` turns the roof. */
function house(s: Stock, w: number, d: number, fine: boolean, gable: boolean, seed: number): Model {
  const model = new Model();
  const luck = random(seed);
  const pitch = gable ? 1.15 : 0.95;
  const run = gable ? w / 2 : d / 2;
  const eaves = -run * pitch;
  const l = Math.hypot(1, pitch);
  const wall = model.flat(s.plasters[seed % s.plasters.length]!);
  const outline: [number, number][] = [
    [-run + 0.3, LOW],
    [-run + 0.3, eaves + 0.1],
    [0, -0.25],
    [run - 0.3, eaves + 0.1],
    [run - 0.3, LOW],
  ];
  if (gable) wall.prism(outline, [0, 0, 0], [1, 0, 0], [0, 1, 0], d / 2 - 0.3);
  else wall.prism(outline, [0, 0, 0], [0, 0, 1], [0, 1, 0], w / 2 - 0.2);
  const long = run * l;
  const tiles = s.farTiles;
  const slope = (at: V3, across: V3, down: V3, wide: number): void => {
    if (fine)
      pantiles(model, s, { at, across, down, wide, long, seed: seed + wide, coarse: true, tiles });
    else {
      // Only steps: one course after the other.
      const m = model.flat(tiles[seed % 2]!);
      const n: V3 = [
        across[1] * down[2] - across[2] * down[1],
        across[2] * down[0] - across[0] * down[2],
        across[0] * down[1] - across[1] * down[0],
      ];
      const rows = 5;
      for (let i = 0; i < rows; i++) {
        const p = (a: number, b: number, h: number): V3 =>
          [0, 1, 2].map((k) => at[k]! + across[k]! * a + down[k]! * b + n[k]! * h) as unknown as V3;
        const [t0, t1] = [(long * i) / rows, (long * (i + 1)) / rows];
        m.face([p(0, t0, -0.1), p(wide, t0, -0.1), p(wide, t1, 0.14), p(0, t1, 0.14)], n);
        m.face([p(0, t1, 0.14), p(wide, t1, 0.14), p(wide, t1, -0.12), p(0, t1, -0.12)], down);
      }
    }
  };
  if (gable) {
    slope([0, 0, d / 2], [0, 0, -1], [-1 / l, -pitch / l, 0], d);
    slope([0, 0, -d / 2], [0, 0, 1], [1 / l, -pitch / l, 0], d);
    model.flat(s.beam).prism(
      [
        [-run, eaves - 0.5],
        [0, -0.35],
        [run, eaves - 0.5],
        [run, eaves],
        [0, 0.12],
        [-run, eaves],
      ].slice(0, 6) as [number, number][],
      [0, 0, d / 2 - 0.12],
      [1, 0, 0],
      [0, 1, 0],
      0.01,
    );
  } else {
    slope([w / 2, 0, 0], [-1, 0, 0], [0, -pitch / l, 1 / l], w);
    slope([-w / 2, 0, 0], [1, 0, 0], [0, -pitch / l, -1 / l], w);
    if (fine) ridge(model, s, -w / 2, w / 2, 0.35, 0, seed, true);
  }
  // Windows: a few of them lit.
  const front = (gable ? d / 2 : run) - 0.3;
  const pane = (x: number, y: number, z: number): void => {
    const [a, b] = [0.75, 1.15];
    const lit = luck();
    if (fine) model.flat(s.sandstone).box([x, y, z], [a + 0.2, b + 0.2, 0.08]);
    model
      .flat(lit < 0.34 ? s.pane : lit < 0.5 ? s.dim : s.iron)
      .box([x, y, z + 0.06], [a, b, 0.06]);
    if (fine) {
      model.flat(s.boards).box([x, y, z + 0.12], [0.06, b, 0.03]);
      model.flat(s.boards).box([x, y + 0.2, z + 0.12], [a, 0.06, 0.03]);
    }
  };
  if (gable) pane(0, eaves * 0.62, front);
  const across = Math.max(2, Math.floor(w / 3.8));
  for (let j = 0; j < (fine ? 4 : 3); j++)
    for (let i = 0; i < across; i++)
      pane(((i + 0.5) / across - 0.5) * (w - 1.6), eaves - 2.4 - j * 5, front);
  if (!gable && w > 10) {
    // A dormer in the roof.
    const x = (luck() - 0.5) * (w - 7);
    const y = eaves * 0.55;
    const z = run * 0.62;
    model.flat(s.plasters[(seed + 1) % s.plasters.length]!).prism(
      [
        [-1.3, -2],
        [1.3, -2],
        [1.3, 1],
        [0, 2],
        [-1.3, 1],
      ],
      [x, y, z - 1],
      [1, 0, 0],
      [0, 1, 0],
      1.3,
    );
    pane(x, y - 0.1, z + 0.3);
    for (const k of [-1, 1])
      model.flat(tiles[0]!).face(
        [
          [x, y + 2.25, z + 0.6],
          [x + k * 1.7, y + 0.85, z + 0.6],
          [x + k * 1.7, y + 0.85, z - 2.4],
          [x, y + 2.25, z - 2.4],
        ],
        [k, 1, 0],
      );
  }
  const cx = gable ? run * 0.45 : w * (0.18 + luck() * 0.2);
  model.flat(s.brick).box([cx, 0.2, -0.8], [0.9, 2.2, 0.7]);
  model.flat(s.sandstone).box([cx, 2.45, -0.8], [1.05, 0.14, 0.85]);
  if (fine) for (const k of [-0.45, 0.45]) flue(model, s, cx + k, 2.55, -0.8, 0.3, 1.1, 8);
  return model;
}

/** Stone, slate or copper, a ball and a cross: `y` 0 is the foot of the roof. */
function steeple(s: Stock, onion: boolean): Model {
  const m = new Model();
  const r = 4.4;
  const stone = m.flat(onion ? s.plasters[2]! : s.sandstone);
  stone.box([0, -25, 0], [r, 25, r]);
  for (const y of [-0.3, -9, -18]) m.flat(s.pale).box([0, y, 0], [r + 0.5, 0.35, r + 0.5], 0.1);
  for (const k of [-1, 1])
    for (const j of [-1, 1]) stone.box([k * r, -26, j * r], [0.6, 25.5, 0.6], 0.1);
  // Openings of the bells, and a clock under them.
  for (const x of [-1.6, 1.6]) {
    m.flat(s.iron).box([x, -4.8, r + 0.02], [0.8, 2.2, 0.06]);
    m.flat(s.pale).box([x, -7.3, r + 0.1], [1.1, 0.2, 0.3]);
  }
  m.round(s.pale).lathe([[0, 0.01]], 6, [0, 0, 0], "y");
  if (onion) {
    turned(
      m.round(s.copper),
      [0, 0, 0],
      [
        [0, 5],
        [0.8, 4.5],
        [1.6, 4.1],
        [2.6, 4.6],
        [4.2, 5.1],
        [6, 4.7],
        [8, 3],
        [9.6, 1.4],
        [11, 1],
        [11.2, 1.3],
        [13.6, 1.2],
        [13.8, 1.5],
        [15, 1.3],
        [16.6, 0.4],
        [19, 0.1],
      ],
      20,
    );
  } else {
    const slate = m.flat(s.iron);
    const tip: V3 = [0, 27, 0];
    for (let i = 0; i < 8; i++) {
      const [a, b] = [((i - 0.5) / 8) * Math.PI * 2, ((i + 0.5) / 8) * Math.PI * 2];
      const p = (q: number): V3 => [Math.sin(q) * r * 1.12, 0.2, Math.cos(q) * r * 1.12];
      slate.face([p(a), p(b), tip], [Math.sin((a + b) / 2), 0.3, Math.cos((a + b) / 2)]);
    }
    for (const k of [-1, 1])
      for (const j of [-1, 1])
        turned(
          m.round(s.sandstone),
          [k * r, 0, j * r],
          [
            [0, 0.7],
            [1.4, 0.55],
            [1.5, 0.75],
            [5, 0.02],
          ],
          6,
        );
  }
  const top = onion ? 18.5 : 26.6;
  m.round(s.boards).pipe(
    [
      [0, top, 0],
      [0, top + 3.4, 0],
    ],
    0.1,
    6,
  );
  m.round(s.boards).pipe(
    [
      [-0.8, top + 2.3, 0],
      [0.8, top + 2.3, 0],
    ],
    0.1,
    6,
  );
  return m;
}

type Spot = [number, number, number, number, number];

/** `ground(x)`: how high the way is there; the town stays well below it. */
export function town(kit: Kit, s: Stock, ground: (x: number) => number, lean: boolean): Flue[] {
  const flues: Flue[] = [];
  const luck = random(2024);
  const near = [
    house(s, 15, 11, true, false, 3),
    house(s, 11, 13, true, true, 7),
    house(s, 13, 10, true, false, 11),
    house(s, 9.5, 12, true, true, 5),
  ];
  const far = [
    house(s, 15, 11, false, false, 4),
    house(s, 11, 13, false, true, 8),
    house(s, 13, 10, false, false, 12),
    house(s, 9, 12, false, true, 6),
  ];
  const WIDE = [15, 11, 13, 9.5];
  const rows: readonly (readonly [number, number, number, number, boolean])[] = [
    // z, how far below the way, how much that differs, size, fine
    [-12, 5.2, 1.6, 1, true],
    [-25, 5.4, 2.4, 1, true],
    [-40, 5.2, 3, 1, false],
    [-57, 4.6, 4, 1.05, false],
    [-78, 4, 5, 1.1, false],
    [-104, 3, 6, 1.2, false],
    [-138, 1.5, 7, 1.3, false],
    [-184, -0.5, 8, 1.5, false],
    [-245, -3, 9, 1.8, false],
  ];
  const nearSpots: Spot[][] = near.map(() => []);
  const farSpots: Spot[][] = far.map(() => []);
  rows.forEach(([z, below, differs, size, fine], j) => {
    if (lean && (j === 5 || j === 7)) return;
    const reach = 34 - z * 0.62;
    // Far rows look at the way as a whole, or they would go up and down with every step.
    const smooth = 14 - z * 0.7;
    const height = (x: number): number => {
      let sum = 0;
      for (let k = -3; k <= 3; k++) sum += ground(x + (k / 3) * smooth);
      return sum / 7;
    };
    for (let x = -reach + luck() * 6; x < 252 + reach;) {
      const kind = Math.floor(luck() * 4);
      const w = WIDE[kind]! * size;
      x += w / 2;
      const y = height(x) - below - luck() * differs;
      const deep = z + (luck() - 0.5) * 3;
      const yaw = (luck() - 0.5) * 0.24;
      (fine ? nearSpots : farSpots)[kind]!.push([x, y, deep, yaw, size]);
      if (z > -60 && luck() < 0.4) flues.push([x + w * 0.25, y + 3.8, deep - 0.8]);
      x += w / 2 + (luck() < 0.14 ? 4 : 0.2) * size;
    }
  });
  near.forEach((m, i) => kit.many(m, nearSpots[i]!, { castsShadow: false }));
  far.forEach((m, i) => kit.many(m, farSpots[i]!, { castsShadow: false }));
  kit.many(
    steeple(s, false),
    [
      [36, 13, -66, 0.3, 1],
      [168, 15, -92, -0.2, 1.15],
      [262, 17, -130, 0.4, 1.3],
    ],
    { castsShadow: false },
  );
  kit.many(
    steeple(s, true),
    [
      [84, 9, -120, 0.2, 1.4],
      [138, 13, -62, 0.35, 0.95],
      [214, 12, -74, 0.1, 1.05],
      [226, 11, -80, 0.1, 0.9],
    ],
    { castsShadow: false },
  );
  hills(kit);
  return flues;
}

/** Two long hills at the end of the haze, and the ground under the town. */
function hills(kit: Kit): void {
  const wood = new Model();
  const green = kit.stuff.of("turf", 0x4c5c3c, { tiling: 0.02 });
  for (const [z, high, seed] of [
    [-420, 34, 1],
    [-640, 74, 5],
  ] as const) {
    const rows: V3[][] = [];
    for (let j = 0; j <= 6; j++)
      rows.push(
        Array.from({ length: 71 }, (_, i): V3 => {
          const x = -720 + i * 24;
          const crest =
            high *
            (0.62 +
              0.26 * Math.sin(x * 0.0081 + seed) +
              0.14 * Math.sin(x * 0.021 + seed * 2.7) +
              0.03 * Math.sin(x * 0.11));
          const t = j / 6;
          return [x, -40 + (crest + 40) * Math.sin((t * Math.PI) / 2), z - t * 120];
        }),
      );
    wood.round(green).grid(rows);
  }
  wood.flat(green).face(
    [
      [-700, LOW, -5],
      [960, LOW, -5],
      [960, LOW, -700],
      [-700, LOW, -700],
    ],
    [0, 1, 0],
  );
  kit.place(wood, false);
}
