/** What machines are made of: beams, wheels, blades, nests. Everything in metres, faces outside, for a `Mesher`. */
import { add, cross, dot, type Mesher, mix, scale, sub, unit, type V3 } from "@vektor/shell";

/** 0..1, always the same for the same number. */
export const chance = (n: number): number => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Two directions that stand on `axis` and on each other; first x second = axis. */
export function across(axis: V3, up?: V3): [V3, V3] {
  const t = unit(axis);
  const seed: V3 = up ?? (Math.abs(t[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0]);
  const a = unit(sub(seed, scale(t, dot(seed, t))));
  return [a, cross(t, a)];
}

export interface BeamLook {
  /** Size at the end as a share of that at the start. */
  taper?: number;
  bevel?: number;
  /** Where `h` points; default as upright as can be. */
  up?: V3;
  /** Metres that the middle stands out along `up`. */
  bow?: number;
  parts?: number;
}
/** A squared timber or bar from `a` to `b`, `w` wide and `h` high, with broken edges. */
export function beam(m: Mesher, a: V3, b: V3, w: number, h = w, look: BeamLook = {}): void {
  const { taper = 1, bow = 0, parts = bow ? 6 : 1 } = look;
  const bevel = Math.min(look.bevel ?? 0.14 * Math.min(w, h), 0.49 * Math.min(w, h));
  const [v, u] = across(sub(b, a), look.up);
  const [x, y] = [w / 2, h / 2];
  const outline: [number, number][] = [
    [x, bevel - y],
    [x, y - bevel],
    [x - bevel, y],
    [bevel - x, y],
    [-x, y - bevel],
    [-x, bevel - y],
    [bevel - x, -y],
    [x - bevel, -y],
  ];
  const rows = Array.from({ length: parts + 1 }, (_, i) => {
    const t = i / parts;
    const at = add(mix(a, b, t), scale(v, bow * 4 * t * (1 - t)));
    const s = 1 + (taper - 1) * t;
    return outline.map(([p, q]) => add(at, add(scale(u, -p * s), scale(v, q * s))));
  });
  // Seen along the beam the outline runs clockwise, so that `grid` faces outside.
  for (const row of rows) row.reverse();
  m.grid(rows, true);
  m.face(rows[0]!, sub(a, b));
  m.face(rows[parts]!, sub(b, a));
}

/** Turns a profile of (along, radius) round `axis`. Runs with the axis: from the middle of one end out, along, and back in. */
export function turned(
  m: Mesher,
  at: V3,
  axis: V3,
  profile: readonly (readonly [number, number])[],
  segments = 16,
): void {
  const t = unit(axis);
  const [e1, e2] = across(t);
  m.grid(
    profile.map(([along, r]) =>
      Array.from({ length: segments }, (_, k) => {
        const a = (k / segments) * Math.PI * 2;
        return add(
          add(at, scale(t, along)),
          add(scale(e1, Math.cos(a) * r), scale(e2, Math.sin(a) * r)),
        );
      }),
    ),
    true,
  );
}

/** A round bar with slightly broken ends. */
export function rod(m: Mesher, a: V3, b: V3, r: number, segments = 8): void {
  const l = Math.hypot(...sub(b, a));
  const e = Math.min(r * 0.25, l / 4);
  turned(
    m,
    a,
    sub(b, a),
    [
      [0, 0],
      [0, r - e],
      [e, r],
      [l - e, r],
      [l, r - e],
      [l, 0],
    ],
    segments,
  );
}

/** The head of a bolt or rivet on a surface that faces `out`. */
export function rivet(m: Mesher, at: V3, out: V3, r = 0.012, segments = 6): void {
  turned(
    m,
    at,
    out,
    [
      [-0.002, r * 1.05],
      [r * 0.45, r * 0.9],
      [r * 0.75, r * 0.45],
      [r * 0.8, 0],
    ],
    segments,
  );
}
/** `n` of them from `a` to `b`. */
export function rivets(m: Mesher, a: V3, b: V3, n: number, out: V3, r?: number): void {
  for (let i = 0; i < n; i++) rivet(m, mix(a, b, n > 1 ? i / (n - 1) : 0.5), out, r);
}

/** A ring with a square section. `teeth` cut into its outside when above 0. */
export function ring(
  m: Mesher,
  at: V3,
  axis: V3,
  inner: number,
  outer: number,
  thick: number,
  teeth = 0,
  segments = 24,
): void {
  const t = unit(axis);
  const [e1, e2] = across(t);
  const n = teeth ? teeth * 4 : segments;
  const deep = teeth ? Math.min((outer * 2.6) / teeth, (outer - inner) * 0.6) : 0;
  const circle = (r: number, along: number, cut: number): V3[] =>
    Array.from({ length: n }, (_, k) => {
      const a = ((k + (teeth ? 0.5 * (k % 2 ? -0.35 : 0.35) : 0)) / n) * Math.PI * 2;
      const q = r - (k % 4 > 1 ? cut : 0);
      return add(
        add(at, scale(t, along)),
        add(scale(e1, Math.cos(a) * q), scale(e2, Math.sin(a) * q)),
      );
    });
  const h = thick / 2;
  const [low, high] = [circle(inner, -h, 0), circle(inner, h, 0)];
  m.grid([low, circle(outer, -h, deep), circle(outer, h, deep), high, low], true);
}

/** A gear or a wheel: rim, spokes and hub round `axis`. */
export function wheel(
  m: Mesher,
  at: V3,
  axis: V3,
  r: number,
  thick: number,
  look: { teeth?: number; spokes?: number; rim?: number; hub?: number; segments?: number } = {},
): void {
  const { teeth = 0, spokes = 5, rim = r * 0.18, hub = r * 0.22, segments = 24 } = look;
  ring(m, at, axis, r - rim, r, thick, teeth, segments);
  const h = thick * 0.8;
  turned(
    m,
    at,
    axis,
    [
      [-h, 0],
      [-h, hub * 0.8],
      [-h * 0.7, hub],
      [h * 0.7, hub],
      [h, hub * 0.8],
      [h, 0],
    ],
    10,
  );
  const t = unit(axis);
  const [e1, e2] = across(t);
  for (let i = 0; i < spokes; i++) {
    const a = ((i + 0.25) / spokes) * Math.PI * 2;
    const d = add(scale(e1, Math.cos(a)), scale(e2, Math.sin(a)));
    beam(
      m,
      add(at, scale(d, hub * 0.8)),
      add(at, scale(d, r - rim * 0.8)),
      thick * 0.6,
      hub * 0.55,
      {
        up: cross(t, d),
        taper: 0.75,
      },
    );
  }
}

/** Smooth points through `points`. */
export function curve(points: readonly V3[], parts = 5): V3[] {
  const out: V3[] = [];
  const p = (i: number): V3 => points[Math.min(Math.max(i, 0), points.length - 1)]!;
  for (let i = 0; i + 1 < points.length; i++) {
    const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    for (let k = 0; k < parts; k++) {
      const t = k / parts;
      const at = (j: 0 | 1 | 2): number =>
        0.5 *
        (2 * b[j] +
          (c[j] - a[j]) * t +
          (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
          (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      out.push([at(0), at(1), at(2)]);
    }
  }
  out.push(p(points.length - 1));
  return out;
}

/** A blade along `path`: `edge` points from the back to the sharp side, `wide` its width at 0..1 of the way. */
export function blade(
  m: Mesher,
  path: readonly V3[],
  edge: V3,
  wide: (t: number) => number,
  thick = 0.008,
): void {
  const last = path.length - 1;
  const rows = path.map((p, i) => {
    const t = unit(sub(path[Math.min(i + 1, last)]!, path[Math.max(i - 1, 0)]!));
    const e = unit(sub(edge, scale(t, dot(edge, t))));
    const n = scale(cross(t, e), thick / 2);
    const w = wide(i / last);
    // Back with a rib, then thin to the edge.
    return [
      add(p, scale(n, 2)),
      add(add(p, scale(e, w * 0.2)), n),
      add(p, scale(e, w)),
      sub(add(p, scale(e, w * 0.2)), n),
      sub(p, scale(n, 2)),
      add(p, scale(e, -thick)),
    ].toReversed();
  });
  m.grid(rows, true);
  m.face(rows[0]!, sub(path[0]!, path[1]!));
  m.face(rows[last]!, sub(path[last]!, path[last - 1]!));
}

/** A coil from `a` to `b`. */
export function spring(
  m: Mesher,
  a: V3,
  b: V3,
  r: number,
  coils: number,
  wire: number,
  segments = 4,
): void {
  const [e1, e2] = across(sub(b, a));
  const n = coils * 6;
  m.pipe(
    Array.from({ length: n + 1 }, (_, i) => {
      const w = (i / 6) * Math.PI * 2;
      return add(mix(a, b, i / n), add(scale(e1, Math.cos(w) * r), scale(e2, Math.sin(w) * r)));
    }),
    wire,
    segments,
  );
}

/** Links along `path`, each `size` long. */
export function chain(m: Mesher, path: readonly V3[], size = 0.06, wire = size * 0.13): void {
  let [left, side] = [0, 0];
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1]!, path[i]!];
    const l = Math.hypot(...sub(b, a));
    const t = unit(sub(b, a));
    const [e1, e2] = across(t);
    for (; left < l; left += size * 0.74) {
      const at = add(a, scale(t, left));
      const u = side++ % 2 ? e1 : e2;
      const n = side % 2 ? e1 : e2;
      const [x, y] = [size / 2 - wire, size * 0.3];
      const loop: V3[] = [];
      for (let k = 0; k < 8; k++) {
        const w = ((k + 0.5) / 8) * Math.PI * 2;
        const [c, s] = [Math.cos(w), Math.sin(w)];
        loop.push(add(at, add(scale(t, Math.sign(c) * (x - y) + c * y), scale(u, s * y))));
      }
      const rows = loop.map((p) => {
        const d = unit(sub(p, at));
        return [0, 1, 2, 3].map((q) => {
          const w = (q / 4) * Math.PI * 2;
          return add(p, add(scale(d, Math.cos(w) * wire), scale(n, Math.sin(w) * wire)));
        });
      });
      rows.push(rows[0]!);
      const turns = dot(
        cross(sub(rows[0]![1]!, rows[0]![0]!), sub(rows[1]![0]!, rows[0]![0]!)),
        sub(loop[0]!, at),
      );
      if (turns < 0) for (const row of rows) row.reverse();
      m.grid(rows, true);
    }
    left -= l;
  }
}

/** A curved sheet of metal: `at(u, v)` for 0..1 each, `thick` inwards. Outside is d/du x d/dv. */
export function sheet(
  m: Mesher,
  at: (u: number, v: number) => V3,
  nu: number,
  nv: number,
  thick = 0.008,
): void {
  const front = Array.from({ length: nv + 1 }, (_, j) =>
    Array.from({ length: nu + 1 }, (__, i) => at(i / nu, j / nv)),
  );
  const back = front.map((row, j) =>
    row.map((p, i) => {
      const du = sub(row[Math.min(i + 1, nu)]!, row[Math.max(i - 1, 0)]!);
      const dv = sub(front[Math.min(j + 1, nv)]![i]!, front[Math.max(j - 1, 0)]![i]!);
      return sub(p, scale(unit(cross(du, dv)), thick));
    }),
  );
  m.grid(front);
  m.grid(back.toReversed());
  const around = (rows: V3[][]): V3[] => [
    ...rows[0]!,
    ...rows.slice(1).map((r) => r[nu]!),
    ...rows[nv]!.slice(0, -1).toReversed(),
    ...rows
      .slice(1, -1)
      .map((r) => r[0]!)
      .toReversed(),
  ];
  m.grid([around(back), around(front)], true);
}

/** A hanging weight, `at` its eye on top. */
export function weight(m: Mesher, at: V3, r: number, h: number, segments = 14): void {
  const top = add(at, [0, -r * 0.5, 0]);
  turned(
    m,
    [top[0], top[1] - h, top[2]],
    [0, 1, 0],
    [
      [0, 0],
      [0, r * 0.9],
      [r * 0.1, r],
      [h * 0.3, r],
      [h * 0.32, r * 0.93],
      [h * 0.38, r * 0.93],
      [h * 0.4, r],
      [h - r * 0.4, r],
      [h, r * 0.45],
      [h, 0],
    ],
    segments,
  );
  ring(m, add(top, [0, r * 0.25, 0]), [0, 0, 1], r * 0.22, r * 0.36, r * 0.14, 0, 8);
}

/** A bird's nest, or straw caught in a joint: loose stalks round `at`. */
export function straw(m: Mesher, at: V3, r: number, stalks: number, seed = 1, flat = 0.45): void {
  for (let i = 0; i < stalks; i++) {
    const c = (k: number): number => chance(seed * 97 + i * 7 + k);
    const a = c(0) * Math.PI * 2;
    const reach = 0.35 + 0.7 * c(1);
    const high = (c(2) - 0.6) * 2 * flat;
    const arc = 0.5 + 1.1 * c(3);
    const loose = c(4) > 0.8 ? 1.5 : 1.08;
    const point = (t: number): V3 => {
      const w = a + arc * (t - 0.5);
      const q = r * reach * (1 + (loose - 1) * t * t);
      return add(at, [
        Math.cos(w) * q,
        r * (high + 0.3 * flat * (reach - 0.5) + (c(5) - 0.5) * 0.4 * t),
        Math.sin(w) * q,
      ]);
    };
    const path = [point(0), point(0.5), point(1)];
    const wide: V3 = scale(unit([c(6) - 0.5, 1, c(7) - 0.5]), 0.0016 + 0.0016 * c(8));
    const [one, two] = [path.map((p) => add(p, wide)), path.map((p) => sub(p, wide))];
    m.grid([one, two]);
    m.grid([two, one]);
  }
}
