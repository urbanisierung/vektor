/** A funfair beside the circuit: the big wheel that one sees from everywhere, a roller coaster and a few tents. Of our own design. */
import type { V3 } from "@vektor/shell/shape";
import {
  CAST,
  DARK,
  GREY,
  type Kit,
  line,
  type Model,
  paint,
  PANE,
  STEEL,
  type Stuff,
  WHITE,
} from "../kit";

/** The wheel: metres. Its hub stands over the origin, and it turns in the plane across the line of sight. */
export const WHEEL = { radius: 32, hub: 36.5, cabins: 30, wide: 1.6 } as const;
const COLOURS = [
  paint([0.62, 0.03, 0.025], 0.35),
  paint([0.78, 0.4, 0.02], 0.35),
  paint([0.02, 0.24, 0.5], 0.35),
  paint([0.05, 0.36, 0.16], 0.35),
] as const;
const CREAM = paint([0.74, 0.68, 0.55], 0.6);
const ROPE = line([0.5, 0.52, 0.54]);
const lamps = (emissive: Stuff["emissive"]): Stuff => ({
  baseColor: [0.5, 0.5, 0.48],
  roughness: 0.5,
  emissive: emissive!,
  atNight: true,
});
/** Bulbs along the rim and the spokes. */
const BULBS = lamps([7, 4.6, 2]);
const ROSE = lamps([7, 1.2, 2.4]);

const TURN = Math.PI * 2;
const round = (r: number, a: number, z: number): V3 => [
  Math.sin(a) * r,
  WHEEL.hub + Math.cos(a) * r,
  z,
];

function wheel(kit: Kit, level: 0 | 1 | 2): void {
  const { radius, hub, cabins, wide } = WHEEL;
  const far = level === 2;
  const white = kit.of(WHITE);
  const sides = far ? 24 : level === 1 || kit.lean ? 36 : 72;
  const ring = (r: number, z: number): V3[] =>
    Array.from({ length: sides + 1 }, (_, i) => round(r, (i / sides) * TURN, z));
  for (const z of [-wide, wide]) {
    white.bars(ring(radius, z), far ? 0.5 : 0.28, far ? 0.6 : 0.42);
    if (!far) white.bars(ring(radius - 2.4, z), 0.14);
    // The light runs round outside, seen from the front and from behind.
    kit.of(BULBS).bars(ring(radius + 0.3, z * 1.12), far ? 0.3 : 0.16);
    if (!far) kit.of(ROSE).bars(ring(radius - 2.4, z * 1.12), 0.1);
  }
  for (let i = 0; i < cabins; i++) {
    const a = ((i + 0.5) / cabins) * TURN;
    for (const z of [-wide, wide]) {
      if (far) {
        if (i % 2 === 0) white.bar([0, hub, z], round(radius, a, z), 0.12);
        continue;
      }
      kit.of(ROPE).line([[0, hub, z * 1.6], round(radius, a, z)], 0.045);
      // Zigzag between the two rims.
      if (level === 0) {
        const step = TURN / cabins / 2;
        white.bar(round(radius, a - step, z), round(radius - 2.4, a, z), 0.09);
        white.bar(round(radius - 2.4, a, z), round(radius, a + step, z), 0.09);
      }
    }
    if (!far) white.bar(round(radius, a, -wide), round(radius, a, wide), 0.12);
    // Every third spoke carries lamps.
    if (i % 3 === 0 && !far)
      kit.of(BULBS).bar(round(4, a, -wide * 1.3), round(radius - 3, a, -wide * 1.14), 0.09);
    // Cabins hang upright whatever the wheel does.
    const [x, y] = round(radius, a, 0);
    const colour = kit.of(COLOURS[i % COLOURS.length]!);
    if (far) {
      colour.box([x, y - 2.5, 0], [1.9, 2.3, 1.9]);
      continue;
    }
    const n = level === 0 && !kit.lean ? 12 : 6;
    colour.lathe(
      [x, y - 3.3, 0],
      [
        [0, 0.5],
        [0.12, 0.98],
        [0.95, 1.08],
      ],
      n,
    );
    kit.of(PANE).lathe(
      [x, y - 3.3, 0],
      [
        [0.95, 1.06],
        [1.9, 1.0],
      ],
      n,
    );
    colour.lathe(
      [x, y - 3.3, 0],
      [
        [1.9, 1.12],
        [2.3, 0.75],
        [2.5, 0.02],
      ],
      n,
    );
    white.bar([x, y - 0.9, 0], [x, y, 0], 0.12);
  }
  // Hub, axle, and the legs: two a side, spread wide.
  white.bar([0, hub, -4.4], [0, hub, 4.4], 0.9, 0.9, true);
  for (const z of [-1, 1]) {
    for (const x of [-1, 1]) {
      white.bar([x * 15.5, -1.5, z * 7], [x * 0.3, hub, z * 3.4], far ? 0.8 : 0.62);
      if (!far) kit.of(CAST).box([x * 15.5, 0.1, z * 7], [2.6, 1.6, 2.6], false);
    }
    if (!far)
      for (const t of [0.3, 0.6])
        white.bar(
          [-15.5 + 15.2 * t, hub * t, z * (7 - 3.6 * t)],
          [15.5 - 15.2 * t, hub * t, z * (7 - 3.6 * t)],
          0.26,
        );
  }
  // The platform where people board.
  kit.of(CAST).box([0, 0.1, 0], [15, 1.4, 8]);
  if (far) return;
  kit.of(CREAM).box([-9.6, 2.2, -5], [3.2, 2.8, 3]);
  kit.of(COLOURS[0]).box([-9.6, 3.7, -5], [3.9, 0.25, 3.7]);
  const rail = kit.of(STEEL);
  for (const z of [-3.9, 3.9]) {
    rail.bar([-7.4, 1.9, z], [7.4, 1.9, z], 0.06);
    if (level === 0)
      for (let x = -7.4; x <= 7.5; x += 1.85) rail.bar([x, 0.8, z], [x, 1.9, z], 0.05);
  }
}

/** Where the coaster's train runs, `t` 0..1: one climb, then hills that get lower, a bend at each end. */
const ride = (t: number): V3 => {
  const a = t * TURN;
  const [x, z] = [Math.cos(a) * 58, Math.sin(a) * 19];
  const hill = Math.max(0, 1 - t * 0.85) * (0.5 - 0.5 * Math.cos(t * TURN * 4));
  const end = Math.min(1, Math.min(t, 1 - t) * 14);
  return [x, 3.2 + 19 * hill * end, z];
};
function coaster(kit: Kit, level: 0 | 1 | 2): void {
  const n = level === 0 && !kit.lean ? 120 : level === 2 ? 44 : 72;
  const red = kit.of(COLOURS[0]);
  const path = Array.from({ length: n + 1 }, (_, i) => ride(i / n));
  const across = (i: number, off: number, up: number): V3 => {
    const [a, b] = [path[(i - 1 + n) % n]!, path[(i + 1) % n]!];
    const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
    const run = Math.hypot(dx, dz) || 1;
    const p = path[i % n]!;
    return [p[0] - (dz / run) * off, p[1] + up, p[2] + (dx / run) * off];
  };
  red.bars(path, 0.5, 0.5);
  if (level < 2)
    for (const off of [-0.75, 0.75])
      kit.of(WHITE).bars(
        path.map((_, i) => across(i, off, 0.45)),
        0.14,
      );
  const gap = level === 0 ? 4 : 6;
  for (let i = 0; i < n; i += Math.max(1, Math.round((n * gap) / 260))) {
    const p = path[i]!;
    const steel = kit.of(WHITE);
    if (p[1] < 6 || level === 2) steel.bar([p[0], -1.5, p[2]], [p[0], p[1], p[2]], 0.3);
    else
      for (const off of [-1, 1]) {
        const foot = across(i, off * p[1] * 0.2, 0);
        steel.bar([foot[0], -1.5, foot[2]], [p[0], p[1], p[2]], 0.24);
      }
    if (level === 0) kit.of(GREY).bar(across(i, -0.8, 0.3), across(i, 0.8, 0.3), 0.12);
  }
  // Its station, and a train on the way up.
  kit.of(CREAM).box([44, 2.2, -17], [18, 4.4, 7], false);
  kit.of(COLOURS[2]).box([44, 5.1, -16], [20, 0.4, 10]);
  if (level === 2) return;
  for (let c = 0; c < 5; c++) {
    const i = Math.round(n * 0.07) + c * Math.max(1, Math.round(n / 110));
    kit.of(COLOURS[1]).bar(across(i, 0, 1), across(i + 1, 0, 1), 1.5, 0.9, true);
    kit.of(DARK).bar(across(i, 0, 1.5), across(i + 1, 0, 1.5), 1.2, 0.3, true);
  }
}

/** Round tents with stripes. */
function tents(kit: Kit, level: 0 | 1): void {
  const n = 16;
  for (const [x, z, r, c] of [
    [0, 0, 7, 0],
    [15, 4, 4.2, 2],
    [-14, 3, 4.6, 1],
    [25, -3, 3.6, 3],
    [-24, -2, 3.8, 0],
  ] as const) {
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i / n) * TURN, ((i + 1) / n) * TURN];
      const shape = kit.of(i % 2 ? COLOURS[c]! : CREAM);
      const at = (q: number, rr: number, y: number): V3 => [
        x + Math.cos(q) * rr,
        y,
        z + Math.sin(q) * rr,
      ];
      const out: V3 = [Math.cos((a + b) / 2), 0.6, Math.sin((a + b) / 2)];
      shape.facing([at(a, r, 3), at(b, r, 3), at(b, 0.05, 3 + r * 0.62)], out);
      shape.facing([at(a, r * 1.02, 2.4), at(b, r * 1.02, 2.4), at(b, r, 3), at(a, r, 3)], out);
      if (level === 0) kit.of(WHITE).bar(at(a, r * 0.98, -0.5), at(a, r * 0.98, 3), 0.1);
    }
    kit.of(DARK).lathe(
      [x, 0, z],
      [
        [-0.5, r * 0.5],
        [3, r * 0.5],
      ],
      10,
    );
    kit.of(BULBS).bar([x, 3 + r * 0.62, z], [x, 4.2 + r * 0.62, z], 0.16);
  }
}

const levels = (to: readonly number[], build: (kit: Kit, level: 0 | 1 | 2) => void): Model => ({
  levels: to.map((end, level) => ({ to: end, build: (kit) => build(kit, level as 0 | 1 | 2) })),
});
export const FUNFAIR: Readonly<Record<string, Model>> = {
  "big-wheel": levels([260, 700, 6000], wheel),
  coaster: levels([220, 600, 4000], coaster),
  tents: levels([200, 900], (kit, level) => tents(kit, level === 0 ? 0 : 1)),
};
