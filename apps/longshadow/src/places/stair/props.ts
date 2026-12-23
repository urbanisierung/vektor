/** Who lives here: Sister Halla writes "Same." into the weather report every day, and has for twenty-three years. */
import { add, scale, sub, type V3 } from "@vektor/shell";
import { luck } from "../kit/ruin";
import type { Stock } from "../kit/stock";
import { proud, SOUTH, WESTWARD } from "./pieces";

export interface Stocks {
  wood: Stock;
  linen: Stock;
  iron: Stock;
  bronze: Stock;
  /** Dark covers. */
  dark: Stock;
}

/** `at`: the middle of the floor under it. It looks toward `back` (1: its back is south). */
function chair({ wood }: Stocks, at: V3, back: 1 | -1): void {
  const p = (x: number, y: number, z: number): V3 => add(at, [x, y, z * back]);
  for (const x of [-0.19, 0.19]) {
    wood.beam(p(x, 0, -0.18), p(x, 0.45, -0.18), 0.045, 0.045, 1);
    wood.beam(p(x, 0, 0.19), p(x * 0.95, 0.98, 0.24), 0.045, 0.045, 1);
  }
  wood.box(p(0, 0.46, 0), [0.46, 0.045, 0.44], 1);
  for (const y of [0.68, 0.9]) wood.box(p(0, y, 0.228), [0.38, 0.08, 0.025], 1);
  wood.box(p(0, 0.2, -0.18), [0.38, 0.035, 0.03], 1);
}

/** A long writing desk, and on it one stack of paper for each year, all the same. */
export function desk(s: Stocks, at: V3): void {
  const top = 0.86;
  for (let i = 0; i < 4; i++)
    s.wood.box(add(at, [-0.42 + 0.28 * i, top - 0.03, 0]), [0.27, 0.06, 7.2], 1.5);
  for (let z = -3.4; z <= 3.5; z += 1.7)
    for (const x of [-0.46, 0.46])
      s.wood.beam(add(at, [x, 0, z]), add(at, [x, top - 0.06, z]), 0.09, 0.09, 1);
  for (const x of [-0.46, 0.46]) s.wood.box(add(at, [x, top - 0.14, 0]), [0.04, 0.1, 6.9], 1.5);
  for (let i = 0; i < 23; i++) {
    const z = -3.3 + i * 0.262;
    const high = 0.13;
    s.linen.box(add(at, [-0.3, top + high / 2, z]), [0.3, high, 0.215], 1, 0.004);
    s.dark.box(add(at, [-0.3, top + high + 0.006, z]), [0.31, 0.012, 0.225], 1, 0.002);
  }
  // Today's sheet, the ink, the pen.
  s.linen.box(add(at, [0.22, top + 0.004, 1.1]), [0.3, 0.006, 0.42], 1, 0);
  s.iron.box(add(at, [0.2, top + 0.01, 1.04]), [0.09, 0.002, 0.012], 1, 0);
  s.iron.lathe(
    add(at, [0.3, top, 0.72]),
    [
      [0, 0.055],
      [0.07, 0.05],
      [0.09, 0.022],
      [0.1, 0.028],
      [0.1, 0.001],
    ],
    12,
    1,
  );
  s.linen.beam(add(at, [0.3, top + 0.07, 0.72]), add(at, [0.42, top + 0.3, 0.6]), 0.03, 0.006, 1);
  chair(s, add(at, [0.66, 0, 1.1]), 1);
}

/** Open shelf with the bound reports, a volume a season, spines to both sides. */
export function shelf(s: Stocks, at: V3): void {
  for (const x of [-1, -0.33, 0.33, 1])
    s.wood.box(add(at, [x * 0.97, 1.05, 0]), [0.06, 2.1, 0.6], 1.5);
  for (let r = 0; r < 5; r++) s.wood.box(add(at, [0, 0.05 + r * 0.51, 0]), [2, 0.05, 0.6], 1.5);
  for (let r = 0; r < 4; r++) {
    for (let x = -0.9, i = 0; x < 0.9; i++) {
      const thick = 0.045 + 0.04 * luck(r, i);
      const high = 0.3 + 0.12 * luck(i, r, 1);
      const lean = luck(r, i, 2) < 0.08 ? 0.09 : 0;
      const cover = [s.dark, s.wood, s.iron, s.wood][Math.floor(4 * luck(i, r, 3))]!;
      const foot = add(at, [x, 0.075 + r * 0.51, 0]);
      for (const z of [-0.14, 0.14]) {
        const from = add(foot, [0, 0, z]);
        cover.beam(
          from,
          add(from, [lean, high, 0]),
          0.22 + 0.04 * luck(i, z),
          thick,
          1,
          0.012,
          [1, 0, 0],
        );
        if (luck(r, i, z) < 0.7)
          s.linen.box(
            add(from, [lean * 0.7, high * 0.7, z * 0.9]),
            [thick * 0.7, 0.05, 0.006],
            1,
            0,
          );
      }
      x += thick + lean + 0.006;
    }
  }
}

export function bed(s: Stocks, at: V3): void {
  for (const x of [-1.05, 1.05])
    for (const z of [-0.74, 0.74])
      s.wood.beam(add(at, [x, 0, z]), add(at, [x, x < 0 ? 0.9 : 0.55, z]), 0.09, 0.09, 1);
  for (const z of [-0.74, 0.74]) s.wood.box(add(at, [0, 0.22, z]), [2.1, 0.16, 0.06], 1.5);
  s.wood.box(add(at, [-1.05, 0.55, 0]), [0.05, 0.4, 1.42], 1.5);
  s.linen.box(add(at, [0, 0.33, 0]), [2.04, 0.18, 1.44], 1, 0.06);
  s.linen.box(add(at, [-0.72, 0.47, 0]), [0.38, 0.12, 0.8], 1, 0.05);
  s.dark.box(add(at, [0.3, 0.43, 0]), [1.45, 0.06, 1.48], 1, 0.025);
}

/** Seven pairs in a row, each a little more worn than the next. `at`: the foot of the wall they stand along. */
export function sandals(s: Stocks, at: V3): void {
  for (let i = 0; i < 7; i++)
    for (const side of [-0.075, 0.075]) {
      const foot = add(at, [0.16, 0.012, i * 0.38 + side]);
      s.wood.box(foot, [0.27 - 0.008 * i, 0.028 - 0.002 * i, 0.105], 0.5, 0.012);
      for (const lean of [-0.05, 0.05])
        s.dark.beam(
          add(foot, [-0.03, 0.02, lean]),
          add(foot, [0.05, 0.065, 0]),
          0.018,
          0.008,
          1,
          0,
        );
    }
}

/** Split logs against a wall that faces west, ends out. */
export function firewood(s: Stocks, wall: V3, long: number): void {
  for (let r = 0; r < 8; r++) {
    const n = Math.floor(long / 0.17) - (r % 2) - (r > 5 ? 6 : 0);
    for (let i = 0; i < n; i++) {
      const a = -long / 2 + 0.17 * i + (r % 2) * 0.085 + (r > 5 ? 0.5 : 0);
      proud(
        s.wood,
        wall,
        WESTWARD,
        a,
        0.08 + 0.147 * r,
        0.155,
        0.15,
        0.26 + 0.04 * luck(r, i),
        0.05,
      );
    }
  }
}

/** A sagging line from a to b with cloths on it. */
export function line(s: Stocks, a: V3, b: V3, sag: number, n: number, wide: number, high: number) {
  const at = (t: number): V3 => [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t),
    a[2] + (b[2] - a[2]) * t,
  ];
  for (let i = 0; i < 24; i++) s.dark.beam(at(i / 24), at((i + 1) / 24), 0.015, 0.015, 1, 0);
  const run = Math.hypot(b[0] - a[0], b[2] - a[2]);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.6) / (n + 0.2);
    const half = wide / run / 2;
    const [p, q] = [at(t - half), at(t + half)];
    const drop = high * (0.75 + 0.35 * luck(i, n));
    const swing = 0.14 * (luck(i, n, 2) - 0.3);
    const low = (v: V3): V3 => [v[0] + swing * 0.4, v[1] - drop, v[2] + swing];
    // Folds: the lower hem waves in and out.
    const rows = [1, 0.66, 0.33, 0].map((down) =>
      Array.from({ length: 7 }, (_, k): V3 => {
        const [u, f] = [add(p, scale(sub(q, p), k / 6)), 0.14 * Math.sin(k * 2.4 + i * 3) * down];
        const hem = 1 - 0.14 * down * luck(i, k);
        const v = add(u, scale(sub(low(u), u), down * hem));
        return [v[0], v[1], v[2] + f * Math.min(1, high * 2)];
      }),
    );
    s.linen.grid(rows, (r, k) => [k, r]);
    s.linen.grid(rows.toReversed(), (r, k) => [k, r]);
  }
}

/** On top of the tower, where the day is measured. `at`: the middle of the platform's walking level. */
export function instruments(s: Stocks, at: V3): void {
  // Her chair, the only one, at the parapet.
  chair(s, add(at, [-0.3, 0, -2.45]), 1);
  // Rain gauge: a funnel on a can on three legs.
  const rain = add(at, [1.7, 0, -1.9]);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    s.iron.beam(
      add(rain, [Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3]),
      add(rain, [0, 0.55, 0]),
      0.035,
      0.035,
      1,
    );
  }
  s.bronze.lathe(
    rain,
    [
      [0.45, 0.01],
      [0.47, 0.13],
      [0.95, 0.13],
      [1.0, 0.16],
      [1.14, 0.24],
      [1.17, 0.24],
      [1.15, 0.21],
      [1.02, 0.02],
    ],
    20,
    1,
  );
  // The vane, with the four quarters under it.
  const vane = add(at, [-2.6, 0, -2.3]);
  s.iron.beam(vane, add(vane, [0, 2.9, 0]), 0.07, 0.07, 1);
  for (const [x, z] of [
    [0.45, 0],
    [0, 0.45],
  ] as const) {
    s.iron.beam(add(vane, [-x, 2.25, -z]), add(vane, [x, 2.25, z]), 0.03, 0.03, 1);
    for (const e of [-1, 1]) s.bronze.box(add(vane, [e * x, 2.25, e * z]), [0.1, 0.12, 0.1], 1);
  }
  s.iron.beam(add(vane, [-0.55, 2.85, 0.25]), add(vane, [0.55, 2.85, -0.25]), 0.04, 0.04, 1);
  s.bronze.beam(add(vane, [-0.75, 2.85, 0.34]), add(vane, [-0.35, 2.85, 0.16]), 0.02, 0.36, 1);
  s.bronze.beam(add(vane, [0.45, 2.85, -0.2]), add(vane, [0.72, 2.85, -0.33]), 0.02, 0.08, 1);
  // The thermometer board in its louvred hood, and cups that turn with the wind.
  const post = add(at, [2.75, 0, -0.9]);
  s.wood.beam(post, add(post, [0, 1.25, 0]), 0.09, 0.09, 1);
  s.wood.box(add(post, [0, 1.55, 0]), [0.1, 0.75, 0.55], 1);
  for (let i = 0; i < 7; i++)
    s.linen.box(add(post, [-0.1, 1.25 + 0.1 * i, 0]), [0.1, 0.025, 0.55], 1, 0);
  s.wood.box(add(post, [-0.05, 1.98, 0]), [0.32, 0.06, 0.68], 1);
  proud(s.linen, post, SOUTH, 0, 1.55, 0.09, 0.62, 0.3, 0);
  proud(s.iron, post, SOUTH, 0, 1.55, 0.02, 0.5, 0.32, 0);
  proud(s.bronze, post, SOUTH, 0, 1.3, 0.05, 0.07, 0.34, 0.015);
}

/**
 * The hall: a board floor, tie beams under the roof, the lantern where the simulation has its light, and above the desk
 * the latest reports pinned up, every one alike.
 */
export function hall(s: Stocks): void {
  for (let x = -20.2, i = 0; x < -12.85; x += 0.3, i++)
    s.wood.box([x + 0.14, 0.108, 0.85], [0.29, 0.016 + 0.006 * luck(i), 16.1], 1.5, 0.004);
  for (const z of [-5.2, -2.2, 3.4, 6.4]) {
    s.wood.box([-16.5, 5.15, z], [7.6, 0.3, 0.26], 2, 0.04);
    s.wood.beam([-16.5, 5.2, z], [-16.5, 9.9, z], 0.2, 0.2, 2, 0.03);
    for (const x of [-1, 1]) {
      s.wood.beam([-16.5, 5.4, z], [-16.5 + x * 2.3, 7.7, z], 0.15, 0.15, 2, 0.02);
      s.wood.beam(
        [-20.2 + (x > 0 ? 7.4 : 0), 4.1, z],
        [-19 + (x > 0 ? 5 : 0), 5.1, z],
        0.15,
        0.15,
        2,
      );
    }
  }
  const lamp: V3 = [-16, 2.6, 0.5];
  s.iron.beam(add(lamp, [0, 0.2, 0]), [-16, 5.05, 0.5], 0.02, 0.02, 1);
  s.iron.beam([-16.5, 5.0, 0.5], [-16, 5.05, 0.5], 0.06, 0.06, 1);
  s.bronze.lathe(
    lamp,
    [
      [-0.2, 0.01],
      [-0.18, 0.13],
      [-0.14, 0.15],
    ],
    8,
    1,
  );
  s.bronze.lathe(
    lamp,
    [
      [0.14, 0.17],
      [0.22, 0.08],
      [0.27, 0.01],
    ],
    8,
    1,
  );
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.78;
    const [x, z] = [Math.sin(a) * 0.13, Math.cos(a) * 0.13];
    s.iron.beam(add(lamp, [x, -0.15, z]), add(lamp, [x, 0.15, z]), 0.018, 0.018, 1, 0);
  }
  s.linen.box(lamp, [0.07, 0.17, 0.07], 1, 0.02);
  // Sheets on the west wall, in rows; one word on each, in the same spot.
  for (let r = 0; r < 4; r++)
    for (let i = 0; i < 17; i++) {
      const sheet: V3 = [-20.18, 1.35 + r * 0.42 + 0.012 * luck(r, i), -2.9 + i * 0.3];
      s.linen.box(sheet, [0.012, 0.34, 0.24], 1, 0);
      s.iron.box(add(sheet, [0.008, 0.02, 0]), [0.004, 0.022, 0.09], 1, 0);
      s.iron.box(add(sheet, [0.008, 0.14, 0]), [0.012, 0.02, 0.02], 1, 0);
    }
}

/** A bench along a wall that faces north. */
export function bench(s: Stocks, at: V3, long: number): void {
  s.wood.box(add(at, [0, 0.44, -0.16]), [long, 0.07, 0.3], 1.5);
  for (const x of [-0.42, 0, 0.42])
    s.wood.box(add(at, [x * long, 0.21, -0.16]), [0.08, 0.42, 0.24], 1);
}

const ring = (y: number, r: number) => [y, r] as const;

/** A narrow water butt of staves and two hoops, flat enough not to be in the way. */
export function butt(s: Stocks, at: V3): void {
  s.wood.lathe(
    at,
    [ring(0, 0.13), ring(0.45, 0.16), ring(0.9, 0.135), ring(0.9, 0.11), ring(0.8, 0.01)],
    14,
    1,
  );
  for (const [y, r] of [
    [0.16, 0.148],
    [0.74, 0.153],
  ] as const)
    s.iron.lathe(
      at,
      [ring(y - 0.03, r - 0.012), ring(y, r + 0.012), ring(y + 0.03, r - 0.012)],
      14,
      1,
    );
}
