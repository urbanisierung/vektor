/** Houses: stone or timber-framed, under thatch, slate or boards. Sizes as in crates/longshadow/src/places/kit.rs. */
import type { V3 } from "@vektor/shell";
import type { Piece, Site } from "./index";
import { bar, box, type Job, jitter, jobFor } from "./props-wood";
import type { Stock, Uv } from "./stock";

/** Mirrors kit.rs. */
const PITCH = 0.84;
const EAVES = 0.45;
const VERGE = 0.3;
const ROOF = 0.28;
const WALL = 0.45;
const DOOR = { wide: 1.3, high: 2.15 } as const;

export interface HouseStyle {
  roof: "thatch" | "slate" | "boards";
  walls: "rubble" | "plaster" | "frame" | "planks";
  open: boolean;
  chimneys: readonly number[];
  upper: boolean;
  blind: boolean;
  /** 0 left to 1 right, seen from outside. */
  door: number;
}
export function houseStyle(bits: number): HouseStyle {
  return {
    roof: (["thatch", "slate", "boards", "boards"] as const)[bits & 3]!,
    walls: (["rubble", "plaster", "frame", "planks"] as const)[(bits >> 2) & 3]!,
    open: (bits & 16) !== 0,
    chimneys: [bits & 32 ? -1 : 0, bits & 64 ? 1 : 0].filter((side) => side !== 0),
    upper: (bits & 128) !== 0,
    blind: (bits & 512) !== 0,
    door: ((bits >> 10) & 15) / 15,
  };
}
/** Middle of the door along the front, `door_x` in kit.rs. */
export function doorX(width: number, door: number): number {
  const most = width / 2 - WALL - DOOR.wide / 2 - 0.2;
  return most - 2 * most * door;
}

/** In a wall: along it, from its left as seen from outside, and up. */
interface Opening {
  from: number;
  to: number;
  low: number;
  high: number;
  door?: boolean;
}
/** From the plane of a wall to the house: `s` along it to the right as seen from outside, y up, `out` outwards. */
type Plane = (s: number, y: number, out: number) => V3;

/** The outside of a wall with holes in it. `top` is straight between the `knees`. */
function pierced(
  stock: Stock,
  size: number,
  plane: Plane,
  [left, right]: Uv,
  low: number,
  top: (s: number) => number,
  knees: readonly number[],
  holes: readonly Opening[],
  shift: Uv,
  out = 0,
): void {
  const cuts = [left, right, ...knees, ...holes.flatMap(({ from, to }) => [from, to])]
    .filter((s) => s >= left && s <= right)
    .toSorted((a, b) => a - b);
  const uv = (s: number, y: number): Uv => [(s + shift[0]) / size, (y + shift[1]) / size];
  // Seen from inside the corners go the other way round.
  const inner = out < 0;
  for (let i = 1; i < cuts.length; i++) {
    const [a, b] = [cuts[i - 1]!, cuts[i]!];
    if (b - a < 1e-4) continue;
    const above = holes
      .filter(({ from, to }) => from < b - 1e-4 && to > a + 1e-4)
      .toSorted((p, q) => p.low - q.low);
    let y = low;
    for (const hole of [...above, null]) {
      const [ya, yb] = hole ? [hole.low, hole.low] : [top(a), top(b)];
      if (Math.max(ya, yb) - y > 1e-3) {
        const corners: [number, number][] = [
          [a, y],
          [b, y],
          [b, Math.max(yb, y)],
          [a, Math.max(ya, y)],
        ];
        if (inner) corners.reverse();
        stock.face(
          corners.map(([s, h]) => plane(s, h, out)),
          corners.map(([s, h]) => uv(s, h)),
        );
      }
      if (hole) y = hole.high;
    }
  }
}

/** The four sides of a hole through the wall. */
function reveal(stock: Stock, size: number, plane: Plane, o: Opening, deep: number): void {
  const side = (a: Uv, b: Uv): void => {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) / size;
    stock.face(
      [plane(...a, 0), plane(...a, -deep), plane(...b, -deep), plane(...b, 0)],
      [
        [0, 0],
        [deep / size, 0],
        [deep / size, long],
        [0, long],
      ],
    );
  };
  side([o.from, o.high], [o.from, o.low]);
  side([o.to, o.low], [o.to, o.high]);
  side([o.from, o.low], [o.to, o.low]);
  side([o.to, o.high], [o.from, o.high]);
}

/** Frame, bars, panes, a drawn curtain and shutters, 14 cm deep in its hole. */
function windowIn(job: Job, plane: Plane, o: Opening, stone: boolean, shut: boolean): void {
  const timber = job.of("timber");
  const [w, h] = [o.to - o.from, o.high - o.low];
  const [mid, set] = [(o.from + o.to) / 2, -0.14];
  const post = (s: number, y0: number, y1: number, wide: number, out = set): void =>
    bar(timber, plane(s, y0, out), plane(s, y1, out), wide, 0.06, 0.006);
  const rail = (y: number, wide: number, out = set): void =>
    bar(timber, plane(o.from, y, out), plane(o.to, y, out), 0.06, wide, 0.006);
  post(o.from + 0.035, o.low, o.high, 0.07);
  post(o.to - 0.035, o.low, o.high, 0.07);
  rail(o.low + 0.035, 0.07);
  rail(o.high - 0.035, 0.07);
  post(mid, o.low, o.high, 0.05);
  rail(o.low + h * 0.62, 0.035);
  rail(o.low + h * 0.31, 0.025);
  const glass = job.of("glass");
  const pane = [plane(o.from, o.low, set), plane(o.to, o.low, set)];
  glass.stock.face(
    [...pane, plane(o.to, o.high, set), plane(o.from, o.high, set)],
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
  );
  // The curtain hangs in folds, a hand behind the panes.
  const cloth = job.of(job.luck() < 0.6 ? "curtain" : "cloth");
  const [folds, phase] = [Math.round(w * 7), job.luck() * 6];
  const rows = [0, 0.5, 1].map((t) =>
    Array.from({ length: folds * 4 + 1 }, (_, i) =>
      plane(
        o.from + (w * i) / (folds * 4),
        o.low + h * t,
        set - 0.09 + 0.022 * Math.sin((i * Math.PI) / 2 + phase) + 0.012 * Math.sin(i * 0.9 + t),
      ),
    ),
  );
  cloth.stock.grid(rows, (r, i) => [(i * w) / (folds * 4) / 0.4, (r * h) / 0.8]);
  // Sill and lintel stand out a little.
  const slab = stone ? job.of("stone") : timber;
  bar(
    slab,
    plane(o.from - 0.1, o.low - 0.05, -0.02),
    plane(o.to + 0.1, o.low - 0.05, -0.02),
    0.2,
    0.1,
    0.015,
  );
  bar(
    timber,
    plane(o.from - 0.18, o.high + 0.09, -0.06),
    plane(o.to + 0.18, o.high + 0.09, -0.06),
    0.17,
    0.18,
    0.015,
  );
  const planks = job.of("planks");
  const iron = job.of("iron");
  for (const side of [-1, 1]) {
    // Shut in front of the window, or folded back against the wall.
    const hinge = side < 0 ? o.from : o.to;
    const middle = shut ? mid + (side * w) / 4 : hinge + side * (w / 4 + 0.02);
    const out = 0.035 + 0.01 * job.luck();
    bar(
      planks,
      plane(middle, o.low + 0.02, out),
      plane(middle, o.high - 0.02, out),
      w / 2 - 0.01,
      0.035,
      0.005,
      [...plane(0, 0, 1)].map((v, i) => v - plane(0, 0, 0)[i]!) as unknown as V3,
    );
    for (const t of [0.18, 0.82]) {
      const y = o.low + h * t;
      const reach = (s: number): V3 => plane(s, y, out + 0.024);
      bar(iron, reach(middle - w * 0.2), reach(middle + w * 0.2), 0.012, 0.035, 0.002);
    }
  }
}

/** Frame, planks upright, iron straps, a ring. Open, the leaf stands inwards. */
function doorIn(job: Job, plane: Plane, o: Opening, open: boolean): void {
  const timber = job.of("timber");
  const set = -0.16;
  for (const s of [o.from + 0.06, o.to - 0.06])
    bar(timber, plane(s, o.low, set), plane(s, o.high, set), 0.12, 0.14, 0.012);
  bar(
    timber,
    plane(o.from, o.high - 0.06, set),
    plane(o.to, o.high - 0.06, set),
    0.14,
    0.12,
    0.012,
  );
  bar(
    timber,
    plane(o.from - 0.25, o.high + 0.12, -0.08),
    plane(o.to + 0.25, o.high + 0.12, -0.08),
    0.24,
    0.24,
    0.02,
  );
  const angle = open ? 1.75 : 0;
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const leaf = (a: number, y: number, out: number): V3 =>
    plane(o.from + 0.12 + a * c + out * s, y, set - a * s + out * c);
  const wide = o.to - o.from - 0.24;
  const planks = job.of("planks");
  const boards = 5;
  for (let i = 0; i < boards; i++) {
    const a = ((i + 0.5) / boards) * wide;
    const flat = leaf(0, 0, 1).map((v, k) => v - leaf(0, 0, 0)[k]!) as unknown as V3;
    bar(
      planks,
      leaf(a, o.low + 0.02, 0),
      leaf(a, o.high - 0.13 - 0.004 * i, 0),
      0.05,
      wide / boards - 0.006,
      0.006,
      flat,
    );
  }
  const iron = job.of("iron");
  for (const y of [o.low + 0.35, o.low + 1.6])
    for (const out of [0.03, -0.03])
      bar(iron, leaf(0.01, y, out), leaf(wide * 0.8, y, out), 0.012, 0.055, 0.003);
  const ring = Array.from({ length: 11 }, (_, i): V3 => {
    const a = (i / 10) * Math.PI * 2;
    return leaf(wide - 0.12 + 0.05 * Math.sin(a), o.low + 1.02 - 0.05 * Math.cos(a), 0.045);
  });
  for (let i = 1; i < ring.length; i++) bar(iron, ring[i - 1]!, ring[i]!, 0.014, 0.014, 0.003);
}

/** Big stones where two walls meet, long and short in turn. */
function quoins(job: Job, w: number, d: number, high: number): void {
  const stone = job.of("stone");
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ] as const) {
    let y = -0.3;
    for (let i = 0; y < high - 0.12; i++) {
      const tall = Math.min(0.24 + 0.12 * job.luck(), high - y);
      const [long, short] = [0.44 + 0.16 * job.luck(), 0.24 + 0.06 * job.luck()];
      const [a, b] = i % 2 ? [long, short] : [short, long];
      const proud = 0.018 + 0.016 * job.luck();
      box(
        stone,
        [sx * (w / 2 - a / 2 + proud), y + tall / 2, sz * (d / 2 - b / 2 + proud)],
        [a, tall - 0.018, b],
        0.028,
      );
      y += tall;
    }
  }
}

/** Posts, rails and braces, 4 cm proud of the plaster. */
function frame(
  job: Job,
  plane: Plane,
  [left, right]: Uv,
  low: number,
  high: number,
  holes: readonly Opening[],
): void {
  const timber = job.of("timber");
  const out = 0.0;
  const line = (a: Uv, b: Uv, wide = 0.19): void =>
    bar(timber, plane(...a, out), plane(...b, out), 0.09, wide, 0.014, upOf(plane, a, b));
  line([left, low + 0.09], [right, low + 0.09], 0.2);
  line([left, high - 0.1], [right, high - 0.1], 0.2);
  const posts = [left + 0.1, right - 0.1];
  for (const { from, to } of holes) posts.push(from - 0.1, to + 0.1);
  posts.sort((a, b) => a - b);
  // No bay wider than a man can reach.
  for (let i = 1; i < posts.length; i++) {
    const [a, b] = [posts[i - 1]!, posts[i]!];
    const inside = holes.some(({ from, to }) => from < (a + b) / 2 && to > (a + b) / 2);
    if (b - a > 1.5 && !inside) posts.splice(i, 0, (a + b) / 2);
  }
  for (const s of posts) line([s, low + 0.15], [s, high - 0.15], 0.17);
  const middle = (low + high) / 2;
  for (let i = 1; i < posts.length; i++) {
    const [a, b] = [posts[i - 1]! + 0.08, posts[i]! - 0.08];
    if (b - a < 0.35 || holes.some(({ from, to }) => from < b && to > a)) continue;
    line([a, middle], [b, middle], 0.14);
    // Braces at the ends.
    if (i === 1) line([a, high - 0.2], [b, middle + 0.05], 0.14);
    if (i === posts.length - 1) line([a, middle + 0.05], [b, high - 0.2], 0.14);
  }
}
/** In the plane of the wall, across the timber. */
function upOf(plane: Plane, a: Uv, b: Uv): V3 {
  const [o, p] = [plane(0, 0, 0), plane(-(b[1] - a[1]), b[0] - a[0], 0)];
  return [p[0] - o[0], p[1] - o[1], p[2] - o[2]];
}

/** One slope of a roof: `t` 0 at the eaves to 1 at the ridge, `x` along, `up` away from its lower face. */
type Slope = (x: number, t: number, up: number) => V3;

/** Reed a foot thick, combed, rounded at the edges and sagging between the rafters. */
function thatchSlope(job: Job, slope: Slope, w: number, long: number, mossy: boolean): void {
  const reed = job.of(mossy ? "thatchMoss" : "thatch");
  const phase = job.luck() * 9;
  const across = Math.max(8, Math.round(w * 1.6));
  const x = (i: number): number => -w / 2 + (w * i) / across;
  const wave = (i: number, t: number): number =>
    0.028 * Math.sin(x(i) * 1.9 + phase) +
    0.02 * Math.sin(x(i) * 4.3 + t * 5 + phase * 2) +
    0.02 * Math.sin(t * 9 + x(i) + phase);
  // From the underside round the cut edge at the eaves up to the ridge.
  const section: [number, number][] = [
    [0.06, 0.0],
    [0.0, 0.01],
    [-0.012, 0.09],
    [-0.006, 0.2],
    [0.02, 0.29],
    ...[0.09, 0.2, 0.32, 0.45, 0.58, 0.72, 0.86, 1].map((t): [number, number] => [t, 0.31]),
  ];
  const lengths: number[] = [];
  section.reduce<readonly [number, number, number]>(
    ([t0, u0, sum], [t, u]) => {
      const next = sum + Math.hypot((t - t0) * long, u - u0);
      lengths.push(next);
      return [t, u, next];
    },
    [section[0]![0], section[0]![1], 0],
  );
  const rows = section.map(([t, up], r) =>
    Array.from({ length: across + 1 }, (_, i) => {
      // The ends are rounded too.
      const end = i === 0 || i === across ? 0.09 : 0;
      const ragged = r > 0 && r < 5 ? 0.02 * Math.sin(i * 2.7 + phase) : 0;
      return slope(x(i), t + ragged / long, r > 1 ? Math.max(0.03, up - end + wave(i, t)) : up);
    }),
  );
  reed.stock.grid(
    rows.map((row) => row.toReversed()),
    (r, i) => [(w * i) / across / reed.size + phase, lengths[r]! / reed.size],
  );
  for (const end of [0, across]) {
    // The cut end at the gable.
    const edge = rows.slice(1).map((row) => row[end]!);
    const base = slope(x(end), 1, 0);
    for (let i = 1; i < edge.length; i++) {
      const t = (n: number): number => n / edge.length;
      const under = (n: number): V3 => slope(x(end), Math.max(0, section[n + 1]![0]), 0);
      const quad = [under(i - 1), edge[i - 1]!, edge[i]!, i === edge.length - 1 ? base : under(i)];
      const uvs: Uv[] = [
        [t(i - 1), 0],
        [t(i - 1), 0.17],
        [t(i), 0.17],
        [t(i), 0],
      ];
      if (end === 0) reed.stock.face(quad.toReversed(), uvs.toReversed());
      else reed.stock.face(quad, uvs);
    }
  }
}

/** Slates course by course, each with its edge; boards the same way with fewer. */
function courses(job: Job, slope: Slope, w: number, long: number, name: "slate" | "planks"): void {
  const tool = job.of(name);
  const step = 0.2;
  const n = Math.round(long / step);
  const shift = job.luck();
  const point = (x: number, t: number, up: number): V3 => {
    // The ridge has settled a little.
    const sag = 0.05 * (1 - (2 * x) / w) * (1 + (2 * x) / w) * t;
    return slope(x, t, up - sag);
  };
  const cells = Math.max(3, Math.round(w / 1.2));
  for (let r = 0; r < n; r++) {
    const [t0, t1] = [r / n - (r === 0 ? 0.03 / long : 0), (r + 1) / n + 0.02 / long];
    for (let i = 0; i < cells; i++) {
      const [a, b] = [-w / 2 + (w * i) / cells, -w / 2 + (w * (i + 1)) / cells];
      const lift = 0.006 * jitter(job.luck);
      const uv = (x: number, v: number): Uv => [x / tool.size + shift, v];
      const [v0, v1] = [(r * step) / tool.size, ((r + 1) * step) / tool.size];
      // Seen from outside x runs to the left.
      const face = [point(b, t0, 0.27 + lift), point(a, t0, 0.27 + lift)];
      tool.stock.face(
        [...face, point(a, t1, 0.245), point(b, t1, 0.245)],
        [uv(b, v0), uv(a, v0), uv(a, v1), uv(b, v1)],
      );
      tool.stock.face(
        [
          point(b, t0, r === 0 ? 0.2 : 0.22),
          point(a, t0, r === 0 ? 0.2 : 0.22),
          ...face.toReversed(),
        ],
        [uv(b, v0), uv(a, v0), uv(a, v0 + 0.012), uv(b, v0 + 0.012)],
      );
    }
  }
}

function roof(job: Job, piece: Piece, style: HouseStyle): void {
  const [w, h, d] = piece.size;
  const half = d / 2 + EAVES;
  const cos = 1 / Math.hypot(1, PITCH);
  const sin = PITCH * cos;
  const long = half / cos;
  const wide = w + 2 * VERGE;
  const timber = job.of("timber");
  const planks = job.of("planks");
  // Where the low sun of the held hour never comes, moss grows: that is the side that looks to the east.
  const facing = (side: number): number => -side * Math.sin(piece.yaw - 1.31);
  for (const side of [-1, 1]) {
    const slope: Slope = (x, t, up) => [
      -side * x,
      h + (d / 2 - half) * PITCH + t * half * PITCH + up * cos,
      side * (half * (1 - t) + up * sin),
    ];
    if (style.roof === "thatch") thatchSlope(job, slope, wide, long, facing(side) < 0.1);
    else courses(job, slope, wide, long, style.roof === "slate" ? "slate" : "planks");
    // Boards under it, their ends carried by rafters that show at the eaves.
    const under = style.roof === "thatch" ? 0.005 : 0.2;
    planks.stock.face(
      [
        slope(-wide / 2, 0, under),
        slope(wide / 2, 0, under),
        slope(wide / 2, 1, under),
        slope(-wide / 2, 1, under),
      ],
      [
        [0, 0],
        [wide / planks.size, 0],
        [wide / planks.size, long / planks.size],
        [0, long / planks.size],
      ],
    );
    const rafters = Math.round(w / 0.75);
    for (let i = 0; i <= rafters; i++) {
      const x = -w / 2 + 0.08 + ((w - 0.16) * i) / rafters;
      const inner = style.open && i > 0 && i < rafters;
      const to = inner ? 0.99 : (EAVES + 0.12) / half;
      const deep = style.roof === "thatch" ? -0.055 : 0.13;
      bar(timber, slope(x, 0.02, deep), slope(x, to, deep), 0.09, 0.12, 0.01);
    }
    if (style.roof !== "thatch")
      for (const x of [-wide / 2 + 0.02, wide / 2 - 0.02])
        bar(planks, slope(x, -0.005, 0.15), slope(x, 1, 0.15), 0.04, 0.24, 0.006);
  }
  const top = h + (d / 2) * PITCH;
  if (style.roof === "thatch") {
    // A second layer over the ridge, pinned with hazel rods.
    const reed = job.of("thatch");
    const phase = job.luck() * 6;
    const n = Math.round(wide * 2.5);
    const rows = [-1, -0.75, -0.4, -0.12, 0.12, 0.4, 0.75, 1].map((k) =>
      Array.from({ length: n + 1 }, (_, i): V3 => {
        const x = -wide / 2 - 0.02 + ((wide + 0.04) * i) / n;
        const scallop = Math.abs(k) === 1 ? 0.07 * Math.abs(Math.sin((x + phase) * 2.2)) : 0;
        const z = k * 0.62 + Math.sign(k) * scallop;
        const y =
          top + ROOF / cos + 0.1 - Math.hypot(z * PITCH, 0.09) + (Math.abs(k) === 1 ? -0.06 : 0);
        return [x, y + 0.02 * Math.sin(x * 3 + phase), z];
      }),
    );
    reed.stock.grid(rows.toReversed(), (r, i) => [
      (i * wide) / n / reed.size,
      (r * 0.2) / reed.size,
    ]);
    for (const side of [-1, 1])
      for (const z of [0.3, 0.52]) {
        const y = top + ROOF / cos + 0.115 - Math.hypot(z * PITCH, 0.09);
        bar(timber, [-wide / 2, y, side * z], [wide / 2, y, side * z], 0.022, 0.022, 0.005);
      }
  } else {
    const stone = style.roof === "slate" ? job.of("stone") : timber;
    const n = Math.round(wide / 0.55);
    for (let i = 0; i < n; i++) {
      const [a, b] = [-wide / 2 + (wide * i) / n, -wide / 2 + (wide * (i + 1)) / n - 0.008];
      const sag = 0.05 * (1 - (a + b) / wide) * (1 + (a + b) / wide);
      const y = top + 0.27 / cos + 0.01 - sag + 0.008 * jitter(job.luck);
      bar(stone, [a, y, 0], [b, y, 0], 0.26, 0.09, 0.03);
    }
  }
}

const onRubble = (s: number, y: number): Uv => [s / 2.4, y / 2.4];
function chimney(job: Job, x: number, low: number, top: number): void {
  const rubble = job.of("rubble");
  const [w, d, high] = [0.8, 0.9, top - 0.14];
  const corners: Uv[] = [
    [-w / 2, -d / 2],
    [-w / 2, d / 2],
    [w / 2, d / 2],
    [w / 2, -d / 2],
  ];
  let along = 0.4;
  corners.forEach(([ax, az], i) => {
    const [bx, bz] = corners[(i + 1) % 4]!;
    const long = Math.hypot(bx - ax, bz - az);
    rubble.stock.face(
      [
        [x + ax, low, az],
        [x + bx, low, bz],
        [x + bx, high, bz],
        [x + ax, high, az],
      ],
      [
        onRubble(along, low),
        onRubble(along + long, low),
        onRubble(along + long, high),
        onRubble(along, high),
      ],
    );
    along += long;
  });
  const stone = job.of("stone");
  box(stone, [x, high + 0.03, 0], [w + 0.18, 0.1, d + 0.18], 0.02);
  box(stone, [x, high - 0.5, 0], [w + 0.08, 0.07, d + 0.08], 0.02);
  for (const z of [-0.2, 0.2])
    stone.stock.lathe(
      [x, high + 0.06, z],
      [
        [0, 0.14],
        [0.3, 0.115],
        [0.33, 0.14],
        [0.38, 0.14],
        [0.38, 0.1],
        [0.1, 0.09],
      ],
      10,
      0.5,
    );
}

/** The room behind an open door: plastered walls, flagstones, a hearth under the chimney. */
function room(job: Job, piece: Piece, style: HouseStyle, sides: readonly Side[]): void {
  const [w, h, d] = piece.size;
  const [iw, id] = [w / 2 - WALL, d / 2 - WALL];
  const floor = job.of("floor");
  floor.stock.sheet(
    [
      [-iw, 0.012, -d / 2],
      [-iw, 0.012, id],
      [iw, 0.012, id],
      [iw, 0.012, -d / 2],
    ],
    [1, 0, 0],
    [0, 0, 1],
    floor.size,
  );
  const plaster = job.of("plaster");
  for (const { plane, half, top, knees, holes } of sides)
    pierced(
      plaster.stock,
      plaster.size,
      plane,
      [-(half - WALL), half - WALL],
      0,
      (s) => top(s) - 0.02,
      knees,
      holes.filter(({ door }) => door),
      [half * 3, 1.3],
      -WALL,
    );
  // Tie beams with a post on each.
  const timber = job.of("timber");
  const beams = Math.max(1, Math.round(w / 2.6) - 1);
  for (let i = 1; i <= beams; i++) {
    const x = -iw + (2 * iw * i) / (beams + 1);
    bar(timber, [x, h + 0.02, -id - 0.2], [x, h + 0.02, id + 0.2], 0.2, 0.22, 0.02);
    bar(timber, [x, h + 0.1, 0], [x, h + (d / 2) * PITCH - 0.1, 0], 0.16, 0.16, 0.015);
  }
  for (const side of style.chimneys) {
    // Jambs, a beam over them, and a hood of plaster up to the roof.
    const stone = job.of("stone");
    const x = side * (iw - 0.3);
    for (const z of [-0.85, 0.85]) box(stone, [x, 0.6, z], [0.6, 1.2, 0.3], 0.03);
    bar(timber, [x - side * 0.16, 1.32, -1.1], [x - side * 0.16, 1.32, 1.1], 0.28, 0.24, 0.02);
    box(stone, [x - side * 0.1, 0.06, 0], [0.85, 0.12, 1.5], 0.02);
    const [near, back] = [side * (iw - 0.6), side * iw];
    const y1 = h + (d / 2) * PITCH * 0.7;
    const hood: V3[] = [
      [near, 1.44, -1],
      [near, 1.44, 1],
      [back - side * 0.15, y1, 0.42],
      [back - side * 0.15, y1, -0.42],
    ];
    const put = (points: V3[], u: V3): void => {
      const turned = side > 0 ? points : points.toReversed();
      plaster.stock.sheet(turned, u, [0, 1, 0], plaster.size);
    };
    put(hood, [0, 0, 1]);
    put([[back, 1.44, -1], hood[0]!, hood[3]!, [back, y1, -0.42]], [1, 0, 0]);
    put([hood[1]!, [back, 1.44, 1], [back, y1, 0.42], hood[2]!], [1, 0, 0]);
    // Soot.
    const iron = job.of("iron");
    const black: V3[] = [
      [side * (iw - 0.02), 0.1, -0.7],
      [side * (iw - 0.02), 0.1, 0.7],
      [side * (iw - 0.02), 1.3, 0.7],
      [side * (iw - 0.02), 1.3, -0.7],
    ];
    iron.stock.sheet(side > 0 ? black : black.toReversed(), [0, 0, 1], [0, 1, 0], iron.size);
  }
}

interface Side {
  plane: Plane;
  half: number;
  top: (s: number) => number;
  knees: readonly number[];
  holes: Opening[];
}

function sidesOf(job: Job, { size: [w, h, d] }: Piece, style: HouseStyle): Side[] {
  const gable = (s: number): number => h + (d / 2 - Math.abs(s)) * PITCH;
  const flat = (): number => h;
  // To the right as seen from outside: -x in front, and so on round the house.
  const front: Side = {
    plane: (s, y, o) => [-s, y, -d / 2 - o],
    half: w / 2,
    top: flat,
    knees: [],
    holes: [],
  };
  const back: Side = { ...front, plane: (s, y, o) => [s, y, d / 2 + o], holes: [] };
  const left: Side = {
    plane: (s, y, o) => [-w / 2 - o, y, s],
    half: d / 2,
    top: gable,
    knees: [0],
    holes: [],
  };
  const right: Side = { ...left, plane: (s, y, o) => [w / 2 + o, y, -s], holes: [] };
  const door = -doorX(w, style.door);
  front.holes.push({
    from: door - DOOR.wide / 2,
    to: door + DOOR.wide / 2,
    low: 0,
    high: DOOR.high,
    door: true,
  });
  if (!style.blind) {
    const floors = style.upper ? [0.95, h / 2 + 0.75] : [Math.min(0.95, h - 1.35)];
    for (const [floor, low] of floors.entries())
      for (const side of [front, back]) {
        const n = Math.max(1, Math.floor((2 * side.half - 1.2) / 2.3));
        for (let i = 0; i < n; i++) {
          const wide = 0.86 + 0.1 * job.luck();
          const s = -side.half + ((i + 0.5) * 2 * side.half) / n + 0.15 * jitter(job.luck);
          const o = {
            from: s - wide / 2,
            to: s + wide / 2,
            low,
            high: Math.min(low + 1.12, h - 0.3),
          };
          const clash =
            floor === 0 && side.holes.some((p) => p.from < o.to + 0.55 && p.to > o.from - 0.55);
          if (!clash && o.high - o.low > 0.5) side.holes.push(o);
        }
      }
    for (const [side, sign] of [
      [left, -1],
      [right, 1],
    ] as const) {
      if (style.chimneys.includes(sign)) continue;
      side.holes.push({
        from: -0.36,
        to: 0.36,
        low: h + 0.1,
        high: Math.min(h + 0.95, gable(0.36) - 0.3),
      });
      if (d > 4.5)
        side.holes.push({
          from: d * 0.14,
          to: d * 0.14 + 0.85,
          low: 0.95,
          high: Math.min(2.05, h - 0.3),
        });
    }
  }
  return [front, back, left, right];
}

export function drawHouse(site: Site, piece: Piece): void {
  const job = jobFor(site, piece);
  const style = houseStyle(piece.style);
  const [w, h, d] = piece.size;
  const sides = sidesOf(job, piece, style);
  // A framed house stands on a foot of rubble.
  const foot = style.walls === "frame" ? (style.upper ? h / 2 : 0.55) : h;
  const stony = style.walls === "rubble" || style.walls === "plaster";
  for (const [n, { plane, half, top, knees, holes }] of sides.entries()) {
    const shift: Uv = [n * 5.3 + job.luck() * 9, job.luck() * 2];
    const ends: Uv = [-half, half];
    const name = style.walls === "frame" ? "rubble" : style.walls;
    const skin = job.of(name);
    pierced(
      skin.stock,
      skin.size,
      plane,
      ends,
      -0.9,
      style.walls === "frame" ? () => foot : top,
      style.walls === "frame" ? [] : knees,
      holes.filter((o) => o.low < foot).map((o) => ({ ...o, high: Math.min(o.high, foot) })),
      shift,
    );
    if (style.walls === "frame") {
      const infill = job.of("plaster");
      const upper = holes
        .filter((o) => o.high > foot)
        .map((o) => ({ ...o, low: Math.max(o.low, foot) }));
      pierced(infill.stock, infill.size, plane, ends, foot, top, knees, upper, shift);
      frame(job, plane, ends, foot, h, upper);
      if (knees.length > 0) {
        // The gable triangle: a king post and two struts.
        const timber = job.of("timber");
        const peak = top(0) - 0.12;
        for (const [a, b] of [
          [
            [0, h - 0.05],
            [0, peak],
          ],
          [
            [-half * 0.5, h - 0.05],
            [0, h + (peak - h) * 0.62],
          ],
          [
            [half * 0.5, h - 0.05],
            [0, h + (peak - h) * 0.62],
          ],
        ] as [Uv, Uv][])
          if (style.chimneys.length === 0 || a[0] !== 0)
            bar(timber, plane(...a, 0), plane(...b, 0), 0.09, 0.15, 0.014, upOf(plane, a, b));
      }
    }
    for (const o of holes) {
      reveal(skin.stock, skin.size, plane, o, o.door && style.open ? WALL : 0.26);
      if (o.door) doorIn(job, plane, o, style.open);
      else windowIn(job, plane, o, stony, job.luck() < 0.3);
    }
  }
  if (stony) quoins(job, w, d, h);
  const x = doorX(w, style.door);
  box(job.of("stone"), [x, -0.02, -d / 2 - 0.3], [DOOR.wide + 0.3, 0.2, 0.62], 0.03);
  roof(job, piece, style);
  const top = h + (d / 2) * PITCH;
  for (const side of style.chimneys)
    chimney(job, side * (w / 2 - 0.45), style.open ? top - 0.6 : h, top + 0.9);
  if (style.open) room(job, piece, style, sides);
  farHouse(job, piece, style, sides);
}

/** From a hundred metres: walls and two slabs. */
function farHouse(job: Job, piece: Piece, style: HouseStyle, sides: readonly Side[]): void {
  const [w, h, d] = piece.size;
  const skin = job.of(style.walls === "frame" ? "plaster" : style.walls, "far");
  for (const { plane, half, top, knees } of sides)
    pierced(skin.stock, skin.size, plane, [-half, half], -0.9, top, knees, [], [half * 7, 0]);
  const [half, wide] = [d / 2 + EAVES, w / 2 + VERGE];
  const cover = job.of(style.roof === "boards" ? "planks" : style.roof, "far");
  const [low, peak] = [h - EAVES * PITCH, h + (d / 2) * PITCH];
  const up = ROOF * Math.hypot(1, PITCH);
  for (const side of [-1, 1]) {
    const at = (x: number, z: number, y: number): V3 => [-side * x, y, side * z];
    cover.stock.sheet(
      [
        at(wide, half, low + up),
        at(-wide, half, low + up),
        at(-wide, 0, peak + up),
        at(wide, 0, peak + up),
      ].toReversed(),
      [1, 0, 0],
      [0, 0.64, -side * 0.77],
      cover.size,
    );
    cover.stock.sheet(
      [
        at(wide, half, low),
        at(-wide, half, low),
        at(-wide, half, low + up),
        at(wide, half, low + up),
      ].toReversed(),
      [1, 0, 0],
      [0, 1, 0],
      cover.size,
    );
  }
  for (const side of [-1, 1]) {
    const x = side * wide;
    const ends: V3[] = [
      [x, low, -half],
      [x, low + up, -half],
      [x, peak + up, 0],
      [x, peak, 0],
      [x, peak + up, 0],
      [x, low + up, half],
      [x, low, half],
      [x, peak, 0],
    ];
    for (const quad of [ends.slice(0, 4), ends.slice(4)]) {
      cover.stock.sheet(side > 0 ? quad : quad.toReversed(), [0, 0, 1], [0, 1, 0], cover.size);
    }
  }
}
