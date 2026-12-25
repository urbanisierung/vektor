/**
 * Barcelona. The grid of chamfered blocks with their flat roofs and inner yards, the basilica that is still being built under its
 * cranes, the tower like a bullet in coloured glass, a church on a hill, palms, and the sea far off to the right.
 */
import { circle, type P2, rect, type V3 } from "@vektor/shell/shape";
import { brick, concrete, floodlit, front, glow, type Kit, paint, type Stuff, water } from "../kit";
import type { City } from "./index";
import {
  fields,
  ASPHALT,
  AUTUMN,
  between,
  car,
  crane,
  GRASS,
  ground,
  hill,
  horizon,
  lamppost,
  mountains,
  PANE,
  PAVEMENT,
  pick,
  random,
  type Rand,
  RED,
  ring,
  slope,
  tree,
} from "./town";

const WALLS = [
  front([0.64, 0.42, 0.2]),
  front([0.68, 0.56, 0.38]),
  front([0.55, 0.24, 0.13]),
  front([0.7, 0.65, 0.54]),
  front([0.34, 0.36, 0.3]),
];
const TERRAZZO = concrete([0.36, 0.17, 0.1]);
const SLATE = concrete([0.2, 0.19, 0.18]);
const STONE = floodlit(concrete([0.4, 0.27, 0.15]), [0.9, 0.56, 0.27]);
const NEW = floodlit(concrete([0.62, 0.55, 0.42]), [0.7, 0.6, 0.45]);
const TIP = floodlit(paint([0.6, 0.12, 0.04], 0.4), [1.8, 0.5, 0.2]);
const GOLD = floodlit(paint([0.66, 0.46, 0.08], 0.3, 0.8), [2, 1.4, 0.4]);
const FROND = paint([0.06, 0.13, 0.025], 0.9);
const BOLE = paint([0.17, 0.11, 0.06], 0.95);

const CHURCH: P2 = [-60, -450];
const BULLET: P2 = [300, -500];
const HILL = [-720, -620, 330, 300, 120] as const;
const SEA = 1150;
const ANGLE = 0.72;

function palm(kit: Kit, rand: Rand, [x, z]: P2, high: number): void {
  if (!kit.lean) kit.of(BOLE).bar([x, 0, z], [x, high, z], 0.5);
  const leaf = kit.of(FROND);
  const count = kit.lean ? 4 : 8;
  const turn = rand() * 6;
  for (let i = 0; i < count; i++) {
    const a = turn + (i / count) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const at = (out: number, y: number, side: number): V3 => [
      x + c * out - s * side,
      high + y,
      z + s * out + c * side,
    ];
    leaf.facing([at(0, 0, 0), at(2.2, 1.3, -0.8), at(2.2, 1.3, 0.8)], [0, 1, 0]);
    leaf.facing([at(2.2, 1.3, -0.8), at(4.4, -0.6, 0), at(2.2, 1.3, 0.8)], [0, 1, 0]);
  }
}

const lerp = (a: P2, b: P2, t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** One block of the grid: its corners cut off, a ring of houses of many heights around a yard. */
function block(kit: Kit, rand: Rand, x: number, z: number, size: number, detail: number): void {
  const [c, s] = [Math.cos(ANGLE), Math.sin(ANGLE)];
  const put = (u: number, v: number): P2 => [x + u * c - v * s, z + u * s + v * c];
  const octagon = (half: number, cut: number): P2[] =>
    [
      [-half + cut, -half],
      [half - cut, -half],
      [half, -half + cut],
      [half, half - cut],
      [half - cut, half],
      [-half + cut, half],
      [-half, half - cut],
      [-half, -half + cut],
    ].map(([u, v]) => put(u!, v!));
  const half = size / 2;
  const outer = octagon(half, half * 0.34);
  const inner = octagon(half - 12, (half - 12) * 0.34);
  if (detail > 0) {
    kit.of(PAVEMENT).flat(octagon(half + 3, half * 0.36), 0.04);
    kit.of(rand() < 0.3 ? GRASS : SLATE).flat(inner, 0.08);
  }
  const tall = 18 + rand() * 6;
  const one = pick(rand, WALLS);
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8;
    const parts = detail === 2 && i % 2 === 0 ? 3 : detail === 1 && i % 2 === 0 ? 2 : 1;
    for (let k = 0; k < parts; k++) {
      const [a, b] = [k / parts, (k + 1) / parts];
      const piece = [
        lerp(outer[i]!, outer[j]!, a),
        lerp(outer[i]!, outer[j]!, b),
        lerp(inner[i]!, inner[j]!, b),
        lerp(inner[i]!, inner[j]!, a),
      ];
      const h = detail ? 3.5 * (5 + Math.floor(rand() * 3)) : tall;
      kit.of(detail ? pick(rand, WALLS) : one).walls(piece, { from: 0, to: h, top: false });
      kit.of(rand() < 0.65 ? TERRAZZO : SLATE).flat(piece, h);
      if (detail === 2) {
        const [mx, mz] = lerp(lerp(piece[0]!, piece[2]!, 0.5), piece[1]!, rand() * 0.3);
        kit
          .of(SLATE)
          .box([mx, h + 1.3, mz], [between(rand, 2, 4), 2.6, between(rand, 2, 4)], false);
      }
    }
  }
}

function grid(kit: Kit, keep: (x: number, z: number) => boolean): void {
  const [c, s] = [Math.cos(ANGLE), Math.sin(ANGLE)];
  const size = 64;
  const pitch = size + 18;
  const far = kit.lean ? 560 : 1100;
  const n = Math.ceil(far / pitch) + 1;
  for (let i = -n; i <= n; i++)
    for (let k = -n; k <= n; k++) {
      const [u, v] = [(i + 0.5) * pitch, k * pitch];
      const [x, z] = [u * c - v * s, u * s + v * c];
      const off = Math.hypot(x, z);
      if (off > far || off < 148 + size * 0.62 || !keep(x, z) || x > SEA - 60) continue;
      const rand = random(63 + i * 7919 + k * 104729);
      if (kit.lean && off > 380 && (i + k) % 2) continue;
      const detail = kit.lean ? 0 : off < 300 ? 2 : off < 470 ? 1 : 0;
      if (off > 700 && (i + 2 * k) % 5 === 0) continue;
      block(kit, rand, x, z, size, detail);
      if (detail === 2 || (!kit.lean && off < 480)) {
        const half = size / 2 + 2;
        for (let t = -half + 14; t < half - 8; t += detail === 2 ? 9 : 18) {
          const [a, b] = [u + t, v + half + 1];
          tree(kit, rand, [a * c - b * s, a * s + b * c], between(rand, 7, 9), "round", AUTUMN);
        }
        const [a, b] = [u - half - 3, v - half - 3];
        lamppost(kit, [a * c - b * s, a * s + b * c]);
        if (detail === 2)
          for (let t = -half + 14; t < half - 10; t += 12)
            if (rand() < 0.3) {
              const [p, q] = [u + t, v - half - 4];
              car(kit, rand, [p * c - q * s, p * s + q * c], -ANGLE);
            }
      }
    }
}

/** A parabolic spire with slits, a bright knob at its tip. */
function spire(
  kit: Kit,
  x: number,
  z: number,
  high: number,
  r: number,
  stuff: Stuff,
  tip: Stuff,
): void {
  const sides = kit.lean ? 6 : 10;
  const profile: P2[] = [0, 0.3, 0.5, 0.68, 0.82, 0.93, 1].map((f) => [
    f * high,
    r * Math.max(0.12, 1 - f ** 2.4),
  ]);
  kit.of(stuff).lathe([x, 0, z], profile, sides);
  if (!kit.lean)
    for (let f = 0.34; f < 0.86; f += 0.065) {
      const at = r * (1 - f ** 2.4) + 0.25;
      kit
        .of(PANE)
        .walls(circle(x, z, at, sides), { from: f * high, to: f * high + 0.9, top: false });
    }
  const top = kit.of(tip);
  top.walls(circle(x, z, r * 0.3, 6), {
    from: high - 1,
    to: high + r * 0.4,
    into: circle(x, z, r * 0.45, 6),
  });
  top.walls(circle(x, z, r * 0.45, 6), {
    from: high + r * 0.4,
    to: high + r * 1.1,
    into: circle(x, z, 0.1, 6),
  });
}

function basilica(kit: Kit): void {
  const [x, z] = CHURCH;
  const stone = kit.of(STONE);
  // Nave and transept under steep roofs, chapels and pinnacles.
  stone.walls(rect(x, z, 34, 92), { from: 0, to: 45, top: false });
  stone.walls(rect(x, z, 66, 30), { from: 0, to: 45, top: false });
  const roof = kit.of(NEW);
  for (const s of [-1, 1]) {
    roof.facing(
      [
        [x + s * 17, 45, z - 46],
        [x + s * 17, 45, z + 46],
        [x, 62, z + 46],
        [x, 62, z - 46],
      ],
      [s, 1, 0],
    );
    stone.facing(
      [
        [x - 17, 45, z + s * 46],
        [x + 17, 45, z + s * 46],
        [x, 62, z + s * 46],
      ],
      [0, 0, s],
    );
  }
  for (const s of [-1, 1])
    for (let o = -40; o <= 40; o += kit.lean ? 40 : 13)
      spire(kit, x + s * 18, z + o, 60, 2.6, STONE, GOLD);
  // Four towers at each of three fronts, the inner two higher.
  for (const [dx, dz, ux, uz, high, stuff] of [
    [0, 50, 1, 0, 100, STONE],
    [36, 0, 0, 1, 108, STONE],
    [-36, 0, 0, 1, 96, NEW],
  ] as const)
    for (const [o, f] of [
      [-13, 0.88],
      [-4.5, 1],
      [4.5, 1],
      [13, 0.88],
    ] as const)
      spire(kit, x + dx + ux * o, z + dz + uz * o, high * f, 4.4, stuff, TIP);
  // The great ones in the middle, the highest with its cross.
  for (const [dx, dz] of [
    [-11, -10],
    [11, -10],
    [-11, 14],
    [11, 14],
  ] as const)
    spire(kit, x + dx, z + dz, 128, 6, NEW, GOLD);
  spire(kit, x, z - 30, 138, 6.5, NEW, GOLD);
  spire(kit, x, z + 2, 166, 9.5, NEW, GOLD);
  const cross = kit.of(GOLD);
  cross.bar([x, 174, z + 2], [x, 188, z + 2], 1.6, 1.6, true);
  cross.bar([x - 4.5, 183, z + 2], [x + 4.5, 183, z + 2], 1.6, 1.6, true);
  crane(kit, [x - 52, z - 30], 1.2, 120, [0.7, 0.45, 0.04]);
  crane(kit, [x + 40, z - 52], -0.5, 150, [0.6, 0.08, 0.04]);
}

/** The bullet's radius at a part of its height. */
const radius = (f: number): number =>
  f < 0.4 ? 17 + f * 7.5 : 20 * Math.sqrt(Math.max(0.02, 1 - ((f - 0.4) / 0.6) ** 2.2));

/** Bands of red and blue behind a skin of glass, rounded to a dome. */
function bullet(kit: Kit): void {
  const [x, z] = BULLET;
  const sides = kit.lean ? 10 : 28;
  const colours: readonly (readonly [number, number, number])[] = [
    [0.45, 0.04, 0.03],
    [0.3, 0.06, 0.12],
    [0.08, 0.1, 0.3],
    [0.1, 0.3, 0.55],
    [0.28, 0.45, 0.62],
  ];
  const high = 145;
  const bands = kit.lean ? 7 : 28;
  for (let i = 0; i < bands; i++) {
    const [a, b] = [i / bands, (i + 1) / bands];
    const colour = colours[Math.floor(a * 5)]!;
    const stuff: Stuff = {
      ...glow(colour, [colour[0] * 1.6, colour[1] * 1.6, colour[2] * 1.6]),
      roughness: 0.18,
      metallic: 0.65,
    };
    kit.of(stuff).lathe(
      [x, 0, z],
      [
        [a * high, radius(a)],
        [b * high - 0.7, radius(b)],
      ],
      sides,
    );
    kit.of(SLATE).lathe(
      [x, 0, z],
      [
        [b * high - 0.7, radius(b)],
        [b * high, radius(b)],
      ],
      sides,
    );
  }
  kit.of(RED).lamp([x, high + 1, z], 0.8);
}

function chapel(kit: Kit): void {
  const [x, z, , , high] = HILL;
  const stone = kit.of(NEW);
  const y = high - 3;
  stone.walls(rect(x, z, 40, 26), { from: y, to: y + 22 });
  stone.walls(rect(x, z, 22, 18), { from: y + 22, to: y + 40 });
  for (const s of [-1, 1]) spire(kit, x + s * 20, z + 13, y + 36, 3, NEW, GOLD);
  stone.walls(circle(x, z, 7, 10), { from: y + 40, to: y + 58, into: circle(x, z, 2, 10) });
  kit.of(GOLD).bar([x, y + 58, z], [x, y + 70, z], 2.4, 2.4, true);
  kit.of(GOLD).bar([x - 4, y + 65, z], [x + 4, y + 65, z], 1.4, 1.4, true);
}

export const tramuntana: City = {
  build(kit) {
    ground(kit, ASPHALT);
    ring(kit, 62, AUTUMN);
    const rand = random(64);
    for (let i = 0; i < (kit.lean ? 16 : 56); i++) {
      const a = (i / (kit.lean ? 16 : 56)) * Math.PI * 2;
      palm(kit, rand, [Math.cos(a) * 154, Math.sin(a) * 154], between(rand, 10, 13));
    }
    grid(
      kit,
      (x, z) =>
        Math.hypot(x - CHURCH[0], z - CHURCH[1]) > 98 &&
        Math.hypot(x - BULLET[0], z - BULLET[1]) > 74 &&
        Math.hypot((x - HILL[0]) / HILL[2], (z - HILL[1]) / HILL[3]) > 1.05,
    );
    // A square with palms before the church and round the tower.
    for (const [[x, z], r] of [
      [CHURCH, 82],
      [BULLET, 46],
    ] as const) {
      kit.of(PAVEMENT).flat(circle(x, z, r, 32), 0.06);
      for (let i = 0; i < (kit.lean ? 8 : 24); i++) {
        const a = (i / (kit.lean ? 8 : 24)) * Math.PI * 2;
        const at: P2 = [x + Math.cos(a) * r * 0.86, z + Math.sin(a) * r * 0.86];
        if (i % 2) palm(kit, rand, at, between(rand, 9, 12));
        else tree(kit, rand, at, between(rand, 9, 12), "round", AUTUMN);
      }
    }
    fields(kit, concrete([0.06, 0.085, 0.055]));
    basilica(kit);
    bullet(kit);
    const at = slope(...HILL);
    hill(kit, random(65), concrete([0.055, 0.085, 0.035]), ...HILL);
    for (let i = 0; i < (kit.lean ? 0 : 130); i++) {
      const [x, z] = [HILL[0] + between(rand, -280, 280), HILL[1] + between(rand, -250, 250)];
      if (at(x, z) > 5 && at(x, z) < HILL[4] - 8)
        tree(kit, rand, [x, z], between(rand, 9, 14), "pine", AUTUMN, at(x, z) - 1);
    }
    chapel(kit);
    kit
      .of(water, { castsShadow: false, drifts: true })
      .flat(rect((SEA + 2500) / 2, 0, 2500 - SEA, 5000), 0.4);
    kit.of(brick([0.55, 0.45, 0.3])).box([SEA - 14, 0.1, 0], [28, 0.6, 5000], false);
    mountains(kit, 66, {
      from: -3.3,
      to: -1,
      r: 2150,
      high: 150,
      rock: concrete([0.08, 0.11, 0.11]),
    });
    horizon(kit, 67, 55, (x, z) => x < SEA - 100 && z > -900);
  },
};
