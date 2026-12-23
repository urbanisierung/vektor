/**
 * The hard parts of a runner, built from lofted superellipse sections. Body space: +X right, +Y up,
 * front -Z. Limbs have their joint at the origin and run down -Y.
 */
import type { MeshData } from "@vektor/engine";
import { add, cross, dot, Mesher, scale, sub, unit, type V3 } from "@vektor/shell";

/** Bone lengths and joint places in metres, shared with the animation. */
export const Size = {
  upperArm: 0.29,
  forearm: 0.265,
  thigh: 0.43,
  shin: 0.43,
  ankle: 0.085,
  /** From the ankle forward to the ball of the foot. */
  ball: 0.12,
  hipX: 0.092,
  /** Pelvis to abdomen to chest. */
  abdomen: 0.105,
  chest: 0.09,
  neck: 0.345,
  head: 0.09,
  shoulderX: 0.195,
  shoulderY: 0.29,
} as const;

export const PARTS = [
  "pelvis",
  "abdomen",
  "chest",
  "head",
  "upperArm",
  "forearm",
  "handL",
  "handR",
  "openHand",
  "thigh",
  "shin",
  "foot",
] as const;
export type PartName = (typeof PARTS)[number];

export interface Part {
  shell?: Mesher;
  dark: Mesher;
  visor?: Mesher;
}

/** One cross-section: height, half width, half depth, depth offset. */
export type Section = readonly [y: number, rx: number, rz: number, cz?: number];

const TAU = Math.PI * 2;
const power = (v: number, n: number): number => Math.sign(v) * Math.abs(v) ** (2 / n);

/** Catmull-Rom through the sections, `steps` rows per span. */
function smooth(sections: readonly Section[], steps: number): Section[] {
  const out: Section[] = [];
  const last = sections.length - 1;
  for (let i = 0; i < last; i++) {
    const p = [i - 1, i, i + 1, i + 2].map((k) => sections[Math.min(Math.max(k, 0), last)]!);
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const at = (k: number): number => {
        const [a, b, c, d] = p.map((q) => q[k] ?? 0) as [number, number, number, number];
        return (
          0.5 *
          (2 * b +
            (c - a) * t +
            (2 * a - 5 * b + 4 * c - d) * t * t +
            (3 * b - a - 3 * c + d) * t * t * t)
        );
      };
      // Heights stay linear, so that rows never fold back over each other.
      out.push([p[1]![0] + (p[2]![0] - p[1]![0]) * t, at(1), at(2), at(3)]);
    }
  }
  out.push(sections[last]!);
  return out;
}

/** The point of a section at angle `a`: 0 is +X, a quarter turn is the front (-Z). */
function point(s: Section, a: number, n: number, lift = 0): V3 {
  return [
    (s[1] + lift) * power(Math.cos(a), n),
    s[0],
    (s[3] ?? 0) - (s[2] + lift) * power(Math.sin(a), n),
  ];
}

const centre = (row: readonly V3[]): V3 => scale(row.reduce(add), 1 / row.length);
const column = (rows: V3[][], k: number): V3[] => rows.map((r) => r[k]!);

/** A mirror image in X. */
function mirrored(m: Mesher): Mesher {
  const out = new Mesher();
  out.append(m, undefined, true);
  return out;
}

/** Closes rows into a solid with flat end caps, turned so that it faces outwards. */
export function solid(m: Mesher, rows: V3[][]): void {
  let volume = 0;
  for (let r = 1; r < rows.length; r++) {
    const [p, q] = [rows[r - 1]!, rows[r]!];
    for (let i = 0; i < p.length; i++) {
      const j = (i + 1) % p.length;
      volume += dot(p[i]!, cross(p[j]!, q[j]!)) + dot(p[i]!, cross(q[j]!, q[i]!));
    }
  }
  const first = rows[0]!;
  const end = rows.at(-1)!;
  for (let i = 0; i < first.length; i++) {
    const j = (i + 1) % first.length;
    volume += dot(centre(first), cross(first[j]!, first[i]!));
    volume += dot(centre(end), cross(end[i]!, end[j]!));
  }
  const turned = volume < 0 ? rows.map((row) => row.toReversed()) : rows;
  m.grid(turned, true);
  for (const [row, next] of [
    [turned[0]!, turned[1]!],
    [turned.at(-1)!, turned.at(-2)!],
  ] as const) {
    const c = centre(row);
    const out = sub(c, centre(next));
    for (let i = 0; i < row.length; i++) m.face([c, row[i]!, row[(i + 1) % row.length]!], out);
  }
}

/** A sculpted shell along Y. */
export function loft(
  m: Mesher,
  sections: readonly Section[],
  segments: number,
  n = 2.3,
  x = 0,
  steps = 2,
): void {
  solid(
    m,
    smooth(sections, steps).map((s) =>
      Array.from({ length: segments }, (_, k) => add(point(s, (k / segments) * TAU, n), [x, 0, 0])),
    ),
  );
}

/** The section at height `y`, between the given ones. */
export function sectionAt(sections: readonly Section[], y: number): Section {
  for (let i = 1; i < sections.length; i++) {
    const [a, b] = [sections[i - 1]!, sections[i]!];
    if ((y - a[0]) * (y - b[0]) > 0) continue;
    const t = (y - a[0]) / (b[0] - a[0] || 1);
    const at = (k: 1 | 2 | 3): number => (a[k] ?? 0) + ((b[k] ?? 0) - (a[k] ?? 0)) * t;
    return [y, at(1), at(2), at(3)];
  }
  return sections[0]!;
}

/** A thin raised line down a shell at angle `a`: a panel seam. */
function seam(
  m: Mesher,
  sections: readonly Section[],
  a: number,
  y0: number,
  y1: number,
  n: number,
  width = 0.005,
): void {
  // Along the curve that the shell is lofted through, or the line would dip into it.
  const curve = smooth(sections, 2);
  const rows = Array.from({ length: 9 }, (_, i) => {
    const s = sectionAt(curve, y0 + ((y1 - y0) * i) / 8);
    const half = width / 2 / Math.max(s[1], s[2]);
    return [point(s, a - half, n, 0.0006), point(s, a, n, 0.0028), point(s, a + half, n, 0.0006)];
  });
  const mid = point(sectionAt(sections, (y0 + y1) / 2), a, n);
  const flip =
    dot(cross(sub(rows[0]![2]!, rows[0]![0]!), sub(rows[8]![0]!, rows[0]![0]!)), mid) < 0;
  m.grid(flip ? rows.map((r) => r.toReversed()) : rows);
}

/** A curved plate over part of a shell, `lift` metres above it, with side walls down to it. */
function patch(
  m: Mesher,
  sections: readonly Section[],
  y0: number,
  y1: number,
  a0: number,
  a1: number,
  n: number,
  lift: number,
  segments = 16,
  steps = 6,
  pinch = 0,
): void {
  const curve = smooth(sections, 2);
  const surface = (up: number): V3[][] =>
    Array.from({ length: steps + 1 }, (_row, i) => {
      const s = sectionAt(curve, y0 + ((y1 - y0) * i) / steps);
      return Array.from({ length: segments + 1 }, (_, k) => {
        // Rounded corners: the ends of the outer rows come in.
        const edge = Math.abs((2 * i) / steps - 1) ** 4 * pinch;
        const mid = (a0 + a1) / 2;
        const a = mid + (a0 + ((a1 - a0) * k) / segments - mid) * (1 - edge);
        return point(s, a, n, up);
      });
    });
  const top = surface(lift);
  const base = surface(-0.001);
  m.grid(top);
  const wall = (p: readonly V3[], q: readonly V3[], out: V3): void => {
    for (let i = 1; i < p.length; i++) m.face([p[i - 1]!, p[i]!, q[i]!, q[i - 1]!], out);
  };
  wall(base[0]!, top[0]!, [0, -1, 0]);
  wall(base[steps]!, top[steps]!, [0, 1, 0]);
  const side = (k: number, sign: number): void => {
    const a = k === 0 ? a0 : a1;
    wall(column(base, k), column(top, k), [-Math.sin(a) * sign, 0, -Math.cos(a) * sign]);
  };
  side(0, -1);
  side(segments, 1);
}

/** A rounded rod from `a` to `b`. */
export function capsule(m: Mesher, a: V3, b: V3, r0: number, r1: number, sides = 8): void {
  const axis = unit(sub(b, a));
  const u = unit(cross(axis, Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
  const v = cross(axis, u);
  const ring = (at: V3, along: number, r: number): V3[] =>
    Array.from({ length: sides }, (_, k) => {
      const t = (k / sides) * TAU;
      return add(
        add(at, scale(axis, along)),
        add(scale(u, Math.cos(t) * r), scale(v, Math.sin(t) * r)),
      );
    });
  solid(m, [
    ring(a, -r0 * 0.65, r0 * 0.6),
    ring(a, r0 * 0.05, r0),
    ring(b, -r1 * 0.05, r1),
    ring(b, r1 * 0.65, r1 * 0.6),
  ]);
}

function ball(m: Mesher, at: V3, r: number, sides = 10): void {
  const rows = Array.from({ length: 5 }, (_row, i) => {
    const e = ((i / 4) * 0.9 - 0.45) * Math.PI;
    return Array.from({ length: sides }, (_, k): V3 => {
      const a = (k / sides) * TAU;
      return add(at, [
        Math.cos(a) * Math.cos(e) * r,
        Math.sin(e) * r,
        Math.sin(a) * Math.cos(e) * r,
      ]);
    });
  });
  solid(m, rows);
}

/** A disc across X with chamfered rims: a hinge. */
function hinge(m: Mesher, x: number, y: number, z: number, half: number, r: number): void {
  const rows = (
    [
      [-half, r * 0.72],
      [-half * 0.75, r],
      [half * 0.75, r],
      [half, r * 0.72],
    ] as const
  ).map(([dx, q]) =>
    Array.from({ length: 10 }, (_, k): V3 => {
      const a = (k / 10) * TAU;
      return [x + dx, y + Math.cos(a) * q, z + Math.sin(a) * q];
    }),
  );
  solid(m, rows);
}

const FRONT = Math.PI / 2;
const BACK = -Math.PI / 2;

/** The torso above the lower rib seam. */
export const CHEST: readonly Section[] = [
  [0.078, 0.11, 0.08, -0.002],
  [0.13, 0.134, 0.098, -0.012],
  [0.2, 0.162, 0.112, -0.016],
  [0.265, 0.176, 0.106, -0.008],
  [0.31, 0.164, 0.09, 0.004],
  [0.34, 0.12, 0.072, 0.01],
  [0.356, 0.062, 0.05, 0.012],
];

export const UPPER_ARM: readonly Section[] = [
  [-0.098, 0.039, 0.042],
  [-0.14, 0.044, 0.048, -0.003],
  [-0.2, 0.04, 0.043],
  [-0.258, 0.031, 0.033],
];

export const DELTOID: readonly Section[] = [
  [-0.082, 0.045, 0.048],
  [-0.04, 0.057, 0.06],
  [0.01, 0.058, 0.062],
  [0.042, 0.042, 0.048],
  [0.056, 0.016, 0.022],
];

export const FOREARM: readonly Section[] = [
  [-0.032, 0.034, 0.036],
  [-0.08, 0.046, 0.045],
  [-0.14, 0.04, 0.038],
  [-0.2, 0.029, 0.031],
  [-0.238, 0.025, 0.029],
];

export const SHIN: readonly Section[] = [
  [-0.388, 0.03, 0.034],
  [-0.31, 0.034, 0.038, 0.003],
  [-0.21, 0.047, 0.054, 0.012],
  [-0.13, 0.056, 0.064, 0.012],
  [-0.075, 0.052, 0.055, 0.002],
  [-0.05, 0.045, 0.047],
];

const THIGH: readonly Section[] = [
  [-0.382, 0.045, 0.05],
  [-0.31, 0.056, 0.062, -0.002],
  [-0.2, 0.072, 0.078, -0.006],
  [-0.11, 0.08, 0.084, -0.002],
  [-0.055, 0.074, 0.078],
  [-0.028, 0.056, 0.062],
];

const HELMET: readonly Section[] = [
  [-0.012, 0.042, 0.052, -0.022],
  [0.02, 0.07, 0.086, -0.018],
  [0.07, 0.088, 0.106, -0.01],
  [0.13, 0.095, 0.113, 0],
  [0.18, 0.087, 0.104, 0.006],
  [0.214, 0.064, 0.078, 0.008],
  [0.233, 0.026, 0.032, 0.008],
];

function torso(part: PartName): Part {
  const shell = new Mesher();
  const dark = new Mesher();
  if (part === "pelvis") {
    const hips: Section[] = [
      [-0.042, 0.07, 0.068, -0.004],
      [-0.012, 0.11, 0.09, -0.004],
      [0.035, 0.132, 0.096],
      [0.082, 0.112, 0.082],
    ];
    loft(shell, hips, 26, 2.5);
    loft(
      dark,
      [
        [-0.098, 0.028, 0.042],
        [-0.06, 0.05, 0.062],
        [0.02, 0.09, 0.07],
        [0.11, 0.084, 0.062],
      ],
      14,
      2.4,
      0,
      1,
    );
    seam(dark, hips, FRONT, -0.035, 0.08, 2.5, 0.009);
    seam(dark, hips, BACK, -0.035, 0.08, 2.5, 0.009);
    ball(dark, [-Size.hipX, -0.002, 0], 0.055);
    ball(dark, [Size.hipX, -0.002, 0], 0.055);
  } else if (part === "abdomen") {
    // A segmented spine: bellows of alternating rings.
    const rings: Section[] = [];
    for (let i = 0; i <= 8; i++) {
      const wide = i % 2 ? 0.086 : 0.066;
      rings.push([-0.04 + i * 0.019, wide, wide * 0.72]);
    }
    loft(dark, rings, 20, 2.4, 0, 1);
    capsule(dark, [0, -0.04, 0.052], [0, 0.11, 0.052], 0.022, 0.022, 8);
  } else {
    const ribs: Section[] = [
      [-0.008, 0.094, 0.07],
      [0.02, 0.104, 0.077],
      [0.064, 0.11, 0.082, -0.002],
    ];
    loft(shell, ribs, 24, 2.5, 0, 1);
    loft(shell, CHEST, 28, 2.6);
    loft(
      dark,
      [
        [-0.025, 0.074, 0.054],
        [0.07, 0.098, 0.07],
        [0.2, 0.132, 0.086, -0.008],
        [0.32, 0.12, 0.066, 0.006],
        [0.36, 0.06, 0.048, 0.01],
      ],
      14,
      2.3,
      0,
      1,
    );
    seam(dark, CHEST, FRONT, 0.078, 0.34, 2.6, 0.006);
    seam(dark, ribs, FRONT, -0.008, 0.064, 2.5, 0.006);
    for (const side of [-1, 1]) {
      seam(dark, CHEST, FRONT + side * 0.82, 0.08, 0.315, 2.6);
      seam(dark, ribs, FRONT + side * 0.9, -0.006, 0.064, 2.5);
      ball(dark, [side * 0.163, Size.shoulderY - 0.004, 0.004], 0.047);
    }
    // Collar and neck: the helmet turns on it.
    loft(
      dark,
      [
        [0.34, 0.064, 0.058, 0.01],
        [0.37, 0.05, 0.048, 0.008],
        [0.39, 0.036, 0.038, 0.006],
        [0.46, 0.037, 0.04, 0.002],
      ],
      14,
      2.3,
      0,
      1,
    );
    // Spine plates on the back.
    for (let i = 0; i < 3; i++) {
      patch(
        dark,
        CHEST,
        0.085 + i * 0.033,
        0.11 + i * 0.033,
        BACK - 0.2,
        BACK + 0.2,
        2.6,
        0.006,
        6,
        2,
      );
    }
  }
  return { shell: part === "abdomen" ? undefined : shell, dark };
}

function head(): Part {
  const shell = new Mesher();
  const dark = new Mesher();
  const visor = new Mesher();
  loft(shell, HELMET, 28, 2.25);
  patch(visor, HELMET, 0.04, 0.142, FRONT - 1.28, FRONT + 1.28, 2.25, 0.006, 20, 6, 0.16);
  patch(dark, HELMET, 0.03, 0.152, FRONT - 1.4, FRONT + 1.4, 2.25, 0.002, 18, 5, 0.14);
  // Breather under the visor.
  patch(dark, HELMET, -0.004, 0.022, FRONT - 0.5, FRONT + 0.5, 2.25, 0.004, 8, 2);
  seam(dark, HELMET, BACK, 0.01, 0.228, 2.25, 0.007);
  seam(dark, HELMET, FRONT, 0.158, 0.228, 2.25, 0.006);
  for (const side of [-1, 1]) {
    hinge(dark, side * 0.093, 0.082, 0.012, 0.01, 0.034);
    hinge(shell, side * 0.102, 0.082, 0.012, 0.006, 0.022);
  }
  return { shell, dark, visor };
}

/** The glowing line across the visor. */
export function slit(): Mesher {
  const m = new Mesher();
  patch(m, HELMET, 0.088, 0.099, FRONT - 0.92, FRONT + 0.92, 2.25, 0.0082, 20, 2);
  return m;
}

function arm(part: "upperArm" | "forearm"): Part {
  const shell = new Mesher();
  const dark = new Mesher();
  if (part === "upperArm") {
    loft(shell, DELTOID, 16, 2.3, 0, 1);
    loft(shell, UPPER_ARM, 16, 2.3, 0, 1);
    ball(dark, [0, 0, 0], 0.046);
    capsule(dark, [0, -0.02, 0], [0, -Size.upperArm + 0.01, 0], 0.028, 0.024);
    for (const a of [0, Math.PI]) seam(dark, UPPER_ARM, a, -0.1, -0.255, 2.3, 0.004);
  } else {
    loft(shell, FOREARM, 16, 2.4, 0, 1);
    hinge(dark, 0, 0, 0, 0.033, 0.032);
    hinge(shell, 0, 0, 0, 0.037, 0.013);
    capsule(dark, [0, 0, 0], [0, -Size.forearm, 0], 0.022, 0.019);
    hinge(dark, 0, -Size.forearm + 0.012, 0, 0.022, 0.024);
    seam(dark, FOREARM, BACK, -0.04, -0.232, 2.4, 0.004);
    seam(dark, FOREARM, FRONT, -0.09, -0.232, 2.4, 0.004);
  }
  return { shell, dark };
}

function leg(part: "thigh" | "shin" | "foot"): Part {
  const shell = new Mesher();
  const dark = new Mesher();
  if (part === "thigh") {
    loft(shell, THIGH, 20, 2.3, 0, 1);
    capsule(dark, [0, 0, 0], [0, -Size.thigh + 0.02, 0], 0.04, 0.032);
    for (const a of [0, Math.PI]) seam(dark, THIGH, a, -0.06, -0.37, 2.3);
    seam(dark, THIGH, BACK, -0.08, -0.37, 2.3, 0.009);
  } else if (part === "shin") {
    loft(shell, SHIN, 18, 2.3, 0, 1);
    hinge(dark, 0, 0, 0, 0.046, 0.043);
    hinge(shell, 0, 0, 0, 0.051, 0.018);
    // Knee cap.
    loft(
      shell,
      [
        [-0.045, 0.016, 0.01, -0.043],
        [-0.012, 0.031, 0.017, -0.043],
        [0.022, 0.031, 0.017, -0.042],
        [0.046, 0.015, 0.01, -0.038],
      ],
      12,
      2.6,
      0,
      1,
    );
    capsule(dark, [0, 0, 0], [0, -Size.shin + 0.01, 0], 0.028, 0.022);
    seam(dark, SHIN, BACK, -0.08, -0.38, 2.3, 0.007);
  } else {
    // The shoe, lofted heel to toe: sections are (z, half width, top, bottom).
    const shoe = (
      m: Mesher,
      sections: readonly (readonly [number, number, number, number])[],
      n: number,
    ): void => {
      solid(
        m,
        sections.map(([z, w, top, bottom]) =>
          Array.from({ length: 14 }, (_, k): V3 => {
            const a = (k / 14) * TAU;
            const half = (top - bottom) / 2;
            return [w * power(Math.cos(a), n), bottom + half * (1 + power(Math.sin(a), n)), z];
          }),
        ),
      );
    };
    shoe(
      shell,
      [
        [0.058, 0.026, -0.012, -0.058],
        [0.038, 0.04, 0.008, -0.064],
        [0.0, 0.043, -0.004, -0.064],
        [-0.045, 0.045, -0.018, -0.064],
        [-0.1, 0.049, -0.036, -0.064],
        [-0.145, 0.045, -0.045, -0.064],
        [-0.172, 0.03, -0.05, -0.064],
      ],
      2.6,
    );
    shoe(
      dark,
      [
        [0.068, 0.028, -0.052, -0.079],
        [0.052, 0.044, -0.05, -Size.ankle],
        [0.0, 0.043, -0.057, -0.082],
        [-0.06, 0.049, -0.057, -Size.ankle],
        [-0.12, 0.054, -0.057, -Size.ankle],
        [-0.165, 0.044, -0.056, -0.081],
        [-0.188, 0.022, -0.054, -0.068],
      ],
      3.4,
    );
    ball(dark, [0, 0, 0], 0.031);
    capsule(dark, [0, 0.04, 0.002], [0, -0.02, 0.002], 0.027, 0.031);
  }
  return { shell, dark };
}

/** The right hand: fingers down -Y, palm towards -X, thumb in front. `curl` in radians per joint. */
function hand(curl: number, spread: number): Part {
  const shell = new Mesher();
  const dark = new Mesher();
  loft(
    dark,
    [
      [0.008, 0.019, 0.026],
      [-0.028, 0.02, 0.036],
      [-0.068, 0.017, 0.043],
      [-0.092, 0.012, 0.04],
    ],
    14,
    2.8,
    0,
    1,
  );
  // Cuff and the plate on the back of the hand.
  loft(
    shell,
    [
      [-0.008, 0.026, 0.031],
      [0.022, 0.028, 0.032],
    ],
    14,
    2.4,
    0,
    1,
  );
  patch(
    shell,
    [
      [-0.02, 0.019, 0.032],
      [-0.075, 0.018, 0.043],
    ],
    -0.07,
    -0.014,
    -1,
    1,
    3,
    0.0065,
    8,
    3,
    0.2,
  );
  // The guard over the knuckles.
  capsule(shell, [0.011, -0.086, -0.032], [0.011, -0.087, 0.032], 0.0105, 0.0095, 8);
  const lengths = [0.031, 0.025, 0.021];
  for (let f = 0; f < 4; f++) {
    const z = -0.03 + f * 0.02;
    const reach = [0.95, 1.05, 1, 0.82][f]!;
    let at: V3 = [0.001, -0.09 + Math.abs(f - 1.5) * 0.003, z];
    let angle = 0;

    for (let j = 0; j < 3; j++) {
      angle += curl * (j === 0 ? 0.8 : 1) * (0.82 + f * 0.11);
      const dir: V3 = unit([-Math.sin(angle), -Math.cos(angle), (f - 1.5) * spread]);
      const next = add(at, scale(dir, lengths[j]! * reach));
      const r = 0.0105 - j * 0.0009;
      capsule(dark, at, next, r, r - 0.0006, 6);
      // A plate of shell on the back of the first phalanx.
      if (j > 0) {
        at = next;
        continue;
      }
      const out: V3 = [Math.cos(angle) * r * 0.55, -Math.sin(angle) * r * 0.55, 0];
      capsule(
        shell,
        add(add(at, scale(dir, lengths[j]! * reach * 0.28)), out),
        add(add(at, scale(dir, lengths[j]! * reach * 0.72)), out),
        r * 0.66,
        r * 0.56,
        5,
      );
      at = next;
    }
  }
  // Thumb.
  const root: V3 = [-0.006, -0.026, -0.032];
  const knuckle: V3 = add(root, [-0.008 - curl * 0.012, -0.03, -0.022 - spread * 0.06]);
  const tip: V3 = add(knuckle, [-0.008 - curl * 0.03, -0.029, -0.004 - spread * 0.04]);
  capsule(dark, root, knuckle, 0.0145, 0.0115, 8);
  capsule(dark, knuckle, tip, 0.0108, 0.0085, 8);
  capsule(
    shell,
    add(knuckle, [0.006, -0.004, -0.004]),
    add(tip, [0.005, 0.008, -0.003]),
    0.0068,
    0.006,
    6,
  );
  return { shell, dark };
}

export function buildPart(name: PartName): Part {
  switch (name) {
    case "head":
      return head();
    case "upperArm":
    case "forearm":
      return arm(name);
    case "handR":
      return hand(0.48, 0.02);
    case "openHand":
      return hand(0.08, 0.12);
    case "handL": {
      const right = hand(0.48, 0.02);
      return { shell: mirrored(right.shell!), dark: mirrored(right.dark) };
    }
    case "thigh":
    case "shin":
    case "foot":
      return leg(name);
    default:
      return torso(name);
  }
}

/** A ring of accent colour: unit radius and height, narrower at the bottom like the limbs. */
export function band(): Mesher {
  const m = new Mesher();
  loft(
    m,
    [
      [-0.5, 0.81, 0.81],
      [-0.36, 0.88, 0.88],
      [0.36, 1, 1],
      [0.5, 0.94, 0.94],
    ],
    16,
    2.35,
    0,
    1,
  );
  return m;
}

/** A curved, tapering plate of accent colour facing -Z, in a unit box. */
export function blade(): Mesher {
  const m = new Mesher();
  const rows: V3[][] = [];
  for (let i = 0; i <= 6; i++) {
    const y = i / 6 - 0.5;
    const w = (0.42 + 0.58 * (i / 6) ** 0.6) * (i === 0 || i === 6 ? 0.8 : 1);
    const bow = -(1 - 4 * y * y) * 0.5;
    const at = (u: number, thick: number): V3 => [u * w, y, bow + 3 * u * u * w * w - thick];
    const us = [-0.5, -0.36, 0, 0.36, 0.5];
    rows.push([
      ...us.map((u) => at(u, Math.abs(u) > 0.45 ? 0.1 : 0.5)),
      ...us.toReversed().map((u) => at(u, -0.4)),
    ]);
  }
  solid(m, rows);
  return m;
}

/** The inverted hull: the mesh pushed out along smooth normals and turned inside out. */
export function hull(parts: readonly Mesher[], thickness: number): MeshData {
  const all = new Mesher();
  for (const m of parts) all.append(m);
  const data = all.build(180);
  const { vertices, indices } = data;
  for (let v = 0; v < vertices.length; v += 8) {
    for (let k = 0; k < 3; k++) vertices[v + k]! += vertices[v + 3 + k]! * thickness;
  }
  for (let i = 0; i < indices.length; i += 3) {
    const b = indices[i + 1]!;
    indices[i + 1] = indices[i + 2]!;
    indices[i + 2] = b;
  }
  return data;
}
