/** Things of timber, rope and linen, and the shapes that all props are made of. */
import { add, cross, scale, sub, unit, type V3 } from "@vektor/shell";
import type { Level, Piece, Site } from "./index";
import type { Stock, Uv } from "./stock";

/** Metres per repeat of each material. */
const REPEAT = {
  timber: 1.2,
  planks: 1.6,
  rubble: 2.4,
  stone: 0.5,
  plaster: 3,
  floor: 2.5,
  thatchMoss: 1.8,
  thatch: 1.8,
  slate: 2,
  iron: 0.5,
  wicker: 0.4,
  linen: 0.6,
  clay: 1,
  brass: 0.4,
  rope: 0.3,
  glass: 1,
  cloth: 0.6,
  curtain: 0.6,
} as const;
export type Name = keyof typeof REPEAT;

/** One material of one piece: where its triangles go and how large its texture lies. */
export interface Tool {
  stock: Stock;
  size: number;
}

/** 0..1, the same every time for the same piece. */
export type Luck = () => number;

export interface Job {
  of(name: Name, level?: Level): Tool;
  luck: Luck;
}

export function jobFor(site: Site, { at, yaw }: Piece): Job {
  let seed = 0;
  for (const v of [...at, yaw]) seed = Math.imul(seed ^ Math.round(v * 100), 0x9e3779b1) >>> 0;
  return {
    of: (name, level = "near") => ({
      stock: site.stock(name, level).stand(at, yaw),
      size: REPEAT[name],
    }),
    luck: () => {
      seed = (seed + 0x6d2b79f5) >>> 0;
      let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
  };
}

/** -1..1 */
export const jitter = (luck: Luck): number => luck() * 2 - 1;

/** Flat polygon, textured along the two axes that it lies closest to. */
export function flat({ stock, size }: Tool, points: readonly V3[]): void {
  const [a, b, c] = points as [V3, V3, V3];
  const n = cross(sub(b, a), sub(c, a)).map(Math.abs) as [number, number, number];
  const [u, v] = n[0] > n[1] && n[0] > n[2] ? [2, 1] : n[1] > n[2] ? [0, 2] : [0, 1];
  stock.face(
    points,
    points.map((p): Uv => [p[u!]! / size, p[v!]! / size]),
  );
}

/** A bar with its edges taken off. */
export function bar(
  { stock, size }: Tool,
  a: V3,
  b: V3,
  wide: number,
  high: number,
  bevel = 0.008,
  up?: V3,
): void {
  stock.beam(a, b, wide, high, size, bevel, up);
}

export function box({ stock, size }: Tool, at: V3, dims: V3, bevel = 0.01): void {
  stock.box(at, dims, size, bevel);
}

/** An uneven round or split piece from a to b: `sides` flat faces. */
export function pole(
  tool: Tool,
  a: V3,
  b: V3,
  r0: number,
  r1: number,
  sides: number,
  luck: Luck,
  caps = true,
): void {
  const t = unit(sub(b, a));
  const side = unit(cross(Math.abs(t[1]) > 0.99 ? [1, 0, 0] : [0, 1, 0], t));
  const top = cross(t, side);
  const turn = luck() * 6.3;
  const ring = Array.from({ length: sides }, (_, i): [number, number] => {
    const angle = turn + (i / sides) * Math.PI * 2;
    const r = 1 - luck() * 0.15;
    return [Math.cos(angle) * r, Math.sin(angle) * r];
  });
  const end = (from: V3, r: number): V3[] =>
    ring.map(([x, y]) => add(from, add(scale(side, x * r), scale(top, y * r))));
  const [low, high] = [end(a, r0), end(b, r1)];
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    flat(tool, [low[i]!, low[j]!, high[j]!, high[i]!]);
  }
  if (!caps) return;
  flat(tool, high);
  flat(tool, low.toReversed());
}

/** A line of thin rods that hangs `sag` low in the middle. */
export function rope(tool: Tool, a: V3, b: V3, sag: number, parts: number, luck: Luck): void {
  const at = (t: number): V3 => {
    const p = add(a, scale(sub(b, a), t));
    return [p[0], p[1] - sag * 4 * t * (1 - t), p[2]];
  };
  for (let i = 0; i < parts; i++)
    pole(tool, at(i / parts), at((i + 1) / parts), 0.012, 0.012, 3, luck, false);
}

/** Cloth seen from both sides. `at(u, v)`, both 0..1. */
export function cloth(
  { stock, size }: Tool,
  across: number,
  down: number,
  long: number,
  high: number,
  at: (u: number, v: number) => V3,
): void {
  const rows = Array.from({ length: down + 1 }, (_, r) =>
    Array.from({ length: across + 1 }, (__, i) => at(i / across, r / down)),
  );
  const uv = (u: number, v: number): Uv => [(u * long) / size, (v * high) / size];
  stock.grid(rows, (r, i) => uv(i / across, r / down));
  stock.grid(
    rows.map((row) => row.toReversed()),
    (r, i) => uv(1 - i / across, r / down),
  );
}

export function bench(job: Job, { size: [w, h, d] }: Piece): void {
  const wood = job.of("planks");
  const { luck } = job;
  for (const side of [-1, 1]) {
    const z = (side * d) / 4;
    const y = h - 0.03 - luck() * 0.008;
    bar(wood, [-w / 2, y, z], [w / 2 - luck() * 0.03, y, z], d / 2 - 0.008, 0.055, 0.012);
  }
  const legs = job.of("timber");
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      const top: V3 = [x * (w / 2 - 0.18), h - 0.05, z * (d / 2 - 0.1)];
      pole(legs, [x * (w / 2 - 0.09), 0, z * (d / 2 - 0.04)], top, 0.038, 0.03, 6, luck);
      // The leg comes through the seat.
      pole(legs, top, [top[0], h - 0.001, top[2]], 0.022, 0.022, 5, luck);
    }
    const at = x * (w / 2 - 0.135);
    bar(legs, [at, 0.17, -d / 2 + 0.07], [at, 0.17, d / 2 - 0.07], 0.035, 0.045);
  }
  bar(legs, [-w / 2 + 0.13, 0.17, 0], [w / 2 - 0.13, 0.17, 0], 0.04, 0.05);
}

export function table(job: Job, { size: [w, h, d] }: Piece): void {
  const top = job.of("planks");
  const { luck } = job;
  for (let i = -1; i <= 1; i++) {
    const y = h - 0.025 - luck() * 0.008;
    const ends = [-w / 2 + luck() * 0.03, w / 2 - luck() * 0.03] as const;
    bar(top, [ends[0], y, (i * d) / 3], [ends[1], y, (i * d) / 3], d / 3 - 0.008, 0.045, 0.01);
  }
  const wood = job.of("timber");
  for (const x of [-w / 2 + 0.3, w / 2 - 0.3]) {
    bar(wood, [x, h - 0.09, -d / 2 + 0.06], [x, h - 0.09, d / 2 - 0.06], 0.08, 0.085);
    for (const z of [-1, 1])
      for (const lean of [-1, 1])
        bar(
          wood,
          [x + lean * 0.17, 0, z * (d / 2 - 0.08)],
          [x + lean * 0.03, h - 0.12, z * (d / 2 - 0.14)],
          0.05,
          0.06,
        );
    bar(wood, [x, 0.3, -d / 2 + 0.1], [x, 0.3, d / 2 - 0.1], 0.045, 0.06);
  }
  bar(wood, [-w / 2 + 0.22, 0.3, 0], [w / 2 - 0.22, 0.3, 0], 0.05, 0.07);
  for (const x of [-w / 2 + 0.25, w / 2 - 0.25])
    pole(wood, [x, 0.25, 0], [x, 0.38, 0], 0.014, 0.01, 5, luck);
}

export function stool(job: Job, { size: [w, h] }: Piece): void {
  const wood = job.of("timber");
  const { luck } = job;
  const r = w / 2;
  wood.stock.lathe(
    [0, 0, 0],
    [
      [h - 0.06, 0],
      [h - 0.06, r - 0.015],
      [h - 0.045, r],
      [h - 0.01, r],
      [h, r - 0.012],
      [h - 0.004, 0],
    ],
    14,
    wood.size,
  );
  const foot = (i: number, y: number): V3 => {
    const a = (i / 3) * Math.PI * 2;
    const out = r * (1 - (y / h) * 0.45);
    return [Math.sin(a) * out, y, Math.cos(a) * out];
  };
  for (let i = 0; i < 3; i++) {
    pole(wood, foot(i, 0), foot(i, h - 0.05), 0.026, 0.02, 6, luck);
    pole(wood, foot(i, 0.14), foot(i + 1, 0.14), 0.012, 0.012, 5, luck, false);
  }
}

/** `r` metres from the axis in the direction `a`. */
const polar = (a: number, y: number, r: number): V3 => [Math.sin(a) * r, y, Math.cos(a) * r];

/** Style 1: open. */
export function barrel(job: Job, { size: [w, h], style }: Piece): void {
  const wood = job.of("planks");
  const { luck } = job;
  const open = (style & 1) === 1;
  const belly = w / 2 - 0.008;
  const radius = (y: number) => belly * (1 - 0.17 * ((2 * y) / h - 1) ** 2);
  const staves = 16;
  for (let i = 0; i < staves; i++) {
    const [a, b] = [(i / staves) * Math.PI * 2, ((i + 1.04) / staves) * Math.PI * 2];
    const top = h - luck() * 0.012;
    const off = -luck() * 0.005;
    wood.stock.grid(
      [0, 0.25, 0.5, 0.75, 1].map((t) => [
        polar(a, t * top, radius(t * h) + off),
        polar(b, t * top, radius(t * h) + off),
      ]),
      (r, j) => [(r * h) / 4 / wood.size + i * 0.37, (j * w * 0.2) / wood.size + i * 0.21],
    );
    // The end grain of the rim.
    const inner = radius(h) - 0.028;
    flat(wood, [
      polar(a, top, radius(h) + off),
      polar(b, top, radius(h) + off),
      polar(b, top, inner),
      polar(a, top, inner),
    ]);
  }
  const inner = radius(h) - 0.028;
  const floor = open ? 0.12 : h - 0.045;
  wood.stock.lathe(
    [0, 0, 0],
    [
      [h, inner],
      [floor, inner],
    ],
    staves,
    wood.size,
  );
  for (const [y, r] of [
    [floor, inner],
    [0.02, 0],
  ] as const) {
    const disc = Array.from({ length: staves }, (_, i) =>
      polar((i / staves) * Math.PI * 2, y, r || radius(0) - 0.02),
    );
    flat(wood, r ? disc : disc.toReversed());
  }
  const iron = job.of("iron");
  for (const y of [0.05, h * 0.24, h * 0.73, h - 0.06]) {
    iron.stock.lathe(
      [0, 0, 0],
      [
        [y - 0.022, radius(y - 0.022)],
        [y - 0.018, radius(y - 0.018) + 0.007],
        [y + 0.018, radius(y + 0.018) + 0.007],
        [y + 0.022, radius(y + 0.022)],
      ],
      staves,
      iron.size,
    );
  }
}

const shifted = (v: V3, dx: number): V3 => [v[0] + dx, v[1], v[2]];

/** A two-wheeled hay cart that rests on its shafts, which point to -z. */
export function cart(job: Job, { size: [w, h, d] }: Piece): void {
  const wood = job.of("timber");
  const boards = job.of("planks");
  const iron = job.of("iron");
  const { luck } = job;
  const radius = Math.min(h * 0.4, d * 0.2);
  const axle = d * 0.15;
  const slope = (radius + 0.08) / (axle + d / 2);
  const bed = (z: number) => 0.05 + (z + d / 2) * slope;
  const half = w / 2 - 0.2;
  for (const x of [-1, 1]) {
    const tip: V3 = [x * half * 0.75, bed(-d / 2), -d / 2];
    const bend: V3 = [x * half, bed(-d * 0.2), -d * 0.2];
    const back: V3 = [x * half, bed(d / 2), d / 2];
    bar(wood, tip, bend, 0.07, 0.08);
    bar(wood, bend, back, 0.07, 0.09);
    const rail = (z: number): V3 => [x * (half + 0.1), bed(z) + h * 0.27, z];
    bar(wood, rail(-d * 0.2), rail(d / 2), 0.05, 0.055);
    for (let i = 0; i < 6; i++) {
      const z = -d * 0.18 + (i * d * 0.66) / 5;
      const top = rail(z + jitter(luck) * 0.02);
      pole(wood, [x * half, bed(z), z], [top[0], top[1] + 0.06, top[2]], 0.022, 0.018, 5, luck);
    }

    // The wheel: felloes, an iron tyre, spokes and the hub.
    const at = x * (w / 2 - 0.05);
    const rim = (i: number, n: number, r: number): V3 => {
      const a = (i / n) * Math.PI * 2;
      return [at, radius + Math.sin(a) * r, axle + Math.cos(a) * r];
    };
    for (let i = 0; i < 12; i++)
      bar(
        wood,
        rim(i, 12, radius - 0.05),
        rim(i + 1, 12, radius - 0.05),
        0.06,
        0.065,
        0,
        [1, 0, 0],
      );
    for (let i = 0; i < 16; i++) {
      const [p, q] = [rim(i, 16, radius), rim(i + 1, 16, radius)];
      const tyre = [shifted(p, -0.035), shifted(q, -0.035), shifted(q, 0.035), shifted(p, 0.035)];
      flat(iron, tyre.toReversed());
    }
    for (let i = 0; i < 10; i++)
      pole(wood, rim(i, 10, 0.06), rim(i, 10, radius - 0.06), 0.028, 0.02, 4, luck, false);
    pole(wood, [at - 0.09, radius, axle], [at + 0.09, radius, axle], 0.09, 0.08, 8, luck);
    pole(iron, [at - 0.11, radius, axle], [at + 0.11, radius, axle], 0.035, 0.035, 6, luck);
  }
  bar(wood, [-w / 2 + 0.1, radius, axle], [w / 2 - 0.1, radius, axle], 0.09, 0.09);
  for (let i = 0; i < 9; i++) {
    const z = -d * 0.18 + (i * d * 0.66) / 8;
    const y = bed(z) + 0.055;
    bar(boards, [-half - 0.02, y, z], [half + 0.02 - luck() * 0.04, y, z], d * 0.074, 0.025, 0, [
      0,
      1,
      -slope,
    ]);
  }
  for (const z of [-d * 0.2, d / 2 - 0.04])
    bar(wood, [-half, bed(z), z], [half, bed(z), z], 0.06, 0.06);
}

/** Split logs between two stakes, ends to the front and back. */
export function logs(job: Job, { size: [w, h, d] }: Piece): void {
  const timber = job.of("timber");
  const { luck } = job;
  const rows = Math.max(1, Math.round(h / 0.18));
  const many = Math.max(1, Math.round((w - 0.12) / 0.2));
  const [rise, step] = [h / rows, (w - 0.1) / many];
  for (let r = 0; r < rows; r++) {
    // Every other row lies in the gaps of the one below.
    const count = many - (r % 2);
    for (let i = 0; i < count; i++) {
      const x = (i - (count - 1) / 2) * step + jitter(luck) * 0.012;
      const y = (r + 0.5) * rise + jitter(luck) * 0.01;
      const radius = Math.max(rise, step) * 0.55;
      const [front, back] = [-d / 2 + luck() * 0.07, d / 2 - luck() * 0.07];
      const sides = 4 + Math.floor(luck() * 3);
      pole(
        timber,
        [x, y, front],
        [x + jitter(luck) * 0.015, y, back],
        radius,
        radius * 0.93,
        sides,
        luck,
      );
    }
  }
  for (const x of [-w / 2 + 0.025, w / 2 - 0.025])
    pole(timber, [x, 0, 0], [x * 1.01, h + 0.12, 0], 0.04, 0.03, 6, luck);
}

/** Size: length, height, nothing. */
export function sheets(job: Job, { size: [long, h] }: Piece): void {
  const wood = job.of("timber");
  const { luck } = job;
  const end = long / 2;
  for (const x of [-end, end]) {
    pole(wood, [x, 0, 0], [x * 1.02, h + 0.06, 0], 0.06, 0.045, 7, luck);
    bar(wood, [x * 1.02, h - 0.03, -0.14], [x * 1.02, h - 0.03, 0.14], 0.04, 0.045);
  }
  const sag = 0.12;
  const line = (x: number) => h - 0.03 - sag * (1 - (x / end) ** 2);
  rope(job.of("rope"), [-end, h - 0.03, 0], [end, h - 0.03, 0], sag, 10, luck);
  const linen = job.of("linen");
  const count = Math.max(1, Math.round((long * 2) / 3));
  const step = (long - 0.2) / count;
  for (let n = 0; n < count; n++) {
    const wide = step * (0.78 + luck() * 0.12);
    const left = -end + 0.1 + n * step + (step - wide) / 2;
    const drop = Math.min(h - sag - 0.3, 1.1 + luck() * 0.4);
    const [phase, wind] = [luck() * 6, jitter(luck) * 0.09];
    cloth(linen, 10, 4, wide, drop, (u, v) => {
      const x = left + u * wide;
      const fold = Math.sin(u * 17 + phase) * 0.045 * (0.3 + v) + wind * v * v;
      return [x, line(x) + 0.012 - v * drop - v * Math.sin(u * 9 + phase) * 0.02, fold];
    });
  }
}

/** Style 0: a post with pointed boards. Style 1: a house sign; `at` is where its bracket leaves the wall. */
export function sign(job: Job, { size: [w, h, d], style }: Piece): void {
  const boards = job.of("planks");
  const iron = job.of("iron");
  const { luck } = job;
  if (style === 1) {
    pole(iron, [0, 0, 0], [0, 0, -d], 0.016, 0.013, 6, luck);
    pole(iron, [0, -h * 0.55, 0], [0, -0.01, -d * 0.6], 0.012, 0.012, 5, luck);
    box(iron, [0, -h * 0.25, -0.01], [0.05, h * 0.6, 0.02], 0.004);
    const near = -d * 0.2;
    for (const z of [near - 0.06, near - w + 0.06])
      pole(iron, [0, 0, z], [0, -h * 0.28, z], 0.006, 0.006, 4, luck, false);
    const z = near - w / 2;
    box(boards, [0, -h * 0.62, z], [0.04, h * 0.66, w - 0.04], 0.01);
    for (const y of [-h * 0.29, -h * 0.95]) box(iron, [0, y, z], [0.055, 0.03, w], 0.004);
    return;
  }
  const stake = job.of("timber");
  pole(stake, [0, 0, 0], [0, h, 0], d * 0.55, d * 0.42, 6, luck);
  const count = luck() < 0.5 ? 1 : 2;
  for (let n = 0; n < count; n++) {
    const to = n === 0 ? 1 : -1;
    const y = h - 0.18 - n * 0.24;
    const tilt = jitter(luck) * 0.02;
    const shape = (z: number): V3[] =>
      (
        [
          [-0.12, -0.09],
          [w / 2 - 0.12, -0.09],
          [w / 2, 0],
          [w / 2 - 0.12, 0.09],
          [-0.12, 0.09],
        ] as const
      ).map(([x, dy]) => [x * to, y + dy + x * tilt, z * to]);
    const z = -d * 0.55;
    const [front, back] = [shape(z - 0.015), shape(z + 0.015)];
    const turned = (p: V3[]) => (to > 0 ? p : p.toReversed());
    // Mirrored in x and z together, so the winding stays.
    flat(boards, turned(front.toReversed()));
    flat(boards, turned(back));
    for (let i = 0; i < 5; i++) {
      const j = (i + 1) % 5;
      flat(boards, turned([front[i]!, front[j]!, back[j]!, back[i]!]));
    }
    pole(iron, [0, y, z * to - 0.03], [0, y, z * to + 0.03], 0.012, 0.012, 5, luck);
  }
}

export function ladder(job: Job, { size: [w, h, lean] }: Piece): void {
  const wood = job.of("timber");
  const { luck } = job;
  const at = (x: number, t: number): V3 => [x, t * h, -t * lean];
  for (const x of [-w / 2 + 0.03, w / 2 - 0.03])
    bar(wood, at(x, 0), at(x + jitter(luck) * 0.01, 1), 0.05, 0.07, 0.01, [1, 0, 0]);
  const rungs = Math.floor(h / 0.28);
  for (let i = 1; i <= rungs; i++) {
    const t = (i * 0.28 - 0.05) / h;
    pole(wood, at(-w / 2, t), at(w / 2, t + jitter(luck) * 0.006), 0.022, 0.022, 6, luck);
  }
}

/** Style 1: with a lantern. */
export function post(job: Job, { size: [w, h], style }: Piece): void {
  const wood = job.of("timber");
  const { luck } = job;
  bar(wood, [0, 0, 0], [jitter(luck) * 0.01, h - 0.04, 0], w, w, 0.02);
  pole(wood, [0, h - 0.04, 0], [0, h + 0.03, 0], w * 0.6, 0.01, 4, luck);
  if (style !== 1) return;
  const iron = job.of("iron");
  bar(iron, [0, 2.53, 0], [0, 2.53, -0.48], 0.022, 0.028, 0.004);
  bar(iron, [0, 2.12, -0.06], [0, 2.51, -0.34], 0.016, 0.016, 0);
  for (const y of [2.15, 2.53]) box(iron, [0, y, 0], [w + 0.02, 0.04, w + 0.02], 0.005);
  const z = -0.45;
  pole(iron, [0, 2.53, z], [0, 2.44, z], 0.008, 0.008, 4, luck);
  pole(iron, [0, 2.4, z], [0, 2.47, z], 0.13, 0.015, 4, luck);
  box(iron, [0, 2.18, z], [0.16, 0.025, 0.16], 0.005);
  box(job.of("glass"), [0, 2.29, z], [0.13, 0.2, 0.13], 0.02);
  for (const x of [-0.07, 0.07])
    for (const dz of [-0.07, 0.07]) bar(iron, [x, 2.18, z + dz], [x, 2.4, z + dz], 0.016, 0.016, 0);
}

/** Planks with their top at 0 on beams and posts that reach `size.y` down. */
export function deck(job: Job, { size: [w, h, d] }: Piece): void {
  const boards = job.of("planks");
  const wood = job.of("timber");
  const { luck } = job;
  // Planks cross the shorter side.
  const wide = w >= d;
  const [long, across] = wide ? [w, d] : [d, w];
  const at = (l: number, y: number, a: number): V3 => (wide ? [l, y, a] : [a, y, l]);
  const count = Math.max(1, Math.round(long / 0.27));
  const step = long / count;
  for (let i = 0; i < count; i++) {
    const l = -long / 2 + (i + 0.5) * step;
    const y = -0.03 - luck() * 0.012;
    bar(
      boards,
      at(l, y, -across / 2 + luck() * 0.03),
      at(l, y, across / 2 - luck() * 0.03),
      step - 0.012,
      0.055,
      0.006,
    );
  }
  for (const a of [-across / 2 + 0.15, across / 2 - 0.15])
    bar(wood, at(-long / 2, -0.14, a), at(long / 2, -0.14, a), 0.14, 0.16, 0.015);
  const bays = Math.max(1, Math.ceil((long - 0.3) / 2.5));
  const far = job.of("planks", "far");
  const stake = job.of("timber", "far");
  box(far, [0, -0.08, 0], [w, 0.16, d], 0);
  for (let i = 0; i <= bays; i++)
    for (const a of [-across / 2 + 0.15, across / 2 - 0.15]) {
      const l = -long / 2 + 0.15 + (i * (long - 0.3)) / bays;
      pole(wood, at(l, -h, a), at(l, -0.2, a), 0.11, 0.095, 7, luck, false);
      pole(stake, at(l, -h, a), at(l, -0.14, a), 0.1, 0.1, 4, luck, false);
    }
}

/** A clinker-built rowing boat, its length along the longer side. */
export function boat(job: Job, piece: Piece): void {
  const [x, h, z] = piece.size;
  const [w, long] = x > z ? [z, x] : [x, z];
  // Turn a quarter if the length runs along x.
  const turn = (p: V3): V3 => (x > z ? [p[2], p[1], -p[0]] : p);
  const { luck } = job;
  const half = (s: number) =>
    (w / 2) * Math.max(0, 1 - Math.abs(s) ** (s < 0 ? 2.2 : 3.5) * (s < 0 ? 1 : 0.55)) ** 0.75;
  const gunwale = (s: number) => h * (0.78 + 0.2 * s * s);
  /** `s`: -1 bow to 1 stern, `t`: 0 keel to 1 gunwale. */
  const hull = (side: number, s: number, t: number, out = 0): V3 => {
    const a = (t * Math.PI) / 2;
    const reach = Math.max(0.02, half(s) - 0.045 + out);
    return turn([
      side * reach * Math.sin(a) ** 0.7,
      0.04 + 0.1 * s ** 6 + (gunwale(s) - 0.04 - 0.1 * s ** 6) * (1 - Math.cos(a)),
      s * (long / 2 - 0.03),
    ]);
  };
  const planks = job.of("planks");
  const wood = job.of("timber");
  const stations = 12;
  const along = Array.from({ length: stations + 1 }, (_, i) => (i / stations) * 2 - 1);
  const uv = (r: number, i: number): Uv => [(i * long) / stations / planks.size, r * 0.13];
  for (const side of [-1, 1]) {
    const order = side > 0 ? along.toReversed() : along;
    for (let k = 0; k < 5; k++) {
      // Each strake laps over the one below.
      planks.stock.grid(
        [
          order.map((s) => hull(side, s, k / 5, 0.018)),
          order.map((s) => hull(side, s, (k + 1) / 5)),
        ],
        (r, i) => uv(r + k, i),
      );
    }
    planks.stock.grid(
      [0, 0.3, 0.55, 0.8, 1].map((t) => order.toReversed().map((s) => hull(side, s, t, -0.02))),
      uv,
    );
    for (let i = 0; i < stations; i++)
      bar(wood, hull(side, along[i]!, 1, 0.01), hull(side, along[i + 1]!, 1, 0.01), 0.06, 0.045, 0);
    for (const s of [-0.6, -0.3, 0, 0.3, 0.6])
      for (let i = 0; i < 3; i++)
        bar(
          wood,
          hull(side, s, 0.1 + i * 0.3, -0.03),
          hull(side, s, 0.4 + i * 0.3, -0.03),
          0.04,
          0.028,
          0,
          turn([0, 0, 1]),
        );
  }
  // Keel, stem and transom.
  bar(wood, turn([0, 0.04, -long / 2 + 0.2]), turn([0, 0.04, long / 2 - 0.2]), 0.07, 0.08);
  for (let i = 0; i < 3; i++) {
    const at = (t: number): V3 =>
      turn([0, 0.04 + t * t * (gunwale(1) - 0.02), -long / 2 + 0.22 * (1 - t) ** 2 + 0.01]);
    bar(wood, at(i / 3), at((i + 1) / 3), 0.06, 0.08);
  }
  const stern = [0, 0.33, 0.67, 1];
  flat(planks, [
    ...stern.map((t) => hull(-1, 1, t)),
    ...stern.toReversed().map((t) => hull(1, 1, t)),
  ]);
  flat(planks, [
    ...stern.map((t) => hull(1, 0.99, t)),
    ...stern.toReversed().map((t) => hull(-1, 0.99, t)),
  ]);
  for (const s of [-0.45, 0.08, 0.68]) {
    const y = h * 0.52;
    const reach = half(s) - 0.07;
    bar(
      planks,
      turn([-reach, y, (s * long) / 2]),
      turn([reach, y, (s * long) / 2]),
      0.22,
      0.04,
      0.008,
    );
  }
  // Two oars laid along the thwarts.
  for (const side of [-1, 1]) {
    const at = (s: number): V3 =>
      turn([side * (0.17 + luck() * 0.02), h * 0.52 + 0.05, (s * long) / 2]);
    const [grip, neck, tip] = [at(0.62), at(-0.35), at(-0.66)];
    pole(wood, grip, neck, 0.025, 0.025, 6, luck);
    bar(planks, neck, tip, 0.11, 0.022, 0.006);
  }
  const far = job.of("planks", "far");
  for (const side of [-1, 1]) {
    const order = side > 0 ? [1, 0.5, 0, -0.5, -1] : [-1, -0.5, 0, 0.5, 1];
    const rows = [0, 0.5, 1].map((t) => order.map((s) => hull(side, s, t)));
    far.stock.grid(rows, uv);
    far.stock.grid(
      rows.map((row) => row.toReversed()),
      uv,
    );
  }
}

/** A squared timber along its longest side, with iron bands and pegs near its ends. */
export function beam(job: Job, { size }: Piece): void {
  const wood = job.of("timber");
  const [w, h, d] = size;
  box(wood, [0, h / 2, 0], size, 0.025);
  const axis = size.indexOf(Math.max(...size));
  const iron = job.of("iron");
  for (const side of [-1, 1]) {
    const at: [number, number, number] = [0, h / 2, 0];
    at[axis] = at[axis]! + side * (size[axis]! / 2 - 0.2);
    const dims: [number, number, number] = [w + 0.012, h + 0.012, d + 0.012];
    dims[axis] = 0.06;
    box(iron, at, dims, 0.004);
    const peg: [number, number, number] = [...at];
    peg[axis] = peg[axis]! - side * 0.15;
    const out: V3 = axis === 2 ? [w / 2 + 0.02, 0, 0] : [0, 0, d / 2 + 0.02];
    pole(wood, sub(peg, out), add(peg, out), 0.018, 0.018, 6, job.luck);
  }
}

/** Linen over four poles, roped to pegs. */
export function awning(job: Job, { size: [w, h, d] }: Piece): void {
  const wood = job.of("timber");
  const lines = job.of("rope");
  const { luck } = job;
  const top = (z: number) => h - (z < 0 ? 0.22 : 0);
  for (const x of [-w / 2, w / 2])
    for (const z of [-d / 2, d / 2]) {
      const head: V3 = [x, top(z), z];
      pole(wood, [x * 0.97, 0, z * 0.97], head, 0.045, 0.035, 7, luck);
      pole(wood, head, [x, top(z) + 0.07, z], 0.018, 0.012, 5, luck);
      const peg: V3 = [x + Math.sign(x) * 0.45, 0.05, z + Math.sign(z) * 0.45];
      rope(lines, head, peg, 0.04, 3, luck);
      pole(
        wood,
        [peg[0], -0.05, peg[2]],
        [peg[0] + Math.sign(x) * 0.05, 0.17, peg[2]],
        0.025,
        0.02,
        5,
        luck,
      );
    }
  const sheet = (u: number, v: number): V3 => {
    const z = (v - 0.5) * d;
    const belly = 16 * u * (1 - u) * v * (1 - v);
    const edge = Math.sin(u * Math.PI * 6) * 0.015 * (1 - 4 * v * (1 - v));
    return [(u - 0.5) * w, top(-d / 2) + 0.22 * v + 0.01 - belly * 0.16 - edge, z];
  };
  cloth(job.of("linen"), 8, 6, w, d, sheet);
  cloth(job.of("linen", "far"), 1, 1, w, d, sheet);
  const far = job.of("timber", "far");
  for (const x of [-w / 2, w / 2])
    for (const z of [-d / 2, d / 2])
      pole(far, [x, 0, z], [x, top(z), z], 0.04, 0.04, 3, luck, false);
}

/** Split posts and rails; style holds the slope, see `slopeOf`. */
export function fence(job: Job, { size: [long, h], style }: Piece): void {
  const wood = job.of("timber");
  const far = job.of("timber", "far");
  const { luck } = job;
  const { tan, half } = slopeOf(long, style);
  const bays = Math.max(1, Math.round((half * 2) / 1.8));
  const xs = Array.from(
    { length: bays + 1 },
    (_, i) => -half + 0.06 + (i * (half * 2 - 0.12)) / bays,
  );
  for (const x of xs) {
    const lean = jitter(luck) * 0.035;
    const top: V3 = [x + lean, x * tan + h - 0.03 + luck() * 0.05, jitter(luck) * 0.025];
    pole(wood, [x, x * tan - 0.2, 0], top, 0.075, 0.055, 6, luck);
    pole(far, [x, x * tan - 0.2, 0], top, 0.065, 0.055, 3, luck, false);
  }
  const rails = h > 0.9 ? [0.28, 0.56, 0.84] : [0.42, 0.8];
  for (const rail of rails) {
    let from: V3 = [-half, -half * tan + h * rail, 0];
    for (let i = 1; i <= bays; i++) {
      const x = i === bays ? half : xs[i]!;
      const to: V3 = [x, x * tan + h * rail + jitter(luck) * 0.035, jitter(luck) * 0.02];
      pole(wood, from, to, 0.043, 0.036, 4, luck);
      from = to;
    }
    bar(far, [-half, -half * tan + h * rail, 0], [half, half * tan + h * rail, 0], 0.05, 0.07, 0);
  }
}

/** Walls and fences follow the ground: the style holds the slope in milliradians from -8000, and a seed. */
export function slopeOf(long: number, style: number): { tan: number; half: number } {
  const angle = ((style & 0x3fff) - 8000) / 1000;
  return { tan: Math.tan(angle), half: (long / 2) * Math.cos(angle) };
}
