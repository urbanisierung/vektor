/** What parks, squares and playing fields share: curved outlines, rims of stones, flowers, birds, parasols, people at rest. */
import type { P2, Shape, V3 } from "@vektor/shell/shape";
import type { Kit, Level } from "../kit/model";
import type { StuffName } from "../kit/stuffs";

/** A smooth curve through points (Catmull-Rom), `n` pieces between each two. */
export function spline(points: readonly P2[], n = 6, closed = false): P2[] {
  const count = points.length;
  const at = (i: number): P2 =>
    points[closed ? (i + count) % count : Math.max(0, Math.min(count - 1, i))]!;
  const out: P2[] = [];
  for (let i = 0; i < (closed ? count : count - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const f = (j: 0 | 1): number =>
        0.5 *
        (2 * b[j] +
          (c[j] - a[j]) * t +
          (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
          (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      out.push([f(0), f(1)]);
    }
  }
  if (!closed) out.push(at(count - 1));
  return out;
}
/** A strip of `wide` metres along a path, as an outline: paths are painted with it. */
export function ribbon(path: readonly P2[], wide: number): P2[] {
  const sides = path.map((p, i): [P2, P2] => {
    const a = path[Math.max(0, i - 1)]!;
    const b = path[Math.min(path.length - 1, i + 1)]!;
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [x, z] = [((b[1] - a[1]) / long) * (wide / 2), (-(b[0] - a[0]) / long) * (wide / 2)];
    return [
      [p[0] + x, p[1] + z],
      [p[0] - x, p[1] - z],
    ];
  });
  return [...sides.map((s) => s[0]), ...sides.map((s) => s[1]).toReversed()];
}
export const oval = (x: number, z: number, rx: number, rz: number, n: number): P2[] =>
  Array.from({ length: n }, (_, i): P2 => {
    const a = (i / n) * Math.PI * 2;
    return [x + Math.cos(a) * rx, z + Math.sin(a) * rz];
  });
/** A repeatable small chance, 0..1. */
export const chance = (i: number, k = 1): number => {
  const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/** A round or long lump: half axes `rx`, `ry`, `rz` around `at`. `from` -1 is a whole one, 0 the upper half. */
export function ball(
  shape: Shape,
  [x, y, z]: V3,
  [rx, ry, rz]: V3,
  sides = 8,
  rows = 4,
  from = -1,
): void {
  const all = Array.from({ length: rows + 1 }, (_row, r) => {
    const up = from + ((1 - from) * r) / rows;
    const h = Math.sin((up * Math.PI) / 2);
    const q = Math.cos((up * Math.PI) / 2);
    return Array.from({ length: sides + 1 }, (_, i): V3 => {
      const a = (-(i % sides) / sides) * Math.PI * 2;
      return [x + Math.cos(a) * rx * q, y + h * ry, z + Math.sin(a) * rz * q];
    });
  });
  shape.grid(all);
}

/** Rough stones along a closed outline, about `gap` metres apart: the rim of a pond or a bed. */
export function stones(
  kit: Kit,
  ring: readonly P2[],
  gap = 0.8,
  r = 0.4,
  level: Level = "near",
  stuff: StuffName = "stoneGrey",
): void {
  let left = 0;
  let k = 0;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (; left < long; left += gap) {
      const t = left / long;
      const s = r * (0.75 + 0.5 * chance(++k));
      ball(
        kit[level](chance(k, 3) > 0.7 ? "stone" : stuff),
        [a[0] + (b[0] - a[0]) * t, 0.02, a[1] + (b[1] - a[1]) * t],
        [s, s * (0.55 + 0.4 * chance(k, 2)), s * (0.8 + 0.3 * chance(k, 4))],
        5,
        2,
        0,
      );
    }
    left -= long;
  });
}

const BLOOMS = ["red", "yellow", "white", "orange", "blue"] as const;
/** A band of flowers along a path: a low green bed, blooms on it in waves of one colour. */
export function flowers(
  kit: Kit,
  path: readonly P2[],
  wide: number,
  colours: readonly StuffName[] = BLOOMS,
  per = 7,
): void {
  const bed = kit.near("hedge");
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1]!, path[i]!];
    bed.bar([a[0], 0.1, a[1]], [b[0], 0.1, b[1]], wide, 0.2, true);
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const colour = colours[Math.floor(i / 2) % colours.length]!;
    // Near: a patch of colour; fine: single blooms over it.
    const [nx, nz] = [(b[1] - a[1]) / (long || 1), -(b[0] - a[0]) / (long || 1)];
    const patch = (w: number): V3[] => [
      [a[0] + nx * w, 0.23, a[1] + nz * w],
      [b[0] + nx * w, 0.23, b[1] + nz * w],
      [b[0] - nx * w, 0.23, b[1] - nz * w],
      [a[0] - nx * w, 0.23, a[1] - nz * w],
    ];
    kit.near(colour).facing(patch(wide * 0.22), [0, 1, 0]);
    for (let k = 0; k < long * per; k++) {
      const t = chance(i * 31 + k, 5);
      const across = (chance(i * 17 + k, 6) - 0.5) * wide * 0.9;
      const [x, z] = [
        a[0] + (b[0] - a[0]) * t + nx * across,
        a[1] + (b[1] - a[1]) * t + nz * across,
      ];
      bloom(kit.fine(colour), [x, 0.22, z], 0.12);
    }
  }
}
/** A flower head of four triangles. */
export function bloom(shape: Shape, [x, y, z]: V3, r: number): void {
  const top: V3 = [x, y + r * 1.4, z];
  const c: V3[] = [
    [x + r, y + r * 0.6, z],
    [x, y + r * 0.6, z - r],
    [x - r, y + r * 0.6, z],
    [x, y + r * 0.6, z + r],
  ];
  for (let i = 0; i < 4; i++) shape.face([c[i]!, c[(i + 1) % 4]!, top]);
}

/** A duck or, long necked, a swan; it looks to -z, `s` times a duck's size. */
export function bird(
  kit: Kit,
  at: V3,
  yaw: number,
  s: number,
  body: StuffName,
  head: StuffName,
  neck = 0,
): void {
  kit.at(at, yaw, (k) => {
    ball(k.near(body), [0, 0.2 * s, 0], [0.24 * s, 0.2 * s, 0.4 * s], 8, 4);
    const high = (0.45 + neck) * s;
    const z = -0.3 * s;
    if (neck)
      k.near(head).pipe(
        [
          [0, 0.2 * s, z],
          [0, 0.45 * s, z - 0.14 * s],
          [0, high - 0.1 * s, z - 0.02 * s],
          [0, high, z - 0.06 * s],
        ],
        0.06 * s,
        5,
      );
    ball(k.near(head), [0, high, z - 0.08 * s], [0.12 * s, 0.12 * s, 0.15 * s], 6, 3);
    k.fine("orange").bar(
      [0, high - 0.02 * s, z - 0.18 * s],
      [0, high - 0.05 * s, z - 0.34 * s],
      0.09 * s,
      0.04 * s,
      true,
    );
    for (const x of [-0.09, 0.09])
      k.fine("black").box([x * s, high + 0.04 * s, z - 0.15 * s], [0.04 * s, 0.04 * s, 0.04 * s]);
    k.fine(body).facing(
      [
        [-0.12 * s, 0.26 * s, 0.3 * s],
        [0.12 * s, 0.26 * s, 0.3 * s],
        [0, 0.44 * s, 0.5 * s],
      ],
      [0, 1, -0.3],
    );
  });
}

/** A round umbrella in stripes of two colours, seen from above and below. */
export function parasol(
  kit: Kit,
  [x, y, z]: V3,
  r: number,
  high: number,
  one: StuffName,
  two: StuffName,
): void {
  kit.near("steelWhite").bar([x, y, z], [x, y + high, z], 0.07);
  for (let i = 0; i < 8; i++) {
    const arc: P2 = [(i / 8) * Math.PI * 2, ((i + 1) / 8) * Math.PI * 2];
    const stuff = i % 2 ? one : two;
    const top: P2[] = [
      [high - 0.45, r],
      [high - 0.18, r * 0.6],
      [high + 0.04, 0.02],
    ];
    kit.near(stuff).lathe([x, y, z], top, 1, arc);
    kit.fine(stuff).lathe(
      [x, y, z],
      top.toReversed().map(([h, q]): P2 => [h - 0.03, q]),
      1,
      arc,
    );
  }
}
/** A round table with `n` chairs about it. */
export function table(kit: Kit, [x, y, z]: V3, n = 3, turn = 0, top: StuffName = "white"): void {
  kit.fine("steelDark").bar([x, y, z], [x, y + 0.72, z], 0.08);
  kit.fine(top).lathe(
    [x, y, z],
    [
      [0.72, 0.48],
      [0.77, 0.48],
      [0.77, 0.01],
    ],
    10,
  );
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * Math.PI * 2;
    kit.at([x + Math.sin(a) * 0.8, y, z + Math.cos(a) * 0.8], a, (k) => {
      k.fine("teal").box([0, 0.45, 0], [0.42, 0.06, 0.42]);
      k.fine("teal").box([0, 0.75, 0.2], [0.42, 0.34, 0.05]);
      for (const s of [-0.17, 0.17]) {
        k.fine("steelDark").box([s, 0.22, -0.17], [0.04, 0.44, 0.04], false);
        k.fine("steelDark").box([s, 0.3, 0.19], [0.04, 0.6, 0.04], false);
      }
    });
  }
}
/** A person who sits, the seat `at`, looking to -z. */
export function sitter(
  kit: Kit,
  at: V3,
  yaw: number,
  coat: StuffName,
  legs: StuffName = "black",
): void {
  kit.at(at, yaw, (k) => {
    for (const x of [-0.1, 0.1]) {
      k.fine(legs).box([x, 0.08, -0.2], [0.15, 0.16, 0.5]);
      k.fine(legs).box([x, -0.22, -0.42], [0.14, 0.46, 0.15], false);
    }
    k.fine(coat).lathe(
      [0, 0, 0],
      [
        [0, 0.19],
        [0.35, 0.21],
        [0.6, 0.2],
        [0.68, 0.07],
      ],
      7,
    );
    ball(k.fine("plaster"), [0, 0.83, 0], [0.11, 0.13, 0.11], 7, 3);
    for (const x of [-0.24, 0.24]) k.fine(coat).bar([x, 0.55, 0], [x, 0.2, -0.22], 0.09);
  });
}
