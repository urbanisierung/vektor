/**
 * The painted body as one skin: cross sections of core, airbox and sidepods, melted into each other. In a section the half width is a
 * function of the height, so a place seen from the side (z, y) is one place on the skin and in the livery's picture.
 * Axes of the car: x right, y up, z back, metres from the centre of mass; `h` is a height over the ground.
 */
import type { V3 } from "@vektor/shell";
import type { P2 } from "@vektor/shell/shape";
import { ISLAND } from "./atlas";

/** The ground below the centre of mass at rest. */
export const GROUND = -0.295;

type Rows = readonly (readonly number[])[];

/** Smooth curves through the columns of `rows` over the first one, without overshoot. */
export function curves(rows: Rows): (x: number, out?: number[]) => number[] {
  const wide = rows[0]!.length - 1;
  const n = rows.length;
  const slopes = rows.map(() => Array.from({ length: wide }, () => 0));
  for (let c = 0; c < wide; c++) {
    const of = (i: number): number => rows[i]![c + 1]!;
    const chord = (i: number): number => (of(i + 1) - of(i)) / (rows[i + 1]![0]! - rows[i]![0]!);
    for (let i = 0; i < n; i++) {
      if (i === 0 || i === n - 1) slopes[i]![c] = n > 1 ? chord(Math.min(i, n - 2)) : 0;
      else {
        const [a, b] = [chord(i - 1), chord(i)];
        slopes[i]![c] = a * b <= 0 ? 0 : (2 * a * b) / (a + b);
      }
    }
  }
  return (x, out = []) => {
    let i = 0;
    while (i < n - 2 && x > rows[i + 1]![0]!) i++;
    const [p, q] = [rows[i]!, rows[i + 1]!];
    const step = q[0]! - p[0]!;
    const t = Math.min(1, Math.max(0, (x - p[0]!) / step));
    const [t2, t3] = [t * t, t * t * t];
    for (let c = 0; c < wide; c++)
      out[c] =
        (2 * t3 - 3 * t2 + 1) * p[c + 1]! +
        (t3 - 2 * t2 + t) * step * slopes[i]![c]! +
        (3 * t2 - 2 * t3) * q[c + 1]! +
        (t3 - t2) * step * slopes[i + 1]![c]!;
    return out;
  };
}

/** Survival cell, nose and gearbox: z, half width, h of top, widest place and bottom, squareness above and below. */
const core = curves([
  [-2.7, 0.035, 0.262, 0.236, 0.212, 2, 2],
  [-2.66, 0.07, 0.285, 0.24, 0.2, 2.1, 2],
  [-2.55, 0.094, 0.318, 0.255, 0.196, 2.3, 2.2],
  [-2.2, 0.122, 0.4, 0.31, 0.215, 2.6, 2.5],
  [-1.84, 0.156, 0.484, 0.375, 0.245, 2.8, 2.8],
  [-1.4, 0.2, 0.572, 0.43, 0.245, 3, 2.8],
  [-1.0, 0.25, 0.636, 0.46, 0.21, 3, 2.6],
  [-0.68, 0.295, 0.668, 0.48, 0.15, 3.1, 2.5],
  [-0.3, 0.335, 0.695, 0.5, 0.1, 3.6, 2.5],
  [0.1, 0.345, 0.715, 0.5, 0.09, 3.8, 2.5],
  [0.36, 0.33, 0.705, 0.48, 0.08, 3.2, 2.5],
  [0.8, 0.27, 0.62, 0.4, 0.08, 2.6, 2.5],
  [1.3, 0.19, 0.5, 0.32, 0.08, 2.4, 2.5],
  [1.8, 0.115, 0.4, 0.28, 0.12, 2.3, 2.3],
  [2.12, 0.075, 0.355, 0.285, 0.2, 2.3, 2.3],
]);
/** Airbox and what tapers behind it: z, half width, h of top, widest place, squareness. */
const spine = curves([
  [0.36, 0.118, 0.955, 0.8, 2.3],
  [0.6, 0.12, 0.95, 0.78, 2.2],
  [0.95, 0.098, 0.885, 0.7, 2.1],
  [1.35, 0.066, 0.755, 0.55, 2],
  [1.75, 0.04, 0.6, 0.42, 2],
  [2.12, 0.022, 0.43, 0.32, 2],
]);
/** Sidepods: z, where the ellipse's middle lies, its half width, h of top, widest place and bottom, squareness, fillet to the core. */
const pod = curves([
  [-0.36, 0.44, 0.255, 0.622, 0.5, 0.33, 3.2, 0.03],
  [-0.1, 0.43, 0.285, 0.628, 0.48, 0.24, 3.2, 0.05],
  [0.3, 0.4, 0.31, 0.6, 0.42, 0.1, 2.9, 0.09],
  [0.7, 0.34, 0.31, 0.532, 0.345, 0.04, 2.6, 0.13],
  [1.1, 0.25, 0.275, 0.435, 0.27, 0.03, 2.4, 0.15],
  [1.5, 0.16, 0.2, 0.34, 0.21, 0.04, 2.2, 0.13],
  [1.9, 0.08, 0.12, 0.27, 0.18, 0.08, 2, 0.09],
  [2.12, 0.04, 0.06, 0.24, 0.18, 0.1, 2, 0.06],
]);
export const POD = -0.36;
export const HOOP = 0.36;
export const TAIL = 2.12;
export const NOSE = -2.7;

/** Half width of the opening that the driver sits in. */
export const OPENING = [-0.66, 0.35] as const;
const opening = curves([
  [-0.66, 0.02],
  [-0.62, 0.115],
  [-0.52, 0.192],
  [-0.35, 0.235],
  [0, 0.255],
  [0.18, 0.235],
  [0.3, 0.165],
  [0.35, 0.05],
]);
export const openingAt = (z: number): number =>
  z <= OPENING[0] || z >= OPENING[1] ? 0 : opening(z)[0]!;

const bulge = (t: number, e: number): number => (t >= 1 ? 0 : (1 - Math.max(0, t) ** e) ** (1 / e));
const melt = (a: number, b: number, k: number): number => {
  const h = Math.min(1, Math.max(0, 0.5 + (0.5 * (a - b)) / k));
  return b + (a - b) * h + k * h * (1 - h);
};

/** Outline of a sidepod's mouth, seen from the front. */
export function mouth(z: number, share: number, n: number): P2[] {
  const [cx, a, top, mid, low, e] = pod(z) as [number, number, number, number, number, number];
  return Array.from({ length: n + 1 }, (_, i): P2 => {
    const t = (i / n) * Math.PI * 2;
    const [s, c] = [Math.sin(t), Math.cos(t)];
    const x = Math.sign(s) * Math.abs(s) ** (2 / e) * a * share;
    const up = Math.sign(c) * Math.abs(c) ** (2 / e) * (c > 0 ? top - mid : mid - low);
    return [cx + x, mid + up * share + ((top + low) / 2 - mid) * (1 - share) + GROUND];
  });
}
/** The same of the airbox. */
export function airbox(share: number, n: number): P2[] {
  const [w, top, , e] = spine(HOOP) as [number, number, number, number];
  const [up, mid] = [(top - 0.755) / 2, (top + 0.755) / 2];
  return Array.from({ length: n + 1 }, (_, i): P2 => {
    const t = (i / n) * Math.PI * 2;
    const [s, c] = [Math.sin(t), Math.cos(t)];
    const y = Math.sign(c) * Math.abs(c) ** (2 / e) * up * share;
    // Wider above than below.
    const wide = w * (0.88 + (0.12 * y) / up);
    return [Math.sign(s) * Math.abs(s) ** (2 / e) * wide * share, mid + y + GROUND];
  });
}

/** A line along the car, h over z, from which the way along the skin is measured: so the picture runs on where airbox and sidepods begin. */
const datum = curves([
  [-2.7, 0.245],
  [-2.2, 0.36],
  [-1.4, 0.52],
  [-0.66, 0.622],
  [-0.36, 0.645],
  [0.36, 0.645],
  [0.8, 0.57],
  [1.3, 0.455],
  [1.8, 0.36],
  [2.12, 0.32],
]);
/** Where that line lies in the picture: what is above it needs this much room. */
const DATUM = 0.51;

export interface Section {
  /** x, y and metres along the skin, some 200 of them, from the top down: `DATUM` where the skin crosses the line. */
  readonly x: number[];
  readonly y: number[];
  readonly arc: number[];
}

/** One half of the skin at `z`. `after`: with the sidepods or the airbox that begin right there. */
export function section(z: number, after = true): Section {
  const [w, top, mid, low, eTop, eLow] = core(z) as [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const hoop = z > HOOP || (z === HOOP && after);
  const side = z > POD || (z === POD && after);
  const s = hoop ? (spine(z) as [number, number, number, number]) : null;
  const p = side ? pod(z) : null;
  const widthAt = (h: number): number => {
    let x = 0;
    if (h <= top && h >= low)
      x =
        w * (h > mid ? bulge((h - mid) / (top - mid), eTop) : bulge((mid - h) / (mid - low), eLow));
    if (s && h <= s[1]) {
      const thin = h > s[2] ? s[0] * bulge((h - s[2]) / (s[1] - s[2]), s[3]) : s[0];
      x = melt(x, thin, h > s[2] ? 0.05 * Math.min(1, (s[1] - h) / 0.05) + 1e-6 : 0.05);
    }
    if (p) {
      const [cx, a, high, wide, foot, e, r] = p as [
        number,
        number,
        number,
        number,
        number,
        number,
        number,
      ];
      if (h <= high) {
        const t = h > wide ? (h - wide) / (high - wide) : (wide - h) / (wide - foot);
        x = Math.max(x, cx + a * bulge(t, e));
      } else if (h < high + r) {
        const t = (h - high) / r;
        x = Math.max(x, x + (cx - x) * (1 - Math.sqrt(1 - (1 - t) ** 2)));
      }
    }
    return x;
  };
  const highest = Math.max(top, s?.[1] ?? 0);
  // Under the sidepods the floor hides the rest.
  const lowest = side ? Math.max(low, 0.085) : low;
  const heights: number[] = [];
  const fine = (from: number, to: number, n: number): void => {
    for (let i = 0; i <= n; i++)
      heights.push(from - (from - to) * (1 - Math.cos((i / n) * Math.PI)) * 0.5);
  };
  fine(highest, lowest, 90);
  fine(top, Math.max(lowest, top - 0.08), 30);
  if (p) {
    fine(p[2]! + p[6]!, p[2]!, 24);
    fine(p[2]!, p[3]!, 30);
  }
  heights.sort((a, b) => b - a);
  const out: Section = { x: [], y: [], arc: [] };
  let along = 0;
  const add = (x: number, y: number): void => {
    const last = out.x.length - 1;
    if (last >= 0) along += Math.hypot(x - out.x[last]!, y - out.y[last]!);
    out.x.push(x);
    out.y.push(y);
    out.arc.push(along);
  };
  add(0, highest + GROUND);
  for (const h of heights) add(widthAt(h), h + GROUND);
  if (!side) add(0, low + GROUND);
  const shift = DATUM - lookUp(out.y, out.arc, datum(z)[0]! + GROUND, true);
  for (let i = 0; i < out.arc.length; i++) out.arc[i]! += shift;
  return out;
}

const cached = new Map<number, Section>();
/** For the livery: sections every centimetre. */
const near = (z: number): Section => {
  const key = Math.round(Math.min(TAIL, Math.max(NOSE, z)) * 100) / 100;
  let known = cached.get(key);
  if (!known) cached.set(key, (known = section(key)));
  return known;
};
const lookUp = (from: number[], to: number[], v: number, down: boolean): number => {
  for (let i = 1; i < from.length; i++) {
    const [a, b] = [from[i - 1]!, from[i]!];
    if (down ? b <= v : b >= v)
      return (
        to[i - 1]! +
        (to[i]! - to[i - 1]!) * (a === b ? 1 : Math.min(1, Math.max(0, (v - a) / (b - a))))
      );
  }
  return to.at(-1)!;
};
/** Metres along the skin of the middle of its top. */
export const arcAtTop = (z: number): number => near(z).arc[0]!;
/** Metres along the skin of a place seen from the side, or from above. */
export const arcAtHeight = (z: number, h: number): number => {
  const { y, arc } = near(z);
  return lookUp(y, arc, h + GROUND, true);
};
export const arcAtSide = (z: number, x: number): number => {
  const it = near(z);
  return lookUp(it.x, it.arc, Math.abs(x), false);
};
export const placeAt = (z: number, arc: number, side: number, lift = 0): V3 => {
  const it = near(z);
  const x = lookUp(it.arc, it.x, arc, false);
  const y = lookUp(it.arc, it.y, arc, false);
  if (!lift) return [side * x, y, z];
  const [ax, ay] = [
    lookUp(it.arc, it.x, arc - 0.01, false),
    lookUp(it.arc, it.y, arc - 0.01, false),
  ];
  const [bx, by] = [
    lookUp(it.arc, it.x, arc + 0.01, false),
    lookUp(it.arc, it.y, arc + 0.01, false),
  ];
  const long = Math.hypot(bx - ax, by - ay) || 1;
  // Out of the skin: a quarter turn from the way down it.
  return [side * (x + ((ay - by) / long) * lift), y + ((bx - ax) / long) * lift, z];
};

/** Where a place of the skin lies in the livery's picture. */
export const skinUv = (z: number, arc: number, side: number): P2 => {
  const [u, v, w, h] = side > 0 ? ISLAND.right : ISLAND.left;
  return [u + ((z - NOSE) / (TAIL - NOSE)) * w, v + Math.min(1, Math.max(0, arc / ARC)) * h];
};
/** Metres of skin that an island is high. */
export const ARC = 1.58;

/** `n` + 1 points of a half section from `from` metres on: closer together where it bends. */
export function points(
  s: Section,
  from: number,
  n: number,
): { x: number; y: number; arc: number }[] {
  const end = s.arc.at(-1)!;
  const weight = [0];
  let turn = 0;
  for (let i = 1; i < s.x.length; i++) {
    const long = s.arc[i]! - s.arc[i - 1]!;
    const now = long > 1e-7 ? Math.atan2(s.y[i]! - s.y[i - 1]!, s.x[i]! - s.x[i - 1]!) : turn;
    let bend = i > 1 && long > 1e-7 ? Math.abs(now - turn) : 0;
    if (bend > Math.PI) bend = 2 * Math.PI - bend;
    if (long > 1e-7) turn = now;
    weight.push(weight[i - 1]! + (s.arc[i - 1]! >= from ? long + 0.07 * Math.min(bend, 0.5) : 0));
  }
  const total = weight.at(-1)!;
  return Array.from({ length: n + 1 }, (_, k) => {
    const arc =
      k === 0
        ? from
        : k === n
          ? end
          : Math.max(from, lookUp(weight, s.arc, (k / n) * total, false));
    return { x: lookUp(s.arc, s.x, arc, false), y: lookUp(s.arc, s.y, arc, false), arc };
  });
}
