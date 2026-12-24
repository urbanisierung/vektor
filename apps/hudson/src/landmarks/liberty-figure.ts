/**
 * The figure of the Statue of Liberty: 46 m of copper from its base to the flame. Everything is a skin over a formula: a point for every angle `a`
 * (0 ahead, growing to her left) and height. Her tunic, the cloak over it, sleeves, arms and head are skins of their own, so that cloth lies on cloth.
 */
import { add, cross, dot, scale, sub, unit } from "@vektor/shell";
import type { Kit } from "./kit/model";
import { type P2, Shape, type V3 } from "./kit/shape";

const { PI, abs, atan2, cos, exp, hypot, max, min, sin } = Math;
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const step = (a: number, b: number, x: number): number => {
  const t = min(1, max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const bell = (x: number, middle: number, wide: number): number =>
  exp(-(((x - middle) / wide) ** 2));
/** Cloth: a round back, a sharp valley; one fold for every 1 of t. From -0.6 to 0.4. */
const fold = (t: number): number => abs(sin(PI * t)) ** 0.75 - 0.6;
/** Smooth curve through [x, y]. */
const curve =
  (...points: P2[]) =>
  (x: number): number => {
    let i = 1;
    while (i < points.length - 1 && x > points[i]![0]) i++;
    const slope = (k: number): number => {
      const [p, q] = [points[max(0, k - 1)]!, points[min(points.length - 1, k + 1)]!];
      return (q[1] - p[1]) / (q[0] - p[0]);
    };
    const [[x0, y0], [x1, y1]] = [points[i - 1]!, points[i]!];
    const h = x1 - x0;
    const t = min(1, max(0, (x - x0) / h));
    const [u, v] = [t * t * (3 - 2 * t), t * (1 - t)];
    return mix(y0, y1, u) + h * v * (slope(i - 1) * (1 - t) - slope(i) * t);
  };

/** Rows of points, angles from `a0` to `a1`; `at` gets the angle and 0 to 1 from row to row. `size`: metres around and up, for the painted sheets. */
function skin(
  shape: Shape,
  [cols, rows]: P2,
  at: (a: number, t: number) => V3,
  size: P2,
  [a0, a1]: P2 = [-PI, PI],
): void {
  const row = (r: number): V3[] =>
    Array.from({ length: cols + 1 }, (_, i) => at(mix(a0, a1, i / cols), r / rows));
  const [w, h] = [max(1, Math.round(size[0] / 5)), size[1] / 5];
  shape.grid(
    Array.from({ length: rows + 1 }, (_, r) => row(r)),
    (r, i) => [(i / cols) * w, (-r / rows) * h],
  );
}
/** A skin around a path; `bulge` is added to the radius, by angle and metres along; rows may run at a `slant`, metres, to follow folds. */
function limb(
  shape: Shape,
  size: P2,
  path: readonly (readonly [...V3, number])[],
  bulge: (a: number, long: number) => number = () => 0,
  slant: (a: number) => number = () => 0,
): void {
  const n = path.length - 1;
  const axes = [0, 1, 2, 3].map((k) => curve(...path.map((p, i): P2 => [i / n, p[k]!])));
  const mid = (t: number): V3 => [axes[0]!(t), axes[1]!(t), axes[2]!(t)];
  let long = 0;
  for (let i = 1; i <= n; i++) long += hypot(...sub(mid(i / n), mid((i - 1) / n)));
  skin(
    shape,
    size,
    (a, even) => {
      const t = even + (slant(a) / long) * sin(PI * even);
      const along = unit(sub(mid(min(1, t + 0.01)), mid(max(0, t - 0.01))));
      const u = unit(cross(along, [0.1, 0.05, 1]));
      const v = cross(along, u);
      const r = axes[3]!(t) + bulge(a, t * long);
      return add(mid(t), add(scale(u, cos(a) * r), scale(v, sin(a) * r)));
    },
    [axes[3]!(0.5) * 2 * PI, long],
  );
}
const egg = (shape: Shape, at: V3, [x, y, z]: V3, cols = 12, rows = 8): void =>
  skin(
    shape,
    [cols, rows],
    (a, t) => {
      const [s, h] = [sin(max(0.02, min(0.98, t)) * PI), -cos(t * PI)];
      return [at[0] - sin(a) * s * x, at[1] + h * y, at[2] - cos(a) * s * z];
    },
    [2 * PI * x, 2 * y],
  );

// Her body under the cloth, by height: half its width and depth, and its middle.
const WIDE = curve(
  [0, 5.2],
  [3, 4.75],
  [9, 4.6],
  [14, 4.65],
  [17, 4.6],
  [20.5, 4.25],
  [24, 4.1],
  [25.8, 3.9],
  [26.9, 3.2],
  [27.6, 2.2],
  [28.4, 1.4],
);
const DEEP = curve(
  [0, 4.9],
  [3, 4.3],
  [9, 4],
  [14, 4],
  [17, 3.9],
  [20.5, 3.4],
  [24, 3],
  [25.8, 2.6],
  [26.9, 2.05],
  [27.6, 1.6],
  [28.4, 1.2],
);
const SIDE = curve([0, 0], [9, -0.1], [16, -0.35], [22, -0.1], [27, 0]);
const BACK = curve([0, 0.2], [9, 0], [16, 0], [22, 0.1], [27, 0.1]);
/** Round the body: metres along the cloth for one radian. */
const ROUND = 4.7;
function body(a: number, y: number): number {
  const p = 2.3;
  const r = (abs(sin(a) / WIDE(y)) ** p + abs(cos(a) / DEEP(y)) ** p) ** (-1 / p);
  const b = a < 0 ? a + 2 * PI : a;
  return (
    r +
    // Breasts; the right knee bent forward, the left leg that carries her, the right foot trailing behind.
    0.75 * (bell(a, 0.5, 0.3) + bell(a, -0.5, 0.3)) * bell(y, 23.9, 1.5) +
    1.15 * bell(a, -0.42, 0.34) * bell(y, 10, 4.2) +
    0.5 * bell(a, 0.5, 0.35) * bell(y, 5, 7) +
    0.9 * bell(b, 3.75, 0.45) * bell(y, 0, 5) +
    0.45 * (bell(b, 2.7, 0.4) + bell(b, 3.6, 0.4)) * bell(y, 15.5, 2.6)
  );
}
const point = (a: number, y: number, r: number): V3 => [
  SIDE(y) - sin(a) * r,
  y,
  BACK(y) - cos(a) * r,
];

/** The tunic below: upright folds, deeper towards the ground. */
const tunic = (a: number, y: number): number => {
  const t = (a * 21) / (2 * PI) + 0.55 * sin(3 * a + 1) + 0.3 * sin(5 * a + 2.2 + y * 0.12);
  return fold(t) * mix(0.75, 0.4, step(0, 9, y)) + 0.14 * fold(2 * t + 0.35);
};
/** The tunic over her chest: finer, gathered at the shoulders and blown out over the girdle. */
const chest = (a: number, y: number): number => {
  const t = (a * 24) / (2 * PI) + 0.45 * sin(3 * a + 0.5) + 0.3 * sin(y * 0.7 + 2 * a);
  return (
    fold(t) * (0.27 + 0.1 * sin(5 * a + y * 0.5)) * (1 - step(26.6, 28, y)) +
    0.35 * bell(y, 20.6, 0.9)
  );
};

// The cloak: its lower and its upper edge by angle, and folds that fan out from where it is held.
const EDGE = [-PI, PI] as const;
const HEM = curve(
  [EDGE[0], 4.6],
  [-2.2, 3.8],
  [-1.3, 4.4],
  [-0.4, 6],
  [0.3, 7.6],
  [0.95, 9.4],
  [1.5, 7],
  [2.3, 5.2],
  [EDGE[1], 4.6],
);
const TOP = curve(
  [EDGE[0], 25],
  [-2.4, 21.6],
  [-1.5, 19],
  [-0.8, 18.8],
  [-0.2, 20.2],
  [0.3, 22.8],
  [0.7, 25.6],
  [1.05, 27],
  [1.5, 27.2],
  [2.1, 27.2],
  [2.7, 26.4],
  [EDGE[1], 25],
);
function cloak(a: number, y: number): number {
  const b = a < -1 ? a + 2 * PI : a;
  const fan = (from: number, high: number, side: number, folds: number): number => {
    const [across, down] = [side * (from - (side > 0 ? a : b)) * ROUND, max(0.3, high - y)];
    const far = hypot(across, down);
    const t =
      folds * atan2(across, down * (1 + 0.035 * far)) +
      0.16 * sin(far * 0.55 + from) +
      0.3 * sin(b * 3 + 1);
    const deep = 0.25 + 0.55 * step(1, 11, far);
    return fold(t) * deep + fold(2 * t + 0.3) * 0.22 * step(7, 13, far);
  };
  const ahead = step(-2, -1.45, a) * (1 - step(1.3, 1.8, a));
  const knee = 1 - 0.45 * bell(a, -0.42, 0.3) * bell(y, 11, 3);
  return (
    (ahead > 0 ? ahead * fan(1.3, 26, 1, 6.5) * knee : 0) +
    (ahead < 1 ? (1 - ahead) * fan(2.05, 28, -1, 6.4) : 0)
  );
}
const cloakAt = (even: number, t: number): V3 => {
  // Columns lean the way the folds do.
  const a = even - 0.55 * (1 - t) * cos(even);
  const [low, high] = [HEM(a), TOP(a)];
  const y = mix(low, high, t);
  // A thick roll of cloth at the upper edge, thin where it lies over the shoulder.
  const roll = mix(0.75, 0.25, step(22, 26, high)) * bell(y, high - 0.75, 0.95);
  const folds = cloak(a, y) * (1 - 0.75 * step(25, 27, y));
  const rope = roll * 0.45 * fold(a * 3.2 + (high - y) * 0.75);
  return point(a, y + (1 - step(0, 0.12, t)) * folds * 0.9, body(a, y) + 0.5 + folds + roll + rope);
};

/** Cloth right on her body between two heights. */
const upright =
  (from: number, to: number, cloth: (a: number, y: number) => number) =>
  (a: number, t: number): V3 => {
    const y = mix(from, to, t);
    return point(a, y, body(a, y) + cloth(a, y));
  };

function dress(s: Shape): void {
  skin(s, [150, 9], upright(0.4, 11, tunic), [30, 11]);
  skin(s, [132, 26], upright(17.6, 28.3, chest), [25, 11]);
  // Both edges of the cloak turn inwards.
  const [cols, rows] = [180, 46];
  skin(
    s,
    [cols, rows + 2],
    (a, t) => {
      const k = t * (rows + 2) - 1;
      const edge = k < 0 || k > rows;
      const u = min(1, max(0, k / rows));
      const [x, y, z] = cloakAt(a, mix(u, step(0, 1, u), 0.35));
      const r = edge ? 0.86 : 1;
      return [SIDE(y) + (x - SIDE(y)) * r, y, BACK(y) + (z - BACK(y)) * r];
    },
    [30, 16],
  );
  // What falls from her left arm, and the arm in it.
  skin(
    s,
    [72, 16],
    (a, t) => {
      const y = mix(7.6 + 0.8 * sin(a * 2 + 1), 20.6, t);
      const f = fold((a * 13) / (2 * PI) + 0.3 * sin(3 * a)) * mix(0.55, 0.2, t);
      const [w, d] = [mix(1.15, 1.35, t), mix(2.1, 2.5, t)];
      return [mix(-4.25, -4.3, t) - sin(a) * (w + f), y, mix(0.7, 0.1, t) - cos(a) * (d + f)];
    },
    [12, 13],
  );
  limb(
    s,
    [40, 26],
    [
      [-2.7, 26.7, 0.2, 0.9],
      [-3.7, 25.4, 0.5, 1.5],
      [-4.4, 22.8, 0.9, 1.55],
      [-4.75, 20.4, 0.8, 1.5],
      [-4.85, 19.6, -0.9, 1.3],
      [-4.6, 19.5, -2, 1.1],
    ],
    (a, long) => 0.32 * fold(long * 0.85 + 1.1 * sin(a + 0.6)),
  );
  // The sleeve slid down from the raised arm.
  limb(
    s,
    [48, 32],
    [
      [2.9, 18, 0.4, 0.8],
      [3.55, 22.4, 0.3, 1.95],
      [3.9, 25.4, 0.1, 2.05],
      [4.5, 28.2, -0.1, 1.8],
      [5, 30.6, -0.3, 1.55],
      [5.2, 31.7, -0.4, 1.2],
    ],
    (a, long) =>
      (0.46 + 0.14 * sin(a * 2 + long)) *
      fold(long * 0.4 + 1.2 * sin(a - 0.5) + 0.3 * sin(long * 0.7) + 0.1 * sin(3 * a)) *
      step(0, 2, long),
    (a) => -3 * sin(a - 0.5),
  );
}

function arms(s: Shape): void {
  limb(
    s,
    [18, 16],
    [
      [4.9, 30, -0.25, 1.15],
      [5.25, 32.3, -0.45, 1.12],
      [5.5, 34, -0.65, 1.12],
      [5.8, 36.2, -0.85, 0.82],
      [5.95, 37.5, -0.95, 0.72],
      [6, 38.4, -0.8, 0.85],
    ],
  );
  egg(s, [6.25, 39.1, -0.55], [0.8, 1.15, 0.65]);
  for (let i = 0; i < 4; i++) {
    const y = 38.4 + i * 0.5;
    const curl = [-1.2, -0.3, 0.7, 1.7, 2.5].map((a): V3 => [
      6.1 + cos(a) * 0.72,
      y + a * 0.05,
      -1 - sin(a) * 0.72,
    ]);
    s.pipe(curl, 0.27, 7);
  }
  s.pipe(
    [
      [5.75, 38.7, -0.4],
      [5.4, 39.5, -0.9],
      [5.6, 40.1, -1.5],
    ],
    0.29,
    7,
  );
}

/** Her head: a skull by height (0 chin, 1 crown), then features pushed out of it. */
const JAW = curve(
  [0, 0.75],
  [0.1, 1.17],
  [0.25, 1.46],
  [0.45, 1.52],
  [0.65, 1.6],
  [0.8, 1.5],
  [0.92, 1.05],
  [1, 0.05],
);
const FACE = curve(
  [0, 1.2],
  [0.08, 1.55],
  [0.2, 1.6],
  [0.45, 1.68],
  [0.6, 1.78],
  [0.75, 1.72],
  [0.92, 1.1],
  [1, 0.05],
);
const NAPE = curve(
  [0, 0.5],
  [0.1, 0.8],
  [0.25, 1.4],
  [0.45, 2],
  [0.65, 2.15],
  [0.8, 1.95],
  [0.92, 1.3],
  [1, 0.05],
);
const NOSE = curve(
  [0.27, 0],
  [0.292, 0.32],
  [0.315, 0.66],
  [0.345, 0.62],
  [0.47, 0.27],
  [0.56, 0.12],
  [0.66, 0],
);
const CHIN = 28.6;
const TALL = 5.2;
const HEAD: V3 = [0.05, CHIN, -0.55];
function headAt(a: number, t: number): V3 {
  const [w, d] = [JAW(t), cos(a) > 0 ? FACE(t) : NAPE(t)];
  const p = 2.25;
  const r = (abs(sin(a) / w) ** p + abs(cos(a) / d) ** p) ** (-1 / p);
  const side = abs(sin(a) * r);
  const ahead = step(0, 0.5, cos(a));
  const face =
    NOSE(t) *
      exp(-((side / mix(0.31, 0.17, step(0.3, 0.42, t))) ** 2)) *
      (t > 0.27 && t < 0.66 ? 1 : 0) +
    0.17 * bell(t, 0.545, 0.035) * bell(side, 0.55, 0.55) -
    0.38 * bell(t, 0.472, 0.036) * bell(side, 0.62, 0.32) +
    0.24 * bell(t, 0.464, 0.017) * bell(side, 0.62, 0.24) +
    0.17 * bell(t, 0.212, 0.018) * bell(side, 0.1, 0.38) +
    0.17 * bell(t, 0.163, 0.02) * bell(side, 0, 0.34) -
    0.12 * bell(t, 0.188, 0.008) * bell(side, 0, 0.5) -
    0.1 * bell(t, 0.125, 0.018) * bell(side, 0, 0.45) +
    0.16 * bell(t, 0.06, 0.045) * bell(side, 0, 0.45) +
    0.08 * bell(t, 0.36, 0.06) * bell(side, 0.95, 0.35);
  // Hair: waves from the parting back over the ears.
  const hair = max(step(0.98, 1.16, abs(a) - 0.7 * step(0.42, 0.1, t)), step(0.62, 0.68, t));
  const wave = 0.24 + 0.2 * fold(7 * t + 0.5 * sin(4 * a) - abs(a) * 0.9);
  const q = r + ahead * face * (1 - hair) + hair * wave * step(1, 0.88, t);
  return [HEAD[0] - sin(a) * q, CHIN + t * TALL, HEAD[2] - cos(a) * q];
}
function head(s: Shape): void {
  // Angles lie closer together in her face.
  skin(s, [72, 60], (a, t) => headAt(a * mix(0.4, 1, (a / PI) ** 2), t), [12, 6]);
  limb(
    s,
    [20, 6],
    [
      [0, 26.8, 0.1, 1.75],
      [0, 27.9, 0, 1.25],
      [0.02, 29, -0.1, 1.15],
      [0.05, 30, -0.2, 1.2],
    ],
  );
  egg(s, [0.05, 30.7, 1.9], [0.95, 0.9, 0.9]);
  for (const x of [-1, 1])
    limb(
      s,
      [10, 14],
      [
        [x * 0.9, 30.2, 1, 0.45],
        [x * 1.15, 28.7, 0.75, 0.42],
        [x * 1.35, 27.4, 0.2, 0.4],
        [x * 1.45, 26.5, -1, 0.3],
        [x * 1.4, 25.8, -1.7, 0.12],
      ],
      (a, long) => 0.1 * sin(long * 4 + a),
    );
}

/** The diadem leans out from her brow, tall ahead and low at the ears. */
const REACH = 1.8;
function crownAt(a: number, up: number, out = 0): V3 {
  const high = mix(0.55, 1.45, cos((a / REACH) * (PI / 2)) ** 0.8);
  const [w, d] = [2 + up * 0.22 + out, 2.2 + up * 0.38 + out];
  return [HEAD[0] - sin(a) * w, 32 + up * high, HEAD[2] + 0.1 - cos(a) * d];
}
function diadem(kit: Kit, s: Shape): void {
  const rim: P2[] = [
    [0, -0.35],
    [0, 0.06],
    [0.12, 0.1],
    [0.16, 0],
    [0.78, 0],
    [0.82, 0.12],
    [1, 0.14],
    [1, -0.3],
    [0.2, -0.35],
  ];
  // A hard edge between any two rows.
  for (let i = 1; i < rim.length; i++)
    skin(
      s,
      [50, 1],
      (a, t) => crownAt(a, ...(rim[i - 1 + t] as [number, number])),
      [7, 0.4],
      [-REACH, REACH],
    );
  for (let i = 0; i < 25; i++) {
    const [a, w] = [(i - 12) * 0.137, 0.043];
    kit
      .near("glass")
      .face([
        crownAt(a - w, 0.26, 0.02),
        crownAt(a + w, 0.26, 0.02),
        crownAt(a + w, 0.7, 0.02),
        crownAt(a - w, 0.7, 0.02),
      ]);
    if (i % 2 === 0) kit.near("lineLampWarm").lamp(crownAt(a, 0.5, 0.05), 0.09, 0.6);
  }
}
/** Seven rays: half a star that leans forward. */
function rays(s: Shape): void {
  for (let i = -3; i <= 3; i++) {
    const b = i * 0.44;
    const out: V3 = [sin(b), cos(b) * 0.8, -cos(b) * 0.6];
    const from: V3 = add([HEAD[0], 32.35, HEAD[2] - 0.2], scale(out, 1.75));
    const tip = add(from, scale(out, 3.35));
    const flat = unit(cross(out, [0, 0.6, 0.8]));
    const n = cross(flat, out);
    const ring = [scale(flat, 0.33), scale(n, 0.16), scale(flat, -0.33), scale(n, -0.16)];
    ring.forEach((p, k) => {
      const q = ring[(k + 1) % 4]!;
      s.facing([add(from, p), add(from, q), tip], add(p, q));
    });
  }
}

const TORCH: V3 = [6.1, 0, -1];
function torch(kit: Kit, s: Shape, near: boolean): void {
  const flame = near ? kit.near("floodGold") : kit.far("floodGold");
  const sides = near ? 24 : 7;
  if (near)
    s.lathe(
      TORCH,
      [
        [36.7, 0.02],
        [36.85, 0.25],
        [37.1, 0.3],
        [37.3, 0.2],
        [37.6, 0.36],
        [40.6, 0.5],
        [40.8, 0.72],
        [41, 0.55],
        [41.3, 0.7],
        [41.7, 1.2],
        [42, 1.75],
      ],
      sides,
    );
  else
    s.lathe(
      TORCH,
      [
        [36.8, 0.1],
        [40.7, 0.55],
        [42, 1.75],
      ],
      sides,
    );
  s.lathe(
    TORCH,
    [
      [42, 1.75],
      [42.12, 1.85],
      [42.12, 1.7],
      [42.85, 1.7],
    ],
    sides,
  );
  s.lathe(
    TORCH,
    [
      [42.85, 1.7],
      [42.85, 1.82],
      [42.98, 1.82],
      [42.98, 1.55],
      [42.2, 1.55],
      [42.2, 0],
    ],
    sides,
  );
  if (near)
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 2 * PI;
      s.box([TORCH[0] + cos(a) * 1.72, 42.5, TORCH[2] + sin(a) * 1.72], [0.16, 0.7, 0.16]);
    }
  const fire = curve(
    [0, 0.75],
    [0.1, 1],
    [0.3, 1.2],
    [0.5, 1.02],
    [0.75, 0.58],
    [0.92, 0.22],
    [1, 0.02],
  );
  skin(
    flame,
    near ? [48, 24] : [6, 4],
    (a, t) => {
      const r =
        fire(t) * (1 + (near ? 0.34 * fold((a * 7) / (2 * PI) + t * 1.1) * step(1, 0.7, t) : 0));
      const lean = 0.3 * t * sin(t * 4);
      return [TORCH[0] - sin(a) * r + lean, mix(42.2, 46.05, t), TORCH[2] - cos(a) * r];
    },
    [6, 4],
  );
}

// The tablet: its middle, across, up and the way it looks.
const MIDDLE: V3 = [-4.75, 22.7, -3];
const LOOK = unit([-0.66, 0.16, -0.76]);
const ACROSS = unit(cross([-0.2, 1, 0.1], LOOK));
const UP = cross(LOOK, ACROSS);
const onTablet = (x: number, y: number, out = 0): V3 =>
  add(MIDDLE, add(scale(ACROSS, x), add(scale(UP, y), scale(LOOK, out))));
/** Strokes of the letters in a field of 4 by 6. */
const LETTERS: Record<string, readonly (readonly [number, number, number, number])[]> = {
  J: [
    [3, 6, 3, 0],
    [3, 0, 0.5, 0],
    [0.5, 0, 0.5, 1.6],
  ],
  U: [
    [0.3, 6, 0.3, 0],
    [0.3, 0, 3.5, 0],
    [3.5, 0, 3.5, 6],
  ],
  L: [
    [0.5, 6, 0.5, 0],
    [0.5, 0, 3.4, 0],
  ],
  Y: [
    [0, 6, 2, 3],
    [4, 6, 2, 3],
    [2, 3, 2, 0],
  ],
  I: [[2, 6, 2, 0]],
  V: [
    [0, 6, 2, 0],
    [2, 0, 4, 6],
  ],
  M: [
    [0, 0, 0, 6],
    [0, 6, 2, 1.5],
    [2, 1.5, 4, 6],
    [4, 6, 4, 0],
  ],
  D: [
    [0.5, 0, 0.5, 6],
    [0.5, 6, 3.5, 4.5],
    [3.5, 4.5, 3.5, 1.5],
    [3.5, 1.5, 0.5, 0],
  ],
  C: [
    [3.6, 5.6, 0.5, 6],
    [0.5, 6, 0.5, 0],
    [0.5, 0, 3.6, 0.4],
  ],
  X: [
    [0, 0, 4, 6],
    [0, 6, 4, 0],
  ],
};
function tablet(s: Shape, near: boolean): void {
  const plate = (w: number, h: number, thick: number, out: number): void => {
    s.plate(
      [
        [-w / 2, -h / 2],
        [w / 2, -h / 2],
        [w / 2, h / 2],
        [-w / 2, h / 2],
      ],
      [],
      onTablet(0, 0, out),
      ACROSS,
      UP,
      thick,
    );
  };
  plate(4.1, 7.15, 0.55, 0);
  if (!near) return;
  for (const [x, y, w, h] of [
    [0, 3.4, 4.1, 0.28],
    [0, -3.4, 4.1, 0.28],
    [1.92, 0, 0.26, 6.5],
    [-1.92, 0, 0.26, 6.5],
  ] as const)
    s.plate(
      [
        [x - w / 2, y - h / 2],
        [x + w / 2, y - h / 2],
        [x + w / 2, y + h / 2],
        [x - w / 2, y + h / 2],
      ],
      [],
      onTablet(0, 0, 0.3),
      ACROSS,
      UP,
      0.14,
    );
  ["JULY", "IV", "MDCC", "LXXVI"].forEach((word, line) =>
    [...word].forEach((letter, i) => {
      const x = (i - (word.length - 1) / 2) * 0.68 - 0.24;
      const y = 1.75 - line * 1.2;
      for (const [a, b, c, d] of LETTERS[letter]!)
        s.bar(
          onTablet(x + a * 0.12, y + b * 0.12, 0.29),
          onTablet(x + c * 0.12, y + d * 0.12, 0.29),
          0.1,
          0.1,
        );
    }),
  );
  // Fingers under its lower edge.
  egg(s, onTablet(0.5, -3.75, -0.1), [0.85, 0.5, 0.85]);
  for (let i = 0; i < 4; i++) {
    const x = -0.45 + i * 0.52;
    s.pipe(
      [
        onTablet(x, -3.8, -0.3),
        onTablet(x, -3.85, 0.3),
        onTablet(x + 0.03, -3.4, 0.55),
        onTablet(x + 0.06, -2.6 - abs(i - 1.5) * 0.12, 0.5),
      ],
      0.23,
      7,
    );
  }
}

/** Her outline with all the cloth on. */
const coarse = (a: number, y: number): V3 => {
  const wrapped = y > HEM(a) && y < TOP(a) ? 0.55 : 0;
  const arm = 0.9 * bell(a, 1.5, 0.45) * step(6, 9, y) * step(27, 24, y);
  const sleeve = 0.9 * bell(a, -1.55, 0.4) * step(17, 21, y) * step(28, 25, y);
  return point(a, y, body(a, y) + wrapped + arm + sleeve);
};
/** One coarse skin for the distance, as wide as the cloth over cloth. */
function distant(kit: Kit): void {
  const s = kit.far("floodCopperMid");
  const heights = [0, 2.5, 6, 10, 14, 17, 20, 22.5, 25, 26.8, 28.3];
  skin(s, [22, heights.length - 1], (a, t) => coarse(a, heights[Math.round(t * 10)]!), [30, 28]);
  skin(
    s,
    [9, 7],
    (a, t) => {
      const [x, y, z] = headAt(a, min(0.98, t));
      return [x * 1.08, y, z * 1.05];
    },
    [12, 6],
  );
  limb(
    s,
    [6, 1],
    [
      [0, 27.5, 0, 1.3],
      [0, 29.5, -0.1, 1.2],
    ],
  );
  skin(s, [6, 1], (a, t) => crownAt(a, t, 0.05), [7, 1.4], [-REACH, REACH]);
  skin(s, [6, 1], (a, t) => crownAt(a, 1 - t, -0.2), [7, 1.4], [-REACH, REACH]);
  limb(
    s,
    [7, 5],
    [
      [3.7, 24, 0.1, 2],
      [4.5, 28.2, -0.1, 1.75],
      [5.2, 31.9, -0.4, 1.2],
      [5.5, 34.2, -0.65, 1.05],
      [5.95, 37.5, -0.95, 0.75],
      [6.2, 40.3, -0.95, 0.95],
    ],
  );
  tablet(s, false);
  torch(kit, s, false);
}

/** Floodlights at the fort's points: from ahead on both sides, weaker from behind. */
const LIGHTS = (
  [
    [1, -0.6, -1, 1],
    [-1.2, -0.6, -0.4, 0.55],
    [-0.2, -0.6, 1, 0.6],
  ] as const
).map(([x, y, z, strong]) => scale(unit([x, y, z]), strong));
const LEVELS = [
  ["floodCopperDim", 0, 0.26],
  ["floodCopperMid", 0.26, 0.68],
  ["floodCopperBright", 0.68, 9],
] as const;

/** Everything over the granite; `y` 0 is the top of the pedestal. */
export function figure(kit: Kit, y: number): void {
  const near = new Shape([5, 5]).place([0, y, 0]);
  const others = [
    kit.far("floodCopperMid"),
    kit.near("floodGold"),
    kit.far("floodGold"),
    kit.near("glass"),
    kit.near("lineLampWarm"),
  ];
  for (const s of others) s.place([0, y, 0]);
  dress(near);
  arms(near);
  head(near);
  diadem(kit, near);
  torch(kit, near, true);
  tablet(near, true);
  distant(kit);
  for (const s of [near, kit.far("floodCopperMid")]) rays(s);
  // Feet: the left one ahead, the right one with its heel up; what is left of the chain.
  egg(near, [-1.9, 0.75, -4.9], [0.75, 0.5, 1.2]);
  egg(near, [2.5, 1.1, 4.6], [0.8, 0.8, 1.5]);
  near.pipe(
    [
      [0.6, 0.75, -5.6],
      [1.4, 0.72, -5.2],
      [2.2, 0.75, -5.5],
      [3, 0.72, -5],
    ],
    0.16,
    5,
  );
  for (const s of others) s.place();
  const made = near.build();
  for (const [stuff, from, to] of LEVELS)
    kit.near(stuff).part(made, (n) => {
      const light = LIGHTS.reduce((sum, l) => sum + max(0, dot(n, l)), 0);
      return light >= from && light < to;
    });
}
