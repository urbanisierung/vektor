/**
 * What the desert circuit has that no other has: masts with floodlights, roofs of cloth over pits and stands, a lookout tower with sails,
 * and at the horizon a refinery and a town. All of our own design. Most of it is made to be seen at night.
 */
import type { P2, V3 } from "@vektor/shell/shape";
import {
  cast,
  DARK,
  glass,
  GREY,
  type Kit,
  type Model,
  paint,
  sheet,
  STEEL,
  type Stuff,
  WHITE,
} from "../kit";
import { MAST } from "../places";
import { BAY, dice } from "../plan";
import { LEVEL } from "./pits-garage";

type Level = 0 | 1 | 2;
const TURN = Math.PI * 2;

const POLE = paint([0.42, 0.44, 0.46], 0.5, 0.6);
const LAMP: Stuff = { baseColor: [0.6, 0.62, 0.64], atNight: true, emissive: [26, 27, 28] };
/** Cloth under light from below; it glows a little. */
const CLOTH: Stuff = {
  baseColor: [0.74, 0.72, 0.67],
  roughness: 0.8,
  lit: true,
  atNight: true,
  emissive: [0.62, 0.6, 0.56],
};
/** Sand plaster in the light of lamps at its foot. */
const PLASTER: Stuff = {
  ...cast([0.62, 0.55, 0.44]),
  lit: true,
  atNight: true,
  emissive: [0.5, 0.4, 0.26],
};
/** For `Shape.lamp` alone: a pixel at least, so that one sees them over kilometres. */
const far = (emissive: [number, number, number]): Stuff => ({
  lines: true,
  baseColor: [0.4, 0.4, 0.4],
  atNight: true,
  emissive,
});
const WARM = far([15, 9, 4]);
const COLD = far([13, 14, 15]);
const RED = far([15, 0.6, 0.3]);
const FIRE: Stuff = { baseColor: [0.5, 0.2, 0.05], emissive: [20, 7, 1.3] };

/** A tapered pole and a frame of two rows of lamps, tilted down at the road. */
const mast =
  (level: Level) =>
  (kit: Kit): void => {
    const { height, over } = MAST;
    const pole = kit.of(POLE);
    if (level < 2) {
      pole.lathe(
        [0, 0, 0],
        [
          [-0.5, 0.27],
          [9, 0.2],
          [height + 0.9, 0.12],
        ],
        level ? 5 : 8,
      );
      pole.bar([0, height + 0.4, 0], [0, height + 0.4, -over], 0.12);
      if (!level) kit.of(DARK).box([0, 1.1, 0.3], [0.4, 0.8, 0.24]);
    } else pole.bar([0, -0.5, 0], [0, height, 0], 0.3);
    // The back of the frame, and lamps before it.
    const dark = kit.of(DARK);
    const lamp = kit.of(LAMP);
    const rows = level < 2 ? 2 : 1;
    for (let r = 0; r < rows; r++) {
      const y = height + (rows > 1 ? r * 0.85 - 0.1 : 0.3);
      dark.bar([-1.75, y, -over + 0.16], [1.75, y, -over + 0.16], 0.16, 0.5, true);
      const n = level === 0 ? 4 : 1;
      for (let i = 0; i < n; i++) {
        const x = n > 1 ? (i - 1.5) * 0.88 : 0;
        const [w, h] = [n > 1 ? 0.37 : 1.7, rows > 1 ? 0.33 : 0.8];
        // It looks at the road: along -z and down.
        lamp.face([
          [x + w, y - h, -over + 0.12],
          [x - w, y - h, -over + 0.12],
          [x - w, y + h, -over - 0.24],
          [x + w, y + h, -over - 0.24],
        ]);
      }
    }
  };

/** Cloth drawn up to a point over a rectangle: middle, half its size, its edge's height and that of the point. */
function tent(kit: Kit, x: number, z: number, [w, d]: P2, y: number, top: number, n: number): void {
  const rows: V3[][] = [];
  for (let k = 0; k <= n; k++)
    rows.push(
      Array.from({ length: n + 1 }, (_, i): V3 => {
        const [a, b] = [(i / n) * 2 - 1, (k / n) * 2 - 1];
        // Steep at the ring, flat towards the ropes; edges sag between their corners.
        const r = Math.min(1, Math.hypot(a, b) / (1 + 0.41 * Math.abs(a * b)));
        const sag = 0.5 * (1 - Math.max(a * a, b * b) * Math.min(a * a, b * b));
        return [x + a * w, y - sag + (top - y) * (1 - r) ** 1.9, z + b * d];
      }),
    );
  const cloth = kit.of(CLOTH);
  for (let k = 0; k < n; k++)
    for (let i = 0; i < n; i++) {
      const [p, q, r, s] = [rows[k]![i]!, rows[k]![i + 1]!, rows[k + 1]![i + 1]!, rows[k + 1]![i]!];
      cloth.facing([p, q, r], [0, 1, 0]);
      cloth.facing([p, r, s], [0, 1, 0]);
    }
  kit.of(STEEL).bar([x, y, z], [x, top + 1.1, z], 0.12);
}
const tents = (
  across: readonly number[],
  half: P2,
  z: number,
  y: number,
  top: number,
  castsShadow = false,
): Model => ({
  levels: ([8, 6, 4] as const).map((n, level) => ({
    to: [160, 500, 3500][level]!,
    build(kit: Kit) {
      for (const x of across) tent(kit, x, z, half, y, top, kit.lean ? Math.max(4, n - 2) : n);
    },
  })),
  castsShadow,
});

/** The lookout: a round tower of lit floors, and three sails that wind up around its mast. */
export const SAILS = { radius: 7.5, floors: 9, storey: 4.1, top: 66 } as const;
const tower =
  (level: Level) =>
  (kit: Kit): void => {
    const { radius, floors, storey, top } = SAILS;
    const sides = ([40, 24, 12] as const)[level] >> (kit.lean ? 1 : 0);
    const roof = floors * storey + 5;
    const ring = (r: number): P2[] =>
      Array.from({ length: sides }, (_, i): P2 => {
        const a = (i / sides) * TURN;
        return [Math.cos(a) * r, Math.sin(a) * r];
      });
    // A foot of plaster, its battered wall lit from the ground.
    kit.of(PLASTER).walls(ring(radius + 4.5), { from: -3, to: 5, into: ring(radius + 2.6) });
    const panes = kit.of(glass);
    const white = kit.of(WHITE);
    if (level === 2) panes.walls(ring(radius), { from: 5, to: roof });
    const highest = level < 2 ? floors : -1;
    for (let f = 0; f <= highest; f++) {
      const y = 5 + f * storey;
      // The floors lie like leaves, each a little out of the middle.
      const [dx, dz] = [Math.cos(f * 0.7) * 1.1, Math.sin(f * 0.7) * 1.1];
      const slab = ring(radius + 1.7).map(([x, z]): P2 => [x + dx, z + dz]);
      white.walls(slab, { from: y - 0.22, to: y + 0.2, bottom: true });
      if (f < floors)
        panes.walls(ring(radius), { from: y + 0.2, to: y + storey - 0.22, top: false });
      if (level === 0 && f > 0 && f <= floors)
        kit.of(STEEL).bars(
          [...slab, slab[0]!].map(([x, z]): V3 => [x * 0.985, y + 1.25, z * 0.985]),
          0.07,
        );
    }
    // Sails: each a sheet between a line up the mast and a curve that starts at the roof's edge.
    const steps = ([14, 9, 5] as const)[level];
    const cloth = kit.of(CLOTH);
    for (let k = 0; k < 3; k++) {
      const start = (k / 3) * TURN;
      const outer = (t: number): V3 => {
        const a = start + t * 2.5;
        const r = (radius + 5.2) * (1 - t) ** 0.72 + 0.35;
        return [
          Math.cos(a) * r,
          roof - 9 * (1 - t) ** 3 + (top - roof) * t ** 1.15,
          Math.sin(a) * r,
        ];
      };
      const inner = (t: number): V3 => {
        const a = start + 0.95 + t * 1.8;
        const r = (radius + 0.6) * (1 - t) ** 1.5 + 0.3;
        return [Math.cos(a) * r, roof + 1 + (top - roof - 1) * t ** 0.95, Math.sin(a) * r];
      };
      for (let i = 0; i < steps; i++) {
        const [a, b] = [i / steps, (i + 1) / steps];
        const quad = [outer(a), outer(b), inner(b), inner(a)];
        cloth.face([quad[0]!, quad[1]!, quad[2]!]);
        cloth.face([quad[0]!, quad[2]!, quad[3]!]);
        cloth.face([quad[2]!, quad[1]!, quad[0]!]);
        cloth.face([quad[3]!, quad[2]!, quad[0]!]);
      }
      kit.of(WHITE).bars(
        Array.from({ length: steps + 1 }, (_, i) => outer(i / steps)),
        0.22,
      );
    }
    white.bar([0, roof - 1, 0], [0, top + 7, 0], 0.5);
    kit.of(RED).lamp([0, top + 7.4, 0], 0.35);
  };

/** Columns, tanks and two flares, some 500 m wide: made to stand a mile away. */
function refinery(kit: Kit, level: Level): void {
  const roll = dice(41);
  const [steel, white, grey] = [
    kit.of(paint([0.34, 0.34, 0.33], 0.55, 0.5)),
    kit.of(paint([0.6, 0.58, 0.54], 0.6)),
    kit.of(GREY),
  ];
  const sides = level === 0 ? 14 : 8;
  const lamps = [kit.of(WARM), kit.of(WARM), kit.of(COLD)];
  const lamp = (at: V3): void => void lamps[Math.floor(roll() * 3)]!.lamp(at, 0.5);
  for (let i = 0; i < 9; i++) {
    const [x, z] = [-110 + i * 27 + roll() * 9, -20 + roll() * 60];
    const [high, r] = [24 + roll() ** 2 * 46, 1.4 + roll() * 2.2];
    steel.lathe(
      [x, 0, z],
      [
        [-3, r],
        [high * 0.6, r],
        [high * 0.62, r * 0.75],
        [high, r * 0.75],
        [high + 1.4, 0.1],
      ],
      sides,
    );
    for (let y = 6; y < high; y += 5.5) {
      const a = y * 1.3;
      lamp([x + Math.cos(a) * (r + 1), y, z - Math.abs(Math.sin(a)) * (r + 1)]);
      if (level === 0) grey.box([x, y - 1, z], [r * 2 + 2.4, 0.2, r * 2 + 2.4]);
    }
  }
  // Racks of pipes and a frame of floors between the columns.
  for (const [x, w, h] of [
    [-60, 46, 19],
    [40, 60, 14],
    [96, 30, 25],
  ] as const) {
    for (let y = 4.5; y <= h; y += 4.8) {
      grey.box([x, y, 6], [w, 0.5, 12]);
      for (let k = 0; k < w / 9; k++) lamp([x - w / 2 + roll() * w, y + 2.2, -0.6]);
    }
    for (let k = 0; k <= 6; k++)
      steel.bar([x - w / 2 + (k * w) / 6, -2, 0.5], [x - w / 2 + (k * w) / 6, h, 0.5], 0.5);
  }
  for (const z of [-34, -32.4, -30.8]) steel.bar([-250, 3.4, z], [250, 3.4, z], 0.7);
  for (let i = 0; i < 11; i++) {
    const [x, z, r] = [140 + (i % 4) * 34, 10 + Math.floor(i / 4) * 40, 12 + roll() * 3];
    white.lathe(
      [x, 0, z],
      [
        [-2, r],
        [11, r],
        [12.4, 0.2],
      ],
      sides * 2,
    );
    lamp([x, 13, z - r]);
  }
  for (let i = 0; i < (level === 0 ? 60 : 36); i++)
    lamp([-245 + roll() * 490, 7 + roll() * 2, -45 + roll() * 110]);
  for (const [x, high] of [
    [-205, 62],
    [-168, 47],
  ] as const) {
    steel.bar([x, -3, 30], [x, high, 30], 1.1);
    for (const side of [-1, 1]) steel.bar([x + side * 14, 0, 30], [x, high * 0.8, 30], 0.2);
    // The flame leans with the wind.
    const fire = kit.of(FIRE);
    let base: V3[] = [];
    [1.1, 2.3, 1.9, 0.9, 0.1].forEach((r, i) => {
      const [cx, y] = [x + i * i * 0.55, high + 0.6 + i * 2.5];
      const ring = Array.from({ length: 7 }, (_, k): V3 => {
        const a = (k / 6) * TURN;
        return [cx + Math.cos(a) * r, y + Math.sin(a * 2 + i) * 0.5, 30 + Math.sin(a) * r];
      });
      for (let k = 0; k < 6 && base.length; k++)
        fire.facing(
          [base[k]!, base[k + 1]!, ring[k + 1]!, ring[k]!],
          [Math.cos(((k + 0.5) / 6) * TURN), 0, Math.sin(((k + 0.5) / 6) * TURN)],
        );
      base = ring;
    });
  }
}

/** A town at the coast: a line of towers and the lights of its streets, four kilometres long. It is meant for eight kilometres away. */
function town(kit: Kit): void {
  const roll = dice(97);
  const walls = kit.of({ ...glass, baseColor: [0.6, 0.62, 0.65], emissive: [0.9, 0.8, 0.62] });
  for (let i = 0; i < 34; i++) {
    const middle = (roll() + roll() + roll()) / 1.5 - 1;
    const x = middle * 1900;
    const high = 28 + 150 * roll() ** 2.2 * (1 - Math.abs(middle));
    const w = 22 + roll() * 22;
    const [a, z] = [w / 2, roll() * 500];
    const feet: P2[] = [
      [x - a, z - a],
      [x + a, z - a],
      [x + a, z + a],
      [x - a, z + a],
    ];
    // One in four grows narrower, one has a slanting top.
    const into =
      i % 4 === 0 ? feet.map(([p, q]): P2 => [x + (p - x) * 0.55, z + (q - z) * 0.7]) : feet;
    walls.walls(feet, { from: -30, to: high, into });
    if (high > 90) kit.of(RED).lamp([x, high + 6, z], 1.6);
  }
  const [warm, cold] = [kit.of(WARM), kit.of(COLD)];
  for (let i = 0; i < (kit.lean ? 110 : 240); i++) {
    const at: V3 = [(roll() * 2 - 1) * 2300, 4 + roll() * 14, roll() * 900 - 200];
    (i % 5 ? warm : cold).lamp(at, 1.3);
  }
}

/** A pipeline on low feet, 60 m of it. */
function pipeline(kit: Kit): void {
  const steel = kit.of(sheet([0.5, 0.5, 0.5]));
  for (const z of [0, 1.3])
    steel.pipe(
      [
        [-30, 1.15, z],
        [30, 1.15, z],
      ],
      0.42,
      kit.lean ? 5 : 8,
    );
  for (let x = -27; x <= 27; x += 9) kit.of(DARK).box([x, 0.2, 0.65], [0.4, 1.4, 2.6]);
}

export const GULF: Readonly<Record<string, Model>> = {
  "light-mast": {
    levels: [
      { to: 90, build: mast(0) },
      { to: 320, build: mast(1) },
      { to: 5000, build: mast(2) },
    ],
    castsShadow: false,
  },
  "tent-pits": tents([-4.5, 4.5], [4.5, 9], 6.4, LEVEL.roof + 0.7, 19.6),
  "tent-main": tents([0], [BAY / 2, 9.6], 16, 21, 28),
  "tent-roofed": tents([0], [BAY / 2, 8.8], 10.4, 14.8, 21),
  "sail-tower": {
    levels: [
      { to: 260, build: tower(0) },
      { to: 800, build: tower(1) },
      { to: 6000, build: tower(2) },
    ],
  },
  refinery: {
    levels: [
      { to: 1200, build: (kit) => refinery(kit, 0) },
      { to: 9000, build: (kit) => refinery(kit, 1) },
    ],
    castsShadow: false,
  },
  town: { levels: [{ to: 30000, build: town }], castsShadow: false },
  pipeline: { levels: [{ to: 2500, build: pipeline }], castsShadow: false },
};
