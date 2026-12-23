import { type V3 } from "./mesh";

/**
 * The outer skin of the car as functions, in car space (metres, -Z forward, origin at the centre of
 * the collision box, ground at y = -0.68). Panels, lamps and shut lines all sample these, so they fit.
 */
export const NOSE = -2.2;
export const TAIL = 2.2;
export const SILL = -0.46;
export const WHEEL_Y = -0.34;
export const AXLE = 1.36;
export const ARCH = 0.395;

const clamp = (v: number, lo = 0, hi = 1): number => Math.max(lo, Math.min(hi, v));
export const smooth = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Smooth curve through (z, value) knots. */
export function curve(knots: readonly (readonly [number, number])[]): (z: number) => number {
  const at = (i: number): readonly [number, number] =>
    knots[clamp(i, 0, knots.length - 1)] as readonly [number, number];
  const slope = (i: number): number => {
    const [a, b] = [at(i - 1), at(i + 1)];
    return (b[1] - a[1]) / (b[0] - a[0] || 1);
  };
  return (z) => {
    let i = 0;
    while (i < knots.length - 2 && z > at(i + 1)[0]) i++;
    const [a, b] = [at(i), at(i + 1)];
    const h = b[0] - a[0];
    const t = clamp((z - a[0]) / h);
    const [t2, t3] = [t * t, t * t * t];
    return (
      a[1] * (2 * t3 - 3 * t2 + 1) +
      b[1] * (3 * t2 - 2 * t3) +
      h * (slope(i) * (t3 - 2 * t2 + t) + slope(i + 1) * (t3 - t2))
    );
  };
}

const halfWidth = curve([
  [-2.2, 0.83],
  [-1.7, 0.872],
  [-1.36, 0.882],
  [-0.5, 0.862],
  [0.3, 0.866],
  [1.0, 0.888],
  [1.5, 0.892],
  [2.2, 0.845],
]);
const deckLine = curve([
  [-2.2, 0.03],
  [-1.9, 0.1],
  [-1.36, 0.175],
  [-0.7, 0.235],
  [0.0, 0.24],
  [0.8, 0.265],
  [1.4, 0.295],
  [1.95, 0.315],
  [2.2, 0.325],
]);

/** 1 along the body, 0 at the very ends: how far the skin has rounded off. */
function round(z: number): number {
  const front = clamp((-1.72 - z) / 0.48);
  const back = clamp((z - 1.94) / 0.26);
  return (1 - front ** 2.5) ** (1 / 2.5) * (1 - back ** 3.2) ** (1 / 3.2);
}

export function bottom(z: number): number {
  const e = round(z);
  return z < 0 ? lerp(-0.4, SILL - 0.02, e) : lerp(-0.2, SILL + 0.06 * smooth(1.8, 2.2, z), e);
}

/** Lower edge of the painted side: the sill, or the wheel arch. */
export function edge(z: number): number {
  const d = Math.abs(Math.abs(z) - AXLE);
  return d <= ARCH ? WHEEL_Y + Math.sqrt(ARCH * ARCH - d * d) : bottom(z);
}

/** Height of the upper skin: bonnet, waist and boot lid. */
export function top(x: number, z: number): number {
  const e = round(z);
  const line = lerp(z < 0 ? -0.1 : 0.2, deckLine(z), e);
  const w = halfWidth(z);
  const crown = 0.05 * (x / w) ** 2;
  const front = smooth(-0.55, -0.8, z) * smooth(-2.1, -1.7, z);
  // Raised bonnet centre, with fenders standing proud beside it.
  const bulge = 0.022 * smooth(0.42, 0.34, Math.abs(x)) * front;
  const fender =
    0.028 * smooth(0.5, 0.68, Math.abs(x)) * smooth(-2.0, -1.4, z) * smooth(-0.4, -1.1, z);
  const lip = 0.03 * smooth(1.85, 2.08, z) * e;
  return line - crown + bulge + fender + lip;
}

/** Pressed lines along the flank: height, and how strongly they show at z. */
export const CREASES = [
  {
    // Rises from behind the front wheel to the rear one.
    y: (z: number): number => -0.135 + 0.07 * z,
    on: (z: number): number => smooth(-0.94, -0.72, z) * smooth(0.94, 0.72, z),
    depth: 0.028,
    fade: 0.19,
  },
  {
    // Under the windows, over the rear wheel.
    y: (z: number): number => 0.112 + 0.022 * z,
    on: (z: number): number => smooth(-0.8, -0.45, z) * smooth(1.8, 1.4, z),
    depth: 0.018,
    fade: 0.1,
  },
] as const;
/** The skin steps in over this height below a line. */
export const STEP = 0.008;

/** Half width of the skin at height y. */
export function side(y: number, z: number): number {
  const e = round(z);
  const ends = z < 0 ? 0.56 : 0.7;
  const w = lerp(ends, halfWidth(z), e);
  // Tumblehome above the waist line, a soft hollow under it, tucked in at the bottom.
  let s = 1 - 0.09 * Math.max(0, (y - 0.03) / 0.27) ** 1.6;
  s -= 0.022 * smooth(0.06, -0.02, y) * smooth(-0.24, -0.08, y);
  s -= 0.05 * Math.max(0, (-0.2 - y) / 0.26) ** 1.4;
  const dy = Math.max(y, WHEEL_Y) - WHEEL_Y;
  const d = Math.hypot(Math.abs(z) - AXLE, dy) - ARCH;
  const flare = 0.05 * (1 - smooth(0, 0.27, d)) + 0.026 * (1 - smooth(0.012, 0.06, d));
  let inset = 0;
  for (const line of CREASES) {
    const below = line.y(z) - y;
    // Swells out above the line to catch the light from the ceiling, steps in, then recovers.
    const swell = 0.4 * clamp(1 + below / 0.06) ** 2;
    const at = below <= 0 ? -swell : lerp(-0.4, 1, below / STEP);
    const back = clamp(1 - (below - STEP) / line.fade);
    inset += line.on(z) * line.depth * (below < STEP ? at : back);
  }
  return w * s + flare * e - inset;
}

/** Leans the nose back and the tail forward with height. Applied to everything fixed to the body. */
export function lean(p: V3): V3 {
  const [x, y, z] = p;
  const front = 0.3 * smooth(-1.5, -2.2, z) * (y + 0.3);
  const back = 0.22 * smooth(1.7, 2.2, z) * Math.max(0, 0.12 - y);
  return [x, y, z + Math.max(0, front) - back];
}

/** Where the skin is, seen from the front (dir -1) or the back (1), at x and y. */
export function endZ(x: number, y: number, dir: -1 | 1): number {
  const inside = (z: number): boolean =>
    y >= bottom(z) && y <= top(x, z) && Math.abs(x) <= side(y, z);
  let [lo, hi] = [dir * 1.45, dir * 2.2];
  if (inside(hi)) return hi;
  for (let i = 0; i < 22; i++) {
    const mid = (lo + hi) / 2;
    if (inside(mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}

/** Roof line over the glass house. */
export const roof = curve([
  [-0.86, 0.2],
  [-0.72, 0.255],
  [-0.35, 0.405],
  [-0.02, 0.51],
  [0.2, 0.548],
  [0.48, 0.56],
  [0.8, 0.535],
  [1.2, 0.44],
  [1.6, 0.325],
  [1.74, 0.28],
]);
export const CABIN = [-0.86, 1.74] as const;
/** Half width of the glass house where it meets the body. */
export const cabinBase = curve([
  [-0.86, 0.68],
  [-0.5, 0.735],
  [0.2, 0.755],
  [0.9, 0.72],
  [1.74, 0.57],
]);
/** Half width at height y. */
export function cabinSide(y: number, z: number): number {
  return cabinBase(z) - 0.5 * Math.max(0, y - 0.2) - 0.25 * Math.max(0, y - 0.35) ** 2;
}
