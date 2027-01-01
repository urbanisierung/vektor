/** What the castles, palaces and churches of the Allgäu are built of. Outlines as on the map: x east, z south. */
import type { V3 } from "@vektor/shell";
import type { Kit } from "../kit/model";
import { arch, area, circle, type Outline, type P2 } from "../kit/shape";
import type { StuffName } from "../kit/stuffs";
import { inset } from "../karlsruhe/parts";

export interface Row {
  /** Metres: the sill, the size of an opening, and from window to window. */
  y: number;
  w: number;
  h: number;
  bay: number;
  /** Two arches side by side under one frame. */
  twin?: boolean;
  /** A straight lintel in place of a round arch. */
  flat?: boolean;
  /** Metres farther out than the others: a window over its shutters. */
  lift?: number;
  frame?: StuffName;
  pane?: StuffName;
}

/** Rows of windows on the walls of an outline that are longer than `least`. `only`: which walls, by number. */
export function windows(
  kit: Kit,
  outline: Outline,
  rows: readonly Row[],
  {
    least = 4,
    only,
    small = false,
  }: {
    least?: number;
    only?: readonly number[];
    /** Too small to be seen in the far shape. */
    small?: boolean;
  } = {},
): void {
  const side = area(outline) > 0 ? 1 : -1;
  outline.forEach((a, i) => {
    if (only && !only.includes(i)) return;
    const b = outline[(i + 1) % outline.length]!;
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (long < least) return;
    const [u, v] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
    const out: V3 = [v * side, 0, -u * side];
    for (const r of rows) {
      const n = Math.max(1, Math.floor((long - 0.8) / r.bay));
      for (let k = 0; k < n; k++) {
        const s = long / 2 + (k - (n - 1) / 2) * Math.min(r.bay, (long - 0.6) / n);
        const put = (d: number, off: number, y: number): V3 => [
          a[0] + u * (s + d) + out[0] * off,
          y,
          a[1] + v * (s + d) + out[2] * off,
        ];
        const ring = (x: number, w: number, foot: number, h: number): P2[] =>
          r.flat
            ? [
                [x + w / 2, foot],
                [x + w / 2, foot + h],
                [x - w / 2, foot + h],
                [x - w / 2, foot],
              ]
            : arch(x, foot, w, foot + h - w / 2, foot + h, 3);
        const pane = r.pane ?? "warmWindow";
        const draw = (stuff: StuffName, points: readonly P2[], off: number): void =>
          kit.near(stuff).facing(
            points.map(([x, y]) => put(x, off + (r.lift ?? 0), y)),
            out,
          );
        const wide = r.twin ? r.w * 2 + 0.35 : r.w;
        draw(
          r.frame ?? "limestone",
          ring(0, wide + 0.7, r.y - 0.35, r.h + 0.7 + (r.twin ? r.w * 0.4 : 0)),
          0.07,
        );
        for (const x of r.twin ? [-(r.w + 0.35) / 2, (r.w + 0.35) / 2] : [0])
          draw(pane, ring(x, r.w, r.y, r.h), 0.16);
        if (small) continue;
        kit
          .far(pane)
          .facing(
            [
              put(wide / 2, 0.3, r.y),
              put(wide / 2, 0.3, r.y + r.h),
              put(-wide / 2, 0.3, r.y + r.h),
              put(-wide / 2, 0.3, r.y),
            ],
            out,
          );
      }
    }
  });
}

export interface Gabled {
  from: number;
  eaves: number;
  rise: number;
  wall: StuffName;
  roof: StuffName;
  trim?: StuffName;
  /** Steps on the gables' edges. */
  steps?: number;
}
const mid = (a: P2, b: P2): P2 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const toward = (a: P2, b: P2, d: number): P2 => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [a[0] + ((b[0] - a[0]) * d) / l, a[1] + ((b[1] - a[1]) * d) / l];
};

const up = (p: P2, y: number): V3 => [p[0], y, p[1]];

/** A house with a ridge from the middle of its side a-b to the middle of c-d. */
export function gabled(kit: Kit, [a, b, c, d]: readonly [P2, P2, P2, P2], g: Gabled): void {
  const { from, eaves, rise, wall, roof, trim = "limestone", steps = 0 } = g;
  const [m, n] = [mid(a, b), mid(c, d)];
  const top = eaves + rise;
  kit.both(wall).walls([a, b, c, d], { from, to: eaves, top: false });
  for (const [p, q, r, s] of [
    [a, b, m, n],
    [c, d, n, m],
  ] as const)
    kit.both(wall).facing([up(p, eaves), up(q, eaves), up(r, top)], [r[0] - s[0], 0, r[1] - s[1]]);
  for (const [p, q, e, f] of [
    [b, c, a, d],
    [a, d, b, c],
  ] as const) {
    // Over the eaves by half a metre, and as much lower.
    const low = (rise / (Math.hypot(p[0] - e[0], p[1] - e[1]) / 2)) * 0.5;
    const [x, y] = [toward(p, e, -0.5), toward(q, f, -0.5)];
    kit
      .both(roof)
      .facing(
        [up(x, eaves - low), up(y, eaves - low), up(n, top + 0.12), up(m, top + 0.12)],
        [p[0] - e[0], 3, p[1] - e[1]],
      );
    kit.near(trim).bar(up(p, eaves - 0.9), up(q, eaves - 0.9), 0.5, 0.6);
  }
  for (const [p, q, r] of [
    [a, b, m],
    [c, d, n],
  ] as const) {
    if (!steps) {
      for (const e of [p, q]) kit.near(trim).bar(up(e, eaves), up(r, top + 0.3), 0.6, 0.6);
      continue;
    }
    for (let i = 0; i < steps; i++)
      for (const e of [p, q]) {
        const [t, w] = [i / steps, Math.hypot(r[0] - e[0], r[1] - e[1])];
        const from2 = toward(e, r, t * w);
        const to2 = toward(e, r, (t + 1 / steps) * w);
        kit
          .both(wall)
          .bar(
            up(from2, eaves + (t + 0.55 / steps) * rise),
            up(to2, eaves + (t + 0.55 / steps) * rise),
            0.8,
            (rise / steps) * 1.7,
            true,
          );
      }
  }
}

export interface Tower {
  x: number;
  z: number;
  r: number;
  from: number;
  to: number;
  wall: StuffName;
  /** Height of the pointed roof; 0 leaves the top open. */
  roof?: number;
  cover?: StuffName;
  /** Metres that the head stands out, and how high it is. */
  head?: readonly [number, number];
  battlements?: boolean;
  trim?: StuffName;
  /** Sills of its narrow windows, and how many stand around. */
  slits?: readonly number[];
  around?: number;
  /** Grows out of a wall: the metres over which it does. */
  corbel?: number;
  sides?: number;
}

/** A round tower: shaft, head on corbels, battlements, pointed roof with a finial. */
export function tower(kit: Kit, t: Tower): void {
  const { x, z, r, from, to, wall, roof = 0, cover = "slate", trim = "limestone", corbel = 0 } = t;
  const sides = t.sides ?? (r > 2 ? 20 : 12);
  const [out, high] = t.head ?? [0, 0];
  const shaft: P2[] = corbel
    ? [
        [from - corbel, 0.1],
        [from - corbel * 0.5, r * 0.55],
      ]
    : [];
  shaft.push([from, r]);
  if (out) shaft.push([to - high - out * 1.4, r], [to - high, r + out]);
  shaft.push([to, r + out]);
  kit.near(wall).lathe([x, 0, z], shaft, sides);
  kit.far(wall).lathe(
    [x, 0, z],
    [
      [from - corbel, r],
      ...(out
        ? ([
            [to - high - 0.1, r],
            [to - high, r + out],
          ] as const)
        : []),
      [to, r + out],
    ],
    8,
  );
  const rim = r + out;
  const band = (y: number, wide: number, h = 0.45): void => {
    kit.near(trim).lathe(
      [x, y, z],
      [
        [0, wide],
        [h, wide],
      ],
      sides,
    );
    kit.near(trim).flat(circle(x, z, wide, sides), y + h);
    kit.near(trim).flat(circle(x, z, wide, sides), y, false);
  };
  band(to - 0.3, rim + 0.22);
  if (out) {
    band(to - high - 0.15, rim + 0.12, 0.3);
    const n = Math.round((rim * 6.3) / 1.3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      kit
        .near(trim)
        .bar(
          [x + c * (r - 0.1), to - high - out * 1.7, z + s * (r - 0.1)],
          [x + c * (rim - 0.1), to - high - 0.1, z + s * (rim - 0.1)],
          0.4,
          0.5,
        );
    }
  }
  const around = t.around ?? 4;
  for (const y of t.slits ?? [])
    for (let i = 0; i < around; i++) {
      const a = (i / around) * Math.PI * 2 + 0.4 + y * 0.3;
      const own = y > to - high - 1 ? rim : r;
      const flat = own * Math.cos(Math.PI / sides);
      const n: V3 = [Math.cos(a), 0, Math.sin(a)];
      const w = Math.min(0.95, own * 0.36);
      const h = w * 2.7;
      const paint = (stuff: StuffName, more: number, off: number): void =>
        kit.near(stuff).facing(
          arch(0, y - more, w + more * 2, y + h - w / 2, y + h + more, 3).map(([d, k]): V3 => [
            x + n[0] * (flat + off) - n[2] * d,
            k,
            z + n[2] * (flat + off) + n[0] * d,
          ]),
          n,
        );
      paint(trim, 0.22, 0.12);
      paint("warmWindow", 0, 0.2);
    }
  if (t.battlements) {
    const n = Math.max(6, Math.round((rim * 6.3) / 1.7));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      kit
        .near(wall)
        .place([x + Math.cos(a) * rim * 0.97, to + 0.75, z + Math.sin(a) * rim * 0.97], -a);
      kit.near(wall).box([0, 0, 0], [0.45, 1.5, (rim * 6.3) / n / 1.7]);
      kit.near(wall).place();
    }
  }
  if (roof) {
    const own = t.battlements ? rim * 0.78 : rim + 0.5;
    const foot = to + (t.battlements ? 0.2 : 0.1);
    if (t.battlements)
      kit.both(wall).lathe(
        [x, to, z],
        [
          [0, own - 0.4],
          [1.6, own - 0.4],
        ],
        sides,
      );
    const lift = t.battlements ? 1.4 : 0;
    const cone: P2[] = [
      [lift, own],
      [lift + roof * 0.1, own * 0.86],
      [lift + roof, 0.06],
    ];
    kit.near(cover).lathe([x, foot, z], cone, sides);
    kit.far(cover).lathe([x, foot, z], cone, 8);
    kit.near(cover).flat(circle(x, z, own, sides), foot + lift, false);
    kit.near("gold").lathe(
      [x, foot + lift + roof - 0.1, z],
      [
        [0, 0.05],
        [0.25, 0.26],
        [0.5, 0.05],
        [2, 0.03],
      ],
      6,
    );
  } else kit.both("roof").flat(circle(x, z, rim, 12), to + 0.15);
}

/** Merlons along a ring of walls, `size` metres wide, every one turned with its wall. */
export function crown(
  kit: Kit,
  stuff: StuffName,
  outline: Outline,
  y: number,
  size = 1.1,
  high = size,
): void {
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length]!;
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.round(long / size / 1.9));
    const yaw = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      const shape = kit.near(stuff);
      shape.place([a[0] + (b[0] - a[0]) * t, y + high / 2, a[1] + (b[1] - a[1]) * t], yaw);
      shape.box([0, 0, 0], [size, high, 0.5]);
      shape.place();
    }
  });
}

/** Walls with a band under the top and a roof that slopes to all sides. */
export function hipped(
  kit: Kit,
  outline: Outline,
  h: {
    from: number;
    eaves: number;
    rise: number;
    deep: number;
    wall: StuffName;
    roof: StuffName;
    trim?: StuffName;
  },
): void {
  kit.both(h.wall).walls(outline, { from: h.from, to: h.eaves, top: false });
  kit
    .near(h.trim ?? "limestone")
    .walls(inset(outline, -0.35), { from: h.eaves - 0.6, to: h.eaves, bottom: true, top: false });
  kit.both(h.roof).walls(inset(outline, -0.6), {
    from: h.eaves,
    to: h.eaves + h.rise,
    into: inset(outline, h.deep),
  });
}
