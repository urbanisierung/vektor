/**
 * The classical orders for the proudest houses: windows with real surrounds, cornices, pilasters, balustrades, mansards, pediments,
 * clocks. Walls are plain up close and get modelled windows; from far the same walls are fronts with painted ones.
 */
import { arch, type Outline, type P2, type V3 } from "@vektor/shell/shape";
import { type Kit, type Moving, turned } from "../kit/model";
import { circle, grown, rect } from "../kit/parts";
import { sign } from "../kit/signs";
import type { StuffName } from "../kit/stuffs";

/** One face of a house: the middle of its foot, `yaw` as `Kit.at`, and its length. */
export interface Face {
  at: V3;
  yaw: number;
  long: number;
}
/** The four faces of a rectangle: road, back, -x, +x. */
export const faces = (x: number, z: number, w: number, d: number): [Face, Face, Face, Face] => [
  { at: [x, 0, z - d / 2], yaw: 0, long: w },
  { at: [x, 0, z + d / 2], yaw: Math.PI, long: w },
  { at: [x - w / 2, 0, z], yaw: Math.PI / 2, long: d },
  { at: [x + w / 2, 0, z], yaw: -Math.PI / 2, long: d },
];
/** `make` with the wall at z = 0, looking to -z, x along it. */
export const on = (kit: Kit, face: Face, make: (k: Kit) => void): void =>
  kit.at(face.at, face.yaw, make);
/** Middles of `n` equal bays along a length. */
export const bays = (long: number, n: number): number[] =>
  Array.from({ length: n }, (_, i) => ((i + 0.5) / n - 0.5) * long);

/** Plain up close, a front with windows from far. */
export function body(
  kit: Kit,
  outline: Outline,
  from: number,
  to: number,
  wall: StuffName,
  far: StuffName,
): void {
  kit.near(wall).walls(outline, { from, to, top: false });
  kit.far(far).walls(outline, { from, to, top: false });
}

export type Head = "flat" | "gable" | "bow" | "arch";
/** A window in the wall at z = 0: glass, jambs, sill, and a head of one of four kinds. `y` is its sill. */
export function window(
  k: Kit,
  x: number,
  y: number,
  w: number,
  h: number,
  head: Head = "flat",
  trim: StuffName = "stone",
  glass: StuffName = "glassWarm",
): void {
  const top = y + h;
  const s = k.near(trim);
  const spring = head === "arch" ? top - w / 2 : top;
  if (head === "arch") {
    const hole = arch(x, y, w, spring, top, 4);
    k.near(glass).facing(
      hole.map(([a, b]): V3 => [a, b, -0.04]),
      [0, 0, -1],
    );
    // The archivolt: a flat ring a hand proud, and its underside in shadow.
    const out = arch(x, y, w + 0.5, spring, top + 0.25, 4);
    for (let i = 1; i < hole.length - 2; i++) {
      const [a, b, c, d] = [hole[i]!, hole[i + 1]!, out[i + 1]!, out[i]!];
      s.facing(
        [
          [a[0], a[1], -0.14],
          [b[0], b[1], -0.14],
          [c[0], c[1], -0.14],
          [d[0], d[1], -0.14],
        ],
        [0, 0, -1],
      );
      s.facing(
        [
          [c[0], c[1], -0.14],
          [d[0], d[1], -0.14],
          [d[0], d[1], 0],
          [c[0], c[1], 0],
        ],
        [c[0] + d[0] - 2 * x, c[1] + d[1] - 2 * spring, 0],
      );
    }
    s.box([x, top + 0.18, -0.16], [0.24, 0.45, 0.3]);
  } else
    k.near(glass).facing(
      [
        [x - w / 2, y, -0.04],
        [x + w / 2, y, -0.04],
        [x + w / 2, top, -0.04],
        [x - w / 2, top, -0.04],
      ],
      [0, 0, -1],
    );
  // Sashes: an upright in the middle, a bar above and one below it.
  const sash = (x0: number, x1: number, y0: number, y1: number): void =>
    k.fine("white").facing(
      [
        [x0, y0, -0.07],
        [x1, y0, -0.07],
        [x1, y1, -0.07],
        [x0, y1, -0.07],
      ],
      [0, 0, -1],
    );
  sash(x - 0.04, x + 0.04, y, top);
  for (const at of [y + (spring - y) * 0.36, head === "arch" ? spring : y + h * 0.7])
    sash(x - w / 2, x + w / 2, at - 0.04, at + 0.04);
  for (const side of [-1, 1])
    s.walls(rect(x + side * (w / 2 + 0.11), -0.07, 0.22, 0.14), {
      from: y,
      to: spring,
      top: false,
    });
  s.box([x, y - 0.1, -0.14], [w + 0.56, 0.2, 0.28]);
  if (head === "flat") s.box([x, top + 0.14, -0.11], [w + 0.56, 0.28, 0.22]);
  if (head === "gable" || head === "bow") {
    s.box([x, top + 0.2, -0.09], [w + 0.4, 0.28, 0.18]);
    s.box([x, top + 0.42, -0.19], [w + 0.8, 0.16, 0.38]);
    const rise = head === "gable" ? w * 0.3 : w * 0.24;
    const n = head === "gable" ? 2 : 5;
    const curve = Array.from({ length: n + 1 }, (_, i): V3 => {
      const t = i / n;
      const up = head === "gable" ? 1 - Math.abs(2 * t - 1) : Math.sin(t * Math.PI);
      return [x + (t - 0.5) * (w + 0.7), top + 0.52 + up * rise, -0.18];
    });
    s.facing(
      curve.map(([a, b]): V3 => [a, b, -0.12]),
      [0, 0, -1],
    );
    s.bars(curve, 0.3, 0.12);
  }
  const bar = (a: number, b: number, c: number, d: number): void =>
    k.fine("white").facing(
      [
        [a, c, -0.06],
        [b, c, -0.06],
        [b, d, -0.06],
        [a, d, -0.06],
      ],
      [0, 0, -1],
    );
  bar(x - 0.04, x + 0.04, y, top - 0.02);
  bar(x - w / 2, x + w / 2, y + (spring - y) * 0.68, y + (spring - y) * 0.68 + 0.08);
}

/** A crowning moulding in two steps around a house, from `y` up by `high`, `proud` of the wall. */
export function cornice(
  kit: Kit,
  outline: Outline,
  y: number,
  proud = 0.5,
  high = 0.6,
  stuff: StuffName = "stone",
): void {
  const s = kit.near(stuff);
  const [half, full] = [grown(outline, proud * 0.45), grown(outline, proud)];
  const mid = y + high * 0.45;
  s.walls(half, { from: y, to: mid, top: false });
  s.walls(full, { from: mid, to: y + high, top: false });
  s.flat(half, y, false, [outline]);
  s.flat(full, mid, false, [half]);
  s.flat(full, y + high, true, [outline]);
  // Only mouldings that stand far out are seen as a line from 450 m.
  if (proud >= 0.4)
    kit.far(stuff).walls(grown(outline, proud * 0.8), { from: y, to: y + high, top: false });
}
/** Little blocks under a cornice. */
export function dentils(
  kit: Kit,
  face: Face,
  y: number,
  gap = 1.1,
  stuff: StuffName = "stone",
): void {
  on(kit, face, (k) => {
    const n = Math.floor(face.long / gap);
    for (const x of bays(face.long, n))
      k.fine(stuff).box([x, y - 0.14, -0.14], [gap * 0.45, 0.28, 0.28]);
  });
}
/** A flat column on the wall at z = 0. */
export function pilaster(
  k: Kit,
  x: number,
  y0: number,
  y1: number,
  w = 0.7,
  stuff: StuffName = "stone",
): void {
  const s = k.near(stuff);
  s.walls(rect(x, -0.11, w, 0.22), { from: y0 + 0.4, to: y1 - 0.45, top: false });
  s.box([x, y0 + 0.2, -0.16], [w + 0.24, 0.4, 0.32]);
  s.box([x, y1 - 0.34, -0.15], [w + 0.14, 0.22, 0.3]);
  s.box([x, y1 - 0.12, -0.18], [w + 0.34, 0.24, 0.36]);
}
/** A parapet of little pillars along a path at height `y`. */
export function balustrade(
  kit: Kit,
  path: readonly P2[],
  y: number,
  stuff: StuffName = "stone",
  gap = 0.6,
): void {
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1]!, path[i]!];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const at = (t: number, h: number): V3 => [
      a[0] + (b[0] - a[0]) * t,
      y + h,
      a[1] + (b[1] - a[1]) * t,
    ];
    kit.near(stuff).bar(at(0, 0.09), at(1, 0.09), 0.34, 0.18, true);
    kit.near(stuff).bar(at(0, 0.98), at(1, 0.98), 0.36, 0.16, true);
    const posts = Math.max(1, Math.round(long / 3.2));
    for (let p = 0; p <= posts; p++) {
      const [x, , z] = at(p / posts, 0);
      kit.near(stuff).box([x, y + 0.57, z], [0.42, 1.14, 0.42], false);
    }
    const n = Math.floor(long / gap);
    for (let p = 0; p < n; p++) {
      const [x, , z] = at((p + 0.5) / n, 0);
      kit.fine(stuff).walls(rect(x, z, 0.17, 0.17), { from: y + 0.18, to: y + 0.9, top: false });
    }
  }
}
/** A stone urn with a bud, on a post of a balustrade or a gate. */
export function urn(kit: Kit, [x, y, z]: V3, s = 1, stuff: StuffName = "stone"): void {
  kit.near(stuff).lathe(
    [x, y, z],
    [
      [0, 0.22 * s],
      [0.12 * s, 0.1 * s],
      [0.45 * s, 0.32 * s],
      [0.6 * s, 0.34 * s],
      [0.66 * s, 0.12 * s],
      [1 * s, 0.01],
    ],
    6,
  );
}

/** A steep roof with four sides from `from`, drawn in by `inset` at its top, with a zinc curb around the flat. */
export function mansard(
  kit: Kit,
  [x, z, w, d]: readonly [number, number, number, number],
  from: number,
  high: number,
  inset: number,
  stuff: StuffName = "slate",
  curb: StuffName = "zinc",
): void {
  const top = rect(x, z, w - 2 * inset, d - 2 * inset);
  kit.both(stuff).walls(rect(x, z, w, d), { from, to: from + high, into: top, top: false });
  kit.both(curb).flat(top, from + high + 0.25);
  kit.near(curb).walls(grown(top, 0.2), { from: from + high - 0.05, to: from + high + 0.25 });
  for (const [i, [a, b]] of rect(x, z, w, d).entries())
    kit.near(curb).bar([a, from, b], [top[i]![0], from + high, top[i]![1]], 0.22);
}
/** A window that stands out of a roof: its front at z = 0, `y` its sill. */
export function dormer(
  k: Kit,
  x: number,
  y: number,
  w = 1.1,
  h = 1.3,
  trim: StuffName = "stone",
  roof: StuffName = "zinc",
): void {
  const deep = 1.5;
  k.near(trim).box([x, y + h / 2, deep / 2], [w + 0.4, h + 0.1, deep], false);
  k.near("glassWarm").facing(
    [
      [x - w / 2 + 0.05, y + 0.15, -0.02],
      [x + w / 2 - 0.05, y + 0.15, -0.02],
      [x + w / 2 - 0.05, y + h - 0.08, -0.02],
      [x - w / 2 + 0.05, y + h - 0.08, -0.02],
    ],
    [0, 0, -1],
  );
  k.fine("white").box([x, y + h / 2, -0.04], [0.07, h - 0.2, 0.04]);
  const [eave, ridge, half] = [y + h + 0.05, y + h + 0.6, w / 2 + 0.34];
  k.near(trim).facing(
    [
      [x - half, eave, -0.12],
      [x + half, eave, -0.12],
      [x, ridge, -0.12],
    ],
    [0, 0, -1],
  );
  for (const side of [-1, 1])
    k.near(roof).facing(
      [
        [x + side * half, eave, -0.16],
        [x, ridge, -0.16],
        [x, ridge, deep],
        [x + side * half, eave, deep],
      ],
      [side, 1, 0],
    );
}

/** A temple's gable: its front at `z`, `w` wide from `y`, `high` at the middle, its roof reaching back `deep`. */
export function pediment(
  kit: Kit,
  [x, y, z]: V3,
  w: number,
  high: number,
  deep: number,
  { tympanum = "teal", roof = "copper", trim = "stone" } = {} as {
    tympanum?: StuffName;
    roof?: StuffName;
    trim?: StuffName;
  },
): void {
  const h = w / 2;
  kit.both(tympanum).facing(
    [
      [x - h, y, z + 0.25],
      [x + h, y, z + 0.25],
      [x, y + high, z + 0.25],
    ],
    [0, 0, -1],
  );
  kit.near(trim).box([x, y + 0.14, z], [w + 0.9, 0.28, 0.9]);
  for (const side of [-1, 1]) {
    const foot = x + side * (h + 0.45);
    kit.near(trim).bar([foot, y + 0.34, z], [x, y + high + 0.22, z], 0.9, 0.34, true);
    kit.both(roof).facing(
      [
        [foot, y + 0.42, z - 0.3],
        [x, y + high + 0.36, z - 0.3],
        [x, y + high + 0.36, z + deep],
        [foot, y + 0.42, z + deep],
      ],
      [side * high, h, 0],
    );
  }
}

/** A clock's face in a stone ring, looking the way `yaw` says. */
export function dial(kit: Kit, at: V3, yaw: number, r: number, trim: StuffName = "stone"): void {
  kit.at(at, yaw, (k) => {
    k.near(trim).plate(
      circle(0, 0, r * 1.28, 16),
      [circle(0, 0, r * 0.99, 16)],
      [0, 0, -0.08],
      [1, 0, 0],
      [0, 1, 0],
      0.24,
    );
    k.near("teal").facing(
      circle(0, 0, r * 1.01, 12).map(([a, b]): V3 => [a, b, -0.05]),
      [0, 0, -1],
    );
    sign(k.both("sign"), "dial", [0, 0, -0.09], r * 2, r * 2);
  });
}
/** Both hands of a dial at `at` (the same as given to `dial`); `late` in hours. */
export function hands(at: V3, yaw: number, r: number, late = 0): Moving[] {
  const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
  const out: V3 = [-Math.round(sin), 0, -Math.round(cos)];
  const axis = out[2] !== 0 ? "z" : "x";
  // Which way round is clockwise for one who reads it.
  const sense = axis === "z" ? -out[2] : -out[0];
  return (
    [
      [r * 0.56, r * 0.13, 12, 0.14],
      [r * 0.86, r * 0.08, 1, 0.18],
    ] as const
  ).map(([long, wide, per, off]) => ({
    build(kit) {
      kit.at([at[0] + out[0] * off, at[1], at[2] + out[2] * off], yaw, (k) => {
        const s = k.near("black");
        s.facing(
          [
            [-wide / 2, -long * 0.18, 0],
            [wide / 2, -long * 0.18, 0],
            [wide * 0.3, long, 0],
            [-wide * 0.3, long, 0],
          ],
          [0, 0, -1],
        );
        if (per === 1)
          k.near("gold").facing(
            circle(0, 0, r * 0.08, 8).map(([a, b]): V3 => [a, b, -0.02]),
            [0, 0, -1],
          );
      });
    },
    move(m, now) {
      turned(m, axis, sense * (((now.hour - late) / per) % 1) * Math.PI * 2, at);
    },
  }));
}

/** Steps that run all around the front and the sides of a platform of `w` by `d` whose top is at `high`. */
export function plinth(
  kit: Kit,
  [x, z, w, d]: readonly [number, number, number, number],
  high: number,
  stuff: StuffName = "stoneGrey",
): void {
  const n = Math.max(1, Math.round(high / 0.18));
  for (let i = 0; i < n; i++) {
    const out = (n - 1 - i) * 0.34;
    kit.near(stuff).walls(rect(x, z - out / 2, w + 2 * out, d + out), {
      from: (i * high) / n,
      to: ((i + 1) * high) / n,
    });
  }
  kit.far(stuff).walls(rect(x, z - (n * 0.34) / 2, w + n * 0.34, d + n * 0.34), {
    from: 0,
    to: high,
  });
}
