/**
 * What the circuit among the oil palms has that no other has: pleated roofs of woven bands on hands of bamboo, a round tower like a basket, travellers'
 * palms and hibiscus at the paddock, airliners. All of our own design.
 */
import type { Shape, V3 } from "@vektor/shell/shape";
import { CAST, DARK, glass, type Kit, line, type Model, paint, type Stuff, WHITE } from "../kit";
import { dice } from "../plan";

type Level = 0 | 1 | 2;
const TURN = Math.PI * 2;

/** Light comes through it, and both of its sides show. */
const cloth = (r: number, g: number, b: number): Stuff => ({
  baseColor: [r, g, b],
  roughness: 0.85,
  cutout: 0.5,
  translucency: 0.6,
});
const WARP = cloth(0.78, 0.785, 0.77);
const WEFT = cloth(0.7, 0.675, 0.6);
const BAMBOO = paint([0.36, 0.2, 0.07], 0.45);
const KNOT = paint([0.2, 0.1, 0.035], 0.6);
const LEAF: Stuff = { ...cloth(0.05, 0.12, 0.022), roughness: 0.5, translucency: 0.5, sway: 0.12 };
const PALE_LEAF: Stuff = { ...LEAF, baseColor: [0.1, 0.19, 0.035] };
const FLOWER = paint([0.62, 0.02, 0.05], 0.6);

const mix = (a: V3, b: V3, t: number): V3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/** One pleat of the roof: its width, and how deep the valley lies under the ridge. Two bays of a stand. */
export const SAIL = { wide: 24, fold: 4.6 } as const;
/** A pleat's surface: `u` -1..1 from valley over ridge to valley, `t` 0..1 from the prow over the road to the edge behind the stand. */
export function sailAt(u: number, t: number): V3 {
  const side = Math.abs(u);
  // The ridge runs out into a prow, the valleys stay back.
  const from = -5.5 + 8 * side ** 1.3;
  const z = from + (30.6 - from) * t;
  const rise = 31.2 - 5.4 * Math.sin(t * Math.PI * 0.62) - 5.4 * t ** 3;
  return [(u * SAIL.wide) / 2, rise - SAIL.fold * side + 0.7 * side * (1 - side), z];
}

const lift = ([x, y, z]: V3, by: number): V3 => [x, y + by, z];
const over = (i: number, k: number): number => ((i + k) % 2 ? 0.09 : -0.09);
const quad = (shape: Shape, a: V3, b: V3, c: V3, d: V3): void => {
  shape.facing([a, b, c], [0, 1, 0]);
  shape.facing([a, c, d], [0, 1, 0]);
};

/** Bands over and under each other, along `t` and across it. */
function weave(
  kit: Kit,
  at: (u: number, t: number) => V3,
  [along, across]: readonly [number, number],
  gap: number,
): void {
  const [warp, weft] = [kit.of(WARP), kit.of(WEFT)];
  const u = (i: number): number => (i / along) * 2 - 1;
  for (let i = 0; i < along; i++) {
    const [p, q] = [u(i + gap / 2), u(i + 1 - gap / 2)];
    for (let k = 0; k < across; k++) {
      const [s, t] = [k / across, (k + 1) / across];
      const [a, b] = [over(i, k), over(i, k + 1)];
      quad(warp, lift(at(p, s), a), lift(at(q, s), a), lift(at(q, t), b), lift(at(p, t), b));
    }
  }
  for (let k = 0; k < across; k++) {
    const [s, t] = [(k + gap / 2) / across, (k + 1 - gap / 2) / across];
    for (let i = 0; i < along; i++) {
      const [a, b] = [-over(i, k), -over(i + 1, k)];
      const [p, q] = [u(i), u(i + 1)];
      quad(weft, lift(at(p, s), a), lift(at(q, s), b), lift(at(q, t), b), lift(at(p, t), a));
    }
  }
}

/** A pole of bamboo with its knots. */
function pole(kit: Kit, a: V3, b: V3, radius: number, level: Level): void {
  if (level === 2) {
    kit.of(BAMBOO).bar(a, b, radius * 1.8);
    return;
  }
  kit.of(BAMBOO).pipe([a, b], radius, level === 0 && !kit.lean ? 7 : 4);
  if (level > 0 || kit.lean) return;
  const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  for (let d = 1.7; d < long - 0.4; d += 2.1)
    kit
      .of(KNOT)
      .pipe([mix(a, b, (d - 0.06) / long), mix(a, b, (d + 0.06) / long)], radius * 1.16, 7);
}

/** Where the poles leave the trunk, behind the stand, and where the fingers reach the cloth. */
const PALM_OF_HAND: V3 = [0, 17.6, 27.6];
const FINGERS = [
  [0, 0.1, 0.24],
  [0, 0.42, 0.2],
  [0, 0.8, 0.16],
  [-0.97, 0.12, 0.2],
  [0.97, 0.12, 0.2],
  [-0.97, 0.62, 0.16],
  [0.97, 0.62, 0.16],
] as const;

const sail =
  (level: Level) =>
  (kit: Kit): void => {
    const cells = kit.lean
      ? ([
          [6, 9],
          [4, 4],
          [2, 3],
        ] as const)
      : ([
          [8, 16],
          [6, 9],
          [2, 4],
        ] as const);
    weave(kit, sailAt, cells[level]!, level === 2 ? 0 : 0.14);
    // The trunk is a bundle of three.
    for (let i = 0; i < (level === 0 ? 3 : 1); i++) {
      const a = (i / 3) * TURN;
      const r = level === 0 ? 0.3 : 0;
      const foot: V3 = [Math.cos(a) * r * 1.6, -3, PALM_OF_HAND[2] + Math.sin(a) * r * 1.6];
      pole(kit, foot, [Math.cos(a) * r, 18, PALM_OF_HAND[2]], level === 0 ? 0.27 : 0.5, level);
    }
    for (const [u, t, radius] of FINGERS) {
      const [x, y, z] = sailAt(u, t);
      pole(kit, PALM_OF_HAND, [x, y - 0.25, z], radius, level);
    }
    if (level === 2) return;
    // Poles along ridge and prow keep the cloth in shape.
    const [ridge, rim] = [6, 4];
    for (let i = 0; i < ridge; i++) {
      const [a, b] = [sailAt(0, i / ridge), sailAt(0, (i + 1) / ridge)];
      kit.of(BAMBOO).bar([a[0], a[1] - 0.28, a[2]], [b[0], b[1] - 0.28, b[2]], 0.26);
    }
    for (const side of [-1, 1])
      for (let i = 0; i < rim; i++) {
        const [a, b] = [sailAt((side * i) / rim, 0), sailAt((side * (i + 1)) / rim, 0)];
        kit.of(BAMBOO).bar(a, b, 0.22);
      }
  };

/** The basket: floors of glass within two layers of slanting bands, narrow in the middle, under a crown of eight folds. */
export const BASKET = { foot: 8.6, waist: 6.8, rim: 10.4, high: 34 } as const;
const waistAt = (y: number): number => {
  const { foot, waist, rim, high } = BASKET;
  const t = y / high;
  return t < 0.45
    ? waist + (foot - waist) * (1 - t / 0.45) ** 2
    : waist + (rim - waist) * ((t - 0.45) / 0.55) ** 2;
};
const basket =
  (level: Level) =>
  (kit: Kit): void => {
    const { high } = BASKET;
    const sides = [20, 12, 8][level]!;
    kit.of(CAST).lathe(
      [0, 0, 0],
      [
        [-3, 9.4],
        [0.5, 9.4],
        [0.5, 0.2],
      ],
      sides,
    );
    // Storeys: glass, and a slab that stands out.
    for (let floor = 0; floor < 8; floor++) {
      const y = 0.5 + floor * 4.1;
      const r = waistAt(y + 2) - 1.5;
      const ring = Array.from({ length: sides }, (_, i): [number, number] => {
        const a = (i / sides) * TURN;
        return [Math.cos(a) * r, Math.sin(a) * r];
      });
      kit.of(glass).walls(ring, { from: y, to: y + 4.1 });
      if (level < 2)
        kit.of(WHITE).lathe(
          [0, 0, 0],
          [
            [y + 3.7, r - 0.1],
            [y + 3.7, r + 0.9],
            [y + 4.05, r + 0.9],
            [y + 4.05, r - 0.1],
          ],
          sides,
        );
    }
    const strands = [18, 12, 8][level]!;
    const steps = [10, 6, 3][level]!;
    for (const way of [-1, 1]) {
      const shape = kit.of(way < 0 ? WARP : WEFT);
      for (let i = 0; i < strands; i++)
        for (let k = 0; k < steps; k++) {
          const at = (step: number, across: number): V3 => {
            const t = step / steps;
            const a = ((i + across) / strands) * TURN + way * t * 1.9;
            const r = waistAt(t * high) + (way * ((i + step) % 2 ? 1 : -1) * 0.12 + 0.1);
            return [Math.cos(a) * r, 0.8 + t * high, Math.sin(a) * r];
          };
          const corners = [at(k, 0), at(k, 0.4), at(k + 1, 0.4), at(k + 1, 0)] as const;
          const out: V3 = [corners[0][0], 0, corners[0][2]];
          shape.facing([corners[0], corners[1], corners[2]], out);
          shape.facing([corners[0], corners[2], corners[3]], out);
        }
    }
    // The crown: folds that rise from the mast to eight prows.
    const folds = 20;
    const crown = (i: number, t: number): V3 => {
      const a = (i / folds) * TURN;
      const ridge = i % 2 === 0;
      const r = 0.4 + t * (ridge ? 17.4 : 14.6);
      return [
        Math.cos(a) * r,
        high + 2.2 + (ridge ? 1.7 : -0.5) * t + 4.4 * (1 - t) ** 2.2,
        Math.sin(a) * r,
      ];
    };
    const rings = level === 2 ? 1 : 5;
    for (let i = 0; i < folds; i++)
      for (let k = 0; k < rings; k++) {
        const [s, t] = [
          k / rings + (level < 2 ? 0.015 : 0),
          (k + 1) / rings - (level < 2 ? 0.015 : 0),
        ];
        const shape = kit.of((i + k) % 2 ? WARP : WEFT);
        const [a, b, c, d] = [crown(i, s), crown(i + 1, s), crown(i + 1, t), crown(i, t)];
        shape.facing([a, b, c], [0, 1, 0]);
        shape.facing([a, c, d], [0, 1, 0]);
      }
    if (level < 2)
      for (let i = 0; i < folds; i += 2) {
        const a = (i / folds) * TURN;
        const r = waistAt(high) - 1.2;
        const [x, y, z] = crown(i, 0.86);
        pole(kit, [Math.cos(a) * r, high - 5, Math.sin(a) * r], [x, y - 0.2, z], 0.17, 1);
      }
    kit.of(BAMBOO).bar([0, high - 1, 0], [0, high + 9, 0], 0.4);
  };

/** A blade that arches out of the ground at `from` in direction `a`. */
function blade(shape: Shape, from: V3, a: number, lean: number, long: number, wide: number): void {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const at = (t: number, across: number): V3 => {
    const out = long * lean * t * t;
    return [
      from[0] + c * out - s * across * wide,
      from[1] + long * t * (1 - 0.32 * lean * t),
      from[2] + s * out + c * across * wide,
    ];
  };
  const [p, q, r, tip] = [at(0, 0), at(0.5, 0.5), at(0.5, -0.5), at(1, 0)];
  shape.facing([p, q, r], [c, 0.4, s]);
  shape.facing([q, tip, r], [c, 0.6, s]);
}

/** Six metres of hedge with red flowers, its long side along x. */
const hibiscus =
  (level: 0 | 1) =>
  (kit: Kit): void => {
    const roll = dice(53);
    const [dark, pale, red] = [kit.of(LEAF), kit.of(PALE_LEAF), kit.of(FLOWER)];
    const count = level === 0 && !kit.lean ? 230 : 46;
    const size = level === 0 && !kit.lean ? 0.42 : 0.95;
    for (let i = 0; i < count; i++) {
      const [x, a, up] = [(roll() - 0.5) * 6, roll() * TURN, roll()];
      const r = 0.62 * Math.sqrt(1 - up * up * 0.7);
      const at: V3 = [x, 0.15 + up * 1.05, Math.sin(a) * r];
      blade(roll() < 0.35 ? pale : dark, at, a, 0.8, size, size * 0.7);
    }
    // A core, so that nothing shows through.
    dark.box([0, 0.55, 0], [5.9, 1.1, 0.8]);
    for (let i = 0; i < (kit.lean ? 7 : 24) / (level + 1); i++) {
      const [x, a, y] = [(roll() - 0.5) * 5.8, roll() < 0.5 ? 1 : -1, 0.35 + roll() * 0.95];
      const z = a * (0.68 - y * 0.12);
      red.facing(
        Array.from({ length: 5 }, (_, k): V3 => {
          const turn = (k / 5) * TURN;
          return [x + Math.cos(turn) * 0.13, y + Math.sin(turn) * 0.13, z];
        }),
        [0, 0, a],
      );
    }
  };

/** The travellers' palm: long leaves in one flat fan, as wide as it is high. */
const traveller =
  (level: Level) =>
  (kit: Kit): void => {
    const trunk = kit.of(paint([0.17, 0.14, 0.1], 0.9));
    trunk.lathe(
      [0, 0, 0],
      [
        [-0.4, 0.26],
        [2.4, 0.2],
        [3.1, 0.3],
        [3.5, 0.1],
      ],
      level === 0 ? 8 : 4,
    );
    const leaves = kit.lean ? [13, 9, 7][level]! : [21, 13, 9][level]!;
    const parts = level === 0 ? 5 : level === 1 ? 3 : 2;
    const roll = dice(19);
    for (let i = 0; i < leaves; i++) {
      const a = ((i / (leaves - 1)) * 2 - 1) * 1.32 + (roll() - 0.5) * 0.05;
      const long = 5.6 + roll() * 0.7;
      const at = (t: number): V3 => {
        const d = long * t;
        // Tips hang, those at the sides more.
        return [
          Math.sin(a) * d,
          2.9 + Math.cos(a) * d - 0.9 * t ** 3 * Math.abs(Math.sin(a)),
          (i % 2 ? 0.1 : -0.1) + (roll() - 0.5) * 0.02,
        ];
      };
      kit.of(PALE_LEAF).bar(at(0), at(0.46), 0.07);
      const shape = kit.of(i % 3 ? LEAF : PALE_LEAF);
      const side: V3 = [Math.cos(a), -Math.sin(a), 0];
      const edge = (t: number, by: number): V3 => {
        const [x, y, z] = at(0.44 + 0.56 * t);
        const w = by * 0.46 * Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.9)) ** 0.6;
        return [x + side[0] * w, y + side[1] * w, z + Math.abs(w) * 0.35];
      };
      for (let k = 0; k < parts; k++)
        for (const by of [-1, 1]) {
          const [s, t] = [k / parts, (k + (level === 0 ? 0.93 : 1)) / parts];
          const [p, q, r, o] = [edge(s, 0), edge(t, 0), edge(t, by), edge(s, by)];
          shape.facing([p, q, r], [0, 0.3, -1]);
          shape.facing([p, r, o], [0, 0.3, -1]);
        }
    }
  };

/** A wing between two chords, each: x, y, front and back. */
const wing = (shape: Shape, a: readonly number[], b: readonly number[], thick: number): void => {
  const [p, q, r, s]: V3[] = [
    [a[0]!, a[1]!, a[2]!],
    [b[0]!, b[1]!, b[2]!],
    [b[0]!, b[1]!, b[3]!],
    [a[0]!, a[1]!, a[3]!],
  ];
  const flat = Math.abs(b[0]! - a[0]!) > Math.abs(b[1]! - a[1]!);
  for (const way of [-1, 1]) {
    const off = ([x, y, z]: V3, by: number): V3 =>
      flat ? [x, y + way * by, z] : [x + way * by, y, z];
    shape.facing(
      [off(p!, thick), off(q!, thick * 0.3), off(r!, 0), off(s!, 0)],
      flat ? [0, way, 0] : [way, 0, 0],
    );
  }
};

/** Twin jet of our own airline, 62 m, its nose along -z, its wheels at 0. */
const airliner =
  (level: 0 | 1) =>
  (kit: Kit): void => {
    const [white, colour, grey] = [
      kit.of(paint([0.78, 0.79, 0.8], 0.3)),
      kit.of(paint([0.02, 0.2, 0.19], 0.35)),
      kit.of(paint([0.4, 0.42, 0.44], 0.4, 0.4)),
    ];
    const n = level === 0 ? 14 : 8;
    // Along z: distance, radius, height of its middle.
    const hull = [
      [-31, 0.15, 4.6],
      [-29.6, 1.3, 4.9],
      [-27, 2.3, 5.3],
      [-23, 2.95, 5.6],
      [14, 2.95, 5.6],
      [23, 1.9, 6.4],
      [31, 0.35, 7.5],
    ] as const;
    white.grid(
      hull.map(([z, r, y]) =>
        Array.from({ length: n + 1 }, (_, i): V3 => {
          const a = (i / n) * TURN;
          return [Math.cos(a) * r, y + Math.sin(a) * r, z];
        }),
      ),
    );
    for (const side of [-1, 1]) {
      wing(grey, [side * 2, 4.4, -8, 6], [side * 29, 7, 9, 12], 0.5);
      wing(white, [side * 1, 7.2, 22, 28], [side * 10.5, 8, 27.5, 30.5], 0.25);
      const nacelle = kit.of(side ? paint([0.7, 0.71, 0.72], 0.35) : WHITE);
      nacelle.grid(
        (
          [
            [-9.5, 1.55],
            [-7, 1.75],
            [-3.5, 1.2],
          ] as const
        ).map(([z, r]) =>
          Array.from({ length: n + 1 }, (_, i): V3 => {
            const a = (i / n) * TURN;
            return [side * 9.6 + Math.cos(a) * r, 2.9 + Math.sin(a) * r, z];
          }),
        ),
      );
      kit.of(DARK).facing(
        Array.from({ length: n }, (_, i): V3 => {
          const a = (i / n) * TURN;
          return [side * 9.6 + Math.cos(a) * 1.5, 2.9 + Math.sin(a) * 1.5, -9.4];
        }),
        [0, 0, -1],
      );
      kit.of(DARK).box([side * 3.4, 1.3, 2.5], [0.9, 2.6, 2.6]);
    }
    kit.of(DARK).box([0, 1.4, -23], [0.5, 2.8, 1]);
    wing(colour, [0, 8, 19, 28.5], [0, 17.4, 27.5, 32], 0.3);
    // A row of windows as one dark line, and one of colour under it.
    for (const side of [-1, 1]) {
      kit.of(line([0.02, 0.025, 0.03])).line(
        [
          [side * 2.96, 5.95, -22],
          [side * 2.96, 5.95, 14],
        ],
        0.16,
      );
      kit.of(line([0.02, 0.2, 0.19])).line(
        [
          [side * 2.86, 4.8, -22],
          [side * 2.86, 4.8, 14],
        ],
        0.3,
      );
    }
  };

const shadeAt = (u: number, t: number): V3 => {
  const side = Math.abs(u);
  return [u * 5, 6.4 - 1.5 * side + 1.2 * (2 * t - 1) ** 2, (t - 0.5) * 13 * (1 - 0.18 * side)];
};

/** Three sails on hands of their own: shade over the people's way behind the stands and at the gates. */
const shade =
  (level: Level) =>
  (kit: Kit): void => {
    weave(
      kit,
      shadeAt,
      (
        [
          [6, 8],
          [4, 5],
          [2, 2],
        ] as const
      )[level]!,
      level === 2 ? 0 : 0.14,
    );
    for (const [u, t] of [
      [0, 0.12],
      [0, 0.88],
      [-0.9, 0.5],
      [0.9, 0.5],
    ] as const) {
      const [x, y, z] = shadeAt(u, t);
      pole(kit, [0, -0.4, 0], [x, y - 0.12, z], 0.11, level);
    }
  };

const three = (
  build: (level: Level) => (kit: Kit) => void,
  to: readonly [number, number, number],
) => to.map((far, level) => ({ to: far, build: build(level as Level) }));

export const KLANG: Readonly<Record<string, Model>> = {
  sail: { levels: three(sail, [150, 420, 5000]) },
  "basket-tower": { levels: three(basket, [200, 600, 6000]) },
  hibiscus: {
    levels: [
      { to: 45, build: hibiscus(0) },
      { to: 260, build: hibiscus(1) },
    ],
    castsShadow: false,
  },
  "travellers-palm": { levels: three(traveller, [60, 180, 900]) },
  shade: { levels: three(shade, [70, 220, 1400]) },
  airliner: {
    levels: [
      { to: 700, build: airliner(0) },
      { to: 9000, build: airliner(1) },
    ],
    castsShadow: false,
  },
};
