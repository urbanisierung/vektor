/**
 * The drowned church: dressed stone that the lake had for a long time. Up to `HIGH_WATER` it is stained: dark weed at
 * today's waterline, a pale mineral crust above it and a dark line where the water once stood. The pieces and their
 * solids are crates/longshadow/src/places/glasswater.rs; what hangs out over a solid is small.
 */
import { add, scale, type V3 } from "@vektor/shell";
import type { Level, Piece } from "../kit";
import { bar, box, flat, type Job, jitter, type Name, type Tool } from "../kit/props-wood";

const LAKE = 28;
export const HIGH_WATER = 31;
/** `TOWER`, x and z. */
const TOWER = [-526, 128] as const;
const YARD_TOP = 28.6;

/** `look::WALL` and on. */
const What = {
  wall: 0,
  terrace: 1,
  tower: 2,
  pier: 3,
  arch: 4,
  parapet: 5,
  dress: 6,
  half: 7,
  window: 8,
  course: 9,
  stair: 10,
} as const;

/** Materials that `Job.of` does not know by name. Those with `tiling` ignore `size`. */
export const own = (job: Job, name: string, size = 1, level?: Level): Tool => ({
  stock: job.of(name as Name, level).stock,
  size,
});

/** The bands of the lake, from the deep up: material and where it ends. */
const BANDS: readonly (readonly [string, number])[] = [
  ["wetStone", LAKE + 0.28],
  ["crust", HIGH_WATER - 0.14],
  ["wetStone", HIGH_WATER + 0.06],
  ["ashlar", 1e9],
];
const stoneAt = (y: number): string => BANDS.find(([, end]) => y < end)![0];

/** A box from `low` to `high` over a rectangle, in the bands that the water has left on it. Heights are the world's. */
function banded(
  job: Job,
  { at }: Piece,
  [x, z]: readonly [number, number],
  [w, d]: readonly [number, number],
  low: number,
  high: number,
  bevel = 0.02,
): void {
  // Nothing deep under water is looked at.
  let from = Math.max(low, LAKE - 0.6);
  for (const [name, end] of BANDS) {
    const to = Math.min(high, end);
    if (to - from < 0.01) continue;
    const middle: V3 = [x, (from + to) / 2 - at[1], z];
    box(own(job, name), middle, [w, to - from, d], Math.min(bevel, (to - from) / 3));
    from = to;
  }
}

/** One face of a box: along it, up (in the world), and out of it. */
interface Face {
  across: number;
  at: (u: number, y: number, out: number) => V3;
  size: (u: number, y: number, out: number) => V3;
  east: boolean;
}

function facesOf(
  { at, size: [w, , d] }: Piece,
  [x, z]: readonly [number, number] = [0, 0],
): Face[] {
  return [-1, 1].flatMap((sign): Face[] => [
    {
      across: d,
      at: (u, y, out) => [x + sign * (w / 2 + out), y - at[1], z + u],
      size: (u, y, out) => [out, y, u],
      east: sign > 0,
    },
    {
      across: w,
      at: (u, y, out) => [x + u, y - at[1], z + sign * (d / 2 + out)],
      size: (u, y, out) => [u, y, out],
      east: false,
    },
  ]);
}

/**
 * What time has done to a face between two heights: stones that stand out or were put back, patches of rubble where
 * the dressed face has come away, weed at the waterline, and moss where the afternoon never comes.
 */
function weather(job: Job, face: Face, low: number, high: number, broken = 1): void {
  const { luck } = job;
  const from = Math.max(low, LAKE);
  const tall = high - from;
  if (tall < 0.3 || face.across < 0.6) return;
  const spot = (wide: number): number => jitter(luck) * Math.max(0, face.across / 2 - wide / 2);

  for (let i = Math.round(face.across * tall * 0.11); i > 0; i--) {
    const wide = Math.min(face.across, 0.45 + luck() * 0.6);
    const y = (Math.floor((from + luck() * tall) * 2) + 0.5) / 2;
    if (y - 0.24 < from || y + 0.24 > high) continue;
    const out = 0.02 + luck() * 0.035;
    box(own(job, stoneAt(y)), face.at(spot(wide), y, 0), face.size(wide, 0.47, out * 2), 0.03);
  }
  for (let i = Math.round(face.across * tall * 0.025 * broken + luck() * 0.6); i > 0; i--) {
    const u = spot(1.2);
    const y = from + 0.3 + luck() * Math.max(0, tall - 0.9);
    for (let k = 0; k < 6; k++) {
      const [wide, rise] = [0.22 + luck() * 0.45, 0.14 + luck() * 0.22];
      const along = Math.max(-face.across / 2 + wide / 2, u + jitter(luck) * 0.4);
      const up = Math.min(high - rise, y + jitter(luck) * 0.3);
      box(
        job.of("rubble"),
        face.at(Math.min(face.across / 2 - wide / 2, along), up, 0),
        face.size(wide, rise, 0.024 + luck() * 0.02),
        0.012,
      );
    }
  }
  // Weed that dries on the stones just over the water, ragged.
  if (low < LAKE + 0.2) {
    const weed = job.of("thatchMoss");
    for (let i = Math.round(face.across * 7); i > 0; i--) {
      const u = jitter(luck) * (face.across / 2 - 0.05);
      const top = LAKE + 0.12 + luck() * luck() * 0.6;
      bar(
        weed,
        face.at(u, top, 0.02),
        face.at(u + jitter(luck) * 0.08, LAKE - 0.12, 0.05),
        0.05,
        0.02,
        0,
      );
    }
  }
  // Tongues where the crust has run down, under the old line.
  if (from < HIGH_WATER && high > HIGH_WATER - 0.4) {
    const stain = own(job, "wetStone");
    for (let i = Math.round(face.across * 0.9); i > 0; i--) {
      const long = 0.2 + luck() * 0.9;
      const wide = 0.04 + luck() * 0.1;
      const y = HIGH_WATER - 0.1 - long / 2;
      if (y - long / 2 > from)
        box(stain, face.at(spot(wide), y, 0), face.size(wide, long, 0.012), 0);
    }
  }
  if (!face.east) return;
  const moss = job.of("thatchMoss");
  for (let i = Math.round(face.across * 1.1); i > 0; i--) {
    const u = spot(0.5);
    const y = luck() < 0.5 ? high - 0.06 : from + luck() * tall;
    for (let k = 0; k < 5; k++) {
      const [wide, rise] = [0.06 + luck() * 0.14, 0.03 + luck() * 0.08];
      const along = u + jitter(luck) * 0.22;
      const up = Math.max(from, Math.min(high - rise, y - luck() * 0.2));
      box(moss, face.at(along, up, 0), face.size(wide, rise, 0.04 + luck() * 0.05), 0.025);
    }
  }
}

/** A block of stone that lies where it came down. `at` is local, on the floor. */
function fallen(job: Job, piece: Piece, [x, y, z]: V3, long: number): void {
  const { luck } = job;
  const yaw = luck() * 6.3;
  const [w, h] = [long * (0.5 + luck() * 0.2), long * (0.34 + luck() * 0.18)];
  const along: V3 = [(Math.cos(yaw) * long) / 2, luck() * h * 0.5, (Math.sin(yaw) * long) / 2];
  const middle: V3 = [x, y + h * 0.4, z];
  const stone = own(job, stoneAt(piece.at[1] + y + 0.1));
  bar(stone, add(middle, scale(along, -1)), add(middle, along), w, h, 0.04);
}

/**
 * Stones strewn round the foot of something `rx` by `rz` wide, clear of it. `mid` is the middle of its foot, local to
 * the piece.
 */
function strewn(
  job: Job,
  piece: Piece,
  rx: number,
  rz: number,
  count: number,
  mid: V3 = [0, 0, 0],
): void {
  const { luck } = job;
  for (let i = 0; i < count; i++) {
    const a = luck() * 6.3;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const k = 1 / Math.max(Math.abs(c) / (rx + 0.25), Math.abs(s) / (rz + 0.25));
    const out = k + luck() * luck() * 1.3;
    fallen(job, piece, add(mid, [c * out, 0, s * out]), 0.2 + luck() * 0.42);
  }
}

/**
 * A convex outline in an upright plane, extruded `half` to both sides. `o` is the plane's origin, `u` the level
 * direction in it, the outline is (along u, up).
 */
function prism(
  tool: Tool,
  o: V3,
  u: V3,
  outline: readonly (readonly [number, number])[],
  half: number,
): void {
  let area = 0;
  for (const [i, [s, y]] of outline.entries()) {
    const [s2, y2] = outline[(i + 1) % outline.length]!;
    area += s * y2 - s2 * y;
  }
  const points = area < 0 ? outline.toReversed() : outline;
  const w: V3 = [-u[2], 0, u[0]];
  const side = (t: number): V3[] =>
    points.map(([s, y]) => add(o, add(scale(u, s), add([0, y, 0], scale(w, t)))));
  const [front, back] = [side(half), side(-half)];
  flat(tool, front);
  flat(tool, back.toReversed());
  for (let i = 0; i < points.length; i++) {
    const j = (i + 1) % points.length;
    flat(tool, [front[i]!, back[i]!, back[j]!, front[j]!]);
  }
}

/** A pointed arch: half span `a`, springing at `spring`, `rise` high. */
interface Arch {
  a: number;
  spring: number;
  rise: number;
}

/** A point of one side of it, `t` from 0 at the springing to 1 at the point, `out` metres outside the intrados. */
function onArch({ a, spring, rise }: Arch, side: number, t: number, out = 0): [number, number] {
  const c = (rise * rise - a * a) / (2 * a);
  const inner = a + c;
  // The outer line meets the other side's in the middle, higher up.
  const radius = inner + out;
  const angle = t * Math.acos(Math.min(1, c / radius));
  return [side * (radius * Math.cos(angle) - c), spring + radius * Math.sin(angle)];
}

/** The wedge stones of an arch, each with a joint and its own small fault. */
function voussoirs(
  job: Job,
  o: V3,
  u: V3,
  arch: Arch,
  thick: number,
  half: number,
  worldY: number,
  [sides, count]: readonly [readonly number[], number],
): void {
  const { luck } = job;
  for (const side of sides)
    for (let i = 0; i < count; i++) {
      const [t0, t1] = [i / count + 0.012, (i + 1) / count - 0.012];
      const out = thick + (i % 2) * 0.03 + luck() * 0.03;
      const stone = own(job, stoneAt(worldY + onArch(arch, side, t0)[1] + 0.15));
      prism(
        stone,
        o,
        u,
        [
          onArch(arch, side, t0),
          onArch(arch, side, t1),
          onArch(arch, side, t1, out),
          onArch(arch, side, t0, out),
        ],
        half + jitter(luck) * 0.025,
      );
    }
}

/** The wall over an arch: courses between its back and a level `top`, `wide` to both sides of the middle. */
function spandrels(
  job: Job,
  o: V3,
  u: V3,
  arch: Arch,
  thick: number,
  wide: number,
  top: number,
  half: number,
  worldY: number,
): void {
  const n = 12;
  // Where the back of the arch is above s.
  const back = (s: number): number => {
    const c = (arch.rise * arch.rise - arch.a * arch.a) / (2 * arch.a);
    const radius = arch.a + c + thick - 0.04;
    const x = Math.abs(s) + c;
    return arch.spring + Math.sqrt(Math.max(0, radius * radius - x * x));
  };
  for (let i = 0; i < n; i++) {
    const [s0, s1] = [-wide + (2 * wide * i) / n, -wide + (2 * wide * (i + 1)) / n];
    const [y0, y1] = [Math.min(top, back(s0)), Math.min(top, back(s1))];
    if (top - y0 < 0.02 && top - y1 < 0.02) continue;
    const stone = own(job, stoneAt(worldY + (top + y0 + y1) / 3));
    prism(
      stone,
      o,
      u,
      [
        [s0, y0],
        [s1, y1],
        [s1, top],
        [s0, top],
      ],
      half,
    );
  }
}

/** Heights of the arches between the piers, from the piece that is their crown. */
const BAY: Arch = { a: 1.75, spring: -2.4, rise: 2.3 };

function bay(job: Job, piece: Piece, window: boolean): void {
  const { luck } = job;
  const y = piece.at[1];
  const o: V3 = [0, 0, 0];
  const u: V3 = [1, 0, 0];
  voussoirs(job, o, u, BAY, 0.36, 0.45, y, [[-1, 1], 8]);
  spandrels(job, o, u, BAY, 0.36, 1.75, 0.4, 0.38, y);
  // The top has lost stones, and kept others.
  for (let x = -1.6; x < 1.7; x += 0.55) {
    const high = luck() * luck() * 0.55;
    if (high < 0.07) continue;
    const stone = own(job, stoneAt(y + 0.5));
    box(stone, [x + jitter(luck) * 0.08, 0.4 + high / 2, 0], [0.5, high, 0.7], 0.05);
  }
  box(job.of("thatchMoss"), [jitter(luck), 0.41, 0.1], [0.7, 0.04, 0.35], 0.02);
  own(job, "ashlar", 1, "far").stock.box([0, 0, 0], [3.5, 0.8, 0.8], 1, 0);
  const floor = YARD_TOP - y;
  if (!window) {
    strewn(job, piece, 1.4, 0.5, 9, [0, floor, 0]);
    return;
  }

  // The sill wall and its sloped stone.
  banded(job, piece, [0, 0], [3.5, 0.62], YARD_TOP, YARD_TOP + 1.08);
  const sill = own(job, stoneAt(YARD_TOP + 1.2));
  for (let i = 0; i < 4; i++)
    box(sill, [-1.31 + i * 0.875, floor + 1.15, 0], [0.86, 0.16, 0.86], 0.06);
  for (const face of facesOf({ ...piece, size: [3.5, 1, 0.62] }))
    weather(job, face, YARD_TOP, YARD_TOP + 1);
  // Tracery: a shaft, two small points and a ring between them. The eastern light has lost its head.
  const shaft = own(job, stoneAt(y + BAY.spring - 1));
  box(shaft, [0, (floor + 1.2 + BAY.spring) / 2, 0], [0.17, BAY.spring - floor - 1.2, 0.24], 0.05);
  box(shaft, [0, BAY.spring, 0], [0.3, 0.14, 0.34], 0.04);
  const light: Arch = { a: 0.875, spring: BAY.spring, rise: 1.15 };
  voussoirs(job, [-0.875, 0, 0], u, light, 0.2, 0.14, y, [[-1, 1], 6]);
  voussoirs(job, [0.875, 0, 0], u, light, 0.2, 0.14, y, [[1], 6]);
  const ring = (i: number, r: number): [number, number] => [
    Math.sin((i / 14) * Math.PI * 2) * r,
    BAY.spring + 1.68 + Math.cos((i / 14) * Math.PI * 2) * r,
  ];
  for (let i = 0; i < 14; i++)
    prism(shaft, o, u, [ring(i, 0.42), ring(i + 1, 0.42), ring(i + 1, 0.6), ring(i, 0.6)], 0.13);
  // Bars that hold the ring between the points and the arch.
  for (const side of [-1, 1]) {
    const to = (x: number, high: number): V3 => [side * x, BAY.spring + high, 0];
    bar(shaft, to(0.45, 1.4), to(0.95, 1.2), 0.16, 0.22, 0.03, [0, 0, 1]);
    bar(shaft, to(0.5, 1.95), to(0.95, 1.9), 0.16, 0.22, 0.03, [0, 0, 1]);
  }
}

/** Half of a wider arch, that broke off where it began to lean out. `piece` stands where it springs. */
function brokenArch(job: Job, piece: Piece): void {
  const { luck } = job;
  const u: V3 = [0, 0, 1];
  const [radius, n] = [4.4, 7];
  // It leaves the pier upright and bends towards +z.
  const at = (i: number, out: number): [number, number] => {
    const angle = (i / n) * 0.92;
    return [radius - (radius + out) * Math.cos(angle), (radius + out) * Math.sin(angle)];
  };
  for (let i = 0; i < n; i++) {
    const stone = own(job, stoneAt(piece.at[1] + at(i, 0)[1] + 0.2));
    const [a, b] = [i + 0.03, i + 0.97];
    prism(stone, [0, 0, 0], u, [at(a, 0), at(b, 0), at(b, 0.44), at(a, 0.44)], 0.48);
    // The wall that stood on it, less and less of it.
    if (i < n - 1) {
      const top = at(n - 1.4 - i * 0.2, 0.5)[1] + jitter(luck) * 0.25;
      const [s0, y0] = at(a, 0.42);
      const [s1, y1] = at(b, 0.42);
      if (top > Math.max(y0, y1))
        prism(
          own(job, stoneAt(piece.at[1] + top)),
          [0, 0, 0],
          u,
          [
            [-0.1, y0],
            [s0, y0],
            [s1, y1],
            [-0.1, top],
          ],
          0.36 + luck() * 0.04,
        );
    }
  }
  const [s, y] = at(n, 0.2);
  box(job.of("thatchMoss"), [0, y + 0.1, s - 0.1], [0.7, 0.14, 0.5], 0.05);
  strewn(job, piece, 0.6, 1, 14, [0, YARD_TOP - piece.at[1], 1.6]);
}

function pier(job: Job, piece: Piece): void {
  const { luck } = job;
  const [w, h, d] = piece.size;
  const foot = piece.at[1];
  const low = stoneAt(foot + 0.2);
  box(own(job, low), [0, 0.11, 0], [w + 0.36, 0.22, d + 0.36], 0.07);
  box(own(job, low), [0, 0.3, 0], [w + 0.16, 0.18, d + 0.16], 0.08);
  const whole = h >= 4.8;
  // A broken one ends in what is left of its last courses.
  const solid = whole ? h : h - 0.55;
  banded(job, piece, [0, 0], [w - 0.08, d - 0.08], foot + 0.38, foot + solid, 0.15);
  for (const face of facesOf({ ...piece, size: [w - 0.08, h, d - 0.08] }))
    weather(job, face, foot + 0.4, foot + solid, 0.5);
  if (whole)
    // The capital, where the arches spring.
    for (const [y, extra, thick] of [
      [2.02, 0.12, 0.14],
      [2.17, 0.3, 0.17],
    ] as const)
      box(own(job, stoneAt(foot + y)), [0, y, 0], [w + extra, thick, d + extra], 0.05);
  else
    for (const x of [-1, 1])
      for (const z of [-1, 1]) {
        const high = luck() * 0.85 + (x > 0 && z > 0 ? 0 : 0.1);
        const stone = own(job, stoneAt(foot + solid + 0.3));
        box(
          stone,
          [x * (w / 4 - 0.02), solid + high / 2, z * (d / 4 - 0.02)],
          [w / 2, high, d / 2],
          0.06,
        );
      }
  box(job.of("thatchMoss"), [w * 0.3, solid + 0.01, 0], [w * 0.36, 0.045, d * 0.6], 0.02);
  strewn(job, piece, w / 2 + 0.15, d / 2 + 0.15, whole ? 4 : 11);
  own(job, stoneAt(foot + 2), 1, "far").stock.box([0, h / 2, 0], [w, h, d], 1, 0);
}

/** A low wall of single blocks, its top course half gone. */
function parapet(job: Job, piece: Piece): void {
  const { luck } = job;
  const [w, h, d] = piece.size;
  const long = Math.max(w, d);
  const thick = Math.min(w, d);
  const place = (u: number, y: number): V3 => (w > d ? [u, y, 0] : [0, y, u]);
  const dims = (u: number, y: number, t: number): V3 => (w > d ? [u, y, t] : [t, y, u]);
  const courses = 3;
  for (let c = 0; c < courses; c++) {
    let u = -long / 2;
    while (u < long / 2 - 0.1) {
      const size = Math.min(long / 2 - u, 0.45 + luck() * 0.6);
      const gone = c === courses - 1 && luck() < 0.4;
      const rise = (h / courses) * (c === courses - 1 ? 0.7 + luck() * 0.7 : 1);
      if (!gone) {
        const stone = own(job, stoneAt(piece.at[1] + (c * h) / courses + 0.1));
        const y = (c * h) / courses + rise / 2;
        box(
          stone,
          place(u + size / 2, y),
          dims(size - 0.02, rise - 0.015, thick + jitter(luck) * 0.07),
          0.04,
        );
      } else fallen(job, piece, place(u + size / 2, 0), 0.4);
      u += size;
    }
  }
  own(job, "crust", 1, "far").stock.box([0, h / 2, 0], [w, h, d], 1, 0);
}

/** The churchyard's mass: paving on top, and round it blocks that have shifted. `others` hide the edges within. */
function terrace(job: Job, piece: Piece, others: readonly Piece[]): void {
  const { luck } = job;
  const [w, h, d] = piece.size;
  const top = piece.at[1] + h;
  banded(job, piece, [0, 0], [w - 0.3, d - 0.3], top - 2, top - 0.16, 0);
  own(job, "ashlar", 1, "far").stock.box([0, h - 0.6, 0], [w, 1.2, d], 1, 0);
  const inOther = (x: number, z: number, y: number): boolean =>
    others.some(
      (o) =>
        o !== piece &&
        o.at[1] + o.size[1] >= y &&
        Math.abs(x - o.at[0]) < o.size[0] / 2 &&
        Math.abs(z - o.at[2]) < o.size[2] / 2,
    );
  const drowned = top < LAKE;
  if (!drowned)
    flat(own(job, "paving"), [
      [-w / 2 + 0.3, h + 0.004, d / 2 - 0.3],
      [w / 2 - 0.3, h + 0.004, d / 2 - 0.3],
      [w / 2 - 0.3, h + 0.004, -d / 2 + 0.3],
      [-w / 2 + 0.3, h + 0.004, -d / 2 + 0.3],
    ]);
  for (const side of [0, 1, 2, 3]) {
    const alongX = side < 2;
    const sign = side % 2 === 0 ? -1 : 1;
    const long = alongX ? w : d;
    const out = (alongX ? d : w) / 2;
    const at = (u: number, y: number, inset: number): V3 =>
      alongX ? [u, y, sign * (out - inset)] : [sign * (out - inset), y, u];
    const dims = (u: number, y: number, t: number): V3 => (alongX ? [u, y, t] : [t, y, u]);
    // Coping, and two courses under it.
    for (const [low, rise, deep] of [
      [-0.2, 0.21, 0.62],
      [-0.6, 0.39, 0.42],
      [-1.0, 0.39, 0.42],
    ] as const) {
      let u = -long / 2;
      while (u < long / 2 - 0.1) {
        const size = Math.min(long / 2 - u, 0.7 + luck() * 0.9);
        const middle = u + size / 2;
        u += size;
        const [x, , z] = at(middle, 0, -0.15);
        const hidden = inOther(piece.at[0] + x, piece.at[2] + z, top - 0.1);
        if (hidden) continue;
        const coping = low === -0.2;
        const slipped = luck() < (coping ? 0.14 : 0.06);
        const inset = deep / 2 - 0.07 - jitter(luck) * 0.05 - (slipped ? 0.2 + luck() * 0.25 : 0);
        const y = h + low + rise / 2 - (slipped ? 0.12 + luck() * 0.3 : 0);
        const stone = own(job, coping ? "crust" : stoneAt(piece.at[1] + y - 0.1));
        if (slipped) {
          const tilt = jitter(luck) * 0.14;
          bar(
            stone,
            at(middle - size / 2, y + tilt, inset),
            at(middle + size / 2, y - tilt, inset),
            deep,
            rise,
            0.05,
          );
        } else box(stone, at(middle, y, inset), dims(size - 0.025, rise - 0.012, deep), 0.045);
        // Moss hangs over the eastern lip, weed everywhere at the water.
        if (top > LAKE && low === -0.6) {
          const weed = job.of("thatchMoss");
          for (let i = 0; i < 9; i++) {
            const v = middle + jitter(luck) * (size / 2);
            const from = at(v, h + LAKE - top + 0.08 + luck() * luck() * 0.35, -0.05);
            bar(weed, from, at(v + jitter(luck) * 0.1, h + LAKE - top - 0.14, -0.1), 0.06, 0.02, 0);
          }
        }
      }
    }
  }
  if (!drowned) return;
  // What slid off the corner lies half in the lake.
  for (let i = 0; i < 16; i++) {
    const x = jitter(luck) * (w / 2);
    const z = jitter(luck) * (d / 2);
    const long = 0.6 + luck() * 0.9;
    const lift = (0.6 - Math.max(0, x / w + z / d)) * luck() * 0.45;
    const tilt = jitter(luck) * 0.3;
    const yaw = jitter(luck) * 0.7;
    const [c, s] = [(Math.cos(yaw) * long) / 2, (Math.sin(yaw) * long) / 2];
    const stone = own(job, lift > 0.05 ? "crust" : "wetStone");
    bar(stone, [x - c, h + lift + tilt, z - s], [x + c, h + lift - tilt, z + s], 0.6, 0.34, 0.06);
  }
}

function stair(job: Job, piece: Piece): void {
  const { luck } = job;
  const [w, h, d] = piece.size;
  const top = piece.at[1] + h;
  banded(job, piece, [0, -0.04], [w - 0.1, d], top - 0.8, top - 0.14);
  let x = -w / 2;
  while (x < w / 2 - 0.1) {
    const long = Math.min(w / 2 - x, 0.8 + luck() * 0.8);
    const stone = own(job, stoneAt(top - 0.1));
    box(
      stone,
      [x + long / 2, h - 0.085 - luck() * 0.02, 0.03],
      [long - 0.02, 0.17, d + 0.06],
      0.05,
    );
    x += long;
  }
  // Its cheeks: the outer faces.
  for (const face of facesOf({ ...piece, size: [w - 0.1, h, d] }))
    weather(job, face, top - 0.6, top - 0.16, 0);
}

/** The corbelled course under the bell floor: a slab, a sloped soffit and the stones that carry it. */
function course(job: Job, { at, size: [w, h, d] }: Piece): void {
  const alongX = w > d;
  const long = alongX ? w : d;
  const deep = alongX ? d : w;
  // Which way is out from the tower.
  const sign = Math.sign(alongX ? at[2] - TOWER[1] : at[0] - TOWER[0]);
  const u: V3 = alongX ? [1, 0, 0] : [0, 0, 1];
  const across: V3 = alongX ? [0, 0, sign] : [sign, 0, 0];
  const place = (s: number, y: number, out: number): V3 =>
    add(scale(u, s), add(scale(across, out), [0, y, 0]));
  const dims = (s: number, y: number, o: number): V3 => (alongX ? [s, y, o] : [o, y, s]);
  const { luck } = job;
  for (let s = -long / 2; s < long / 2 - 0.1;) {
    const size = Math.min(long / 2 - s, 0.9 + luck() * 0.9);
    const stone = own(job, "ashlar");
    box(
      stone,
      place(s + size / 2, h - 0.14 + jitter(luck) * 0.012, 0),
      dims(size - 0.02, 0.28, deep),
      0.05,
    );
    box(stone, place(s + size / 2, h - 0.42, -deep / 4), dims(size - 0.03, 0.28, deep / 2), 0.11);
    s += size;
  }
  const n = Math.round(long / 0.95);
  for (let i = 0; i <= n; i++) {
    const s = -long / 2 + 0.2 + (i * (long - 0.4)) / n;
    for (const [y, out, o] of [
      [h - 0.4, 0.02, 0.9],
      [h - 0.66, -0.28, 0.52],
    ] as const)
      box(own(job, "ashlar"), place(s, y, out), dims(0.26, 0.26, o), 0.08);
  }
  own(job, "ashlar", 1, "far").stock.box([0, h / 2, 0], [w, h, d], 1, 0);
}

/** Buttresses, mouldings, the door's arch and the belfry's twin windows. `piece` stands on the tower's middle. */
function dress(job: Job, piece: Piece): void {
  const { luck } = job;
  const y = piece.at[1];
  // Corner buttresses with sloped set-offs.
  const stages = [
    [33, 0.6],
    [35.6, 0.35],
    [36.6, 0.18],
  ] as const;
  for (const side of [-1, 1])
    for (const end of [-1, 1])
      for (const turned of [false, true]) {
        const map = (out: number, u: number): [number, number] => (turned ? [u, out] : [out, u]);
        const run: V3 = turned ? [0, 0, side] : [side, 0, 0];
        let low: number = LAKE - 0.6;
        for (const [i, [top, deep]] of stages.entries()) {
          const [x, z] = map(side * (4 + deep / 2 - 0.02), end * 3.55);
          const [w, d] = map(deep + 0.04, 0.92);
          banded(job, piece, [x, z], [w, d], low, top, 0.05);
          // The sloped stone on each step, down to where the next face stands.
          const next = stages[i + 1]?.[1] ?? 0;
          const [cx, cz] = map(side * 4, end * 3.55);
          prism(
            own(job, stoneAt(top + 0.2)),
            [cx, top - y, cz],
            run,
            [
              [next - 0.02, 0],
              [deep + 0.08, 0],
              [deep + 0.08, 0.1],
              [next - 0.02, 0.1 + (deep - next) * 1.5],
            ],
            0.5,
          );
          low = top;
        }
        const [fx, fz] = map(side * 4.3, end * 3.55);
        const [fw, fd] = map(0.6, 0.92);
        own(job, "crust", 1, "far").stock.box([fx, 2.2, fz], [fw, 4.4, fd], 1, 0);
      }

  // Mouldings round the tower: over the old waterline, and under the roof.
  for (const [at, out, thick] of [
    [33.2, 0.14, 0.24],
    [39.55, 0.18, 0.26],
    [43.45, 0.26, 0.3],
  ] as const)
    for (const [x, z, w, d] of [
      [0, -4, 8 + 2 * out, 2 * out],
      [0, 4, 8 + 2 * out, 2 * out],
      [-4, 0, 2 * out, 8 - 2 * out],
      [4, 0, 2 * out, 8 - 2 * out],
    ] as const)
      for (let i = 0; i < 7; i++) {
        // In lengths, one now and then gone.
        if (at < 43 && luck() < 0.08) continue;
        const long = Math.max(w, d) / 7;
        const s = -Math.max(w, d) / 2 + (i + 0.5) * long;
        const dims: V3 = w > d ? [long - 0.02, thick, d] : [w, thick, long - 0.02];
        box(own(job, "ashlar"), [w > d ? s : x, at - y, w > d ? z : s], dims, 0.08);
      }

  // The door's pointed head and its jambs, on the east face.
  const door: Arch = { a: 0.92, spring: 30.1 - y, rise: 1.45 };
  voussoirs(job, [4, 0, 0], [0, 0, -1], door, 0.32, 0.16, y, [[-1, 1], 6]);
  for (const z of [-1.08, 1.08])
    for (let i = 0; i < 4; i++)
      box(
        own(job, stoneAt(28.8 + i * 0.38)),
        [4, 0.19 + i * 0.375, z],
        [0.32, 0.36, i % 2 ? 0.34 : 0.46],
        0.05,
      );

  belfryWindows(job, piece);

  // What has come off the tower lies round it, on the side of the churchyard.
  for (let i = 0; i < 16; i++) {
    const z = (luck() < 0.5 ? -1 : 1) * (1.5 + luck() * 3);
    fallen(job, piece, [4.9 + luck() * luck() * 2, 0, z], 0.25 + luck() * 0.5);
  }
}

/** Twin pointed lights in each side of the bell floor, with what is left of their louvres. */
function belfryWindows(job: Job, piece: Piece): void {
  const { luck } = job;
  const y = piece.at[1];
  // Outwards, and along the wall.
  const sides: readonly (readonly [V3, V3, number])[] = [
    [[1, 0, 0], [0, 0, -1], 0],
    [[-1, 0, 0], [0, 0, 1], 0.55],
    [[0, 0, 1], [1, 0, 0], 0.75],
    [[0, 0, -1], [-1, 0, 0], 0.4],
  ];
  const [spring, top] = [41.95 - y, 43.3 - y];
  for (const [out, u, kept] of sides) {
    const at = (s: number, h: number, o: number): V3 =>
      add(scale(u, s), add(scale(out, o), [0, h, 0]));
    const dims = (s: number, h: number, o: number): V3 => (u[0] !== 0 ? [s, h, o] : [o, h, s]);
    const stone = own(job, "ashlar");
    for (const middle of [-1.4, 1.4]) {
      const light: Arch = { a: 1.3, spring, rise: 1.05 };
      const o = at(middle, 0, 3.72);
      voussoirs(job, o, u, light, 0.22, 0.2, y, [[-1, 1], 5]);
      spandrels(job, o, u, light, 0.22, 1.4, top, 0.17, y);
      // Louvres: boards that slope out, fewer every year that there were still years.
      for (let i = 0; i < 6; i++) {
        if (luck() > kept * (0.55 + i * 0.09)) continue;
        const h = 40.45 - y + i * 0.32;
        const hangs = luck() < 0.25 ? 0.2 + luck() * 0.4 : 0;
        bar(
          job.of("planks"),
          at(middle - 1.3, h - hangs, 3.72),
          at(middle + 1.3, h, 3.72),
          0.3,
          0.04,
          0.008,
          [out[0] * 0.65, 0.76, out[2] * 0.65],
        );
      }
    }
    // The shaft between them; on the east it has fallen and left its stump and its head.
    if (kept > 0) {
      box(stone, at(0, (40.1 - y + spring) / 2, 3.8), dims(0.28, spring - 40.1 + y, 0.28), 0.1);
      box(stone, at(0, 40.2 - y, 3.8), dims(0.46, 0.18, 0.46), 0.05);
    } else box(stone, at(0, 40.35 - y, 3.8), dims(0.3, 0.5, 0.3), 0.1);
    box(stone, at(0, spring - 0.05, 3.76), dims(0.48, 0.18, 0.5), 0.06);
  }
}

/** Draws one piece of masonry. `all`: every piece of masonry, for the edges that meet. */
export function drawMasonry(job: Job, piece: Piece, all: readonly Piece[]): void {
  const what = piece.style >> 4;
  const [w, h, d] = piece.size;
  const foot = piece.at[1];
  if (what === What.terrace)
    terrace(
      job,
      piece,
      all.filter((o) => o.style >> 4 === What.terrace || o.style >> 4 === What.tower),
    );
  else if (what === What.pier) pier(job, piece);
  else if (what === What.arch || what === What.window) bay(job, piece, what === What.window);
  else if (what === What.parapet) parapet(job, piece);
  else if (what === What.dress) dress(job, piece);
  else if (what === What.half) brokenArch(job, piece);
  else if (what === What.course) course(job, piece);
  else if (what === What.stair) stair(job, piece);
  else {
    banded(job, piece, [0, 0], [w, d], foot, foot + h, 0.035);
    const tower = what === What.tower;
    // A floor's edges are inside walls.
    if (h > 0.45)
      for (const face of facesOf(piece)) weather(job, face, foot, foot + h, tower ? 1 : 0.4);
    // Free walls end raggedly.
    if (!tower && h > 0.6 && h < 3 && Math.min(w, d) <= 1.1) {
      const long = Math.max(w, d);
      for (let s = -long / 2 + 0.3; s < long / 2 - 0.25; s += 0.55) {
        const high = job.luck() * job.luck() * 0.7;
        if (high < 0.08) continue;
        const stone = own(job, stoneAt(foot + h + 0.2));
        box(
          stone,
          w > d ? [s, h + high / 2, 0] : [0, h + high / 2, s],
          w > d ? [0.5, high, d * 0.85] : [w * 0.85, high, 0.5],
          0.06,
        );
      }
    }
    const far = stoneAt(Math.max(foot + h - 0.5, LAKE + 0.4));
    if (foot + h > LAKE) own(job, far, 1, "far").stock.box([0, h / 2, 0], [w, h, d], 1, 0);
  }
}
