/** What makes the walls of the Stair a ruin: broken crowns, relief that throws shadows, windows, fallen stone. */
import { add, scale, sub, unit, type V3 } from "@vektor/shell";
import { luck } from "../kit/ruin";
import type { Stock } from "../kit/stock";
import { type Face, on } from "./pieces";

/**
 * A block on a wall, `deep` out of it. It reaches `back` into the wall, so that it also meets the smaller far level of the
 * wall behind it.
 */
export function block(
  stock: Stock,
  at: V3,
  face: Face,
  a: number,
  y: number,
  wide: number,
  high: number,
  deep: number,
  bevel = 0.03,
  back = 0.16,
): void {
  const mid = on(at, face, a, y, (deep - back) / 2);
  const flat = Math.abs(face.along[0]) > 0.5;
  const thick = deep + back;
  stock.box(mid, [flat ? wide : thick, high, flat ? thick : wide], 3, bevel);
}

const COURSE = 0.24;

/**
 * The broken head of a wall, on the line from `a` to `b`: single stones in courses, up to `most` high, stepped down to
 * nothing where more has fallen.
 */
export function crown(stock: Stock, a: V3, b: V3, thick: number, most: number, seed: number): void {
  const run = sub(b, a);
  const long = Math.hypot(...run);
  const t = scale(run, 1 / long);
  const side = unit([-t[2], 0, t[0]]);
  const knot = (i: number): number => luck(seed, i, 9);
  for (let s = 0, i = 0; s < long - 0.05; i++) {
    let wide = 0.28 + 0.6 * luck(seed, i);
    if (long - s - wide < 0.25) wide = long - s;
    const k = (s + wide / 2) / 1.9;
    const [n, f] = [Math.floor(k), k - Math.floor(k)];
    // One ragged line over several metres, with stones missing from it: not merlons.
    const level =
      2.4 * (knot(n) * (1 - f) + knot(n + 1) * f) - 0.65 + 0.3 * (luck(seed, i, 1) - 0.5);
    const high = most * Math.min(1, Math.max(0, level));
    for (let y = 0, r = 0; high - y > 0.09; r++) {
      const course = Math.min(high - y, COURSE * (0.75 + 0.5 * luck(r, seed)));
      const top = y + course > high - 0.09;
      const short = top ? 0.45 + 0.55 * luck(i, r, seed) : 1;
      // Upper courses break joint.
      const shift = r % 2 && !top ? 0.14 * (luck(r, i) - 0.3) : 0;
      const from = s + shift + wide * (1 - short) * luck(r, seed, i);
      const off = scale(side, 0.09 * (luck(i, r, 4) - 0.5));
      const at = (d: number): V3 => add(add(a, scale(t, d)), add(off, [0, y + course / 2, 0]));
      stock.beam(
        at(Math.max(0, from)),
        at(Math.min(long, from + wide * short - 0.015)),
        thick * (0.8 + 0.2 * luck(r, i, seed)),
        course + 0.012,
        2,
        0.055,
      );
      y += course;
    }
    s += wide;
  }
}

/** A buttress with its foot at `at` on a wall: it sets back twice on the way up, each time under a sloped stone. */
export function buttress(
  stock: Stock,
  at: V3,
  face: Face,
  high: number,
  wide: number,
  deep = 0.34,
): void {
  const stages = [
    [0, 0.46, 1],
    [0.46, 0.76, 0.72],
    [0.76, 0.97, 0.46],
  ] as const;
  for (const [from, to, part] of stages) {
    const n = Math.max(1, Math.round(((to - from) * high) / 0.55));
    const each = ((to - from) * high) / n;
    for (let i = 0; i < n; i++)
      block(
        stock,
        at,
        face,
        0.05 * (luck(high, i, part) - 0.5),
        from * high + (i + 0.5) * each,
        wide * (0.9 + 0.12 * part) - 0.05 * luck(i, wide),
        each - 0.015,
        deep * part,
        0.04,
      );
    const y = to * high;
    stock.beam(
      on(at, face, 0, y - 0.04, deep * part),
      on(at, face, 0, y + 0.42, -0.04),
      wide + 0.06,
      0.12,
      2,
      0.02,
      face.out,
    );
  }
}

/** A projecting course on small brackets, its middle at `at`, `y` its top. Only for walls above Tam's head. */
export function corbels(
  stock: Stock,
  at: V3,
  face: Face,
  long: number,
  y: number,
  deep = 0.42,
): void {
  const n = Math.max(1, Math.round(long / 1.1));
  for (let i = 0; i < n; i++) {
    // Here and there a stone of it has dropped out.
    if (luck(long, y, i) < 0.1) continue;
    block(stock, at, face, long * ((i + 0.5) / n - 0.5), y - 0.11, long / n - 0.02, 0.22, deep);
  }
  const m = Math.round(long / 0.72);
  for (let i = 0; i <= m; i++) {
    const a = (long - 0.3) * (i / m - 0.5);
    block(stock, at, face, a, y - 0.34, 0.22, 0.26, deep * 0.72, 0.04);
    block(stock, at, face, a, y - 0.56, 0.2, 0.2, deep * 0.36, 0.04);
  }
}

export interface Glazing {
  /** Lintels, sills and filling: seen from far off too. */
  stone: Stock;
  /** Jambs. */
  small: Stock;
  dark: Stock;
  wood: Stock;
}

/**
 * A window of its own kind: open and dark, walled up, or with a shutter hanging by one hinge. The wall itself is whole;
 * the depth of the surround reads as a reveal.
 */
export function window(
  { stone, small, dark, wood }: Glazing,
  at: V3,
  face: Face,
  wide: number,
  high: number,
  seed: number,
): void {
  const [w, h] = [wide / 2, high / 2];
  const lot = luck(seed, wide, 11);
  const walled = lot < 0.17;
  if (walled) {
    for (let r = 0, y = -h; r < 4; r++, y += high / 4) {
      const cut = w * (luck(seed, r) - 0.5);
      for (const [from, to] of [
        [-w, cut],
        [cut, w],
      ] as const)
        block(
          stone,
          at,
          face,
          (from + to) / 2,
          y + high / 8,
          to - from - 0.015,
          high / 4 - 0.015,
          0.05 + 0.04 * luck(r, seed, from),
          0.025,
        );
    }
  } else {
    block(dark, at, face, 0, 0, wide, high, 0.025, 0, 0);
    if (luck(seed, 3) < 0.45) block(dark, at, face, 0, 0, 0.045, high, 0.08, 0, 0);
    if (luck(seed, 4) < 0.45) block(dark, at, face, 0, h * 0.25, wide, 0.045, 0.08, 0, 0);
  }
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const long = (i + (s > 0 ? 1 : 0)) % 2 ? 0.17 : 0.27;
      block(
        small,
        at,
        face,
        s * (w + long / 2),
        -h + ((i + 0.5) * high) / 3,
        long,
        high / 3 - 0.02,
        0.2,
      );
    }
  // Lintel, a hood over it, and a sill that sticks out further than both.
  block(stone, at, face, 0, h + 0.13, wide + 0.55, 0.25, 0.25);
  block(stone, at, face, 0, h + 0.3, wide + 0.72, 0.09, 0.34, 0.025);
  if (luck(seed, 5) > 0.12) block(stone, at, face, 0, -h - 0.09, wide + 0.5, 0.17, 0.34);
  if (!walled && lot < 0.36) {
    // Hinge at one upper corner, the foot swung away under its own weight.
    const s = luck(seed, 6) < 0.5 ? -1 : 1;
    const swing = 0.16 + 0.3 * luck(seed, 7);
    const down: V3 = add(scale(face.along, s * Math.sin(swing)), [0, -Math.cos(swing), 0]);
    const across: V3 = add(scale(face.along, s * Math.cos(swing)), [0, Math.sin(swing), 0]);
    const hinge = on(at, face, s * (w + 0.02), h, 0.26);
    const boards = 3;
    for (let i = 0; i < boards; i++) {
      const from = add(hinge, scale(across, ((i + 0.5) * w) / boards));
      wood.beam(
        from,
        add(from, scale(down, high * (1 - 0.14 * luck(i, seed)))),
        w / boards - 0.012,
        0.045,
        1.5,
        0.008,
        face.out,
      );
    }
    for (const d of [0.18, 0.78]) {
      const from = add(add(hinge, scale(down, d * high)), scale(face.out, 0.035));
      wood.beam(from, add(from, scale(across, w)), 0.07, 0.03, 1.5, 0.006, face.out);
    }
  }
}

/**
 * Where the facing has come away and the wall is open: a ragged dark hole, broken stones round its edge, a few hanging in.
 */
export function breach(
  { stone, dark }: Glazing,
  at: V3,
  face: Face,
  wide: number,
  high: number,
  seed: number,
): void {
  const rows = Math.round(high / 0.3);
  const each = high / rows;
  for (let r = 0; r < rows; r++) {
    // Widest a little below the middle.
    const bulge = Math.sin((Math.PI * (r + 0.8)) / (rows + 1.2));
    const half = (wide / 2) * bulge * (0.7 + 0.5 * luck(seed, r));
    const mid = 0.3 * (luck(seed, r, 1) - 0.5);
    const y = (r + 0.5) * each - high / 2;
    block(dark, at, face, mid, y, 2 * half, each + 0.01, 0.03, 0, 0);
    for (const s of [-1, 1]) {
      const long = 0.25 + 0.35 * luck(r, s, seed);
      const deep = 0.07 + 0.16 * luck(seed, s, r);
      block(stone, at, face, mid + s * (half + long / 2 - 0.08), y, long, each - 0.03, deep, 0.05);
    }
  }
  for (const [y, long] of [
    [high / 2 + 0.1, wide * 0.55],
    [-high / 2 - 0.1, wide * 0.7],
  ] as const)
    block(stone, at, face, 0, y, long, 0.2, 0.2, 0.05);
}

/** A squared stone lying as it fell, its middle at `at`. */
export function fallen(stock: Stock, at: V3, size: number, seed: number): void {
  const a = luck(seed, 1) * Math.PI * 2;
  const long = scale(
    [Math.cos(a), 0.5 * (luck(seed, 2) - 0.5), Math.sin(a)],
    size * (0.7 + 0.5 * luck(seed, 3)),
  );
  stock.beam(
    sub(at, long),
    add(at, long),
    size * (0.9 + 0.5 * luck(seed, 4)),
    size * (0.6 + 0.4 * luck(seed, 5)),
    2,
    size * 0.14,
    unit([luck(seed, 6) - 0.5, 1, luck(seed, 7) - 0.5]),
  );
}
