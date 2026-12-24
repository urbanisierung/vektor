/**
 * Yankee Stadium, 2009: an open bowl of three decks of blue seats in a wall of limestone with tall arches, a white frieze along the upper
 * roof. Citi Field, 2009: dark green seats in a wall of red brick, at home plate the round front of its entrance hall.
 */
import type { Kit, Model } from "./kit/model";
import { arch, circle, type Outline, type P2, rank, type V3 } from "./kit/shape";
import type { StuffName } from "./kit/stuffs";

interface Park {
  /** The stadium's outer wall and the edge of its field, as the map has them: metres from `at`, x east, z south. */
  outer: Outline;
  field: Outline;
  home: P2;
  /** From home plate to center field, compass degrees. */
  bearing: number;
  seats: StuffName;
  wall: StuffName;
  trim: StuffName;
  /** Height of the decks against 39 m. */
  rise: number;
  frieze: boolean;
  /** Height of the field. The hills around Yankee Stadium lift the coarse ground of the far view over a lower one. */
  floor: number;
}

const up: V3 = [0, 1, 0];

/** How far the ring is from c towards d: the nearest crossing, or the farthest. */
export function reach(ring: Outline, c: P2, d: P2, far: boolean): number {
  let best = far ? 0 : Infinity;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const e: P2 = [b[0] - a[0], b[1] - a[1]];
    const det = d[1] * e[0] - d[0] * e[1];
    if (Math.abs(det) < 1e-9) return;
    const t = ((a[1] - c[1]) * e[0] - (a[0] - c[0]) * e[1]) / det;
    const s = (d[0] * (a[1] - c[1]) - d[1] * (a[0] - c[0])) / det;
    if (t > 0 && s >= 0 && s <= 1) best = far ? Math.max(best, t) : Math.min(best, t);
  });
  return best;
}

function layout(park: Park) {
  const sum = park.field.reduce<[number, number]>((c, p) => [c[0] + p[0], c[1] + p[1]], [0, 0]);
  const middle: P2 = [sum[0] / park.field.length, sum[1] / park.field.length];
  const turn = (park.bearing * Math.PI) / 180;
  const fwd: P2 = [Math.sin(turn), -Math.cos(turn)];
  const side: P2 = [-fwd[1], fwd[0]];
  /** Point from home plate: s to the right, f towards center field. */
  const at = (s: number, f: number, y: number): V3 => [
    park.home[0] + side[0] * s + fwd[0] * f,
    y,
    park.home[1] + side[1] * s + fwd[1] * f,
  ];
  const ray = (a: number) => {
    const d: P2 = [Math.cos(a), Math.sin(a)];
    const inner = reach(park.field, middle, d, false);
    const deep = Math.max(16, reach(park.outer, middle, d, true) - inner);
    const point = (from: number, y: number): V3 => [
      middle[0] + d[0] * (inner + from),
      y,
      middle[1] + d[1] * (inner + from),
    ];
    // Behind home plate and along the foul lines stands the great grandstand.
    const [x, , z] = point(0, 0);
    const [dx, dz] = [x - park.home[0], z - park.home[1]];
    const ahead = (dx * fwd[0] + dz * fwd[1]) / Math.hypot(dx, dz);
    return { d, inner, deep, point, grand: ahead < 0.69 };
  };
  const rays = (n: number) => Array.from({ length: n }, (_, i) => ray((i / n) * Math.PI * 2));
  return { middle, fwd, side, at, ray, rays };
}
type Layout = ReturnType<typeof layout>;
type Ray = ReturnType<Layout["ray"]>;

/** Heights and depths of the grandstand's cross-section on one ray. */
function section(park: Park, { deep }: Ray) {
  const k = park.rise * Math.min(1, Math.max(0.55, deep / 58));
  return {
    lower: [
      [0, 2.5],
      [deep * 0.48, 13 * k],
    ],
    middle: [
      [deep * 0.46, 17 * k],
      [deep * 0.65, 22 * k],
    ],
    upper: [
      [deep * 0.62, 26 * k],
      [deep * 0.93, 39 * k],
    ],
    wall: 30 * k,
    k,
  } as const;
}

function stands(kit: Kit, park: Park, plan: Layout, level: "near" | "far"): void {
  const n = level === "near" ? 96 : 24;
  const rays = plan.rays(n);
  const [seats, concrete, glass, white] = [
    kit[level](park.seats),
    kit[level]("concrete"),
    kit[level]("curtainDark"),
    kit[level]("floodMarble"),
  ];
  rays.forEach((a, i) => {
    const b = rays[(i + 1) % n]!;
    const grand = plan.ray(((i + 0.5) / n) * Math.PI * 2).grand;
    const [p, q] = [section(park, a), section(park, b)];
    const towards: V3 = [-a.d[0] - b.d[0], 0, -a.d[1] - b.d[1]];
    type Dh = readonly [number, number];
    /** A strip from one (depth, height) to the next, on both rays. */
    const strip = (
      stuff: typeof seats,
      a0: Dh,
      a1: Dh,
      b0: Dh,
      b1: Dh,
      out: V3 = [towards[0], 2, towards[2]],
    ) => stuff.facing([a.point(...a0), b.point(...b0), b.point(...b1), a.point(...a1)], out);
    const dark = kit[level]("steelDark");
    strip(dark, [0, -6], [0, 2.5], [0, -6], [0, 2.5], towards);
    if (!grand) {
      // Bleachers and the low wall behind them.
      const [da, db] = [Math.min(a.deep - 3, 30), Math.min(b.deep - 3, 30)];
      strip(seats, [0, 2.5], [da, 13], [0, 2.5], [db, 13]);
      strip(concrete, [da, 13], [a.deep, 13], [db, 13], [b.deep, 13], up);
      return;
    }
    strip(seats, ...pair(p.lower, q.lower));
    strip(concrete, p.lower[1], [p.middle[1][0], p.lower[1][1]], q.lower[1], [
      q.middle[1][0],
      q.lower[1][1],
    ]);
    strip(glass, p.lower[1], p.middle[0], q.lower[1], q.middle[0], towards);
    for (const [deck, next] of [
      ["middle", "upper"],
      ["upper", null],
    ] as const) {
      const [s, t] = [p[deck], q[deck]];
      strip(white, [s[0][0], s[0][1] - 1.4], s[0], [t[0][0], t[0][1] - 1.4], t[0], towards);
      strip(seats, ...pair(s, t));
      if (next)
        strip(
          glass,
          s[1],
          [s[1][0], p[next][0][1] - 1.4],
          t[1],
          [t[1][0], q[next][0][1] - 1.4],
          towards,
        );
    }
    const top = [p.upper[1], q.upper[1]] as const;
    const back = [
      [a.deep - 2, top[0][1]],
      [b.deep - 2, top[1][1]],
    ] as const;
    strip(concrete, top[0], back[0], top[1], back[1], up);
    const out: V3 = [-towards[0], 0, -towards[2]];
    strip(concrete, back[0], [a.deep - 2, p.wall], back[1], [b.deep - 2, q.wall], out);
    strip(
      concrete,
      [a.deep - 2, p.wall],
      [a.deep, p.wall],
      [b.deep - 2, q.wall],
      [b.deep, q.wall],
      up,
    );
  });
  // The grandstand's two ends.
  rays.forEach((r, i) => {
    const before = plan.ray(((i - 0.5) / n) * Math.PI * 2).grand;
    if (before === plan.ray(((i + 0.5) / n) * Math.PI * 2).grand) return;
    const s = section(park, r);
    const [x, z] = [r.point(0, 0)[0], r.point(0, 0)[2]];
    concrete.plate(
      [
        [0, -6],
        [0, 2.5],
        s.lower[1],
        s.middle[1],
        s.upper[0],
        s.upper[1],
        [r.deep - 2, s.upper[1][1]],
        [r.deep - 2, s.wall],
        [r.deep - 0.1, s.wall],
        [r.deep - 0.1, -6],
      ],
      [],
      [x, 0, z],
      [r.d[0], 0, r.d[1]],
      up,
      0.8,
    );
  });
}
type Deck = readonly (readonly [number, number])[];
const pair = (a: Deck, b: Deck) => [a[0]!, a[1]!, b[0]!, b[1]!] as const;

/** Aisles up the decks, rows across them, and the fence before the field. */
function seatDetail(kit: Kit, park: Park, plan: Layout): void {
  const rays = plan.rays(96);
  rays.forEach((r, i) => {
    const b = rays[(i + 1) % rays.length]!;
    const s = section(park, r);
    const decks: Deck[] = r.grand
      ? [s.lower, s.middle, s.upper]
      : [
          [
            [0, 2.5],
            [Math.min(r.deep - 3, 30), 13],
          ],
        ];
    for (const [[d0, y0], [d1, y1]] of decks as [[number, number], [number, number]][]) {
      if (i % 2 === 0)
        kit.near("concrete").bar(r.point(d0, y0 + 0.15), r.point(d1, y1 + 0.15), 1, 0.1);
      const next = section(park, b);
      if (r.grand && b.grand)
        for (const t of [0.34, 0.67]) {
          const other =
            d0 === s.lower[0][0] ? next.lower : d0 === s.middle[0][0] ? next.middle : next.upper;
          const mix = (deck: Deck, ray: Ray): V3 =>
            ray.point(
              deck[0]![0] + (deck[1]![0] - deck[0]![0]) * t,
              deck[0]![1] + (deck[1]![1] - deck[0]![1]) * t + 0.15,
            );
          kit.near("lineGrey").line(
            [
              mix(
                [
                  [d0, y0],
                  [d1, y1],
                ],
                r,
              ),
              mix(other, b),
            ],
            0.25,
          );
        }
    }
  });
}

/** The outer wall, one bay of arches to each piece. */
function front(kit: Kit, park: Park, plan: Layout, level: "near" | "far"): void {
  const n = level === "near" ? 96 : 24;
  const rays = plan.rays(n);
  rays.forEach((r, i) => {
    const b = rays[(i + 1) % n]!;
    const grand = plan.ray(((i + 0.5) / n) * Math.PI * 2).grand;
    const high = grand ? (section(park, r).wall + section(park, b).wall) / 2 : 14;
    const [p, q] = [r.point(r.deep, 0), b.point(b.deep, 0)];
    const long = Math.hypot(q[0] - p[0], q[2] - p[2]);
    const u: V3 = [(p[0] - q[0]) / long, 0, (p[2] - q[2]) / long];
    const out: V3 = [-u[2], 0, u[0]];
    const at = (along: number, y: number, deep: number): V3 => [
      q[0] + u[0] * along + out[0] * deep,
      y,
      q[2] + u[2] * along + out[2] * deep,
    ];
    const quad = (stuff: StuffName, x0: number, x1: number, y0: number, y1: number, deep: number) =>
      kit[level](stuff).facing(
        [at(x0, y0, deep), at(x1, y0, deep), at(x1, y1, deep), at(x0, y1, deep)],
        out,
      );
    if (level === "far") {
      quad(park.wall, 0, long, -6, high, 0);
      quad("curtainDark", long * 0.2, long * 0.8, 5, high * 0.72, 0.4);
      return;
    }
    const bays = Math.max(1, Math.round(long / 9));
    const w = long / bays;
    for (let j = 0; j < bays; j++) {
      const x = j * w;
      const holes = [arch(x + w / 2, 4, w * 0.56, high * 0.62, high * 0.62 + w * 0.28, 5)];
      if (high > 20)
        for (const at0 of [0.3, 0.7])
          holes.push([
            [x + w * at0 - 0.9, high * 0.79],
            [x + w * at0 + 0.9, high * 0.79],
            [x + w * at0 + 0.9, high * 0.91],
            [x + w * at0 - 0.9, high * 0.91],
          ]);
      kit.near(park.wall).plate(
        [
          [x, -6],
          [x + w, -6],
          [x + w, high],
          [x, high],
        ],
        holes,
        at(0, 0, -0.6),
        u,
        up,
        1.2,
      );
    }
    quad("warmWindow", 0, long, 3.5, high - 1.5, -1.35);
    // Base and cornice.
    kit.near(park.trim).bar(at(0, 1.5, 0.3), at(long, 1.5, 0.3), 0.8, 4, true);
    kit.near(park.trim).bar(at(0, high + 0.3, 0), at(long, high + 0.3, 0), 2, 1, true);
  });
}

/** The roof over the upper deck, with the frieze that hangs from its edge, and the light banks on it. */
/** The front and the back of the roof on one ray, its front `y` over `high`. */
const edge = (ray: Ray, high: number, y: number): V3 => ray.point(ray.deep * 0.74, high + y);
const rim = (ray: Ray, high: number): V3 => ray.point(ray.deep * 0.95, high + 0.8);

function roofEdge(kit: Kit, park: Park, plan: Layout, level: "near" | "far"): void {
  const n = level === "near" ? 96 : 24;
  const rays = plan.rays(n);
  rays.forEach((r, i) => {
    const b = rays[(i + 1) % rays.length]!;
    if (!plan.ray(((i + 0.5) / n) * Math.PI * 2).grand) return;
    const [k, l] = [section(park, r).k, section(park, b).k];
    const [h, j] = [43 * k, 43 * l];
    const roof = kit[level](park.frieze ? "floodMarble" : "steelGreen");
    const inward: V3 = [-r.d[0], 0, -r.d[1]];
    roof.facing([edge(r, h, 0), edge(b, j, 0), rim(b, j), rim(r, h)], up);
    roof.facing([edge(r, h, -1.4), edge(b, j, -1.4), edge(b, j, 0), edge(r, h, 0)], inward);
    if (level === "near")
      roof.facing([edge(r, h, -0.6), edge(b, j, -0.6), rim(b, j), rim(r, h)], [0, -1, 0]);
    if (level === "near") kit.near("steelDark").bar(r.point(r.deep * 0.93, 39 * k), rim(r, h), 0.5);
    const along = (t: number, y: number): V3 => {
      const [p, q] = [edge(r, h, y), edge(b, j, y)];
      return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
    };
    if (park.frieze && level === "near") {
      // Pointed hanging teeth and the little arches between them.
      const long = Math.hypot(...along(1, 0).map((v, c) => v - along(0, 0)[c]!));
      const teeth = Math.max(1, Math.round(long / 2.6));
      for (let t = 0; t < teeth; t++) {
        const [a, m, z] = [t / teeth, (t + 0.5) / teeth, (t + 1) / teeth];
        const face = kit.near("floodMarble");
        face.facing([along(a, -1.4), along(a + 0.22 / teeth, -1.4), along(a, -3.6)], inward);
        face.facing([along(z - 0.22 / teeth, -1.4), along(z, -1.4), along(z, -3.6)], inward);
        face.facing(
          [along(m - 0.2 / teeth, -1.4), along(m + 0.2 / teeth, -1.4), along(m, -2.6)],
          inward,
        );
      }
      kit
        .near("floodMarble")
        .facing([along(0, -3.6), along(1, -3.6), along(1, -4), along(0, -4)], inward);
    }
    // A bank of lamps.
    const far = level === "far";
    if (i % (far ? 2 : 4)) return;
    const [t0, t1] = far ? [0.15, 0.85] : [0, 1];
    kit[level]("steelDark").facing(
      [along(t0, 1.8), along(t1, 1.8), along(t1, 5), along(t0, 5)],
      [-r.d[0], 0, -r.d[1]],
    );
    const [rows, many] = far ? [1, 3] : [3, 9];
    for (let row = 0; row < rows; row++)
      for (let t = 0; t < many; t++) {
        const p = along(t0 + ((t1 - t0) * (t + 0.5)) / many, far ? 3.4 : 2.4 + row);
        kit[level]("lineLamp").lamp(
          [p[0] - r.d[0] * 0.5, p[1], p[2] - r.d[1] * 0.5],
          far ? 1.1 : 0.55,
          rank(t, far ? 3 : 0.9),
        );
      }
  });
}

function field(kit: Kit, park: Park, plan: Layout, level: "near" | "far"): void {
  const { at, fwd, side } = plan;
  const base = park.floor;
  const flat = (stuff: StuffName, points: readonly P2[], y: number) =>
    kit[level](stuff).facing(
      points.map(([s, f]) => at(s, f, y)),
      up,
    );
  // The field's edge as seen from home plate, then stripes of mown grass across it.
  const mine = park.field.map(([x, z]): P2 => {
    const [dx, dz] = [x - park.home[0], z - park.home[1]];
    return [dx * side[0] + dz * side[1], dx * fwd[0] + dz * fwd[1]];
  });
  const across = mine.map((p) => p[0]);
  const [from, to] = [Math.min(...across) + 0.01, Math.max(...across) - 0.01];
  const ends = (s: number): P2 => {
    const high = reach(mine, [s, -500], [0, 1], true) - 500;
    const low = reach(mine, [s, -500], [0, 1], false) - 500;
    return [low, high];
  };
  const stripes = level === "near" ? Math.round((to - from) / 7) : 8;
  for (let i = 0; i < stripes; i++) {
    const [s, t] = [from + ((to - from) * i) / stripes, from + ((to - from) * (i + 1)) / stripes];
    const [a, b] = [ends(s), ends(t)];
    flat(
      i % 2 ? "turf" : "turfDark",
      [
        [s, a[0]],
        [t, b[0]],
        [t, b[1]],
        [s, a[1]],
      ],
      base,
    );
  }
  const rays = plan.rays(level === "near" ? 96 : 24);
  rays.forEach((r, i) => {
    const b = rays[(i + 1) % rays.length]!;
    kit[level]("clay").facing(
      [r.point(-5, 0.66), b.point(-5, 0.66), b.point(0, 0.66), r.point(0, 0.66)].map((p): V3 => [
        p[0],
        base + 0.16,
        p[2],
      ]),
      up,
    );
  });
  // The infield: dirt, the grass within the bases, mound and plate.
  const arc = Array.from({ length: 13 }, (_, i): P2 => {
    const a = 0.32 + (i / 12) * (Math.PI - 0.64);
    return [Math.cos(a) * 29, 18.4 + Math.sin(a) * 29];
  });
  flat("clay", [[0, -4], ...arc], base + 0.3);
  flat(
    "turf",
    [
      [0, 3.5],
      [15.9, 19.4],
      [0, 35.3],
      [-15.9, 19.4],
    ],
    base + 0.45,
  );
  const round = (s: number, f: number, r: number, y: number) =>
    flat("clay", circle(s, f, r, 12), y);
  round(0, 18.4, 3, base + 0.6);
  round(0, 0, 4.5, base + 0.6);
  for (const hand of [-1, 1]) {
    const d: P2 = [hand * Math.SQRT1_2, Math.SQRT1_2];
    const long = reach(mine, [0, 0], d, false) - 0.5;
    const w = 0.35;
    flat(
      "floodMarble",
      [
        [-w * hand, w],
        [d[0] * long - w * hand * 0.7, d[1] * long + w * 0.7],
        [d[0] * long + w * hand * 0.7, d[1] * long - w * 0.7],
        [w * hand, -w],
      ],
      base + 0.75,
    );
  }
  if (level === "far") return;
  for (const [s, f] of [
    [19.4, 19.4],
    [0, 38.8],
    [-19.4, 19.4],
    [0, 0],
  ] as const)
    flat("floodMarble", circle(s, f, 0.9, 4), base + 0.9);
}

/** The big board in center field, on its legs, with the dark wall under it that the batter looks at. */
function board(kit: Kit, plan: Layout): void {
  const { fwd, side, middle } = plan;
  const r = plan.ray(Math.atan2(fwd[1], fwd[0]));
  const [x, , z] = r.point(Math.min(r.deep - 4, 26), 0);
  const put = (s: number, y: number, f = 0): V3 => [
    x + side[0] * s + fwd[0] * f,
    y,
    z + side[1] * s + fwd[1] * f,
  ];
  const home: V3 = [middle[0] - x, 0, middle[1] - z];
  kit.both("steelDark").bar(put(-18, 27, 1), put(18, 27, 1), 1.6, 19, true);
  kit
    .both("videoBoard")
    .facing([put(-17, 18.5), put(17, 18.5), put(17, 35.5), put(-17, 35.5)], home);
  for (const s of [-13, 0, 13]) kit.near("steelDark").bar(put(s, 2, 1), put(s, 18, 1), 1);
  const [e, , g] = r.point(2, 0);
  kit
    .both("steelDark")
    .bar(
      [e - side[0] * 11, 7, g - side[1] * 11],
      [e + side[0] * 11, 7, g + side[1] * 11],
      1.5,
      9,
      true,
    );
}

function ballpark(kit: Kit, park: Park): Layout {
  const plan = layout(park);
  for (const level of ["near", "far"] as const) {
    stands(kit, park, plan, level);
    front(kit, park, plan, level);
    field(kit, park, plan, level);
    roofEdge(kit, park, plan, level);
  }
  seatDetail(kit, park, plan);
  board(kit, plan);
  return plan;
}

const YANKEE: Park = {
  outer: [
    [9, 134],
    [-3, 128],
    [-28, 119],
    [-98, 83],
    [-127, 47],
    [-138, 24],
    [-132, 22],
    [-128, -2],
    [-116, -23],
    [-36, -125],
    [-38, -130],
    [-18, -138],
    [-4, -139],
    [104, -92],
    [96, -73],
    [120, -62],
    [116, -52],
    [123, -31],
    [130, -28],
    [59, 131],
    [30, 136],
  ],
  field: [
    [-29, -32],
    [-56, 4],
    [-57, 20],
    [-50, 28],
    [-9, 47],
    [18, 52],
    [37, 63],
    [48, 56],
    [76, 6],
    [78, -11],
    [72, -35],
    [58, -50],
    [26, -70],
    [10, -71],
    [-8, -49],
  ],
  home: [-40, 11],
  bearing: 77,
  seats: "seatBlue",
  wall: "floodStoneDim",
  trim: "limestone",
  rise: 1,
  frieze: true,
  floor: 4,
};
const CITI: Park = {
  outer: [
    [-106, -49],
    [-104, 34],
    [-72, 96],
    [-32, 118],
    [-10, 119],
    [34, 106],
    [71, 74],
    [93, 32],
    [87, 13],
    [72, -36],
    [62, -45],
    [55, -82],
    [2, -96],
    [-12, -104],
    [-91, -71],
  ],
  field: [
    [-1, 64],
    [29, 39],
    [40, 20],
    [70, 2],
    [60, -33],
    [48, -38],
    [21, -66],
    [4, -70],
    [-57, -49],
    [-70, -33],
    [-52, -3],
    [-51, 20],
    [-34, 58],
    [-21, 65],
  ],
  home: [-14, 50],
  bearing: 13,
  seats: "seatGreen",
  wall: "brickPlain",
  trim: "limestone",
  rise: 0.9,
  frieze: false,
  floor: 0.5,
};

export const yankeeStadium: Model = {
  id: "yankee-stadium",
  marks: [34],
  at: [3674, 10.6, -11061],
  far: 1500,
  build(kit) {
    ballpark(kit, YANKEE);
  },
};

/** Citi Field's entrance hall: a round front of brick with tall arches, at home plate. */
function rotunda(kit: Kit): void {
  const [cx, cz, r, n, high] = [-22, 108, 19, 12, 33];
  for (let i = 0; i < n; i++) {
    const [a, b] = [(i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2];
    const m = (a + b) / 2;
    const out: V3 = [Math.cos(m), 0, Math.sin(m)];
    if (out[2] < -0.3) continue;
    const half = r * Math.sin(Math.PI / n);
    const flat = r * Math.cos(Math.PI / n);
    const at: V3 = [cx + out[0] * flat, 0, cz + out[2] * flat];
    const u: V3 = [out[2], 0, -out[0]];
    const drawing: P2[] = [
      [-half, -3],
      [half, -3],
      [half, high],
      [-half, high],
    ];
    kit.near("brickPlain").plate(drawing, [arch(0, 2, half * 1.35, 20, 26, 6)], at, u, up, 1.2);
    kit.far("brickPlain").plate(drawing, [], at, u, up, 1.2);
    const inside = (s: number, y: number, d: number): V3 => [
      at[0] + u[0] * s + out[0] * d,
      y,
      at[2] + u[2] * s + out[2] * d,
    ];
    for (const [level, d] of [
      ["near", -0.8],
      ["far", 0.9],
    ] as const)
      kit[level]("warmWindow").facing(
        [
          inside(-half * 0.75, 2, d),
          inside(half * 0.75, 2, d),
          inside(half * 0.75, 25, d),
          inside(-half * 0.75, 25, d),
        ],
        out,
      );
    for (const [y, deep, tall] of [
      [1, 2, 4],
      [28, 1.8, 0.8],
      [high + 0.4, 2.4, 1.2],
    ] as const)
      if (y > 5)
        kit
          .both("limestone")
          .bar(inside(half + 0.3, y, 0), inside(-half - 0.3, y, 0), deep, tall, true);
  }
  kit.both("limestone").walls(circle(cx, cz, r - 0.8, n), { from: high - 1.5, to: high });
}

export const citiField: Model = {
  id: "citi-field",
  marks: [35],
  at: [10475, 4.1, -3005],
  far: 1500,
  build(kit) {
    ballpark(kit, CITI);
    rotunda(kit);
  },
};
