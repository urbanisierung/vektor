/** What is kept in the cellar: jars, bottles, casks, sacks, apples, and what hangs from the vault. */
import type { V3 } from "@vektor/shell";
import type { Level } from "../../core/level";
import { ball, turned } from "../../look/forms";
import { type Kit, Model, random } from "../../look/kit";
import { barrel, crate } from "./pieces";
import { lump } from "./ground";
import { BACK, BAY, BAYS, NICHE, type Palette, WALL } from "./plan";
import { slab } from "./walls";

type Spot = readonly [number, number, number, number, number];
type P2 = readonly [number, number];

/** Where candles stand between the jars: `light.ts` hangs a light over each. */
export const CANDLES: readonly V3[] = BAYS.filter((b) => b.store === "jars").map(
  ({ x, y }, i): V3 => [x + (i % 2 ? 0.7 : -0.9), y + 1.78, -10.75],
);

function jar(p: Palette, kind: number, lit: boolean, cloth: boolean): Model {
  const model = new Model();
  const { still, lit: bright, core } = p.fruit[kind]!;
  const r = random(kind * 7 + 3);
  turned(
    model.round(lit ? core : still),
    [0, 0, 0],
    [
      [0.03, 0],
      [0.03, 0.32],
      [0.1, 0.36],
      [0.86, 0.36],
      [0.92, 0.3],
      [0.92, 0],
    ],
    14,
  );
  // Fruit against the glass, on the side one sees.
  for (let j = 0; j < 3; j++)
    for (let k = 0; k < 6; k++) {
      const a = -1.35 + (k + (j % 2) * 0.5) * 0.5;
      const s = 0.13 + 0.03 * r();
      ball(
        model.round(lit ? bright : still),
        [Math.sin(a) * 0.29, 0.2 + j * 0.27 + 0.05 * r(), Math.cos(a) * 0.29],
        [s, s * 0.95, s],
        7,
      );
    }
  turned(
    model.round(p.glass),
    [0, 0, 0],
    [
      [0, 0.36],
      [0.05, 0.42],
      [0.9, 0.42],
      [1.02, 0.33],
      [1.08, 0.33],
    ],
    18,
  );
  if (cloth) {
    const rows: V3[][] = [];
    for (const [y, q, wave] of [
      [0.94, 0.47, 0.05],
      [1.05, 0.38, 0.02],
      [1.16, 0.36, 0],
      [1.2, 0.3, 0],
      [1.21, 0, 0],
    ] as const)
      rows.push(
        Array.from({ length: 26 }, (_, k): V3 => {
          const a = (k / 26) * Math.PI * 2;
          const w = q + wave * Math.sin(k * 2.9);
          return [Math.sin(a) * w, y + wave * 0.6 * Math.sin(k * 1.7), Math.cos(a) * w];
        }),
      );
    model.round(p.linen).grid(rows, true);
  } else
    turned(
      model.round(p.brass),
      [0, 0, 0],
      [
        [1.02, 0.345],
        [1.02, 0.37],
        [1.18, 0.37],
        [1.2, 0.34],
        [1.19, 0],
      ],
      18,
    );
  return model;
}

/** Glass of wine, lying: its foot looks out of the rack (+z). */
function bottle(p: Palette): Model {
  const model = new Model();
  const n = 14;
  const rows = (
    [
      [0.36, 0, 0],
      [0.36, 0.03, 0],
      [0.0, 0.1, 0],
      [0.0, 0.27, 0],
      [-0.04, 0.32, 0],
      [-1.3, 0.32, 0],
      [-1.6, 0.12, 0],
      [-2, 0.11, 0],
    ] as const
  ).map(([z, r]) =>
    Array.from({ length: n }, (_, k): V3 => {
      const a = (k / n) * Math.PI * 2;
      return [Math.sin(a) * r, Math.cos(a) * r, z < 0.1 ? z : -0.18];
    }),
  );
  model.round(p.bottle).grid(rows, true);
  return model;
}

function candle(p: Palette, h: number): Model {
  const model = new Model();
  turned(
    model.round(p.brass),
    [0, 0, 0],
    [
      [0, 0],
      [0, 0.38],
      [0.09, 0.42],
      [0.1, 0.38],
      [0.04, 0.3],
      [0.04, 0],
    ],
    20,
  );
  turned(
    model.round(p.wax),
    [0, 0.03, 0],
    [
      [0, 0.2],
      [0.06, 0.17],
      [h * 0.6, 0.155],
      [h, 0.15],
      [h - 0.03, 0.11],
      [h - 0.05, 0],
    ],
    14,
  );
  ball(model.round(p.flame), [0, h + 0.22, 0], [0.06, 0.2, 0.06], 10, 1, ([x, y, z]) => {
    const k = y > 0 ? 1 - y * 3.4 : 1;
    return [x * k, y, z * k];
  });
  return model;
}

function sack(p: Palette, open: boolean): Model {
  const model = new Model();
  const [n, r] = [30, 1.05];
  const rows: V3[][] = [];
  const line: readonly P2[] = open
    ? [
        [0, 0.86],
        [0.12, 1.02],
        [0.8, 1.08],
        [1.6, 0.98],
        [2, 0.9],
        [2.14, 0.99],
        [2.05, 1.08],
        [1.86, 1.06],
      ]
    : [
        [0, 0.86],
        [0.12, 1.02],
        [0.9, 1.1],
        [1.7, 0.94],
        [2.2, 0.55],
        [2.42, 0.2],
        [2.6, 0.24],
        [2.86, 0.42],
        [2.8, 0.3],
      ];
  for (const [y, q] of line)
    rows.push(
      Array.from({ length: n }, (_, k): V3 => {
        const a = (k / n) * Math.PI * 2;
        const fold = 1 + 0.035 * Math.sin(k * 2.1 + y * 2) + 0.05 * Math.sin(k * 0.8 + y);
        return [
          Math.sin(a) * q * r * fold,
          y + 0.04 * Math.sin(k * 1.3),
          Math.cos(a) * q * r * 0.85 * fold,
        ];
      }),
    );
  model.round(p.sack).grid(rows, true);
  if (open) {
    const s = random(77);
    turned(
      model.round(p.black),
      [0, 1.8, 0],
      [
        [0, 0.85],
        [0.02, 0],
      ],
      16,
    );
    for (let i = 0; i < 16; i++) {
      const [a, d] = [s() * 6.3, 0.72 * Math.sqrt(s())];
      ball(
        model.round(p.potato),
        [Math.sin(a) * d, 2 + 0.22 * (1 - d) + 0.08 * s(), Math.cos(a) * d * 0.85],
        [0.24 + 0.08 * s(), 0.2, 0.22],
        9,
      );
    }
  } else
    model.round(p.rope).pipe(
      Array.from({ length: 15 }, (_, k): V3 => [
        Math.sin(k / 2.2) * 0.27,
        2.4 + 0.004 * k,
        Math.cos(k / 2.2) * 0.24,
      ]),
      0.045,
      6,
    );
  return model;
}

/** Bulbs plaited along a rope; its upper end at height 0. */
function garlic(p: Palette, n: number, above: number): Model {
  const model = new Model();
  const r = random(n);
  model.round(p.rope).pipe(
    [
      [0, above, 0],
      [0, 0, 0],
      [0.03, -n * 0.16, 0],
    ],
    0.05,
    6,
  );
  for (let i = 0; i < n; i++) {
    const a = i * 2.3;
    const at: V3 = [Math.sin(a) * 0.2, -0.2 - i * 0.17, Math.cos(a) * 0.2];
    const s = 0.21 + 0.05 * r();
    ball(model.round(p.garlic), at, [s, s * 0.9, s], 12, 1, ([x, y, z]) => {
      const lobe = 1 + 0.07 * Math.cos(6 * Math.atan2(x, z));
      const up = Math.max(0, y / s);
      return [x * lobe * (1 - 0.35 * up), y + 0.16 * up ** 5, z * lobe * (1 - 0.35 * up)];
    });
    model.round(p.sack).pipe(
      [
        [at[0], at[1] + s, at[2]],
        [0, at[1] + s + 0.2, 0],
      ],
      0.035,
      5,
    );
  }
  return model;
}

/** Threads in a corner: it opens to +x and down, 1 long. */
function web(p: Palette): Model {
  const model = new Model();
  const m = model.round(p.web);
  const spokes = 7;
  const at = (i: number, d: number): V3 => {
    const a = (i / (spokes - 1)) * (Math.PI / 2);
    const k = d * (0.86 + 0.14 * Math.cos(i * 2.7));
    return [Math.cos(a) * k, -Math.sin(a) * k - 0.03 * d, 0.12 * Math.sin(a * 2) * d];
  };
  for (let i = 0; i < spokes; i++) m.pipe([at(i, 0.02), at(i, 1)], 0.0045, 3);
  for (let j = 1; j < 8; j++)
    for (let i = 0; i < spokes - 1; i++) {
      const [a, b] = [at(i, j / 8.4), at(i + 1, j / 8.4 + 0.012 * Math.sin(i * 9 + j))];
      m.pipe([a, [(a[0] + b[0]) * 0.47, (a[1] + b[1]) * 0.47, (a[2] + b[2]) / 2], b], 0.0035, 3);
    }
  return model;
}

export function buildProps(kit: Kit, level: Level, p: Palette): void {
  const r = random(301);
  const still = new Model();
  const jars = new Map<string, Spot[]>();
  const spots: Record<"bottle" | "closed" | "open" | "crate" | "apples" | "cask", Spot[]> = {
    bottle: [],
    closed: [],
    open: [],
    crate: [],
    apples: [],
    cask: [],
  };
  const one = (list: Spot[], x: number, y: number, z: number, yaw = 0, size = 1) =>
    list.push([x, y, z, yaw, size]);

  const jarRow = (x0: number, x1: number, y: number, z: number, near: V3 | undefined): void => {
    for (let x = x0; x < x1;) {
      const size = 0.92 + 0.42 * r();
      x += 0.46 * size;
      // Close to the candle the light comes through them.
      const away = near ? Math.hypot(x - near[0], y - near[1]) : 9;
      if (Math.abs(x - (near?.[0] ?? 99)) > 0.35 || Math.abs(y - near![1]) > 0.5) {
        const key = `${Math.floor(r() * 5)},${away < 2.5 ? 1 : 0},${r() < 0.4 ? 1 : 0}`;
        if (!jars.has(key)) jars.set(key, []);
        one(jars.get(key)!, x, y, z + 0.16 * (r() - 0.5), 0.6 * (r() - 0.5), size);
      }
      x += 0.46 * size + 0.05 + 0.12 * r();
    }
  };

  let lamp = 0;
  for (const { x, y, store, window } of BAYS) {
    const [l, h] = [x - NICHE.half, x + NICHE.half];
    if (store === "jars") {
      const near = CANDLES[lamp++]!;
      const boards = window ? [1.7, 3.35] : [1.7, 3.4, 4.95];
      jarRow(l + 0.3, h - 0.3, y, -9.5, near);
      boards.forEach((b, i) => {
        const inset = i === 2 ? 0.9 : 0;
        slab(still, p.wood, [l + inset, h - inset], [y + b - 0.16, y + b], [BACK, -9], 0.03);
        for (const q of [l + 1.2, x, h - 1.2])
          still.flat(p.iron).prism(
            [
              [BACK, y + b - 0.16],
              [BACK, y + b - 0.8],
              [BACK + 0.1, y + b - 0.8],
              [-9.4, y + b - 0.24],
              [-9.4, y + b - 0.16],
            ],
            [q, 0, 0],
            [0, 0, 1],
            [0, 1, 0],
            0.05,
          );
        if (i < 2 || !window) jarRow(l + inset + 0.3, h - inset - 0.3, y + b, -9.55, near);
      });
    } else if (store === "wine") {
      // Boards that cross, a bottle in every other gap.
      const [cols, rows, step] = [9, 4, 0.92];
      const x0 = x - (cols * step) / 2;
      for (let i = 0; i <= cols; i++)
        slab(
          still,
          p.dark,
          [x0 + i * step - 0.05, x0 + i * step + 0.05],
          [y, y + rows * step],
          [-10.8, -8.7],
        );
      for (let j = 0; j <= rows; j++)
        slab(
          still,
          p.wood,
          [x0 - 0.05, x0 + cols * step + 0.05],
          [y + j * step - 0.05, y + j * step + 0.05],
          [-10.8, -8.62],
          0.02,
        );
      for (let j = 0; j < rows; j++)
        for (let i = 0; i < cols; i++)
          if (r() < 0.84)
            one(
              spots.bottle,
              x0 + (i + 0.5) * step,
              y + j * step + 0.38,
              -8.75 - 0.2 * r(),
              0.06 * (r() - 0.5),
              1,
            );
    } else if (store === "casks") {
      for (const [dx, dy] of [
        [-2.1, 1.35],
        [2.1, 1.35],
        ...(window ? [] : [[0, 3.6] as const]),
      ] as const)
        one(spots.cask, x + dx, y + dy, -9.9, 0.04 * dx, 1);
      for (const z of [-10.7, -9.1])
        slab(still, p.dark, [l + 0.2, h - 0.2], [y, y + 0.35], [z - 0.2, z + 0.2], 0.04);
    } else if (store === "sacks") {
      one(spots.closed, x - 2.7, y, -9.8, 0.4, 1.15);
      one(spots.open, x - 0.4, y, -9.3, 1.1, 1);
      one(spots.closed, x + 1.7, y, -10.1, 2.2, 1.3);
      one(spots.open, x + 3.1, y, -9.2, 0.2, 0.85);
    } else if (store === "crates") {
      one(spots.apples, x - 2.4, y, -9.8, 0.08);
      one(spots.crate, x + 0.5, y, -9.9, -0.1);
      one(spots.apples, x + 3, y, -9.7, 0.15);
      if (!window) one(spots.apples, x + 0.6, y + 2.2, -9.9, 0.1);
    } else
      for (let i = 0; i < 230; i++) {
        const [u, v] = [r(), r()];
        const px = l + 0.2 + u * (h - l - 0.4);
        const pz = BACK + 0.2 + v * 3.2;
        const top = 2.3 * Math.max(0, 1 - ((px - x) / 4.4) ** 2) * (1 - 0.75 * v);
        lump(still, p, [px, y + top * (0.75 + 0.3 * r()), pz], 0.25 + 0.4 * r(), r);
      }
  }
  for (const [key, list] of jars) {
    const [kind, lit, cloth] = key.split(",").map(Number) as [number, number, number];
    kit.many(jar(p, kind, lit > 0, cloth > 0), list);
  }
  kit.many(bottle(p), spots.bottle);
  kit.many(sack(p, false), spots.closed);
  kit.many(sack(p, true), spots.open);
  const box = new Model();
  crate(box, p, 2.3, 2.2);
  kit.many(box, spots.crate);
  const apples = new Model();
  crate(apples, p, 2.3, 2, true);
  for (let i = 0; i < 26; i++)
    ball(
      apples.round(p.apple),
      [
        -0.82 + 0.33 * (i % 6) + 0.1 * r(),
        1.72 + 0.16 * r(),
        -0.8 + 0.4 * Math.floor(i / 6) + 0.1 * r(),
      ],
      [0.25, 0.23, 0.25],
      10,
    );
  kit.many(apples, spots.apples);

  // Casks lie with their heads to the way: turned here, for `many` only turns about the upright.
  const [up, cask] = [new Model(), new Model()];
  barrel(up, p, 1.32, 2.7, -1.35, 0.16);
  for (const [material, { flat, round }] of up.parts)
    for (const [from, to] of [
      [flat, cask.flat(material)],
      [round, cask.round(material)],
    ] as const) {
      const c = from.corners;
      for (let i = 0; i < c.length; i += 9) {
        const at = (k: number): V3 => [c[i + k]!, -c[i + k + 2]!, c[i + k + 1]!];
        to.tri(at(0), at(3), at(6));
      }
    }
  cask.round(p.brass).pipe(
    [
      [0, -0.75, 1.3],
      [0, -0.75, 1.75],
      [0, -0.95, 1.8],
    ],
    0.08,
    8,
  );
  slab(cask, p.brass, [-0.2, 0.2], [-0.62, -0.55], [1.5, 1.6]);
  kit.many(cask, spots.cask);

  // Candles between the jars, on the piers and where one comes back.
  const [low, bracket] = [candle(p, 0.75), candle(p, 0.8)];
  slab(bracket, p.iron, [-0.3, 0.3], [-0.08, 0], [-0.75, 0.35], 0.02);
  bracket.round(p.iron).pipe(
    [
      [0, -0.9, -0.72],
      [0, -0.75, -0.3],
      [0, -0.05, 0.1],
    ],
    0.05,
    7,
  );
  kit.many(
    low,
    CANDLES.map(([x, y, z]): Spot => [x, y - 0.08, z, 0, 1]),
    { castsShadow: false },
  );
  kit.many(
    bracket,
    SCONCES.map(([x, y, z]): Spot => [x, y, z, 0, 1]),
    { castsShadow: false },
  );

  // From the vault, behind the way, out of the picture above.
  const hang = (model: Model, list: readonly P2[], y: number, z: number): void =>
    kit.many(
      model,
      list.map(([x, dy], i): Spot => [x, floorAt(x) + y + dy, z, i * 1.3, 1]),
    );
  hang(
    garlic(p, 9, 12),
    [
      [12.4, 0],
      [57.6, 1],
      [100, 0],
      [184, 0.4],
      [232, -1.6],
    ],
    7.6,
    -5.2,
  );
  hang(
    garlic(p, 6, 12),
    [
      [13.5, 0.3],
      [69, 0.2],
      [156.5, 0],
      [217.4, 0],
      [233.2, -1.4],
    ],
    7.9,
    -5.6,
  );
  // Coils and loops of rope on the piers.
  const coil = new Model();
  coil.round(p.rope).pipe(
    Array.from({ length: 64 }, (_, k): V3 => {
      const a = (k / 63) * Math.PI * 8;
      const q = 0.62 + 0.05 * Math.sin(k * 0.9);
      return [
        Math.sin(a) * q * 0.62,
        -0.75 + Math.cos(a) * q * 1.15,
        0.1 + 0.07 * Math.sin(k * 0.37),
      ];
    }),
    0.055,
    6,
  );
  slab(coil, p.iron, [-0.05, 0.05], [-0.1, -0.02], [-0.1, 0.3]);
  kit.many(
    coil,
    [2, 6, 10, 15, 19].map((i): Spot => [i * BAY - BAY, pierTop(i) - 0.5, WALL + 0.72, 0, 1]),
  );

  const corners: Spot[] = [];
  BAYS.forEach(({ x, y }, i) => {
    if (i % 2) corners.push([x - NICHE.half + 0.25, y + NICHE.spring + 0.7, WALL - 0.1, 0, 1.9]);
    else
      corners.push([(i + 1) * BAY - BAY - 1.05, pierTop(i + 1) - 0.2, WALL + 0.75, Math.PI, 1.5]);
  });
  for (const l of level.ledges)
    if (l.stuff === "shelf") corners.push([l.x + 0.5, l.y - 0.3, -1.45, 0, 1.05]);
  kit.many(web(p), corners, { castsShadow: false });
  kit.place(still);
}

const pierTop = (i: number): number =>
  Math.max(BAYS[i - 1]?.y ?? 0, BAYS[i]?.y ?? 0) + NICHE.spring;
const floorAt = (x: number): number =>
  BAYS[Math.max(0, Math.min(22, Math.floor((x + 12) / BAY)))]!.y;

/** Candles on the piers. */
export const SCONCES: readonly V3[] = [1, 4, 7, 9, 11, 13, 16, 18, 21].map((i): V3 => [
  i * BAY - BAY,
  pierTop(i) - 1.7,
  WALL + 1.45,
]);
