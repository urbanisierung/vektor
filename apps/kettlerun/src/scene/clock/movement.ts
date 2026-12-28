/** Things that belong to a clock in a tower: its movement in a green frame, bells, lamps, a clockmaker's bench. */
import type { V3 } from "@vektor/shell";
import type { Level } from "../../core/level";
import { turned } from "../../look/forms";
import { type Kit, Model } from "../../look/kit";
import type { Train } from "./gears";
import { BACK, chain, floorAt, hoop, knob, type P2, type Palette, slab, TAU } from "./plan";

/** x, height of the mouth over the way, z, radius. */
const BELLS = [
  [13.6, 5, -6.8, 1.9],
  [41.6, 8.4, -7.4, 1.4],
  [84.4, 6.4, -7.6, 1.8],
  [89.6, 7, -8, 1.25],
  [118, 9.4, -7.4, 1.6],
  [161.4, 6.6, -9.4, 1.5],
  [201.6, 5.6, -7.6, 1.9],
  [235, 5.4, -7.4, 1.5],
] as const;
/** Lamps on chains: x, height over the way, z. */
export const LAMPS = [
  [-5, 4.4, -3.4],
  [39.4, 7.4, -3.4],
  [56.6, 4.6, -3.6],
  [78, 5.2, -3.4],
  [91.4, 4.4, -3.6],
  [115, 3.6, -3.4],
  [129.6, 13.6, -3.4],
  [164.2, 3.9, -3.3],
  [196, 4.6, -3.4],
  [204.6, 4.6, -3.6],
  [233, 4.4, -3.4],
  [256, 4.6, -3.4],
] as const;

function bell(p: Palette, r: number): Model {
  const model = new Model();
  // It hangs from its pivots, in the middle of the stock.
  const o = -1.72 * r;
  const outer: P2[] = [
    [0, 1],
    [0.04, 1.03],
    [0.12, 0.98],
    [0.2, 0.9],
    [0.36, 0.78],
    [0.6, 0.66],
    [0.9, 0.58],
    [1.15, 0.54],
    [1.28, 0.48],
    [1.37, 0.34],
    [1.4, 0.16],
    [1.41, 0],
  ];
  turned(
    model.round(p.bronze),
    [0, o, 0],
    outer.map(([y, q]) => [y * r, q * r]),
    40,
  );
  turned(
    model.round(p.bronze),
    [0, o, 0],
    [
      [1.2 * r, 0],
      [1.1 * r, 0.42 * r],
      [0.5 * r, 0.56 * r],
      [0.1 * r, 0.86 * r],
      [0, r],
    ],
    40,
  );
  for (const [y, q] of [
    [0.27, 0.86],
    [0.33, 0.82],
    [1.02, 0.575],
    [1.1, 0.565],
  ] as const)
    turned(
      model.round(p.gold),
      [0, o, 0],
      [
        [(y - 0.018) * r, (q - 0.02) * r],
        [y * r, (q + 0.012) * r],
        [(y + 0.018) * r, (q - 0.02) * r],
      ],
      40,
    );
  // Clapper, crown, the stock of oak it hangs from, and the wheel with its rope.
  model.round(p.iron).pipe(
    [
      [0, o + 1.1 * r, 0],
      [0, o + 0.1 * r, 0],
    ],
    0.05 * r,
    8,
  );
  turned(
    model.round(p.iron),
    [0, o, 0],
    [
      [-0.16 * r, 0],
      [-0.1 * r, 0.1 * r],
      [0.05 * r, 0.14 * r],
      [0.2 * r, 0.05 * r],
    ],
    14,
  );
  slab(model, p.oak, [-1.35 * r, 1.35 * r], [-0.22 * r, 0.23 * r], [-0.24 * r, 0.24 * r], 0.06);
  for (const x of [-0.3, 0, 0.3])
    slab(
      model,
      p.iron,
      [(x - 0.05) * r, (x + 0.05) * r],
      [-0.36 * r, 0.28 * r],
      [-0.28 * r, 0.28 * r],
      0.01,
    );
  return model;
}

function lamp(p: Palette, kit: Kit): Model {
  const model = new Model();
  const glass = kit.stuff.plain({ baseColor: [1, 0.8, 0.5], roughness: 0.08, opacity: 0.22 });
  turned(
    model.round(p.brass),
    [0, 0, 0],
    [
      [-0.46, 0],
      [-0.44, 0.2],
      [-0.3, 0.4],
      [-0.16, 0.42],
      [-0.05, 0.26],
      [0, 0.18],
      [0.06, 0.2],
      [0.07, 0],
    ],
    24,
  );
  turned(
    model.round(glass),
    [0, 0, 0],
    [
      [0.06, 0.16],
      [0.24, 0.27],
      [0.42, 0.25],
      [0.66, 0.13],
      [0.9, 0.11],
    ],
    20,
  );
  turned(
    model.round(p.old),
    [0, 0, 0],
    [
      [0.98, 0.52],
      [1.02, 0.54],
      [1.2, 0.3],
      [1.3, 0.12],
      [1.42, 0.08],
      [1.5, 0],
    ],
    24,
  );
  for (const s of [-1, 1])
    model.round(p.old).pipe(
      [
        [s * 0.4, -0.2, 0],
        [s * 0.56, 0.3, 0],
        [s * 0.5, 1, 0],
      ],
      0.03,
      6,
    );
  return model;
}

/** Its frame: four posts and bars of painted iron with lines of gold, on two baulks. */
function frame(
  model: Model,
  p: Palette,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
): void {
  slab(
    model,
    p.dark,
    [x - w / 2 - 0.7, x + w / 2 + 0.7],
    [y - 0.9, y - 0.1],
    [z - 1.5, BACK + 0.02],
    0.06,
  );
  slab(
    model,
    p.stone,
    [x - w / 2 - 0.5, x + w / 2 + 0.5],
    [y - 0.1, y + 0.34],
    [z - 1.3, z + 1.3],
    0.08,
  );
  for (const d of [-1, 1]) {
    const zz = z + d * 0.95;
    for (const s of [-1, 1]) {
      const a = x + (s * w) / 2;
      turned(
        model.round(p.green),
        [a, y + 0.34, zz],
        [
          [0, 0.3],
          [0.16, 0.3],
          [0.24, 0.18],
          [h * 0.5, 0.15],
          [h - 0.2, 0.17],
          [h - 0.1, 0.26],
          [h, 0.26],
          [h + 0.02, 0.1],
        ],
        16,
      );
      turned(
        model.round(p.gold),
        [a, y + 0.34 + h, zz],
        [
          [0, 0.08],
          [0.1, 0.17],
          [0.24, 0.19],
          [0.36, 0.12],
          [0.5, 0.03],
          [0.62, 0],
        ],
        14,
      );
      for (const q of [0.3, h * 0.5, h - 0.24])
        turned(
          model.round(p.gold),
          [a, y + 0.34 + q, zz],
          [
            [-0.05, 0.16],
            [0, 0.21],
            [0.05, 0.16],
          ],
          16,
        );
    }
    for (const q of [0.5, h * 0.52, h - 0.45]) {
      slab(
        model,
        p.green,
        [x - w / 2, x + w / 2],
        [y + 0.34 + q - 0.13, y + 0.34 + q + 0.13],
        [zz - 0.08, zz + 0.08],
        0.025,
      );
      if (d > 0)
        slab(
          model,
          p.gold,
          [x - w / 2 + 0.3, x + w / 2 - 0.3],
          [y + 0.34 + q - 0.02, y + 0.34 + q + 0.02],
          [zz + 0.08, zz + 0.095],
        );
    }
  }
  for (const s of [-1, 1])
    slab(
      model,
      p.green,
      [x + (s * w) / 2 - 0.08, x + (s * w) / 2 + 0.08],
      [y + h, y + h + 0.2],
      [z - 0.95, z + 0.95],
      0.02,
    );
}

/** A clock for a shelf, not going. */
function mantel(
  model: Model,
  p: Palette,
  kit: Kit,
  [x, y, z]: V3,
  size: number,
  look: number,
): void {
  const s = size;
  const wood = look % 2 ? p.green : p.oak;
  slab(
    model,
    wood,
    [x - 0.62 * s, x + 0.62 * s],
    [y, y + 0.16 * s],
    [z - 0.3 * s, z + 0.34 * s],
    0.03,
  );
  slab(
    model,
    wood,
    [x - 0.5 * s, x + 0.5 * s],
    [y + 0.16 * s, y + 1.15 * s],
    [z - 0.26 * s, z + 0.26 * s],
    0.05,
  );
  model.flat(wood).prism(
    Array.from({ length: 11 }, (_, i): P2 => [
      Math.cos((i / 10) * Math.PI) * 0.5 * s,
      Math.sin((i / 10) * Math.PI) * 0.36 * s,
    ]),
    [x, y + 1.15 * s, z],
    [1, 0, 0],
    [0, 1, 0],
    0.26 * s,
  );
  const c: P2 = [x, y + 0.98 * s];
  const white = kit.stuff.of("enamel", 0xf2e6cc, { clearcoat: 0.4 });
  knob(
    model,
    white,
    c,
    [
      [z + 0.26 * s, 0.36 * s],
      [z + 0.28 * s, 0.35 * s],
      [z + 0.29 * s, 0],
    ],
    24,
  );
  hoop(model, p.gold, c, [0.35 * s, 0.41 * s], [z + 0.24 * s, z + 0.33 * s], 24);
  for (const [a, l] of [
    [0.6 + look * 1.9, 0.2],
    [2.6 + look, 0.29],
  ] as const)
    model.flat(p.black).prism(
      [
        [0, -0.018 * s],
        [l * s, 0],
        [0, 0.018 * s],
      ],
      [c[0], c[1], z + 0.3 * s],
      [Math.cos(a), Math.sin(a), 0],
      [-Math.sin(a), Math.cos(a), 0],
      0.006,
    );
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU;
    model
      .flat(p.black)
      .box(
        [c[0] + Math.cos(a) * 0.29 * s, c[1] + Math.sin(a) * 0.29 * s, z + 0.292 * s],
        [0.014 * s, 0.014 * s, 0.004],
      );
  }
}

function bench(model: Model, p: Palette, kit: Kit, x: number, y: number, w: number): void {
  const [z0, z1, top] = [-4.1, -2.5, y + 1.9];
  slab(model, p.top, [x, x + w], [top - 0.22, top], [z0, z1], 0.04);
  slab(model, p.dark, [x + 0.2, x + w - 0.2], [top - 0.7, top - 0.22], [z0 + 0.2, z1 - 0.16], 0.02);
  for (const a of [x + 0.3, x + w - 0.3])
    slab(model, p.oak, [a - 0.18, a + 0.18], [y, top - 0.22], [z0 + 0.15, z1 - 0.1], 0.05);
  for (let i = 0; i < 3; i++) {
    const at = x + (w * (i + 0.5)) / 3;
    slab(
      model,
      p.oak,
      [at - w / 6 + 0.14, at + w / 6 - 0.14],
      [top - 0.62, top - 0.28],
      [z1 - 0.18, z1 - 0.1],
      0.02,
    );
    knob(
      model,
      p.gold,
      [at, top - 0.45],
      [
        [z1 - 0.1, 0.07],
        [z1, 0.09],
        [z1 + 0.03, 0],
      ],
      12,
    );
  }
  // Above it a shelf on the posts of its back.
  for (const a of [x + 0.15, x + w - 0.15])
    slab(model, p.dark, [a - 0.12, a + 0.12], [y, y + 5.2], [z0 - 0.1, z0 + 0.14], 0.03);
  slab(model, p.top, [x - 0.1, x + w + 0.1], [y + 4, y + 4.16], [z0 - 0.1, z0 + 1], 0.03);
  mantel(model, p, kit, [x + 0.9, y + 4.16, z0 + 0.4], 0.95, 0);
  mantel(model, p, kit, [x + 2.35, y + 4.16, z0 + 0.4], 0.8, 1);
  mantel(model, p, kit, [x + w - 0.9, y + 4.16, z0 + 0.4], 1.05, 2);
  mantel(model, p, kit, [x + 1.1, top, z0 + 0.6], 1.15, 3);
  // Bottles of oil, a dome over a movement.
  for (const [q, h] of [
    [2.3, 0.7],
    [2.7, 0.5],
  ] as const)
    turned(
      model.round(kit.stuff.plain({ baseColor: [0.35, 0.13, 0.02], roughness: 0.1, clearcoat: 1 })),
      [x + q, top, z0 + 0.7],
      [
        [0, 0],
        [0.01, 0.17],
        [h * 0.6, 0.17],
        [h * 0.75, 0.07],
        [h, 0.07],
        [h + 0.01, 0],
      ],
      16,
    );
  const at: V3 = [x + w - 1.1, top, z0 + 0.75];
  turned(
    model.round(p.dark),
    at,
    [
      [0, 0.56],
      [0.12, 0.56],
      [0.14, 0],
    ],
    28,
  );
  turned(
    model.round(kit.stuff.plain({ baseColor: [0.9, 0.95, 0.95], roughness: 0.05, opacity: 0.12 })),
    at,
    [
      [0.12, 0.5],
      [0.8, 0.5],
      [1.05, 0.42],
      [1.22, 0.24],
      [1.28, 0],
    ],
    26,
  );
  for (const s of [-1, 1])
    slab(
      model,
      p.gold,
      [at[0] + s * 0.24 - 0.03, at[0] + s * 0.24 + 0.03],
      [top + 0.12, top + 0.85],
      [at[2] - 0.2, at[2] + 0.2],
    );
  hoop(model, p.brass, [at[0], top + 0.55], [0.16, 0.22], [at[2] - 0.03, at[2] + 0.03], 20);
}

/** Returns what moves it. */
export function buildMovements(
  kit: Kit,
  level: Level,
  p: Palette,
  still: Model,
  train: Train,
): (tick: number, time: number, x: number) => void {
  const bells = BELLS.map(([x, h, z, r]) => {
    const y = floorAt(level, x) + h;
    // A pair of beams that holds its pivots.
    for (const s of [-1, 1]) {
      slab(
        still,
        p.dark,
        [x + s * 1.35 * r - 0.24, x + s * 1.35 * r + 0.24],
        [y + 1.3 * r, y + 1.72 * r - 0.12],
        [-13, z + 0.9],
        0.05,
      );
      slab(
        still,
        p.iron,
        [x + s * 1.35 * r - 0.14, x + s * 1.35 * r + 0.14],
        [y + 1.6 * r, y + 1.86 * r],
        [z - 0.2, z + 0.2],
        0.03,
      );
    }
    still.round(p.rope).pipe(
      [
        [x + r * 1.1, y + 1.7 * r, z],
        [x + r * 1.12, y - 3, z],
        [x + r * 1.05, y - 9, z],
      ],
      0.06,
      6,
    );
    return { x, y: y + 1.72 * r, z, r, slot: kit.mover(bell(p, r)) };
  });
  const lampModel = lamp(p, kit);
  const lamps = LAMPS.map(([x, h, z]) => [x, floorAt(level, x) + h, z, 0, 1] as const);
  kit.many(lampModel, lamps, { castsShadow: false });
  const flame = new Model();
  turned(
    flame.round(kit.stuff.glow(15, 7.6, 2.1)),
    [0, 0, 0],
    [
      [0.08, 0.03],
      [0.16, 0.085],
      [0.26, 0.08],
      [0.4, 0.03],
      [0.5, 0],
    ],
    12,
  );
  kit.many(flame, lamps, { castsShadow: false });
  for (const [x, y, z] of lamps) chain(still, p.iron, [x, y + 9, z], 7.5, 0.7);

  // Two movements, each with a pendulum and a fly that spins in fits and starts.
  const going = (
    [
      [160.6, 5.4, 3.7],
      [200.6, 5, 3.5],
    ] as const
  ).map(([x, w, h]) => {
    const y = floorAt(level, x);
    const z = -7;
    frame(still, p, x, y, z, w, h);
    const base = y + 0.34;
    const great = train.add(x - w * 0.24, base + h * 0.47, z, 44, 0.07, 0, 0.004, {
      spokes: 5,
      half: 0.1,
      bent: 0.5,
    });
    const b = train.mesh(great, 0.36, 12, { half: 0.16, rim: p.steel });
    const c = train.on(b, z + 0.4, 34, 0.06, { spokes: 5, half: 0.08, rim: p.old });
    const d = train.mesh(c, -0.7, 10, { half: 0.12, rim: p.steel });
    train.on(d, z + 0.7, 26, 0.06, { spokes: 5, half: 0.07 });
    const e = train.add(x - w * 0.24, base + h * 0.47, z + 0.72, 30, 0.056, 0, 0.004, {
      spokes: 5,
      half: 0.07,
      rim: p.old,
    });
    train.mesh(e, 1.9, 14, { half: 0.09 });
    for (const q of [great, b, d])
      knob(
        still,
        p.steel,
        [q.x, q.y],
        [
          [z - 1, 0.07],
          [z + 1.02, 0.07],
          [z + 1.04, 0],
        ],
        10,
      );
    // The barrel with its cord.
    knob(
      still,
      p.oak,
      [great.x, great.y],
      [
        [z - 0.8, 0],
        [z - 0.8, 0.55],
        [z - 0.2, 0.55],
        [z - 0.18, 0],
      ],
      20,
    );
    for (let k = 0; k < 5; k++)
      hoop(
        still,
        p.rope,
        [great.x, great.y],
        [0.5, 0.63],
        [z - 0.76 + k * 0.11, z - 0.68 + k * 0.11],
        20,
      );
    const bob = new Model();
    slab(bob, p.steel, [-0.035, 0.035], [-3, 0], [-0.03, 0.03]);
    knob(
      bob,
      p.brass,
      [0, -3],
      [
        [-0.1, 0],
        [-0.08, 0.36],
        [0, 0.42],
        [0.08, 0.36],
        [0.12, 0.1],
        [0.12, 0],
      ],
      24,
    );
    const fly = new Model();
    slab(fly, p.gold, [-0.62, 0.62], [-0.02, 0.02], [-0.02, 0.02]);
    for (const s of [-1, 1])
      slab(fly, p.brass, [s * 0.45 - 0.19, s * 0.45 + 0.19], [-0.015, 0.015], [-0.3, 0.3]);
    return {
      x: x + w * 0.36,
      y: base + h * 0.98,
      z: z + 1.25,
      bob: kit.mover(bob),
      fly: kit.mover(fly),
      fx: x + w * 0.12,
      fy: base + h + 0.3,
    };
  });
  bench(still, p, kit, 249, 20, 5.6);
  bench(still, p, kit, -10.4, 0, 5);

  return (_tick, time, kx) => {
    bells.forEach((b, i) => {
      if (Math.abs(b.x - kx) > 24) kit.hide(b.slot);
      else kit.put(b.slot, b.x, b.y, b.z, 0, 0, 0.035 * Math.sin(time * 1.1 + i * 2));
    });
    for (const g of going) {
      if (Math.abs(g.x - kx) > 26) {
        kit.hide(g.bob);
        kit.hide(g.fly);
        continue;
      }
      kit.put(g.bob, g.x, g.y, g.z, 0, 0, 0.16 * Math.sin(time * 2.6));
      kit.put(g.fly, g.fx, g.fy, g.z - 1.2, 0, 0, time * 3.4 + 1.2 * Math.sin(time * 2.6));
    }
  };
}
