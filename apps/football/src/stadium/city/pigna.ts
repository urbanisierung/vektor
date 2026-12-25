/**
 * Rome. Ochre and terracotta houses with tiled roofs and roof terraces among umbrella pines; a great ribbed dome with its
 * lantern on a hill, the broken arches of an aqueduct striding past, an obelisk in its square and farther off a ruined arena.
 */
import { arch, circle, type P2, rect, type V3 } from "@vektor/shell/shape";
import { brick, concrete, floodlit, front, type Kit, paint, sheet } from "../kit";
import type { City } from "./index";
import {
  ASPHALT,
  between,
  ground,
  GRASS,
  hill,
  horizon,
  lamppost,
  PANE,
  PAVEMENT,
  random,
  type Rand,
  RED,
  slope,
  type Style,
  town,
  tree,
} from "./town";

const OCHRE = front([0.62, 0.36, 0.11]);
const TERRA = front([0.5, 0.18, 0.075]);
const ROSE = front([0.58, 0.29, 0.2]);
const CREAM = front([0.66, 0.54, 0.33]);
const SIENNA = front([0.4, 0.2, 0.08]);
const TILE = sheet([0.4, 0.14, 0.055]);
const OLDTILE = sheet([0.3, 0.13, 0.065]);
const HOUSE: Style = {
  walls: [OCHRE, OCHRE, TERRA, ROSE, CREAM, SIENNA],
  roofs: [TILE, TILE, OLDTILE],
  roof: "hip",
  storeys: [3, 5],
  bays: [3, 5],
  chimney: brick([0.45, 0.24, 0.12]),
  pitch: 0.4,
};
const TERRACED: Style = { ...HOUSE, roof: "flat" };

const PINES = [paint([0.028, 0.072, 0.022], 0.95), paint([0.045, 0.095, 0.025], 0.95)];
const TRAVERTINE = floodlit(concrete([0.6, 0.53, 0.4]), [1.1, 0.85, 0.55]);
const RUIN = floodlit(brick([0.4, 0.22, 0.11]), [0.9, 0.55, 0.28]);
const TUFF = floodlit(concrete([0.38, 0.27, 0.16]), [1, 0.65, 0.32]);
const LEAD = floodlit(sheet([0.2, 0.25, 0.28]), [0.6, 0.7, 0.85]);
const GILT = floodlit(paint([0.62, 0.42, 0.08], 0.3, 0.9), [1.6, 1.05, 0.35]);
const SHADE = concrete([0.05, 0.035, 0.025]);

const HILL = [-170, -660, 270, 220, 34] as const;
const up = slope(...HILL);

/** Groves and gardens that no house takes: x, z, radius, pines. */
const GROVES: readonly (readonly [number, number, number, number])[] = [
  [-170, -120, 34, 12],
  [185, -105, 34, 12],
  [110, -285, 46, 18],
  [-70, -340, 40, 14],
  [-250, 130, 45, 16],
  [210, 190, 50, 18],
  [-430, -430, 60, 20],
  [200, -600, 70, 24],
  [-60, 330, 55, 18],
  [470, -180, 60, 20],
];

const AQUA: readonly [P2, P2] = [
  [-520, 100],
  [-20, -275],
];
/** Distance from a point to the line of the aqueduct. */
function toAqueduct(x: number, z: number): number {
  const [[ax, az], [bx, bz]] = AQUA;
  const [dx, dz] = [bx - ax, bz - az];
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}

function pine(kit: Kit, rand: Rand, at: P2, high = between(rand, 12, 18)): void {
  tree(kit, rand, at, high, "pine", PINES, up(...at));
}

function aqueduct(kit: Kit): void {
  const [a, b] = AQUA;
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const u: V3 = [(b[0] - a[0]) / long, 0, (b[1] - a[1]) / long];
  const n = Math.round(long / (kit.lean ? 34 : 14));
  const span = long / n;
  const rand = random(511);
  const stone = kit.of(TUFF);
  const piece = (i: number, foot: number, high: number): void => {
    const r = span * 0.34;
    const hole = arch(span / 2, foot + 0.2, r * 2, high - r - 1.8, high - 1.8, kit.lean ? 2 : 5);
    stone.plate(
      [
        [0, foot],
        [span, foot],
        [span, high],
        [0, high],
      ],
      [hole],
      [a[0] + u[0] * i * span, 0, a[1] + u[2] * i * span],
      u,
      [0, 1, 0],
      4,
    );
    stone.bar(
      [a[0] + u[0] * i * span, high, a[1] + u[2] * i * span],
      [a[0] + u[0] * (i + 1) * span, high, a[1] + u[2] * (i + 1) * span],
      5,
      1,
      true,
    );
  };
  for (let i = 0; i < n; i++) {
    // Here and there it has fallen; a stump of a pier is left.
    if (i % 11 === 7 || i % 11 === 8) {
      const t = (i + 0.3) * span;
      stone.walls(rect(a[0] + u[0] * t, a[1] + u[2] * t, 4, 4), {
        from: 0,
        to: between(rand, 4, 11),
      });
      continue;
    }
    piece(i, 0, 17);
    if (i % 11 !== 6 && i % 11 !== 9 && rand() < 0.8) piece(i, 17.5, 26);
  }
}

/** A tall stone needle on a plinth, in a paved square. */
function obelisk(kit: Kit, x: number, z: number): void {
  kit.of(PAVEMENT).flat(circle(x, z, 26, 32), 0.09);
  const stone = kit.of(TRAVERTINE);
  stone.walls(rect(x, z, 9, 9), { from: 0, to: 1.2 });
  stone.walls(rect(x, z, 5.4, 5.4), { from: 1.2, to: 8 });
  const granite = kit.of(floodlit(concrete([0.42, 0.17, 0.11]), [1.3, 0.75, 0.45]));
  granite.walls(rect(x, z, 3.2, 3.2), { from: 8, to: 34, into: rect(x, z, 2, 2), top: false });
  granite.walls(rect(x, z, 2, 2), { from: 34, to: 36.5, into: rect(x, z, 0.1, 0.1), top: false });
  kit.of(GILT).bar([x, 36, z], [x, 39, z], 0.25, 0.25, true);
  for (const [px, pz] of circle(x, z, 21, 8, 0.4)) lamppost(kit, [px, pz], 5);
}

/** An oval of arcades, four storeys on one side, broken down to one on the other. */
function arena(kit: Kit, x: number, z: number): void {
  const count = kit.lean ? 12 : 44;
  const rand = random(512);
  const ring = (k: number, q = 1): P2 => {
    const a = (k / count) * Math.PI * 2;
    return [x + Math.cos(a) * 92 * q, z + Math.sin(a) * 76 * q];
  };
  const stone = kit.of(RUIN);
  for (let i = 0; i < count; i++) {
    const [p, q] = [ring(i), ring(i + 1)];
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const u: V3 = [(q[0] - p[0]) / long, 0, (q[1] - p[1]) / long];
    // High on the far side, fallen towards the near one.
    const side = Math.sin(((i + 0.5) / count) * Math.PI * 2);
    const storeys = side < -0.1 ? 4 : side < 0.35 ? (rand() < 0.5 ? 3 : 2) : 1;
    for (let s = 0; s < storeys; s++) {
      const [foot, top] = [s * 11.5, (s + 1) * 11.5];
      const hole = arch(
        long / 2,
        foot + 0.4,
        long * 0.6,
        top - long * 0.3 - 2,
        top - 2,
        kit.lean ? 1 : 3,
      );
      stone.plate(
        [
          [-0.2, foot],
          [long + 0.2, foot],
          [long + 0.2, top],
          [-0.2, top],
        ],
        s === 3 ? [rect(long / 2, foot + 6, 2.4, 3.4)] : [hole],
        [p[0], 0, p[1]],
        u,
        [0, 1, 0],
        3,
      );
      stone.bar([p[0], top, p[1]], [q[0], top, q[1]], 4, 0.9, true);
    }
    // The inner wall in shadow behind the arches.
    const [c, d] = [ring(i, 0.8), ring(i + 1, 0.8)];
    const high = Math.min(storeys, 2) * 8;
    kit.of(SHADE).facing(
      [
        [c[0], 0, c[1]],
        [d[0], 0, d[1]],
        [d[0], high, d[1]],
        [c[0], high, c[1]],
      ],
      [c[0] - x, 0, c[1] - z],
    );
    stone.facing(
      [
        [c[0], 0, c[1]],
        [d[0], 0, d[1]],
        [d[0], high, d[1]],
        [c[0], high, c[1]],
      ],
      [x - c[0], 0, z - c[1]],
    );
  }
  kit.of(GRASS).flat(circle(x, z, 70, 24), 0.1);
}

/** A dome of eight faces and sixteen ribs, with its lantern. */
function dome(kit: Kit, x: number, y: number, z: number, r: number): void {
  const sides = kit.lean ? 12 : 32;
  const profile: readonly P2[] = [
    [0, r],
    [r * 0.38, r * 0.97],
    [r * 0.72, r * 0.86],
    [r * 1.0, r * 0.68],
    [r * 1.22, r * 0.44],
    [r * 1.35, r * 0.2],
  ];
  kit.of(LEAD).lathe([x, y, z], profile, sides);
  const ribs = kit.lean ? 8 : 16;
  for (let i = 0; i < ribs; i++) {
    const a = (i / ribs) * Math.PI * 2;
    const at = ([h, q]: P2): V3 => [
      x + Math.cos(a) * (q + 0.3),
      y + h,
      z + Math.sin(a) * (q + 0.3),
    ];
    for (let k = 1; k < profile.length; k++)
      kit.of(TRAVERTINE).bar(at(profile[k - 1]!), at(profile[k]!), r * 0.07, r * 0.05);
  }
  // The lantern: a ring of columns, a little cap, the ball and cross.
  const top = y + r * 1.35;
  const stone = kit.of(TRAVERTINE);
  stone.walls(circle(x, z, r * 0.26, 12), { from: top - 0.5, to: top + 1.2 });
  for (const [px, pz] of circle(x, z, r * 0.2, 8))
    stone.bar([px, top, pz], [px, top + r * 0.38, pz], r * 0.05);
  kit.of(PANE).walls(circle(x, z, r * 0.13, 8), { from: top + 1.2, to: top + r * 0.38 });
  stone.walls(circle(x, z, r * 0.24, 12), { from: top + r * 0.38, to: top + r * 0.45 });
  kit.of(LEAD).lathe(
    [x, top + r * 0.45, z],
    [
      [0, r * 0.2],
      [r * 0.16, r * 0.1],
      [r * 0.34, r * 0.03],
    ],
    10,
  );
  const g = top + r * 0.83;
  kit.of(GILT).lathe(
    [x, g, z],
    [
      [-1.4, 0.2],
      [-0.8, 1.3],
      [0.8, 1.3],
      [1.4, 0.2],
    ],
    8,
  );
  kit.of(GILT).bar([x, g, z], [x, g + 5, z], 0.5, 0.5, true);
  kit.of(GILT).bar([x - 1.4, g + 3.6, z], [x + 1.4, g + 3.6, z], 0.4, 0.4, true);
  kit.of(RED).lamp([x, g + 6, z], 0.6);
}

/** The great church: nave, front with columns and pediment, the drum and the dome. */
function basilica(kit: Kit, x: number, z: number): void {
  const y = HILL[4] - 1;
  const stone = kit.of(TRAVERTINE);
  stone.walls(rect(x, z, 62, 120), { from: y - 12, to: y + 34, top: false });
  stone.walls(rect(x, z, 110, 46), { from: y - 12, to: y + 34, top: false });
  for (const [w, d] of [
    [63, 121],
    [111, 47],
  ] as const) {
    stone.walls(rect(x, z, w, d), { from: y + 31, to: y + 33, bottom: true, top: false });
    kit.of(OLDTILE).walls(rect(x, z, w - 2, d - 2), {
      from: y + 33,
      to: y + 41,
      into: w < d ? rect(x, z, 0.2, d - 2) : rect(x, z, w - 2, 0.2),
    });
  }
  // The front towards the ground.
  const face = z + 63;
  stone.walls(rect(x, face, 86, 6), { from: y - 12, to: y + 36 });
  for (let o = -28; o <= 28; o += kit.lean ? 14 : 8)
    stone.walls(circle(x + o, face + 5, 1.7, 8), { from: y, to: y + 24, top: false });
  stone.box([x, y + 25.5, face + 5], [62, 3, 5]);
  stone.plate(
    [
      [-24, y + 36],
      [24, y + 36],
      [0, y + 46],
    ],
    [],
    [x, 0, face + 2],
    [1, 0, 0],
    [0, 1, 0],
    2,
  );
  for (let o = -36; o <= 36; o += kit.lean ? 24 : 9) {
    kit.of(SHADE).facing(
      arch(x + o, y + 3, 4, y + 13, y + 15, 3).map(([a, h]): V3 => [a, h, face + 3.05]),
      [0, 0, 1],
    );
    kit.of(PANE).facing(
      arch(x + o, y + 28, 3, y + 32, y + 33.5, 3).map(([a, h]): V3 => [a, h, face + 3.05]),
      [0, 0, 1],
    );
  }
  // The drum with its paired columns and tall windows.
  const sides = kit.lean ? 16 : 32;
  stone.walls(circle(x, z, 24, sides), { from: y + 34, to: y + 42 });
  stone.walls(circle(x, z, 21, sides), { from: y + 42, to: y + 66, top: false });
  stone.walls(circle(x, z, 23.5, sides), { from: y + 62, to: y + 66, bottom: true });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    if (!kit.lean)
      for (const o of [-0.055, 0.055]) {
        const [px, pz] = [x + Math.cos(a + o) * 23, z + Math.sin(a + o) * 23];
        stone.walls(circle(px, pz, 0.9, 6), { from: y + 42, to: y + 62, top: false });
      }
    const b = a + Math.PI / 16;
    const nor: V3 = [Math.cos(b), 0, Math.sin(b)];
    kit.of(PANE).facing(
      arch(0, y + 47, 3.4, y + 56, y + 58, 3).map(([p, h]): V3 => [
        x + nor[0] * 21.1 + nor[2] * p,
        h,
        z + nor[2] * 21.1 - nor[0] * p,
      ]),
      nor,
    );
  }
  dome(kit, x, y + 66, z, 22);
  for (const side of [-1, 1]) {
    stone.walls(circle(x + side * 30, z + 36, 8, 12), { from: y + 34, to: y + 48 });
    dome(kit, x + side * 30, y + 48, z + 36, 8);
  }
  // Arms of columns that embrace the square before it.
  for (const side of kit.lean ? [] : [-1, 1])
    for (let i = 0; i <= 16; i++) {
      const a = (i / 16) * 2.1 + 0.4;
      const [px, pz] = [x + side * Math.sin(a) * 66, face + 48 - Math.cos(a) * 44];
      stone.walls(circle(px, pz, 1.5, 6), {
        from: up(px, pz) - 2,
        to: up(px, pz) + 13,
        top: false,
      });
      stone.box([px, up(px, pz) + 14, pz], [6, 2, 6]);
    }
}

export const pigna: City = {
  build(kit) {
    ground(kit, ASPHALT);
    const rand = random(513);
    // Pines and lamps all round the ground.
    for (let i = 0; i < (kit.lean ? 24 : 56); i++) {
      const a = (i / (kit.lean ? 24 : 56)) * Math.PI * 2;
      lamppost(kit, [Math.cos(a) * 143, Math.sin(a) * 143], 8);
      if (rand() < 0.65) pine(kit, rand, [Math.cos(a + 0.05) * 148, Math.sin(a + 0.05) * 148]);
    }
    hill(kit, random(514), concrete([0.14, 0.13, 0.055]), ...HILL, 0);
    town(kit, {
      seed: 515,
      angle: 0.3,
      block: [64, 46],
      street: 10,
      depth: 11,
      near: 230,
      mid: 420,
      far: kit.lean ? 800 : 1050,
      trees: PINES,
      up,
      keep: (x, z, r) =>
        GROVES.every(([gx, gz, gr]) => Math.hypot(x - gx, z - gz) > gr + r) &&
        toAqueduct(x, z) > 14 + r &&
        Math.hypot(x - HILL[0], z - HILL[1] - 40) > 115 + r &&
        Math.hypot(x - 60, z + 225) > 30 + r &&
        Math.hypot((x - 400) / 1.2, z + 440) > 95 + r,
      style: (_x, _z, pick) => (pick() < 0.3 ? TERRACED : HOUSE),
    });
    for (const [x, z, r, count] of GROVES) {
      kit.of(GRASS).flat(circle(x, z, r, 20), 0.07);
      for (let i = 0; i < (kit.lean ? count / 8 : count); i++) {
        const [a, q] = [rand() * 6.3, Math.sqrt(rand()) * r * 0.9];
        pine(kit, rand, [x + Math.cos(a) * q, z + Math.sin(a) * q]);
      }
    }
    // Lone pines that stand above the roofs.
    for (let i = 0; i < (kit.lean ? 2 : 150); i++) {
      const [a, q] = [rand() * 6.3, between(rand, 170, 700)];
      const [x, z] = [Math.cos(a) * q, Math.sin(a) * q];
      if (toAqueduct(x, z) > 9) pine(kit, rand, [x, z], between(rand, 17, 23));
    }
    basilica(kit, HILL[0], HILL[1]);
    // Pines on the slopes beside the square.
    for (let i = 0; i < (kit.lean ? 0 : 44); i++) {
      const x = HILL[0] + (i % 2 ? 1 : -1) * between(rand, 72, 130);
      pine(kit, rand, [x, HILL[1] + between(rand, -20, 120)]);
    }
    aqueduct(kit);
    obelisk(kit, 60, -225);
    arena(kit, 400, -440);
    horizon(kit, 516, 80);
  },
};
