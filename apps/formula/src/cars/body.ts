/** Everything that is fixed to the car: skin, inlets, floor, halo, rear wing, mirrors. Three levels of detail: 0 near, 1, 2 far. */
import { sub, type V3 } from "@vektor/shell";
import { type P2, Shape } from "@vektor/shell/shape";
import { inside, ISLAND, type Rect } from "./atlas";
import {
  airbox,
  arcAtHeight,
  arcAtSide,
  curves,
  GROUND,
  HOOP,
  mouth,
  NOSE,
  OPENING,
  openingAt,
  placeAt,
  POD,
  points,
  section,
  skinUv,
  TAIL,
} from "./skin";

export type Level = 0 | 1 | 2;
/** One mesh per stuff. `paint` has the places of the team's picture as uv. */
export interface Stuffs {
  paint: Shape;
  carbon: Shape;
  matte: Shape;
  metal: Shape;
}
export const stuffs = (): Stuffs => ({
  paint: new Shape([1, 1]),
  carbon: new Shape([1, 1]),
  matte: new Shape([1, 1]),
  metal: new Shape([1, 1]),
});
type Uv = (row: number, i: number) => P2;
export const SIDES = [1, -1] as const;

/** A smooth surface; `turned` shows its other side. */
export function sheet(
  shape: Shape,
  rows: readonly (readonly V3[])[],
  uv?: Uv,
  turned = false,
): void {
  if (!turned) shape.grid(rows, uv);
  else {
    const last = rows[0]!.length - 1;
    shape.grid(
      rows.map((row) => row.toReversed()),
      uv && ((r, i) => uv(r, last - i)),
    );
  }
}
/** All of it in one plain colour of the picture. */
export const flat = (rect: Rect): Uv => {
  const at = inside(rect, 0.5, 0.5);
  return () => at;
};

const range = (from: number, to: number, n: number): number[] =>
  Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);

/** One element of a wing: `at` gives front edge, chord, angle (rad, up at the back) and height for each share of the span. */
export interface Element {
  span: readonly number[];
  at(share: number): { x: number; y: number; z: number; chord: number; tilt: number };
  thick: number;
  camber: number;
}
/** uv 0..1 across the span, and from the front edge to the rear one. */
export function wing(
  shape: Shape,
  e: Element,
  round: number,
  uv: (across: number, along: number) => P2,
): void {
  // Once around the profile, from the rear edge over the lower side.
  const ring = Array.from({ length: round * 2 + 1 }, (_, i) => {
    const t = (i / round) * Math.PI;
    const c = 0.5 + 0.5 * Math.cos(t);
    const half =
      5 *
      e.thick *
      (0.2969 * Math.sqrt(c) - 0.126 * c - 0.3516 * c * c + 0.2843 * c ** 3 - 0.1036 * c ** 4);
    // A wing upside down: it sags in the middle.
    const sag = -4 * e.camber * c * (1 - c);
    return { c, y: sag + (i <= round ? -half : half) };
  });
  const rows = e.span.map((share) => {
    const { x, y, z, chord, tilt } = e.at(share);
    const [s, c] = [Math.sin(tilt), Math.cos(tilt)];
    return ring.map((p): V3 => {
      const [az, ay] = [p.c * chord, p.y * chord];
      return [x, y + az * s + ay * c, z + az * c - ay * s];
    });
  });
  const lo = e.span[0]!;
  const wide = e.span.at(-1)! - lo;
  sheet(shape, rows, (r, i) => uv((e.span[r]! - lo) / wide, ring[i]!.c));
  // Ends.
  for (const [row, out] of [
    [rows[0]!, -1],
    [rows.at(-1)!, 1],
  ] as const) {
    const at = uv(out < 0 ? 0 : 1, 0.5);
    for (let i = 0; i < round; i++) {
      const four = [row[i]!, row[i + 1]!, row[2 * round - i - 1]!, row[2 * round - i]!];
      shape.face(
        out < 0 ? four.toReversed() : four,
        four.map(() => at),
      );
    }
  }
}

/** A flat strut shaped for the wind, from `a` to `b`: `chord` along z, `thick` across. */
export function strut(
  shape: Shape,
  a: V3,
  b: V3,
  chord: number,
  thick: number,
  round = 6,
  ends = false,
): void {
  const along = sub(b, a);
  const long = Math.hypot(along[0], along[1], along[2]) || 1;
  const t: V3 = [along[0] / long, along[1] / long, along[2] / long];
  // Across both the strut and the wind.
  const side0: V3 = [-t[1], t[0], 0];
  const l = Math.hypot(side0[0], side0[1]) || 1;
  const n: V3 = [side0[0] / l, side0[1] / l, 0];
  const ring = Array.from({ length: round + 1 }, (_, i) => {
    const w = (i / round) * Math.PI * 2;
    return {
      z: Math.cos(w) * chord * 0.5,
      n: Math.sin(w) * thick * 0.5 * (Math.cos(w) < 0 ? 1 : 0.8),
    };
  });
  const row = (p: V3): V3[] =>
    ring.map((q): V3 => [p[0] + n[0] * q.n, p[1] + n[1] * q.n, p[2] + q.z]);
  const rows = [row(a), row(b)];
  shape.grid(t[0] > 0 || (t[0] === 0 && t[1] < 0) ? rows.toReversed() : rows);
  if (ends)
    for (const [r, d] of [
      [rows[0]!, -1],
      [rows[1]!, 1],
    ] as const)
      shape.facing(r.slice(0, -1), [t[0] * d, t[1] * d, t[2] * d]);
}

/** A plate standing along the car: its outline from the side (z, h), in the middle of its thickness at x = `x`. `uv` gets the side that it is for, -1 or 1. */
export function plate(
  shape: Shape,
  outline: readonly P2[],
  x: (z: number, h: number) => number,
  thick: number,
  uv: (z: number, h: number, side: number) => P2,
): void {
  const put = (p: P2, d: number): V3 => [x(p[0], p[1]) + d, p[1] + GROUND, p[0]];
  const uvs = outline.map((p) => uv(p[0], p[1], x(p[0], p[1])));
  const middle = outline.reduce(
    (sum, p): P2 => [sum[0] + p[0] / outline.length, sum[1] + p[1] / outline.length],
    [0, 0] as P2,
  );
  for (const d of [-0.5, 0.5]) {
    const faces = outline.map((p) => uv(p[0], p[1], d));
    outline.forEach((p, i) => {
      const j = (i + 1) % outline.length;
      const three = [put(middle, d * thick), put(p, d * thick), put(outline[j]!, d * thick)];
      const [a, b, c] = three as [V3, V3, V3];
      const nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
      const at = [uv(middle[0], middle[1], d), faces[i]!, faces[j]!];
      if (nx * d > 0) shape.face(three, at);
      else shape.face(three.toReversed(), at.toReversed());
    });
  }
  outline.forEach((p, i) => {
    const q = outline[(i + 1) % outline.length]!;
    const four = [
      put(p, -0.5 * thick),
      put(q, -0.5 * thick),
      put(q, 0.5 * thick),
      put(p, 0.5 * thick),
    ];
    const out: V3 = [0, (p[1] + q[1]) / 2 - middle[1], (p[0] + q[0]) / 2 - middle[0]];
    const [a, b, c] = four as [V3, V3, V3, V3];
    const [e, f] = [sub(b, a), sub(c, a)];
    const same = (e[2] * f[0] - e[0] * f[2]) * out[1] + (e[0] * f[1] - e[1] * f[0]) * out[2] > 0;
    const next = uvs[(i + 1) % outline.length]!;
    const at = [uvs[i]!, next, next, uvs[i]!];
    shape.face(same ? four : four.toReversed(), same ? at : at.toReversed());
  });
}

/** Corners of an outline rounded: each becomes `n` + 1 points of a curve that begins `r` before it. */
export function soften(outline: readonly P2[], r: number, n: number): P2[] {
  return outline.flatMap((p, i) => {
    const a = outline.at(i - 1)!;
    const b = outline[(i + 1) % outline.length]!;
    const toward = (q: P2): P2 => {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const k = Math.min(r, l * 0.45) / l;
      return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
    };
    const [from, to] = [toward(a), toward(b)];
    return Array.from({ length: n + 1 }, (_, k): P2 => {
      const t = k / n;
      const [x, y, z] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
      return [from[0] * x + p[0] * y + to[0] * z, from[1] * x + p[1] * y + to[1] * z];
    });
  });
}

const STATIONS = {
  nose: [
    [
      -2.7, -2.69, -2.675, -2.65, -2.61, -2.55, -2.46, -2.34, -2.2, -2.02, -1.84, -1.66, -1.48,
      -1.3, -1.14, -1, -0.88, -0.78, -0.7,
    ],
    [-2.7, -2.67, -2.6, -2.45, -2.1, -1.7, -1.3, -0.95],
    [-2.7, -2.62, -2, -1.2],
  ],
  cell: [
    [-0.66, -0.645, -0.62, -0.57, -0.52, -0.46, -0.41, POD],
    [-0.66, -0.62, -0.52, POD],
    [-0.66, -0.52, POD],
  ],
  pods: [
    [POD, -0.3, -0.22, -0.12, 0, 0.1, 0.18, 0.24, 0.3, 0.335, 0.35, HOOP],
    [POD, -0.15, 0.1, 0.3, HOOP],
    [POD, HOOP],
  ],
  cover: [
    [
      HOOP,
      0.42,
      0.5,
      0.6,
      0.72,
      0.85,
      0.98,
      1.1,
      1.22,
      1.35,
      1.48,
      1.61,
      1.74,
      1.86,
      1.97,
      2.06,
      TAIL,
    ],
    [HOOP, 0.55, 0.8, 1.05, 1.3, 1.6, 1.88, TAIL],
    [HOOP, 0.85, 1.4, TAIL],
  ],
} as const;
const ACROSS = {
  nose: [16, 9, 5],
  cell: [18, 10, 5],
  pods: [34, 18, 9],
  cover: [38, 20, 9],
} as const;

function skin({ paint, matte }: Stuffs, level: Level): void {
  for (const part of ["nose", "cell", "pods", "cover"] as const) {
    const zs = [...STATIONS[part][level]];
    // The nose runs on to where the opening begins.
    if (part === "nose") zs.push(OPENING[0]);
    const rows = zs.map((z, i) => {
      const s = section(z, i < zs.length - 1);
      return points(
        s,
        openingAt(z) ? arcAtSideOf(s, openingAt(z)) : s.arc[0]!,
        ACROSS[part][level],
      );
    });
    for (const side of SIDES)
      sheet(
        paint,
        rows.map((row, r) => row.map((p): V3 => [side * p.x, p.y, zs[r]!])),
        (r, i) => skinUv(zs[r]!, rows[r]![i]!.arc, side),
        side > 0,
      );
  }
  // The tip.
  const tip = points(section(NOSE), section(NOSE).arc[0]!, ACROSS.nose[level]);
  const ring = [...tip, ...tip.slice(1, -1).toReversed()].map(({ x, y }, i): V3 => [
    i < tip.length ? x : -x,
    y,
    NOSE,
  ]);
  paint.face(
    ring,
    ring.map((_, i) => flat(ISLAND.second)(0, i)),
  );
  // The tub: from the rim of the opening down.
  if (level < 2) {
    const zs = level ? [-0.66, -0.52, -0.2, 0.2, 0.35] : range(OPENING[0], OPENING[1], 22);
    for (const side of SIDES) {
      const rows = zs.map((z) => {
        const o = Math.max(openingAt(z), 0.02);
        const s = section(z);
        const top = placeAt(z, arcAtSideOf(s, o), 1)[1];
        // A soft lip first, then the wall.
        return [
          [side * (o + 0.004), top + 0.001, z],
          [side * (o - 0.008), top + 0.004, z],
          [side * (o - 0.022), top - 0.012, z],
          [side * o * 0.86, top - 0.12, z],
          [side * o * 0.8, top - 0.36, z],
          [0, top - 0.4, z],
        ] as V3[];
      });
      sheet(matte, rows, undefined, side < 0);
    }
  }
}
const arcAtSideOf = (s: ReturnType<typeof section>, x: number): number => {
  for (let i = 1; i < s.x.length; i++)
    if (s.x[i]! >= x) {
      const [a, b] = [s.x[i - 1]!, s.x[i]!];
      return s.arc[i - 1]! + (s.arc[i]! - s.arc[i - 1]!) * (b === a ? 1 : (x - a) / (b - a));
    }
  return s.arc[0]!;
};

function inlets({ paint, matte }: Stuffs, level: Level): void {
  const n = [28, 14, 8][level]!;
  const lip =
    level === 0
      ? [
          [0, 1],
          [-0.03, 1],
          [-0.052, 0.985],
          [-0.062, 0.955],
          [-0.056, 0.92],
          [-0.03, 0.895],
          [0.0, 0.885],
        ]
      : level === 1
        ? [
            [0, 1],
            [-0.05, 0.99],
            [-0.06, 0.95],
            [0, 0.89],
          ]
        : [
            [0, 1],
            [-0.055, 0.96],
          ];
  const depth = level === 2 ? -0.05 : -0.004;
  for (const side of SIDES) {
    const rows = lip.map(([dz, share]) =>
      mouth(POD, share!, n).map(([x, y]): V3 => [side * x, y, POD + dz!]),
    );
    sheet(paint, rows, flat(ISLAND.second), side > 0);
    matte.facing(
      mouth(POD, 0.9, n)
        .slice(0, -1)
        .map(([x, y]): V3 => [side * x, y, POD + depth]),
      [0, 0, -1],
    );
    // Fins in the mouth.
    if (level === 0)
      for (const h of [0.41, 0.5])
        matte.box([side * 0.45, h + GROUND, POD - 0.02], [0.4, 0.006, 0.05]);
  }
  const air = [
    [0, 1],
    [-0.03, 1],
    [-0.045, 0.97],
    [-0.05, 0.92],
    [-0.035, 0.86],
    [0, 0.84],
  ].filter((_, i) => level === 0 || i % 2 === 0 || i === 5);
  const rows = air.map(([dz, share]) => airbox(share!, n).map(([x, y]): V3 => [x, y, HOOP + dz!]));
  sheet(paint, rows, flat(ISLAND.second), true);
  matte.facing(
    airbox(0.9, n)
      .slice(0, -1)
      .map(([x, y]): V3 => [x, y, HOOP - 0.002]),
    [0, 0, -1],
  );
  if (level === 0) matte.box([0, 0.855 + GROUND, HOOP - 0.015], [0.008, 0.17, 0.04]);
  // The headrest around the helmet, and what stands behind it.
  matte.facing(
    [
      [-0.17, 0.6],
      [0.17, 0.6],
      [0.12, 0.78],
      [-0.12, 0.78],
    ].map(([x, h]): V3 => [x!, h! + GROUND, HOOP - 0.004]),
    [0, 0, -1],
  );
  if (level < 2)
    for (const side of SIDES)
      matte.pipe(
        [
          [0, 0.7 + GROUND, 0.29],
          [side * 0.11, 0.7 + GROUND, 0.27],
          [side * 0.185, 0.69 + GROUND, 0.15],
          [side * 0.2, 0.68 + GROUND, -0.05],
        ],
        0.034,
        level ? 5 : 10,
      );
}

/** Half width of the floor, and how high its upper side lies. */
const floorAt = curves([
  [-0.86, 0.12, 0.06],
  [-0.62, 0.3, 0.075],
  [-0.5, 0.66, 0.085],
  [-0.4, 0.745, 0.085],
  [0.6, 0.755, 0.075],
  [1.02, 0.745, 0.075],
  [1.2, 0.62, 0.08],
  [1.45, 0.545, 0.1],
  [1.75, 0.53, 0.165],
  [2.08, 0.535, 0.29],
]);
const curl = (a: number, z: number): number =>
  Math.abs(a) > 0.95 && z > -0.4 && z < 1.05 ? (Math.abs(a) > 0.99 ? 0.034 : 0.01) : 0;
function floor({ carbon, matte }: Stuffs, level: Level): void {
  const zs =
    level === 2
      ? [-0.86, -0.4, 1.02, 1.45, 2.08]
      : level === 1
        ? [-0.86, -0.62, -0.5, -0.4, 0.3, 1.02, 1.2, 1.45, 1.75, 2.08]
        : [
            -0.86, -0.74, -0.62, -0.56, -0.5, -0.45, -0.4, -0.2, 0.1, 0.4, 0.7, 0.92, 1.02, 1.08,
            1.14, 1.2, 1.3, 1.45, 1.6, 1.75, 1.92, 2.08,
          ];
  // Across: flat, then the edge that curls up.
  const across = level === 2 ? [-1, 1] : [-1, -0.965, -0.93, -0.5, 0, 0.5, 0.93, 0.965, 1];
  const rows = (drop: number): V3[][] =>
    zs.map((z) => {
      const [w, h] = floorAt(z) as [number, number];
      return across.map((a): V3 => [a * w, h + GROUND + curl(a, z) - drop, z]);
    });
  carbon.grid(rows(0).map((r) => r.toReversed()));
  carbon.grid(rows(0.016));
  // Its rim.
  for (const side of [0, across.length - 1]) {
    const [top, low] = [rows(0), rows(0.016)];
    for (let i = 1; i < zs.length; i++)
      carbon.facing(
        [top[i - 1]![side]!, top[i]![side]!, low[i]![side]!, low[i - 1]![side]!],
        [side ? 1 : -1, 0, 0],
      );
  }
  // The plank under it, the only part that is meant to touch.
  matte.box([0, 0.045 + GROUND, 0.2], [0.3, 0.03, 2.3]);
  // Diffuser: its dark mouth and the fences in it.
  if (level < 2) {
    matte.facing(
      [
        [-0.52, 0.07],
        [0.52, 0.07],
        [0.52, 0.27],
        [-0.52, 0.27],
      ].map(([x, h]): V3 => [x!, h! + GROUND, 1.93]),
      [0, 0, 1],
    );
    // They end well over the road and rise with the floor.
    for (const x of [-0.5, -0.34, -0.17, 0.17, 0.34, 0.5])
      plate(
        carbon,
        [
          [1.45, 0.09],
          [1.52, 0.07],
          [1.82, 0.095],
          [2.07, 0.2],
          [2.075, 0.285],
          [1.75, 0.16],
        ],
        () => x,
        0.008,
        () => [0, 0],
      );
    // Boards before the sidepods, that push the wake of the front wheels away.
    for (const side of SIDES) {
      const boards = level ? [0.66] : [0.42, 0.54, 0.66];
      boards.forEach((x, i) => {
        const high = 0.2 + 0.05 * i;
        plate(
          carbon,
          soften(
            [
              [-0.74 + 0.05 * i, 0.085],
              [-0.71 + 0.05 * i, high],
              [-0.5 + 0.03 * i, high + 0.03],
              [-0.36, 0.13],
              [-0.36, 0.085],
            ],
            0.03,
            level ? 1 : 3,
          ),
          (z) => side * (x - 0.09 * (z + 0.5)),
          0.007,
          () => [0, 0],
        );
      });
      // Slots in the floor's edge behind them.
      if (level === 0)
        for (const z of [0.72, 0.8, 0.88])
          carbon.box([side * 0.7, 0.115 + GROUND, z], [0.1, 0.05, 0.005]);
    }
  }
}

/** From metres over the ground. */
const above = (h: number): number => h + GROUND;

/** The bow over the driver. */
function halo({ carbon, paint }: Stuffs, level: Level): void {
  const round = [12, 7, 4][level]!;
  // Foot, middle, sides: an ellipse that is higher than wide, thicker where it carries.
  const bow: V3[] = [];
  const n = [18, 9, 5][level]!;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * 0.62 * Math.PI;
    bow.push([
      0.268 * Math.sin(Math.min(a, Math.PI / 2)),
      above(0.905 - 0.012 * (1 - Math.cos(a)) - (i / n) ** 3 * 0.075),
      -0.4 + 0.345 * (1 - Math.cos(a)) + Math.max(0, a - Math.PI / 2) * 0.25,
    ]);
  }
  for (const side of SIDES)
    tube(
      carbon,
      bow.map((p): V3 => [side * p[0], p[1], p[2]]),
      (t) => 0.03 + 0.006 * t,
      (t) => 0.024 + 0.008 * t,
      round,
    );
  strut(carbon, [0, above(0.63), -0.66], [0, above(0.893), -0.43], 0.085, 0.026, round);
  if (level < 2)
    for (const side of SIDES) {
      const end = bow.at(-1)!;
      strut(
        carbon,
        [side * end[0], end[1] + 0.01, end[2]],
        [side * 0.25, above(0.69), end[2] + 0.06],
        0.075,
        0.045,
        round,
      );
    }
  // Its upper side is painted.
  if (level === 0)
    for (const side of SIDES)
      tube(
        paint,
        bow.slice(0, 14).map((p): V3 => [side * p[0], p[1], p[2]]),
        (t) => 0.0325 + 0.0043 * t,
        (t) => 0.0265 + 0.0058 * t,
        8,
        flat(ISLAND.third),
        [-1.35, 1.35],
      );
}
/** A tube of changing size with oval sections: half height and half width by the share of its way. `arc`: only a part of the way around, 0 is up. */
export function tube(
  shape: Shape,
  path: readonly V3[],
  high: (t: number) => number,
  wide: (t: number) => number,
  round: number,
  uv?: Uv,
  arc: P2 = [0, Math.PI * 2],
): void {
  const rows = path.map((p, i) => {
    const d = sub(path[Math.min(i + 1, path.length - 1)]!, path[Math.max(i - 1, 0)]!);
    const l = Math.hypot(...d) || 1;
    const t: V3 = [d[0] / l, d[1] / l, d[2] / l];
    const flatLong = Math.hypot(t[0], t[2]) || 1;
    const side: V3 = [t[2] / flatLong, 0, -t[0] / flatLong];
    const up: V3 = [
      t[1] * side[2] - t[2] * side[1],
      t[2] * side[0] - t[0] * side[2],
      t[0] * side[1] - t[1] * side[0],
    ];
    const k = i / (path.length - 1);
    return Array.from({ length: round + 1 }, (_, j): V3 => {
      const a = arc[0] + ((arc[1] - arc[0]) * j) / round;
      const [x, y] = [Math.sin(a) * wide(k), Math.cos(a) * high(k)];
      return [
        p[0] + side[0] * x + up[0] * y,
        p[1] + side[1] * x + up[1] * y,
        p[2] + side[2] * x + up[2] * y,
      ];
    });
  });
  sheet(shape, rows, uv, true);
}

/** Where the rear wing stands. */
export const REAR = { half: 0.49, z: 2.02, main: 0.775, flap: { y: 0.845, z: 2.245 } } as const;
function rearWing(s: Stuffs, level: Level): void {
  const { paint, carbon } = s;
  const round = [9, 5, 3][level]!;
  const steps = level === 2 ? 1 : level === 1 ? 4 : 12;
  wing(
    carbon,
    {
      span: range(-1, 1, steps),
      // Its middle hangs lower.
      at: (a) => ({
        x: a * REAR.half,
        y: above(REAR.main + 0.03 * Math.min(1, Math.abs(a) * 1.4) ** 2),
        z: REAR.z,
        chord: 0.235,
        tilt: 0.16,
      }),
      thick: 0.1,
      camber: 0.09,
    },
    round,
    () => [0, 0],
  );
  const outline = soften(
    [
      [1.98, 0.44],
      [1.94, 0.7],
      [1.97, 0.905],
      [2.4, 0.925],
      [2.42, 0.62],
      [2.3, 0.4],
      [2.12, 0.33],
    ],
    0.07,
    level ? 2 : 6,
  );
  const [z0, z1, h0, h1] = [1.94, 2.42, 0.33, 0.925];
  for (const side of SIDES) {
    plate(
      paint,
      outline,
      (_, h) => side * (REAR.half + 0.008 - 0.05 * Math.max(0, (0.62 - h) / 0.3) ** 2),
      0.014,
      (z, h, d) => {
        const a = (z - z0) / (z1 - z0);
        return inside(ISLAND.rearPlate, d > 0 ? 1 - a : a, (h1 - h) / (h1 - h0)) as P2;
      },
    );
    if (level < 2)
      strut(
        carbon,
        [side * 0.06, above(0.36), 1.98],
        [side * 0.05, above(0.82), 2.1],
        0.12,
        0.016,
        8,
      );
  }
  // The crash structure with the lamp.
  tube(
    carbon,
    [
      [0, above(0.3), 2.05],
      [0, above(0.3), 2.25],
      [0, above(0.305), 2.42],
    ],
    (t) => 0.06 - 0.02 * t,
    (t) => 0.07 - 0.025 * t,
    level ? 6 : 14,
  );
  s.matte.facing(
    [
      [-0.045, 0.262],
      [0.045, 0.262],
      [0.045, 0.35],
      [-0.045, 0.35],
    ].map(([x, h]): V3 => [x!, above(h!), 2.421]),
    [0, 0, 1],
  );
  // Exhaust.
  if (level < 2) {
    tube(
      s.metal,
      [
        [0, above(0.46), 1.9],
        [0, above(0.455), 2.2],
      ],
      () => 0.06,
      () => 0.06,
      level ? 9 : 24,
    );
    // Its rolled lip, and the wall one sees inside.
    if (level === 0)
      sheet(
        s.metal,
        [
          [0.06, 2.19],
          [0.066, 2.2],
          [0.064, 2.21],
          [0.056, 2.208],
          [0.053, 2.1],
        ].map(([r, z]) =>
          Array.from({ length: 25 }, (_, i): V3 => {
            const a = (i / 12) * Math.PI;
            return [Math.sin(a) * r!, above(0.455) + Math.cos(a) * r!, z!];
          }),
        ),
        undefined,
        true,
      );
    s.matte.facing(
      Array.from({ length: 12 }, (_, i): V3 => [
        Math.sin((i / 6) * Math.PI) * 0.05,
        above(0.455) + Math.cos((i / 6) * Math.PI) * 0.05,
        level ? 2.201 : 2.12,
      ]),
      [0, 0, 1],
    );
  }
}

/** The fin on the engine cover, and small things on top. */
function fin({ paint, matte, carbon }: Stuffs, level: Level): void {
  const [z0, z1, h0, h1] = [0.95, 1.95, 0.44, 0.94];
  const edge: P2[] = [
    [0.92, 0.86],
    [1.25, 0.905],
    [1.8, 0.86],
    [1.93, 0.8],
    [1.93, 0.5],
    [1.6, 0.6],
    [1.2, 0.76],
  ];
  plate(
    paint,
    soften(edge, 0.05, level ? 1 : 3),
    () => 0,
    0.009,
    (z, h) => inside(ISLAND.fin, (z - z0) / (z1 - z0), (h1 - h) / (h1 - h0)) as P2,
  );
  if (level === 2) return;
  // The camera's housing over the airbox, whose colour tells the two cars of a team apart: see `pods`.
  strut(carbon, [0, 0.94 + GROUND, 0.44], [0, 0.985 + GROUND, 0.44], 0.05, 0.03, 6);
  // Antennas and the tube that measures the air's speed.
  if (level === 0) {
    matte.pipe(
      [
        [0, 0.55 + GROUND, -1.35],
        [0, 0.65 + GROUND, -1.33],
        [0, 0.655 + GROUND, -1.42],
      ],
      0.004,
      5,
    );
    matte.box([0, 0.622 + GROUND, -1.05], [0.012, 0.03, 0.05]);
  }
}
/** The camera over the airbox. */
export function cameraPod(level: Level): Shape {
  const s = new Shape([1, 1]);
  const y = 0.995 + GROUND;
  tube(
    s,
    [
      [-0.125, y, 0.44],
      [-0.115, y, 0.44],
      [0.115, y, 0.44],
      [0.125, y, 0.44],
    ],
    (t) => (t === 0 || t === 1 ? 0.004 : 0.02),
    (t) => (t === 0 || t === 1 ? 0.01 : 0.045),
    level ? 5 : 12,
  );
  return s;
}

/** Middle of the right mirror's glass. */
export const MIRROR: V3 = [0.56, 0.77 + GROUND, -0.5];
function mirrors({ paint, carbon }: Stuffs, level: Level): void {
  if (level === 2) return;
  const round = level ? 8 : 18;
  for (const side of SIDES) {
    const [mx, my, mz] = [side * MIRROR[0], MIRROR[1], MIRROR[2]];
    const rows = [
      [-0.077, 0.01],
      [-0.074, 0.25],
      [-0.068, 0.55],
      [-0.045, 0.86],
      [-0.01, 1],
      [0.012, 1],
      [0.012, 0.93],
      [0.002, 0.92],
    ].map(([dz, k]) =>
      Array.from({ length: round + 1 }, (_, i): V3 => {
        const a = (i / round) * Math.PI * 2;
        const [s, c] = [Math.sin(a), Math.cos(a)];
        return [
          mx + Math.sign(s) * Math.abs(s) ** 0.6 * 0.098 * k!,
          my + Math.sign(c) * Math.abs(c) ** 0.6 * 0.034 * k!,
          mz + dz!,
        ];
      }),
    );
    sheet(paint, rows, flat(ISLAND.second), true);
    strut(
      carbon,
      [side * 0.29, 0.66 + GROUND, -0.52],
      [side * 0.5, 0.735 + GROUND, -0.52],
      0.045,
      0.009,
      level ? 4 : 8,
    );
    if (!level)
      strut(
        carbon,
        [side * 0.6, 0.6 + GROUND, -0.42],
        [side * 0.6, 0.745 + GROUND, -0.52],
        0.04,
        0.007,
        6,
      );
  }
}
export function mirrorGlass(side: number): Shape {
  const s = new Shape([1, 1]);
  const [x, y, z] = [side * MIRROR[0], MIRROR[1], MIRROR[2] + 0.005];
  // As one sees it: what is right in the mirror is on the car's right, so u grows to the right from behind.
  s.face(
    [
      [x - 0.09, y - 0.03, z],
      [x + 0.09, y - 0.03, z],
      [x + 0.09, y + 0.03, z],
      [x - 0.09, y + 0.03, z],
    ],
    [
      [0, 1],
      [1, 1],
      [1, 0],
      [0, 0],
    ],
  );
  return s;
}

/** Numbers on nose and airbox, a hair over the skin, for one car of a team. */
export function numbers(which: "numberA" | "numberB", level: Level): Shape {
  const s = new Shape([1, 1]);
  const [n, m] = level ? [3, 2] : [8, 8];
  for (const side of SIDES) {
    // On the flank of the engine cover.
    const rows = range(0.56, 0.84, n).map((z) =>
      range(0.885, 0.7, m).map((h) => placeAt(z, arcAtHeight(z, h), side, 0.002)),
    );
    sheet(
      s,
      rows,
      (r, i) => inside(ISLAND[which], side > 0 ? 1 - r / n : r / n, i / m) as P2,
      side > 0,
    );
  }
  // On the nose, read from the front.
  const half = 0.085;
  const rows = range(-1.8, -1.38, n).map((z) =>
    range(-half, half, m).map((x) =>
      placeAt(z, arcAtSide(z, Math.abs(x)), Math.sign(x) || 1, 0.002),
    ),
  );
  sheet(s, rows, (r, i) => inside(ISLAND[which], 1 - i / m, 1 - r / n) as P2, true);
  return s;
}

/** All fixed parts. */
export function body(level: Level): Stuffs {
  const s = stuffs();
  skin(s, level);
  inlets(s, level);
  floor(s, level);
  halo(s, level);
  rearWing(s, level);
  fin(s, level);
  mirrors(s, level);
  // Pylons that carry the front wing.
  for (const side of SIDES)
    strut(
      s.carbon,
      [side * 0.055, 0.25 + GROUND, -2.56],
      [side * 0.075, 0.13 + GROUND, -2.6],
      0.17,
      0.014,
      level === 2 ? 3 : 8,
    );
  return s;
}
