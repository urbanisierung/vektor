/** Stroke font with DIN-like proportions, turned into convex polygons. Cap height is `size`. */

type P = readonly [number, number];

/** Stroke weight and letter gap, in cap heights. */
const T = 0.15;
const GAP = 0.15;
/** Corner radius of the rounded strokes (centre line). */
const R = 0.2;

interface Stroke {
  /** Centre line, 0..1 across the glyph box. A repeated first point closes it. */
  points: readonly P[];
  round?: boolean;
}
interface Glyph {
  w: number;
  strokes: readonly Stroke[];
  /** Ready polygons in glyph units. */
  fill?: readonly (readonly P[])[];
}

const s = (...points: P[]): Stroke => ({ points });
const r = (...points: P[]): Stroke => ({ points, round: true });
const g = (w: number, ...strokes: Stroke[]): Glyph => ({ w, strokes });

const OVAL = r([0, 0.5], [0, 1], [1, 1], [1, 0], [0, 0], [0, 0.5]);
const arrow = (turn: (p: P) => P): Glyph => ({
  w: 0.9,
  strokes: [],
  fill: [
    [
      [0.05, 0.4],
      [0.48, 0.4],
      [0.48, 0.6],
      [0.05, 0.6],
    ],
    [
      [0.45, 0.17],
      [0.88, 0.5],
      [0.45, 0.83],
    ],
  ].map((poly) => (poly as unknown as P[]).map(turn)),
});

const FONT: Record<string, Glyph> = {
  A: g(0.66, s([0, 0], [0.38, 1], [0.62, 1], [1, 0]), s([0.17, 0.3], [0.83, 0.3])),
  B: g(
    0.6,
    s([0, 0], [0, 1]),
    r([0, 1], [0.92, 1], [0.92, 0.53], [0, 0.53]),
    r([0, 0.53], [1, 0.53], [1, 0], [0, 0]),
  ),
  C: g(0.6, r([1, 0.76], [1, 1], [0, 1], [0, 0], [1, 0], [1, 0.24])),
  D: g(0.62, s([0, 0], [0, 1]), r([0, 1], [1, 1], [1, 0], [0, 0])),
  E: g(0.54, s([1, 1], [0, 1], [0, 0], [1, 0]), s([0, 0.52], [0.86, 0.52])),
  F: g(0.52, s([1, 1], [0, 1], [0, 0]), s([0, 0.5], [0.88, 0.5])),
  G: g(0.62, r([1, 0.78], [1, 1], [0, 1], [0, 0], [1, 0], [1, 0.48], [0.5, 0.48])),
  H: g(0.62, s([0, 0], [0, 1]), s([1, 0], [1, 1]), s([0, 0.52], [1, 0.52])),
  I: g(T, s([0, 0], [0, 1])),
  J: g(0.5, r([1, 1], [1, 0], [0, 0], [0, 0.28])),
  K: g(0.62, s([0, 0], [0, 1]), s([0.95, 1], [0.18, 0.42]), s([0.36, 0.6], [1, 0])),
  L: g(0.5, s([0, 1], [0, 0], [1, 0])),
  M: g(
    0.76,
    s([0, 0], [0, 1]),
    s([1, 0], [1, 1]),
    s([0.07, 1], [0.5, 0.38]),
    s([0.5, 0.38], [0.93, 1]),
  ),
  N: g(0.64, s([0, 0], [0, 1]), s([1, 0], [1, 1]), s([0.08, 1], [0.92, 0])),
  O: g(0.62, OVAL),
  P: g(0.58, s([0, 0], [0, 1]), r([0, 1], [1, 1], [1, 0.45], [0, 0.45])),
  Q: g(0.62, OVAL, s([0.55, 0.3], [0.93, 0])),
  R: g(0.6, s([0, 0], [0, 1]), r([0, 1], [1, 1], [1, 0.47], [0, 0.47]), s([0.55, 0.47], [1, 0])),
  S: g(
    0.58,
    r([0.97, 0.8], [0.97, 1], [0, 1], [0, 0.52], [1, 0.52], [1, 0], [0.03, 0], [0.03, 0.2]),
  ),
  T: g(0.58, s([0, 1], [1, 1]), s([0.5, 0], [0.5, 1])),
  U: g(0.62, r([0, 1], [0, 0], [1, 0], [1, 1])),
  V: g(0.66, s([0, 1], [0.36, 0], [0.64, 0], [1, 1])),
  W: g(
    0.9,
    s([0, 1], [0.24, 0]),
    s([0.24, 0], [0.5, 0.82]),
    s([0.5, 0.82], [0.76, 0]),
    s([0.76, 0], [1, 1]),
  ),
  X: g(0.62, s([0.03, 0], [0.97, 1]), s([0.03, 1], [0.97, 0])),
  Y: g(0.64, s([0.02, 1], [0.5, 0.48]), s([0.98, 1], [0.5, 0.48]), s([0.5, 0], [0.5, 0.52])),
  Z: g(0.58, s([0.03, 1], [1, 1], [0, 0], [0.97, 0])),
  "0": g(0.58, OVAL),
  "1": {
    w: 0.38,
    strokes: [s([1, 0], [1, 1])],
    fill: [
      [
        [0.01, 0.64],
        [0.29, 0.83],
        [0.29, 1],
        [0.01, 0.8],
      ],
    ],
  },
  "2": g(0.58, r([0, 0.76], [0, 1], [1, 1], [1, 0.64], [0.12, 0]), s([0, 0], [1, 0])),
  "3": g(
    0.58,
    r([0.03, 0.82], [0.03, 1], [0.95, 1], [0.95, 0.53], [0.3, 0.53]),
    r([0.3, 0.53], [1, 0.53], [1, 0], [0, 0], [0, 0.2]),
  ),
  "4": g(0.64, s([0.72, 1], [0, 0.28], [1, 0.28]), s([0.76, 0], [0.76, 0.62])),
  "5": g(
    0.58,
    s([0.95, 1], [0.05, 1], [0.02, 0.55]),
    r([0.02, 0.57], [1, 0.62], [1, 0], [0, 0], [0, 0.2]),
  ),
  "6": g(0.58, r([0.95, 0.85], [0.95, 1], [0, 1], [0, 0], [1, 0], [1, 0.56], [0, 0.56])),
  "7": g(0.56, s([0, 1], [1, 1], [0.3, 0])),
  "8": g(
    0.58,
    r([0.5, 0.53], [0.07, 0.53], [0.07, 1], [0.93, 1], [0.93, 0.53], [0.5, 0.53]),
    r([0.5, 0.53], [0, 0.53], [0, 0], [1, 0], [1, 0.53], [0.5, 0.53]),
  ),
  "9": g(0.58, r([0.05, 0.15], [0.05, 0], [1, 0], [1, 1], [0, 1], [0, 0.44], [1, 0.44])),
  "-": g(0.34, s([0, 0.45], [1, 0.45])),
  "/": g(0.48, s([0, 0], [1, 1])),
  ".": {
    w: T * 1.1,
    strokes: [],
    fill: [
      [
        [0, 0],
        [T * 1.1, 0],
        [T * 1.1, T * 1.1],
        [0, T * 1.1],
      ],
    ],
  },
  " ": g(0.28),
  ":": g(T * 1.1, s([0.5, 0.12], [0.5, 0.26]), s([0.5, 0.54], [0.5, 0.68])),
  "!": g(T, s([0.5, 0.36], [0.5, 1]), s([0.5, 0], [0.5, 0.08])),
  "?": g(
    0.54,
    r([0, 0.8], [0, 1], [1, 1], [1, 0.56], [0.5, 0.52], [0.5, 0.3]),
    s([0.5, 0], [0.5, 0.08]),
  ),
  "+": g(0.5, s([0, 0.47], [1, 0.47]), s([0.5, 0.24], [0.5, 0.7])),
  "*": g(
    0.42,
    s([0.5, 0.56], [0.5, 1]),
    s([0.05, 0.66], [0.95, 0.9]),
    s([0.05, 0.9], [0.95, 0.66]),
  ),
  "%": g(
    0.74,
    s([0.1, 0], [0.9, 1]),
    r([0.16, 0.66], [0.02, 0.66], [0.02, 0.98], [0.3, 0.98], [0.3, 0.66], [0.16, 0.66]),
    r([0.84, 0.02], [0.7, 0.02], [0.7, 0.34], [0.98, 0.34], [0.98, 0.02], [0.84, 0.02]),
  ),
  "→": arrow((p) => p),
  "←": arrow(([x, y]) => [0.93 - x, 1 - y]),
  "↑": arrow(([x, y]) => [0.95 - y, x + 0.035]),
  "↓": arrow(([x, y]) => [y - 0.05, 0.965 - x]),
};

const sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1]];
const along = (a: P, d: P, t: number): P => [a[0] + d[0] * t, a[1] + d[1] * t];
const unit = (a: P): P => {
  const l = Math.hypot(a[0], a[1]) || 1;
  return [a[0] / l, a[1] / l];
};

/** Replaces each inner corner by a short curve. */
function rounded(points: readonly P[]): P[] {
  const out: P[] = [points[0] as P];
  for (let i = 1; i + 1 < points.length; i++) {
    const [a, b, c] = [points[i - 1] as P, points[i] as P, points[i + 1] as P];
    const cut = (to: P): P => {
      const d = sub(to, b);
      return along(b, unit(d), Math.min(R, Math.hypot(d[0], d[1]) * 0.5));
    };
    const [from, to] = [cut(a), cut(c)];
    for (let k = 0; k <= 4; k++) {
      const t = k / 4;
      const [u, v, w] = [(1 - t) * (1 - t), 2 * t * (1 - t), t * t];
      const p: P = [from[0] * u + b[0] * v + to[0] * w, from[1] * u + b[1] * v + to[1] * w];
      const last = out[out.length - 1] as P;
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) > 0.03) out.push(p);
    }
  }
  const end = points[points.length - 1] as P;
  const last = out[out.length - 1] as P;
  if (Math.hypot(end[0] - last[0], end[1] - last[1]) <= 0.03) out.pop();
  out.push(end);
  return out;
}

/** One convex quad per segment, mitred at the joints; open ends are cut level or plumb. */
function thick(line: readonly P[]): P[][] {
  const n = line.length;
  const first = line[0] as P;
  const lastPoint = line[n - 1] as P;
  const closed = n > 2 && Math.hypot(first[0] - lastPoint[0], first[1] - lastPoint[1]) < 1e-6;
  const dirs = line.slice(1).map((p, i) => unit(sub(p, line[i] as P)));
  const half = T / 2;
  /** The point beside `line[i]` for segment `seg`, on side `side` (+1 is left). */
  const corner = (i: number, seg: number, side: number): P => {
    const p = line[i] as P;
    const d = dirs[seg] as P;
    const nrm: P = [-d[1] * side, d[0] * side];
    const end = i === 0 ? 0 : i === n - 1 ? n - 2 : -1;
    const other = i === seg ? (dirs[seg - 1] ?? (closed ? dirs[n - 2] : undefined)) : undefined;
    const next = i !== seg ? (dirs[seg + 1] ?? (closed ? dirs[0] : undefined)) : undefined;
    const joint = other ?? next;
    if (joint) {
      const m: P = [-joint[1] * side, joint[0] * side];
      const k = 1 + nrm[0] * m[0] + nrm[1] * m[1];
      if (k > 0.3) return along(p, [nrm[0] + m[0], nrm[1] + m[1]], half / k);
    }
    const q = along(p, nrm, half);
    if (end < 0) return q;
    const axis = Math.abs(d[1]) >= Math.abs(d[0]) ? 1 : 0;
    const out = (i === 0 ? -1 : 1) * Math.sign(d[axis]);
    return along(q, d, (p[axis] + out * half - q[axis]) / d[axis]);
  };
  return dirs.flatMap((_, i) =>
    convexParts([corner(i, i, -1), corner(i + 1, i, -1), corner(i + 1, i, 1), corner(i, i, 1)]),
  );
}

const turn = (a: P, b: P, c: P): number =>
  (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);

/** A quad folded by a tight curve becomes two triangles. */
function convexParts(q: P[]): P[][] {
  const at = (i: number): P => q[i % 4] as P;
  if (q.every((_, i) => turn(at(i), at(i + 1), at(i + 2)) > -1e-9)) return [q];
  return [
    [at(0), at(1), at(2)],
    [at(0), at(2), at(3)],
  ].flatMap(([a, b, c]) => {
    const area = turn(a as P, b as P, c as P);
    if (Math.abs(area) < 1e-9) return [];
    return [(area > 0 ? [a, b, c] : [a, c, b]) as P[]];
  });
}

const cache = new Map<string, P[][]>();

function shape(ch: string): { w: number; polygons: P[][] } {
  const glyph = FONT[ch] ?? (FONT[" "] as Glyph);
  let polygons = cache.get(ch);
  if (!polygons) {
    const place = ([x, y]: P): P => [T / 2 + x * (glyph.w - T), T / 2 + y * (1 - T)];
    polygons = glyph.strokes.flatMap((stroke) => {
      const line = stroke.points.map(place);
      return thick(stroke.round ? rounded(line) : line);
    });
    for (const poly of glyph.fill ?? []) polygons.push([...poly]);
    cache.set(ch, polygons);
  }
  return { w: glyph.w, polygons };
}

export function textWidth(text: string, size: number): number {
  let width = 0;
  for (const ch of text) width += shape(ch).w + GAP;
  return Math.max(0, width - GAP) * size;
}

/**
 * Filled convex polygons, counter-clockwise, for A-Z 0-9 space . - / and ← → ↑ ↓.
 * The baseline starts at the origin, x runs right, y up. Polygons of one letter may overlap.
 */
export function glyphs(text: string, size: number): readonly [number, number][][] {
  const out: [number, number][][] = [];
  let x = 0;
  for (const ch of text) {
    const { w, polygons } = shape(ch);
    for (const poly of polygons) out.push(poly.map((p) => [(p[0] + x) * size, p[1] * size]));
    x += w + GAP;
  }
  return out;
}
