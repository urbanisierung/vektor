/** What many buildings have: roofs, doors, railings, lamps, vehicles. Each takes the kit and says at which levels it is seen. */
import { circle, type Outline, type P2, rank, rect, type V3 } from "@vektor/shell/shape";
import { type Kit, type Moving, turned } from "./model";
import type { StuffName } from "./stuffs";

/** A house: walls with windows, a cornice, a flat roof with a parapet. Near and far. */
export function block(
  kit: Kit,
  outline: Outline,
  {
    from = 0,
    to,
    front,
    trim = "stone",
    roof = "gravel",
    plinth = 0.9,
  }: {
    from?: number;
    to: number;
    front: StuffName;
    trim?: StuffName;
    roof?: StuffName;
    /** Height of the foot without windows, 0 for none. */
    plinth?: number;
  },
): void {
  const foot = from + plinth;
  if (plinth > 0) kit.near(trim).walls(grown(outline, 0.12), { from, to: foot });
  kit.near(front).walls(outline, { from: foot, to, top: false });
  kit.far(front).walls(outline, { from, to, top: false });
  kit.both(roof).flat(outline, to);
  parapet(kit, outline, to, trim);
}
/** An edge around a flat roof: outer face a little proud, seen from above and inside. */
export function parapet(
  kit: Kit,
  outline: Outline,
  y: number,
  stuff: StuffName = "stone",
  high = 0.7,
): void {
  const [out, inner] = [grown(outline, 0.18), grown(outline, -0.22)];
  const shape = kit.near(stuff);
  shape.walls(out, { from: y - 0.45, to: y + high, top: false, bottom: true });
  shape.flat(out, y + high, true, [inner]);
  const n = inner.length;
  for (let i = 0; i < n; i++) {
    const [a, b] = [inner[i]!, inner[(i + 1) % n]!];
    const middle: P2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const [oa, ob] = [out[i]!, out[(i + 1) % n]!];
    shape.facing(
      [
        [a[0], y, a[1]],
        [b[0], y, b[1]],
        [b[0], y + high, b[1]],
        [a[0], y + high, a[1]],
      ],
      [middle[0] - (oa[0] + ob[0]) / 2, 0, middle[1] - (oa[1] + ob[1]) / 2],
    );
  }
  kit.far(stuff).walls(out, { from: y - 0.4, to: y + high, top: false });
}
/** The outline with every side moved outwards by `by` metres (inwards when negative). Corners stay corners. */
export function grown(outline: Outline, by: number): P2[] {
  const n = outline.length;
  const turn = outline.reduce((sum, [x, z], i) => {
    const [u, v] = outline[(i + 1) % n]!;
    return sum + x * v - u * z;
  }, 0);
  const sign = turn > 0 ? 1 : -1;
  return outline.map((p, i): P2 => {
    const [a, b] = [outline[(i + n - 1) % n]!, outline[(i + 1) % n]!];
    const one = normal(a, p, sign);
    const two = normal(p, b, sign);
    const k = by / Math.max(0.3, 1 + one[0] * two[0] + one[1] * two[1]);
    return [p[0] + (one[0] + two[0]) * k, p[1] + (one[1] + two[1]) * k];
  });
}
const normal = (a: P2, b: P2, sign: number): P2 => {
  const [x, z] = [b[0] - a[0], b[1] - a[1]];
  const long = Math.hypot(x, z) || 1;
  return [(z / long) * sign, (-x / long) * sign];
};

/** A roof over a rectangle, ridge along its longer side; `hip` metres from the ends to where the ridge begins, 0: gables of `wall`. */
export function pitched(
  kit: Kit,
  [x, z, w, d]: readonly [number, number, number, number],
  {
    from,
    high,
    over = 0.5,
    hip = 0,
    roof = "tiles",
    wall = "brick",
  }: {
    from: number;
    high: number;
    /** Metres of eaves. */
    over?: number;
    hip?: number;
    roof?: StuffName;
    wall?: StuffName;
  },
): void {
  const along = w >= d;
  const [long, wide] = along ? [w, d] : [d, w];
  const put = (u: number, y: number, v: number): V3 =>
    along ? [x + u, y, z + v] : [x + v, y, z - u];
  const drop = (high / (wide / 2)) * over;
  const [a, b] = [long / 2 + over, wide / 2 + over];
  const end = hip > 0 ? long / 2 - hip : a;
  const top = from + high;
  const low = from - drop;
  const shape = kit.both(roof);
  for (const s of [1, -1]) {
    shape.facing(
      [put(-a, low, s * b), put(a, low, s * b), put(end, top, 0), put(-end, top, 0)],
      put2(along, s),
    );
    if (hip > 0)
      shape.facing(
        [put(s * a, low, -b), put(s * a, low, b), put(s * end, top, 0)],
        along ? [s, 1, 0] : [0, 1, -s],
      );
    else {
      const out: V3 = along ? [s, 0, 0] : [0, 0, -s];
      kit
        .both(wall)
        .facing(
          [
            put((s * long) / 2, from, -wide / 2),
            put((s * long) / 2, from, wide / 2),
            put((s * long) / 2, top, 0),
          ],
          out,
        );
      // The edge of the roof's own thickness.
      for (const t of [1, -1])
        kit
          .near("white")
          .facing(
            [
              put(s * a, low, t * b),
              put(s * a, low - 0.22, t * b),
              put(s * a, top - 0.22, 0),
              put(s * a, top, 0),
            ],
            out,
          );
    }
    // Under the eaves, and the gutter.
    kit
      .near("white")
      .facing(
        [
          put(-a, low - 0.02, s * b),
          put(a, low - 0.02, s * b),
          put(a, from - 0.02, (s * wide) / 2),
          put(-a, from - 0.02, (s * wide) / 2),
        ],
        [0, -1, 0],
      );
    kit
      .near("zinc")
      .bar(put(-a, low, s * (b + 0.06)), put(a, low, s * (b + 0.06)), 0.14, 0.14, true);
  }
  if (hip === 0 || end > 0.5)
    kit.near("zinc").bar(put(-end, top + 0.02, 0), put(end, top + 0.02, 0), 0.3, 0.12, true);
}
const put2 = (along: boolean, s: number): V3 => (along ? [0, 1, s] : [s, 1, 0]);

/** Where something stands on a wall: middle of its foot, and `yaw`: 0 looks to the road, half a turn to the back. */
export interface Spot {
  at: V3;
  yaw?: number;
}
/** A door with a stone surround and steps, light above it. */
export function door(
  kit: Kit,
  { at, yaw = 0 }: Spot,
  {
    wide = 1.8,
    high = 2.8,
    steps = 2,
    trim = "stone",
    leaf = "glassWarm",
  }: {
    wide?: number;
    high?: number;
    steps?: number;
    trim?: StuffName;
    leaf?: StuffName;
  } = {},
): void {
  kit.at(at, yaw, (k) => {
    const rise = steps * 0.16;
    for (let i = 0; i < steps; i++) {
      const deep = 0.36 * (steps - i) + 0.9;
      k.near("stoneGrey").box(
        [0, 0.08 + i * 0.16, -deep / 2],
        [wide + 1.4 + (steps - i) * 0.5, 0.16, deep],
        false,
      );
    }
    const s = k.near(trim);
    for (const x of [-1, 1])
      s.box([(x * (wide + 0.36)) / 2, rise + high / 2, -0.12], [0.36, high, 0.4], false);
    s.box([0, rise + high + 0.22, -0.16], [wide + 1.1, 0.44, 0.52]);
    k.near(leaf).box([0, rise + high / 2, 0.02], [wide, high, 0.1], false);
    k.fine("steelDark").box([0, rise + high / 2, -0.05], [0.08, high, 0.06], false);
    for (const x of [-0.16, 0.16]) k.fine("bronze").box([x, rise + 1.1, -0.1], [0.04, 0.5, 0.06]);
    k.near("lampWarm").box([0, rise + high - 0.12, -0.3], [0.5, 0.08, 0.2]);
  });
}
/** Gates for vehicles beside each other, closed; `sash` panes in them. The opening ones are `gate` below. */
export function frames(
  kit: Kit,
  { at, yaw = 0 }: Spot,
  n: number,
  wide: number,
  high: number,
  trim: StuffName = "stone",
): void {
  kit.at(at, yaw, (k) => {
    const all = n * (wide + 0.6);
    for (let i = 0; i <= n; i++)
      k.both(trim).box([-all / 2 + i * (wide + 0.6), high / 2, -0.1], [0.6, high, 0.5], false);
    k.both(trim).box([0, high + 0.3, -0.12], [all + 0.9, 0.6, 0.6]);
    k.near("black").box([0, high / 2, 0.35], [all, high, 0.05], false);
  });
}
/** A gate that folds up under the lintel when `now.open` says so. Middle of its foot, in a wall that looks to the road. */
export const gate = ([x, y, z]: V3, wide: number, high: number, stuff: StuffName): Moving => ({
  build(kit) {
    kit.both(stuff).box([x, y + high / 2, z], [wide, high, 0.12], false);
    for (let i = 1; i < 5; i++)
      kit.fine("steelDark").box([x, y + (i * high) / 5, z - 0.08], [wide, 0.05, 0.05]);
    kit.near("glassWarm").box([x, y + high * 0.62, z - 0.05], [wide * 0.8, high * 0.16, 0.06]);
  },
  move(m, now) {
    // It shrinks towards its top edge.
    const s = 1 - 0.93 * now.open;
    m[5] = s;
    m[13] = (y + high) * (1 - s);
  },
});

/** Posts and two rails along a path; `gap` metres from post to post. */
export function railing(
  kit: Kit,
  points: readonly V3[],
  high = 1.05,
  stuff: "lineGrey" | "lineDark" | "lineWhite" | "lineTeal" = "lineGrey",
  gap = 1.6,
): void {
  const s = kit.fine(stuff);
  for (const y of [high, high * 0.5])
    s.line(
      points.map(([x, h, z]): V3 => [x, h + y, z]),
      0.028,
      0,
      4,
    );
  spaced(points, gap).forEach(([x, y, z], i) =>
    s.line(
      [
        [x, y, z],
        [x, y + high, z],
      ],
      0.028,
      rank(i, gap),
    ),
  );
}
/** A fence of bars or mesh around things nobody shall touch. Near: a veil of wires. */
export function fence(
  kit: Kit,
  points: readonly V3[],
  high = 2,
  stuff: "lineGrey" | "lineDark" | "lineGreen" = "lineGrey",
): void {
  const s = kit.near(stuff);
  for (const y of [0.12, high])
    s.line(
      points.map(([x, h, z]): V3 => [x, h + y, z]),
      0.03,
    );
  spaced(points, 2.5).forEach(([x, y, z], i) =>
    s.line(
      [
        [x, y, z],
        [x, y + high, z],
      ],
      0.045,
      rank(i, 2.5),
    ),
  );
  spaced(points, 0.35).forEach(([x, y, z], i) =>
    kit.fine(stuff).line(
      [
        [x, y + 0.12, z],
        [x, y + high, z],
      ],
      0.012,
      rank(i, 0.35),
    ),
  );
}
/** Points every `gap` metres along a path, both ends included. */
export function spaced(points: readonly V3[], gap: number): V3[] {
  const out: V3[] = [points[0]!];
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1]!, points[i]!];
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / gap));
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
    }
  }
  return out;
}
/** Closed: the first point once more at the end, all at height `y`. */
export const ring = (outline: Outline, y = 0): V3[] =>
  [...outline, outline[0]!].map(([x, z]): V3 => [x, y, z]);
export const hedge = (kit: Kit, a: P2, b: P2, high = 1, wide = 0.8): void => {
  kit.near("hedge").bar([a[0], high / 2, a[1]], [b[0], high / 2, b[1]], wide, high, true);
};

/** Steps down towards the road (-z) from height `high` at `at`. */
export function stairs(
  kit: Kit,
  { at, yaw = 0 }: Spot,
  wide: number,
  high: number,
  stuff: StuffName = "stoneGrey",
): void {
  const n = Math.max(1, Math.round(high / 0.17));
  kit.at(at, yaw, (k) => {
    for (let i = 0; i < n; i++) {
      const deep = (n - i) * 0.32;
      k.near(stuff).box([0, ((i + 0.5) * high) / n, -deep / 2], [wide, high / n, deep], false);
    }
    k.far(stuff).facing(
      [
        [-wide / 2, 0, -n * 0.32],
        [wide / 2, 0, -n * 0.32],
        [wide / 2, high, 0],
        [-wide / 2, high, 0],
      ],
      [0, 1, -1],
    );
  });
}
/** A round column with foot and head. */
export function column(
  kit: Kit,
  [x, y, z]: V3,
  high: number,
  r: number,
  stuff: StuffName = "stone",
): void {
  const s = kit.near(stuff);
  s.lathe(
    [x, y, z],
    [
      [0.35, r * 1.35],
      [0.45, r * 1.15],
      [0.5, r],
      [high * 0.4, r],
      [high - 0.55, r * 0.85],
      [high - 0.4, r * 1.2],
    ],
    12,
  );
  s.box([x, y + 0.17, z], [r * 2.9, 0.34, r * 2.9], false);
  s.box([x, y + high - 0.2, z], [r * 2.8, 0.4, r * 2.8]);
  kit.far(stuff).box([x, y + high / 2, z], [r * 1.8, high, r * 1.8], false);
}

/** What stands on flat roofs: air conditioning, vents, a hatch; `n` of them spread over a rectangle by a seed. */
export function clutter(
  kit: Kit,
  [x, z, w, d]: readonly [number, number, number, number],
  y: number,
  n: number,
  seed = 1,
): void {
  let state = seed * 7919;
  const random = (): number => {
    state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff;
    return state / 0x7fffffff;
  };
  for (let i = 0; i < n; i++) {
    const at: V3 = [x + (random() - 0.5) * (w - 3), y, z + (random() - 0.5) * (d - 3)];
    const kind = random();
    kit.at(at, random() < 0.5 ? 0 : Math.PI / 2, (k) => {
      if (kind < 0.45) {
        const long = 1.6 + random() * 1.6;
        k.near("sheetWhite").box([0, 0.85, 0], [long, 1.2, 1.3], false);
        k.fine("steelDark").box([0, 0.12, 0], [long * 0.9, 0.24, 1], false);
        for (let f = 0; f < 2; f++)
          k.fine("black").lathe(
            [(f - 0.5) * long * 0.5, 1.45, 0],
            [
              [0, 0.42],
              [0.1, 0.42],
              [0.1, 0.02],
            ],
            10,
          );
      } else if (kind < 0.8) {
        k.near("zinc").lathe(
          [0, 0, 0],
          [
            [0, 0.22],
            [0.8, 0.22],
            [0.8, 0.42],
            [1, 0.36],
            [1.15, 0.02],
          ],
          8,
        );
      } else {
        k.near("clear").box([0, 0.5, 0], [1.8, 0.5, 1.2]);
        k.near("steelWhite").box([0, 0.15, 0], [2, 0.3, 1.4], false);
      }
    });
  }
}
/** A chimney of bricks with bands, ladder and warning lamps. */
export function chimney(
  kit: Kit,
  at: V3,
  high: number,
  r: number,
  stuff: StuffName = "brick",
  bands: StuffName = "steelWhite",
): void {
  const at_ = (y: number): number => r * (1 - 0.35 * (y / high));
  kit.near(stuff).lathe(
    at,
    [
      [0, r * 1.25],
      [2, r * 1.25],
      [2.2, r],
      [high, at_(high)],
      [high, at_(high) * 0.7],
      [high - 3, at_(high) * 0.7],
    ],
    20,
  );
  kit.far(stuff).lathe(
    at,
    [
      [0, r],
      [high, at_(high)],
      [high, 0],
    ],
    8,
  );
  for (const t of [0.8, 0.9]) {
    const y = high * t;
    kit.near(bands).lathe(
      at,
      [
        [y, at_(y) + 0.03],
        [y + high * 0.05, at_(y + high * 0.05) + 0.03],
      ],
      20,
    );
    kit.far(bands).lathe(
      at,
      [
        [y, at_(y) + 0.1],
        [y + high * 0.05, at_(y) + 0.1],
      ],
      8,
    );
  }
  const s = kit.fine("lineDark");
  for (const x of [-0.25, 0.25])
    s.line(
      [
        [at[0] + x, at[1] + 2.5, at[2] - r - 0.15],
        [at[0] + x, at[1] + high, at[2] - at_(high) - 0.15],
      ],
      0.03,
    );
  for (let y = 3, i = 0; y < high; y += 0.5, i++) {
    const z = at[2] - at_(y) - 0.15;
    s.line(
      [
        [at[0] - 0.25, at[1] + y, z],
        [at[0] + 0.25, at[1] + y, z],
      ],
      0.02,
      rank(i, 0.5),
    );
  }
  for (const y of [high - 0.5, high * 0.55])
    for (const a of circle(at[0], at[2], at_(y) + 0.2, 3))
      kit.both("lineLampRed").lamp([a[0], at[1] + y, a[1]], 0.22);
}

/** Lamps along paths and yards: a post with a warm head. */
export function lampPost(kit: Kit, at: V3, high = 4.2): void {
  const [x, y, z] = at;
  kit.near("lineDark").line(
    [
      [x, y, z],
      [x, y + high, z],
    ],
    0.06,
    0,
    5,
  );
  kit.near("steelDark").lathe(
    [x, y + high - 0.05, z],
    [
      [0, 0.1],
      [0.12, 0.3],
      [0.5, 0.34],
      [0.66, 0.05],
    ],
    8,
  );
  kit.near("lampWarm").lathe(
    [x, y + high, z],
    [
      [0.1, 0.31],
      [0.38, 0.35],
    ],
    8,
  );
  kit.far("lineLampWarm").lamp([x, y + high + 0.2, z], 0.3);
}
export function bench(kit: Kit, { at, yaw = 0 }: Spot): void {
  kit.at(at, yaw, (k) => {
    for (const [y, z] of [
      [0.45, -0.2],
      [0.45, 0],
      [0.45, 0.2],
      [0.75, 0.3],
      [0.95, 0.34],
    ] as const)
      k.fine("wood").box([0, y, z], [1.9, y > 0.5 ? 0.12 : 0.05, y > 0.5 ? 0.04 : 0.15]);
    for (const x of [-0.75, 0.75]) {
      k.fine("steelDark").box([x, 0.22, 0], [0.06, 0.44, 0.5], false);
      k.fine("steelDark").bar([x, 0.44, 0.24], [x, 1, 0.38], 0.06);
    }
  });
}
/** Bicycles on their stands, `n` along x. */
export function bicycles(kit: Kit, { at, yaw = 0 }: Spot, n: number): void {
  kit.at(at, yaw, (k) => {
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.7;
      k.fine("lineGrey").line(
        [
          [x + 0.25, 0, -0.3],
          [x + 0.25, 0.75, -0.3],
          [x + 0.25, 0.75, 0.3],
          [x + 0.25, 0, 0.3],
        ],
        0.025,
      );
      if (i % 5 === 3) continue;
      const lean = 0.06;
      const wheel = (z: number): V3[] =>
        Array.from({ length: 13 }, (_, j): V3 => {
          const a = (j / 12) * Math.PI * 2;
          return [x + lean * Math.sin(a), 0.34 + Math.sin(a) * 0.34, z + Math.cos(a) * 0.34];
        });
      k.fine("lineDark").line(wheel(-0.52), 0.02).line(wheel(0.52), 0.02);
      const frame = (["lineRed", "lineTeal", "lineGrey", "lineYellow"] as const)[i % 4]!;
      k.fine(frame).line(
        [
          [x, 0.34, 0.52],
          [x, 0.85, 0.2],
          [x, 0.8, -0.38],
          [x, 0.3, 0.05],
          [x, 0.85, 0.2],
        ],
        0.02,
      );
      k.fine(frame).line(
        [
          [x, 0.34, -0.52],
          [x, 0.95, -0.36],
        ],
        0.02,
      );
      k.fine("black").box([x, 0.92, 0.22], [0.12, 0.05, 0.25]);
    }
  });
}
/** A flag that blows, on a mast that stands still: draw the mast with `mast`. Two stripes. */
export const flag = ([x, y, z]: V3, one: StuffName, two: StuffName, size = 1): Moving => ({
  build(kit) {
    const row = (from: number, to: number): V3[][] =>
      [from, to].map((h) =>
        Array.from({ length: 9 }, (_, i): V3 => [
          x + Math.sin(i * 1.15) * 0.14 * (i / 8) * size,
          y - h * size - (i / 8) ** 2 * 0.25 * size,
          z + (i / 8) * 2.4 * size,
        ]),
      );
    for (const [stuff, from, to] of [
      [one, 0, 0.75],
      [two, 0.75, 1.5],
    ] as const) {
      const rows = row(from, to);
      kit.near(stuff).grid(rows);
      kit.near(stuff).grid(rows.map((r) => r.toReversed()));
    }
  },
  move(m, now) {
    turned(m, "y", now.windTurn + 0.22 * Math.sin(now.time * 2.3 + now.seed * 9), [x, y, z]);
  },
});
export function mast(kit: Kit, [x, y, z]: V3, high: number): void {
  kit.near("lineWhite").line(
    [
      [x, y, z],
      [x, y + high, z],
    ],
    0.07,
    0,
    5,
  );
  kit.fine("gold").lathe(
    [x, y + high, z],
    [
      [0, 0.02],
      [0.08, 0.12],
      [0.2, 0.12],
      [0.28, 0.01],
    ],
    8,
  );
}

/** Vehicles that only stand: cars and vans, 2 m wide; buses, trams and engines belong to their models. They look to -z. */
export function vehicle(
  kit: Kit,
  { at, yaw = 0 }: Spot,
  paint: StuffName,
  kind: "car" | "van" | "truck" = "car",
  lights?: StuffName,
): void {
  const [long, wide, body, top] =
    kind === "car"
      ? [4.3, 1.8, 0.85, 1.42]
      : kind === "van"
        ? [5.6, 2, 1.1, 2.4]
        : [8, 2.5, 1.5, 3.2];
  kit.at(at, yaw, (k) => {
    const s = k.near(paint);
    const [a, b] = [-long / 2, long / 2];
    s.box([0, 0.3 + (body - 0.3) / 2, 0], [wide, body - 0.3, long]);
    const cab = kind === "car" ? ([-0.7, 1.65] as const) : ([a + 0.9, b - 0.05] as const);
    const w = wide / 2 - 0.06;
    const roof = w - (kind === "car" ? 0.18 : 0.05);
    const [slope, rear] = kind === "car" ? [0.65, 0.4] : [0.55, 0];
    // Glass all around, and a roof on it; vans have panels behind.
    const low: P2[] = [
      [-w, cab[0]],
      [w, cab[0]],
      [w, cab[1]],
      [-w, cab[1]],
    ];
    const high: P2[] = [
      [-roof, cab[0] + slope],
      [roof, cab[0] + slope],
      [roof, cab[1] - rear],
      [-roof, cab[1] - rear],
    ];
    k.near(kind === "car" ? "glass" : paint).walls(low, {
      from: body,
      to: top,
      into: high,
      top: false,
    });
    s.flat(high, top);
    if (kind !== "car") {
      k.near("glass").facing(
        [
          [-w + 0.1, body + 0.1, cab[0] + 0.02],
          [w - 0.1, body + 0.1, cab[0] + 0.02],
          [roof - 0.1, top - 0.35, cab[0] + slope * 0.8 - 0.03],
          [0.1 - roof, top - 0.35, cab[0] + slope * 0.8 - 0.03],
        ],
        [0, 0.3, -1],
      );
      for (const x of [-1, 1])
        k.fine("glass").box([x * (w - 0.01), body + 0.55, cab[0] + 1.25], [0.06, 0.6, 1]);
    }
    for (const x of [-1, 1])
      for (const z of [a + long * 0.2, b - long * 0.2])
        k.at([x * (wide / 2 - 0.12), 0.33, z], 0, (q) => {
          q.fine("rubber").walls(circle(0, 0, 0.33, 8), { from: 0, to: 0 });
          q.near("rubber").pipe(
            [
              [-0.12, 0, 0],
              [0.13, 0, 0],
            ],
            0.33,
            8,
          );
          const face = circle(0, 0, 0.32, 8).map(([y, zz]): V3 => [x * 0.135, y, zz]);
          q.near("rubber").facing(face, [x, 0, 0]);
          q.fine("chrome").facing(
            face.map(([p, y, zz]): V3 => [p * 1.02, y * 0.55, zz * 0.55]),
            [x, 0, 0],
          );
        });
    for (const x of [-1, 1]) {
      k.fine("white").box([x * wide * 0.34, body * 0.75, a - 0.01], [0.36, 0.16, 0.06]);
      k.fine("red").box([x * wide * 0.36, body * 0.8, b + 0.01], [0.3, 0.16, 0.06]);
    }
    if (lights)
      k.near(lights).box([0, top + 0.08, cab[0] + slope + 0.25], [wide * 0.62, 0.16, 0.3]);
  });
}
/** A person of 1.7 m in few triangles, standing: only for jokes, crowds belong to the engine's crowd. */
export function figure(
  kit: Kit,
  { at, yaw = 0 }: Spot,
  coat: StuffName,
  legs: StuffName = "black",
): void {
  kit.at(at, yaw, (k) => {
    for (const x of [-0.1, 0.1]) k.fine(legs).box([x, 0.4, 0], [0.15, 0.8, 0.18], false);
    k.fine(coat).lathe(
      [0, 0.75, 0],
      [
        [0, 0.2],
        [0.35, 0.21],
        [0.62, 0.2],
        [0.7, 0.07],
      ],
      7,
    );
    k.fine("plaster").lathe(
      [0, 1.45, 0],
      [
        [0, 0.05],
        [0.06, 0.1],
        [0.18, 0.11],
        [0.27, 0.02],
      ],
      7,
    );
    for (const x of [-0.25, 0.25]) k.fine(coat).box([x, 1.13, 0], [0.09, 0.6, 0.12]);
  });
}
/** A steel box of 6 m for ships, along z. */
export function container(kit: Kit, { at, yaw = 0 }: Spot, stuff: StuffName): void {
  kit.at([at[0], at[1] + 1.3, at[2]], yaw, (k) => {
    k.both(stuff).box([0, 0, 0], [2.44, 2.59, 6.06], false);
    for (const x of [-1.2, 1.2])
      for (const z of [-3, 3]) k.fine("steelDark").box([x, 0, z], [0.12, 2.6, 0.12]);
  });
}
/** Crown and trunk for potted trees and roof gardens; real trees come from `Model.trees`. */
export function bush(kit: Kit, [x, y, z]: V3, r: number, trunk = 0): void {
  if (trunk > 0)
    kit.near("woodGrey").lathe(
      [x, y, z],
      [
        [0, 0.09],
        [trunk + r * 0.4, 0.06],
      ],
      5,
    );
  const lump = (a: number, h: number): number =>
    r * (0.86 + 0.18 * Math.sin(a * 3 + x) * Math.cos(h * 5 + z));
  const rows = [-0.9, -0.45, 0, 0.45, 0.85].map((h) =>
    Array.from({ length: 9 }, (_, i): V3 => {
      const a = (i / 8) * Math.PI * 2;
      const q = Math.sqrt(1 - h * h) * lump(a, h);
      return [x + Math.cos(a) * q, y + trunk + r * (1 + h), z + Math.sin(a) * q];
    }).toReversed(),
  );
  kit.near("hedge").grid(rows);
  kit.near("hedge").face(rows[4]!.slice(0, 8).toReversed());
}

export { circle, rank, rect };
